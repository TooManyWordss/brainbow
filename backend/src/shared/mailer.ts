import nodemailer, { type Transporter } from 'nodemailer';
import { isProduction } from './env.js';

/* Email goes out over plain SMTP, so any provider works (a dedicated Gmail account with an app password,
   Resend, Brevo...). See SETUP.md. */

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

let transport: Transporter | null = null;
let testSender: ((mail: Mail) => void) | null = null;

export function isMailConfigured(): boolean {
  return Boolean(process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim());
}

/** Whether password reset can work at all: real email, or a developer machine that prints the code. */
export function canSendMail(): boolean {
  return testSender !== null || isMailConfigured() || !isProduction();
}

export function setTestMailSender(fn: ((mail: Mail) => void) | null): void {
  testSender = fn;
}

function getTransport(): Transporter {
  if (transport) return transport;
  const port = Number(process.env.SMTP_PORT || 465);
  const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: {
      user: process.env.SMTP_USER!.trim(),
      // Google shows app passwords in groups of four with spaces
      pass: host === 'smtp.gmail.com' ? process.env.SMTP_PASS!.replace(/\s+/g, '') : process.env.SMTP_PASS!.trim(),
    },
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 12_000,
  });
  return transport;
}

export async function sendMail(mail: Mail): Promise<void> {
  if (testSender) {
    testSender(mail);
    return;
  }
  if (!isMailConfigured()) {
    if (isProduction()) throw new Error('Email is not configured (SMTP_USER / SMTP_PASS)');
    console.log(`[mail] not configured, so here it is:\n  to: ${mail.to}\n  ${mail.subject}\n  ${mail.text.replace(/\n/g, '\n  ')}`);
    return;
  }
  const from = process.env.MAIL_FROM?.trim() || `Brainbow <${process.env.SMTP_USER!.trim()}>`;
  await getTransport().sendMail({ from, to: mail.to, subject: mail.subject, text: mail.text, html: mail.html });
}
