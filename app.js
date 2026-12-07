import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://pwgmmqsosiufxwmmonon.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB3Z21tcXNvc2l1Znh3bW1vbm9uIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1OTg1NjYsImV4cCI6MjExMjE3NDU2Nn0.2RdcSCCA7zdM2VYv0G6MWMR7F0rmFu8GsUbp1PQKGrc';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const DAY_LETTERS = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];
const REVIEW_QUESTIONS = [
  'إيه اللي اتعلمته الشهر ده؟',
  'إيه اللي بقى أسهل عليّ؟',
  'إيه اللي هعمله الشهر الجاي؟',
];
const WEEKLY_PREFIX = 'مراجعة أسبوع';
const CHIPS = [
  { label: 'صحتك', text: 'أروح الجيم ٣ مرات في الأسبوع' },
  { label: 'شغلك', text: 'أخلّص شغلي بدري' },
  { label: 'فلوسك', text: 'أصرف أقل من الشهر اللي فات' },
  { label: 'بيتك', text: 'أرتّب البيت مرة في الأسبوع' },
  { label: 'قرآنك', text: 'أقرأ جزء كل يوم' },
  { label: 'مذاكرتك', text: 'أذاكر ساعة كل يوم' },
];

/* سطور قصيرة عن ضياع اليوم، من أقوال مشهورة */
const QUOTES = [
  { t: 'ما ندمت على شيء ندمي على يوم غربت شمسه، نقص فيه أجلي ولم يزد فيه عملي.', s: 'ابن مسعود' },
  { t: 'الوقت كالسيف، إن لم تقطعه قطعك.', s: 'يُنسب للإمام علي' },
  { t: 'أدركت أقوامًا كانوا أحرص على أوقاتهم منكم على دراهمكم.', s: 'الحسن البصري' },
  { t: 'الوقت أنفس ما عنيت بحفظه، وأراه أسهل ما عليك يضيع.', s: 'الإمام الشافعي' },
  { t: 'إنما أنت أيام، فإذا مضى يومك مضى بعضك.', s: 'الحسن البصري' },
  { t: 'من علامة المقت إضاعة الوقت.', s: 'ابن القيم' },
  { t: 'اغتنم خمسًا قبل خمس: فراغك قبل شغلك، وشبابك قبل هرمك.', s: 'حديث يُروى عن ابن عباس' },
  { t: 'ما ضاع يوم لم تزد فيه خيرًا، ولا ربح يوم لم تنقص فيه شرًّا.', s: 'من أقوال السلف' },
];

const PRAYERS = [
  { key: 'fajr', name: 'الفجر' },
  { key: 'dhuhr', name: 'الظهر' },
  { key: 'asr', name: 'العصر' },
  { key: 'maghrib', name: 'المغرب' },
  { key: 'isha', name: 'العشاء' },
];
const TANTA = { lat: 30.7865, lon: 31.0004 };
const ONTIME_MINUTES = 10;
const VAPID_PUBLIC = 'BCKXaAgSEKMWcN-7HjHzTlxQobul4PbXv5pnT9d4MGyVz9wbyJC6TRbU5j-qYcerzH5ipD9rgo2q-DmCZWiyG7o';

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const arNum = (value) => String(value).replace(/\d/g, (digit) => AR_DIGITS[Number(digit)]);

const $ = (id) => document.getElementById(id);
const loginEl = $('login');
const appEl = $('app');
const homeEl = $('home');
const goalPageEl = $('goal-page');
const prayerPageEl = $('prayer-page');
const goalsEl = $('goals');
const reviewsEl = $('reviews');
const reviewSection = $('review-section');
const reviewToggle = $('review-toggle');
const statusEl = $('status');
const monthLabel = $('month-label');
const monthHint = $('month-hint');
const composer = $('composer');
const goalForm = $('goal-form');
const goalTitle = $('goal-title');
const chipsEl = $('chips');
const weekEl = $('week');
const monthHeading = $('month-heading');

let user = null;
let ym = currentYm();
let goals = [];
let progress = [];
let reviews = [];
let statusTimer = null;
let pendingNoteId = null;
let quoteSeed = Math.floor(Math.random() * 7);
let newTarget = 3;
const pending = new Map();

function currentYm() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function monthTitle(value) {
  const [year, month] = value.split('-').map(Number);
  return `${MONTHS[month - 1]} ${arNum(year)}`;
}

