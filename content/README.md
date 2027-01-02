# DuckDeck Content

Species, region, abundance, and photo data for DuckDeck. `DESIGN.md` §3 describes the content model, and `src/content/schema.ts` defines the exact fields. Image files are never stored here (D-016).

| Path                     | Contents                                                                                   |
| :----------------------- | :----------------------------------------------------------------------------------------- |
| `sources.json`           | Publications and pages that other files cite by ID                                         |
| `taxa/`                  | Taxa: names, group, codes, forms, look-alikes, confusion baselines, and field marks        |
| `look-alike-groups.json` | Groups of similar birds to choose from in ID Challenge Mode                                |
| `packs/`                 | One file per pack, listing its taxa                                                        |
| `region-sets/`           | One file per region set: flyways and the states, provinces, and territories in them        |
| `taxon-regions/`         | How common each taxon is in each flyway, with sources                                      |
| `curation/`              | Accepted photos, with their credits, tags, and crops                                       |
| `photo-searches.json`    | Where photos were looked for, for the kinds that species still lack                        |
| `photo-sources.md`       | Which websites and archives photos may come from, and which were refused, with the reasons |
| `results.json`           | Difficulties and look-alikes from players' answers. Written by a command, never by hand    |
| `regulations/`           | Bag limits by state, and the birds without a season, with their official sources           |
| `photo-files.json`       | Names, sizes, and hashes of the smaller photo copies. Written by a command                 |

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
- The Swans & Cranes and Marsh Birds packs have the game birds and the birds most easily taken for them, also when those are not waterfowl, such as the Great Blue Heron and the American White Pelican (D-081).
- Left out of the core pack under this rule: Garganey, Baikal Teal, Falcated Duck, Common Pochard, Smew, Stejneger's Scoter, and Masked Duck.

## Abundance

Abundance describes a whole flyway in the seasons when the taxon is present. It sets how often a taxon is drawn (D-028), so it is a practical estimate, not a population figure.

| Value      | Meaning                                                                                                  | Share of the flyway's harvest |
| :--------- | :------------------------------------------------------------------------------------------------------- | :---------------------------- |
| `common`   | Expected in suitable habitat across much of the flyway                                                   | 1% or more                    |
| `uncommon` | Regular in small numbers, or numerous in only a limited part of the flyway                               | 0.1% to 1%                    |
| `rare`     | A few birds each year, or roughly 25,000 or fewer in the whole flyway or confined to a remote part of it | Less than 0.1%                |

How the values were set:

1. The starting point is each species' share of the ducks harvested in the flyway in 2025–26, from the U.S. Fish and Wildlife Service harvest report. Those figures are preliminary. Pacific figures include Alaska.
2. Sea ducks and mergansers are hunted lightly, so 0.5% is enough for `common`.
3. The report combines some species (for example the three scoters), and hunters' choices are not a bird count. Where a regional source gives a clearer picture, it replaces the harvest value, and the record's note says what it shows.
4. Taxa with no harvest figures of their own are rated from the sources cited in their records.

Geese have their own scale: the share is of the flyway's goose harvest, not of all waterfowl, and it is an average over ten seasons, because goose harvests change more from year to year. The same percentages apply.

For cranes, rails, gallinules, snipe, and woodcock, the harvest report gives figures too, but each is hunted in its own way, so they cannot be compared as shares. They only show where a bird is regular and which flyways have more of it. Swans, dowitchers, yellowlegs, and other birds that nobody hunts are rated from surveys and range descriptions. The record's note says what each value rests on.

Harvest covers U.S. hunting only, and some regional sources describe a single state, so expect to refine these values. The optional `seasons` field is empty until it can be sourced.

## Bag Limits and Regulation Status

`regulations/states/` has one file per state with the daily limits of one hunting season, and `regulations/federal.json` has the birds that no state may open. They are training material only (D-009). `regulations/flyways/` has the federal limits of each flyway, and of Alaska, which has its own. They only check the states and never appear in the app.

