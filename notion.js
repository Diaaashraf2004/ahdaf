import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://pwgmmqsosiufxwmmonon.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB3Z21tcXNvc2l1Znh3bW1vbm9uIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1OTg1NjYsImV4cCI6MjExMjE3NDU2Nn0.2RdcSCCA7zdM2VYv0G6MWMR7F0rmFu8GsUbp1PQKGrc';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const DAYNAMES = ['الأحد','الاتنين','التلات','الأربع','الخميس','الجمعة','السبت'];
const AR = '٠١٢٣٤٥٦٧٨٩';
const arNum = (v) => String(v).replace(/[0-9]/g, (d) => AR[Number(d)]);
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const NOW = new Date();
const TODAY = ymd(NOW);
const monthTitle = (k) => { const [y, m] = k.split('-').map(Number); return `${MONTHS[m - 1]} ${arNum(y)}`; };
const shortDate = (key) => { const [y, m, d] = key.split('-').map(Number); return `${arNum(d)} ${MONTHS[m - 1]}`; };
const dayOf = (row) => (row.created_at || '').slice(0, 10);
const $ = (id) => document.getElementById(id);
function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

const PRAYERS = [
  { key: 'fajr', name: 'الفجر' }, { key: 'dhuhr', name: 'الظهر' }, { key: 'asr', name: 'العصر' },
  { key: 'maghrib', name: 'المغرب' }, { key: 'isha', name: 'العشاء' },
];
const TANTA = { lat: 30.7865, lon: 31.0004 };
const ONTIME_MINUTES = 10;
const VAPID_PUBLIC = 'BCKXaAgSEKMWcN-7HjHzTlxQobul4PbXv5pnT9d4MGyVz9wbyJC6TRbU5j-qYcerzH5ipD9rgo2q-DmCZWiyG7o';
const PRAYER_QUOTES = [
  { t: 'سُئل النبي ﷺ: أي العمل أفضل؟ قال: الصلاة على وقتها.', s: 'متفق عليه' },
  { t: 'إن الصلاة كانت على المؤمنين كتابًا موقوتًا.', s: 'النساء ١٠٣' },
  { t: 'أول ما يحاسب به العبد يوم القيامة الصلاة.', s: 'رواه الترمذي والنسائي' },
  { t: 'من حافظ عليها كانت له نورًا وبرهانًا.', s: 'رواه أحمد' },
];

const state = {
  ym: `${NOW.getFullYear()}-${pad(NOW.getMonth() + 1)}`,
  view: localStorage.getItem('ahdaf-view') || 'list',
  goals: [], progress: [], reviews: [], user: null,
  prayerLog: [], openDay: null,
};

function toast(text) {
  const node = $('status');
  node.textContent = text;
  node.classList.add('on');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => node.classList.remove('on'), 1800);
}

/* ---------- data ---------- */

async function loadAll() {
  const [goalsRes, progressRes, reviewsRes] = await Promise.all([
    supabase.from('goals').select('*').eq('ym', state.ym).order('position', { ascending: true }).order('created_at', { ascending: true }),
    supabase.from('progress').select('*').eq('ym', state.ym).order('created_at', { ascending: true }),
    supabase.from('reviews').select('*').eq('ym', state.ym).order('position', { ascending: true }),
  ]);
  state.goals = goalsRes.data || [];
  state.progress = progressRes.data || [];
  state.reviews = reviewsRes.data || [];
}

async function addGoal(title) {
  const row = { user_id: state.user.id, ym: state.ym, title, position: state.goals.length };
  const { data, error } = await supabase.from('goals').insert(row).select().single();
  if (error) return null;
  state.goals.push(data);
  return data;
}

async function addProgress(goalId, day) {
  const row = { user_id: state.user.id, goal_id: goalId, ym: state.ym, body: '' };
  if (day && day !== TODAY) row.created_at = new Date(`${day}T12:00:00`).toISOString();
  const { data, error } = await supabase.from('progress').insert(row).select().single();
  if (error) return null;
  state.progress.push(data);
  return data;
}

async function removeProgress(id) {
  await supabase.from('progress').delete().eq('id', id);
  state.progress = state.progress.filter((row) => row.id !== id);
}

async function deleteGoal(goal) {
  await supabase.from('goals').delete().eq('id', goal.id);
  state.goals = state.goals.filter((g) => g.id !== goal.id);
  state.progress = state.progress.filter((row) => row.goal_id !== goal.id);
}

