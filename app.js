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

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const arNum = (value) => String(value).replace(/\d/g, (digit) => AR_DIGITS[Number(digit)]);

const $ = (id) => document.getElementById(id);
const loginEl = $('login');
const appEl = $('app');
const goalsEl = $('goals');
const reviewsEl = $('reviews');
const statusEl = $('status');
const monthLabel = $('month-label');

let user = null;
let ym = currentYm();
let goals = [];
let progress = [];
let reviews = [];
let statusTimer = null;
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

function setStatus(text, sticky) {
  statusEl.textContent = text;
  clearTimeout(statusTimer);
  if (text && !sticky) statusTimer = setTimeout(() => { statusEl.textContent = ''; }, 1800);
}

function scheduleSave(key, run) {
  pending.set(key, run);
  setStatus('بيتحفظ…', true);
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
  setStatus(failed ? 'فيه حاجة مش اتحفظت. جرّب تاني.' : 'اتحفظ');
}

/* ---------- auth ---------- */

async function boot() {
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

async function loadMonth() {
  monthLabel.textContent = monthTitle(ym);
  goalsEl.textContent = '';
  reviewsEl.textContent = '';
  setStatus('بيحمّل…', true);

  await supabase.from('months').upsert({ user_id: user.id, ym }, { onConflict: 'user_id,ym', ignoreDuplicates: true });

  const [goalsRes, progressRes, reviewsRes] = await Promise.all([
    supabase.from('goals').select('*').eq('ym', ym).order('position', { ascending: true }).order('created_at', { ascending: true }),
    supabase.from('progress').select('*').eq('ym', ym).order('created_at', { ascending: true }),
    supabase.from('reviews').select('*').eq('ym', ym).order('position', { ascending: true }),
  ]);

  goals = goalsRes.data || [];
  progress = progressRes.data || [];
  reviews = reviewsRes.data || [];

  if (reviews.length === 0) {
    const rows = REVIEW_QUESTIONS.map((question, index) => ({ user_id: user.id, ym, question, answer: '', position: index }));
    const { data } = await supabase.from('reviews').insert(rows).select();
    reviews = data || [];
  }

  renderGoals();
  renderReviews();
  setStatus('');
}

function renderGoals() {
  goalsEl.textContent = '';

  if (goals.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    const emptyTitle = document.createElement('strong');
    emptyTitle.textContent = 'مفيش أهداف لسه';
    const emptyHint = document.createElement('span');
    emptyHint.textContent = 'ابدأ بهدف واحد صغير، وتابعه هنا.';
    empty.append(emptyTitle, emptyHint);
    goalsEl.append(empty);
  }

  for (const goal of goals) goalsEl.append(goalCard(goal));
}

function goalCard(goal) {
  const card = document.createElement('div');
  card.className = 'card goal' + (goal.done ? ' done' : '');

  const head = document.createElement('div');
  head.className = 'goal-head';

  const check = document.createElement('input');
  check.type = 'checkbox';
  check.checked = !!goal.done;
  check.setAttribute('aria-label', 'خلص الهدف');
  check.addEventListener('change', () => {
    goal.done = check.checked;
    card.classList.toggle('done', goal.done);
    scheduleSave(`done-${goal.id}`, () => supabase.from('goals').update({ done: goal.done }).eq('id', goal.id));
  });

  const fields = document.createElement('div');
  fields.className = 'goal-fields';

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

  const measure = document.createElement('input');
  measure.type = 'text';
  measure.className = 'goal-measure';
  measure.value = goal.measure || '';
  measure.placeholder = 'إزاي تعرف إنك وصلت؟';
  measure.setAttribute('aria-label', 'إزاي تعرف إنك وصلت');
  measure.addEventListener('input', () => {
    goal.measure = measure.value.trim();
    scheduleSave(`measure-${goal.id}`, () => supabase.from('goals').update({ measure: goal.measure }).eq('id', goal.id));
  });

  fields.append(title, measure);

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'remove';
  remove.textContent = '×';
  remove.setAttribute('aria-label', 'حذف الهدف');
  remove.addEventListener('click', async () => {
    if (!confirm('تحذف الهدف ده؟')) return;
    goals = goals.filter((entry) => entry.id !== goal.id);
    progress = progress.filter((entry) => entry.goal_id !== goal.id);
    renderGoals();
    const { error } = await supabase.from('goals').delete().eq('id', goal.id);
    if (error) console.error(error);
    setStatus(error ? 'مش اتحذف. جرّب تاني.' : 'اتحذف');
  });

  head.append(check, fields, remove);
  card.append(head);

  const steps = document.createElement('div');
  steps.className = 'steps';

  const list = document.createElement('ul');
  const entries = progress.filter((entry) => entry.goal_id === goal.id);
  for (const entry of entries) {
    const item = document.createElement('li');
    const when = document.createElement('span');
    when.className = 'when';
    when.textContent = shortDate(entry.created_at);
    const what = document.createElement('span');
    what.className = 'what';
    what.textContent = entry.body;
    const del = document.createElement('button');
    del.type = 'button';
    del.textContent = '×';
    del.setAttribute('aria-label', 'حذف الخطوة');
    del.addEventListener('click', async () => {
      item.remove();
      progress = progress.filter((row) => row.id !== entry.id);
      const { error } = await supabase.from('progress').delete().eq('id', entry.id);
      if (error) console.error(error);
    });
    item.append(when, what, del);
    list.append(item);
  }
  steps.append(list);

  const form = document.createElement('form');
  form.className = 'step-form';
  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = 'إيه اللي عملته؟';
  input.setAttribute('aria-label', 'إيه اللي عملته');
  const add = document.createElement('button');
  add.type = 'submit';
  add.textContent = 'إضافة';
  form.append(input, add);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const body = input.value.trim();
    if (!body) return;
    input.value = '';
    const { data, error } = await supabase.from('progress')
      .insert({ user_id: user.id, goal_id: goal.id, ym, body })
      .select()
      .single();
    if (error) { console.error(error); setStatus('مش اتحفظت. جرّب تاني.'); return; }
    progress.push(data);
    const item = document.createElement('li');
    const when = document.createElement('span');
    when.className = 'when';
    when.textContent = shortDate(data.created_at);
    const what = document.createElement('span');
    what.className = 'what';
    what.textContent = data.body;
    const del = document.createElement('button');
    del.type = 'button';
    del.textContent = '×';
    del.setAttribute('aria-label', 'حذف الخطوة');
    del.addEventListener('click', async () => {
      item.remove();
      progress = progress.filter((row) => row.id !== data.id);
      await supabase.from('progress').delete().eq('id', data.id);
    });
    item.append(when, what, del);
    list.append(item);
    setStatus('اتحفظ');
  });

  steps.append(form);
  card.append(steps);
  return card;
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
    answer.addEventListener('input', () => {
      review.answer = answer.value;
      scheduleSave(`review-${review.id}`, () => supabase.from('reviews').update({ answer: answer.value }).eq('id', review.id));
    });

    box.append(label, answer);
    reviewsEl.append(box);
  }
}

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

