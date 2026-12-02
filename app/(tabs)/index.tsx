// Today tab — the workout screen (08.7 · Тренировка, "Навигация"). Shows the current session, or
// the day picked through `workoutHref` (the `sessionId` param) — every session, completed and
// preview ones included, opens here with the tab bar rather than as a separate page. The current
// session (099, `useTodayWorkout`) is the one in progress, else the next day of the active
// mesocycle — a preview if that day isn't programmed yet. With no active mesocycle the tab invites
// planning one (08, "Сегодня") through the same creation-method sheet the `+` on 08.3 raises (123);
// once the active one has nothing left, it offers to finish it (052).
//
// A picked day is held in the tab's params and dropped by `unpinDay` when the Today tab is pressed
// again. Without that the params outlived everything that gave them meaning and the tab stuck on
// one workout until the app was restarted; see `unpinDay`.
//
// Set rows log and un-log through `useLogSet` / `useUnlogSet` (093). If another session is already
// `in_progress`, nothing is logged and an alert names it, with `Open` to go there (05). A logged
// set starts the rest before the next one — after an exercise's last set, before the next exercise
// (10.1 FR-5, GT-86, `restAfterLog`); finishing or skipping the workout drops whatever rest is left.
// An interval's rounds log and un-log by hand the same way, through `useLogRound` / `useUnlogRound`
// (10.1 FR-7, GT-89), and rest for the round's own rest. A time picked in a round is saved as the
// plan of the rounds it fills through `useSetRoundTime` (10.1 FR-9, GT-187).
//
// `Finish workout` finishes the session through `useFinishSession` (094) without a confirmation;
// the tab stays on it — pinned through the `sessionId` param, since the pick moves on — and the
// re-read session comes back read-only, with `Next workout` leading to the mesocycle's current
// session. Over it, once it is re-read, the Finish popup (GT-220, `FinishDialog`) sums up the day
// and leads on — after Skip workout too.
//
// The grid button opens the mesocycle overview (095, `MesoOverviewSheet`) over the shown session's
// mesocycle. A cell closes it and opens its day here: by `sessionId` when the session exists, else
// by week and day (`workoutSlotHref`) — a preview of a day not programmed yet.
//
// The header `⋯` opens the header menu (096) — a native menu out of the button itself (117), so
// its actions are wired here rather than raised as a sheet. Add exercise opens the exercise
// picker (`WorkoutExercisePickerSheet`, `add` — one exercise at a time, GT-179) and adds the picked
// exercise to the end of the session (`useAddExercises`, 048). Skip workout, once confirmed, skips every unfinished
// exercise and closes the session (`useSkipWorkout`, 049) and, like Finish, pins the tab to it,
// now read-only. Mesocycle history opens the mesocycle detail screen (08.9, 129).
//
// An exercise card's `⋯` opens the exercise menu (097, `WorkoutExerciseMenuSheet`) for that
// exercise. Its one-tap actions — add or remove a set, move, skip or unskip, delete — run through
// `useExerciseCommand`; Replace exercise opens the picker in `replace` mode, and the pick swaps the
// exercise (`useSwapExercise`, 047). Delete, Skip and — with logged sets — Replace are confirmed in
// the menu first.
//
// Stop mesocycle (052) opens `StopMesocycleSheet`, which stops the block once `END CYCLE` has been
// typed into it (`useStopMesocycle`); the tab then drops a picked day (`unpinDay`, GT-193), re-reads
// and, with no active mesocycle left, invites planning the next one. `Finish mesocycle` — the button under the last workout, and the
// action of the `Training cycle complete` EmptyState, so leaving that screen isn't a dead end — closes the
// block through `useFinishMesocycle` after a plain confirmation: it throws nothing away. The screen
// does not move afterwards — `Finish mesocycle` is replaced in place by `Copy current meso`
// (04, "Завершение мезоцикла"), which opens Flow C on the block that just ended. Stopping gets no
// such button: a block called off is a poor thing to build the next one from.
//
// Rename mesocycle (087) opens `RenameMesocycleSheet` prefilled with the block's current name;
// saving it renames the block (`useRenameMesocycle`) and the header's subtitle, the overview
// sheet and the Mesocycles list all re-read it.

import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';

