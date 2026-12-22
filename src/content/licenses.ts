import type { PhotoLicense } from './schema';

/** How each accepted license is named and linked in photo credits. */
export const licenseLinks: Record<PhotoLicense, { name: string; url: string }> = {
  'public-domain': {
    name: 'Public domain',
    url: 'https://creativecommons.org/publicdomain/mark/1.0/',
  },
  'CC0-1.0': { name: 'CC0 1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
  'CC-BY-1.0': { name: 'CC BY 1.0', url: 'https://creativecommons.org/licenses/by/1.0/' },
  'CC-BY-2.0': { name: 'CC BY 2.0', url: 'https://creativecommons.org/licenses/by/2.0/' },
  'CC-BY-2.5': { name: 'CC BY 2.5', url: 'https://creativecommons.org/licenses/by/2.5/' },
  'CC-BY-3.0': { name: 'CC BY 3.0', url: 'https://creativecommons.org/licenses/by/3.0/' },
  'CC-BY-4.0': { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
};
