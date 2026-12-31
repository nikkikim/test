import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ROUTINE, buildSteps, completedSets, formatClock, formatDuration,
  normalizeRoutine, positionAt, totalSeconds, workoutSeconds,
} from '../timer.js';

test('메모대로면 1세트가 3분 45초', () => {
  assert.equal(workoutSeconds(DEFAULT_ROUTINE, 1), 225);
});

test('세트 사이 휴식은 세트 사이에만 들어간다', () => {
  assert.equal(workoutSeconds(DEFAULT_ROUTINE, 3), 225 * 3 + 60 * 2);
  assert.equal(workoutSeconds({ ...DEFAULT_ROUTINE, setRest: 0 }, 5), 225 * 5);
  const steps = buildSteps(DEFAULT_ROUTINE, 3);
  assert.equal(steps.filter((s) => s.kind === 'setrest').length, 2);
  assert.equal(steps.at(-1).name, '턱업');
});

test('단계 구간은 빈틈없이 이어진다', () => {
  const steps = buildSteps(DEFAULT_ROUTINE, 4);
  steps.reduce((prev, s) => (assert.equal(s.start, prev), s.end), 0);
});

test('휴식으로 끝나는 루틴은 마지막 휴식을 뺀다', () => {
  const routine = { prep: 0, setRest: 10, items: [
    { kind: 'work', name: 'a', seconds: 20 }, { kind: 'rest', name: '휴식', seconds: 5 },
  ] };
  assert.equal(workoutSeconds(routine, 2), 20 + 5 + 10 + 20);
});

test('경계 시각에는 다음 단계로 넘어간다', () => {
  const steps = buildSteps(DEFAULT_ROUTINE, 1);
  assert.equal(positionAt(steps, 0).step.kind, 'prep');
  assert.equal(positionAt(steps, 9.99).step.kind, 'prep');
  assert.deepEqual([positionAt(steps, 10).step.name, positionAt(steps, 10).left], ['버피', 45]);
  assert.equal(positionAt(steps, 55).step.name, '휴식');
  assert.equal(positionAt(steps, totalSeconds(steps)).done, true);
});

test('마친 세트 수', () => {
  const steps = buildSteps(DEFAULT_ROUTINE, 3);
  assert.equal(completedSets(steps, 0), 0);
  assert.equal(completedSets(steps, 10 + 224), 0);
  assert.equal(completedSets(steps, 10 + 225), 1);
  assert.equal(completedSets(steps, totalSeconds(steps)), 3);
});

test('깨진 저장값은 기본 루틴이나 허용 범위로 되돌린다', () => {
  assert.deepEqual(normalizeRoutine(null), DEFAULT_ROUTINE);
  assert.deepEqual(normalizeRoutine({ items: [{ kind: 'rest', seconds: 5 }] }), DEFAULT_ROUTINE);
  const r = normalizeRoutine({ prep: 'x', setRest: 9999, items: [{ kind: 'work', name: ' ', seconds: -3 }] });
  assert.deepEqual(r, { prep: 10, setRest: 600, items: [{ kind: 'work', name: '운동', seconds: 5 }] });
});

test('시간 표기', () => {
  assert.equal(formatDuration(795), '13분 15초');
  assert.equal(formatDuration(60), '1분');
  assert.equal(formatDuration(45), '45초');
  assert.equal(formatClock(65), '1:05');
});