const daysOf = (goalId) => new Set(state.progress.filter((row) => row.goal_id === goalId).map(dayOf));
const entryFor = (goalId, day) => state.progress.find((row) => row.goal_id === goalId && dayOf(row) === day) || null;

function goalStart(goal) {
  const logged = Array.from(daysOf(goal.id)).sort();
  const created = (goal.created_at || '').slice(0, 10);
  const candidates = [created, logged[0]].filter(Boolean).sort();
  return candidates[0] || TODAY;
}

function series(goalId) {
  const days = daysOf(goalId);
  let run = 0;
  const cursor = new Date(`${TODAY}T12:00:00`);
  for (let i = 0; i < 90; i += 1) {
    const key = ymd(cursor);
    if (days.has(key)) run += 1;
    else if (i > 0) break;
    cursor.setDate(cursor.getDate() - 1);
  }
  return run;
}

function lastDay(goalId) {
  const days = Array.from(daysOf(goalId)).sort();
  return days.length ? days[days.length - 1] : null;
}

/* ---------- shell ---------- */

async function boot() {
  const { data } = await supabase.auth.getSession();
  if (data && data.session) {
    state.user = data.session.user;
    $('login').hidden = true;
    $('app').hidden = false;
    await loadAll();
    render();
    return;
  }
  $('login').hidden = false;
  $('app').hidden = true;
}

$('login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const err = $('login-err');
  err.hidden = true;
  const { error } = await supabase.auth.signInWithPassword({ email: $('email').value.trim(), password: $('password').value });
  if (error) { err.textContent = 'الإيميل أو الباسورد مش مظبوط.'; err.hidden = false; return; }
  await boot();
});

window.addEventListener('hashchange', () => { render(); });

async function render() {
  const hash = location.hash;
  if (hash.startsWith('#/prayer')) { await renderPrayer(); return; }
  if (hash.startsWith('#/g/')) { await renderGoalPage(hash.slice(4)); return; }
  renderHome();
}

function renderHome() {
  $('crumb-label').textContent = '';
  $('emoji').textContent = '📓';
  $('page-title').textContent = monthTitle(state.ym);
  const sub = $('page-sub');
  sub.textContent = `${arNum(state.goals.length)} أهداف · ${arNum(state.progress.length)} تسجيل`;
  $('views').hidden = false;
  $('home').hidden = false;
  $('subpage').hidden = true;
  drawViews();
  drawReview();
}

function drawViews() {
  Array.from($('views').children).forEach((btn) => {
    btn.classList.toggle('on', btn.dataset.view === state.view);
  });
  $('view-list').hidden = state.view !== 'list';
  $('view-table').hidden = state.view !== 'table';
  $('view-board').hidden = state.view !== 'board';
  $('view-cal').hidden = state.view !== 'cal';
  if (state.view === 'list') drawList();
  if (state.view === 'table') drawTable();
  if (state.view === 'board') drawBoard();
  if (state.view === 'cal') drawCal();
}

Array.from($('views').children).forEach((btn) => {
  btn.addEventListener('click', () => { state.view = btn.dataset.view; localStorage.setItem('ahdaf-view', state.view); drawViews(); });
});

/* ---------- list view ---------- */

function todoBlock(goal, day) {
  const logged = entryFor(goal.id, day);
  const block = el('div', 'block');
  const todo = el('button', 'todo' + (logged ? ' done' : ''));
  todo.type = 'button';
  const box = el('span', 'box' + (logged ? ' on' : ''));
  const label = el('span', 'label', goal.title);
  const meta = el('span', 'meta');
  const days = daysOf(goal.id).size;
  meta.textContent = `${days ? arNum(days) + ' أيام الشهر ده' : 'لسه مفيش أيام'} · ${arNum(goal.weekly_target || 3)} في الأسبوع`;
  label.append(meta);
  todo.append(box, label);
  todo.addEventListener('click', async () => {
    if (logged) { await removeProgress(logged.id); toast('اتشال'); }
    else { const created = await addProgress(goal.id, day); if (!created) { toast('مش اتحفظ'); return; } toast('اتسجل'); }
    drawViews();
  });

  const tools = el('div', 'row-tools');
  const open = el('button', null, '›');
  open.type = 'button';
  open.title = 'افتح الصفحة';
  open.addEventListener('click', () => { location.hash = `#/g/${goal.id}`; });
  tools.append(open);

  block.append(todo, tools);
  return block;
}

