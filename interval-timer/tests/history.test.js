import test from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, daysDoneInMonth, monthCells, normalizeHistory, streak, summarizeDay } from '../history.js';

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

test('직접 체크한 날도 한 날로 세고, 저장했다 읽어도 남는다', () => {
  const h = normalizeHistory([rec('2026-12-31'), rec('2027-01-01', 0, 0)]);
  assert.equal(h.length, 2);
  assert.equal(streak(h, new Date(2027, 0, 1)), 2);
  assert.deepEqual(summarizeDay(h, '2027-01-01'), { count: 1, sets: 0, seconds: 0 });
});

test('달마다 한 날 수: 같은 날은 한 번만', () => {
  const h = [rec('2026-12-31'), rec('2027-01-01'), rec('2027-01-01', 0, 0), rec('2027-01-12')];
  assert.equal(daysDoneInMonth(h, 2027, 0), 2);
  assert.equal(daysDoneInMonth(h, 2026, 11), 1);
  assert.equal(daysDoneInMonth(h, 2027, 1), 0);
});

test('깨진 기록은 버린다', () => {
  assert.deepEqual(normalizeHistory('x'), []);
  assert.equal(normalizeHistory([rec('2027-01-01'), { day: 'bad' }, null]).length, 1);
});
