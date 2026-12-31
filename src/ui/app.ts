import { answerOf } from '../core/arith';
import { localDate } from '../core/days';
import { focusAnswer, focusScratch, initialEntry, markWrong, pressKey, setScratch, type EntryState, type Key } from '../core/entry';
import { maxAnswerLength } from '../core/levels';
import { FACTOR_SHARE, isStacked } from '../core/stacked';
import type { OpKey, Progress } from '../core/progress';
import type { Rng } from '../core/rng';
import { BLOCK_SHARE } from '../core/blocks';
import { isTapProblem } from '../core/blockTables';
import { decideRobo, initialRoboMemory, welcomeWords, type BigMoment, type RoboOutcome } from '../core/robo';
import { nextProblem, recordResult, RECENT_LIMIT, type AttemptInput } from '../core/session';
import { NUMBER_SHARE } from '../core/sense';
import { isBuildProblem, MONEY_SHARE, MONEY_TABLE_MAX, passCoins } from '../core/money';
import { purseLeft } from '../core/purse';
import { renderMoneyProblem, renderTray } from './moneyProblemView';
import { SHAPE_SHARE } from '../core/shapes';
import { hintLimit, revealState, solve, type RevealState, type Step } from '../core/solver';
import type { Problem } from '../core/types';
import { makeOffer, moveIn, nextMoveIn, pickCheer, picksOwed, placeItem } from '../core/world';
import type { ProgressStore } from '../storage';
import { el } from './dom';
import { shake } from './feedback';
import { createHintBubble } from './hintBubble';
import { renderBlankProblem } from './blankProblemView';
import { renderBlockProblem, renderChoices } from './blockProblemView';
import { renderSenseProblem } from './senseProblemView';
import { renderHorizontalProblem } from './horizontalProblemView';
import { createInstallTip, shouldShowInstallTip } from './installTip';
import { createNumberPad, keyFromKeyboard } from './numberPad';
import { fitPicture, renderFrames, renderPicture } from './pictureView';
import { renderColumnProblem, type Phase } from './problemView';
import { renderMissingFactor } from './missingFactorView';
import { renderStackedDivision } from './stackedDivisionView';
import { chooseMode, laneTop, momentSize, peekPosition, placeUp, spotPosition, union, type Box, type RoboMode } from './robo/layout';
import { createRobo, type MomentPlace } from './robo/robo';
import type { SoundPlayer } from './sound';
import { createWorldBackground } from './world/background';
import { createWorldFront } from './world/front';
import { createSparkles, sparkleCircle, wantsSparkles } from './world/sparkles';
import { isWorldMoment, worldMomentPlace } from './world/moment';
import { prefersReducedMotion } from './world/friends';
import { createMoveIn } from './world/movein';
import { createPick } from './world/pick';
import { createDebugPanel } from './debugPanel';

export interface AppDeps {
  root: HTMLElement;
  rng: Rng;
  now: () => number;
  /** Wall-clock time (epoch ms) for the day streak's dates and time away. Defaults to Date.now. */
  clock?: () => number;
  store: ProgressStore;
  sound: SoundPlayer;
  /** iOS exposes navigator.standalone; injectable for tests. */
  nav?: { standalone?: boolean };
  /** Build label shown small above the mute button, so a parent can tell which version is running. */
  version?: string;
  /** Robo's surprises use their own random source, so seeded problem sequences don't change. */
  roboRng?: Rng;
  /** The share (0..1) of addition and subtraction problems that are blank shapes. Defaults to SHAPE_SHARE; tests and the dev URL set it. */
  shapeShare?: number;
  /** The share (0..1) of stacked divisions shown as a missing factor (`3 × ▢▢ = 516`). Defaults to FACTOR_SHARE; tests and the dev URL set it. */
  factorShare?: number;
  /** The share (0..1) of addition and subtraction problems shown as base-ten blocks. Defaults to BLOCK_SHARE; tests and the dev URL set it. */
  blockShare?: number;
  /** The share (0..1) of problems that are number sense (skip-counting, place value). Defaults to NUMBER_SHARE; tests and the dev URL set it. */
  numberShare?: number;
  /** The share (0..1) of problems that are coins. Defaults to MONEY_SHARE; tests and the dev URL set it. */
  moneyShare?: number;
  /** Dev: force the dollars ladder on (?dollarsOn=1), so dollars problems can be reached without playing coins to level 3. */
  dollarsOn?: boolean;
  /** Dev: ask only this operation (?only=multiplication) so its levels can be climbed fast. An operation is ignored if it is not unlocked and switches coins and number sense off; 'coins' makes every problem a coin problem (a share of 4 beats the mastered factor of 1/4, so it stays every problem). */
  onlyOp?: OpKey | 'coins';
  /** Copies text for the grown-ups' progress panel; defaults to the clipboard. Tests inject it. */
  copyText?: (text: string) => Promise<boolean>;
  /** Tests only: fix Robo's mode instead of measuring the layout. */
  roboMode?: RoboMode;
}