function shiftYm(value, delta) {
  const [year, month] = value.split('-').map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function shortDate(iso) {
  const date = new Date(iso);
  return `${arNum(date.getDate())} ${MONTHS[date.getMonth()]}`;
}

function ymd(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function weekBounds() {
  const now = new Date();
  const offset = (now.getDay() + 1) % 7;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
  return { start, end };
}

function weekRangeLabel() {
  const { start, end } = weekBounds();
  const last = new Date(end.getTime() - 86400000);
  return `${shortDate(start.toISOString())} – ${shortDate(last.toISOString())}`;
}

function showStatus(text) {
  statusEl.textContent = text;
  statusEl.classList.add('show');
  clearTimeout(statusTimer);
  if (text) statusTimer = setTimeout(() => statusEl.classList.remove('show'), 1700);
}

function scheduleSave(key, run) {
  pending.set(key, run);
  showStatus('بيتحفظ…');
  clearTimeout(scheduleSave.timer);
  scheduleSave.timer = setTimeout(flush, 700);
}

async function flush() {
  const jobs = Array.from(pending.entries());
  pending.clear();
  if (!jobs.length) return;
  let failed = false;
  for (const [, run] of jobs) {
    const { error } = await run();
    if (error) { failed = true; console.error(error); }
  }
  showStatus(failed ? 'فيه حاجة مش اتحفظت' : 'اتحفظ');
}

/* ---------- auth ---------- */

async function boot() {
  buildChips();
  buildTargets();
  const { data } = await supabase.auth.getSession();
  if (data.session) {
    user = data.session.user;
    showApp();
  } else {
    showLogin();
  }

  supabase.auth.onAuthStateChange((_event, session) => {
    user = session ? session.user : null;
    if (user) showApp(); else showLogin();
  });
}

function showLogin() {
  appEl.hidden = true;
  loginEl.hidden = false;
}

async function showApp() {
  loginEl.hidden = true;
  appEl.hidden = false;
  await loadMonth();
}

$('login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const errorEl = $('login-error');
  errorEl.hidden = true;
  const email = $('email').value.trim();
  const password = $('password').value;
  const button = event.target.querySelector('button');
  button.disabled = true;
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  button.disabled = false;
  if (error) {
    errorEl.textContent = 'الإيميل أو الباسورد مش مظبوط.';
    errorEl.hidden = false;
  }
});

/* ---------- data ---------- */

function monthReviewEligible() {
  const now = new Date();
  const current = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  if (ym < current) return true;
  if (ym > current) return false;
  return now.getDate() >= 25;
}

async function loadMonth() {
  monthLabel.textContent = monthTitle(ym);
  monthHint.textContent = '';
  goalsEl.hidden = false;
  goalsEl.innerHTML = '<div class="skeleton" aria-hidden="true"><div class="sk-card"></div><div class="sk-card"></div></div>';
  weekEl.hidden = true;
  weekEl.textContent = '';
  monthHeading.hidden = true;
  reviewsEl.textContent = '';
  reviewSection.hidden = true;

  await supabase.from('months').upsert({ user_id: user.id, ym }, { onConflict: 'user_id,ym', ignoreDuplicates: true });

  const [goalsRes, progressRes, reviewsRes] = await Promise.all([
    supabase.from('goals').select('*').eq('ym', ym).order('position', { ascending: true }).order('created_at', { ascending: true }),
    supabase.from('progress').select('*').eq('ym', ym).order('created_at', { ascending: true }),
    supabase.from('reviews').select('*').eq('ym', ym).order('created_at', { ascending: true }),
  ]);

  goals = goalsRes.data || [];
  progress = progressRes.data || [];
  reviews = reviewsRes.data || [];
  pendingNoteId = null;

  const monthAnswers = reviews.filter((row) => !row.question.trim().startsWith(WEEKLY_PREFIX));
  if (monthReviewEligible() && monthAnswers.length === 0) {
    const rows = REVIEW_QUESTIONS.map((question, index) => ({ user_id: user.id, ym, question, answer: '', position: index }));
    const inserted = await supabase.from('reviews').insert(rows).select();
    reviews = reviews.concat(inserted.data || []);
  }

  render();
}

function goalIdFromHash() {
  const match = (location.hash || '').match(/^#\/g\/([^/]+)$/);
  return match ? match[1] : null;
}

function isPrayerRoute() {
  return (location.hash || '') === '#/prayer';
}

function render() {
  const prayerLink = $('prayer-link');
  if (prayerLink) prayerLink.style.display = isPrayerRoute() ? 'none' : '';

  if (isPrayerRoute()) {
    homeEl.hidden = true;
    goalPageEl.hidden = true;
    prayerPageEl.hidden = false;
    renderPrayerPage();
    return;
  }

  prayerPageEl.hidden = true;
  const goalId = goalIdFromHash();
  const goal = goalId ? goals.find((item) => item.id === goalId) : null;

  if (goal) {
    homeEl.hidden = true;
    goalPageEl.hidden = false;
    renderGoalPage(goal);
    return;
  }

  if (goalId) location.hash = '#/';
  homeEl.hidden = false;
  goalPageEl.hidden = true;
  renderHome();
}

function renderHome() {
  const filled = goals.length > 0;
  composer.classList.toggle('filled', filled);

  const done = goals.filter((goal) => goal.done).length;
  monthHint.textContent = filled ? `خلصت ${arNum(done)} من ${arNum(goals.length)}` : 'لسه مفيش أهداف الشهر ده';

  renderWeek(filled);
  renderGoals();
  renderReviewSection();
}

/* ---------- week ---------- */

function renderWeek(filled) {
  const isCurrent = ym === currentYm();
  const weekly = reviews
    .filter((row) => row.question.trim().startsWith(WEEKLY_PREFIX) && (row.answer || '').trim())
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));

  if (!isCurrent || !filled) {
    weekEl.hidden = true;
    weekEl.textContent = '';
    monthHeading.hidden = !filled;
    return;
  }

  weekEl.hidden = false;
  weekEl.textContent = '';
  monthHeading.hidden = !filled;

  const head = document.createElement('div');
  head.className = 'week-head';
  const label = document.createElement('span');
  label.className = 'week-label';
  label.textContent = 'الأسبوع ده';
  const range = document.createElement('span');
  range.className = 'week-range';
  range.textContent = weekRangeLabel();
  head.append(label, range);
  weekEl.append(head);

  const { start, end } = weekBounds();
  const weekEntries = progress
    .filter((row) => {
      const at = new Date(row.created_at);
      return at >= start && at < end;
    })
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));

  const card = document.createElement('div');
  card.className = 'card week';

  const did = group('اللي عملته');
  if (weekEntries.length === 0) {
    did.append(emptyLine('لسه مفيش حاجة متسجلة الأسبوع ده.'));
  } else {
    for (const entry of weekEntries) {
      const goal = goals.find((item) => item.id === entry.goal_id);
      const row = document.createElement('div');
      row.className = 'wrow';
      const when = document.createElement('span');
      when.className = 'when';
      when.textContent = shortDate(entry.created_at);
      const what = document.createElement('span');
      what.className = 'what';
      what.textContent = (entry.body || '').trim() || (goal ? goal.title : 'خطوة');
      row.append(when, what);
      did.append(row);
    }
  }

  const left = group('اللي فاضل');
  const openGoals = goals.filter((goal) => !goal.done);
  if (openGoals.length === 0) {
    left.append(emptyLine('مفيش حاجة فاضلة الشهر ده.'));
  } else {
    for (const goal of openGoals) {
      const row = document.createElement('div');
      row.className = 'wrow';
      const what = document.createElement('span');
      what.className = 'what';
      what.textContent = goal.title;
      row.append(what);
      left.append(row);
    }
  }

  const kept = group('اللي كملت عليه');
  const counts = new Map();
  for (const entry of weekEntries) counts.set(entry.goal_id, (counts.get(entry.goal_id) || 0) + 1);
  const repeated = Array.from(counts.entries()).filter(([, count]) => count >= 2).sort((a, b) => b[1] - a[1]);

  if (repeated.length === 0) {
    kept.append(emptyLine('لسه مفيش حاجة كررتها الأسبوع ده.'));
  } else {
    for (const [goalId, count] of repeated) {
      const goal = goals.find((item) => item.id === goalId);
      if (!goal) continue;
      const row = document.createElement('div');
      row.className = 'wrow';
      const what = document.createElement('span');
      what.className = 'what';
      what.textContent = goal.title;
      const badge = document.createElement('span');
      badge.className = 'count';
      badge.textContent = `${arNum(count)} مرات`;
      row.append(what, badge);
      kept.append(row);
    }
  }

  card.append(did, left, kept);
  weekEl.append(card);

  if (weekly.length) {
    const latest = weekly[0];
    const box = document.createElement('div');
    box.className = 'card analysis';

    const top = document.createElement('div');
    top.className = 'atop';
    const badge = document.createElement('span');
    badge.className = 'abadge';
    badge.textContent = 'تحليل الأسبوع';
    const title = document.createElement('h3');
    title.textContent = latest.question.trim();
    top.append(badge, title);

    const text = document.createElement('p');
    text.className = 'atext';
    text.textContent = latest.answer.trim();

    box.append(top, text);
    weekEl.append(box);
  }
}

