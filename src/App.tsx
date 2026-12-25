import { useEffect, useMemo, useState } from 'react';
import { AboutScreen } from './components/AboutScreen';
import { BagLimitsScreen } from './components/BagLimitsScreen';
import { ChallengeScreen } from './components/ChallengeScreen';
import { CreditsScreen } from './components/CreditsScreen';
import { HomeScreen } from './components/HomeScreen';
import { JournalScreen } from './components/JournalScreen';
import { OutgrownScreen } from './components/OutgrownScreen';
import { HomeNotices } from './components/HomeNotices';
import { OfflineScreen } from './components/OfflineScreen';
import { RoundScreen } from './components/RoundScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { ShareScreen } from './components/ShareScreen';
import { StartingScreen } from './components/StartingScreen';
import { SummaryScreen, type RoundRewards } from './components/SummaryScreen';
import type { PackManifest } from './content/schema';
import { createPlayer, type StartingLevel } from './engine/player';
import { createAttempt, modeOf, type Attempt, type Mode } from './game/attempt';
import { emptyTable, fillTable, type BagLimits } from './game/bag-limits';
import { createChallenge, listBirdSets } from './game/challenge';
import { listSpecialStreaks, type SpecialStreak } from './game/challenge-awards';
import { findComparison } from './game/comparison';
import { buildDeck } from './game/deck';
import {
  listFilterOptions,
  resolveFilters,
  selectAll,
  type FilterOptions,
  type Filters,
} from './game/filters';
import { listDownloads, onlyStored } from './game/downloads';
import { listBadges, listJournal, streakStart } from './game/journal';
import type { AnsweredQuestion, Question } from './game/question';
import { practiceStreak } from './game/rewards';
import { createRound, isPlayable } from './game/round';
import { buildReferenceDeck, listBirdStates, measure, type Stats } from './game/stats';
import { collection, lookAlikeGroups } from './packs/collection';
import { canStorePhotos } from './offline/photo-store';
import { useDownloads } from './offline/use-downloads';
import { useOnline } from './offline/use-online';
import { federalRegulations, stateRegulations, states } from './packs/regulations';
import { usePacks } from './packs/use-packs';
import { loadPlayerId } from './storage/player-id';
import { loadAwards, saveAwards } from './storage/saved-awards';
import { loadBagLimits, saveBagLimits, type SavedBagLimits } from './storage/saved-bag-limits';
import { loadChallenge, saveChallenge } from './storage/saved-challenge';
import { loadFilters, saveFilters } from './storage/saved-filters';
import { loadPreferences, savePreferences, type Preferences } from './storage/saved-preferences';
import { loadTesterCode, saveTesterCode } from './storage/saved-tester';
import { useAttempts } from './storage/use-attempts';

type Screen =
  | { name: 'home' }
  | { name: 'settings' }
  | { name: 'bag-limits' }
  | { name: 'journal' }
  | { name: 'downloads' }
  | { name: 'about' }
  | { name: 'credits' }
  | { name: 'share' }
  | { name: 'starting-question' }
  | { name: 'outgrown' }
  | { name: 'challenge' }
  | ({ name: 'round'; id: string; questions: Question[] } & RoundContext)
  | ({ name: 'summary'; answers: AnsweredQuestion[] } & RoundContext);

interface RoundContext {
  mode: Mode;
  /** The birds that a challenge draws from. */
  birdSet: string | null;
  /** Whether learning mode has too little left to teach. */
  outgrown: boolean;
  /** The player's stats when the round began. */
  before: Stats;
}

const noManifests: PackManifest[] = [];
const noAttempts: Attempt[] = [];
const neverLegal: ReadonlySet<string> = new Set(
  federalRegulations.noBag.flatMap(({ taxa }) => taxa),
);
const noPhotos: ReadonlySet<string> = new Set();

function describeSelection(options: FilterOptions, filters: Filters): string {
  const listNames = (all: readonly { id: string; name: string }[], chosen: readonly string[]) =>
    all.filter(({ id }) => chosen.includes(id)).map(({ name }) => name);
  const packs = listNames(options.packs, filters.packs);
  const isEverywhere = filters.flyways.length === options.flyways.length;
  const flyways = isEverywhere ? ['All flyways'] : listNames(options.flyways, filters.flyways);
  return `${packs.join(', ')} · ${flyways.join(', ')}`;
}

