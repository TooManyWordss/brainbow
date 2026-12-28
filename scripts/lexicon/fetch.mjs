#!/usr/bin/env node
/**
 * Brainbow Lexicon Acquisition Pipeline
 *
 * Downloads commercial-safe lexical sources (ENABLE1, SCOWL <= 70, WordNet 3.1,
 * Google Books English 1-grams v3 20200217 projected unigrams) into git-ignored
 * scripts/lexicon/.cache/, verifies exact SHA-256 hashes, and builds deterministic
 * compressed feature & WordNet snapshots under scripts/lexicon/data/.
 *
 * Usage:
 *   node scripts/lexicon/fetch.mjs              # resumable fetch + build snapshots
 *   node scripts/lexicon/fetch.mjs --refresh    # force re-download all sources + build
 *   node scripts/lexicon/fetch.mjs --build-only # rebuild snapshots strictly from cache
 *
 * Zero external dependencies. Requires Node.js >= 22 (tested on Node 26 with ZSTD).
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import https from "node:https";
import http from "node:http";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCES_PATH = path.join(__dirname, "sources.json");
const CACHE_DIR = path.join(__dirname, ".cache");
const DATA_DIR = path.join(__dirname, "data");

const SCOWL_ALLOWED_CATEGORIES = new Set([
  "american",
  "british",
  "canadian",
  "english",
  "variant_1",
]);
const SCOWL_MAX_SIZE = 70;

// Extra non-dictionary Google Books candidate inclusion floor (length 3-15):
// Keeps high-frequency tokens (including proper nouns for negative examples)
// AND modern everyday lowercase words (e.g. UMAMI, MOCHI, OUTRO, CYBER) while
// keeping total rows cleanly under 250k and compressed snapshot under 3 MB.
const GBOOKS_EXTRA_TOTAL_FLOOR = 300_000;
const GBOOKS_EXTRA_LOWER_FLOOR = 50_000;

const ALPHA_2_15_RE = /^[A-Za-z]{2,15}$/;
const LOWER_2_15_RE = /^[a-z]{2,15}$/;
const LOWER_3_15_RE = /^[a-z]{3,15}$/;
const UPPER_ALPHA_RE = /[A-Z]/;

// ---------------------------------------------------------------------------
// Hashing & Deterministic Gzip Helpers
// ---------------------------------------------------------------------------

function sha256Buffer(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function sha256File(filePath) {
  const hash = crypto.createHash("sha256");
  const buf = fs.readFileSync(filePath);
  hash.update(buf);
  return hash.digest("hex");
}

function verifySha256OrThrow(label, actual, expected) {
  if (actual !== expected) {
    throw new Error(
      `SHA-256 mismatch for ${label}!\n` +
      `  expected: ${expected}\n` +
      `  actual:   ${actual}\n` +
      `Refusing to continue with unverified data.`
    );
  }
}

/**
 * Deterministic gzip: level 9, mtime = 0 (bytes 4..7), OS = Unix/3 (byte 9).
 * Gzip CRC32/ISIZE covers uncompressed payload only, so normalizing the 10-byte
 * header produces a valid RFC 1952 gzip stream that is byte-identical across runs.
 */
function deterministicGzip(utf8Text) {
  const gz = zlib.gzipSync(Buffer.from(utf8Text, "utf8"), { level: 9 });
  gz[4] = 0;
  gz[5] = 0;
  gz[6] = 0;
  gz[7] = 0;
  gz[9] = 3;
  return gz;
}

