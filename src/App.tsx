import { useEffect, useMemo, useState } from 'react';
import { HomeScreen } from './components/HomeScreen';
import { JournalScreen } from './components/JournalScreen';
import { OutgrownScreen } from './components/OutgrownScreen';
import { RoundScreen } from './components/RoundScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { StartingScreen } from './components/StartingScreen';
import { SummaryScreen, type RoundRewards } from './components/SummaryScreen';
import type { PackManifest } from './content/schema';
import { createPlayer, type StartingLevel } from './engine/player';
import { createAttempt, type Attempt } from './game/attempt';
import { findComparison } from './game/comparison';
import { buildDeck } from './game/deck';
import {
  listFilterOptions,
  resolveFilters,
  type FilterOptions,
  type Filters,
} from './game/filters';
import { listBadges, listJournal, streakStart } from './game/journal';
import type { AnsweredQuestion, Question } from './game/question';
import { practiceStreak } from './game/rewards';
import { createRound, isPlayable } from './game/round';
import { buildReferenceDeck, listBirdStates, measure, type Stats } from './game/stats';
import { collection } from './packs/collection';
import { usePacks } from './packs/use-packs';
import { loadPlayerId } from './storage/player-id';
import { loadAwards, saveAwards } from './storage/saved-awards';
import { loadFilters, saveFilters } from './storage/saved-filters';
import { loadPreferences, savePreferences, type Preferences } from './storage/saved-preferences';
import { useAttempts } from './storage/use-attempts';

type Screen =
  | { name: 'home' }
  | { name: 'settings' }
  | { name: 'journal' }
  | { name: 'starting-question' }
  | { name: 'outgrown' }
  /** `before` is the player's stats when the round began. */
  | { name: 'round'; id: string; questions: Question[]; outgrown: boolean; before: Stats }
  | { name: 'summary'; answers: AnsweredQuestion[]; outgrown: boolean; before: Stats };

const noManifests: PackManifest[] = [];
const noAttempts: Attempt[] = [];

function describeSelection(options: FilterOptions, filters: Filters): string {
  if (filters.flyways.length === options.flyways.length) return 'All flyways';
  return options.flyways
    .filter(({ id }) => filters.flyways.includes(id))
    .map(({ name }) => name)
    .join(', ');
}

function describeRewards(
  answers: readonly AnsweredQuestion[],
  before: Stats,
  after: Stats,
  streak: number,
  manifests: readonly PackManifest[],
): RoundRewards {
  const taxa = new Map(manifests.flatMap((manifest) => manifest.taxa).map((t) => [t.id, t]));
  const answered = new Map(answers.map(({ question: { taxon } }) => [taxon.id, taxon]));
  return {
    streak,
    mastered: after.awards.mastered
      .filter((id) => !before.awards.mastered.includes(id))
      .flatMap((id) => taxa.get(id) ?? []),
    badges: listBadges(manifests).filter(
      ({ id }) => after.awards.badges.includes(id) && !before.awards.badges.includes(id),
    ),
    speciesStreaks: [...answered.values()]
      .map((taxon) => ({ taxon, streak: after.modes.learning.records.get(taxon.id)?.streak ?? 0 }))
      .filter((entry) => entry.streak >= streakStart),
  };
}