function drawList() {
  const box = $('view-list');
  box.textContent = '';
  box.append(el('div', 'section-title', `النهاردة · ${DAYNAMES[NOW.getDay()]} ${shortDate(TODAY)}`));
  if (!state.goals.length) box.append(el('div', 'callout', 'لسه مفيش أهداف الشهر ده. زوّد هدف من تحت.'));
  state.goals.forEach((goal) => box.append(todoBlock(goal, TODAY)));

  const add = el('button', 'addline');
  add.type = 'button';
  add.append(el('span', 'plus', '+'), el('span', null, 'هدف جديد'));
  box.append(add);
  const form = el('form', 'inline-form');
  form.hidden = true;
  const input = el('input');
  input.type = 'text';
  input.placeholder = 'اكتب الهدف';
  const submit = el('button', 'btn', 'أضف');
  submit.type = 'submit';
  form.append(input, submit);
  add.addEventListener('click', () => { form.hidden = false; add.hidden = true; input.focus(); });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const title = input.value.trim();
    if (!title) return;
    const created = await addGoal(title);
    if (!created) { toast('مش اتحفظ'); return; }
    input.value = '';
    form.hidden = true;
    add.hidden = false;
    drawViews();
  });
  box.append(form);
}

/* ---------- properties ---------- */

const UNITS = ['مرة', 'صفحة', 'دقيقة', 'جزء', 'ساعة'];
const STATUSES = ['شغال', 'متوقف', 'خلص'];

async function saveProp(goal, key, value) {
  goal[key] = value;
  await supabase.from('goals').update({ [key]: value }).eq('id', goal.id);
}

function propCell(goal, key, kind, options) {
  const cell = el('td');
  const shown = kind === 'number' ? arNum(goal.weekly_target || 3) : (goal[key] || '');
  const btn = el('button', shown ? null : 'empty', shown || '—');
  btn.style.cssText = 'font:inherit;color:inherit;text-align:right;width:100%;padding:2px 4px;border-radius:4px';
  btn.addEventListener('click', () => {
    if (kind === 'select') {
      const select = el('select');
      select.style.cssText = 'font:inherit;border:1px solid var(--line);border-radius:4px;padding:3px 6px;background:#fff;width:100%';
      options.forEach((option) => {
        const opt = el('option', null, option);
        opt.value = option;
        if (option === goal[key]) opt.selected = true;
        select.append(opt);
      });
      cell.textContent = '';
      cell.append(select);
      select.focus();
      select.addEventListener('change', async () => { await saveProp(goal, key, select.value); drawViews(); });
      select.addEventListener('blur', () => drawViews());
      return;
    }
    const input = el('input');
    input.type = kind === 'number' ? 'number' : 'text';
    input.value = kind === 'number' ? String(goal.weekly_target || 3) : (goal[key] || '');
    input.style.cssText = 'font:inherit;border:1px solid var(--line);border-radius:4px;padding:3px 6px;width:100%';
    cell.textContent = '';
    cell.append(input);
    input.focus();
    const commit = async () => {
      if (kind === 'number') await saveProp(goal, 'weekly_target', Number(input.value) || 3);
      else await saveProp(goal, key, input.value.trim());
      drawViews();
    };
    input.addEventListener('blur', commit);
    input.addEventListener('keydown', (event) => { if (event.key === 'Enter') input.blur(); });
  });
  cell.append(btn);
  return cell;
}

/* ---------- board view ---------- */

function drawBoard() {
  const box = $('view-board');
  box.textContent = '';
  const groups = new Map();
  state.goals.forEach((goal) => {
    const key = (goal.category || 'عام').trim() || 'عام';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(goal);
  });
  if (!groups.size) { box.append(el('div', 'callout', 'لسه مفيش أهداف.')); return; }
  const board = el('div', 'board');
  groups.forEach((list, name) => {
    const col = el('div', 'col');
    col.append(el('div', 'col-head', `${name} · ${arNum(list.length)}`));
    list.forEach((goal) => {
      const logged = entryFor(goal.id, TODAY);
      const card = el('button', 'card-block' + (logged ? ' done' : ''));
      card.type = 'button';
      card.append(el('div', 'card-title', goal.title));
      const meta = el('div', 'card-meta');
      meta.textContent = `${arNum(daysOf(goal.id).size)} أيام · ${arNum(goal.weekly_target || 3)} في الأسبوع`;
      card.append(meta);
      card.addEventListener('click', async () => {
        if (logged) { await removeProgress(logged.id); toast('اتشال'); }
        else { const created = await addProgress(goal.id, TODAY); if (!created) { toast('مش اتحفظ'); return; } toast('اتسجل'); }
        drawViews();
      });
      col.append(card);
    });
    board.append(col);
  });
  box.append(board);
}