import { BodyWeightSheet } from '@components/BodyWeightSheet';
import { MesoCreationMethodSheet } from '@components/MesoCreationMethodSheet';
import { RenameMesocycleSheet } from '@components/RenameMesocycleSheet';
import { StopMesocycleSheet } from '@components/StopMesocycleSheet';
import { DeloadIntroDialog } from '@components/DeloadIntroDialog';
import {
  isCarriedCommand,
  lastWorkingWeekOf,
  shouldShowEditCoachmark,
} from '@components/EditCoachmarkLogic';
import { FinishDialog } from '@components/FinishDialog';
import {
  buildFinishSummary,
  finishSummaryInput,
  type FinishAction,
} from '@components/FinishDialogLogic';
import { WelcomeDialog } from '@components/WelcomeDialog';
import {
  FINISH_MESOCYCLE_CONFIRMATION,
  formatInProgressConflict,
  intervalTimerOnLog,
  intervalTimerStartOf,
  timerLoggedRow,
  restAfterIntervalBlock,
  loggedSetKey,
  restAfterLog,
  shouldShowDeloadIntro,
  shouldShowRangesCoachmark,
  shouldShowWorkoutCoachmarks,
  todayEmptyCopy,
} from '@components/TodayScreenLogic';
import { useHandoffSheet } from '@components/useHandoffSheet';
import {
  exerciseDetailHref,
  exerciseHistoryHref,
  mesocycleDetailHref,
} from '@components/historyRoutes';
import { MesoOverviewSheet } from '@components/MesoOverviewSheet';
import {
  exerciseLogCounts,
  formatDeleteExerciseWarning,
  formatReplaceExerciseWarning,
  formatSkipExerciseWarning,
  type ExerciseMenuItem,
} from '@components/WorkoutExerciseMenuLogic';
import { WorkoutExercisePickerSheet } from '@components/WorkoutExercisePickerSheet';
import { formatWorkoutMenuTitle, SKIP_WORKOUT_WARNING } from '@components/WorkoutHeaderMenuLogic';
import { WorkoutScreen } from '@components/WorkoutScreen';
import {
  mesoGridCellHref,
  workoutHref,
  workoutPickFromParams,
  type WorkoutRouteParams,
} from '@components/workoutRoutes';
import { toExerciseId } from '@domain/catalog';
import { finishedMesocyclesNewestFirst } from '@domain/mesocycleLifecycle';
import { DEFAULT_WEIGHT_UNIT } from '@domain/weightUnit';
import { useAddExercises } from '@state/useAddExercises';
import {
  useExerciseCommand,
  useSwapExercise,
  type ExerciseCommand,
} from '@state/useExerciseCommand';
import { useFinishSession } from '@state/useFinishSession';
import { useIntervalTimerStore } from '@state/intervalTimerStore';
import { useRestTimerStore } from '@state/restTimerStore';
import { useFinishMesocycle, useStopMesocycle } from '@state/useMesocycleClosing';
import { useRenameMesocycle } from '@state/useRenameMesocycle';
import { useChangeMesocycleLength } from '@state/useChangeMesocycleLength';
import { useMesoGrid } from '@state/useMesoGrid';
import { useMesocycles } from '@state/useMesocycles';
import { useMarkOnboardingSeen, useOnboardingFlags } from '@state/useOnboardingFlags';
import { useHideCeilingTip } from '@state/useHideCeilingTip';
import { useSetNoHeavierAvailable } from '@state/useSetNoHeavierAvailable';
import { useStoreReviewPrompt } from '@state/useStoreReviewPrompt';
import { useLogRound, useSetRoundTime, useUnlogRound } from '@state/useRoundLogging';
import { useLogSet, useUnlogSet } from '@state/useSetLogging';
import { useSetBodyWeight } from '@state/useSetBodyWeight';
import { useLogConflictCheck } from '@state/useLogConflictCheck';
import { useSkipWorkout } from '@state/useSkipWorkout';
import { useTodayWorkout } from '@state/useWorkoutSession';
import { loadErrorOf } from '@state/loadError';
import { useRestCoachmarkPending } from '@state/useRestNotifications';
import type { LogRoundResult } from '@usecases/roundLogging';
import type { SessionFinishResult } from '@usecases/sessionFinish';
import type { InProgressConflict } from '@usecases/sessionStart';
import type { LogSetResult } from '@usecases/setLogging';
import type { WorkoutExercise } from '@usecases/workoutSession';

/**
 * The one method of this tab's navigation object the screen uses. React Navigation's
 * `BottomTabNavigationProp` isn't importable here — expo-router vendors the navigators instead of
 * depending on `@react-navigation/bottom-tabs`, so there is no package to take the type from, and
 * reaching into `expo-router/build` for it would tie this screen to that build layout.
 */
type TodayTabNavigation = {
  addListener: (event: 'tabPress', listener: () => void) => () => void;
};

