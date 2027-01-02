import { z } from 'zod';

/*
 * The content model from DESIGN.md §3. Each schema validates data at runtime and is also the
 * source of the matching TypeScript type. Cross-references between entities (for example, that a
 * look-alike exists) are checked in integrity.ts.
 */

/** Stable kebab-case ID, such as `mallard` or `canada-goose-dusky` (D-014). */
export const idSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'must be a kebab-case ID, such as "mallard"');

const textSchema = z.string().trim().min(1);
const httpsUrlSchema = z.url({ protocol: /^https$/, error: 'must be an https URL' });
const dateSchema = z.iso.date();

/** A publication or web page that content records cite. */
export const sourceSchema = z.strictObject({
  id: idSchema,
  title: textSchema,
  publisher: textSchema,
  url: httpsUrlSchema,
  accessed: dateSchema,
});
export type Source = z.infer<typeof sourceSchema>;

export const speciesGroupSchema = z.enum([
  'whistling-duck',
  'dabbler',
  'diver',
  'sea-duck',
  'merganser',
  'stiff-tail',
  'goose',
  'swan',
  'crane',
  'heron',
  'pelican',
  'rail',
  'shorebird',
  'loon',
  'grebe',
  'cormorant',
  'auk',
]);
export type SpeciesGroup = z.infer<typeof speciesGroupSchema>;

/** How easily a bird is mistaken for another species: a rough estimate, corrected by play. */
export const confusionSchema = z.enum(['low', 'medium', 'high']);
export type Confusion = z.infer<typeof confusionSchema>;

/**
 * A subspecies or population that the game asks about once the species is named, such as the Dusky
 * Canada Goose (D-076). Its ID is unique among the taxa too.
 */
export const formSchema = z.strictObject({
  id: idSchema,
  commonName: textSchema,
  /** What the choices say next to the name of the species, such as "Dusky". */
  shortName: textSchema,
  scientificName: z
    .string()
    .regex(/^[A-Z][a-z]+( [a-z]+){2}$/, 'must be a three-part scientific name'),
  inaturalistTaxonId: z.int().positive(),
  /** What tells it from the other forms of its species, in the project's own words. */
  fieldMarks: z.array(textSchema).min(1),
  sources: z.array(idSchema).min(1),
});
export type Form = z.infer<typeof formSchema>;

/** The answer for a bird that is known to be none of the listed forms. */
export const otherForm = 'other';

export const formsSchema = z
  .strictObject({
    listed: z.array(formSchema).min(1),
    /** Whether the species has forms that are not listed, which makes "other" a choice. */
    hasOthers: z.boolean(),
  })
  .refine(({ listed, hasOthers }) => hasOthers || listed.length > 1, {
    error: 'must leave a choice',
  });

/** A species. Cards name one as the answer (DESIGN.md §3.1). */
export const taxonSchema = z.strictObject({
  id: idSchema,
  commonName: textSchema,
  /** Names that hunters use, as typed answers. Several species can share one, such as "Bluebill". */
  otherNames: z.array(textSchema),
  scientificName: z.string().regex(/^[A-Z][a-z]+ [a-z]+$/, 'must be a two-part scientific name'),
  /** Forms that the game asks about; left out for species without any. */
  forms: formsSchema.optional(),
  group: speciesGroupSchema,
  /**
   * Whether drakes change to a dull plumage much like a hen's after breeding. In some ducks they
   * look about the same all year.
   */
  hasEclipse: z.boolean(),
  /** 4-letter banding code, or null where none exists. */
  bandingCode: z
    .string()
    .regex(/^[A-Z]{4}$/, 'must be a 4-letter banding code')
    .nullable(),
  /** iNaturalist taxon ID, or null for a species that iNaturalist does not list. */
  inaturalistTaxonId: z.int().positive().nullable(),
  lookAlikes: z.array(idSchema),
  confusion: z.strictObject({
    /** For males in breeding plumage. */
    breedingMale: confusionSchema,
    /** For females, young birds, and other plumages, and wherever the sex is unknown. */
    other: confusionSchema,
  }),
  /** Short notes shown by teaching feedback, written in the project's own words. */
  fieldMarks: z.array(textSchema).min(1),
  /** Publications that the names, look-alikes, and eclipse plumage come from. */
  sources: z.array(idSchema).min(1),
});
export type Taxon = z.infer<typeof taxonSchema>;

