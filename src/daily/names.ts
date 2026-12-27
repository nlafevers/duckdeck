import type { Random } from '../game/random';

/*
 * Made-up names for the leaderboard, such as "Quiet Pintail 42". Players pick one and never type
 * one, so that no name can say who somebody is, or hurt anybody (D-095, D-104).
 */

const adjectives = [
  ...['Alert', 'Bold', 'Brave', 'Bright', 'Calm', 'Cheerful', 'Clever', 'Curious', 'Daring'],
  ...['Eager', 'Early', 'Friendly', 'Frosty', 'Gentle', 'Golden', 'Happy', 'Jolly', 'Keen'],
  ...['Lively', 'Lucky', 'Mellow', 'Merry', 'Mighty', 'Misty', 'Nimble', 'Patient', 'Quick'],
  ...['Quiet', 'Sharp', 'Silver', 'Sleepy', 'Speedy', 'Steady', 'Stormy', 'Sunny', 'Swift'],
  ...['Wandering', 'Windy', 'Wise', 'Witty'],
];

const birds = [
  ...['Brant', 'Bufflehead', 'Canvasback', 'Coot', 'Crane', 'Eider', 'Gadwall', 'Goldeneye'],
  ...['Goose', 'Grebe', 'Harlequin', 'Heron', 'Loon', 'Mallard', 'Merganser', 'Pintail', 'Rail'],
  ...['Scaup', 'Scoter', 'Shoveler', 'Snipe', 'Swan', 'Teal', 'Wigeon'],
];

/** Two digits, without numbers that stand for something else. */
const numbers = Array.from({ length: 90 }, (_, index) => index + 10).filter(
  (number) => ![69, 88].includes(number),
);

export const nameCount = adjectives.length * birds.length * numbers.length;

export function createPlayerName(random: Random = Math.random): string {
  return [adjectives, birds, numbers]
    .map((list) => String(list[Math.floor(random() * list.length)]))
    .join(' ');
}

/** Whether a name comes from the lists. */
export function isPlayerName(name: string): boolean {
  const [adjective = '', bird = '', number = '', ...rest] = name.split(' ');
  return (
    rest.length === 0 &&
    adjectives.includes(adjective) &&
    birds.includes(bird) &&
    numbers.some((known) => String(known) === number)
  );
}