function cmpCodepoint(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

// ---------------------------------------------------------------------------
// Pure-JS Tar Reader (no external tools, never executes archive contents)
// ---------------------------------------------------------------------------

function readTarEntries(tarBuf) {
  const entries = [];
  let off = 0;
  let longName = null;
  while (off + 512 <= tarBuf.length) {
    const hdr = tarBuf.subarray(off, off + 512);
    if (hdr.every((b) => b === 0)) break;
    const rawName = hdr.subarray(0, 100).toString("utf8").replace(/\0.*$/, "");
    const sizeStr = hdr.subarray(124, 136).toString("utf8").replace(/\0.*$/, "").trim();
    const size = parseInt(sizeStr || "0", 8);
    const typeFlag = String.fromCharCode(hdr[156]);
    const prefix = hdr.subarray(345, 500).toString("utf8").replace(/\0.*$/, "");
    const name = longName || (prefix ? `${prefix}/${rawName}` : rawName);
    off += 512;
    const data = tarBuf.subarray(off, off + size);
    off += Math.ceil(size / 512) * 512;

    if (typeFlag === "L") {
      longName = data.toString("utf8").replace(/\0.*$/, "");
      continue;
    }
    if (typeFlag === "x") {
      const m = data.toString("utf8").match(/\d+ path=([^\n]+)\n/);
      if (m) longName = m[1];
      continue;
    }
    longName = null;
    if (typeFlag === "0" || typeFlag === "\0") {
      entries.push({ name, size, data });
    }
  }
  return entries;
}

// ---------------------------------------------------------------------------
// Minimal Pure-JS Parquet (Thrift Compact + RLE/Bit-Packed + ZSTD) Reader
// ---------------------------------------------------------------------------

function decodeThriftStruct(buf, startPos = 0) {
  let pos = startPos;
  function readVarint() {
    let res = 0n;
    let shift = 0n;
    while (true) {
      const b = buf[pos++];
      res |= BigInt(b & 0x7f) << shift;
      if ((b & 0x80) === 0) break;
      shift += 7n;
    }
    return res;
  }
  function zigzag(n) {
    return (n >> 1n) ^ -(n & 1n);
  }
  function readVal(type) {
    switch (type) {
      case 1: return true;
      case 2: return false;
      case 3: return buf.readInt8(pos++);
      case 4:
      case 5:
      case 6: return Number(zigzag(readVarint()));
      case 7: {
        const v = buf.readDoubleLE(pos);
        pos += 8;
        return v;
      }
      case 8: {
        const len = Number(readVarint());
        const slice = buf.subarray(pos, pos + len);
        pos += len;
        return slice;
      }
      case 9:
      case 10: {
        const b = buf[pos++];
        let size = (b >> 4) & 0x0f;
        const elemType = b & 0x0f;
        if (size === 15) size = Number(readVarint());
        const arr = new Array(size);
        for (let i = 0; i < size; i++) arr[i] = readVal(elemType);
        return arr;
      }
      case 11: {
        const size = Number(readVarint());
        if (size === 0) return {};
        const kv = buf[pos++];
        const kt = (kv >> 4) & 0x0f;
        const vt = kv & 0x0f;
        const obj = {};
        for (let i = 0; i < size; i++) obj[String(readVal(kt))] = readVal(vt);
        return obj;
      }
      case 12: {
        const obj = {};
        let lastField = 0;
        while (true) {
          const b = buf[pos++];
          if (b === 0) break;
          const delta = (b >> 4) & 0x0f;
          const t = b & 0x0f;
          const fid = delta === 0 ? Number(zigzag(readVarint())) : lastField + delta;
          lastField = fid;
          obj[fid] = readVal(t);
        }
        return obj;
      }
      default:
        throw new Error(`Unsupported Thrift compact type: ${type}`);
    }
  }
  return { value: readVal(12), endPos: pos };
}

function decodeRleHybrid(buf, start, end, bitWidth, count) {
  const out = new Int32Array(count);
  let outIdx = 0;
  let pos = start;
  const mask = bitWidth === 32 ? 0xffffffff : (1 << bitWidth) - 1;
  while (outIdx < count && pos < end) {
    let hdr = 0;
    let shift = 0;
    while (true) {
      const b = buf[pos++];
      hdr |= (b & 0x7f) << shift;
      if ((b & 0x80) === 0) break;
      shift += 7;
    }
    if ((hdr & 1) === 0) {
      const runLen = hdr >>> 1;
      const nBytes = (bitWidth + 7) >> 3;
      let val = 0;
      for (let i = 0; i < nBytes; i++) val |= buf[pos++] << (i * 8);
      const n = Math.min(runLen, count - outIdx);
      out.fill(val, outIdx, outIdx + n);
      outIdx += n;
    } else {
      const totalVals = (hdr >>> 1) * 8;
      let bitBuf = 0;
      let bitsInBuf = 0;
      for (let i = 0; i < totalVals; i++) {
        while (bitsInBuf < bitWidth) {
          bitBuf |= buf[pos++] << bitsInBuf;
          bitsInBuf += 8;
        }
        const val = bitBuf & mask;
        bitBuf >>>= bitWidth;
        bitsInBuf -= bitWidth;
        if (outIdx < count) out[outIdx++] = val;
      }
    }
  }
  return out;
}

function decodeParquetColumn(colBuf, physType, isOptional) {
  let pos = 0;
  let dict = null;
  const values = [];
  while (pos < colBuf.length) {
    const { value: ph, endPos } = decodeThriftStruct(colBuf, pos);
    pos = endPos;
    const compSlice = colBuf.subarray(pos, pos + ph[3]);
    pos += ph[3];
    const uncomp = zlib.zstdDecompressSync(compSlice);

    if (ph[1] === 2) {
      // DICTIONARY_PAGE
      const numEntries = ph[7][1];
      dict = new Array(numEntries);
      let p = 0;
      if (physType === 6) {
        for (let i = 0; i < numEntries; i++) {
          const len = uncomp.readUInt32LE(p);
          p += 4;
          dict[i] = uncomp.toString("utf8", p, p + len);
          p += len;
        }
      } else if (physType === 2) {
        for (let i = 0; i < numEntries; i++) {
          dict[i] = Number(uncomp.readBigInt64LE(p));
          p += 8;
        }
      } else {
        throw new Error(`Unsupported Parquet dictionary physType: ${physType}`);
      }
    } else if (ph[1] === 0) {
      // DATA_PAGE (v1)
      const dph = ph[5];
      const numVals = dph[1];
      const enc = dph[2];
      let p = 0;
      let nonNull = numVals;
      let defs = null;
      if (isOptional) {
        const defLen = uncomp.readUInt32LE(p);
        p += 4;
        defs = decodeRleHybrid(uncomp, p, p + defLen, 1, numVals);
        p += defLen;
        nonNull = 0;
        for (let i = 0; i < numVals; i++) if (defs[i] === 1) nonNull++;
      }

      const pageVals = new Array(nonNull);
      if (enc === 8 || enc === 2) {
        const bw = uncomp[p++];
        const idxs =
          bw === 0
            ? new Int32Array(nonNull)
            : decodeRleHybrid(uncomp, p, uncomp.length, bw, nonNull);
        for (let i = 0; i < nonNull; i++) pageVals[i] = dict[idxs[i]];
      } else if (enc === 0) {
        if (physType === 6) {
          for (let i = 0; i < nonNull; i++) {
            const len = uncomp.readUInt32LE(p);
            p += 4;
            pageVals[i] = uncomp.toString("utf8", p, p + len);
            p += len;
          }
        } else if (physType === 2) {
          for (let i = 0; i < nonNull; i++) {
            pageVals[i] = Number(uncomp.readBigInt64LE(p));
            p += 8;
          }
        }
      } else {
        throw new Error(`Unsupported Parquet encoding: ${enc}`);
      }

      if (!isOptional || nonNull === numVals) {
        for (let i = 0; i < pageVals.length; i++) values.push(pageVals[i]);
      } else {
        let k = 0;
        for (let i = 0; i < numVals; i++) {
          values.push(defs[i] === 1 ? pageVals[k++] : null);
        }
      }
    }
  }
  return values;
}

// ---------------------------------------------------------------------------
// HTTP Downloaders (with User-Agent, retry, Range projection, SHA-256 checks)
// ---------------------------------------------------------------------------

function requestBuffer(url, headers = {}, timeoutMs = 60000, maxRedirects = 8) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith("https:") ? https : http;
    const req = mod.get(
      url,
      { agent: false, headers: { Connection: "close", ...headers }, timeout: timeoutMs },
      (res) => {
        if (
          res.statusCode >= 300 &&
          res.statusCode < 400 &&
          res.headers.location &&
          maxRedirects > 0
        ) {
          res.resume();
          const next = new URL(res.headers.location, url).href;
          return resolve(requestBuffer(next, headers, timeoutMs, maxRedirects - 1));
        }
        if (res.statusCode !== 200 && res.statusCode !== 206) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
        }
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => resolve({ status: res.statusCode, buf: Buffer.concat(chunks), headers: res.headers }));
        res.on("error", reject);
      }
    );
    req.on("error", reject);
    req.on("timeout", () => req.destroy(new Error(`Timeout after ${timeoutMs}ms for ${url}`)));
  });
}

