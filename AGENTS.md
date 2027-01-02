# DuckDeck — Agent and Contributor Guide

DuckDeck is a game for practicing waterfowl identification, built for hunters, birders, and surveyors. Players work through flash-card rounds of real photos, with rounds built around each player's skill, and filters for North American flyways and species packs. It ships as an installable web app (PWA) that works offline.

This file is the single source of project conventions for both people and AI agents. `CLAUDE.md` imports it; do not duplicate its content elsewhere.

## Project Documents

|      File      | Purpose                                                                     |
| :------------: | :-------------------------------------------------------------------------- |
|  `AGENTS.md`   | Conventions, workflow, and rules (this file)                                |
|  `DESIGN.md`   | What DuckDeck is and why: game design, content model, architecture          |
| `DECISIONS.md` | Numbered decision records (`D-001`, ...). Settled choices to respect.       |
|  `ROADMAP.md`  | Phases and milestones (`DD-<phase>.<milestone>`), with progress annotations |

If a document does not exist yet, it has not been written. Do not invent its contents.

## Workflow Skills

Planning, implementation, and commit workflows use skills that live in the [`nlafevers/agents`](https://github.com/nlafevers/agents) repository, under `.agents/skills/`:

|          Skill           | Use for                                                           |
| :----------------------: | :---------------------------------------------------------------- |
|     `roadmap-writer`     | Writing or revising `ROADMAP.md`, `DESIGN.md`, and `DECISIONS.md` |
|  `roadmap-implementer`   | Delivering the next milestone from `ROADMAP.md`                   |
| `conventional-committer` | Every commit and pull request                                     |

- Use the skills from that repository. Do not copy them into this repository.
- If your environment has not loaded them as skills, read `.agents/skills/<name>/SKILL.md` and its `references/` directly from a checkout of `nlafevers/agents`. For cloud sessions, attach both repositories.
- If you cannot reach `nlafevers/agents`, say so and follow the rules in this file. Do not reconstruct the skills from memory.

Typical prompts:

```text
Use roadmap-writer to add a milestone for <goal> to @ROADMAP.md.
Use roadmap-implementer on @ROADMAP.md — implement the next milestone.
```

## Git Rules

- Single repository. The default branch is `main`.
- Never commit directly to `main`. Work on a branch per milestone, named `milestone/dd-<phase>.<milestone>-<slug>` (e.g. `milestone/dd-1.2-flyway-filters`). Use `fix/<slug>` or `docs/<slug>` for work outside a milestone.
- Every change reaches `main` through a reviewed pull request. Do not merge without the maintainer's approval.
- Pull requests are merged with a merge commit, never squashed or rebased, so the commit hashes recorded in `ROADMAP.md` stay in `main`'s history (D-020).
- Commits and pull requests follow the `conventional-committer` skill: `type(scope): subject`, imperative mood, at most 72 characters, no trailing period.
- **Commit identity.** Every commit's author and committer is the maintainer: `nlafevers <92284173+nlafevers@users.noreply.github.com>`. Before committing, check `git config user.name` and `git config user.email`. If either is unset or names an AI agent, model, tool, or bot, set this repository's local identity:

  ```bash
  git config user.name "nlafevers"
  git config user.email "92284173+nlafevers@users.noreply.github.com"
  ```

  Verify with `git log -1 --format="%an <%ae> | %cn <%ce>"` after each commit.

- **No AI attribution.** Commit messages, pull request titles, pull request descriptions, and branch names never mention or link to AI agents, models, coding tools, or agent sessions. No agent `Co-authored-by` trailers, no "Generated with" footers, no session URLs.
- Never commit secrets, API keys, or credentials.
- Never commit photos to this repository (see **Content Rules**).
- Never commit or print a player's answers, not even without a name. The repository, pull requests, and workflow logs are public, so only totals over at least five players may appear there (D-099). The number of players or accounts says nothing about answers, so it may appear however small it is (D-112).

## Commands

Requires Node.js 22 or later (CI uses the current LTS release).

```bash
npm ci                 # install dependencies from the lockfile
npm run dev            # development server at http://localhost:5173/duckdeck/
npm run build          # production build into dist/
npm run preview        # serve the production build at http://localhost:4173/duckdeck/
npm run lint           # ESLint
npm run format         # Prettier, rewriting files
npm run format:check   # Prettier, check only (CI)
npm run typecheck      # TypeScript type check
npm test               # unit tests (Vitest)
npm run e2e            # browser tests (Playwright) against the production build
npm run content:validate   # check content files: schemas and references
npm run content:report     # taxa per pack, group, and flyway
npm run content:candidates -- <taxon ID>...   # find openly licensed photos on iNaturalist, `--commons` for Wikimedia Commons, `--norway` for Artsobservasjoner, or `--shared` for those from players
npm run content:sizes  # look up the file size of newly accepted photos
npm run content:labels # count again how many people agree on each photo's species
npm run content:build -- <pack ID>            # build and validate a pack manifest
npm run content:photos # make smaller copies of new pack photos
npm run content:publish    # upload missing copies and check them all (the deploy workflow runs this)
npm run results:fit -- <report file>          # work out difficulties and look-alikes from all accounts (a monthly workflow runs this)
npm run results:photos -- <report file>       # list the photos that players shared (the same workflow runs this)
npm run results:usage  # count the accounts in use (the same workflow runs this)
npm run packages:update -- <report file>      # update packages within their ranges, and report what was left out (a monthly workflow runs this)
npm run service:test    # the results service on this computer, with a test database, at http://localhost:8787
npm run service:deploy     # publish the results service (the deploy workflow runs this)
npm run engine:report  # how the game engine handles simulated players
```

Run `npm run lint && npm run format:check && npm run typecheck && npm run content:validate && npm test && npm run e2e` before every commit that changes code or content. CI runs the same checks on every pull request.

Browser tests need a Chromium build matching `@playwright/test` (pinned to an exact version). Install it with `npx playwright install chromium` if it is missing.

## Package Updates

- A workflow opens a pull request with package updates on the first day of each month (D-114, D-115). It changes only `package-lock.json`.
- The pull request lists what it leaves out. Update new major versions and GitHub Actions by hand, on a branch of their own.
- When a package has to wait, add it with the reason to `scripts/packages/held-back.ts`. Take it out once it can be updated.
- Update `@playwright/test` together with the browser (see **Commands**).

## Where Code Goes

Everything about one feature is in one directory, named after the feature: its screens, rules, texts, saved settings, and unit tests. To find the code of Hunt Challenge Mode, open `src/hunt/`. New code goes to the feature that it is about. A feature may import from another one, but what most modes need belongs in a shared directory.

| Directory                                         | Holds                                                                                           |
| :------------------------------------------------ | :---------------------------------------------------------------------------------------------- |
| `src/learning/`, `challenge/`, `hunt/`, `survey/` | One mode each                                                                                   |
| `src/daily/`                                      | The daily challenge and its leaderboard                                                         |
| `src/progress/`                                   | What a player has reached: journal, mastery, badges, streaks, and points                        |
| `src/bag-limits/`, `settings/`, `offline/`        | Bag limits, settings, and playing and installing without a connection                           |
| `src/account/`, `review/`, `sharing/`             | Accounts, "Help name photos", and photos from players                                           |
| `src/home/`, `about/`                             | The home screen, and the screens about the app, credits, and privacy                            |
| `src/rounds/`                                     | Shared: the screens of a round, in Learning Mode, ID Challenge Mode, and the daily challenge    |
| `src/game/`                                       | Shared: cards, questions, answers, names, and the deck that every mode draws from               |
| `src/ui/`                                         | Shared: plain controls that know nothing about birds                                            |
| `src/storage/`                                    | Shared: the database on the device, and how a single value is saved                             |
| `src/engine/`                                     | The game engine (`DESIGN.md` §4) and the simulated players that test it                         |
| `src/content/`, `packs/`                          | What content files must look like, and the packs and data that the app loads                    |
| `src/service-worker/`                             | What runs in the background, so that the app works offline                                      |
| `scripts/`                                        | The commands of `package.json`, one directory per job. Files that end in `-cli.ts` are commands |
| `service/`                                        | The results service: its code, database changes, and tests (`service/README.md`)                |
| `src/test/`                                       | The setup of the unit tests                                                                     |
| `tests/e2e/`                                      | Browser tests, one file per feature. `play.ts` and `device.ts` help them                        |

- `src/App.tsx` connects the features: it holds what they share and decides which screen shows.
- The app never imports from `scripts/`, `service/`, or `tests/`. These may import from `src/`, so a rule that two of them need is in `src/`.
- Two files in a directory must not differ only in case or ending, such as `Comparison.tsx` and `comparison.ts`, because Windows and macOS mix them up.
- Export only what another file needs, and remove code once nothing uses it.

## Player Data

- Accounts hold no name, email address, age, or text that a player typed, and the app never asks for them (D-095). Do not add a field, log, or outside service that changes this without the maintainer's approval.
- When what the service keeps or what it is used for changes, change the privacy note (`AccountPrivacy.tsx`, `PrivacyScreen.tsx`) and raise `privacyVersion` in `src/account/protocol.ts`, so that players are asked again.
- Changes to the database go into a new file in `service/migrations/`. Never edit one that is on `main`.

## Content Rules

DuckDeck is public, so every piece of content must be legally redistributable and accurate.

### Photos

- Accept only images that are **public domain**, **CC0**, or **CC BY**. Do not use CC BY-SA, NC (non-commercial), or ND (no-derivatives) images, or anything with unclear terms.
- Players share their photos through iNaturalist, never by uploading them to DuckDeck (D-105).
- Approved sources: iNaturalist (filtered to CC0 and CC BY), the U.S. Fish and Wildlife Service National Digital Library (check each image), Wikimedia Commons (public domain, CC0, and CC BY only), Norway's Artsobservasjoner through GBIF (CC BY 4.0 on the photo itself, D-117), and photos by the staff of U.S. federal agencies whose page says so (D-118). `content/photo-sources.md` lists the sources that were refused.
- Never use Macaulay Library, eBird, Audubon, or other "all rights reserved" sources.
- Every photo record must include its source URL, author, license, and attribution text. The app's credits screen is generated from these records.
- Accepted photos are listed in `content/curation/`. The steps for finding, tagging, and accepting photos are in `content/README.md`.
- Photos are stored outside this repository (object storage) and referenced from versioned content packs.

### Species and Regulation Data

- Content files and the rules for adding taxa and setting abundance are described in `content/README.md`.
- Species identity must come from a reliable source (e.g. an iNaturalist "research grade" observation, or an agency or expert label). Flag uncertain labels for review rather than guessing.
- Regulation status (huntable, restricted, closed or protected) is stored per species, state, and hunting season, with a link to the official source for each entry.
- The app presents regulation information as training material only and always tells players to check their state's current regulations.

## Stop Conditions

In addition to the `roadmap-implementer` defaults, stop and ask the maintainer before:

- Adding a photo source or changing the accepted license list
- Adding or changing regulation or protected-species data without an official source link
- Changing the project license or the license of content packs
- Making anything public: deploying to the production site or publishing a release or content pack

## Code Style

- **Stack:** TypeScript, React, and Vite (D-013), with TypeScript pinned to 6.0 for now (D-019). Record new stack choices in `DECISIONS.md`.
- **Formatting:** Prettier decides formatting (`.prettierrc.json`): single quotes, trailing commas, 100-character lines. Markdown files are formatted too.
- **Linting:** ESLint with typescript-eslint's strict type-checked rules. Fix lint errors rather than disabling rules; if a rule must be disabled, disable it on one line with a comment explaining why.
- **TypeScript:** `strict` plus `noUncheckedIndexedAccess`. Avoid `any`; validate external data at runtime before trusting its type.
- **React:** function components and hooks only. Named exports. One component per file, named after the component.
- **Tests:** unit tests sit next to the code as `*.test.ts(x)`; browser tests live in `tests/e2e/` as `*.spec.ts`. Query the page by role and accessible name, as a player using a screen reader would.
- **Accessibility:** every interactive element has an accessible name; pages work on a phone-sized screen.