/* ---------- templates ---------- */

const TEMPLATES = [
  { title: 'قرآن يومي', unit: 'صفحة', weekly_target: 7, category: 'دين', pref_time: 'بعد الفجر', note: 'ورد يومي' },
  { title: 'جيم ٣ مرات', unit: 'مرة', weekly_target: 3, category: 'صحة', pref_time: 'بالليل', note: '' },
  { title: 'مذاكرة', unit: 'ساعة', weekly_target: 5, category: 'شغل', pref_time: 'بعد العصر', note: '' },
];

async function addFromTemplate(template) {
  const row = {
    user_id: state.user.id, ym: state.ym, title: template.title, position: state.goals.length,
    unit: template.unit, weekly_target: template.weekly_target, category: template.category,
    pref_time: template.pref_time, note: template.note, status: 'شغال',
  };
  const { data, error } = await supabase.from('goals').insert(row).select().single();
  if (error) { toast('مش اتحفظ'); return; }
  state.goals.push(data);
  drawViews();
  toast('اتضاف');
}

/* ---------- table view ---------- */

function drawTable() {
  const box = $('view-table');
  box.textContent = '';
  const table = el('table', 'grid');
  const head = el('tr');
  ['الهدف', 'التكرار', 'الوحدة', 'الوقت المفضل', 'التصنيف', 'الحالة', 'آخر مرة', 'السلسلة'].forEach((label) => head.append(el('th', null, label)));
  const thead = el('thead');
  thead.append(head);
  table.append(thead);
  const body = el('tbody');
  if (!state.goals.length) {
    const row = el('tr');
    const cell = el('td', null, 'لسه مفيش أهداف.');
    cell.colSpan = 8;
    cell.style.color = 'var(--muted)';
    row.append(cell);
    body.append(row);
  }
  state.goals.forEach((goal) => {
    const row = el('tr');
    const name = el('td', 'name', goal.title);
    name.addEventListener('click', () => { location.hash = `#/g/${goal.id}`; });
    row.append(name);
    row.append(propCell(goal, 'weekly_target', 'number'));
    row.append(propCell(goal, 'unit', 'select', UNITS));
    row.append(propCell(goal, 'pref_time', 'text'));
    row.append(propCell(goal, 'category', 'text'));
    row.append(propCell(goal, 'status', 'select', STATUSES));
    const last = lastDay(goal.id);
    row.append(el('td', null, last ? shortDate(last) : '—'));
    const run = series(goal.id);
    row.append(el('td', null, run ? `${arNum(run)} يوم` : '—'));
    body.append(row);
  });
  table.append(body);
  box.append(table);

  const add = el('button', 'addline');
  add.type = 'button';
  add.append(el('span', 'plus', '+'), el('span', null, 'صف جديد'));
  add.addEventListener('click', () => { state.view = 'list'; drawViews(); });
  box.append(add);

  box.append(el('div', 'section-title', 'قوالب جاهزة'));
  const row = el('div', 'pill-row');
  TEMPLATES.forEach((template) => {
    const btn = el('button', 'btn', template.title);
    btn.type = 'button';
    btn.addEventListener('click', () => addFromTemplate(template));
    row.append(btn);
  });
  box.append(row);
}

/* ---------- calendar view ---------- */

