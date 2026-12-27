import type { PoolQuestion } from './protocol';

/** Questions about 20 species, the easiest first. */
export function makePool(size = 100): PoolQuestion[] {
  return Array.from({ length: size }, (_, index) => {
    const bird = index % 20;
    return {
      card: `photo-${String(index)}-full`,
      photo: `photo-${String(index)}`,
      taxon: `bird-${String(bird)}`,
      way: 'look-alikes',
      choices: [`bird-${String(bird)}`, `bird-${String((bird + 1) % 20)}`],
      right: 10 + Math.floor(index / 5),
      unknown: 2,
    };
  });
}
