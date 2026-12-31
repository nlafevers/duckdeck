# DuckDeck Design

DuckDeck is a game for practicing waterfowl identification, built for hunters, birders, and surveyors. Players identify birds in real photographs, flash-card style, from close-up drakes in breeding plumage to distant, backlit birds in flight. It ships as an installable web app that works offline in the field.

This document describes what DuckDeck is and why. Settled choices are recorded in [`DECISIONS.md`](DECISIONS.md) and cited here by ID; the build order is in [`ROADMAP.md`](ROADMAP.md).

---

## 1. Goals

- **Practice should feel like a game, not a chore.** Short rounds, immediate feedback, visible progress, and challenges that match the player's skill.
- **Train the identifications hunters actually need.** Birds in flight and at a distance, hens as well as drakes, and protected or restricted look-alikes of legal game (D-002).
- **Work in the field.** Installable on a phone and fully playable offline once content is downloaded (D-003).
- **Be freely redistributable.** Open-source code (D-010) and only public domain, CC0, or CC BY photos (D-005), so anyone can use the app without sourcing photos themselves.
- **Grow with its players.** Each player's skill is worked out on their own device, and the difficulty of photos comes from the answers of all players with an account (D-037, D-099), with community-submitted cards after that (Phase 4).

### Non-goals (for now)

- A field guide or general birding app. A birding-oriented version would be a fork (D-002).
- Legal advice. Regulation content is training material only and always points players to their state's current regulations (D-009). The home screen and the about screen say so (D-063).
- Regions outside North America. The data model allows them (D-008), but no content is planned yet.

---

## 2. Game Design

### 2.1 Core loop

A **round** is 5, 10, or 20 cards, as the player chooses, with 10 as the default (D-032). Each card shows a photo and asks a question, usually "What species is this?". After each answer the player sees whether they were right and what the bird was. After a miss in Learning Mode, they also see a side-by-side comparison of the two species, each with a photo and its field marks (D-056). A round ends with a summary: score, points earned, streak, and species to review.

### 2.2 Modes

There is one mode for learning and there are three challenges (D-041, D-053). All of them use the same game engine (§4).

|                                    | Learning Mode                              | Hunt Challenge Mode                             | Survey Challenge Mode                               | ID Challenge Mode                                           |
| :--------------------------------- | :----------------------------------------- | :---------------------------------------------- | :-------------------------------------------------- | :---------------------------------------------------------- |
| What the player does               | Answers questions about one bird at a time | Fires or holds on each bird, within a bag limit | Watches several photos, then reports what was there | Identifies the hardest birds, down to sex, age, and plumage |
| What it tests                      | Knowing the bird                           | Judgment that adds up over a hunt               | Quick recognition and counting                      | Small differences between look-alikes                       |
| Who sets the difficulty            | The app                                    | The player                                      | The player                                          | The player                                                  |
| Teaching techniques (§4.6)         | Yes                                        | No                                              | No                                                  | No                                                          |
| Changes skill and photo difficulty | Yes                                        | No                                              | No                                                  | No                                                          |
| Phase                              | 1                                          | 2                                               | 2                                                   | 1                                                           |

- Any mode can add a timer, for the answer or for how long the photo shows. A photo that shows for a second or two is called a **flush**.
- Every mode has points, badges, and streaks, and keeps its own total. The day streak is shared (D-057).
- A bird that the player misses in a challenge comes up for review in Learning Mode. The miss itself does not change the player's skill (D-053).
- **Photo review** is separate (Phase 4): reviewers answer the full question about photos without a confirmed label, and their answers are counted like a poll.
- The **daily challenge** is the same short round for everyone, with a leaderboard (§2.8).

### 2.3 Questions and answers

A question asks for one or more **subjects**: species, species group, form (§3.1), sex, age, plumage, whether to harvest, and number. Not every mode asks for every subject, and number is only for the survey. A subject can also be given: "This is a Mallard. Drake or hen?"

A species is answered by picking from three to six choices, by picking the right photo, or by typing the name. The choices can be unlike birds, birds of the same group, or look-alikes. "I don't know" is always possible, for every part of a question (D-052). The form of a species is asked only after the player has named the species right, and has points of its own (D-076).

