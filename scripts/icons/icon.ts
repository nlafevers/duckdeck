import { crc32, deflateSync } from 'node:zlib';

/*
 * DuckDeck's icon, the head of a drake Mallard, as shapes on a square of 100 by 100. The build draws
 * the image files from it, because the repository holds no images (AGENTS.md).
 */

type Point = [x: number, y: number];

interface Shape {
  color: string;
  /** An SVG path of absolute M, L, C, and Z commands. */
  path: string;
}

/** Everything that matters stays inside the middle 80%, because phones cut icons into shapes. */
const shapes: readonly Shape[] = [
  { color: '#c9b98f', path: 'M0 0 L100 0 L100 100 L0 100 Z' },
  // Breast, neck ring, and head.
  { color: '#6b3f2a', path: 'M41 72 L74 72 C82 80 88 90 90 100 L30 100 C32 88 36 79 41 72 Z' },
  { color: '#ffffff', path: 'M42 66 C52 70 64 70 74 65 L76 73 C64 79 50 79 40 74 Z' },
  {
    color: '#1f5c40',
    path: 'M42 67 C45 61 43 58 39 53 C30 43 36 21 56 20 C74 19 80 33 77 47 C75 55 73 60 74 66 C64 71 52 71 42 67 Z',
  },
  // Bill and its dark tip.
  {
    color: '#e8b830',
    path: 'M37 34 C33 39 27 43 18 45 C12 46 12 52 18 53 C26 55 35 55 41 54 C44 48 42 39 37 34 Z',
  },
  { color: '#1d2620', path: 'M18 45 C12 46 12 52 18 53 C20 51 20 47 18 45 Z' },
  // Eye.
  { color: '#1d2620', path: 'M54 33 C60 33 60 41 54 41 C48 41 48 33 54 33 Z' },
  { color: '#ffffff', path: 'M55 34.5 C57 34.5 57 37 55 37 C53 37 53 34.5 55 34.5 Z' },
];

export function drawSvg(): string {
  const paths = shapes.map(({ color, path }) => `<path fill="${color}" d="${path}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${paths}</svg>`;
}

const curveSteps = 24;

/** Turns a path into the corners of a polygon. */
function flatten(path: string): Point[] {
  const points: Point[] = [];
  for (const [, command = '', rest = ''] of path.matchAll(/([A-Z])([^A-Z]*)/g)) {
    const numbers = rest.trim().split(/\s+/).map(Number);
    const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = numbers;
    if (command === 'M' || command === 'L') points.push([a, b]);
    else if (command === 'C') {
      const [x, y] = points.at(-1) ?? [0, 0];
      for (let step = 1; step <= curveSteps; step++) {
        const t = step / curveSteps;
        const u = 1 - t;
        const mix = (p0: number, p1: number, p2: number, p3: number) =>
          u ** 3 * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t ** 3 * p3;
        points.push([mix(x, a, c, e), mix(y, b, d, f)]);
      }
    } else if (command !== 'Z') throw new Error(`Unknown path command: ${command}`);
  }
  return points;
}

/** Each pixel is the average of this many rows and columns, for smooth edges. */
const samples = 4;

/** Draws the icon as rows of red, green, and blue bytes. */
function rasterize(size: number): Buffer {
  const width = size * samples;
  const colors = shapes.map(({ color }) => Buffer.from(color.slice(1), 'hex'));
  const canvas = new Uint8Array(width * width);

  for (const [index, { path }] of shapes.entries()) {
    const points = flatten(path).map(([x, y]): Point => [(x * width) / 100, (y * width) / 100]);
    for (let row = 0; row < width; row++) {
      const y = row + 0.5;
      const crossings = points
        .flatMap(([x1, y1], corner) => {
          const [x2, y2] = points[(corner + 1) % points.length] ?? [x1, y1];
          return y1 <= y === y2 <= y ? [] : [x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)];
        })
        .sort((a, b) => a - b);
      for (let pair = 0; pair + 1 < crossings.length; pair += 2) {
        const [from = 0, to = 0] = crossings.slice(pair, pair + 2).map(Math.round);
        canvas.fill(index, row * width + from, row * width + to);
      }
    }
  }

  const pixels = Buffer.alloc(size * size * 3);
  for (let pixel = 0; pixel < size * size; pixel++) {
    const top = Math.floor(pixel / size) * samples;
    const left = (pixel % size) * samples;
    for (let channel = 0; channel < 3; channel++) {
      let sum = 0;
      for (let y = top; y < top + samples; y++) {
        for (let x = left; x < left + samples; x++) {
          sum += colors[canvas[y * width + x] ?? 0]?.[channel] ?? 0;
        }
      }
      pixels[pixel * 3 + channel] = Math.round(sum / samples ** 2);
    }
  }
  return pixels;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}

export function drawPng(size: number): Buffer {
  const pixels = rasterize(size);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  // 8 bits for each of red, green, and blue.
  header.set([8, 2], 8);
  // Every row starts with a zero: its bytes are stored as they are.
  const rows = Array.from({ length: size }, (_, row) =>
    Buffer.concat([Buffer.alloc(1), pixels.subarray(row * size * 3, (row + 1) * size * 3)]),
  );
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(Buffer.concat(rows), { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}
