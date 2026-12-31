// @vitest-environment jsdom
import { defaultProgress, type OpKey, type Progress } from '../core/progress';
import { hintLimit, solve } from '../core/solver';
import { localDate } from '../core/days';
import { ACTION_GUARD_MS, ADVANCE_MS, DEBUG_HOLD_MS, SLIDE_MS, SLIDE_SETTLE_MS, WORLD_DELAY_MS } from './app';
import css from './world/world.css?raw';
import { setup, START } from './testUtil';

test('renders a problem and number pad', () => {
  const s = setup();
  expect(s.current().a).toBeGreaterThan(0);
  for (const k of ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', 'submit']) expect(s.q(`[data-key="${k}"]`)).not.toBeNull();
});

test('shows the build version above the mute button when given one', () => {
  const s = setup(1, { version: '2026-10-25 21:39 UTC' });
  const version = s.q('[data-role="version"]')!;
  expect(version.textContent).toBe('2026-10-25 21:39 UTC');
  expect(version.nextElementSibling).toBe(s.q('[data-action="mute"]'));
});

test('shows no version label without one', () => {
  const s = setup();
  expect(s.q('[data-role="version"]')).toBeNull();
});

test('correct answer records once, plays sound, advances after 1s', () => {
  const s = setup();
  const first = s.current();
  s.typeAnswer(s.correctAnswer());
  s.tap('[data-key="submit"]');
  expect(s.saved).toHaveLength(1);
  expect(s.sound.correct.mock.calls.length + s.sound.levelUp.mock.calls.length).toBe(1);
  expect(s.q('[data-role="answer"]')!.classList.contains('correct')).toBe(true);
  expect(s.saved[0].streak).toBe(1);
  s.advance(1000);
  expect(s.current()).not.toEqual(first);
  expect(s.answerText()).toBe('');
});

test('total badge shows the saved total and goes up on a clean answer', () => {
  const s = setup(1, {}, { ...defaultProgress(), total: 41, streak: 3 });
  expect(s.q('[data-role="total"]')!.textContent).toBe('⭐ 41');
  expect(s.q('[data-role="streak"]')).toBeNull(); // hidden for now; still counted
  s.typeAnswer(s.correctAnswer());
  s.tap('[data-key="submit"]');
  expect(s.q('[data-role="total"]')!.textContent).toBe('⭐ 42');
  expect(s.saved[0].total).toBe(42);
});

test('a wrong first try resets the streak but keeps the total', () => {
  const s = setup(1, {}, { ...defaultProgress(), total: 41, streak: 3 });
  s.typeAnswer(s.correctAnswer() + 1);
  s.tap('[data-key="submit"]');
  s.typeAnswer(s.correctAnswer());
  s.tap('[data-key="submit"]');
  expect(s.q('[data-role="total"]')!.textContent).toBe('⭐ 41');
  expect(s.saved.at(-1)!.streak).toBe(0);
});

test('double-tapping submit on a correct answer records only once', () => {
  const s = setup();
  s.typeAnswer(s.correctAnswer());
  s.tap('[data-key="submit"]');
  s.tap('[data-key="submit"]');
  s.tap('[data-key="5"]');
  expect(s.saved).toHaveLength(1);
  s.advance(1000);
  expect(s.answerText()).toBe('');
});

test('wrong answer fades, shows message, does not record', () => {
  const s = setup();
  s.typeAnswer(s.correctAnswer() + 1);
  s.tap('[data-key="submit"]');
  expect(s.saved).toHaveLength(0);
  expect(s.sound.wrong).toHaveBeenCalledOnce();
  expect(s.q('[data-role="answer"]')!.classList.contains('faded')).toBe(true);
  expect(s.q('[data-role="message"]')!.textContent).toBe('Not quite — try again');
});

test('then correct after wrong resets streak to 0', () => {
  const s = setup();
  s.typeAnswer(s.correctAnswer() + 1);
  s.tap('[data-key="submit"]');
  s.typeAnswer(s.correctAnswer());
  s.tap('[data-key="submit"]');
  expect(s.saved).toHaveLength(1);
  expect(s.saved[0].streak).toBe(0);
});

test('slow-but-correct timing is measured from display to first submit', () => {
  const s = setup();
  s.advance(60_000);
  s.typeAnswer(s.correctAnswer());
  s.tap('[data-key="submit"]');
  expect(s.saved[0].streak).toBe(1); // slow answers still count for the streak
});

test('hardware keyboard works', () => {
  const s = setup();
  for (const d of String(s.correctAnswer())) window.dispatchEvent(new KeyboardEvent('keydown', { key: d }));
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  expect(s.saved).toHaveLength(1);
});

test('tapping a scratch box routes digits there, not to the answer', () => {
  const s = setup(7, {}, { ...defaultProgress(), addition: { level: 4, window: [], calibrationLeft: 10 } });
  const box = s.q('[data-scratch]');
  expect(box).not.toBeNull(); // calibration always picks the current level; level 4 problems have boxes
  box!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  s.tap('[data-key="1"]');
  expect(s.q('[data-scratch]')!.textContent).toBe('1');
  expect(s.q('[data-scratch]')!.classList.contains('focused')).toBe(true);
  expect(s.answerText()).toBe('');
  s.tap('[data-role="answer"]');
  s.tap('[data-key="2"]');
  expect(s.answerText()).toBe('2');
});

test('first pointerdown unlocks sound', () => {
  const s = setup();
  s.tap('[data-key="3"]');
  expect(s.sound.unlock).toHaveBeenCalled();
});

test('destroy removes keyboard listener', () => {
  const s = setup();
  s.app.destroy();
  window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }));
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  expect(s.saved).toHaveLength(0);
});

test('mute toggle saves and updates icon', () => {
  const s = setup();
  expect(s.sound.setMuted).toHaveBeenLastCalledWith(false);
  expect(s.q('[data-action="mute"]')!.textContent).toBe('🔊');
  s.tap('[data-action="mute"]');
  expect(s.sound.setMuted).toHaveBeenLastCalledWith(true);
  expect(s.saved.at(-1)!.muted).toBe(true);
  expect(s.q('[data-action="mute"]')!.textContent).toBe('🔇');
  s.tap('[data-action="mute"]');
  expect(s.sound.setMuted).toHaveBeenLastCalledWith(false);
});

test('install tip shows on iOS Safari and dismiss saves installTipShown', () => {
  const s = setup(1, { nav: { standalone: false } });
  expect(s.q('[data-role="install-tip"]')!.textContent).toContain('Add to Home Screen');
  s.tap('[data-action="dismiss-tip"]');
  expect(s.q('[data-role="install-tip"]')).toBeNull();
  expect(s.saved.at(-1)!.installTipShown).toBe(true);
});

test('install tip hidden when not iOS Safari', () => {
  const s = setup(1, { nav: {} });
  expect(s.q('[data-role="install-tip"]')).toBeNull();
});

test('sound unlock is retried on every pointerup and keydown (iOS gesture rules)', () => {
  const s = setup();
  s.q('[data-key="3"]')!.dispatchEvent(new Event('pointerup', { bubbles: true }));
  s.q('[data-key="3"]')!.dispatchEvent(new Event('pointerup', { bubbles: true }));
  window.dispatchEvent(new KeyboardEvent('keydown', { key: '4' }));
  expect(s.sound.unlock).toHaveBeenCalledTimes(3);
});

// One clean, quick answer at level 1 during calibration, after a perfect one, moves addition to 2 and unlocks subtraction.
const nearUnlock = () => ({ ...defaultProgress(), addition: { level: 1, window: [1], calibrationLeft: 9 } });

test('unlocking subtraction plays the level-up sound and shows a friendly message', () => {
  const s = setup(1, {}, nearUnlock());
  s.typeAnswer(s.correctAnswer());
  s.tap('[data-key="submit"]');
  expect(s.sound.levelUp).toHaveBeenCalledOnce();
  expect(s.sound.correct).not.toHaveBeenCalled();
  const msg = s.q('[data-role="message"]')!;
  expect(msg.textContent).toBe('New: subtraction!');
  expect(msg.classList.contains('good')).toBe(true);
  expect(s.saved[0].unlocked).toEqual(['addition', 'subtraction']);
});

// Addition 6 / subtraction 5 meets multiplication's unlock rule; calibrating (calibrationLeft > 0)
// keeps each op at its own level, so whichever op is drawn, finish() checks unlocks on this answer.
const nearMultiplication = (): Progress => ({
  ...defaultProgress(),
  unlocked: ['addition', 'subtraction'],
  addition: { level: 6, window: [], calibrationLeft: 9 },
  subtraction: { level: 5, window: [], calibrationLeft: 9 },
});

test('reaching addition 6 / subtraction 5 shows exactly one "New: multiplication!"', () => {
  const s = setup(1, {}, nearMultiplication());
  s.typeAnswer(s.correctAnswer());
  s.tap('[data-key="submit"]');
  expect(s.sound.levelUp).toHaveBeenCalledOnce();
  expect(s.q('[data-role="message"]')!.textContent).toBe('New: multiplication!');
  expect(s.saved[0].unlocked).toEqual(['addition', 'subtraction', 'multiplication']);
  s.advance(1000);
  s.typeAnswer(s.correctAnswer());
  s.tap('[data-key="submit"]');
  expect(s.q('[data-role="message"]')!.textContent).not.toContain('New:');
  expect(s.saved[1].unlocked).toEqual(['addition', 'subtraction', 'multiplication']);
});

// Only multiplication unlocked, calibrating at level 1, so every problem is multiplication
// at a known level — bypasses storage validation entirely via testUtil's raw `initial` override.
const multiplicationOnly = (level = 1): Progress => ({
  ...defaultProgress(),
  unlocked: ['multiplication'],
  multiplication: { level, window: [], calibrationLeft: 10 },
});

test('multiplication renders the horizontal × layout and records a clean answer', () => {
  const s = setup(1, {}, multiplicationOnly());
  expect(s.current().op).toBe('×');
  expect(s.q('[data-role="op"]')!.textContent).toBe('×');
  s.typeAnswer(s.correctAnswer());
  s.tap('[data-key="submit"]');
  expect(s.saved).toHaveLength(1);
  expect(s.saved[0].streak).toBe(1);
  expect(s.q('[data-role="answer"]')!.classList.contains('correct')).toBe(true);
});

test('multiplication: Hint is gated at hintLimit (never reaching the pass-only step), Pass reveals the rest', () => {
  const s = setup(1, {}, multiplicationOnly());
  const c = s.current();
  const steps = solve({ op: '×', a: c.a, b: c.b, level: 1 });
  const limit = hintLimit(steps);
  expect(limit).toBeLessThan(steps.length); // multiplication's trailing step is pass-only

  for (let i = 0; i < limit; i++) s.tap('[data-action="hint"]');
  expect((s.q('[data-action="hint"]') as HTMLButtonElement).disabled).toBe(true);
  expect(s.root.querySelectorAll('[data-ghost]').length).toBe(0); // answer not yet revealed
  const bubbleAtLimit = s.q('[data-role="bubble"]')!.textContent;

  // A determined extra tap on the disabled Hint button must not reach the pass-only step.
  s.tap('[data-action="hint"]');
  expect(s.q('[data-role="bubble"]')!.textContent).toBe(bubbleAtLimit);
  expect(s.q('[data-role="bubble"]')!.textContent).not.toBe(steps.at(-1)!.text);
  expect(s.root.querySelectorAll('[data-ghost]').length).toBe(0);

  s.tap('[data-action="pass"]');
  const ghosts = [...s.root.querySelectorAll('[data-ghost]')]
    .sort((x, y) => Number(x.getAttribute('data-ghost')) - Number(y.getAttribute('data-ghost')))
    .reverse()
    .map(e => e.textContent)
    .join('');
  expect(ghosts).toBe(String(c.a * c.b));
  expect(s.q('[data-action="next"]')).not.toBeNull();
});

test('multiplication: picture appears only after the first hint tap', () => {
  const s = setup(1, {}, multiplicationOnly());
  expect(s.q('[data-role="picture"]')!.children.length).toBe(0);
  s.tap('[data-action="hint"]');
  expect(s.q('[data-role="picture"]')!.children.length).toBeGreaterThan(0);
});

test('unlock message survives the auto-advance and clears on the next key', () => {
  const s = setup(1, {}, nearUnlock());
  s.typeAnswer(s.correctAnswer());
  s.tap('[data-key="submit"]');
  s.advance(1000);
  expect(s.q('[data-role="message"]')!.textContent).toBe('New: subtraction!');
  s.tap('[data-key="1"]');
  expect(s.q('[data-role="message"]')!.textContent).toBe('');
  expect(s.q('[data-role="message"]')!.classList.contains('good')).toBe(false);
});

// Only division unlocked, calibrating at level 1, so every problem is division at a known level.
const divisionOnly = (): Progress => ({
  ...defaultProgress(),
  unlocked: ['division'],
  multiplication: { level: 5, window: [], calibrationLeft: 0 },
  division: { level: 1, window: [], calibrationLeft: 10 },
});

test('division renders the horizontal ÷ layout and records a clean answer', () => {
  const s = setup(1, {}, divisionOnly());
  expect(s.current().op).toBe('÷');
  expect(s.q('.problem.horizontal')).not.toBeNull();
  s.typeAnswer(s.correctAnswer());
  s.tap('[data-key="submit"]');
  expect(s.saved[0].streak).toBe(1);
});

test('division: the picture with its pile appears only after the first hint; Pass fills the answer', () => {
  const s = setup(1, {}, divisionOnly());
  const c = s.current();
  expect(s.q('[data-role="picture"]')!.children.length).toBe(0);
  s.tap('[data-action="hint"]');
  expect(s.q('[data-role="picture"] .pile')).not.toBeNull();
  s.tap('[data-action="pass"]');
  s.advance(10000);
  const ghosts = [...s.root.querySelectorAll('[data-ghost]')]
    .sort((x, y) => Number(x.getAttribute('data-ghost')) - Number(y.getAttribute('data-ghost')))
    .reverse().map(e => e.textContent).join('');
  expect(ghosts).toBe(String(c.a / c.b));
});

test('reaching multiplication 2 announces division and the next 3 problems are division', () => {
  const nearDivision: Progress = {
    ...defaultProgress(),
    unlocked: ['addition', 'subtraction', 'multiplication'],
    addition: { level: 9, window: [], calibrationLeft: 0 },
    subtraction: { level: 9, window: [], calibrationLeft: 0 },
    multiplication: { level: 1, window: [1], calibrationLeft: 9 },
    welcome: { op: 'multiplication', left: 1 }, // makes the first problem ×, whatever the seed
  };
  const s = setup(1, {}, nearDivision);
  s.typeAnswer(s.correctAnswer());
  s.tap('[data-key="submit"]');
  expect(s.q('[data-role="message"]')!.textContent).toBe('New: division!');
  for (let i = 0; i < 3; i++) {
    s.advance(1000);
    expect(s.current().op).toBe('÷');
    s.typeAnswer(s.correctAnswer());
    s.tap('[data-key="submit"]');
  }
  expect(s.saved.at(-1)!.welcome).toBeNull();
});

