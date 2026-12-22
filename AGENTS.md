# DuckDeck — Agent and Contributor Guide

DuckDeck is a game for practicing waterfowl identification, built mainly for waterfowl hunters. Players work through flash-card rounds of real photos, with difficulty levels, adaptive card selection, and filters for North American flyways and species packs. It ships as an installable web app (PWA) that works offline.

This file is the single source of project conventions for both people and AI agents. `CLAUDE.md` imports it; do not duplicate its content elsewhere.

## Project Documents

| File           | Purpose                                                                      |
| :------------: | :--------------------------------------------------------------------------- |
| `AGENTS.md`    | Conventions, workflow, and rules (this file)                                 |
| `DESIGN.md`    | What DuckDeck is and why: game design, content model, architecture           |
| `DECISIONS.md` | Numbered decision records (`D-001`, ...). Settled choices to respect.        |
| `ROADMAP.md`   | Phases and milestones (`DD-<phase>.<milestone>`), with progress annotations  |

If a document does not exist yet, it has not been written. Do not invent its contents.

## Workflow Skills

Planning, implementation, and commit workflows use skills that live in the [`nlafevers/agents`](https://github.com/nlafevers/agents) repository, under `.agents/skills/`:

| Skill                    | Use for                                                                   |
| :----------------------: | :------------------------------------------------------------------------ |
| `roadmap-writer`         | Writing or revising `ROADMAP.md`, `DESIGN.md`, and `DECISIONS.md`          |
| `roadmap-implementer`    | Delivering the next milestone from `ROADMAP.md`                            |
| `conventional-committer` | Every commit and pull request                                              |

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

## Commands

The app has not been scaffolded yet. The first milestone adds the install, test, build, and preview commands here.

## Content Rules

DuckDeck is public, so every piece of content must be legally redistributable and accurate.

### Photos

- Accept only images that are **public domain**, **CC0**, or **CC BY**. Do not use CC BY-SA, NC (non-commercial), or ND (no-derivatives) images, or anything with unclear terms.
- Approved sources: iNaturalist (filtered to CC0 and CC BY), the U.S. Fish and Wildlife Service National Digital Library (check each image), Wikimedia Commons (public domain, CC0, and CC BY only), and U.S. federal government works.
- Never use Macaulay Library, eBird, Audubon, or other "all rights reserved" sources.
- Every photo record must include its source URL, author, license, and attribution text. The app's credits screen is generated from these records.
- Photos are stored outside this repository (object storage) and referenced from versioned content packs.

### Species and Regulation Data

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

To be defined by the first milestone, along with the tech stack. Record stack choices in `DECISIONS.md`.
