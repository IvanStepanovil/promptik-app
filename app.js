/* Promptik — Telegram Mini App client. Vanilla JS, no build step.
   Бренд — window.BRAND (brand.js), курс — course.full.js + образцы course.js (слияние course-merge.js), проверка промптов — window.Grader (grader.js).
   ?course=sample — только образцы course.js (для проверки движка). */
(() => {
'use strict';
const BRAND = window.BRAND, G = window.Grader;
// Вариант: с сервером — state.variant из /api/auth (VARIANT в env сервера, см. useServerVariant в boot); variant.js и ?v= — только для демо без сервера.
// 'saas' — путь к своему продукту, 'tracks' — два трека (по умолчанию)
let VARIANT = window.VARIANT === 'saas' ? 'saas' : 'tracks';
function useServerVariant(v) {
  if ((v !== 'saas' && v !== 'tracks') || v === VARIANT) return;
  VARIANT = v; window.VARIANT = v; if (BRAND.applyVariant) BRAND.applyVariant(v); // тексты обещания — под вариант сервера
}
// Трек «Свой ИИ-продукт»: course.saas.js, если он есть и валиден, иначе образец course.saas.sample.js (public/course-saas.js)
const SAAS = (() => {
  const P = window.SaasCourse; if (!P) return { modules: [], milestones: [] };
  const r = P.pick(window.COURSE_SAAS, window.COURSE_SAAS_SAMPLE); window.SAAS_SOURCE = r.source; window.SAAS = r.course; // для QA
  return r.course;
})();
const COURSE = (() => {
  const sample = window.COURSE_SAMPLE && Array.isArray(window.COURSE_SAMPLE.modules) ? window.COURSE_SAMPLE : null;
  const full = window.COURSE && window.COURSE !== sample && Array.isArray(window.COURSE.modules) ? window.COURSE : null;
  const onlySample = /[?&]course=sample\b/.test(location.search);
  const merge = window.CourseMerge || ((f, x) => f || x || { modules: [] });
  const C = merge(onlySample ? null : full, sample);
  return C && Array.isArray(C.modules) ? C : { modules: [], tools: [], toolCategories: [] };
})();
window.COURSE = COURSE;
const tg = window.Telegram && window.Telegram.WebApp;
const IN_TG = !!(tg && tg.initData);
const API_BASE = window.TOLK_API || '';
const TZ = -new Date().getTimezoneOffset();
const dayOf = (s = 0) => new Date(Date.now() + TZ * 60000 + s * 864e5).toISOString().slice(0, 10);
const midnight = () => Date.parse(dayOf(1) + 'T00:00:00Z') - TZ * 60000;
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const M = window.Mascot || (() => '');
try { const st0 = document.createElement('style'); st0.textContent = M.css || ''; document.head.append(st0); } catch {}
const tolya = (state, size, line, cls = '', id = '') => `<div class="tolya ${cls}" ${id ? `id="${id}"` : ''}>${M(state, size)}${line ? `<p class="say">${esc(line)}</p>` : ''}</div>`;
const plural = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return f[a > 10 && a < 20 ? 2 : b > 1 && b < 5 ? 1 : b === 1 ? 0 : 2]; };
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
document.title = `${BRAND.name} — ${BRAND.tagline.toLowerCase()}`;

// ---------- course index ----------
// Сервер отдаёт course.full.js без карточек платных уроков (cardCount, hasPractice, locked) — карточки приходят из /api/lesson/start.
COURSE.modules.forEach(m => (Array.isArray(m.lessons) ? m.lessons : []).forEach(l => { if (!Array.isArray(l.cards)) l.cards = []; }));
const cardN = (l) => l.cards.length || Number(l.cardCount) || 0;
const MODS = COURSE.modules.map((m, mi) => ({ ...m, mi, lessons: Array.isArray(m.lessons) ? m.lessons : [] }));
const LESSONS = []; MODS.forEach(m => m.lessons.forEach(l => LESSONS.push({ ...l, mi: m.mi, mod: m })));
const byId = Object.fromEntries(LESSONS.map(l => [l.id, l]));
const FINAL = MODS.find(m => m.id === 'saas') || null;
const FINAL_ORDER = FINAL ? FINAL.lessons.map(l => l.id) : [];
const PRO_MOD = MODS.find(m => m.id === 'pro') || null; // «Запуск по шагам» — только с Promptik Pro, после финала
const PRO_ORDER = PRO_MOD ? PRO_MOD.lessons.map(l => l.id) : [];
const PRE_MODS = MODS.filter(m => m.id !== 'saas' && m.id !== 'pro' && m.lessons.length);
const SKILL_MODS = PRE_MODS; // навыки ИИ: basics…agents — в варианте saas это справочник, а не путь
// этапы трека «Продукт»: idea → demand → mvp → money → growth
const STAGE_IDS = ['idea', 'demand', 'mvp', 'money', 'growth'];
SAAS.modules.forEach(m => (Array.isArray(m.lessons) ? m.lessons : []).forEach(l => { if (!Array.isArray(l.cards)) l.cards = []; }));
const STAGES = SAAS.modules.map((m, si) => ({ ...m, si, stage: true, lessons: Array.isArray(m.lessons) ? m.lessons : [] }));
const STAGE_LESSONS = []; STAGES.forEach(m => m.lessons.forEach(l => { if (byId[l.id]) return; const x = { ...l, mi: -1, mod: m, stage: true }; STAGE_LESSONS.push(x); byId[l.id] = x; }));
const STAGE_ORDER = STAGE_LESSONS.map(l => l.id);
const MILESTONES = Array.isArray(SAAS.milestones) ? SAAS.milestones : [];
// что нужно для урока — как paidReason на сервере
const paidReason = (l) => l.mod.id === 'pro' ? 'pro' : l.mod.id === 'saas' ? 'final' : l.stage ? (l.mod.id === STAGE_IDS[0] ? null : 'stage') : l.mi >= 1 ? 'module' : null;
const CORE = LESSONS.filter(l => l.mod.id !== 'pro'); // курс без купленного модуля: счётчики, сертификат
const finalReadyOf = (done) => PRE_MODS.every(m => m.lessons.some(l => done?.[l.id]));
const TOOLS = Array.isArray(COURSE.tools) ? COURSE.tools.filter(t => t && t.name && /^https:\/\//.test(t.url || '')) : [];
const TOOL_CATS = Array.isArray(COURSE.toolCategories) ? COURSE.toolCategories : [];
const safeUrl = (u) => /^https:\/\/[^\s"'<>]+$/.test(String(u || '')) ? String(u) : '#';

// ---------- platform ----------
const hf = (fn) => { try { fn(tg.HapticFeedback); } catch {} };
const haptic = {
  tap: () => hf(h => h.impactOccurred('light')), mid: () => hf(h => h.impactOccurred('medium')), heavy: () => hf(h => h.impactOccurred('heavy')),
  ok: () => hf(h => h.notificationOccurred('success')), bad: () => hf(h => h.notificationOccurred('error')), warn: () => hf(h => h.notificationOccurred('warning')),
  sel: () => hf(h => h.selectionChanged()),
};
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
if (tg) {
  try { tg.ready(); tg.expand(); } catch {}
  for (const m of ['setHeaderColor', 'setBackgroundColor', 'setBottomBarColor']) { try { tg[m]?.('#F7F4FF'); } catch {} }
  try { tg.disableVerticalSwipes?.(); } catch {}
}

// ---------- icons (inline SVG) ----------
const svg = (body, s = 20, extra = '') => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" style="width:${s}px;height:${s}px" ${extra}>${body}</svg>`;
const st = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const I = {
  heart: (s) => svg('<path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.6 4.5c2.2 0 3.6 1.2 5.4 3.2 1.8-2 3.2-3.2 5.4-3.2 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21z" fill="currentColor"/>', s),
  streak: (s) => svg(`<path d="M5 15.5a7 7 0 0 0 14 0c0-4-3-6-4.5-9.5-1 2.5-2 3.5-3.5 4C10 7 9 5 9.5 3 6.5 5.5 5 10 5 15.5z" ${st}/>`, s),
  xp: (s) => svg(`<path d="M13 2L4.5 13.5H11L10 22l8.5-11.5H12z" ${st}/>`, s),
  close: (s) => svg('<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>', s),
  check: (s = 16) => svg('<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>', s),
  cross: (s = 14) => svg('<path d="M7 7l10 10M17 7L7 17" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>', s),
  star: (s = 18) => svg('<path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z" fill="#F2B53A" stroke="#C98A0C" stroke-width="1"/>', s),
  lock: (s = 16) => svg('<rect x="5" y="10" width="14" height="11" rx="2.5" fill="currentColor"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10" fill="none" stroke="currentColor" stroke-width="2"/>', s),
  play: (s = 16) => svg('<path d="M8 5.5v13l10-6.5z" fill="currentColor"/>', s),
  chev: (s = 18) => svg(`<path d="M9 5l7 7-7 7" ${st}/>`, s),
  plus: (s = 16) => svg('<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>', s),
  path: (s) => svg(`<circle cx="6" cy="18" r="2.6" ${st}/><circle cx="18" cy="6" r="2.6" ${st}/><path d="M8.3 16.5C14 15 10 9 15.7 7.5" ${st} stroke-dasharray="2 3"/>`, s),
  sand: (s) => svg(`<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4h0A2.5 2.5 0 0 1 4 13.5z" ${st}/><path d="M9 10l1.5-1.5M12.5 11.5l3-3" ${st}/>`, s),
  me: (s) => svg(`<circle cx="12" cy="8" r="4" ${st}/><path d="M4 21c1-4.5 4.2-6.5 8-6.5s7 2 8 6.5" ${st}/>`, s),
  ai: (s = 14) => svg('<path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9z" fill="currentColor"/>', s),
  you: (s = 14) => svg(`<path d="M4 18h16M6 14l9.5-9.5a2.1 2.1 0 0 1 3 3L9 17H6z" ${st}/>`, s),
  bulb: (s = 18) => svg(`<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" ${st}/>`, s),
  wand: (s = 18) => svg(`<path d="M4 20L15 9M14 4v3M18.5 5.5l-2 2M20 10h-3M12.5 5.5l1.5 1.5" ${st}/>`, s),
  copy: (s = 16) => svg(`<rect x="8" y="8" width="12" height="12" rx="2.5" ${st}/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" ${st}/>`, s),
  box: (s = 20) => svg(`<path d="M3.5 7.5L12 3.5l8.5 4v9L12 20.5l-8.5-4z" ${st}/><path d="M3.5 7.5L12 11.5l8.5-4M12 11.5v9M7.8 5.5l8.5 4" ${st}/>`, s),
  rocket: (s = 20) => svg(`<path d="M12 15.5l-3.5-3.5C10 7.5 13.5 4 20 4c0 6.5-3.5 10-8 11.5z" ${st}/><path d="M8.5 12H5l2.5-3.5h4M12 15.5V19l3.5-2.5v-4M6.5 16c-1.5.5-2 2.5-2 3.5 1 0 3-.5 3.5-2" ${st}/><circle cx="15" cy="9" r="1.4" fill="currentColor"/>`, s),
  gift: (s = 18) => svg(`<rect x="3.5" y="8.5" width="17" height="4" rx="1" ${st}/><path d="M5 12.5V20h14v-7.5M12 8.5V20M12 8.5C9 8.5 7 4 9.5 4S12 8.5 12 8.5zM12 8.5c3 0 5-4.5 2.5-4.5S12 8.5 12 8.5z" ${st}/>`, s),
  bag: (s = 20) => svg(`<rect x="3.5" y="7" width="17" height="13" rx="2.5" ${st}/><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7M3.5 12.5h17" ${st}/>`, s),
  cap: (s = 20) => svg(`<path d="M2.5 9.5L12 5l9.5 4.5L12 14z" ${st}/><path d="M6.5 11.5V16c3 2.5 8 2.5 11 0v-4.5M21.5 9.5V15" ${st}/>`, s),
  shop: (s = 20) => svg(`<path d="M4 9.5L5.5 4h13L20 9.5M4 9.5h16M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0M5.5 12.5V20h13v-7.5M10 20v-4.5h4V20" ${st}/>`, s),
  tools: (s) => svg(`<rect x="3.5" y="3.5" width="7" height="7" rx="2" ${st}/><rect x="13.5" y="3.5" width="7" height="7" rx="3.5" ${st}/><rect x="3.5" y="13.5" width="7" height="7" rx="3.5" ${st}/><path d="M17 13.5v7M13.5 17h7" ${st}/>`, s),
  ext: (s = 16) => svg(`<path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" ${st}/>`, s),
  search: (s = 18) => svg(`<circle cx="11" cy="11" r="6.5" ${st}/><path d="M16 16l4 4" ${st}/>`, s),
  flag: (s = 18) => svg(`<path d="M5 21V4M5 4h11l-2 4 2 4H5" ${st}/>`, s),
  share: (s = 18) => svg(`<path d="M12 15V3M7.5 7.5L12 3l4.5 4.5M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12" ${st}/>`, s),
  target: (s = 16) => svg(`<circle cx="12" cy="12" r="8.5" ${st}/><circle cx="12" cy="12" r="4" ${st}/><circle cx="12" cy="12" r="1" fill="currentColor"/>`, s),
  spark: (s = 20) => svg(`<circle cx="12" cy="12" r="8.5" ${st}/><path d="M9 10h.01M15 10h.01M8.5 14.5c2 2 5 2 7 0" ${st}/>`, s),
};

// ---------- API: real server or local demo that mirrors server logic ----------
class HttpError extends Error { constructor(code, msg, extra = {}) { super(msg); this.code = code; Object.assign(this, extra); } }
const RealAPI = {
  async call(path, body = {}) {
    const r = await fetch(API_BASE + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, initData: tg.initData, tz: TZ }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new HttpError(r.status, j.error, j);
    syncPlans(j.plans || j.state?.plans);
    return j;
  },
  auth() { return this.call('/api/auth'); },
  onboard(o) { return this.call('/api/onboard', o); },
  lessonStart(lessonId) { return this.call('/api/lesson/start', { lessonId }); },
  lessonFinish(sid, answers, seconds) { return this.call('/api/lesson/finish', { sid, answers, seconds }); },
  practice(lessonId, card, prompt, sid) { return this.call('/api/practice', { lessonId, card, prompt, sid }); },
  improve(prompt) { return this.call('/api/improve', { prompt }); },
  settings(o) { return this.call('/api/settings', o); },
  proKit() { return this.call('/api/pro/kit'); },
  project(o) { return this.call('/api/project', o); },
  ideas(text) { return this.call('/api/ideas', { text }); },
  async buy(plan) {
    const { link } = await this.call('/api/invoice', { plan });
    return new Promise((res) => tg.openInvoice(link, (status) => res(status === 'paid')));
  },
};

// цены и сроки — с сервера (state.plans); plans.js — то же место, что читает сервер: здесь только запасные значения и цены для демо
const PLANS = window.makePlans ? window.makePlans(BRAND) : { month: { stars: 0, title: BRAND.plus, days: 30 }, year: { stars: 0, title: BRAND.plus, days: 365 }, pro: { stars: 0, title: `${BRAND.name} Pro`, oneOff: true, plusDays: 90 } };
function syncPlans(p) { if (!p || typeof p !== 'object') return; for (const k of Object.keys(PLANS)) if (p[k] && Number(p[k].stars) > 0) PLANS[k] = { ...PLANS[k], ...p[k] }; }
const LIMITS = { freeIdeasPerDay: 3, freeLessonsPerDay: 1, freePracticePerDay: 3, freeImprovePerDay: 2, hearts: 5, heartEveryMin: 30, freeModules: 1, refBonusDays: 7, refMaxRewards: 10, proKitPerDay: 3 };
const checkAnswer = (card, value) => card.type === 'quiz' ? Number(value) === Number(card.correct)
  : card.type === 'compare' ? value === card.better
  : card.type === 'order' ? Array.isArray(value) && value.length === card.items.length && value.every((v, i) => Number(v) === i) : null;
const missionNeed = (card) => Math.max(1, card.check.length - 1);
const missionOk = (card, value) => card.type === 'mission' && new Set((value?.checked || []).map(Number).filter(k => Number.isInteger(k) && k >= 0 && k < card.check.length)).size >= missionNeed(card);
const MISSION_XP = 25;

const DemoAPI = (() => {
  const KEY = 'tolk-demo-v1';
  const fresh = () => ({ u: { id: 'demo', name: tg?.initDataUnsafe?.user?.first_name || 'Аня', onboarded: false, goal: null, reminder: '19:00', xp: 0, streak: 0, bestStreak: 0, lastDay: null, hearts: 5, heartsAt: Date.now(), lessonsByDay: {}, practiceByDay: {}, improveByDay: {}, minutesByDay: {}, done: {}, missions: {}, premiumUntil: 0, refs: 0, pro: 0, kitByDay: {}, track: VARIANT === 'saas' ? 'product' : null, project: null, ideasByDay: {} }, sessions: {} });
  let db = store.get(KEY) || fresh();
  db.u.missions ||= {}; db.u.kitByDay ||= {}; db.u.ideasByDay ||= {}; if (db.u.project === undefined) db.u.project = null;
  if (VARIANT === 'saas') db.u.track = 'product';
  let peek = false; // «Открыть финал в демо»: посмотреть финальный модуль без условий
  const save = () => store.set(KEY, db);
  const u = () => db.u;
  const prem = () => u().premiumUntil > Date.now();
  const lessonsToday = () => u().lessonsByDay[dayOf()] || [];
  const pToday = () => u().practiceByDay[dayOf()] || 0;
  const iToday = () => u().improveByDay[dayOf()] || 0;
  const left = (used, max) => prem() ? null : Math.max(0, max - used);
  const heartsNow = () => { const x = u(); if (x.hearts >= 5) return 5; return Math.min(5, x.hearts + Math.floor((Date.now() - x.heartsAt) / (LIMITS.heartEveryMin * 60000))); };
  const streakInfo = () => { const x = u(), alive = x.lastDay === dayOf() || x.lastDay === dayOf(-1); return { streak: alive ? x.streak : 0, doneToday: x.lastDay === dayOf() }; };
  const state = () => {
    const x = u();
    return { id: x.id, name: x.name, onboarded: x.onboarded, goal: x.goal, reminder: x.reminder, xp: x.xp, ...streakInfo(), bestStreak: x.bestStreak, hearts: heartsNow(), done: x.done,
      lessonsLeft: left(lessonsToday().length, 1), lessonsTodayIds: lessonsToday(), practiceLeft: left(pToday(), 3), improveLeft: left(iToday(), 2), resetAt: midnight(),
      premium: prem(), premiumUntil: x.premiumUntil, plans: PLANS, limits: LIMITS, refs: x.refs, refLink: `https://t.me/${BRAND.bot}/${BRAND.appShort}?startapp=ref_demo`, demo: true,
      missions: Object.keys(x.missions).length, missionsDone: Object.keys(x.missions), finalReady: finalReadyOf(x.done), finalDone: !!(FINAL_ORDER.length && FINAL_ORDER.every(id => x.done[id])),
      pro: !!x.pro, kitLeft: x.pro ? Math.max(0, LIMITS.proKitPerDay - (x.kitByDay[dayOf()] || 0)) : 0,
      variant: VARIANT, track: x.track || null, project: x.project || null, ideasLeft: left(x.ideasByDay[dayOf()] || 0, LIMITS.freeIdeasPerDay) };
  };
  const ok = (v, ms = 120) => { save(); return new Promise(r => setTimeout(() => r(JSON.parse(JSON.stringify(v))), ms)); };
  const fail = (code, m, extra) => Promise.reject(new HttpError(code, m, extra));
  const touch = () => { const x = u(); if (x.lastDay === dayOf()) return; x.streak = x.lastDay === dayOf(-1) ? x.streak + 1 : 1; x.bestStreak = Math.max(x.bestStreak, x.streak); x.lastDay = dayOf(); };
  const order = LESSONS.map(l => l.id);
  const unlocked = (id) => {
    if (u().done[id]) return true;
    const p = PRO_ORDER.indexOf(id); if (p >= 0) return p === 0 || !!u().done[PRO_ORDER[p - 1]];
    const f = FINAL_ORDER.indexOf(id); if (f >= 0) return f === 0 ? finalReadyOf(u().done) : !!u().done[FINAL_ORDER[f - 1]];
    const si = STAGE_ORDER.indexOf(id); if (si >= 0) return si === 0 || !!u().done[STAGE_ORDER[si - 1]];
    if (VARIANT === 'saas') { const mo = byId[id].mod.lessons.map(l => l.id), k = mo.indexOf(id); return k === 0 || !!u().done[mo[k - 1]]; } // навыки — справочник
    const i = order.indexOf(id); return i === 0 || !!u().done[order[i - 1]];
  };
  const extend = (days) => { const x = u(); x.premiumUntil = Math.max(Date.now(), x.premiumUntil) + days * 864e5; };
  return {
    demo: true,
    auth: () => ok(state()),
    onboard({ goal, reminder, track, project }) {
      const x = u();
      if (project != null) { const r = window.Project.apply(x.project, project, { milestoneIds: MILESTONES.map(m => m.id), clean: window.Ideas.clean }); if (r.error) return fail(400, 'invalid', r); x.project = r.project; }
      if (VARIANT === 'tracks' && ['ai', 'product'].includes(track)) x.track = track;
      x.goal = goal; x.reminder = reminder; x.onboarded = true; return ok(state());
    },
    project(o) {
      const x = u(), r = window.Project.apply(x.project, o, { milestoneIds: MILESTONES.map(m => m.id), clean: window.Ideas.clean });
      if (r.error) return fail(400, 'invalid', r);
      x.project = r.project; return ok({ project: x.project, state: state() }, 60);
    },
    ideas(text) {
      const x = u(), used = x.ideasByDay[dayOf()] || 0;
      if (!prem() && used >= LIMITS.freeIdeasPerDay) return fail(402, 'ideas limit', { reason: 'ideas', resetAt: midnight() });
      x.ideasByDay = { [dayOf()]: used + 1 };
      return ok({ ideas: window.Ideas.ideas(text), source: 'demo', ideasLeft: left(used + 1, LIMITS.freeIdeasPerDay) }, 2600);
    },
    lessonStart(id) {
      const L = byId[id]; if (!L) return fail(404, 'lesson');
      if (L.mod.id === 'pro') { // купленный модуль: без Плюса и дневного лимита, уроки по порядку
        if (!u().pro) return fail(402, 'pro', { reason: 'pro' });
        if (!unlocked(id)) return fail(403, 'locked', { reason: 'pro' });
        if (heartsNow() <= 0) return fail(429, 'no hearts');
        const sid = 'S' + Date.now().toString(36);
        db.sessions = { [sid]: { lessonId: id, startedAt: Date.now(), practice: {} } };
        return ok({ sid, hearts: heartsNow(), state: state() });
      }
      const fin = L.mod.id === 'saas', skip = fin && peek, need = paidReason(L);
      if (fin && !prem() && !skip) return fail(402, 'final', { reason: 'final' });
      if (!prem() && !skip && need) return fail(402, need, { reason: need });
      if (!skip && !unlocked(id)) return fail(403, 'locked', fin ? { reason: 'final' } : {});
      const t = u().lessonsByDay[dayOf()] ||= [];
      if (!prem() && !skip && !t.includes(id) && t.length >= 1) return fail(402, 'lesson limit', { reason: 'lesson', resetAt: midnight() });
      if (heartsNow() <= 0) return fail(429, 'no hearts');
      if (!t.includes(id)) t.push(id);
      const sid = 'S' + Date.now().toString(36);
      db.sessions = { [sid]: { lessonId: id, startedAt: Date.now(), practice: {} } };
      return ok({ sid, hearts: heartsNow(), state: state() });
    },
    lessonFinish(sid, answers, seconds) {
      const s = db.sessions[sid]; if (!s || s.finished) return fail(404, 'session');
      const cards = byId[s.lessonId].cards, x = u(); let correct = 0, wrong = 0, missions = 0; const seen = new Set(), seenM = new Set();
      for (const a of answers) {
        const c = cards[a.i]; if (!c) continue;
        if (c.type === 'mission') { if (seenM.has(a.i)) continue; seenM.add(a.i); if (missionOk(c, a.value)) { missions++; x.missions[`${s.lessonId}#${a.i}`] ||= Date.now(); } continue; }
        if (seen.has(a.i)) continue; const r = checkAnswer(c, a.value); if (r === null) continue; seen.add(a.i); r ? correct++ : wrong++;
      }
      const gradable = cards.filter(c => ['quiz', 'compare', 'order'].includes(c.type)).length;
      const ps = Object.values(s.practice); const best = ps.length ? Math.max(...ps) : null;
      const xp = correct * 10 + ps.reduce((a, v) => a + (v >= G.PASS ? 20 : 5), 0) + (seen.size === gradable && !wrong ? 15 : 0) + missions * MISSION_XP;
      x.xp += xp; if (wrong) { x.hearts = Math.max(0, heartsNow() - wrong); x.heartsAt = Date.now(); }
      const complete = seen.size === gradable && heartsNow() > 0;
      if (seen.size || missions) touch();
      if (complete) x.done[s.lessonId] = { at: Date.now(), correct, total: gradable, best };
      const final = byId[s.lessonId].mod.id === 'saas' && complete && FINAL_ORDER[FINAL_ORDER.length - 1] === s.lessonId;
      x.minutesByDay[dayOf()] = (x.minutesByDay[dayOf()] || 0) + Math.min(seconds || 0, 3600) / 60;
      s.finished = true;
      return ok({ result: { correct, wrong, total: gradable, xp, best, complete, missions, final }, state: state() });
    },
    practice(lessonId, cardIdx, prompt, sid) {
      const card = byId[lessonId]?.cards[cardIdx]; if (!card) return fail(404, 'card');
      if (byId[lessonId].mod.id === 'pro') { const g = G.grade(prompt, card.rubric); const s = db.sessions[sid]; if (s && !s.finished) s.practice[cardIdx] = Math.max(s.practice[cardIdx] ?? 0, g.score); return ok({ ...g, output: g.pass ? card.sampleOutput : card.weakOutput, outputSource: 'demo', gradeSource: 'local', practiceLeft: null }, 1600); }
      const need = paidReason(byId[lessonId]); if (need && !prem()) return fail(402, need, { reason: need });
      if (!prem() && pToday() >= 3) return fail(402, 'practice limit', { reason: 'practice', resetAt: midnight() });
      u().practiceByDay[dayOf()] = pToday() + 1;
      const g = G.grade(prompt, card.rubric);
      const s = db.sessions[sid]; if (s && !s.finished) s.practice[cardIdx] = Math.max(s.practice[cardIdx] ?? 0, g.score);
      return ok({ ...g, output: g.pass ? card.sampleOutput : card.weakOutput, outputSource: 'demo', gradeSource: 'local', practiceLeft: left(pToday(), 3) }, 1600);
    },
    improve(prompt) {
      if (!prem() && iToday() >= 2) return fail(402, 'improve limit', { reason: 'improve', resetAt: midnight() });
      u().improveByDay[dayOf()] = iToday() + 1;
      return ok({ ...G.improve(prompt), source: 'demo', improveLeft: left(iToday(), 2) }, 900);
    },
    settings(o) { const x = u(); if ('reminder' in o) x.reminder = o.reminder; if (o.goal) x.goal = o.goal; if (VARIANT === 'tracks' && ['ai', 'product'].includes(o.track)) x.track = o.track; return ok(state()); },
    buy(plan) { return new Promise(res => setTimeout(() => { const P = PLANS[plan]; if (P.oneOff) { u().pro ||= Date.now(); extend(P.plusDays); } else extend(P.days); save(); res(true); }, 700)); },
    proKit() {
      const x = u(); if (!x.pro) return fail(402, 'pro', { reason: 'pro' });
      const used = x.kitByDay[dayOf()] || 0; if (used >= LIMITS.proKitPerDay) return fail(429, 'kit limit', { reason: 'kit', resetAt: midnight() });
      x.kitByDay = { [dayOf()]: used + 1 };
      return ok({ ok: true, kitLeft: LIMITS.proKitPerDay - used - 1 }, 500);
    },
    friendJoined() { u().refs++; extend(LIMITS.refBonusDays); save(); },
    peekFinal() { peek = true; },
    nextDay() { const x = u(); x.kitByDay = {}; x.ideasByDay = {}; delete x.lessonsByDay[dayOf()]; delete x.practiceByDay[dayOf()]; delete x.improveByDay[dayOf()]; x.hearts = 5; save(); },
    reset() { store.del(KEY); store.del('tolk-sandbox'); location.reload(); },
  };
})();
const api = IN_TG ? RealAPI : DemoAPI;

// ---------- state ----------
let S = null;
const ui = { tab: 'path', pj: { edit: false, form: null, err: null, metric: 'revenue', wk: null, werr: null, hover: null }, ob: null, L: null, sum: null, cert: false, tl: { q: '', cat: '', ru: false, open: null }, sb: { text: store.get('tolk-sandbox') || '', res: null, busy: false } };

// ---------- helpers ----------
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 2800); }
// тост от маскота: слишком частые запросы к ИИ (429 reason rate)
function mascotToast(t, state = 'think') { const el = $('#toast'); el.innerHTML = `<span style="display:inline-flex;align-items:center;gap:8px;text-align:left">${M(state, 32)}<span>${esc(t)}</span></span>`; el.classList.add('show'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 4200); }
const rateToast = (e) => { haptic.warn(); mascotToast(e.message || 'Слишком много запросов к ИИ подряд. Передохни минутку и попробуй снова'); };
const fmtDate = (ms) => new Date(ms).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
function untilText(ts) {
  const m = Math.max(1, Math.ceil((ts - Date.now()) / 60000)), h = Math.floor(m / 60), mm = m % 60;
  return h ? `${h} ч ${mm} мин` : `${mm} мин`;
}
function confetti(n = 120) {
  if (reduced()) return;
  const cv = $('#confetti'), dpr = devicePixelRatio || 1; cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cols = ['#7048E8', '#C9B8FF', '#FFC24B', '#7EE0B5', '#FF9F6E'];
  const ps = Array.from({ length: n }, (_, i) => { const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 7; return { x: innerWidth / 2, y: innerHeight * 0.3, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 5, w: 4 + Math.random() * 6, h: 3 + Math.random() * 4, c: cols[i % cols.length], rot: Math.random() * 6, vr: (Math.random() - .5) * .4 }; });
  const t0 = performance.now();
  (function f(t) {
    x.clearRect(0, 0, innerWidth, innerHeight);
    const life = 1 - (t - t0) / 1800;
    for (const p of ps) { p.vy += 0.26; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.rot += p.vr; x.globalAlpha = Math.max(0, life); x.fillStyle = p.c; x.save(); x.translate(p.x, p.y); x.rotate(p.rot); x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); x.restore(); }
    if (life > 0) requestAnimationFrame(f); else x.clearRect(0, 0, innerWidth, innerHeight);
  })(t0);
}
// «Перепечатывание» ответа ИИ. Разметка: [[клише]] и {{конкретика}}.
const plainOf = (s) => String(s).replace(/\[\[|\]\]|\{\{|\}\}/g, '');
const markOf = (s) => esc(s).replace(/\[\[(.+?)\]\]/g, '<span class="cliche">$1</span>').replace(/\{\{(.+?)\}\}/g, '<span class="spec">$1</span>');
function typeInto(el, marked, done) {
  if (!el) return;
  const text = plainOf(marked), html = markOf(marked), tok = {}; el._tok = tok;
  if (reduced()) { el.innerHTML = html; done?.(); return; }
  let i = 0; const step = Math.max(2, Math.round(text.length / 70));
  el.classList.add('typing');
  (function tick() {
    if (el._tok !== tok) return;
    i = Math.min(text.length, i + step); el.textContent = text.slice(0, i);
    if (i < text.length) setTimeout(tick, 16); else { el.classList.remove('typing'); el.innerHTML = html; done?.(); }
  })();
}
// Метр промпта: кольцо из сегментов (пункты рубрики) и балл в центре.
function meter({ score = 0, segs = [], size = 64, stroke = 7, color = 'var(--mint)', label = '', small = 'балл', id = '' }) {
  const r = (size - stroke) / 2, C = 2 * Math.PI * r, n = Math.max(1, segs.length), gap = n > 1 ? 5 : 0, seg = C / n - gap;
  const arcs = (segs.length ? segs : [score >= 1]).map((on, i) => `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}" stroke-linecap="butt" stroke="${on ? color : 'var(--line-2)'}" stroke-dasharray="${seg} ${C - seg}" stroke-dashoffset="${-(i * (seg + gap)) - gap / 2}"/>`).join('');
  return `<div class="meter" ${id ? `id="${id}"` : ''} role="img" aria-label="${esc(label || `Оценка ${score} из 100`)}" style="width:${size}px;height:${size}px">
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${arcs}</svg>
    <div class="mv" style="font-size:${Math.round(size * .3)}px"><span data-v>${score}</span>${small ? `<small>${small}</small>` : ''}</div></div>`;
}
function countUp(el, from, to, ms = 700) {
  if (!el) return; if (reduced() || from === to) { el.textContent = to; return; }
  const t0 = performance.now();
  const f = (t) => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(from + (to - from) * e); if (k < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}

// ======================================================================
// ONBOARDING — вау-момент «до/после»
// ======================================================================
const OB = {
  base: 'Напиши пост про кофейню',
  adds: [
    { chip: 'Роль', line: 'Ты — SMM-менеджер маленькой кофейни у университета.', top: true },
    { chip: 'Аудитория и цель', line: 'Пост для студентов: нужно, чтобы они заходили за кофе утром до пар.' },
    { chip: 'Формат и ограничения', line: 'Формат: пост в Telegram до 50 слов, один эмодзи, в конце понятный призыв. Без слов «уютный» и «атмосферный».' },
  ],
  outs: [
    { q: 'Общие слова', t: 'Кофейня — это [[уютное место]], где можно выпить [[вкусный кофе]]. У нас вы найдёте [[разнообразные напитки]] и свежую выпечку. Приходите к нам, чтобы [[насладиться атмосферой]] и [[провести время с друзьями]]. Мы всегда рады гостям! #кофе #кофейня' },
    { q: 'Появился голос', t: 'Друзья, доброе утро! Наша кофейня у университета снова ждёт вас. Свежая обжарка, авторские сиропы и выпечка от местной пекарни. Заглядывайте [[в любое время]] — для вас всегда найдётся [[уютный уголок]] и чашка [[ароматного кофе]].' },
    { q: 'Есть адресат и повод', t: 'Пара в 8:30, а глаза ещё закрыты? Забегай к нам перед лекцией: мы в двух минутах от главного корпуса. Капучино навынос готовим за 2 минуты, а по студенческому до 10:00 скидка 15%. Успеешь и проснуться, и не опоздать. Ждём с утра!' },
    { q: 'Можно публиковать', t: '{{Пара в 8:30}}, а глаза ещё закрыты? ☕ До 10:00 {{капучино за 150 ₽}} по студенческому. Готовим {{за 2 минуты}} — успеешь к началу лекции. Мы {{в двух минутах от главного корпуса}}, вход со двора. {{Покажи этот пост на кассе и получи сироп в подарок.}}' },
  ],
};
const OB_THINK = ['Так-так, даю ИИ роль…', 'Объясняю, для кого и зачем…', 'Задаю формат и рамки…'];
const OB_WOW = ['Ого, у ответа появился голос!', 'Видишь? Теперь он про студентов'];
const obLines = (n) => { const a = OB.adds.slice(0, n); return [...a.filter(x => x.top).map(x => x.line), OB.base, ...a.filter(x => !x.top).map(x => x.line)]; };
const obScore = (n) => G.analyze(obLines(n).join('\n')).score;
const GOALS = [
  { k: 'work', t: 'Для работы', s: 'Письма, отчёты, презентации быстрее', i: I.bag },
  { k: 'study', t: 'Для учёбы', s: 'Конспекты, разборы тем, подготовка', i: I.cap },
  { k: 'business', t: 'Для своего дела', s: 'Посты, тексты для клиентов, идеи', i: I.shop },
  { k: 'fun', t: 'Просто интересно', s: 'Разобраться, что умеет ИИ', i: I.spark },
];
function obPromptHtml(n, fresh = -2) {
  const a = OB.adds.slice(0, n);
  const lines = [...a.map((x, i) => [x, i]).filter(([x]) => x.top).map(([x, i]) => [x.line, i]), [OB.base, -1], ...a.map((x, i) => [x, i]).filter(([x]) => !x.top).map(([x, i]) => [x.line, i])];
  return lines.map(([l, i]) => `<span class="ln ${i === fresh ? 'new' : ''}">${esc(l)}</span>`).join('');
}
function renderOnboarding() {
  const o = ui.ob;
  $('#app').className = 'app full';
  if (VARIANT === 'tracks' && !o.flow) return renderObTrack();
  if (o.flow === 'product') return renderObProduct();
  if (o.step === 0) {
    const n = o.n, done = n >= 3, view = done && o.view === 'before' ? 0 : n, out = OB.outs[view];
    $('#app').innerHTML = `<div class="ob"><div class="body">
      <div class="topbar"><span class="wordmark">${BRAND.name}</span><span class="sp"></span><div class="dots" aria-label="Шаг 1 из 3"><i class="on"></i><i></i><i></i></div></div>
      ${demoBar(false)}
      <div class="ob-head"><h1 id="obH">${done ? 'Ты только что прокачал ответ ИИ' : 'Один запрос к ИИ. Посмотри, как его прокачать'}</h1>${meter({ score: obScore(view), segs: OB.adds.map((_, i) => i < view), size: 66, color: 'var(--violet)', id: 'obM', label: 'Сила запроса' })}</div>
      <div id="obTolya" style="margin:0 0 14px">${tolya(done ? 'party' : 'idle', 58, done ? 'Вот это промпт! Учиться этому — 5 минут в день' : 'Привет, я Промптик! Добавь три приёма и смотри на ответ')}</div>
      ${done ? `<div class="seg" role="group" aria-label="Сравнить" style="margin-bottom:10px"><button data-a="ob-view" data-v="before" aria-pressed="${o.view === 'before'}">Было</button><button data-a="ob-view" data-v="after" aria-pressed="${o.view !== 'before'}">Стало</button></div>` : ''}
      <div class="pbox"><div class="cap"><span class="you-ava">${I.you()}</span>Запрос</div><div class="ptext" id="obP">${done && o.view === 'before' ? obPromptHtml(0) : obPromptHtml(n)}</div></div>
      <div class="abox l${view}" id="obA" aria-live="polite"><div class="cap"><span class="ai-ava">${I.ai()}</span>Ответ ИИ<span class="q" id="obQ">${out.q}</span></div><div class="atext" id="obT">${markOf(out.t)}</div></div>
      </div>
      <div class="foot">${done
        ? `<button class="btn primary" data-a="ob-next">Дальше</button>`
        : `<div class="ob-hint muted" style="font-size:13px;margin-bottom:8px">Добавь приём ${n + 1} из 3</div><div class="chips" role="group" aria-label="Приёмы">${OB.adds.map((x, i) => `<button class="chip ${i < n ? 'used' : i === n ? 'next' : ''}" data-a="ob-add" data-v="${i}" ${i !== n ? 'disabled' : ''} aria-pressed="${i < n}">${i < n ? I.check(14) : I.plus(14)}${x.chip}</button>`).join('')}</div>`}
      </div></div>`;
    setBack(VARIANT === 'tracks' ? () => { o.flow = null; renderOnboarding(); } : null);
    return;
  }
  const dots = `<div class="dots" aria-label="Шаг ${o.step + 1} из 3">${[0, 1, 2].map(i => `<i class="${i <= o.step ? 'on' : ''}"></i>`).join('')}</div>`;
  if (o.step === 1) {
    $('#app').innerHTML = `<div class="ob fade-in"><div class="body"><div class="topbar"><span class="wordmark">${BRAND.name}</span><span class="sp"></span>${dots}</div>
      <h1 style="margin-top:22px">Зачем тебе ИИ?</h1><div style="margin-top:12px">${tolya('happy', 52, 'Подберу примеры в уроках под твою задачу')}</div>
      <div class="choices" role="group" aria-label="Цель">${GOALS.map(g => `<button class="choice" data-a="ob-goal" data-v="${g.k}" aria-pressed="${o.goal === g.k}"><span class="ci">${g.i()}</span><span><b>${g.t}</b><span>${g.s}</span></span></button>`).join('')}</div>
    </div></div>`;
  } else {
    const T = [['09:00', 'утром'], ['13:00', 'в обед'], ['19:00', 'вечером'], ['22:00', 'перед сном']];
    $('#app').innerHTML = `<div class="ob fade-in"><div class="body"><div class="topbar"><span class="wordmark">${BRAND.name}</span><span class="sp"></span>${dots}</div>
      <h1 style="margin-top:22px">Когда напомнить об уроке?</h1><div style="margin-top:12px">${tolya('idle', 52, 'Напишу один раз в день, без спама. Обещаю')}</div>
      <div class="times" role="group" aria-label="Время напоминания">${T.map(([t, s]) => `<button class="time" data-a="ob-time" data-v="${t}" aria-pressed="${o.reminder === t}">${t}<small>${s}</small></button>`).join('')}
      <button class="time wide" data-a="ob-time" data-v="" aria-pressed="${o.reminder === null}">Без напоминаний</button></div>
    </div><div class="foot"><button class="btn primary" data-a="ob-finish" ${o.reminder === undefined ? 'disabled' : ''}>Начать первый урок</button></div></div>`;
  }
  setBack(() => { o.step--; renderOnboarding(); });
}
function obAdd(i) {
  const o = ui.ob; if (i !== o.n || o.busy) return;
  o.n++; o.busy = true; haptic.mid();
  const n = o.n, out = OB.outs[n];
  $('#obP').innerHTML = obPromptHtml(n, i);
  const m = $('#obM'); m.outerHTML = meter({ score: obScore(n - 1), segs: OB.adds.map((_, k) => k < n), size: 66, color: 'var(--violet)', id: 'obM', label: 'Сила запроса' });
  countUp($('#obM [data-v]'), obScore(n - 1), obScore(n));
  const chips = document.querySelectorAll('[data-a="ob-add"]');
  chips.forEach((c, k) => { c.className = `chip ${k < n ? 'used' : k === n ? 'next' : ''}`; c.disabled = true; c.setAttribute('aria-pressed', k < n); c.innerHTML = `${k < n ? I.check(14) : I.plus(14)}${OB.adds[k].chip}`; });
  const hint = $('.ob-hint'); if (hint) hint.textContent = 'ИИ переписывает ответ…';
  const tb = $('#obTolya'); if (tb) tb.innerHTML = tolya('think', 58, OB_THINK[i]);
  const A = $('#obA'); A.className = `abox l${n}`; $('#obQ').textContent = out.q;
  typeInto($('#obT'), out.t, () => {
    o.busy = false;
    if (n >= 3) { haptic.ok(); confetti(90); o.view = 'after'; renderOnboarding(); return; }
    chips.forEach((c, k) => { c.disabled = k !== n; });
    if (tb) tb.innerHTML = tolya('wow', 58, OB_WOW[n - 1]);
    if (hint) hint.textContent = `Добавь приём ${n + 1} из 3`;
  });
}
async function finishOnboarding() {
  const o = ui.ob; const btn = $('[data-a="ob-finish"]'); if (btn) btn.disabled = true;
  try { S = await api.onboard({ goal: o.goal || 'work', reminder: o.reminder || null, ...(VARIANT === 'tracks' ? { track: 'ai' } : {}) }); } catch { toast('Не сохранилось. Проверь интернет'); if (btn) btn.disabled = false; return; }
  ui.ob = null; ui.tab = 'path'; haptic.ok();
  const first = nextLesson(); if (first) return startLesson(first.id);
  render();
}

// ======================================================================
// HOME: путь уроков
// ======================================================================
const doneCount = () => CORE.filter(l => S.done?.[l.id]).length;
function nextLesson() { if (isProduct()) return nextStage(); return LESSONS.find(l => !S.done?.[l.id] && (l.mod.id !== 'pro' || S.pro)) || null; }
const finalReady = () => finalReadyOf(S.done);
const lessonState = (l) => {
  if (S.done?.[l.id]) return 'done';
  if (l.stage) { // этапы: idea бесплатно, остальные — Плюс; по порядку
    if (paidReason(l) && !S.premium) return 'stage';
    const ns = nextStage(); return ns && ns.id === l.id ? 'cur' : 'lock';
  }
  if (VARIANT === 'saas' && l.mod.id !== 'pro' && l.mod.id !== 'saas') { // навыки — справочник: модуль в любом порядке
    if (l.mi >= LIMITS.freeModules && !S.premium) return 'plus';
    const first = l.mod.lessons.find(x => !S.done?.[x.id]); return first && first.id === l.id ? 'cur' : 'lock';
  }
  if (l.mod.id === 'pro') {
    if (!S.pro) return 'pro';
    const p = PRO_ORDER.indexOf(l.id);
    return p === 0 || S.done?.[PRO_ORDER[p - 1]] ? 'cur' : 'lock';
  }
  if (l.mod.id === 'saas') {
    if (!S.premium) return 'plus';
    const f = FINAL_ORDER.indexOf(l.id);
    return (f === 0 ? finalReady() : !!S.done?.[FINAL_ORDER[f - 1]]) ? 'cur' : 'lock';
  }
  const nl = nextLesson();
  if (l.mi >= LIMITS.freeModules && !S.premium) return 'plus';
  return nl && nl.id === l.id ? 'cur' : 'lock';
};
function demoBar(withDay = true) {
  if (IN_TG) return '';
  return `<div class="demo-bar"><span><b>Демо</b>, ответы ИИ заготовлены</span>${withDay && S ? '<button data-a="demo-day">Новый день</button>' : ''}</div>`;
}
function topbar() {
  return `<div class="topbar">
    <span class="wordmark">${BRAND.name}</span><span class="sp"></span>
    <span class="pill ${S.streak ? '' : 'off'}" style="${S.streak ? 'color:var(--sun)' : ''}" aria-label="Серия ${S.streak} ${plural(S.streak, ['день', 'дня', 'дней'])}">${I.streak(18)}<span style="color:var(--ink)">${S.streak}</span></span>
    <span class="pill" style="color:var(--coral)" aria-label="Жизни: ${S.hearts} из 5">${I.heart(17)}<span style="color:var(--ink)">${S.hearts}</span></span>
    ${S.pro ? `<span class="pill pro" aria-label="${esc(PLANS.pro.title)}">Pro</span>` : S.premium ? `<span class="pill plus">Plus</span>` : `<button class="pill plus" data-a="paywall" data-v="plus">Plus</button>`}
  </div>${demoBar()}`;
}
function todayCard() {
  const l = nextLesson();
  const deco = `<svg class="deco" width="150" height="150" viewBox="0 0 150 150" aria-hidden="true"><circle cx="75" cy="75" r="60" fill="none" stroke="#fff" stroke-width="14" stroke-dasharray="70 24"/></svg>`;
  if (!l && isProduct()) return `<section class="today">${deco}<div style="margin-bottom:6px">${M('party', 64)}</div><div class="k">Все уроки пути пройдены</div><h2>Дальше — живые цифры</h2><p>Вноси заявки, платящих и выручку каждую неделю. Решение «расти или менять» принимай по ним.</p><button class="btn primary" data-a="tab" data-v="product">Открыть «Мой продукт»</button></section>`;
  if (!l) return `<section class="today">${deco}<div style="margin-bottom:6px">${M('party', 64)}</div><div class="k">Все уроки пройдены</div><h2>${S.finalDone ? 'Мастер промптов' : 'Новые модули скоро'}</h2><p>${S.finalDone ? 'Сертификат ждёт в профиле. А песочница — для запросов, которые ты пишешь каждый день.' : 'Пока загляни в песочницу: улучши запрос, который пишешь каждый день.'}</p>${S.finalDone ? '<button class="btn primary" data-a="cert">Мой сертификат</button>' : '<button class="btn primary" data-a="tab" data-v="sandbox">Открыть песочницу</button>'}</section>`;
  const st = lessonState(l), canFree = S.premium || l.mod.id === 'pro' || S.lessonsLeft > 0 || (S.lessonsTodayIds || []).includes(l.id);
  const lim = S.premium || l.mod.id === 'pro' ? '' : `<div class="limits"><span>Уроков: <b>${S.lessonsLeft} из ${LIMITS.freeLessonsPerDay}</b></span><span>Проверок промпта: <b>${S.practiceLeft} из ${LIMITS.freePracticePerDay}</b></span></div>`;
  const pos = l.mod.lessons.findIndex(x => x.id === l.id) + 1;
  const head = `<div class="k">${l.stage ? `Этап ${l.mod.si + 1}, урок ${pos} из ${l.mod.lessons.length}` : `Урок ${pos} из ${l.mod.lessons.length}`}: ${esc(l.mod.title)}</div><h2>${esc(l.title)}</h2><p>${l.minutes} ${plural(l.minutes, ['минута', 'минуты', 'минут'])}, ${cardN(l)} ${plural(cardN(l), ['карточка', 'карточки', 'карточек'])}${l.hasPractice || l.cards.some(c => c.type === 'practice') ? ', в конце практика' : ''}</p>`;
  if (st === 'stage') return `<section class="today">${deco}${head}<button class="btn primary" data-a="paywall" data-v="stage">Открыть этап с ${BRAND.plus}</button>${lim}</section>`;
  if (st === 'plus') return `<section class="today">${deco}${head}<button class="btn primary" data-a="paywall" data-v="${l.mod.id === 'saas' ? 'final' : 'module'}">${l.mod.id === 'saas' ? `Открыть финал с ${BRAND.plus}` : `Открыть модуль с ${BRAND.plus}`}</button>${lim}</section>`;
  return `<section class="today">${deco}${head}${canFree
    ? `<button class="btn primary" data-a="lesson" data-v="${l.id}">${I.play()}Начать урок</button>`
    : `<button class="btn line" data-a="paywall" data-v="lesson">Продолжить с Плюсом</button><p style="margin:10px 0 0;text-align:center">Бесплатно — завтра, когда обновится лимит</p>`}${lim}</section>`;
}
const TIPS = [
  ['idle', 'Один приём в день — и ответы ИИ станут точнее'],
  ['happy', 'Пять минут — и ты на шаг ближе к мастерству'],
  ['think', 'Совет: попроси ИИ задать уточняющие вопросы'],
  ['happy', 'Роль, контекст, формат — запомнил формулу?'],
  ['wow', 'Попробуй песочницу на рабочем запросе'],
  ['idle', 'Я соскучился! Продолжим?'],
];
function dayTip() {
  if (!nextLesson()) return tolya('party', 48, 'Все уроки пройдены! Я тобой горжусь');
  if (S.doneToday) return tolya('party', 48, `Урок на сегодня есть! Серия ${S.streak} ${plural(S.streak, ['день', 'дня', 'дней'])}`);
  const t = TIPS[Math.floor(Date.parse(dayOf()) / 864e5) % TIPS.length];
  return tolya(t[0], 48, t[1]);
}
function renderPath() {
  if (isProduct()) return renderStages();
  const mods = MODS.map(m => {
    const done = m.lessons.filter(l => S.done?.[l.id]).length;
    const head = `<div class="mod-h"><span class="mod-e" aria-hidden="true">${esc(m.emoji || '')}</span><div><h3>${esc(m.title)}</h3><p>${esc(m.desc || '')}</p></div>${m.lessons.length ? `<span class="cnt">${done} из ${m.lessons.length}</span>` : ''}</div>`;
    if (m.id === 'saas') return renderFinal(m);
    if (m.id === 'pro') return renderProMod(m);
    if (!m.lessons.length) return `<section class="mod soon" aria-label="${esc(m.title)}, скоро">${head}<div class="soon-note">${I.lock(14)}Уроки модуля готовятся</div></section>`;
    const rows = m.lessons.map((l0) => {
      const l = byId[l0.id], s = lessonState(l);
      const sub = s === 'done' ? `Пройден${S.done[l.id].best != null ? `, промпт на ${S.done[l.id].best}` : ''}` : `${l.minutes} мин`;
      const act = s === 'plus' ? 'data-a="paywall" data-v="module"' : s === 'lock' ? 'data-a="locked"' : `data-a="lesson" data-v="${l.id}"`;
      return `<button class="lrow ${s === 'plus' ? 'lock' : s}" ${act} aria-label="${esc(l.title)}${s === 'done' ? ', пройден' : s === 'cur' ? ', следующий урок' : s === 'plus' ? `, доступен с ${BRAND.plus}` : ', закрыт'}">
        <span class="nd">${s === 'done' ? I.check(14) : s === 'cur' ? I.play(12) : I.lock(12)}</span>
        <span><b>${esc(l.title)}</b><small>${sub}</small></span>
        ${s === 'plus' ? '<span class="tag-plus">Plus</span>' : s === 'lock' ? '' : `<span class="go">${I.chev()}</span>`}</button>`;
    }).join('');
    return `<section class="mod" aria-label="${esc(m.title)}">${head}<div class="rail">${rows}</div></section>`;
  }).join('');
  return `${topbar()}<div class="daytip">${dayTip()}</div>${todayCard()}${mods}`;
}
// Финал пути: вершина. Тёмный блок с горой и флагом, условия открытия, уроки финала.
const SUMMIT = `<svg class="summit" viewBox="0 0 340 96" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
  <path d="M0 96L64 50l30 20 52-46 40 34 34-22 52 34 68 26z" fill="#4A3699"/>
  <path d="M40 96l92-74 28 22 22-14 86 66z" fill="#6A4FD8"/>
  <path d="M132 22l-20 16 10 2 10-8 8 8 10-4z" fill="#EFEAFF"/>
  <path d="M132 22V2" stroke="#EFEAFF" stroke-width="2.4" stroke-linecap="round"/><path d="M132 3h20l-5 6 5 6h-20z" fill="#FFC24B"/>
  <circle cx="44" cy="22" r="2" fill="#C9B8FF"/><circle cx="262" cy="14" r="2.4" fill="#FFC24B"/><circle cx="300" cy="40" r="1.6" fill="#C9B8FF"/><circle cx="208" cy="8" r="1.4" fill="#fff"/><circle cx="18" cy="56" r="1.4" fill="#fff"/>
</svg>`;
function renderFinal(m) {
  const ready = finalReady(), done = m.lessons.filter(l => S.done?.[l.id]).length;
  const reqs = PRE_MODS.map(pm => { const ok = pm.lessons.some(l => S.done?.[l.id]); return `<li class="${ok ? 'ok' : ''}"><span class="mk" aria-hidden="true">${ok ? I.check(11) : ''}</span><span class="sr">${ok ? 'Выполнено: ' : 'Не выполнено: '}</span>${esc(pm.title)}</li>`; }).join('');
  const rows = m.lessons.map(l0 => {
    const l = byId[l0.id], s = lessonState(l);
    const act = s === 'plus' ? 'data-a="paywall" data-v="final"' : s === 'lock' ? `data-a="final-locked" data-v="${l.id}"` : `data-a="lesson" data-v="${l.id}"`;
    return `<button class="frow ${s}" ${act} aria-label="${esc(l.title)}${s === 'done' ? ', пройден' : s === 'cur' ? ', открыт' : s === 'plus' ? `, доступен с ${BRAND.plus}` : ', закрыт'}"><span class="nd">${s === 'done' ? I.check(14) : s === 'cur' ? I.play(12) : I.lock(12)}</span><span><b>${esc(l.title)}</b><small>${s === 'done' ? 'Пройден' : `${l.minutes} мин`}</small></span>${s === 'cur' ? `<span class="go">${I.chev()}</span>` : ''}</button>`;
  }).join('');
  const need = !ready && !S.finalDone ? `<div class="freq"><p>Откроется, когда пройдёшь хотя бы один урок в каждом модуле</p><ul>${reqs}</ul></div>` : '';
  const cta = S.finalDone ? `<button class="btn sun" data-a="cert">${I.flag()}Мой сертификат</button>`
    : !S.premium ? `<button class="btn sun" data-a="paywall" data-v="final">Открыть финал с ${BRAND.plus}</button>` : '';
  const peek = S.demo && !S.finalDone && (!S.premium || !ready) ? `<button class="btn text final-peek" data-a="final-peek">Открыть финал в демо</button>` : '';
  return `<section class="final" aria-label="Финал: ${esc(m.title)}">${SUMMIT}
    <div class="fin-in"><div class="fin-k"><span class="fin-badge">${I.flag(14)}Финал</span>${m.lessons.length ? `<span class="cnt">${done} из ${m.lessons.length}</span>` : ''}</div>
    <h2>${esc(m.title)}</h2><p class="fin-d">${esc(m.desc || '')}</p>
    ${need}${m.lessons.length ? `<div class="frows">${rows}</div>` : '<p class="fin-d">Уроки финала готовятся</p>'}
    ${cta || peek ? `<div class="stack" style="margin-top:14px">${cta}${peek}</div>` : ''}</div></section>`;
}

// Модуль «Запуск по шагам» (Promptik Pro): тёмный «верстак» в точку, мятный бейдж. Без Про — витрина с замками.
function renderProMod(m) {
  const done = m.lessons.filter(l => S.done?.[l.id]).length;
  const rows = m.lessons.map(l0 => {
    const l = byId[l0.id], s = lessonState(l);
    const act = s === 'pro' ? 'data-a="pro"' : s === 'lock' ? 'data-a="locked"' : `data-a="lesson" data-v="${l.id}"`;
    return `<button class="frow ${s === 'pro' ? 'lock' : s}" ${act} aria-label="${esc(l.title)}${s === 'done' ? ', пройден' : s === 'cur' ? ', открыт' : s === 'pro' ? `, доступен с ${esc(PLANS.pro.title)}` : ', закрыт'}"><span class="nd">${s === 'done' ? I.check(14) : s === 'cur' ? I.play(12) : I.lock(12)}</span><span><b>${esc(l.title)}</b><small>${s === 'done' ? 'Пройден' : `${l.minutes} мин, миссия`}</small></span>${s === 'cur' ? `<span class="go">${I.chev()}</span>` : ''}</button>`;
  }).join('');
  return `<section class="promod bench" aria-label="${esc(PLANS.pro.title)}: ${esc(m.title)}">
    <div class="fin-k"><span class="pro-badge">Pro</span>${S.pro ? `<span class="cnt">${done} из ${m.lessons.length}</span>` : `<span class="cnt">${I.star(14)}${PLANS.pro.stars} разово</span>`}</div>
    <h2>${esc(m.title)}</h2><p class="fin-d">${S.pro ? 'Шаблон TMA Starter у тебя в чате с ботом. Иди по урокам — к концу будет свой запущенный продукт.' : 'Готовый шаблон мини-приложения с оплатой звёздами и 4 урока, как запустить его за вечер.'}</p>
    <div class="frows">${rows}</div>
    ${S.pro ? '' : `<div class="stack" style="margin-top:14px"><button class="btn ok" data-a="pro">Что входит в ${esc(PLANS.pro.title)}</button></div>`}
  </section>`;
}
// Дерево архива — как в уроке pro-1. [имя, глубина, пояснение]
const PRO_TREE = [
  ['tma-starter/', 0, ''],
  ['server/', 1, ''],
  ['config.js', 2, 'бренд, тарифы, лимиты, тексты'],
  ['server.js', 2, 'вход, звёзды, рефералка, напоминания, /stats /refund'],
  ['public/', 1, 'онбординг, «Мои заметки», пейволл, профиль'],
  ['deploy/', 1, 'деплой, Caddy, systemd, бэкапы'],
  ['AI-PROMPTS.md', 1, 'промпты для доработки'],
  ['CHECKLIST.md', 1, 'чек-лист запуска'],
  ['LICENSE.md', 1, 'свои проекты — да, перепродажа — нет'],
];
function proTree() {
  const last = (i) => { const d = PRO_TREE[i][1]; for (let k = i + 1; k < PRO_TREE.length; k++) { if (PRO_TREE[k][1] < d) return true; if (PRO_TREE[k][1] === d) return false; } return true; };
  const pre = (i) => { const d = PRO_TREE[i][1]; if (!d) return ''; let s = ''; for (let lv = 1; lv < d; lv++) { let j = i; while (PRO_TREE[j][1] > lv) j--; s += last(j) ? '   ' : '│  '; } return s + (last(i) ? '└─ ' : '├─ '); };
  return `<figure class="ptree" aria-label="Что в архиве tma-starter.zip"><figcaption>${I.box(16)}tma-starter.zip</figcaption><ul>${PRO_TREE.map(([n, d, t], i) => `<li style="--i:${i}"><code><span class="tg" aria-hidden="true">${pre(i)}</span><span class="${n.endsWith('/') ? 'dir' : ''}">${esc(n)}</span></code>${t ? `<span class="tn">${esc(t)}</span>` : ''}</li>`).join('')}</ul></figure>`;
}
const PRO_INC = [
  [I.box, 'Шаблон «TMA Starter»', 'Мини-приложение с входом через Telegram, оплатой звёздами, рефералкой и админ-командами. Бот пришлёт архив в чат.'],
  [I.rocket, 'Модуль «Запуск по шагам»', '4 урока с миссиями: бот и сервер, первые звёзды, своя фича вместо примера.'],
  [I.star, `3 месяца ${BRAND.plus}`, 'Все модули, уроки и практика без лимита на 90 дней.'],
];
function showPro() {
  const own = S.pro;
  openSheet(`<div class="pro-sh">
    <div class="pro-hi">${tolya(own ? 'party' : 'wow', 60, own ? 'Шаблон твой! Запускаемся по шагам' : 'Тут целое мини-приложение. Осталось сделать его своим')}</div>
    <h2>${esc(PLANS.pro.title)}</h2>
    <p class="lead">Для тех, кто хочет запустить мини-приложение с оплатой за вечер.</p>
    <ul class="pro-inc">${PRO_INC.map(([ic, t, d]) => `<li><span class="pi">${ic(20)}</span><span><b>${t}</b><span>${d}</span></span></li>`).join('')}</ul>
    ${proTree()}
    <p class="pro-honest"><b>Код не пишет продукт за тебя:</b> шаблон экономит недели, идею и продажи делаешь ты.</p>
    ${own ? `<div class="stack"><button class="btn ok" data-a="pro-go">Открыть «Запуск по шагам»</button><div>${kitBtn()}${kitNote()}</div><button class="btn text" style="width:100%" data-a="close">Закрыть</button></div>`
      : `<div class="pro-price"><span class="pp">${I.star(26)}${PLANS.pro.stars}</span><span>один платёж, шаблон и модуль остаются у тебя</span></div>
    <div class="stack"><button class="btn ok" data-a="buy-pro">${I.star()}Купить за ${PLANS.pro.stars}</button><button class="btn text" style="width:100%" data-a="close">Не сейчас</button></div>
    <p class="trust">Без автосписаний: это разовая покупка${S.demo ? '. В демо оплата имитируется' : ''}</p>`}
  </div>`, null, PLANS.pro.title);
}
const kitBtn = () => `<button class="btn line" data-a="pro-kit" ${S.kitLeft > 0 ? '' : 'disabled'}>${I.box(18)}Прислать шаблон ещё раз</button>`;
const kitNote = () => `<p class="left-note" id="kitNote">${S.kitLeft > 0 ? `Бот пришлёт архив в чат. Сегодня можно ещё ${S.kitLeft} ${plural(S.kitLeft, ['раз', 'раза', 'раз'])}` : 'На сегодня всё: завтра можно снова'}</p>`;
async function buyPro() {
  const btn = $('.sheet [data-a="buy-pro"]'); if (btn) btn.disabled = true;
  try {
    const paid = await api.buy('pro');
    if (!paid) { if (btn) btn.disabled = false; return; }
    if (IN_TG) await new Promise(r => setTimeout(r, 1500)); // ждём webhook: Про, Плюс и отправка архива
    S = await api.auth();
    closeSheet(); haptic.ok(); confetti(160);
    if (!ui.L) { ui.cert = false; ui.sum = null; ui.tab = 'path'; }
    render();
    toast(S.demo ? 'Шаблон отправлен в чат с ботом' : `${PLANS.pro.title} твой: шаблон придёт в чат с ботом`);
    if (!ui.L) setTimeout(() => $('.promod')?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }), 150);
  } catch (e) {
    if (e.code === 409) { S = await api.auth().catch(() => S); closeSheet(); render(); return toast(`${PLANS.pro.title} уже у тебя`); }
    toast('Оплата не прошла. Попробуй ещё раз'); if (btn) btn.disabled = false;
  }
}
async function resendKit(el) {
  if (el) el.disabled = true; haptic.tap();
  try {
    const r = await api.proKit(); S.kitLeft = r.kitLeft; haptic.ok(); toast('Шаблон отправлен в чат с ботом');
  } catch (e) {
    if (e.code === 429) { S.kitLeft = 0; toast('Сегодня уже три раза. Завтра пришлю снова'); }
    else if (e.code === 402) { S.pro = false; return showPro(); }
    else if (e.code === 503) toast('Бот пришлёт шаблон чуть позже и напишет в чат');
    else toast('Не получилось. Проверь интернет');
  }
  if (sheetOpen()) { const b = $('.sheet [data-a="pro-kit"]'); if (b) b.disabled = !(S.kitLeft > 0); const n = $('.sheet #kitNote'); if (n) n.outerHTML = kitNote(); }
  else if (!ui.L && !ui.ob) render();
}
function goPro() { closeSheet(true); ui.cert = false; ui.sum = null; ui.L = null; ui.tab = 'path'; render(); setTimeout(() => $('.promod')?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }), 60); }
// Оффер после сертификата: «хочешь запустить свой продукт?»
function proOffer() {
  if (!PRO_MOD) return '';
  return `<section class="pro-offer bench" aria-label="${esc(PLANS.pro.title)}"><div class="fin-k"><span class="pro-badge">Pro</span></div>
    <h3>${S.pro ? 'Запуск по шагам открыт' : 'Хочешь запустить свой продукт?'}</h3>
    <p>${S.pro ? 'Шаблон в чате с ботом. Четыре урока — и у тебя мини-приложение с оплатой.' : 'Готовый шаблон + запуск по шагам. Мини-приложение с оплатой звёздами за вечер.'}</p>
    <button class="btn ok" data-a="${S.pro ? 'pro-go' : 'pro'}">${S.pro ? 'К урокам' : `Посмотреть ${esc(PLANS.pro.title)}`}</button></section>`;
}