function drawCal() {
  const box = $('view-cal');
  box.textContent = '';
  const [y, m] = state.ym.split('-').map(Number);
  const head = el('div', 'cal');
  ['أحد','تنين','تلات','أربع','خميس','جمعة','سبت'].forEach((d) => head.append(el('div', 'h', d)));
  const first = new Date(y, m - 1, 1).getDay();
  const total = new Date(y, m, 0).getDate();
  for (let i = 0; i < first; i += 1) head.append(el('button', 'blank'));
  const map = new Map();
  state.progress.forEach((row) => {
    const key = dayOf(row);
    map.set(key, (map.get(key) || 0) + 1);
  });
  for (let d = 1; d <= total; d += 1) {
    const key = `${y}-${pad(m)}-${pad(d)}`;
    const cell = el('button', (key === TODAY ? 'today ' : '') + (map.has(key) ? 'has' : ''));
    cell.type = 'button';
    cell.append(el('span', null, arNum(d)), el('span', 'dot'));
    cell.addEventListener('click', () => { state.openDay = key; drawCal(); });
    head.append(cell);
  }
  box.append(head);

  const day = state.openDay || TODAY;
  const rows = state.progress.filter((row) => dayOf(row) === day);
  const callout = el('div', 'callout');
  callout.append(el('span', 'ic', '📅'));
  const text = el('div');
  text.append(el('div', null, `${DAYNAMES[new Date(`${day}T12:00:00`).getDay()]} ${shortDate(day)}`));
  if (!rows.length) text.append(el('div', null, 'مفيش حاجة متسجلة في اليوم ده.'));
  rows.forEach((row) => {
    const goal = state.goals.find((g) => g.id === row.goal_id);
    text.append(el('div', null, `• ${goal ? goal.title : '—'}`));
  });
  callout.append(text);
  box.append(callout);
}

/* ---------- review ---------- */

function reviewEligible() {
  const current = `${NOW.getFullYear()}-${pad(NOW.getMonth() + 1)}`;
  if (state.ym < current) return true;
  if (state.ym > current) return false;
  return NOW.getDate() >= 25;
}

function drawReview() {
  const box = $('review');
  box.textContent = '';
  const weekly = state.reviews.filter((row) => (row.question || '').startsWith('مراجعة أسبوع') && (row.answer || '').trim());
  if (!weekly.length && !reviewEligible()) return;
  box.append(el('div', 'section-title', 'المراجعة'));
  weekly.forEach((row) => {
    const callout = el('div', 'callout');
    callout.append(el('span', 'ic', '💡'));
    const text = el('div');
    text.append(el('div', null, row.question));
    text.append(el('div', null, row.answer));
    callout.append(text);
    box.append(callout);
  });
  if (reviewEligible()) {
    const monthly = state.reviews.filter((row) => !(row.question || '').startsWith('مراجعة أسبوع'));
    monthly.forEach((row) => {
      const callout = el('div', 'callout');
      callout.append(el('span', 'ic', '🗒'));
      const text = el('div');
      text.append(el('div', null, row.question));
      text.append(el('div', null, row.answer || '—'));
      callout.append(text);
      box.append(callout);
    });
  }
}

/* ---------- goal page ---------- */

async function renderGoalPage(id) {
  const goal = state.goals.find((g) => g.id === id);
  $('views').hidden = true;
  $('home').hidden = true;
  $('subpage').hidden = false;
  const page = $('subpage');
  page.textContent = '';
  if (!goal) { page.append(el('div', 'callout', 'الهدف مش موجود.')); return; }
  $('crumb-label').textContent = 'أهداف الشهر';
  $('emoji').textContent = '🎯';
  $('page-title').textContent = goal.title;
  $('page-sub').textContent = `${arNum(daysOf(goal.id).size)} أيام · ${arNum(goal.weekly_target || 3)} في الأسبوع`;

  const back = el('button', 'addline');
  back.type = 'button';
  back.append(el('span', 'plus', '‹'), el('span', null, 'رجوع'));
  back.addEventListener('click', () => { location.hash = '#/'; });
  page.append(back);

  const props = el('div', 'pill-row');
  [
    `${arNum(goal.weekly_target || 3)} في الأسبوع`,
    goal.unit || 'مرة',
    goal.pref_time || 'وقت مفتوح',
    goal.category || 'عام',
    goal.status || 'شغال',
  ].forEach((text) => props.append(el('span', 'tag', text)));
  page.append(props);
  if (goal.note) page.append(el('div', 'callout', goal.note));

  const start = goalStart(goal);
  const days = [];
  const cursor = new Date(`${TODAY}T12:00:00`);
  for (let i = 0; i < 21; i += 1) {
    const key = ymd(cursor);
    if (key < start) break;
    days.push(key);
    cursor.setDate(cursor.getDate() - 1);
  }
  page.append(el('div', 'section-title', days.length <= 1 ? 'النهاردة' : `آخر ${arNum(days.length)} يوم`));
  days.forEach((day) => {
    const logged = entryFor(goal.id, day);
    const block = el('div', 'block');
    const todo = el('button', 'todo' + (logged ? ' done' : ''));
    todo.type = 'button';
    todo.append(el('span', 'box' + (logged ? ' on' : '')));
    const label = el('span', 'label', `${DAYNAMES[new Date(`${day}T12:00:00`).getDay()]} ${shortDate(day)}`);
    todo.append(label);
    todo.addEventListener('click', async () => {
      if (logged) { await removeProgress(logged.id); toast('اتشال'); }
      else { const created = await addProgress(goal.id, day); if (!created) { toast('مش اتحفظ'); return; } toast('اتسجل'); }
      renderGoalPage(goal.id);
    });
    block.append(todo);
    page.append(block);
  });
}