function group(title) {
  const wrap = document.createElement('div');
  wrap.className = 'wgroup';
  const label = document.createElement('p');
  label.className = 'glabel';
  const dot = document.createElement('span');
  dot.className = 'gdot';
  const text = document.createElement('span');
  text.textContent = title;
  label.append(dot, text);
  wrap.append(label);
  return wrap;
}

function emptyLine(text) {
  const line = document.createElement('p');
  line.className = 'wempty';
  line.textContent = text;
  return line;
}

/* ---------- chips ---------- */

function buildChips() {
  chipsEl.textContent = '';
  for (const chip of CHIPS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chip';
    button.textContent = chip.label;
    button.addEventListener('click', () => {
      const already = button.classList.contains('on');
      for (const other of chipsEl.children) other.classList.remove('on');
      if (already) {
        goalTitle.value = '';
      } else {
        button.classList.add('on');
        goalTitle.value = chip.text;
      }
      goalTitle.focus();
      goalTitle.setSelectionRange(goalTitle.value.length, goalTitle.value.length);
    });
    chipsEl.append(button);
  }
}

function buildTargets() {
  const row = document.createElement('div');
  row.className = 'target-row';
  const label = document.createElement('span');
  label.className = 'target-label';
  label.textContent = 'كام مرة في الأسبوع؟';
  const wrap = document.createElement('div');
  wrap.className = 'targets';
  for (let value = 1; value <= 7; value += 1) {
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'tpill' + (value === newTarget ? ' on' : '');
    pill.textContent = arNum(value);
    pill.setAttribute('aria-label', arNum(value) + ' مرات في الأسبوع');
    pill.addEventListener('click', () => {
      newTarget = value;
      for (const other of wrap.children) other.classList.toggle('on', other === pill);
    });
    wrap.append(pill);
  }
  row.append(label, wrap);
  goalForm.after(row);
}

goalTitle.addEventListener('input', () => {
  if (!goalTitle.value.trim()) {
    for (const other of chipsEl.children) other.classList.remove('on');
  }
});