// ======================================================================
// TOOLS: каталог сервисов
// ======================================================================
const ACCESS = { ru: ['Работает в России', 'Открывается из России, оплата российской картой, если сервис платный.'], vpn: ['Нужен VPN и зарубежная карта', 'Официально в России не работает, оплата только зарубежной картой.'], mixed: ['Зависит от тарифа', 'Базовые функции доступны из России, часть тарифов или оплата — с ограничениями.'] };
const abadge = (a) => ACCESS[a] ? `<span class="abadge ${a}">${a === 'ru' ? I.check(12) : ''}${ACCESS[a][0]}</span>` : '';
const LOGO = [['#7048E8', '#fff'], ['#12875F', '#fff'], ['#FF9F6E', '#3D1A05'], ['#F5A524', '#3D2A00'], ['#E0465E', '#fff'], ['#2B1D5E', '#fff']];
const logo = (name, cls = '') => { const n = String(name || '?'); let h = 0; for (const ch of n) h = (h * 31 + ch.codePointAt(0)) >>> 0; const [bg, fg] = LOGO[h % LOGO.length]; return `<span class="tlogo ${cls}" style="background:${bg};color:${fg}" aria-hidden="true">${esc(n.trim()[0]?.toUpperCase() || '?')}</span>`; };
const hostOf = (u) => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return ''; } };
const extLink = (url, label, cls = 'btn line') => `<a class="${cls}" href="${esc(safeUrl(url))}" target="_blank" rel="noopener" data-a="ext">${label}${I.ext()}</a>`;
const norm = (x) => String(x || '').toLowerCase().replace(/ё/g, 'е');
const stem = (w) => w.length > 4 ? w.slice(0, w.length - 2) : w;
const STOP = new Set(['для', 'что', 'как', 'мне', 'мой', 'моя', 'мое', 'мои', 'нужно', 'надо', 'хочу', 'сделать', 'сделай', 'чтобы', 'это', 'или', 'про', 'под', 'без', 'мою', 'свой', 'свою', 'нейросеть', 'помощью']);
// Поиск по задаче: сначала сервисы, где есть все слова; если таких нет — где есть хоть одно, по числу совпадений.
function toolsFiltered() {
  const t = ui.tl, words = norm(t.q).split(/[^a-zа-я0-9]+/i).filter(w => w.length > 1 && !STOP.has(w)).map(stem);
  const base = TOOLS.filter(x => (!t.cat || x.category === t.cat) && (!t.ru || x.access === 'ru'));
  if (!words.length) return base;
  // Намерение: слова задачи → категория. Категория весит больше случайного совпадения в описании.
  const intent = new Set();
  for (const w of words) for (const [cat, roots] of Object.entries(INTENT)) if (roots.some(r => w.startsWith(r) || (w.length >= 4 && r.startsWith(w)))) intent.add(cat);
  const scored = base.map(x => {
    const cat = TOOL_CATS.find(c => c.id === x.category);
    const hay = norm([x.name, x.does, x.price, ...(x.tags || []), cat?.title].join(' '));
    const hits = words.filter(w => hay.includes(w)).length;
    const tagCat = (x.tags || []).some(tg => [...intent].some(c => INTENT[c].some(r => norm(tg).startsWith(r))));
    const inCat = intent.size ? (intent.has(x.category) ? 1 : tagCat ? 0.8 : 0) : 0;
    return [x, hits || inCat ? hits + inCat * 3 + (x.access === 'ru' ? 1.5 : 0) : 0, inCat];
  });
  const pool = intent.size ? scored.filter(([, , c]) => c) : scored.filter(([, s]) => s > 0);
  const list = pool.length ? pool : scored.filter(([, s]) => s > 0);
  return list.sort((a, b) => b[1] - a[1]).map(([x]) => x);
}
const INTENT = {
  image: ['картин', 'рисун', 'изображ', 'фото', 'обложк', 'логотип', 'дизайн', 'баннер', 'иллюстр', 'аватар', 'постер', 'открытк'],
  slides: ['презентац', 'слайд', 'доклад', 'питч'],
  video: ['видео', 'ролик', 'клип', 'анимац', 'сторис', 'рилс', 'монтаж'],
  voice: ['голос', 'озвуч', 'музык', 'песн', 'подкаст', 'диктор', 'джингл'],
  transcribe: ['расшифр', 'транскри', 'встреч', 'созвон', 'протокол', 'конспект', 'запис', 'интервью'],
  docs: ['документ', 'pdf', 'таблиц', 'файл', 'договор', 'отчет', 'саммари', 'excel', 'книг'],
  search: ['поиск', 'найти', 'найд', 'источник', 'ресерч', 'исследов', 'ссылк', 'факт', 'новост'],
  sites: ['сайт', 'лендинг', 'страниц', 'приложен', 'магазин', 'визитк'],
  code: ['код', 'программ', 'скрипт', 'разработ', 'верст'],
  auto: ['автомат', 'агент', 'интеграц', 'рассылк', 'crm', 'бот'],
  text: ['текст', 'пост', 'письм', 'стать', 'рерайт', 'перевод', 'резюме', 'сообщен', 'ответ', 'сценар', 'заголов'],
};
function toolList() {
  const list = toolsFiltered(), t = ui.tl;
  if (!list.length) return `<div class="empty tl-empty">${M('think', 88)}<h3>Ничего не нашлось</h3><p>${t.ru ? 'Среди сервисов, которые работают в России, такого нет. Сними фильтр или опиши задачу иначе.' : 'Опиши задачу другими словами: «картинка», «письмо», «код».'}</p><button class="btn line small" data-a="tl-reset">Сбросить фильтры</button></div>`;
  return `<p class="tl-count" aria-live="polite">${list.length} ${plural(list.length, ['сервис', 'сервиса', 'сервисов'])}</p>` + list.map(x => {
    const open = t.open === x.id;
    return `<article class="tcard ${open ? 'open' : ''}">
      <div class="trow">${logo(x.name)}
        <button class="tmain" data-a="tl-open" data-v="${esc(x.id)}" aria-expanded="${open}" aria-controls="td-${esc(x.id)}"><b>${esc(x.name)}<span class="tchev" aria-hidden="true">${I.chev(16)}</span></b><span class="tdoes">${esc(x.does)}</span></button></div>
      <div class="tfoot">${abadge(x.access)}${extLink(x.url, 'Открыть', 'topen')}</div>
      ${open ? `<div class="tdet" id="td-${esc(x.id)}"><dl><div><dt>Цена</dt><dd>${esc(x.price)}</dd></div><div><dt>Доступ</dt><dd>${esc(ACCESS[x.access]?.[1] || '')}</dd></div><div><dt>Сайт</dt><dd>${esc(hostOf(x.url))}</dd></div></dl>${x.tags?.length ? `<div class="ttags">${x.tags.map(g => `<span>${esc(g)}</span>`).join('')}</div>` : ''}</div>` : ''}
    </article>`;
  }).join('');
}
function renderTools() {
  const t = ui.tl, cats = TOOL_CATS.filter(c => TOOLS.some(x => x.category === c.id));
  return `${topbar()}
    <h1 class="page-h">Инструменты</h1>
    <p class="page-p">Сервисы с ИИ под задачу. Каталог бесплатный, без лимитов.</p>
    <div class="tsearch">${I.search()}<label class="sr" for="tlQ">Поиск по задаче</label><input id="tlQ" type="search" enterkeyhint="search" placeholder="Задача: картинка, письмо, код" value="${esc(t.q)}" autocomplete="off"></div>
    <div class="tpls tcats" role="group" aria-label="Категории"><button class="chip small" data-a="tl-cat" data-v="" aria-pressed="${!t.cat}">Все</button>${cats.map(c => `<button class="chip small" data-a="tl-cat" data-v="${esc(c.id)}" aria-pressed="${t.cat === c.id}"><span aria-hidden="true">${esc(c.emoji)}</span>${esc(c.title)}</button>`).join('')}</div>
    <button class="tswitch" role="switch" aria-checked="${!!t.ru}" data-a="tl-ru"><span class="knob" aria-hidden="true"></span>Только доступные в России</button>
    <div id="tlList">${toolList()}</div>`;
}