export const ADVANCE_MS = 1000;
/** Holding the mute button this long opens the grown-ups' progress panel. */
export const DEBUG_HOLD_MS = 2000;
export const PASS_STEP_MS = 1500;
/** Hint/Pass ignore taps this soon after Next, so a double-tap on Next cannot pass the new problem. */
export const ACTION_GUARD_MS = 400;
/** Robo welcomes her on opening the app, and on coming back after at least this long away. */
export const WELCOME_AFTER_MS = 30 * 60 * 1000;
/** A world celebration starts this long after her answer, so she sees the tick first; the math then slides away over SLIDE_MS. */
export const WORLD_DELAY_MS = 600;
export const SLIDE_MS = 500;
/** After the math has slid back, wait this much longer before measuring (the timer starts a frame before the transition does). */
export const SLIDE_SETTLE_MS = 150;
const TRY_AGAIN = 'Not quite — try again';
const ROBO_TRY_AGAIN = 'Not quite — try again!';
/** How far the problem's card reaches past the problem (and picture) on each side. */
const CARD_PAD = 14;

function toBox(r: DOMRect): Box {
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
}

interface Attempt extends AttemptInput { firstSubmitMs: number }

export function mountApp(deps: AppDeps): { destroy(): void } {
  const { root, rng, now, store, sound } = deps;
  const nav = deps.nav ?? (navigator as { standalone?: boolean });
  const clock = deps.clock ?? Date.now;

  let progress: Progress = store.load();
  const recent: Problem[] = [];
  let problem!: Problem;
  let entry: EntryState;
  let attempt: Attempt;
  let firstSubmitted: boolean;
  let shownAt: number;
  let phase: Phase;
  let message = '';
  let unlockNote = ''; // 'New: subtraction!' — stays into the next problem until her first key press
  let steps: Step[] = [];
  let hintsShown = 0;
  let wrongChoices: number[] = []; // block tap forms: the pictures she tapped that were wrong
  let table: number[] = []; // coin build problems: the coins on the table (cents each); lives here so a re-render keeps them
  let reveal: RevealState = revealState([], 0);
  let passTimer: ReturnType<typeof setTimeout> | null = null;
  let actionsReadyAt = -Infinity;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const roboRng = deps.roboRng ?? Math.random;
  let roboMemory = initialRoboMemory();
  let roboMode: RoboMode = deps.roboMode ?? 'standing';
  let roboPlace: 'spot' | 'up' | 'point' = 'spot';
  let roboWanted = false; // Hint or Pass asked Robo up for this problem (survives a rotation through peek mode)
  let momentTimer: ReturnType<typeof setTimeout> | null = null;
  let roboLayout = ''; // where the stage and controls were at the last measure
  let roboAway = false; // a walk, high five or kick is playing in standing mode
  let greeting = false; // Robo is saying hello at its spot
  let pickPending = false; // a pick (or a move-in) is owed and opens when the moment playing now ends
  let worldMoment = false; // a celebration is playing in her world: the math is away (or sliding)
  let slidingBack = false; // the world moment has ended and the math is still sliding back (rects are still moving)
  let tapsReadyAt = -Infinity; // taps and keys are ignored until then (a world celebration just ended)
  let worldSnap = false; // end the world moment without the slide back (a rotation, or a pick covering the app)
  let pickView: { el: HTMLElement; destroy(): void } | null = null; // the pick or the move-in, whichever is open
  let debugPanel: { el: HTMLElement; doCopy(): Promise<void> } | null = null; // the hidden progress panel (long-press on mute)
  let holdTimer: ReturnType<typeof setTimeout> | null = null;
  let lastCheer: string | null = null; // in memory: the pick's last cheer line, so it doesn't repeat

  // Static shell
  const totalEl = el('span', { class: 'total', 'data-role': 'total' });
  const muteBtn = el('button', { type: 'button', class: 'icon-button', 'data-action': 'mute', 'aria-label': 'Sound on or off' });
  const problemHost = el('div');
  const messageEl = el('div', { class: 'message', 'data-role': 'message', 'aria-live': 'polite' });
  const bubble = createHintBubble();
  const pictureHost = el('div', { class: 'picture-host', 'data-role': 'picture' });
  // The bubble floats above the problem (anchored to it) so hint length never resizes the problem.
  const problemAnchor = el('div', { class: 'problem-anchor' }, bubble.el, problemHost);
  // With a world, the problem sits on a card (out of flow: placed by fitCard, so the layout never changes).
  const cardEl = el('div', { class: 'world-card', 'data-role': 'world-card', 'aria-hidden': 'true' });
  const problemArea = el('div', { class: 'problem-area', 'data-role': 'problem-area' }, cardEl, problemAnchor, pictureHost);
  const hintBtn = el('button', { type: 'button', class: 'action hint', 'data-action': 'hint' });
  const passBtn = el('button', { type: 'button', class: 'action pass', 'data-action': 'pass' }, 'Pass');
  const actions = el('div', { class: 'actions' });
  const stageEl = el('section', { class: 'stage' }, problemArea, messageEl);
  const pad = createNumberPad();
  // A coin build problem is answered with these coins and a Check button; the pad is hidden meanwhile.
  const trayHost = el('div', { class: 'tray', 'data-role': 'tray', hidden: true });
  const checkBtn = el('button', { type: 'button', class: 'action check', 'data-action': 'check' }, 'Check');
  // Block tap forms answer with one of three pictures here; the pad is hidden (kept in place) meanwhile.
  const choicesHost = el('div', { class: 'choices', 'data-role': 'choices' });
  const controlsEl = el('section', { class: 'controls' }, actions, choicesHost, trayHost, pad);
  const robo = createRobo();
  const appEl = el('div', { class: 'app' },
      el('header', { class: 'topbar' }, el('div', { class: 'badges' }, totalEl),
        el('div', { class: 'topbar-end' },
          ...(deps.version ? [el('span', { class: 'version', 'data-role': 'version' }, deps.version)] : []), muteBtn)),
      el('main', { class: 'play' },
        stageEl, controlsEl),
      robo.el, robo.overlay);
  // Her world, blurred and still behind the math (once she has one).
  const bg = createWorldBackground();
  // What stands nearer than Robo's feet, drawn over him during a celebration (above his layers, under the »).
  const front = createWorldFront();
  // » ends a world celebration early; it is the only thing that does.
  const skipBtn = el('button', { type: 'button', class: 'world-skip', 'data-role': 'world-skip', 'aria-label': 'Skip' }, '»');
  skipBtn.hidden = true;
  // Sparkles round the small Robo: same z as his layer, later in the page, so over him and under the front picture.
  const sparkles = createSparkles();
  root.replaceChildren(bg.el, appEl, sparkles.el, front.el, robo.wordsOverlay, skipBtn);
  if (shouldShowInstallTip(nav, progress)) appEl.prepend(createInstallTip());

  function showWorld() {
    bg.update(progress.world.items);
    appEl.toggleAttribute('data-world', progress.world.items.length > 0);
    fitCard();
  }

  /** The card hugs the problem and its picture (as drawn now, Robo's shift included), padded. Only with a world. */
  function fitCard() {
    if (!appEl.hasAttribute('data-world')) return;
    const area = rect(problemArea);
    const c = union(rect(problemAnchor), pictureHost.childElementCount > 0 ? rect(pictureHost) : null);
    Object.assign(cardEl.style, {
      left: `${c.left - area.left - CARD_PAD}px`, top: `${c.top - area.top - CARD_PAD}px`,
      width: `${c.right - c.left + 2 * CARD_PAD}px`, height: `${c.bottom - c.top + 2 * CARD_PAD}px`,
    });
  }

  function later(fn: () => void, ms: number) {
    const t = setTimeout(() => { timers.delete(t); fn(); }, ms);
    timers.add(t);
    return t;
  }

  // ---- Robo ----
  const rect = (node: Element) => toBox(node.getBoundingClientRect());
  const spot = () => spotPosition(rect(controlsEl));

  /** Robo says the wrong-answer words itself, unless it's up with a hint or away for a moment. */
  function roboSaysTryAgain() {
    return roboMode === 'standing' && roboPlace !== 'up' && !roboAway;
  }

  /**
   * In standing mode Robo says these itself, so the text line is kept for screen readers only. The one owner of
   * where "try again" shows: Robo's bubble at its spot, or the text line (Robo up with a hint, away, or peeking).
   */
  function syncMessage() {
    const roboSaysIt = message ? message === TRY_AGAIN && roboSaysTryAgain() : unlockNote !== '' && roboMode === 'standing';
    messageEl.classList.toggle('sr-only', roboSaysIt);
    if (message === TRY_AGAIN) robo.say(roboSaysIt ? ROBO_TRY_AGAIN : '');
  }

  /** Back to the spot: the problem moves back and the hint bubble is an ordinary bubble again. */
  function roboDown() {
    problemArea.style.removeProperty('--robo-shift');
    bubble.el.classList.remove('robo-says');
    roboPlace = 'spot';
    robo.moveTo(spot(), 'spot');
    syncMessage();
    fitCard();
  }

  /** Up beside the problem if there's room, otherwise point at the bubble from the spot. */
  function roboUp() {
    roboWanted = true;
    if (roboMode !== 'standing') return;
    // --robo-shift is a transform, so measure without it.
    problemArea.style.removeProperty('--robo-shift');
    const content = union(rect(problemAnchor), pictureHost.childElementCount > 0 ? rect(pictureHost) : null);
    const p = placeUp(rect(stageEl), content);
    if (p) {
      problemArea.style.setProperty('--robo-shift', `${p.shift}px`);
      bubble.el.classList.add('robo-says');
      roboPlace = 'up';
      robo.moveTo({ left: p.left, top: p.top }, 'up');
      robo.talk(true);
    } else {
      bubble.el.classList.remove('robo-says');
      roboPlace = 'point';
      robo.moveTo(spot(), 'point');
    }
    syncMessage();
    fitCard();
  }

  /**
   * Measure the layout: stand or peek, and where. Runs after the first render and on every resize. `keepMoment`: the
   * layout moved because the next problem went between the pad and the choices, not a rotation, so a moment still
   * playing from the last answer keeps going (showNext refits it to the new room) unless Robo's mode changes with it.
   */
  function measureRobo(keepMoment = false) {
    // A moment is placed in pixels for the layout it started in; if a rotation or resize moved the stage or the
    // controls it would be in the wrong place (or a second Robo, peek → standing), so it ends.
    const layout = JSON.stringify([rect(stageEl), rect(controlsEl)]);
    // (A world moment ignores this: the math is slid away, and the next problem resizes the stage under it. A real
    // window resize ends it in onResize.)
    const mathAway = worldMoment || slidingBack;
    const mode = deps.roboMode ?? chooseMode(document.documentElement.clientWidth || window.innerWidth, rect(controlsEl));
    if (momentTimer && !mathAway && layout !== roboLayout && !(keepMoment && mode === roboMode)) endMoment();
    if (!mathAway) roboLayout = layout;
    roboMode = mode;
    robo.show(roboMode === 'standing' && !pickView && !worldMoment && !slidingBack); // the pick brings its own Robo
    if (roboMode === 'standing' && roboWanted) roboUp(); else roboDown();
    syncMessage();
  }

  function endMoment() {
    if (momentTimer) { clearTimeout(momentTimer); timers.delete(momentTimer); momentTimer = null; }
    roboAway = false;
    robo.endMoment();
    sparkles.stop();
    endGreeting();
    if (worldMoment) endWorldMoment();
    if (pickPending && !pickView) startPick();
  }

  /** The math slides back (at once if a pick is about to cover it, or the screen turned), the world blurs, Robo is back. */
  function endWorldMoment() {
    const snap = worldSnap || pickPending;
    worldMoment = false;
    tapsReadyAt = now() + ACTION_GUARD_MS; // a tap that lands as the math returns (a double-tap on ») must not hit a key, Pass or mute
    if (snap) appEl.setAttribute('data-snap', '');
    appEl.removeAttribute('data-world-moment');
    if (snap) { void appEl.offsetWidth; appEl.removeAttribute('data-snap'); }
    bg.focus(false);
    skipBtn.hidden = true;
    front.hide();
    // Robo is placed from the controls' rect, so wait until the keys are back (a measure mid-slide puts him off-screen).
    if (snap) measureRobo();
    else {
      slidingBack = true;
      later(() => {
        slidingBack = false;
        roboDown(); // place him while he is still hidden: shown first, his position would slide up from where the keys were
        measureRobo();
      }, SLIDE_MS + SLIDE_SETTLE_MS);
    }
  }

  /**
   * The pick: full screen over the app. Its offer is saved before it shows, so a reload never loses it. With no pick
   * owed, the move-in opens instead (a pick owed together with a move-in comes first).
   */
  function startPick() {
    if (pickView) return;
    if (picksOwed(progress.day.practised, progress.world) <= 0) { startMoveIn(); return; }
    pickPending = true;
    let offer = progress.world.offer;
    if (!offer) {
      offer = makeOffer(roboRng);
      progress = { ...progress, world: { ...progress.world, offer } };
      store.save(progress);
    }
    const view = createPick({
      items: progress.world.items,
      offer,
      days: progress.day.practised,
      cheer: () => (lastCheer = pickCheer(lastCheer, roboRng)),
      onPlaced: (item) => {
        sound.pop();
        progress = { ...progress, world: placeItem(progress.world, item) };
        store.save(progress);
        showWorld();
      },
      onDone: overlayDone,
    });
    showOverlay(view);
  }

  /** The move-in: full screen over the app, for the oldest vacant house. Derived from the saved world (nothing to save first). */
  function startMoveIn() {
    if (pickView) return;
    const next = nextMoveIn(progress.world);
    if (!next) { pickPending = false; return; }
    pickPending = true;
    const view = createMoveIn({
      items: progress.world.items,
      house: next.house,
      friends: next.friends,
      onMovedIn: (friend) => {
        sound.pop();
        progress = { ...progress, world: moveIn(progress.world, next.house, friend) };
        store.save(progress);
        showWorld();
      },
      onDone: overlayDone,
    });
    showOverlay(view);
  }

  function showOverlay(view: { el: HTMLElement; destroy(): void }) {
    pickView = view; // before endMoment(), so it can't open a second one
    endMoment(); // any greeting or moment still playing
    robo.show(false);
    root.append(view.el);
    sound.robo();
  }

  /**
   * A pick or move-in is done: it closes, and a house still waiting for a friend (one just placed too) gets its prompt at
   * once. Unless another pick is still owed: that waits for her next right answer, where the pick comes before the move-in.
   */
  function overlayDone() {
    closePick();
    if (picksOwed(progress.day.practised, progress.world) <= 0 && nextMoveIn(progress.world)) startMoveIn();
  }

  function closePick() {
    if (!pickView) return;
    pickView.destroy();
    pickView.el.remove();
    pickView = null;
    pickPending = false;
    actionsReadyAt = now() + ACTION_GUARD_MS; // a tap that lands as the pick closes must not hit Hint or Pass
    measureRobo(); // Robo back
  }

  function endGreeting() {
    if (!greeting) return;
    greeting = false;
    robo.say('');
  }

  /** Hello, at Robo's spot. Never while it's up beside the problem or away on a moment: nothing may cover her work. */
  function greet() {
    // roboWanted: a hint or Pass is showing (on small screens a peek's words would sit on the hint).
    if (pickView || worldMoment || roboWanted || (roboMode === 'standing' && (roboPlace !== 'spot' || roboAway))) return;
    endMoment();
    if (pickView) return; // ending a moment that held a pick opened it: no hello under the pick
    const ms = robo.greet(welcomeWords(progress.total), momentPlace());
    greeting = roboMode === 'standing';
    sound.robo();
    momentTimer = later(() => { momentTimer = null; endMoment(); }, ms);
  }

  const awayLongEnough = () => progress.hiddenAt === null || clock() - progress.hiddenAt >= WELCOME_AFTER_MS;

  function onVisibility() {
    if (document.visibilityState === 'hidden') {
      progress = { ...progress, hiddenAt: clock() };
      store.save(progress);
    } else if (awayLongEnough()) {
      greet();
    }
  }

  /** Where a moment can play now: the room under the problem (or picture) on screen. */
  function momentPlace(): MomentPlace {
    const controls = rect(controlsEl);
    const anchor = rect(problemAnchor), stage = rect(stageEl);
    const content = union(anchor, pictureHost.childElementCount > 0 ? rect(pictureHost) : null);
    const size = momentSize(stage.bottom, content.bottom);
    return {
      mode: roboMode,
      spot: roboMode === 'standing' ? spotPosition(controls) : null,
      laneTop: laneTop(stage, size),
      size,
      viewportWidth: window.innerWidth,
      peek: peekPosition(stage, size),
      wordsAt: { x: (stage.left + stage.right) / 2, bottom: anchor.top - 12, width: stage.right - stage.left },
    };
  }

  /** A celebration in her world: after a beat the math slides away and the world comes into focus, the scene plays big
   * on her ground, then the math slides back. The same timer chain throughout, so endMoment() stops it at any point. */
  function playWorldMoment(big: BigMoment) {
    endMoment();
    worldMoment = true;
    momentTimer = later(() => {
      appEl.setAttribute('data-world-moment', '');
      bg.focus(true, !prefersReducedMotion()); // the friends wave (with Reduce Motion they stand still)
      robo.show(false);
      skipBtn.hidden = false;
      momentTimer = later(() => {
        const { feetY, ...place } = worldMomentPlace(window.innerWidth, window.innerHeight, progress.world.items, big);
        front.show(progress.world.items, feetY);
        const ms = robo.play(big, place);
        if (wantsSparkles(big)) sparkles.play(sparkleCircle(big.kind === 'conga' ? { ...place, centerX: place.viewportWidth / 2 } : place), ms); // the conga walks the whole width
        sound.robo();
        momentTimer = later(() => { momentTimer = null; endMoment(); syncMessage(); }, ms);
      }, SLIDE_MS);
    }, WORLD_DELAY_MS);
  }

  function playMoment(big: BigMoment) {
    if (isWorldMoment(big, progress.world.items.length)) { playWorldMoment(big); return; }
    endMoment();
    const ms = robo.play(big, momentPlace());
    roboAway = roboMode === 'standing';
    sound.robo();
    momentTimer = later(() => { momentTimer = null; endMoment(); syncMessage(); }, ms);
  }

  function cheer(o: RoboOutcome) {
    const r = decideRobo(roboMemory, o, roboRng);
    roboMemory = r.memory;
    const { big, line, surprise, pick } = r.decision;
    if (big) {
      // The moment opens the pick when it ends. Set after playMoment, whose own opening endMoment() must not open it
      // (a pick already waiting on an earlier moment waits on this one instead).
      const wantPick = pick || pickPending;
      pickPending = false;
      playMoment(big);
      pickPending = wantPick;
      return;
    }
    // Pending (and no pick open) means a moment is holding it: it opens when that moment ends.
    if (pick) { if (!pickPending) startPick(); return; }
    if (o.passed) return;
    if (roboPlace === 'up') {
      robo.right(null);
      if (line) bubble.set(line); // Robo's bubble is the one beside the problem while it's up
    } else {
      robo.right(line);
    }
    if (surprise && roboMode === 'standing' && roboPlace === 'spot' && !roboAway) {
      endMoment();
      momentTimer = later(() => { momentTimer = null; endMoment(); }, robo.surprise());
    }
  }

  function render() {
    const renderFn = problem.money ? renderMoneyProblem : problem.sense ? renderSenseProblem : problem.form ? renderBlockProblem : problem.shape ? renderBlankProblem
      : problem.asFactor ? renderMissingFactor
      : (problem.op === '×' || problem.op === '÷') && !isStacked(problem) ? renderHorizontalProblem
      : problem.op === '÷' ? renderStackedDivision : renderColumnProblem;
    const building = isBuildProblem(problem);
    const shownTable = building && (phase === 'passing' || phase === 'passed') ? passCoins(problem.money!) : table;
    const vm = { problem, entry, ghosts: reveal.ghosts, highlight: reveal.column, phase,
      wrongChoices, dimmed: reveal.dimmed, solved: reveal.solved, table: shownTable };
    renderFn(problemHost, vm);
    const tapping = isTapProblem(problem);
    if (tapping) renderChoices(choicesHost, vm); else choicesHost.replaceChildren();
    choicesHost.hidden = !tapping;
    if (building) renderTray(trayHost, problem.money!.level, problem.money!.purse && purseLeft(problem.money!.purse, shownTable), problem.money!.kind); else trayHost.replaceChildren();
    trayHost.hidden = !building;
    pad.hidden = tapping || building;
    totalEl.textContent = `⭐ ${progress.total}`;
    messageEl.textContent = message || unlockNote;
    messageEl.classList.toggle('good', !message && unlockNote !== '');
    syncMessage();
    muteBtn.textContent = progress.muted ? '🔇' : '🔊';
    bubble.set(reveal.text);
    if (reveal.frame) renderFrames(pictureHost, reveal.frame); else renderPicture(pictureHost, reveal.picture ?? null);
    fitCard();
    const allShown = hintsShown >= hintLimit(steps);
    hintBtn.disabled = allShown;
    hintBtn.textContent = allShown ? "💡 That's every hint!" : '💡 Hint';
    if (phase === 'passed') {
      actions.replaceChildren(el('button', { type: 'button', class: 'action next', 'data-action': 'next' }, 'Next →'));
    } else {
      actions.replaceChildren(...(building ? [checkBtn] : []), hintBtn, passBtn);
    }
  }

  function showNext() {
    const wasTapping = problem !== undefined && (isTapProblem(problem) || isBuildProblem(problem));
    const coins = deps.onlyOp === 'coins';
    const only = deps.onlyOp !== undefined && deps.onlyOp !== 'coins' && progress.unlocked.includes(deps.onlyOp) ? deps.onlyOp : undefined;
    const view = only ? { ...progress, unlocked: [only] } : progress;
    problem = nextProblem(deps.dollarsOn ? { ...view, dollarsOn: true } : view, recent, rng, deps.shapeShare ?? SHAPE_SHARE, deps.blockShare ?? BLOCK_SHARE, only || coins ? 0 : deps.numberShare ?? NUMBER_SHARE, coins ? 4 : only ? 0 : deps.moneyShare ?? MONEY_SHARE, deps.factorShare ?? FACTOR_SHARE);
    table = [];
    entry = initialEntry();
    attempt = { wrongSubmits: 0, hintsUsed: 0, passed: false, firstSubmitMs: 0 };
    firstSubmitted = false;
    steps = solve(problem);
    // A fact whose hints draw ten-frames keeps room for them under the problem from the start (styles.css), so the frames
    // are big enough to count and the problem never shrinks when the first hint shows.
    problemArea.toggleAttribute('data-frames', steps.some(s => s.frame));
    // A stacked multiplication or division is a taller column than the one-line equation the picture budget assumes (styles.css).
    problemArea.toggleAttribute('data-stacked', isStacked(problem) && !problem.asFactor); // the one-line missing factor is not a tall column
    hintsShown = 0;
    wrongChoices = [];
    reveal = revealState(steps, 0);
    shownAt = now();
    phase = 'answering';
    message = '';
    roboWanted = false;
    roboDown();
    robo.think();
    render();
    // Going between the pad and a tap form's choices resizes the controls, which Robo's spot (placed above, from the
    // old controls) and his mode are measured from. A celebration from the last answer keeps playing (refitted below).
    if ((isTapProblem(problem) || isBuildProblem(problem)) !== wasTapping) measureRobo(true);
    // A moment still playing from the last answer: fit it to the room under this problem.
    if (momentTimer && !worldMoment) robo.refit(momentPlace());
  }

  function finish(a: Attempt) {
    const result = recordResult(progress, problem, a, localDate(new Date(clock())));
    progress = result.progress;
    store.save(progress);
    recent.push(problem);
    if (recent.length > RECENT_LIMIT) recent.shift();
    return result;
  }

  /**
   * After the answer is recorded: a pick is owed on day 1 and every 3 days after (days 1, 4, 7, ...) that she hasn't
   * spent yet; a move-in while a house stands vacant and a friend has no home. Either opens like a pick.
   */
  const pickOwed = () => picksOwed(progress.day.practised, progress.world) > 0 || nextMoveIn(progress.world) !== null;

  function submit() {
    const right = Number(entry.answer) === answerOf(problem);
    if (!right) entry = markWrong(entry);
    answered(right, () => problemArea.querySelector<HTMLElement>('[data-role="answer"]'));
  }

  /** A tap on one of a tap form's pictures is her answer at once. Wrong, hinted-away and repeat taps do nothing. */
  function handleChoice(value: number) {
    if (phase !== 'answering' || !isTapProblem(problem) || !problem.choices?.includes(value)) return;
    if (wrongChoices.includes(value) || reveal.dimmed.includes(value)) return;
    unlockNote = '';
    robo.calm();
    endGreeting();
    const right = value === answerOf(problem);
    if (!right) {
      wrongChoices = [...wrongChoices, value];
      // A dim hint after a wrong tap would leave only the right picture, so the hints end here. A dim already shown
      // stays (it was not this picture: dimmed ones can't be tapped), so keep those steps and the reveal as they are.
      // Re-solving drops the dim step but keeps a text hint on screen (a number problem's hint 1 is text).
      if (reveal.dimmed.length === 0) {
        steps = solve(problem, wrongChoices);
        reveal = revealState(steps, hintsShown);
      }
    }
    answered(right, () => choicesHost.querySelector<HTMLElement>(`[data-role="choice"][data-value="${value}"]`));
  }

  /** Her answer (typed or tapped) is in: right finishes the problem; wrong says try again and shakes `shakeEl` (found after the re-render). */
  function answered(right: boolean, shakeEl: () => HTMLElement | null) {
    if (!firstSubmitted) {
      attempt.firstSubmitMs = now() - shownAt;
      firstSubmitted = true;
    }
    if (right) {
      const totalBefore = progress.total;
      const { levelChange, unlocked, dayDone } = finish(attempt);
      if (unlocked.length > 0) unlockNote = `New: ${unlocked.join(' and ')}!`;
      if (levelChange === 1 || unlocked.length > 0) sound.levelUp(); else sound.correct();
      phase = 'correct';
      message = '';
      render();
      cheer({ totalBefore, totalAfter: progress.total, levelChange, unlocked,
        wrongSubmits: attempt.wrongSubmits, hintsUsed: attempt.hintsUsed, passed: false, dayDone, pickOwed: pickOwed() });
      later(showNext, ADVANCE_MS);
    } else {
      attempt.wrongSubmits++;
      message = TRY_AGAIN;
      robo.wrong(null); // render() → syncMessage() decides where the words go
      sound.wrong();
      render();
      const target = shakeEl();
      if (target) shake(target);
    }
  }

  /** A change to the table dismisses the hint on screen. The next Hint is a fresh too much / not enough for the table as it is; a second press with no change gives the coin to try. The hint still counts as used (attempt.hintsUsed keeps its high-water mark). */
  function dismissHint() {
    if (hintsShown === 0) return;
    hintsShown = 0;
    steps = solve(problem, [], table);
    reveal = revealState(steps, 0);
  }

  /** A coin build problem: a tray tap puts one more coin on the table (up to MONEY_TABLE_MAX). */
  function addCoin(value: number) {
    if (phase !== 'answering' || !isBuildProblem(problem) || table.length >= MONEY_TABLE_MAX) return;
    const purse = problem.money!.purse;
    if (purse && purseLeft(purse, table)[value as 1 | 5 | 10 | 25] <= 0) return; // that stack is empty
    unlockNote = '';
    robo.calm();
    endGreeting();
    if (message === TRY_AGAIN) message = '';
    table = [...table, value];
    dismissHint();
    render();
  }

  /** A tap on a coin on the table takes it back. */
  function removeCoin(index: number) {
    if (phase !== 'answering' || !isBuildProblem(problem) || index < 0 || index >= table.length) return;
    if (message === TRY_AGAIN) message = '';
    table = table.filter((_, i) => i !== index);
    dismissHint();
    render();
  }

  /** Check: the table's total against the target, whatever coins make it. An empty table is ignored (not a wrong answer). */
  function check() {
    if (phase !== 'answering' || !isBuildProblem(problem) || table.length === 0) return;
    unlockNote = '';
    robo.calm();
    endGreeting();
    const right = table.reduce((a, b) => a + b, 0) === problem.money!.answer;
    answered(right, () => problemArea.querySelector<HTMLElement>('[data-role="table"]'));
  }

  function showSteps(count: number) {
    hintsShown = Math.min(count, steps.length);
    reveal = revealState(steps, hintsShown);
    entry = setScratch(entry, reveal.scratch);
  }

  function hint() {
    if (phase !== 'answering' || hintsShown >= hintLimit(steps)) return;
    if (isBuildProblem(problem)) steps = solve(problem, [], table); // the hints speak to the coins on the table now
    showSteps(hintsShown + 1);
    attempt.hintsUsed = Math.max(attempt.hintsUsed, hintsShown);
    pickPending = false; // no pick under a hint; it opens on her next right answer (still owed, no offer made yet)
    endMoment();
    render();
    roboUp();
  }

  function passStep() {
    if (passTimer) { clearTimeout(passTimer); timers.delete(passTimer); passTimer = null; }
    if (hintsShown < steps.length) showSteps(hintsShown + 1);
    if (hintsShown >= steps.length) {
      phase = 'passed';
    } else {
      passTimer = setTimeout(() => { if (passTimer) timers.delete(passTimer); passTimer = null; passStep(); }, PASS_STEP_MS);
      timers.add(passTimer);
    }
    render();
    if (roboWanted) roboUp(); // the picture may have just appeared
  }

  function pass() {
    if (phase !== 'answering') return;
    const totalBefore = progress.total;
    const { levelChange, unlocked, dayDone } = finish({ ...attempt, passed: true });
    phase = 'passing';
    message = '';
    if (isBuildProblem(problem)) { // the table is about to show her one way, so skip to the step that says so
      steps = solve(problem, [], passCoins(problem.money!));
      hintsShown = Math.max(hintsShown, steps.length - 1);
      reveal = revealState(steps, hintsShown);
    }
    entry = focusAnswer({ ...entry, answer: '', faded: false });
    pickPending = false; // a Pass never opens a pick; it opens on her next right answer
    endMoment();
    robo.calm();
    roboWanted = true; // so passStep() sends Robo up
    passStep();
    cheer({ totalBefore, totalAfter: progress.total, levelChange, unlocked,
      wrongSubmits: attempt.wrongSubmits, hintsUsed: attempt.hintsUsed, passed: true, dayDone, pickOwed: pickOwed() });
  }

  function dismissTip() {
    root.querySelector('[data-role="install-tip"]')?.remove();
    progress = { ...progress, installTipShown: true };
    store.save(progress);
  }

  function toggleMute() {
    progress = { ...progress, muted: !progress.muted };
    store.save(progress);
    sound.setMuted(progress.muted);
    render();
  }

  function cancelHold() { if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } }
  function closeDebug() { debugPanel?.el.remove(); debugPanel = null; }
  function openDebug() {
    holdTimer = null;
    toggleMute(); // the press that started this hold toggled the sound; a hold isn't a tap, so put it back
    debugPanel = createDebugPanel(progress, deps.version, deps.copyText);
    root.append(debugPanel.el);
  }

  function handleKey(key: Key) {
    if (phase !== 'answering' || isTapProblem(problem)) return; // a tap problem is answered with its pictures only
    if (isBuildProblem(problem)) { if (key === 'submit') check(); return; } // a build problem has coins, not digits
    unlockNote = '';
    robo.calm();
    endGreeting();
    const r = pressKey(entry, key, maxAnswerLength(problem));
    entry = r.state;
    if (key !== 'submit' && message === TRY_AGAIN && !entry.faded) message = '';
    if (r.submit) submit(); else render();
  }

  const unlockSound = () => sound.unlock();
  function onPointerDown(e: Event) {
    sound.unlock();
    if (debugPanel) {
      if ((e.target as HTMLElement).closest?.('[data-role="debug-copy"]')) void debugPanel.doCopy(); else closeDebug();
      return;
    }
    // The pick handles its own taps (its listener has already run); nothing under it may take one.
    if (pickView) return;
    // While the math is away only » does anything.
    if (worldMoment) { if ((e.target as HTMLElement).closest?.('[data-role="world-skip"]')) endMoment(); return; }
    if (now() < tapsReadyAt) return;
    const target = e.target as HTMLElement;
    const keyEl = target.closest<HTMLElement>('[data-key]');
    if (keyEl) { e.preventDefault(); handleKey(keyEl.dataset.key as Key); return; }
    const action = target.closest<HTMLElement>('[data-action]')?.dataset.action;
    if (action === 'mute') { toggleMute(); cancelHold(); holdTimer = setTimeout(openDebug, DEBUG_HOLD_MS); return; }
    if (action === 'dismiss-tip') { dismissTip(); return; }
    if (action === 'hint' || action === 'pass' || action === 'check') {
      if (now() >= actionsReadyAt) { if (action === 'hint') hint(); else if (action === 'pass') pass(); else check(); }
      return;
    }
    if (action === 'next') {
      if (phase === 'passed') { showNext(); actionsReadyAt = now() + ACTION_GUARD_MS; }
      return;
    }
    const trayEl = target.closest<HTMLElement>('[data-role="tray-coin"]');
    if (trayEl) { e.preventDefault(); addCoin(Number(trayEl.dataset.value)); return; }
    const tableEl = target.closest<HTMLElement>('[data-role="table-coin"]');
    if (tableEl) { e.preventDefault(); removeCoin(Number(tableEl.dataset.index)); return; }
    const choiceEl = target.closest<HTMLElement>('[data-role="choice"]');
    if (choiceEl) { e.preventDefault(); handleChoice(Number(choiceEl.dataset.value)); return; }
    if (phase === 'passing') {
      if (target.closest('[data-role="bubble"], [data-role="problem-area"]')) passStep();
      return;
    }
    if (phase !== 'answering') return;
    const box = target.closest<HTMLElement>('[data-scratch]');
    if (box) { entry = focusScratch(entry, Number(box.dataset.scratch)); render(); return; }
    if (target.closest('[data-role="answer"]')) { entry = focusAnswer(entry); render(); }
  }

  function onKeyDown(e: KeyboardEvent) {
    sound.unlock();
    if (debugPanel) { if (e.key === 'Escape') closeDebug(); return; }
    if (pickView || worldMoment || now() < tapsReadyAt) return; // the answer under the pick (or the slid-away math) can't change
    const key = keyFromKeyboard(e);
    if (!key) return;
    e.preventDefault();
    handleKey(key);
  }

  root.addEventListener('pointerdown', onPointerDown);
  root.addEventListener('pointerup', unlockSound);
  document.addEventListener('pointerup', cancelHold);
  document.addEventListener('pointercancel', cancelHold);
  window.addEventListener('keydown', onKeyDown);
  sound.setMuted(progress.muted);
  showWorld();
  showNext();
  measureRobo();
  if (awayLongEnough()) greet();
  document.addEventListener('visibilitychange', onVisibility);
  const onResize = () => {
    if (worldMoment) { worldSnap = true; endMoment(); worldSnap = false; } // a rotation ends a world celebration
    measureRobo();
  };
  window.addEventListener('resize', onResize);

  // Re-fit the multiplication picture when .problem-area's own box changes size (rotation, the
  // browser chrome collapsing/expanding, the install tip being dismissed, ...), not just on the
  // next render(): --picture-budget tracks .problem-area's height live via container queries, but
  // the --picture-cell scale fitPicture() picks is a one-off snapshot, so without this it can go
  // stale (too small after the box grows, or still overflowing after it shrinks) until the next
  // unrelated re-render happens to call renderPicture() again. .problem-area is a size container
  // (container-type: size), so its own size never depends on its content — observing it, rather
  // than .picture-host itself, can't create a resize feedback loop.
  let resizeObserver: ResizeObserver | undefined;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (pictureHost.childElementCount > 0) fitPicture(pictureHost);
      measureRobo();
    });
    resizeObserver.observe(problemArea);
  }

  return {
    destroy() {
      root.removeEventListener('pointerdown', onPointerDown);
      root.removeEventListener('pointerup', unlockSound);
      document.removeEventListener('pointerup', cancelHold);
      document.removeEventListener('pointercancel', cancelHold);
      cancelHold();
      closeDebug();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      resizeObserver?.disconnect();
      robo.el.remove();
      robo.overlay.remove();
      robo.wordsOverlay.remove();
      skipBtn.remove();
      front.destroy();
      front.el.remove();
      sparkles.stop();
      sparkles.el.remove();
      if (pickView) { pickView.destroy(); pickView.el.remove(); pickView = null; }
      pickPending = false;
      bg.destroy();
      bg.el.remove();
      timers.forEach(clearTimeout);
      timers.clear();
    },
  };
}