describe('Robo', () => {
  const robo = (s: ReturnType<typeof setup>) => s.q('[data-role="robo"]')!;
  const light = (s: ReturnType<typeof setup>) => robo(s).querySelector<HTMLElement>('.robo-figure')!.dataset.light;
  const roboSays = (s: ReturnType<typeof setup>) => s.q('[data-role="robo-bubble"]')!.textContent;
  const message = (s: ReturnType<typeof setup>) => s.q('[data-role="message"]')!;
  const answerRight = (s: ReturnType<typeof setup>) => { s.typeAnswer(s.correctAnswer()); s.tap('[data-key="submit"]'); };
  const answerWrong = (s: ReturnType<typeof setup>) => { s.typeAnswer(s.correctAnswer() + 1); s.tap('[data-key="submit"]'); };
  const standing = { roboMode: 'standing' as const };
  // Hidden just now, so no welcome: these tests see only the walk.
  const at39 = () => ({ ...defaultProgress(), total: 39, hiddenAt: START });

  // Rectangles like an upright iPad, so Robo has room to go up beside the problem (jsdom's are all zeros).
  function ipadRects() {
    const boxes: [string, DOMRect][] = [
      ['stage', new DOMRect(16, 80, 778, 540)],
      ['problem-anchor', new DOMRect(300, 200, 200, 200)],
      // Fact hints draw ten-frames under the problem, so the picture host has a box too (an all-zero one would
      // stretch the content up to the page's corner and leave Robo no room).
      ['picture-host', new DOMRect(185, 400, 430, 100)], // two frames at full cell, centred under the anchor
      ['controls', new DOMRect(175, 640, 460, 428)],
    ];
    return vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return boxes.find(([cls]) => this.classList.contains(cls))?.[1] ?? new DOMRect(0, 0, 0, 0);
    });
  }
  afterEach(() => vi.restoreAllMocks());

  test('Robo watches with its light off while she works', () => {
    const s = setup(1, standing);
    expect(light(s)).toBe('off');
    expect(robo(s).hidden).toBe(false);
    expect(robo(s).getAttribute('aria-hidden')).toBe('true');
  });

  test('a wrong answer turns Robo red with "Not quite — try again!"; her next key turns it off', () => {
    const s = setup(1, standing);
    answerWrong(s);
    expect(light(s)).toBe('red');
    expect(roboSays(s)).toBe('Not quite — try again!');
    expect(message(s).textContent).toContain('Not quite — try again');
    expect(message(s).classList.contains('sr-only')).toBe(true);
    s.tap('[data-key="back"]');
    expect(light(s)).toBe('off');
    expect(roboSays(s)).toBe('');
  });

  test('right after a wrong try Robo says "You got it!"', () => {
    const s = setup(1, standing);
    answerWrong(s);
    s.tap('[data-key="back"]'); s.tap('[data-key="back"]'); s.tap('[data-key="back"]'); s.tap('[data-key="back"]');
    answerRight(s);
    expect(light(s)).toBe('green');
    expect(roboSays(s)).toBe('You got it!');
  });

  test('a clean right answer: green, no words', () => {
    const s = setup(1, standing);
    answerRight(s);
    expect(light(s)).toBe('green');
    expect(roboSays(s)).toBe('');
    s.advance(1000);
    expect(light(s)).toBe('off');
  });

  test('Hint sends Robo up and shows the hint in the bubble; the next problem brings it back', () => {
    ipadRects();
    const s = setup(1, standing);
    s.tap('[data-action="hint"]');
    expect(robo(s).dataset.place).toBe('up');
    expect(s.q('[data-role="bubble"]')!.classList.contains('robo-says')).toBe(true);
    expect(s.q('[data-role="bubble"]')!.textContent).not.toBe('');
    expect(robo(s).querySelector<HTMLElement>('.robo-figure')!.dataset.mouth).toBe('talk');
    answerRight(s);
    s.advance(1000);
    expect(robo(s).dataset.place).toBe('spot');
    expect(s.q('[data-role="bubble"]')!.classList.contains('robo-says')).toBe(false);
  });

  test('Hint with no room beside the problem: Robo points from its spot', () => {
    const s = setup(1, standing); // jsdom: every rectangle is zero, so there's no room
    s.tap('[data-action="hint"]');
    expect(robo(s).dataset.place).toBe('point');
    expect(s.q('[data-role="bubble"]')!.classList.contains('robo-says')).toBe(false);
  });

  test('a wrong answer while Robo is up keeps the hint and shows the message on the text line', () => {
    ipadRects();
    const s = setup(1, standing);
    s.tap('[data-action="hint"]');
    const hint = s.q('[data-role="bubble"]')!.textContent;
    answerWrong(s);
    expect(s.q('[data-role="bubble"]')!.textContent).toBe(hint);
    expect(message(s).textContent).toContain('Not quite — try again');
    expect(message(s).classList.contains('sr-only')).toBe(false);
    expect(light(s)).toBe('red');
    s.tap('[data-key="back"]');
    expect(light(s)).toBe('off');
  });

  test('right after hints while up: "You figured it out!" in the bubble beside the problem', () => {
    ipadRects();
    const s = setup(1, standing);
    s.tap('[data-action="hint"]');
    answerRight(s);
    expect(light(s)).toBe('green');
    expect(s.q('[data-role="bubble"]')!.textContent).toBe('You figured it out!');
  });

  test('reaching 40 stars plays the walk with its words and the chirp, and it ends after 4s', () => {
    const s = setup(1, standing, at39());
    answerRight(s);
    expect(s.q('[data-moment="walk"]')).not.toBeNull();
    expect(s.q('[data-role="moment-words"]')!.textContent).toBe("You've gotten 40 questions right! Keep going!");
    expect(s.sound.robo).toHaveBeenCalledOnce();
    expect(s.sound.correct).toHaveBeenCalledOnce();
    s.advance(4000);
    expect(s.q('[data-role="robo-moment"]')!.childElementCount).toBe(0);
    expect(robo(s).hasAttribute('data-away')).toBe(false);
  });

  test('reaching multiplication 2 kicks with "New: division!"', () => {
    const s = setup(1, standing, {
      ...defaultProgress(),
      unlocked: ['addition', 'subtraction', 'multiplication'],
      addition: { level: 9, window: [], calibrationLeft: 0 },
      subtraction: { level: 9, window: [], calibrationLeft: 0 },
      multiplication: { level: 1, window: [1], calibrationLeft: 9 },
      welcome: { op: 'multiplication', left: 1 },
    });
    answerRight(s);
    expect(s.q('[data-moment="kick"]')).not.toBeNull();
    expect(s.q('[data-role="moment-words"]')!.textContent).toBe('New: division!');
    expect(message(s).textContent).toBe('New: division!');
    expect(message(s).classList.contains('sr-only')).toBe(true);
    expect(s.sound.levelUp).toHaveBeenCalledOnce();
  });

  const divisionLevelUp = () => ({
    ...defaultProgress(),
    unlocked: ['addition', 'subtraction', 'multiplication', 'division'] as OpKey[],
    addition: { level: 9, window: [], calibrationLeft: 0 },
    subtraction: { level: 9, window: [], calibrationLeft: 0 },
    multiplication: { level: 9, window: [], calibrationLeft: 0 },
    division: { level: 1, window: [1], calibrationLeft: 9 },
    welcome: { op: 'division' as OpKey, left: 1 },
  });

  test("Robo's pick plays its scene: 0 picks the walk and the high five, 0.99 the cartwheel", () => {
    const first = setup(1, { ...standing, roboRng: () => 0 }, at39());
    answerRight(first);
    expect(first.q('[data-moment="walk"]')).not.toBeNull();
    const up = setup(1, { ...standing, roboRng: () => 0 }, divisionLevelUp());
    answerRight(up);
    expect(up.q('[data-moment="high-five"]')).not.toBeNull();
    const last = setup(1, { ...standing, roboRng: () => 0.99 }, at39());
    answerRight(last);
    expect(last.q('[data-moment="cartwheel"]')).not.toBeNull();
    expect(last.q('[data-role="moment-words"]')!.textContent).toBe("You've gotten 40 questions right! Keep going!");
  });

  test('a level-up that plays a tall scene (the tower) plays it', () => {
    const s = setup(1, { ...standing, roboRng: () => 4.5 / 9 }, divisionLevelUp());
    answerRight(s);
    expect(s.q('[data-moment="tower"]')).not.toBeNull();
    expect(s.root.querySelectorAll('[data-moment="tower"] .robo-figure')).toHaveLength(3);
  });

  test('reaching 100 stars plays the conga with 2 robots', () => {
    const s = setup(1, standing, { ...defaultProgress(), total: 99, hiddenAt: START });
    answerRight(s);
    expect(s.q('[data-moment="conga"]')).not.toBeNull();
    expect(s.root.querySelectorAll('[data-moment="conga"] .robo-figure')).toHaveLength(2);
    expect(s.q('[data-role="moment-words"]')!.textContent).toBe("You've gotten 100 questions right! Keep going!");
  });

  test('tapping Hint during a walk ends the walk and sends Robo up', () => {
    ipadRects();
    const s = setup(1, standing, at39());
    answerRight(s);
    s.advance(1000);
    expect(s.q('[data-moment]')).not.toBeNull();
    s.tap('[data-action="hint"]');
    expect(s.q('[data-moment]')).toBeNull();
    expect(s.root.querySelectorAll('[data-role="robo"]')).toHaveLength(1);
    expect(robo(s).hasAttribute('data-away')).toBe(false);
    expect(robo(s).dataset.place).toBe('up');
  });

  test('rotating to a layout with no room and back: Robo hides, then goes up beside the hint again', () => {
    ipadRects();
    const s = setup(1); // no roboMode: measured from the (mocked) layout
    s.tap('[data-action="hint"]');
    expect(robo(s).dataset.place).toBe('up');
    const wide = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('controls') ? new DOMRect(560, 16, 500, 780) : new DOMRect(0, 0, 0, 0);
    });
    window.dispatchEvent(new Event('resize'));
    expect(robo(s).hidden).toBe(true);
    expect(s.q('[data-role="bubble"]')!.classList.contains('robo-says')).toBe(false);
    wide.mockRestore();
    ipadRects();
    window.dispatchEvent(new Event('resize'));
    expect(robo(s).hidden).toBe(false);
    expect(robo(s).dataset.place).toBe('up');
    expect(s.q('[data-role="bubble"]')!.classList.contains('robo-says')).toBe(true);
  });

  test('wrong, then Hint: Robo goes up without the words and the text line shows them', () => {
    ipadRects();
    const s = setup(1, standing);
    answerWrong(s);
    expect(roboSays(s)).toBe('Not quite — try again!');
    s.tap('[data-action="hint"]');
    expect(robo(s).dataset.place).toBe('up');
    expect(roboSays(s)).toBe('');
    expect(message(s).classList.contains('sr-only')).toBe(false);
  });

  test('a wrong answer during a walk: when the walk ends, Robo says it and the text line hands back', () => {
    const s = setup(1, standing, at39());
    answerRight(s);
    s.advance(1000);
    answerWrong(s);
    expect(message(s).classList.contains('sr-only')).toBe(false);
    s.advance(3000); // the walk ends
    expect(roboSays(s)).toBe('Not quite — try again!');
    expect(message(s).classList.contains('sr-only')).toBe(true);
  });

  test('rotating mid-walk into a layout with no room ends the walk', () => {
    ipadRects();
    const s = setup(1, {}, at39());
    answerRight(s);
    expect(s.q('[data-moment="walk"]')).not.toBeNull();
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('controls') ? new DOMRect(560, 16, 500, 780) : new DOMRect(0, 0, 0, 0);
    });
    window.dispatchEvent(new Event('resize'));
    expect(s.q('[data-moment]')).toBeNull();
  });

  test('the next problem appearing mid-walk refits the walk to the room under it', () => {
    let anchorBottom = 400;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains('stage')) return new DOMRect(16, 80, 778, 540); // bottom 620
      if (this.classList.contains('problem-anchor')) return new DOMRect(300, 200, 200, anchorBottom - 200);
      if (this.classList.contains('controls')) return new DOMRect(175, 640, 460, 428);
      return new DOMRect(0, 0, 0, 0);
    });
    const s = setup(1, standing, at39());
    answerRight(s);
    expect(s.q('[data-moment="walk"]')!.style.height).toBe('136px');
    anchorBottom = 540; // a taller column problem comes next: 80 px left under it
    s.advance(1000);
    const walk = s.q('[data-moment="walk"]')!;
    expect([walk.style.top, walk.style.height]).toEqual(['544px', '76px']);
  });

  test('a resize that leaves the layout where it was does not cut a walk short', () => {
    ipadRects();
    const s = setup(1, {}, at39());
    answerRight(s);
    window.dispatchEvent(new Event('resize'));
    expect(s.q('[data-moment="walk"]')).not.toBeNull();
  });

  test('rotating mid-peek into a layout with room ends the peek: only one Robo', () => {
    const wide = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('controls') ? new DOMRect(560, 16, 500, 780) : new DOMRect(0, 0, 0, 0);
    });
    const s = setup(1, {}, at39());
    expect(robo(s).hidden).toBe(true);
    answerRight(s);
    expect(s.q('[data-moment="peek"]')).not.toBeNull();
    wide.mockRestore();
    ipadRects();
    window.dispatchEvent(new Event('resize'));
    expect(robo(s).hidden).toBe(false);
    expect(s.q('[data-moment]')).toBeNull();
  });

  test('a wrong answer during a walk shows the message on the text line', () => {
    const s = setup(1, standing, at39());
    answerRight(s);
    s.advance(1000);
    answerWrong(s);
    expect(message(s).textContent).toContain('Not quite — try again');
    expect(message(s).classList.contains('sr-only')).toBe(false);
  });

  test('a walk that ended early does not cut short a later moment', () => {
    const s = setup(1, { ...standing, roboRng: () => 0 }, at39());
    answerRight(s); // t=0: the walk starts; its timer would end it at 4000
    s.advance(1000);
    s.tap('[data-action="hint"]'); // ends the walk now
    answerRight(s); // hinted: a line, no surprise
    s.advance(2000);
    answerRight(s); // t=3000: clean, so a surprise until 4200
    expect(robo(s).dataset.surprise).toMatch(/^(wave|bounce)$/);
    s.advance(1000); // t=4000: the ended walk's timer must not fire
    expect(robo(s).hasAttribute('data-surprise')).toBe(true);
    s.advance(200);
    expect(robo(s).hasAttribute('data-surprise')).toBe(false);
  });

  test('destroy during a walk removes Robo and fires no more timers', () => {
    const s = setup(1, standing, at39());
    answerRight(s);
    s.app.destroy();
    expect(document.querySelector('[data-role="robo"]')).toBeNull();
    expect(document.querySelector('[data-role="robo-moment"]')).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  test('peek mode: hints and messages work as today, and 40 stars plays a peek', () => {
    const s = setup(1, { roboMode: 'peek' }, at39());
    expect(robo(s).hidden).toBe(true);
    s.tap('[data-action="hint"]');
    expect(s.q('[data-role="bubble"]')!.classList.contains('robo-says')).toBe(false);
    answerWrong(s);
    expect(message(s).classList.contains('sr-only')).toBe(false);
    s.tap('[data-key="back"]'); s.tap('[data-key="back"]'); s.tap('[data-key="back"]'); s.tap('[data-key="back"]');
    answerRight(s); // not clean: no star, so no walk
    s.advance(1000);
    answerRight(s); // clean: the 40th star
    expect(s.q('[data-moment="peek"]')).not.toBeNull();
    expect(s.q('[data-role="moment-words"]')!.textContent).toBe("You've gotten 40 questions right! Keep going!");
  });

  test('a surprise plays now and then on a clean answer', () => {
    const s = setup(1, { ...standing, roboRng: () => 0 });
    answerRight(s);
    expect(robo(s).dataset.surprise).toMatch(/^(wave|bounce)$/);
    s.advance(1200);
    expect(robo(s).hasAttribute('data-surprise')).toBe(false);
  });

  // ---- Welcome and the day streak ----
  const MIN = 60_000;
  const today = localDate(new Date(START));
  const yesterday = localDate(new Date(START - 24 * 60 * MIN));
  const sawWelcome = (s: ReturnType<typeof setup>) => /some math!$/.test(roboSays(s) ?? '');

  test('opening the app for the first time: Robo waves and says hi', () => {
    const s = setup(1, standing);
    expect(roboSays(s)).toBe("Hi! Let's do some math!");
    expect(robo(s).dataset.surprise).toBe('wave');
    expect(s.sound.robo).toHaveBeenCalledTimes(1);
    s.advance(3000);
    expect(roboSays(s)).toBe('');
    expect(robo(s).hasAttribute('data-surprise')).toBe(false);
  });

  test('opening the app again: "Welcome back"; her first key clears the words', () => {
    const s = setup(1, standing, { ...defaultProgress(), total: 41 });
    expect(roboSays(s)).toBe("Welcome back, let's do some math!");
    s.tap('[data-key="1"]');
    expect(roboSays(s)).toBe('');
  });

  test('a reload soon after a short switch is not a fresh start', () => {
    expect(sawWelcome(setup(1, standing, { ...defaultProgress(), total: 41, hiddenAt: START - 5 * MIN }))).toBe(false);
    expect(sawWelcome(setup(1, standing, { ...defaultProgress(), total: 41, hiddenAt: START - 31 * MIN }))).toBe(true);
  });

  test('coming back after 30 minutes or more welcomes her; a shorter switch does not', () => {
    const s = setup(1, standing, { ...defaultProgress(), total: 41, hiddenAt: START - 5 * MIN });
    s.hide();
    expect(s.saved.at(-1)!.hiddenAt).toBe(START);
    s.away(10 * MIN);
    s.show();
    expect(sawWelcome(s)).toBe(false);
    s.hide();
    s.away(31 * MIN);
    s.show();
    expect(roboSays(s)).toBe("Welcome back, let's do some math!");
  });

  test('coming back while Robo is up with a hint: no welcome, Robo stays beside the problem', () => {
    ipadRects();
    const s = setup(1, standing, { ...defaultProgress(), total: 41, hiddenAt: START - 5 * MIN });
    s.tap('[data-action="hint"]');
    expect(robo(s).dataset.place).toBe('up');
    s.hide();
    s.away(31 * MIN);
    s.show();
    expect(sawWelcome(s)).toBe(false);
    expect(robo(s).dataset.place).toBe('up');
  });

  test('small screens: coming back during a hint does not peek in over it', () => {
    const s = setup(1, { roboMode: 'peek' }, { ...defaultProgress(), total: 41, hiddenAt: START - 5 * MIN });
    s.tap('[data-action="hint"]');
    s.hide();
    s.away(31 * MIN);
    s.show();
    expect(s.q('[data-moment]')).toBeNull();
  });

  test('coming back while a day celebration is still playing: no welcome, the celebration carries on', () => {
    const s = setup(1, standing, { ...defaultProgress(), total: 41, hiddenAt: START,
      day: { date: today, right: 9, days: 2, lastDone: yesterday, practised: 5 } });
    answerRight(s);
    expect(robo(s).hasAttribute('data-away')).toBe(true);
    s.hide();
    s.away(31 * MIN);
    s.show();
    expect(sawWelcome(s)).toBe(false);
    expect(s.q('[data-moment="day"]')).not.toBeNull();
  });

  test('her 10th right answer of the day celebrates the days in a row', () => {
    const s = setup(1, standing, { ...defaultProgress(), total: 41, hiddenAt: START,
      day: { date: today, right: 9, days: 2, lastDone: yesterday, practised: 5 } });
    answerRight(s);
    const m = s.q('[data-moment="day"]')!;
    expect(m.dataset.tier).toBe('arms');
    expect(s.q('[data-role="moment-words"]')!.textContent).toBe('You did your math 3 days in a row! Keep it up!');
    expect(s.saved.at(-1)!.day).toEqual({ date: today, right: 10, days: 3, lastDone: today, practised: 6 });
  });
});