// ======================================================================
// SANDBOX
// ======================================================================
const TPLS = [
  ['Письмо начальнику', 'Напиши письмо начальнику с просьбой перенести дедлайн'],
  ['Пост для соцсетей', 'Напиши пост про наш новый продукт'],
  ['Конспект лекции', 'Сделай конспект лекции'],
  ['Резюме встречи', 'Сделай резюме встречи'],
  ['Поздравление', 'Напиши поздравление коллеге с днём рождения'],
];
function anlHtml(text) {
  const a = G.analyze(text);
  return `${meter({ score: a.score, segs: a.items.map(x => x.pass), size: 58, stroke: 6, label: `Сила промпта ${a.score} из 100` })}
    <div class="chips" aria-label="Что есть в промпте">${a.items.map(x => `<span class="chip ${x.pass ? 'on' : ''}" title="${esc(x.pass ? x.text : x.tip)}">${x.pass ? I.check(12) : ''}${x.label}</span>`).join('')}</div>`;
}
const phHtml = (s) => esc(s).replace(/\[([^\]\n]{1,80})\]/g, '<span class="ph">[$1]</span>');
function sbTip(text) {
  if (!text.trim()) return '';
  const miss = G.analyze(text).items.find(x => !x.pass);
  return miss ? tolya('think', 40, miss.tip) : tolya('happy', 40, 'Сильный промпт! Можно отправлять ИИ');
}
function renderSandbox() {
  const sb = ui.sb, r = sb.res;
  const lim = S.premium ? 'Без лимита с Плюсом' : `Улучшений сегодня: ${S.improveLeft} из ${LIMITS.freeImprovePerDay}`;
  return `${topbar()}
    <h1 class="page-h">Песочница</h1>
    ${sb.text.trim() ? '<p class="page-p">Пиши свободно: подсвечу, чего не хватает, и перепишу по правилам.</p>' : `<div class="empty">${M('idle', 96)}<h3>Принеси свой запрос</h3><p>Вставь то, что пишешь ИИ на работе или учёбе. Я подскажу, чего в нём не хватает.</p></div>`}
    <div class="tpls" role="group" aria-label="Примеры">${TPLS.map(([t], i) => `<button class="chip small" data-a="tpl" data-v="${i}">${t}</button>`).join('')}</div>
    <div class="editor"><label class="sr" for="sbText">Твой промпт</label><textarea id="sbText" placeholder="Например: напиши пост про кофейню" maxlength="2000">${esc(sb.text)}</textarea><span class="cnt" id="sbCnt">${sb.text.length}</span></div>
    <div class="anl" id="sbAnl">${anlHtml(sb.text)}</div><div class="sbtip" id="sbTip">${sbTip(sb.text)}</div>
    <button class="btn primary" data-a="improve" ${sb.text.trim().length < 3 || sb.busy ? 'disabled' : ''}>${sb.busy ? 'Переписываем…' : `${I.wand()}Улучшить промпт`}</button>
    <p class="left-note">${lim}</p>
    ${r ? `<section class="impr" aria-label="Улучшенный промпт"><div style="margin-bottom:12px">${tolya('wow', 48, 'Вот так лучше! Заполни [скобки] — и вперёд')}</div>
      <div class="ba">${meter({ score: r.before, segs: [], size: 44, stroke: 5, color: 'var(--dust)', small: '' })}<span>было</span>${I.chev()}${meter({ score: r.after, segs: [], size: 44, stroke: 5, small: '' })}<span>стало</span></div>
      ${r.added?.length ? `<div class="added">${r.added.map(a => `<span>+ ${esc(a)}</span>`).join('')}</div>` : '<div style="height:10px"></div>'}
      <div class="pbox"><div class="cap"><span class="you-ava">${I.wand(14)}</span>Улучшенный промпт</div><div class="ptext" id="sbOut">${phHtml(r.prompt)}</div></div>
      ${/\[[^\]]+\]/.test(r.prompt) ? '<p class="src">В [квадратных скобках] — места для твоих деталей. Чем точнее заполнишь, тем лучше ответ.</p>' : '<div style="height:12px"></div>'}
      <div class="row"><button class="btn line small" style="flex:1" data-a="sb-copy">${I.copy()}Скопировать</button><button class="btn line small" style="flex:1" data-a="sb-use">Подставить в поле</button></div>
    </section>` : ''}`;
}
async function doImprove() {
  const sb = ui.sb; if (sb.busy || sb.text.trim().length < 3) return;
  sb.busy = true; haptic.tap(); render();
  try {
    const r = await api.improve(sb.text);
    sb.res = r; if (r.improveLeft !== undefined) S.improveLeft = r.improveLeft; haptic.ok();
  } catch (e) {
    if (e.code === 402) { sb.busy = false; render(); return showPaywall('improve', e.resetAt); }
    if (e.code === 429 && e.reason === 'rate') { sb.busy = false; render(); return rateToast(e); }
    toast('Не получилось. Проверь интернет и попробуй ещё раз');
  }
  sb.busy = false; render();
  setTimeout(() => $('.impr')?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }), 60);
}

