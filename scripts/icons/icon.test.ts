import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { drawPng, drawSvg } from './icon';

describe('the app icon', () => {
  it('is a PNG image of the size asked for', () => {
    const png = drawPng(48);
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([48, 48]);
    const data = png.subarray(png.indexOf('IDAT') + 4, png.indexOf('IEND') - 8);
    const rows = inflateSync(data);
    expect(rows).toHaveLength(48 * (48 * 3 + 1));
    const colorAt = (x: number, y: number) => {
      const start = y * (48 * 3 + 1) + 1 + x * 3;
      return rows.subarray(start, start + 3).toString('hex');
    };
    expect(colorAt(0, 0)).toBe('c9b98f');
    expect(colorAt(31, 24)).toBe('1f5c40');
  });

  it('has the same shapes as an SVG image', () => {
    expect(drawSvg()).toContain('fill="#1f5c40"');
  });
});
