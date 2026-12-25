import { z } from 'zod';
import { appVersion } from '../app-version';
import { idSchema, type Taxon } from '../content/schema';
import { traits } from '../content/traits';
import type { Answer } from '../engine/answer';
import type { Asked, SpeciesWay } from '../engine/difficulty';
import { engineVersion } from '../engine/version';
import { limitsOf, type AnsweredQuestion } from './question';

/*
 * One answer, as kept in the attempt log (DESIGN.md §5.1, D-026, D-037). The Phase 3 server will
 * accept the same records, so any change to these fields needs a new format version.
 */

const sharedFields = {
  id: z.uuid(),
  /** Shared by all answers in the same round. */
  round: z.uuid(),
  pack: idSchema,
  packVersion: z.string(),
  card: idSchema,
  /** The right species. */
  taxon: idSchema,
  answeredAt: z.iso.datetime(),
  /** Time from the photo appearing to the answer. */
  responseMs: z.int().nonnegative(),
};

/** Written before DD-1.8, when every question had choices. */
const attemptV1Schema = z.strictObject({
  formatVersion: z.literal(1),
  ...sharedFields,
  mode: z.enum(['standard']),
  /** Whether every part of the answer was right. */
  correct: z.boolean(),
  /** Always 1. Levels were dropped before there was a second one. */
  level: z.int().min(1).max(5),
  choices: z.array(idSchema).min(2),
  answer: idSchema,
});

/** What questions asked about besides the species, before there were forms. */
const earlierTraits = ['sex', 'age', 'eclipse'] as const;

const traitsSchema = z.strictObject({
  sex: z.enum(['drake', 'hen']).optional(),
  age: z.enum(['adult', 'young']).optional(),
  eclipse: z.enum(['yes', 'no']).optional(),
});

/** Written from DD-1.8 until DD-1.15. */
const attemptV2Schema = z.strictObject({
  formatVersion: z.literal(2),
  ...sharedFields,
  mode: z.enum(['standard']),
  /** Whether every part of the answer was right. */
  correct: z.boolean(),
  /** What the question asked. */
  type: z.enum(['species', 'species-age', 'species-sex', 'full']),
  /** How hard the question was, on a scale that is no longer used. */
  difficulty: z.int(),
  /** The right answers about the traits asked for. */
  traits: traitsSchema,
  /** What the player answered about them. */
  answerTraits: traitsSchema,
  format: z.enum(['choice', 'typed']),
  /** The taxa offered, in the order shown. Empty when the player types. */
  choices: z.array(idSchema),
  timeLimitMs: z.int().positive().nullable(),
  /** The taxon the player answered, or null when they did not know or ran out of time. */
  answer: idSchema.nullable(),
});

const attemptPartSchema = z.strictObject({
  subject: z.enum(['species', ...earlierTraits]),
  way: z.enum(['unlike', 'same-group', 'look-alikes', 'typed', 'typed-with-suggestions', 'both']),
  /** The answers offered, in the order shown. Empty when the player types. */
  choices: z.array(z.string()),
  /** The right answer. */
  expected: z.string(),
  /** The player's answer, or null when they did not know. */
  given: z.string().nullable(),
  /** What the part earned. It never changes afterward, even when its difficulty does (D-040). */
  points: z.number().nonnegative(),
});

const detailedFields = {
  ...sharedFields,
  /** A random ID, the same for all answers from this device. It says nothing about the person. */
  player: z.uuid(),
  photo: idSchema,
  parts: z.array(attemptPartSchema).min(1),
  /** Exactly what the player typed, or null when they picked from choices. */
  typed: z.string().nullable(),
  /** Help that the player took. */
  hints: z.array(z.enum(['suggestion', 'which-one'])),
  /** How long the player could answer, and how long the photo showed. Null for no limit. */
  answerLimitMs: z.int().positive().nullable(),
  photoLimitMs: z.int().positive().nullable(),
  appVersion: z.string(),
  engineVersion: z.int().positive(),
};

/** Written by DD-1.15, when there was only one mode. */
const attemptV3Schema = z.strictObject({
  formatVersion: z.literal(3),
  ...detailedFields,
  mode: z.enum(['learning']),
});

export const modes = ['learning', 'id-challenge'] as const;
export type Mode = (typeof modes)[number];

const modeFields = {
  ...detailedFields,
  mode: z.enum(modes),
  /** The birds that a challenge drew from, which the player knew. Null in learning mode. */
  birdSet: idSchema.nullable(),
  /** The photo of another bird that was shown beside this one after a miss. */
  comparedWith: idSchema.nullable(),
};

/** Written from DD-1.9 until DD-2.1. */
const attemptV4Schema = z.strictObject({ formatVersion: z.literal(4), ...modeFields });

/** Questions can also ask about the form of a species (D-076). */
const attemptV5Schema = z.strictObject({
  formatVersion: z.literal(5),
  ...modeFields,
  parts: z.array(attemptPartSchema.extend({ subject: z.enum(['species', ...traits]) })).min(1),
});

export const attemptSchema = z.discriminatedUnion('formatVersion', [
  attemptV1Schema,
  attemptV2Schema,
  attemptV3Schema,
  attemptV4Schema,
  attemptV5Schema,
]);
export type Attempt = z.infer<typeof attemptSchema>;
type EarlierAttempt = Extract<Attempt, { formatVersion: 1 | 2 }>;