// ======================================================================
// PROFILE
// ======================================================================
function renderMe() {
  const g = GOALS.find(x => x.k === S.goal);
  return `${topbar()}
    <div class="row" style="margin:16px 0 4px;gap:14px">${M('happy', 64)}<div><h1 class="me-name">${esc(S.name)}${S.pro ? '<span class="pro-badge">Pro</span>' : ''}</h1><p class="muted">${isProduct() ? (S.project ? `Запускаю: ${esc(S.project.name)}` : 'Запускаю свой продукт') : g ? g.t : 'Учусь работать с ИИ'}</p></div></div>
    <div class="stats3"><div><b>${S.streak}</b><span>${plural(S.streak, ['день', 'дня', 'дней'])} подряд</span></div><div><b>${S.xp}</b><span>опыта</span></div>${isProduct()
      ? `<div><b>${msCount()}</b><span>${plural(msCount(), ['веха', 'вехи', 'вех'])} из ${MILESTONES.length}</span></div>`
      : `<div><b>${doneCount()}</b><span>${plural(doneCount(), ['урок', 'урока', 'уроков'])} из ${CORE.length}</span></div>`}</div>
    ${VARIANT === 'tracks' ? `<section class="block"><h3>Трек</h3><p>Что сейчас в «Пути». Прогресс в обоих треках сохраняется.</p><div class="trk" role="group" aria-label="Трек">
      <button class="choice small" data-a="set-track" data-v="ai" aria-pressed="${!isProduct()}"><span class="ci">${I.cap(20)}</span><span><b>Научиться работать с ИИ</b></span></button>
      <button class="choice small prod" data-a="set-track" data-v="product" aria-pressed="${isProduct()}"><span class="ci">${I.rocket(20)}</span><span><b>Запустить свой продукт</b></span></button></div></section>` : ''}
    ${S.finalDone ? `<section class="block cert-mini"><div class="row" style="align-items:center">${M('party', 52)}<div style="flex:1"><h3>Мастер промптов</h3><p>Финал пройден. Сертификат можно показать друзьям.</p></div></div><div style="margin-top:12px"><button class="btn line" data-a="cert">${I.flag()}Открыть сертификат</button></div></section>` : ''}
    <section class="block"><div class="row" style="align-items:flex-start"><span class="mis-ico">${I.target(22)}</span><div style="flex:1"><h3>Миссии</h3><p>${S.missions ? `Выполнено ${S.missions} ${plural(S.missions, ['задание', 'задания', 'заданий'])} в настоящих сервисах. За каждое — ${MISSION_XP} опыта.` : `Миссия — задание в настоящем сервисе: открыл, сделал, отметил. За каждую — ${MISSION_XP} опыта.`}</p></div><b class="mis-n" aria-hidden="true">${S.missions || 0}</b></div></section>
    ${S.premium
      ? `<section class="block dark"><h3>${BRAND.plus} активен</h3><p>До ${fmtDate(S.premiumUntil)}. Уроки, практика и улучшение промптов без лимита.</p></section>`
      : `<section class="block dark"><h3>${BRAND.plus}</h3><p>${esc(isProduct() && BRAND.plusPitchProduct ? BRAND.plusPitchProduct : BRAND.plusPitch)}. От ${PLANS.month.stars} звёзд в месяц.</p><div style="margin-top:12px"><button class="btn primary" style="background:#fff;color:var(--ink);box-shadow:none" data-a="paywall" data-v="plus">Посмотреть тарифы</button></div></section>`}
    ${PRO_MOD ? (S.pro
      ? `<section class="block pro-block"><div class="row" style="align-items:flex-start"><span class="mis-ico pi">${I.box(22)}</span><div style="flex:1"><h3>${esc(PLANS.pro.title)}</h3><p>Шаблон TMA Starter и модуль «Запуск по шагам» твои. Архив лежит в чате с ботом.</p></div></div><div style="margin-top:12px">${kitBtn()}${kitNote()}</div><button class="btn text" style="width:100%;margin-top:4px" data-a="pro-go">К урокам «Запуск по шагам»</button></section>`
      : `<section class="block pro-block"><div class="row" style="align-items:flex-start"><span class="mis-ico pi">${I.box(22)}</span><div style="flex:1"><h3>${esc(PLANS.pro.title)}</h3><p>Шаблон мини-приложения с оплатой, 4 урока запуска и 3 месяца Плюса. ${PLANS.pro.stars} звёзд разово.</p></div></div><div style="margin-top:12px"><button class="btn line" data-a="pro">Что внутри</button></div></section>`) : ''}
    <section class="block"><div class="row" style="align-items:flex-start">${I.gift(22)}<div style="flex:1"><h3>Позови друга</h3><p>Когда друг откроет ${BRAND.name} по твоей ссылке и пройдёт первый урок, вы оба получите ${LIMITS.refBonusDays} дней Плюса (бонус — за первых ${LIMITS.refMaxRewards} друзей).${S.refs ? ` Уже пришли: ${S.refs}.` : ''}</p></div></div><div style="margin-top:12px"><button class="btn line" data-a="invite">Отправить ссылку</button></div></section>
    <section class="block"><div class="setrow"><div><h3>Напоминание</h3><p>${S.reminder ? 'Бот напишет, если урок ещё не пройден' : 'Выключено'}</p></div><label class="sr" for="remTime">Время напоминания</label><input type="time" id="remTime" value="${S.reminder || ''}"></div></section>
 ${isProduct() ? '' : `<section class="block"><h3>Цель</h3><div class="chips" style="margin-top:10px" role="group" aria-label="Цель">${GOALS.map(x => `<button class="chip small" data-a="set-goal" data-v="${x.k}" aria-pressed="${S.goal === x.k}" style="${S.goal === x.k ? 'background:var(--violet-tint);border-color:var(--violet)' : ''}">${x.t}</button>`).join('')}</div></section>`}
    ${S.demo ? `<section class="block"><h3>Демо</h3><p>Данные хранятся только в этом браузере.</p><div class="row" style="margin-top:12px"><button class="btn line small" data-a="demo-day">Новый день</button><button class="btn line small" data-a="demo-reset">Начать заново</button></div></section>` : ''}`;
}
function tabs() {
  const t = VARIANT === 'saas' ? [['path', I.path, 'Путь'], ['product', I.target, 'Продукт'], ['skills', I.cap, 'Навыки'], ['tools', I.tools, 'Сервисы'], ['me', I.me, 'Профиль']]
    : isProduct() ? [['path', I.path, 'Путь'], ['product', I.target, 'Продукт'], ['tools', I.tools, 'Сервисы'], ['sandbox', I.sand, 'Песочница'], ['me', I.me, 'Профиль']]
    : [['path', I.path, 'Путь'], ['tools', I.tools, 'Инструменты'], ['sandbox', I.sand, 'Песочница'], ['me', I.me, 'Профиль']];
  const on = (k) => ui.tab === k || (VARIANT === 'saas' && k === 'skills' && ui.tab === 'sandbox') || (k === 'path' && ui.tab === 'skills' && !t.some(x => x[0] === 'skills'));
  return `<div class="tabs"><nav aria-label="Разделы" style="grid-template-columns:repeat(${t.length},1fr)">${t.map(([k, ic, n]) => `<button class="tab ${on(k) ? 'on' : ''}" data-a="tab" data-v="${k}" ${on(k) ? 'aria-current="page"' : ''}>${ic(22)}${n}</button>`).join('')}</nav></div>`;
}