/* ---------- goals (home) ---------- */

function loggedDays(goalId) {
  const set = new Set();
  for (const entry of progress) {
    if (entry.goal_id !== goalId) continue;
    set.add(ymd(new Date(entry.created_at)));
  }
  return set;
}

function renderGoals() {
  goalsEl.textContent = '';

  if (goals.length === 0) {
    goalsEl.hidden = true;
    return;
  }

  goalsEl.hidden = false;
  for (const goal of goals) goalsEl.append(goalCard(goal));
}

function goalCard(goal) {
  const card = document.createElement('div');
  card.className = 'card goal' + (goal.done ? ' done' : '');

  const top = document.createElement('div');
  top.className = 'goal-top';

  const check = document.createElement('input');
  check.type = 'checkbox';
  check.className = 'check';
  check.checked = !!goal.done;
  check.setAttribute('aria-label', 'خلص الهدف');
  check.addEventListener('change', () => {
    goal.done = check.checked;
    card.classList.toggle('done', goal.done);
    monthHint.textContent = `خلصت ${arNum(goals.filter((entry) => entry.done).length)} من ${arNum(goals.length)}`;
    scheduleSave(`done-${goal.id}`, () => supabase.from('goals').update({ done: goal.done }).eq('id', goal.id));
  });

  const body = document.createElement('div');
  body.className = 'goal-body';

  const open = document.createElement('button');
  open.type = 'button';
  open.className = 'goal-link';
  open.textContent = goal.title;
  open.addEventListener('click', () => { location.hash = `#/g/${goal.id}`; });

  const days = loggedDays(goal.id).size;
  const meta = document.createElement('span');
  meta.className = 'goal-meta';
  const target = goal.weekly_target || 3;
  meta.textContent = `${days ? `${arNum(days)} أيام متسجلة` : 'لسه مفيش أيام'} · ${arNum(target)} في الأسبوع`;

  body.append(open, meta);

  const actions = document.createElement('div');
  actions.className = 'goal-actions';

  const plus = document.createElement('button');
  plus.type = 'button';
  plus.className = 'plus';
  plus.textContent = '+';
  plus.setAttribute('aria-label', 'سجّل النهاردة');
  plus.addEventListener('click', async () => {
    const todayKey = ymd(new Date());
    if (loggedDays(goal.id).has(todayKey)) { location.hash = `#/g/${goal.id}`; return; }
    const { data, error } = await supabase.from('progress')
      .insert({ user_id: user.id, goal_id: goal.id, ym, body: '' })
      .select()
      .single();
    if (error) { console.error(error); showStatus('مش اتحفظت'); return; }
    progress.push(data);
    meta.textContent = `${arNum(loggedDays(goal.id).size)} أيام متسجلة`;
    showStatus('اتسجل النهاردة');
    location.hash = `#/g/${goal.id}`;
  });

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'remove';
  remove.textContent = '×';
  remove.setAttribute('aria-label', 'حذف الهدف');
  remove.addEventListener('click', async () => {
    if (!confirm('تحذف الهدف ده؟')) return;
    goals = goals.filter((entry) => entry.id !== goal.id);
    progress = progress.filter((entry) => entry.goal_id !== goal.id);
    render();
    const { error } = await supabase.from('goals').delete().eq('id', goal.id);
    showStatus(error ? 'مش اتحذف' : 'اتحذف');
  });

  actions.append(plus, remove);
  top.append(check, body, actions);
  card.append(top);

  return card;
}

/* ---------- goal page ---------- */

