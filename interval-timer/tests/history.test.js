import test from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, monthCells, normalizeHistory, streak, summarizeDay } from '../history.js';

const rec = (day, sets = 3, seconds = 795) => ({ id: day, day, sets, seconds });

test('연속 일수: 오늘 아직 안 했어도 어제까지 이어진 날을 센다', () => {
  const h = [rec('2026-12-30'), rec('2026-12-31')];
  assert.equal(streak(h, new Date(2027, 0, 1, 7)), 2);
  assert.equal(streak([...h, rec('2027-01-01')], new Date(2027, 0, 1, 23)), 3);
  assert.equal(streak(h, new Date(2027, 0, 2)), 0);
  assert.equal(streak([], new Date(2027, 0, 1)), 0);
});

test('같은 날 두 번 해도 연속 일수는 하루, 세트는 합산', () => {
  const h = [rec('2027-01-01', 3, 700), rec('2027-01-01', 2, 500)];
  assert.equal(streak(h, new Date(2027, 0, 1)), 1);
  assert.deepEqual(summarizeDay(h, '2027-01-01'), { count: 2, sets: 5, seconds: 1200 });
});

test('달력: 2027년 1월은 금요일에 시작하고 31일까지', () => {
  const cells = monthCells(2027, 0);
  assert.equal(cells.findIndex(Boolean), 5);
  assert.equal(cells.filter(Boolean).length, 31);
  assert.equal(dayKey(cells.at(-1)), '2027-01-31');
});

test('깨진 기록은 버린다', () => {
  assert.deepEqual(normalizeHistory('x'), []);
  assert.equal(normalizeHistory([rec('2027-01-01'), { day: 'bad' }, null]).length, 1);
});