describe("Robo's world", () => {
  const MIN = 60_000;
  const today = localDate(new Date(START));
  const yesterday = localDate(new Date(START - 24 * 60 * MIN));
  const standing = { roboMode: 'standing' as const };
  type S = ReturnType<typeof setup>;
  const answerRight = (s: S) => { s.typeAnswer(s.correctAnswer()); s.tap('[data-key="submit"]'); };
  const pick = (s: S) => s.q('[data-role="pick"]');
  const kinds = (s: S) => [...s.root.querySelectorAll<HTMLElement>('[data-role="pick-kind"]')].map(k => k.dataset.kind);
  const robo = (s: S) => s.q('[data-role="robo"]')!;
  const bg = (s: S) => s.q('[data-role="world-bg"]')!;
  const appEl = (s: S) => s.q('.app')!;
  const down = (target: Element, init: MouseEventInit = {}) =>
    target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, ...init }));
  /** Choose a kind, tap the ground at area (x, y) and press OK. */
  function place(s: S, kind: string, x = 135, y = 250) {
    down(s.q(`[data-role="pick-kind"][data-kind="${kind}"]`)!);
    const frame = s.q('[data-role="pick-frame"]')!;
    frame.getBoundingClientRect = () => new DOMRect(0, 0, 270, 360); // one client pixel per area unit
    down(frame, { clientX: x, clientY: y });
    down(s.q('[data-role="pick-ok"]')!);
  }
  // Hidden just now, so no welcome.
  const base = (day: Progress['day'], world: Partial<Progress['world']> = {}): Progress =>
    ({ ...defaultProgress(), total: 41, hiddenAt: START, day, world: { ...defaultProgress().world, ...world } });
  /** Her very first day: nine right so far, her 10th right answer completes day 1. */
  const day5 = () => base({ date: today, right: 9, days: 0, lastDone: null, practised: 0 });
  /** A pick owed (3 days practised, none used), today not about to complete. */
  const owed = (world: Partial<Progress['world']> = {}, practised = 3) =>
    base({ date: today, right: 0, days: 5, lastDone: yesterday, practised }, world);

  test('before her first day is done the world is hidden and no pick opens', () => {
    const s = setup(1, standing, base({ date: today, right: 0, days: 0, lastDone: null, practised: 0 }));
    expect(bg(s).hidden).toBe(true);
    expect(appEl(s).hasAttribute('data-world')).toBe(false);
    expect(bg(s).nextElementSibling).toBe(appEl(s)); // behind .app
    answerRight(s);
    s.advance(5000);
    expect(pick(s)).toBeNull();
  });

  test('the 10th right answer completes day 1: the day moment plays, then the pick opens with three kinds', () => {
    const s = setup(1, standing, day5());
    answerRight(s);
    expect(s.saved.at(-1)!.day.practised).toBe(1);
    expect(s.q('[data-moment="day"]')).not.toBeNull();
    expect(pick(s)).toBeNull();
    s.advance(3499);
    expect(pick(s)).toBeNull();
    s.advance(1);
    expect(pick(s)).not.toBeNull();
    expect(kinds(s)).toHaveLength(3);
    expect(s.root.querySelectorAll('[data-role="pick"]')).toHaveLength(1);
    expect(s.q('[data-role="robo-moment"]')!.childElementCount).toBe(0);
    expect(robo(s).hidden).toBe(true);
  });

  test('a right answer while the day moment is still playing does not cut it short: the pick waits for it', () => {
    const s = setup(1, standing, { ...day5(), unlocked: ['addition', 'subtraction'] });
    answerRight(s);
    s.advance(1000);
    answerRight(s);
    expect(s.saved.at(-1)!.unlocked).toEqual(['addition', 'subtraction']); // plain: no kick replaces the day moment
    expect(s.q('[data-moment="day"]')).not.toBeNull();
    expect(pick(s)).toBeNull();
    s.advance(2500);
    expect(s.root.querySelectorAll('[data-role="pick"]')).toHaveLength(1);
  });

  for (const action of ['pass', 'hint'] as const) {
    test(`${action} while the day moment holds a pick doesn't open it; her next right answer does`, () => {
      const s = setup(1, standing, { ...day5(), unlocked: ['addition', 'subtraction'] });
      answerRight(s);
      s.advance(1000); // the next problem is answerable; the day moment still plays
      expect(s.q('[data-moment="day"]')).not.toBeNull();
      s.tap(`[data-action="${action}"]`);
      expect(pick(s)).toBeNull();
      s.advance(5000);
      expect(pick(s)).toBeNull();
      expect(s.saved.at(-1)!.world.offer).toBeNull();
      if (action === 'pass') { s.tap('[data-action="next"]'); s.advance(1000); }
      answerRight(s);
      expect(s.root.querySelectorAll('[data-role="pick"]')).toHaveLength(1);
    });
  }

  test('peek mode: a welcome back while a pick is waiting opens the pick and plays no greeting under it', () => {
    const s = setup(1, { roboMode: 'peek' }, day5());
    answerRight(s);
    s.advance(1000);
    expect(pick(s)).toBeNull();
    s.hide();
    s.away(31 * MIN);
    const robos = s.sound.robo.mock.calls.length;
    s.show();
    expect(pick(s)).not.toBeNull();
    expect(s.sound.robo.mock.calls.length).toBe(robos + 1); // only the pick's own beep-boop, no greeting
    expect(s.q('[data-role="robo-moment"]')!.childElementCount).toBe(0);
  });

  test('the same answer passed never opens a pick and practised stays the same', () => {
    const s = setup(1, standing, day5());
    s.tap('[data-action="pass"]');
    s.advance(20_000);
    expect(pick(s)).toBeNull();
    expect(s.saved.at(-1)!.day.practised).toBe(0);
  });

  test('an owed pick opens at once on any right answer, and the level-up that would have played does not', () => {
    const levelsUp: Progress = {
      ...owed(),
      unlocked: ['addition', 'subtraction', 'multiplication', 'division'],
      addition: { level: 9, window: [], calibrationLeft: 0 },
      subtraction: { level: 9, window: [], calibrationLeft: 0 },
      multiplication: { level: 9, window: [], calibrationLeft: 0 },
      division: { level: 1, window: [1], calibrationLeft: 9 },
      welcome: { op: 'division', left: 1 },
    };
    const s = setup(1, standing, levelsUp);
    answerRight(s);
    expect(s.saved.at(-1)!.division.level).toBe(2); // it really levelled up
    expect(pick(s)).not.toBeNull();
    expect(s.q('[data-moment]')).toBeNull();
    s.advance(5000);
    expect(s.q('[data-moment]')).toBeNull();
  });

  test('the pick opens with Robo\'s beep-boop and placing something pops', () => {
    const s = setup(1, standing, owed());
    const before = s.sound.robo.mock.calls.length;
    answerRight(s);
    expect(pick(s)).not.toBeNull();
    expect(s.sound.robo.mock.calls.length).toBe(before + 1);
    expect(s.sound.pop).not.toHaveBeenCalled();
    place(s, kinds(s)[0]!);
    expect(s.sound.pop).toHaveBeenCalledTimes(1);
  });

  test('the new offer is saved before the pick shows', () => {
    const s = setup(1, standing, owed());
    answerRight(s);
    expect(pick(s)).not.toBeNull();
    expect(s.saved.at(-1)!.world.offer).toEqual(kinds(s));
    expect(s.saved.at(-1)!.world.picksUsed).toBe(0);
  });

  test('choose, tap the ground, OK: saved, cheered, then the pick closes onto the world behind the math', () => {
    const s = setup(1, standing, owed());
    answerRight(s);
    const [first] = kinds(s);
    place(s, first!, 135, 250);
    const w = s.saved.at(-1)!.world;
    expect(w.items).toEqual([{ kind: first, area: 0, x: 135, y: 250 }]);
    expect(w.picksUsed).toBe(1);
    expect(w.offer).toBeNull();
    expect(s.q('[data-role="pick-words"]')!.textContent).toMatch(/!$/);
    expect(bg(s).hidden).toBe(false);
    expect(appEl(s).hasAttribute('data-world')).toBe(true);
    s.advance(2500); // PICK_CHEER_MS
    expect(pick(s)).toBeNull();
    expect(robo(s).hidden).toBe(false);
    expect(bg(s).hidden).toBe(false);
    expect(bg(s).getAttribute('aria-hidden')).toBe('true');
    expect(appEl(s).hasAttribute('data-world')).toBe(true);
    expect(bg(s).querySelector('img')!.getAttribute('src')).toContain('feGaussianBlur');
  });

  test('a world she already has is behind the math from the start', () => {
    const s = setup(1, standing, owed({ items: [{ kind: 'tree', area: 0, x: 100, y: 200 }], picksUsed: 1 }));
    expect(bg(s).hidden).toBe(false);
    expect(appEl(s).hasAttribute('data-world')).toBe(true);
    answerRight(s);
    expect(pick(s)).toBeNull();
  });

  test('the card hugs the problem (and the picture when it shows), padded, without moving anything', () => {
    const at = (x: number, y: number, w: number, h: number) => new DOMRect(x, y, w, h);
    const boxes: [string, DOMRect][] = [
      ['problem-area', at(16, 80, 778, 487)],
      ['problem-anchor', at(280, 200, 250, 260)],
      ['picture-host', at(250, 460, 310, 100)],
    ];
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return boxes.find(([cls]) => this.classList.contains(cls))?.[1] ?? new DOMRect(0, 0, 0, 0);
    });
    const tree = { kind: 'tree' as const, area: 0, x: 100, y: 200 };
    const noWorld = setup(1, standing, owed({ picksUsed: 1 }));
    const card = (s: S) => s.q('[data-role="world-card"]')!;
    expect(card(noWorld).getAttribute('aria-hidden')).toBe('true');
    expect(card(noWorld).style.width).toBe(''); // not measured without a world
    const s = setup(1, standing, owed({ items: [tree], picksUsed: 1 }));
    expect(card(s).parentElement).toBe(s.q('.problem-area'));
    // No picture: the problem anchor, padded 14px, in problem-area coordinates.
    expect([card(s).style.left, card(s).style.top, card(s).style.width, card(s).style.height])
      .toEqual(['250px', '106px', '278px', '288px']);
    s.tap('[data-action="hint"]'); // the picture host still counts only once it has a picture
    const host = s.q('.picture-host')!;
    if (host.childElementCount === 0) host.append(document.createElement('div'));
    window.dispatchEvent(new Event('resize'));
    expect([card(s).style.left, card(s).style.top, card(s).style.width, card(s).style.height])
      .toEqual(['220px', '106px', '338px', '388px']);
    vi.restoreAllMocks();
  });

  test('a saved offer reopens exactly those three after a right answer', () => {
    const s = setup(1, standing, owed({ offer: ['tree', 'lake', 'house'] }));
    answerRight(s);
    expect(kinds(s)).toEqual(['tree', 'lake', 'house']);
  });

  test('two picks owed: one at a time, the second on the next right answer after OK', () => {
    const s = setup(1, standing, owed({}, 6));
    answerRight(s);
    expect(s.root.querySelectorAll('[data-role="pick"]')).toHaveLength(1);
    place(s, kinds(s)[0]!);
    s.advance(2500);
    expect(pick(s)).toBeNull();
    expect(s.saved.at(-1)!.world.picksUsed).toBe(1);
    answerRight(s);
    // This answer (seed 1) also unlocks subtraction: the kick plays first and the second pick opens when it ends.
    expect(s.saved.at(-1)!.unlocked).toContain('subtraction');
    expect(s.q('[data-moment="kick"]')).not.toBeNull();
    expect(pick(s)).toBeNull();
    s.advance(3000);
    expect(s.root.querySelectorAll('[data-role="pick"]')).toHaveLength(1);
    place(s, kinds(s)[1]!, 60, 300);
    s.advance(2500);
    expect(s.saved.at(-1)!.world.picksUsed).toBe(2);
    expect(s.saved.at(-1)!.world.items).toHaveLength(2);
    answerRight(s);
    expect(pick(s)).toBeNull();
  });

  test('while the pick is open the pad, keyboard, Hint, Pass and mute do nothing', () => {
    const s = setup(1, standing, owed());
    answerRight(s);
    s.advance(1000); // the next problem shows underneath
    expect(pick(s)).not.toBeNull();
    const saves = s.saved.length;
    s.tap('[data-key="1"]');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }));
    expect(s.answerText()).toBe('');
    s.tap('[data-action="hint"]');
    expect(s.q('[data-role="bubble"]')!.textContent).toBe('');
    s.tap('[data-action="pass"]');
    s.tap('[data-action="mute"]');
    s.advance(3000);
    expect(s.saved.length).toBe(saves);
    expect(s.answerText()).toBe('');
    expect(pick(s)).not.toBeNull();
  });

  test('a Pass tap as the pick closes is ignored; after ACTION_GUARD_MS it works', () => {
    const s = setup(1, standing, owed());
    answerRight(s);
    const [first] = kinds(s);
    place(s, first!);
    s.advance(2500); // PICK_CHEER_MS: the pick closes
    expect(pick(s)).toBeNull();
    s.tap('[data-action="pass"]');
    s.advance(10_000);
    expect(s.root.querySelectorAll('[data-ghost]')).toHaveLength(0); // not passed
    s.advance(ACTION_GUARD_MS);
    s.tap('[data-action="pass"]');
    s.advance(10_000);
    expect(s.root.querySelectorAll('[data-ghost]').length).toBeGreaterThan(0);
  });

  test('destroy removes the world and the pick', () => {
    const s = setup(1, standing, owed({ items: [{ kind: 'tree', area: 0, x: 100, y: 200 }], picksUsed: 0 }));
    answerRight(s);
    expect(pick(s)).not.toBeNull();
    s.app.destroy();
    expect(pick(s)).toBeNull();
    expect(s.q('[data-role="world-bg"]')).toBeNull();
  });

  describe('friends move in', () => {
    const house = (x: number, friend?: 'beep' | 'boom' | 'room') =>
      ({ kind: 'house' as const, area: 0, x, y: 250, ...(friend ? { friend } : {}) });
    /** No pick owed (3 days practised, one pick used): only move-ins. */
    const housed = (items: Progress['world']['items']) => owed({ items, picksUsed: 1 });
    const moveInEl = (s: S) => s.q('[data-role="movein"]');
    const friends = (s: S) => [...s.root.querySelectorAll<HTMLElement>('[data-role="movein-friend"]')].map(b => b.dataset.friend);
    const moveIn = (s: S, friend: string) => {
      down(s.q(`[data-role="movein-friend"][data-friend="${friend}"]`)!);
      down(s.q('[data-role="movein-ok"]')!);
    };

    test('a vacant house and a right answer: the move-in opens, not a pick', () => {
      const s = setup(1, standing, housed([house(135)]));
      expect(moveInEl(s)).toBeNull();
      answerRight(s);
      expect(s.root.querySelectorAll('[data-role="movein"]')).toHaveLength(1);
      expect(pick(s)).toBeNull();
      expect(friends(s)).toEqual(['beep', 'boom', 'room']);
      expect(robo(s).hidden).toBe(true);
    });

    test('OK on Beep: saved in that house, pops, cheers, then closes when no more are owed', () => {
      const s = setup(1, standing, housed([{ kind: 'tree', area: 0, x: 60, y: 200 }, house(135)]));
      answerRight(s);
      expect(s.sound.pop).not.toHaveBeenCalled();
      moveIn(s, 'beep');
      expect(s.sound.pop).toHaveBeenCalledTimes(1);
      expect(s.saved.at(-1)!.world.items).toEqual([{ kind: 'tree', area: 0, x: 60, y: 200 }, house(135, 'beep')]);
      expect(s.saved.at(-1)!.world.picksUsed).toBe(1);
      expect(moveInEl(s)).not.toBeNull(); // the cheer
      s.advance(2500); // PICK_CHEER_MS
      expect(moveInEl(s)).toBeNull();
      expect(robo(s).hidden).toBe(false);
      answerRight(s);
      s.advance(5000);
      expect(moveInEl(s)).toBeNull(); // two friends left, but no vacant house
    });

    test('two vacant houses: two prompts in a row, the oldest first, the second offering the two left', () => {
      const s = setup(1, standing, housed([house(80), house(190)]));
      answerRight(s);
      expect(friends(s)).toEqual(['beep', 'boom', 'room']);
      moveIn(s, 'boom');
      expect(s.saved.at(-1)!.world.items).toEqual([house(80, 'boom'), house(190)]);
      s.advance(2500);
      expect(s.root.querySelectorAll('[data-role="movein"]')).toHaveLength(1);
      expect(friends(s)).toEqual(['beep', 'room']);
      moveIn(s, 'room');
      expect(s.saved.at(-1)!.world.items).toEqual([house(80, 'boom'), house(190, 'room')]);
      s.advance(2500);
      expect(moveInEl(s)).toBeNull();
      expect(robo(s).hidden).toBe(false);
    });

    test('all three housed: no prompt on a right answer, even with a vacant house', () => {
      const s = setup(1, standing, housed([house(40, 'beep'), house(100, 'boom'), house(160, 'room'), house(220)]));
      answerRight(s);
      s.advance(5000);
      expect(moveInEl(s)).toBeNull();
      expect(pick(s)).toBeNull();
    });

    test('a pick owed with a move-in: the pick first, then placing a house opens the move-in for the new one too', () => {
      const s = setup(1, standing, owed({ items: [house(80)], offer: ['house', 'tree', 'lake'] }));
      answerRight(s);
      expect(pick(s)).not.toBeNull();
      expect(moveInEl(s)).toBeNull();
      place(s, 'house', 200, 300);
      s.advance(2500);
      expect(pick(s)).toBeNull();
      expect(s.root.querySelectorAll('[data-role="movein"]')).toHaveLength(1);
      moveIn(s, 'beep');
      expect(s.saved.at(-1)!.world.items[0]).toEqual(house(80, 'beep')); // the oldest house first
      s.advance(2500);
      expect(friends(s)).toEqual(['boom', 'room']); // then the one she just placed
      moveIn(s, 'room');
      expect(s.saved.at(-1)!.world.items[1]).toMatchObject({ kind: 'house', x: 200, y: 300, friend: 'room' });
      s.advance(2500);
      expect(moveInEl(s)).toBeNull();
    });

    test('two picks owed with a vacant house: the first pick closing does not open the move-in; the second pick comes first', () => {
      const s = setup(1, standing, owed({ items: [house(80)], offer: ['house', 'tree', 'lake'] }, 6));
      answerRight(s);
      place(s, 'house', 200, 300);
      s.advance(2500);
      expect(pick(s)).toBeNull();
      expect(moveInEl(s)).toBeNull(); // another pick is owed: it waits for her next right answer
      answerRight(s);
      s.advance(3000); // a level-up kick may play first
      expect(pick(s)).not.toBeNull();
      expect(moveInEl(s)).toBeNull();
      place(s, kinds(s)[0]!, 60, 300);
      s.advance(2500);
      expect(pick(s)).toBeNull();
      expect(s.root.querySelectorAll('[data-role="movein"]')).toHaveLength(1);
    });

    test('a save from before friends (houses, no friend fields) gets the move-in on its first right answer', () => {
      const old = JSON.parse(JSON.stringify(housed([house(135), { kind: 'tree', area: 0, x: 60, y: 200 }]))) as Progress;
      const s = setup(1, standing, old);
      answerRight(s);
      expect(moveInEl(s)).not.toBeNull();
    });

    for (const action of ['pass', 'hint'] as const) {
      test(`${action} never opens the move-in; her next right answer does`, () => {
        const s = setup(1, standing, housed([house(135)]));
        s.tap(`[data-action="${action}"]`);
        s.advance(20_000);
        expect(moveInEl(s)).toBeNull();
        if (action === 'pass') { s.tap('[data-action="next"]'); s.advance(1000); }
        answerRight(s);
        expect(moveInEl(s)).not.toBeNull();
      });
    }

    test('a world celebration with a friend housed: friends wave in the sharp picture, and not with Reduce Motion', () => {
      const at39 = (): Progress => ({ ...housed([house(135, 'beep')]), total: 39 });
      const sharp = (s: S) => decodeURIComponent(s.q('[data-role="world-sharp"]')!.getAttribute('src') ?? '');
      const s = setup(1, { ...standing, roboRng: () => 0 }, at39());
      answerRight(s);
      s.advance(WORLD_DELAY_MS + SLIDE_MS);
      expect(s.q('.app')!.hasAttribute('data-world-moment')).toBe(true);
      expect(sharp(s)).toContain('animation-delay');
      s.app.destroy();
      vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q }));
      const still = setup(1, { ...standing, roboRng: () => 0 }, at39());
      answerRight(still);
      still.advance(WORLD_DELAY_MS + SLIDE_MS);
      vi.unstubAllGlobals();
      expect(still.q('.app')!.hasAttribute('data-world-moment')).toBe(true);
      expect(sharp(still)).toContain('data-friend="beep"'); // standing, still
      expect(sharp(still)).not.toContain('animation-delay');
    });

    test('held back behind a playing moment like a pick: the day moment plays first', () => {
      const s = setup(1, standing, { ...housed([house(135)]), day: { date: today, right: 9, days: 5, lastDone: yesterday, practised: 2 } });
      answerRight(s);
      expect(moveInEl(s)).toBeNull();
      s.advance(WORLD_DELAY_MS + SLIDE_MS); // the day streak plays in her world
      expect(s.q('[data-moment]')).not.toBeNull();
      expect(moveInEl(s)).toBeNull();
      s.advance(10_000);
      expect(s.root.querySelectorAll('[data-role="movein"]')).toHaveLength(1);
    });

    test('a reload with the move-in open offers the same house again', () => {
      const s = setup(1, standing, housed([house(80), house(190)]));
      answerRight(s);
      expect(moveInEl(s)).not.toBeNull();
      const saved = s.saved.at(-1)!;
      s.app.destroy();
      const again = setup(1, standing, saved);
      expect(moveInEl(again)).toBeNull();
      answerRight(again);
      again.advance(5000); // a moment this answer brings (an unlock kick) plays first
      expect(friends(again)).toEqual(['beep', 'boom', 'room']);
      moveIn(again, 'beep');
      expect(again.saved.at(-1)!.world.items).toEqual([house(80, 'beep'), house(190)]);
    });
  });
});