async function downloadFileVerified(source, userAgent, refresh) {
  const dest = path.join(CACHE_DIR, source.cache_file);
  if (!refresh && fs.existsSync(dest)) {
    const actual = sha256File(dest);
    verifySha256OrThrow(`${source.id} (cached ${source.cache_file})`, actual, source.sha256);
    console.log(`[cache] ${source.id}: verified ${source.cache_file} (${fs.statSync(dest).size} bytes)`);
    return { path: dest, downloaded: false, bytes: 0, elapsedMs: 0 };
  }

  console.log(`[fetch] ${source.id}: downloading ${source.url}`);
  const t0 = Date.now();
  let lastErr;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const { buf } = await requestBuffer(source.url, { "User-Agent": userAgent }, 180000);
      const actual = sha256Buffer(buf);
      verifySha256OrThrow(`${source.id} (${source.url})`, actual, source.sha256);
      const tmp = `${dest}.tmp`;
      fs.writeFileSync(tmp, buf);
      fs.renameSync(tmp, dest);
      const elapsedMs = Date.now() - t0;
      console.log(
        `[fetch] ${source.id}: downloaded & verified ${buf.length} bytes in ${(elapsedMs / 1000).toFixed(1)}s`
      );
      return { path: dest, downloaded: true, bytes: buf.length, elapsedMs };
    } catch (err) {
      lastErr = err;
      if (/SHA-256 mismatch/.test(err.message)) throw err;
      if (attempt < 4) {
        console.warn(`  retry ${attempt}/3 for ${source.id}: ${err.message}`);
        await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    }
  }
  throw lastErr;
}

