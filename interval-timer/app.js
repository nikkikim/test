import {
  DEFAULT_ROUTINE, DEFAULT_SETS, buildSteps, clampInt, completedSets, formatClock,
  formatDuration, normalizeRoutine, positionAt, totalSeconds, workoutSeconds,
} from './timer.js';
import { dayKey, daysDoneInMonth, monthCells, normalizeHistory, streak, summarizeDay } from './history.js';
import { createCues } from './cues.js';

const $ = (id) => document.getElementById(id);

function el(tag, props = {}, ...children) {
  const { dataset, ...rest } = props;
  const node = Object.assign(document.createElement(tag), rest);
  if (dataset) Object.assign(node.dataset, dataset);
  node.append(...children);
  return node;
}

function icon(path) {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
  return t.content.firstChild;
}

// ── 저장 ──────────────────────────────────────────────
// github.io 주소는 다른 저장소의 페이지와 저장 공간을 함께 쓰므로 이름을 구분한다.
const store = {
  get(key) {
    try { return JSON.parse(localStorage.getItem(`interval-timer:${key}`)); } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(`interval-timer:${key}`, JSON.stringify(value)); return true; } catch { return false; }
  },
};

let routine = normalizeRoutine(store.get('routine'));
let sets = clampInt(store.get('sets'), 1, 10, DEFAULT_SETS);
let history = normalizeHistory(store.get('history'));
const options = { sound: true, voice: true, vibrate: true, ...store.get('options') };
const cues = createCues(options);

function setView(view) {
  document.body.dataset.view = view;
  if (view !== 'run') setThemeColor('#e4e6e3');
  window.scrollTo(0, 0);
}

function setThemeColor(color) {
  document.querySelector('meta[name="theme-color"]').content = color;
}

// ── 홈 ────────────────────────────────────────────────
const now = new Date();
let shownMonth = { year: now.getFullYear(), month: now.getMonth() };
let selectedDay = null;

function renderHome() {
  const today = new Date();
  $('today').textContent = `${today.getMonth() + 1}.${today.getDate()}`;
  $('weekday').textContent = today.toLocaleDateString('ko-KR', { weekday: 'long' });
  const days = streak(history, today);
  const doneToday = summarizeDay(history, dayKey(today)).count > 0;
  $('today-tile').classList.toggle('done', doneToday);
  $('status').textContent = doneToday
    ? days > 1 ? `오늘 운동했어요. ${days}일째 이어 하고 있어요.` : '오늘 운동했어요.'
    : days > 1 ? `어제까지 ${days}일 이어 했어요.` : days ? '어제 운동했어요.' : '오늘은 아직 안 했어요.';

  $('routine-title').textContent = `1세트 ${formatDuration(workoutSeconds(routine, 1))}`;
  $('bands').replaceChildren(...routine.items.map((it) => {
    const li = el('li', { className: it.kind }, el('span', { textContent: it.name }), el('span', { className: 'sec', textContent: `${it.seconds}초` }));
    li.style.setProperty('--s', it.seconds);
    return li;
  }));

  $('sets').textContent = `${sets}세트`;
  $('sets-minus').disabled = sets <= 1;
  $('sets-plus').disabled = sets >= 10;
  $('set-rest-note').textContent = routine.setRest ? `세트 사이 휴식 ${formatDuration(routine.setRest)}` : '세트 사이 휴식 없음';
  $('total').textContent = `총 ${formatDuration(workoutSeconds(routine, sets))}`;
  renderCalendar();
}

function addRecord(record) {
  history = [...history, { id: Date.now(), ...record }];
  navigator.storage?.persist?.().catch(() => {}); // 브라우저가 기록을 임의로 지우지 않도록 요청
  return store.set('history', history);
}

