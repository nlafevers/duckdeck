import type { StartingLevel } from '../engine/player';

export const startingQuestion = 'How well do you know ducks?';

export const startingLevels: readonly {
  level: StartingLevel;
  label: string;
  description: string;
}[] = [
  {
    level: 'beginner',
    label: 'I’m new to ducks',
    description: 'A Mallard drake, and not many more.',
  },
  {
    level: 'average',
    label: 'I know the common ones',
    description: 'Most drakes, and some hens.',
  },
  {
    level: 'expert',
    label: 'I know them well',
    description: 'Hens and young birds too, and birds in flight.',
  },
];