/**
 * An answer as testers share it (D-064). Reading one drops the device's random ID, which the tester
 * code replaces, and the exact text that the player typed, because people can type anything.
 */
const unshared = { player: true, typed: true } as const;
export const sharedAttemptSchema = z.discriminatedUnion('formatVersion', [
  attemptV1Schema,
  attemptV2Schema,
  attemptV3Schema.omit(unshared).strip(),
  attemptV4Schema.omit(unshared).strip(),
  attemptV5Schema.omit(unshared).strip(),
]);
export type SharedAttempt = z.infer<typeof sharedAttemptSchema>;

function isEarlier(attempt: Attempt | SharedAttempt): attempt is EarlierAttempt {
  return attempt.formatVersion < 3;
}

/** The mode that an answer comes from. There was only one before DD-1.9. */
export function modeOf(attempt: Attempt | SharedAttempt): Mode {
  return isEarlier(attempt) ? 'learning' : attempt.mode;
}

/** The points for each part. Answers from before DD-1.15 have none (D-048). */
export function listPoints(attempt: Attempt): { points: number }[] {
  return isEarlier(attempt) ? [] : attempt.parts;
}

export interface AttemptContext {
  mode: Mode;
  /** The birds that a challenge drew from. */
  birdSet: string | null;
  player: string;
  round: string;
  responseMs: number;
  answeredAt: Date;
}

export function createAttempt(
  { question, response, parts, comparedWith }: AnsweredQuestion,
  { mode, birdSet, player, round, responseMs, answeredAt }: AttemptContext,
): Attempt {
  const { card, source, taxon } = question;
  const { answerMs, photoMs } = limitsOf(question);
  return {
    formatVersion: 5,
    id: crypto.randomUUID(),
    player,
    round,
    mode,
    birdSet,
    pack: source.pack,
    packVersion: source.packVersion,
    card: card.id,
    photo: card.photo,
    taxon: taxon.id,
    parts: parts.map(({ asked, choices, expected, given, points }) => ({
      subject: asked.subject,
      way: asked.way,
      choices: [...choices],
      expected,
      given,
      points,
    })),
    typed: response.typed,
    hints: [...response.hints],
    comparedWith: comparedWith?.photo.id ?? null,
    answerLimitMs: answerMs,
    photoLimitMs: photoMs,
    appVersion,
    engineVersion,
    answeredAt: answeredAt.toISOString(),
    responseMs: Math.max(0, Math.round(responseMs)),
  };
}

/** Whether the species was right, even if another part of the answer was not. */
export function namedSpecies(attempt: Attempt): boolean {
  if (isEarlier(attempt)) return attempt.answer === attempt.taxon;
  return attempt.parts.some(
    ({ subject, given }) => subject === 'species' && given === attempt.taxon,
  );
}

type KnownTaxa = ReadonlyMap<string, Pick<Taxon, 'id' | 'group' | 'lookAlikes'>>;

/** Turns a saved answer in any format into what the engine learns from. */
export function toAnswer(attempt: Attempt | SharedAttempt, taxa: KnownTaxa): Answer {
  return {
    card: attempt.card,
    mode: modeOf(attempt) === 'learning' ? 'learning' : 'challenge',
    comparedWith: 'comparedWith' in attempt ? attempt.comparedWith : null,
    answeredAt: Date.parse(attempt.answeredAt),
    parts: isEarlier(attempt)
      ? listEarlierParts(attempt, taxa)
      : attempt.parts.map(({ subject, way, choices, expected, given }) => ({
          asked: {
            subject,
            way,
            ...readLimits(attempt.answerLimitMs, attempt.photoLimitMs),
          },
          choices,
          given,
          right: given === expected,
        })),
  };
}

function readLimits(answerMs: number | null, photoMs: number | null): Pick<Asked, 'limits'> {
  return answerMs === null && photoMs === null ? {} : { limits: { answerMs, photoMs } };
}

function listEarlierParts(attempt: EarlierAttempt, taxa: KnownTaxa): Answer['parts'] {
  const { taxon, answer, choices } = attempt;
  const limits = readLimits(attempt.formatVersion === 2 ? attempt.timeLimitMs : null, null);
  const species = {
    asked: { subject: 'species', way: findEarlierWay(attempt, taxa), ...limits },
    choices,
    given: answer,
    right: answer === taxon,
  } as const;
  if (attempt.formatVersion === 1) return [species];
  const others = earlierTraits.flatMap((trait) => {
    const given = attempt.answerTraits[trait];
    // Players who did not know the species were not asked for more.
    if (given === undefined) return [];
    const asked = { subject: trait, way: 'both', ...limits } as const;
    // Only the number of choices matters, and there were always two.
    return [{ asked, choices: ['', ''], given, right: given === attempt.traits[trait] }];
  });
  return [species, ...others];
}

/** Earlier formats do not say how the wrong choices were drawn, but the choices show it. */
function findEarlierWay({ taxon, choices }: EarlierAttempt, taxa: KnownTaxa): SpeciesWay {
  // Typing always suggested names then.
  if (choices.length === 0) return 'typed-with-suggestions';
  const right = taxa.get(taxon);
  const hasSimilar = choices.some((id) => {
    const isSameGroup = right !== undefined && taxa.get(id)?.group === right.group;
    return id !== taxon && (isSameGroup || right?.lookAlikes.includes(id));
  });
  if (!hasSimilar) return 'unlike';
  return choices.length > 4 ? 'look-alikes' : 'same-group';
}