function renderCalendar() {
  const { year, month } = shownMonth;
  const todayKey = dayKey(new Date());
  $('month').textContent = `${year}년 ${month + 1}월`;
  const doneDays = daysDoneInMonth(history, year, month);
  $('month-count').textContent = doneDays ? `${doneDays}일 했어요` : '';
  $('month-next').disabled = dayKey(new Date(year, month + 1, 1)) > todayKey;
  $('days').replaceChildren(...monthCells(year, month).map((date) => {
    if (!date) return el('span');
    const key = dayKey(date);
    if (key > todayKey) return el('span', { className: 'is-future', textContent: date.getDate() });
    const done = summarizeDay(history, key).count > 0;
    const node = el('button', {
      type: 'button',
      dataset: { day: key },
      ariaLabel: `${month + 1}월 ${date.getDate()}일${key === todayKey ? ', 오늘' : ''}`,
      ariaPressed: String(done),
    }, String(date.getDate()));
    if (done) node.append(icon('M4 12.5l5.5 5.5L20 7'));
    node.classList.toggle('is-today', key === todayKey);
    node.classList.toggle('is-selected', key === selectedDay);
    return node;
  }));

  const detail = selectedDay && summarizeDay(history, selectedDay);
  if (!detail?.count) {
    $('day-detail').textContent = '날짜를 누르면 했다고 체크돼요.';
  } else {
    const [, m, d] = selectedDay.split('-').map(Number);
    const byTimer = detail.sets > 0;
    const remove = el('button', { type: 'button', className: 'text-btn', textContent: byTimer ? '기록 삭제' : '체크 해제' });
    remove.onclick = () => {
      if (byTimer && !confirm(`${m}월 ${d}일 기록을 삭제할까요?`)) return;
      history = history.filter((r) => r.day !== selectedDay);
      store.set('history', history);
      selectedDay = null;
      renderHome();
    };
    const what = byTimer ? `${detail.sets}세트, ${formatDuration(detail.seconds)}` : '직접 체크했어요';
    $('day-detail').replaceChildren(el('span', { textContent: `${m}월 ${d}일 ${what}` }), remove);
  }
}

$('days').onclick = (e) => {
  const day = e.target.closest('button')?.dataset.day;
  if (!day) return;
  if (!summarizeDay(history, day).count) {
    addRecord({ day, sets: 0, seconds: 0 });
    selectedDay = day;
  } else {
    selectedDay = selectedDay === day ? null : day;
  }
  renderHome();
  $('days').querySelector(`[data-day="${day}"]`)?.focus({ preventScroll: true });
};

// 달력은 접어 두고, 오늘 칸을 누르면 이번 달부터 펼친다.
function openCalendar(open) {
  const d = new Date();
  shownMonth = { year: d.getFullYear(), month: d.getMonth() };
  selectedDay = null;
  $('today-tile').ariaExpanded = String(open);
  $('calendar-body').hidden = !open;
  renderCalendar();
}
$('today-tile').onclick = () => openCalendar($('calendar-body').hidden);

function moveMonth(delta) {
  const d = new Date(shownMonth.year, shownMonth.month + delta, 1);
  shownMonth = { year: d.getFullYear(), month: d.getMonth() };
  selectedDay = null;
  renderCalendar();
}
$('month-prev').onclick = () => moveMonth(-1);
$('month-next').onclick = () => moveMonth(1);

function changeSets(delta) {
  sets = clampInt(sets + delta, 1, 10, DEFAULT_SETS);
  store.set('sets', sets);
  renderHome();
}
$('sets-minus').onclick = () => changeSets(-1);
$('sets-plus').onclick = () => changeSets(1);

for (const key of ['sound', 'voice', 'vibrate']) {
  const input = $(`opt-${key}`);
  input.checked = options[key];
  input.onchange = () => {
    options[key] = input.checked;
    store.set('options', options);
  };
}
$('vibrate-row').hidden = !('vibrate' in navigator);