- A **bag** is a group of birds that share a daily limit. The **rules** in it are smaller limits, such as 2 hens (`hensOnly`) or 4 of each species (`eachSpecies`). Several rules can apply to one bird.
- **`noBag`** lists the birds without a season, with the status and the reason. `closed` means that no season is open, `protected` that a law protects the bird, and `restricted` that special rules apply.
- Every bird of every pack is in exactly one bag, or in `noBag` of the state or of the federal file. Its status follows from that: `huntable`, or `restricted` if it has a limit of its own or needs a permit.
- Every bag, rule, and `noBag` entry cites a source, and only pages of government agencies count. `src/content/regulations.ts` lists the few whose addresses do not end in `.gov`. The official yearly guide of a state also counts when its file is on eRegulations, but the web pages there do not (D-109). News sites, hunting apps, and forums are not sources.
- The limits are those of the regular season. If they differ by zone or date, store the strictest one that applies while the season is open, and say in a `note` what differs (D-083).
- A state may be stricter than the federal limits of its flyway, but never more generous. Validation refuses a state that allows more, or that opens a season for a bird without a federal one (D-108). A state with a federal file of its own (Alaska) is compared with that one instead of its flyway's.
- If a state says nothing about a bird, the federal conditions decide. If neither names a season, the bird is `closed`.

### Yearly Update

Do this every September, when the states have published the new season:

1. Download the new federal memorandum with the authorization conditions from the U.S. Fish and Wildlife Service, usually published in August. Compare `federal.json` and the five files in `flyways/` with it, and give them the new `season`. Validation then fails until every state has the new season too, so it lists the states that are still to do.
2. Go through the 49 states one flyway at a time, starting with the Atlantic Flyway. For its 17 states, the federal memorandum with the seasons of certain states has complete tables to compare with. Colorado, Montana, New Mexico, and Wyoming belong to two flyways, so compare them with both.
3. For each state, open the new version of every source in its file, and check that the season is on its cover, because old addresses often keep serving last year's guide. Compare every number, note, and closed bird, also those that did not change last year. Look for new sources that replace old ones: the addresses of guides usually change every year.
4. Read the guide itself, not a summary of it. The sites of Alaska, Arizona, Kansas, Mississippi, Nebraska, New Hampshire, and New Jersey refuse automatic downloads, so somebody has to open those guides in a browser.
5. Update `season`, `checked`, and the dates and addresses of the sources, also when no number changed. Players who filled in the old limits are then offered the new ones.
6. Run `npm run content:validate`. If a state allows more than the federal limits, one of the two was misread. The check does not find numbers that are too low, or a stricter state rule that was overlooked.
7. Open a pull request that lists every changed number with a link to its source. The maintainer approves it (D-082). A flyway has to be updated as a whole, and the Central and Pacific Flyways together, because four states belong to both.

If a state changes its limits during the season, do the same for that state. From September 1 after the season, the app tells players that the limits may be out of date.

Read every number twice, because the text of a table can come out of a PDF in the wrong order.

## Names and Codes