async function downloadProjectedParquetVerified(source, userAgent, refresh) {
  const dest = path.join(CACHE_DIR, source.cache_file);
  if (!refresh && fs.existsSync(dest)) {
    const actual = sha256File(dest);
    verifySha256OrThrow(`${source.id} (cached ${source.cache_file})`, actual, source.sha256);
    console.log(`[cache] ${source.id}: verified ${source.cache_file} (${fs.statSync(dest).size} bytes)`);
    return { path: dest, downloaded: false, bytes: 0, elapsedMs: 0 };
  }

  const rgDir = path.join(CACHE_DIR, "gbooks-rg");
  if (refresh && fs.existsSync(rgDir)) {
    fs.rmSync(rgDir, { recursive: true, force: true });
  }
  fs.mkdirSync(rgDir, { recursive: true });

  console.log(`[fetch] ${source.id}: resolving projected Parquet columns from ${source.url}`);
  const t0 = Date.now();

  async function resolveCdn() {
    const head = await fetch(source.url, {
      method: "HEAD",
      headers: { "User-Agent": userAgent },
      redirect: "follow",
    });
    if (!head.ok) throw new Error(`HEAD failed (${head.status}) for ${source.url}`);
    return {
      cdnUrl: head.url,
      totalSize: Number(head.headers.get("content-length")),
    };
  }

  let { cdnUrl, totalSize } = await resolveCdn();

  async function fetchRange(start, end, retries = 6) {
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        const { buf } = await requestBuffer(
          cdnUrl,
          { "User-Agent": userAgent, Range: `bytes=${start}-${end}` },
          45000
        );
        const expected = end - start + 1;
        if (buf.length !== expected) {
          throw new Error(`Short range read: got ${buf.length}, expected ${expected}`);
        }
        return buf;
      } catch (err) {
        if (/HTTP 40[13]/.test(err.message)) {
          ({ cdnUrl } = await resolveCdn());
        }
        if (attempt === retries) throw err;
        console.warn(`  retry ${attempt}/${retries - 1} for bytes ${start}-${end}: ${err.message}`);
        await new Promise((r) => setTimeout(r, 1000 * attempt));
      }
    }
  }

  async function fetchRangeChunked(start, end, step = 262144) {
    const bufs = [];
    for (let s = start; s <= end; s += step) {
      bufs.push(await fetchRange(s, Math.min(end, s + step - 1)));
    }
    return Buffer.concat(bufs);
  }

  const tailBuf = await fetchRange(totalSize - 8, totalSize - 1);
  const magic = tailBuf.subarray(4, 8).toString("ascii");
  if (magic !== "PAR1") throw new Error(`Invalid Parquet magic: ${magic}`);
  const footerLen = tailBuf.readUInt32LE(0);
  const fBuf = await fetchRange(totalSize - 8 - footerLen, totalSize - 9);
  const { value: meta } = decodeThriftStruct(fBuf);
  const numRgs = meta[4].length;

  const rgChunks = new Array(numRgs);
  let nextIdx = 0;
  let downloadedBytes = 8 + footerLen;

  async function worker() {
    while (true) {
      const i = nextIdx++;
      if (i >= numRgs) break;
      const rg = meta[4][i];
      const c0 = rg[1][0][3];
      const c2 = rg[1][2][3];
      const startOff = Math.min(c0[11] ?? c0[9], c0[9]);
      const endOff = Math.min(c2[11] ?? c2[9], c2[9]) + c2[7] - 1;
      const expectedLen = endOff - startOff + 1;
      const rgFile = path.join(rgDir, `rg-${String(i).padStart(2, "0")}.bin`);
      if (!refresh && fs.existsSync(rgFile) && fs.statSync(rgFile).size === expectedLen) {
        rgChunks[i] = fs.readFileSync(rgFile);
        console.log(`  RG ${i + 1}/${numRgs}: cached (${expectedLen} bytes)`);
        continue;
      }
      const rt0 = Date.now();
      const buf = await fetchRangeChunked(startOff, endOff);
      fs.writeFileSync(rgFile, buf);
      rgChunks[i] = buf;
      downloadedBytes += buf.length;
      console.log(
        `  RG ${i + 1}/${numRgs}: fetched ${expectedLen} bytes in ${((Date.now() - rt0) / 1000).toFixed(1)}s`
      );
    }
  }
  await Promise.all([worker(), worker(), worker()]);

  const parts = [Buffer.from("GBV3PROJ", "ascii")];
  const fl = Buffer.alloc(4);
  fl.writeUInt32LE(fBuf.length, 0);
  parts.push(fl, fBuf);
  const nr = Buffer.alloc(4);
  nr.writeUInt32LE(numRgs, 0);
  parts.push(nr);
  for (let i = 0; i < numRgs; i++) {
    const lb = Buffer.alloc(4);
    lb.writeUInt32LE(rgChunks[i].length, 0);
    parts.push(lb, rgChunks[i]);
  }
  const combined = Buffer.concat(parts);
  const actual = sha256Buffer(combined);
  verifySha256OrThrow(`${source.id} (projected ${source.cache_file})`, actual, source.sha256);

  const tmp = `${dest}.tmp`;
  fs.writeFileSync(tmp, combined);
  fs.renameSync(tmp, dest);
  const elapsedMs = Date.now() - t0;
  console.log(
    `[fetch] ${source.id}: assembled & verified ${combined.length} bytes in ${(elapsedMs / 1000).toFixed(1)}s`
  );
  return { path: dest, downloaded: true, bytes: downloadedBytes, elapsedMs };
}