**Typed names** are judged by the bird the player meant (D-044). Capitals and hyphens do not matter, hunters' names such as "greenhead" count, and common misspellings are right, with a note that shows the correct spelling. The app asks which bird was meant when a name fits several (D-051). Suggested names are an option: a name appears only once the letters fit a single bird in the whole collection.

### 2.4 Hunt Challenge Mode

The goal is to fill a legal bag in the fewest cards (D-042). Birds come by one at a time, and the player fires or holds. Holding is also what happens when time runs out. The player builds the hunt from a menu: which birds to hunt, whether the bag count is shown, whether to name each bird after the shot, whether a wrong name counts as a bad shot, how long the photo shows, how long there is to decide, and how many cards there are (no end, or a lull of 5, a trickle of 10, or a peak migration of 20). A bad shot does not end the hunt unless the player turns on **strict hunt**. The app shows a score for the hunt, the session, and a lifetime.

```math
\text{score} = V\left[\frac{h}{B}\cdot\frac{h}{n} - c\,w\right]
```

- `V` is the value of a perfect hunt. It is `B` times the points for one bird, which follow from the chosen options (D-090): 1 divided by the chance that the typical player gets the average bird right (§4.7). When the player names the birds, that is the chance to get both the decision and the name right. Time limits, a hidden bag count, and strict hunts raise it.
- `h` of the `B` birds in the limit were taken, and `n` birds were legal at the moment they were shown. The score is how full the bag is, times the share of legal birds taken.
- A legal bird that the player names wrong after the shot, or cannot name, goes into the bag but earns nothing: it does not count in `h/B`. As an extra-hard option, it also counts as a bad shot, and `V` is twice as high. Letting go of a bird that hardly anyone could name from the photo does not count in `n`.
- Each of the `w` bad shots costs `c` perfect hunts. The player sets `c` to 1, 2, or 3. It does not change `V`, because a perfect hunt has no bad shots.

On the first bird, the odds that it is legal should be at least `c(B + 1)` to 1 for a shot to pay off. With a 6-duck limit and `c` = 1, that means being 87.5% sure.

The session and lifetime scores are plain sums, so bad hunts lower them, also below zero (D-090). Birds that the player shot by mistake or named wrong come up for review in Learning Mode.

**What comes by** (D-089). The player picks one or more bags of the table, such as ducks or snipe, and their limits together make a full bag. The birds are those of the state's flyways, from every pack, also the packs that are turned off. About 3 in 10 may not be shot: birds without a season, first of all look-alikes of the birds that the player hunts, and birds whose limit is reached. Legal birds that the player did not choose stay away. No bird is shown when its photo does not settle whether the shot is legal, such as a Mallard of unknown sex where hens have their own limit.

**Bag limits** come from a table that the player confirms before the hunt (D-043). Picking a state fills it in, and every number can be changed, so states without stored limits are playable too. A limit is for a group of birds, for one species, or for its hens. Where zones or dates differ, the stored limit is the strictest one (D-083). DuckDeck keeps the table for each place on the device, and says when the stored limits come from a past season or have been checked again.

**Badges and a streak** (D-116). A **perfect hunt** ends with a full bag, without a bad shot, a wrong name, or a legal bird that got away. A **clean bag** is a full bag without a bad shot, with one badge for each flyway and one for each kind of bird, such as geese or snipe. These badges need the state's own limits and a full bag of at least 3 birds. The streak counts hunts in a row without a bad shot. Holding when in doubt never costs a clean bag or the streak.

### 2.5 Motivation

- **Points and streaks** for regular play, without punishing missed days harshly: a streak survives one missed day at a time (D-035). Points for Learning Mode are described in §4.7.
- **Sharp and rusty birds**: the home screen shows which birds the player knows now, and which are due for review. There is no number for skill (D-048).
- **Species streaks** for five or more right answers in a row for one species.
- **Field journal**: a collection of species the player has mastered, by knowing drakes, hens, eclipse drakes, and young birds, on the water and in flight. Where the sexes look alike, adults and young birds are enough, and birds that mostly stand or wade, such as cranes and rails, count on land or water (D-079). Mastering a species group (dabblers, divers, sea ducks, and so on) in a flyway earns a badge. A miss starts a kind over, so that guessing does not lead to mastery (D-110). The player keeps what they earn: a finished kind, a mastered species, and a badge (D-035).
- **Badges and streaks for hunts and surveys** follow from the player's hunts and surveys (§2.4, §2.7). The result says what was just earned, and the field journal shows all of them, with the best try so far (D-116).
- **Teaching feedback** on every miss in Learning Mode, so mistakes turn into learning.
- **Optional rewards**: a setting hides all badges and streaks for players who do not like them. They still count (D-059).
- **A path onward**: players who outgrow Learning Mode are pointed to the challenges (§4.6).