/**
 * Similar birds that players can practice telling apart in ID Challenge Mode. A round also draws
 * the look-alikes of these taxa, so they are not listed.
 */
export const lookAlikeGroupSchema = z.strictObject({
  id: idSchema,
  name: textSchema,
  taxa: z.array(idSchema).min(2),
});
export type LookAlikeGroup = z.infer<typeof lookAlikeGroupSchema>;

/** A group of taxa the player turns on or off (DESIGN.md §3.2). */
export const packSchema = z.strictObject({
  id: idSchema,
  name: textSchema,
  description: textSchema,
  taxa: z.array(idSchema).min(1),
});
export type Pack = z.infer<typeof packSchema>;

export const regionKindSchema = z.enum(['flyway', 'state', 'province', 'territory', 'zone']);
export type RegionKind = z.infer<typeof regionKindSchema>;

export const regionParentSchema = z.strictObject({
  region: idSchema,
  /** For a region split between parents: which part of it lies in this one. */
  part: textSchema.optional(),
});

/** A flyway, or a state, province, territory, or zone inside one or more parents. */
export const regionSchema = z.strictObject({
  id: idSchema,
  name: textSchema,
  kind: regionKindSchema,
  parents: z.array(regionParentSchema),
});
export type Region = z.infer<typeof regionSchema>;

/** A hierarchy of regions for one part of the world (D-008). */
export const regionSetSchema = z.strictObject({
  id: idSchema,
  name: textSchema,
  note: textSchema,
  sources: z.array(idSchema).min(1),
  regions: z.array(regionSchema).min(1),
});
export type RegionSet = z.infer<typeof regionSetSchema>;

export const abundanceSchema = z.enum(['common', 'uncommon', 'rare']);
export type Abundance = z.infer<typeof abundanceSchema>;

export const seasonSchema = z.enum(['spring', 'summer', 'fall', 'winter']);
export type Season = z.infer<typeof seasonSchema>;

/** How often a taxon occurs in a region. No record means it does not regularly occur there. */
export const taxonRegionSchema = z.strictObject({
  taxon: idSchema,
  region: idSchema,
  abundance: abundanceSchema,
  /** Seasons when the taxon is present; left out until sourced. */
  seasons: z.array(seasonSchema).min(1).optional(),
  sources: z.array(idSchema).min(1),
  note: textSchema,
});
export type TaxonRegion = z.infer<typeof taxonRegionSchema>;

/** Broad legal status of a taxon in a state and season, as training material only (D-009). */
export const regulationStatusSchema = z.enum([
  'huntable',
  /** Has a limit of its own, needs a permit, or falls under special rules. */
  'restricted',
  /** Without a season. */
  'closed',
  /** Protected by law, whatever the season. */
  'protected',
]);
export type RegulationStatus = z.infer<typeof regulationStatusSchema>;

const limitSchema = z.int().nonnegative();
const regulationSourcesSchema = z.array(idSchema).min(1, 'needs a source');

/** A limit within a bag, such as 2 hens among the Mallards. Several can apply to one bird. */
export const limitRuleSchema = z.strictObject({
  label: textSchema,
  taxa: z.array(idSchema).min(1),
  /** Counts only hens. */
  hensOnly: z.literal(true).optional(),
  /** The limit is for each species by itself, not for all of them together. */
  eachSpecies: z.literal(true).optional(),
  limit: limitSchema,
  /** For example, where or when the state allows more. */
  note: textSchema.optional(),
  sources: regulationSourcesSchema,
});
export type LimitRule = z.infer<typeof limitRuleSchema>;

