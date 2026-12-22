import { useMemo, useState } from 'react';
import { HomeScreen } from './components/HomeScreen';
import { RoundScreen } from './components/RoundScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { SummaryScreen } from './components/SummaryScreen';
import type { PackManifest } from './content/schema';
import { createAttempt } from './game/attempt';
import { buildDeck } from './game/deck';
import {
  listFilterOptions,
  resolveFilters,
  type FilterOptions,
  type Filters,
} from './game/filters';
import { replayAttempts } from './game/progress';
import { createRound, isPlayable, type AnsweredQuestion, type Question } from './game/round';
import { usePacks } from './packs/use-packs';
import { loadFilters, saveFilters } from './storage/saved-filters';
import { useAttempts } from './storage/use-attempts';

type Screen =
  | { name: 'home' }
  | { name: 'settings' }
  | { name: 'round'; id: string; questions: Question[] }
  | { name: 'summary'; answers: AnsweredQuestion[] };

const noManifests: PackManifest[] = [];

function describeSelection(options: FilterOptions, filters: Filters): string {
  if (filters.flyways.length === options.flyways.length) return 'All flyways';
  return options.flyways
    .filter(({ id }) => filters.flyways.includes(id))
    .map(({ name }) => name)
    .join(', ');
}

export function App() {
  const { packs, retry } = usePacks();
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [savedFilters, setSavedFilters] = useState(loadFilters);
  const [filtersUnsaved, setFiltersUnsaved] = useState(false);
  const [answersUnsaved, setAnswersUnsaved] = useState(false);

  const manifests = packs.status === 'ready' ? packs.manifests : noManifests;
  const options = useMemo(() => listFilterOptions(manifests), [manifests]);
  const filters = useMemo(() => resolveFilters(options, savedFilters), [options, savedFilters]);
  const { attempts, addAttempt } = useAttempts();
  const deck = useMemo(() => buildDeck(manifests, filters), [manifests, filters]);

  function goHome() {
    setScreen({ name: 'home' });
  }

  function startRound() {
    if (!attempts) return;
    const progress = replayAttempts(attempts, manifests);
    setAnswersUnsaved(false);
    setScreen({
      name: 'round',
      id: crypto.randomUUID(),
      questions: createRound(deck, { progress }),
    });
  }

  switch (screen.name) {
    case 'home':
      return (
        <HomeScreen
          status={packs.status === 'ready' && !attempts ? 'loading' : packs.status}
          selection={describeSelection(options, filters)}
          playable={isPlayable(deck)}
          hasUnverified={deck.photos.some(({ photo }) => photo.labelStatus === 'unverified')}
          onStart={startRound}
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
          speciesCount={new Set(deck.photos.map(({ photo }) => photo.taxon)).size}
          playable={isPlayable(deck)}
          saveFailed={filtersUnsaved}
          onChange={(changed) => {
            setSavedFilters(changed);
            setFiltersUnsaved(!saveFilters(changed));
          }}
          onDone={goHome}
        />
      );

    case 'round':
      return (
        <RoundScreen
          key={screen.id}
          questions={screen.questions}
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
            setScreen({ name: 'summary', answers });
          }}
          onQuit={goHome}
        />
      );

    case 'summary':
      return (
        <SummaryScreen
          answers={screen.answers}
          saveFailed={answersUnsaved}
          onPlayAgain={startRound}
          onHome={goHome}
        />
      );
  }
}