// ---------------------------------------------------------------------------
// Source Parsers
// ---------------------------------------------------------------------------

function parseEnable1(filePath) {
  const rawLines = fs.readFileSync(filePath, "utf8").split(/\r?\n/).filter(Boolean);
  const words2to15 = new Set();
  let rawValidCount = 0;
  let excludedTooLong = 0;
  for (const line of rawLines) {
    const w = line.trim().toUpperCase();
    if (!w) continue;
    if (/^[A-Z]+$/.test(w)) rawValidCount++;
    if (w.length >= 2 && w.length <= 15 && /^[A-Z]+$/.test(w)) {
      words2to15.add(w);
    } else if (w.length > 15 && /^[A-Z]+$/.test(w)) {
      excludedTooLong++;
    }
  }
  return { words2to15, rawValidCount, excludedTooLong };
}

function parseScowl(tarGzPath) {
  const entries = readTarEntries(zlib.gunzipSync(fs.readFileSync(tarGzPath)));
  const minSize = new Map(); // UPPER -> smallest size (10..70), lowercase -words only
  const nameSet = new Set(); // UPPER seen in proper-names / upper / abbreviations (or capitalized)
  let filesUsed = 0;

  for (const e of entries) {
    if (!e.name.startsWith("scowl-2020.12.07/final/")) continue;
    const base = e.name.slice("scowl-2020.12.07/final/".length);
    const m = base.match(/^([a-z0-9_]+)-(words|proper-names|upper|abbreviations)\.(\d+)$/);
    if (!m) continue;
    const [, cat, sub, sizeStr] = m;
    const size = Number(sizeStr);
    if (!SCOWL_ALLOWED_CATEGORIES.has(cat) || size > SCOWL_MAX_SIZE) continue;
    filesUsed++;
    const lines = e.data.toString("latin1").split(/\r?\n/);
    for (const raw of lines) {
      const w = raw.trim();
      if (!w || !ALPHA_2_15_RE.test(w)) continue;
      const up = w.toUpperCase();
      if (sub === "words" && LOWER_2_15_RE.test(w)) {
        const prev = minSize.get(up);
        if (prev === undefined || size < prev) minSize.set(up, size);
      } else {
        nameSet.add(up);
      }
    }
  }
  return { minSize, nameSet, filesUsed };
}