### 2.6 ID Challenge Mode

A round of difficult identifications that the player puts together (D-054):

| Choice        | Options                                                                                           |
| :------------ | :------------------------------------------------------------------------------------------------ |
| Birds         | All, rare birds, or one look-alike group such as scaup, each with the birds they are mistaken for |
| What to name  | The species; the species and sex; or everything, down to form, age, and eclipse plumage           |
| How to answer | Choosing among look-alikes, or typing. Small sets always show all of their birds                  |
| Time (D-055)  | 10, 20, or 30 seconds to answer; a photo that shows for 2, 3, 5, or 10 seconds; or no limits      |

Every bird is as likely as the others, and hard photos come up more often. Points follow the same odds as in Learning Mode (§4.7), so harder choices pay more. A time limit is harder the shorter it is (D-058).

The mode has rewards of its own (D-057):

- **Look-alike badges**: one for each group whose birds the player can tell apart, with 9 of the last 10 cards right for every bird in it.
- **Special streaks** for hens, drakes in eclipse, and young birds. A streak lasts while 9 of the last 10 such cards are right and the day streak goes on.

### 2.7 Survey Challenge Mode

Photos go by one after another, without questions, as when a surveyor scans a marsh (D-092). Then the player reports which species were there, and how many birds of each. The player chooses:

| Choice              | Options                                                                       |
| :------------------ | :---------------------------------------------------------------------------- |
| How many photos     | 5, 10, or 20                                                                  |
| Time for each photo | 2, 3, 5, or 10 seconds, after which the next one comes by itself; or no limit |
| Naming              | From a list with as many look-alikes as species that were there, or by typing |
| Drakes and hens     | Counted together, or apart where they look different                          |

**What comes by.** The birds are those of the player's flyways and packs, and common birds come by more often. Every bird in a photo counts, so a photo of a flock adds several. About half of the photos show a species that already came by, so that there is something to add up: ten photos show about five species and 15 birds. Only photos whose birds have been counted are used (§3.5).

```math
\text{score} = V\cdot\frac{1}{k}\sum_{i=1}^{k}\frac{\min(s_i, r_i)}{\max(s_i, r_i)}
```

- `V` is the value of a report without a mistake: the points for each photo, added up (D-093). They follow from fair odds, like all points (§4.7), so shorter times, typed names, and counting drakes and hens apart raise them.
- `s` birds of a species were there, and the player reported `r`. Every one of the `k` species that were there or were reported counts the same, however many birds it had. When drakes and hens are counted apart, the numbers of both are added up above and below the line.
- A species that was missed counts as zero, and so does one that was not there. The score is never below zero.

The result shows the report beside what was there, and all photos again. A species that the player did not report at all comes up for review in Learning Mode (D-094).

**Badges and a streak** (D-116). A **perfect report** has every species and every number right, and nothing that was not there. There is a badge for one about at least 5, 10, and 20 photos, one with typed names, and one with drakes and hens counted apart. The streak counts surveys in a row in which every species was found and none was made up, whatever the numbers.

### 2.8 Daily challenge and leaderboard

Ten ducks and geese to name, from easy to hard, the same for everyone that day (D-103). The player chooses among look-alikes and has 20 seconds for each bird. Points follow the same odds as everywhere (§4.7), so the last birds are worth about three times as much as the first ones.

- **One try**: the first answer to each bird counts. A player who stops can go on later the same day. The day follows the player's own clock.
- **Same birds for everyone**: the player's flyways, packs, and skill play no part. A photo does not come back for 30 days, and no bird comes up twice in a round.
- **Part of the game**: the answers count like those of ID Challenge Mode, for its points and for the review of missed birds. No account is needed.

The **leaderboard** adds up the points of this week, from Monday to Sunday, and of this month (D-104). Everyone can look at it, and only players with an account who join it are on it. They pick a made-up name from a list, such as "Quiet Pintail 42", and can leave at any time. Equal scores share a place. Players see the ten best and their own place.

---

## 3. Content Model

### 3.1 Taxa