// ======================================================================
// LESSON
// ======================================================================
const shuffle = (a) => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } if (r.length > 1 && r.every((v, i) => v === a[i])) [r[0], r[1]] = [r[1], r[0]]; return r; };
async function startLesson(id) {
  const l = byId[id]; if (!l) return;
  try {
    const r = await api.lessonStart(id);
    if (!l.cards.length && Array.isArray(r.cards) && r.cards.length) { l.cards = r.cards; const o = l.mod.lessons.find(x => x.id === id); if (o) o.cards = r.cards; }
    S = r.state;
    if (!l.cards.length) { render(); return toast('Урок откроется в приложении в Telegram'); }
    haptic.mid();
    ui.L = { l, sid: r.sid, i: 0, hearts: r.hearts, answers: [], marks: [], phase: 'q', sel: null, t0: Date.now(), prac: null };
    prepCard(); render(); scrollTo(0, 0);
  } catch (e) {
    if (e.code === 402) return e.reason === 'pro' ? showPro() : showPaywall(e.reason || 'lesson', e.resetAt);
    if (e.code === 429 && e.reason === 'rate') return rateToast(e);
    if (e.code === 429) return showNoHearts();
    if (e.code === 403) return toast(e.reason === 'final' ? 'Финал откроется, когда пройдёшь хотя бы урок в каждом модуле' : 'Сначала пройди предыдущий урок');
    toast('Не удалось начать урок. Проверь интернет');
  }
}
function prepCard() {
  const L = ui.L, c = L.l.cards[L.i];
  L.phase = 'q'; L.sel = null; L.ok = null;
  if (c.type === 'order') L.ord = { pool: shuffle(c.items.map((_, k) => k)), picked: [] };
  if (c.type === 'compare') L.open = {};
  if (c.type === 'mission') L.mis = { checked: [] };
  if (c.type === 'practice') L.prac = { text: L.prac?.cardI === L.i ? L.prac.text : '', cardI: L.i, res: null, sample: false, hint: false, blocked: false };
}
const TYPE_LABEL = { read: ['Теория', I.bulb], quiz: ['Вопрос', I.spark], compare: ['Сравни', I.sand], order: ['Расставь по порядку', I.path], practice: ['Практика', I.you], tool: ['Сервис', I.tools], mission: ['Миссия: сделай в сервисе', I.target] };
function renderLesson() {
  const L = ui.L, c = L.l.cards[L.i], n = L.l.cards.length;
  const prog = L.l.cards.map((_, k) => `<i class="${k < L.i ? (L.marks[k] === false ? 'bad' : L.marks[k] === true ? 'ok' : 'seen') : k === L.i ? 'now' : ''}"></i>`).join('');
  const [tl, ti] = TYPE_LABEL[c.type] || ['', I.spark];
  let body = '', foot = '';
  if (c.type === 'read') {
    body = `<div class="read"><div class="ctype">${ti(16)}${tl}</div><h1>${esc(c.title)}</h1><p class="rt">${md(c.text)}</p></div>`;
    foot = `<button class="btn primary" data-a="next">Понятно</button>`;
  } else if (c.type === 'quiz') {
    const fb = L.phase === 'fb';
    body = `<div class="ctype">${ti(16)}${tl}</div><h2 class="cq" id="cq">${esc(c.q)}</h2>
      <div class="opts" role="radiogroup" aria-labelledby="cq">${c.options.map((o, k) => {
        const cls = fb ? (k === c.correct ? 'right' : k === L.sel ? 'wrong' : '') : '';
        return `<button class="opt ${cls}" role="radio" aria-checked="${L.sel === k}" data-a="sel" data-v="${k}" ${fb ? 'disabled' : ''}><span class="rb">${fb && k === c.correct ? I.check(12) : fb && k === L.sel ? I.cross(10) : ''}</span>${esc(o)}</button>`;
      }).join('')}</div>`;
  } else if (c.type === 'compare') {
    const fb = L.phase === 'fb';
    const card = (k) => { const x = c[k]; const cls = fb ? (k === c.better ? 'right' : k === L.sel ? 'wrong' : '') : '';
      return `<div class="cmp-card ${cls} ${L.open[k] ? 'open' : ''}" role="radio" tabindex="${fb ? -1 : 0}" aria-checked="${L.sel === k}" data-a="sel" data-v="${k}">
        <div class="who"><span class="letter">${k === 'a' ? 'А' : 'Б'}</span>Промпт ${k === 'a' ? 'А' : 'Б'}${fb && k === c.better ? `<span style="margin-left:auto;color:var(--mint-deep);font-size:13px">Сильнее</span>` : ''}</div>
        <div class="ptext">${esc(x.prompt)}</div>
        <div class="out" id="out-${k}"><span class="sr">Ответ ИИ: </span>${esc(x.output)}</div>
        ${x.output.length > 150 && !L.open[k] ? `<span class="more" role="button" tabindex="0" data-a="cmp-open" data-v="${k}">Показать ответ целиком</span>` : ''}</div>`; };
    body = `<div class="ctype">${ti(16)}${tl}</div><h2 class="cq" id="cq">${esc(c.q)}</h2><div class="cmp" role="radiogroup" aria-labelledby="cq">${card('a')}${card('b')}</div>`;
  } else if (c.type === 'order') {
    const fb = L.phase === 'fb', o = L.ord;
    body = `<div class="ctype">${ti(16)}${tl}</div><h2 class="cq">${esc(c.q)}</h2>
      <div class="ord-h">Твой порядок</div>
      <div class="ord-list" aria-label="Выбранный порядок">${o.picked.map((k, pos) => `<button class="ord-item ${fb ? (k === pos ? 'right' : 'wrong') : ''}" data-a="unpick" data-v="${k}" ${fb ? 'disabled' : ''} aria-label="${pos + 1}: ${esc(c.items[k])}. Нажми, чтобы убрать">${esc(c.items[k])}</button>`).join('')}</div>
      ${o.pool.length && !fb ? `<div class="ord-h">Нажимай по порядку</div><div class="ord-pool">${o.pool.map(k => `<button class="ord-item" data-a="pick" data-v="${k}">${esc(c.items[k])}</button>`).join('')}</div>` : ''}`;
  } else if (c.type === 'tool') {
    const host = hostOf(c.url);
    body = `<div class="ctype">${ti(16)}${tl}</div>
      <div class="tool-hero">${logo(c.name, 'big')}<div><h1>${esc(c.name)}</h1>${host ? `<span class="host">${esc(host)}</span>` : ''}</div></div>
      <p class="tool-task">${esc(c.task)}</p>
      <div class="tool-facts">${abadge(c.access)}<span class="price">${esc(c.price)}</span></div>
      <h3 class="steps-h">Как начать</h3><ol class="steps">${c.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      ${extLink(c.url, `Открыть ${esc(c.name)}`)}
      ${c.tip ? `<div class="tool-tip">${tolya('happy', 52, c.tip)}</div>` : ''}`;
    foot = `<button class="btn primary" data-a="next">Дальше</button>`;
  } else if (c.type === 'mission') {
    const fb = L.phase === 'fb', ch = L.mis.checked, need = missionNeed(c);
    body = `<div class="ctype mis">${ti(16)}${tl}</div>
      <h1 class="mis-title">${esc(c.title)}</h1>
      <p class="mis-goal">${esc(c.goal)}</p>
      ${extLink(c.tool.url, `Открыть ${esc(c.tool.name)}`)}
      <h3 class="steps-h">Шаги</h3><ol class="steps">${c.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      <h3 class="steps-h" id="misH">Проверь себя</h3><p class="mis-note">Отметь, что получилось. Засчитаем, если отмечено ${need} из ${c.check.length}.</p>
      <div class="checks" role="group" aria-labelledby="misH">${c.check.map((x, k) => `<button class="chk" role="checkbox" aria-checked="${ch.includes(k)}" data-a="mis-check" data-v="${k}" ${fb ? 'disabled' : ''}><span class="box" aria-hidden="true">${ch.includes(k) ? I.check(13) : ''}</span>${esc(x)}</button>`).join('')}</div>`;
    foot = fb
      ? `<div class="fb ok" role="status"><div class="fbh">${M('party', 54)}<div><h2>Миссия выполнена</h2><span class="sup">+${MISSION_XP} опыта за настоящее дело</span></div></div><p>Ты попробовал сервис на своей задаче. Это и есть навык.</p><button class="btn ok" data-a="next" id="nextBtn">Дальше</button></div>`
      : `<div class="stack"><button class="btn primary" data-a="mis-done" ${ch.length >= need ? '' : 'disabled'}>Готово</button><button class="btn text" style="width:100%" data-a="mis-skip">Пропустить, жизнь не сгорит</button></div>`;
  } else if (c.type === 'practice') {
    return renderPractice(L, c, prog);
  }
  if (['quiz', 'compare', 'order'].includes(c.type)) {
    if (L.phase === 'fb') {
      const right = c.type === 'order' ? `<p class="ans"><b>Правильно:</b> ${c.items.map((t, k) => `${k + 1}) ${esc(t)}`).join(' ')}</p>` : '';
      foot = `<div class="fb ${L.ok ? 'ok' : 'bad'}" role="status"><div class="fbh">${M(L.ok ? 'happy' : 'oops', 54)}<div><h2>${L.ok ? pick(['Верно', 'Точно', 'Так и есть']) : 'Не совсем'}</h2><span class="sup">${L.ok ? pick(['Так держать!', 'Ты быстро схватываешь', 'Именно так, отлично']) : pick(['Ничего, на ошибках учатся', 'Почти! Сейчас разберёмся', 'Бывает. Главное — понять, почему'])}</span></div></div>${!L.ok ? right : ''}<p>${esc(c.explain || '')}</p><button class="btn ${L.ok ? 'ok' : 'primary'}" data-a="next" id="nextBtn">Дальше</button></div>`;
    } else {
      const ready = c.type === 'order' ? L.ord.pool.length === 0 : L.sel !== null;
      foot = `<button class="btn primary" data-a="check" ${ready ? '' : 'disabled'}>Проверить</button>`;
    }
  }
  paintLesson(prog, body, foot, L.phase === 'fb');
}
function missionDoneClick() {
  const L = ui.L, c = L.l.cards[L.i]; if (c.type !== 'mission' || L.phase === 'fb') return;
  if (L.mis.checked.length < missionNeed(c)) return;
  L.answers.push({ i: L.i, value: { checked: L.mis.checked.slice() } }); L.marks[L.i] = true; L.phase = 'fb'; L.misDone = (L.misDone || 0) + 1;
  haptic.ok(); confetti(70); renderLesson();
}
function pick(a) { return a[(ui.L?.i || 0) % a.length]; }
function lessonBar(prog) {
  return `<div class="lbar"><button class="iconbtn" data-a="exit" aria-label="Выйти из урока">${I.close(22)}</button><div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="${ui.L.l.cards.length}" aria-valuenow="${ui.L.i + 1}" aria-label="Карточка ${ui.L.i + 1} из ${ui.L.l.cards.length}">${prog}</div><span class="hearts" aria-label="Жизни: ${ui.L.hearts}">${I.heart(20)}${ui.L.hearts}</span></div>`;
}
function paintLesson(prog, body, foot, focusNext) {
  $('#app').className = 'app full';
  $('#app').innerHTML = `<div class="lesson">${lessonBar(prog)}<div class="cwrap fade-in">${body}</div>${foot.startsWith('<div class="fb') ? foot : `<div class="lfoot">${foot}</div>`}</div>`;
  setBack(() => showExit());
  if (focusNext) $('#nextBtn')?.focus({ preventScroll: true });
}
function checkCard() {
  const L = ui.L, c = L.l.cards[L.i];
  const value = c.type === 'order' ? L.ord.picked.slice() : L.sel;
  if (value === null) return;
  const ok = checkAnswer(c, value);
  L.answers.push({ i: L.i, value }); L.marks[L.i] = ok; L.ok = ok; L.phase = 'fb';
  if (ok) haptic.ok(); else { haptic.bad(); L.hearts = Math.max(0, L.hearts - 1); }
  renderLesson();
  if (!ok) $('.cwrap')?.animate?.([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: reduced() ? 0 : 260 });
}
async function nextCard() {
  const L = ui.L; haptic.tap();
  if (L.marks[L.i] === undefined) L.marks[L.i] = null;
  if (L.i + 1 < L.l.cards.length && L.hearts > 0) { L.i++; prepCard(); renderLesson(); scrollTo(0, 0); return; }
  try {
    const r = await api.lessonFinish(L.sid, L.answers, Math.round((Date.now() - L.t0) / 1000));
    const prevStreak = S.streak;
    S = r.state;
    ui.sum = { missions: 0, ...r.result, stage: !!L.l.stage, minutes: Math.max(1, Math.round((Date.now() - L.t0) / 60000)), outOfHearts: L.hearts <= 0 && !r.result.complete, title: L.l.title, streakUp: S.streak > prevStreak };
    ui.L = null; render(); scrollTo(0, 0);
    if (r.result.ref) toast(`Подарок от друга: +${r.result.ref.days} дней ${BRAND.plus}`);
  } catch { toast('Не удалось сохранить урок. Проверь интернет'); }
}

// ---------- practice ----------
function renderPractice(L, c, prog) {
  const P = L.prac;
  let body, foot = '';
  if (L.phase === 'busy') {
    body = `<div class="busy" role="status" aria-live="polite">${M('think', 120)}
      <div class="steps"><span class="${P.step === 0 ? 'on' : ''}">ИИ выполняет твой промпт</span><span class="${P.step === 1 ? 'on' : ''}">Проверяем по ${c.rubric.length} ${plural(c.rubric.length, ['пункту', 'пунктам', 'пунктам'])}</span></div></div>`;
  } else if (L.phase === 'result') {
    const r = P.res, lvl = r.score >= G.PASS ? ['Сильный промпт', 'ИИ понял задачу с первого раза'] : r.score >= 40 ? ['Уже лучше', 'Добавь то, что отмечено ниже, и ответ станет точнее'] : ['Пока слабо', 'ИИ пришлось угадывать. Посмотри советы'];
    body = `<div class="res-head">${meter({ score: r.score, segs: r.items.map(x => x.pass), size: 104, stroke: 10, color: r.score >= G.PASS ? 'var(--mint)' : 'var(--sun)', small: 'из 100', id: 'resM', label: `Оценка промпта ${r.score} из 100` })}<div><h2>${lvl[0]}</h2><p>${lvl[1]}</p></div></div>
      <div style="margin:0 0 14px">${r.score >= 80 ? tolya('party', 52, 'Мощно! ИИ понял тебя с первого раза') : r.score >= 50 ? tolya('happy', 52, 'Хорошо! Ещё пара деталей — и будет огонь') : tolya('oops', 52, 'Давай докрутим: смотри подсказки ниже')}</div>
      <ul class="rub">${r.items.map(x => `<li class="${x.pass ? 'ok' : 'no'}"><span class="mk" aria-hidden="true">${x.pass ? I.check(12) : ''}</span><span><span class="sr">${x.pass ? 'Выполнено: ' : 'Не выполнено: '}</span><b>${esc(x.text)}</b>${x.pass ? '' : `<span class="tip">${esc(x.tip)}</span>`}</span></li>`).join('')}</ul>
      <div class="pbox"><div class="cap"><span class="you-ava">${I.you()}</span>Твой промпт</div><div class="ptext">${esc(P.sent)}</div></div>
      <div class="abox ${r.score >= G.PASS ? 'l3' : 'l0'}"><div class="cap"><span class="ai-ava">${I.ai()}</span>Ответ ИИ на твой промпт</div><div class="atext">${esc(r.output)}</div></div>
      <p class="src">${r.outputSource === 'llm' ? 'Ответ сгенерирован моделью только что.' : r.outputSource === 'demo' ? 'Демо: показан типичный ответ ИИ на промпт такого уровня.' : 'Модель недоступна, показан типичный ответ на промпт такого уровня.'}</p>
      ${P.sample ? `<section class="sample" aria-label="Образец"><h3>Образцовый промпт</h3><div class="pbox" style="border-color:var(--mint)"><div class="ptext">${esc(c.sample)}</div></div><div class="abox l3"><div class="cap"><span class="ai-ava">${I.ai()}</span>Ответ ИИ на образец<span class="q">Так выглядит сильный промпт</span></div><div class="atext">${esc(c.sampleOutput)}</div></div></section>`
        : `<button class="btn line" data-a="show-sample" style="margin-bottom:10px">Посмотреть образцовый промпт</button>`}
      <div class="row" style="margin-bottom:6px"><button class="btn line" style="flex:1" data-a="retry">Попробовать ещё</button></div>
      ${P.left != null ? `<p class="left-note">Проверок сегодня осталось: ${P.left} из ${LIMITS.freePracticePerDay}</p>` : ''}`;
    foot = `<button class="btn primary" data-a="next">Дальше</button>`;
  } else {
    body = `<div class="ctype">${I.you(16)}Практика: напиши промпт сам</div>
      <h2 class="task">${esc(c.task)}</h2>
      <div class="ctx"><b>Ситуация.</b> ${esc(c.context)}</div>
      <div class="editor"><label class="sr" for="prText">Твой промпт</label><textarea id="prText" placeholder="Пиши так, как написал бы ИИ. Например: «Ты — …»" maxlength="2000">${esc(P.text)}</textarea><span class="cnt" id="prCnt">${P.text.length}</span></div>
      ${P.hint ? `<ul class="hintlist" aria-label="Что проверим">${c.rubric.map(r => `<li>${esc(r.text)}</li>`).join('')}</ul>` : `<button class="btn text" data-a="hint" style="padding:0;margin-top:6px">${I.bulb(16)}Что будем проверять</button>`}
      ${P.blocked ? `<div style="margin-top:14px">${tolya('oops', 52, 'Проверки на сегодня всё. Глянь образец — и дальше')}</div>` : ''}`;
    foot = P.blocked
      ? `<div class="stack"><button class="btn primary" data-a="paywall" data-v="practice">Проверять без лимита</button><button class="btn line" data-a="skip-sample">Посмотреть образец и продолжить</button></div>`
      : `<button class="btn primary" data-a="practice" ${P.text.trim().length < 10 ? 'disabled' : ''}>Проверить промпт</button>${S.premium || S.practiceLeft == null ? '' : `<p class="left-note">Бесплатных проверок сегодня: ${S.practiceLeft} из ${LIMITS.freePracticePerDay}</p>`}`;
  }
  paintLesson(prog, body, foot, false);
}
async function runPractice() {
  const L = ui.L, c = L.l.cards[L.i], P = L.prac;
  if (P.text.trim().length < 10) return;
  P.sent = P.text; L.phase = 'busy'; P.step = 0; haptic.tap(); renderLesson();
  const t = setTimeout(() => { if (L.phase === 'busy') { P.step = 1; renderLesson(); } }, 800);
  try {
    const r = await api.practice(L.l.id, L.i, P.text, L.sid);
    clearTimeout(t);
    P.res = r; P.left = r.practiceLeft; S.practiceLeft = r.practiceLeft; L.phase = 'result';
    L.best = Math.max(L.best ?? 0, r.score);
    L.marks[L.i] = r.score >= G.PASS ? true : null;
    renderLesson(); scrollTo(0, 0);
    r.score >= G.PASS ? (haptic.ok(), confetti(80)) : haptic.warn();
    countUp($('#resM [data-v]'), 0, r.score, 900);
  } catch (e) {
    clearTimeout(t); L.phase = 'q';
    if (e.code === 402) { P.blocked = true; S.practiceLeft = 0; renderLesson(); return showPaywall(e.reason || 'practice', e.resetAt); }
    if (e.code === 429 && e.reason === 'rate') { renderLesson(); return rateToast(e); }
    renderLesson(); toast('Проверка не прошла. Попробуй ещё раз');
  }
}