function parseWordNet(tarGzPath) {
  const tarEntries = readTarEntries(zlib.gunzipSync(fs.readFileSync(tarGzPath)));
  const files = new Map(tarEntries.map((e) => [e.name, e.data.toString("utf8")]));

  // Verify license header is present inside dict/data.noun
  const dataNounText = files.get("dict/data.noun");
  if (!dataNounText || !dataNounText.includes("WordNet 3.1 Copyright 2011 by Princeton University")) {
    throw new Error("WordNet 3.1 license header verification failed inside dict/data.noun");
  }

  // 1. Parse dict/index.sense -> tag counts per (lowercase lemma, ss_type) and total per lemma
  const lemmaTagCount = new Map(); // lower lemma -> summed tag_cnt (all POS)
  const nounPairTagCount = new Map(); // lower "a_b" or "a-b" -> summed noun tag_cnt
  for (const line of files.get("dict/index.sense").split("\n")) {
    if (!line) continue;
    const sp1 = line.indexOf(" ");
    if (sp1 < 0) continue;
    const senseKey = line.slice(0, sp1);
    const pct = senseKey.indexOf("%");
    if (pct < 0) continue;
    const lemma = senseKey.slice(0, pct);
    const ssType = senseKey[pct + 1]; // '1'=noun, '2'=verb, '3'/'5'=adj, '4'=adv
    const lastSp = line.lastIndexOf(" ");
    const tc = Number(line.slice(lastSp + 1).trim()) || 0;
    if (tc > 0) {
      if (LOWER_2_15_RE.test(lemma)) {
        lemmaTagCount.set(lemma, (lemmaTagCount.get(lemma) || 0) + tc);
      } else if (ssType === "1" && (lemma.includes("_") || lemma.includes("-"))) {
        nounPairTagCount.set(lemma, (nounPairTagCount.get(lemma) || 0) + tc);
      }
    }
  }

  // 2. Parse dict/index.{noun,verb,adj,adv} -> canonical WordNet single-word lemmas
  const wnLemmas = new Set(); // UPPER (len 2-15)
  for (const idxFile of ["dict/index.noun", "dict/index.verb", "dict/index.adj", "dict/index.adv"]) {
    for (const line of files.get(idxFile).split("\n")) {
      if (!line || line[0] === " ") continue;
      const lemma = line.slice(0, line.indexOf(" "));
      if (LOWER_2_15_RE.test(lemma)) wnLemmas.add(lemma.toUpperCase());
    }
  }

  // 3. Parse dict/data.{noun,verb,adj,adv} -> POS, capitalization (wn_proper),
  //    multi-word noun pairs (open & hyphen)
  const posConfigs = [
    { file: "dict/data.noun", pos: "n" },
    { file: "dict/data.verb", pos: "v" },
    { file: "dict/data.adj", pos: "a" },
    { file: "dict/data.adv", pos: "r" },
  ];

  // Single-word stats: UPPER -> { posMask (n=1,v=2,a=4,r=8), hasLower, hasUpper }
  const singleStats = new Map();
  const POS_BIT = { n: 1, v: 2, a: 4, r: 8 };

  // Multi-word noun pairs: "A\tB\tform" -> { a, b, form, hasLower, hasUpper, wnKey }
  const pairMap = new Map();

  for (const { file, pos } of posConfigs) {
    const bit = POS_BIT[pos];
    for (const line of files.get(file).split("\n")) {
      if (!line || line[0] === " ") continue;
      const glossIdx = line.indexOf(" | ");
      const head = glossIdx >= 0 ? line.slice(0, glossIdx) : line;
      const parts = head.trim().split(/\s+/);
      const wCnt = parseInt(parts[3], 16);

      for (let i = 0; i < wCnt; i++) {
        let w = parts[4 + i * 2];
        // Strip WordNet adjective syntactic markers such as (a), (p), (ip)
        if (pos === "a" && w.endsWith(")")) {
          const paren = w.indexOf("(");
          if (paren > 0) w = w.slice(0, paren);
        }
        // Single alphabetic word (length 2-15)
        if (ALPHA_2_15_RE.test(w)) {
          const up = w.toUpperCase();
          let rec = singleStats.get(up);
          if (!rec) {
            rec = { posMask: 0, hasLower: false, hasUpper: false };
            singleStats.set(up, rec);
          }
          rec.posMask |= bit;
          if (UPPER_ALPHA_RE.test(w)) rec.hasUpper = true;
          else rec.hasLower = true;
        } else if (pos === "n") {
          // Two-part alphabetic multi-word noun (open '_' or hyphen '-')
          const openMatch = w.match(/^([A-Za-z]+)_([A-Za-z]+)$/);
          const hyphMatch = !openMatch ? w.match(/^([A-Za-z]+)-([A-Za-z]+)$/) : null;
          const m = openMatch || hyphMatch;
          if (m) {
            const form = openMatch ? "open" : "hyphen";
            const a = m[1].toUpperCase();
            const b = m[2].toUpperCase();
            const key = `${a}\t${b}\t${form}`;
            let pRec = pairMap.get(key);
            if (!pRec) {
              pRec = {
                a,
                b,
                form,
                hasLower: false,
                hasUpper: false,
                wnKey: `${m[1].toLowerCase()}${form === "open" ? "_" : "-"}${m[2].toLowerCase()}`,
              };
              pairMap.set(key, pRec);
            }
            if (UPPER_ALPHA_RE.test(w)) pRec.hasUpper = true;
            else pRec.hasLower = true;
          }
        }
      }
    }
  }

  // Build final single-word feature map
  const wnSingle = new Map();
  for (const [up, rec] of singleStats) {
    let posStr = "";
    if (rec.posMask & 1) posStr += "n";
    if (rec.posMask & 2) posStr += "v";
    if (rec.posMask & 4) posStr += "a";
    if (rec.posMask & 8) posStr += "r";
    wnSingle.set(up, {
      pos: posStr,
      proper: rec.hasUpper && !rec.hasLower ? 1 : 0,
      tagcount: lemmaTagCount.get(up.toLowerCase()) || 0,
      lemma: wnLemmas.has(up) ? 1 : 0,
    });
  }

  // Build sorted pairs array
  const pairs = [];
  for (const pRec of pairMap.values()) {
    pairs.push({
      a: pRec.a,
      b: pRec.b,
      form: pRec.form,
      proper: pRec.hasUpper && !pRec.hasLower ? 1 : 0,
      tagcount: nounPairTagCount.get(pRec.wnKey) || 0,
    });
  }
  pairs.sort(
    (x, y) => cmpCodepoint(x.a, y.a) || cmpCodepoint(x.b, y.b) || cmpCodepoint(x.form, y.form)
  );

  return {
    wnSingle,
    wnLemmas,
    pairs,
  };
}