describe("Robo's world celebrations", () => {
  const today = localDate(new Date(START));
  const yesterday = localDate(new Date(START - 24 * 60 * 60_000));
  const standing = { roboMode: 'standing' as const };
  type S = ReturnType<typeof setup>;
  const tree = { kind: 'tree' as const, area: 0, x: 60, y: 170 };
  const answerRight = (s: S) => { s.typeAnswer(s.correctAnswer()); s.tap('[data-key="submit"]'); };
  const appEl = (s: S) => s.q('.app')!;
  const away = (s: S) => appEl(s).hasAttribute('data-world-moment');
  const skip = (s: S) => s.q('[data-role="world-skip"]')!;
  const pickEl = (s: S) => s.q('[data-role="pick"]');
  const down = (target: Element, init: MouseEventInit = {}) => target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, ...init }));
  const world = (over: Partial<Progress['world']> = {}) => ({ ...defaultProgress().world, items: [tree], picksUsed: 1, ...over });
  /** Her 40th star is her next right answer (a 20-star walk with roboRng 0), with a world. */
  const at39 = (items: Progress['world']['items'] = [tree]): Progress => ({ ...defaultProgress(), total: 39, hiddenAt: START, world: world({ items }) });
  /** Her day completes on the next right answer (day 3, no pick owed). */
  const dayDone = (): Progress => ({ ...defaultProgress(), total: 41, hiddenAt: START, world: world(),
    day: { date: today, right: 9, days: 2, lastDone: yesterday, practised: 2 } });
  const walk = (p: Progress) => setup(1, { ...standing, roboRng: () => 0 }, p);
  /** The slide is done and the scene is playing. */
  const inTheWorld = (s: S) => { answerRight(s); s.advance(WORLD_DELAY_MS + SLIDE_MS); };

  test('a 20-star celebration with a world: the tick shows, the math slides away, it plays in the world, the math comes back', () => {
    const s = walk(at39());
    answerRight(s);
    expect(away(s)).toBe(false);
    expect(s.q('[data-moment]')).toBeNull();
    s.advance(WORLD_DELAY_MS);
    expect(away(s)).toBe(true);
    expect(s.q('[data-role="world-bg"]')!.hasAttribute('data-focus')).toBe(true);
    expect(s.q('[data-role="robo"]')!.hidden).toBe(true);
    expect(s.q('[data-moment]')).toBeNull(); // the slide comes first
    s.advance(SLIDE_MS);
    expect(s.q('[data-moment="walk"]')).not.toBeNull();
    expect(skip(s).hidden).toBe(false);
    s.advance(4000);
    expect(away(s)).toBe(false);
    expect(s.q('[data-role="world-bg"]')!.hasAttribute('data-focus')).toBe(false);
    expect(s.q('[data-moment]')).toBeNull();
    expect(skip(s).hidden).toBe(true);
    s.advance(SLIDE_MS + SLIDE_SETTLE_MS); // Robo is measured again once the math is back
    expect(s.q('[data-role="robo"]')!.hidden).toBe(false);
  });

  test('the front picture shows during the scene (above the moment layer, under the skip) and goes with it', () => {
    const near = { kind: 'bush' as const, area: 0, x: 100, y: 355 };
    const s = walk(at39([tree, near]));
    const front = () => s.q('[data-role="world-front"]') as HTMLImageElement;
    expect(front().hidden).toBe(true);
    inTheWorld(s);
    expect(front().hidden).toBe(false);
    expect(decodeURIComponent(front().getAttribute('src')!)).toContain('data-kind="bush"');
    const kids = [...s.q('.app')!.parentElement!.children];
    expect(kids.indexOf(front())).toBeGreaterThan(kids.indexOf(s.q('.app')!));
    expect(kids.indexOf(front())).toBeLessThan(kids.indexOf(skip(s)));
    s.advance(4000);
    expect(front().hidden).toBe(true);
  });

  test('the words are drawn over the front picture (z and page order) and under the skip; Robo stays behind it', () => {
    const near = { kind: 'bush' as const, area: 0, x: 100, y: 355 };
    const s = walk(at39([tree, near]));
    inTheWorld(s);
    const layer = s.q('[data-role="robo-words"]')!;
    const front = s.q('[data-role="world-front"]')!;
    expect(layer.querySelector('.robo-words')).not.toBeNull();
    expect(layer.querySelector('.robo-slot')).not.toBeNull(); // a twin, hidden but for the words (CSS)
    const z = (sel: string) => Number(css.match(new RegExp('\\' + sel + '\\s*\\{[^}]*z-index:\\s*(\\d+)'))![1]);
    expect(z('.robo-words-layer')).toBeGreaterThanOrEqual(z('.world-front'));
    expect(z('.robo-words-layer')).toBeLessThan(z('.world-skip'));
    const kids = [...s.q('.app')!.parentElement!.children];
    expect(kids.indexOf(layer)).toBeGreaterThan(kids.indexOf(front));
    expect(kids.indexOf(layer)).toBeLessThan(kids.indexOf(skip(s)));
    expect(css).toMatch(/\.robo-moment-layer\[data-split\] \.robo-words\s*\{[^}]*visibility:\s*hidden/);
    s.advance(4000);
    expect(layer.children.length).toBe(0);
  });

  test('the conga sparkles ring the middle of the screen, where the line walks', () => {
    const near = { kind: 'bush' as const, area: 0, x: 100, y: 355 };
    const ring = (s: S) => [...s.q('[data-role="sparkles"]')!.children].map(k => Number.parseFloat((k as HTMLElement).style.left));
    const c = walk({ ...at39([tree, near]), total: 99 });
    inTheWorld(c);
    expect(c.q('[data-moment="conga"]')).not.toBeNull();
    const xs = ring(c);
    expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(window.innerWidth / 2, 0);
  });

  test('the world scene is the strip scene at the world size', () => {
    const s = walk(at39());
    inTheWorld(s);
    const m = s.q('[data-moment="walk"]') as HTMLElement;
    // In the world Robo is as small as a house door is tall (about 24 world units), so his scale is well under the strip's 1.
    const robot = Number.parseFloat((m.querySelector('.robo-slot') as HTMLElement).style.height);
    expect(robot).toBeGreaterThanOrEqual(20);
    expect(robot).toBeLessThan(136);
    expect(Number(m.style.getPropertyValue('--s'))).toBeCloseTo(robot / 136, 2);
  });

  test('the 100s conga plays in the world', () => {
    const s = walk({ ...defaultProgress(), total: 99, hiddenAt: START, world: world() });
    inTheWorld(s);
    expect(s.q('[data-moment="conga"]')).not.toBeNull();
    expect(away(s)).toBe(true);
  });

  test('the day streak plays in the world', () => {
    const s = walk(dayDone());
    inTheWorld(s);
    expect(s.q('[data-moment="day"]')).not.toBeNull();
    expect(away(s)).toBe(true);
  });

  test('with no items in the world every celebration plays in the strip as before', () => {
    const s = walk(at39([]));
    answerRight(s);
    expect(s.q('[data-moment="walk"]')).not.toBeNull();
    s.advance(WORLD_DELAY_MS + SLIDE_MS);
    expect(away(s)).toBe(false);
    expect(s.q('[data-role="world-bg"]')!.hasAttribute('data-focus')).toBe(false);
  });

  test('level-ups and the unlock kick stay in the strip even with a world', () => {
    const up = setup(1, { ...standing, roboRng: () => 0 }, {
      ...defaultProgress(), hiddenAt: START, world: world(),
      unlocked: ['addition', 'subtraction', 'multiplication', 'division'] as OpKey[],
      addition: { level: 9, window: [], calibrationLeft: 0 }, subtraction: { level: 9, window: [], calibrationLeft: 0 },
      multiplication: { level: 9, window: [], calibrationLeft: 0 }, division: { level: 1, window: [1], calibrationLeft: 9 },
      welcome: { op: 'division' as OpKey, left: 1 },
    });
    answerRight(up);
    up.advance(WORLD_DELAY_MS + SLIDE_MS);
    expect(up.q('[data-moment="high-five"]')).not.toBeNull();
    expect(away(up)).toBe(false);
    const kick = setup(1, standing, {
      ...defaultProgress(), hiddenAt: START, world: world(), unlocked: ['addition', 'subtraction', 'multiplication'] as OpKey[],
      addition: { level: 9, window: [], calibrationLeft: 0 }, subtraction: { level: 9, window: [], calibrationLeft: 0 },
      multiplication: { level: 1, window: [1], calibrationLeft: 9 }, welcome: { op: 'multiplication' as OpKey, left: 1 },
    });
    answerRight(kick);
    expect(kick.q('[data-moment="kick"]')).not.toBeNull();
    expect(away(kick)).toBe(false);
  });

  test('only the » button ends it: taps on the pad, the world and the card do nothing; the button brings the math back at once', () => {
    const s = walk(at39());
    inTheWorld(s);
    down(s.q('[data-key="5"]')!);
    down(s.q('[data-role="world-bg"]')!);
    down(s.q('[data-role="robo-moment"]')!);
    down(s.root);
    expect(away(s)).toBe(true);
    expect(s.q('[data-moment="walk"]')).not.toBeNull();
    expect(skip(s).textContent).toBe('»');
    expect(skip(s).getAttribute('aria-label')).toBe('Skip');
    down(skip(s));
    expect(away(s)).toBe(false);
    expect(s.q('[data-moment]')).toBeNull();
    expect(s.q('[data-role="world-bg"]')!.hasAttribute('data-focus')).toBe(false);
    expect(skip(s).hidden).toBe(true);
    s.advance(10_000); // nothing left to fire
    expect(away(s)).toBe(false);
  });

  test('nothing can be answered while the math is away: pad, Hint, Pass and the keyboard do nothing', () => {
    const s = walk(at39());
    inTheWorld(s);
    const saves = s.saved.length;
    for (const sel of ['[data-key="5"]', '[data-key="submit"]', '[data-action="hint"]', '[data-action="pass"]']) down(s.q(sel)!);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '5' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(s.answerText()).toBe('');
    expect(s.saved.length).toBe(saves);
    expect(s.q('[data-role="bubble"], .bubble')?.textContent ?? '').toBe('');
  });

  test('when the math comes back the keys work', () => {
    const s = walk(at39());
    inTheWorld(s);
    down(skip(s));
    s.advance(ACTION_GUARD_MS);
    const saves = s.saved.length;
    answerRight(s);
    expect(s.saved.length).toBe(saves + 1);
  });

  test('a day celebration that owes a pick: finishing it opens the pick, with the math back under it', () => {
    const s = walk({ ...defaultProgress(), total: 41, hiddenAt: START, world: world({ picksUsed: 0 }),
      day: { date: today, right: 9, days: 0, lastDone: null, practised: 0 } });
    inTheWorld(s);
    expect(s.q('[data-moment="day"]')).not.toBeNull();
    s.advance(3500);
    expect(pickEl(s)).not.toBeNull();
    expect(away(s)).toBe(false); // the math slid back under the pick
    expect(s.q('[data-role="world-skip"]')!.hidden).toBe(true);
  });

  test('skipping a day celebration that owes a pick opens the pick too', () => {
    const s = walk({ ...defaultProgress(), total: 41, hiddenAt: START, world: world({ picksUsed: 0 }),
      day: { date: today, right: 9, days: 0, lastDone: null, practised: 0 } });
    inTheWorld(s);
    down(skip(s));
    expect(pickEl(s)).not.toBeNull();
    expect(s.root.querySelectorAll('[data-role="pick"]')).toHaveLength(1);
    expect(away(s)).toBe(false);
  });

  test('review: Robo is not measured (and not shown) while the math is still sliding back, only once it is back', () => {
    const s = walk(at39());
    inTheWorld(s);
    down(skip(s));
    expect(away(s)).toBe(false);
    expect(s.q('[data-role="robo"]')!.hidden).toBe(true); // the keys are still moving: a measure now would put him off-screen
    window.dispatchEvent(new Event('resize')); // (a measure from the next problem or the ResizeObserver) must not show him either
    s.advance(SLIDE_MS + SLIDE_SETTLE_MS - 1);
    expect(s.q('[data-role="robo"]')!.hidden).toBe(true);
    s.advance(1);
    expect(s.q('[data-role="robo"]')!.hidden).toBe(false);
  });

  test('review: right after a celebration ends, taps are ignored for a moment (a double-tap on » must not mute or type)', () => {
    const s = walk(at39());
    inTheWorld(s);
    const mutes = s.sound.setMuted.mock.calls.length;
    down(skip(s));
    down(s.q('[data-action="mute"]')!); // the second tap of a double-tap lands where the mute button is
    down(s.q('[data-key="5"]')!);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '5' }));
    expect(s.sound.setMuted.mock.calls.length).toBe(mutes);
    expect(s.answerText()).toBe('');
    s.advance(ACTION_GUARD_MS);
    down(s.q('[data-key="5"]')!);
    expect(s.answerText()).toBe('5');
    down(s.q('[data-action="mute"]')!);
    expect(s.sound.setMuted.mock.calls.length).toBe(mutes + 1);
  });

  test('a rotation (any resize) ends it at once: math and Robo back, nothing left to fire', () => {
    const s = walk(at39());
    inTheWorld(s);
    window.dispatchEvent(new Event('resize'));
    expect(away(s)).toBe(false);
    expect(s.q('[data-moment]')).toBeNull();
    expect(s.q('[data-role="world-bg"]')!.hasAttribute('data-focus')).toBe(false);
    expect(s.q('[data-role="robo"]')!.hidden).toBe(false);
    expect(skip(s).hidden).toBe(true);
    expect(() => s.advance(20_000)).not.toThrow();
    expect(away(s)).toBe(false);
  });

  test('a rotation during the delay or the slide also ends it', () => {
    const s = walk(at39());
    answerRight(s);
    s.advance(WORLD_DELAY_MS + 100);
    expect(away(s)).toBe(true);
    window.dispatchEvent(new Event('resize'));
    expect(away(s)).toBe(false);
    s.advance(20_000);
    expect(s.q('[data-moment]')).toBeNull();
  });

  test('a welcome-back greeting does not cut a world celebration short', () => {
    const s = walk(at39());
    inTheWorld(s);
    s.hide();
    s.away(31 * 60_000);
    s.show();
    expect(away(s)).toBe(true);
    expect(s.q('[data-moment="walk"]')).not.toBeNull();
  });

  test('css: the slide moves the problem up and the keys down; Reduce Motion fades; the » is a finger wide, above the scene', () => {
    const slide = css.match(/\.app\[data-world-moment\][^{]*\{[^}]*\}/g)!.join('\n');
    expect(slide).toMatch(/translateY\(-/);
    expect(slide).toMatch(/translateY\(/);
    expect(slide).toMatch(/pointer-events:\s*none/);
    const reduce = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)', css.indexOf('data-world-moment')));
    expect(reduce).toMatch(/data-world-moment/);
    expect(reduce.slice(0, reduce.indexOf('}\n}'))).not.toMatch(/translateY/);
    expect(css).toMatch(/\.world-skip\s*\{[^}]*min-width:\s*44px[^}]*min-height:\s*44px/);
    expect(css).toMatch(/\.world-skip\s*\{[^}]*z-index:\s*7/);
    expect(css).not.toMatch(/filter:\s*blur/);
  });
});

