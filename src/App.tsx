import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Profile } from './account/protocol';
import { useAccount } from './account/use-account';
import type { SyncResult } from './account/sync';
import { AboutScreen } from './components/AboutScreen';
import { AccountScreen } from './components/AccountScreen';
import { BagLimitsScreen } from './components/BagLimitsScreen';
import { ChallengeScreen } from './components/ChallengeScreen';
import { CreditsScreen } from './components/CreditsScreen';
import { DailyScreen } from './components/DailyScreen';
import { HomeScreen } from './components/HomeScreen';
import { HuntResultScreen } from './components/HuntResultScreen';
import { HuntScreen } from './components/HuntScreen';
import { HuntSetupScreen } from './components/HuntSetupScreen';
import { JournalScreen } from './components/JournalScreen';
import type { ResultAwards } from './components/NewAwards';
import { OutgrownScreen } from './components/OutgrownScreen';
import { HomeNotices } from './components/HomeNotices';
import { OfflineScreen } from './components/OfflineScreen';
import { PrivacyScreen } from './components/PrivacyScreen';
import { ReviewScreen } from './components/ReviewScreen';
import { RoundScreen } from './components/RoundScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { SharePhotoScreen } from './components/SharePhotoScreen';
import { StartingScreen } from './components/StartingScreen';
import { SurveyReportScreen } from './components/SurveyReportScreen';
import { SurveyResultScreen } from './components/SurveyResultScreen';
import { SurveyScreen, type SeenPhoto } from './components/SurveyScreen';
import { SurveySetupScreen } from './components/SurveySetupScreen';
import { SummaryScreen, type RoundRewards } from './components/SummaryScreen';
import type { PackManifest, Taxon } from './content/schema';
import { toLocalDate } from './daily/dates';
import { isDaily, measureDaily, toQuestions } from './daily/play';
import { dailyBirdSet } from './daily/protocol';
import { createPlayer, isSkillKnown, type StartingLevel } from './engine/player';
import {
  createAttempt,
  createHuntAttempt,
  createSurveyAttempts,
  modeOf,
  type Attempt,
  type RoundMode,
} from './game/attempt';
import {
  elsewhere,
  emptyTable,
  fillTable,
  hasNewerLimits,
  isUnchanged,
  isPastSeason,
  type BagLimits,
} from './game/bag-limits';
import { createChallenge, listBirdSets } from './game/challenge';
import { listSpecialStreaks, type SpecialStreak } from './game/challenge-awards';
import { findComparison } from './game/comparison';
import { buildDeck, onlyTested } from './game/deck';
import {
  listFilterOptions,
  resolveFilters,
  selectAll,
  type FilterOptions,
  type Filters,
} from './game/filters';
import { listDownloads, onlyStored } from './game/downloads';
import {
  buildHuntDeck,
  findFlyways,
  listHuntChoices,
  planHunt,
  resolveBags,
  toLimits,
  type Hunt,
  type HuntedCard,
  type HuntEnd,
} from './game/hunt';
import { measureHunts } from './game/hunt-awards';
import type { HuntRules } from './game/hunt-judge';
import { createSavedHunt, totalScore, type SavedHunt } from './game/hunt-log';
import { listBadges, listJournal, noAwards, streakStart, type Awards } from './game/journal';
import type { ModeAwards } from './game/mode-awards';
import type { AnsweredQuestion, Question } from './game/question';
import { practiceStreak } from './game/rewards';
import { createRound, isPlayable } from './game/round';
import { buildReferenceDeck, listBirdStates, measure, type Stats } from './game/stats';
import {
  drawList,
  fileReport,
  isSurveyable,
  listSurveyPhotos,
  planSurvey,
  highestValue,
  type FiledSurvey,
  type Survey,
  type SurveyReport,
} from './game/survey';
import { measureSurveys } from './game/survey-awards';
import { createSavedSurvey, type SavedSurvey } from './game/survey-log';
import { collection, lookAlikeGroups } from './packs/collection';
import { canStorePhotos } from './offline/photo-store';
import { useDownloads } from './offline/use-downloads';
import { useOnline } from './offline/use-online';
import { federalRegulations, regions, stateRegulations, states } from './packs/regulations';
import { usePacks } from './packs/use-packs';
import { listHunts, recordHunt } from './storage/hunt-log';
import { loadPlayerId } from './storage/player-id';
import { loadAwards, saveAwards } from './storage/saved-awards';
import { loadBagLimits, saveBagLimits, type SavedBagLimits } from './storage/saved-bag-limits';
import { loadChallenge, saveChallenge } from './storage/saved-challenge';
import { loadDaily, saveDaily, type SavedDaily } from './storage/saved-daily';
import { loadFilters, saveFilters } from './storage/saved-filters';
import { loadHuntSettings, saveHuntSettings } from './storage/saved-hunt-settings';
import { loadPreferences, savePreferences, type Preferences } from './storage/saved-preferences';
import { loadSharedPhotos, saveSharedPhotos } from './storage/saved-shared-photos';
import { loadSurveySettings, saveSurveySettings } from './storage/saved-survey-settings';
import { listSurveys, recordSurvey } from './storage/survey-log';
import { useAttempts } from './storage/use-attempts';
import { useRecords } from './storage/use-records';

