// 화면과 무관한 타이머 계산. 시간 단위는 모두 초.

export const DEFAULT_ROUTINE = {
  prep: 10,
  setRest: 60,
  items: [
    { kind: 'work', name: '버피', seconds: 45 },
    { kind: 'rest', name: '휴식', seconds: 15 },
    { kind: 'work', name: '점프스쿼트', seconds: 45 },
    { kind: 'rest', name: '휴식', seconds: 30 },
    { kind: 'work', name: '플랭크잭', seconds: 30 },
    { kind: 'rest', name: '휴식', seconds: 30 },
    { kind: 'work', name: '턱업', seconds: 30 },
  ],
};

export const DEFAULT_SETS = 3;

export function clampInt(value, min, max, fallback) {
  const n = Math.round(Number(value));
  if (value === '' || value === null || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

// 저장된 값이 깨졌거나 옛 형식이어도 항상 쓸 수 있는 루틴을 돌려준다.
export function normalizeRoutine(raw) {
  if (!raw || !Array.isArray(raw.items)) return structuredClone(DEFAULT_ROUTINE);
  const items = raw.items
    .filter((it) => it && (it.kind === 'work' || it.kind === 'rest'))
    .map((it) => ({
      kind: it.kind,
      name: it.kind === 'rest' ? '휴식' : String(it.name ?? '').trim().slice(0, 20) || '운동',
      seconds: clampInt(it.seconds, 5, 600, 30),
    }));
  if (!items.some((it) => it.kind === 'work')) return structuredClone(DEFAULT_ROUTINE);
  return {
    prep: clampInt(raw.prep, 0, 60, DEFAULT_ROUTINE.prep),
    setRest: clampInt(raw.setRest, 0, 600, DEFAULT_ROUTINE.setRest),
    items,
  };
}

// 루틴 × 세트 수를 순서대로 펼친 단계 목록. 각 단계는 [start, end) 구간을 갖는다.
export function buildSteps(routine, sets) {
  const steps = [];
  let t = 0;
  const push = (kind, name, seconds, set) => {
    if (seconds <= 0) return;
    steps.push({ kind, name, seconds, set, start: t, end: t + seconds });
    t += seconds;
  };

  push('prep', '준비', routine.prep, 1);
  for (let set = 1; set <= sets; set++) {
    for (const it of routine.items) push(it.kind, it.name, it.seconds, set);
    if (set < sets) push('setrest', '세트 휴식', routine.setRest, set);
  }
  // 마지막 운동 뒤에 남은 휴식은 할 필요가 없다.
  while (steps.length && steps.at(-1).kind !== 'work') steps.pop();
  return steps;
}

export function totalSeconds(steps) {
  return steps.length ? steps.at(-1).end : 0;
}

// 준비 시간을 뺀 실제 운동 길이
export function workoutSeconds(routine, sets) {
  return totalSeconds(buildSteps({ ...routine, prep: 0 }, sets));
}

export function positionAt(steps, elapsed) {
  const index = steps.findIndex((s) => elapsed < s.end);
  if (index === -1) return { index: steps.length, step: null, left: 0, done: true };
  const step = steps[index];
  return { index, step, left: step.end - Math.max(elapsed, step.start), done: false };
}

export function completedSets(steps, elapsed) {
  const lastWorkEnd = new Map();
  for (const s of steps) if (s.kind === 'work') lastWorkEnd.set(s.set, s.end);
  return [...lastWorkEnd.values()].filter((end) => elapsed >= end).length;
}

export function formatDuration(seconds) {
  const s = Math.round(seconds);
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (!m) return `${r}초`;
  return r ? `${m}분 ${r}초` : `${m}분`;
}

export function formatClock(seconds) {
  const s = Math.ceil(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