/** Birds that share a daily limit, and the limits within it. */
export const bagSchema = z.strictObject({
  id: idSchema,
  name: textSchema,
  taxa: z.array(idSchema).min(1),
  limit: limitSchema,
  /** Whether hunting them needs a permit besides the usual license and stamps. */
  permit: z.literal(true).optional(),
  note: textSchema.optional(),
  rules: z.array(limitRuleSchema),
  sources: regulationSourcesSchema,
});
export type Bag = z.infer<typeof bagSchema>;

/** Birds that belong in no bag, and why. */
export const noBagSchema = z.strictObject({
  taxa: z.array(idSchema).min(1),
  status: regulationStatusSchema.exclude(['huntable']),
  reason: textSchema,
  sources: regulationSourcesSchema,
});
export type NoBag = z.infer<typeof noBagSchema>;

/** Birds that may not be hunted in any state. */
export const federalRegulationsSchema = z.strictObject({
  /** Hunting season, such as `2026-27`. */
  season: z.string().regex(/^\d{4}-\d{2}$/, 'must be a hunting season, such as "2026-27"'),
  /** When every entry was last compared with its sources. */
  checked: dateSchema,
  sources: z.array(sourceSchema).min(1),
  noBag: z.array(noBagSchema),
});
export type FederalRegulations = z.infer<typeof federalRegulationsSchema>;

/** The daily limits of one state in one season (D-043). */
export const stateRegulationsSchema = federalRegulationsSchema.extend({
  region: idSchema,
  bags: z.array(bagSchema).min(1),
});
export type StateRegulations = z.infer<typeof stateRegulationsSchema>;

/** The most that states may allow of some birds together. */
export const ceilingSchema = limitRuleSchema.omit({ eachSpecies: true, note: true }).extend({
  /** The only states it is for. Without them, it is for the whole region. */
  states: z.array(idSchema).min(1).optional(),
});
export type Ceiling = z.infer<typeof ceilingSchema>;

/** The federal limits of one flyway in one season. They only check the states' limits (D-108). */
export const federalCeilingsSchema = federalRegulationsSchema.omit({ noBag: true }).extend({
  region: idSchema,
  ceilings: z.array(ceilingSchema).min(1),
});
export type FederalCeilings = z.infer<typeof federalCeilingsSchema>;

/** The only licenses DuckDeck accepts (D-005). Do not extend this list without a new decision. */
export const photoLicenseSchema = z.enum([
  'public-domain',
  'CC0-1.0',
  'CC-BY-1.0',
  'CC-BY-2.0',
  'CC-BY-2.5',
  'CC-BY-3.0',
  'CC-BY-4.0',
]);
export type PhotoLicense = z.infer<typeof photoLicenseSchema>;

export const photoSourceSchema = z.enum([
  'inaturalist',
  'usfws',
  'wikimedia-commons',
  'us-government',
  'artsobservasjoner',
]);
export type PhotoSource = z.infer<typeof photoSourceSchema>;

/** Descriptive tags that later produce a card's starting difficulty (DESIGN.md §4.1). */
export const photoTagsSchema = z.strictObject({
  sex: z.enum(['male', 'female', 'mixed', 'unknown']),
  age: z.enum(['adult', 'juvenile', 'mixed', 'unknown']),
  plumage: z.enum(['breeding', 'eclipse', 'juvenile', 'other', 'unknown']),
  pose: z.enum(['swimming', 'standing', 'flying', 'other']),
  view: z.enum(['side', 'front', 'back', 'above', 'below']),
  light: z.enum(['good', 'flat', 'backlit', 'low']),
  distance: z.enum(['close', 'medium', 'far']),
  visibleFieldMarks: z.array(textSchema),
  /** The ID of a form, or "other". Left out when the form is not known. */
  form: idSchema.optional(),
});
export type PhotoTags = z.infer<typeof photoTagsSchema>;

