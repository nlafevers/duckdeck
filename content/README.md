# DuckDeck Content

Species, region, and abundance data for DuckDeck. `DESIGN.md` §3 describes the content model, and `src/content/schema.ts` defines the exact fields. Photos are never stored here (D-016).

| Path             | Contents                                                                            |
| :--------------- | :---------------------------------------------------------------------------------- |
| `sources.json`   | Publications and pages that other files cite by ID                                  |
| `taxa/`          | Taxa: names, group, codes, look-alikes, and field-mark notes                        |
| `packs/`         | One file per pack, listing its taxa                                                 |
| `region-sets/`   | One file per region set: flyways and the states, provinces, and territories in them |
| `taxon-regions/` | How common each taxon is in each flyway, with sources                               |

After any change, run:

```bash
npm run content:validate   # schemas and references between files; also runs in CI
npm run content:report     # taxa per pack, group, and flyway
```

## Which Taxa Belong

A taxon is **regular** in a flyway if a cited source shows that it breeds, winters, or migrates there every year or nearly every year, even in small numbers (D-021). Taxa are included if they are regular in at least one flyway, and get a record for each flyway where they are regular. No record means the taxon is not expected there.

- Strays that reach a flyway only now and then are left out. Birds that reach North America mostly as strays to the Bering Sea islands of Alaska do not count as regular.
- Only wild birds count. Domestic and feral birds, such as park Muscovy Ducks, do not.
- Left out of the core pack under this rule: Garganey, Baikal Teal, Falcated Duck, Common Pochard, Smew, Stejneger's Scoter, and Masked Duck.

## Abundance

Abundance describes a whole flyway in the seasons when the taxon is present. It sets how often a taxon is drawn, so it is a practical estimate, not a population figure.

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
- **Banding codes** follow the [Institute for Bird Populations alpha code list](https://www.birdpop.org/pages/birdSpeciesCodes.php).
- **iNaturalist taxon IDs** come from the active species in the [iNaturalist open data](https://github.com/inaturalist/inaturalist-open-data) taxa file.
- **Groups** follow how hunters sort birds: Wood Duck and Muscovy Duck are with the dabblers, and American Coot is with the rails.
- **Look-alikes** must be listed on both taxa.
- **Field marks** are short, plain notes in the project's own words. Do not copy them from field guides.
