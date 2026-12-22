# DuckDeck Design

DuckDeck is a game for practicing waterfowl identification, built mainly for waterfowl hunters. Players identify birds in real photographs, flash-card style, across difficulty levels that run from close-up drakes in breeding plumage to distant, backlit birds in flight. It ships as an installable web app that works offline in the field.

This document describes what DuckDeck is and why. Settled choices are recorded in [`DECISIONS.md`](DECISIONS.md) and cited here by ID; the build order is in [`ROADMAP.md`](ROADMAP.md).

---

## 1. Goals

- **Practice should feel like a game, not a chore.** Short rounds, immediate feedback, visible progress, and challenges that match the player's skill.
- **Train the identifications hunters actually need.** Birds in flight and at a distance, hens as well as drakes, and protected or restricted look-alikes of legal game (D-002).
- **Work in the field.** Installable on a phone and fully playable offline once content is downloaded (D-003).
- **Be freely redistributable.** Open-source code (D-010) and only public domain, CC0, or CC BY photos (D-005), so anyone can use the app without sourcing photos themselves.
- **Grow with its players.** Card difficulty is calibrated by real play (D-006), first on each device and later across all players (Phase 3), with community-submitted cards after that (Phase 4).

### Non-goals (for now)

- A field guide or general birding app. A birding-oriented version would be a fork (D-002).
- Legal advice. Regulation content is training material only and always points players to their state's current regulations (D-009).
- Regions outside North America. The data model allows them (D-008), but no content is planned yet.

---

## 2. Game Design

### 2.1 Core loop

A **round** is 5, 10, or 20 cards, as the player chooses, with 10 as the default (D-032). Each card shows a photo and asks a question, usually "What species is this?". After each answer the player sees whether they were right and, when wrong, a side-by-side comparison of the two species with the field marks that separate them. A round ends with a summary: score, XP earned, streak, and species to review.

### 2.2 Levels

Each level adds harder photos and a harder way of answering. Rounds then mix the photos and answer types of every level so far: the app pairs them card by card to suit the player's skill, and favors the higher ones (D-034). Earlier photos and answer types become less common, but never disappear.

| Level | Name            | Photos it adds                                                     | Answer it adds                                     |
| :---: | :-------------- | :----------------------------------------------------------------- | :------------------------------------------------- |
|   1   | Drakes up close | Sharp, close photos of males in breeding plumage, on water or land | 4 choices; wrong answers from other species groups |
|   2   | Hens & drakes   | Females added; still close and clear                               | 4 choices; wrong answers from the same group       |
|   3   | On the wing     | Tightly cropped flight shots; eclipse plumage                      | 6 choices including known look-alikes              |
|   4   | At a distance   | Far away, backlit, silhouettes, unusual angles                     | Type the name                                      |
|   5   | Expert          | Juveniles, mixed flocks, poor light, brief glimpses                | Type the name within 30 seconds                    |

A level unlocks by **mastery, not volume**: when the player's estimated skill (§4) reaches the level's mark (D-033). Players can always return to earlier levels, and an unlocked level never locks again.

### 2.3 Modes

| Mode                 | Description                                                                      | Phase |
| :------------------- | :------------------------------------------------------------------------------- | :---: |
| Standard round       | Adaptive mix at the player's current level                                       |   1   |
| Look-alike challenge | "Boss" rounds built from one confusion group (e.g. Scaup Showdown, Teal Trouble) |   1   |
| Review               | Spaced repetition of cards the player missed                                     |   1   |
| Hen or drake         | Sex identification, which drives bag limits for several species                  |   2   |
| Shoot / Don't shoot  | Is this bird legal to take in the player's home state this season?               |   2   |
| Flush                | The photo shows for about 1.5 seconds before the choices appear                  |   2   |
| Daily challenge      | The same short round for everyone each day                                       |   3   |

### 2.4 Motivation

- **XP and streaks** for regular play, without punishing missed days harshly: a streak survives one missed day at a time (D-035).
- **Species streaks** for five or more right answers in a row for one species.
- **Field journal**: a collection of species the player has mastered, by knowing drakes, hens, eclipse drakes, and young birds, on the water and in flight. Mastering a species group (dabblers, divers, sea ducks, and so on) in a flyway earns a badge. The player keeps what they earn (D-035).
- **Teaching feedback** on every miss, so mistakes turn into learning.
- **Adaptive difficulty** (§4) keeps most cards in a band the player gets right about 75–85% of the time.

---

## 3. Content Model

### 3.1 Taxa