/** The kinds of photos that players have to know to master a species (D-035). */
export const photoKindSchema = z.enum([
  'drake-water',
  'drake-flight',
  'hen-water',
  'hen-flight',
  'eclipse',
  'young',
  'adult-water',
  'adult-ground',
  'adult-flight',
]);
export type PhotoKind = z.infer<typeof photoKindSchema>;

/** Who stands behind the name of the bird (D-067). */
export const labelStatusSchema = z.enum([
  /** A person who knows waterfowl checked it. */
  'verified',
  /**
   * Several people agree, and nobody disagrees, a wildlife agency published it, or a validator of
   * Artsobservasjoner approved it.
   */
  'agreed',
  /** Nobody stands behind it yet. */
  'unverified',
]);

export const photoSchema = z.strictObject({
  id: idSchema,
  taxon: idSchema,
  source: photoSourceSchema,
  /** The page the photo came from, such as an iNaturalist observation. */
  sourceUrl: httpsUrlSchema,
  /** The image file itself (D-016). */
  imageUrl: httpsUrlSchema,
  /** The size of the image file, to tell players how much a download takes. */
  bytes: z.int().positive(),
  author: textSchema,
  license: photoLicenseSchema,
  attribution: textSchema,
  labelStatus: labelStatusSchema,
  /** Joined the game not long ago, and fewer than five players have answered it (D-107). */
  isNew: z.literal(true).optional(),
  tags: photoTagsSchema,
});
export type Photo = z.infer<typeof photoSchema>;

const fractionSchema = z.number().min(0).max(1);

/** Part of a photo, as fractions of its width and height from the top left corner. */
export const cropSchema = z
  .strictObject({
    x: fractionSchema,
    y: fractionSchema,
    width: fractionSchema.positive(),
    height: fractionSchema.positive(),
  })
  .refine((crop) => crop.x + crop.width <= 1 && crop.y + crop.height <= 1, {
    error: 'must lie inside the photo',
  });
export type Crop = z.infer<typeof cropSchema>;

/** More birds than this are not worth counting in a photo. */
const mostBirds = 12;

const cropFields = {
  id: idSchema,
  /** Null shows the whole photo. */
  crop: cropSchema.nullable(),
  /** How many birds can be seen, all of the same species. Left out when that is not certain. */
  birds: z.int().min(1).max(mostBirds).optional(),
  /** How many of them are drakes, when both sexes are there. The others are hens. */
  drakes: z.int().positive().optional(),
};

/** A photo plus a crop (DESIGN.md §3.5). */
export const cardSchema = z.strictObject({ ...cropFields, photo: idSchema });
export type Card = z.infer<typeof cardSchema>;

/** What people besides the photographer say on iNaturalist. A command keeps it up to date. */
export const identificationsSchema = z.strictObject({
  agreeing: z.int().nonnegative(),
  disagreeing: z.int().nonnegative(),
  checked: dateSchema,
});

/** A photo accepted during curation, with the crops that become its cards. */
export const curatedPhotoSchema = photoSchema.omit({ taxon: true }).extend({
  /** Left out of the packs, because of a doubt or to stay new to all players (D-066). */
  heldBack: z.literal(true).optional(),
  /**
   * The stronger players mostly named another bird. `npm run results:fit` writes this once and holds
   * the photo back. It stays when the photo returns, so that the same answers do not count again.
   */
  doubt: z
    .strictObject({
      pickedInstead: idSchema,
      picked: z.int().positive(),
      asked: z.int().positive(),
      /** How many people agreed on the label at the time. */
      agreeing: z.int().nonnegative(),
      found: dateSchema,
    })
    .optional(),
  /** Players confirmed the species without being told what is right (D-106). */
  review: z
    .strictObject({
      agreeing: z.int().positive(),
      voted: z.int().positive(),
      found: dateSchema,
    })
    .optional(),
  /** The wildlife agency that published a photo on Commons with this label (D-111). */
  agency: textSchema.optional(),
  /**
   * Who approved the species from the photo on Artsobservasjoner. It has to be somebody other than
   * the photographer and the people who saw the bird with them (D-117).
   */
  validator: textSchema.optional(),
  /** About the species. */
  identifications: identificationsSchema.optional(),
  /** About the form, when it is tagged. */
  formIdentifications: identificationsSchema.optional(),
  crops: z.array(z.strictObject(cropFields)).min(1),
});
export type CuratedPhoto = z.infer<typeof curatedPhotoSchema>;