// ---------- summary ----------
function renderSummary() {
  const s = ui.sum;
  $('#app').className = 'app full';
  $('#app').innerHTML = `<div class="sum"><div class="body fade-in">
    ${tolya(s.outOfHearts ? 'oops' : s.complete ? 'party' : 'happy', 120, s.outOfHearts ? 'Жизни кончились, но опыт засчитан' : s.final ? 'Это финал! Ты дошёл до вершины' : s.complete && s.stage ? 'Шаг сделан. Теперь отметь, что получилось в жизни' : s.complete ? 'Ты молодец! Завтра — следующий приём' : 'Неплохо! Повтори урок — будет лучше', 'top')}
    <h1 style="margin-top:10px">${s.outOfHearts ? 'Жизни закончились' : s.final ? 'Курс пройден' : s.complete ? 'Урок пройден' : 'Урок окончен'}</h1>
    <p class="soft">${s.outOfHearts ? `Новая жизнь появляется каждые ${LIMITS.heartEveryMin} минут. Опыт за урок уже засчитан.` : esc(s.title)}</p>
    <div class="big" aria-label="Получено ${s.xp} опыта">+<span id="xpN">0</span></div><span class="muted" style="font-size:14px">опыта</span>
    <div class="trio"><div><b>${s.correct} из ${s.total}</b><span>ответов верно</span></div><div><b>${s.best ?? '—'}</b><span>промпт, баллов</span></div><div><b>${s.minutes}</b><span>${plural(s.minutes, ['минута', 'минуты', 'минут'])}</span></div></div>
    ${s.missions ? `<div class="misline">${I.target(18)}Миссия выполнена: +${s.missions * MISSION_XP} опыта</div>` : ''}
    <div class="streakline" style="color:var(--sun)">${I.streak(22)}<span style="color:var(--ink)">${S.streak} ${plural(S.streak, ['день', 'дня', 'дней'])} подряд${s.streakUp ? ', серия выросла' : ''}</span></div>
  </div><div class="stack">${s.stage ? `<button class="btn primary" data-a="sum-done">Продолжить путь</button>${s.complete && MILESTONES.length ? `<button class="btn line" data-a="go-product">${I.target(18)}Отметить вехи</button>` : ''}` : s.final ? `<button class="btn primary" data-a="cert">${I.flag()}Забрать сертификат</button><button class="btn text" style="width:100%" data-a="sum-done">На главную</button>` : `<button class="btn primary" data-a="sum-done">Продолжить</button>${s.complete ? `<button class="btn text" style="width:100%" data-a="go-sandbox">Применить в песочнице</button>` : ''}`}</div></div>`;
  setBack(null);
  setTimeout(() => { countUp($('#xpN'), 0, s.xp, 900); if (s.complete) { confetti(140); haptic.heavy(); } }, 200);
}

// ---------- certificate ----------
function certDate() {
  const ats = FINAL_ORDER.map(id => S.done?.[id]?.at).filter(Boolean);
  return new Date(ats.length ? Math.max(...ats) : Date.now()).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}
function certNo() { let h = 7; for (const ch of String(S.id)) h = (h * 131 + ch.codePointAt(0)) % 99991; return 'ТК-' + String(h).padStart(5, '0'); }
function renderCert() {
  $('#app').className = 'app full';
  const stamps = MODS.filter(m => m.id !== 'pro').map(m => `<span class="stamp ${m.id === 'saas' ? 'top' : ''}" title="${esc(m.title)}">${esc(m.emoji || '')}</span>`).join('');
  $('#app').innerHTML = `<div class="certscr fade-in"><div class="lbar"><button class="iconbtn" data-a="cert-close" aria-label="Закрыть">${I.close(22)}</button><span class="sp"></span><span class="wordmark" style="font-size:18px">${BRAND.name}</span></div>
    <article class="cert" aria-label="Сертификат">
      <div class="cert-seal">${M('party', 92)}</div>
      <p class="cert-k">Сертификат ${certNo()}</p>
      <h1 class="cert-h">Мастер промптов</h1>
      <p class="cert-name">${esc(S.name)}</p>
      <p class="cert-t">Курс «${esc(BRAND.name)}» пройден: от первого промпта до идеи своего сервиса на ИИ</p>
      <div class="stamps" aria-label="Пройденные модули">${stamps}</div>
      <div class="cert-f"><span>${certDate()}</span><span>${S.xp} опыта${S.missions ? `, ${S.missions} ${plural(S.missions, ['миссия', 'миссии', 'миссий'])}` : ''}</span></div>
    </article>
    <div class="stack" style="margin-top:18px;padding-bottom:var(--bottom)"><button class="btn primary" data-a="cert-share">${I.share()}Поделиться</button>${proOffer()}<button class="btn text" style="width:100%" data-a="cert-close">На главную</button></div></div>`;
  setBack(() => { ui.cert = false; render(); });
}
function shareCert() {
  haptic.tap();
  const url = S.refLink, text = `Курс «${BRAND.name}» пройден, сертификат «Мастер промптов». Пять минут в день — попробуй, по ссылке нам обоим ${LIMITS.refBonusDays} дней Плюса.`;
  if (IN_TG) { try { tg.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`); return; } catch {} }
  if (navigator.share) { navigator.share({ title: BRAND.name, text, url }).catch(() => {}); return; }
  Promise.resolve().then(() => navigator.clipboard.writeText(`${text}\n${url}`)).then(() => toast('Ссылка скопирована'), () => toast('Ссылка: ' + url));
}

// ======================================================================
// SHEETS
// ======================================================================
let backHandler = null;
function setBack(fn) { backHandler = fn; if (!tg?.BackButton) return; try { fn ? tg.BackButton.show() : tg.BackButton.hide(); } catch {} }
try { tg?.BackButton?.onClick?.(() => backHandler && backHandler()); } catch {}
const sheetOpen = () => !!$('.sheet');
let prevBack = null, lastFocus = null, sheetTimer = null;
function openSheet(html, mount, label = 'Окно') {
  const had = sheetOpen(), keep = prevBack; // окно поверх окна (пейволл → Promptik Pro): «назад» потом ведёт туда, где было до первого
  closeSheet(true);
  lastFocus = document.activeElement;
  const scrim = document.createElement('div'); scrim.className = 'scrim';
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-label', label); sh.tabIndex = -1;
  sh.innerHTML = `<div class="grab"></div>${html}`;
  document.body.append(scrim, sh);
  requestAnimationFrame(() => { scrim.classList.add('show'); sh.classList.add('show'); sh.focus({ preventScroll: true }); });
  scrim.onclick = () => closeSheet();
  sh.addEventListener('click', onClick);
  prevBack = had ? keep : backHandler; setBack(() => closeSheet());
  mount?.(sh);
  return sh;
}
function closeSheet(instant) {
  clearInterval(sheetTimer);
  const sh = $('.sheet'), sc = $('.scrim'); if (!sh) return;
  if (instant) { sh.remove(); sc?.remove(); return; }
  sh.classList.remove('show'); sc?.classList.remove('show');
  setTimeout(() => { sh.remove(); sc?.remove(); }, 300);
  setBack(prevBack); prevBack = null; lastFocus?.focus?.({ preventScroll: true });
}
const feats = () => isProduct() // функция: вариант и трек известны только после /api/auth
  ? ['Все пять этапов пути: спрос, MVP, деньги, рост', 'Уроки без лимита, а не один в день', 'Навыки ИИ: модели, документы, картинки, свои агенты' + (VARIANT === 'tracks' ? ', финал «Свой SaaS» и сертификат' : ''), 'Проверка заданий в практике без лимита', '«Улучшить промпт» в песочнице сколько угодно']
  : ['Все модули: выбор модели, документы, картинки и видео, свои агенты', 'Все этапы трека «Продукт»: спрос, MVP, деньги, рост', 'Финал «Свой SaaS на ИИ» и сертификат', 'Уроки без лимита, а не один в день', 'Проверка промптов и «Улучшить промпт» без лимита'];
function showPaywall(reason = 'plus', resetAt) {
  if (reason === 'pro') return showPro();
  let plan = 'year';
  const T = {
    lesson: ['Бесплатный урок на сегодня пройден', 'Следующий откроется завтра. С Плюсом можно продолжить прямо сейчас.', 'Уроков', S.lessonsLeft ?? 0, LIMITS.freeLessonsPerDay, 'Ты сегодня молодец. Продолжим сейчас или завтра?'],
    practice: ['Проверки промптов на сегодня закончились', 'Бесплатно — три проверки в день. С Плюсом ИИ проверит каждую попытку.', 'Проверок', 0, LIMITS.freePracticePerDay, 'Проверки кончились, а желание нет? Понимаю'],
    improve: ['Улучшения на сегодня закончились', 'Бесплатно — два улучшения в день. С Плюсом — сколько нужно.', 'Улучшений', 0, LIMITS.freeImprovePerDay, 'На сегодня всё. Завтра снова улучшим'],
    module: VARIANT === 'saas' ? ['Этот навык — в Плюсе', 'Первый модуль «Основы промпта» бесплатный. Остальные навыки открываются с подпиской.', null, 0, 0, 'Тут новые приёмы. Открою, когда захочешь']
      : ['Этот модуль — в Плюсе', 'Первый модуль бесплатный. Остальные открываются с подпиской.', null, 0, 0, 'Тут новые приёмы. Открою, когда захочешь'],
    stage: ['Этот этап — в Плюсе', 'Этап «Идея» бесплатный. Проверка спроса, MVP, деньги и рост открываются с подпиской.', null, 0, 0, 'Дальше проверим идею на живых людях. Открою?'],
    ideas: ['Идеи на сегодня закончились', 'Бесплатно — три подборки идей в день. С Плюсом — сколько нужно.', 'Подборок', 0, LIMITS.freeIdeasPerDay, 'Мозговой штурм продолжим завтра'],
    final: ['Финал — в Плюсе', 'В финале соберёшь идею своего сервиса на ИИ и получишь сертификат «Мастер промптов».', null, 0, 0, 'Финал — моя любимая часть. Откроем?'],
  }[reason] || [BRAND.plus, 'Учись в своём темпе: столько уроков и практики, сколько хочешь.'];
  const draw = (sh) => {
    const p = PLANS[plan];
    sh.querySelector('.inner').innerHTML = `
      <div style="margin-bottom:10px">${tolya('happy', 52, T[5] || 'С Плюсом учимся без ограничений. Решать тебе')}</div>
      <h2>${T[0]}</h2><p class="lead">${T[1]}</p>
      ${T[2] ? `<div class="counter">${meter({ score: T[3], segs: Array.from({ length: T[4] }, (_, k) => k < T[3]), size: 46, stroke: 5, small: '', color: 'var(--violet)', label: `${T[2]} осталось ${T[3]} из ${T[4]}` })}<div><b>${T[3]} из ${T[4]}</b><span>Обновится через <span id="pwT">${untilText(resetAt || S.resetAt || midnight())}</span></span></div></div>` : ''}
      <ul class="feats">${feats().map(f => `<li>${I.check(18)}<span>${f}</span></li>`).join('')}</ul>
      <div class="plans" role="group" aria-label="Тариф">${planBtn('month', plan)}${planBtn('year', plan)}</div>
      <div class="stack"><button class="btn primary" data-a="buy">${I.star()}Оформить за ${p.stars}</button>
      ${PRO_MOD && !S.pro ? `<p class="pw-or">или разово, без подписки</p><button class="pw-pro bench" data-a="pro" aria-label="${esc(PLANS.pro.title)}: ${PLANS.pro.stars} звёзд разово. Шаблон мини-приложения, модуль «Запуск по шагам» и 3 месяца Плюса"><span class="pw-h"><span class="pro-badge">Pro</span><b>${esc(PLANS.pro.title)}</b><span class="pw-p">${I.star(16)}${PLANS.pro.stars} разово</span></span><span class="pw-s">Шаблон мини-приложения с оплатой, модуль «Запуск по шагам» и 3 месяца Плюса</span><span class="go">${I.chev()}</span></button>` : ''}
      <button class="btn line" data-a="invite">${I.gift()}Позвать друга: +${LIMITS.refBonusDays} дней обоим</button>
      <button class="btn text" style="width:100%" data-a="close">${T[2] ? 'Подожду до завтра' : 'Не сейчас'}</button></div>
      <p class="trust" style="margin-top:4px">Оплата звёздами Telegram, без автосписаний${S.demo ? '. В демо оплата имитируется' : ''}</p>`;
  };
  const sh = openSheet('<div class="inner"></div>', draw, T[0]);
  sh._plan = (v) => { plan = v; haptic.sel(); draw(sh); };
  sh._buy = () => buy(plan);
  sheetTimer = setInterval(() => { const el = $('#pwT'); if (el) el.textContent = untilText(resetAt || S.resetAt || midnight()); }, 30000);
}
function planBtn(k, sel) {
  const p = PLANS[k], perMonth = Math.round(p.stars / 12);
  return `<button class="plan" data-a="plan" data-v="${k}" aria-pressed="${sel === k}">${k === 'year' ? `<span class="badge">−${Math.round((1 - p.stars / (PLANS.month.stars * 12)) * 100)}%</span>` : ''}
    <div class="pt">${k === 'year' ? 'На год' : 'На месяц'}</div><div class="pp">${I.star(20)}${p.stars}</div><div class="pm">${k === 'year' ? `≈ ${perMonth} в месяц` : 'продление вручную'}</div></button>`;
}
async function buy(plan) {
  const btn = $('.sheet [data-a="buy"]'); if (btn) btn.disabled = true;
  try {
    const paid = await api.buy(plan);
    if (!paid) { if (btn) btn.disabled = false; return; }
    if (IN_TG) await new Promise(r => setTimeout(r, 1200)); // ждём webhook
    S = await api.auth();
    closeSheet(); haptic.ok(); confetti(160);
    if (ui.L) { ui.L.prac && (ui.L.prac.blocked = false); }
    render(); toast(`${BRAND.plus} активен`);
  } catch { toast('Оплата не прошла. Попробуй ещё раз'); if (btn) btn.disabled = false; }
}
function invite() {
  haptic.tap();
  const url = S.refLink, text = `Учусь писать запросы к ИИ в ${BRAND.name}: пять минут в день, и ответы правда лучше. По ссылке нам обоим ${LIMITS.refBonusDays} дней Плюса.`;
  if (IN_TG) { try { tg.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`); return; } catch {} }
  Promise.resolve().then(() => navigator.clipboard.writeText(`${text}\n${url}`)).then(() => toast('Ссылка скопирована'), () => toast('Ссылка: ' + url));
  if (S.demo) setTimeout(async () => { DemoAPI.friendJoined(); S = await api.auth(); if (!sheetOpen() && !ui.L && !ui.ob) render(); toast(`Демо: друг прошёл первый урок по ссылке, +${LIMITS.refBonusDays} дней Плюса`); }, 2500);
}
function showExit() {
  openSheet(`<div style="margin-bottom:12px">${tolya('think', 52, 'Уже уходишь? Осталось совсем чуть-чуть')}</div><h2>Выйти из урока?</h2><p class="lead">Прогресс этого урока не сохранится.${S.premium ? '' : ' Сегодня его можно начать заново бесплатно.'}</p>
    <div class="stack"><button class="btn primary" data-a="close">Продолжить урок</button><button class="btn line" data-a="exit-yes">Выйти</button></div>`, null, 'Выйти из урока');
}
function showNoHearts() {
  openSheet(`<div class="center" style="display:grid;justify-items:center;gap:6px">${M('oops', 88)}<h2>Жизни закончились</h2><p class="lead">Новая жизнь появляется каждые ${LIMITS.heartEveryMin} минут. Пока можно потренироваться в песочнице — там жизни не нужны.</p></div><div class="stack"><button class="btn primary" data-a="go-sandbox">Открыть песочницу</button><button class="btn text" style="width:100%" data-a="close">Понятно</button></div>`, null, 'Жизни закончились');
}

