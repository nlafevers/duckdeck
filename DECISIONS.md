# DuckDeck Decisions

Numbered records of settled choices. Milestones and `DESIGN.md` cite them by ID. Never delete an entry; supersede it with a new one.

**Status** is `accepted`, `proposed` (awaiting the maintainer's confirmation), or `superseded by D-NNN`.

---

## D-001: Name the project DuckDeck (2026-12-22)

- **Status:** accepted
- **Context:** Candidates were DuckDeck, FowlDeck, Decoy Deck, Flyway Deck, Flight Deck, and Wingbeat. Searches found no bird or flash-card app named DuckDeck, but the name is shared by an unrelated Windows app (duckdeck.app), an audio plugin, and a GitHub user. A "DUCK DECKS" trademark application exists for toys (fingerboards). "WINGBEATS" has a pending Class 41 (education and entertainment) application.
- **Decision:** DuckDeck, repository `nlafevers/duckdeck`.
- **Alternatives considered:** Wingbeat (Class 41 trademark conflict risk), FowlDeck, Decoy Deck, Flyway Deck, Flight Deck (too generic).
- **Consequences:** The `duckdeck.app` domain is likely unavailable; choose another domain if one is wanted (see DD-1.13).

## D-002: Audience is waterfowl hunters (2026-12-22)

- **Status:** accepted
- **Context:** Hunters and birders need different emphasis: hunters need flight and distance identification, hen-versus-drake, and legal-versus-protected look-alikes, organized by flyway.
- **Decision:** Design for waterfowl hunters. A birding-oriented version would be a separate fork.
- **Changed on 2026-12-22:** DuckDeck is built for hunters, birders, and surveyors, not for hunters alone.
- **Alternatives considered:** A general birding audience.
- **Consequences:** Content is organized by flyway and state; regulation-related modes are first-class features.

## D-003: Ship as an installable web app first (2026-12-22)

- **Status:** accepted
- **Context:** Existing photo quiz apps are iPhone-only, defunct, or paywalled. A web app reaches Android, iPhone, and desktop at once, at no cost.
- **Decision:** Build a Progressive Web App that installs to the home screen and works offline. Consider wrapping it for app stores (e.g. with Capacitor) later, if players ask for it.
- **Alternatives considered:** Native apps; React Native or Expo from day one.
- **Consequences:** No app store discoverability at first. Some browsers clear data for sites that are not installed, so the app prompts players to install it.

## D-004: Host the app on GitHub Pages and photos on Cloudflare R2 (2026-12-22)

- **Status:** accepted
- **Context:** GitHub Pages limits published sites to 1 GB and has a soft limit of 100 GB of traffic a month. The full photo set may be several hundred MB, so a few hundred full downloads a month would exceed the traffic limit. Cloudflare R2 has 10 GB of free storage and no charge for downloads.
- **Decision:** Serve the app from GitHub Pages and the photos from Cloudflare R2.
- **Alternatives considered:** Photos on GitHub Pages; Git LFS; a paid CDN.
- **Consequences:** Requires a Cloudflare account before the first public release (DD-1.13). Until then, development uses photos from their original source URLs (D-016).

## D-005: Accept only public domain, CC0, and CC BY photos (2026-12-22)

- **Status:** accepted
- **Context:** The app is public and redistributes its photos. Share-alike (SA) licenses would bind cropped images as derivative works; NC and ND licenses restrict use and modification.
- **Decision:** Accept only public domain, CC0, and CC BY images, from the approved sources listed in `AGENTS.md`. Every photo keeps its source URL, author, license, and attribution text.
- **Alternatives considered:** Also accepting CC BY-SA; licensing from Macaulay Library.
- **Consequences:** Some species, especially subspecies, will have fewer usable photos. The credits screen is generated from photo records.

## D-006: Set initial card difficulty automatically (2026-12-22)

- **Status:** accepted
- **Context:** The maintainer is not an identification expert, and one person's play is a thin signal.
- **Decision:** Initial card ratings come from photo tags (assigned with AI vision assistance and spot checks) and per-taxon confusion baselines, then are calibrated by play. The maintainer play-tests levels rather than rating individual cards.
- **Changed by D-037:** ratings are now a sum of parts, corrected by many players' answers.
- **Alternatives considered:** The maintainer rates every card by hand.
- **Consequences:** Ratings will be rough until enough play data exists; a small beta group would speed calibration.

## D-007: Organize species into optional packs (2026-12-22)

- **Status:** accepted
- **Context:** Players want all huntable waterfowl, optional marsh and webless game birds, and the protected look-alikes of each.
- **Decision:** Packs: Ducks & Coots (core), Geese & Brant, Swans & Cranes (optional), Marsh Birds (optional). Each pack includes its protected or restricted look-alikes. Pack selection works alongside the region filters.
- **Alternatives considered:** A single species list.
- **Consequences:** Packs are data, so new packs need no code changes.

## D-008: Model regions as region sets, flyway to state (2026-12-22)

- **Status:** accepted
- **Context:** Flyway filtering is a core feature, regulations are set by state, and other parts of the world may be added later.
- **Decision:** Regions are hierarchical (flyway → state or province → optional zone) and grouped into region sets. The first set is the four North American flyways. A state may belong to more than one flyway.
- **Alternatives considered:** Flyways only.
- **Consequences:** Adding a new part of the world is a data change.

## D-009: Store regulation status per taxon, state, and season, as training material only (2026-12-22)

- **Status:** accepted
- **Context:** Legal status differs by state and changes yearly; for example, Barrow's Goldeneye has a closed season in Maine while Common Goldeneye is legal.
- **Decision:** Store broad statuses (`huntable`, `restricted`, `closed`, `protected`) per taxon × state × hunting season, each with a link to its official source. The app always tells players to check their state's current regulations and never presents itself as legal guidance.
- **Alternatives considered:** Flyway-level status; no regulation data.
- **Consequences:** The table needs a yearly data update. Regulation data arrives in Phase 2.

## D-010: License the code under GPL-3.0 (2026-12-22)

- **Status:** accepted
- **Context:** The repository was created with GPL-3.0, matching most of the maintainer's public projects.
- **Decision:** DuckDeck's code is GPL-3.0. Photos keep their individual licenses (D-005).
- **Alternatives considered:** AGPL-3.0; MIT.
- **Consequences:** Whether DuckDeck's own content data (taxa, field-mark notes, difficulty data) gets a separate content license is open (see DD-1.13).

## D-011: Use the workflow skills from `nlafevers/agents` without copying them (2026-12-22)

- **Status:** accepted
- **Context:** The roadmap-writer, roadmap-implementer, and conventional-committer skills are maintained in the private `nlafevers/agents` repository.
- **Decision:** Reference the skills from that repository; do not copy them into DuckDeck. Sessions that use them attach both repositories.
- **Alternatives considered:** Vendoring the skills into this repository.
- **Consequences:** Contributors without access to `nlafevers/agents` follow the rules in `AGENTS.md` alone.

## D-012: No AI attribution in commits, pull requests, or branch names (2026-12-22)

- **Status:** accepted
- **Context:** The maintainer wants the project history to read as the project's own.
- **Decision:** Commit messages, pull request titles and descriptions, and branch names never mention or link to AI agents, models, tools, or sessions.
- **Alternatives considered:** Default tool attribution.
- **Consequences:** Tools that add attribution automatically must have it removed before merge.

## D-013: Tech stack (2026-12-22)

- **Status:** accepted
- **Context:** The maintainer has no stack preference. The app is an offline-capable, mostly client-side game with a content pipeline.
- **Decision:** TypeScript throughout; Vite for building; React for the UI; Vitest for unit tests; Playwright for browser tests; ESLint and Prettier; a Workbox-based service worker (e.g. `vite-plugin-pwa`); IndexedDB for on-device storage; npm with the current Node.js LTS release; GitHub Actions for CI and deployment. Content pipeline scripts are TypeScript run with Node.js.
- **Alternatives considered:** Svelte or Preact (smaller, fewer contributors know them); Flutter (not web-first).
- **Consequences:** One language for app and pipeline. React's ecosystem makes later app-store wrapping and contributions easier.

## D-014: Use stable kebab-case IDs for taxa (2026-12-22)

- **Status:** accepted
- **Context:** 4-letter banding codes are familiar to hunters but do not exist for most subspecies and populations.
- **Decision:** Each taxon's ID is a stable kebab-case slug of its common name (e.g. `mallard`, `canada-goose-dusky`). The banding code is stored as an attribute when one exists.
- **Alternatives considered:** Banding codes as IDs; iNaturalist taxon IDs as IDs (stored as an attribute instead).
- **Consequences:** IDs never change once published; renamed taxa keep their old IDs.

## D-015: Use Elo-style ratings for cards and players (2026-12-22)

- **Status:** superseded by D-036, D-037, and D-038
- **Context:** The game needs a difficulty estimate that starts rough and improves with play, on one device now and across players later.
- **Decision:** Cards and players carry Elo-style ratings updated after every answer, with question-format modifiers added to card ratings (`DESIGN.md` §4). Rating maths lives in one module with tests.
- **Alternatives considered:** Fixed difficulty tiers; full item response theory models (better suited to the Phase 3 server).
- **Consequences:** Phase 3 can recalibrate server-side using the same model or replace it behind the same interface.

## D-016: Content packs reference images by URL (2026-12-22)

- **Status:** accepted
- **Context:** Photos must not be committed to the repository (`AGENTS.md`), and R2 hosting needs a Cloudflare account that is not set up yet.
- **Decision:** Pack manifests reference each image by URL. During development, manifests may point at the original source URLs (for example iNaturalist's open-data images). Release builds point at resized copies on R2 (DD-1.13).
- **Alternatives considered:** Committing a small development photo set; setting up R2 first.
- **Consequences:** Development builds need network access to source hosts; offline play is only guaranteed for release packs.

## D-017: Include Canadian provinces and territories in flyway regions, without regulation data (2026-12-22)

- **Status:** accepted
- **Context:** The administrative flyways extend into Canada, and many birds hunted in the U.S. breed or stage there. Canadian hunting regulations are set federally and provincially, separately from U.S. state regulations.
- **Decision:** The North American flyway region set includes Canadian provinces and territories, so flyway filters cover them. Regulation status data stays U.S.-only for now.
- **Alternatives considered:** U.S. states only; Canada with regulation data.
- **Consequences:** Canadian players can filter by flyway; the Shoot / Don't Shoot mode (Phase 2) is unavailable for Canadian home regions until Canadian regulation data is added. Mexico is not included yet.

## D-018: Include regular rarities, leave out true vagrants (2026-12-22)

- **Status:** accepted
- **Context:** Some species, such as Eurasian Wigeon, appear rarely but regularly in North American flyways; others are true vagrants seen only a handful of times.
- **Decision:** Include regular rarities with abundance `rare`, which lowers how often they are drawn. Leave true vagrants out for now.
- **Alternatives considered:** Only common and uncommon taxa; every recorded species.
- **Consequences:** The taxa list needs a documented rule for "regular" (for example, recorded in most recent years in at least one flyway), applied in DD-1.2.

## D-019: Pin TypeScript 6.0 until typescript-eslint supports TypeScript 7 (2026-12-22)

- **Status:** accepted
- **Context:** D-013 chose TypeScript and ESLint. TypeScript 7 (the native compiler) is the current release, but typescript-eslint 8.77 supports TypeScript only below 6.1, because its type-aware rules need the JavaScript compiler API.
- **Decision:** Pin `typescript` to `~6.0` and keep type-aware linting. Move to TypeScript 7 once typescript-eslint supports it.
- **Alternatives considered:** TypeScript 7 with linting that is not type-aware; TypeScript 7 with `--legacy-peer-deps` (unsupported combination).
- **Consequences:** Type checking uses the slower JavaScript compiler for now; no language features used here differ between 6.0 and 7.

## D-020: Merge pull requests with merge commits only (2026-12-22)

- **Status:** accepted
- **Context:** The roadmap records each task's commit hash (for example `(Commit: b6a5b42)`). Squash merges and rebase merges create new commits on `main`, so those hashes would no longer appear in `main`'s history.
- **Decision:** Merge pull requests with a merge commit. Disable squash and rebase merging in the repository settings, and allow only the merge method in the `main` branch ruleset.
- **Alternatives considered:** Squash merging (cleaner history, but breaks the roadmap's commit trail); rebase merging (same problem).
- **Consequences:** `main` keeps every task commit plus one merge commit per pull request. Linear history cannot be required.

## D-021: Define "regular" by yearly occurrence and start abundance from harvest share (2026-12-22)

- **Status:** accepted
- **Context:** D-018 includes regular rarities and leaves out true vagrants, but needs a rule for "regular". Abundance per flyway also needs a basis that can be checked and repeated.
- **Decision:** A taxon is regular in a flyway if a cited source shows it there every year or nearly every year. Abundance starts from the species' share of the flyway's duck harvest in the U.S. Fish and Wildlife Service harvest report (`common` from 1%, or 0.5% for sea ducks and mergansers; `uncommon` from 0.1%; otherwise `rare`), and regional sources replace that value where they give a clearer picture. The full rules are in `content/README.md`.
- **Alternatives considered:** American Birding Association rarity codes, which rate the whole continent and not each flyway; abundance from eBird data (its terms restrict redistribution); expert judgment without sources.
- **Consequences:** Garganey, Baikal Teal, Falcated Duck, Common Pochard, Smew, Stejneger's Scoter, and Masked Duck are left out; Tufted Duck and wild Muscovy Duck are included as `rare`. Harvest under-represents lightly hunted species and does not cover Canada, so some values will need refining.

## D-022: Validate content with Zod and run content scripts with tsx (2026-12-22)

- **Status:** accepted
- **Context:** Content files need runtime validation and matching TypeScript types, and content scripts are TypeScript run with Node.js (D-013). Node.js 22 releases before 22.18 cannot run TypeScript directly.
- **Decision:** Define content schemas with Zod in `src/content/schema.ts` and derive the types from them. Run content scripts with `tsx`. Both are MIT-licensed.
- **Alternatives considered:** JSON Schema with Ajv (types would be generated or written twice); hand-written checks; requiring a newer Node.js.
- **Consequences:** The app can reuse the same schemas to check downloaded packs. Zod adds to the app's download size once the app imports it.

## D-023: Keep photo choices in curation files and build packs from them (2026-12-22)

- **Status:** accepted
- **Context:** Accepted photos need a reviewable record with credits, tags, and crops. Packs need a complete manifest, which mostly repeats data that is already in the content files.
- **Decision:** Keep one curation file per taxon in `content/curation/` as the source of truth, with crops listed under each photo. A build command combines it with the other content files into a pack manifest. Built manifests are not committed. Photo IDs combine the taxon, the source, and the source's photo ID, and card IDs add the crop's ID. Photos count as `verified` only after a person who knows waterfowl confirms them, so iNaturalist's research grade alone is `unverified`.
- **Alternatives considered:** Editing pack manifests by hand (repeats data and drifts); one curation file per pack (a photo shared by two packs would be listed twice); treating research grade as verified.
- **Consequences:** DD-1.4 needs a build step to give the app its pack. Every development photo needs a label review before it can be used in a release (DD-1.12).

## D-024: Show the development pack on the live site while its labels are unverified (2026-12-22)

- **Status:** superseded by D-070
- **Context:** Merging to `main` deploys the site, and the first playable round uses the development pack, whose species labels no expert has checked. A wrong label teaches the wrong answer (`DESIGN.md` §4.4).
- **Decision:** Show the development pack on the live site for now. The home screen tells players that the labels have not been checked, as long as the pack contains unverified photos.
- **Alternatives considered:** Showing the photos only in local builds until the label review.
- **Consequences:** The game can be tried on a phone now. The first release pack still needs a label review (DD-1.12).

## D-025: Build pack manifests with the site, and download them when the app starts (2026-12-22)

- **Status:** accepted
- **Context:** D-023 keeps built manifests out of the repository, so the app needs another way to get its pack.
- **Decision:** A Vite plugin builds the manifests from the content files and serves them at `packs/<pack ID>.json`, in development and in the production build. The app downloads the manifest and validates it with the same schemas as the build. A content problem stops the build.
- **Alternatives considered:** Bundling the manifest into the app's code (every player would download every pack); a separate script to run before each build (easy to forget).
- **Consequences:** A new pack is added to the site in `vite.config.ts`. Zod is now part of the app's download, as D-022 expected.

## D-026: Log every answer in a versioned format in IndexedDB (2026-12-22)

- **Status:** accepted
- **Context:** `DESIGN.md` §5.1 records every answer on the device in the format that the Phase 3 server will accept, but does not define that format.
- **Decision:** Each record has a format version, a random ID, a random round ID, the mode and level, the pack and its version, the card, the right answer, the choices in the order shown, the player's answer, whether it was correct, the time, and the response time measured from when the photo appears. The schema is in `src/game/attempt.ts`. It holds nothing that identifies the player. Records are stored in IndexedDB through the `idb` library (ISC license). Skipped photos are not logged.
- **Alternatives considered:** `localStorage` (small and slow for a growing log); IndexedDB without a library (more code, and easy to get wrong).
- **Changed by D-037:** format version 3 (DD-1.15) saves more about each answer, in `src/game/attempt.ts`.
- **Consequences:** Ratings and reviews (DD-1.7) can be worked out from the log. Changing the fields needs a new format version.

## D-027: Make look-alikes from other flyways a player option (2026-12-22)

- **Status:** accepted
- **Context:** Flyway filters decide which species a round asks about. Wrong answers could follow the same filters, or include species the player is unlikely to meet.
- **Decision:** Wrong answers come only from the selected flyways and packs by default. An option in the settings, off by default, adds look-alikes from other flyways. With it on, a card whose species has such a look-alike offers one of them as a wrong answer whenever the player picks from choices. These species are never the right answer.
- **Alternatives considered:** Never offering them; offering them automatically on harder cards.
- **Consequences:** The option replaces one wrong answer even when the others come from other species groups, because the player asked for harder choices. The question then counts as harder (D-037).

## D-028: Draw common species four times as often as rare ones (2026-12-22)

- **Status:** accepted
- **Context:** D-018 says that abundance lowers how often rare species are drawn, but not by how much. Several rare species are protected look-alikes that hunters must recognize, so they should not disappear from rounds.
- **Decision:** Each card's species is drawn with weight 4 for `common`, 2 for `uncommon`, and 1 for `rare`, and then one of its photos is drawn. With several flyways selected, the highest abundance counts. A species appears at most twice in a round unless too few others are left.
- **Alternatives considered:** Weights that follow harvest numbers (rare species would almost never appear); equal weights (rare birds would seem as likely as Mallards).
- **Consequences:** The number of photos a species has does not affect how often it appears. Adaptive selection (DD-1.7) builds on these weights.

## D-029: Save the flyway and pack choices in local storage (2026-12-22)

- **Status:** accepted
- **Context:** The choices are small, and the home screen needs them as soon as it appears. IndexedDB, which holds the answer log (D-026), can only be read with a delay.
- **Decision:** Save the choices in the browser's `localStorage`. When saved flyways or packs no longer exist, the app drops them, and selects everything if none are left.
- **Alternatives considered:** IndexedDB, with a loading state on the home screen.
- **Consequences:** Exporting or syncing player data later has to read both places.

## D-030: Add up points from tags and a confusion baseline for starting ratings (2026-12-22)

- **Status:** superseded by D-037. Its points can still serve as first guesses
- **Context:** D-006 derives starting ratings from photo tags and confusion baselines, and D-015 puts them on an Elo scale, but neither gives numbers. No play data exists yet.
- **Decision:** A close, sharp, side view of an unmistakable drake in breeding plumage rates 800. Points are added for a bird that is easily confused with others, female, or in dull plumage; for flight, distance, poor light, and unusual angles; and for few visible field marks. A crop removes up to half of the points for distance, because the bird gets larger but not sharper. Each taxon has two hand-set confusion baselines, one for drakes in breeding plumage and one for all other birds. Ratings are calculated whenever a pack is built, and are not stored in the content files.
- **Alternatives considered:** Counting look-alikes as the baseline (a drake Mallard has five and is easy, while Barrow's Goldeneye has one and is hard); asking for a rating per photo during curation.
- **Consequences:** D-034 adds ratings for telling the sex, age, and eclipse plumage. The ones here are for naming the species. Changing the points changes every card at the next build. The baselines and points are estimates that calibration by play corrects (DD-1.7). A knowledgeable person should review the baselines together with the field marks.

## D-031: Work out ratings and reviews by replaying the answer log (2026-12-22)

- **Status:** accepted
- **Context:** D-015 chose Elo-style ratings, and `DESIGN.md` §4 describes adaptive rounds, but neither says how ratings are stored, how fast they move, or how a round is put together.
- **Decision:**
  - The app replays the answer log (D-026) before each round to get the player's ratings, card ratings, and reviews. Nothing else is stored.
  - A new player starts at 1000, which gives about a 76% chance on the easiest cards (800). A player has an overall rating plus an adjustment per species group. Card ratings move slowly, because one player's answers say little about a card.
  - A round of 10 has up to two missed cards that are due, one easier card, one harder card, and otherwise cards with a 75–85% expected chance of success. When too few cards fit, the closest ones fill in.
  - A missed card is due in the next round. After a right answer it comes back a day later, and then a week later.
  - Photos from the last 20 answers are avoided when enough others are left.
- **Alternatives considered:** Storing ratings next to the log (they could disagree, and a change to the formula would not reach past answers); choosing each card after the previous answer (more responsive, but the next photo could not be loaded ahead).
- **Changed by D-038 and D-039:** ratings, the review schedule, and how a round is put together. Replaying the log and avoiding recent photos stay the same.
- **Changed by D-034:** the starting rating, the meaning of a rating, and how a round is put together. Replaying the log, the reviews, and avoiding recent photos stay the same.
- **Consequences:** Changing the formula updates every player's ratings the next time they play. Answers to cards that are no longer in any pack stop counting, so published cards should keep their IDs. Players who miss many cards collect more reviews than two per round can clear.

## D-032: Let players choose rounds of 5, 10, or 20 cards (2026-12-22)

- **Status:** accepted
- **Context:** DD-1.4 fixed rounds at 10 cards, while the design said 10 to 15. Players have different amounts of time, from a short break to a long practice session.
- **Decision:** A setting offers rounds of 5, 10, or 20 cards, with 10 as the default. Points count cards answered, not rounds finished, so that short rounds are not the quickest way to earn it. DD-1.8 adds both.
- **Alternatives considered:** Always 10 cards; endless rounds that the player stops (no natural moment for the score and the review list).
- **Consequences:** Card selection has to work for each length, including how many missed cards a round brings back.

## D-033: Unlock levels by estimated skill (2026-12-22)

- **Status:** superseded by D-034, which removes levels
- **Context:** `DESIGN.md` §2.2 suggested unlocking the next level at 80% correct over the last 30 cards. Rounds now aim for about 80% for every player (D-031), so that rule would come down to luck.
- **Decision:** The next level unlocks when the player's estimated skill reaches a set mark for that level. The marks are part of the level rules (D-034).
- **Alternatives considered:** 80% over the last 30 cards; a number of cards played (volume, not mastery).
- **Consequences:** Skilled players move up quickly. The app has to show the player's skill and the next mark, so that unlocking makes sense.

## D-034: Build each round around the player's rating, without levels (2026-12-22)

- **Status:** superseded by D-036 to D-040 and D-044 before it was accepted. There are still no levels
- **Context:** Players already have an Elo-style rating (D-015), so levels on top of it add a second, coarser scale. Photo ratings (D-030) also assume that every question is about the species, while what makes a photo hard depends on what is asked.
- **Decision:**
  - **No levels.** Players see their rating. A rating is the difficulty of questions that the player gets right 80% of the time. New players start at 800, the difficulty of the easiest question.
  - **A question's difficulty** is the photo's points plus points from a matrix of question and answer types. Both matrices are in the code of DD-1.8.
  - **Question types:** the species; the species and age; the species and sex; or everything together: species, sex, age, and eclipse plumage. Every part has to be right. Species streaks and mastery (D-035) need only the species.
  - **Answer types:** four unlike species; four of the same group; six with look-alikes; typing the name; typing it within 30 seconds, or 40 when the question asks for more than the species. Typing suggests matching names, so spelling does not matter. "I don't know" counts as a miss.
  - **Photo points** depend on what is asked: a hen is easy to recognize as a hen, but harder to name. When a question has several parts, the hardest one decides. A photo gets only questions that its tags answer. Groups whose sexes look alike get no questions about sex or eclipse plumage.
  - **A round's difficulties** follow a normal distribution around the player's rating, with a standard deviation of 120 points. They are normalized, so that the round's average matches the rating whatever the number of cards. When no question fits a target, the other cards of the round make up for the difference.
  - **Recent scores lean the distribution.** The app compares the last 30 answers with what the rating predicted. After better results, the harder side stretches and the easier side shrinks, by up to half. After worse results it is the other way around.
  - **Species groups:** the player's overall rating is the average over the groups they have met, and each question aims at the rating for its own group.
  - The answer log gets a second format version (D-026) with the question type, its difficulty, and every part of the answer. Answers in the first version still count.
- **Alternatives considered:** Five levels, with photos and answers raised together or mixed by skill (coarser than the rating, and two scales to explain); drawing every card at the player's exact rating (monotonous); a rating at which players get half their answers right, as in chess (rounds around it would feel like failing); asking for the sex or age alone (easy, and D-002 is about telling species apart).
- **Consequences:** All points are estimates that play corrects card by card. Changing them reaches past answers too, because ratings come from the log (D-031). A pack needs easy and hard photos to match every rating: nothing is easier than 800, so rounds are too hard for players who miss most of those. The full question can also serve a review mode, where players' answers about unverified photos count as votes (DD-4.2). Questions about sex, age, and plumage are only as reliable as the photo's tags, so an expert has to check those too.

## D-035: Set the rules for XP, streaks, mastery, and badges (2026-12-22)

- **Status:** accepted
- **Context:** `DESIGN.md` §2.4 asks for XP, streaks that forgive missed days, and a field journal with badges, but gives no rules.
- **Decision:**
  - **XP** is a simple running total. A right answer earns 10 to 30 XP, depending on the question's difficulty (D-034): 1 more for every 35 points above 800. A miss earns 2.
  - **Practice streaks** count the days with at least one answer. One missed day does not end a streak, but two in a row do.
  - **Species streaks** start to show after 5 right answers in a row for a species, and go on until the player gets it wrong.
  - **Mastery** needs the right species on 3 different photos in each of six categories: drakes on the water, drakes in flight, hens on the water, hens in flight, drakes in eclipse plumage, and young birds. Whistling-ducks, geese, swans, cranes, rails, coots, and shorebirds have three: adults on the water, adults in flight, and young birds, because their sexes look alike. Birds on land, mixed pairs, and birds of unknown age or sex count toward none.
  - **Badges** are given per species group and flyway, for mastering every species of the group that regularly occurs there.
  - Mastered species and badges are saved on the device once earned, so that new content or rules never take them away. Everything else is worked out from the answer log, like ratings (D-031).
- **Changed by D-040:** points for learning mode replace the XP rule, and start again at zero (D-048). Streaks, mastery, and badges stay the same.
- **Changed by D-110:** a miss starts a kind of photo over.
- **Alternatives considered:** Mastery from the last few answers (too easy, and possible from easy photos alone); badges that follow the player's flyway settings (they could be lost by adding a flyway); ranks earned with XP.
- **Consequences:** Mastering a duck takes at least 18 suitable photos, so no species can be mastered until packs have them. Rare species may never have enough openly licensed photos of eclipse drakes or young birds. XP may later help weight players' contributions (DD-4.2).

## D-036: Rest every mode on one rule for the chance of a right answer (2026-12-22)

- **Status:** accepted
- **Context:** D-034 added up fixed points for photos and questions on an Elo scale. The numbers had no meaning of their own, the chance of a lucky guess was the same for every question, and the planned modes would each have needed their own system.
- **Decision:**
  - One engine serves every mode. Rounds and points ask it only for the chance of a right answer.
  - Difficulty is measured in steps. One step harder cuts the odds of knowing the answer in half.
  - `P(right) = g + (1 − g) · 2^x / (1 + 2^x)`, where x is the player minus the card, and g is the chance of a lucky guess.
  - Zero is the average card of the core pack.
  - The engine must keep passing the situations in `DESIGN.md` §4.8, as automatic tests with simulated players.
- **Alternatives considered:** Elo points (the same curve, at about 120 points per step, but without guessing or uncertainty); difficulty points set by hand.
- **Consequences:** The number of choices and questions with several parts need no difficulty of their own. This is a standard model in educational testing, so it can be reviewed by someone from that field.

## D-037: Rate the photo and the question separately, from many players' first answers (2026-12-22)

- **Status:** accepted
- **Context:** A missed card can mean a hard photo or a hard question. Players who review the same photos every year remember them, and would wear a photo's rating down.
- **Decision:**
  - A card's difficulty is the sum of bird, view, photo, and question, each rated once per subject (species, sex, age, plumage). A photo gets only questions that its tags answer.
  - Birds, views, and questions start with first guesses from tags. A photo's own part starts at zero.
  - An answer counts toward a photo only if it comes from learning mode, the player has never seen the photo in any mode, and the player's skill is known (after about 30 answers, when their earlier first answers count too).
  - Photos never change on a player's device. Counted answers from all players are fitted together, and the results ship with the next photo pack.
  - Every saved answer holds: the player's random ID, the photo, the mode, and the date; what was asked and given, and the choices shown; the exact answer, hints, time taken, and points earned; time limits for the answer and for the photo; and the versions of the app, the pack, and the engine.
- **Alternatives considered:** One rating per card, moved after every answer. In a simulation of yearly reviewers, it made photos look 0.9 steps too easy, while first answers alone moved them 0.0.
- **Consequences:** The four parts may not simply add up. A part for a combination can be added later: in a simulation, refitting the same answers barely changed players' skill. This only works if answers are saved in full from the start. Tags alone put a photo about 1 step off; 120 first answers bring that to about 0.5. A photo keeps its ID when its crop or tags change.

## D-038: Track skill and memory apart (2026-12-22)

- **Status:** accepted
- **Context:** A player who returns after months has lost some birds but not their eye for birds. One rating cannot show that.
- **Decision:** What a player brings is skill, plus memory of the bird, plus memory of the photo. Skill has one overall value with adjustments per species group and per subject. Memory halves after a time that grows with each successful review. By bird, the engine tracks only memory. Every estimate has its own uncertainty, and a surprise moves the least certain one most.
- **Alternatives considered:** A skill for each bird (most birds would never get enough answers); uncertainty that grows with time away (made no difference in simulation).
- **Consequences:** In simulation, an average player gets 73% right in the first round after ten months, and 77% in the second. Without memory it was 53%, then 69%. The strength of memory and how fast it fades start as guesses, and need repeated answers to correct.

## D-039: Aim learning rounds at 80%, and let players outgrow them (2026-12-22)

- **Status:** accepted
- **Context:** Learning mode should use spaced repetition, interleaving, short lessons, and support that fades (`DESIGN.md` §4.6), without busy work for players who already know ducks.
- **Decision:**
  - Rounds aim for 80% right answers, with difficulties in a normal distribution one step wide.
  - Recent scores do not skew a round separately, because each round already follows from the last one.
  - The app asks new players once, "How well do you know ducks?", to set the first estimate.
  - "I don't know" is always possible. It shows the bird and its name, and counts as a miss without a lucky guess. There are no separate cards that introduce new birds.
  - Beginners get unlike choices. A player whose hardest cards are all predicted above 80% is pointed to the challenges, and learning mode only brings back birds due for review.
- **Changed by D-049:** players can practice birds that they have outgrown.
- **Alternatives considered:** Skewing by the last 30 answers, as in D-034 (within a point or two of the same result in simulation); showing each new bird with its name first (added a point or two for beginners, and work for everyone).
- **Consequences:** The target is a choice between two findings: a similar learning system aimed for 75%, and a theoretical study found about 85%. Being off target does not bias the photos, because each answer is compared with the chance predicted for that player.

## D-040: Pay points in learning mode by fair odds (2026-12-22)

- **Status:** accepted
- **Context:** D-035 paid 10 to 30 XP from the points of D-034, which no longer exist.
- **Decision:**
  - A right answer earns 1 divided by the typical player's chance of getting it right. The typical player is defined as someone who gets the average photo right 80% of the time, with four choices from the same species group.
  - Each part of a question is scored on its own, and the points are added.
  - A wrong answer earns nothing and costs nothing. "I don't know" earns the chance of a lucky guess times the points, so that blind guessing has no advantage.
  - Streaks and full rounds do not multiply points.
  - Points are saved with the answer and never change afterward. Each mode keeps its own total.
- **Alternatives considered:** Fixed points per level of difficulty; points based on the player's own chance (the same feat would earn players different amounts).
- **Consequences:** Early on, points are only as good as the first guess about a card's difficulty. In simulated rounds of 10, beginners earned about 8 to 10 points, average players 12 to 23, and experts 22 to 44.

## D-041: Have one learning mode and three challenges (2026-12-22)

- **Status:** accepted
- **Context:** One identification mode tried to let both the app and the player control the difficulty.
- **Decision:** In learning mode the app controls difficulty and progress, and only this mode uses teaching techniques. In the challenges the player controls the difficulty: hunting, survey (scouting), and fine details, which is for difficult identifications. Any mode can be timed. All modes have points, badges, and streaks, each with its own total. Only learning mode changes a player's skill or a photo's difficulty.
- **Alternatives considered:** Separate modes for hen or drake, shoot or don't shoot, and flush, as planned before. The first becomes a question, the second becomes hunting, and the third a timer.
- **Consequences:** The names of the challenges are not final. A photo first seen in a challenge no longer counts toward its difficulty, so challenges should prefer photos whose difficulty is settled.

## D-042: Score hunts by a full bag, legal birds taken, and bad shots (2026-12-22)

- **Status:** accepted
- **Context:** A hunt should reward filling a legal bag quickly, and punish shooting the wrong bird as seriously as it deserves.
- **Decision:**
  - The score is `V · [(h/B) · (h/n) − c·w]`, explained in `DESIGN.md` §2.4.
  - The player sets the cost c of a bad shot to 1, 2, or 3 perfect hunts. It does not change V.
  - A hunt goes on after a bad shot, and the score can go negative. In a strict hunt, which is an option, one bad shot ends it.
  - Hunts have no end, or a set number of cards. The app shows a score for the hunt, the session, and a lifetime.
- **Alternatives considered:** A floor of 1/3 or 1/2 for a full bag, however long it took. It asks for the same caution as a higher cost for bad shots, so one of the two is enough.
- **Consequences:** Firing at everything loses. A cost below about 0.4 would make it profitable, so the cost never goes below 1. A slow, clean hunt earns little: a full bag after three times the limit scores 33%.

## D-043: Let players confirm an editable table of bag limits (2026-12-22)

- **Status:** accepted
- **Context:** Limits differ by state and change every season. Waiting for every state's data would delay the hunting challenge.
- **Decision:** Choosing a state fills in a table of limits. The player can change every number, and has to confirm the table at the bottom before hunting. A state without stored limits starts with an empty table. The first states are Maine, Arkansas, and Texas, then Louisiana, California, and Minnesota, which have the next highest duck harvests in the [federal report for 2023–24 and 2024–25](https://www.fws.gov/sites/default/files/documents/2025-09/migratory-bird-hunting-activity-and-harvest-during-2023-24-and-2024-25-hunting-seasons.pdf). All states are the goal.
- **Alternatives considered:** Only states with checked limits.
- **Consequences:** Stored limits need an official source link for every entry (D-009) and a check every season. The disclaimer appears with the table.

## D-044: Judge typed names by the bird the player meant (2026-12-22)

- **Status:** accepted
- **Context:** Typing should test identification, not spelling.
- **Decision:** Capitals and hyphens do not matter. Hunters' names count, and the app shows the standard name. Common misspellings and names a letter or two off count, with a note that shows the spelling. When a name fits several birds, the app asks which one, whether or not either is right. An answer that fits no bird is asked again and does not count as a miss. Suggested names are an option, and appear only once the letters fit a single bird in the whole collection.
- **Alternatives considered:** Suggesting all matching names, as in DD-1.8 (it turns typing into picking from choices).
- **Consequences:** Each species needs a list of hunters' names and expected misspellings, and the app must check that a misspelling is not closer to another species.

## D-045: Take first guesses about difficulty from the earlier points (2026-12-22)

- **Status:** accepted
- **Context:** D-037 needs a first guess for birds, views, and questions, before there are answers from many players. D-030 and D-034 already have points for tags and for ways of asking.
- **Decision:** The engine measures difficulty only in steps (D-036). The earlier points for difficulty serve once, to fill in the first guesses: 120 of them are one step. A card with 200 points, named from unlike choices, is zero on the scale. That is about the average of the photos collected so far. Typing starts at the same guess with and without suggested names. Together, first guesses are assumed to be about one step off: birds account for 30% of that uncertainty, views for 20%, the photo itself for 40%, and the way of asking for 10%.
- **Alternatives considered:** Equal steps between easier and harder tags (it would throw away the rough distances that the points hold).
- **Consequences:** The app keeps the earlier points until learning mode uses the engine. DD-1.15 then removes them and writes the first guesses directly in steps. The points that players earn (D-040) are something else, and stay. Zero has to be checked again when the core pack is complete (DD-1.12). In simulation, answers corrected a wrong guess about typing from 1.67 to 2.21 steps, where 2.27 was true.

## D-046: Fill in the rules for memory and learning rounds (2026-12-22)

- **Status:** accepted
- **Context:** D-038 and D-039 describe memory and learning rounds, but leave some rules open.
- **Decision:**
  - **Memory of a bird** is kept per species, and helps to name it. Telling its sex, age, or plumage depends on skill alone.
  - **Practice** closes half of the distance to full memory, which is worth 4 steps. Memory first halves after 2 days. After a right answer, that time grows by up to three times, depending on how much had faded, so repeating a bird within minutes gains nothing. A miss shortens it to 60%.
  - **Uncertainty of memory** grows as it fades, because some people forget more slowly than others.
  - **A bird is due** when the chance of naming it (four choices, same group) is below 85% and less than 60% of the memory is left.
  - **New birds** count as new only if skill alone is not enough to name them 80% of the time. Players who already know ducks therefore do not have to wait for them.
  - **The sex, age, and eclipse plumage** are asked only when the player is likely enough (80%) to name the bird. The target of 80% is the average over the parts of a question.
  - **Outgrown** means that the birds with a question at or below 80% cannot fill a round, with two cards each.
- **Alternatives considered:** Memory per species and plumage (four to six times as many birds to learn and review); asking beginners for everything at once (easy questions about the sex would have hidden that they cannot name the bird).
- **Consequences:** A player who learned the drake is expected to know the hen better than they may. The first miss corrects that. The numbers for memory come from simulation, and need real answers to correct.

## D-047: Keep the average card and the easiest question fixed when fitting difficulty (2026-12-22)

- **Status:** accepted
- **Context:** D-037 fits all answers together. Answers alone cannot tell harder photos from stronger players, so the whole scale could drift with every fit, and points with it.
- **Decision:** After each fit, the average photo and the easiest way of asking keep their first guesses, separately for each subject. What the player remembers of the bird is taken into account. A photo is flagged for label review when more than half of the stronger half of its players pick the same other bird, out of at least five who could.
- **Alternatives considered:** Keeping the average player fixed (players come and go, photos stay).
- **Consequences:** In simulation, five years of yearly reviews moved the average photo by 0.00 steps. Before this rule, and the uncertain memory of D-046, it moved by 1.2 steps.

## D-048: Show total points and known birds instead of a skill number (2026-12-22)

- **Status:** accepted
- **Context:** The home screen showed the rating, which D-036 to D-038 replaced. The XP earned so far followed the rules of D-035.
- **Decision:** The home screen shows the total points from learning mode, the streak, and which birds are sharp or rusty. There is no number for skill. **Rusty** birds are due for review (D-046). **Sharp** birds were named right the last time, and the player would most likely name them right again (at least 85%, from four choices of the same group). The field journal shows the same for each species. Points start at zero: answers from before DD-1.15 have none, but still count toward skill, memory, streaks, and mastery.
- **Alternatives considered:** Showing skill as a number (in steps it means little, and it falls after a bad day); turning earlier XP into points (nothing has been released, and XP followed other rules).
- **Consequences:** Points only grow. Whether a bird is sharp or rusty follows from the engine, so it can change with a new version of it.

## D-049: Let players practice birds that they have outgrown (2026-12-22)

- **Status:** accepted
- **Context:** D-039 limits players who have outgrown learning mode to birds due for review, and points them to the challenges. There is no challenge before DD-1.9. In simulation with the ten species of the development pack, experts ran out of questions after one round, and average players after two.
- **Decision:** When nothing is due for review, the app says that the player has outgrown these birds, and offers more flyways or packs, or to **practice anyway**. That makes a full round from the hardest questions there are.
- **Alternatives considered:** Only birds due for review (nothing to play for days or weeks).
- **Consequences:** These answers count like any others. They earn points, but change the estimate of skill little, because the engine expects them to be right. DD-1.9 adds the challenges to the same screen.

## D-050: Round the first guesses about difficulty to a tenth of a step (2026-12-22)

- **Status:** accepted
- **Context:** D-045 asks for first guesses written in steps instead of points.
- **Decision:** The tables in `src/engine/first-guesses.ts` hold the earlier points divided by 120, rounded to a tenth. For example, a bird in flight is 1 step harder, a far one 1.9, and typing the name 1.7 instead of picking from unlike choices.
- **Alternatives considered:** Exact values such as 1.04 (they suggest a precision that rough guesses do not have).
- **Consequences:** Rounding moves a card by a third of a step at most. The average card of the development pack is within half a step of zero. The core pack needs the check again (D-045).

## D-051: Find the bird that a typed name means (2026-12-22)

- **Status:** accepted
- **Context:** D-044 says what to accept, but not how close a misspelling has to be, or which name wins when several fit.
- **Decision:**
  - **Order:** a whole name first, then whole words of a name, such as "pintail", and then the closest misspelling. At each point, the standard name wins over hunters' names, so "mallard" is never the "black mallard".
  - **Misspellings:** one wrong, missing, extra, or swapped letter in names of 4 to 7 letters, and two in longer ones. When two birds are equally close, the app asks which one.
  - **Too vague:** when a name fits more than six birds, such as "duck", the app asks for more of it.
  - **All birds count**, also those that no installed pack has photos of. Otherwise the answer to "teal" would give away which teal a round can show.
  - **Hunters' names** are in the taxon files. Two species can share one: "bluebill" is both scaup.
- **Alternatives considered:** A list of expected misspellings for each species, as D-044 expected (the closest name already covers the ones we tried, and a list would never be complete).
- **Consequences:** A test checks that no standard name with one wrong or missing letter is taken for another bird. A knowledgeable person has to review the hunters' names (DD-1.12).

## D-052: Judge every part of a question separately (2026-12-22)

- **Status:** accepted
- **Context:** D-039 and D-040 give partly right answers points and allow "I don't know", but do not say how the two meet in a question with several parts.
- **Decision:**
  - A player who does not know the species is still asked about the sex, age, or plumage, and can answer some of them and leave the rest.
  - Points are rounded to a tenth for each part, saved with the answer, and shown that way.
  - A look-alike from another flyway (D-027) makes any set of choices count as birds of the same group, because the choices are no longer unlike.
  - The time limit of DD-1.8 is gone from learning mode. The answer format has room for one, because any mode can be timed later (D-041).
- **Alternatives considered:** Ending the question at "I don't know" (the player may well see that it is a hen); whole points (an easy card is worth 1.1, and "I don't know" 0.3).
- **Consequences:** Earlier formats did not save how choices were drawn, so the app works it out from the choices themselves.

## D-053: Name the modes, and send birds missed in challenges to review (2026-12-22)

- **Status:** accepted
- **Context:** D-041 left the names of the challenges open, and DD-1.9 had to settle how the first challenge pays and what happens to the birds that a player misses in it.
- **Decision:**
  - The modes are called **Learning Mode**, **ID Challenge Mode**, **Hunt Challenge Mode**, and **Survey Challenge Mode**. ID Challenge Mode is what D-041 calls fine details.
  - ID Challenge Mode pays points by fair odds, with the formula of D-040.
  - A bird that the player misses in any challenge comes up for review in Learning Mode, without asking. The miss itself does not change the player's skill (D-041). Only the answer in Learning Mode does.
- **Alternatives considered:** Offering the review at the end of a challenge instead of adding it.
- **Consequences:** Players who have outgrown Learning Mode get birds to review there after a hard challenge.

## D-054: Build ID challenges from what the player chooses (2026-12-22)

- **Status:** accepted
- **Context:** D-041 lets the player set the difficulty of a challenge, but does not say what there is to choose or how birds and photos are drawn.
- **Decision:**
  - **Birds:** all birds, rare birds, or one of ten look-alike groups, such as scaup or teal, from the player's flyways and packs. Rare birds and groups come with their look-alikes. A choice appears once the photos can fill a round: at least five, of two birds or more.
  - **What to name:** the species, the species and sex, or everything that the photo shows (sex, age, and eclipse plumage too).
  - **How to answer:** choosing among up to six look-alikes and birds of the same group, or typing the name. When a set has six birds or fewer, all of them are the choices, because the player knows which birds can come up, and typing would be paid as if they did not.
  - **Drawing:** every bird is as likely as the others. Harder photos come up more often, twice as often for every step. Photos seen lately are avoided, and a photo appears once. With too few photos, the round is shorter.
- **Alternatives considered:** Picking single birds from a list of all species (more to set up; can be added); drawing common birds more often, as in Learning Mode (rare birds are often the hard ones).
- **Consequences:** The groups are in `content/look-alike-groups.json`. The development pack has enough photos only for all birds, scaup, and mergansers. The others appear as photos are added (DD-1.12). Photos with a settled difficulty do not come first yet, because none is settled before DD-1.16.

## D-055: Let the player set both time limits of a challenge (2026-12-22)

- **Status:** accepted
- **Context:** Any mode can have a timer or a flush (D-041).
- **Decision:** ID Challenge Mode has two menus. The time to answer is 10, 20, or 30 seconds, or unlimited. The photo shows for 2, 3, 5, or 10 seconds, or without a limit. Both can be set at once, and both start as unlimited. When the time to answer is up, the answers given so far count, and the rest counts as "I don't know".
- **Alternatives considered:** One timer of 15 seconds and one flush of 2 seconds; text boxes for any number of seconds.
- **Consequences:** Every combination needs a difficulty, so that it is paid fairly (D-058).

## D-056: Compare birds after a miss in Learning Mode, and count compared photos as seen (2026-12-22)

- **Status:** accepted
- **Context:** The comparison shows the player a photo with its name. That changes what a later answer to the same photo says about it (D-037).
- **Decision:**
  - After a wrong species, both birds are side by side, each with a photo and its field marks. After "I don't know", or a mistake about the sex, age, or plumage, only the field marks of the right bird are added. This happens only in Learning Mode, as the maintainer decided. In a challenge, the player sees the photo again with the right name.
  - The photo of the other bird matches the sex and plumage first, then the pose. Among equals, one that the player has seen comes first. A photo that the round still asks about is never shown.
  - The photo is saved with the answer, and counts as seen. It does not count as remembered: when we counted it as practice, 35 of 100 simulated beginners seemed to have outgrown a small pack after one round, against none without it.
- **Alternatives considered:** Showing only photos that the player has seen (early misses, which need it most, would have none); comparing without photos; comparing after a miss in the challenges too.
- **Consequences:** Answers have a new format, version 4, which also holds the mode, the birds that a challenge drew from, and the time limits. Each comparison with a new photo uses up one first answer to that photo.

## D-057: Give ID Challenge Mode badges and special streaks (2026-12-22)

- **Status:** accepted
- **Context:** D-041 gives every mode points, badges, and streaks of its own. The maintainer asked for a badge for each look-alike group whose birds the player can tell apart, and for special streaks for hens, drakes in eclipse, and young birds. A special streak needs 9 of the last 10 right, and ends when the day streak does. More rewards may follow.
- **Decision:**
  - **Look-alike badges:** a player earns the badge of a group once they named the species right on at least 9 of their last 10 cards of every bird in the group. This has to be true of all its birds at the same time. The birds that they are mistaken for do not count. The player keeps the badge. The field journal shows how far along each group is.
  - **Special streaks:** one each for hens, drakes in eclipse, and young birds, whatever the species. A streak starts after 10 such cards with at most one miss, and grows with every card, also with a miss that it survives. When it ends, the next one starts from nothing. A card counts as right when the species is right.
  - Only answers in ID Challenge Mode count toward both.
  - Points and species streaks are counted separately for each mode. Mastered species, the badges for species groups, and the sharp birds follow Learning Mode alone. The day streak is shared: playing any mode keeps it going.
- **Alternatives considered:** Counting all birds of a group together (a player could earn the badge while always missing the rarest one); asking for the sex or age to be named as well (most challenges do not ask for them); counting right answers in challenges toward mastering a species; a day streak for each mode (players who switch between modes would lose both).
- **Consequences:** A badge for a group of three birds takes at least 30 cards. A group can be earned only when all its birds have photos and are in the player's flyways and packs. With two eclipse photos and one of a young bird in the development pack, players see the same photos again and again in those streaks until more are added (DD-1.12).

## D-058: Work out the difficulty of a time limit from its length (2026-12-22)

- **Status:** accepted
- **Context:** A harder question has to pay more (D-040), and D-055 allows 19 combinations of limits. There are no answers yet to measure their difficulty.
- **Decision:** Half the time makes a limit twice as hard. A limit of _t_ seconds to answer adds 8 / _t_ steps: 0.8 for 10 seconds, 0.4 for 20, and 0.27 for 30. A photo that shows for _t_ seconds adds 2 / _t_ steps: 1 for 2 seconds, as much as a bird in flight, 0.67 for 3, 0.4 for 5, and 0.2 for 10. With both limits, the two are added, except when the photo shows for as long as the player has to answer.
- **Alternatives considered:** A separate guess for each length (seven guesses instead of two, with no more data behind them).
- **Consequences:** These are first guesses. Answers in challenges do not correct any difficulty, so they stay as they are until Learning Mode has time limits, or the fit in DD-1.16 learns from challenges too. Older answers with a time limit are judged by the same formula, which changes a player's skill slightly.

## D-059: Let players hide badges and streaks (2026-12-22)

- **Status:** accepted
- **Context:** The maintainer expects that badges and streaks annoy some players, and asked for a setting that turns them off, or at least hides them.
- **Decision:** A setting, "Show badges and streaks", is on at first. When it is off, no screen shows a badge or a streak of any kind. DuckDeck still counts them, so they are all there when the player turns the setting on again. Points and mastered species stay, because they show what the player has learned.
- **Alternatives considered:** Not counting while the setting is off (players who change their mind would lose what they had earned); hiding points and mastered species too.
- **Consequences:** Rewards that are added later, in any mode, follow this setting.

## D-060: Download photos by flyway, and use only those without a connection (2026-12-22)

- **Status:** accepted
- **Context:** DuckDeck should work in the field (D-003). The app is small, but photos are not: the 54 photos of the development pack take 18 MB.
- **Decision:**
  - The service worker saves the app and its pack manifests on the first visit. Photos are saved only when the player asks for them.
  - A "Play offline" screen lists every pack by flyway, with the number of photos and their size. The player can stop a download and go on later. A photo that several flyways share is saved once, and removed when no chosen flyway needs it.
  - Without a connection, rounds, challenges, and comparisons draw only from downloaded photos. An option, "Use only downloaded photos", does the same with a connection, because phones often report a connection that is too weak to load photos.
  - With the first download, the app asks the browser to keep its data when space runs low.
  - The record of every photo holds its file size. `npm run content:sizes` looks it up.
- **Alternatives considered:** Saving every photo that the player sees (takes space without asking, and no flyway is ever complete); downloading everything at once (too much once there are more packs); one download per pack without flyways.
- **Consequences:** While the packs load photos from iNaturalist, downloads depend on its servers (D-016). They always fetch a fresh copy, because the browser's own copy of a photo that was only shown cannot be saved. DD-1.13 moves them to DuckDeck's own storage, with smaller files. A player without downloads can open the app offline, but not play.

## D-061: Offer to install the app, and let the player accept new versions (2026-12-22)

- **Status:** accepted
- **Context:** Some browsers clear the data of sites that are not installed (D-003). On iPhones and iPads, an installed app has its own storage, apart from the browser's, so progress from the browser does not come along. A new version that takes over by itself could interrupt a round.
- **Decision:** The home screen offers to install DuckDeck from the first visit, until the player installs it or chooses "Not now". Where the browser has an install prompt, the button opens it. iPhones and iPads get instructions, and are told to install before they play. A new version downloads in the background. The home screen then shows "Update now", or the new version starts by itself once all of DuckDeck's windows were closed.
- **Alternatives considered:** Offering to install after a few rounds (iPhone players would lose those rounds); updating without asking.
- **Consequences:** Players can stay on an old version for a while. The app and its pack manifests always come from the same version.

## D-062: Draw the app icon in the build (2026-12-22)

- **Status:** accepted
- **Context:** An app that can be installed needs icons, and the repository holds no image files (`ROADMAP.md`, stop conditions).
- **Decision:** The icon is the head of a drake Mallard, written as simple shapes in `scripts/icons/icon.ts`. The build draws the image files from it, without another dependency.
- **Alternatives considered:** Committing image files; a library that converts images (large, and partly under licenses that need a review).
- **Consequences:** A new icon from a designer would have to be redrawn as shapes, or needs an exception to the rule.

## D-063: Say what DuckDeck is not, and what it keeps, in the app itself (2026-12-22)

- **Status:** accepted
- **Context:** Hunters could take a training game for advice about what they may shoot (D-009). Photo licenses ask for credit (D-005), and the licenses of the software in the app ask to come with it. Players should know what happens to their answers.
- **Decision:**
  - The home screen always says that DuckDeck is for training only and to check the current hunting regulations. The about screen explains it: DuckDeck does not say which birds may be hunted, the rules come from the state's or province's wildlife agency, and a hunter who is not sure of a bird does not shoot. It links to the federal rules for migratory birds, but not to states, whose links come with their data (DD-2.3).
  - The credits list every photo of the installed packs by species, also from flyways and packs that are turned off, and the publications behind the flyway ranges.
  - The privacy note says that answers, settings, and downloaded photos stay on the device, and also that GitHub and the photos' server see the player's internet address, like every website.
  - The app never uploads answers, including those already saved, until the player has read the new privacy note and agreed. Players who do not agree can go on playing as before. The maintainer asked for this rule, because players who start now are told that their answers stay on the device.
  - Players report mistakes through the repository's public issues on GitHub.
  - The build collects the licenses of the software in the app into one file, which works without a connection too.
- **Alternatives considered:** A notice that players must accept before the first round (one more step, and few people read them); an email address for reports (a personal address in public, and spam).
- **Consequences:** The privacy note must change with the app: when photos move to DuckDeck's own storage (DD-1.13), when testers share answers (DD-1.16), and with accounts (Phase 3). Players without a GitHub account cannot report mistakes yet.

## D-064: Let invited testers send their answers as a file (2026-12-22)

- **Status:** superseded by D-102
- **Context:** Before there is a server (Phase 3), the difficulty of photos can only be corrected if testers send in their answers (D-037). Players were told that their answers stay on the device (D-063).
- **Decision:**
  - Testers share a file through their phone's share menu, for example by text message or email, with the person who invited them. Where there is no share menu for files, the browser saves the file. The app sends nothing by itself. The maintainer chose this over an online form.
  - Only people whom the maintainer invites get a tester code. `npm run answers:codes` makes random ones, with a check for typing mistakes. The list stays outside the repository, and files with other codes are left out. A tester uses the same code on every device and after clearing the browser's data, so that a photo they have seen before does not count as new.
  - The file holds the tester code, what the player said about knowing ducks, the app version, and every answer: the photo, the question, what was chosen, when, how long it took, and the kind of round. It leaves out the words the player typed and the random number that stands for the device.
  - The screen says what is in the file, who gets it, and what for, before the button that shares it. It opens from a link in the settings, and all players can see it.
  - Answer files are never committed to the repository, which is public.
- **Alternatives considered:** An online form (another service that keeps personal data); codes that testers make up (they could be guessed, or be a person's name); letting everyone send files (nobody could tell careless answers from honest ones).
- **Consequences:** The code itself says nothing about a person, but the message that brings the file does, and a list of who has which code would too. The maintainer keeps both private. The file is a text file, because phones do not share JSON files.

## D-065: Work out difficulties again from all answer files each time (2026-12-22)

- **Status:** accepted
- **Context:** The engine can fit players and photos together (D-037, D-045), but its results had no way into the app.
- **Decision:**
  - `npm run answers:fit` reads every answer file, always starts from the first guesses, and writes `content/difficulty.json`. Each number there comes with how sure it is. The report lists the photos that changed most, and those whose label may be wrong.
  - An answer that is in several files counts once, and so does a photo that a tester sees again.
  - The pack build adds the difficulties of its own birds and photos to the manifest. The app uses them for choosing cards, for skill, and for points. Players keep the points they already have (D-048).
- **Alternatives considered:** Updating the last result with only the new files. In simulations with 60 testers, this came nearly as close to the true difficulties: photos were off by 0.56 steps, against 0.55 after starting over, and 0.95 with only the first guesses. But an answer that turns out to be careless, or a photo whose tags were wrong, could not be taken out again, and starting over takes about 2 seconds for 400 testers with 67,000 answers. A server with many more players (DD-3.2) can use it. Also letting the app fit difficulties itself (one player's answers cannot tell a hard photo from a weak spot).
- **Consequences:** The answer files must be kept. A file holds everything from that device, so a newer one from the same device replaces the older one, unless the tester cleared the browser's data in between. The fit has to run again when tags or first guesses change. The difficulties are public, but only as totals over all testers.

## D-066: Hold photos back with a mark in the content files (2026-12-22)

- **Status:** accepted
- **Context:** Testers see the same photos for months. Photos they have never seen show whether the difficulties also hold for new photos, and give them something new at the release.
- **Decision:** A curated photo with `"heldBack": true` is checked like every other photo but stays out of the packs. No photo is held back yet, because the development pack has only five or six per species. The full Ducks & Coots pack (DD-1.12) decides which ones to hold back.
- **Alternatives considered:** Keeping the photos on a separate branch (they would miss the checks); holding back photos now (rounds would repeat the few that are left).
- **Consequences:** The repository is public, so a curious tester can find the held-back photos. That is fine for this purpose.

## D-067: Trust photo labels that several people agree on, without waiting for an expert (2026-12-23)

- **Status:** accepted
- **Context:** The plan needed a waterfowl expert before the first release: to check the labels of the hardest photos, and to review tags, names, and look-alikes. The maintainer knows no such expert, and asked that no step depends on one for as long as possible.
- **Decision:**
  - A photo's species counts as `agreed` when at least two people besides the photographer named the same species on iNaturalist and nobody disagrees, or when a wildlife agency published the photo with that name. Photos that the engine rates as hard need three. Release packs hold only photos that are `agreed` or `verified`.
  - Sex, age, and plumage are tagged only when the source says so, or when a published field mark for them can be seen in the photo. Otherwise the tag is `unknown`, and the game does not ask about it.
  - Names, look-alikes, and which birds have an eclipse plumage come from publications that the content files cite.
  - When testers' answers or a player's report cast doubt on a label, the photo is held back (D-066) at once. Another photo of the same bird takes its place. It returns only when more people agree on its name, either on iNaturalist, where a command can check for new identifications, or in a review mode.
  - In the review mode (DD-4.2), players name doubtful photos without being shown a right answer, and their answers count like a poll. It comes in Phase 4. If the beta test pulls many photos, or mostly those of birds with few photos, a small review mode for testers comes earlier. It needs no server, because its answers can travel in the answer file (D-064).
  - The app says that the labels come from agreement between people and have not been checked by an expert.
  - `verified` still means that a person who knows waterfowl confirmed the photo. An expert who turns up can only improve the packs.
- **Changes:** The label status of D-023, and the label review that D-024 expected before the first release.
- **Alternatives considered:** iNaturalist's research grade alone (two people in total are enough for it); three people besides the photographer for every photo (few photos of some birds are left, such as about 45 of the Mexican Duck); only photos from wildlife agencies (too few, and mostly easy ones); finding or paying an expert.
- **Consequences:** Samples of up to 100 photos per species suggest that nearly every core species has hundreds of openly licensed photos with enough agreement. Spectacled Eider (10) and Steller's Eider (about 70) have the fewest. People who agree can still be wrong together, most likely about look-alikes such as the scaups, and the hardest photos are the ones that people agree on least. So the packs hold fewer very hard photos, and some wrong labels may remain until answers reveal them. Of the 54 development photos, 34 already have two others who agree, and none has a disagreement.

## D-068: Take names, look-alikes, and eclipse plumage from cited publications (2026-12-23)

- **Status:** accepted
- **Context:** The names, look-alike pairs, and questions about eclipse plumage were written from general knowledge, and were waiting for an expert. D-067 replaces the expert with publications. The game also asked about eclipse plumage for every duck, although some drakes look about the same all year.
- **Decision:**
  - Every taxon lists the publications that it was checked against (`sources`).
  - A taxon says whether its drakes have an eclipse plumage (`hasEclipse`). Ten birds of the core pack do not: the two whistling-ducks, American Coot, Muscovy Duck, American Black Duck, Mottled Duck, Mexican Duck, Surf Scoter, White-winged Scoter, and Black Scoter have none, or one that looks much the same. For them, the game never asks about it, and mastering the species does not need it.
  - Names and look-alike pairs that no publication supports are left out. Pairs that a publication names are added.
- **Changes:** The mastery rule in D-035, for these birds only.
- **Alternatives considered:** Keeping the unsupported names and pairs until an expert looks at them (nobody is expected to); asking about eclipse plumage for every duck (the answer would be a guess for these birds).
- **Consequences:** A few hunters' names rest on a forum of duck hunters and a glossary for dog trainers, because field guides rarely list them. The field-mark notes were compared with the same publications, and nothing contradicts them, but not every single mark was found in one. More names and pairs can be added at any time with a source.

## D-069: Hold back up to three photos of each well-covered species (2026-12-23)

- **Status:** accepted
- **Context:** D-066 leaves it to the full pack to decide which photos to hold back for later checks of the difficulties.
- **Decision:** Hold back up to three photos of each species with at least 14 agreed photos, across the levels of difficulty. Photos from the preview are never chosen, because testers have seen them. A photo stays in the pack when it is one of the last three of its kind: a hen, a drake in eclipse, a young bird, a bird in flight, or a level of difficulty. This holds back 104 photos, and leaves 549 in the pack.
- **Alternatives considered:** Holding back a fixed share of every species (scarce birds would lose photos that players need); holding back none (nothing new would be left to test with).
- **Consequences:** The held-back photos have few hens, young birds, and birds in flight, so they say less about those. They come out with the first release or a later version of the pack.

## D-070: Put the full Ducks & Coots pack on the site in place of the preview (2026-12-23)

- **Status:** accepted
- **Context:** D-024 shows a preview of ten species with unchecked labels on the site. The core pack now has photos of all 39 species, each agreed on by several people (D-067).
- **Decision:** The site offers the full pack, and the preview pack is removed. The home and about screens say that several people agreed on the species in each photo, and that no expert has checked them. The photos still come from iNaturalist's open-data storage until DD-1.13 (D-016).
- **Changes:** Replaces D-024.
- **Alternatives considered:** Waiting for DD-1.13 (beta testers would go on with ten species, and their answers would say nothing about the other 29); offering both packs (the preview's photos are in the full pack).
- **Consequences:** Answers, skill, and the journal carry over, because they belong to species and photos. Downloads do not: players who saved the preview have to download the full pack, which takes about 170 to 180 MB per flyway, or 200 MB for all of them. DD-1.13 can make the photos smaller.

## D-071: Tell adults by the date in spring (2026-12-23)

- **Status:** accepted
- **Context:** Mastering a species takes three photos of adult hens in flight (D-035), and only photos tagged as adults count. Hardly anyone notes a flying hen's age on iNaturalist, and hens and young birds look alike from fall to early spring.
- **Decision:** A full-grown bird photographed in spring in North America, Europe, or northern Asia counts as an adult. Spring starts on April 1. It ends on May 15 for ducks that nest early, on June 30 for sea ducks that nest late and far north, and on May 31 for the others. Birds that can nest in winter are left out: whistling-ducks, Muscovy Duck, Mottled Duck, and American Coot. The lists are in `content/README.md`. A hen with ducklings counts as an adult at any time.
- **Alternatives considered:** Only photos with a note about the age (31 species would have fewer than three adult hens in flight instead of 22, and 23 species none at all instead of 7); counting birds of unknown age as adults (it would also count birds in their first fall, which the game asks about); asking an expert (D-067).
- **Consequences:** Ducklings need about 50 to 60 days before they fly, so a flying duck in these weeks hatched in an earlier year. Bird banders use the same reasoning, and count every bird as at least in its second year from January 1. Birds that are nearly one year old count as adults too, and some sea ducks do not look fully adult by then, so a drake's plumage still has to show what he is. 65 photos rely on this rule, and 42 of them are in the pack. If it turns out to be wrong, their age becomes `unknown`.

## D-072: Move zero to the average card of the full pack, and again while the pack grows (2026-12-23)

- **Status:** accepted
- **Context:** Zero on the difficulty scale stands for the average card (D-036), and D-045 asks to check it when the core pack is complete. It was set with the first 54 photos. With many more birds in flight, the average card was 0.6 steps harder.
- **Decision:**
  - Zero moves by 0.6 steps, to the average card of the pack with 858 photos.
  - After each larger addition to the core pack, zero is measured again, and moves if the average card is more than a quarter of a step away. A test checks this. This should happen once or twice more. Once the pack is so large that additions hardly move the average, zero stays where it is for good.
  - What does not depend on the pack is measured from the easiest view instead of from zero, so it does not change when zero moves: how much new players are assumed to know, and which photos count as easy, medium, or hard, and so how many people have to agree on them (D-067).
  - Answers saved so far are kept. The app works out skill from them again, on the new scale.
- **Changes:** The zero of D-045.
- **Alternatives considered:** Leaving zero where it was (a small first set of photos would define the scale forever); moving it with every new pack (a player's level and points would keep shifting); discarding the few answers so far (not necessary).
- **Consequences:** Rounds stay the same: in 400 simulated first rounds per level, every number matched the one before the move. Only points change. The typical player, whose chance sets them (D-040), again gets the average card right 80% of the time, so that card earns 1.25 points instead of 1.36. The harder a card, the more it loses: in the engine report, points per round after a month fall from 26 to 21 for average players and from 36 to 27 for experts, and stay at 14 for beginners. Points already earned do not change. The engine's version rises to 3. Compared with the pack of 549 photos, players who know ducks well see birds in flight on about half of their cards instead of 15%, and type about seven names per round instead of eight.

## D-073: License the content data under GPL-3.0, like the code (2026-12-23)

- **Status:** accepted
- **Context:** D-010 left open whether DuckDeck's own content data (species facts, field marks, and difficulty data) gets a separate license.
- **Decision:** The content data is GPL-3.0, like the code. Photos keep their own licenses (D-005).
- **Alternatives considered:** CC BY 4.0 (anyone could reuse the data in a closed project, and a license that has been given cannot be taken back).
- **Consequences:** Nothing changes for now. The maintainer can still offer the data under a looser license later.

## D-074: Serve smaller copies of the photos from our own address at Cloudflare (2026-12-23)

- **Status:** accepted
- **Context:** D-004 and D-016 put resized photos on Cloudflare R2 for release packs, but leave open their format, their address, and how they get there. Cloudflare allows R2's free address only for development. The maintainer owns `obnubil8.click`, and does not want to spend GitHub's traffic allowance on photos.
- **Decision:**
  - The copies are WebP files at quality 80, up to 1024 pixels on the longest side, without camera data. On 90 random photos, they looked the same as the originals even in tight crops.
  - Players load them from `https://duckdeck-photos.obnubil8.click/`, which belongs to the R2 bucket `duckdeck-photos`.
  - `content/photo-files.json` records the name, size, and hash of each copy. A changed photo gets a new name, so browsers can keep each file for good, and older versions of the app go on working. Nothing is deleted from the bucket.
  - Before each deployment, GitHub makes the missing copies again, compares their sizes with the record, uploads them, and checks that every photo can be loaded and saved for offline play. If one cannot, the site keeps its old version.
  - Only the production build uses the copies. The development server shows the originals, so new photos can be tried at once.
  - The site build adds a mark of the content to the pack version, so that the version changes whenever a photo, tag, or fact does.
- **Changes:** Completes D-004 and D-016. D-063's privacy note now names Cloudflare instead of Amazon.
- **Alternatives considered:** GitHub Pages (no new account, but a soft limit of 100 GB of traffic a month, or about 1,600 downloads of a flyway); Cloudflare Workers static assets (no domain needed, but also an account and a key); AVIF (smaller, but not every browser can make or show it); uploading by hand (easy to forget, and nothing would check it).
- **Consequences:** A flyway takes about 50 MB instead of 257 to 277 MB. Players have to download their flyways once more, and the app removes the old copies by itself. The site depends on the domain being renewed. R2 is free up to 10 GB of storage and 10 million photo requests a month, and costs $0.36 for each million after that, without a cap that stops it.

## D-075: Take reports of mistakes by email too (2026-12-24)

- **Status:** accepted
- **Context:** Players without a GitHub account could not report mistakes (D-063). An email address was turned down then, because it would have put a personal address in public.
- **Decision:** The about screen gives `duckdeck@obnubil8.click`, which Cloudflare forwards to the maintainer's inbox. GitHub issues stay as the second way.
- **Changes:** Replaces the part of D-063 on reporting mistakes.
- **Alternatives considered:** An online form (another service that keeps players' data); GitHub only.
- **Consequences:** The address will get some spam, and forwarding can be turned off at any time. A reply shows the maintainer's own address, unless they send it from another one.

## D-076: Ask for the form of a species in a second question (2026-12-25)

- **Status:** accepted
- **Context:** Hunters need to tell some subspecies and populations apart, such as the Dusky Canada Goose. The first design had them as taxa of their own under a parent species, with partial credit for answering with the parent. But a species and its own subspecies cannot be offered for the same card, because both answers would be right. So a card could never ask players to tell a Dusky from other Canada Geese.
- **Decision:**
  - Each species lists its **forms**. They are not taxa, and have no rank or parent.
  - Once the player has named the species right, a second question asks for the form, such as "Which kind of Canada Goose?". Each part has points of its own, so naming the species already counts. After a wrong species, the form is not asked.
  - "Another kind" is one of the answers if a species has forms that are not listed. With only one listed form, it says "Not a Dusky" instead. A photo whose form is not known gets no question about it.
  - The Geese & Brant pack has seven species and five forms: Dusky Canada Goose, Aleutian and small Cackling Goose, and Atlantic and Black Brant.
  - Learning Mode asks for forms once they suit the player's skill. ID Challenge Mode asks for them under "Everything".
- **Changes:** Replaces the tree of taxa and the partial credit in `DESIGN.md` §3.1. Packs have format 6, and saved answers have format 5.
- **Alternatives considered:** Forms as choices of their own, with half the points for the species (cannot separate a form from the rest of its species); the Dusky only (Brant and Cackling Geese have enough photos too); every form with any photo (most have too few photos that people agree on).
- **Consequences:** Typed names such as "Dusky" count as the species, and the form is still asked. Difficulty for forms starts from a first guess, like everything else, until answers correct it.

## D-077: Trust the form of a bird when two people agree on it (2026-12-25)

- **Status:** accepted
- **Context:** D-067 says how many people have to agree on a species. Fewer people name a form, and a form can be wrong even when the species is right.
- **Decision:**
  - A photo may be tagged with a form only if at least two people besides the photographer name that form on iNaturalist and nobody names another, or if a wildlife agency published the photo with that form.
  - Two are enough for hard photos too. The species still needs three there.
  - Naming only the species counts neither for nor against a form. Naming a hybrid or a mix of forms counts against it.
  - Without that agreement, the photo stays in the pack for its species, and the game does not ask for its form.
- **Alternatives considered:** The same rule as for the species, with three people for hard photos (would leave too few Dusky and Aleutian photos); trusting the photographer alone (mistakes in forms are common); going by where the bird was seen (Dusky and other Canada Geese winter together).
- **Consequences:** 101 photos ask for a form, and the rarest listed form, the Dusky Canada Goose, has 12. Agencies tell Duskies by a color chart and by measuring the bill, which no photo can replace, so a few labels may still be wrong. Answers will show which ones (D-065).

## D-078: Start new players with the core pack only (2026-12-25)

- **Status:** accepted
- **Context:** Until now, every pack was turned on for new players, and there was only one. With geese turned on, a player who came for ducks would get geese in the first round.
- **Decision:** New players start with Ducks & Coots, and turn on other packs in the settings. The home screen names the packs and flyways that are turned on. Players who have saved settings keep them. The field journal lists the birds of all packs.
- **Alternatives considered:** Every pack on (first rounds get mixed, and grow more so with each new pack); asking in the first start (one more question before the first card).
- **Consequences:** Some players may not notice that there is a goose pack. The settings are one tap from the home screen.

## D-079: Count land and water as one for birds that mostly stand or wade (2026-12-25)

- **Status:** accepted
- **Context:** To master a species whose sexes look alike, a player has to know three photos each of adults on the water, adults in flight, and young birds (D-035). Cranes, herons, rails, and shorebirds hardly ever swim, so nobody could ever master them.
- **Decision:** For cranes, herons, pelicans, rails (including gallinules and the American Coot), and shorebirds, photos of adults standing, wading, and swimming count toward one kind, "Adults on land or water". Whistling-ducks, geese, and swans keep "Adults on the water". Adults in flight and young birds stay as they are.
- **Changes:** Adds a kind to the ones in D-035.
- **Alternatives considered:** Counting standing birds for every species (a player could master ducks without knowing them on the water, where hunters see them); no kinds at all for these birds, only a number of photos (says nothing about flight or young birds).
- **Consequences:** Trumpeter Swan, Sandhill Crane, Whooping Crane, Great Blue Heron, Short-billed Dowitcher, and Lesser Yellowlegs can be mastered with the photos so far. For most rails, photos in flight are missing, and the journal says so. Players who know adult coots keep what they have, and coots on land now count too.

## D-080: Tell the age of swans, cranes, and marsh birds by published marks and by the date (2026-12-25)

- **Status:** accepted
- **Context:** D-067 allows a tag for age only if the source gives it or a published field mark shows it, and D-071 also allows the date for ducks. The two new packs need rules for birds that are neither ducks nor geese.
- **Decision:**
  - The marks in the table in `content/README.md` show the age, for example the red crown of an adult crane or the black face of an adult Sora.
  - The date shows that a full-grown bird is an adult for rails from April 1 to May 15, for Wilson's Snipe from April 1 to May 31, and for dowitchers, yellowlegs, and the Pectoral Sandpiper from April 1 to June 30. It does not count for the other birds.
  - Otherwise the age is `unknown`, and the game does not ask for it.
- **Changes:** Extends D-071 to more birds.
- **Alternatives considered:** Leaving out the age for these birds (no species could be mastered, and there would be no questions about young birds); using the date for woodcock too (they nest from late winter on, and their young are full-grown within weeks).
- **Consequences:** King, Clapper, Ridgway's, and Yellow Rails, snipe, and woodcock get an age only in spring, with chicks, or when the photographer gives it. If a rule turns out to be wrong, the ages that rest on it become `unknown`.

## D-081: Fill the swan, crane, and marsh bird packs with game birds and close look-alikes (2026-12-25)

- **Status:** accepted
- **Context:** The design named only examples for the two optional packs.
- **Decision:**
  - Swans & Cranes has seven species: Tundra, Trumpeter, and Mute Swan; Sandhill and Whooping Crane; Great Blue Heron; American White Pelican.
  - Marsh Birds has 16: Sora; Virginia, King, Clapper, Ridgway's, Yellow, and Black Rail; Common and Purple Gallinule; Wilson's Snipe; American Woodcock; Short-billed and Long-billed Dowitcher; Greater and Lesser Yellowlegs; Pectoral Sandpiper.
- **Alternatives considered:** Only the birds named in the design (leaves out the heron and the pelican, which people take for cranes, and the woodcock, which is hunted and taken for a snipe); the same without yellowlegs and the Pectoral Sandpiper (hunters take yellowlegs for snipe).
- **Consequences:** Two new species groups, herons and pelicans. Loons, grebes, and cormorants are not in these packs. They get a pack of their own (DD-2.6).

## D-082: Check the stored limits every September (2026-12-25)

- **Status:** accepted
- **Context:** Bag limits change every year, and wrong ones would teach players something illegal. The maintainer does not want a step that needs an expert.
- **Decision:** Every September, each stored number is compared with the state's and the federal publications, following the steps in `content/README.md`. The result is a pull request that lists every change with its source, and the maintainer approves it. A stored season counts as over on September 1, and the app then says that its limits may be out of date. They can still be used.
- **Alternatives considered:** The maintainer looks up all numbers (more work, and no safer); dropping a state's limits once the season is over (players would have to enter everything in the weeks before the update).
- **Consequences:** Seven files to check each year for six states. More states mean more work each September.

## D-083: Store the strictest limit for all birds in the packs (2026-12-25)

- **Status:** accepted
- **Context:** Many limits differ by zone or change during the season. Zones and season dates are not part of the game.
- **Decision:**
  - The limits cover all birds in the four packs, not only ducks.
  - They are the limits of the regular season. Early and other special seasons do not count.
  - Where zones or dates differ, the stored limit is the strictest one that applies while the season is open, and a note says what differs. For example, Maine has 2 Canada Geese, though its Coastal Zone allows 3, and Louisiana has 1 scaup, though 2 are allowed after the first 15 days.
  - Days or zones without an open season do not make the limit 0. The Mottled Duck has 1 in Louisiana, with a note that the first 15 days are closed.
- **Alternatives considered:** The limit that holds in most of the state (too high in some places); choosing a zone (much more data to check every year).
- **Consequences:** Some hunters may take more than the table says. They can raise the number before they confirm it.

## D-084: Derive the status of a bird from the limits (2026-12-25)

- **Status:** accepted
- **Context:** D-009 asks for a status for every bird, state, and season, and D-043 for a table of limits. Kept apart, they could contradict each other.
- **Decision:**
  - Every bird is in one bag of a state, or on a list of birds without a season, with a reason. Its status follows from that. Validation refuses a state that leaves a bird out.
  - Birds that no state may open are in a federal file, so that they are also known for states without stored limits.
  - Only pages of government agencies count as sources.
  - A bird is closed when neither the state nor the federal conditions name a season for it. This is why Brant are closed in Arkansas and Louisiana, and the Emperor Goose everywhere.
  - Mute Swans have no bag anywhere. In California, licensed hunters may take them under a separate law, so they are `restricted` there.
- **Alternatives considered:** A separate record for each bird and state (more than 400 records that repeat the limits).
- **Consequences:** A player whose state opens a season that DuckDeck lists as closed cannot turn it on in that state's table, but can enter their own limits under "Somewhere else".

## D-085: Give loons, grebes, and cormorants a pack of 22 birds (2026-12-25)

- **Status:** accepted
- **Context:** Hunters meet loons, grebes, and cormorants on the same water as ducks, and all of them are protected. D-081 left them for a pack of their own.
- **Decision:**
  - The pack is called Loons, Grebes & Cormorants. It has every species that is regular in a flyway (D-021): Common, Red-throated, Pacific, and Yellow-billed Loon; Pied-billed, Horned, Eared, Red-necked, Western, Clark's, and Least Grebe; Double-crested, Neotropic, Great, Brandt's, Pelagic, and Red-faced Cormorant; the Anhinga; and the Common Murre, Razorbill, Black Guillemot, and Pigeon Guillemot.
  - The murre, the Razorbill, and the guillemots belong to the pack because sea duck hunters meet them on the coasts. The name of the pack does not mention them.
  - The Anhinga is sorted with the cormorants, because people take one for the other.
- **Alternatives considered:** Leaving out the murre, the Razorbill, and the guillemots (18 birds, the original recommendation); only the birds of inland waters (leaves out the birds that sea duck hunters meet); adding the Arctic Loon (reaches only western Alaska, and has hardly any photos with an accepted license); one more group just for the Anhinga.
- **Consequences:** Four new species groups. The federal list of birds that no state may open grows by 22. Common and Red-breasted Mergansers, Ruddy Duck, Green-winged Teal, White-winged Scoter, and Canada Goose have new look-alikes.

## D-086: Tell the age of loons, grebes, and cormorants by plumage (2026-12-25)

- **Status:** accepted
- **Context:** D-067 allows a tag for age only if the source gives it or a published field mark shows it. D-080 covers swans, cranes, and marsh birds.
- **Decision:**
  - The marks in the table in `content/README.md` show the age, for example the checkered back of an adult Common Loon, the striped head of a young grebe, or the pale breast of a young Double-crested Cormorant.
  - The date counts only for Western and Clark's Grebes, which look the same all year: a full-grown bird is an adult from April 1 to May 31.
  - Loons and grebes in winter plumage, cormorants with a mottled breast, and Anhingas with a buff neck have no known age, unless the photographer gives it. The game does not ask for it.
- **Changes:** Extends D-080 to more birds.
- **Alternatives considered:** Counting every cormorant that is not all black as young (a [study of breeding birds](https://digitalcommons.unl.edu/icwdm_usdanwrc/2189) found that many adults turn mottled); using the date for all of them (loons spend their first summer or two in plain plumage on the coast, and Least Grebes nest almost all year).
- **Consequences:** Many winter photos have no known age, so they count toward no kind in the field journal. If a rule turns out to be wrong, the ages that rest on it become `unknown`.

## D-087: Count loons and grebes on the water, and cormorants on land or water (2026-12-25)

- **Status:** accepted
- **Context:** To master a species whose sexes look alike, a player has to know adults on the water, adults in flight, and young birds (D-035). D-079 counts land and water as one for birds that mostly stand or wade.
- **Decision:** Loons and grebes need photos of adults swimming, like geese and swans, because they hardly ever leave the water. For cormorants and the Anhinga, perched and swimming adults count toward one kind, "Adults on land or water".
- **Changes:** Extends D-079 to the new groups.
- **Alternatives considered:** Only swimming adults for cormorants too (most photos show them perched, as people often meet them).
- **Consequences:** The Common Loon and the Great Cormorant can be mastered with the photos so far. For the others, photos in flight or of young birds are missing, and the journal says so.

## D-088: Tell the age of murres, Razorbills, and guillemots by plumage, and count them on the water (2026-12-25)

- **Status:** accepted
- **Context:** D-086 and D-087 were written before these four birds joined the pack (D-085).
- **Decision:**
  - A dark head and throat, or the all-dark body of a guillemot, shows an adult in breeding plumage. Dark marks on the white wing patch show a young Black Guillemot.
  - In winter plumage, young and adult birds look nearly the same, so their age is unknown unless the photographer gives it. The date never counts.
  - To master one of these birds, a player needs photos of adults swimming, adults in flight, and young birds, as for loons.
- **Changes:** Extends D-086 and D-087 to these birds.
- **Alternatives considered:** Counting birds on land and water as one, as for cormorants (many photos show them at their nesting cliffs, but hunters meet them on the sea); using the size of a Razorbill's bill for its age (hard to judge from one photo).
- **Consequences:** None of the four can be mastered with the photos so far, and the journal says what is missing. Photos of perched birds still count for practice.

## D-089: Let the player pick the birds of a hunt, and make 3 in 10 not legal (2026-12-26)

- **Status:** accepted
- **Context:** States set a separate limit for each kind of bird. Together they add up to dozens of birds, such as 80 in Maine, and D-042 does not say which of them fill the bag, or what else comes by.
- **Decision:**
  - The player picks one or more bags of the confirmed table before each hunt, starting with ducks. A full bag is their limits together.
  - About 3 in 10 birds may not be shot. Half of them have no season, and half are birds whose limit is reached, once there are some.
  - Birds without a season are look-alikes of the birds that the player hunts, or belong to the same group. All of them are as likely, because the rare ones are the ones to know (D-002). When there are fewer than five such species, the other birds without a season come by too, a quarter as often each.
  - Legal birds that the player did not pick stay away. Whether to shoot them would not be a question of identification.
  - The birds are those of the state's flyways, from all packs, whatever the player's settings say.
- **Alternatives considered:** Ducks only (the other packs would never be used); every legal bird at once (hardly anyone would fill the bag); 2 or 4 birds in 10 (fewer chances for a mistake, or longer hunts that feel less real).
- **Consequences:** With simulated players in Maine, someone who fires at every bird scores about 1.7 perfect hunts below zero. An average player who holds when in doubt fills the bag in about 15 birds and stays above zero. Flyways are wide, so a bird can come by that hardly ever reaches the state, such as a Black-bellied Whistling-Duck in Maine.

## D-090: Pay for each bird of a full bag, and let bad hunts lower the lifetime score (2026-12-26)

- **Status:** accepted
- **Context:** D-042 gives the formula, but not the value of a perfect hunt, or what a wrong name and the lifetime score do.
- **Decision:**
  - The value of a perfect hunt is the limit times the points for one bird, so a bird is worth the same in a long hunt as in a short one. The points follow from fair odds, as in the other modes (D-040): 1 divided by the chance that the typical player gets the average bird right with the chosen time limits. When the player has to name the bird, that is the chance to get both the decision and the name right. A player who knows the bird gets both, so the name does not count as a second question. A hidden bag count and a strict hunt each count as half a step more difficulty.
  - A legal bird that the player names wrong, or cannot name, goes into the bag and uses up the limit, but earns nothing. This is the price of the higher value that naming gives a hunt.
  - As an extra-hard option, a wrong name also counts as a bad shot: it costs as much, and it ends a strict hunt. A perfect hunt is then worth twice as much. A bird that was not legal in the first place is still one bad shot.
  - The session and lifetime scores are the plain sums of all hunts, and can go below zero.
  - Letting a legal bird go costs nothing when the typical player would name the bird in the photo right less than half of the time. This is true for 1 or 2 photos in 100.
- **Alternatives considered:** The same value for every perfect hunt (a hunt for one Brant would pay as much as one for six ducks, in a fraction of the time); half or full points for a bird named wrong (naming would raise the value of a hunt with little to lose); adding points for the name to those for the decision (a hunt with names would pay twice as much, although the typical player gets both right nearly as often as the decision alone); rating wrong names as bad shots half a step harder (it adds about 5%, which pays off only for players who name more than 99 of 100 birds right); a lifetime score that stops at zero, or that only grows.
- **Consequences:** Raising a limit in the table does not make a bird worth more. It makes the hunt longer, and a bad shot costs more, because its cost is counted in perfect hunts. A perfect hunt for 6 ducks is worth 7.2 points without naming, 8.4 with a choice of names, and 10.7 with typed names. When wrong names count as bad shots, the last two are 16.8 and 21.4. With a bad shot that costs one perfect hunt, that is worth the risk for a player who names at least 12 of 13 birds right. The larger the limit or the cost, the surer the player has to be.

## D-091: Save hunts beside the answers, and review birds that were shot by mistake (2026-12-26)

- **Status:** accepted
- **Context:** Photos seen in any mode count as seen (D-037), and birds missed in a challenge come up for review (D-053). A hunt has a score as a whole, which no single answer can hold.
- **Decision:**
  - Every bird of a hunt is saved as an answer, in format 6, with what the player did and whether it was right. The hunt is a record of its own, with its options, its limits, and its score. It is saved again after every bird, so a hunt counts as far as it went when the app closes.
  - A bad shot or a wrong name sends the bird to review. Letting a legal bird go does not, because a careful hunter does so when in doubt.
  - As in the other challenges, nothing in a hunt changes the player's skill (D-041).
- **Changes:** Extends D-037 and D-053.
- **Alternatives considered:** Working out the scores again from the answers (a later change to the rules would change old scores).
- **Consequences:** Answers hold the season and the limits only through the record of their hunt. Bad shots that come from losing count, and not from a wrong identification, send birds to review too.

## D-092: Count every bird in a survey, and let common birds come by more often (2026-12-26)

- **Status:** accepted
- **Context:** Survey Challenge Mode asks for numbers, but no photo said how many birds it shows. The design does not say which birds come by.
- **Decision:**
  - Every bird in a photo counts. The number is stored with each card, together with the number of drakes where both sexes are in the picture.
  - Photos without a certain number are left out of surveys: birds that overlap too much or are cut off, more than 12 birds, several species, and birds in the hand. They still come up in the other modes.
  - The birds are those of the player's flyways and packs, drawn by how common they are there.
  - About half of the photos show a species that already came by, and about 4 in 10 show several birds, for species that have such photos.
  - No photo is shown whose bird hardly anyone could name. When drakes and hens are counted apart, ducks whose sex is unknown stay away too.
- **Alternatives considered:** One bird for each photo (no flocks, and little to count); all species equally often (rare birds would be as common as Mallards); drawing species without the half that comes back (nearly every number would be 1).
- **Consequences:** 2,410 of the 2,791 photos can be used. In simulation, a survey of 5 photos shows about 3 species and 7 or 8 birds, one of 10 about 5 or 6 species and 15 birds, and one of 20 about 10 or 11 species and 30 birds. New photos need a count, or they never come up in surveys.

## D-093: Score a survey by how close each species' number is (2026-12-26)

- **Status:** accepted
- **Context:** A report can miss a species, name one that was not there, or give a number that is slightly off. The score has to weigh these against each other.
- **Decision:**
  - The closeness of a species is the smaller number divided by the larger one, so 5 for 4 and 4 for 5 are both 80% right. The score is the value of a perfect report times the average closeness of all species that were there or were reported.
  - A species that was missed, and one that was not there, count as zero. The score is never below zero.
  - When drakes and hens are counted apart, the numbers of both are added up before dividing. Three drakes reported as three hens are 0% right.
  - The value of a perfect report is the points for each photo, added up. They follow from fair odds, as in the other modes (D-040): 1 divided by the chance that the typical player gets the average bird right with the chosen options. Keeping count adds half a step of difficulty, as in a hunt (D-090). When drakes and hens are counted apart, both the species and the sex must be right.
- **Alternatives considered:** Every bird counts the same (a flock of geese would decide the score, and a missed Redhead would hardly matter); only exact numbers count (one bird off would be as bad as missing the species).
- **Consequences:** A perfect report on 10 photos is worth these points. The first number is without counting drakes and hens apart, and the second is with it, when all birds are ducks:

  | Time for each photo | Names from a list | Typed names |
  | :------------------ | :---------------- | :---------- |
  | No limit            | 14.4 / 15.9       | 21.0 / 23.3 |
  | 10 seconds          | 14.9 / 16.7       | 22.7 / 25.4 |
  | 5 seconds           | 15.5 / 17.6       | 24.5 / 27.9 |
  | 3 seconds           | 16.4 / 19.0       | 27.5 / 31.9 |
  | 2 seconds           | 17.6 / 21.0       | 32.0 / 38.2 |

  Surveys of 5 and 20 photos are worth half and twice as much.

## D-094: Save a survey once it is reported, and review only species missed altogether (2026-12-26)

- **Status:** accepted
- **Context:** Photos seen in any mode count as seen (D-037), and birds missed in a challenge come up for review (D-053). A report is about all photos together, so it does not say what the player made of a single one.
- **Decision:**
  - Every photo of a survey is saved as an answer, in format 7. It is right when the player reported its species, with any number. The survey is a record of its own, with its options, both numbers of each species, and its score.
  - A species that was there and is not in the report comes up for review. A wrong number does not send a species to review, and neither does a species that was not there.
  - The player can report early. The report is then about the photos that they saw, and is worth less.
  - A survey that the player quits is not saved, because there is no report.
  - As in the other challenges, nothing in a survey changes the player's skill (D-041).
- **Changes:** Extends D-037 and D-053.
- **Alternatives considered:** Sending species with a wrong number to review (it is often a counting mistake); saving abandoned surveys as zero points.
- **Consequences:** Photos of an abandoned survey do not count as seen, so they can come by again soon.

## D-095: Give everyone an anonymous account, and keep as little as possible (2026-12-27)

- **Status:** accepted
- **Context:** Players should be able to keep their progress and take it to other devices. The shared results of Phase 3 need answers from many players, but D-063 rules out uploading anything before the player has read a new privacy note and agreed. Many hunters are children, and U.S. law (COPPA, 16 CFR part 312) sets strict rules for services that know they collect personal information from children under 13.
- **Decision:**
  - An account saves the player's answers, hunts, surveys, starting level, and awards, and brings them to their other devices. Playing without an account stays as it is.
  - Everyone may have an account, children too. DuckDeck therefore never asks for a name, an email address, or an age, and has no field in which a player could write one. An account is a random number.
  - The random number is used only to run DuckDeck: to sign in, to keep the progress together, and to work out how hard each photo is. Nobody sells the answers or shows them to others, and only totals over many players become part of the game.
  - What a player typed as an answer is not uploaded, only the bird that the app understood. Times are kept to order the answers. The service logs no requests, and it does not store internet addresses.
  - The player reads the privacy note and agrees when creating the account. Signing in to an existing account says beforehand that the answers on the device become part of it. When the note changes in a way that matters, its version goes up, and nothing is uploaded until the player has agreed again.
  - The home screen links to the privacy note. It has a part for parents, who can delete an account on the device, or ask for it by email with the player number.
  - Players can delete their account at any time, with everything in it. Accounts that nobody has used for three years are deleted, and devices that were not used for a year are signed out. The database's own backups are gone after seven days.
- **Changes:** Extends D-063.
- **Alternatives considered:** Accounts from 13 years on (needs a question about age, and shuts out young hunters); accounts with an email address or a Google account (personal information, so children would need a parent's consent); uploading only, without bringing the progress back (of no use to the player); keeping accounts forever.
- **Consequences:** This is a reading of the rules, and not legal advice. COPPA counts a lasting number as personal information too, but asks for no parental consent when it is used only for running the service and nothing else is collected. Nothing may be added that breaks this: no names that players type themselves (leaderboards need made-up names from a list), no messages, no ads, no analytics by others. A pack or a version made for children, or one in an app store, needs a new look at the rules. Without a name or address, DuckDeck cannot help a player who has lost both the passkey and the recovery code.

## D-096: Sign in with a passkey, and keep a recovery code (2026-12-27)

- **Status:** accepted
- **Context:** Anonymous accounts (D-095) rule out anything that needs an email address, and with it the usual way to replace a forgotten password.
- **Decision:**
  - Players sign in with a passkey: their device keeps a secret key and uses it after a look at the fingerprint, the face, or the screen lock. The service gets only the public half.
  - A new account comes with a recovery code of 20 letters and digits, which the app shows once. It opens the account without the passkey, for example on a device of another brand, where the player can then add a passkey. The player can get a new code, which replaces the old one.
  - The service keeps recovery codes and the keys of signed-in devices only as hashes, so a copy of the database lets nobody sign in. It limits how often an internet address can try.
  - `@simplewebauthn` (MIT) checks and creates passkeys on both sides.
- **Alternatives considered:** A user name and a password (people use the same one in many places, it can be stolen, and it cannot be replaced without an email address); signing in with Google or by email (D-095); a recovery code alone (easy to lose, and every sign-in means typing it).
- **Consequences:** Passkeys belong to the address of the app, `nlafevers.github.io`. If DuckDeck moves to another address, players need their recovery code once and then a new passkey. Browsers without passkeys can open an account with the code, but not create one.

## D-097: Send records in batches, and let each side add what it lacks (2026-12-27)

- **Status:** accepted
- **Context:** Players play offline and on several devices, connections break off, and the free plan of the service allows 100,000 written rows a day and 500 MB (D-098).
- **Decision:**
  - The app syncs when the player is on the home screen or the account screen and has a connection. It first loads what the account has, and then sends what the account lacks.
  - Records never change, except for a hunt that goes on, which is sent again with the later state. So there are no conflicts to solve. Starting level and awards are united: nothing that a player has earned gets lost.
  - Records travel in batches of at most 100, and the service checks each one against the same schema as the app. It stores a batch compressed in one row. A batch that arrives twice is stored once, and an answer that arrives in two different batches counts once, by its ID.
  - An account holds at most 100,000 records.
  - When the player signs out, the app asks whether the progress stays on the device. When it does, it becomes part of the next account that signs in there, and the app says so.
- **Alternatives considered:** One row for each answer (easier to query, but it uses up the allowance many times faster); syncing after every answer (many more requests, and they get in the way of the game).
- **Consequences:** The service cannot search answers with SQL. DD-3.2 has to unpack the batches, outside the service, to fit the difficulties. New formats of the answer log have to be published in the service before the app, which the deploy workflow does.

## D-098: Run the service on Cloudflare's free plan (2026-12-27)

- **Status:** accepted
- **Context:** Accounts need a server and a database. The photos are already at Cloudflare (D-074).
- **Decision:** The service is a Cloudflare Worker with a D1 database, on the free plan, at `duckdeck-accounts.obnubil8.click`. Its code is in `service/`, in the same repository and language as the app, and shares the app's schemas. The deploy workflow publishes it before the site.
- **Alternatives considered:** Cloudflare's paid plan (from $5 a month, not needed yet); Supabase's free plan (another company, and it pauses projects that are hardly used); a server of our own (work and cost).
- **Consequences:** The service costs nothing, and stops at its daily limits instead of charging. Players then see that their progress will be saved later, and go on playing. The free plan allows 100,000 requests a day, which is enough for a few thousand players a day. The service depends on Cloudflare, but its data is plain SQLite and JSON.

## D-099: Work out the results of all players once a month, and publish them through a pull request (2026-12-27)

- **Status:** accepted
- **Context:** Accounts bring the answers of all players together (D-095). They can replace the first guesses for difficulty (D-037), but the repository is public, and anyone can make an account.
- **Decision:**
  - A workflow on GitHub reads the answers once a month, works out everything again from the first guesses (D-065), and writes `content/results.json`. It opens a pull request with a report, and the maintainer merges it. Without a noticeable change, at least a quarter of a step, it does nothing.
  - Nothing changes before ten players with a known skill, about 30 answers each, have played. A bird, a view, a photo, or a way of asking changes only when at least five different players answered it.
  - The workflow never reads a player's number, and it drops the answers when it ends. Logs, reports, and files hold only totals.
  - The privacy note names these uses and GitHub's part in them. Its version becomes 2, so players with an account are asked to agree again. Until they do, their answers are not used.
- **Changes:** D-065. The answers come from accounts, the command is `npm run results:fit`, and `difficulty.json` becomes `results.json`.
- **Alternatives considered:** Publishing the results without a review (made-up answers from fake accounts would go live unseen); working them out in the service itself (the free plan allows 10 milliseconds of computing for each request); no smallest number of players (a single player's answers could be read from the results).
- **Consequences:** With simulated players, the smallest numbers cost no accuracy. Without answers, difficulties are off by 0.91 steps on average, with 10 players by 0.78, and with 100 by 0.41. Thirty careless players among them hardly change that. The report takes about a minute a month. GitHub stops monthly runs after 60 days without a commit, and says so by email.

## D-100: Learn look-alikes from the birds that players mix up (2026-12-27)

- **Status:** accepted
- **Context:** Hard questions offer look-alikes as wrong choices. The lists come from publications (D-068), which say what looks alike to their authors, not what players mix up.
- **Decision:** Each pair of birds has a weight, which starts at 1 for a listed look-alike, 0.3 within a group, and 0.05 otherwise. Players' wrong answers move it, whatever choices they were offered. An unlisted pair that is clearly above 0.6 is offered as look-alikes, if at least five players mixed it up. A listed pair that is clearly below 0.6 is no longer offered, if at least five players had the chance to mix it up. The hand-made lists stay unchanged as the starting point.
- **Alternatives considered:** Counting how often each wrong answer is given (birds that are offered more often would seem more alike); changing the lists by hand from the report (it would need someone who knows waterfowl).
- **Consequences:** In a run with 150 simulated players, the one unlisted pair that they often mixed up was added, and the two listed pairs that they told apart were removed. Nothing changed by mistake. Photos whose label is in doubt (D-101) are left out, because a wrong label looks like a mix-up. Typed names count only for birds that the player practices, because hardly anyone types a bird from a pack they do not use. Learned pairs also count in ID Challenge Mode and wherever else the app uses look-alikes.

## D-101: Hold back photos that the stronger players doubt, without waiting for a person (2026-12-27)

- **Status:** accepted
- **Context:** D-067 holds back a doubtful photo at once, and lets it return when more people agree. It does not say who does that, or how many answers make a doubt.
- **Decision:** The monthly run (D-099) takes a photo out when more than half of the stronger half of its players named the same other bird, and at least five of them did. The curation file records the doubt. The photo can return when two more people on iNaturalist agree on its label than at that time, and nobody disagrees. The same answers do not take it out twice.
- **Changes:** The details of the fourth point of D-067.
- **Alternatives considered:** Only listing doubtful photos in the report (players would go on learning a wrong name until someone looks); moving the photo to the bird that players named (players can be wrong together).
- **Consequences:** With 40 simulated players, 35 of 36 wrong labels were found, and with 60 all of them. None of 684 right labels was doubted. Real players mix up look-alikes more than simulated ones do, so a few good photos of hard birds may leave the game for a while.

## D-102: Retire the beta testers' answer files (2026-12-27)

- **Status:** accepted
- **Context:** Testers sent their answers as files because there was no server (D-064). Now there are accounts (D-095).
- **Decision:** The screen for testers, the tester codes, and the commands for answer files are removed. Beta testers create an account like everyone else, and their answers count by themselves.
- **Changes:** Replaces D-064. A review mode (D-067, DD-4.2) sends its answers through accounts too.
- **Alternatives considered:** Keeping both ways (the maintainer would go on collecting files and running a command for them).
- **Consequences:** Answers in files that were already shared do not count, but the same answers do once the tester creates an account on that device. A tester code saved on a device is no longer used.

## D-103: Give everyone the same ten ducks and geese to name each day (2026-12-27)

- **Status:** accepted
- **Context:** Players want to compare themselves with others. That is fair only when everyone gets the same birds, and most rounds adapt to the player.
- **Decision:**
  - The daily challenge has ten photos of ducks, coots, geese, and brant, from easy to hard. The player names the species among look-alikes, with 20 seconds for each.
  - The site build prepares all questions that can come up, with their points. Photos worth more than 5 points are left out, because they say more about luck. The service splits the list into ten steps by points and draws one question from each, never the same bird twice, and no photo from the 30 days before.
  - There is one round for each date, and the player's own clock says which day it is. The service gives out a round only while its date is today somewhere on Earth.
  - The first answer to each bird counts. A round that was started can be finished later that day.
  - Answers are saved like those of ID Challenge Mode and count for its points. Players do not need an account.
- **Alternatives considered:** Birds from all packs (harder for hunters who practice only ducks); another mode every day (more variety, but scores that cannot be compared); drawing the round in the app from the date (no connection needed, but every new version of the packs would change the round during the day).
- **Consequences:** The challenge needs a connection to start. It also needs an app that has the day's photos, so an old version asks the player to update. A perfect round is worth about 14 to 16 points. Someone who looks up the answers cannot be stopped.

## D-104: Show only players who join on the leaderboard, for this week and this month (2026-12-27)

- **Status:** accepted
- **Context:** Accounts hold no name, and children have them too (D-095). A leaderboard shows something about players to everyone.
- **Decision:**
  - Only players with an account who join are on the leaderboard. They pick one of five made-up names from a list, can ask for others, and can change it. Nobody can type a name, and each name exists once.
  - The rankings add up the points of the daily challenges of this week, from Monday to Sunday, and of this month. A list for a single day can follow when there are more players.
  - The service works out the points from the answers, and takes only the first ones of each day. Equal scores share a place.
  - Leaving deletes the name and all scores at once. Scores and rounds are deleted after 62 days, which covers the longest month and the one after it.
  - The privacy note says what others can see. Its version becomes 3, so players with an account are asked to agree again.
- **Alternatives considered:** Everyone with an account (children would be shown without having asked for it); names that players type (they can say who somebody is, or hurt others); a list for all time (new players could never catch up).
- **Consequences:** The list is short at first. Players can make several accounts, or play again on another device without signing in, so the leaderboard is for fun and not proof of skill. Until a player agrees to the new note, their progress is not sent.

## D-105: Take photos from players through iNaturalist (2026-12-28)

- **Status:** accepted
- **Context:** Players should be able to add photos. A photo can show people or places, CC BY needs a name to credit, somebody has to name the bird, and accounts hold nothing personal because children have them too (D-095).
- **Decision:**
  - Players upload their photos to iNaturalist under CC0 or CC BY, and paste the link in DuckDeck. The app explains the steps, what the license means, and that iNaturalist is for people from 13 years on, or with a parent.
  - The app sends only the number of the observation. The service asks iNaturalist about it, and accepts it only if the bird is wild, is a species that DuckDeck has, and has at least one photo with an accepted license. Otherwise it says what is missing and keeps nothing.
  - The service keeps the number, the species, and the month, but not who shared it, because an observation leads to a person's profile. Only the player's device remembers what was shared from it, and shows when a photo is in the game. The service deletes its list after a year.
  - The monthly run (D-099) puts new ones on the list in `content/shared-photos.json`, in its pull request. From there they go the same way as every other photo: somebody looks at them, tags them, and they need the same agreement on the species (D-067).
  - The privacy note names the list. Its version becomes 4.
- **Changes:** The upload to DuckDeck that Phase 4 was planned with.
- **Alternatives considered:** Uploading to DuckDeck (somebody has to look at every photo before others see it, copyright complaints need a registered contact, the privacy rules for children would have to change, and players would have to name the birds); reading the player's iNaturalist profile (it would tie the account to a person); no photos from players.
- **Consequences:** It costs nothing, and uses a source that is already approved. Players need a second account and have to change a setting there. A shared photo is in the game after weeks rather than minutes. DuckDeck cannot tell whether the player who shares a photo took it, but the license comes from the person who uploaded it. Anyone can share the photo of somebody else, which does no harm, because its license allows it.

## D-106: Let players confirm uncertain photos, by how well they know birds (2026-12-28)

- **Status:** accepted
- **Context:** 149 of 3,044 photos wait outside the game, because too few people on iNaturalist have named the bird. A new count moved none of them in five days. D-067 plans a review mode for them, but leaves open what counts as a clear result and how much each answer counts.
- **Decision:**
  - A screen of its own, "Help name photos", shows the uncertain photos and those that players doubted (D-101). Players choose among similar birds, and tell the sex, age, and eclipse plumage where the photo's tags leave them open. They can say that they cannot tell. The app never shows a right answer, and there are no points.
  - All players get the photos in the same order, so that the first ones soon have enough answers.
  - An answer counts by the chance that the player knows such a bird. That comes from the skill that Learning Mode has measured, so players need about 30 answers there first. Points do not matter, because they also grow by playing a lot.
  - A result is clear when it is at least 99% certain and at least five players gave it. The calculation starts with 80% trust in a label that the photographer and somebody else gave, and assumes that up to half of the players who do not know a bird fall for the same wrong one.
  - Players can only confirm a label. The photo then joins its pack through the monthly pull request (D-099). When players clearly name another bird, or somebody on iNaturalist disagrees, the photo stays out. Clear answers about sex, age, and plumage become tags.
  - The service keeps one answer for each player and photo, until the account is deleted. The privacy note names this. Its version becomes 5.
- **Changes:** The label status `agreed` of D-067 can also come from players. Its rule for tags gains a third source.
- **Alternatives considered:** One uncertain photo at the end of every learning round (more answers, but every round would end without a right answer); one vote for every player, or votes by points (beginners who mix up the same two birds would outvote those who know them); moving a photo to the bird that players name (they can be wrong together); waiting for iNaturalist alone.
- **Consequences:** In simulations with one wrong label in ten, 20 players confirm 93% of the right labels, and 5 players 32%. Of 160 wrong labels, at most one was confirmed. Nothing is settled before ten players have practiced enough, because the monthly run does nothing before that. Real look-alikes may mislead players together more often than simulated ones.

## D-107: Mark new photos, and keep them out of the challenges until five players have answered (2026-12-28)

- **Status:** accepted
- **Context:** The difficulty of a new photo is a first guess (D-037). In the challenges and the daily ranking, it decides about points.
- **Decision:** A photo that joins the game is marked as new. Learning Mode uses it like any other, and says that its difficulty is still being worked out. ID Challenge Mode, Hunt Challenge Mode, Survey Challenge Mode, and the daily challenge leave it out. The monthly run takes the mark away once five players with a known skill have answered the photo in Learning Mode. Photos that are already in the game do not get the mark, and neither do those of a whole new pack.
- **Alternatives considered:** Using new photos everywhere (points and rankings would rest on a guess); marking all photos that few players have answered (today that is every photo, so the challenges would be empty).
- **Consequences:** With few players, a new photo can keep the mark for months. It is still there for learning, which is what it needs answers from.

## D-108: Check every state's limits against the federal ones automatically (2026-12-28)

- **Status:** accepted
- **Context:** Phase 5 adds the other 43 states of the four flyways. With 49 states, the comparison by hand of D-082 takes long, and a misread number is easy to miss. States may be stricter than the federal limits, but never more generous.
- **Decision:**
  - The federal limits of a flyway are stored with their source, in `content/regulations/flyways/`. Validation refuses a state that allows more of any bird, or of birds that share a federal limit, and a state that opens a season for a bird without a federal one.
  - All states of a flyway have to be for the same season as its federal limits, so an update in September covers the whole flyway at once.
  - The app does not show the federal limits. A state's table still comes from the state's own publication.
- **Alternatives considered:** Comparing by hand only (more work with every state); filling in the federal limits for states that nobody has looked up (many states are stricter, so players would learn limits that are too high).
- **Consequences:** The check finds numbers that are too high, but not those that are too low, and not a stricter state rule that was overlooked. The comparison with the state's publication stays necessary.

## D-109: Accept the yearly guides that states publish through eRegulations (2026-12-28)

- **Status:** accepted
- **Context:** Only pages of government agencies count as sources for limits (D-009, D-084). Many states let a company, eRegulations, publish the full text of their official yearly guide. For some of them, it is the only place where the guide can be opened as text. Georgia's own site has the bag limits of the year before, and New Hampshire's website still shows 2024–25.
- **Decision:**
  - The guide of a state agency counts as an official source, also when its file is on `www.eregulations.com/assets/docs/`. The agency has to be named in the guide as its publisher.
  - Nothing else on that site counts, and neither does any other company's. Web pages there can change at any time, but the guide is the text that the agency published.
  - If the agency has the same text on its own site, the source is the page of the agency.
- **Changes:** D-084 says that only pages of government agencies count.
- **Alternatives considered:** Only government sites (Georgia would show the list of 2025–26, and New Hampshire would lose a rule that is stricter than the federal one); all of eRegulations (its web pages do not say who wrote them).
- **Consequences:** Five states of the Atlantic Flyway cite such a guide: Delaware, Georgia, Maryland, New Hampshire, and New Jersey. The addresses change every year, which the update in September has to do anyway.

## D-110: Start a kind of photo over after a miss (2026-12-28)

- **Status:** accepted
- **Context:** Mastery counted right answers only (D-035). A photo that a player missed many times counted once they got it right, so anybody could master every species by guessing long enough. With four names to choose from, pure guessing would have taken about 72 answers for a duck.
- **Decision:**
  - A miss on a photo of a species starts the count for that kind of photo over, for example for hens in flight. The other kinds stay as they are. A kind is finished with 3 different photos named right without a miss in between.
  - "I don't know" is a miss, as everywhere else (D-039). A wrong sex or age is not, because mastery asks only for the species.
  - A finished kind stays finished, like mastered species and badges. The count of unfinished kinds is worked out again from all answers so far, so it can be lower than before.
- **Changes:** The mastery rule in D-035.
- **Alternatives considered:** Taking one photo away for each miss (stops guessing nearly as well, about 432 answers for a duck instead of 504, and is milder after a single slip); starting all kinds over, also finished ones (a good player who misses 1 photo in 10 could lose finished kinds again and again).
- **Consequences:** With four names to choose from, guessing takes about seven times as long as before. A player who names 9 of 10 photos right needs about 22 answers instead of 20. These numbers assume that every answer has the same chance, although the names get harder to guess as the player learns.

## D-111: Let players confirm Commons photos that no agency published (2026-12-28)

- **Status:** accepted
- **Context:** Wikimedia Commons is an approved source, but nobody there confirms the species of a photo as people do on iNaturalist. Some of its photos come from wildlife agencies, and the others from anybody. D-067 trusts agencies, and D-106 lets players confirm uncertain photos.
- **Decision:**
  - A photo that a wildlife agency published joins the game at once, like those from the U.S. Fish and Wildlife Service. Its record names the agency. The author on its page has to be the agency or somebody who works for it. A photo that a visitor took in a refuge does not count.
  - All other photos from Commons are held back. Players see them under "Help name photos", and the photos join once players confirm them.
  - Only public domain, CC0, and CC BY are accepted. The image has to be the file that the page is about, and files that only Wikipedia hosts are refused, because these can be under fair use.
  - DuckDeck uses the smaller images that Commons makes, at most 1,280 pixels wide, because it lets programs load only a few original files. The copies on the photo site are 1,024 pixels wide.
- **Alternatives considered:** Only agency photos (simpler, but rare birds such as Steller's Eider would lose the only photos that exist); accepting all photos with the name that the page gives (a wrong name would teach players the wrong bird).
- **Consequences:** Commons fills gaps slowly where no agency has photos. Players need enough answers of their own before they can confirm a photo (D-106).

## D-112: Count the accounts in use, and publish the number (2026-12-28)

- **Status:** accepted
- **Context:** The maintainer wants to know how many people play. An account keeps the month in which it was last used (D-095), but the privacy note does not say that DuckDeck counts accounts.
- **Decision:**
  - The monthly workflow (D-099) counts the accounts that were used since the start of this month, and since the start of last month. It runs on the first day of a month, when the count for the new month has only just begun.
  - The numbers are in the public summary of the run. They are exact, however small they are. The smallest number of five players in D-099 protects answers, and the number of accounts says nothing about anyone's. The database does the counting, so nothing about a single account leaves it.
  - The privacy note names the count. Its version becomes 6, so players with an account are asked to agree again. Until they do, they are not counted.
- **Alternatives considered:** Saying "fewer than 5" for small numbers (it would protect nothing, and hide the count while there are few players); counting players without an account too (the app promises not to track them).
- **Consequences:** The count is lower than the number of players, because nobody needs an account to play. An account that is used in both months counts in both numbers.

## D-113: Count the accounts that still have to agree to the privacy note (2026-12-28)

- **Status:** accepted
- **Context:** After the privacy note changes, an account does not count until its player agrees again (D-112). Right after the change to version 6, the summary said 0 accounts, and nobody could tell whether there were none or whether they had not agreed yet.
- **Decision:**
  - The monthly summary also gives the number of accounts whose player has not agreed to the current note. It covers all of them, also those that nobody has used for a long time.
  - It is one total. The only thing read about these accounts is the version of the note that each player agreed to, which is kept for exactly this purpose. Their answers and the month in which they were last used stay out of it.
  - The privacy note does not change. The number tells whether the note has reached the players, and says nothing about what any of them did.
- **Changes:** D-112 said that these accounts are not counted at all. They still do not count as in use.
- **Alternatives considered:** Counting them by month like the others (their players have not agreed to that); naming this count in the privacy note (everyone would have to agree once more, only to be told that they had not).
- **Consequences:** The number falls when players agree or delete their account, and after three years without use. It does not say how many of these players still play.

## D-114: Update packages once a month with our own workflow (2026-12-29)

- **Status:** accepted
- **Context:** Nothing updates the npm packages or GitHub Actions (DD-6.1). Every commit has to carry the maintainer's name (`AGENTS.md`).
- **Decision:** A workflow in this repository opens one pull request a month with the updates, under the maintainer's name, as the monthly results do (D-099). The maintainer merges it. New versions of GitHub Actions are reported in the pull request and updated by hand, because GitHub does not let a workflow change workflow files with its own key.
- **Alternatives considered:** GitHub's Dependabot (less code, and it updates GitHub Actions too, but its commits carry its own name).
- **Consequences:** The workflow is one more thing to maintain, and updates of GitHub Actions need a separate change. GitHub does not count checks that a workflow started itself, so the maintainer presses "Approve workflows to run" on each of these pull requests, and on those of D-099. A personal access key would save that click, but could do more harm if it leaked.

## D-115: Let new package versions wait a week, and run none of them while updating (2026-12-29)

- **Status:** accepted
- **Context:** Harmful versions of npm packages are usually found and removed within days. The monthly workflow (D-114) may change the repository, so a harmful package that ran there could do so too.
- **Decision:**
  - The workflow takes only versions that have been out for seven days. When `package-lock.json` was changed less than seven days ago, it takes versions up to that change, because npm refuses to go on when a version already in use would be too new.
  - It changes only `package-lock.json`, within the ranges of `package.json`, and neither installs nor runs the new versions. The checks of the pull request run them first, and those can only read the repository.
  - New major versions and pinned packages are listed in the pull request and updated by hand. Packages that wait on purpose are in `scripts/packages/held-back.ts`, with the reason.
  - It runs on the first day of the month, 20 minutes after the results of all players.
- **Alternatives considered:** Taking the newest versions at once (fixes arrive sooner, but so do harmful versions); weekly runs (four times as many pull requests to look at).
- **Consequences:** Urgent security fixes do not wait for the workflow. GitHub's security notices name them, and they are updated by hand.

## D-116: Give hunts and surveys badges and streaks that follow from their records (2026-12-30)

- **Status:** proposed
- **Context:** D-041 promises badges and streaks for every mode, but hunts and surveys have none (DD-6.2). The maintainer chose which ones on 2026-12-30: the full set below. Players can change every bag limit, and some states allow only one bird of a kind.
- **Decision:**
  - **Hunt badges:** a perfect hunt; a clean bag, which is a full bag without a bad shot, in a state of each flyway; and a clean bag with each kind of bird: ducks (with mergansers), geese, swans, cranes, coots, rails and gallinules, snipe, and woodcock. A mixed bag counts for every kind in it, and a state in two flyways counts for both.
  - Hunt badges need the state's own limits for its current season, and a full bag of at least 3 birds. A hunt whose limits the player changed is saved without a season. Older hunts always name one, so a hunt also counts only when its full bag is as large as the state's.
  - **Hunt streak:** a hunt with a bad shot ends it. A hunt without one extends it when at least 3 birds were taken, and changes nothing otherwise. It counts with any limits.
  - **Survey badges:** a report without a mistake about at least 5, 10, and 20 photos; one with typed names; and one with drakes and hens counted apart.
  - **Survey streak:** a survey in which a species was missed or made up ends it. Any other extends it when at least 5 photos went by.
  - All of them are worked out from the saved hunts and surveys, so earlier ones count. The IDs of earned badges join those of the species groups, so they are kept, and travel with the account, as before (D-035, D-097).
- **Alternatives considered:** Badges only for perfect hunts and reports (fewer to look at, but out of reach for beginners); streaks without badges; a new list for these badges in the account (older apps and the service would have to change, and the privacy note with them).
- **Consequences:** The service keeps nothing new. When a state's limits change, badges that were earned stay, and hunts from past seasons earn no new ones.

## D-117: Accept photos from Norway's species portal, and trust its named validators (2026-12-30)

- **Status:** accepted
- **Context:** 74 gaps are open, and iNaturalist, the Fish and Wildlife Service, and most of Commons have been searched for them. DD-6.3 tested about 30 more sources (`content/photo-sources.md`). Artsobservasjoner, Norway's public portal for observations of nature, is the only one with many photos under CC BY that also says who confirmed the species. Its photos would close 4 gaps and part of a fifth. Yellow-billed Loon and Razorbill could then be mastered. One person confirms each photo there, while D-067 asks for three people on iNaturalist for photos that are hard to name, and these all are.
- **Decision:**
  - Photos from Artsobservasjoner are accepted through the Global Biodiversity Information Facility (GBIF), if the license of the photo itself is CC BY 4.0. The license of the dataset does not count.
  - The label is `agreed` when the record says that a validator approved the species from the photo (`Approved Media`), names the validator, and this is not the photographer or another observer. A named validator counts like a wildlife agency, also for photos that are hard to name. All other photos are held back, and players see them under "Help name photos" (D-106).
  - The check covers the species only. Sex, age, and plumage follow D-067.
  - Left out are photos whose note or image names another photographer than the record, Green-winged Teal (the Eurasian form), and Muscovy Ducks (domestic there).
  - Commands load through one connection at a time, as GBIF asks.
- **Alternatives considered:** Holding back validated photos too, until players confirm them (the strict reading of D-067, but it needs ten players with enough answers, so no gap would close for now); the same rule for Denmark's Arter (its terms contradict the license, and its data names nobody who checked); Estonia's portal (nobody is named who checks).
- **Consequences:** A single person's mistake can bring a wrong label into the game. Doubts of players still take a photo out (D-101). The credits name the photographer and the portal.

## D-118: Accept photos by the staff of all U.S. federal agencies, if the page itself says so (2026-12-30)

- **Status:** accepted
- **Context:** `AGENTS.md` approves works of the U.S. federal government, but only the Fish and Wildlife Service has a rule for its labels. DD-6.3 found photos by the Geological Survey that close one or two gaps and part of another. It also found federal pages that are wrong: a photo with the copyright mark of a private photographer, photos called public domain that are credited to the Macaulay Library, and captions with the name of another bird.
- **Decision:**
  - A photo is accepted when its own page says that it is in the public domain, and credits the agency or one of its employees. A photo without a credit, or by a volunteer, visitor, partner, or private photographer, is not. Nor is one whose image names somebody else.
  - Photos by agencies that study or manage wildlife count as published by a wildlife agency (D-067), so their label is `agreed`: the Geological Survey, the National Park Service, and the Bureau of Land Management. The title, caption, file name, and field marks have to agree on the bird. Otherwise the photo is held back for players.
  - Photos by other federal agencies, such as NASA, NOAA, the Forest Service, and the Army Corps of Engineers, are held back for players.
  - Sites that refuse programs are not loaded with one. Somebody finds the photos with a browser or a search engine, as for the Fish and Wildlife Service.
- **Alternatives considered:** Trusting the statement "Public domain" alone (it is wrong for some photos); the Geological Survey only (the next useful photo from another agency would need a new decision); leaving the approval as it is, without a rule for labels.
- **Consequences:** Every photo needs a look at its page by hand. Few photos come from this, but some are of birds that nobody else photographs.
