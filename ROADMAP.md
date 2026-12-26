# DuckDeck Implementation Roadmap

This roadmap takes DuckDeck from an empty repository to a public, installable, offline waterfowl identification game (Phase 1), then through the hunter-focused packs and modes (Phase 2), shared results (Phase 3), and community cards (Phase 4). What DuckDeck is and why is in [`DESIGN.md`](DESIGN.md); settled choices are in [`DECISIONS.md`](DECISIONS.md).

## Workspace and Git Rules

- Single repository: `nlafevers/duckdeck`. Full conventions are in [`AGENTS.md`](AGENTS.md).
- One branch per milestone, named `milestone/dd-<phase>.<milestone>-<slug>` (e.g. `milestone/dd-1.2-content-schema`), created from `main`.
- Each milestone is reviewed as a pull request; only the maintainer merges into `main`. Merging to `main` deploys the site once deployment is enabled (DD-1.1).
- Commits and pull requests follow the `conventional-committer` skill, with no AI attribution (D-012).

## How To Use This Roadmap

Commands (full list in `AGENTS.md`):

```bash
npm ci
npm run lint && npm run format:check && npm run typecheck
npm run content:validate   # content files
npm test        # unit tests
npm run e2e     # browser tests against the production build
npm run dev     # local preview at http://localhost:5173/duckdeck/
```

Implement the next milestone:

```text
Use roadmap-implementer on @ROADMAP.md — implement the next milestone.
```

**How the maintainer reviews a milestone:** each pull request includes screenshots of anything visible and the steps to see it. After merge, the live site at `https://nlafevers.github.io/duckdeck/` updates (from DD-1.1 on).

## Stop Conditions

Use the roadmap-implementer defaults, plus the project stop conditions in `AGENTS.md`:

- Adding a photo source or changing the accepted license list
- Adding or changing regulation or protected-species data without an official source link
- Changing the project license or the license of content packs
- Making anything public beyond merging to `main`: publishing a release, a content pack, or a custom domain

Also stop if a milestone would require committing image files to the repository.

---

## Phase 1: Playable Single-Player Game

Goal: anyone can open DuckDeck on a phone, install it, download the Ducks & Coots pack for their flyways, and play adaptive identification rounds offline.

