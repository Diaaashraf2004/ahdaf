import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://pwgmmqsosiufxwmmonon.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB3Z21tcXNvc2l1Znh3bW1vbm9uIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1OTg1NjYsImV4cCI6MjExMjE3NDU2Nn0.2RdcSCCA7zdM2VYv0G6MWMR7F0rmFu8GsUbp1PQKGrc';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const REVIEW_QUESTIONS = [
  'إيه اللي اتعلمته الشهر ده؟',
  'إيه اللي بقى أسهل عليّ؟',
  'إيه اللي هعمله الشهر الجاي؟',
];
const CHIPS = [
  { label: 'صحتك', text: 'أتمرن مرتين في الأسبوع' },
  { label: 'شغلك', text: 'أخلّص شغلي بدري' },
  { label: 'فلوسك', text: 'أصرف أقل من الشهر اللي فات' },
  { label: 'بيتك', text: 'أرتّب البيت مرة في الأسبوع' },
];

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const arNum = (value) => String(value).replace(/\d/g, (digit) => AR_DIGITS[Number(digit)]);

const $ = (id) => document.getElementById(id);
const loginEl = $('login');
const appEl = $('app');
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

let user = null;
let ym = currentYm();
let goals = [];
let progress = [];
let reviews = [];
let statusTimer = null;
let pendingNoteId = null;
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

function reviewEligible() {
  const [year, month] = ym.split('-').map(Number);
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
  reviewsEl.textContent = '';
  reviewSection.hidden = true;

  await supabase.from('months').upsert({ user_id: user.id, ym }, { onConflict: 'user_id,ym', ignoreDuplicates: true });

  const [goalsRes, progressRes] = await Promise.all([
    supabase.from('goals').select('*').eq('ym', ym).order('position', { ascending: true }).order('created_at', { ascending: true }),
    supabase.from('progress').select('*').eq('ym', ym).order('created_at', { ascending: true }),
  ]);

  goals = goalsRes.data || [];
  progress = progressRes.data || [];
  pendingNoteId = null;

  if (reviewEligible()) {
    const { data } = await supabase.from('reviews').select('*').eq('ym', ym).order('position', { ascending: true });
    reviews = data || [];
    if (reviews.length === 0) {
      const rows = REVIEW_QUESTIONS.map((question, index) => ({ user_id: user.id, ym, question, answer: '', position: index }));
      const inserted = await supabase.from('reviews').insert(rows).select();
      reviews = inserted.data || [];
    }
  } else {
    reviews = [];
  }

  render();
}

function render() {
  const filled = goals.length > 0;
  composer.classList.toggle('filled', filled);

  if (!filled) {
    monthHint.textContent = 'لسه مفيش أهداف الشهر ده';
  } else {
    const done = goals.filter((goal) => goal.done).length;
    monthHint.textContent = `خلصت ${arNum(done)} من ${arNum(goals.length)}`;
  }

  renderGoals();
  renderReviewSection();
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

goalTitle.addEventListener('input', () => {
  if (!goalTitle.value.trim()) {
    for (const other of chipsEl.children) other.classList.remove('on');
  }
});

/* ---------- goals ---------- */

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
    const done = goals.filter((entry) => entry.done).length;
    monthHint.textContent = `خلصت ${arNum(done)} من ${arNum(goals.length)}`;
    scheduleSave(`done-${goal.id}`, () => supabase.from('goals').update({ done: goal.done }).eq('id', goal.id));
  });

  const body = document.createElement('div');
  body.className = 'goal-body';

  const title = document.createElement('input');
  title.type = 'text';
  title.className = 'goal-title';
  title.value = goal.title;
  title.setAttribute('aria-label', 'الهدف');
  title.addEventListener('input', () => {
    const value = title.value.trim();
    if (!value) return;
    goal.title = value;
    scheduleSave(`title-${goal.id}`, () => supabase.from('goals').update({ title: value }).eq('id', goal.id));
  });

  body.append(title);

  if (goal.measure) {
    const measure = document.createElement('input');
    measure.type = 'text';
    measure.className = 'goal-measure';
    measure.value = goal.measure;
    measure.placeholder = 'إزاي تعرف إنك وصلت؟';
    measure.setAttribute('aria-label', 'إزاي تعرف إنك وصلت');
    measure.addEventListener('input', () => {
      goal.measure = measure.value.trim();
      scheduleSave(`measure-${goal.id}`, () => supabase.from('goals').update({ measure: goal.measure }).eq('id', goal.id));
    });
    body.append(measure);
  }

  const actions = document.createElement('div');
  actions.className = 'goal-actions';

  const plus = document.createElement('button');
  plus.type = 'button';
  plus.className = 'plus';
  plus.textContent = '+';
  plus.setAttribute('aria-label', 'سجّل خطوة');
  plus.addEventListener('click', () => addStep(goal, card, steps));

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'remove';
  remove.textContent = '×';
  remove.setAttribute('aria-label', 'حذف الهدف');
  remove.addEventListener('click', async () => {
    if (!confirm('تحذف الهدف ده؟')) return;
    goals = goals.filter((entry) => entry.id !== goal.id);
    progress = progress.filter((entry) => entry.goal_id !== goal.id);
    card.remove();
    if (goals.length === 0) render();
    else monthHint.textContent = `خلصت ${arNum(goals.filter((entry) => entry.done).length)} من ${arNum(goals.length)}`;
    const { error } = await supabase.from('goals').delete().eq('id', goal.id);
    showStatus(error ? 'مش اتحذف' : 'اتحذف');
  });

  actions.append(plus, remove);
  top.append(check, body, actions);

  const steps = document.createElement('ul');
  steps.className = 'steps';

  card.append(top, steps);
  paintSteps(goal, steps);

  return card;
}

