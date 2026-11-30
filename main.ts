// Cutest Cat Picture Showdown — make.fun entry
// A procedurally drawn kitten peeking out of a cardboard box, rendered
// pixel by pixel with signed-distance shapes and encoded as a PNG by hand
// (node:zlib deflate + IHDR/IDAT/IEND chunks). No network, no randomness,
// fully deterministic: the same bytes every run.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 768;
const H = 768;

type RGB = [number, number, number];

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function mix(c1: RGB, c2: RGB, t: number): RGB {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}

// Smooth anti-aliased coverage from a signed distance (d < 0 means inside).
function cover(d: number, aa = 1.6): number {
  return clamp(0.5 - d / (2 * aa), 0, 1);
}

function sdCircle(px: number, py: number, cx: number, cy: number, r: number): number {
  return Math.hypot(px - cx, py - cy) - r;
}

function sdEllipse(px: number, py: number, cx: number, cy: number, rx: number, ry: number): number {
  const dx = (px - cx) / rx;
  const dy = (py - cy) / ry;
  return (Math.hypot(dx, dy) - 1) * Math.min(rx, ry);
}

function sdRoundBox(px: number, py: number, cx: number, cy: number, hw: number, hh: number, r: number): number {
  const qx = Math.abs(px - cx) - (hw - r);
  const qy = Math.abs(py - cy) - (hh - r);
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
}

function sdSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = clamp(t, 0, 1);
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// Distance to a polygon (negative inside). Standard winding + edge distance.
function sdPolygon(px: number, py: number, pts: [number, number][]): number {
  let minD = Infinity;
  let inside = false;
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % pts.length];
    minD = Math.min(minD, sdSegment(px, py, ax, ay, bx, by));
    if (ay > py !== by > py) {
      const xInt = ax + ((py - ay) * (bx - ax)) / (by - ay);
      if (px < xInt) inside = !inside;
    }
  }
  return inside ? -minD : minD;
}

function rotate(px: number, py: number, cx: number, cy: number, ang: number): [number, number] {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const dx = px - cx;
  const dy = py - cy;
  return [cx + dx * c - dy * s, cy + dx * s + dy * c];
}

// ---------------------------------------------------------------- palette
const CREAM_TOP: RGB = [255, 240, 216];
const CREAM_BOT: RGB = [255, 214, 178];
const GLOW: RGB = [255, 247, 196];
const FUR: RGB = [246, 169, 78];
const FUR_DARK: RGB = [224, 123, 40];
const FUR_LIGHT: RGB = [255, 246, 232];
const PINK: RGB = [255, 158, 187];
const NOSE: RGB = [242, 109, 125];
const BLUSH: RGB = [255, 159, 178];
const BOX: RGB = [198, 138, 75];
const BOX_DARK: RGB = [169, 111, 53];
const BOX_INNER: RGB = [138, 90, 40];
const INK: RGB = [43, 26, 18];
const IRIS: RGB = [232, 145, 45];
const WHISKER: RGB = [122, 74, 33];
const WHITE: RGB = [255, 255, 255];
const LILAC: RGB = [196, 160, 232];
const ROSE: RGB = [244, 120, 150];

// Small heart shape (two circles + triangle) drawn with SDF union.
function heartCover(px: number, py: number, cx: number, cy: number, s: number): number {
  const d1 = sdCircle(px, py, cx - s * 0.32, cy - s * 0.18, s * 0.36);
  const d2 = sdCircle(px, py, cx + s * 0.32, cy - s * 0.18, s * 0.36);
  const tri: [number, number][] = [
    [cx - s * 0.62, cy - s * 0.05],
    [cx + s * 0.62, cy - s * 0.05],
    [cx, cy + s * 0.72],
  ];
  const d3 = sdPolygon(px, py, tri);
  return cover(Math.min(d1, d2, d3));
}

