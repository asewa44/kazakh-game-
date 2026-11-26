import './style.css';
import * as THREE from 'three';
import { T, GAMES, HISTORY, TIMELINE, QUIZ } from './data.js';
import { Hub } from './hub.js';
import { Asyk } from './games/asyk.js';
import { Baige } from './games/baige.js';
import { Archery } from './games/archery.js';
import { Togyz } from './games/togyz.js';
import { sfx, setMuted, isMuted } from './sfx.js';

const $ = s => document.querySelector(s);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
let lang = store.get('kz3d-lang', 'kk');
const t = k => T[lang][k] ?? k;
const gname = id => GAMES.find(g => g.id === id)[lang === 'ru' ? 'ru' : 'kk'][0];

const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;

const hud = $('#hud'), pages = $('#pages');
const toast = msg => { const el = $('#toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 1800); };
const ctx = { canvas, hud, t, toast, sfx, get lang() { return lang; }, finish: r => finish(r) };

const hub = new Hub(renderer, id => openModes(id));
let view = hub, game = null, gameId = null, lastOpts = {};

// ---------- i18n ----------
function applyLang() {
  document.documentElement.lang = lang === 'ru' ? 'ru' : 'kk';
  document.querySelectorAll('[data-i]').forEach(el => (el.textContent = t(el.dataset.i)));
  $('#lang').textContent = lang === 'kk' ? 'РУС' : 'ҚАЗ';
  document.title = t('brand');
}
$('#lang').onclick = () => { lang = lang === 'kk' ? 'ru' : 'kk'; store.set('kz3d-lang', lang); applyLang(); route(location.hash.slice(1) || 'home', true); if (game) { $('#gtitle').textContent = gname(gameId); game.hud?.(); game.hudBuild?.(); } };
$('#snd').onclick = () => { setMuted(!isMuted()); $('#snd').style.opacity = isMuted() ? 0.4 : 1; };

// ---------- pages ----------
const PAGES = {
  home: () => `<section class="card framed hero"><div class="eyebrow">${t('hello')}</div>
      <h1>${t('heroA')}<br><i>${t('heroB')}</i></h1><p>${t('heroP')}</p>
      <div class="gcards">${GAMES.map(g => `<button class="gc ${g.c}" data-play="${g.id}"><b>${g[lang][0]}</b><small>${g[lang][1]}</small></button>`).join('')}</div></section>`,
  games: () => `<section class="card framed page"><h2>${t('navGames')}</h2><p class="lead">${t('gamesLead')}</p>
      <div class="grid2 g4">${GAMES.map(g => `<article class="tile"><div class="pic" style="background-image:url(${thumbs[g.id] || ''})"></div><div class="eyebrow">${g[lang][1]}</div><h3>${g[lang][0]}</h3><p>${lang === 'ru' ? g.dr : g.dk}</p>
        <div class="row"><button class="btn" data-play="${g.id}">${t('play')}</button><button class="btn ghost" data-rules="${g.id}">${t('rules')}</button></div></article>`).join('')}</div></section>`,
  history: () => `<section class="card framed page"><h2>${t('navHistory')}</h2><p class="lead">${t('historyLead')}</p>
      <div class="grid2" style="margin-bottom:26px">${HISTORY[lang].map(([h, p]) => `<article class="tile"><h3>${h}</h3><p>${p}</p></article>`).join('')}</div>
      <div class="timeline">${TIMELINE[lang].map(([y, p]) => `<div class="ev"><b>${y}</b><div>${p}</div></div>`).join('')}</div></section>`,
  rating: () => {
    const rows = store.get('kz3d-scores', []); const f = PAGES.filter || 'all';
    const list = rows.filter(r => f === 'all' || r.game === f).sort((a, b) => b.score - a.score).slice(0, 20);
    const best = id => Math.max(0, ...rows.filter(r => r.game === id).map(r => r.score));
    return `<section class="card framed page"><h2>${t('navRating')}</h2><p class="lead">${t('ratingLead')}</p>
      <div class="grid2" style="margin-bottom:20px">${GAMES.map(g => `<div class="tile"><div class="eyebrow">${t('best')}</div><h3>${g[lang][0]}</h3><div class="big">${best(g.id)}</div></div>`).join('')}</div>
      <div class="tabs">${['all', ...GAMES.map(g => g.id)].map(id => `<button data-filter="${id}" class="${f === id ? 'on' : ''}">${id === 'all' ? t('all') : gname(id)}</button>`).join('')}</div>
      ${list.length ? `<div class="scroll"><table><thead><tr><th>#</th><th>${t('game')}</th><th>${t('result')}</th><th>${t('date')}</th><th style="text-align:right">${t('score')}</th></tr></thead><tbody>
      ${list.map((r, i) => `<tr><td>${i + 1}</td><td>${gname(r.game)}</td><td>${esc(r.line)}</td><td>${new Date(r.at).toLocaleDateString()}</td><td class="n"><b>${r.score}</b></td></tr>`).join('')}</tbody></table></div>` : `<p class="lead">${t('noScores')}</p>`}</section>`;
  },
  quiz: () => {
    const q = quiz, Q = QUIZ[lang];
    if (q.i >= Q.length) return `<section class="card framed page quiz"><h2>${t('quizDone')}</h2><p class="lead">${t('yourScore')}: <b class="big">${q.ok}/${Q.length}</b></p>
      <div class="bar"><i style="width:${(q.ok / Q.length) * 100}%"></i></div><p></p><button class="btn" data-quiz="restart">${t('again')}</button></section>`;
    const [text, opts, ans] = Q[q.i];
    return `<section class="card framed page quiz"><h2>${t('navQuiz')}</h2><p class="lead">${t('quizLead')}</p>
      <div style="display:flex;justify-content:space-between;font-size:13px;color:var(--mut)"><span>${q.i + 1}/${Q.length}</span><span>✓ ${q.ok}</span></div>
      <div class="bar" style="margin:6px 0 18px"><i style="width:${(q.i / Q.length) * 100}%"></i></div>
      <h3 style="font-size:24px;margin-bottom:10px">${text}</h3>
      ${opts.map((o, k) => `<button class="qopt ${q.picked != null ? (k === ans ? 'ok' : k === q.picked ? 'bad' : '') : ''}" data-ans="${k}">${o}</button>`).join('')}
      ${q.picked != null ? `<p><b>${q.picked === ans ? t('correct') : t('wrong')}</b></p><button class="btn" data-quiz="next">${t('next')}</button>` : ''}</section>`;
  },
};
const quiz = { i: 0, ok: 0, picked: null };
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

function route(name, keep) {
  if (!PAGES[name]) name = 'home';
  if (game) exitGame(true);
  pages.innerHTML = PAGES[name]();
  document.querySelectorAll('.nav a').forEach(a => a.classList.toggle('on', a.dataset.go === name));
  if (!keep && name === 'home') hub.resetView();
  hub.dim = name !== 'home';
}
addEventListener('hashchange', () => route(location.hash.slice(1)));
document.addEventListener('click', e => {
  const el = e.target.closest('[data-go],[data-play],[data-rules],[data-filter],[data-ans],[data-quiz]'); if (!el) return;
  const d = el.dataset;
  if (d.go) { if (location.hash === '#' + d.go) route(d.go); else location.hash = d.go; }
  if (d.play) { if (view === hub && (location.hash || '#home') === '#home') hub.focus(d.play, true); else openModes(d.play); }
  if (d.rules) showRules(d.rules);
  if (d.filter) { PAGES.filter = d.filter; route('rating', true); }
  if (d.ans != null && quiz.picked == null) { quiz.picked = +d.ans; if (quiz.picked === QUIZ[lang][quiz.i][2]) { quiz.ok++; sfx('win'); } else sfx('miss'); route('quiz', true); }
  if (d.quiz === 'next') { quiz.i++; quiz.picked = null; route('quiz', true); }
  if (d.quiz === 'restart') { Object.assign(quiz, { i: 0, ok: 0, picked: null }); route('quiz', true); }
});

// ---------- modal ----------
const modal = $('#modal'), mbody = $('#mbody');
const openModal = html => { mbody.innerHTML = html; modal.classList.remove('hidden'); };
const closeModal = () => modal.classList.add('hidden');
$('#mclose').onclick = closeModal; modal.onclick = e => e.target === modal && closeModal();
function showRules(id) { const g = GAMES.find(x => x.id === id); openModal(`<div class="eyebrow">${g[lang][0]}</div><h2>${t('rules')}</h2><ul>${g[lang === 'ru' ? 'rr' : 'rk'].map(r => `<li>${r}</li>`).join('')}</ul><button class="btn wide" id="rok">OK</button>`); $('#rok').onclick = closeModal; }

const MODE_UI = {
  asyk: { key: 'mode', list: { kk: [['learn', 'Үйрену режимі', 'Шексіз ату. Экранда нұсқаулық сызық көрсетіледі.'], ['sniper', 'Мергендік режимі', '6 асық, 5 лақтыру. Көмекші сызық қысқа.'], ['hard', 'Күрделі режим', '10 асық шеңбер бойымен тұрады, сызық жоқ, күш шкаласы жылдам.']], ru: [['learn', 'Режим обучения', 'Без ограничений. На экране — линия-подсказка.'], ['sniper', 'Режим меткости', '6 асыков, 5 бросков. Короткая подсказка.'], ['hard', 'Сложный режим', '10 асыков по кругу, без подсказки, быстрая шкала силы.']] }, colors: ['#c8402e', '#e0a13a', '#2b6fb5', '#2f9a7a'] },
  baige: { key: 'diff', list: { kk: [['easy', 'Жеңіл', 'Қарсыластар баяу шабады.'], ['mid', 'Орташа', 'Тең дәрежелі жарыс.'], ['hard', 'Қиын', 'Тәжірибелі шабандоздар — қамшыны дұрыс қолдан.']], ru: [['easy', 'Лёгкая', 'Соперники скачут медленно.'], ['mid', 'Средняя', 'Равная борьба.'], ['hard', 'Сложная', 'Опытные наездники — используй камчу с умом.']] } },
  archery: { key: 'mode', list: { kk: [['train', 'Жаттығу', '20 метр, жел әлсіз, 5 жебе.'], ['champ', 'Чемпионат', '20, 35, 50 метр — 15 жебе.'], ['wind', 'Желді дала', '35 және 50 метр, күшті жел.']], ru: [['train', 'Тренировка', '20 метров, слабый ветер, 5 стрел.'], ['champ', 'Чемпионат', '20, 35, 50 метров — 15 стрел.'], ['wind', 'Ветреная степь', '35 и 50 метров, сильный ветер.']] } },
  togyz: { key: 'diff', list: { kk: [['easy', 'Жеңіл', 'Компьютер жиі қателеседі.'], ['mid', 'Орташа', 'Екі жүріс алға ойлайды.'], ['hard', 'Қиын', 'Үш жүріс алға ойлайды.']], ru: [['easy', 'Лёгкая', 'Компьютер часто ошибается.'], ['mid', 'Средняя', 'Думает на 2 хода вперёд.'], ['hard', 'Сложная', 'Думает на 3 хода вперёд.']] } },
};
function openModes(id) {
  const ui = MODE_UI[id], list = ui.list[lang]; let pick = list[ui.key === 'diff' ? 1 : 0][0], color = ui.colors?.[0];
  openModal(`<div class="eyebrow">${gname(id).toUpperCase()} 3D</div><h2>${ui.key === 'diff' ? t('diff') : t('chooseMode')}</h2><div class="modes">${list.map(([k, n, d]) => `<button class="mode ${k === pick ? 'on' : ''}" data-m="${k}"><b>${n}</b><small>${d}</small></button>`).join('')}</div>
    ${ui.colors ? `<div class="eyebrow" style="margin-top:12px">${t('color')}</div><div class="swatches">${ui.colors.map((c, i) => `<button class="sw ${i ? '' : 'on'}" data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div>` : ''}
    <div class="row" style="display:flex;gap:8px"><button class="btn ghost" id="mrules">${t('rules')}</button><button class="btn" style="flex:1" id="mstart">${t('start')}</button></div>`);
  mbody.querySelectorAll('[data-m]').forEach(b => (b.onclick = () => { pick = b.dataset.m; mbody.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x === b)); }));
  mbody.querySelectorAll('[data-c]').forEach(b => (b.onclick = () => { color = b.dataset.c; mbody.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('on', x === b)); }));
  $('#mrules').onclick = () => showRules(id);
  $('#mstart').onclick = () => { closeModal(); startGame(id, { [ui.key]: pick, color }); };
}

// ---------- games ----------
const CLS = { asyk: Asyk, baige: Baige, archery: Archery, togyz: Togyz };
function startGame(id, opts) {
  if (game) exitGame(true);
  gameId = id; lastOpts = opts; game = new CLS[id](ctx); game.start(opts); game.resize(); view = game;
  pages.innerHTML = ''; $('#gamebar').classList.remove('hidden'); $('#gtitle').textContent = gname(id); hub.controls.enabled = false; hub.active = false;
  sfx('go');
}
function exitGame(silent) {
  game?.dispose(); game = null; view = hub; hud.innerHTML = ''; $('#gamebar').classList.add('hidden'); hub.controls.enabled = true; hub.active = true; closeModal();
  if (!silent) route('home');
}
$('#gExit').onclick = () => { location.hash = 'home'; exitGame(false); };
$('#gRestart').onclick = () => { closeModal(); game?.start(lastOpts); };
$('#gRules').onclick = () => showRules(gameId);
function finish(r) {
  const rows = store.get('kz3d-scores', []); rows.push({ ...r, at: Date.now() }); store.set('kz3d-scores', rows.slice(-200));
  const best = Math.max(...rows.filter(x => x.game === r.game).map(x => x.score));
  if (r.win) sfx('win');
  openModal(`<div class="eyebrow">${gname(r.game)}</div><h2>${r.win ? t('win') : t('over')}</h2>
    <p style="font-size:17px">${t('result')}: <b>${esc(r.line)}</b></p><p><span class="big">${r.score}</span> ${t('score').toLowerCase()} · ${t('best')}: <b>${best}</b></p>
    <div style="display:flex;gap:8px"><button class="btn ghost" id="fmenu">${t('toMenu')}</button><button class="btn" style="flex:1" id="fagain">${t('again')}</button></div>`);
  $('#fagain').onclick = () => { closeModal(); game?.start(lastOpts); };
  $('#fmenu').onclick = () => { location.hash = 'games'; exitGame(false); route('games'); };
}
addEventListener('keydown', e => { if (game && modal.classList.contains('hidden')) game.keydown?.(e); if (e.code === 'Escape') closeModal(); });
addEventListener('keyup', e => game?.keyup?.(e));
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); hub.resize(); game?.resize(); });

// thumbnails for game tiles, rendered from the 3D scenes
const thumbs = {};
function makeThumbs() {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(480, 240); r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true;
  const shots = { asyk: [Asyk, { mode: 'learn' }], baige: [Baige, { diff: 'mid' }], archery: [Archery, { mode: 'train' }], togyz: [Togyz, { diff: 'mid' }] };
  const dummy = { ...ctx, hud: document.createElement('div'), sfx() {}, finish() {} };
  for (const [id, [C, o]] of Object.entries(shots)) {
    try { const g = new C(dummy); g.start(o); g.camera.aspect = 2; g.camera.updateProjectionMatrix(); for (let i = 0; i < 3; i++) g.update(0.05); if (id === 'baige') { g.camMode = 1; g.update(0.016); g.camPos.copy(g.camera.position); } r.render(g.scene, g.camera); thumbs[id] = r.domElement.toDataURL('image/jpeg', 0.8); g.dispose(); } catch (err) { console.warn(err); }
  }
  r.dispose();
}

// ---------- loop ----------
const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  view.update(dt); renderer.render(view.scene, view.camera);
  requestAnimationFrame(loop);
}
applyLang(); hub.active = true;
setTimeout(() => { makeThumbs(); if ((location.hash || '#home') === '#games') route('games', true); }, 50);
route(location.hash.slice(1) || 'home', true);
// deep links for screenshots: #play-asyk etc.
if (location.hash.startsWith('#play-')) { const [, id, m] = location.hash.match(/#play-(\w+)-?(\w*)/); const k = MODE_UI[id]?.key; startGame(id, m ? { [k]: m } : {}); }
loop();
window.__kz = { startGame, hub, get game() { return game; } };
