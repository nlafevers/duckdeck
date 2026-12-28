# DuckDeck

DuckDeck is a game for practicing waterfowl identification, built for hunters, birders, and surveyors. Players identify birds in real photographs, flash-card style, from close-up drakes in breeding plumage to distant, backlit birds in flight. Rounds adapt to each player, and filters focus practice on the North American flyways and species packs that matter to them.

DuckDeck is a web app that installs to your home screen and works offline in the field.

**Live site:** https://nlafevers.github.io/duckdeck/

## Status

Version 1.0. You can play rounds of 5, 10, or 20 cards from about 880 photos of 39 species, and choose which flyways they draw from. Rounds adapt to your answers, which are saved on your device. With a free account, without a name or email address, you can also save them online and take your progress to other devices. The app asks once how well you know ducks. As you learn, questions ask for more: typing the name, or telling a bird's sex, age, and plumage as well. Birds come back before you forget them, and after a miss the app shows the bird you named beside the right one. In ID Challenge Mode, you set the difficulty yourself: the birds, how much to name, and the time. In Hunt Challenge Mode, you confirm the bag limits of your state, and then fire or hold on each bird until you have filled a legal bag. In Survey Challenge Mode, photos go by one after another, and you report which species were there, and how many of each. Every day there is a challenge with the same ten birds for everyone, and a leaderboard for players who join it under a made-up name. A field journal keeps track of the species you have mastered. Players can share their own photos through iNaturalist. You can install the app and download photos by flyway to play offline. The answers of players with an account show how hard each photo really is, and which birds get mixed up. The species in each photo is what several people on iNaturalist agreed on, or what the U.S. Fish and Wildlife Service published. No expert has checked the photos yet. See [`ROADMAP.md`](ROADMAP.md) for progress.

## Run It Locally

Requires [Node.js](https://nodejs.org/) 22 or later.

```bash
npm ci
npm run dev
```

Then open http://localhost:5173/duckdeck/.

Checks and tests:

```bash
npm run lint && npm run format:check && npm run typecheck
npm run content:validate
npm test
npx playwright install chromium   # first time only
npm run e2e
```

## Documentation

- [`DESIGN.md`](DESIGN.md): what DuckDeck is and why: game design, content model, difficulty model, and architecture
- [`DECISIONS.md`](DECISIONS.md): numbered records of settled decisions
- [`ROADMAP.md`](ROADMAP.md): phases and milestones, with progress
- [`content/README.md`](content/README.md): species, region, abundance, and photo data, and the rules behind it
- [`service/README.md`](service/README.md): the service that stores accounts, and how to run it
- [`AGENTS.md`](AGENTS.md): conventions for contributors, including content licensing rules

## Photos

DuckDeck uses only public domain, CC0, and CC BY photographs, each credited on the app's credits screen. Photos are not stored in this repository.

## License

DuckDeck's code and its content data, such as species facts and field marks, are licensed under the [GNU General Public License v3.0](LICENSE). Photos keep their own licenses, listed in the app's credits.