export default function TodayScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<WorkoutRouteParams>();
  const { sessionId } = params;
  const query = useTodayWorkout(workoutPickFromParams(params));
  const logSet = useLogSet();
  const unlogSet = useUnlogSet();
  const logRound = useLogRound();
  const unlogRound = useUnlogRound();
  const setRoundTime = useSetRoundTime();
  const setNoHeavierAvailable = useSetNoHeavierAvailable();
  const hideCeilingTip = useHideCeilingTip();
  const finishSession = useFinishSession();
  const storeReviewPrompt = useStoreReviewPrompt();
  const startRest = useRestTimerStore((s) => s.start);
  const stopRest = useRestTimerStore((s) => s.stop);
  const noteLogged = useRestTimerStore((s) => s.noteLogged);
  const clearRest = useRestTimerStore((s) => s.clear);
  const finishedBlock = useIntervalTimerStore((s) => s.finished);
  const skipWorkout = useSkipWorkout();
  const checkLogConflict = useLogConflictCheck();
  const addExercises = useAddExercises();
  const exerciseCommand = useExerciseCommand();
  const swapExercise = useSwapExercise();
  const setBodyWeight = useSetBodyWeight();
  const finishMesocycle = useFinishMesocycle();
  const stopMesocycle = useStopMesocycle();
  const renameMesocycle = useRenameMesocycle();
  // For the creation-method sheet's second row — whether there is anything to copy at all — and for
  // the empty Today's wording: `first` rather than `next` cycle when there has never been one.
  const mesocycles = useMesocycles();
  const methodSheet = useHandoffSheet();
  // The Welcome dialog (GT-37, 08.11): up until `Got it` has been written, not merely tapped, and
  // never before the flags have been read — a dialog that flashed and went would be worse than one
  // that waits a frame.
  const onboarding = useOnboardingFlags();
  const markOnboardingSeen = useMarkOnboardingSeen();
  // The first-workout tour (GT-42, 08.11) — after the Welcome dialog, on a live non-deload session.
  // `Got it` and `Skip` both end it, and the flags are written when it ends, not when it opens, so
  // an app killed halfway shows it again.
  const coachmarkSession =
    query.data?.kind === 'session'
      ? { mode: query.data.model.mode, isDeload: query.data.model.header.isDeload }
      : undefined;
  const showCoachmarks = shouldShowWorkoutCoachmarks(onboarding.data, coachmarkSession);
  // The one on the weight ranges (GT-215): a step of its own, once per user.
  const showRangesCoachmark = shouldShowRangesCoachmark(onboarding.data, coachmarkSession);
  const restCoachmarkPending = useRestCoachmarkPending();
  // The first-deload popup (GT-43, 08.11): the deload session is left out of the tour above, and
  // gets this instead — once, written when `Got it` is tapped, like the others.
  const showDeloadIntro = shouldShowDeloadIntro(
    onboarding.data,
    query.data?.kind === 'session'
      ? { mode: query.data.model.mode, isDeload: query.data.model.header.isDeload }
      : undefined,
  );
  const model = query.data?.kind === 'session' ? query.data.model : undefined;
  // The block the `Training cycle complete` EmptyState would finish — there's no session model to read it
  // from, since the tab has no session left to show.
  const allDoneMesoId = query.data?.kind === 'allDone' ? query.data.mesoId : undefined;
  const currentSessionId = model?.sessionId;
  const [isGridOpen, setIsGridOpen] = useState(false);
  const [isAddExerciseOpen, setIsAddExerciseOpen] = useState(false);
  // The exercise Replace was picked for — the picker that opens next has to know which exercise
  // it replaces, and the menu it was picked in is gone by then.
  const [menuExercise, setMenuExercise] = useState<WorkoutExercise | undefined>(undefined);
  const [isReplaceOpen, setIsReplaceOpen] = useState(false);
  // The Stop mesocycle sheet and the phrase typed into it (052) — cleared on every opening, so a
  // half-typed `END MES` from a cancelled attempt never sits there waiting to be completed.
  const [isStopOpen, setIsStopOpen] = useState(false);
  const [stopText, setStopText] = useState('');
  // The Rename mesocycle sheet and the name being typed into it (087) — prefilled with the current
  // name on every opening, since renaming is usually an edit of what is there, not a fresh title.
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [renameText, setRenameText] = useState('');
  // The body weight sheet (105) opens from the Weight cell of a bodyweight exercise, never by
  // itself: that cell stays on screen, so closing the sheet costs nothing and is never a dead end.
  const [bodyWeightText, setBodyWeightText] = useState('');
  const [isBodyWeightOpen, setIsBodyWeightOpen] = useState(false);
  const grid = useMesoGrid(model?.mesoId);
  const changeLength = useChangeMesocycleLength();
  // The day Finish or Skip workout just closed (GT-220): the popup over it waits for the re-read
  // read-only session and the grid, and goes when its button is tapped.
  const [closedDay, setClosedDay] = useState<SessionFinishResult | undefined>(undefined);
  const finishInput =
    closedDay === undefined ? undefined : finishSummaryInput(closedDay, model, grid.data);
  const finishSummary = finishInput === undefined ? undefined : buildFinishSummary(finishInput);
  // The edit coachmark (GT-224): the card the first edit that carries over changed. Only while the
  // coachmark may show — once per install, on a live working week that has another after it, and
  // not while the rest coachmark is waiting on the capsule.
  const editCoachmarkOn =
    !restCoachmarkPending &&
    shouldShowEditCoachmark(
      onboarding.data,
      model === undefined
        ? undefined
        : {
            mode: model.mode,
            isDeload: model.header.isDeload,
            weekNumber: model.header.weekNumber,
          },
      grid.data !== undefined && grid.data.mesoId === model?.mesoId
        ? lastWorkingWeekOf(grid.data.weeks)
        : undefined,
    );
  // Remembered for every carried edit, and ringed only while `editCoachmarkOn` holds — decided at
  // render, not at the tap: an edit made before the block's grid was read must not be lost.
  const [editedCard, setEditedCard] = useState<string | undefined>(undefined);
  /** An edit that carries over has landed on this card. */
  function noteCarriedEdit(sessionExerciseId: string | undefined) {
    if (sessionExerciseId !== undefined) {
      setEditedCard(sessionExerciseId);
    }
  }
  const emptyReason =
    query.data?.kind === 'session' ? 'unavailable' : (query.data?.kind ?? 'unavailable');
  const navigation = useNavigation<TodayTabNavigation>();

  /**
   * Drops the picked day, so the tab means "the current session" again.
   *
   * The pin is what made Today stick: `Finish workout` writes the finished session's id into the
   * tab's params on purpose, and nothing used to take it out again. `workoutPickFromParams` gives
   * that id priority over everything, so after the last workout of a block the tab went on showing
   * it — through tab switches, and past the moment the block itself was finished — until the app
   * was restarted and the route params went with it (Artem, 24.09.2026).
   *
   * Leaving and coming back is the rule, with one exception. Finishing the block deliberately does
   * *not* release it: standing on the workout you just finished is the point, and that is where
   * `Copy current meso` — and, later, the block's history — is offered from. Stopping the block
   * does (GT-193): it offers nothing on that workout, which would be left a dead end.
   *
   * It replaces the route rather than clearing the params on it. `setParams` does update the
   * navigator's own state — the route really does come back as `index:{}` — but expo-router reads
   * these through its own store, and that store is not updated by a bare `SET_PARAMS`: the screen
   * never re-rendered and went on showing the day it was already on. Verified on the device by
   * logging the navigator state on both sides of the call (24.09.2026). `replace` goes through
   * the same path as every other navigation here, so the store and the screen both follow.
   */
  function unpinDay() {
    router.replace('/');
  }

  // Coming back to Today through the tab bar means today, not the day that was open when the tab
  // was last left. `tabPress` rather than losing focus: focus is also lost by pushing a screen
  // from inside the tab — an exercise's history, opened from a workout — and clearing the pick
  // there would drop the user off the workout they were reading on the way back.
  useEffect(
    () => navigation.addListener('tabPress', unpinDay),
    // `unpinDay` only ever replaces the route with the same bare href, so re-subscribing as it is
    // re-created each render would churn listeners for no reason.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [navigation],
  );

  /**
   * Pins the tab to the shown session before an action that ends it (Finish, Skip): the
   * current-session pick moves on to the next day, but the screen stays put and turns read-only.
   */
  function pinCurrentSession() {
    if (sessionId === undefined && currentSessionId !== undefined) {
      router.setParams({ sessionId: currentSessionId });
    }
  }

  /**
   * Skip workout (049), from the header menu. It can't be undone and skips every unfinished
   * exercise, dropping whatever wasn't logged in them, so it warns about that first — the same way
   * the Mesocycles tab gates Delete.
   */
  function confirmSkipWorkout() {
    Alert.alert('Skip workout?', SKIP_WORKOUT_WARNING, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Skip',
        style: 'destructive',
        onPress: () => {
          if (currentSessionId === undefined) {
            return;
          }
          pinCurrentSession();
          skipWorkout.mutate(currentSessionId, {
            onSuccess: (result) => {
              clearRest();
              setClosedDay(result);
            },
            onError: () => Alert.alert("Couldn't skip the workout", 'Try again.'),
          });
        },
      },
    ]);
  }

  /** Finish mesocycle (052), from the last workout or the `Training cycle complete` EmptyState. */
  function confirmFinishMesocycle(mesoId: string) {
    Alert.alert('Finish training cycle?', FINISH_MESOCYCLE_CONFIRMATION, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Finish',
        onPress: () =>
          finishMesocycle.mutate(mesoId, {
            // Nothing navigates: the screen stays on the workout it was on, and `Finish mesocycle`
            // is replaced in place by `Plan a new cycle` / `Copy current meso` once the re-read
            // model comes back (Artem, 24.09.2026 — a finished block is still worth standing on).
            // The screen scrolls down to them by itself, and the header says `Cycle finished`
            // (GT-279): without either, the day read as a screen that hadn't updated.
            onError: () => Alert.alert("Couldn't finish the training cycle", 'Try again.'),
          }),
      },
    ]);
  }

  /**
   * What a logged row — a set, or an interval's round (GT-89) — does next. The rest before the
   * next row starts by itself (GT-86) — after the last row, before the next exercise; once the
   * workout has nothing left none does and any rest left is over; a correction leaves it be. A
   * conflict with another session in progress names it, with Open to go there.
   */
  function afterLog(
    exercise: WorkoutExercise,
    rowNumber: number,
    result: LogSetResult | LogRoundResult,
  ) {
    if (result.kind === 'logged') {
      // A round rests for the rest it was logged with — its field may hold a picked time (GT-90).
      const rest = restAfterLog(
        model?.exercises ?? [],
        exercise,
        rowNumber,
        useRestTimerStore.getState().loggedSets,
        'roundLog' in result ? result.roundLog.restSec : undefined,
      );
      noteLogged(loggedSetKey(exercise.sessionExerciseId, rowNumber));
      // Never over a running interval timer (FR-6, GT-233) — a log beside one ends it first.
      if (rest.kind === 'start' && useIntervalTimerStore.getState().active === null) {
        startRest(rest.rest);
      } else if (rest.kind === 'stop') {
        stopRest();
      }
      return;
    }
    showInProgressConflict(result);
  }

  /** Another workout is in progress: this one can't log until it is finished — Open goes there. */
  function showInProgressConflict(conflict: InProgressConflict) {
    Alert.alert(formatInProgressConflict(conflict), undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Open', onPress: () => router.navigate(workoutHref(conflict.inProgressSessionId)) },
    ]);
  }

  // The interval timer's summary was put away after its last round: the rest before the next
  // exercise starts, as after a round logged by hand (10.1 FR-6, GT-98).
  useEffect(() => {
    if (finishedBlock === null || model === undefined) {
      return;
    }
    useIntervalTimerStore.getState().clearFinished();
    const rest = restAfterIntervalBlock(model.exercises, finishedBlock);
    noteLogged(loggedSetKey(finishedBlock.sessionExerciseId, finishedBlock.roundNumber));
    if (rest?.kind === 'start') {
      startRest(rest.rest);
    } else if (rest?.kind === 'stop') {
      stopRest();
    }
  }, [finishedBlock, model, noteLogged, startRest, stopRest]);

  /**
   * Runs `log` — a set or round `rowNumber` of `exercise`, logged or un-logged by hand — once no
   * interval timer is left running: one is ended early first, if the user agrees (10.1 FR-6,
   * GT-233). Only one timer runs at a time, a log starts a rest, and a row the timer has just logged
   * itself is left to it (`timerLoggedRow`).
   */
  function logStoppingIntervalTimer(
    exercise: WorkoutExercise,
    rowNumber: number | undefined,
    log: () => void,
  ) {
    const timers = useIntervalTimerStore.getState();
    const onLog = intervalTimerOnLog(timers.active, Date.now());
    if (onLog.kind === 'none') {
      log();
      return;
    }
    if (onLog.kind === 'close') {
      timers.close();
      log();
      return;
    }
    Alert.alert(onLog.title, onLog.message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: onLog.stopLabel,
        style: 'destructive',
        onPress: () => {
          // As End early on its screen: the rounds it leaves are logged by GT-98.
          const store = useIntervalTimerStore.getState();
          store.endEarly();
          const stopped = useIntervalTimerStore.getState().active;
          store.close();
          if (!timerLoggedRow(stopped, exercise.sessionExerciseId, rowNumber)) {
            log();
          }
        },
      },
    ]);
  }

  // The day's exercises, inactive in the Add and Replace pickers: a day takes each once (GT-155).
  const inDayIds = (model?.exercises ?? []).map((exercise) => toExerciseId(exercise.exerciseId));

  function showSaveError() {
    Alert.alert("Couldn't save the set", 'Try again.');
  }

  function showExerciseError() {
    Alert.alert("Couldn't update the exercise", 'Try again.');
  }

  /**
   * An action picked in an exercise card's `⋯` menu (097). Three of them ask first — Delete and,
   * with logged sets, Replace are destructive; Skip says what it keeps and what it skips — and the
   * command runs only once the confirmation is accepted. The rest are one tap.
   */
  function runExerciseMenuAction(exercise: WorkoutExercise, item: ExerciseMenuItem) {
    const confirm = (
      title: string,
      message: string,
      action: { text: string; destructive: boolean; onPress: () => void },
    ) =>
      Alert.alert(title, message, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: action.text,
          style: action.destructive ? 'destructive' : 'default',
          onPress: action.onPress,
        },
      ]);

    const runCommand = (command: ExerciseCommand) => {
      if (currentSessionId === undefined) {
        return;
      }
      exerciseCommand.mutate(
        {
          command,
          ref: { sessionId: currentSessionId, sessionExerciseId: exercise.sessionExerciseId },
        },
        {
          onSuccess: () => {
            if (isCarriedCommand(command)) {
              noteCarriedEdit(exercise.sessionExerciseId);
            }
          },
          onError: showExerciseError,
        },
      );
    };

    switch (item) {
      case 'replace': {
        const openPicker = () => {
          setMenuExercise(exercise);
          setIsReplaceOpen(true);
        };
        if (!exercise.hasLoggedSets) {
          openPicker();
          return;
        }
        confirm(
          'Replace exercise?',
          formatReplaceExerciseWarning(exercise.name, exerciseLogCounts(exercise)),
          { text: 'Replace', destructive: true, onPress: openPicker },
        );
        return;
      }
      case 'skip':
        confirm('Skip exercise?', formatSkipExerciseWarning(exerciseLogCounts(exercise)), {
          text: 'Skip',
          destructive: false,
          onPress: () => runCommand('skip'),
        });
        return;
      case 'delete':
        confirm(
          'Delete exercise?',
          formatDeleteExerciseWarning(
            exerciseLogCounts(exercise),
            model !== undefined && !model.header.isDeload,
          ),
          {
            text: 'Delete',
            destructive: true,
            onPress: () => runCommand('delete'),
          },
        );
        return;
      default:
        runCommand(item);
    }
  }

  /** The body weight belongs to the mesocycle, not the session (105). */
  function saveBodyWeight(bodyWeight: number) {
    if (model === undefined) {
      return;
    }
    setBodyWeight.mutate(
      { mesoId: model.mesoId, bodyWeight },
      { onError: () => Alert.alert("Couldn't save your body weight", 'Try again.') },
    );
  }

  function replaceExercise(exercise: WorkoutExercise, exerciseId: string) {
    if (currentSessionId === undefined) {
      return;
    }
    swapExercise.mutate(
      { sessionId: currentSessionId, sessionExerciseId: exercise.sessionExerciseId, exerciseId },
      {
        onSuccess: (swapped) => noteCarriedEdit(swapped.id),
        onError: showExerciseError,
      },
    );
  }

  /** The Finish popup's button: it closes the popup, then does what it says. */
  function runFinishAction(action: FinishAction) {
    // The rating prompt (GT-245) waits for the popup to go, and never over Finish cycle's confirm.
    if (closedDay !== undefined && action !== 'finishCycle') {
      storeReviewPrompt.mutate(closedDay.session);
    }
    setClosedDay(undefined);
    if (action === 'nextWorkout' && model?.nextSessionId !== undefined) {
      router.navigate(workoutHref(model.nextSessionId));
    } else if (action === 'finishCycle' && model !== undefined) {
      confirmFinishMesocycle(model.mesoId);
    }
  }

  return (
    <>
      <FinishDialog summary={finishSummary} onAction={runFinishAction} />
      <WelcomeDialog
        visible={onboarding.data !== undefined && !onboarding.data.welcomeSeen}
        onDismiss={() => markOnboardingSeen.mutate('welcomeSeen')}
      />
      <DeloadIntroDialog
        visible={showDeloadIntro}
        onDismiss={() => markOnboardingSeen.mutate('deloadIntroSeen')}
      />
      <WorkoutScreen
        model={model}
        isPending={query.isPending}
        loadError={loadErrorOf(query)}
        coachmarks={{
          visible: showCoachmarks,
          rangesVisible: showRangesCoachmark && !restCoachmarkPending,
          ...(onboarding.data !== undefined ? { seen: onboarding.data } : {}),
          ...(editCoachmarkOn && editedCard !== undefined ? { editedCard } : {}),
          onFinish: (flags) => markOnboardingSeen.mutate(flags),
        }}
        onOpenGrid={() => setIsGridOpen(true)}
        menuActions={{
          addExercise: () => setIsAddExerciseOpen(true),
          skipWorkout: confirmSkipWorkout,
          renameMesocycle: () => {
            setRenameText(model?.header.mesocycleName ?? '');
            setIsRenameOpen(true);
          },
          mesocycleHistory: () => {
            if (model !== undefined) {
              router.push(mesocycleDetailHref(model.mesoId));
            }
          },
          stopMesocycle: () => {
            setStopText('');
            setIsStopOpen(true);
          },
        }}
        // The card's history button opens the exercise's own screen, on Overview — 08.6 asks
        // for exactly that from a workout: its last-session block is the quick check you came
        // for, and History is one tap further in from there.
        onOpenExerciseHistory={(exercise) => router.push(exerciseHistoryHref(exercise.exerciseId))}
        onOpenExercise={(exercise) => router.push(exerciseDetailHref(exercise.exerciseId))}
        onExerciseMenuAction={runExerciseMenuAction}
        isSaving={
          logSet.isPending || unlogSet.isPending || logRound.isPending || unlogRound.isPending
        }
        onBodyWeightChange={saveBodyWeight}
        onRequestBodyWeight={() => setIsBodyWeightOpen(true)}
        onLogSet={(exercise, setNumber, entry) => {
          if (currentSessionId === undefined) {
            return;
          }
          const sessionId = currentSessionId;
          logStoppingIntervalTimer(exercise, undefined, () =>
            logSet.mutate(
              {
                ref: { sessionId, sessionExerciseId: exercise.sessionExerciseId, setNumber },
                entry,
              },
              {
                onSuccess: (result) => afterLog(exercise, setNumber, result),
                onError: showSaveError,
              },
            ),
          );
        }}
        onLogRound={(exercise, roundNumber, entry) => {
          if (currentSessionId === undefined) {
            return;
          }
          const sessionId = currentSessionId;
          logStoppingIntervalTimer(exercise, roundNumber, () =>
            logRound.mutate(
              {
                ref: { sessionId, sessionExerciseId: exercise.sessionExerciseId, roundNumber },
                entry,
              },
              {
                onSuccess: (result) => afterLog(exercise, roundNumber, result),
                onError: showSaveError,
              },
            ),
          );
        }}
        onUnlogRound={(exercise, roundNumber) => {
          if (currentSessionId === undefined) {
            return;
          }
          const sessionId = currentSessionId;
          logStoppingIntervalTimer(exercise, undefined, () =>
            unlogRound.mutate(
              { sessionId, sessionExerciseId: exercise.sessionExerciseId, roundNumber },
              { onError: showSaveError },
            ),
          );
        }}
        onSetRoundTime={(exercise, column, roundNumbers, sec) => {
          if (currentSessionId === undefined) {
            return;
          }
          setRoundTime.mutate(
            {
              ref: { sessionId: currentSessionId, sessionExerciseId: exercise.sessionExerciseId },
              column,
              roundNumbers,
              sec,
            },
            { onError: showSaveError },
          );
        }}
        onStartIntervalTimer={(exercise, rounds) => {
          if (currentSessionId === undefined) {
            return;
          }
          const start = intervalTimerStartOf(currentSessionId, exercise, rounds);
          if (start === undefined) {
            return;
          }
          // Its rounds are logged as it runs, so it meets the rule a Log does before it starts: with
          // another workout in progress they couldn't be saved, and it doesn't start (GT-259). The
          // check is a read away, so a second tap meanwhile is dropped rather than starting twice.
          if (checkLogConflict.isPending) {
            return;
          }
          checkLogConflict.mutate(currentSessionId, {
            onSuccess: (conflict) => {
              if (conflict !== null) {
                showInProgressConflict(conflict);
                return;
              }
              useIntervalTimerStore.getState().start(start);
              router.push('/interval-timer');
            },
            onError: showSaveError,
          });
        }}
        onOpenIntervalTimer={() => router.push('/interval-timer')}
        onUnlogSet={(exercise, setNumber) => {
          if (currentSessionId === undefined) {
            return;
          }
          const sessionId = currentSessionId;
          logStoppingIntervalTimer(exercise, undefined, () =>
            unlogSet.mutate(
              { sessionId, sessionExerciseId: exercise.sessionExerciseId, setNumber },
              { onError: showSaveError },
            ),
          );
        }}
        onSetNoHeavierAvailable={(exercise) =>
          setNoHeavierAvailable.mutate(
            { id: toExerciseId(exercise.exerciseId), value: true },
            { onError: showSaveError },
          )
        }
        onHideCeilingTip={(exercise) =>
          hideCeilingTip.mutate(toExerciseId(exercise.exerciseId), { onError: showSaveError })
        }
        isFinishing={finishSession.isPending}
        onFinish={() => {
          if (currentSessionId === undefined) {
            return;
          }
          pinCurrentSession();
          finishSession.mutate(currentSessionId, {
            onSuccess: (result) => {
              clearRest();
              setClosedDay(result);
            },
            onError: () => Alert.alert("Couldn't finish the workout", 'Try again.'),
          });
        }}
        onOpenNext={(nextSessionId) => router.navigate(workoutHref(nextSessionId))}
        onFinishMesocycle={() => {
          if (model !== undefined) {
            confirmFinishMesocycle(model.mesoId);
          }
        }}
        onCopyMesocycle={() => {
          if (model !== undefined) {
            router.push({
              pathname: '/meso-editor/copy',
              params: { sourceMesoId: model.mesoId },
            });
          }
        }}
        onPlanNewCycle={methodSheet.open}
        isFinishingMesocycle={finishMesocycle.isPending}
        fallback={{
          ...todayEmptyCopy(
            emptyReason,
            mesocycles.data === undefined || mesocycles.data.length > 0,
          ),
          onAction: () => {
            if (emptyReason === 'noActiveMesocycle') {
              // The same sheet the `+` on 08.3 raises, not Flow A directly: no block is *running*
              // here, but finished ones may well exist to copy — which is the most common way the
              // next block starts (04, Flow C).
              methodSheet.open();
            } else if (allDoneMesoId !== undefined) {
              confirmFinishMesocycle(allDoneMesoId);
            } else {
              router.navigate('/mesocycles');
            }
          },
        }}
      />
      <MesoCreationMethodSheet
        visible={methodSheet.visible}
        animated={methodSheet.animated}
        onClose={methodSheet.close}
        canCopy={finishedMesocyclesNewestFirst(mesocycles.data ?? []).length > 0}
        onCreateFromTemplate={methodSheet.choose(() => router.push('/meso-editor/template'))}
        onCreateFromScratch={methodSheet.choose(() => router.push('/meso-editor/new'))}
        onCopyMesocycle={methodSheet.choose(() => router.push('/meso-editor/copy'))}
      />
      <MesoOverviewSheet
        visible={isGridOpen}
        onClose={() => setIsGridOpen(false)}
        grid={grid.data}
        openSessionId={currentSessionId}
        onOpenCell={(cell) => {
          setIsGridOpen(false);
          if (grid.data !== undefined) {
            router.navigate(mesoGridCellHref(grid.data.mesoId, cell));
          }
        }}
        onChangeLength={(lengthWeeks) => {
          if (grid.data !== undefined) {
            changeLength.mutate(
              { mesoId: grid.data.mesoId, lengthWeeks },
              {
                // A day shown past the new last week (a preview picked in the grid) is gone: back
                // to today's.
                onSuccess: () => {
                  if (model !== undefined && model.header.weekNumber > lengthWeeks) {
                    unpinDay();
                  }
                },
              },
            );
          }
        }}
        lengthChanging={changeLength.isPending}
      />
      <StopMesocycleSheet
        visible={isStopOpen}
        onClose={() => setIsStopOpen(false)}
        mesocycleName={model?.header.mesocycleName ?? ''}
        value={stopText}
        onChangeValue={setStopText}
        onConfirm={() => {
          if (model === undefined) {
            return;
          }
          setIsStopOpen(false);
          stopMesocycle.mutate(model.mesoId, {
            // Unlike Finish, Stop releases a picked day (GT-193): the day it stood on reads in
            // history mode now, with nothing to act on — Stop has no Copy current meso to offer
            // there — so the tab goes back to the current session, and with no active block left
            // that invites planning the next one. A rest running or run out goes with the session it
            // belonged to, its notification too, as after Skip and Finish (GT-261).
            onSuccess: () => {
              clearRest();
              unpinDay();
            },
            onError: () => Alert.alert("Couldn't stop the training cycle", 'Try again.'),
          });
        }}
        isStopping={stopMesocycle.isPending}
      />
      <RenameMesocycleSheet
        visible={isRenameOpen}
        onClose={() => setIsRenameOpen(false)}
        value={renameText}
        onChangeValue={setRenameText}
        onSave={(name) => {
          if (model === undefined) {
            return;
          }
          setIsRenameOpen(false);
          renameMesocycle.mutate(
            { mesoId: model.mesoId, name },
            { onError: () => Alert.alert("Couldn't rename the training cycle", 'Try again.') },
          );
        }}
        isSaving={renameMesocycle.isPending}
      />
      <WorkoutExercisePickerSheet
        mode="add"
        inDayIds={inDayIds}
        visible={isAddExerciseOpen}
        title="Add exercise"
        caption={model ? formatWorkoutMenuTitle(model.header) : ''}
        onClose={() => setIsAddExerciseOpen(false)}
        onSelect={(exerciseId) => {
          if (currentSessionId === undefined) {
            return;
          }
          addExercises.mutate(
            { sessionId: currentSessionId, exerciseIds: [exerciseId] },
            {
              onSuccess: (added) => noteCarriedEdit(added[0]?.id),
              onError: () => Alert.alert("Couldn't add the exercise", 'Try again.'),
            },
          );
        }}
      />
      <BodyWeightSheet
        visible={isBodyWeightOpen}
        onClose={() => setIsBodyWeightOpen(false)}
        value={bodyWeightText}
        onChangeValue={setBodyWeightText}
        onSave={(bodyWeight) => {
          saveBodyWeight(bodyWeight);
          setBodyWeightText('');
          setIsBodyWeightOpen(false);
        }}
        isSaving={setBodyWeight.isPending}
        weightUnit={model?.weightUnit ?? DEFAULT_WEIGHT_UNIT}
      />
      <WorkoutExercisePickerSheet
        mode="replace"
        inDayIds={inDayIds}
        visible={isReplaceOpen}
        title="Replace exercise"
        caption={menuExercise?.name ?? ''}
        onClose={() => setIsReplaceOpen(false)}
        onSelect={(exerciseId) => {
          if (menuExercise !== undefined) {
            replaceExercise(menuExercise, exerciseId);
          }
        }}
      />
    </>
  );
}