A **taxon** is a species. A few species have **forms**: subspecies or populations that matter to hunters, such as the Dusky Canada Goose (D-076). A form belongs to its species and is never an answer beside it. Once the player has named the species, a second question asks for the form.

Fields: stable ID (D-014), common and scientific names, the names that hunters use, forms, species group (dabbler, diver, sea duck, merganser, stiff-tail, whistling-duck, goose, swan, crane, heron, pelican, rail, and so on), 4-letter banding code where one exists, look-alike taxa, field-mark notes used by teaching feedback, whether drakes have a separate eclipse plumage (D-068), and the publications that all of this comes from.

Each form has an ID, names, field marks, and sources of its own. A species also says whether it has forms that are not listed. If so, "Another kind" is one of the answers.

### 3.2 Packs

Packs are groups of taxa the player turns on or off, alongside the region filters (D-007). Each pack contains the protected or restricted look-alikes that hunters must be able to rule out.

| Pack                                      | Game taxa                                                                                                                                                                         | Look-alikes that must be included (examples)                                                                                                                                                                                                                                     |
| :---------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Ducks & coots** (core)                  | Dabblers, divers, sea ducks, mergansers, stiff-tails, whistling-ducks, American Coot                                                                                              | Steller's and Spectacled Eiders; Barrow's vs. Common Goldeneye; Harlequin Duck; Mottled and Mexican Ducks vs. hen Mallard and American Black Duck; Fulvous vs. Black-bellied Whistling-Duck                                                                                      |
| **Geese & brant**                         | Canada, Cackling, Snow (both color forms), Ross's, and Greater White-fronted Geese; Brant. Forms: Dusky Canada Goose, Aleutian and small Cackling Geese, Atlantic and Black Brant | Emperor Goose                                                                                                                                                                                                                                                                    |
| **Swans & cranes** (optional)             | Tundra Swan, Sandhill Crane                                                                                                                                                       | Trumpeter and Mute Swans; Whooping Crane; Great Blue Heron; American White Pelican                                                                                                                                                                                               |
| **Marsh birds** (optional)                | Sora; Virginia, King, and Clapper Rails; Common and Purple Gallinules; Wilson's Snipe; American Woodcock                                                                          | Black, Yellow, and Ridgway's Rails; Short-billed and Long-billed Dowitchers; Greater and Lesser Yellowlegs; Pectoral Sandpiper                                                                                                                                                   |
| **Loons, grebes & cormorants** (optional) | None: all of them are protected                                                                                                                                                   | Common, Red-throated, Pacific, and Yellow-billed Loons; Pied-billed, Horned, Eared, Red-necked, Western, Clark's, and Least Grebes; Double-crested, Neotropic, Great, Brandt's, Pelagic, and Red-faced Cormorants; Anhinga; Common Murre; Razorbill; Black and Pigeon Guillemots |

Phase 1 ships the core pack. Phase 2 adds the others. New players start with the core pack only, and turn on the others in the settings (D-078).

### 3.3 Regions

Regions are hierarchical and grouped into **region sets** so new parts of the world can be added as data (D-008). The first set is the four North American administrative flyways:

- **Flyway** → Atlantic, Mississippi, Central, Pacific
- **State or province** within a flyway. Some states are split between flyways (for example Montana, Wyoming, Colorado, and New Mexico lie partly in the Central and partly in the Pacific Flyway), so a state may belong to more than one flyway, with optional sub-state zones.

A **taxon–region** record gives each taxon's abundance (common, uncommon, rare) and seasons in each region. Abundance weights how often a taxon is drawn (D-028).

### 3.4 Regulation status

Regulation status is stored per **taxon × state × hunting season** (e.g. 2026–27), with a link to the official source for every entry (D-009). Statuses are broad: `huntable`, `restricted` (special bag limits or permits), `closed`, or `protected`. Example: Maine lists Barrow's Goldeneye with a closed season while Common Goldeneye is legal.

The status follows from the bag limits, so the two cannot disagree (D-084). A state's file lists its bags, the limits within them, and the birds without a season, with the reasons. A federal file lists the birds that no state may open. Together they cover every bird of every pack. All 49 states of the four flyways have a file. They are compared with the official sources every September (D-082), as data, not code. The federal limits of each flyway, and those of Alaska, are stored too, and validation refuses a state that allows more (D-108).

### 3.5 Photos and cards