const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (!standalone && matchMedia('(pointer: coarse)').matches) {
  $('install-hint').hidden = false;
  $('install-hint').textContent = isIOS
    ? '홈 화면에 추가하면 앱처럼 열려요. Safari의 공유 버튼에서 ‘홈 화면에 추가’를 누르세요. 기록은 따로 저장되니 추가한 뒤부터 쓰는 게 좋아요.'
    : '홈 화면에 추가하면 앱처럼 열려요. 브라우저 메뉴에서 ‘홈 화면에 추가’를 누르세요.';
}

// ── 운동 중 ───────────────────────────────────────────
// 경과 시간은 틱을 세지 않고 시각 차이로 구해서, 화면이 버벅여도 밀리지 않는다.
const AWAY_LIMIT = 90; // 이보다 오래 멈춰 있었다면(화면 잠김 등) 자리를 비운 것으로 본다
let session = null;
let ticker = 0;
let wakeLock = null;

const FACE_COLOR = { prep: '#e4e6e3', work: '#263c9c', rest: '#d5e27c', setrest: '#d5e27c' };

function start() {
  const steps = buildSteps(routine, sets);
  session = { steps, sets, day: dayKey(new Date()), elapsed: 0, active: 0, last: Date.now(), running: true, index: -1, second: null };
  cues.unlock();
  setView('run');
  keepAwake();
  clearInterval(ticker);
  ticker = setInterval(tick, 100);
  requestAnimationFrame(frame);
  tick();
  $('toggle').focus({ preventScroll: true });
}

function frame() {
  if (!session) return;
  if (session.running) tick();
  requestAnimationFrame(frame);
}

function tick() {
  if (!session) return;
  if (session.running) {
    const t = Date.now();
    const delta = Math.max(0, (t - session.last) / 1000);
    session.last = t;
    if (delta > AWAY_LIMIT) {
      setRunning(false);
    } else {
      session.elapsed += delta;
      if (positionAt(session.steps, session.elapsed).step?.kind !== 'prep') session.active += delta;
    }
  }
  update();
}

function update() {
  const { steps } = session;
  const pos = positionAt(steps, session.elapsed);
  if (pos.done) return finish();

  const second = Math.ceil(pos.left);
  if (pos.index !== session.index) {
    session.index = pos.index;
    session.second = second;
    renderFaces(pos);
    cues.step(pos.step, steps[pos.index + 1], session.sets);
  } else if (second !== session.second) {
    session.second = second;
    if (second <= 3 && session.running) cues.countdown();
  }
  renderTime(pos);
}

function faceContent(step, next) {
  const meta = el('p', { className: 'meta' });
  meta.append(step ? `${step.set} / ${session.sets}세트` : '', el('span', { className: 'remain' }));
  const name = el('p', { className: 'name', textContent: step?.name ?? '끝' });
  const upcoming = next ? `다음 ${next.name} ${next.seconds}초` : step ? '마지막이에요' : '';
  return [
    meta,
    el('div', { className: 'center' }, name, el('p', { className: 'digits' })),
    el('p', { className: 'upcoming', textContent: upcoming }),
  ];
}

// 같은 내용을 두 가지 색으로 겹쳐 두고, 차오른 만큼만 다음 색을 보여준다.
function renderFaces({ index, step }) {
  const next = session.steps[index + 1];
  for (const [id, kind] of [['face-now', step.kind], ['face-next', next?.kind ?? 'end']]) {
    $(id).className = `face ${kind}`;
    $(id).style.setProperty('--name-len', Math.max(step.name.length, 4));
    $(id).replaceChildren(...faceContent(step, next));
  }
  $('announce').textContent = `${step.name} ${step.seconds}초`;
  setThemeColor(FACE_COLOR[step.kind]);
}