export function App() {
  const { packs, retry } = usePacks();
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [savedFilters, setSavedFilters] = useState(loadFilters);
  const [preferences, setPreferences] = useState(loadPreferences);
  const [settingsUnsaved, setSettingsUnsaved] = useState(false);
  const [answersUnsaved, setAnswersUnsaved] = useState(false);

  const manifests = packs.status === 'ready' ? packs.manifests : noManifests;
  const options = useMemo(() => listFilterOptions(manifests), [manifests]);
  const filters = useMemo(() => resolveFilters(options, savedFilters), [options, savedFilters]);
  const { attempts, addAttempt } = useAttempts();
  const deck = useMemo(() => buildDeck(manifests, filters), [manifests, filters]);
  const [savedAwards] = useState(loadAwards);
  const [playerId] = useState(loadPlayerId);
  const { roundLength, startingLevel, suggestNames } = preferences;
  const stats = useMemo(
    () => measure(attempts ?? noAttempts, manifests, { savedAwards, level: startingLevel }),
    [attempts, manifests, savedAwards, startingLevel],
  );
  const { awards } = stats;
  useEffect(() => {
    if (awards.mastered.length > 0) saveAwards(awards);
  }, [awards]);

  /** Also from outside the player's flyways, because typed names can be any bird. */
  const everyPhoto = useMemo(
    () => buildDeck(manifests, resolveFilters(options, null)).photos,
    [manifests, options],
  );
  const now = new Date();
  const referenceDeck = useMemo(() => buildReferenceDeck(manifests), [manifests]);
  const knownBirds = listBirdStates(referenceDeck, stats, now.getTime());
  const playable = isPlayable(deck, roundLength);
  const streak = practiceStreak(attempts ?? noAttempts, now);

  function changePreferences(updated: Preferences) {
    setPreferences(updated);
    setSettingsUnsaved(!savePreferences(updated));
  }

  function goHome() {
    setScreen({ name: 'home' });
  }

  function openSettings() {
    setScreen({ name: 'settings' });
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
        ? { name: 'round', id: crypto.randomUUID(), questions, outgrown, before }
        : { name: 'outgrown' },
    );
  }

  function startRound() {
    if (!attempts) return;
    if (attempts.length === 0 && startingLevel === null) setScreen({ name: 'starting-question' });
    else playRound(stats);
  }

  function chooseLevel(level: StartingLevel) {
    changePreferences({ ...preferences, startingLevel: level });
    // Only new players are asked, so there are no answers to learn from yet.
    playRound({ ...stats, player: createPlayer(level) });
  }

  switch (screen.name) {
    case 'home':
      return (
        <HomeScreen
          status={packs.status === 'ready' && !attempts ? 'loading' : packs.status}
          selection={describeSelection(options, filters)}
          playable={playable}
          hasUnverified={deck.photos.some(({ photo }) => photo.labelStatus === 'unverified')}
          points={stats.modes.learning.points}
          knownBirds={knownBirds}
          streak={streak}
          onStart={startRound}
          onJournal={() => {
            setScreen({ name: 'journal' });
          }}
          onSettings={openSettings}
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
          onDone={goHome}
        />
      );

    case 'journal':
      return (
        <JournalScreen
          groups={listJournal(manifests, stats.modes.learning.records, stats.awards)}
          knownBirds={knownBirds}
          onDone={goHome}
        />
      );

    case 'starting-question':
      return <StartingScreen onChoose={chooseLevel} onBack={goHome} />;

    case 'outgrown':
      return (
        <OutgrownScreen
          onPractice={() => {
            playRound(stats, true);
          }}
          onSettings={openSettings}
          onHome={goHome}
        />
      );

    case 'round':
      return (
        <RoundScreen
          key={screen.id}
          questions={screen.questions}
          names={collection}
          streakOf={({ id }) => stats.modes.learning.records.get(id)?.streak ?? 0}
          findPhoto={(taxonId, options) =>
            findComparison(everyPhoto, taxonId, { ...options, seen: stats.player.photos })
          }
          onAnswer={(answered, responseMs) => {
            const attempt = createAttempt(answered, {
              mode: 'learning',
              birdSet: null,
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
            setScreen({
              name: 'summary',
              answers,
              outgrown: screen.outgrown,
              before: screen.before,
            });
          }}
          onQuit={goHome}
        />
      );

    case 'summary':
      return (
        <SummaryScreen
          answers={screen.answers}
          rewards={describeRewards(screen.answers, screen.before, stats, streak, manifests)}
          outgrown={screen.outgrown}
          saveFailed={answersUnsaved}
          onPlayAgain={startRound}
          onHome={goHome}
        />
      );
  }
}
