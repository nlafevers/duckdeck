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
    - The rules for questions and rounds are in D-034 (proposed), and the reward rules in D-035.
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

- [ ] **DD-1.9** Teaching feedback and look-alike challenges
  - **Detail:** sketch
  - **Goal:** Every miss teaches the difference, and players can drill one confusion group.
  - **Depends on:** DD-1.8
  - **Scope:** Side-by-side comparison of the chosen and correct taxa with field-mark notes; look-alike challenge rounds built from look-alike lists; miss logging in the "answered X when the answer was Y" format.
  - **Out of scope:** confusion-data-driven answer choices (Phase 3)
  - **Decisions needed:** none yet
  - **Done when:** a browser test answers wrongly and sees both taxa compared; a Scaup challenge round draws only scaup and their look-alikes.

- [ ] **DD-1.10** Install and offline play
  - **Detail:** sketch
  - **Goal:** DuckDeck installs to the home screen and plays fully offline with downloaded packs.
  - **Depends on:** DD-1.5
  - **Scope:** Web app manifest and icons; service worker caching the app; install prompt and guidance for iPhone; per-flyway pack downloads with sizes shown; a persistent-storage request.
  - **Out of scope:** R2 hosting (DD-1.13)
  - **Decisions needed:** none yet
  - **Done when:** a browser test downloads a pack, switches the browser offline, reloads, and plays a full round.

- [ ] **DD-1.11** Credits, about, and disclaimers
  - **Detail:** sketch
  - **Goal:** Every photo is credited and the app explains what it is and is not.
  - **Depends on:** DD-1.4
  - **Scope:** Credits screen generated from photo records; about screen; regulation disclaimer; privacy note (Phase 1 data never leaves the device).
  - **Out of scope:** none
  - **Decisions needed:** none yet
  - **Done when:** a test confirms every photo in the installed packs appears on the credits screen with its license.

- [ ] **DD-1.12** Full Ducks & Coots pack content
  - **Detail:** sketch
  - **Goal:** The core pack has enough verified, tagged photos to build rounds for every rating.
  - **Depends on:** DD-1.3, DD-1.6
  - **Scope:** Candidates from Wikimedia Commons and the USFWS National Digital Library in addition to iNaturalist; a target of about 15 photos per game taxon across poses, sexes, and distances (fewer where photos are scarce); label verification; a coverage report showing gaps.
  - **Out of scope:** other packs (Phase 2)
  - **Decisions needed:** who reviews labels on the hardest cards (e.g. a biologist or experienced guide)?
  - **Done when:** the coverage report shows every core game taxon with easy, medium, and hard photos, and every protected look-alike with at least a few photos; all hard-card labels are `verified`.

- [ ] **DD-1.13** Photo hosting and first public release
  - **Detail:** sketch
  - **Goal:** Release packs are served from Cloudflare R2, and DuckDeck 1.0 is announced publicly.
  - **Depends on:** DD-1.10, DD-1.11, DD-1.12
  - **Scope:** R2 bucket and upload pipeline for resized images; release manifests pointing at R2 (D-004, D-016); pack versioning; release notes and a `v1.0.0` tag.
  - **Out of scope:** app store wrapping (D-003)
  - **Decisions needed:**
    - Create the Cloudflare account (free tier) — maintainer action
    - Use a custom domain? If so, which one (`duckdeck.app` is likely taken)?
    - License for DuckDeck's own content data (taxa, field-mark notes, difficulty data): keep GPL-3.0, or use a content license such as CC BY 4.0?
  - **Done when:** the live site plays offline using only R2-hosted photos, and the release is tagged.

Acceptance criteria for Phase 1:

- The site installs to a phone home screen and plays full rounds offline after downloading packs
- Rounds with the Ducks & Coots pack match the rating of beginners and experts alike
- Every photo is credited, and all checks pass in CI

---

## Phase 2: Hunter Packs and Modes

Goal: DuckDeck covers all huntable waterfowl plus optional marsh birds, and trains the decisions hunters make: hen or drake, and shoot or don't shoot.

- [ ] **DD-2.1** Geese & Brant pack
  - **Detail:** sketch
  - **Goal:** Players can turn on a Geese & Brant pack that includes regulation-relevant subspecies.
  - **Depends on:** DD-1.13
  - **Scope:** Taxa (including Dusky Canada Goose and the Cackling and Brant forms), photos, and partial credit for a correct parent species.
  - **Decisions needed:** which subspecies and populations to include
  - **Done when:** the pack has easy, medium, and hard photos, and a subspecies card gives partial credit for the parent species.

- [ ] **DD-2.2** Swans & Cranes and Marsh Birds packs
  - **Detail:** sketch
  - **Goal:** Players can turn on the two optional packs, each with its protected look-alikes.
  - **Depends on:** DD-2.1
  - **Decisions needed:** add a non-game waterbird pack (loons, grebes, cormorants) as look-alikes?
  - **Done when:** both packs have easy, medium, and hard photos and include Trumpeter Swan, Whooping Crane, Black Rail, and Ridgway's Rail.

- [ ] **DD-2.3** State regulation data and home state
  - **Detail:** sketch
  - **Goal:** Players can set a home state, and the app knows each taxon's broad status there this season.
  - **Depends on:** DD-2.1
  - **Scope:** Regulation status per taxon × state × season with official source links (D-009); a yearly update procedure; home-state setting.
  - **Decisions needed:** which states to cover first
  - **Done when:** validation rejects any status entry without a source link, and the app shows each covered state's statuses with the disclaimer.

- [ ] **DD-2.4** Hen or Drake, Shoot / Don't Shoot, and Flush modes
  - **Detail:** sketch
  - **Goal:** Three hunter-focused modes are playable.
  - **Depends on:** DD-2.3
  - **Done when:** each mode plays a full round in browser tests; Shoot / Don't Shoot uses the home state's statuses and shows the disclaimer.

Acceptance criteria for Phase 2:

- All four packs are playable, and the hunter modes work with at least one state's regulation data

---

## Phase 3: Shared Results

Goal: players can sync their results, and card difficulty is calibrated from everyone's play.

- [ ] **DD-3.1** Results service and accounts
  - **Detail:** sketch
  - **Goal:** A hosted service accepts attempt logs from signed-in players.
  - **Decisions needed:** hosting provider and cost limits; sign-in method; privacy policy
  - **Done when:** a player can sign in and upload their existing on-device attempt log.

- [ ] **DD-3.2** Shared calibration and confusion-driven answer choices
  - **Detail:** sketch
  - **Goal:** Card ratings and wrong answer choices come from all players' results.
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
  - **Scope:** A review mode with packs of photos that need review. Reviewers answer the full question about each photo (species, sex, age, and eclipse plumage; D-034) and can say that a part cannot be told. The app does not show a right answer. The answers are counted like a poll, and photos with a clear result get their label.
  - **Decisions needed:** what counts as a clear result, and whether an expert confirms it; how much each player's identification counts. XP could set the weight, alone or together with the player's rating and mastered species, which say more about how well a player knows the bird (D-035)
  - **Done when:** a submitted card passes review, appears as provisional, and loses that status after enough answers.

---

## Notes For Future Implementers

- Photos are never committed to the repository; packs reference images by URL (D-016).
- Regulation content is training material only and must always carry the disclaimer (D-009).
- Never rate cards by hand to "fix" difficulty; fix tags, baselines, or the formula (D-006, D-015).
- Taxon IDs never change once published (D-014).
- The attempt-log format is the Phase 3 upload format; change it only with a migration.