function renderTime({ step, left }) {
  const second = Math.ceil(left);
  const text = second < 100 ? String(second) : formatClock(second);
  const chars = second < 100 ? 2 : 3.6;
  const remain = `남은 시간 ${formatClock(totalSeconds(session.steps) - session.elapsed)}`;
  for (const id of ['face-now', 'face-next']) {
    const digits = $(id).querySelector('.digits');
    if (digits.textContent !== text) digits.textContent = text;
    digits.style.setProperty('--chars', chars);
    const r = $(id).querySelector('.remain');
    if (r.textContent !== remain) r.textContent = remain;
  }
  $('face-next').style.setProperty('--left', left / step.seconds);
}

function setRunning(running) {
  session.running = running;
  session.last = Date.now();
  $('run').classList.toggle('paused', !running);
  $('toggle').textContent = running ? '일시정지' : '계속하기';
  if (running) {
    cues.unlock();
    keepAwake();
  } else {
    cues.hush();
  }
}

function jump(direction) {
  const { steps } = session;
  const { index, step, left } = positionAt(steps, session.elapsed);
  if (direction > 0) {
    session.elapsed = step.end;
  } else {
    const restart = step.seconds - left > 2 || index === 0;
    session.elapsed = restart ? step.start : steps[index - 1].start;
    if (restart) session.index = -1; // 같은 단계라도 다시 안내한다
  }
  session.last = Date.now();
  update();
}

function endSession() {
  clearInterval(ticker);
  session = null;
  cues.hush();
  wakeLock?.release().catch(() => {});
  wakeLock = null;
  $('run').classList.remove('paused');
  $('toggle').textContent = '일시정지';
}


function finish(doneSets = session.sets) {
  const complete = doneSets === session.sets;
  const seconds = Math.round(session.active);
  const saved = addRecord({ day: session.day, sets: doneSets, seconds });
  endSession();
  if (complete) cues.finish();
  $('done-title').textContent = complete ? '오늘 루틴 끝' : '여기까지 기록';
  $('done-summary').textContent = `${doneSets}세트, ${formatDuration(seconds)}`;
  const days = streak(history, new Date());
  $('done-streak').textContent = saved
    ? days > 1 ? `${days}일째 이어 하고 있어요.` : '오늘부터 1일째예요.'
    : '저장 공간을 쓸 수 없어 기록하지 못했어요.';
  setView('done');
  setThemeColor('#263c9c');
  $('done-title').focus({ preventScroll: true });
}

async function keepAwake() {
  if (!('wakeLock' in navigator) || (wakeLock && !wakeLock.released)) return;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (session) wakeLock = lock;
    else lock.release();
  } catch { /* 배터리 절약 모드 등에서는 거절될 수 있다 */ }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (session) {
    if (session.running) cues.unlock();
    keepAwake();
    tick();
  } else if (document.body.dataset.view === 'home') {
    renderHome(); // 자정을 넘겨 다시 열었을 때 날짜를 맞춘다
  }
});

$('start').onclick = start;
$('toggle').onclick = () => setRunning(!session.running);
$('next').onclick = () => jump(1);
$('prev').onclick = () => jump(-1);
$('done-ok').onclick = () => {
  openCalendar(false);
  setView('home');
  renderHome();
  $('start').focus({ preventScroll: true });
};

document.addEventListener('keydown', (e) => {
  if (!session || $('quit').open) return;
  if (e.key === 'ArrowRight') jump(1);
  else if (e.key === 'ArrowLeft') jump(-1);
  else if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); $('toggle').click(); }
});

// 끝내기 확인
$('stop').onclick = () => {
  setRunning(false);
  const n = completedSets(session.steps, session.elapsed);
  $('quit-text').textContent = n ? `${n}세트를 마쳤어요.` : '아직 마친 세트가 없어요.';
  $('quit-save').hidden = !n;
  $('quit-save').textContent = `${n}세트로 기록하고 끝내기`;
  $('quit').showModal();
};
$('quit').oncancel = () => setRunning(true);
$('quit-continue').onclick = () => { $('quit').close(); setRunning(true); };
$('quit-save').onclick = () => { $('quit').close(); finish(completedSets(session.steps, session.elapsed)); };
$('quit-discard').onclick = () => { $('quit').close(); endSession(); setView('home'); renderHome(); };