/** The accepted photos of one taxon, kept in the repository (DESIGN.md §5.2). */
export const curationSchema = z.strictObject({
  taxon: idSchema,
  photos: z.array(curatedPhotoSchema).min(1),
});
export type Curation = z.infer<typeof curationSchema>;

const estimatesSchema = z.record(
  z.string(),
  z.strictObject({ value: z.number(), variance: z.number().positive() }),
);

/**
 * What players' answers changed about the first guesses of difficulty, in steps, by part of the
 * difficulty (D-037, D-065). `src/engine/difficulty.ts` names the keys.
 */
export const difficultyRecordsSchema = z.strictObject({
  bird: estimatesSchema,
  view: estimatesSchema,
  photo: estimatesSchema,
  question: estimatesSchema,
});
export type DifficultyRecords = z.infer<typeof difficultyRecordsSchema>;

const pairsSchema = z.array(z.tuple([idSchema, idSchema]));

/** How players' mix-ups change the look-alikes in the taxon files, in pairs of taxon IDs. */
export const lookAlikeChangesSchema = z.strictObject({ added: pairsSchema, removed: pairsSchema });
export type LookAlikeChanges = z.infer<typeof lookAlikeChangesSchema>;

/** What all players' answers say about the game. `npm run results:fit` writes it (D-099). */
export const playerResultsSchema = z.strictObject({
  /** How many players' answers it comes from, and how many answers counted. */
  players: z.int().nonnegative(),
  answers: z.int().nonnegative(),
  difficulty: difficultyRecordsSchema,
  lookAlikes: lookAlikeChangesSchema,
});
export type PlayerResults = z.infer<typeof playerResultsSchema>;

/** A built content pack: everything the app needs to play it (DESIGN.md §3.6). */
export const packManifestSchema = z.strictObject({
  schemaVersion: z.literal(8),
  /** The part after "+" is a mark of the content. The site build adds it (D-074). */
  version: z
    .string()
    .regex(/^\d+\.\d+\.\d+(\+[0-9a-f]{8})?$/, 'must be a version, such as "1.0.0"'),
  pack: packSchema,
  sources: z.array(sourceSchema),
  regionSets: z.array(regionSetSchema).min(1),
  taxa: z.array(taxonSchema).min(1),
  taxonRegions: z.array(taxonRegionSchema),
  photos: z.array(photoSchema),
  cards: z.array(cardSchema),
  difficulty: difficultyRecordsSchema,
});
export type PackManifest = z.infer<typeof packManifestSchema>;

/** Where photos were looked for, and which kinds nobody has found enough of. */
export const photoSearchesSchema = z.strictObject({
  searches: z.array(
    z.strictObject({
      id: idSchema,
      source: photoSourceSchema,
      /** What was searched, so that nobody searches the same again. */
      description: textSchema,
      date: dateSchema,
    }),
  ),
  gaps: z.array(
    z.strictObject({
      taxon: idSchema,
      kind: photoKindSchema,
      /** IDs of the searches. */
      searches: z.array(idSchema).min(1),
      /** Why the photos that were found did not fit. */
      note: textSchema.optional(),
    }),
  ),
});
export type PhotoSearches = z.infer<typeof photoSearchesSchema>;