/* ---------- add goal ---------- */

const goalForm = $('goal-form');
const goalTitle = $('goal-title');
const goalMeasure = $('goal-measure');

$('add-goal').addEventListener('click', () => {
  goalForm.hidden = false;
  $('add-goal').hidden = true;
  goalTitle.focus();
});

$('cancel-goal').addEventListener('click', () => {
  goalForm.hidden = true;
  $('add-goal').hidden = false;
  goalTitle.value = '';
  goalMeasure.value = '';
});

goalForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const title = goalTitle.value.trim();
  if (!title) { goalTitle.focus(); return; }
  const position = goals.length;
  const { data, error } = await supabase.from('goals')
    .insert({ user_id: user.id, ym, title, measure: goalMeasure.value.trim(), position })
    .select()
    .single();
  if (error) { console.error(error); setStatus('الهدف مش اتحفظ. جرّب تاني.'); return; }
  goals.push(data);
  goalTitle.value = '';
  goalMeasure.value = '';
  goalForm.hidden = true;
  $('add-goal').hidden = false;
  renderGoals();
  setStatus('الهدف اتضاف');
});

/* ---------- start ---------- */

const saved = localStorage.getItem('ahdaf-month');
if (saved && /^\d{4}-\d{2}$/.test(saved)) ym = saved;

boot();
