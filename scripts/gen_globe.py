"""Paints the pictures Globe Drop wraps round its globe: js/games/globe/sat*.webp.
   Run from the project root: python scripts/gen_globe.py <folder for the downloads>
   Needs Pillow and numpy. The source is NASA's Blue Marble with terrain and sea floor (public domain), which is close to black in
   places, so it is graded here: deep blue water that gets lighter over the coastal shelves, green forests and plains, tan deserts,
   white ice. Change the numbers in grade(), run it again, and rename the files (NAME here and in js/games/globe.js) so that nobody
   gets a mix of old and new pieces from their browser's cache."""
import os, sys, urllib.request
import numpy as np
from PIL import Image, ImageFilter

NAME = 'sat'
OUT = 'js/games/globe'
WMS = ('https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1'
       '&LAYERS=BlueMarble_ShadedRelief_Bathymetry&SRS=EPSG:4326&BBOX=%d,%d,%d,%d&WIDTH=4096&HEIGHT=4096&FORMAT=image/jpeg')

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def ramp(x, stops):
    """colour at x along [(position, (r, g, b)), ...]"""
    p = [s[0] for s in stops]
    return np.stack([np.interp(x, p, [s[1][c] for s in stops]) for c in range(3)], -1)

def grade(px):
    a = px.astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    lum = .3 * r + .59 * g + .11 * b
    # how much of a pixel is water: blue well above red, and not bright like ice
    water = smooth(.16, .42, (b - r) / (b + 6)) * (1 - smooth(120, 175, lum))
    water = np.maximum(water, smooth(-3, 3, b - r) * (1 - smooth(16, 32, lum)))    # deep lakes are nearly black in the source
    sea = ramp(b, [(0, (12, 38, 78)), (25, (14, 44, 88)), (60, (18, 56, 106)), (105, (25, 72, 127)), (150, (34, 92, 148)), (200, (66, 130, 178))])
    # land: lift the shadows, then pull everything that is not desert, rock or ice towards green
    v = 255 * (np.clip(a / 255, 0, 1) ** .66)
    lv = .3 * v[..., 0] + .59 * v[..., 1] + .11 * v[..., 2]
    grey = 1 - (a.max(-1) - a.min(-1)) / (a.max(-1) + 1)                 # near 1 for ice and bare rock
    veg = smooth(-30, 10, g - r + (88 - lum) * .3) * (1 - smooth(.72, .9, grey) * smooth(90, 140, lum))
    green = ramp(lv, [(0, (16, 34, 18)), (60, (38, 74, 36)), (100, (66, 114, 52)), (140, (112, 150, 78)), (185, (164, 178, 116)), (255, (240, 242, 236))])
    m = lv[..., None]
    dry = np.clip(m + (v - m) * 1.12, 0, 255) * np.array([.95, .93, .86], np.float32)
    white = smooth(165, 215, lum)[..., None] * smooth(.75, .92, grey)[..., None]
    dry = dry * (1 - white) + np.clip(v * np.array([.955, .975, 1.], np.float32) * .97, 0, 246) * white
    k = (veg * .86)[..., None]
    land = dry * (1 - k) + green * k
    w = water[..., None]
    return np.clip(land * (1 - w) + sea * w + .5, 0, 255).astype(np.uint8)

def main(folder):
    os.makedirs(folder, exist_ok=True)
    world = Image.new('RGB', (8192, 4096))
    for row in (0, 1):
        for col in range(4):
            f = os.path.join(folder, 's%d%d.jpg' % (row, col))
            if not os.path.exists(f):
                w, s = -180 + col * 90, -row * 90
                urllib.request.urlretrieve(WMS % (w, s, w + 90, s + 90), f)
            im = Image.open(f).convert('RGB')
            assert im.size == (4096, 4096), f
            world.paste(Image.fromarray(grade(np.asarray(im))).resize((2048, 2048), Image.LANCZOS), (col * 2048, row * 2048))
    # bring out the mountains. Done on the whole world, with some of the other side added at each end, so no piece shows an edge
    wide = Image.new('RGB', (8320, 4096))
    for x in (-8128, 64, 8256): wide.paste(world, (x, 0))
    world = wide.filter(ImageFilter.UnsharpMask(radius=7, percent=55, threshold=0)).crop((64, 0, 8256, 4096))
    for row in (0, 1):
        for col in range(4):
            t = world.crop((col * 2048, row * 2048, col * 2048 + 2048, row * 2048 + 2048))
            t.save('%s/%s%d%d.webp' % (OUT, NAME, row, col), quality=76, method=6)
    world.resize((4096, 2048), Image.LANCZOS).save('%s/%s.webp' % (OUT, NAME), quality=76, method=6)

if __name__ == '__main__':
    main(sys.argv[1])