function renderGoalPage(goal) {
  goalPageEl.textContent = '';

  const top = document.createElement('div');
  top.className = 'gp-top';

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'gp-back';
  back.textContent = 'رجوع';
  back.addEventListener('click', () => { location.hash = '#/'; });

  const title = document.createElement('input');
  title.type = 'text';
  title.className = 'gp-title';
  title.value = goal.title;
  title.setAttribute('aria-label', 'اسم الهدف');
  title.addEventListener('input', () => {
    const value = title.value.trim();
    if (!value) return;
    goal.title = value;
    scheduleSave(`title-${goal.id}`, () => supabase.from('goals').update({ title: value }).eq('id', goal.id));
  });

  top.append(back, title);
  goalPageEl.append(top);

  const [year, month] = ym.split('-').map(Number);
  const monthStart = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const today = new Date();
  const todayKey = ymd(today);
  const created = new Date(goal.created_at);
  const startDay = created > monthStart ? new Date(created.getFullYear(), created.getMonth(), created.getDate()) : monthStart;
  const logged = loggedDays(goal.id);

  let elapsed = 0;
  let loggedCount = 0;
  const missedDays = [];

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month - 1, day);
    if (date < startDay || date > today) continue;
    elapsed += 1;
    const key = ymd(date);
    if (logged.has(key)) loggedCount += 1;
    else if (key !== todayKey) missedDays.push({ day, date, key });
  }

  const card = document.createElement('div');
  card.className = 'card gp-card';

  const stats = document.createElement('div');
  stats.className = 'gp-stats';
  const count = document.createElement('span');
  count.className = 'gp-count';
  count.textContent = `${arNum(loggedCount)} أيام`;
  const sub = document.createElement('span');
  sub.className = 'gp-sub';
  sub.textContent = elapsed ? `من ${arNum(elapsed)} يوم` : 'الشهر لسه بيبدأ';
  stats.append(count, sub);

  const bar = document.createElement('div');
  bar.className = 'gp-bar';
  const fill = document.createElement('i');
  fill.style.width = `${elapsed ? Math.round((loggedCount / elapsed) * 100) : 0}%`;
  bar.append(fill);

  card.append(stats, bar);

  const bounds = weekBounds();
  const weekCount = progress.filter((entry) => {
    if (entry.goal_id !== goal.id) return false;
    const at = new Date(entry.created_at);
    return at >= bounds.start && at < bounds.end;
  }).length;
  const target = goal.weekly_target || 3;

  const weekLine = document.createElement('div');
  weekLine.className = 'week-target';
  const weekText = document.createElement('span');
  weekText.textContent = 'الأسبوع ده';
  const weekValue = document.createElement('b');
  weekValue.textContent = `${arNum(weekCount)} من ${arNum(target)}`;
  weekLine.append(weekText, weekValue);
  card.append(weekLine);

  const head = document.createElement('div');
  head.className = 'cal-head';
  for (const letter of DAY_LETTERS) {
    const cell = document.createElement('span');
    cell.textContent = letter;
    head.append(cell);
  }
  card.append(head);

  const cal = document.createElement('div');
  cal.className = 'cal';
  const offset = (monthStart.getDay() + 1) % 7;
  for (let i = 0; i < offset; i += 1) {
    const blank = document.createElement('div');
    blank.className = 'cell blank';
    cal.append(blank);
  }

  const quoteBox = document.createElement('div');
  quoteBox.className = 'card quote-card';
  quoteBox.hidden = true;

  function showQuote(day, date) {
    const quote = QUOTES[(day + quoteSeed) % QUOTES.length];
    quoteBox.textContent = '';
    const text = document.createElement('p');
    text.className = 'qtext';
    text.textContent = `«${quote.t}»`;
    const src = document.createElement('p');
    src.className = 'qsrc';
    src.textContent = `${quote.s} — يوم ${arNum(day)} ${MONTHS[month - 1]} فات من غير تسجيل`;
    quoteBox.append(text, src);
    quoteBox.hidden = false;
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month - 1, day);
    const key = ymd(date);
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'cell';
    const num = document.createElement('span');
    num.className = 'n';
    num.textContent = arNum(day);
    cell.append(num);

    if (date > today) {
      cell.classList.add('future');
    } else if (logged.has(key)) {
      cell.classList.add('logged');
      cell.addEventListener('click', () => {
        const row = goalPageEl.querySelector(`[data-day="${key}"]`);
        if (row) {
          row.scrollIntoView({ block: 'center', behavior: 'smooth' });
          const input = row.querySelector('input');
          if (input) input.focus();
        }
      });
    } else if (date >= startDay && key !== todayKey) {
      cell.classList.add('missed');
      cell.addEventListener('click', () => showQuote(day, date));
    } else if (key === todayKey) {
      cell.classList.add('today');
      cell.addEventListener('click', async () => {
        const { data, error } = await supabase.from('progress')
          .insert({ user_id: user.id, goal_id: goal.id, ym, body: '' })
          .select()
          .single();
        if (error) { console.error(error); showStatus('مش اتحفظت'); return; }
        progress.push(data);
        showStatus('اتسجل النهاردة');
        render();
      });
    }

    cal.append(cell);
  }

  card.append(cal);
  goalPageEl.append(card);
  goalPageEl.append(quoteBox);

  if (missedDays.length) {
    const last = missedDays[missedDays.length - 1];
    showQuote(last.day, last.date);
  }

  const logTitle = document.createElement('p');
  logTitle.className = 'glabel gp-logtitle';
  const logDot = document.createElement('span');
  logDot.className = 'gdot';
  const logText = document.createElement('span');
  logText.textContent = 'السجل';
  logTitle.append(logDot, logText);
  goalPageEl.append(logTitle);

  const list = document.createElement('ul');
  list.className = 'steps gp-log';
  const entries = progress
    .filter((entry) => entry.goal_id === goal.id)
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));

  if (!entries.length) {
    list.append(emptyLine('لسه مفيش حاجة متسجلة. دوس على النهاردة في التقويم.'));
  }

  for (const entry of entries) {
    const item = document.createElement('li');
    item.className = 'step';
    item.dataset.day = ymd(new Date(entry.created_at));

    const dot = document.createElement('span');
    dot.className = 'dot';

    const when = document.createElement('span');
    when.className = 'when';
    when.textContent = shortDate(entry.created_at);

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'step-input';
    input.placeholder = 'سطر قصير (اختياري)';
    input.value = entry.body || '';
    input.setAttribute('aria-label', 'سطر قصير');

    let timer = null;
    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        entry.body = input.value.trim();
        const { error } = await supabase.from('progress').update({ body: entry.body }).eq('id', entry.id);
        if (error) console.error(error);
      }, 600);
    });

    item.append(dot, when, input);
    list.append(item);
  }

  goalPageEl.append(list);
}

/* ---------- add goal ---------- */

goalForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const title = goalTitle.value.trim();
  if (!title) { goalTitle.focus(); return; }
  const position = goals.length;
  let { data, error } = await supabase.from('goals')
    .insert({ user_id: user.id, ym, title, measure: '', position, weekly_target: newTarget })
    .select()
    .single();
  if (error && String(error.message || '').includes('weekly_target')) {
    const retry = await supabase.from('goals')
      .insert({ user_id: user.id, ym, title, measure: '', position })
      .select()
      .single();
    data = retry.data;
    error = retry.error;
  }
  if (error) { console.error(error); showStatus('الهدف مش اتحفظ'); return; }
  goals.push(data);
  goalTitle.value = '';
  for (const chip of chipsEl.children) chip.classList.remove('on');
  render();
  goalTitle.blur();
  showStatus('الهدف اتضاف');
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

/* ---------- month review ---------- */

function renderReviewSection() {
  const monthly = reviews.filter((row) => !row.question.trim().startsWith(WEEKLY_PREFIX));
  if (monthly.length === 0) {
    reviewSection.hidden = true;
    return;
  }
  reviewSection.hidden = false;
  reviewToggle.setAttribute('aria-expanded', 'false');
  reviewsEl.hidden = true;
  renderReviews(monthly);
}

function renderReviews(monthly) {
  reviewsEl.textContent = '';
  for (const review of monthly) {
    const box = document.createElement('div');
    box.className = 'card review';

    const label = document.createElement('label');
    label.textContent = review.question;
    label.htmlFor = `review-${review.id}`;

    const answer = document.createElement('textarea');
    answer.id = `review-${review.id}`;
    answer.value = review.answer || '';
    answer.placeholder = 'اكتب هنا…';
    answer.rows = 1;
    answer.addEventListener('input', () => {
      review.answer = answer.value;
      scheduleSave(`review-${review.id}`, () => supabase.from('reviews').update({ answer: answer.value }).eq('id', review.id));
    });

    box.append(label, answer);
    reviewsEl.append(box);
  }
}

reviewToggle.addEventListener('click', () => {
  const open = reviewToggle.getAttribute('aria-expanded') === 'true';
  reviewToggle.setAttribute('aria-expanded', String(!open));
  reviewsEl.hidden = open;
});

/* ---------- month nav ---------- */

$('prev-month').addEventListener('click', () => {
  ym = shiftYm(ym, -1);
  localStorage.setItem('ahdaf-month', ym);
  location.hash = '#/';
  loadMonth();
});

$('next-month').addEventListener('click', () => {
  ym = shiftYm(ym, 1);
  localStorage.setItem('ahdaf-month', ym);
  location.hash = '#/';
  loadMonth();
});

window.addEventListener('hashchange', () => render());


/* ---------- prayer ---------- */

const PRAYER_QUOTES = [
  { t: 'سُئل النبي ﷺ: أي العمل أفضل؟ قال: الصلاة على وقتها.', s: 'متفق عليه' },
  { t: 'إن الصلاة كانت على المؤمنين كتابًا موقوتًا.', s: 'النساء ١٠٣' },
  { t: 'أول ما يحاسب به العبد يوم القيامة الصلاة.', s: 'رواه الترمذي والنسائي' },
  { t: 'من حافظ عليها كانت له نورًا وبرهانًا.', s: 'رواه أحمد' },
];

let prayerLog = [];
let prayerTimes = null;
let prayerTimesDay = null;

function dayKey(date) { return ymd(date); }

function parseClock(value) {
  const match = String(value || '').match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;
  return { h: Number(match[1]), m: Number(match[2]) };
}

function adhanAt(dayKeyValue, clock) {
  const [year, month, day] = dayKeyValue.split('-').map(Number);
  return new Date(year, month - 1, day, clock.h, clock.m, 0, 0);
}

function clockLabel(clock) {
  const hour12 = clock.h % 12 === 0 ? 12 : clock.h % 12;
  const suffix = clock.h < 12 ? 'ص' : 'م';
  return `${arNum(hour12)}:${arNum(String(clock.m).padStart(2, '0'))} ${suffix}`;
}

const monthTimesCache = new Map();

async function ensureMonthTimes(year, monthNumber) {
  const monthKey = `${year}-${String(monthNumber).padStart(2, '0')}`;
  if (monthTimesCache.has(monthKey)) return monthTimesCache.get(monthKey);

  const stored = localStorage.getItem(`ahdaf-times-${monthKey}`);
  if (stored) {
    try {
      const map = JSON.parse(stored);
      monthTimesCache.set(monthKey, map);
      return map;
    } catch (_error) { /* ignore */ }
  }

  const url = `https://api.aladhan.com/v1/calendar/${year}/${monthNumber}?latitude=${TANTA.lat}&longitude=${TANTA.lon}&method=5`;
  let payload = null;
  try {
    const response = await fetch(url);
    payload = await response.json();
  } catch (_error) {
    payload = null;
  }
  const days = payload && payload.data ? payload.data : null;
  if (!days) return null;

  const map = {};
  const rows = [];
  for (const entry of days) {
    const timings = entry.timings || {};
    const key = `${entry.date.gregorian.year}-${String(entry.date.gregorian.month.number).padStart(2, '0')}-${String(entry.date.gregorian.day).padStart(2, '0')}`;
    map[key] = {
      fajr: timings.Fajr,
      dhuhr: timings.Dhuhr,
      asr: timings.Asr,
      maghrib: timings.Maghrib,
      isha: timings.Isha,
    };
    rows.push({ day: key, city: 'Tanta', times: map[key] });
  }

  monthTimesCache.set(monthKey, map);
  localStorage.setItem(`ahdaf-times-${monthKey}`, JSON.stringify(map));
  if (user && rows.length) {
    await supabase.from('prayer_times').upsert(rows, { onConflict: 'day,city' });
  }
  return map;
}

