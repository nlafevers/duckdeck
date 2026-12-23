import type { Plugin } from 'vite';
import { drawPng, drawSvg } from './icon';

/** iPhones ask for this size, and do not read the icons of the web app manifest. */
const appleSize = 180;
const svgFile = 'icon.svg';
const pngFile = (size: number) => `icon-${String(size)}.png`;

/** The icons for the web app manifest. */
export const manifestIcons = [192, 512].flatMap((size) =>
  (['any', 'maskable'] as const).map((purpose) => ({
    src: pngFile(size),
    sizes: `${String(size)}x${String(size)}`,
    type: 'image/png',
    purpose,
  })),
);

/** Draws the app's icons for the site, and links to them from its page. */
export function appIcons(): Plugin {
  let base = '/';
  return {
    name: 'duckdeck-app-icons',
    apply: 'build',

    configResolved(config) {
      base = config.base;
    },

    generateBundle() {
      this.emitFile({ type: 'asset', fileName: svgFile, source: drawSvg() });
      for (const size of [appleSize, 192, 512]) {
        this.emitFile({ type: 'asset', fileName: pngFile(size), source: drawPng(size) });
      }
    },

    transformIndexHtml() {
      const link = (rel: string, file: string) => ({
        tag: 'link',
        attrs: { rel, href: `${base}${file}` },
      });
      return [link('icon', svgFile), link('apple-touch-icon', pngFile(appleSize))];
    },
  };
}
