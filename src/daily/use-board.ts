import { useCallback, useEffect, useRef, useState } from 'react';
import {
  joinBoard,
  leaveBoard,
  loadBoard,
  sendDailyAnswers,
  troubleOf,
  type AccountTrouble,
} from '../account/service';
import type { SavedDaily } from '../storage/saved-daily';
import type { Board, DailyAnswers } from './protocol';

interface BoardOptions {
  /** The player's day. */
  date: string;
  /** Of the player's account, or null without one. */
  session: string | null;
  /** The answers of today, once the player has given all of them. */
  answers: DailyAnswers | null;
  sentAs: SavedDaily['sentAs'];
  onSent: (name: string | null) => void;
}

/** The leaderboard. Sends the player's answers of today when they are on it. */
export function useBoard({ date, session, answers, sentAs, onSent }: BoardOptions) {
  const [board, setBoard] = useState<Board | null>(null);
  const [trouble, setTrouble] = useState<AccountTrouble | null>(null);
  const [busy, setBusy] = useState(false);
  const latest = useRef({ answers, sentAs, onSent });
  useEffect(() => {
    latest.current = { answers, sentAs, onSent };
  });

  /** Loads the rankings, after sending what is missing on them. */
  const fetchBoard = useCallback(async () => {
    const loaded = await loadBoard(date, session);
    const { answers: given, sentAs: sent, onSent: note } = latest.current;
    if (session === null || loaded.name === null || !given || sent === loaded.name) return loaded;
    await sendDailyAnswers(session, given);
    note(loaded.name);
    return loadBoard(date, session);
  }, [date, session]);

  const run = useCallback(async (task: () => Promise<void>) => {
    setBusy(true);
    setTrouble(null);
    try {
      await task();
      return true;
    } catch (error) {
      setTrouble(troubleOf(error));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const isDone = answers !== null;
  useEffect(() => {
    let isCurrent = true;
    fetchBoard().then(
      (loaded) => {
        if (isCurrent) setBoard(loaded);
      },
      (error: unknown) => {
        if (isCurrent) setTrouble(troubleOf(error));
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [fetchBoard, isDone]);

  return {
    board,
    trouble,
    busy,
    retry: () =>
      run(async () => {
        setBoard(await fetchBoard());
      }),
    /** Joins the leaderboard, or takes another name. Returns whether it worked. */
    join: (name: string) =>
      run(async () => {
        if (session === null) return;
        await joinBoard(session, name);
        setBoard(await fetchBoard());
      }),
    leave: () =>
      run(async () => {
        if (session === null) return;
        await leaveBoard(session);
        latest.current.onSent(null);
        setBoard(await loadBoard(date, session));
      }),
  };
}

export type BoardControl = ReturnType<typeof useBoard>;