async function fetchTimesFor(day) {
  const map = await ensureMonthTimes(day.getFullYear(), day.getMonth() + 1);
  if (!map) return null;
  const key = dayKey(day);
  if (map[key]) return map[key];
  const previous = await ensureMonthTimes(day.getFullYear(), day.getMonth());
  return previous ? previous[key] || null : null;
}

async function loadPrayerLog() {
  const since = new Date();
  since.setDate(since.getDate() - 20);
  const { data } = await supabase
    .from('prayer_log')
    .select('*')
    .gte('day', dayKey(since))
    .order('day', { ascending: false });
  prayerLog = data || [];
}

function historyStart(today) {
  const days = prayerLog.map((row) => row.day).filter(Boolean).sort();
  return days.length ? days[0] : today;
}

function stateFor(prayer, dayValue, times, now) {
  const clock = parseClock(times[prayer.key]);
  if (!clock) return { state: 'pending' };
  const at = adhanAt(dayValue, clock);
  const entry = prayerLog.find((row) => row.day === dayValue && row.prayer === prayer.key);
  if (entry) {
    const minutes = (new Date(entry.confirmed_at).getTime() - at.getTime()) / 60000;
    return { state: minutes <= ONTIME_MINUTES ? 'ontime' : 'late', clock, at, entry };
  }
  if (now.getTime() > at.getTime() + ONTIME_MINUTES * 60000) return { state: 'missed', clock, at };
  return { state: 'pending', clock, at };
}

async function confirmPrayer(prayer, dayValue) {
  const { data, error } = await supabase.from('prayer_log')
    .insert({ user_id: user.id, day: dayValue, prayer: prayer.key, confirmed_at: new Date().toISOString() })
    .select()
    .single();
  if (error) { console.error(error); showStatus('مش اتحفظت'); return; }
  prayerLog.push(data);
  showStatus('اتسجلت');
  render();
}

