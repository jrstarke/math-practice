import { senseMatches } from './sense';
import type { Problem, Sense } from './types';

const mk = (s: Partial<Sense>, extra: Partial<Problem> = {}): Problem => ({
  op: '+', a: 0, b: 0, level: 0, ...extra,
  sense: { kind: 'skip', style: 'next', stage: 1, answer: 30, row: [10, 15, 20, 25, null], step: 5, dir: 1, ...s },
});
const place = (s: Partial<Sense>, extra: Partial<Problem> = {}): Problem => ({
  op: '+', a: 0, b: 0, level: 0, ...extra, sense: { kind: 'place', style: 'blocks', stage: 1, answer: 47, n: 47, ...s },
});
const worth = (s: Partial<Sense> = {}, choices = [4, 40, 90]): Problem =>
  place({ style: 'worth', stage: 2, n: 49, place: 'tens', answer: 40, ...s }, { choices });

test('valid skip next', () => expect(senseMatches(mk({}))).toBe(true));
test('two blanks', () => expect(senseMatches(mk({ row: [10, null, 20, 25, null] }))).toBe(false));
test('broken progression', () => expect(senseMatches(mk({ row: [10, 15, 21, 25, null] }))).toBe(false));
test('answer not the blank term', () => expect(senseMatches(mk({ answer: 31 }))).toBe(false));
test('negative term', () => expect(senseMatches(mk({ row: [-5, 0, 5, 10, null], answer: 15 }))).toBe(false));
test('over limit stage 1', () => expect(senseMatches(mk({ row: [80, 85, 90, 95, null], answer: 100 }))).toBe(true));
test('over limit stage 1 (105)', () => expect(senseMatches(mk({ row: [85, 90, 95, 100, null], answer: 105 }))).toBe(false));
test('stage 3 step 5 limit 100', () =>
  expect(senseMatches(mk({ stage: 3, row: [115, 110, 105, 100, null], answer: 95, dir: -1 }))).toBe(false));
test('stage 3 step 10 limit 1000', () =>
  expect(senseMatches(mk({ stage: 3, row: [960, 970, 980, 990, null], answer: 1000, step: 10 }))).toBe(true));
test('stage 3 step 100 over limit', () =>
  expect(senseMatches(mk({ stage: 3, row: [600, 700, 800, 900, null], answer: 1000, step: 100 }))).toBe(true));
test('stage 3 step 10 over 1000', () =>
  expect(senseMatches(mk({ stage: 3, row: [970, 980, 990, 1000, null], answer: 1010, step: 10 }))).toBe(false));
test('stage 3 down', () =>
  expect(senseMatches(mk({ stage: 3, row: [30, 25, 20, 15, null], answer: 10, dir: -1 }))).toBe(true));
test('wrong dir', () =>
  expect(senseMatches(mk({ stage: 3, row: [30, 25, 20, 15, null], answer: 10, dir: 1 }))).toBe(false));
test('gap blank at 0 or 4', () => {
  expect(senseMatches(mk({ stage: 2, style: 'gap', row: [null, 15, 20, 25, 30], answer: 10 }))).toBe(false);
  expect(senseMatches(mk({ stage: 2, style: 'gap', row: [10, 15, 20, 25, null], answer: 30 }))).toBe(false);
});
test('gap blank at 2', () =>
  expect(senseMatches(mk({ stage: 2, style: 'gap', row: [10, 15, null, 25, 30], answer: 20 }))).toBe(true));
test('next blank elsewhere', () =>
  expect(senseMatches(mk({ row: [10, 15, null, 25, 30], answer: 20 }))).toBe(false));
test('stage 1 step 2 not allowed', () =>
  expect(senseMatches(mk({ row: [2, 4, 6, 8, null], answer: 10, step: 2 }))).toBe(false));
test('stage 1 start not multiple of step', () =>
  expect(senseMatches(mk({ row: [11, 16, 21, 26, null], answer: 31 }))).toBe(false));
test('stage 1 gap not allowed', () =>
  expect(senseMatches(mk({ style: 'gap', row: [10, 15, null, 25, 30], answer: 20 }))).toBe(false));
test('valid place blocks', () => expect(senseMatches(place({}))).toBe(true));
test('blocks with choices', () => expect(senseMatches(place({}, { choices: [1, 2, 3] }))).toBe(false));
test('blocks n out of range', () => expect(senseMatches(place({ n: 100, answer: 100 }))).toBe(false));
test('valid worth', () => expect(senseMatches(worth())).toBe(true));
test('worth 2 choices', () => expect(senseMatches(worth({}, [4, 40]))).toBe(false));
test('worth duplicates', () => expect(senseMatches(worth({}, [40, 40, 90]))).toBe(false));
test('worth answer not in choices', () => expect(senseMatches(worth({}, [4, 41, 90]))).toBe(false));
test('worth zero choice', () => expect(senseMatches(worth({}, [0, 40, 90]))).toBe(false));
test('worth stage 2 hundreds not allowed', () => expect(senseMatches(worth({ n: 49, place: 'hundreds' }))).toBe(false));
test('worth stage 3 hundreds', () =>
  expect(senseMatches(worth({ stage: 3, n: 523, place: 'hundreds', answer: 500 }, [5, 500, 50]))).toBe(true));
test('plain problem with sense extras fails', () => expect(senseMatches(place({}, { level: 1 }))).toBe(false));
test('shape set fails', () => expect(senseMatches(place({}, { shape: 'missing-b' }))).toBe(false));