type Screen =
  | { name: 'home' | 'about' | 'account' | 'share-photo' | 'review' }
  | { name: 'daily'; date: string }
  | { name: 'settings' }
  | { name: 'bag-limits'; from: 'settings' | 'hunt-setup' }
  | { name: 'journal' }
  | { name: 'downloads' }
  | { name: 'privacy'; from: 'home' | 'about' | 'account' }
  | { name: 'credits' }
  | { name: 'starting-question' }
  | { name: 'outgrown' }
  | { name: 'challenge' }
  | { name: 'hunt-setup' }
  | { name: 'hunt'; hunt: Hunt; startedAt: Date; badgesBefore: readonly string[] }
  | {
      name: 'hunt-result';
      hunt: Hunt;
      past: readonly HuntedCard[];
      end: HuntEnd;
      badgesBefore: readonly string[];
    }
  | { name: 'survey-setup' }
  | { name: 'survey'; survey: Survey; startedAt: Date }
  | {
      name: 'survey-report';
      survey: Survey;
      startedAt: Date;
      seen: readonly SeenPhoto[];
      list: readonly Taxon[];
    }
  | { name: 'survey-result'; filed: FiledSurvey; badgesBefore: readonly string[] }
  | ({
      name: 'round';
      id: string;
      questions: Question[];
      earlier?: { cards: number; points: number };
    } & RoundContext)
  | ({ name: 'summary'; answers: AnsweredQuestion[] } & RoundContext);

interface RoundContext {
  mode: RoundMode;
  /** The birds that a challenge draws from. */
  birdSet: string | null;
  /** Whether learning mode has too little left to teach. */
  outgrown: boolean;
  /** The player's stats when the round began. */
  before: Stats;
}

const noManifests: PackManifest[] = [];
const noAttempts: Attempt[] = [];
const noHunts: SavedHunt[] = [];
const noSurveys: SavedSurvey[] = [];
const neverLegal: ReadonlySet<string> = new Set(
  federalRegulations.noBag.flatMap(({ taxa }) => taxa),
);
const noPhotos: ReadonlySet<string> = new Set();
const huntPlaces = {
  states: stateRegulations,
  closed: federalRegulations.noBag,
  regions,
  birds: collection,
};

/** The badges that a hunt or a survey has just earned, and the streak that it is part of. */
function describeResult({ badges, streak }: ModeAwards, before: readonly string[]): ResultAwards {
  return {
    badges: badges.filter(({ id, earned }) => earned && !before.includes(id)),
    streak: streak.current,
  };
}