describe('blank shapes', () => {
  const shaped = (seed = 1) => setup(seed, { shapeShare: 1 });

  test('a shape problem draws the blank in the sum, and the typed number finishes it', () => {
    const s = shaped();
    expect(s.q('[data-shape]')).not.toBeNull();
    const first = s.current();
    s.typeAnswer(s.correctAnswer());
    s.tap('[data-key="submit"]');
    expect(s.saved).toHaveLength(1);
    expect(s.q('[data-role="answer"]')!.classList.contains('correct')).toBe(true);
    s.advance(1000);
    expect(s.current()).not.toEqual(first);
  });

  const sumOf = (s: ReturnType<typeof shaped>) => { const c = s.current(); return c.op === '+' ? c.a + c.b : c.a - c.b; };
  const boxTexts = (s: ReturnType<typeof shaped>) =>
    [...s.root.querySelectorAll('[data-role="answer"] .cell')].map(x => x.textContent);

  test('typing the sum instead of the blank is wrong, and the sum shows in full', () => {
    const s = shaped();
    s.typeAnswer(sumOf(s));
    expect(s.answerText()).toBe(String(sumOf(s)));
    s.tap('[data-key="submit"]');
    expect(s.saved).toHaveLength(0);
    expect(s.q('[data-role="answer"]')!.classList.contains('faded')).toBe(true);
  });

  test('typing 10 for a sum of 10 that starts with the answer (9 + [] = 10) shows 10 and is wrong', () => {
    for (let seed = 1; seed < 400; seed++) {
      const s = shaped(seed);
      if (sumOf(s) !== 10 || !'10'.startsWith(String(s.correctAnswer()))) continue;
      s.typeAnswer(10);
      expect(s.answerText()).toBe('10');
      s.tap('[data-key="submit"]');
      expect(s.saved).toHaveLength(0);
      expect(s.q('[data-role="answer"]')!.classList.contains('faded')).toBe(true);
      return;
    }
    throw new Error('no seed gave a sum of 10 that starts with the answer');
  });

  test('a one-digit answer has two boxes and sits in the ones box, which is right', () => {
    for (let seed = 1; seed < 200; seed++) {
      const s = shaped(seed);
      if (String(s.correctAnswer()).length !== 1) continue;
      expect(boxTexts(s)).toHaveLength(2);
      s.typeAnswer(s.correctAnswer());
      expect(boxTexts(s)).toEqual(['', String(s.correctAnswer())]);
      s.tap('[data-key="submit"]');
      expect(s.saved).toHaveLength(1);
      return;
    }
    throw new Error('no one-digit answer');
  });

  test('a three-digit entry is held at two for a one-digit answer', () => {
    for (let seed = 1; seed < 200; seed++) {
      const s = shaped(seed);
      if (String(s.correctAnswer()).length !== 1) continue;
      s.typeAnswer(123);
      expect(s.answerText()).toBe('12');
      return;
    }
    throw new Error('no one-digit answer');
  });

  test('two hints show two bubbles and no ghost digits; Hint is then disabled', () => {
    const s = shaped();
    s.tap('[data-action="hint"]');
    const first = s.q('[data-role="bubble"]')!.textContent;
    expect(first).not.toBe('');
    s.tap('[data-action="hint"]');
    const second = s.q('[data-role="bubble"]')!.textContent;
    expect(second).not.toBe(first);
    expect(s.root.querySelectorAll('[data-ghost]').length).toBe(0);
    expect((s.q('[data-action="hint"]') as HTMLButtonElement).disabled).toBe(true);
  });

  test('Pass shows the ghost digits of the typed number, then Next works', () => {
    const s = shaped();
    const answer = s.correctAnswer();
    s.tap('[data-action="pass"]');
    s.advance(10000);
    const digits = [...s.root.querySelectorAll('[data-ghost]')]
      .sort((x, y) => Number(y.getAttribute('data-ghost')) - Number(x.getAttribute('data-ghost')))
      .map(e => e.textContent).join('');
    expect(digits).toBe(String(answer));
    s.tap('[data-action="next"]');
    expect(s.q('[data-action="next"]')).toBeNull();
    expect(s.q('[data-role="answer"]')!.textContent).toBe('');
  });

  test('Pass puts a one-digit answer in the ones ghost box, the tens box empty', () => {
    for (let seed = 1; seed < 200; seed++) {
      const s = shaped(seed);
      if (String(s.correctAnswer()).length !== 1) continue;
      const answer = String(s.correctAnswer());
      s.tap('[data-action="pass"]');
      s.advance(10000);
      expect([...s.root.querySelectorAll('[data-role="ghosts"] .cell')].map(x => x.textContent)).toEqual(['', answer]);
      return;
    }
    throw new Error('no one-digit answer');
  });

  test('a shape miss leaves the arithmetic level alone', () => {
    const s = shaped();
    s.tap('[data-action="pass"]');
    s.advance(10000);
    const saved = s.saved.at(-1)!;
    expect(saved.addition.level).toBe(defaultProgress().addition.level);
    expect(saved.subtraction.level).toBe(defaultProgress().subtraction.level);
  });

  test('without the dep, the default share still serves plain problems too', () => {
    const s = setup(1, { shapeShare: undefined });
    let plain = 0, shapes = 0;
    for (let i = 0; i < 40; i++) {
      if (s.q('[data-shape]')) shapes++; else plain++;
      s.tap('[data-action="pass"]');
      s.advance(10000);
      s.tap('[data-action="next"]');
      s.advance(ACTION_GUARD_MS + 1);
    }
    expect(plain).toBeGreaterThan(0);
    expect(shapes).toBeGreaterThan(0);
  });
});

