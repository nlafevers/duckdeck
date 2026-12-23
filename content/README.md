# DuckDeck Content

Species, region, abundance, and photo data for DuckDeck. `DESIGN.md` §3 describes the content model, and `src/content/schema.ts` defines the exact fields. Image files are never stored here (D-016).

| Path                     | Contents                                                                            |
| :----------------------- | :---------------------------------------------------------------------------------- |
| `sources.json`           | Publications and pages that other files cite by ID                                  |
| `taxa/`                  | Taxa: names, group, codes, look-alikes, confusion baselines, and field-mark notes   |
| `look-alike-groups.json` | Groups of similar birds to choose from in ID Challenge Mode                         |
| `packs/`                 | One file per pack, listing its taxa                                                 |
| `region-sets/`           | One file per region set: flyways and the states, provinces, and territories in them |
| `taxon-regions/`         | How common each taxon is in each flyway, with sources                               |
| `curation/`              | Accepted photos, with their credits, tags, and crops                                |
| `difficulty.json`        | Difficulties worked out from testers' answers. Written by a command, never by hand  |

After any change, run:

```bash
npm run content:validate   # schemas and references between files; also runs in CI
npm run content:report     # taxa per pack, group, and flyway
```

`content/.cache/` holds downloaded candidates and built packs. Git ignores it.

## Which Taxa Belong

A taxon is **regular** in a flyway if a cited source shows that it breeds, winters, or migrates there every year or nearly every year, even in small numbers (D-021). Taxa are included if they are regular in at least one flyway, and get a record for each flyway where they are regular. No record means the taxon is not expected there.

- Strays that reach a flyway only now and then are left out. Birds that reach North America mostly as strays to the Bering Sea islands of Alaska do not count as regular.
- Only wild birds count. Domestic and feral birds, such as park Muscovy Ducks, do not.
- Left out of the core pack under this rule: Garganey, Baikal Teal, Falcated Duck, Common Pochard, Smew, Stejneger's Scoter, and Masked Duck.

## Abundance

Abundance describes a whole flyway in the seasons when the taxon is present. It sets how often a taxon is drawn (D-028), so it is a practical estimate, not a population figure.

| Value      | Meaning                                                                                                  | Share of the flyway's duck harvest |
| :--------- | :------------------------------------------------------------------------------------------------------- | :--------------------------------- |
| `common`   | Expected in suitable habitat across much of the flyway                                                   | 1% or more                         |
| `uncommon` | Regular in small numbers, or numerous in only a limited part of the flyway                               | 0.1% to 1%                         |
| `rare`     | A few birds each year, or roughly 25,000 or fewer in the whole flyway or confined to a remote part of it | Less than 0.1%                     |

How the values were set:

1. The starting point is each species' share of the ducks harvested in the flyway in 2025–26, from the U.S. Fish and Wildlife Service harvest report. Those figures are preliminary. Pacific figures include Alaska.
2. Sea ducks and mergansers are hunted lightly, so 0.5% is enough for `common`.
3. The report combines some species (for example the three scoters), and hunters' choices are not a bird count. Where a regional source gives a clearer picture, it replaces the harvest value, and the record's note says what it shows.
4. Taxa with no harvest figures of their own are rated from the sources cited in their records.

Harvest covers U.S. hunting only, and some regional sources describe a single state, so expect to refine these values. The optional `seasons` field is empty until it can be sourced.

## Names and Codes