- **IDs** are kebab-case slugs of the common name and never change once published (D-014).
- **Other names** are what hunters call a bird, such as "Greenhead". A player who types one has named the bird, and the app shows the standard name (D-044). Species can share one: "Bluebill" is both scaup, so the app asks which. Misspellings do not belong here, because the app finds the closest name by itself (`src/game/names.ts`).
- **Banding codes** follow the [Institute for Bird Populations alpha code list](https://www.birdpop.org/pages/birdSpeciesCodes.php).
- **iNaturalist taxon IDs** come from the active species in the [iNaturalist open data](https://github.com/inaturalist/inaturalist-open-data) taxa file.
- **Groups** follow how hunters sort birds: Wood Duck and Muscovy Duck are with the dabblers, American Coot is with the rails, and the Anhinga is with the cormorants.
- **Forms** are subspecies or populations that the game asks about in a second question (D-076). List a form only if hunters or agencies treat it differently and there are at least 10 photos whose form is agreed on. `shortName` is the answer that players see, and `hasOthers` adds "Another kind". The iNaturalist taxon ID of the form is used to count who agrees on it.
- **Look-alikes** must be listed on both taxa.
- **Eclipse**: `hasEclipse` says whether drakes change to a dull plumage much like a hen's after breeding. It is `false` where publications say that they look about the same all year (D-068). The game then never asks about eclipse plumage, and mastering the species does not need it.
- **Sources** are the publications that the names, look-alikes, and eclipse plumage come from. Leave out what no publication supports.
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

   The results go to `content/.cache/candidates/<taxon ID>.json`. `npm run content:report` lists the kinds of photos that each species still needs before players can master it. `--stage juvenile`, `--months 7,8,9`, `--text flight`, and `--pages 5` help to find these. Run the command without arguments to see all options.

2. Look at each photo at full size. Skip photos with watermarks or date stamps, birds in cages, a prominent second species, or a bird too small or blurred to identify.
3. Add the accepted photos to `content/curation/<taxon ID>.json`. Copy the credit fields from the candidate file without changing them, and add tags and crops.
4. Run `npm run content:sizes`. It looks up the size of each new image, so that players see how much a download takes.
5. Run `npm run content:labels`. It counts how many people agree on the species, and on the form if one is tagged, and sets the label status.
6. Run `npm run content:photos`. It makes a smaller WebP copy of each new photo in `content/.cache/photos/`, and records the copies in `content/photo-files.json`. Commit the record, never the copies.
7. Run `npm run content:validate`.
8. Build a pack that contains the taxon and read the report. It lists what the pack has of each species, and what is missing:

   ```bash
   npm run content:build -- ducks-and-coots
   ```

   The manifest goes to `content/.cache/packs/<pack ID>.json`. Building a pack does not publish it.

A photo ID is the taxon ID, the source, and the source's own photo ID, for example `greater-scaup-inat-117021529`. IDs never change once published.

### Photos From Players

Players share photos that they uploaded to iNaturalist (D-105). The monthly workflow puts them on the list in `shared-photos.json`, in the same pull request as the results of all players. To look at them:

1. Run `npm run content:candidates -- --shared`. It reads the photos on the list from iNaturalist and saves those that can be used now to `content/.cache/candidates/shared.json`. It says why it left others out. `not research grade` means that not enough people have named the bird yet, so leave these on the list for later.
2. Go on with step 2 of **Adding Photos**. Shared photos have to meet the same rules as all others.
3. Take every observation that you have decided about off the list, whether its photos were added or not. Leave `after` as it is. It says how far the workflow has read, so that nothing comes back.

### Photos From the U.S. Fish and Wildlife Service

The [National Digital Library](https://www.fws.gov/search/images) fills gaps, such as hens on the nest. Add its photos by hand, because its rules for automatic visitors do not allow searching it with a script:

- Use a photo only if its page says **Public Domain**. Others are "used by permission", which does not cover DuckDeck. Leave out photos by professional photographers who do not work for an agency, because the page may be wrong about them.
- `source` is `usfws`, `sourceUrl` is the photo's page, `imageUrl` is the original file, and `license` is `public-domain`. Credit the photographer and the agency, for example `Tim Bowman/USFWS`, or only `USFWS` if the page names nobody. The photo ID uses the last part of the page's address, for example `canvasback-fws-canvasback-hen`.
- The agency named the bird, so the label is `agreed`. Check that the title, the caption, and the field marks fit together, because a few pages have the wrong caption.
- If a photo shows a pair or a brood, choose the bird that the pack needs, crop the others out, and tag only that bird.

### Photos From Wikimedia Commons

Commons holds photos from agencies and from anybody else, under many licenses (D-111). This reads the credits of all photos in a category, by default the one with the scientific name, and keeps only public domain, CC0, and CC BY:

```bash
npm run content:candidates -- spectacled-eider --commons
npm run content:candidates -- cinnamon-teal --commons Spatula cyanoptera in flight
```

- `source` is `wikimedia-commons`. Copy the credit fields from the candidate file. The photo ID uses the number of the page.
- If a wildlife agency published the photo, so that its page names an employee or an account of the agency as the author, add `agency` with the name of the agency. Its label is `agreed`. A photo that somebody else took in a refuge or park does not count.
- All others are `unverified` and `heldBack`, without `isNew`. Players see them under “Help name photos”, and confirm them or not.
- Commons lets programs load only a few files a minute, and then makes them wait for up to ten minutes. The commands wait as long as it says. They load images that are at most 1,280 pixels wide, because the wait after a few original files is ten minutes.

### Photos From Artsobservasjoner

Artsobservasjoner is Norway's public portal for observations of nature (D-117). Many sea ducks, loons, grebes, and auks live on both sides of the Atlantic. This reads the records through GBIF, and keeps only photos that are CC BY 4.0 themselves:

```bash
npm run content:candidates -- razorbill yellow-billed-loon --norway
```

- `source` is `artsobservasjoner`. Copy the credit fields from the candidate file. The photo ID uses the number of the record at GBIF and the start of the photo's own code there. Validation refuses any other license, and a photo that does not belong to the record.
- If the candidate has a `validator`, copy the name. This person approved the species from the photo and is not one of the observers, so the label is `agreed`.
- All others are `unverified` and `heldBack`, without `isNew`, so players name them first.
- The validator checks only the species. Tag sex, age, and plumage by the rules under **Tags**. `date`, `sex`, `age`, `activity`, and `note` in the candidate file help with that, but do not go into the curation file.
- Read the note. Leave the photo out if the note or the picture names another photographer.
- The command leaves out Green-winged Teal, which belong to the Eurasian form there, and Muscovy Ducks, which are domestic.

### Photos From U.S. Federal Agencies

The staff of federal agencies put their photos in the public domain (D-118). Validation accepts the site of the U.S. Geological Survey so far. Add its photos by hand, because the site refuses programs:

- Find the page with a search engine, and use the photo only if its page says **Public Domain** and credits the agency or one of its employees. Leave it out if the picture names anybody else.
- `source` is `us-government`, `sourceUrl` is the photo's page, `imageUrl` is the original file, and `license` is `public-domain`. Credit the photographer and the agency, for example `Dirk Derksen, U.S. Geological Survey`. The photo ID uses the last part of the page's address, for example `mottled-duck-usgs-mottled-duck`.
- The agency named the bird, so the label is `agreed`. If the title, the caption, the file name, and the field marks do not all agree, the photo is `unverified` and `heldBack`.
- The date on some pages is not the date of the photo, so do not use it for the age of a bird.

### Record of Searches

`photo-sources.md` lists the sources that were tested, with a verdict for each. Look there before you try a new one, and add what you find out. `photo-searches.json` keeps anybody from searching the same places twice. `searches` lists what was searched and when. `gaps` lists the kinds of photos that a species still lacks, with the searches that did not find enough of them, and why the photos that came up did not fit. Add an entry only for a search whose photos somebody looked at. `npm run content:report` shows the gaps that nobody has searched for.

### Label Status

The label status says who stands behind the species in a photo (D-067):

| Value        | Meaning                                                                                                                                                                                                                                                |
| :----------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `verified`   | A person who knows waterfowl has confirmed the photo                                                                                                                                                                                                   |
| `agreed`     | At least two people besides the photographer name the species on iNaturalist, and nobody names another. Photos that are hard to name need three. Photos that a wildlife agency published, or that a validator of Artsobservasjoner approved, count too |
| `unverified` | Neither. The photo has to be held back                                                                                                                                                                                                                 |

Players can confirm a label too (D-106). The monthly run then sets `agreed` and adds a `review` entry with how many players agreed. Never write that entry by hand.

`npm run content:labels` counts the people again for every iNaturalist photo, writes the counts and the status that follows from them, and prints what changed. Validation refuses a photo that claims more agreement than it has, and packs refuse `unverified` photos.

The label status covers the species only. A tagged form needs agreement of its own (D-077): two people besides the photographer name it on iNaturalist and nobody names another, or an agency published the photo with it. The counts are in `formIdentifications`, and the command says which forms to remove. Validation refuses a form without that agreement.

When a player's report casts doubt on a photo, hold it back at once, and put another photo of the same bird in its place. When players' answers do, the monthly run holds it back (see **Results of All Players**).

### Held-Back Photos

`"heldBack": true` keeps a photo out of the packs. There are three reasons for it:

- Nobody stands behind its species yet, or there is a doubt. Players then see the photo under “Help name photos”, and it needs a copy on the photo site like the photos in the packs.
- It is new to every player. Up to three photos of each species with at least 14 are kept for later, to see whether the difficulties also hold for photos that nobody has practiced (D-069).
- It shows another species so close to the bird in question that no crop can leave it out. Such a photo never joins a pack. Look for other species before you let any held-back photo out.

### New Photos

`"isNew": true` marks a photo that joined the game not long ago. It appears only in Learning Mode until five players have answered it, and the monthly run then takes the mark away (D-107). Add the mark to every photo that you add to a pack on the site, and to held-back photos that come out. Leave it out for a whole new pack, which would otherwise have no photos for the challenges.

### Tags

Tags describe the bird the photo is about, as it appears in the full photo. When a tag cannot be judged, use `unknown`.

Tag sex, age, and plumage only when the source says so, or when a published field mark for them can be seen in the photo (D-067). The monthly run also fills in what players clearly agree on (D-106). For the `eclipse` tag, the source has to say that the bird is an adult male, unless the photo shows it. If it is unclear whether a hen is an adult, both her age and plumage are `unknown`.

The date can also show that a bird is an adult (D-071). Last year's young are no longer in their first winter in spring, and this year's cannot fly yet. So in North America, Europe, and northern Asia, count a bird that can fly or is full-grown as an adult:

| Birds                                                                                                                                        | From    | To      |
| -------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ------- |
| Wood Duck, Mallard, American Black Duck, Mexican Duck, and Hooded Merganser, which nest early                                                | April 1 | May 15  |
| Eiders, scoters, Harlequin Duck, Long-tailed Duck, Bufflehead, Barrow's Goldeneye, and Red-breasted Merganser, which nest late and far north | April 1 | June 30 |
| Other ducks                                                                                                                                  | April 1 | May 31  |
| Canada Goose                                                                                                                                 | April 1 | May 31  |
| Cackling Goose, which nests far north                                                                                                        | April 1 | June 30 |

Do not use the date for whistling-ducks, Muscovy Duck, Mottled Duck, and American Coot, which can nest in winter. A hen with ducklings is an adult at any time, and so is a goose with goslings.

Do not use the date for the other geese either, because birds from last year can still look young in spring. Their field marks show the age:

| Goose                       | Adult                                             | Young                                 |
| :-------------------------- | :------------------------------------------------ | :------------------------------------ |
| Snow Goose and Ross's Goose | All white, or a white head on the blue color form | Dusky gray on the head, neck, or back |
| Greater White-fronted Goose | White around the bill, or black bars on the belly | Neither                               |
| Brant                       | White necklace, and no pale bars on the wings     | Pale bars on the wings                |
| Emperor Goose               | White head and back of the neck                   | Dark head                             |

The face of a wild Muscovy Duck shows both its age and its sex. An adult drake has a crest, a knob at the base of the bill, and warty bumps on bare, dark or red skin. An adult hen is smaller and has less bare skin and no knob. A young bird has a plain, feathered face and little or no white on the wing. A bird with white patches on its body is domestic stock.

In the Swans & Cranes and Marsh Birds packs, field marks show the age where they can (D-080):

| Birds                                                                              | Adult                                                  | Young                                                              |
| :--------------------------------------------------------------------------------- | :----------------------------------------------------- | :----------------------------------------------------------------- |
| Swans                                                                              | All white, with a black bill, or orange on a Mute Swan | Gray or brownish feathers, or a pinkish bill                       |
| Cranes                                                                             | Bare red crown                                         | Rusty head without red                                             |
| Great Blue Heron                                                                   | White crown with a black stripe                        | Dark cap                                                           |
| American White Pelican                                                             | White, with a bright orange or yellow bill             | Gray-brown wash on the wings and head                              |
| Sora                                                                               | Black face                                             | Buffy face and breast without black                                |
| Virginia Rail                                                                      | Gray cheeks and a clean, rusty breast                  | Dark blotches below                                                |
| Black Rail                                                                         | Red eye                                                | Black down                                                         |
| Gallinules                                                                         | Red shield, or purple body                             | Brownish or tan, without a shield                                  |
| Dowitchers                                                                         | Orange breeding plumage                                | Fresh back feathers with orange edges and stripes, in late summer  |
| Yellowlegs                                                                         | Breeding plumage, with dark bars on the flanks         | Crisp pale spots on a brown back, from July to September           |
| Pectoral Sandpiper                                                                 | None that a photo shows well                           | Rusty edges on the crown and back, with white lines along the back |
| King, Clapper, and Ridgway's Rails, Yellow Rail, Wilson's Snipe, American Woodcock | None that a photo shows well                           | Chicks in down                                                     |

The date counts for rails from April 1 to May 15, for Wilson's Snipe from April 1 to May 31, and for dowitchers, yellowlegs, and the Pectoral Sandpiper from April 1 to June 30. Do not use it for the American Woodcock, which nests from late winter on and is full-grown within weeks, and not for gallinules, swans, cranes, herons, and pelicans. A bird with chicks is an adult at any time.

In the Loons, Grebes & Cormorants pack, the marks are these (D-086, D-088):

| Birds                                   | Adult                                                                          | Young                                                |
| :-------------------------------------- | :----------------------------------------------------------------------------- | :--------------------------------------------------- |
| Loons                                   | Breeding plumage, such as a checkered back or a red throat                     | Pale, scaly edges on the back in fall and winter     |
| Horned, Eared, and Red-necked Grebes    | Breeding plumage, with a black, chestnut, or rusty neck                        | Striped head                                         |
| Pied-billed Grebe                       | Black ring around the bill, or a black throat                                  | Striped head                                         |
| Least Grebe                             | Black throat, or on the nest                                                   | Striped head                                         |
| Western and Clark's Grebes              | With chicks, or full-grown in spring                                           | Gray or white down                                   |
| Double-crested and Neotropic Cormorants | Black breast with tufts, a white-edged throat patch, or other breeding plumage | Pale or brown neck and breast, up to about two years |
| Great Cormorant                         | White throat or flank patch                                                    | White belly                                          |
| Brandt's Cormorant                      | Blue throat or white plumes                                                    | Brown, with a paler breast                           |
| Pelagic Cormorant                       | Glossy, with a red face or white flank patches                                 | Plain dark brown                                     |
| Red-faced Cormorant                     | Bright red face                                                                | Dark brown, without red                              |
| Anhinga                                 | Black, with silvery plumes on the back                                         | Down, or on the nest                                 |
| Common Murre and Razorbill              | Dark head and throat                                                           | Half-grown, with a parent                            |
| Guillemots                              | All-dark body with a white wing patch                                          | Dark marks on the wing patch of a Black Guillemot    |

For these birds, the date counts only for Western and Clark's Grebes, from April 1 to May 31. Other loons and grebes, murres, Razorbills, and guillemots in winter plumage have no known age, and neither do cormorants with a mottled breast, because many breeding adults turn mottled too. An Anhinga with a buff neck is a hen or a young male, so its age is unknown as well. If the photographer's note and the marks disagree, the age is `unknown`.

The sexes of geese and of all birds in these three packs look alike, or nearly so, so `sex` is always `unknown`. The Anhinga is the exception: only adult males have a black neck. Its sex stays `unknown` all the same, because the game does not ask for the sex of any bird in its group.

| Tag                 | Values and meaning                                                                                                                                                                                                                                 |
| :------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sex`               | `male`, `female`, `mixed` (both are in the photo), or `unknown`. Use `unknown` when the sexes look alike, as in geese, swans, cranes, rails, loons, grebes, cormorants, murres, guillemots, and whistling-ducks.                                   |
| `age`               | `adult`, `juvenile` (including birds in their first winter), `mixed`, or `unknown`                                                                                                                                                                 |
| `plumage`           | `breeding` (the usual plumage from late fall to spring, for both sexes), `eclipse` (the dull plumage of males after breeding, including the Ruddy Duck's winter plumage), `juvenile`, `other` (between plumages, or several at once), or `unknown` |
| `pose`              | `swimming`, `standing` (on land, ice, or a perch), `flying` (including takeoff and landing), or `other`                                                                                                                                            |
| `view`              | The side of the bird that faces the camera: `side`, `front`, `back`, `above`, or `below`                                                                                                                                                           |
| `light`             | `good` (colors are clear), `flat` (overcast or dull), `backlit` (light from behind the bird), or `low` (dawn, dusk, or deep shade)                                                                                                                 |
| `distance`          | `close` (the bird fills about a third of the photo's width or more), `medium`, or `far` (less than about a sixth)                                                                                                                                  |
| `visibleFieldMarks` | Short notes on the marks that can be seen in this photo                                                                                                                                                                                            |
| `form`              | The ID of a form that the taxon lists, or `other` when the bird is known to be none of them. Leave it out when nobody is sure                                                                                                                      |

### Crops

Each crop becomes one card, so one photo can give an easy card and a hard one. `"crop": null` uses the whole photo. Otherwise `x`, `y`, `width`, and `height` are fractions of the photo's size, measured from its top left corner. Crop out other species where possible. If another species stands out enough to be taken for the answer and cannot be cropped out, hold the photo back. Birds that are plainly in the background may stay. Read the photographer's note when a photo shows several birds, because it may name a look-alike, such as a Lesser Scaup among Greater Scaup.

`birds` is how many birds the card shows, for Survey Challenge Mode (D-092). Count every bird, also ones in the distance or partly behind another. If the photo's `sex` is `mixed`, add `drakes`, the number of drakes. The others are hens. For any other photo, all birds are of the tagged sex, so leave the number out if one of them is not. A card without a number still comes up in the other modes. Leave the number out when:

- birds overlap so much, or are so far away, that two people could count differently;
- a bird is cut off at the edge so that players could argue about whether it counts;
- other species are in the picture;
- there are more than 12 birds;
- or a person holds the bird.

### Difficulty

Nobody rates cards by hand (D-006). The app works out a first guess from the photo's tags, the crop, and the taxon's confusion baseline: one each for telling the species, sex, age, and eclipse plumage. It is measured in steps: one step harder halves the odds of knowing the answer, and the average card is zero. The guesses are in `src/engine/first-guesses.ts` (D-045, D-050). A test fails when new photos move the average more than a quarter of a step from zero. Then change `averageCard` there and raise the engine's version (D-072).

The tags for sex, age, and plumage are also the right answers when a question asks about them (`src/content/traits.ts`), so tag only what can be seen, and use `unknown` when in doubt. A photo gets no question about something that is unknown. The tags also decide which category it counts toward when a player masters the species (`src/progress/journal.ts`, D-035).

To judge whether a tag is right, run `npm run content:build -- <pack ID>` and look at the easiest and hardest cards in the report. If a card seems to be in the wrong place, check its tags first. Do not change the guesses to fix a single card.

#### Results of All Players

The answers of players with an account show how hard photos and questions really are (D-099), which birds get mixed up (D-100), and which photos may have the wrong label (D-101). It also counts what players say about uncertain photos (D-106), and takes the mark off new photos (D-107). On the first day of each month, the workflow **Results of all players** reads them and works everything out again from the start. If players would notice a difference, it opens a pull request with a report. To start it at another time, use **Run workflow** on [its page](https://github.com/nlafevers/duckdeck/actions/workflows/results.yml).

- Nothing changes until ten players have about 30 answers each. A bird, a photo, or a pair changes only when at least five of them answered it.
- `results.json` holds the numbers. Never edit it by hand. The next run would undo that.
- `lookAlikes` in the taxa files stays the starting point, and still needs a source (D-068). `results.json` lists only the pairs that players added or removed.
- The workflow opens no second pull request while the last one is open. Merge or close it first.
- GitHub stops the monthly runs of a public repository after 60 days without a commit, and sends an email. The page of the workflow then has a button to start them again.

**To check the report**, no knowledge of ducks is needed. Look for anything that seems out of proportion: many photos taken out at once, or far more players than expected. Then close the pull request instead of merging it.

**A photo that players doubt** gets `"heldBack": true` and a `doubt` entry: which bird the stronger players named, how many did, and how many people on iNaturalist agreed on the label at that time. `npm run content:labels` says when it can return, which is when two more people agree and nobody disagrees. Then remove `heldBack`, add `isNew`, and leave `doubt`, so that the same answers do not take it out again. To move the photo to another bird, more people have to agree on that bird first.

**An uncertain photo that players name** joins the packs when they confirm its label. The report also lists photos for which they clearly name another bird. These stay out, and players keep seeing them. A new label needs more people on iNaturalist first.

Run the workflow again after changing many tags or the first guesses.

#### Pack Version

The site build adds a mark of the content to the version, so it changes by itself. Raise `sitePackVersion` in `src/packs/site-packs.ts` for larger changes, such as many new photos or species.

### Packs on the Site

`src/packs/site-packs.ts` lists the packs that the site build makes, so they need no separate build step. The development server builds them again on every page load, and shows the original photos.

The site itself shows the smaller copies from `https://duckdeck-photos.obnubil8.click/` (D-074). The workflow that deploys the site first runs `npm run content:publish`. It uploads the copies that are missing, and then checks every photo. If a photo does not work, the site keeps its old version. Started by hand on another branch, the workflow only publishes that branch's photos.

#### Setting Up the Storage

This has to be done only once, by the maintainer:

1. In Cloudflare R2, create the bucket `duckdeck-photos`. Under its custom domains, connect `duckdeck-photos.obnubil8.click`.
2. Give the bucket this CORS policy, so that the app can save photos for offline play:

   ```json
   [
     {
       "AllowedOrigins": ["https://nlafevers.github.io"],
       "AllowedMethods": ["GET", "HEAD"],
       "MaxAgeSeconds": 86400
     }
   ]
   ```

3. Create an R2 API token that can read and write objects in this bucket only.
4. In the repository's settings on GitHub, under **Secrets and variables > Actions**, add `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, and `R2_SECRET_ACCESS_KEY`. Never put them in a file or a message.