describe('block problems', () => {
  const tapForm = (f?: string) => f === 'blocks-blocks' || f === 'number-blocks';
  /** The first seed (from 1) whose first problem is a block problem matching `want`. */
  function blocks(want: (form: string) => boolean, initial?: Progress) {
    for (let seed = 1; seed < 400; seed++) {
      const s = setup(seed, { blockShare: 1 }, initial);
      const form = s.q('.block-problem')?.dataset.form;
      if (form && want(form)) return s;
      s.app.destroy();
    }
    throw new Error('no seed gave that block form');
  }
  const typed = () => blocks(f => f === 'blocks-number');
  const tapped = () => blocks(tapForm);
  const choices = (s: ReturnType<typeof setup>) => [...s.root.querySelectorAll<HTMLButtonElement>('[data-role="choice"]')];
  const choiceOf = (s: ReturnType<typeof setup>, v: number) => s.q(`[data-role="choice"][data-value="${v}"]`)!;
  const wrongValues = (s: ReturnType<typeof setup>) => choices(s).map(c => Number(c.dataset.value)).filter(v => v !== s.correctAnswer());
  const tapChoice = (s: ReturnType<typeof setup>, v: number) => choiceOf(s, v).dispatchEvent(new Event('pointerdown', { bubbles: true }));
  const pad = (s: ReturnType<typeof setup>) => s.q('.pad')!;

  test('a typed blocks-number problem draws block groups and the pad, and the typed number advances', () => {
    const s = typed();
    expect(s.root.querySelectorAll('.block-group')).toHaveLength(2);
    expect(pad(s).hidden).toBe(false);
    expect(choices(s)).toHaveLength(0);
    const first = s.current();
    s.typeAnswer(s.correctAnswer());
    s.tap('[data-key="submit"]');
    expect(s.saved).toHaveLength(1);
    expect(s.q('[data-role="answer"]')!.classList.contains('correct')).toBe(true);
    expect(s.saved[0].blocks.addition).not.toEqual(defaultProgress().blocks.addition);
    s.advance(ADVANCE_MS);
    expect(s.current()).not.toEqual(first);
  });

  test('Pass on a typed block problem says the answer in the bubble, then Next works', () => {
    const s = typed();
    const answer = s.correctAnswer();
    s.tap('[data-action="pass"]');
    s.advance(10000);
    expect(s.q('[data-role="bubble"]')!.textContent).toContain(`The answer is ${answer}`);
    expect(s.saved).toHaveLength(1);
    s.tap('[data-action="next"]');
    expect(s.q('[data-action="next"]')).toBeNull();
  });

  test('Pass on a typed block problem shows the answer as ghost digits in max(2, digits) boxes', () => {
    const s = typed();
    const answer = String(s.correctAnswer());
    expect(s.root.querySelectorAll('[data-role="answer"] .cell')).toHaveLength(Math.max(2, answer.length));
    s.tap('[data-action="pass"]');
    s.advance(10000);
    const digits = [...s.root.querySelectorAll('[data-ghost]')]
      .sort((x, y) => Number(y.getAttribute('data-ghost')) - Number(x.getAttribute('data-ghost')))
      .map(e => e.textContent).join('');
    expect(digits).toBe(answer);
  });

  test('a typed block problem takes no more digits than it has boxes', () => {
    const s = typed();
    const boxes = s.root.querySelectorAll('[data-role="answer"] .cell').length;
    s.typeAnswer(12345);
    expect(s.answerText()).toBe('12345'.slice(0, boxes));
  });

  /** The pictures she can still tap. */
  const tappable = (s: ReturnType<typeof setup>) => choices(s).filter(c => !c.disabled).map(c => Number(c.dataset.value));

  test('after one wrong tap, Hint is disabled ("That\'s every hint!") and dims nothing: it would leave only the right picture', () => {
    for (const pick of [0, 1]) {
      const s = tapped();
      const w = wrongValues(s)[pick];
      tapChoice(s, w);
      const hintBtn = s.q('[data-action="hint"]') as HTMLButtonElement;
      expect(hintBtn.disabled).toBe(true);
      expect(hintBtn.textContent).toContain("That's every hint!");
      s.tap('[data-action="hint"]');
      expect(s.root.querySelectorAll('.choice.dim')).toHaveLength(0);
      expect(tappable(s)).toHaveLength(2);
      expect(tappable(s)).toContain(s.correctAnswer());
      expect(s.q('[data-role="bubble"]')!.textContent).not.toContain('The answer is');
      s.app.destroy();
    }
  });

  test('Hint first (dims one wrong), then a wrong tap on the other: the shown dim stays, nothing is solved, the right one is left because she ruled out the last wrong herself', () => {
    const s = tapped();
    s.tap('[data-action="hint"]');
    const dimmed = choices(s).filter(c => c.classList.contains('dim')).map(c => Number(c.dataset.value));
    expect(dimmed).toHaveLength(1);
    expect(tappable(s)).toHaveLength(2);
    const other = wrongValues(s).find(v => v !== dimmed[0])!;
    tapChoice(s, other);
    expect(choices(s).filter(c => c.classList.contains('dim')).map(c => Number(c.dataset.value))).toEqual(dimmed);
    expect(choiceOf(s, other).classList.contains('wrong')).toBe(true);
    expect(choiceOf(s, s.correctAnswer()).classList.contains('correct')).toBe(false);
    expect(s.q('[data-role="bubble"]')!.textContent).not.toContain('The answer is');
    expect((s.q('[data-action="hint"]') as HTMLButtonElement).disabled).toBe(true);
    expect(tappable(s)).toEqual([s.correctAnswer()]);
    tapChoice(s, s.correctAnswer());
    expect(s.saved).toHaveLength(1);
    expect(s.saved[0].total).toBe(0);
  });

  test('with both wrong choices tapped, Hint is disabled and dims nothing', () => {
    const s = tapped();
    for (const w of wrongValues(s)) tapChoice(s, w);
    const hintBtn = s.q('[data-action="hint"]') as HTMLButtonElement;
    expect(hintBtn.disabled).toBe(true);
    s.tap('[data-action="hint"]');
    expect(s.root.querySelectorAll('.choice.dim')).toHaveLength(0);
    expect((choiceOf(s, s.correctAnswer()) as HTMLButtonElement).disabled).toBe(false);
    tapChoice(s, s.correctAnswer());
    expect(s.saved).toHaveLength(1);
  });

  test('a tap form shows three choices and hides the pad', () => {
    const s = tapped();
    expect(choices(s)).toHaveLength(3);
    expect(choices(s).map(c => Number(c.dataset.value))).toContain(s.correctAnswer());
    expect(pad(s).hidden).toBe(true);
    expect(pad(s).isConnected).toBe(true);
  });

  test('tapping the right choice is a right answer at once: total +1, the block ladder moves, next after ADVANCE_MS', () => {
    const s = tapped();
    const first = s.current();
    tapChoice(s, s.correctAnswer());
    expect(s.saved).toHaveLength(1);
    expect(s.saved[0].total).toBe(1);
    expect(s.saved[0].blocks.addition).not.toEqual(defaultProgress().blocks.addition);
    expect(s.sound.correct.mock.calls.length + s.sound.levelUp.mock.calls.length).toBe(1);
    expect(choiceOf(s, s.correctAnswer()).classList.contains('correct')).toBe(true);
    s.advance(ADVANCE_MS - 1);
    expect(s.current()).toEqual(first);
    s.advance(1);
    expect(s.current()).not.toEqual(first);
  });

  test('a wrong choice is marked wrong and disabled, says try again, ignores a second tap, then the right one counts (not clean)', () => {
    const s = tapped();
    const answer = s.correctAnswer();
    const [wrong] = wrongValues(s);
    tapChoice(s, wrong);
    expect(s.saved).toHaveLength(0);
    expect(s.sound.wrong).toHaveBeenCalledOnce();
    const w = choiceOf(s, wrong) as HTMLButtonElement;
    expect(w.classList.contains('wrong')).toBe(true);
    expect(w.disabled).toBe(true);
    expect(s.q('[data-role="message"]')!.textContent).toBe('Not quite — try again');
    tapChoice(s, wrong);
    expect(s.sound.wrong).toHaveBeenCalledOnce();
    expect(s.saved).toHaveLength(0);
    tapChoice(s, answer);
    expect(s.saved).toHaveLength(1);
    expect(s.saved[0].total).toBe(0);
    expect(s.saved[0].streak).toBe(0);
  });

  test('Hint dims exactly one wrong choice, never the right one, then reads "That\'s every hint!"; a dimmed choice does nothing', () => {
    const s = tapped();
    s.tap('[data-action="hint"]');
    const dimmed = choices(s).filter(c => c.classList.contains('dim'));
    expect(dimmed).toHaveLength(1);
    expect(Number(dimmed[0].dataset.value)).not.toBe(s.correctAnswer());
    expect(dimmed[0].disabled).toBe(true);
    const hintBtn = s.q('[data-action="hint"]') as HTMLButtonElement;
    expect(hintBtn.disabled).toBe(true);
    expect(hintBtn.textContent).toContain("That's every hint!");
    tapChoice(s, Number(dimmed[0].dataset.value));
    expect(s.sound.wrong).not.toHaveBeenCalled();
    expect(s.saved).toHaveLength(0);
  });

  test('Pass shows the right choice correct, scores once as passed, and shows Next', () => {
    const s = tapped();
    s.tap('[data-action="pass"]');
    s.advance(10000);
    expect(choiceOf(s, s.correctAnswer()).classList.contains('correct')).toBe(true);
    expect(s.saved).toHaveLength(1);
    expect(s.saved[0].total).toBe(0);
    expect(s.q('[data-action="next"]')!.textContent).toBe('Next →');
  });

  test('digit keys and Enter do nothing on a tap form', () => {
    const s = tapped();
    for (const d of String(s.correctAnswer())) {
      s.tap(`[data-key="${d}"]`);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: d }));
    }
    s.tap('[data-key="submit"]');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(s.saved).toHaveLength(0);
    expect(s.sound.wrong).not.toHaveBeenCalled();
    expect(s.q('[data-role="message"]')!.textContent).toBe('');
  });

  test('a tap on a choice does nothing on a typed form', () => {
    const s = typed();
    const fake = document.createElement('button');
    fake.dataset.role = 'choice';
    fake.dataset.value = String(s.correctAnswer());
    s.q('.controls')!.append(fake);
    fake.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(s.saved).toHaveLength(0);
    expect(s.sound.wrong).not.toHaveBeenCalled();
  });

  test('choices are ignored once the problem is correct', () => {
    const s = tapped();
    tapChoice(s, s.correctAnswer());
    for (const v of wrongValues(s)) tapChoice(s, v);
    tapChoice(s, s.correctAnswer());
    expect(s.saved).toHaveLength(1);
    expect(s.sound.wrong).not.toHaveBeenCalled();
  });

  test('choices are ignored while passing and once passed', () => {
    const s = tapped();
    s.tap('[data-action="pass"]');
    tapChoice(s, s.correctAnswer());
    for (const v of wrongValues(s)) tapChoice(s, v);
    expect(s.saved).toHaveLength(1);
    s.advance(10000);
    expect(s.q('[data-action="next"]')).not.toBeNull();
    tapChoice(s, s.correctAnswer());
    for (const v of wrongValues(s)) tapChoice(s, v);
    expect(s.saved).toHaveLength(1);
    expect(s.sound.wrong).not.toHaveBeenCalled();
    expect(s.sound.correct).not.toHaveBeenCalled();
  });

  test('the next problem starts with no wrong choices', () => {
    for (let seed = 1; seed < 400; seed++) {
      const s = setup(seed, { blockShare: 1 });
      if (!tapForm(s.q('.block-problem')?.dataset.form)) { s.app.destroy(); continue; }
      tapChoice(s, wrongValues(s)[0]);
      tapChoice(s, s.correctAnswer());
      s.advance(ADVANCE_MS);
      if (!tapForm(s.q('.block-problem')?.dataset.form)) { s.app.destroy(); continue; }
      expect(s.root.querySelectorAll('.choice.wrong')).toHaveLength(0);
      expect(choices(s).every(c => !c.disabled)).toBe(true);
      return;
    }
    throw new Error('no seed gave two tap forms in a row');
  });

  // The choices row is much shorter than the pad, so switching between them moves the controls and the stage. That is not a
  // rotation: a celebration from the right answer keeps playing into the next problem, as it does for any other next problem.
  test.each([['typed', 'tapped'], ['tapped', 'typed']])('a celebration keeps playing when the next problem goes from %s to %s', (from, to) => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const tapping = this.ownerDocument.querySelector<HTMLElement>('.pad')?.hidden === true;
      if (this.classList.contains('controls')) return tapping ? new DOMRect(175, 880, 460, 188) : new DOMRect(175, 640, 460, 428);
      if (this.classList.contains('stage')) return tapping ? new DOMRect(16, 80, 778, 780) : new DOMRect(16, 80, 778, 540);
      if (this.classList.contains('problem-anchor')) return new DOMRect(300, 200, 200, 200);
      return new DOMRect(0, 0, 0, 0);
    });
    const kind = (s: ReturnType<typeof setup>) => (tapForm(s.q('.block-problem')?.dataset.form) ? 'tapped' : 'typed');
    const at39 = { ...defaultProgress(), total: 39, hiddenAt: START };
    for (let seed = 1; seed < 400; seed++) {
      const s = setup(seed, { blockShare: 1, roboMode: 'standing' }, at39);
      if (kind(s) !== from) { s.app.destroy(); continue; }
      if (from === 'tapped') tapChoice(s, s.correctAnswer());
      else { s.typeAnswer(s.correctAnswer()); s.tap('[data-key="submit"]'); }
      expect(s.q('[data-moment="walk"]')).not.toBeNull();
      s.advance(ADVANCE_MS);
      if (kind(s) !== to) { s.app.destroy(); continue; }
      expect(s.q('[data-moment="walk"]')).not.toBeNull();
      return;
    }
    throw new Error(`no seed went from ${from} to ${to}`);
  });

  test('without the dep, the default share still serves block problems too', () => {
    const s = setup(1, { blockShare: undefined });
    let plain = 0, block = 0;
    for (let i = 0; i < 40; i++) {
      if (s.q('.block-problem')) block++; else plain++;
      s.tap('[data-action="pass"]');
      s.advance(10000);
      s.tap('[data-action="next"]');
      s.advance(ACTION_GUARD_MS + 1);
    }
    expect(plain).toBeGreaterThan(0);
    expect(block).toBeGreaterThan(0);
  });
});