async function renderPrayerPage() {
  prayerPageEl.textContent = '';
  const now = new Date();
  const today = dayKey(now);

  const head = document.createElement('div');
  head.className = 'pr-head';
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'gp-back';
  back.textContent = 'رجوع';
  back.addEventListener('click', () => { location.hash = '#/'; });
  const title = document.createElement('h2');
  title.className = 'pr-title';
  title.textContent = 'الصلوات';
  const date = document.createElement('span');
  date.className = 'pr-date';
  date.textContent = shortDate(now.toISOString());
  head.append(title, date, back);
  prayerPageEl.append(head);

  prayerPageEl.append(await pushCard());

  const times = await fetchTimesFor(now);
  if (!times) {
    prayerPageEl.append(emptyLine('مش عارف أجيب مواعيد الصلاة دلوقتي. جرّب تحدّث الصفحة.'));
    return;
  }
  await loadPrayerLog();

  const card = document.createElement('div');
  card.className = 'card pr-list';

  let slipped = false;
  for (const prayer of PRAYERS) {
    const info = stateFor(prayer, today, times, now);
    if (info.state === 'late' || info.state === 'missed') slipped = true;

    const row = document.createElement('div');
    row.className = 'pr-row';

    const name = document.createElement('span');
    name.className = 'pr-name';
    name.textContent = prayer.name;

    const time = document.createElement('span');
    time.className = 'pr-time';
    time.textContent = info.clock ? clockLabel(info.clock) : '';

    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `pr-state ${info.state}`;
    chip.textContent = info.state === 'ontime' ? 'في وقتها'
      : info.state === 'late' ? 'متأخرة'
      : info.state === 'missed' ? 'فايتة'
      : 'لسه';
    if (info.state === 'pending' || info.state === 'missed') {
      chip.addEventListener('click', () => confirmPrayer(prayer, today));
    }

    row.append(chip, time, name);
    card.append(row);
  }
  prayerPageEl.append(card);

  /* اللي عليك */
  const owed = [];
  for (let offset = 1; offset <= 7; offset += 1) {
    const day = new Date();
    day.setDate(day.getDate() - offset);
    const key = dayKey(day);
    if (key < historyStart(today)) continue;
    const dayTimes = offset === 1 ? await fetchTimesFor(day) : null;
    if (!dayTimes) continue;
    for (const prayer of PRAYERS) {
      const info = stateFor(prayer, key, dayTimes, now);
      if (info.state === 'missed') owed.push({ prayer, key });
    }
  }

  const owedCard = document.createElement('div');
  owedCard.className = 'card pr-owed';
  const owedLabel = document.createElement('p');
  owedLabel.className = 'glabel';
  const owedDot = document.createElement('span');
  owedDot.className = 'gdot';
  const owedText = document.createElement('span');
  owedText.textContent = 'اللي عليك';
  owedLabel.append(owedDot, owedText);
  const owedBody = document.createElement('p');
  owedBody.textContent = owed.length
    ? owed.slice(0, 8).map((item) => `${item.prayer.name} ${shortDate(item.key)}`).join(' · ')
    : 'مفيش صلوات فايتة في آخر أسبوع.';
  owedCard.append(owedLabel, owedBody);
  prayerPageEl.append(owedCard);

  /* الانتظام */
  const historyCard = document.createElement('div');
  historyCard.className = 'card pr-history';
  const streakLabel = document.createElement('div');
  streakLabel.className = 'pr-streak';
  const streakNumber = document.createElement('b');
  const streakText = document.createElement('span');

  let streak = 0;
  const slips = [];
  for (let offset = 0; offset < 14; offset += 1) {
    const day = new Date();
    day.setDate(day.getDate() - offset);
    const key = dayKey(day);
    if (key < historyStart(today)) break;
    const dayTimes = offset === 0 ? times : await fetchTimesFor(day);
    if (!dayTimes) continue;
    let perfect = true;
    let bad = 0;
    for (const prayer of PRAYERS) {
      const info = stateFor(prayer, key, dayTimes, now);
      if (info.state === 'pending') { perfect = false; continue; }
      if (info.state !== 'ontime') { perfect = false; bad += 1; }
    }
    if (perfect) {
      if (offset === streak) streak += 1;
    } else if (bad > 0 && offset > 0) {
      slips.push({ key, bad });
    }
  }

  streakNumber.textContent = `${arNum(streak)} ${streak === 1 ? 'يوم' : 'أيام'}`;
  streakText.textContent = 'ورا بعض كلها في وقتها';
  streakLabel.append(streakNumber, streakText);

  const slipText = document.createElement('p');
  slipText.className = 'pr-slip';
  slipText.textContent = slips.length
    ? `أيام زلّت: ${slips.slice(0, 6).map((item) => `${shortDate(item.key)} (${arNum(item.bad)})`).join(' · ')}`
    : 'مفيش أيام زلّت في آخر أسبوعين.';

  historyCard.append(streakLabel, slipText);
  prayerPageEl.append(historyCard);

  if (slipped) {
    const quote = PRAYER_QUOTES[(now.getDate() + quoteSeed) % PRAYER_QUOTES.length];
    const box = document.createElement('div');
    box.className = 'card quote-card';
    const text = document.createElement('p');
    text.className = 'qtext';
    text.textContent = `«${quote.t}»`;
    const src = document.createElement('p');
    src.className = 'qsrc';
    src.textContent = quote.s;
    box.append(text, src);
    prayerPageEl.append(box);
  }
}

$('prayer-link').addEventListener('click', () => { location.hash = '#/prayer'; });


/* ---------- push ---------- */

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) output[index] = raw.charCodeAt(index);
  return output;
}

async function currentSubscription() {
  if (!('serviceWorker' in navigator)) return null;
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

async function enableNotifications() {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    showStatus('المتصفح ده مش بيدعم التنبيهات');
    return;
  }
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') { showStatus('التنبيهات مقفولة'); return; }

  const registration = await navigator.serviceWorker.ready;
  const existing = await registration.pushManager.getSubscription();
  const subscription = existing || await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC),
  });

  const json = subscription.toJSON();
  const { error } = await supabase.from('push_subscriptions').upsert({
    user_id: user.id,
    endpoint: json.endpoint,
    p256dh: json.keys.p256dh,
    auth: json.keys.auth,
    user_agent: navigator.userAgent,
  }, { onConflict: 'endpoint' });
  if (error) { console.error(error); showStatus('المشترك مش اتحفظ'); return; }
  showStatus('التنبيهات شغالة');
  render();
}

async function pushCard() {
  const card = document.createElement('div');
  card.className = 'card pr-push';

  const text = document.createElement('p');
  text.className = 'pr-push-text';

  const standalone = isStandalone();
  const supported = 'Notification' in window && 'serviceWorker' in navigator;

  if (!standalone) {
    text.textContent = 'عشان التنبيهات توصل، افتح التطبيق من الأيقونة على الشاشة الرئيسية: زرار المشاركة في سفاري، وبعدين «إضافة إلى الشاشة الرئيسية».';
    card.append(text);
    return card;
  }

  if (!supported) {
    text.textContent = 'المتصفح ده مش بيدعم التنبيهات.';
    card.append(text);
    return card;
  }

  const subscription = await currentSubscription();
  if (subscription && Notification.permission === 'granted') {
    text.textContent = 'التنبيهات شغالة على الجهاز ده.';
    card.append(text);
    return card;
  }

  text.textContent = 'فعّل التنبيهات، وأنا أنبهك قبل كل صلاة وبعدها لو لسه مسجلتهاش.';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn-primary pr-push-btn';
  button.textContent = 'شغّل التنبيهات';
  button.addEventListener('click', enableNotifications);
  card.append(text, button);
  return card;
}

/* ---------- start ---------- */

const saved = localStorage.getItem('ahdaf-month');
if (saved && /^\d{4}-\d{2}$/.test(saved)) ym = saved;

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

boot();
