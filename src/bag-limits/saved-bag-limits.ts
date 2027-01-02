import { z } from 'zod';
import { idSchema, bagSchema, limitRuleSchema } from '../content/schema';
import { mostBirds, type BagLimits } from './bag-limits';
import { loadValue, saveValue } from '../storage/saved-value';

const storageKey = 'duckdeck.bag-limits';

const limitSchema = z.int().min(0).max(mostBirds).nullable();

const tableSchema = z.object({
  region: idSchema,
  stored: z.object({ season: z.string(), checked: z.string() }).nullable(),
  bags: z.array(
    bagSchema.omit({ sources: true }).extend({
      limit: limitSchema,
      rules: z.array(
        limitRuleSchema
          .omit({ sources: true })
          .extend({ limit: limitSchema, added: z.literal(true).optional() }),
      ),
    }),
  ),
  confirmed: z.iso.datetime().nullable(),
});

/** The tables of every place that the player has chosen, so that changes are not lost. */
export interface SavedBagLimits {
  /** The place chosen last, or null before the first choice. */
  region: string | null;
  tables: BagLimits[];
}

const savedSchema = z.object({ region: idSchema.nullable(), tables: z.array(tableSchema) });

const none: SavedBagLimits = { region: null, tables: [] };

/** The bag limits saved on this device. */
export function loadBagLimits(): SavedBagLimits {
  return loadValue(storageKey, savedSchema) ?? none;
}

/** Saves the bag limits on this device. Returns false when the browser does not allow it. */
export function saveBagLimits(limits: SavedBagLimits): boolean {
  return saveValue(storageKey, limits);
}