A **taxon** is anything a card can name as the answer: a species, a subspecies, or a population that matters for regulations (e.g. Dusky Canada Goose). Taxa form a tree, so answering with the parent species of a correct subspecies can earn partial credit.

Fields: stable ID (D-014), common and scientific names, rank (`species`, `subspecies`, `population`), parent, species group (dabbler, diver, sea duck, merganser, stiff-tail, whistling-duck, goose, swan, crane, rail, and so on), 4-letter banding code where one exists, look-alike taxa, and field-mark notes used by teaching feedback.

### 3.2 Packs

Packs are groups of taxa the player turns on or off, alongside the region filters (D-007). Each pack contains the protected or restricted look-alikes that hunters must be able to rule out.

| Pack                          | Game taxa                                                                                                                 | Look-alikes that must be included (examples)                                                                                                                                                |
| :---------------------------- | :------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Ducks & coots** (core)      | Dabblers, divers, sea ducks, mergansers, stiff-tails, whistling-ducks, American Coot                                      | Steller's and Spectacled Eiders; Barrow's vs. Common Goldeneye; Harlequin Duck; Mottled and Mexican Ducks vs. hen Mallard and American Black Duck; Fulvous vs. Black-bellied Whistling-Duck |
| **Geese & brant**             | Canada and Cackling Geese (with regulation-relevant subspecies), Snow (both morphs), Ross's, Greater White-fronted, Brant | Dusky Canada Goose; Emperor Goose                                                                                                                                                           |
| **Swans & cranes** (optional) | Tundra Swan, Sandhill Crane                                                                                               | Trumpeter Swan; Whooping Crane                                                                                                                                                              |
| **Marsh birds** (optional)    | Sora; Virginia, King, and Clapper Rails; Wilson's Snipe; Common and Purple Gallinules                                     | Black Rail; Ridgway's Rail; dowitchers and other shorebirds                                                                                                                                 |

Phase 1 ships the core pack. Phase 2 adds the others.

### 3.3 Regions

Regions are hierarchical and grouped into **region sets** so new parts of the world can be added as data (D-008). The first set is the four North American administrative flyways:

- **Flyway** → Atlantic, Mississippi, Central, Pacific
- **State or province** within a flyway. Some states are split between flyways (for example Montana, Wyoming, Colorado, and New Mexico lie partly in the Central and partly in the Pacific Flyway), so a state may belong to more than one flyway, with optional sub-state zones.

A **taxon–region** record gives each taxon's abundance (common, uncommon, rare) and seasons in each region. Abundance weights how often a taxon is drawn (D-028).

### 3.4 Regulation status

Regulation status is stored per **taxon × state × hunting season** (e.g. 2026–27), with a link to the official source for every entry (D-009). Statuses are broad: `huntable`, `restricted` (special bag limits or permits), `closed`, or `protected`. Example: Maine lists Barrow's Goldeneye with a closed season while Common Goldeneye is legal. The status table is updated every season as data, not code. Phase 1 stores no regulation data; Phase 2 adds it with the Shoot / Don't shoot mode.

### 3.5 Photos and cards

A **photo** record holds: source and source URL, author, license, attribution text, the taxon shown, and descriptive tags: sex, age, plumage (breeding, eclipse, juvenile), pose (swimming, standing, flying), view angle, light quality, distance, and visible field marks.

A **card** is a photo plus a crop. One photo can yield several cards: a tight crop is easier than the full frame. Each card has a difficulty rating (§4).

Photos come only from approved sources under approved licenses (D-005; see `AGENTS.md`). The app's credits screen is generated from photo records.

### 3.6 Content packs as files

Content ships as **versioned content packs**: a JSON manifest (taxa, regions, cards, photo metadata) plus image files (D-016). Packs are validated against a schema in CI. Images are referenced by URL and are not committed to the repository.

---

## 4. Difficulty Model

Three separate quantities (D-015):

| Quantity                | Meaning                                                                                              | Source                                              |
| :---------------------- | :--------------------------------------------------------------------------------------------------- | :-------------------------------------------------- |
| **Card rating**         | How hard this photo and crop is to identify                                                          | Initial estimate from tags, then calibrated by play |
| **Question difficulty** | Card rating plus the question format: number of choices, similarity of wrong answers, timer, type-in | Computed by the game                                |
| **Player rating**       | How skilled this player is, overall and per species group                                            | Updated after every answer                          |

### 4.1 Initial card ratings