function describeRewards(
  mode: Mode,
  answers: readonly AnsweredQuestion[],
  before: Stats,
  after: Stats,
  streak: number,
  specialStreaks: SpecialStreak[],
  manifests: readonly PackManifest[],
): RoundRewards {
  const taxa = new Map(manifests.flatMap((manifest) => manifest.taxa).map((t) => [t.id, t]));
  const answered = new Map(answers.map(({ question: { taxon } }) => [taxon.id, taxon]));
  return {
    streak,
    specialStreaks: mode === 'id-challenge' ? specialStreaks : [],
    lookAlikeGroups: after.groups
      .filter(({ group: { id }, earned }) => {
        return earned && !before.awards.lookAlikeGroups.includes(id);
      })
      .map(({ group }) => group),
    mastered: after.awards.mastered
      .filter((id) => !before.awards.mastered.includes(id))
      .flatMap((id) => taxa.get(id) ?? []),
    badges: listBadges(manifests).filter(
      ({ id }) => after.awards.badges.includes(id) && !before.awards.badges.includes(id),
    ),
    speciesStreaks: [...answered.values()]
      .map((taxon) => ({ taxon, streak: after.modes[mode].records.get(taxon.id)?.streak ?? 0 }))
      .filter((entry) => entry.streak >= streakStart),
  };
}

/** The rewards without badges and streaks, for players who turned them off. */
function hideRewards(rewards: RoundRewards): RoundRewards {
  return {
    ...rewards,
    streak: null,
    badges: [],
    lookAlikeGroups: [],
    specialStreaks: [],
    speciesStreaks: [],
  };
}