describe('the hidden progress panel (long-press on mute)', () => {
  const up = () => document.dispatchEvent(new Event('pointerup'));

  test('a plain tap on mute still just toggles the sound', () => {
    const s = setup();
    s.tap('[data-action="mute"]');
    up();
    s.advance(DEBUG_HOLD_MS + 100);
    expect(s.q('[data-role="debug-panel"]')).toBeNull();
    expect(s.saved.at(-1)!.muted).toBe(true);
  });

  test('holding mute opens the panel with her levels and leaves the sound as it was', () => {
    const s = setup(1, { version: 'v-test' }, { ...defaultProgress(), addition: { ...defaultProgress().addition, level: 5 } });
    s.tap('[data-action="mute"]');
    s.advance(DEBUG_HOLD_MS);
    const panel = s.q('[data-role="debug-panel"]')!;
    expect(panel.textContent).toContain('level 5');
    expect(panel.textContent).toContain('v-test');
    expect(s.saved.at(-1)!.muted).toBe(false);
    expect(s.q('[data-action="mute"]')!.textContent).toBe('🔊');
  });

  test('Copy sends the progress JSON; any other tap closes the panel', async () => {
    const copyText = vi.fn().mockResolvedValue(true);
    const s = setup(1, { copyText });
    s.tap('[data-action="mute"]');
    s.advance(DEBUG_HOLD_MS);
    s.tap('[data-role="debug-copy"]');
    expect(copyText).toHaveBeenCalledOnce();
    expect(JSON.parse(copyText.mock.calls[0][0]).version).toBe(14);
    expect(s.q('[data-role="debug-panel"]')).not.toBeNull();
    s.tap('[data-role="debug-panel"]');
    expect(s.q('[data-role="debug-panel"]')).toBeNull();
  });

  test('while the panel is open the pad and the problem do nothing', () => {
    const s = setup();
    s.tap('[data-action="mute"]');
    s.advance(DEBUG_HOLD_MS);
    s.tap('[data-key="5"]'); // closes the panel, does not type
    expect(s.q('[data-role="debug-panel"]')).toBeNull();
    expect(s.answerText()).toBe('');
  });
});

describe('number-sense problems', () => {
  type S = ReturnType<typeof setup>;
  /** Past calibration, with the place ladder at `placeLevel` (place-value "worth" problems start at stage 2). */
  const settled = (placeLevel: number): Progress => {
    const base = defaultProgress();
    return { ...base, numbers: { skip: { ...base.numbers.skip, calibrationLeft: 0 }, place: { ...base.numbers.place, calibrationLeft: 0, level: placeLevel } } };
  };
  const withPlaceStage2 = settled(2);
  const style = (s: S) => s.q('.sense-problem')?.dataset.style;
  /** The first seed (from 1) whose first problem is a number-sense problem of a wanted style. */
  function sense(want: (style: string) => boolean, initial: Progress = withPlaceStage2) {
    for (let seed = 1; seed < 400; seed++) {
      const s = setup(seed, { numberShare: 1 }, initial);
      const st = style(s);
      if (st && want(st)) return s;
      s.app.destroy();
    }
    throw new Error('no seed gave that sense style');
  }
  /** The answer, read back from what is on screen. */
  function answerOf(s: S): number {
    const st = style(s);
    if (st === 'blocks') return Number(s.q('.block-group')!.dataset.n);
    if (st === 'worth') {
      const digits = [...s.root.querySelectorAll<HTMLElement>('.sense-number .digit')];
      const mark = digits.find(d => d.classList.contains('mark'))!;
      return Number(mark.textContent) * { hundreds: 100, tens: 10, ones: 1 }[mark.dataset.place as 'hundreds'];
    }
    const slots = [...s.root.querySelectorAll('.sense-slot')];
    const blank = slots.findIndex(x => x.querySelector('.sense-num') === null);
    const known = slots.map((x, i) => [i, Number(x.querySelector('.sense-num')?.textContent)] as const).filter(([i]) => i !== blank);
    const step = (known[1][1] - known[0][1]) / (known[1][0] - known[0][0]);
    return known[0][1] + (blank - known[0][0]) * step;
  }
  const typedStyle = (st: string) => st !== 'worth';
  const choices = (s: S) => [...s.root.querySelectorAll<HTMLButtonElement>('[data-role="choice"]')];
  const choiceOf = (s: S, v: number) => s.q(`[data-role="choice"][data-value="${v}"]`)!;
  const tapChoice = (s: S, v: number) => choiceOf(s, v).dispatchEvent(new Event('pointerdown', { bubbles: true }));
  const wrongValues = (s: S) => choices(s).map(c => Number(c.dataset.value)).filter(v => v !== answerOf(s));
  const pad = (s: S) => s.q('.pad')!;
  const hintBtn = (s: S) => s.q('[data-action="hint"]') as HTMLButtonElement;
  const bubble = (s: S) => s.q('[data-role="bubble"]')!.textContent!;
  const submitTyped = (s: S, n: number) => { s.typeAnswer(n); s.tap('[data-key="submit"]'); };

  test('a right typed skip answer is correct and scores the skip ladder only', () => {
    const s = sense(st => st === 'next' || st === 'gap');
    expect(pad(s).hidden).toBe(false);
    expect(s.q('.choices')!.hidden).toBe(true);
    submitTyped(s, answerOf(s));
    expect(s.q('[data-role="answer"]')!.classList.contains('correct')).toBe(true);
    expect(s.saved).toHaveLength(1);
    expect([[1], [0.6]]).toContainEqual(s.saved[0].numbers.skip.window);
    expect(s.saved[0].numbers.place).toEqual(withPlaceStage2.numbers.place);
    expect(s.saved[0].addition).toEqual(defaultProgress().addition);
    expect(s.saved[0].subtraction).toEqual(defaultProgress().subtraction);
  });

  test('a wrong typed answer says try again and keeps answering', () => {
    const s = sense(typedStyle);
    submitTyped(s, answerOf(s) + 1);
    expect(s.q('[data-role="message"]')!.textContent).toContain('try again');
    expect(s.saved).toHaveLength(0);
    s.tap('[data-key="1"]');
    expect(s.q('[data-action="hint"]')).not.toBeNull();
  });

  test.each(['next', 'blocks'])('a %s problem shows the pad and hides the choices', (st) => {
    const s = sense(x => x === st, settled(1));
    expect(pad(s).hidden).toBe(false);
    expect(s.q('.choices')!.hidden).toBe(true);
    expect(choices(s)).toHaveLength(0);
  });

  test('a worth problem hides the pad, shows three number buttons, and keys do nothing', () => {
    const s = sense(st => st === 'worth');
    expect(pad(s).hidden).toBe(true);
    expect(choices(s)).toHaveLength(3);
    expect(choices(s).every(c => /^\d+$/.test(c.textContent!))).toBe(true);
    s.tap('[data-key="1"]');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '2' }));
    expect(s.root.querySelectorAll('[data-role="answer"] .cell')).toHaveLength(0);
    expect(s.q('[data-role="message"]')!.textContent).toBe('');
  });

  test('a right tap is correct', () => {
    const s = sense(st => st === 'worth');
    tapChoice(s, answerOf(s));
    expect(s.saved).toHaveLength(1);
    expect(s.q('.choice.correct, [data-role="choice"].correct')).not.toBeNull();
    expect([[1], [0.6]]).toContainEqual(s.saved[0].numbers.place.window);
  });

  test('a wrong tap disables that button; a later Hint shows only text and the next hint is the pass-only', () => {
    const s = sense(st => st === 'worth');
    const w = wrongValues(s)[0];
    tapChoice(s, w);
    expect(s.q('[data-role="message"]')!.textContent).toContain('try again');
    expect((choiceOf(s, w) as HTMLButtonElement).disabled).toBe(true);
    expect(hintBtn(s).disabled).toBe(false);
    s.tap('[data-action="hint"]');
    expect(bubble(s)).toContain('place');
    expect(s.root.querySelectorAll('.choice.dim')).toHaveLength(0);
    expect(hintBtn(s).disabled).toBe(true);
    expect(hintBtn(s).textContent).toContain("That's every hint!");
    expect(bubble(s)).not.toContain('The answer is');
  });

  test('Hint before any tap: text, then dims one wrong button (never the right one), then nothing more', () => {
    const s = sense(st => st === 'worth');
    s.tap('[data-action="hint"]');
    expect(bubble(s)).toContain('place');
    expect(s.root.querySelectorAll('.choice.dim')).toHaveLength(0);
    s.advance(ACTION_GUARD_MS + 1);
    s.tap('[data-action="hint"]');
    const dimmed = [...s.root.querySelectorAll<HTMLElement>('.choice.dim')];
    expect(dimmed).toHaveLength(1);
    expect(Number(dimmed[0].dataset.value)).not.toBe(answerOf(s));
    expect(hintBtn(s).disabled).toBe(true);
    s.tap('[data-action="hint"]');
    expect(bubble(s)).not.toContain('The answer is');
    expect(s.root.querySelectorAll('.choice.dim')).toHaveLength(1);
  });

  test('a text hint, then a wrong tap, then Hint again: the text stays, nothing is dimmed, and that is every hint', () => {
    const s = sense(st => st === 'worth');
    s.tap('[data-action="hint"]');
    const text = bubble(s);
    expect(text).not.toBe('');
    tapChoice(s, wrongValues(s)[0]);
    expect(bubble(s)).toBe(text);
    expect(s.root.querySelectorAll('.choice.dim')).toHaveLength(0);
    expect(hintBtn(s).disabled).toBe(true);
    expect(hintBtn(s).textContent).toContain("That's every hint!");
    s.tap('[data-action="hint"]');
    expect(bubble(s)).toBe(text);
    expect(s.root.querySelectorAll('.choice.dim')).toHaveLength(0);
  });

  test('a tap on a typed problem does nothing; taps after correct or passed do nothing', () => {
    const t = sense(typedStyle);
    t.root.querySelector('.choices')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(t.saved).toHaveLength(0);
    const s = sense(st => st === 'worth');
    tapChoice(s, answerOf(s));
    for (const v of wrongValues(s)) tapChoice(s, v);
    expect(s.saved).toHaveLength(1);
    expect(s.sound.wrong).not.toHaveBeenCalled();
    const p = sense(st => st === 'worth');
    p.tap('[data-action="pass"]');
    p.advance(10000);
    expect(p.q('[data-action="next"]')).not.toBeNull();
    for (const v of wrongValues(p)) tapChoice(p, v);
    expect(p.saved).toHaveLength(1);
    expect(p.sound.wrong).not.toHaveBeenCalled();
  });

  test('Pass scores 0 on the number ladder only, with ghosts for a typed problem', () => {
    const s = sense(typedStyle, defaultProgress()); // calibrating: every problem is at the current level, so it scores
    const answer = String(answerOf(s));
    s.tap('[data-action="pass"]');
    s.advance(10000);
    expect(s.saved[0].numbers.skip.window.length + s.saved[0].numbers.place.window.length).toBe(1);
    expect([...s.saved[0].numbers.skip.window, ...s.saved[0].numbers.place.window]).toEqual([0]);
    expect(s.saved[0].addition).toEqual(defaultProgress().addition);
    const digits = [...s.root.querySelectorAll('[data-ghost]')]
      .sort((x, y) => Number(y.getAttribute('data-ghost')) - Number(x.getAttribute('data-ghost')))
      .map(e => e.textContent).join('');
    expect(digits).toBe(answer);
  });

  test('Pass on a worth problem shows the right button', () => {
    const calibrating = { ...defaultProgress(), numbers: { ...defaultProgress().numbers, place: { ...defaultProgress().numbers.place, level: 2 } } };
    const s = sense(st => st === 'worth', calibrating);
    s.tap('[data-action="pass"]');
    s.advance(10000);
    expect(s.q('[data-action="next"]')).not.toBeNull();
    expect(choiceOf(s, answerOf(s)).classList.contains('solved') || choiceOf(s, answerOf(s)).classList.contains('correct')).toBe(true);
    expect(s.saved[0].numbers.place.level).toBe(1); // a miss scores 0: down a stage while calibrating
    expect(s.saved[0].numbers.skip).toEqual(defaultProgress().numbers.skip);
  });

  test('a miss never lowers the arithmetic level', () => {
    const initial = { ...defaultProgress(), addition: { ...defaultProgress().addition, level: 3 } };
    const s = sense(typedStyle, initial);
    s.tap('[data-action="pass"]');
    s.advance(10000);
    expect(s.saved[0].addition.level).toBe(3);
  });

  test('without the dep, the default share still serves number-sense problems', () => {
    const s = setup(1, { numberShare: undefined });
    let sensed = 0;
    for (let i = 0; i < 60; i++) {
      if (s.q('.sense-problem')) sensed++;
      s.tap('[data-action="pass"]');
      s.advance(10000);
      s.tap('[data-action="next"]');
      s.advance(ACTION_GUARD_MS + 1);
    }
    expect(sensed).toBeGreaterThan(0);
  });

  test('a celebration keeps playing when the next problem switches between the pad and the choices', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const tapping = this.ownerDocument.querySelector<HTMLElement>('.pad')?.hidden === true;
      if (this.classList.contains('controls')) return tapping ? new DOMRect(175, 880, 460, 188) : new DOMRect(175, 640, 460, 428);
      if (this.classList.contains('stage')) return tapping ? new DOMRect(16, 80, 778, 780) : new DOMRect(16, 80, 778, 540);
      if (this.classList.contains('problem-anchor')) return new DOMRect(300, 200, 200, 200);
      return new DOMRect(0, 0, 0, 0);
    });
    const kind = (s: S) => (style(s) === 'worth' ? 'tapped' : 'typed');
    const at39 = { ...withPlaceStage2, total: 39, hiddenAt: START };
    for (const [from, to] of [['typed', 'tapped'], ['tapped', 'typed']]) {
      let found = false;
      for (let seed = 1; seed < 600 && !found; seed++) {
        const s = setup(seed, { numberShare: 1, roboMode: 'standing' }, at39);
        if (kind(s) !== from) { s.app.destroy(); continue; }
        if (from === 'tapped') tapChoice(s, answerOf(s)); else submitTyped(s, answerOf(s));
        expect(s.q('[data-moment="walk"]')).not.toBeNull();
        s.advance(ADVANCE_MS);
        if (kind(s) !== to) { s.app.destroy(); continue; }
        expect(s.q('[data-moment="walk"]')).not.toBeNull();
        found = true;
      }
      expect(found).toBe(true);
    }
  });
});