No one rates cards by hand (D-006). During curation each photo is tagged (sex, plumage, pose, distance, light, view, visible field marks), with AI vision assistance and spot checks. A formula turns the tags plus a per-taxon baseline (how often that taxon is confused with others) into a starting rating (D-030).

### 4.2 Calibration by play

Ratings use an Elo-style update. The expected chance that a player answers correctly is

`P(correct) = 1 / (1 + 10^((question difficulty − player rating) / 400))`

After each answer, the player's rating and the card's rating both move toward the observed result, with a step size that shrinks as each accumulates answers (D-031). In Phase 1 this happens on each device; in Phase 3 card ratings are recalculated from all players' results.

### 4.3 Card selection

Each round mixes (D-031):

- Cards whose predicted chance of a correct answer is about 75–85% for this player
- Spaced-repetition reviews of cards the player missed
- A few easier "confidence" cards and occasional stretch cards

Wrong answer choices come from hand-made look-alike lists at first. They stay within the player's flyways and packs, unless the player turns on look-alikes from other flyways (D-027). Every miss is logged as "answered X when the answer was Y"; in Phase 3 this confusion data drives answer choices instead.

### 4.4 Label quality

A mislabeled photo teaches the wrong answer, and unlike a mis-rated card it does not fix itself. Cards that strong players consistently "miss" with the same answer are flagged for label review. Hard cards (subspecies, hens of similar species) get review by a knowledgeable person before release.

---

## 5. Architecture

### 5.1 Phase 1: static web app

```
GitHub repo ──CI──▶ GitHub Pages            (app code: HTML, JS, CSS, pack manifests)
                    Cloudflare R2            (resized photos, from DD-1.13 on)
Player's phone ◀── browser loads app, installs to home screen, downloads packs
                   IndexedDB: progress, ratings, attempt log
                   Service worker cache: app shell and downloaded packs
```

- **Installable web app (PWA)** written in TypeScript (D-003, D-013).
- **Hosting**: app on GitHub Pages, photos on Cloudflare R2 (D-004). No server code in Phase 1.
- **Offline**: a service worker caches the app; players download packs per flyway for offline play.
- **Storage**: all player data stays on the device in Phase 1. Players are prompted to install to the home screen, because some browsers clear data for sites that are not installed and not used for several weeks.
- **Attempt log**: every answer is recorded on the device in the same format the Phase 3 server will accept, so syncing later is an upload of the existing log.

### 5.2 Content pipeline

```
Source APIs (iNaturalist, USFWS, Wikimedia) ──▶ candidate list with license data
      ──▶ curation: verify label, tag attributes, choose crops
      ──▶ pack build: resize images, write manifest, validate schema
      ──▶ publish: images to R2, manifest with the app
```

The pipeline is scripts in the same repository. Candidates that fail the license policy are dropped automatically.

### 5.3 Later phases

- **Phase 3, shared results**: accounts, attempt-log sync, server-side calibration of card ratings, confusion data, leaderboards.
- **Phase 4, community cards**: uploads with a required CC0 or CC BY license grant, identification review by the community and moderators, and new cards starting as "provisional" until enough players have answered them.
- **App stores**: the same code can be wrapped (e.g. with Capacitor) for the Apple and Google stores if players ask for it (D-003).

---

## 6. Content Sources

| Source                         | License handling                                    | Notes                                                                                                                     |
| :----------------------------- | :-------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------ |
| iNaturalist                    | Filter to CC0 and CC BY; keep per-photo attribution | Large variety, including imperfect photos that suit hard levels. Use research-grade observations and still verify labels. |
| USFWS National Digital Library | Mostly public domain; check each image              | High quality                                                                                                              |
| Wikimedia Commons              | Public domain, CC0, and CC BY only                  | Excellent featured photos                                                                                                 |
| U.S. federal government works  | Public domain                                       | Includes the USFWS "Ducks at a Distance" flight illustrations                                                             |

Never used: Macaulay Library, eBird, Audubon, or any "all rights reserved", NC, ND, or SA-licensed material (D-005).

---

## 7. Phases

| Phase | Outcome                                                                                                                         |
| :---: | :------------------------------------------------------------------------------------------------------------------------------ |
|   1   | Playable, installable, offline single-player game with the core Ducks & Coots pack; first public release                        |
|   2   | Geese & Brant, Swans & Cranes, and Marsh Birds packs; Hen or Drake, Shoot / Don't Shoot, and Flush modes; state regulation data |
|   3   | Accounts, shared results, calibration across all players, daily challenge, leaderboards                                         |
|   4   | Community-submitted cards with license grants and review                                                                        |