- **IDs** are kebab-case slugs of the common name and never change once published (D-014).
- **Other names** are what hunters call a bird, such as "Greenhead". A player who types one has named the bird, and the app shows the standard name (D-044). Species can share one: "Bluebill" is both scaup, so the app asks which. Misspellings do not belong here, because the app finds the closest name by itself (`src/game/names.ts`).
- **Banding codes** follow the [Institute for Bird Populations alpha code list](https://www.birdpop.org/pages/birdSpeciesCodes.php).
- **iNaturalist taxon IDs** come from the active species in the [iNaturalist open data](https://github.com/inaturalist/inaturalist-open-data) taxa file.
- **Groups** follow how hunters sort birds: Wood Duck and Muscovy Duck are with the dabblers, and American Coot is with the rails.
- **Look-alikes** must be listed on both taxa.
- **Look-alike groups** hold only the birds that give the group its name. Rounds add their look-alikes.
- **Confusion baselines** say how easily a bird is mistaken for another species: `low`, `medium`, or `high`. `breedingMale` is for drakes in breeding plumage, and `other` is for every other bird. Give both the same value when the sexes look alike. They are rough estimates that play corrects (D-030).
- **Field marks** are short, plain notes in the project's own words. Do not copy them from field guides.

## Photos

The licensing rules are in `AGENTS.md`. The license is checked twice: when candidates are fetched, and again whenever content is validated or a pack is built.

### Adding Photos

1. Find candidates. This reads research-grade iNaturalist observations and keeps only CC0 and CC BY photos:

   ```bash
   npm run content:candidates -- greater-scaup lesser-scaup --sex female
   ```

   The results go to `content/.cache/candidates/<taxon ID>.json`. Run the command without arguments to see its options.

2. Look at each photo at full size. Skip photos with watermarks or date stamps, birds in cages, a prominent second species, or a bird too small or blurred to identify.
3. Add the accepted photos to `content/curation/<taxon ID>.json`. Copy the credit fields from the candidate file without changing them, and add tags and crops.
4. Run `npm run content:sizes`. It looks up the size of each new image, so that players see how much a download takes.
5. Run `npm run content:validate`.
6. Build a pack that contains the taxon and read the report:

   ```bash
   npm run content:build -- development
   ```

   The manifest goes to `content/.cache/packs/<pack ID>.json`. Building a pack does not publish it.

A photo ID is the taxon ID, the source, and the source's own photo ID, for example `greater-scaup-inat-117021529`. IDs never change once published.

To keep a photo out of the packs for now, add `"heldBack": true` to it (D-066). It is checked like every other photo.

### Label Status

`verified` means a person who knows waterfowl has confirmed the species, sex, and age. Everything else is `unverified`, including research-grade observations, whose species was agreed on by the iNaturalist community. All photos start as `unverified`.

### Tags

Tags describe the bird the photo is about, as it appears in the full photo. When a tag cannot be judged, use `unknown`.

| Tag                 | Values and meaning                                                                                                                                                                                                                                 |
| :------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sex`               | `male`, `female`, `mixed` (both are in the photo), or `unknown`. Use `unknown` when the sexes look alike, as in coots and whistling-ducks.                                                                                                         |
| `age`               | `adult`, `juvenile` (including birds in their first winter), `mixed`, or `unknown`                                                                                                                                                                 |
| `plumage`           | `breeding` (the usual plumage from late fall to spring, for both sexes), `eclipse` (the dull plumage of males after breeding, including the Ruddy Duck's winter plumage), `juvenile`, `other` (between plumages, or several at once), or `unknown` |
| `pose`              | `swimming`, `standing` (on land, ice, or a perch), `flying` (including takeoff and landing), or `other`                                                                                                                                            |
| `view`              | The side of the bird that faces the camera: `side`, `front`, `back`, `above`, or `below`                                                                                                                                                           |
| `light`             | `good` (colors are clear), `flat` (overcast or dull), `backlit` (light from behind the bird), or `low` (dawn, dusk, or deep shade)                                                                                                                 |
| `distance`          | `close` (the bird fills about a third of the photo's width or more), `medium`, or `far` (less than about a sixth)                                                                                                                                  |
| `visibleFieldMarks` | Short notes on the marks that can be seen in this photo                                                                                                                                                                                            |

### Crops

Each crop becomes one card, so one photo can give an easy card and a hard one. `"crop": null` uses the whole photo. Otherwise `x`, `y`, `width`, and `height` are fractions of the photo's size, measured from its top left corner. Crop out other species where possible.

### Difficulty

Nobody rates cards by hand (D-006). The app works out a first guess from the photo's tags, the crop, and the taxon's confusion baseline: one each for telling the species, sex, age, and eclipse plumage. It is measured in steps: one step harder halves the odds of knowing the answer, and the average card is zero. The guesses are in `src/engine/first-guesses.ts` (D-045, D-050).

The tags for sex, age, and plumage are also the right answers when a question asks about them (`src/content/traits.ts`), so tag only what can be seen, and use `unknown` when in doubt. A photo gets no question about something that is unknown. The tags also decide which category it counts toward when a player masters the species (`src/game/journal.ts`, D-035).

To judge whether a tag is right, run `npm run content:build -- <pack ID>` and look at the easiest and hardest cards in the report. If a card seems to be in the wrong place, check its tags first. Do not change the guesses to fix a single card.

#### Difficulty From Testers' Answers

Beta testers send files with their answers (D-064). A command works out from them how hard the photos and questions really are (D-065):

1. Choose a folder outside this repository, for example `~/duckdeck-answers`. Answer files and the list of codes are never committed.
2. Make a code for each tester, and send each person their own:

   ```bash
   npm run answers:codes -- ~/duckdeck-answers 10
   ```

   The codes are added to `codes.txt` in that folder. Delete a line to stop accepting a code.

3. Save every file that testers send in the same folder, under any name that ends in `.txt`. A file holds everything from that device, so a newer one can replace the older one, unless the tester cleared the browser's data in between. The command counts repeated answers once.
4. Work out the difficulties:

   ```bash
   npm run answers:fit -- ~/duckdeck-answers
   ```

   It writes `difficulty.json`, and prints which photos changed most and which labels need a check. Hold those photos back (`"heldBack": true`) until their label is settled.

5. Raise the pack version, and open a pull request with the new `difficulty.json`.

A tester's answers count once they have about 30. Run step 4 again after changing tags or first guesses.

#### Pack Version

When the content of a pack on the site changes, raise `sitePackVersion` in `src/packs/site-packs.ts`.

### Development Pack

`packs/development.json`, which players see as "Ducks & Coots preview", is a small set for building and testing the game. It has about five photos for each of ten taxa from all seven species groups, including the Greater and Lesser Scaup look-alike pair. The live site uses it until the first release pack is ready (D-024). It points at images on iNaturalist's servers, and none of its labels have been verified, which the home screen tells players.

The site build turns it into `packs/development.json`, so it needs no separate build step. The development server rebuilds it on every page load.