function paintSteps(goal, steps) {
  steps.textContent = '';
  const entries = progress.filter((entry) => entry.goal_id === goal.id);
  for (const entry of entries) {
    const item = document.createElement('li');
    item.className = 'step';

    const dot = document.createElement('span');
    dot.className = 'dot';

    const when = document.createElement('span');
    when.className = 'when';
    when.textContent = shortDate(entry.created_at);

    const what = document.createElement('span');
    what.className = 'what';
    what.textContent = entry.body || '';

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'del';
    del.textContent = '×';
    del.setAttribute('aria-label', 'حذف الخطوة');
    del.addEventListener('click', async () => {
      item.remove();
      progress = progress.filter((row) => row.id !== entry.id);
      const { error } = await supabase.from('progress').delete().eq('id', entry.id);
      if (error) console.error(error);
    });

    item.append(dot, when, what, del);
    steps.append(item);

    if (pendingNoteId === entry.id) {
      steps.append(noteRow(entry, item, steps, goal));
      pendingNoteId = null;
    }
  }
}

function noteRow(entry, item, steps, goal) {
  const wrap = document.createElement('li');
  wrap.className = 'step-note';
  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = 'سطر قصير (اختياري)';
  input.setAttribute('aria-label', 'سطر قصير');
  input.value = entry.body || '';

  let timer = null;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      entry.body = input.value.trim();
      const what = item.querySelector('.what');
      if (what) what.textContent = entry.body;
      const { error } = await supabase.from('progress').update({ body: entry.body }).eq('id', entry.id);
      if (error) console.error(error);
    }, 600);
  });

  input.addEventListener('blur', () => {
    wrap.remove();
    if (!entry.body) paintSteps(goal, steps);
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { event.preventDefault(); input.blur(); }
  });

  wrap.append(input);
  setTimeout(() => input.focus(), 40);
  return wrap;
}

async function addStep(goal, card, steps) {
  const { data, error } = await supabase.from('progress')
    .insert({ user_id: user.id, goal_id: goal.id, ym, body: '' })
    .select()
    .single();
  if (error) { console.error(error); showStatus('مش اتحفظت'); return; }
  progress.push(data);
  pendingNoteId = data.id;
  paintSteps(goal, steps);
  showStatus('اتسجلت خطوة');
}

/* ---------- add goal ---------- */

goalForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const title = goalTitle.value.trim();
  if (!title) { goalTitle.focus(); return; }
  const position = goals.length;
  const { data, error } = await supabase.from('goals')
    .insert({ user_id: user.id, ym, title, measure: '', position })
    .select()
    .single();
  if (error) { console.error(error); showStatus('الهدف مش اتحفظ'); return; }
  goals.push(data);
  goalTitle.value = '';
  for (const chip of chipsEl.children) chip.classList.remove('on');
  render();
  goalTitle.blur();
  showStatus('الهدف اتضاف');
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

/* ---------- review ---------- */

function renderReviewSection() {
  if (reviews.length === 0) {
    reviewSection.hidden = true;
    return;
  }
  reviewSection.hidden = false;
  reviewToggle.setAttribute('aria-expanded', 'false');
  reviewsEl.hidden = true;
  renderReviews();
}

function renderReviews() {
  reviewsEl.textContent = '';
  for (const review of reviews) {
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
  loadMonth();
});

$('next-month').addEventListener('click', () => {
  ym = shiftYm(ym, 1);
  localStorage.setItem('ahdaf-month', ym);
  loadMonth();
});

/* ---------- start ---------- */

const saved = localStorage.getItem('ahdaf-month');
if (saved && /^\d{4}-\d{2}$/.test(saved)) ym = saved;

boot();