function parseGoogleBooksProjected(binPath) {
  const bin = fs.readFileSync(binPath);
  const magic = bin.subarray(0, 8).toString("ascii");
  if (magic !== "GBV3PROJ") {
    throw new Error(`Invalid projected Google Books cache header: ${magic}`);
  }
  let off = 8;
  const footerLen = bin.readUInt32LE(off);
  off += 4;
  const { value: meta } = decodeThriftStruct(bin.subarray(off, off + footerLen));
  off += footerLen;
  const numRgs = bin.readUInt32LE(off);
  off += 4;

  const isOptWord = meta[2][1][3] === 1;
  const isOptPos = meta[2][2][3] === 1;
  const isOptTotal = meta[2][3][3] === 1;

  // Map UPPER -> { total, lower } strictly over untagged (pos === "") rows
  // so POS-tagged duplicates (_NOUN, _VERB, etc.) are never double-counted.
  const counts = new Map();
  let totalRowsRead = 0;
  let untaggedAlphaRows = 0;

  for (let i = 0; i < numRgs; i++) {
    const len = bin.readUInt32LE(off);
    off += 4;
    const rgBuf = bin.subarray(off, off + len);
    off += len;

    const rg = meta[4][i];
    const c0 = rg[1][0][3];
    const c1 = rg[1][1][3];
    const c2 = rg[1][2][3];
    const s0 = Math.min(c0[11] ?? c0[9], c0[9]);
    const posOff = Math.min(c1[11] ?? c1[9], c1[9]) - s0;
    const tmOff = Math.min(c2[11] ?? c2[9], c2[9]) - s0;

    const words = decodeParquetColumn(rgBuf.subarray(0, c0[7]), 6, isOptWord);
    const poses = decodeParquetColumn(rgBuf.subarray(posOff, posOff + c1[7]), 6, isOptPos);
    const totals = decodeParquetColumn(rgBuf.subarray(tmOff, tmOff + c2[7]), 2, isOptTotal);

    for (let j = 0; j < words.length; j++) {
      totalRowsRead++;
      if (poses[j] !== "") continue;
      const w = words[j];
      if (!w || !ALPHA_2_15_RE.test(w)) continue;
      const c = totals[j];
      if (!c || c <= 0) continue;
      untaggedAlphaRows++;
      const up = w.toUpperCase();
      let rec = counts.get(up);
      if (!rec) {
        rec = { total: 0, lower: 0 };
        counts.set(up, rec);
      }
      rec.total += c;
      if (LOWER_2_15_RE.test(w)) rec.lower += c;
    }
  }

  return { counts, totalRowsRead, untaggedAlphaRows };
}

// ---------------------------------------------------------------------------
// Main Pipeline
// ---------------------------------------------------------------------------