// ---------------------------------------------------------------- scene
function pixelColor(x: number, y: number): RGB {
  // Background: warm vertical gradient + soft sun glow behind the kitten.
  const t = y / (H - 1);
  let col: RGB = mix(CREAM_TOP, CREAM_BOT, t);
  const glow = Math.exp(-(Math.hypot(x - 384, y - 360) ** 2) / (2 * 300 * 300));
  col = mix(col, GLOW, glow * 0.55);

  // Faint polka dots in the background.
  const dot =
    cover(sdCircle(x, y, 120, 150, 14), 2) * 0.5 +
    cover(sdCircle(x, y, 660, 120, 11), 2) * 0.5 +
    cover(sdCircle(x, y, 96, 480, 10), 2) * 0.5 +
    cover(sdCircle(x, y, 690, 470, 13), 2) * 0.5;
  col = mix(col, [255, 255, 255], clamp(dot, 0, 1) * 0.35);

  // Floating hearts, faint and dreamy.
  col = mix(col, ROSE, heartCover(x, y, 150, 210, 16) * 0.35);
  col = mix(col, ROSE, heartCover(x, y, 632, 250, 13) * 0.35);
  col = mix(col, PINK, heartCover(x, y, 90, 330, 10) * 0.3);

  // Butterfly, top right — a fresh little friend.
  const bw = (cx: number, cy: number, s: number, ang: number): number => {
    const [rx, ry] = rotate(x, y, cx, cy, ang);
    const wing = Math.min(
      sdEllipse(rx, ry, cx - s * 0.55, cy - s * 0.25, s * 0.5, s * 0.42),
      sdEllipse(rx, ry, cx + s * 0.55, cy - s * 0.25, s * 0.5, s * 0.42),
      sdEllipse(rx, ry, cx - s * 0.42, cy + s * 0.35, s * 0.36, s * 0.3),
      sdEllipse(rx, ry, cx + s * 0.42, cy + s * 0.35, s * 0.36, s * 0.3),
    );
    return wing;
  };
  col = mix(col, LILAC, cover(bw(608, 168, 26, -0.35)) * 0.95);
  col = mix(col, ROSE, cover(sdEllipse(x, y, 588, 150, 7, 10)) * 0.9);
  col = mix(col, ROSE, cover(sdEllipse(x, y, 628, 150, 7, 10)) * 0.9);
  col = mix(col, INK, cover(sdSegment(x, y, 608, 152, 608, 186), 1.4) * 0.9);

  // --- Box interior (dark opening the kitten sits in) ---
  col = mix(col, BOX_INNER, cover(sdRoundBox(x, y, 384, 545, 268, 46, 18)) * 0.95);

  // --- Ears (behind the head) ---
  const earL: [number, number][] = [
    [238, 300],
    [258, 168],
    [352, 236],
  ];
  const earR: [number, number][] = [
    [530, 300],
    [510, 168],
    [416, 236],
  ];
  col = mix(col, FUR, cover(sdPolygon(x, y, earL)) * 0.98);
  col = mix(col, FUR, cover(sdPolygon(x, y, earR)) * 0.98);
  const innerL: [number, number][] = [
    [262, 268],
    [272, 196],
    [322, 240],
  ];
  const innerR: [number, number][] = [
    [506, 268],
    [496, 196],
    [446, 240],
  ];
  col = mix(col, PINK, cover(sdPolygon(x, y, innerL)) * 0.95);
  col = mix(col, PINK, cover(sdPolygon(x, y, innerR)) * 0.95);

  // --- Head ---
  col = mix(col, FUR, cover(sdCircle(x, y, 384, 380, 172)) * 0.98);

  // Forehead stripes.
  const stripe = (cx: number, cy: number, ang: number): number => {
    const [rx, ry] = rotate(x, y, cx, cy, ang);
    return sdRoundBox(rx, ry, cx, cy, 9, 26, 9);
  };
  col = mix(col, FUR_DARK, cover(stripe(384, 238, 0)) * 0.9);
  col = mix(col, FUR_DARK, cover(stripe(342, 246, 0.35)) * 0.9);
  col = mix(col, FUR_DARK, cover(stripe(426, 246, -0.35)) * 0.9);
  // Cheek stripes.
  col = mix(col, FUR_DARK, cover(stripe(232, 400, 1.1)) * 0.55);
  col = mix(col, FUR_DARK, cover(stripe(536, 400, -1.1)) * 0.55);

  // Cream muzzle + chest patch.
  col = mix(col, FUR_LIGHT, cover(sdEllipse(x, y, 384, 452, 96, 62)) * 0.95);
  col = mix(col, FUR_LIGHT, cover(sdEllipse(x, y, 384, 600, 120, 90)) * 0.95);

  // --- Eyes: big, round, amber, sparkling ---
  const eye = (cx: number, cy: number): void => {
    col = mix(col, WHITE, cover(sdCircle(x, y, cx, cy, 46)) * 0.98);
    col = mix(col, IRIS, cover(sdCircle(x, y, cx, cy + 2, 32)) * 0.98);
    col = mix(col, INK, cover(sdCircle(x, y, cx, cy + 2, 16)) * 0.98);
    col = mix(col, WHITE, cover(sdCircle(x, y, cx - 11, cy - 12, 9)) * 0.95);
    col = mix(col, WHITE, cover(sdCircle(x, y, cx + 12, cy + 12, 4)) * 0.9);
  };
  eye(318, 356);
  eye(450, 356);

  // --- Nose + mouth ---
  const nose: [number, number][] = [
    [366, 428],
    [402, 428],
    [384, 448],
  ];
  col = mix(col, NOSE, cover(sdPolygon(x, y, nose)) * 0.98);
  col = mix(col, WHITE, cover(sdCircle(x, y, 378, 432, 4)) * 0.8);
  // Little "w" mouth: two short curves under the nose.
  const mouth = Math.min(
    sdSegment(x, y, 384, 450, 366, 466),
    sdSegment(x, y, 366, 466, 352, 458),
    sdSegment(x, y, 384, 450, 402, 466),
    sdSegment(x, y, 402, 466, 416, 458),
  );
  col = mix(col, INK, cover(mouth, 1.2) * 0.85);

  // --- Blush ---
  col = mix(col, BLUSH, cover(sdEllipse(x, y, 262, 446, 30, 18)) * 0.55);
  col = mix(col, BLUSH, cover(sdEllipse(x, y, 506, 446, 30, 18)) * 0.55);

  // --- Whiskers ---
  const whisker = (ax: number, ay: number, bx: number, by: number): void => {
    col = mix(col, WHISKER, cover(sdSegment(x, y, ax, ay, bx, by), 1.1) * 0.75);
  };
  whisker(296, 428, 196, 408);
  whisker(298, 448, 202, 448);
  whisker(296, 468, 204, 488);
  whisker(472, 428, 572, 408);
  whisker(470, 448, 566, 448);
  whisker(472, 468, 564, 488);

  // --- Box front panel (covers the chest bottom) ---
  col = mix(col, BOX, cover(sdRoundBox(x, y, 384, 652, 274, 92, 14)) * 0.98);
  // Box top rim highlight.
  col = mix(col, [226, 168, 102], cover(sdRoundBox(x, y, 384, 566, 274, 8, 6)) * 0.9);
  // Tape strip down the middle.
  col = mix(col, BOX_DARK, cover(sdRoundBox(x, y, 384, 652, 14, 92, 4)) * 0.55);
  // Heart sticker on the box.
  col = mix(col, ROSE, heartCover(x, y, 384, 660, 26) * 0.95);

  // --- Paws draped over the box rim ---
  col = mix(col, FUR, cover(sdEllipse(x, y, 296, 572, 46, 30)) * 0.98);
  col = mix(col, FUR, cover(sdEllipse(x, y, 472, 572, 46, 30)) * 0.98);
  col = mix(col, FUR_LIGHT, cover(sdEllipse(x, y, 296, 584, 34, 16)) * 0.9);
  col = mix(col, FUR_LIGHT, cover(sdEllipse(x, y, 472, 584, 34, 16)) * 0.9);
  // Toe lines.
  const toe = (ax: number, ay: number, bx: number, by: number): void => {
    col = mix(col, FUR_DARK, cover(sdSegment(x, y, ax, ay, bx, by), 1.0) * 0.7);
  };
  toe(282, 566, 282, 590);
  toe(310, 566, 310, 590);
  toe(458, 566, 458, 590);
  toe(486, 566, 486, 590);

  // --- Little pink bow on the left ear + yarn ball by the box ---
  const bowL: [number, number][] = [
    [296, 236],
    [252, 210],
    [252, 254],
  ];
  const bowR: [number, number][] = [
    [296, 236],
    [336, 208],
    [340, 252],
  ];
  col = mix(col, ROSE, cover(sdPolygon(x, y, bowL)) * 0.95);
  col = mix(col, ROSE, cover(sdPolygon(x, y, bowR)) * 0.95);
  col = mix(col, [214, 80, 110], cover(sdCircle(x, y, 296, 234, 9)) * 0.95);
  // Yarn ball with a loose thread curling away.
  col = mix(col, [214, 80, 110], cover(sdCircle(x, y, 148, 706, 34)) * 0.98);
  const yarn = Math.min(
    sdSegment(x, y, 128, 682, 168, 706),
    sdSegment(x, y, 168, 706, 128, 730),
    sdSegment(x, y, 124, 700, 172, 700),
    sdSegment(x, y, 148, 676, 148, 736),
  );
  col = mix(col, [178, 58, 88], cover(yarn, 1.2) * 0.6);
  const thread = Math.min(
    sdSegment(x, y, 180, 712, 232, 700),
    sdSegment(x, y, 232, 700, 268, 716),
  );
  col = mix(col, [214, 80, 110], cover(thread, 1.2) * 0.85);

  // --- Gentle vignette ---
  const v = Math.hypot((x - 384) / 384, (y - 384) / 384);
  col = mix(col, [120, 60, 30], clamp((v - 1.05) * 0.35, 0, 0.12));

  return col;
}

// ---------------------------------------------------------------- PNG writer
const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(rgb: Uint8Array, width: number, height: number): Buffer {
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 3)] = 0; // filter: none
    raw.set(rgb.subarray(y * width * 3, (y + 1) * width * 3), y * (1 + width * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- main
function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  const rgb = new Uint8Array(W * H * 3);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const [r, g, b] = pixelColor(x, y);
      const i = (y * W + x) * 3;
      rgb[i] = clamp(Math.round(r), 0, 255);
      rgb[i + 1] = clamp(Math.round(g), 0, 255);
      rgb[i + 2] = clamp(Math.round(b), 0, 255);
    }
  }
  const png = encodePng(rgb, W, H);
  const outPath = join(outDir, "entry.png");
  writeFileSync(outPath, png);
  console.log(`wrote ${outPath} (${png.length} bytes, ${W}x${H})`);
}

main();
