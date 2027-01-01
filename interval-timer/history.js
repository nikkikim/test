// 운동 기록 계산. 기록 한 건은 { id, day: 'YYYY-MM-DD', sets, seconds }.
// 타이머 없이 달력에서 직접 체크한 기록은 sets와 seconds가 0이다.

export function dayKey(date) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

export function normalizeHistory(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (r) => r && /^\d{4}-\d{2}-\d{2}$/.test(r.day) && r.sets >= 0 && Number.isFinite(r.seconds),
  );
}

// 오늘(아직 안 했다면 어제)부터 거꾸로 이어진 날 수
export function streak(history, today) {
  const days = new Set(history.map((r) => r.day));
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function summarizeDay(history, day) {
  const records = history.filter((r) => r.day === day);
  return {
    count: records.length,
    sets: records.reduce((n, r) => n + r.sets, 0),
    seconds: records.reduce((n, r) => n + r.seconds, 0),
  };
}

export function daysDoneInMonth(history, year, month) {
  const prefix = dayKey(new Date(year, month, 1)).slice(0, 8);
  return new Set(history.filter((r) => r.day.startsWith(prefix)).map((r) => r.day)).size;
}

// 일요일부터 시작하는 달력 칸. 앞쪽 빈칸은 null.
export function monthCells(year, month) {
  const blanks = new Date(year, month, 1).getDay();
  const last = new Date(year, month + 1, 0).getDate();
  return [
    ...Array(blanks).fill(null),
    ...Array.from({ length: last }, (_, i) => new Date(year, month, i + 1)),
  ];
}