async function main() {
  const args = new Set(process.argv.slice(2));
  const refresh = args.has("--refresh");
  const buildOnly = args.has("--build-only");

  const manifest = JSON.parse(fs.readFileSync(SOURCES_PATH, "utf8"));
  const userAgent = manifest.user_agent || "Brainbow-Lexicon/1.0";

  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.mkdirSync(DATA_DIR, { recursive: true });

  const cachedPaths = {};
  let totalDownloadedBytes = 0;
  let totalDownloadMs = 0;

  for (const src of manifest.sources) {
    const dest = path.join(CACHE_DIR, src.cache_file);
    if (buildOnly) {
      if (!fs.existsSync(dest)) {
        throw new Error(`--build-only requested, but missing cached file: ${dest}`);
      }
      verifySha256OrThrow(`${src.id} (cached ${src.cache_file})`, sha256File(dest), src.sha256);
      console.log(`[cache] ${src.id}: verified ${src.cache_file}`);
      cachedPaths[src.id] = dest;
    } else if (src.fetch_mode === "parquet_projected_columns") {
      const res = await downloadProjectedParquetVerified(src, userAgent, refresh);
      cachedPaths[src.id] = res.path;
      totalDownloadedBytes += res.bytes;
      totalDownloadMs += res.elapsedMs;
    } else {
      const res = await downloadFileVerified(src, userAgent, refresh);
      cachedPaths[src.id] = res.path;
      totalDownloadedBytes += res.bytes;
      totalDownloadMs += res.elapsedMs;
    }
  }

  const tBuild = Date.now();
  console.log("\n[build] Parsing ENABLE1...");
  const enable = parseEnable1(cachedPaths.enable1);
  console.log(
    `  ENABLE1: ${enable.rawValidCount} total words (${enable.words2to15.size} len 2-15, ${enable.excludedTooLong} len >15)`
  );

  console.log("[build] Parsing SCOWL 2020.12.07 (<= 70, excluding AU & UKACD)...");
  const scowl = parseScowl(cachedPaths.scowl);
  console.log(
    `  SCOWL: ${scowl.filesUsed} sublists, ${scowl.minSize.size} lowercase words, ${scowl.nameSet.size} proper/upper/abbr entries`
  );

  console.log("[build] Parsing WordNet 3.1...");
  const wn = parseWordNet(cachedPaths.wordnet);
  console.log(
    `  WordNet: ${wn.wnSingle.size} single words (${wn.wnLemmas.size} lemmas), ${wn.pairs.length} noun pairs`
  );

  console.log("[build] Parsing Google Books v3 (20200217) projected unigrams...");
  const gb = parseGoogleBooksProjected(cachedPaths.google_books_v3);
  console.log(
    `  Google Books v3: ${gb.totalRowsRead} raw rows, ${gb.untaggedAlphaRows} untagged alpha rows, ${gb.counts.size} unique UPPER tokens`
  );

  // Build candidate set:
  // - Length 2: ONLY ENABLE1 or SCOWL <= 70 lowercase words (needed for compounds like UP, IN, ON)
  // - Length 3-15: union of ENABLE1, SCOWL <= 70 (words + proper/upper/abbr),
  //   WordNet 3.1 single words, and Google Books v3 tokens above the frequency floor
  const candidates = new Set();
  for (const w of enable.words2to15) candidates.add(w);
  for (const w of scowl.minSize.keys()) candidates.add(w);
  for (const w of scowl.nameSet) if (w.length >= 3) candidates.add(w);
  for (const w of wn.wnSingle.keys()) if (w.length >= 3) candidates.add(w);

  let gbExtraCount = 0;
  for (const [w, rec] of gb.counts) {
    if (w.length < 3 || candidates.has(w)) continue;
    if (rec.total >= GBOOKS_EXTRA_TOTAL_FLOOR || rec.lower >= GBOOKS_EXTRA_LOWER_FLOOR) {
      candidates.add(w);
      gbExtraCount++;
    }
  }

  const sortedWords = [...candidates].sort(cmpCodepoint);
  console.log(
    `\n[build] Candidate union: ${sortedWords.length} rows (${gbExtraCount} added solely by Google Books floor: total>=${GBOOKS_EXTRA_TOTAL_FLOOR} || lower>=${GBOOKS_EXTRA_LOWER_FLOOR})`
  );

  // 1. Write features-snapshot.tsv.gz
  const featLines = [
    "word\tenable\tscowl\tscowl_name\tbooks_count\tbooks_lower_share\twn_pos\twn_proper\twn_tagcount\twn_lemma",
  ];
  for (const word of sortedWords) {
    const inEnable = enable.words2to15.has(word) ? 1 : 0;
    const scowlSize = scowl.minSize.get(word) || 0;
    const scowlName = scowlSize === 0 && scowl.nameSet.has(word) ? 1 : 0;
    const gbRec = gb.counts.get(word);
    const booksCount = gbRec ? gbRec.total : 0;
    const booksLowerShare = booksCount > 0 ? (gbRec.lower / booksCount).toFixed(4) : "0.0000";
    const wnRec = wn.wnSingle.get(word);
    const wnPos = wnRec ? wnRec.pos : "";
    const wnProper = wnRec ? wnRec.proper : 0;
    const wnTagCount = wnRec ? wnRec.tagcount : 0;
    const wnLemma = wnRec ? wnRec.lemma : 0;

    featLines.push(
      `${word}\t${inEnable}\t${scowlSize}\t${scowlName}\t${booksCount}\t${booksLowerShare}\t${wnPos}\t${wnProper}\t${wnTagCount}\t${wnLemma}`
    );
  }
  const featGz = deterministicGzip(featLines.join("\n") + "\n");
  const featPath = path.join(DATA_DIR, "features-snapshot.tsv.gz");
  fs.writeFileSync(featPath, featGz);

  // 2. Write wordnet-pairs.tsv.gz
  const pairLines = ["a\tb\tform\tproper\ttagcount"];
  for (const p of wn.pairs) {
    pairLines.push(`${p.a}\t${p.b}\t${p.form}\t${p.proper}\t${p.tagcount}`);
  }
  const pairGz = deterministicGzip(pairLines.join("\n") + "\n");
  const pairPath = path.join(DATA_DIR, "wordnet-pairs.tsv.gz");
  fs.writeFileSync(pairPath, pairGz);

  const buildMs = Date.now() - tBuild;
  console.log(`\n[done] Built 2 deterministic snapshots in ${(buildMs / 1000).toFixed(2)}s:`);
  for (const p of [featPath, pairPath]) {
    const stat = fs.statSync(p);
    console.log(
      `  ${path.relative(process.cwd(), p).padEnd(46)} ${String(stat.size).padStart(9)} bytes (${(stat.size / 1e6).toFixed(2)} MB)  sha256=${sha256File(p)}`
    );
  }
  if (totalDownloadedBytes > 0) {
    console.log(
      `[network] Downloaded ${(totalDownloadedBytes / 1e6).toFixed(2)} MB in ${(totalDownloadMs / 1000).toFixed(1)}s`
    );
  }
}

main().catch((err) => {
  console.error(`\n[ERROR] ${err.stack || err.message}`);
  process.exit(1);
});