A **photo** record holds: source and source URL, author, license, attribution text, the taxon shown, and descriptive tags: sex, age, plumage (breeding, eclipse, juvenile), pose (swimming, standing, flying), view angle, light quality, distance, and visible field marks.

A **card** is a photo plus a crop. One photo can yield several cards: a tight crop is easier than the full frame. Each photo has a difficulty for every subject that a question can ask about (§4.2).

Photos come only from approved sources under approved licenses (D-005; see `AGENTS.md`). The app's credits screen is generated from photo records, and lists every photo of the installed packs (D-063).

Some photos can be **held back** from the packs, so that they are new to everyone when they come out (D-066, D-069).

A photo that joins the game is marked as **new** until five players have answered it. Until then it appears only in Learning Mode, because the challenges need a tested difficulty (D-107).

### 3.6 Content packs as files

Content ships as **versioned content packs**: a JSON manifest (taxa, regions, cards, photo metadata, and the difficulties and look-alikes worked out from players' answers) plus image files (D-016). Packs are validated against a schema in CI. Images are referenced by URL and are not committed to the repository.

---

## 4. Game Engine

One engine serves every mode (D-036). It rests on one rule: the chance of a right answer depends on the gap between what the player brings and what the card demands. Rounds and points only ask the engine for that chance, so its inner workings can improve without changing them.

### 4.1 The rule

Difficulty is measured in **steps**. One step harder means that the odds of knowing the answer are cut in half.

```math
P(\text{right}) = g + (1 - g)\,\frac{2^{x}}{1 + 2^{x}}, \qquad x = \text{player} - \text{card}
```

`g` is the chance of a lucky guess: 1 divided by the number of choices, or 0 for a typed name. The number of choices therefore needs no difficulty of its own. Neither do questions with several parts, because each part is an answer with its own chance.

| The card, compared with the player | Odds of knowing | Right with a typed name | Right with four choices |
| :--------------------------------- | :-------------: | :---------------------: | :---------------------: |
| 2 steps harder                     |     1 to 4      |           20%           |           40%           |
| 1 step harder                      |     1 to 2      |           33%           |           50%           |
| Equal                              |     1 to 1      |           50%           |           63%           |
| 1 step easier                      |     2 to 1      |           67%           |           75%           |
| 2 steps easier                     |     4 to 1      |           80%           |           85%           |

Zero on the scale is the average card of the core pack. It is measured again after larger additions, until the pack is large enough that they hardly move it (D-072).

### 4.2 What a card demands

A card's difficulty is a sum of four parts (D-037), each rated once for every subject:

| Part         | What it covers                                                            | Shared by                        |
| :----------- | :------------------------------------------------------------------------ | :------------------------------- |
| **Bird**     | The species, and whether it is a drake, hen, eclipse drake, or young bird | Every photo of that kind of bird |
| **View**     | Distance, pose, angle, light, and sharpness                               | Every photo with that view       |
| **Photo**    | Whatever else makes this photo harder or easier than it looks             | This photo alone                 |
| **Question** | How similar the wrong choices are, typing or choosing, hints, and time    | Every card asked that way        |

The app keeps mixing photos with kinds of questions. A photo that is missed more than expected, whatever is asked about it, is hard. A kind of question that is missed more than expected, whatever photo it comes with, is hard.

No one rates cards by hand (D-006). Birds, views, and questions start with first guesses from the photo's tags, and a photo's own part starts at zero. Many players' answers then correct all of them (§4.5).

### 4.3 What a player brings

A player brings the sum of three things (D-038):

- **Skill**: one overall value, with adjustments per species group and per subject. It changes slowly.
- **Memory of this bird**: practice adds it, and it fades. It halves after a certain time, and that time grows with each successful review.
- **Memory of this photo**: kept apart, so that recognizing a picture is not mistaken for knowing a bird. A photo that was only shown for comparison counts as seen, not as remembered (D-056).

Memory of a bird is kept per species, and helps to name it. Telling its sex, age, or plumage depends on skill alone (D-046).

Memory by bird decides which birds come back for review, when new ones are added, which wrong choices to offer, and which birds the player is shown as sharp or rusty.

### 4.4 Label quality

A mislabeled photo teaches the wrong answer, and unlike a wrongly rated one it does not fix itself. When the stronger half of a photo's players mostly pick the same other bird, and at least five of them do, the photo is flagged and held back until more people agree on its label (D-101). Labels rest on agreement between several people who identified the photo independently, and hard photos need more of them, so that no release waits for an expert (D-067). Forms need agreement of their own (D-077). The app tells players so.

Photos that too few people have named wait outside the game. On a screen of its own, players name them without being told what is right. Each answer counts by the player's skill, and a clear result confirms the label (D-106).

### 4.5 How estimates learn

Every estimate carries its own uncertainty, and a surprising answer moves the least certain estimate the most. A new player on a well-known photo learns about the player; a well-known player on a new photo tells about the photo.

An answer counts toward a photo's difficulty only if all of these are true:

- It comes from Learning Mode.
- The player has never seen the photo before, in any mode.
- The player's skill is known well enough, after about 30 answers. Their earlier first answers then count too.

Photos never change on a player's own device, because one person cannot tell a hard photo from a personal weak spot. Once a month, all counted answers of all players with an account are fitted together, and the new difficulties ship with the next photo pack (D-099). Each fit starts again from the first guesses and uses every answer received so far (D-065). It needs ten players whose skill is known, and no bird or photo moves before five of them have answered it. The app then uses them wherever difficulty matters: choosing cards, judging answers, and points.

### 4.6 Learning rounds

The app aims for 80% right answers (D-039). It fills a round from three sources, in this order: birds due for **review**, including those missed in a challenge (D-053), one or two **new** birds if enough earlier ones are holding, and **practice** that matches the player's skill. It picks the bird first, then a photo, and then the way of asking that brings the chance closest to the target. Difficulties in a round follow a normal distribution, centered on the target and one step wide. Common species are drawn more often (D-028), and photos seen lately are avoided.

| Teaching technique | How the engine does it                                                                                     |
| :----------------- | :--------------------------------------------------------------------------------------------------------- |
| Spaced repetition  | A bird comes back when the player's memory of it is about to fall below the target                         |
| Interleaving       | Look-alikes are mixed within a round, not shown one species at a time                                      |
| Microlearning      | Rounds are short, with one or two new birds at most                                                        |
| Scaffolding        | The way of asking follows the target: unlike choices while a bird is new, typing the name once it is known |

- **Starting out:** the app asks once, "How well do you know ducks?", to set the first estimate. Answers soon outweigh it.
- **"I don't know"** shows the bird and its name. It counts as a miss without a lucky guess.
- **Outgrowing Learning Mode:** a bird needs no practice while even its hardest card is predicted above the target. When too few other birds are left to fill a round, Learning Mode only brings back birds due for review, and points the player to the challenges. Players can also choose to practice anyway (D-049).

Wrong choices come from hand-made look-alike lists at first. They stay within the player's flyways and packs, unless the player turns on look-alikes from other flyways (D-027). Every miss is logged as "answered X when the answer was Y"; later this confusion data drives the choices instead.

Wrong choices for a hard question are look-alikes. The hand-made lists are the starting point, and players' answers correct them (D-100). Every pair of birds has a weight, and a player who misses a bird is taken to pick among the wrong choices in proportion to their weights. So it does not matter which birds were offered together. A pair that players clearly mix up joins the lists, and one that they clearly tell apart leaves them.

### 4.7 Points

In Learning Mode and ID Challenge Mode, a right answer earns 1 divided by the chance that a **typical player** gets it right (D-040, D-053). The typical player is a fixed yardstick, not a measurement: someone who gets the average photo right 80% of the time, with four choices from the same species group.

| The typical player gets it right | Points |
| :------------------------------- | -----: |
| Nearly always                    |      1 |
| Half the time                    |      2 |
| 1 time in 4                      |      4 |

Each part of a question is scored on its own, and the points are added. A wrong answer earns nothing and costs nothing. "I don't know" earns what a blind guess would earn on average, so guessing has no advantage. There are no multipliers. Points are saved with the answer and never change afterward.

### 4.8 Situations the engine must handle

These are automatic tests with simulated players. A change to the engine must keep passing them.

| Situation                                                         | What should happen                                                |
| :---------------------------------------------------------------- | :---------------------------------------------------------------- |
| Players review the same photos every year and remember them       | The photos' difficulty stays put                                  |
| The same photo is asked in easy and hard ways                     | Photo and question are told apart                                 |
| Some views hurt some birds more than others                       | Photos still settle                                               |
| A new player starts                                               | Photos are not disturbed, and skill settles within a few rounds   |
| A player first sees a photo in a challenge, then in Learning Mode | The later answer does not count toward the photo                  |
| A player returns after ten months                                 | Average players are near the target again within two rounds       |
| A player learns a bird, then stops reviewing it                   | It comes back before it is forgotten                              |
| Someone guesses every answer                                      | Skill stays low, and points are no better than for "I don't know" |
| A player's skill suddenly changes                                 | Rounds follow within a few rounds                                 |
| A photo has the wrong label                                       | It is flagged, not just rated hard                                |
| Players mix up two birds that no list names                       | The pair becomes a look-alike, but not because of a few players   |
| Many careless players have accounts                               | Photo difficulties hardly change                                  |
| Someone fires at every bird in a hunt                             | The score is clearly negative                                     |

### 4.9 Every number and where it comes from

| Number                                                                                               | Kind                                     |
| :--------------------------------------------------------------------------------------------------- | :--------------------------------------- |
| One step = half the odds; zero = the average card of the core pack (D-072)                           | Definition                               |
| The typical player's 80%                                                                             | Definition                               |
| Chance of a lucky guess                                                                              | Follows from the question                |
| Difficulty of birds, views, photos, and questions                                                    | Learned from all players                 |
| Skill, uncertainty, and strength and half-life of memory                                             | Learned from this player                 |
| How fast memory grows and fades at first                                                             | Guess, from simulation (D-046)           |
| Target of 80% right                                                                                  | Choice, between published findings       |
| Spread of a round: one step                                                                          | Choice, to be tested for feel            |
| About 30 answers before a new player counts                                                          | Choice, from simulation                  |
| Cost of a bad shot in hunting: 1, 2, or 3                                                            | The player's choice                      |
| In a survey, half the photos bring a species back, and 4 in 10 show several birds when there are any | Choice, checked by simulation (D-092)    |
| 3 in 10 birds of a hunt may not be shot                                                              | Choice, checked by simulation (D-089)    |
| Keeping count of a survey: half a step                                                               | Guess, as for a hidden bag count (D-093) |
| A hidden bag count and a strict hunt: half a step each                                               | Guess (D-090)                            |
| Twice the points when a wrong name is a bad shot                                                     | Choice, for players who know (D-090)     |

---

## 5. Architecture

### 5.1 Phase 1: static web app

```
GitHub repo ──CI──▶ GitHub Pages            (app code: HTML, JS, CSS, pack manifests)
                    Cloudflare R2            (smaller copies of the photos)
Player's phone ◀── browser loads app, installs to home screen, downloads packs
                   IndexedDB: attempt log, hunts, surveys
                   Service worker cache: app shell and downloaded packs
```

- **Installable web app (PWA)** written in TypeScript (D-003, D-013).
- **Hosting**: app on GitHub Pages, photos on Cloudflare R2, at our own address (D-004, D-074). No server code in Phase 1.
- **Offline**: a service worker keeps the app and the pack manifests on the device. Players download the photos of a pack by flyway, and without a connection, rounds draw only from those (D-060). A new version waits until the player accepts it (D-061).
- **Storage**: all player data stays on the device in Phase 1. The home screen offers to install the app (D-061), because some browsers clear data for sites that are not installed and not used for several weeks.
- **Privacy**: no ads or tracking, and no need for an account. The privacy note, linked from the home screen, tells players what stays on the device and which servers their device contacts (D-063). It has to change whenever that does, and answers are never uploaded before the player has agreed (D-095). The daily challenge asks the results service for the round of a date, and nothing else goes with that question.
- **Attempt log**: every answer is recorded on the device in the same format the Phase 3 server will accept, so syncing later is an upload of the existing log. The app replays the log to work out skill and memory (D-031), so a better engine can replace an older one without losing anyone's progress. That only works if each answer is saved in full (D-037). Each bird of a hunt is an answer too. The hunt itself, with its options and its score, is a second record that is updated after every bird (D-091). Surveys work the same way, with one answer for each photo, but are saved only once the player reports (D-094).

### 5.2 Content pipeline

```
Source APIs (iNaturalist, USFWS, Wikimedia) ──▶ candidate list with license data
      ──▶ curation: verify label, tag attributes, choose crops
      ──▶ smaller copies: made in a browser, with a record of their sizes and hashes
      ──▶ pack build: write manifest, validate schema
      ──▶ publish: missing copies to R2, check of every photo, then the manifest with the app
```

The pipeline is scripts in the same repository. Candidates that fail the license policy are dropped automatically.

### 5.3 Accounts and the results service

```
Player's phone ◀──▶ duckdeck-accounts.obnubil8.click    (Cloudflare Worker)
  records, passkey          │
                            └──▶ D1 database: accounts, public keys, compressed batches of records
```

- **What an account is**: a random number with the player's answers, hunts, surveys, starting level, and awards. It has no name, email address, or age, so that everyone may have one (D-095). The app works in full without one.
- **Signing in**: with a passkey, or with the recovery code that comes with the account (D-096).
- **Syncing**: the device stays the place where the game reads and writes. When there is a connection, each side gets the records that it lacks (D-097). The service checks every record against the app's own schemas (`src/account/`).
- **Agreement**: the version of the privacy note that a player agreed to is stored with the account. The service refuses records of players who have not agreed to the current one.
- **Shared results**: once a month, a workflow on GitHub reads the answers of all accounts without their player numbers, works out difficulties, look-alikes, and doubtful photos, and opens a pull request with `content/results.json` and a report. The maintainer merges it (D-099). Nothing about a single player leaves the workflow's computer. Its summary also says how many accounts were used this month and since the start of last month (D-112).
- **Daily challenge**: the site build writes `daily/pool.json`, with every question that the challenge can ask and its points. The first request of a day makes the service pick ten of them and store the round, so that everyone gets the same one, also when the site changes during the day (D-103). The app gets the questions without the answers and shows the photos from its own packs.
- **Leaderboard**: players who joined send their ten answers. The service works out the points itself, takes only the first answers of a day, and keeps the sums for the week and the month (D-104). Rounds, scores, and sums are deleted after 62 days, and a player's at once when they leave.
- **Photos from players**: players upload photos to iNaturalist under CC0 or CC BY and share the link (D-105). The service checks the license and the species, and keeps the number of the observation without who shared it. The monthly workflow adds new ones to `content/shared-photos.json`, and then they are looked at and tagged like all other photos.
- **Uncertain photos**: the site build writes `review/photos.json`, with the photos that need a name and the birds to choose from, but not the labels. The service keeps one answer for each player and photo. The monthly workflow weighs the answers, releases confirmed photos, and takes the mark off new ones (D-106, D-107).
- **Hosting**: Cloudflare's free plan (D-098). The code is in `service/`, and [`service/README.md`](service/README.md) says how to run it.

### 5.4 Later phases

- **App stores**: the same code can be wrapped (e.g. with Capacitor) for the Apple and Google stores if players ask for it (D-003).

---

## 6. Content Sources

| Source                         | License handling                                    | Notes                                                                                                                                           |
| :----------------------------- | :-------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------- |
| iNaturalist                    | Filter to CC0 and CC BY; keep per-photo attribution | Large variety, including imperfect photos that suit stronger players. Use research-grade observations, and count how many people agree (D-067). |
| USFWS National Digital Library | Mostly public domain; check each image              | High quality                                                                                                                                    |
| Wikimedia Commons              | Public domain, CC0, and CC BY only                  | Photos from agencies join at once, and players confirm the others (D-111)                                                                       |
| U.S. federal government works  | Public domain                                       | Includes the USFWS "Ducks at a Distance" flight illustrations                                                                                   |

Never used: Macaulay Library, eBird, Audubon, or any "all rights reserved", NC, ND, or SA-licensed material (D-005).

---

## 7. Phases

| Phase | Outcome                                                                                                                                                 |
| :---: | :------------------------------------------------------------------------------------------------------------------------------------------------------ |
|   1   | Playable, installable, offline single-player game with the core Ducks & Coots pack, Learning Mode, and ID Challenge Mode; first public release          |
|   2   | Geese & Brant, Swans & Cranes, Marsh Birds, and Loons, Grebes & Cormorants packs; Hunt and Survey Challenge Modes; bag limits and state regulation data |
|   3   | Accounts, shared results, difficulty fitted across all players, daily challenge, leaderboards                                                           |
|   4   | Community-submitted cards with license grants and review                                                                                                |
|   5   | Bag limits for every state of the four flyways, and photos that fill the gaps in the packs                                                              |