- [x] **DD-1.1** Project scaffold, CI, and deployment (Branch: milestone/dd-1.1-scaffold-ci, PR: #2)
  - **Detail:** ready
  - **Goal:** An empty DuckDeck app builds, passes checks in CI, and deploys to GitHub Pages.
  - **Repos:** duckdeck
  - **Depends on:** none
  - **Scope:**
    - App scaffold per D-013 showing a placeholder home screen: the DuckDeck name, a one-line description, and a disabled "Start round" button marked "coming soon"
    - Scripts for development server, build, preview, lint, format check, type check, unit tests, and browser tests
    - A GitHub Actions workflow that runs on every pull request and on `main`: install, lint, type check, unit tests, build, browser tests
    - A GitHub Actions workflow that deploys `main` to GitHub Pages at the `/duckdeck/` base path
    - `README.md`: what DuckDeck is, project status, how to run it locally, license (GPL-3.0), links to `DESIGN.md`, `ROADMAP.md`, and `AGENTS.md`
    - Fill in the **Commands** and **Code Style** sections of `AGENTS.md`, and the commands block of **How To Use This Roadmap** above
  - **Constraints:** D-012, D-013; no image files committed. GitHub Pages is already set to deploy from GitHub Actions.
  - **Out of scope:** game logic and content (DD-1.2 onward); installable app and offline support (DD-1.10)
  - **Decisions needed:** none
  - **Verify:**
    - `npm ci && npm run lint && npm run typecheck && npm test && npm run build && npm run e2e` (or the equivalent scripts this milestone defines)
    - CI passes on the milestone's pull request
    - Demo: `npm run dev` and open the home screen; after merge, open `https://nlafevers.github.io/duckdeck/`
  - **Done when:**
    - Every check script passes locally and in CI on the pull request
    - A browser test confirms the home screen shows the DuckDeck name
    - After merge, the deploy workflow succeeds and the placeholder site loads at the Pages URL
    - `AGENTS.md` and this roadmap list the real commands
  - **Plan:**
    - [x] **DD-1.1.1** Vite + React + TypeScript app with the placeholder home screen, served under `/duckdeck/` (Commit: b6a5b42)
    - [x] **DD-1.1.2** Lint, format check, and type check scripts (ESLint, Prettier, `tsc`) (Commit: 26ed405)
    - [x] **DD-1.1.3** Unit tests (Vitest + Testing Library) and browser tests (Playwright) for the home screen (Commit: 323be26)
    - [x] **DD-1.1.4** CI workflow running every check on pull requests and `main` (Commit: 8469e17)
    - [x] **DD-1.1.5** GitHub Pages deploy workflow for `main` (Commit: 2f319fd)
    - [x] **DD-1.1.6** `README.md`, `AGENTS.md` commands and code style, and this roadmap's commands block (Commit: 88233ff)
  - **Notes:**
    - All checks passed locally from a clean install and in CI on PR #2. After merge, the "Deploy to GitHub Pages" workflow succeeded (build and deploy jobs), and https://nlafevers.github.io/duckdeck/ serves the placeholder home screen.
    - TypeScript is pinned to 6.0 because typescript-eslint does not support TypeScript 7 yet (D-019).
  - **Follow-ups:**
    - The deploy workflow does not wait for CI; consider requiring the CI checks to pass (branch protection on `main`) so a failing build is never merged.
    - Add automated dependency update pull requests (e.g. Dependabot) for npm packages and GitHub Actions.
    - Move to TypeScript 7 when typescript-eslint supports it (D-019).

- [x] **DD-1.2** Content schema and core taxa data (Branch: milestone/dd-1.2-content-schema, PR: #4)
  - **Detail:** ready
  - **Goal:** The Ducks & Coots pack's taxa, look-alikes, and flyway data exist as validated data files.
  - **Repos:** duckdeck
  - **Depends on:** DD-1.1
  - **Scope:**
    - Types and runtime validation for every content entity in `DESIGN.md` §3: taxa, packs, region sets and regions, taxon–region records, photos, cards, and the pack manifest. Regulation status may be defined as a type but holds no data yet.
    - Core pack taxa: every duck, whistling-duck, merganser, and stiff-tail that occurs regularly in the four flyways, plus American Coot, plus every core-pack look-alike listed in `DESIGN.md` §3.2. Each taxon has common and scientific names, rank, parent (for subspecies and populations), species group, banding code where one exists, iNaturalist taxon ID, look-alike list, and short field-mark notes for teaching feedback.
    - Region data: the North American flyway region set, its four flyways, and the U.S. states and Canadian provinces and territories in each (D-017). States and provinces split between flyways belong to every flyway they are in.
    - Taxon–region records giving each core taxon's abundance (`common`, `uncommon`, `rare`) per flyway, each with a source note.
    - A validation command run in CI, and integrity tests: every look-alike and parent exists, every pack taxon occurs in at least one flyway, IDs are unique and follow D-014.
    - A content report command printing taxa counts per pack, group, and flyway.
  - **Constraints:** D-007, D-008, D-014, D-017, D-018. Regular rarities are included as `rare` and true vagrants are left out, using a documented rule for "regular". Field-mark notes are written in the project's own words, not copied from field guides.
  - **Out of scope:** photos and cards (DD-1.3); regulation data (Phase 2); other packs (Phase 2); any user interface
  - **Decisions needed:** none
  - **Verify:**
    - `npm run content:validate` (or the equivalent script this milestone defines)
    - `npm test`
    - Demo: run the content report and read its output in the pull request
  - **Done when:**
    - Validation passes in CI, and a deliberately broken fixture (missing look-alike) fails validation in a test
    - The report shows the core pack across all four flyways
    - Every core-pack look-alike named in `DESIGN.md` §3.2 is present
    - A test confirms that a split state (e.g. Montana) belongs to both the Central and Pacific Flyways
    - Every Canadian province and territory belongs to at least one flyway
    - Eurasian Wigeon is present with abundance `rare`
  - **Plan:**
    - [x] **DD-1.2.1** Schemas and types for every content entity, with runtime validation (Commit: 37bb749)
    - [x] **DD-1.2.2** Integrity checks across content files, with tests on deliberately broken fixtures (Commit: 37bb749)
    - [x] **DD-1.2.3** North American flyway region set: flyways, states, provinces, and territories (Commit: b80b6f5)
    - [x] **DD-1.2.4** Core pack taxa with look-alikes and field-mark notes, and the documented rule for "regular" (Commit: 0edee9e)
    - [x] **DD-1.2.5** Abundance per flyway for every core taxon, each with a source note (Commit: b3a1d6f)
    - [x] **DD-1.2.6** `content:validate` and `content:report` commands, run in CI and documented (Commit: 278ce0e)
  - **Notes:**
    - Administrative flyway membership is published by the U.S. Fish and Wildlife Service; cite it in the region data's source note.
    - The Service's page does not name the Pacific Flyway's Canadian members, so those come from the Pacific Flyway Council bylaws.
    - Tasks 1 and 2 share a commit because the test data uses both.
    - The rule for "regular" and the abundance method are in `content/README.md` (D-021).
  - **Follow-ups:**
    - Have a knowledgeable person review the field-mark notes and the list of left-out rarities before release (could join the label review in DD-1.12).
    - Fill in the optional `seasons` field on taxon-region records (`DESIGN.md` §3.3) once a source is chosen.
    - Refine abundance values that rest on a single state's records, and add Canadian harvest data.
    - Packs do not yet mark which taxa are game and which are protected look-alikes. DD-1.12 relies on that split, and it needs official sources.

- [x] **DD-1.3** Photo candidate pipeline and development pack (Branch: milestone/dd-1.3-photo-pipeline, PR: #5)
  - **Detail:** ready
  - **Goal:** A script gathers license-checked photo candidates, and a small development pack of real photos is built from them.
  - **Repos:** duckdeck
  - **Depends on:** DD-1.2
  - **Scope:**
    - A command that fetches candidate photos from iNaturalist for a list of taxon IDs: research-grade observations only, photo licenses CC0 and CC BY only, recording observation URL, photo URL, author, license, and attribution text
    - License enforcement in two places: the fetch filter and pack validation. Any other license is rejected, with tests.
    - A curation file format, kept in the repository, listing accepted photos per taxon with their tags (sex, age, plumage, pose, view, distance, light), crops, and a label status of `verified` or `unverified`
    - A pack build command that turns curation files into a validated pack manifest
    - A development pack: about 10 core taxa chosen for variety, including at least one look-alike pair (for example Greater and Lesser Scaup), with about 5 photos each, using source image URLs (D-016)
  - **Constraints:** D-005, D-016, and the content rules in `AGENTS.md`. Image files are never committed; any local downloads go in a git-ignored folder.
  - **Out of scope:** Wikimedia Commons and USFWS sources (DD-1.12); R2 hosting (DD-1.13); difficulty ratings (DD-1.6); any user interface
  - **Decisions needed:** none
  - **Verify:**
    - `npm test`
    - `npm run content:validate`
    - Demo: run the candidate command for one taxon and the pack build for the development pack, and show the report with sample attribution lines in the pull request
  - **Done when:**
    - Tests show that CC BY-SA, CC BY-NC, and "all rights reserved" candidates are rejected
    - The development pack manifest validates, with at least 40 photos across at least 10 taxa
    - Every photo in the pack has source URL, author, license, and attribution text
    - `git ls-files` lists no image files
  - **Plan:**
    - [x] **DD-1.3.1** Candidate command: fetch, license filter, and tests against sample API responses (Commit: dd8ba95, b9377e2)
    - [x] **DD-1.3.2** Curation file format, with validation of licenses, sources, and references (Commit: 6c42896)
    - [x] **DD-1.3.3** Pack build command that produces a validated manifest and a photo report (Commit: 96c2b56)
    - [x] **DD-1.3.4** Development pack: photos chosen, viewed, tagged, and cropped for about 10 taxa (Commit: 6c42896)
    - [x] **DD-1.3.5** Documentation of the pipeline and tag meanings (Commit: f697c37)
  - **Notes:**
    - The development pack has 54 photos and 78 cards for ten taxa. Every photo was viewed before it was accepted, and every label is `unverified`.
    - The fetch command needs network access to `api.inaturalist.org`. Behind an HTTP proxy, set `NODE_USE_ENV_PROXY=1`.
    - iNaturalist's CC0 and CC BY images are also mirrored in its open-data bucket on AWS, and the pack's image URLs point there.
    - Tasks 2 and 4 share a commit because validation expects curation files to exist.
    - The curation file format is recorded in D-023 (proposed).
  - **Follow-ups:**
    - Have a knowledgeable person review the species, sex, age, and plumage labels, starting with the scaup and the distant flocks (could join the label review in DD-1.12).
    - Built manifests are not committed or published, so DD-1.4 needs to decide how the app loads the development pack. Merging to `main` deploys the site, so shipping the pack in the app makes it public.
    - DD-1.12 adds source rules for Wikimedia Commons and the U.S. Fish and Wildlife Service. Until then, validation refuses photos from them.
    - The Black-bellied Whistling-Duck and American Coot photos have no sex tag because the sexes look alike; DD-1.6 ratings should not treat `unknown` as harder for them.

- [x] **DD-1.4** Play a basic round (Branch: milestone/dd-1.4-basic-round, PR: #6)
  - **Detail:** ready
  - **Goal:** A player can start a round of 10 cards from the development pack, answer multiple-choice questions, and see their score.
  - **Repos:** duckdeck
  - **Depends on:** DD-1.3
  - **Scope:**
    - The site build produces the development pack's manifest, and the app downloads and validates it
    - Level 1 rules: 10 cards, 4 choices, wrong answers only from other species groups. Cards come from the whole development pack, with no photo used twice in a round.
    - Card photos shown with their crop, each with its credit. Nothing on the page gives away the species before the player answers.
    - Correct/incorrect feedback naming the right answer
    - End-of-round summary with the score and the species to review
    - Every answer recorded on the device in the attempt-log format (`DESIGN.md` §5.1), which this milestone defines
    - Clear messages when the pack, a photo, or storage is unavailable
  - **Constraints:** D-005, D-016, D-022, D-023. The maintainer has approved showing the development photos on the live site while their labels are unverified.
  - **Out of scope:** filters and abundance weighting (DD-1.5); ratings and adaptive selection (DD-1.6, DD-1.7); levels, XP, and streaks (DD-1.8); teaching comparisons; offline play (DD-1.10)
  - **Decisions needed:** none
  - **Verify:**
    - `npm run lint && npm run format:check && npm run typecheck && npm run content:validate && npm test && npm run e2e`
    - Demo: screenshots of a question, the feedback for a right and a wrong answer, and the summary, on a phone-sized screen
  - **Done when:**
    - A browser test plays a full round to the summary screen, and the attempt log holds 10 entries afterward
    - Tests over many random rounds show 10 cards from different photos, 4 different choices each, and no wrong answer from the right answer's species group
    - Every card shows its photo credit
    - A test confirms that a round can still be played when answers cannot be saved
  - **Plan:**
    - [x] **DD-1.4.1** Development pack built with the site, and downloaded and validated by the app (Commit: 71ecb9d)
    - [x] **DD-1.4.2** Round rules: card drawing, answer choices, and scoring, with tests (Commit: 3541782)
    - [x] **DD-1.4.3** Attempt-log format and storage on the device (Commit: 4da2d60)
    - [x] **DD-1.4.4** Screens: home, question with feedback, and summary (Commit: c70012b)
    - [x] **DD-1.4.5** Browser tests that play a full round, and documentation (Commit: 6d6f288, 46ebb4a)
  - **Notes:**
    - This milestone was a sketch. The maintainer approved starting it without a separate plan review, after settling the one open choice (D-024).
    - Browser tests use stand-in images, so they do not depend on iNaturalist's servers. Rounds with the real photos were checked by eye.
    - Pack loading and the attempt-log format are recorded in D-025 and D-026 (proposed).
  - **Follow-ups:**
    - Cards come from the whole development pack, so a first round can include distant and flying birds. DD-1.8 should limit Level 1 to its typical cards.
    - Wrong answers from other species groups make look-alikes such as the two scaup easy for now. DD-1.8 adds look-alike choices.
    - Vite warns that a future version will need file extensions in the imports that `vite.config.ts` reaches. Fix this before the next major Vite upgrade.
    - The app has no icon yet, so browsers show a default one (DD-1.10).

- [x] **DD-1.5** Flyway and pack filters (Branch: milestone/dd-1.5-flyway-pack-filters, PR: #7)
  - **Detail:** ready
  - **Goal:** Players choose which flyways and packs a round draws from.
  - **Repos:** duckdeck
  - **Depends on:** DD-1.4
  - **Scope:**
    - A settings screen with a checkbox per flyway and per pack. At least one of each stays selected.
    - Cards are drawn only from species that regularly occur in a selected flyway and belong to a selected pack
    - Common species are drawn more often than uncommon ones, and uncommon ones more often than rare ones. With several flyways selected, a species counts as common if it is common in any of them.
    - Wrong answers follow the same selection
    - An option, off by default, to add look-alikes from other flyways to the wrong answers (D-027)
    - Selections persist on the device
    - A clear message when a selection has too few species or photos for a round
  - **Constraints:** D-007, D-008, D-018, D-021, D-023
  - **Out of scope:** home state and regulation data (Phase 2); offline downloads (DD-1.10); new packs or photos (DD-1.12); levels (DD-1.8)
  - **Decisions needed:** none. The maintainer decided that look-alikes from other flyways are a player option (D-027).
  - **Verify:**
    - `npm run lint && npm run format:check && npm run typecheck && npm run content:validate && npm test && npm run e2e`
    - Demo: screenshots of the home and settings screens on a phone-sized screen
  - **Done when:**
    - A test with the core pack's real flyway data shows that with only the Pacific Flyway selected, no taxon absent from it appears in 200 drawn cards or their choices, unless the player adds look-alikes from other flyways
    - A test shows that common species are drawn more often than uncommon ones, and uncommon ones more often than rare ones
    - A browser test shows that selections survive a reload, and that the last selected flyway cannot be turned off
  - **Plan:**
    - [x] **DD-1.5.1** Deck building from the selected flyways and packs, and weighted card drawing, with tests (Commit: 1541a2d)
    - [x] **DD-1.5.2** Option for look-alikes from other flyways, and filter choices saved on the device (Commit: 1541a2d)
    - [x] **DD-1.5.3** Settings screen, and the selection shown on the home screen (Commit: 1541a2d)
    - [x] **DD-1.5.4** Browser test and documentation (Commit: ebd9b41)
  - **Notes:**
    - Tasks 1 to 3 share a commit because the app needs all three to run.
    - All ten species in the development pack occur in all four flyways, so filters change only how often each one is drawn, and look-alikes from other flyways do not appear yet. The tests use the core pack's real flyway data with made-up photos.
    - The drawing weights and where choices are saved are recorded in D-028 and D-029 (proposed).
  - **Follow-ups:**
    - When a second pack is added, show the selected packs on the home screen next to the flyways.
    - When subspecies are added (Phase 2), make sure a parent species and its subspecies are never offered as choices for the same card.

- [x] **DD-1.6** Photo tags and initial card ratings (Branch: milestone/dd-1.6-card-ratings, PR: #8)
  - **Detail:** ready
  - **Goal:** Every card has a starting difficulty rating derived from its photo's tags.
  - **Repos:** duckdeck
  - **Depends on:** DD-1.3
  - **Scope:**
    - Confusion baselines for every core taxon: how easily it is mistaken for another species, separately for drakes in breeding plumage and for all other birds
    - One module that turns a photo's tags, a card's crop, and the taxon's baseline into a rating on the Elo scale (`DESIGN.md` §4), with tests
    - Ratings calculated whenever a pack is built, so a pack cannot contain an unrated card
    - A cropped card of a distant bird rates easier than the whole photo, but harder than a bird that was close to begin with
    - Ratings in the pack report: the spread, and the easiest and hardest cards
    - A second look at every development-pack card in order of rating, correcting tags that are off
  - **Constraints:** D-006, D-015. The maintainer does not rate cards.
  - **Out of scope:** calibration by play and card selection by rating (DD-1.7); the effect of answer formats (DD-1.7, DD-1.8); limiting levels to certain cards (DD-1.8)
  - **Decisions needed:** none
  - **Verify:**
    - `npm run lint && npm run format:check && npm run typecheck && npm run content:validate && npm test && npm run e2e`
    - Demo: the pack report with ratings, and a sheet of the cards from easiest to hardest
  - **Done when:**
    - Every card in the development pack has a rating
    - Tests confirm that a distant, backlit flight photo rates harder than a close, sharp, swimming drake of the same species
    - Tests confirm that a tight crop of a distant bird rates easier than the whole photo
    - Every core taxon has a confusion baseline
  - **Plan:**
    - [x] **DD-1.6.1** Confusion baselines for the core taxa (Commit: a80e35f)
    - [x] **DD-1.6.2** Rating module, with tests (Commit: a80e35f)
    - [x] **DD-1.6.3** Ratings in built packs and in the pack report (Commit: a80e35f)
    - [x] **DD-1.6.4** Tag review of every card in order of rating, and documentation (Commit: 9bef177)
  - **Notes:**
    - The development pack's 78 cards rate from 800 to 1325. They were viewed in order of rating, which led to three corrected light tags.
    - The photos were tagged in DD-1.3, and 24 of them already had a second, tighter crop, so no new crops were needed.
    - Tasks 1 to 3 share a commit because a built pack needs both the baselines and the ratings.
    - The rating method is recorded in D-030 (proposed). Nothing changes for players until DD-1.7 uses the ratings.
  - **Follow-ups:**
    - Have a knowledgeable person review the confusion baselines together with the field marks (could join the label review in DD-1.12).
    - DD-1.8 can use ratings to limit Level 1 to its typical cards.

- [x] **DD-1.7** Adaptive card selection and on-device calibration (Branch: milestone/dd-1.7-adaptive-selection, PR: #9)
  - **Detail:** ready
  - **Goal:** Rounds adapt to the player, and card and player ratings improve with play.
  - **Repos:** duckdeck
  - **Depends on:** DD-1.4, DD-1.6
  - **Scope:**
    - One module with the Elo-style maths (D-015): the expected chance of a right answer, and updates to player and card ratings with steps that shrink as answers accumulate
    - An overall player rating, and one per species group
    - Ratings worked out from the saved answer log, so nothing else has to be stored
    - Card selection aimed at cards the player has a 75–85% chance of getting right, with a few easier and harder ones
    - Missed cards come back in the next round, and again after longer breaks once the player gets them right
    - Photos seen in the last two rounds are avoided when enough others are left
    - Flyway and pack filters, abundance weights, and the limit of two cards per species still apply
  - **Constraints:** D-015, D-026, D-027, D-028, D-030
  - **Out of scope:** server-side calibration (Phase 3); levels, XP, and showing ratings to the player (DD-1.8); a separate review mode
  - **Decisions needed:** none
  - **Verify:**
    - `npm run lint && npm run format:check && npm run typecheck && npm run content:validate && npm test && npm run e2e`
    - Demo: results of simulated players of known skill
  - **Done when:**
    - A simulation test with synthetic players of known skill shows player ratings converging and selection landing mostly in the target band
    - A test shows that a player who is weaker in one species group gets a lower rating for that group
    - A test shows that a missed card comes back in the next round
    - Rounds can still be played when the answer log cannot be read
  - **Plan:**
    - [x] **DD-1.7.1** Rating maths, and player and card ratings from the answer log, with tests (Commit: fa13070)
    - [x] **DD-1.7.2** Review schedule for missed cards (Commit: fa13070)
    - [x] **DD-1.7.3** Card selection by predicted chance of success (Commit: fa13070)
    - [x] **DD-1.7.4** Simulation tests with synthetic players, and tuning (Commit: fa13070)
    - [x] **DD-1.7.5** Adaptive rounds in the app, and documentation (Commit: a87396c, e259c34)
  - **Notes:**
    - Simulated players of skill 1000 to 1600 end up within about 60 points of their real skill on average after 400 answers, and 53% to 68% of their cards fall in the target band. Reviews and the easier and harder cards account for most of the rest.
    - Tasks 1 to 4 share a commit because the simulation tests cover all of them.
    - The development pack's hardest card rates 1325, so strong players run out of hard cards. DD-1.8's harder answer formats and DD-1.12's larger pack address this.
    - The method is recorded in D-031.
  - **Follow-ups:**
    - Players who miss many cards collect more reviews than rounds can clear. A separate review mode (`DESIGN.md` §2.3) would help.

- [x] **DD-1.8** Rating-based rounds and rewards (Branch: milestone/dd-1.8-levels-rewards, PR: #10)
  - **Detail:** ready
  - **Goal:** Every round is built around the player's rating (`DESIGN.md` §4), and players earn XP, streaks, and field-journal badges.
  - **Repos:** duckdeck
  - **Depends on:** DD-1.7
  - **Scope:**
    - Question types: the species alone, with the age, with the sex, or everything together, including eclipse plumage
    - Answer types: choice counts, look-alike wrong answers, typing the name with suggestions, and a timer
    - A matrix with the points for each question and answer type, and photo ratings that depend on what is asked (D-034)
    - Rounds whose difficulties follow a normal distribution around the player's rating, average to it, and lean harder or easier with recent scores (D-034)
    - The home screen shows the rating, and the summary shows how the round changed it
    - A round length setting of 5, 10, or 20 cards, with 10 as the default (D-032)
    - XP, which counts cards answered, not rounds finished; and a streak of practice days that forgives a missed day
    - Species streaks for five or more right answers in a row
    - A field journal of mastered species, with a lasting badge per species group and flyway. Mastery needs right answers on drakes, hens, eclipse drakes, and young birds, on the water and in flight (D-035)
    - A new version of the answer log format for the new questions and for unanswered ones. Answers in the first version still count
  - **Constraints:** D-007, D-026, D-027, D-030, D-031, D-032
  - **Out of scope:** daily challenge (Phase 3); teaching feedback and look-alike challenge rounds (DD-1.9)
  - **Decisions needed:** none
  - **Verify:**
    - `npm run lint && npm run format:check && npm run typecheck && npm run content:validate && npm test && npm run e2e`
    - Demo: screenshots of the home screen, a typed card, a question about sex, age, and plumage, the summary, and the field journal
  - **Done when:**
    - Tests with simulated players show ratings that settle near their real ones, and rounds that match the rating with easier and harder questions
    - A browser test raises the rating by playing, and it survives a reload
    - A browser test answers a type-in card and a question about species, sex, age, and eclipse plumage
    - The field journal shows mastered species
    - A test shows that answers saved before this milestone still count
  - **Plan:**
    - [x] **DD-1.8.1** Levels and unlocking from the answer log, later replaced by DD-1.8.6 (Commit: 8ac29eb, 6c7fd0d)
    - [x] **DD-1.8.2** Answer formats, question difficulty, and the new log format (Commit: 8ac29eb, 6c7fd0d, cdd0a69)
    - [x] **DD-1.8.3** XP, streaks, and species mastery from the answer log (Commit: 8ac29eb, 6c7fd0d)
    - [x] **DD-1.8.4** Typed answers, the timer, round length, summary, and field journal in the app (Commit: 8ac29eb)
    - [x] **DD-1.8.5** Simulations, browser tests, and documentation (Commit: 8ac29eb, 8385b83, 132640e)
    - [x] **DD-1.8.6** Question types, difficulty matrices, and rounds around the rating, in place of levels (Commit: cdd0a69, 0d31bc0)
  - **Notes:**
    - The rules for questions and rounds are in D-034, and the reward rules in D-035. The design changed during review: DD-1.14 and DD-1.15 replace the ratings, difficulty points, rounds, and XP of this milestone (D-036 to D-040). The question screens, typed answers, field journal, streaks, badges, and round lengths stay.
    - The first two versions had five levels. The maintainer's reviews replaced them with the rating, and made mastery harder.
    - With the development pack, simulated players with a real rating of 1000 to 1400 end up within about 70 points of it after 40 rounds. Their rounds average within about 15 points of the rating, and they get 76% to 80% right.
    - The development pack has only 14 easy photos and few hard ones. Rounds are about 100 points too hard for players rated 800, and too easy for players above about 1500. DD-1.12 adds more photos.
    - Group ratings used to rise along with the overall rating, which kept the overall rating of strong players too low. Their average is now kept at zero.
  - **Follow-ups:**
    - Have an expert check the sex, age, and plumage tags too, because they are now the right answers to questions (could join the label review in DD-1.12).
    - Mastery needs at least 18 suitable photos per duck species: 3 in each of six categories. DD-1.12 aims for about 15 per species without these categories, so its target needs a decision.
    - Have an expert confirm which ducks lack a distinct eclipse plumage (possibly American Black, Mottled, Mexican, and Muscovy Ducks, and scoters), and drop that category for them.
    - Suggest species by hunters' nicknames too, such as "bluebill" for scaup.
    - Consider a longer or optional timer for players who type slowly or use assistive technology.

- [x] **DD-1.14** Game engine (Branch: milestone/dd-1.14-game-engine, PR: #12)
  - **Detail:** ready
  - **Goal:** One tested engine predicts the chance of a right answer, and learns from the answers it sees.
  - **Repos:** duckdeck
  - **Depends on:** DD-1.8
  - **Scope:**
    - The rule that turns the gap between player and card into a chance, for any number of choices and for typed names (`DESIGN.md` §4.1)
    - Card difficulty as the sum of bird, view, photo, and question, per subject, with first guesses from the photo's tags (§4.2)
    - Skill, memory of each bird, and memory of each photo, each with its own uncertainty where it is estimated, worked out by replaying answers (§4.3, §4.5)
    - Planning of learning rounds: reviews, new birds, practice, the 80% target, and the sign that a player has outgrown learning mode (§4.6)
    - Points for learning mode, including partly right answers and "I don't know" (§4.7)
    - A fit of photo and question difficulty from many players' answers, and the check for wrong labels (§4.4, §4.5)
    - Simulated players for each situation in §4.8, except the hunt
  - **Constraints:** D-028, D-031, D-032, D-036 to D-040. The engine has no user interface and does not depend on React or storage. Other code asks it only for chances, rounds, and points.
  - **Out of scope:** using the engine in the app, and the new answer format (DD-1.15); sharing answers between players (DD-1.16); hunting scores (DD-2.4)
  - **Decisions needed:** none. First guesses come from the points of D-030 and D-034, at 120 points per step (D-045)
  - **Verify:**
    - `npm run lint && npm run format:check && npm run typecheck && npm run content:validate && npm test && npm run e2e`
    - Demo: a report of the simulated players, set against the results in D-037 to D-040
  - **Done when:**
    - Every situation in `DESIGN.md` §4.8, except the hunt, is an automatic test that passes
    - Simulated average players get between 76% and 84% right after their first 10 rounds
    - Tests show that repeat answers, answers from challenges, and answers from players whose skill is unknown do not move a photo's difficulty
    - The app plays as before, because it does not use the engine yet
  - **Plan:**
    - [x] **DD-1.14.1** The rule, card difficulty with first guesses from tags, and points (Commit: 0160a73)
    - [x] **DD-1.14.2** Skill and memory, worked out by replaying answers (Commit: 2595f31)
    - [x] **DD-1.14.3** Learning rounds: reviews, new birds, practice, and outgrowing the mode (Commit: 49abb64)
    - [x] **DD-1.14.4** Difficulty fitted from many players' answers, and the check for wrong labels (Commit: c3599b4)
    - [x] **DD-1.14.5** Simulated players for every situation, and a report of their results (Commit: ce1ae79)
    - [x] **DD-1.14.6** Decisions and documentation (Commit: 55e357f)
  - **Notes:**
    - Beginners and experts fall outside the target with too few easy or hard cards. In simulation, beginners reached about 77% and experts stayed above 90%.
    - Random simulations need fixed seeds, so that the tests do not fail by chance.
    - The engine is in `src/engine/`. `npm run engine:report` prints the results of the simulated players in about half a minute.
    - Average players get 83% right after their first 10 rounds, and 180 more with other seeds did too. Beginners get 77% to 81% from the start. Experts begin at 76% and reach 90%, and most of their rounds come after they have outgrown learning mode.
    - The skill of a new player settles more slowly than in the earlier simulation: 1.3 steps off after 30 answers and 0.9 after 100, instead of 0.8 and 0.4. These players also know some birds better than others, and remember birds and photos.
    - The first version overrated players who had seen every photo, and their skill pulled the whole scale along. Fading memory is now uncertain, and the scale is fixed (D-047).
  - **Follow-ups:**
    - With few photos, players who remember all of them still look too skilled, by about 2 steps after five years with 120 photos. Rounds prefer photos the player has not seen, so more photos (DD-1.12) are the remedy.
    - Check the zero of the scale when the core pack is complete (DD-1.12).

- [x] **DD-1.15** Learning mode on the new engine (Branch: milestone/dd-1.15-learning-mode, PR: #13)
  - **Detail:** ready
  - **Goal:** Learning mode finds the right difficulty for beginners and experienced players alike, brings back birds before they are forgotten, and pays points by fair odds.
  - **Repos:** duckdeck
  - **Depends on:** DD-1.14
  - **Scope:**
    - Rounds, question types, and points come from the engine. The old ratings, difficulty points, review schedule, skew by recent scores, and XP are removed
    - The starting question, "How well do you know ducks?", asked once, and possible to change in the settings
    - An "I don't know" button on every question, which shows the bird and its name
    - Three unlike choices as the easiest way of asking
    - Partly right answers earn points for the right parts
    - Typed names judged by the rules of D-044, with name suggestions as an option
    - A new version of the answer format with everything listed in D-037, and points saved with each answer. Older answers still count toward skill and memory
    - A message when the player has outgrown learning mode. It points to the challenges once there is one (DD-1.9)
  - **Constraints:** D-026, D-027, D-032, D-035 to D-041, D-044
  - **Out of scope:** challenges (DD-1.9 and Phase 2); side-by-side comparisons (DD-1.9); sharing answers (DD-1.16)
  - **Decisions needed:** none. The home screen shows total points and which birds are sharp or rusty, without a skill number. XP starts again at zero, as points (D-048)
  - **Verify:**
    - `npm run lint && npm run format:check && npm run typecheck && npm run content:validate && npm test && npm run e2e`
    - Demo: screenshots of the starting question, "I don't know", a partly right answer, a corrected spelling, the summary, and the home screen
  - **Done when:**
    - A browser test shows that a new player who picks the beginner answer gets easier questions than one who picks the expert answer
    - A browser test uses "I don't know", sees the bird's name, and gets the expected points
    - Tests show that a misspelled name counts, that "teal" makes the app ask which one, and that a suggestion appears only when the letters fit one bird
    - A test shows that points already earned stay the same when a card's difficulty changes
    - A test shows that answers saved in both older formats still count
    - The code for the old ratings is gone
  - **Plan:**
    - [x] **DD-1.15.1** Hunters' names for every species, and judging typed names by the bird the player meant (Commit: a4079b0)
    - [x] **DD-1.15.2** Rounds, questions, points, and the new answer format on the engine, with older answers still counting (Commit: 5d6ff5e)
    - [x] **DD-1.15.3** The screens: starting question, "I don't know", partly right answers, typed names, home, and summary (Commit: 5d6ff5e)
    - [x] **DD-1.15.4** First guesses written in steps, and the old ratings removed (Commit: 93d52f9)
    - [x] **DD-1.15.5** Browser tests, decisions, and documentation (Commit: 7c4889b)
  - **Notes:**
    - Tasks 2 and 3 share a commit, because the screens cannot show the old questions with the new game logic.
    - The new decisions are D-048 to D-052 (accepted).
    - The ten species of the development pack are few for this engine. In simulation, experts outgrew them after one round and average players after two, so players can practice anyway (D-049).
    - DD-1.8's time limit is gone from learning mode. DD-1.9 needs a timer again, and the old one is in the history before 5d6ff5e.
  - **Follow-ups:**
    - Have a knowledgeable person review the hunters' names in `content/taxa/`, together with the labels (DD-1.12).
    - Point players who have outgrown learning mode to the challenges (DD-1.9).

- [x] **DD-1.9** Teaching feedback and ID Challenge Mode (Branch: milestone/dd-1.9-id-challenge, PR: #14)
  - **Detail:** ready
  - **Goal:** Every miss in Learning Mode teaches the difference, and players who outgrow Learning Mode can take on the hardest identifications.
  - **Repos:** duckdeck
  - **Depends on:** DD-1.15
  - **Scope:**
    - After a miss in Learning Mode, the chosen and the right bird side by side, each with a photo and its field marks. When no other bird was chosen, the field marks of the right one
    - ID Challenge Mode (D-041, D-053), with choices for the birds (all, rare birds, or one look-alike group), how much to name, how to answer, and time limits for the answer and the photo
    - A badge for each look-alike group that the player can tell apart, and special streaks for hens, drakes in eclipse, and young birds (D-057)
    - A setting that hides badges and streaks (D-059)
    - Points by fair odds, with a total of their own
    - Birds missed in the challenge come up for review in Learning Mode
    - The home screen offers both modes, and players who have outgrown Learning Mode are pointed to the challenge
    - A version of the answer format that holds the mode, the limits, and the photo shown for comparison
  - **Constraints:** D-026, D-027, D-037, D-040, D-041, D-053. Challenges do not change skill or photo difficulty.
  - **Out of scope:** hunting and survey challenges (Phase 2); confusion-data-driven answer choices (Phase 3)
  - **Decisions needed:** none (D-053)
  - **Verify:**
    - `npm run lint && npm run format:check && npm run typecheck && npm run content:validate && npm test && npm run e2e`
  - **Done when:**
    - A browser test answers wrongly and sees both taxa compared
    - A Scaup challenge round draws only scaup and their look-alikes
    - A test shows that a challenge leaves the player's skill unchanged
    - A test shows that a bird missed in the challenge comes up in the next round of Learning Mode
    - A browser test plays a challenge with a flush and finds its points in a total of their own
    - Tests show that a badge needs every bird of its group, and when special streaks start and end
  - **Plan:**
    - [x] **DD-1.9.1** The engine: birds missed in a challenge are due for review, compared photos count as seen, and timers and flushes have a difficulty (Commit: 06633dc)
    - [x] **DD-1.9.2** Look-alike groups as content, and rounds for the challenge (Commit: d83a463)
    - [x] **DD-1.9.3** The new answer format, and points, streaks, and records per mode (Commit: 72ab439)
    - [x] **DD-1.9.4** The comparison after a miss (Commit: c1e089e)
    - [x] **DD-1.9.5** The screens: choosing a mode, setting up a challenge, timer and flush, and the summary (Commit: 71c4280)
    - [x] **DD-1.9.6** Browser tests, decisions, and documentation (Commit: 17f5ff5)
    - [x] **DD-1.9.7** Time menus, look-alike badges, special streaks, a setting that hides rewards, and comparisons in Learning Mode only (Commit: 6b3028f)
  - **Notes:**
    - The names, the points, and the review of missed birds are the maintainer's choices (D-053). The new decisions are D-054 to D-059 (accepted). The time menus, look-alike badges, special streaks, the setting that hides rewards, and no comparisons in challenges came from the maintainer's review.
    - Two older tests failed at random, and no longer do: one took close to its time limit, and one expected three choices where a round may offer four.
  - **Follow-ups:**
    - Have a knowledgeable person review the look-alike groups in `content/look-alike-groups.json`, together with the labels (DD-1.12).
    - Prefer photos whose difficulty is settled in challenges, and decide whether challenge answers may correct the difficulty of time limits (DD-1.16).

- [x] **DD-1.10** Install and offline play (Branch: milestone/dd-1.10-offline, PR: #15)
  - **Detail:** ready
  - **Goal:** DuckDeck installs to the home screen and plays fully offline with downloaded packs.
  - **Repos:** duckdeck
  - **Depends on:** DD-1.5
  - **Scope:**
    - A web app manifest and icons, so that phones can install DuckDeck
    - A service worker that keeps the app and the pack manifests on the device, and tells the player when a new version is ready
    - A button to install the app where the browser has one, and guidance for iPhone and iPad
    - A screen to download the photos of each pack by flyway, with sizes, progress, and a way to remove them
    - A request to the browser to keep the data (persistent storage)
    - Without a connection, rounds and challenges use only downloaded photos. An option does the same with a weak signal
  - **Constraints:** D-003, D-004, D-013, D-016, D-025. No image files in the repository, so the build draws the icons.
  - **Out of scope:** R2 hosting (DD-1.13)
  - **Decisions needed:** none
  - **Verify:**
    - `npm run lint && npm run format:check && npm run typecheck && npm run content:validate && npm test && npm run e2e`
    - Demo: screenshots of the install notice, the downloads, and the home screen without a connection
  - **Done when:**
    - A browser test downloads a pack, switches the browser offline, reloads, and plays a full round
    - A browser test shows that the browser accepts DuckDeck as an app that can be installed
    - Tests show that removing one flyway keeps the photos that another downloaded flyway needs
  - **Plan:**
    - [x] **DD-1.10.1** The size of every photo in its record, and what each flyway needs to download (Commit: 831f74a)
    - [x] **DD-1.10.2** Icons, the web app manifest, and the service worker (Commit: b589afd)
    - [x] **DD-1.10.3** Downloading and removing photos, and playing with them offline (Commit: 6c576f1)
    - [x] **DD-1.10.4** Installing the app, and moving to a new version (Commit: 6c576f1)
    - [x] **DD-1.10.5** Browser tests, decisions, and documentation (Commit: 7daf063)
  - **Notes:**
    - The new decisions are D-060 to D-062 (accepted). The icon is accepted for now.
    - The development pack takes 18.1 MB. All of its ten species live in every flyway, so its four downloads are the same photos. They differ once the full pack is there (DD-1.12).
    - Tasks 3 and 4 share a commit, because they share the home screen and the offline screen.
    - Moving to a new version was tried by hand with two builds. The browser tests cover downloading, reloading without a connection, and a full round.
  - **Follow-ups:**
    - Installing works on a real Android phone. Downloading failed there for photos that a round had already shown, which PR #16 fixes. The browser tests missed it, because they stand in for the photos' site and that turns off the browser's cache.
    - Downloading and playing in airplane mode work on the Android phone since PR #16. Nobody has tried an iPhone yet.
    - The build tool behind the service worker (`workbox-build` 7.4.1) uses a version of `glob` with a moderate security notice. It runs only during the build, on the project's own files. Update it when there is a fixed version.
    - Players on iPhones cannot move progress from the browser to the installed app. The answer file of DD-1.16 could become a way to do that.

- [x] **DD-1.11** Credits, about, and disclaimers (Branch: milestone/dd-1.11-credits-about, PR: #17)
  - **Detail:** ready
  - **Goal:** Every photo is credited and the app explains what it is and is not.
  - **Repos:** duckdeck
  - **Depends on:** DD-1.4
  - **Scope:**
    - A credits screen, made from the photo records of the installed packs: author, license, and original of every photo, by species, and the sources behind the flyway ranges
    - An about screen: what DuckDeck is and for whom, what it is not, its version, its code and license, and how to report a mistake
    - A notice that DuckDeck is for training only and that hunters must check their current regulations, also on the home screen
    - A privacy note: what stays on the device, what other servers see, and how to delete it
    - The licenses of the open-source software in the app, collected by the build
  - **Constraints:** D-005, D-009, D-010. The privacy note has to match what the app does.
  - **Out of scope:** regulation data (DD-2.3); a privacy policy for accounts (Phase 3)
  - **Decisions needed:** none
  - **Verify:**
    - `npm run lint && npm run format:check && npm run typecheck && npm run content:validate && npm test && npm run e2e`
    - Demo: screenshots of the home, about, and credits screens
  - **Done when:**
    - A test confirms that every photo in the installed packs appears on the credits screen with its license
    - A browser test opens the about and credits screens from the home screen, also without a connection
  - **Plan:**
    - [x] **DD-1.11.1** The credits screen (Commit: 13ea63f)
    - [x] **DD-1.11.2** The about screen, with the training notice, privacy, and software licenses (Commit: 33b2eb0, 13ea63f)
    - [x] **DD-1.11.3** Browser tests, decisions, and documentation (Commit: 106daba)
  - **Notes:**
    - The new decision is D-063 (accepted).
    - Tasks 1 and 2 share a commit, because both screens open from the home screen.
    - The built app did not include the licenses of its open-source software before.
  - **Follow-ups:**
    - Change the privacy note when photos move to DuckDeck's own storage (DD-1.13) and when testers share answers (DD-1.16).
    - Give players without a GitHub account a way to report mistakes before the public release (DD-1.13).

- [x] **DD-1.16** Shared answers from beta testers (Branch: milestone/dd-1.16-shared-answers, PR: #18)
  - **Detail:** ready
  - **Goal:** Beta testers' answers correct the difficulty of photos and questions before there is a server.
  - **Repos:** duckdeck
  - **Depends on:** DD-1.15
  - **Scope:**
    - A screen for testers: enter a tester code, read what the answer file holds, who gets it, and what for, and share the file through the phone's share menu, or save it where there is none
    - Tester codes: a command that makes random ones, and a check for typing mistakes. A tester counts as the same player after clearing the browser's data
    - A command that reads answer files, works out the difficulties, and writes them into the content files for the next pack build
    - The app uses the difficulties that come with a pack for rounds, skill, and points
    - A report of photos with suspected wrong labels
    - A way to hold photos back from the packs, so that some stay new to testers
  - **Constraints:** D-037, D-063. The app sends nothing by itself; the privacy note says what is in the file, who gets it, and what for. Answer files hold nothing that identifies a person, and are never committed to the repository.
  - **Out of scope:** accounts and automatic upload (Phase 3); reading an answer file back into the app
  - **Decisions needed:** none. The maintainer chose the phone's share menu for sending files, and codes only for people they invite (D-064).
  - **Verify:**
    - `npm run lint && npm run format:check && npm run typecheck && npm run content:validate && npm test && npm run e2e`
    - Demo: screenshots of the tester's screen, and the report from simulated answer files
  - **Done when:**
    - A test fits simulated answer files and brings photo difficulties closer to the true ones
    - A test shows that a repeat answer under the same tester code does not count twice
    - A browser test plays a round, enters a code, and saves an answer file that the command can read
    - A test shows that a pack with worked-out difficulties changes how the app rates a card
  - **Plan:**
    - [x] **DD-1.16.1** Tester codes and the answer file (Commit: 7fd4a67)
    - [x] **DD-1.16.2** Difficulties in packs, used throughout the app (Commit: a513a51)
    - [x] **DD-1.16.3** The commands that make codes and work out difficulties from answer files (Commit: 4ad54c8)
    - [x] **DD-1.16.4** The tester's screen and the privacy note (Commit: 712e8cb)
    - [x] **DD-1.16.5** Held-back photos, browser test, decisions, and documentation (Commit: a513a51, 8c36945)
  - **Notes:**
    - The new decisions are D-064 to D-066 (accepted).
    - `content/difficulty.json` is empty until testers send their first files, so difficulties are still the first guesses.
    - No photo is held back yet (D-066).
    - The maintainer shared a file from an Android phone after the merge, and the command read it.
  - **Follow-ups:**
    - Choose the photos to hold back (DD-1.12).
    - Players still cannot move their progress to another device. The answer file leaves out too much to be read back into the app.

- [x] **DD-1.12** Full Ducks & Coots pack content (Branch: milestone/dd-1.12-core-pack, PR: #20)
  - **Detail:** ready
  - **Goal:** The core pack has enough well-labeled, tagged photos to build rounds for beginners and experts alike.
  - **Depends on:** DD-1.3, DD-1.6, DD-1.16
  - **Scope:**
    - The label status `agreed`, with a command that reads from iNaturalist how many people agree on each photo, also for photos that are held back because of a doubt, and a check that keeps other photos out of release packs (D-067)
    - A target of about 15 photos per game taxon across poses, sexes, and distances, fewer where photos are scarce. Candidates come from iNaturalist first, then from Wikimedia Commons and the USFWS National Digital Library to fill gaps
    - Photos to hold back until the release (D-066)
    - The open follow-ups that asked for an expert, settled from cited publications instead: field marks, left-out rarities, sex, age, and plumage tags, eclipse plumage, hunters' names, and look-alike groups. What no publication settles is left out, or tagged `unknown`
    - A coverage report showing gaps, and a home screen that says where the labels come from
  - **Constraints:** D-067. No step waits for an expert.
  - **Out of scope:** other packs (Phase 2)
  - **Decisions needed:** none. The rule for labels is D-067.
  - **Done when:** the coverage report shows every core game taxon with easy, medium, and hard photos where enough agreed photos exist, and lists the gaps; every protected look-alike has at least a few photos; validation rejects a release pack with a photo that is neither `agreed` nor `verified`.
  - **Verify:**
    - `npm run lint && npm run format:check && npm run typecheck && npm run content:validate && npm test && npm run e2e`
    - Demo: the coverage report, and screenshots of a round and the home screen with the full pack
  - **Plan:**
    - [x] **DD-1.12.1** The label status `agreed`: the command that counts identifications, and the check on release packs (Commit: 31cfb69)
    - [x] **DD-1.12.2** Photos for the dabbling ducks and whistling-ducks (Commit: 31cfb69)
    - [x] **DD-1.12.3** Photos for the diving ducks, sea ducks, mergansers, Ruddy Duck, and American Coot (Commit: 31cfb69)
    - [x] **DD-1.12.4** Names, look-alikes, field marks, and eclipse plumage checked against publications that the content files cite (Commit: 7a6198a)
    - [x] **DD-1.12.5** The coverage report, and photos to hold back (Commit: 31cfb69, 99f6b51)
    - [x] **DD-1.12.6** The full pack on the site in place of the preview, with a note on where labels come from (Commit: 31cfb69, 9bcafa7)
    - [x] **DD-1.12.7** Decisions and documentation (Commit: 86001d8)
  - **Notes:**
    - The pack has 549 photos and 736 cards of all 39 species, and 104 more photos are held back for later checks. Another 25 photos of the preview are held back because too few people agree on them.
    - Every photo comes from iNaturalist. Wikimedia Commons and the USFWS library were not searched, because the build environment could not reach them.
    - The new decisions are D-068 to D-070 (accepted).
    - A second search of iNaturalist after the milestone, mostly for birds in flight, raised the pack to 858 photos and 1148 cards. Another 149 photos are held back until more people agree on them, and 104 for later checks. It led to D-071 (adults by the date in spring) and D-072 (zero moves to the average card of the larger pack).
    - Tasks 1 to 3 share a commit, because validation refuses photos without enough agreement.
    - The least covered birds are Spectacled Eider (6 photos) and Muscovy Duck (10). `npm run content:build -- ducks-and-coots` lists every gap.
    - Look-alike pairs from publications made some look-alike groups larger. The Scaup challenge now includes Redhead.
  - **Follow-ups:**
    - Add photos from the USFWS library and Wikimedia Commons in DD-1.13, once photos are resized and hosted for the site. The USFWS library has 168 public domain photos of these ducks, and about 20 fill gaps, such as hens of Spectacled Eider and Canvasback, broods, and a Northern Pintail drake in eclipse. Commons has Steller's Eiders in flight. Both need rules in `src/content/photos.ts`, and the app's privacy note names only iNaturalist's photo storage.
    - Four species can be mastered (D-035): Black-bellied Whistling-Duck, Gadwall, Northern Shoveler, and Common Eider. The number of species that lack three photos of a kind: 24 for drakes in eclipse, 22 for hens in flight, 17 for young birds, 12 for drakes in flight, 7 for hens on the water, and 4 for drakes on the water. The maintainer keeps the rule, and wants more photos first. Drakes in eclipse are the hardest to find, because few openly licensed photos say what they are.
    - No publication was found that settles the list of left-out rarities anew. It still rests on the sources for D-021.
    - A download takes 257 to 277 MB per flyway, up from 170 to 180 MB before the second search. DD-1.13 should make the photos smaller.

- [x] **DD-1.13** Photo hosting and first public release (Branch: milestone/dd-1.13-photo-hosting, PR: #22)
  - **Detail:** ready
  - **Goal:** Release packs are served from Cloudflare R2, and DuckDeck 1.0 is announced publicly.
  - **Depends on:** DD-1.10, DD-1.11, DD-1.12
  - **Scope:** R2 bucket and upload pipeline for resized images; release manifests pointing at R2 (D-004, D-016); pack versioning; release notes and a `v1.0.0` tag.
  - **Out of scope:** app store wrapping (D-003)
  - **Decisions needed:** none. The maintainer chose the license of the content data (D-073) and accepted how the photos are hosted (D-074).
  - **Verify:**
    - `npm run lint && npm run format:check && npm run typecheck && npm run content:validate && npm test && npm run e2e`
    - Before the merge: start the deploy workflow on the milestone's branch. It has to publish all photos and find that every one works.
    - After the merge: download a flyway on the live site and play a round in airplane mode
  - **Done when:** the live site plays offline using only R2-hosted photos, and the release is tagged.
  - **Plan:**
    - [x] **DD-1.13.1** A command that turns every pack photo into a smaller WebP file of up to 1024 pixels, using the browser that the tests already need (Commit: f4025de)
    - [x] **DD-1.13.2** Packs that point at the copies on our own address, with versions that change with the content, and a new privacy note. The app removes copies saved from iNaturalist. (Commit: ef04bf9)
    - [x] **DD-1.13.3** A command that uploads missing copies and checks every photo, run before each deployment (Commit: 11e6e9a)
    - [x] **DD-1.13.4** Browser tests: offline play contacts no other site, and copies come out the same on every computer (Commit: ef04bf9, 11e6e9a)
    - [x] **DD-1.13.5** Decisions and setup steps (Commit: dc85b80)
    - [x] **DD-1.13.6** Cloudflare account, domain, bucket, and keys (maintainer), and a trial of the upload before the merge (Commit: 084795a)
    - [x] **DD-1.13.7** An email address for reports of mistakes (D-075) (Commit: 35a0120)
    - [x] **DD-1.13.8** After the merge, and with the maintainer's go-ahead: release notes, and the `v1.0.0` tag and release
  - **Notes:**
    - The copies of all 858 photos take 57 MB. The originals took 304 MB in full size, and about 200 MB as the site used them.
    - The 104 photos that are held back for later checks (D-069) stay held back, because no testers' answers have come in yet.
    - The maintainer tested offline play on a phone and published `v1.0.0` on 2026-12-24.
    - In the first trial of the upload, 857 of 858 copies matched the record exactly. The other needed a color conversion, which processors round differently, so the check now allows a difference of 1% in size.
  - **Follow-ups:**
    - Done after the release: 20 public domain photos from the USFWS library, among them hen Spectacled Eiders and a Pintail drake in eclipse.
    - Most drakes in eclipse and some young birds are still missing. Wikimedia Commons has public domain agency photos too, but would need a source rule in `src/content/photos.ts`.

Acceptance criteria for Phase 1:

- The site installs to a phone home screen and plays full rounds offline after downloading packs
- Rounds with the Ducks & Coots pack suit beginners and experts alike
- Every photo is credited, and all checks pass in CI

---

## Phase 2: Hunter Packs and Modes

Goal: DuckDeck covers all huntable waterfowl plus optional marsh birds, and trains the decisions hunters make: whether to fire, and what is in the area.

- [x] **DD-2.1** Geese & Brant pack (Branch: milestone/dd-2.1-geese-brant-pack, PR: #24)
  - **Detail:** ready
  - **Goal:** Players can turn on a Geese & Brant pack that includes the subspecies that matter to hunters.
  - **Repos:** duckdeck
  - **Depends on:** DD-1.13
  - **Scope:**
    - Seven species (Canada, Cackling, Snow, Ross's, Greater White-fronted, Brant, Emperor) and five forms (Dusky Canada Goose, Aleutian and small Cackling Goose, Atlantic and Black Brant)
    - A second question about the form once the species is named, with points of its own (D-076)
    - Photos, credits, and agreed labels for all of them (D-067, D-077)
    - Turning packs on and off, and downloads per pack
  - **Out of scope:** regulation status, including the Dusky's closed season (DD-2.3); other forms
  - **Decisions needed:** none. The maintainer chose the species and forms, and the second question (D-076).
  - **Verify:**
    - `npm run lint && npm run format:check && npm run typecheck && npm run content:validate && npm test && npm run e2e`
    - Before the merge: start the deploy workflow on the milestone's branch, so that the new photos are uploaded and checked
    - Demo: screenshots of the settings, the home screen, and a card that asks for the form
  - **Done when:** the pack has easy, medium, and hard photos, and a player who names the species right gets its points even when the form is wrong.
  - **Plan:**
    - [x] **DD-2.1.1** Forms of a species in the content, the engine, both modes, and saved answers (Commit: 2dfd252)
    - [x] **DD-2.1.2** Taxa, names, look-alikes, and flyway abundance for the geese, each with its sources (Commit: 6a5eedd)
    - [x] **DD-2.1.3** Photos of every goose, with tags, credits, and agreed labels, and their smaller copies (Commit: 6a5eedd)
    - [x] **DD-2.1.4** A second pack in the app: the core pack for new players, the selected packs on the home screen, and downloads per pack (Commit: f0cefed)
    - [x] **DD-2.1.5** Decisions and documentation (Commit: a17d371)
  - **Notes:**
    - The pack has 291 photos and 341 cards. 101 photos ask for the form, among them 12 of the Dusky Canada Goose. The Fish and Wildlife Service's library has 24 of the photos, all public domain, and filled the gaps for the Dusky, the Black Brant, and the Emperor Goose.
    - The two packs together have 1,169 photos, which take 82 MB.
    - The average goose card is 0.9 steps easier than the average card of the core pack, because adult geese look alike all year. The zero of the scale is measured on the core pack alone, so it does not move (D-072).
    - Photos that passed the label rule on iNaturalist in North America, counted 2026-12-25 as sightings with an accepted license: Atlantic (Pale-bellied) Brant 59, Black Brant 22, small Cackling Goose (_minima_) 18, Richardson's Cackling Goose 16, Aleutian Cackling Goose 13, Emperor Goose 10, Dusky Canada Goose 9 (3 photographers), Lesser Canada Goose 7, Giant Canada Goose 5, Western Canada Goose 4, Greater Snow Goose 3, Taverner's Cackling Goose 2, Vancouver Canada Goose 0, Tule Goose 0.
    - The Dusky Canada Goose is the one form whose own season is closed: in the permit zones of Oregon and Washington, by the [2026 Pacific Flyway frameworks](https://www.fws.gov/sites/default/files/documents/2026-08/general-decision-frameworks-pacific-flyway-aug-2026.pdf). They define it by breast color and a bill length of 40 to 50 mm, which a photo cannot measure.
  - **Follow-ups:**
    - Ross's Goose has one photo of a young bird and two of adults in flight, and Cackling Goose has two of young birds. Mastering a species takes three of each kind, so these two cannot be mastered yet.
    - A simulated player who starts at "I know them well" outgrows Learning Mode at once with only the goose pack turned on, and is pointed to ID Challenge Mode. Harder photos would help: distant flocks and birds in poor light.
    - Six of the 12 Dusky photos show a red neck collar, which gives the bird away, because biologists in the Pacific Northwest put red collars only on Duskies. The app says so among the field marks. Photos of Duskies without a collar should replace some of them.
    - Richardson's Cackling Goose could become the next form, with 16 sightings that people agree on.

- [x] **DD-2.2** Swans & Cranes and Marsh Birds packs (Branch: milestone/dd-2.2-swan-crane-marsh-packs, PR: #25)
  - **Detail:** ready
  - **Goal:** Players can turn on the two optional packs, each with its protected look-alikes.
  - **Repos:** duckdeck
  - **Depends on:** DD-2.1
  - **Scope:**
    - Swans & Cranes: Tundra, Trumpeter, and Mute Swan; Sandhill and Whooping Crane; Great Blue Heron; American White Pelican (D-081)
    - Marsh Birds: Sora; Virginia, King, Clapper, Ridgway's, Yellow, and Black Rail; Common and Purple Gallinule; Wilson's Snipe; American Woodcock; Short-billed and Long-billed Dowitcher; Greater and Lesser Yellowlegs; Pectoral Sandpiper (D-081)
    - Photos, credits, and agreed labels for all of them (D-067), with rules for their age (D-080)
    - Mastery for birds that mostly stand or wade (D-079)
  - **Out of scope:** regulation status (DD-2.3); other shorebirds; loons, grebes, and cormorants (DD-2.6)
  - **Decisions needed:** none. The maintainer accepted D-079 to D-081, and gave loons, grebes, and cormorants a milestone of their own (DD-2.6).
  - **Verify:**
    - `npm run lint && npm run format:check && npm run typecheck && npm run content:validate && npm test && npm run e2e`
    - Before the merge: start the deploy workflow on the milestone's branch, so that the new photos are uploaded and checked
    - Demo: screenshots of the settings, the home screen, a rail, and a crane
  - **Done when:** both packs have easy, medium, and hard photos and include Trumpeter Swan, Whooping Crane, Black Rail, and Ridgway's Rail.
  - **Plan:**
    - [x] **DD-2.2.1** Taxa, names, look-alikes, and flyway abundance for both packs, each with its sources (Commit: b03acf6)
    - [x] **DD-2.2.2** Rules for the age and plumage tags of these birds, and for how common they are (Commit: 283d8ba)
    - [x] **DD-2.2.3** Photos for the Swans & Cranes pack, with tags, credits, agreed labels, and smaller copies (Commit: 283d8ba)
    - [x] **DD-2.2.4** The same for the Marsh Birds pack (Commit: 283d8ba)
    - [x] **DD-2.2.5** Both packs in the app: settings, home screen, look-alike groups, and downloads (Commits: 83e9fbb, bf9e39a)
    - [x] **DD-2.2.6** Tests, documentation, and a demo (Commit: 941b7b6)
    - [x] **DD-2.2.7** Greater and Lesser Yellowlegs and Pectoral Sandpiper, which the maintainer added (Commit: 34a22d4)
  - **Notes:**
    - Swans & Cranes has 267 photos and 307 cards (19 MB), and Marsh Birds has 555 photos and 633 cards (52 MB). 39 of the photos are public domain, from the Fish and Wildlife Service. All four packs together have 1,991 photos, which take 152 MB.
    - The average card is easier than the average card of the core pack, by 0.6 steps in Swans & Cranes and 0.5 steps in Marsh Birds. The zero of the scale is measured on the core pack alone, so it does not move (D-072).
    - Names from every pack are recognized when typed. "Marsh Hen" fits three rails and "Mud Hen" fits the American Coot and the Common Gallinule, so the app asks which one.
  - **Follow-ups:**
    - The Black Rail has 10 photos, 7 of them of birds in the hand, and the Yellow Rail has 15. Hardly any others have an accepted license.
    - Six species can be mastered: Trumpeter Swan, Sandhill Crane, Whooping Crane, Great Blue Heron, Short-billed Dowitcher, and Lesser Yellowlegs. The Tundra Swan needs one more photo of a young bird, the Mute Swan one more of an adult in flight, the Virginia Rail one more in flight, the Purple Gallinule one more in flight, and the Pectoral Sandpiper one more in flight. The Greater Yellowlegs has no photo in flight that shows an adult for certain. Most other rails lack photos in flight altogether.
    - Many photos of rails, snipe, woodcock, and yellowlegs have no known age, so they count toward no kind in the field journal.

- [x] **DD-2.3** Bag limits and state regulation data (Branch: milestone/dd-2.3-bag-limits, PR: #26)
  - **Detail:** ready
  - **Goal:** Players can pick a state, or enter their own limits, and confirm the bag limits for a hunt.
  - **Repos:** duckdeck
  - **Depends on:** DD-1.13
  - **Scope:**
    - An editable table of bag limits that the player confirms before hunting (D-043): the daily total, limits per species, and limits on hens
    - Stored limits for Maine, Arkansas, Texas, Louisiana, California, and Minnesota, for the birds of all four packs
    - Regulation status per taxon × state × season with official source links (D-009), and the birds that no state opens
    - A yearly update procedure
  - **Out of scope:** hunting zones and season dates; early and other special seasons; judging a shot against the table (DD-2.4)
  - **Decisions needed:** none. The maintainer decided who checks the limits (D-082), and which birds and limits are stored (D-083). Every state publishes its own limits, and the U.S. Fish and Wildlife Service publishes the federal ones for all four flyways each August.
  - **Verify:**
    - `npm run lint && npm run format:check && npm run typecheck && npm run content:validate && npm test && npm run e2e`
    - Demo: screenshots of the table for Maine, a changed limit, the confirmation, and a state without stored limits
  - **Done when:** validation rejects any stored limit or status without a source link; a browser test changes a limit and confirms the table; a state without stored limits can be used; the disclaimer appears with the table.
  - **Plan:**
    - [x] **DD-2.3.1** The format of the regulation files, and the checks on them: a source for every entry, official sites only, and every bird of the packs covered (Commit: 0a0ef17)
    - [x] **DD-2.3.2** Limits and closed birds of the six states for 2026–27, and the birds that no state opens (Commit: 0a0ef17)
    - [x] **DD-2.3.3** The table in the game: filled in from a state, empty for the others, changed, confirmed, and saved on the device (Commit: ac59fd0)
    - [x] **DD-2.3.4** The screen for the table, with its sources and the disclaimer (Commit: ac59fd0)
    - [x] **DD-2.3.5** Browser tests, the yearly update procedure, decisions, and documentation (Commits: ac59fd0, ecf527d)
  - **Notes:**
    - Players open the table from the settings. It says that Hunt Challenge Mode, which will use it, is still being built.
    - The federal memorandum for 2026–27 confirms all of Maine's duck, coot, and goose limits. The limits of the other five states were compared with their own publications and with the federal limits for their flyway.
    - Maine's own page and the federal table disagree on rails: the table shows no season for Sora and Virginia Rail, though a footnote gives their limit. The stored limit follows Maine.
  - **Follow-ups:**
    - DD-2.4: judge each shot against the table, and link to it from the start of a hunt. A hunt must refuse a table that is not confirmed.
    - Add the other 43 states, those with the most hunters first.

- [x] **DD-2.6** Loons, grebes, and cormorants pack (Branch: milestone/dd-2.6-loons-grebes-cormorants, PR: #27)
  - **Detail:** ready
  - **Goal:** Players learn the waterbirds that hunters mistake for ducks and geese, before Hunt Challenge Mode uses them.
  - **Repos:** duckdeck
  - **Depends on:** DD-2.2
  - **Scope:**
    - An optional pack, Loons, Grebes & Cormorants, with the birds that are regular in the flyways (D-021): Common, Red-throated, Pacific, and Yellow-billed Loon; Pied-billed, Horned, Eared, Red-necked, Western, Clark's, and Least Grebe; Double-crested, Neotropic, Great, Brandt's, Pelagic, and Red-faced Cormorant; the Anhinga; and the Common Murre, Razorbill, Black Guillemot, and Pigeon Guillemot of the coasts
    - Photos, credits, and agreed labels for all of them (D-067), with rules for their age
    - The ducks and geese that they are taken for, as look-alikes on both sides
    - Their place in the federal list of birds that no state may open, because every bird of a pack needs a status (DD-2.3)
  - **Out of scope:** other seabirds, such as puffins and the Thick-billed Murre; the Arctic Loon, which reaches only western Alaska
  - **Decisions needed:** none; D-085 to D-088 are accepted
  - **Verify:**
    - `npm run lint && npm run format:check && npm run typecheck && npm run content:validate && npm test && npm run e2e`
    - Before the merge: start the deploy workflow on the milestone's branch, so that the new photos are uploaded and checked
    - Demo: screenshots of the settings, the home screen, a loon, a grebe, a cormorant, and a guillemot
  - **Done when:** players can turn on the pack, and it has easy, medium, and hard photos of every bird.
  - **Plan:**
    - [x] **DD-2.6.1** Taxa, names, look-alikes, flyway abundance, and protected status, each with its sources (Commit: 95b29c5)
    - [x] **DD-2.6.2** Rules for the age and plumage tags of these birds, and for the kinds of photos that count toward mastery (Commits: d286f6d, 3181252)
    - [x] **DD-2.6.3** Photos with tags, credits, agreed labels, and smaller copies (Commit: 95b29c5)
    - [x] **DD-2.6.4** The pack in the app: settings, home screen, look-alike groups, and downloads (Commit: 9db0183)
    - [x] **DD-2.6.5** Tests, documentation, and a demo (Commits: 9db0183, 3181252)
    - [x] **DD-2.6.6** Common Murre, Razorbill, Black Guillemot, and Pigeon Guillemot, with photos, sources, and rules (Commits: f1e8013, be3bf97)
  - **Notes:**
    - The pack has 800 photos and 836 cards (51 MB), with 20 to 49 photos of each bird. 15 of the photos are public domain, from the Fish and Wildlife Service's library. All five packs together have 2,791 photos, which take 203 MB.
    - The average card is about 0.1 steps harder than the average card of the core pack, because winter loons, small grebes, and cormorants are hard to tell apart. The zero of the scale is measured on the core pack alone, so it does not move (D-072).
    - About 270 more photos were tagged, but too few people agree on their names on iNaturalist (D-067). They can be added when more people do.
  - **Follow-ups:**
    - Only the Common Loon and the Great Cormorant can be mastered. The Red-throated Loon and the Double-crested Cormorant each need one more photo of an adult in flight, and so does the Black Guillemot. There is no photo in flight of the Pied-billed, Eared, Red-necked, Western, Clark's, and Least Grebes, because hardly any have an accepted license.
    - Photos of young birds are missing for the Pacific Loon, Western and Clark's Grebes, Red-faced Cormorant, Common Murre, Razorbill, and Pigeon Guillemot.
    - Not every bird has easy, medium, and hard photos. Sixteen have no easy ones, because they are easily taken for another bird at any distance, and Clark's Grebe has no hard ones.

- [-] **DD-2.4** Hunt Challenge Mode
  - **Detail:** ready
  - **Goal:** Players fill a legal bag in the fewest cards.
  - **Repos:** duckdeck
  - **Depends on:** DD-2.3
  - **Scope:**
    - A hunt (`DESIGN.md` §2.4): the player fires or holds on each bird. Every shot is judged against the confirmed table of bag limits and the birds already in the bag. A hunt refuses a table that is not confirmed.
    - The options: which birds to hunt, whether the bag count is shown, whether and how to name each bird after the shot, how long the photo shows, how long there is to decide, how many cards there are, strict hunts, and the cost of a bad shot
    - The score of D-042 for the hunt, the session, and a lifetime
    - Hunts are saved on the device, so that seen photos and missed birds count as in ID Challenge Mode (D-037, D-053)
  - **Out of scope:** badges and streaks of its own for this mode; photos of several birds with a marked target; hunting zones and season dates
  - **Decisions needed:** what a bird earns when the shot is legal but the name is wrong (recommended: half of its points); whether lifetime points can fall, and how far (recommended: yes, but never below zero); how many birds are not legal (recommended: about 3 in 10); whether a larger limit makes a perfect hunt worth more (recommended: no); which birds fill the bag when a state has a limit for each kind (recommended: the player chooses, starting with ducks)
  - **Verify:**
    - `npm run lint && npm run format:check && npm run typecheck && npm run content:validate && npm test && npm run e2e`
    - Demo: screenshots of the setup, a bird, a good shot, a bad shot, and the result of a hunt
  - **Done when:** a browser test plays a hunt to a full bag; tests show the scores in D-042, and that firing at every bird scores clearly below zero.
  - **Plan:**
    - [ ] **DD-2.4.1** The judge: whether a bird is legal, given the table and the bag, and why not
    - [ ] **DD-2.4.2** The hunt: drawing birds, the bag, the end of a hunt, and the score, with simulated players
    - [ ] **DD-2.4.3** Saved hunts: a new format of the answer log, and totals for the session and a lifetime
    - [ ] **DD-2.4.4** The screens: setup, hunt, and result, and the way there from the home screen and the bag limits
    - [ ] **DD-2.4.5** Browser tests, documentation, decisions, and a demo

- [ ] **DD-2.5** Survey Challenge Mode
  - **Detail:** sketch
  - **Goal:** Players watch several photos and report what was there.
  - **Depends on:** DD-1.15
  - **Decisions needed:** its options and how it awards points
  - **Done when:** a browser test plays a survey, files a report on species, sexes, and numbers, and gets a score.

Acceptance criteria for Phase 2:

- All five packs are playable, and the hunting challenge works with the first six states' limits and with limits the player enters

---

## Phase 3: Shared Results

Goal: players can sync their results, and card difficulty is calibrated from everyone's play.

- [ ] **DD-3.1** Results service and accounts
  - **Detail:** sketch
  - **Goal:** A hosted service accepts attempt logs from signed-in players.
  - **Constraints:** D-063. Nothing is uploaded, including answers already saved, until the player has read the new privacy note and agreed. Players who do not agree can go on playing as before.
  - **Decisions needed:** hosting provider and cost limits; sign-in method; privacy policy
  - **Done when:** a player can sign in and upload their existing on-device attempt log; a test shows that nothing is uploaded before the player agrees.

- [ ] **DD-3.2** Shared calibration and confusion-driven answer choices
  - **Detail:** sketch
  - **Goal:** Photo difficulty and wrong answer choices come from all players' results, without answer files.
  - **Depends on:** DD-3.1
  - **Done when:** a card most players miss rises in difficulty after recalculation, and suspected mislabels are flagged for review (`DESIGN.md` §4.4).

- [ ] **DD-3.3** Daily challenge and leaderboards
  - **Detail:** sketch
  - **Goal:** Everyone can play the same daily round and compare scores.
  - **Depends on:** DD-3.1
  - **Done when:** two accounts receive the same daily round and appear on the leaderboard.

---

## Phase 4: Community Cards

Goal: players can contribute new cards safely.

- [ ] **DD-4.1** Card submissions with license grants
  - **Detail:** sketch
  - **Goal:** Signed-in players can upload photos under CC0 or CC BY.
  - **Done when:** uploads without a license grant are rejected.

- [ ] **DD-4.2** Identification review and provisional cards
  - **Detail:** sketch
  - **Goal:** Submitted cards are reviewed, then played as provisional until calibrated.
  - **Depends on:** DD-4.1
  - **Scope:** A review mode with packs of photos that need review. Reviewers answer the full question about each photo (species, sex, age, and eclipse plumage) and can say that a part cannot be told. The app does not show a right answer. The answers are counted like a poll, and photos with a clear result get their label.
  - **Decisions needed:** what counts as a clear result, without an expert to confirm it (D-067); how much each player's identification counts. points could set the weight, alone or together with the player's skill and mastered species, which say more about how well a player knows the bird (D-035, D-038)
  - **Notes:** A small version for beta testers can come before Phase 3 if the beta test pulls many photos, or mostly those of birds with few photos (D-067).
  - **Done when:** a submitted card passes review, appears as provisional, and loses that status after enough answers.

---

## Notes For Future Implementers

- Photos are never committed to the repository; packs reference images by URL (D-016).
- No milestone may depend on a waterfowl expert. Older follow-ups that ask for one are settled in DD-1.12 from publications (D-067).
- Regulation content is training material only and must always carry the disclaimer (D-009).
- Never rate cards by hand to "fix" difficulty; fix tags, first guesses, or the engine (D-006, D-037).
- Milestones are listed in the order to build them. DD-1.14 to DD-1.16 and DD-2.6 came later, so their numbers do not follow that order.
- Taxon IDs never change once published (D-014).
- The attempt-log format is the Phase 3 upload format; change it only with a migration.