// ======================================================================
// ТРЕК «ПРОДУКТ»: путь из 5 этапов, «Мой продукт», навыки ИИ как справочник
// ======================================================================
const isProduct = () => VARIANT === 'saas' || S?.track === 'product';
const nextStage = () => STAGE_LESSONS.find(l => !S.done?.[l.id]) || null;
const msDone = () => S.project?.milestones || {};
const msCount = () => MILESTONES.filter(m => msDone()[m.id]).length;
const SHORT = { idea: 'Идея', demand: 'Спрос', mvp: 'MVP', money: 'Деньги', growth: 'Рост' };
const stageDoneN = () => STAGE_LESSONS.filter(l => S.done?.[l.id]).length;
// Маршрут «путь к первым деньгам»: 5 станций-этапов и монета в конце. Заливка — доля выполненных вех.
function routeHtml(cls = '') {
  const total = MILESTONES.length, done = msCount();
  // заливка доходит до станции: пройденные подряд этапы + доля вех текущего; станции стоят через 1/5 линии
  let pos = 0; for (const m of STAGES) { const ms = MILESTONES.filter(x => x.stage === m.id); if (!ms.length) { pos++; continue; } const d = ms.filter(x => msDone()[x.id]).length; if (d === ms.length) { pos++; continue; } pos += d / ms.length; break; }
  const pct = STAGES.length ? Math.round(Math.min(1, pos / STAGES.length) * 100) : 0;
  const money = MILESTONES.filter(m => m.stage === 'money'), coin = money.some(m => msDone()[m.id]);
  const cur = nextStage()?.mod.id;
  const st = STAGES.map((m) => {
    const ms = MILESTONES.filter(x => x.stage === m.id), d = ms.filter(x => msDone()[x.id]).length;
    const state = ms.length && d === ms.length ? 'done' : m.id === cur ? 'cur' : d ? 'part' : '';
    return `<li class="rs ${state}"><span class="rd" aria-hidden="true">${state === 'done' ? I.check(13) : esc(m.emoji || '')}</span><span class="rl">${SHORT[m.id] || esc(m.title)}</span><span class="sr">${esc(m.title)}: вех ${d} из ${ms.length}</span></li>`;
  }).join('');
  return `<div class="route ${cls}" role="progressbar" aria-label="Путь к первым деньгам" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}" aria-valuetext="Вех выполнено: ${done} из ${total}" style="--pct:${pct}%">
    <div class="rtrack" aria-hidden="true"><i></i></div>
    <ol>${st}<li class="rs coin ${coin ? 'lit' : ''}"><span class="rd" aria-hidden="true">₽</span><span class="rl">Первые деньги</span></li></ol></div>`;
}
const pips = (n, label) => `<span class="pips" role="img" aria-label="${esc(label)}: ${n} из 5">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= n ? 'on' : ''}"></i>`).join('')}</span>`;
function lessonRow(l, s, opts = {}) {
  const sub = s === 'done' ? `Пройден${S.done[l.id].best != null ? `, промпт на ${S.done[l.id].best}` : ''}` : `${l.minutes} мин${l.cards.some(c => c.type === 'mission') ? ', миссия' : ''}`;
  const reason = s === 'stage' ? 'stage' : 'module';
  const act = s === 'plus' || s === 'stage' ? `data-a="paywall" data-v="${reason}"` : s === 'lock' ? `data-a="locked" data-v="${opts.lockMsg || ''}"` : `data-a="lesson" data-v="${l.id}"`;
  const locked = s === 'plus' || s === 'stage';
  return `<button class="lrow ${locked ? 'lock' : s}" ${act} aria-label="${esc(l.title)}${s === 'done' ? ', пройден' : s === 'cur' ? ', следующий урок' : locked ? `, доступен с ${BRAND.plus}` : ', закрыт'}">
    <span class="nd">${s === 'done' ? I.check(14) : s === 'cur' ? I.play(12) : I.lock(12)}</span>
    <span><b>${esc(l.title)}</b><small>${sub}</small></span>
    ${locked ? '<span class="tag-plus">Plus</span>' : s === 'lock' ? '' : `<span class="go">${I.chev()}</span>`}</button>`;
}
function productHero() {
  const p = S.project, done = msCount();
  return `<section class="phero" aria-label="Путь к первым деньгам">
    <div class="ph-top"><div><span class="ph-k">Путь к первым деньгам</span><h2>${p ? esc(p.name) : 'Твой продукт'}</h2></div><button class="btn line small" data-a="tab" data-v="product">Мой продукт</button></div>
    ${routeHtml()}
    <p class="ph-n">${MILESTONES.length ? `Вех выполнено: <b>${done} из ${MILESTONES.length}</b>` : 'Вехи появятся вместе с курсом'}${p?.pain ? `<span class="ph-pain">${esc(p.pain)}</span>` : ''}</p>
  </section>`;
}
// Заметное предложение Plus на пути продукта: этапы 2–5 открываются подпиской (Pro — отдельный ускоритель)
function plusStagesCard() {
  const n = STAGES.length, perMonth = Math.round(PLANS.year.stars / 12);
  return `<section class="block dark plus-stages" aria-label="${esc(BRAND.plus)}"><h3>Этапы 2–${n} — в ${esc(BRAND.plus)}</h3>
    <p>Проверка спроса, MVP с ИИ, первые продажи и рост — без дневного лимита. ${PLANS.month.stars} ⭐ в месяц или ${perMonth} ⭐ в месяц при оплате за год.</p>
    <div style="margin-top:12px"><button class="btn primary" style="background:#fff;color:var(--ink);box-shadow:none" data-a="paywall" data-v="stage">Открыть все этапы</button></div></section>`;
}
function renderStageSec(m) {
  const done = m.lessons.filter(l => S.done?.[l.id]).length, ms = MILESTONES.filter(x => x.stage === m.id), md = ms.filter(x => msDone()[x.id]).length;
  const free = m.id === STAGE_IDS[0];
  const rows = m.lessons.map(l0 => { const l = byId[l0.id]; return lessonRow(l, lessonState(l), { lockMsg: 'stage' }); }).join('');
  let extra = '';
  if (m.id === 'mvp') {
    extra = `<div class="skillup"><h4>${I.wand(16)}Прокачать навык</h4><p>Для MVP пригодятся приёмы из «Навыков ИИ»: промпт как ТЗ, модели, свои агенты.</p>
      <div class="chips">${SKILL_MODS.map(sm => `<button class="chip small" data-a="skill-mod" data-v="${esc(sm.id)}"><span aria-hidden="true">${esc(sm.emoji || '')}</span>${esc(sm.title)}</button>`).join('')}</div></div>
      ${PRO_MOD ? `<div class="accel"><p class="accel-k">${I.rocket(16)}Ускоритель этапа</p>${renderProMod(PRO_MOD)}</div>` : ''}`;
  } else if (m.id === 'money' && PRO_MOD && !S.pro) {
    extra = `<button class="accel-line" data-a="pro">${I.star(16)}<span><b>Оплата звёздами уже готова</b><small>Шаблон мини-приложения в ${esc(PLANS.pro.title)}</small></span><span class="go">${I.chev()}</span></button>`;
  }
  return `<section class="mod stage" id="st-${esc(m.id)}" aria-label="Этап ${m.si + 1}: ${esc(m.title)}">
    <div class="mod-h"><span class="mod-e" aria-hidden="true">${esc(m.emoji || '')}</span><div><span class="st-k">Этап ${m.si + 1} из ${STAGES.length}${free ? ', бесплатно' : ''}</span><h3>${esc(m.title)}</h3><p>${esc(m.desc || '')}</p></div><span class="cnt">${done} из ${m.lessons.length}</span></div>
    ${ms.length ? `<button class="st-ms" data-a="tab" data-v="product"><span class="pips sm" aria-hidden="true">${ms.map(x => `<i class="${msDone()[x.id] ? 'on' : ''}"></i>`).join('')}</span>Вехи этапа: ${md} из ${ms.length}</button>` : ''}
    <div class="rail">${rows}</div>${extra}</section>`;
}
const P_TIPS = [
  ['think', 'Спрашивай о прошлом: «как решали в последний раз?»'],
  ['idle', 'Одна веха в неделю — уже движение'],
  ['happy', 'Проверять дёшево — нормально. Дорого — ошибаться поздно'],
  ['wow', 'Первая оплата важнее красивого логотипа'],
  ['idle', 'Цифры недели — в «Моём продукте». Даже нули'],
];
function renderStages() {
  const t = !nextStage() ? ['party', 'Все уроки пути пройдены. Теперь — цифры и вехи']
    : S.doneToday ? ['party', `Шаг на сегодня сделан! Серия ${S.streak} ${plural(S.streak, ['день', 'дня', 'дней'])}`] : P_TIPS[Math.floor(Date.parse(dayOf()) / 864e5) % P_TIPS.length];
  if (!STAGES.length) return `${topbar()}<div class="empty">${M('think', 88)}<h3>Этапы готовятся</h3><p>Пока загляни в «Навыки ИИ».</p></div>`;
  return `${topbar()}<div class="daytip">${tolya(t[0], 48, t[1])}</div>${productHero()}${todayCard()}${STAGES.map((m, i) => renderStageSec(m) + (i === 0 && !S.premium ? plusStagesCard() : '')).join('')}`;
}
// «Навыки ИИ»: справочник (вариант saas) или путь трека «ИИ» (вариант tracks)
function renderSkills() {
  const mods = SKILL_MODS.map(m => {
    const done = m.lessons.filter(l => S.done?.[l.id]).length;
    return `<section class="mod" id="mod-${esc(m.id)}" aria-label="${esc(m.title)}"><div class="mod-h"><span class="mod-e" aria-hidden="true">${esc(m.emoji || '')}</span><div><h3>${esc(m.title)}</h3><p>${esc(m.desc || '')}</p></div><span class="cnt">${done} из ${m.lessons.length}</span></div>
      <div class="rail">${m.lessons.map(l0 => { const l = byId[l0.id]; return lessonRow(l, lessonState(l)); }).join('')}</div></section>`;
  }).join('');
  return `${topbar()}<h1 class="page-h">Навыки ИИ</h1>
    <p class="page-p">${VARIANT === 'saas' ? 'Справочник: открывай модуль, когда навык нужен продукту. Модули — в любом порядке, первый бесплатный.' : 'Уроки трека «ИИ». Пригодятся, чтобы собрать MVP без команды.'}</p>
    ${VARIANT === 'saas' ? `<button class="sb-entry" data-a="tab" data-v="sandbox"><span class="pi">${I.sand(22)}</span><span><b>Песочница</b><small>Вставь свой промпт — подсвечу, чего не хватает, и перепишу</small></span><span class="go">${I.chev()}</span></button>` : ''}
    ${mods}`;
}
// ---------- «Мой продукт» ----------
const METRICS = [['wants', 'Заявки «хочу»', 'заявок'], ['paying', 'Платящие', 'платящих'], ['revenue', 'Выручка, ₽', '₽']];
const mondayLocal = (k = 0) => { const d = new Date(Date.parse(dayOf()) - 7 * k * 864e5); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); };
const shortDay = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const numDay = (iso) => `${+iso.slice(8)}.${iso.slice(5, 7)}`;
const fmtN = (n) => Number(n || 0).toLocaleString('ru-RU');
function projectCard() {
  const p = S.project || {}, e = ui.pj.edit || !S.project, er = ui.pj.err || {};
  if (e) {
    const f = ui.pj.form || { name: p.name || '', pain: p.pain || '', audience: p.audience || '' };
    const fld = (k, label, max, ph, area) => `<label class="pf" for="pj-${k}"><span class="pl">${label}<span class="pc" id="pjc-${k}">${(f[k] || '').length}/${max}</span></span>
      ${area ? `<textarea id="pj-${k}" maxlength="${max}" rows="2" placeholder="${ph}" ${er.field === k ? 'aria-invalid="true"' : ''}>${esc(f[k])}</textarea>` : `<input id="pj-${k}" maxlength="${max}" placeholder="${ph}" value="${esc(f[k])}" ${er.field === k ? 'aria-invalid="true"' : ''}>`}
      ${er.field === k ? `<span class="perr" role="alert">${esc(er.message)}</span>` : ''}</label>`;
    return `<section class="pcard editing" aria-label="Карточка проекта">
      ${fld('name', 'Название', Project.LIMITS.name, 'Например: бот записи для салонов')}
      ${fld('pain', 'Какую боль решает', Project.LIMITS.pain, 'Что бесит клиента и сколько это ему стоит', true)}
      ${fld('audience', 'Для кого', Project.LIMITS.audience, 'Кто страдает и кто платит')}
      <div class="row" style="margin-top:4px"><button class="btn primary small" style="flex:1" data-a="pj-save">Сохранить</button>${S.project ? '<button class="btn line small" data-a="pj-cancel">Отмена</button>' : ''}</div></section>`;
  }
  const idea = p.idea;
  return `<section class="pcard" aria-label="Карточка проекта">
    <div class="pc-h"><h2>${esc(p.name)}</h2><button class="btn text" data-a="pj-edit" aria-label="Изменить карточку проекта">Изменить</button></div>
    <dl><div><dt>Какую боль решает</dt><dd>${p.pain ? esc(p.pain) : '<span class="muted">Опиши боль — это главное поле</span>'}</dd></div><div><dt>Для кого</dt><dd>${p.audience ? esc(p.audience) : '<span class="muted">Кто страдает и кто платит</span>'}</dd></div></dl>
    ${idea?.scores ? `<div class="pc-sc"><span>Боль ${pips(idea.scores.pain, 'Боль')}</span><span>Кто заплатит ${pips(idea.scores.pay, 'Кто заплатит')}</span><span>Как дотянуться ${pips(idea.scores.reach, 'Как дотянуться')}</span></div>` : ''}
  </section>`;
}
function milestonesHtml() {
  if (!MILESTONES.length) return '';
  const d = msDone();
  return `<section class="pblock" aria-labelledby="msH"><h3 id="msH">Вехи</h3><p class="pb-p">Отмечай, когда сделал на самом деле. Вехи двигают маршрут к первым деньгам.</p>
    ${STAGES.map(m => { const ms = MILESTONES.filter(x => x.stage === m.id); if (!ms.length) return ''; return `<div class="msg"><h4><span aria-hidden="true">${esc(m.emoji || '')}</span>${esc(m.title)}</h4>
      ${ms.map(x => `<button class="chk ms" role="checkbox" aria-checked="${!!d[x.id]}" data-a="ms-toggle" data-v="${esc(x.id)}"><span class="box" aria-hidden="true">${d[x.id] ? I.check(13) : ''}</span><span><b>${esc(x.title)}</b>${x.hint ? `<small>${esc(x.hint)}</small>` : ''}</span></button>`).join('')}</div>`; }).join('')}
  </section>`;
}
function chartHtml() {
  const k = ui.pj.metric, W = (S.project?.weeks || []), by = Object.fromEntries(W.map(w => [w.week, w]));
  if (!W.length) return `<div class="ch-empty">${I.flag(18)}Внеси цифры за эту неделю — здесь появится график по неделям</div>`;
  const weeks = Array.from({ length: 8 }, (_, i) => mondayLocal(7 - i));
  const vals = weeks.map(w => by[w]?.[k] ?? null), max = Math.max(1, ...vals.map(v => v || 0)), [, label, unit] = METRICS.find(m => m[0] === k);
  const last = vals.map((v, i) => v != null ? i : -1).filter(i => i >= 0).at(-1);
  const read = ui.pj.hover != null ? ui.pj.hover : last;
  const ro = read != null && read >= 0 ? `${weeks[read] === mondayLocal() ? 'Эта неделя' : `Неделя с ${shortDay(weeks[read])}`}: <b>${vals[read] == null ? 'нет данных' : `${fmtN(vals[read])} ${unit}`}</b>` : '';
  return `<div class="chart" role="group" aria-label="${esc(label)} по неделям">
    <p class="ch-read" id="chRead" aria-live="polite">${ro}</p>
    <div class="bars">${weeks.map((w, i) => { const v = vals[i]; const h = v ? Math.max(4, Math.round(v / max * 100)) : 0;
      return `<button class="bar ${v == null ? 'none' : ''} ${i === read ? 'sel' : ''}" data-a="bar" data-v="${i}" aria-label="${w === mondayLocal() ? 'Эта неделя' : `Неделя с ${shortDay(w)}`}: ${v == null ? 'нет данных' : `${fmtN(v)} ${unit}`}"><span class="bv" style="height:${h}%">${i === last && v ? `<em>${fmtN(v)}</em>` : ''}</span><span class="bl">${w === mondayLocal() ? 'эта' : numDay(w)}</span></button>`; }).join('')}</div>
    <table class="sr"><caption>${esc(label)} по неделям</caption><tbody>${W.slice(-8).map(w => `<tr><th>${shortDay(w.week)}</th><td>${fmtN(w.wants)}</td><td>${fmtN(w.paying)}</td><td>${fmtN(w.revenue)}</td></tr>`).join('')}</tbody></table></div>`;
}
function metricsHtml() {
  const wk = mondayLocal(), cur = (S.project?.weeks || []).find(w => w.week === wk) || { wants: 0, paying: 0, revenue: 0 };
  const f = ui.pj.wk && ui.pj.wk.week === wk ? ui.pj.wk : (ui.pj.wk = { week: wk, ...cur, dirty: false });
  const er = ui.pj.werr || {};
  return `<section class="pblock" aria-labelledby="mtH"><h3 id="mtH">Цифры недели</h3><p class="pb-p">Неделя с ${shortDay(wk)}. Вноси сам, честно — даже нули.</p>
    <div class="mets">${METRICS.map(([k, label]) => `<label class="met" for="mt-${k}"><span>${label}</span>
      <span class="stp"><button type="button" data-a="mt-step" data-v="${k}:-1" aria-label="${label}: меньше">−</button><input id="mt-${k}" inputmode="numeric" pattern="[0-9]*" value="${f[k]}" ${er.field === k ? 'aria-invalid="true"' : ''}><button type="button" data-a="mt-step" data-v="${k}:1" aria-label="${label}: больше">+</button></span></label>`).join('')}</div>
    ${er.message ? `<p class="perr" role="alert">${esc(er.message)}</p>` : ''}
    <button class="btn primary small" style="width:100%;margin-top:10px" data-a="mt-save" ${f.dirty ? '' : 'disabled'}>Сохранить неделю</button>
    <div class="seg ch-seg" role="group" aria-label="Что показать на графике">${METRICS.map(([k, label]) => `<button data-a="mt-show" data-v="${k}" aria-pressed="${ui.pj.metric === k}">${{ wants: 'Заявки', paying: 'Платящие', revenue: 'Выручка' }[k]}</button>`).join('')}</div>
    ${chartHtml()}</section>`;
}
function renderProduct() {
  const nl = nextStage();
  return `${topbar()}<h1 class="page-h">Мой продукт</h1>
    ${S.project ? '' : `<p class="page-p">Назови проект — даже рабочее название подойдёт. Его можно поменять в любой момент.</p>`}
    ${projectCard()}
    ${S.project ? `<section class="pblock route-b" aria-label="Путь к первым деньгам"><div class="rb-h"><h3>Путь к первым деньгам</h3><b>${msCount()} из ${MILESTONES.length}</b></div>${routeHtml('lg')}
      ${nl ? `<button class="btn line small" style="width:100%;margin-top:12px" data-a="${lessonState(nl) === 'stage' ? 'paywall' : 'lesson'}" data-v="${lessonState(nl) === 'stage' ? 'stage' : nl.id}">${I.play()}Следующий шаг: ${esc(nl.title)}</button>` : ''}</section>
    ${milestonesHtml()}${metricsHtml()}` : ''}`;
}
async function saveProject(body, { quiet } = {}) {
  try { const r = await api.project(body); S = r.state || { ...S, project: r.project }; if (r.project) S.project = r.project; return true; }
  catch (e) { if (e.code === 400) return e; if (!quiet) toast('Не сохранилось. Проверь интернет'); return false; }
}
async function pjSave() {
  const f = ui.pj.form || {}; ui.pj.err = null;
  const r = await saveProject({ name: f.name ?? S.project?.name ?? '', pain: f.pain ?? S.project?.pain ?? '', audience: f.audience ?? S.project?.audience ?? '' });
  if (r === true) { haptic.ok(); ui.pj.edit = false; ui.pj.form = null; render(); toast('Карточка сохранена'); }
  else if (r && r.code === 400) { haptic.bad(); ui.pj.err = { field: r.field, message: r.message }; render(); $(`#pj-${r.field}`)?.focus(); }
}
async function msToggle(id) {
  const d = { ...msDone() }; const on = !d[id]; if (on) d[id] = Date.now(); else delete d[id];
  const prev = S.project; S.project = { ...S.project, milestones: d }; haptic.sel(); render();
  const r = await saveProject({ milestones: Object.keys(d) });
  if (r !== true) { S.project = prev; render(); if (r?.code === 400) toast(r.message); return; }
  if (on) { const m = MILESTONES.find(x => x.id === id); if (m?.stage === 'money' && MILESTONES.filter(x => x.stage === 'money')[0]?.id === id) { confetti(140); haptic.heavy(); toast('Первые деньги! Это главная веха пути'); } else haptic.ok(); }
  $(`[data-a="ms-toggle"][data-v="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
}
async function mtSave() {
  const f = ui.pj.wk; ui.pj.werr = null;
  const num = (v) => /^\d+$/.test(String(v).trim()) ? Number(String(v).trim()) : NaN;
  const body = { week: f.week, wants: num(f.wants), paying: num(f.paying), revenue: num(f.revenue) };
  const r = await saveProject({ week: body });
  if (r === true) { haptic.ok(); ui.pj.wk = null; ui.pj.hover = null; render(); toast('Неделя сохранена'); }
  else if (r && r.code === 400) { haptic.bad(); ui.pj.werr = { field: r.field, message: `${METRICS.find(m => m[0] === r.field)?.[1] || 'Неделя'}: ${r.message.toLowerCase()}` }; render(); }
}

// ---------- онбординг трека «Продукт»: что бесит → 3 идеи → выбрать → «Мой продукт» ----------
const OB_EX = ['Веду маникюрный кабинет, записи теряются в трёх мессенджерах', 'Репетитор по математике, проверка домашек съедает вечера', 'Селлер на маркетплейсе, не успеваю отвечать на отзывы'];
const OB_THINK_P = ['Ищу, что повторяется и стоит денег', 'Прикидываю, кто за это заплатит', 'Смотрю, где этих людей найти'];
const obDots = (i, n = 3) => `<div class="dots" aria-label="Шаг ${i + 1} из ${n}">${Array.from({ length: n }, (_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>`;
const obTop = (i, n) => `<div class="topbar"><span class="wordmark">${BRAND.name}</span><span class="sp"></span>${obDots(i, n)}</div>`;
function renderObTrack() {
  const o = ui.ob;
  $('#app').innerHTML = `<div class="ob fade-in"><div class="body">${obTop(0, 4)}${demoBar(false)}
    <h1 style="margin-top:22px">Что хочешь получить?</h1><div style="margin-top:12px">${tolya('happy', 52, 'Выбери цель — трек можно сменить в профиле')}</div>
    <div class="choices" role="group" aria-label="Трек">
      <button class="choice" data-a="ob-track" data-v="ai" aria-pressed="${o.flow === 'ai'}"><span class="ci">${I.cap()}</span><span><b>Научиться работать с ИИ</b><span>Промпты, выбор модели, документы, картинки, свои агенты</span></span></button>
      <button class="choice prod" data-a="ob-track" data-v="product" aria-pressed="${o.flow === 'product'}"><span class="ci">${I.rocket()}</span><span><b>Запустить свой продукт</b><span>Идея, проверка спроса, MVP на ИИ, первые деньги</span></span></button>
    </div></div></div>`;
  setBack(null);
}
function ideaCard(x, i, sel, best) {
  const sc = x.scores;
  return `<button class="idea" data-a="ob-pick" data-v="${i}" aria-pressed="${sel}" style="--i:${i}">
    <span class="id-h"><b>${esc(x.title)}</b>${best ? '<span class="id-best">Сильнее всего</span>' : ''}</span>
    <span class="id-pain">${esc(x.pain)}</span>
    <span class="id-rows">
      <span class="id-r"><span class="id-l">Боль</span>${pips(sc.pain, 'Боль')}</span>
      <span class="id-r"><span class="id-l">Кто заплатит</span>${pips(sc.pay, 'Кто заплатит')}<span class="id-t">${esc(x.payer)}</span></span>
      <span class="id-r"><span class="id-l">Как дотянуться</span>${pips(sc.reach, 'Как дотянуться')}<span class="id-t">${esc(x.reach)}</span></span>
    </span>${x.price ? `<span class="id-price">${esc(x.price)}</span>` : ''}</button>`;
}
function renderObProduct() {
  const o = ui.ob, n = VARIANT === 'tracks' ? 4 : 3, off = VARIANT === 'tracks' ? 1 : 0;
  const back = () => { if (o.pstep === 'ask') { if (VARIANT === 'tracks') { o.flow = null; renderOnboarding(); } } else { o.pstep = o.pstep === 'time' ? 'ideas' : 'ask'; renderOnboarding(); } };
  if (o.pstep === 'ask') {
    $('#app').innerHTML = `<div class="ob fade-in"><div class="body">${obTop(off, n)}${VARIANT === 'saas' ? demoBar(false) : ''}
      <h1 style="margin-top:18px">Чем ты занимаешься и что бесит в работе?</h1>
      <div style="margin:12px 0 14px">${tolya('idle', 52, 'Опиши как есть. За 40 секунд сделаю из этого три идеи продукта')}</div>
      <div class="editor"><label class="sr" for="obText">Чем занимаешься и что бесит</label><textarea id="obText" maxlength="500" placeholder="Например: веду маникюрный кабинет, записи теряются в трёх мессенджерах">${esc(o.text || '')}</textarea><span class="cnt" id="obCnt">${(o.text || '').length}</span></div>
      <p class="ob-ex-h">Или возьми пример</p>
      <div class="ob-ex" role="group" aria-label="Примеры">${OB_EX.map((t, i) => `<button class="chip small" data-a="ob-ex" data-v="${i}">${esc(t)}</button>`).join('')}</div>
      </div><div class="foot"><button class="btn primary" data-a="ob-ideas" ${(o.text || '').trim().length < 10 ? 'disabled' : ''}>${I.ai(18)}Придумать 3 идеи</button></div></div>`;
    setBack(VARIANT === 'tracks' ? back : null); return;
  }
  if (o.pstep === 'think') {
    $('#app').innerHTML = `<div class="ob"><div class="body">${obTop(off, n)}
      <div class="busy think" role="status" aria-live="polite">${M('think', 120)}
        <div class="steps">${OB_THINK_P.map((t, i) => `<span class="${i < o.thinkI ? 'done' : i === o.thinkI ? 'on' : ''}">${i < o.thinkI ? I.check(14) : ''}${t}</span>`).join('')}</div>
        <div class="thinkbar" aria-hidden="true"><i style="width:${Math.round((o.thinkI + 1) / OB_THINK_P.length * 100)}%"></i></div>
        <p class="muted" style="font-size:13px">${S?.demo ? 'Демо: идеи из заготовки' : 'Обычно до 40 секунд'}</p></div></div></div>`;
    setBack(null); return;
  }
  if (o.pstep === 'ideas') {
    const best = o.ideas.reduce((b, x, i) => x.total > o.ideas[b].total ? i : b, 0);
    $('#app').innerHTML = `<div class="ob fade-in"><div class="body">${obTop(off + 1, n)}
      <h1 style="margin-top:18px">Три идеи из твоей работы</h1>
      <p class="ob-lead" style="margin-top:8px">Оценка от 1 до 5: больше точек — проще начать. Выбери одну, её можно доработать потом.</p>
      <div class="ideas" role="group" aria-label="Идеи">${o.ideas.map((x, i) => ideaCard(x, i, o.pick === i, i === best)).join('')}</div>
      <p class="honest">${I.bulb(18)}<span>Большинство идей не взлетает с первого раза. Мы научим проверять быстро и дёшево.</span></p>
      </div><div class="foot"><div class="stack"><button class="btn primary" data-a="ob-take" ${o.pick == null ? 'disabled' : ''}>Сделать моим продуктом</button><button class="btn text" style="width:100%" data-a="ob-reask">Описать по-другому</button></div></div></div>`;
    setBack(back); return;
  }
  const T = [['09:00', 'утром'], ['13:00', 'в обед'], ['19:00', 'вечером'], ['22:00', 'перед сном']];
  $('#app').innerHTML = `<div class="ob fade-in"><div class="body">${obTop(off + 2, n)}
    <h1 style="margin-top:22px">Когда напоминать о следующем шаге?</h1><div style="margin-top:12px">${tolya('idle', 52, 'Один шаг в день по 5 минут. Напишу один раз, без спама')}</div>
    <div class="times" role="group" aria-label="Время напоминания">${T.map(([t, s]) => `<button class="time" data-a="ob-time" data-v="${t}" aria-pressed="${o.reminder === t}">${t}<small>${s}</small></button>`).join('')}
    <button class="time wide" data-a="ob-time" data-v="" aria-pressed="${o.reminder === null}">Без напоминаний</button></div>
  </div><div class="foot"><button class="btn primary" data-a="ob-pfinish" ${o.reminder === undefined ? 'disabled' : ''}>Открыть «Мой продукт»</button></div></div>`;
  setBack(back);
}
async function obIdeas() {
  const o = ui.ob, text = (o.text || '').trim(); if (text.length < 10 || o.busy) return;
  o.busy = true; o.pstep = 'think'; o.thinkI = 0; haptic.mid(); renderOnboarding();
  const tick = setInterval(() => { if (o.pstep !== 'think') return clearInterval(tick); if (o.thinkI < OB_THINK_P.length - 1) { o.thinkI++; renderOnboarding(); } }, S?.demo ? 850 : 9000);
  try {
    const r = await api.ideas(text);
    o.ideas = r.ideas; o.pick = null; o.thinkI = OB_THINK_P.length;
    if (o.pstep === 'think') { renderOnboarding(); await new Promise(res => setTimeout(res, reduced() ? 0 : 350)); }
    o.pstep = 'ideas'; haptic.ok(); renderOnboarding(); scrollTo(0, 0);
  } catch (e) {
    o.pstep = 'ask'; renderOnboarding();
    if (e.code === 402) showPaywall('ideas', e.resetAt); else if (e.code === 429 && e.reason === 'rate') rateToast(e); else toast('Не получилось. Проверь интернет и попробуй ещё раз');
  } finally { clearInterval(tick); o.busy = false; }
}
async function obPFinish() {
  const o = ui.ob, x = o.ideas?.[o.pick]; const btn = $('[data-a="ob-pfinish"]'); if (btn) btn.disabled = true;
  const project = x ? { name: x.title.slice(0, Project.LIMITS.name), pain: x.pain.slice(0, Project.LIMITS.pain), audience: x.payer.slice(0, Project.LIMITS.audience), idea: x } : undefined;
  try { S = await api.onboard({ goal: 'business', reminder: o.reminder || null, track: 'product', project }); }
  catch { toast('Не сохранилось. Проверь интернет'); if (btn) btn.disabled = false; return; }
  ui.ob = null; ui.tab = 'product'; haptic.ok(); confetti(90); render(); scrollTo(0, 0);
  toast('Идея сохранена в «Мой продукт»');
}

// ======================================================================
// RENDER + EVENTS
// ======================================================================
function render() {
  if (ui.ob) return renderOnboarding();
  if (ui.L) return renderLesson();
  if (ui.cert) return renderCert();
  if (ui.sum) return renderSummary();
  if (ui.tab === 'product' && !isProduct()) ui.tab = 'path';
  const body = ui.tab === 'path' ? renderPath() : ui.tab === 'product' ? renderProduct() : ui.tab === 'skills' ? renderSkills() : ui.tab === 'tools' ? renderTools() : ui.tab === 'sandbox' ? renderSandbox() : renderMe();
  $('#app').className = 'app';
  $('#app').innerHTML = `<main class="fade-in">${body}</main>${tabs()}`;
  setBack(ui.tab !== 'path' ? () => { ui.tab = VARIANT === 'saas' && ui.tab === 'sandbox' ? 'skills' : 'path'; render(); } : null);
  const rt = $('#remTime'); if (rt) rt.addEventListener('change', async () => { try { S = await api.settings({ reminder: rt.value || null }); toast(rt.value ? `Напомню в ${rt.value}` : 'Напоминания выключены'); } catch { toast('Не сохранилось. Проверь интернет'); } });
}
document.addEventListener('input', (e) => {
  if (e.target.id === 'prText' && ui.L?.prac) {
    const P = ui.L.prac; P.text = e.target.value; $('#prCnt').textContent = P.text.length;
    const b = $('[data-a="practice"]'); if (b) b.disabled = P.text.trim().length < 10;
  }
  if (e.target.id === 'obText' && ui.ob) {
    ui.ob.text = e.target.value; $('#obCnt').textContent = ui.ob.text.length;
    const b = $('[data-a="ob-ideas"]'); if (b) b.disabled = ui.ob.text.trim().length < 10;
  }
  if (/^pj-(name|pain|audience)$/.test(e.target.id)) {
    const k = e.target.id.slice(3); ui.pj.form ||= { name: S.project?.name || '', pain: S.project?.pain || '', audience: S.project?.audience || '' };
    ui.pj.form[k] = e.target.value; const c = $('#pjc-' + k); if (c) c.textContent = `${e.target.value.length}/${Project.LIMITS[k]}`;
  }
  if (/^mt-(wants|paying|revenue)$/.test(e.target.id) && ui.pj.wk) {
    ui.pj.wk[e.target.id.slice(3)] = e.target.value.replace(/\D/g, '').slice(0, 9); ui.pj.wk.dirty = true;
    if (e.target.value !== ui.pj.wk[e.target.id.slice(3)]) e.target.value = ui.pj.wk[e.target.id.slice(3)];
    const b = $('[data-a="mt-save"]'); if (b) b.disabled = false;
  }
  if (e.target.id === 'tlQ') { ui.tl.q = e.target.value; ui.tl.open = null; const box = $('#tlList'); if (box) box.innerHTML = toolList(); }
  if (e.target.id === 'sbText') {
    ui.sb.text = e.target.value; store.set('tolk-sandbox', ui.sb.text);
    $('#sbCnt').textContent = ui.sb.text.length; $('#sbAnl').innerHTML = anlHtml(ui.sb.text);
    const tip = $('#sbTip'), nt = sbTip(ui.sb.text); if (tip && tip.dataset.last !== nt) { tip.innerHTML = nt; tip.dataset.last = nt; }
    const b = $('[data-a="improve"]'); if (b) b.disabled = ui.sb.text.trim().length < 3 || ui.sb.busy;
  }
});
async function onClick(e) {
  const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  const a = el.dataset.a, v = el.dataset.v;
  const sh = el.closest('.sheet');
  switch (a) {
    case 'ob-add': obAdd(+v); break;
    case 'ob-view': haptic.sel(); ui.ob.view = v; renderOnboarding(); break;
    case 'ob-next': haptic.tap(); ui.ob.step = 1; renderOnboarding(); scrollTo(0, 0); break;
    case 'ob-goal': haptic.sel(); ui.ob.goal = v; renderOnboarding(); setTimeout(() => { ui.ob.step = 2; renderOnboarding(); }, 200); break;
    case 'ob-time': haptic.sel(); ui.ob.reminder = v || null; renderOnboarding(); break;
    case 'ob-finish': finishOnboarding(); break;
    case 'tab': if (ui.tab !== v) { haptic.sel(); ui.tab = v; render(); scrollTo(0, 0); } break;
    case 'lesson': startLesson(v); break;
    case 'locked': haptic.warn(); toast(v === 'stage' ? 'Этапы идут по порядку: сначала предыдущий урок' : 'Откроется после предыдущего урока'); break;
    case 'paywall': haptic.tap(); showPaywall(v); break;
    case 'sel': if (ui.L.phase === 'q') { haptic.sel(); ui.L.sel = ui.L.l.cards[ui.L.i].type === 'quiz' ? +v : v; renderLesson(); } break;
    case 'cmp-open': e.stopPropagation(); ui.L.open[v] = true; renderLesson(); break;
    case 'pick': haptic.sel(); ui.L.ord.pool = ui.L.ord.pool.filter(k => k !== +v); ui.L.ord.picked.push(+v); renderLesson(); break;
    case 'unpick': haptic.sel(); ui.L.ord.picked = ui.L.ord.picked.filter(k => k !== +v); ui.L.ord.pool.push(+v); renderLesson(); break;
    case 'check': checkCard(); break;
    case 'next': nextCard(); break;
    case 'hint': haptic.tap(); ui.L.prac.hint = true; renderLesson(); $('#prText')?.focus(); break;
    case 'practice': runPractice(); break;
    case 'retry': haptic.tap(); ui.L.phase = 'q'; ui.L.prac.sample = false; renderLesson(); scrollTo(0, 0); $('#prText')?.focus({ preventScroll: true }); break;
    case 'show-sample': haptic.tap(); ui.L.prac.sample = true; renderLesson(); setTimeout(() => $('.sample')?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }), 50); break;
    case 'skip-sample': { const c = ui.L.l.cards[ui.L.i]; ui.L.prac.res = { score: 0, items: c.rubric.map(r => ({ id: r.id, text: r.text, pass: false, tip: r.tip || '' })), output: c.weakOutput, outputSource: 'demo' }; ui.L.prac.sent = ui.L.prac.text || '—'; ui.L.prac.sample = true; ui.L.phase = 'result'; renderLesson(); break; }
    case 'exit': showExit(); break;
    case 'exit-yes': closeSheet(true); ui.L = null; setBack(null); render(); break;
    case 'sum-done': ui.sum = null; ui.tab = 'path'; render(); scrollTo(0, 0); break;
    case 'go-sandbox': closeSheet(true); ui.sum = null; ui.L = null; ui.tab = 'sandbox'; render(); scrollTo(0, 0); break;
    case 'tpl': haptic.sel(); ui.sb.text = TPLS[+v][1]; ui.sb.res = null; store.set('tolk-sandbox', ui.sb.text); render(); break;
    case 'improve': doImprove(); break;
    case 'sb-copy': Promise.resolve().then(() => navigator.clipboard.writeText(ui.sb.res.prompt)).then(() => toast('Промпт скопирован'), () => toast('Не удалось скопировать: выдели текст вручную')); haptic.ok(); break;
    case 'sb-use': ui.sb.text = ui.sb.res.prompt; ui.sb.res = null; store.set('tolk-sandbox', ui.sb.text); render(); toast('Подставили. Замени [скобки] на свои детали'); $('#sbText')?.focus(); break;
    case 'set-goal': haptic.sel(); try { S = await api.settings({ goal: v }); render(); } catch { toast('Не сохранилось'); } break;
    case 'plan': sh?._plan?.(v); break;
    case 'buy': sh?._buy?.(); break;
    case 'invite': invite(); break;
    case 'demo-day': DemoAPI.nextDay(); S = await api.auth(); render(); toast('Демо: новый день, лимиты обновились'); break;
    case 'demo-reset': DemoAPI.reset(); break;
    case 'close': closeSheet(); break;
    case 'ext': haptic.tap(); if (IN_TG && tg.openLink) { e.preventDefault(); try { tg.openLink(el.href); } catch {} } break;
    case 'tl-cat': haptic.sel(); ui.tl.cat = v; ui.tl.open = null; render(); break;
    case 'tl-ru': haptic.sel(); ui.tl.ru = !ui.tl.ru; ui.tl.open = null; render(); break;
    case 'tl-open': haptic.tap(); ui.tl.open = ui.tl.open === v ? null : v; { const box = $('#tlList'); if (box) box.innerHTML = toolList(); $(`[data-a="tl-open"][data-v="${CSS.escape(v)}"]`)?.focus({ preventScroll: true }); } break;
    case 'tl-reset': haptic.tap(); ui.tl = { q: '', cat: '', ru: false, open: null }; render(); break;
    case 'mis-check': { if (ui.L.phase === 'fb') break; haptic.sel(); const k = +v, ch = ui.L.mis.checked; ui.L.mis.checked = ch.includes(k) ? ch.filter(x => x !== k) : [...ch, k]; renderLesson(); $(`[data-a="mis-check"][data-v="${k}"]`)?.focus({ preventScroll: true }); break; }
    case 'mis-done': missionDoneClick(); break;
    case 'mis-skip': haptic.tap(); ui.L.marks[ui.L.i] = null; nextCard(); break;
    case 'final-locked': haptic.warn(); toast(FINAL_ORDER.indexOf(v) > 0 ? 'Сначала пройди предыдущий урок финала' : 'Финал откроется, когда пройдёшь хотя бы урок в каждом модуле'); break;
    case 'final-peek': { haptic.tap(); DemoAPI.peekFinal?.(); const id = FINAL_ORDER.find(x => !S.done?.[x]) || FINAL_ORDER[0]; if (id) startLesson(id); break; }
    case 'cert': haptic.mid(); closeSheet(true); ui.sum = null; ui.cert = true; render(); scrollTo(0, 0); if (!reduced()) setTimeout(() => confetti(120), 150); break;
    case 'cert-share': shareCert(); break;
    case 'pro': haptic.tap(); showPro(); break;
    case 'buy-pro': buyPro(); break;
    case 'pro-kit': resendKit(el); break;
    case 'pro-go': haptic.tap(); goPro(); break;
    case 'cert-close': ui.cert = false; ui.tab = 'path'; render(); scrollTo(0, 0); break;
    case 'ob-track': haptic.sel(); ui.ob.flow = v; ui.ob.step = 0; ui.ob.pstep = 'ask'; renderOnboarding(); scrollTo(0, 0); break;
    case 'ob-ex': haptic.sel(); ui.ob.text = OB_EX[+v]; renderOnboarding(); break;
    case 'ob-ideas': obIdeas(); break;
    case 'ob-pick': haptic.sel(); ui.ob.pick = +v; renderOnboarding(); $(`[data-a="ob-pick"][data-v="${+v}"]`)?.focus({ preventScroll: true }); break;
    case 'ob-take': haptic.tap(); ui.ob.pstep = 'time'; renderOnboarding(); scrollTo(0, 0); break;
    case 'ob-reask': haptic.tap(); ui.ob.pstep = 'ask'; renderOnboarding(); break;
    case 'ob-pfinish': obPFinish(); break;
    case 'pj-edit': haptic.tap(); ui.pj.edit = true; ui.pj.err = null; ui.pj.form = null; render(); $('#pj-name')?.focus(); break;
    case 'pj-cancel': ui.pj.edit = false; ui.pj.form = null; ui.pj.err = null; render(); break;
    case 'pj-save': pjSave(); break;
    case 'ms-toggle': msToggle(v); break;
    case 'mt-step': { const [k, d] = v.split(':'); const f = ui.pj.wk; const n = Math.max(0, (parseInt(f[k], 10) || 0) + Number(d) * (k === 'revenue' ? 100 : 1)); f[k] = String(n); f.dirty = true; haptic.sel(); const inp = $('#mt-' + k); if (inp) inp.value = f[k]; const b = $('[data-a="mt-save"]'); if (b) b.disabled = false; break; }
    case 'mt-save': mtSave(); break;
    case 'mt-show': haptic.sel(); ui.pj.metric = v; ui.pj.hover = null; render(); $(`[data-a="mt-show"][data-v="${v}"]`)?.focus({ preventScroll: true }); break;
    case 'bar': ui.pj.hover = +v; { const c = $('.chart'); if (c) c.outerHTML = chartHtml(); $(`[data-a="bar"][data-v="${+v}"]`)?.focus({ preventScroll: true }); } break;
    case 'skill-mod': haptic.tap(); ui.tab = 'skills'; render(); setTimeout(() => $('#mod-' + CSS.escape(v))?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }), 60); break;
    case 'set-track': if (v === S.track) break; haptic.sel(); try { S = await api.settings({ track: v }); ui.tab = 'me'; render(); toast(v === 'product' ? 'Трек: «Запустить свой продукт»' : 'Трек: «Научиться работать с ИИ»'); if (v === 'product' && !S.project) { ui.tab = 'product'; render(); } } catch { toast('Не сохранилось'); } break;
    case 'go-product': closeSheet(true); ui.sum = null; ui.L = null; ui.tab = 'product'; render(); scrollTo(0, 0); break;
  }
}
document.addEventListener('click', (e) => { if (!e.target.closest('.sheet')) onClick(e); });
// график недель: наведение мышью показывает значение в строке над графиком (на телефоне — тап по столбцу)
document.addEventListener('pointerover', (e) => { const b = e.target.closest?.('.bar'); const r = $('#chRead'); if (b && r && e.pointerType === 'mouse') r.innerHTML = esc(b.getAttribute('aria-label')).replace(/: (.+)$/, ': <b>$1</b>'); });
document.addEventListener('keydown', (e) => {
  if (sheetOpen()) { if (e.key === 'Escape') closeSheet(); return; }
  const t = e.target;
  if ((e.key === 'Enter' || e.key === ' ') && t.matches?.('[role="radio"][data-a], .more[data-a]') && t.tagName !== 'BUTTON') { e.preventDefault(); t.click(); return; }
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
    if (t.id === 'prText') { e.preventDefault(); runPractice(); }
    if (t.id === 'sbText') { e.preventDefault(); doImprove(); }
  }
});
document.addEventListener('visibilitychange', async () => { if (!document.hidden && S && !ui.ob && !ui.L && !ui.sum && !ui.cert && !sheetOpen() && ui.tab !== 'sandbox' && ui.tab !== 'tools' && ui.tab !== 'product') { try { S = await api.auth(); render(); } catch {} } });

// ======================================================================
// BOOT
// ======================================================================
(async function boot() {
  $('#app').innerHTML = `<div style="min-height:80dvh;display:grid;place-items:center;align-content:center;gap:8px">${M('idle', 104)}<span class="wordmark" style="font-size:34px">${BRAND.name}</span></div>`;
  try { S = await api.auth(); useServerVariant(S.variant); }
  catch { $('#app').innerHTML = `<div class="center" style="min-height:80dvh;display:grid;align-content:center;justify-items:center;gap:10px">${M('oops', 104)}<h2>Нет связи с сервером</h2><p class="soft">Проверь интернет и открой приложение ещё раз</p><button class="btn primary" style="width:auto" onclick="location.reload()">Обновить</button></div>`; return; }
  if (S.start?.type === 'ref') toast(S.start.after === 'lesson' ? `Подарок от друга: пройди первый урок — и вам обоим ${S.start.days} дней ${BRAND.plus}` : `Подарок от друга: ${S.start.days} дней ${BRAND.plus}`);
  if (!S.onboarded) ui.ob = { step: 0, n: 0, view: 'after', goal: null, reminder: undefined, flow: VARIANT === 'saas' ? 'product' : null, pstep: 'ask', text: '' };
  render();
})();
})();