// Stacked multiplication and division (levels 7-8): one op unlocked at a known level, so every problem is that op.
const stackedOnly = (op: 'multiplication' | 'division', level: number): Progress => ({
  ...defaultProgress(),
  unlocked: [op],
  multiplication: { level: op === 'multiplication' ? level : 5, window: [], calibrationLeft: 0 },
  division: { level: op === 'division' ? level : 1, window: [], calibrationLeft: 0 },
});
const firstDigitSmall = (c: { a: number; b: number }) => Math.floor(c.a / 10 ** (String(c.a).length - 1)) < c.b;
/** The first seed whose first problem satisfies `want`. */
function seedWhere(p: Progress, want: (c: { a: number; b: number }) => boolean) {
  for (let seed = 1; seed < 600; seed++) {
    const s = setup(seed, {}, p);
    if (want(s.current())) return seed;
  }
  throw new Error('no seed found');
}
const boxes = (s: ReturnType<typeof setup>) => [...s.root.querySelectorAll('[data-role="answer"] [data-col]')].map(c => c.textContent);

test('stacked division: levels 7-8 draw short division with remainder boxes; a first digit smaller than the divisor leaves its box empty', () => {
  const p = stackedOnly('division', 8);
  const s = setup(seedWhere(p, firstDigitSmall), {}, p);
  const c = s.current();
  expect(s.q('.problem.stacked-division')).not.toBeNull();
  expect(s.root.querySelectorAll('[data-scratch]').length).toBe(String(c.a).length - 1);
  s.typeAnswer(c.a / c.b);
  expect(boxes(s)[0]).toBe('');
  s.tap('[data-key="submit"]');
  expect(s.saved[0].streak).toBe(1);
});

test('stacked division: an inner zero in the answer is typed and accepted (306 ÷ 3 = 102 style)', () => {
  const p = stackedOnly('division', 8);
  const s = setup(seedWhere(p, c => String(c.a / c.b).slice(1, -1).includes('0')), {}, p);
  s.typeAnswer(s.correctAnswer());
  s.tap('[data-key="submit"]');
  expect(s.saved[0].streak).toBe(1);
});

test('a zero typed first is replaced by the next key: 0 then 2 is 2, never 02', () => {
  const s = setup(1, {}, stackedOnly('division', 8));
  s.tap('[data-key="0"]');
  s.tap('[data-key="2"]');
  expect(s.answerText()).toBe('2');
});

test('the small boxes are optional: focus, type, Check returns to the answer without submitting, and junk never marks a right answer wrong', () => {
  const s = setup(1, {}, stackedOnly('division', 8));
  const box = s.q('[data-scratch="1"]')!;
  box.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  expect(s.q('[data-scratch="1"]')!.classList.contains('focused')).toBe(true);
  s.tap('[data-key="4"]');
  expect(s.q('[data-scratch="1"]')!.textContent).toBe('4');
  s.tap('[data-key="submit"]');
  expect(s.saved.length).toBe(0);
  expect(s.q('[data-scratch="1"]')!.classList.contains('focused')).toBe(false);
  s.typeAnswer(s.correctAnswer());
  s.tap('[data-key="submit"]');
  expect(s.saved[0].streak).toBe(1);
});

test('stacked multiplication: a column with carry boxes and a fixed answer width; the right answer scores whatever the carries say', () => {
  const s = setup(1, {}, stackedOnly('multiplication', 8));
  expect(s.q('.problem.horizontal')).toBeNull();
  expect(s.root.querySelectorAll('[data-scratch]').length).toBeGreaterThan(0);
  expect(boxes(s).length).toBe(4);
  s.q('[data-scratch="1"]')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  s.tap('[data-key="9"]');
  s.tap('[data-key="submit"]');
  s.typeAnswer(s.correctAnswer());
  s.tap('[data-key="submit"]');
  expect(s.saved[0].streak).toBe(1);
});

test('facts stay on one line: division level 6 and multiplication level 6 have no remainder or carry boxes', () => {
  for (const op of ['division', 'multiplication'] as const) {
    const s = setup(1, {}, stackedOnly(op, 6));
    expect(s.q('.problem.horizontal')).not.toBeNull();
    expect(s.root.querySelectorAll('[data-scratch]').length).toBe(0);
  }
});

test('data-stacked marks the problem area for stacked problems only (the picture budget reads it)', () => {
  expect(setup(1, {}, stackedOnly('division', 8)).q('[data-role="problem-area"]')!.hasAttribute('data-stacked')).toBe(true);
  expect(setup(1, {}, stackedOnly('multiplication', 7)).q('[data-role="problem-area"]')!.hasAttribute('data-stacked')).toBe(true);
  expect(setup(1, {}, stackedOnly('multiplication', 6)).q('[data-role="problem-area"]')!.hasAttribute('data-stacked')).toBe(false);
});

// The missing-factor view of a stacked division (factorShare 1): `3 × ▢▢▢ = 516`, still the division 516 ÷ 3.
const factorOn = (level = 8) => {
  const p = stackedOnly('division', level);
  for (let seed = 1; seed < 600; seed++) {
    const s = setup(seed, { factorShare: 1 }, p);
    if (s.q('[data-view="missing-factor"]')) return { seed, p };
  }
  throw new Error('no seed found');
};

test('missing factor: a stacked division reads b × ▢ = a, is still a division, and no bracket is drawn', () => {
  const { seed, p } = factorOn();
  const s = setup(seed, { factorShare: 1 }, p);
  const c = s.current();
  expect(c.op).toBe('÷');
  expect(c.a % c.b).toBe(0);
  expect(s.q('.stacked-division')).toBeNull();
  expect(s.q('.blank-line .op')!.textContent).toBe('×');
  expect(s.root.querySelectorAll('[data-role="answer"] [data-col]').length).toBe(String(c.a).length);
});

test('missing factor: the right answer scores, a wrong one then the right one counts the miss, Pass fills the boxes', () => {
  const { seed, p } = factorOn();
  let s = setup(seed, { factorShare: 1 }, p);
  s.typeAnswer(s.correctAnswer());
  s.tap('[data-key="submit"]');
  expect(s.saved[0].streak).toBe(1);

  s = setup(seed, { factorShare: 1 }, p);
  s.tap('[data-key="1"]');
  s.tap('[data-key="submit"]');
  expect(s.saved.length).toBe(0);
  s.tap('[data-key="back"]');
  s.typeAnswer(s.correctAnswer());
  s.tap('[data-key="submit"]');
  expect(s.saved[0].streak).toBe(0);

  s = setup(seed, { factorShare: 1 }, p);
  const answer = s.correctAnswer();
  s.advance(3000); // past the tap guard on a fresh problem
  s.tap('[data-action="pass"]');
  s.advance(10_000);
  const ghosts = [...s.root.querySelectorAll('[data-ghost]')]
    .sort((x, y) => Number(y.getAttribute('data-ghost')) - Number(x.getAttribute('data-ghost')))
    .map(e => e.textContent).join('');
  expect(ghosts).toBe(String(answer));
});

test('missing factor: a hint opens with words in the bubble', () => {
  const { seed, p } = factorOn();
  const s = setup(seed, { factorShare: 1 }, p);
  s.tap('[data-action="hint"]');
  expect(s.q('[data-view="missing-factor"]')).not.toBeNull();
  expect(s.q('[data-role="bubble"]')!.textContent!.length).toBeGreaterThan(0);
});

test('missing factor: data-stacked is off for the one-line view and on for the bracket', () => {
  const { seed, p } = factorOn();
  expect(setup(seed, { factorShare: 1 }, p).q('[data-role="problem-area"]')!.hasAttribute('data-stacked')).toBe(false);
  expect(setup(seed, { factorShare: 0 }, p).q('[data-role="problem-area"]')!.hasAttribute('data-stacked')).toBe(true);
});

test('missing factor: a division fact is never shown that way, even at share 1', () => {
  const p = stackedOnly('division', 1);
  for (let seed = 1; seed <= 20; seed++) expect(setup(seed, { factorShare: 1 }, p).q('[data-view="missing-factor"]')).toBeNull();
});

test('a tap on the inner box of a remainder box focuses it (the whole 44px target is the data-scratch element)', () => {
  const s = setup(1, {}, stackedOnly('division', 8));
  s.q('[data-scratch="1"] .scratch-box')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  expect(s.q('[data-scratch="1"]')!.classList.contains('focused')).toBe(true);
});

// Dev flag ?only=multiplication: only that operation is asked, so its levels can be climbed quickly.
const allOps = (): Progress => ({
  ...defaultProgress(),
  unlocked: ['addition', 'subtraction', 'multiplication', 'division'],
  addition: { level: 3, window: [], calibrationLeft: 0 },
  subtraction: { level: 3, window: [], calibrationLeft: 0 },
  multiplication: { level: 3, window: [], calibrationLeft: 0 },
  division: { level: 3, window: [], calibrationLeft: 0 },
});
const opsSeen = (deps: Partial<Parameters<typeof setup>[1]>) => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 40; seed++) seen.add(setup(seed, deps, allOps()).current().op);
  return seen;
};

test('only-op flag: without it all four operations come up (so the next test can tell)', () => {
  expect(opsSeen({}).size).toBeGreaterThan(1);
});

test('only-op flag: onlyOp multiplication asks nothing but multiplication, even with coins and number sense at share 1', () => {
  expect([...opsSeen({ onlyOp: 'multiplication', moneyShare: 1, numberShare: 1 })]).toEqual(['×']);
});

test('only-op flag: an operation that is not unlocked is ignored, so the flag cannot empty the list', () => {
  const p: Progress = { ...allOps(), unlocked: ['addition', 'subtraction'] };
  const seen = new Set<string>();
  for (let seed = 1; seed <= 20; seed++) seen.add(setup(seed, { onlyOp: 'multiplication' }, p).current().op);
  expect([...seen].every(o => o === '+' || o === '-')).toBe(true);
});

test('only-op flag: onlyOp coins asks nothing but coin problems, even with coins set to share 0', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = setup(seed, { onlyOp: 'coins', moneyShare: 0, numberShare: 1 }, allOps());
    expect(s.q('.money-problem')).not.toBeNull();
  }
});

test('only-op flag: coins stay every problem even once the coin ladder is mastered', () => {
  const p: Progress = { ...allOps(), money: { level: 4, window: [1, 1, 1, 1, 1], calibrationLeft: 0 } };
  for (let seed = 1; seed <= 40; seed++) expect(setup(seed, { onlyOp: 'coins' }, p).q('.money-problem')).not.toBeNull();
});