/* ---------- prayer ---------- */

let prayerTimesCache = null;

async function monthTimes(year, monthNumber) {
  const key = `ahdaf-times-${year}-${pad(monthNumber)}`;
  const stored = localStorage.getItem(key);
  if (stored) { try { return JSON.parse(stored); } catch (_e) { /* ignore */ } }
  const url = `https://api.aladhan.com/v1/calendar/${year}/${monthNumber}?latitude=${TANTA.lat}&longitude=${TANTA.lon}&method=5`;
  const response = await fetch(url);
  const payload = await response.json();
  const days = payload && payload.data ? payload.data : null;
  if (!days) return null;
  const map = {};
  days.forEach((entry) => {
    const g = entry.date.gregorian;
    const dayKey = `${g.year}-${pad(g.month.number)}-${pad(g.day)}`;
    map[dayKey] = { fajr: entry.timings.Fajr, dhuhr: entry.timings.Dhuhr, asr: entry.timings.Asr, maghrib: entry.timings.Maghrib, isha: entry.timings.Isha };
  });
  localStorage.setItem(key, JSON.stringify(map));
  return map;
}

async function timesFor(day) {
  const map = await monthTimes(day.getFullYear(), day.getMonth() + 1);
  if (!map) return null;
  return map[ymd(day)] || null;
}

function parseClock(value) {
  const m = String(value || '').match(/(\d{1,2}):(\d{2})/);
  return m ? { h: Number(m[1]), m: Number(m[2]) } : null;
}

function clockLabel(clock) {
  const hour12 = clock.h % 12 === 0 ? 12 : clock.h % 12;
  return `${arNum(hour12)}:${arNum(pad(clock.m))} ${clock.h < 12 ? 'ص' : 'م'}`;
}

function adhanAt(dayValue, clock) {
  const [y, m, d] = dayValue.split('-').map(Number);
  return new Date(y, m - 1, d, clock.h, clock.m, 0, 0);
}

function stateFor(prayer, dayValue, times, now) {
  const clock = parseClock(times[prayer.key]);
  if (!clock) return { state: 'pending' };
  const at = adhanAt(dayValue, clock);
  const entry = state.prayerLog.find((row) => row.day === dayValue && row.prayer === prayer.key);
  if (entry) {
    const minutes = (new Date(entry.confirmed_at).getTime() - at.getTime()) / 60000;
    return { state: minutes <= ONTIME_MINUTES ? 'ontime' : 'late', clock, at, entry };
  }
  if (now.getTime() > at.getTime() + ONTIME_MINUTES * 60000) return { state: 'missed', clock, at };
  return { state: 'pending', clock, at };
}

async function loadPrayerLog() {
  const since = new Date();
  since.setDate(since.getDate() - 20);
  const { data } = await supabase.from('prayer_log').select('*').gte('day', ymd(since)).order('day', { ascending: false });
  state.prayerLog = data || [];
}

async function confirmPrayer(prayer) {
  const { data, error } = await supabase.from('prayer_log')
    .insert({ user_id: state.user.id, day: TODAY, prayer: prayer.key, confirmed_at: new Date().toISOString() })
    .select().single();
  if (error) { toast('مش اتحفظت'); return; }
  state.prayerLog.push(data);
  toast('اتسجلت');
  renderPrayer();
}

const LABELS = { ontime: 'في وقتها', late: 'متأخرة', missed: 'فايتة', pending: 'لسه' };

