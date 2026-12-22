import { useState } from 'react';
import { HomeScreen } from './components/HomeScreen';
import { RoundScreen } from './components/RoundScreen';
import { SummaryScreen } from './components/SummaryScreen';
import { createAttempt } from './game/attempt';
import { createRound, type AnsweredQuestion, type Question } from './game/round';
import { usePack } from './packs/use-pack';
import { recordAttempt } from './storage/attempt-log';

type Screen =
  | { name: 'home' }
  | { name: 'round'; id: string; questions: Question[] }
  | { name: 'summary'; answers: AnsweredQuestion[] };

export function App() {
  const { pack, retry } = usePack('development');
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [saveFailed, setSaveFailed] = useState(false);

  function goHome() {
    setScreen({ name: 'home' });
  }

  function startRound() {
    if (pack.status !== 'ready') return;
    setSaveFailed(false);
    setScreen({ name: 'round', id: crypto.randomUUID(), questions: createRound(pack.manifest) });
  }

  if (pack.status !== 'ready' || screen.name === 'home') {
    return <HomeScreen pack={pack} onStart={startRound} onRetry={retry} />;
  }

  const { manifest } = pack;

  if (screen.name === 'summary') {
    return (
      <SummaryScreen
        answers={screen.answers}
        saveFailed={saveFailed}
        onPlayAgain={startRound}
        onHome={goHome}
      />
    );
  }

  return (
    <RoundScreen
      key={screen.id}
      questions={screen.questions}
      onAnswer={(answered, responseMs) => {
        const attempt = createAttempt(answered, {
          round: screen.id,
          manifest,
          responseMs,
          answeredAt: new Date(),
        });
        // The round goes on when saving fails; the summary tells the player.
        recordAttempt(attempt).catch((error: unknown) => {
          console.error(error);
          setSaveFailed(true);
        });
      }}
      onFinish={(answers) => {
        setScreen({ name: 'summary', answers });
      }}
      onQuit={goHome}
    />
  );
}
