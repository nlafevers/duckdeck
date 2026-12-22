import { useEffect, useMemo, useState } from 'react';
import { HomeScreen } from './components/HomeScreen';
import { JournalScreen } from './components/JournalScreen';
import { RoundScreen } from './components/RoundScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { SummaryScreen, type RoundRewards } from './components/SummaryScreen';
import type { PackManifest } from './content/schema';
import { createAttempt, type Attempt } from './game/attempt';
import { buildDeck } from './game/deck';
import {
  listFilterOptions,
  resolveFilters,
  type FilterOptions,
  type Filters,
} from './game/filters';
import { listBadges, listJournal, streakStart } from './game/journal';
import { rulesOf, type Level } from './game/level';
import type { AnsweredQuestion, Question } from './game/question';
import { practiceStreak } from './game/rewards';
import { createRound, isPlayable } from './game/round';
import { measure, type Stats } from './game/stats';
import { usePacks } from './packs/use-packs';
import { loadAwards, saveAwards } from './storage/saved-awards';
import { loadFilters, saveFilters } from './storage/saved-filters';
import { loadPreferences, savePreferences, type Preferences } from './storage/saved-preferences';
import { useAttempts } from './storage/use-attempts';

type Screen =
  | { name: 'home' }
  | { name: 'settings' }
  | { name: 'journal' }
  /** `before` is the player's stats when the round began. */
  | { name: 'round'; id: string; questions: Question[]; before: Stats }
  | { name: 'summary'; answers: AnsweredQuestion[]; before: Stats };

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
  const unlocked = after.progress.standing.unlocked;
  const taxa = new Map(manifests.flatMap((manifest) => manifest.taxa).map((t) => [t.id, t]));
  const answered = new Map(answers.map(({ question: { taxon } }) => [taxon.id, taxon]));
  return {
    xp: after.xp - before.xp,
    streak,
    unlocked: unlocked > before.progress.standing.unlocked ? rulesOf(unlocked) : null,
    mastered: after.awards.mastered
      .filter((id) => !before.awards.mastered.includes(id))
      .flatMap((id) => taxa.get(id) ?? []),
    badges: listBadges(manifests).filter(
      ({ id }) => after.awards.badges.includes(id) && !before.awards.badges.includes(id),
    ),
    speciesStreaks: [...answered.values()]
      .map((taxon) => ({ taxon, streak: after.records.get(taxon.id)?.streak ?? 0 }))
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
  const stats = useMemo(
    () => measure(attempts ?? noAttempts, manifests, savedAwards),
    [attempts, manifests, savedAwards],
  );
  const { awards } = stats;
  useEffect(() => {
    if (awards.mastered.length > 0) saveAwards(awards);
  }, [awards]);

  const { roundLength } = preferences;
  const { unlocked } = stats.progress.standing;
  const level = Math.min(preferences.level ?? unlocked, unlocked) as Level;
  const playable = isPlayable(deck, roundLength);
  const streak = practiceStreak(attempts ?? noAttempts, new Date());

  function changePreferences(changed: Partial<Preferences>) {
    const updated = { ...preferences, ...changed };
    setPreferences(updated);
    setSettingsUnsaved(!savePreferences(updated));
  }

  function goHome() {
    setScreen({ name: 'home' });
  }

  function startRound() {
    if (!attempts) return;
    setAnswersUnsaved(false);
    setScreen({
      name: 'round',
      id: crypto.randomUUID(),
      questions: createRound(deck, { length: roundLength, level, progress: stats.progress }),
      before: stats,
    });
  }

  switch (screen.name) {
    case 'home':
      return (
        <HomeScreen
          status={packs.status === 'ready' && !attempts ? 'loading' : packs.status}
          selection={describeSelection(options, filters)}
          playable={playable}
          hasUnverified={deck.photos.some(({ photo }) => photo.labelStatus === 'unverified')}
          level={level}
          stats={stats}
          streak={streak}
          onLevelChange={(chosen) => {
            // Choosing the highest level also means moving on when the next one unlocks.
            changePreferences({ level: chosen === unlocked ? null : chosen });
          }}
          onStart={startRound}
          onJournal={() => {
            setScreen({ name: 'journal' });
          }}
          onSettings={() => {
            setScreen({ name: 'settings' });
          }}
          onRetry={retry}
        />
      );

    case 'settings':
      return (
        <SettingsScreen
          options={options}
          filters={filters}
          roundLength={roundLength}
          speciesCount={new Set(deck.photos.map(({ photo }) => photo.taxon)).size}
          playable={playable}
          saveFailed={settingsUnsaved}
          onChange={(changed) => {
            setSavedFilters(changed);
            setSettingsUnsaved(!saveFilters(changed));
          }}
          onRoundLengthChange={(changed) => {
            changePreferences({ roundLength: changed });
          }}
          onDone={goHome}
        />
      );

    case 'journal':
      return (
        <JournalScreen
          groups={listJournal(manifests, stats.records, stats.awards)}
          onDone={goHome}
        />
      );

    case 'round':
      return (
        <RoundScreen
          key={screen.id}
          questions={screen.questions}
          streakOf={({ id }) => stats.records.get(id)?.streak ?? 0}
          onAnswer={(answered, responseMs) => {
            const attempt = createAttempt(answered, {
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
            setScreen({ name: 'summary', answers, before: screen.before });
          }}
          onQuit={goHome}
        />
      );

    case 'summary':
      return (
        <SummaryScreen
          answers={screen.answers}
          rewards={describeRewards(screen.answers, screen.before, stats, streak, manifests)}
          saveFailed={answersUnsaved}
          onPlayAgain={startRound}
          onHome={goHome}
        />
      );
  }
}
