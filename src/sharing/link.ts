import { observationSchema } from './protocol';

/** The number of the observation in a link that a player pasted, or null. */
export function readObservation(text: string): number | null {
  const [, digits] =
    /^\s*(\d+)\s*$/.exec(text) ?? /\binaturalist\.[\w.]+\/observations\/(\d+)/i.exec(text) ?? [];
  return observationSchema.safeParse(Number(digits)).data ?? null;
}