export function App() {
  const { packs, retry } = usePacks();
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [savedFilters, setSavedFilters] = useState(loadFilters);
  const [preferences, setPreferences] = useState(loadPreferences);
  const [savedChallenge, setSavedChallenge] = useState(loadChallenge);
  const [bagLimits, setBagLimits] = useState(loadBagLimits);
  const [limitsUnsaved, setLimitsUnsaved] = useState(false);
  const [settingsUnsaved, setSettingsUnsaved] = useState(false);
  const [answersUnsaved, setAnswersUnsaved] = useState(false);
  const [testerCode, setTesterCode] = useState(loadTesterCode);
  const [testerUnsaved, setTesterUnsaved] = useState(false);

  const manifests = packs.status === 'ready' ? packs.manifests : noManifests;
  const options = useMemo(() => listFilterOptions(manifests), [manifests]);
  const filters = useMemo(() => resolveFilters(options, savedFilters), [options, savedFilters]);
  const { attempts, addAttempt } = useAttempts();
  const online = useOnline();
  const availableDownloads = useMemo(() => listDownloads(manifests), [manifests]);
  const downloads = useDownloads(availableDownloads);
  /** The photos that can be shown now. Null means all of them. */
  const usesDownloads = !online || preferences.onlyDownloaded;
  const usablePhotos = usesDownloads ? (downloads.stored ?? noPhotos) : null;
  const deck = useMemo(() => {
    const full = buildDeck(manifests, filters);
    return usablePhotos ? onlyStored(full, usablePhotos) : full;
  }, [manifests, filters, usablePhotos]);
  const [savedAwards] = useState(loadAwards);
  const [playerId] = useState(loadPlayerId);
  const { roundLength, startingLevel, suggestNames, showRewards } = preferences;
  const stats = useMemo(
    () =>
      measure(attempts ?? noAttempts, manifests, {
        savedAwards,
        level: startingLevel,
        lookAlikeGroups,
      }),
    [attempts, manifests, savedAwards, startingLevel],
  );
  const { awards } = stats;
  useEffect(() => {
    if (awards.mastered.length > 0 || awards.lookAlikeGroups.length > 0) saveAwards(awards);
  }, [awards]);

  /** Also from outside the player's flyways, because typed names can be any bird. */
  const everyPhoto = useMemo(
    () => buildDeck(manifests, selectAll(options)).photos,
    [manifests, options],
  );
  const usableForComparison = usablePhotos
    ? everyPhoto.filter(({ photo }) => usablePhotos.has(photo.imageUrl))
    : everyPhoto;
  /** Whether everything saved on the device has been read. */
  const isReady = attempts !== null && (!usesDownloads || downloads.stored !== null);
  const now = new Date();
  const referenceDeck = useMemo(() => buildReferenceDeck(manifests), [manifests]);
  const knownBirds = listBirdStates(referenceDeck, stats, now.getTime());
  const playable = isPlayable(deck, roundLength);
  const birdSets = useMemo(() => listBirdSets(deck, lookAlikeGroups), [deck]);
  /** The first set when the player's flyways and packs no longer have the saved one. */
  const birdSet = birdSets.find(({ id }) => id === savedChallenge.birds) ?? birdSets[0];
  const streak = practiceStreak(attempts ?? noAttempts, now);
  const specialStreaks = listSpecialStreaks(attempts ?? noAttempts, manifests, now);

  function changePreferences(updated: Preferences) {
    setPreferences(updated);
    setSettingsUnsaved(!savePreferences(updated));
  }

  function changeBagLimits(updated: SavedBagLimits) {
    setBagLimits(updated);
    setLimitsUnsaved(!saveBagLimits(updated));
  }

  function changeTable(table: BagLimits) {
    const others = bagLimits.tables.filter(({ region }) => region !== table.region);
    changeBagLimits({ region: table.region, tables: [...others, table] });
  }

  /** Fills in the stored limits of a state. Tables of other places start empty. */
  function startTable(region: string) {
    const stored = stateRegulations.find((state) => state.region === region);
    changeTable(stored ? fillTable(stored) : emptyTable(region, collection, neverLegal));
  }

  function goHome() {
    setScreen({ name: 'home' });
  }

  function openSettings() {
    setScreen({ name: 'settings' });
  }

  function openDownloads() {
    setScreen({ name: 'downloads' });
  }

  function openCredits() {
    setScreen({ name: 'credits' });
  }

  function openChallenge() {
    setScreen(birdSet ? { name: 'challenge' } : { name: 'home' });
  }

  function playRound(before: Stats, practiceAnyway = false) {
    const { questions, outgrown } = createRound(deck, {
      length: roundLength,
      player: before.player,
      suggestNames,
      practiceAnyway,
    });
    setAnswersUnsaved(false);
    setScreen(
      questions.length > 0
        ? {
            name: 'round',
            id: crypto.randomUUID(),
            questions,
            mode: 'learning',
            birdSet: null,
            outgrown,
            before,
          }
        : { name: 'outgrown' },
    );
  }

  function playChallenge() {
    if (!birdSet) return;
    const questions = createChallenge(deck, birdSet, savedChallenge, {
      length: roundLength,
      player: stats.player,
      suggestNames,
    });
    setAnswersUnsaved(false);
    setScreen({
      name: 'round',
      id: crypto.randomUUID(),
      questions,
      mode: 'id-challenge',
      birdSet: birdSet.id,
      outgrown: false,
      before: stats,
    });
  }

  function startRound() {
    if (!attempts) return;
    const isNew = attempts.every((attempt) => modeOf(attempt) !== 'learning');
    if (isNew && startingLevel === null) setScreen({ name: 'starting-question' });
    else playRound(stats);
  }

  function chooseLevel(level: StartingLevel) {
    changePreferences({ ...preferences, startingLevel: level });
    // Skill starts at the level that the player chose. The photos they saw in a challenge stay seen.
    playRound({ ...stats, player: { ...stats.player, skill: createPlayer(level).skill } });
  }

  switch (screen.name) {
    case 'home':
      return (
        <HomeScreen
          status={packs.status === 'ready' && !isReady ? 'loading' : packs.status}
          selection={describeSelection(options, filters)}
          playable={playable}
          hasUnchecked={deck.photos.some(({ photo }) => photo.labelStatus !== 'verified')}
          online={online}
          usesDownloads={usesDownloads}
          notices={<HomeNotices onInstallHelp={openDownloads} />}
          challengeable={birdSet !== undefined}
          points={{
            learning: stats.modes.learning.points,
            'id-challenge': stats.modes['id-challenge'].points,
          }}
          knownBirds={knownBirds}
          streak={showRewards ? streak : 0}
          specialStreaks={showRewards ? specialStreaks : []}
          onLearn={startRound}
          onChallenge={openChallenge}
          onJournal={() => {
            setScreen({ name: 'journal' });
          }}
          onSettings={openSettings}
          onDownloads={openDownloads}
          onAbout={() => {
            setScreen({ name: 'about' });
          }}
          onCredits={openCredits}
          onRetry={retry}
        />
      );

    case 'settings':
      return (
        <SettingsScreen
          options={options}
          filters={filters}
          preferences={preferences}
          speciesCount={new Set(deck.photos.map(({ photo }) => photo.taxon)).size}
          playable={playable}
          saveFailed={settingsUnsaved}
          onChange={(changed) => {
            setSavedFilters(changed);
            setSettingsUnsaved(!saveFilters(changed));
          }}
          onPreferencesChange={changePreferences}
          onBagLimits={() => {
            setScreen({ name: 'bag-limits' });
          }}
          onShare={() => {
            setScreen({ name: 'share' });
          }}
          onDone={goHome}
        />
      );

    case 'bag-limits': {
      const { region, tables } = bagLimits;
      return (
        <BagLimitsScreen
          states={states}
          stored={stateRegulations.find((state) => state.region === region) ?? null}
          federal={federalRegulations}
          birds={collection}
          table={tables.find((table) => table.region === region) ?? null}
          saveFailed={limitsUnsaved}
          onChooseRegion={(chosen) => {
            // Changes that the player made for this place earlier are still there.
            if (tables.some((table) => table.region === chosen))
              changeBagLimits({ region: chosen, tables });
            else startTable(chosen);
          }}
          onChange={changeTable}
          onStartOver={() => {
            if (region !== null) startTable(region);
          }}
          onDone={openSettings}
        />
      );
    }

    case 'journal':
      return (
        <JournalScreen
          groups={listJournal(manifests, stats.modes.learning.records, stats.awards)}
          knownBirds={knownBirds}
          showRewards={showRewards}
          lookAlikeGroups={stats.groups}
          birds={collection}
          onDone={goHome}
        />
      );

    case 'downloads':
      return (
        <OfflineScreen
          available={availableDownloads}
          downloads={downloads}
          online={online}
          supported={canStorePhotos()}
          onlyDownloaded={preferences.onlyDownloaded}
          onOnlyDownloadedChange={(onlyDownloaded) => {
            changePreferences({ ...preferences, onlyDownloaded });
          }}
          onDone={goHome}
        />
      );

    case 'about':
      return (
        <AboutScreen
          hasUnchecked={manifests.some(({ photos }) =>
            photos.some(({ labelStatus }) => labelStatus !== 'verified'),
          )}
          onCredits={packs.status === 'ready' ? openCredits : null}
          onDone={goHome}
        />
      );

    case 'credits':
      return <CreditsScreen manifests={manifests} onDone={goHome} />;

    case 'share':
      return (
        <ShareScreen
          attempts={attempts ?? noAttempts}
          startingLevel={startingLevel}
          code={testerCode}
          saveFailed={testerUnsaved}
          onCodeChange={(code) => {
            setTesterCode(code);
            setTesterUnsaved(!saveTesterCode(code));
          }}
          onDone={goHome}
        />
      );

    case 'starting-question':
      return <StartingScreen onChoose={chooseLevel} onBack={goHome} />;

    case 'outgrown':
      return (
        <OutgrownScreen
          onChallenge={openChallenge}
          onPractice={() => {
            playRound(stats, true);
          }}
          onSettings={openSettings}
          onHome={goHome}
        />
      );

    case 'challenge':
      return (
        birdSet && (
          <ChallengeScreen
            sets={birdSets}
            settings={savedChallenge}
            selected={birdSet}
            roundLength={roundLength}
            onChange={(changed) => {
              setSavedChallenge(changed);
              saveChallenge(changed);
            }}
            onStart={playChallenge}
            onBack={goHome}
          />
        )
      );

    case 'round':
      return (
        <RoundScreen
          key={screen.id}
          mode={screen.mode}
          questions={screen.questions}
          names={collection}
          streakOf={({ id }) =>
            showRewards ? (stats.modes[screen.mode].records.get(id)?.streak ?? 0) : 0
          }
          findPhoto={(taxonId, options) =>
            findComparison(usableForComparison, taxonId, { ...options, seen: stats.player.photos })
          }
          onAnswer={(answered, responseMs) => {
            const attempt = createAttempt(answered, {
              mode: screen.mode,
              birdSet: screen.birdSet,
              player: playerId,
              round: screen.id,
              responseMs,
              answeredAt: new Date(),
            });
            // The round goes on when saving fails; the summary tells the player.
            addAttempt(attempt).catch((error: unknown) => {
              console.error(error);
              setAnswersUnsaved(true);
            });
          }}
          onFinish={(answers) => {
            const { mode, birdSet: played, outgrown, before } = screen;
            setScreen({ name: 'summary', answers, mode, birdSet: played, outgrown, before });
          }}
          onQuit={goHome}
        />
      );

    case 'summary': {
      const rewards = describeRewards(
        screen.mode,
        screen.answers,
        screen.before,
        stats,
        streak,
        specialStreaks,
        manifests,
      );
      return (
        <SummaryScreen
          mode={screen.mode}
          answers={screen.answers}
          rewards={showRewards ? rewards : hideRewards(rewards)}
          outgrown={screen.outgrown}
          saveFailed={answersUnsaved}
          onPlayAgain={screen.mode === 'learning' ? startRound : playChallenge}
          onLearn={startRound}
          onChallenge={openChallenge}
          onHome={goHome}
        />
      );
    }
  }
}