function describeSelection(options: FilterOptions, filters: Filters): string {
  const listNames = (all: readonly { id: string; name: string }[], chosen: readonly string[]) =>
    all.filter(({ id }) => chosen.includes(id)).map(({ name }) => name);
  const packs = listNames(options.packs, filters.packs);
  const isEverywhere = filters.flyways.length === options.flyways.length;
  const flyways = isEverywhere ? ['All flyways'] : listNames(options.flyways, filters.flyways);
  return `${packs.join(', ')} · ${flyways.join(', ')}`;
}

function describeRewards(
  mode: RoundMode,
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
  const [savedDaily, setSavedDaily] = useState(loadDaily);
  const [sharedPhotos, setSharedPhotos] = useState(loadSharedPhotos);

  const manifests = packs.status === 'ready' ? packs.manifests : noManifests;
  const options = useMemo(() => listFilterOptions(manifests), [manifests]);
  const filters = useMemo(() => resolveFilters(options, savedFilters), [options, savedFilters]);
  const { attempts, addAttempt, reloadAttempts, forgetAttempts } = useAttempts();
  const {
    records: hunts,
    saveRecord: saveHunt,
    reloadRecords: reloadHunts,
    forgetRecords: forgetHunts,
  } = useRecords(listHunts, recordHunt);
  const {
    records: surveys,
    saveRecord: saveSurvey,
    reloadRecords: reloadSurveys,
    forgetRecords: forgetSurveys,
  } = useRecords(listSurveys, recordSurvey);
  /** Hunts since then belong to this session. */
  const [openedAt] = useState(() => new Date().toISOString());
  const [savedHunt, setSavedHunt] = useState(loadHuntSettings);
  const [surveySettings, setSurveySettings] = useState(loadSurveySettings);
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
  const [savedAwards, setSavedAwards] = useState(loadAwards);
  const [playerId] = useState(loadPlayerId);
  const { roundLength, startingLevel, suggestNames, showRewards } = preferences;
  const stats = useMemo(
    () =>
      measure(attempts ?? noAttempts, manifests, {
        savedAwards,
        level: startingLevel,
        lookAlikeGroups,
        hunts: hunts ?? noHunts,
        surveys: surveys ?? noSurveys,
      }),
    [attempts, hunts, surveys, manifests, savedAwards, startingLevel],
  );
  const huntAwards = useMemo(
    () => measureHunts(hunts ?? noHunts, huntPlaces, savedAwards.badges),
    [hunts, savedAwards],
  );
  const surveyAwards = useMemo(
    () => measureSurveys(surveys ?? noSurveys, savedAwards.badges),
    [surveys, savedAwards],
  );
  const awards = useMemo((): Awards => {
    const earned = [...huntAwards.badges, ...surveyAwards.badges].filter((badge) => badge.earned);
    const badges = new Set([...stats.awards.badges, ...earned.map(({ id }) => id)]);
    return { ...stats.awards, badges: [...badges] };
  }, [stats, huntAwards, surveyAwards]);
  useEffect(() => {
    if (Object.values(awards).some((ids: string[]) => ids.length > 0)) saveAwards(awards);
  }, [awards]);

  /** Takes over what the player's other devices know. */
  const onSynced = useCallback(
    async ({ profile, received }: SyncResult) => {
      setSavedAwards(profile.awards);
      setPreferences((current) => {
        if (current.startingLevel !== null || profile.startingLevel === null) return current;
        const updated = { ...current, startingLevel: profile.startingLevel };
        savePreferences(updated);
        return updated;
      });
      if (received > 0) await Promise.all([reloadAttempts(), reloadHunts(), reloadSurveys()]);
    },
    [reloadAttempts, reloadHunts, reloadSurveys],
  );
  const onCleared = useCallback(() => {
    saveAwards(noAwards);
    setSavedAwards(noAwards);
    setPreferences((current) => {
      const updated = { ...current, startingLevel: null };
      savePreferences(updated);
      return updated;
    });
    forgetAttempts();
    forgetHunts();
    forgetSurveys();
    setSharedPhotos([]);
    saveSharedPhotos([]);
  }, [forgetAttempts, forgetHunts, forgetSurveys]);
  const accountControl = useAccount({ player: playerId, onSynced, onCleared });
  const profile = useMemo((): Profile => ({ startingLevel, awards }), [startingLevel, awards]);
  const { account, syncNow } = accountControl;
  const isSignedIn = account !== null;
  /** Never during a round, so that nothing changes under the player's hands. */
  const maySync = isSignedIn && online && ['home', 'account'].includes(screen.name);
  const latestProfile = useRef(profile);
  useEffect(() => {
    latestProfile.current = profile;
  }, [profile]);
  useEffect(() => {
    if (maySync) syncNow(latestProfile.current).catch(console.error);
  }, [maySync, syncNow]);

  /** Also from outside the player's flyways, because typed names can be any bird. */
  const fullDeck = useMemo(() => buildDeck(manifests, selectAll(options)), [manifests, options]);
  const everyPhoto = fullDeck.photos;
  const usableForComparison = usablePhotos
    ? everyPhoto.filter(({ photo }) => usablePhotos.has(photo.imageUrl))
    : everyPhoto;
  /** Whether everything saved on the device has been read. */
  const isReady =
    attempts !== null &&
    hunts !== null &&
    surveys !== null &&
    (!usesDownloads || downloads.stored !== null);
  const now = new Date();
  const referenceDeck = useMemo(() => buildReferenceDeck(manifests), [manifests]);
  const knownBirds = listBirdStates(referenceDeck, stats, now.getTime());
  const today = toLocalDate(now);
  /** Everyone plays the same photos, whatever flyways and packs they turned on. */
  // A challenge that was started before midnight can be finished after it.
  const dailyDate = screen.name === 'daily' ? screen.date : today;
  const daily = savedDaily?.round.date === dailyDate ? savedDaily : null;
  const dailyProgress = daily && measureDaily(daily.round, attempts ?? noAttempts);
  const dailyQuestions = daily && toQuestions(daily.round, fullDeck, fullDeck.corrections);
  const playable = isPlayable(deck, roundLength);
  /** For the challenges. */
  const testedDeck = useMemo(() => onlyTested(deck), [deck]);
  const birdSets = useMemo(() => listBirdSets(testedDeck, lookAlikeGroups), [testedDeck]);
  /** The first set when the player's flyways and packs no longer have the saved one. */
  const birdSet = birdSets.find(({ id }) => id === savedChallenge.birds) ?? birdSets[0];
  /** The table of the place that the player chose last, once they have confirmed it. */
  const table = bagLimits.tables.find(({ region }) => region === bagLimits.region);
  const huntTable = table?.confirmed ? table : null;
  const huntRegion = huntTable?.region ?? null;
  const huntState = stateRegulations.find(({ region }) => region === huntRegion) ?? null;
  const huntRules = useMemo(
    (): HuntRules => ({
      bags: huntTable?.bags ?? [],
      closed: [...(huntState?.noBag ?? []), ...federalRegulations.noBag],
    }),
    [huntTable, huntState],
  );
  const huntDeck = useMemo(() => {
    const flyways =
      huntRegion === null || huntRegion === elsewhere
        ? filters.flyways
        : findFlyways(regions, huntRegion);
    const full = onlyTested(buildHuntDeck(manifests, flyways, collection));
    return usablePhotos ? onlyStored(full, usablePhotos) : full;
  }, [manifests, filters.flyways, huntRegion, usablePhotos]);
  const huntChoices = useMemo(() => listHuntChoices(huntDeck, huntRules), [huntDeck, huntRules]);
  /** With bags that this place has. */
  const huntSettings = { ...savedHunt, bags: resolveBags(huntChoices, savedHunt.bags) };
  const surveyPhotos = useMemo(
    () => listSurveyPhotos(testedDeck, { sexes: surveySettings.sexes }),
    [testedDeck, surveySettings.sexes],
  );
  const surveyValue = highestValue({ settings: surveySettings, suggestNames }, surveyPhotos);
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

  /** What to know about the confirmed limits before a hunt. */
  function describeLimitsWarning(): string | null {
    if (!huntTable) return null;
    if (huntTable.stored && isPastSeason(huntTable.stored.season, now)) {
      return 'These limits are from a past season. Compare them with the current regulations.';
    }
    return huntState && hasNewerLimits(huntTable, huntState)
      ? 'DuckDeck has newer limits for this place. You can switch to them on the page with the limits.'
      : null;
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

  function openHuntSetup() {
    setScreen({ name: 'hunt-setup' });
  }

  function startHunt() {
    if (!huntTable || huntChoices.length === 0) return;
    const hunt = planHunt(huntDeck, huntRules, huntSettings, {
      region: huntTable.region,
      player: stats.player,
      suggestNames,
    });
    setAnswersUnsaved(false);
    setScreen({ name: 'hunt', hunt, startedAt: new Date(), badgesBefore: awards.badges });
  }

  /** Saves a hunt as far as it went, so that it counts even when the app closes. */
  function updateHunt(
    hunt: Hunt,
    startedAt: Date,
    past: readonly HuntedCard[],
    end: HuntEnd | null,
  ): Promise<void> {
    const isStored = huntTable && huntState && isUnchanged(huntTable, huntState);
    const season = isStored ? huntState.season : null;
    const context = { player: playerId, season, startedAt, updatedAt: new Date() };
    return saveHunt(createSavedHunt(hunt, past, end, context));
  }

  function openSurveySetup() {
    setScreen({ name: 'survey-setup' });
  }

  function startSurvey() {
    const survey = planSurvey(testedDeck, surveySettings, { player: stats.player, suggestNames });
    if (survey.photos.length === 0) return;
    setAnswersUnsaved(false);
    setScreen({ name: 'survey', survey, startedAt: new Date() });
  }

  function finishSurvey(
    survey: Survey,
    startedAt: Date,
    seen: readonly SeenPhoto[],
    list: readonly Taxon[],
    report: SurveyReport,
  ) {
    const photos = seen.map(({ photo }) => photo);
    const filed = fileReport(survey, photos, list, report);
    const reportedAt = new Date();
    const answers = createSurveyAttempts(filed, {
      player: playerId,
      answeredAt: reportedAt,
      responseMs: seen.map(({ shownMs }) => shownMs),
    });
    const saved = createSavedSurvey(filed, { player: playerId, startedAt, reportedAt });
    Promise.all([...answers.map(addAttempt), saveSurvey(saved)]).catch(noteUnsaved);
    setScreen({ name: 'survey-result', filed, badgesBefore: awards.badges });
  }

  function noteUnsaved(error: unknown) {
    console.error(error);
    setAnswersUnsaved(true);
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
    const questions = createChallenge(testedDeck, birdSet, savedChallenge, {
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

  function changeDaily(changed: SavedDaily) {
    setSavedDaily(changed);
    saveDaily(changed);
  }

  function playDaily() {
    if (!daily || !dailyProgress || !dailyQuestions) return;
    setAnswersUnsaved(false);
    setScreen({
      name: 'round',
      id: daily.round.id,
      questions: dailyQuestions.filter((_, index) => !dailyProgress.answers[index]),
      earlier: { cards: dailyProgress.answered, points: dailyProgress.points },
      mode: 'id-challenge',
      birdSet: dailyBirdSet,
      outgrown: false,
      before: stats,
    });
  }

  function openDaily(date: string) {
    setScreen({ name: 'daily', date });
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
          huntable={huntDeck.photos.length > 0}
          surveyable={isSurveyable(surveyPhotos) || surveySettings.sexes}
          points={{
            learning: stats.modes.learning.points,
            'id-challenge': stats.modes['id-challenge'].points,
            'hunt-challenge': stats.modes['hunt-challenge'].points,
            'survey-challenge': stats.modes['survey-challenge'].points,
          }}
          knownBirds={knownBirds}
          streak={showRewards ? streak : 0}
          specialStreaks={showRewards ? specialStreaks : []}
          dailyPoints={dailyProgress?.isDone ? dailyProgress.points : null}
          onDaily={() => {
            openDaily(today);
          }}
          onLearn={startRound}
          onChallenge={openChallenge}
          onHunt={openHuntSetup}
          onSurvey={openSurveySetup}
          onJournal={() => {
            setScreen({ name: 'journal' });
          }}
          onSettings={openSettings}
          onDownloads={openDownloads}
          onAccount={() => {
            setScreen({ name: 'account' });
          }}
          onReview={() => {
            setScreen({ name: 'review' });
          }}
          onSharePhoto={() => {
            setScreen({ name: 'share-photo' });
          }}
          onPrivacy={() => {
            setScreen({ name: 'privacy', from: 'home' });
          }}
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
            setScreen({ name: 'bag-limits', from: 'settings' });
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
          onDone={screen.from === 'settings' ? openSettings : openHuntSetup}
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
          hunts={huntAwards}
          surveys={surveyAwards}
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
          onPrivacy={() => {
            setScreen({ name: 'privacy', from: 'about' });
          }}
          onDone={goHome}
        />
      );

    case 'privacy':
      return (
        <PrivacyScreen
          onDone={() => {
            setScreen({ name: screen.from });
          }}
        />
      );

    case 'account':
      return (
        <AccountScreen
          control={accountControl}
          profile={profile}
          answerCount={attempts?.length ?? 0}
          onPrivacy={() => {
            setScreen({ name: 'privacy', from: 'account' });
          }}
          onDone={goHome}
        />
      );

    case 'daily':
      return (
        <DailyScreen
          key={screen.date}
          date={screen.date}
          daily={daily}
          progress={dailyProgress}
          isPlayable={dailyQuestions !== null}
          birds={collection}
          session={account?.session ?? null}
          saveFailed={answersUnsaved}
          onLoaded={(round) => {
            changeDaily({ round, sentAs: null });
          }}
          onSent={(sentAs) => {
            if (daily) changeDaily({ ...daily, sentAs });
          }}
          onPlay={playDaily}
          onAccount={() => {
            setScreen({ name: 'account' });
          }}
          onDone={goHome}
        />
      );

    case 'share-photo':
      return (
        <SharePhotoScreen
          birds={collection}
          session={account?.session ?? null}
          shared={sharedPhotos}
          inGame={new Set(everyPhoto.map(({ photo }) => photo.sourceUrl))}
          onShared={(photo) => {
            const others = sharedPhotos.filter(
              ({ observation }) => observation !== photo.observation,
            );
            const changed = [photo, ...others];
            setSharedPhotos(changed);
            saveSharedPhotos(changed);
          }}
          onAccount={() => {
            setScreen({ name: 'account' });
          }}
          onDone={goHome}
        />
      );

    case 'review':
      return (
        <ReviewScreen
          birds={collection}
          session={account?.session ?? null}
          isSkillKnown={isSkillKnown(stats.player)}
          onAccount={() => {
            setScreen({ name: 'account' });
          }}
          onDone={goHome}
        />
      );

    case 'credits':
      return <CreditsScreen manifests={manifests} onDone={goHome} />;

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

    case 'hunt-setup':
      return (
        <HuntSetupScreen
          place={
            huntTable && {
              name: states.find(({ id }) => id === huntTable.region)?.name ?? 'your place',
              choices: huntChoices,
              warning: describeLimitsWarning(),
            }
          }
          settings={huntSettings}
          onChange={(changed) => {
            setSavedHunt(changed);
            saveHuntSettings(changed);
          }}
          onBagLimits={() => {
            setScreen({ name: 'bag-limits', from: 'hunt-setup' });
          }}
          onStart={startHunt}
          onBack={goHome}
        />
      );

    case 'hunt': {
      const { hunt, startedAt, badgesBefore } = screen;
      return (
        <HuntScreen
          key={hunt.id}
          hunt={hunt}
          names={collection}
          onBird={(past, end, responseMs) => {
            const hunted = past.at(-1);
            if (!hunted) return;
            const attempt = createHuntAttempt(hunted, toLimits(hunt.settings), {
              player: playerId,
              round: hunt.id,
              responseMs,
              answeredAt: new Date(),
            });
            // The hunt goes on when saving fails; the result tells the player.
            Promise.all([addAttempt(attempt), updateHunt(hunt, startedAt, past, end)]).catch(
              noteUnsaved,
            );
          }}
          onFinish={(past, end) => {
            if (past.length === 0) {
              openHuntSetup();
              return;
            }
            updateHunt(hunt, startedAt, past, end).catch(noteUnsaved);
            setScreen({ name: 'hunt-result', hunt, past, end, badgesBefore });
          }}
        />
      );
    }

    case 'hunt-result': {
      const { hunt, past, end } = screen;
      const all = hunts ?? noHunts;
      return (
        <HuntResultScreen
          hunt={hunt}
          past={past}
          end={end}
          sessionScore={totalScore(all.filter(({ startedAt }) => startedAt >= openedAt))}
          lifetimeScore={totalScore(all)}
          awards={showRewards ? describeResult(huntAwards, screen.badgesBefore) : null}
          saveFailed={answersUnsaved}
          onHuntAgain={startHunt}
          onChange={openHuntSetup}
          onLearn={startRound}
          onHome={goHome}
        />
      );
    }

    case 'survey-setup':
      return (
        <SurveySetupScreen
          settings={surveySettings}
          value={surveyValue}
          playable={isSurveyable(surveyPhotos)}
          onChange={(changed) => {
            setSurveySettings(changed);
            saveSurveySettings(changed);
          }}
          onStart={startSurvey}
          onBack={goHome}
        />
      );

    case 'survey': {
      const { survey, startedAt } = screen;
      return (
        <SurveyScreen
          key={survey.id}
          survey={survey}
          onDone={(seen) => {
            if (seen.length === 0) {
              openSurveySetup();
              return;
            }
            const photos = seen.map(({ photo }) => photo);
            const list = survey.settings.naming === 'list' ? drawList(photos, testedDeck) : [];
            setScreen({ name: 'survey-report', survey, startedAt, seen, list });
          }}
        />
      );
    }

    case 'survey-report': {
      const { survey, startedAt, seen, list } = screen;
      return (
        <SurveyReportScreen
          survey={survey}
          photoCount={seen.length}
          list={list}
          names={collection}
          onFile={(report) => {
            finishSurvey(survey, startedAt, seen, list, report);
          }}
          onQuit={openSurveySetup}
        />
      );
    }

    case 'survey-result':
      return (
        <SurveyResultScreen
          filed={screen.filed}
          lifetimeScore={stats.modes['survey-challenge'].points}
          awards={showRewards ? describeResult(surveyAwards, screen.badgesBefore) : null}
          saveFailed={answersUnsaved}
          onAgain={startSurvey}
          onChange={openSurveySetup}
          onLearn={startRound}
          onHome={goHome}
        />
      );

    case 'round':
      return (
        <RoundScreen
          key={screen.id}
          mode={screen.mode}
          questions={screen.questions}
          names={collection}
          {...(screen.earlier && { earlier: screen.earlier })}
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
            addAttempt(attempt).catch(noteUnsaved);
          }}
          onFinish={(answers) => {
            const { mode, birdSet: played, outgrown, before } = screen;
            if (isDaily(played)) {
              openDaily(savedDaily?.round.date ?? today);
              return;
            }
            setScreen({ name: 'summary', answers, mode, birdSet: played, outgrown, before });
          }}
          onQuit={() => {
            if (isDaily(screen.birdSet)) openDaily(savedDaily?.round.date ?? today);
            else goHome();
          }}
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