// ── 루틴 편집 ─────────────────────────────────────────
let draft = null;

function secondsStepper(value, min, max, label, onChange) {
  const input = el('input', { type: 'number', inputMode: 'numeric', min, max, value, ariaLabel: `${label} 시간(초)` });
  const apply = (v) => { input.value = clampInt(v, min, max, min); onChange(Number(input.value)); };
  input.onchange = () => apply(input.value);
  input.onfocus = () => input.select();
  const button = (text, delta, name) => {
    const b = el('button', { type: 'button', textContent: text, ariaLabel: `${label} ${name}` });
    b.onclick = () => apply(Number(input.value) + delta);
    return b;
  };
  return el('div', { className: 'stepper' }, button('−', -5, '5초 줄이기'), input, button('+', 5, '5초 늘리기'));
}

function renderEditor() {
  $('editor-error').textContent = '';
  $('editor-items').replaceChildren(...draft.items.map((it, i) => {
    const name = it.kind === 'work'
      ? el('input', { type: 'text', value: it.name, maxLength: 20, placeholder: '운동 이름', ariaLabel: `${i + 1}번째 운동 이름`, enterKeyHint: 'done' })
      : el('span', { textContent: '휴식' });
    if (it.kind === 'work') {
      name.oninput = () => { it.name = name.value; };
      name.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); name.blur(); } };
    }
    const label = it.name || '운동';
    const up = el('button', { type: 'button', disabled: i === 0, ariaLabel: `${label} 위로 옮기기` }, icon('M12 20V5M5 12l7-7 7 7'));
    up.onclick = () => {
      [draft.items[i - 1], draft.items[i]] = [draft.items[i], draft.items[i - 1]];
      renderEditor();
      $('editor-items').children[i - 1].querySelector('.item-tools button:not(:disabled)').focus();
    };
    const del = el('button', { type: 'button', ariaLabel: `${label} 삭제` }, icon('M6 6l12 12M18 6L6 18'));
    del.onclick = () => { draft.items.splice(i, 1); renderEditor(); };
    return el('li', { className: it.kind }, name,
      secondsStepper(it.seconds, 5, 600, label, (v) => { it.seconds = v; }),
      el('div', { className: 'item-tools' }, up, del));
  }));
  $('field-setrest').replaceChildren(secondsStepper(draft.setRest, 0, 600, '세트 사이 휴식', (v) => { draft.setRest = v; }));
  $('field-prep').replaceChildren(secondsStepper(draft.prep, 0, 60, '시작 전 준비', (v) => { draft.prep = v; }));
}

function addItem(item) {
  draft.items.push(item);
  renderEditor();
  const row = $('editor-items').lastElementChild;
  row.scrollIntoView({ block: 'nearest' });
  row.querySelector('input').focus();
}

$('open-editor').onclick = () => { draft = structuredClone(routine); renderEditor(); $('editor').showModal(); };
$('add-work').onclick = () => addItem({ kind: 'work', name: '', seconds: 30 });
$('add-rest').onclick = () => addItem({ kind: 'rest', name: '휴식', seconds: 15 });
$('editor-reset').onclick = () => { draft = structuredClone(DEFAULT_ROUTINE); renderEditor(); };
$('editor-cancel').onclick = () => $('editor').close();
$('editor-form').onsubmit = (e) => {
  e.preventDefault();
  document.activeElement?.blur(); // 입력 중이던 숫자까지 반영
  if (!draft.items.some((it) => it.kind === 'work')) {
    $('editor-error').textContent = '운동을 하나 이상 넣어 주세요.';
    return;
  }
  routine = normalizeRoutine(draft);
  store.set('routine', routine);
  $('editor').close();
  renderHome();
};

renderHome();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