async function renderPrayer() {
  $('views').hidden = true;
  $('home').hidden = true;
  $('subpage').hidden = false;
  const page = $('subpage');
  page.textContent = '';
  $('crumb-label').textContent = 'أهداف الشهر';
  $('emoji').textContent = '🕌';
  $('page-title').textContent = 'الصلوات';
  $('page-sub').textContent = `${DAYNAMES[NOW.getDay()]} ${shortDate(TODAY)}`;

  const back = el('button', 'addline');
  back.type = 'button';
  back.append(el('span', 'plus', '‹'), el('span', null, 'رجوع'));
  back.addEventListener('click', () => { location.hash = '#/'; });
  page.append(back);

  const times = await timesFor(NOW);
  if (!times) { page.append(el('div', 'callout', 'مش عارف أجيب مواعيد الصلاة دلوقتي.')); return; }
  await loadPrayerLog();

  const table = el('table', 'grid');
  const head = el('tr');
  ['الصلاة', 'الوقت', 'الحالة'].forEach((label) => head.append(el('th', null, label)));
  const thead = el('thead');
  thead.append(head);
  table.append(thead);
  const body = el('tbody');
  PRAYERS.forEach((prayer) => {
    const info = stateFor(prayer, TODAY, times, NOW);
    const row = el('tr');
    row.append(el('td', 'name', prayer.name));
    row.append(el('td', null, info.clock ? clockLabel(info.clock) : '—'));
    const cell = el('td');
    const tag = el('span', `tag ${info.state}`, LABELS[info.state]);
    if (info.state === 'pending' || info.state === 'missed') {
      const btn = el('button', 'btn', 'سجّلها');
      btn.style.marginInlineStart = '8px';
      btn.addEventListener('click', () => confirmPrayer(prayer));
      cell.append(tag, btn);
    } else {
      cell.append(tag);
    }
    row.append(cell);
    body.append(row);
  });
  table.append(body);
  page.append(table);

  const owed = [];
  const historyStart = state.prayerLog.length ? state.prayerLog.map((r) => r.day).sort()[0] : TODAY;
  for (let i = 1; i <= 7; i += 1) {
    const d = new Date(`${TODAY}T12:00:00`);
    d.setDate(d.getDate() - i);
    const key = ymd(d);
    if (key < historyStart) break;
    const dayTimes = await timesFor(d);
    if (!dayTimes) continue;
    PRAYERS.forEach((prayer) => {
      const info = stateFor(prayer, key, dayTimes, NOW);
      if (info.state === 'missed') owed.push(`${prayer.name} ${shortDate(key)}`);
    });
  }
  const callout = el('div', 'callout');
  callout.append(el('span', 'ic', '⏳'));
  const text = el('div');
  text.append(el('div', null, 'اللي عليك'));
  text.append(el('div', null, owed.length ? owed.slice(0, 8).join(' · ') : 'مفيش صلوات فايتة في آخر أسبوع.'));
  callout.append(text);
  page.append(callout);

  const quote = PRAYER_QUOTES[NOW.getDate() % PRAYER_QUOTES.length];
  const q = el('div', 'quote');
  q.append(el('div', null, `«${quote.t}»`));
  q.append(el('span', 'src', quote.s));
  page.append(q);

  page.append(await pushBlock());
}

async function pushBlock() {
  const box = el('div');
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (!standalone) {
    const callout = el('div', 'callout');
    callout.append(el('span', 'ic', '📌'));
    const text = el('div');
    text.append(el('div', null, 'عشان التنبيهات توصل'));
    text.append(el('div', null, 'افتح التطبيق من الأيقونة على الشاشة الرئيسية: زرار المشاركة في سفاري، وبعدين «إضافة إلى الشاشة الرئيسية».'));
    callout.append(text);
    box.append(callout);
    return box;
  }
  const btn = el('button', 'btn btn-primary', 'شغّل التنبيهات');
  btn.type = 'button';
  btn.addEventListener('click', async () => {
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') { toast('الإذن مرفوض'); return; }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: (() => {
          const padded = (VAPID_PUBLIC + '='.repeat((4 - (VAPID_PUBLIC.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
          const raw = atob(padded);
          return Uint8Array.from(Array.from(raw).map((c) => c.charCodeAt(0)));
        })(),
      });
      const json = sub.toJSON();
      await supabase.from('push_subscriptions').upsert({
        user_id: state.user.id,
        endpoint: json.endpoint,
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
        user_agent: navigator.userAgent,
      }, { onConflict: 'endpoint' });
      toast('التنبيهات شغالة');
    } catch (_error) { toast('مش عارف أشغّل التنبيهات'); }
  });
  box.append(btn);
  return box;
}

$('prayer-link').addEventListener('click', () => { location.hash = '#/prayer'; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
boot();
