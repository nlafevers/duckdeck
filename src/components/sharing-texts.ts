import type { Refusal } from '../sharing/protocol';

/** Why DuckDeck cannot use a photo, and what the player can do about it. */
export const refusalTexts: Record<Refusal, string> = {
  missing: 'There is no such observation on iNaturalist. Check the link.',
  casual:
    'iNaturalist lists this observation as “casual”. Usually the date or the place is missing, or the bird is marked as captive. DuckDeck needs wild birds.',
  'other-bird':
    'This is not a species that DuckDeck has. If you named only a group, such as “ducks”, add the species on iNaturalist and share the link again.',
  license:
    'None of these photos has a license that DuckDeck can use, so nothing was shared. Change it to CC BY or CC0 on iNaturalist, as described in step 2, and share the link again.',
  unreachable: 'iNaturalist does not answer right now. Try again later.',
};
