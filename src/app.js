/* 页面逻辑。地址：# 探索，#find 查找，#me 我的，#cat 备纸打印，#cat/3 第 3 步。界面文字都从 Lang.ui 取 */
(function () {
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], calm = matchMedia('(prefers-reduced-motion: reduce)').matches, T = (k, v) => Lang.ui(k, v);
const TAGS = ['动物', '海洋和恐龙', '交通', '建筑', '美食', '生活和玩具', '节日和植物', '数学'], level = n => T('L' + n), esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const list = PaperKits.map(k => ({ ...PaperCatalog[k.id], def: k, id: k.id, tag: k.tag, ...Lang.info(k), zh: k.name + k.desc })), byId = Object.fromEntries(list.map(k => [k.id, k])), built = {}, colors = {};
const state = { view: 'home', kit: null, step: 0, time: 0, playing: false, colors: {}, line: false, numbers: true, hot: 0, tag: '', sheets: 0, level: 0, minutes: 0, word: '' };
/* 收藏、进度、做好的，只存在这台设备上；存不了也能照常用 */
const KEY = 'paperModelPark.v1', saved = { like: [], done: [], step: {}, big: false };
try { const s = JSON.parse(localStorage.getItem(KEY)) || {}; for (const k of ['like', 'done']) if (Array.isArray(s[k])) saved[k] = s[k].filter(id => byId[id]); saved.big = s.big === true; for (const [id, n] of Object.entries(s.step || {})) if (byId[id] && n > 0) saved.step[id] = Math.min(+n, byId[id].steps); } catch { /* 坏了就从头来 */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* 无痕模式 */ } };
/* 展开图在打开作品时才算，目录才能一下子出来 */
const get = id => {
  const { def, big } = byId[id], scale = saved.big && big ? big[0] : 1, key = `${id}×${scale}`;
  colors[id] = colors[id] || Object.fromEntries(def.palette.map(([c, , v]) => [c, v]));
  return built[key] = built[key] || Net.build({ ...Lang.kit(def), scale: (def.scale || 1) * scale });
};
let stage, tried = false, clock = 0, timer = 0, later = 0; const scrolls = {};
function ready() {
  if (tried) return; tried = true;
  try { stage = new Stage($('#scene')); } catch (e) { console.error(e); $('#notice').hidden = false; $('#notice').textContent = T('no3d'); }
}
const svg = (d, c = '') => `<svg class="${c}" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const ICON = { heart: svg('M12 20.5C5 15.5 2.5 12 2.5 8.4A5 5 0 0 1 12 6a5 5 0 0 1 9.5 2.4c0 3.6-2.5 7.1-9.5 12.1z'), play: svg('M8 5l12 7-12 7z', 'solid'), pause: svg('M7 5h4v14H7zM13 5h4v14h-4z', 'solid'), replay: svg('M5 12a7 7 0 1 0 2-5l-2 2M5 4v5h5'), left: svg('M15 5l-7 7 7 7'), right: svg('M9 5l7 7-7 7') };

/* ---------- 作品卡片 ---------- */
const liked = id => saved.like.includes(id);
const likeAttr = id => `data-like="${id}" aria-pressed="${liked(id)}" aria-label="${esc(T('like', { name: byId[id].name }))}"`;
const card = k => `<article class="kit"><a href="#${k.id}" data-kit="${k.id}"><span class="pic"><img src="assets/thumbs/${k.id}.webp" alt="" loading="lazy" width="480" height="400"></span><b>${esc(k.name)}</b><small><span>${Lang.sheets(k.sheets)}</span><i class="lv${k.level}">${level(k.level)}</i></small></a>${saved.done.includes(k.id) ? `<img class="tick" src="assets/art/check.webp" alt="${esc(T('isDone'))}">` : ''}<button class="round like" ${likeAttr(k.id)}>${ICON.heart}</button></article>`;
function toggleLike(id) {
  saved.like = liked(id) ? saved.like.filter(q => q !== id) : [id, ...saved.like]; save();
  $$(`[data-like="${id}"]`).forEach(b => b.setAttribute('aria-pressed', liked(id))); if (state.view === 'me') me();
}

/* ---------- 探索 ---------- */
let pick = Math.floor(Date.now() / 864e5) * 37 % list.length;
function hero() {
  const on = Object.keys(saved.step).pop(), k = on ? byId[on] : list[pick], n = on ? saved.step[on] : 0;
  $('#hero').innerHTML = `<div class="hero"><div><span class="badge">${T(on ? 'goon' : 'today')}</span><h2>${esc(k.name)}</h2><p>${on ? T('stepOf', { a: n, b: k.steps }) : `${Lang.sheets(k.sheets)} · ${T('about1', { n: k.minutes })}`}</p>${on ? `<div class="meter"><i style="width:${n / k.steps * 100}%"></i></div>` : ''}<div class="acts"><a class="pill" href="#${k.id}${on ? '/' + n : ''}">${ICON.play}${T(on ? 'resume' : 'see')}</a>${on ? '' : `<button id="dice" class="round" aria-label="${esc(T('another'))}"><img src="assets/art/dice.webp" alt=""></button>`}</div></div><a class="pic" href="#${k.id}" tabindex="-1" aria-hidden="true"><img src="assets/thumbs/${k.id}.webp" alt=""></a></div>`;
}
function home() {
  hero();
  $('#rows').innerHTML = TAGS.map(t => { const ks = list.filter(k => k.tag === t), n = esc(Lang.word(t)); return `<section class="row"><header><h2>${n}</h2><span class="count">${ks.length}</span><button class="text" data-all="${t}">${T('all')}</button><button class="round" data-go="-1" aria-label="${esc(T('left'))}">${ICON.left}</button><button class="round" data-go="1" aria-label="${esc(T('right'))}">${ICON.right}</button></header><div class="strip" role="group" aria-label="${n}">${ks.map(card).join('')}</div></section>`; }).join('');
}
$('#home').onclick = e => {
  if (e.target.closest('#dice')) { pick = (pick + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length; hero(); return $('#dice').focus(); }
  const all = e.target.closest('[data-all]'), move = e.target.closest('[data-go]');
  if (all) { Object.assign(state, { tag: all.dataset.all, level: 0, sheets: 0, minutes: 0, word: '' }); $('#search input').value = ''; scrolls.find = 0; location.hash = 'find'; }
  if (move) { const s = move.closest('.row').querySelector('.strip'); s.scrollBy({ left: move.dataset.go * s.clientWidth * 0.8, behavior: calm ? 'auto' : 'smooth' }); }
};

/* ---------- 查找 ---------- */
const FILTERS = {
  tags: ['tag', () => [['', T('anyTag')], ...TAGS.map(t => [t, Lang.word(t)])]], levels: ['level', () => [[0, T('anyLevel')], ...[1, 2, 3, 4].map(n => [n, level(n)])]],
  sheets: ['sheets', () => [[0, T('anySheet')], [1, Lang.sheets(1)], [2, Lang.sheets(2)], [3, T('sheet3')]]], times: ['minutes', () => [[0, T('anyTime')], ...[30, 45, 60].map(n => [n, T('within', { n })])]]
};
/* 搜索时不分大小写和声调符号，搜 ca 也能找到 cá */
const flat = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').normalize('NFC');
function find() {
  for (const [id, [key, items]] of Object.entries(FILTERS)) $('#' + id).innerHTML = items().map(([v, n]) => `<button data-v="${v}" aria-pressed="${String(state[key]) === String(v)}">${esc(n)}</button>`).join('');
  const w = flat(state.word.trim()), hits = list.filter(k => (!state.tag || k.tag === state.tag) && (!state.level || k.level === state.level) && (!state.sheets || (state.sheets === 3 ? k.sheets >= 3 : k.sheets === state.sheets)) && (!state.minutes || k.minutes <= state.minutes) && (!w || flat(`${k.name} ${k.desc} ${Lang.word(k.tag)} ${k.id} ${k.zh}`).includes(w)));
  $('#found').textContent = hits.length ? T('found', { n: hits.length }) : T('none'); $('#kits').innerHTML = hits.map(card).join('');
}
$('.filters').onclick = e => { const b = e.target.closest('button'); if (!b) return; const box = b.parentElement, key = FILTERS[box.id][0], x = box.scrollLeft, v = b.dataset.v; state[key] = key === 'tag' ? v : +v; find(); box.scrollLeft = x; box.querySelector(`[data-v="${v}"]`).focus({ preventScroll: true }); };
$('#search input').oninput = e => { state.word = e.target.value; find(); };

/* ---------- 我的 ---------- */
function me() {
  const part = (key, ids, empty) => ids.length || empty ? `<h2>${T(key)}</h2>${ids.length ? `<div class="grid">${ids.map(id => card(byId[id])).join('')}</div>` : `<p class="box empty">${T(empty)}</p>`}` : '', on = Object.keys(saved.step).reverse();
  $('#mine').innerHTML = part('mine', on) + part('liked', saved.like, 'emptyLiked') + part('done', saved.done, 'emptyDone');
  $('#clear').hidden = !saved.like.length && !saved.done.length && !on.length;
}
$('#clear').onclick = () => $('#ask').showModal(); $('#no').onclick = () => $('#ask').close();
$('#yes').onclick = () => { Object.assign(saved, { like: [], done: [], step: {} }); save(); $('#ask').close(); score(); me(); };
const score = () => $$('.doneN').forEach(e => { e.textContent = T('doneN', { n: saved.done.length }); }), langs = Object.entries(Lang.LANGS);
$('.lang select').innerHTML = langs.map(([k, n]) => `<option value="${k}" lang="${k}">${n}</option>`).join(''); $('.lang select').value = Lang.code; $('.lang select').onchange = e => Lang.use(e.target.value);
$('#langs').innerHTML = langs.map(([k, n]) => `<button data-code="${k}" lang="${k}" aria-pressed="${k === Lang.code}">${n}</button>`).join(''); $('#langs').onclick = e => { const b = e.target.closest('button'); if (b) Lang.use(b.dataset.code); };

/* ---------- 打开一个作品 ---------- */
function open(id, step) {
  const info = byId[id], kit = get(id), fresh = state.kit !== kit, view = step == null ? 'prep' : 'make';
  show(view); state.kit = kit; state.colors = colors[id]; document.title = `${kit.name} · ${T('app')}`;
  if (fresh) {
    state.hot = 0; state.step = 0; $('#kitName').textContent = kit.name; $('#kitDesc').textContent = info.desc; $('#face').src = `assets/thumbs/${id}.webp`;
    $('#facts').textContent = T('facts', { p: kit.parts.length, t: kit.tabs.length, s: kit.steps.length, size: kit.size });
    $('#bigRow').hidden = !info.big; $('#big').checked = saved.big; if (info.big) $('#bigNote').textContent = T('bigNote', { x: info.big[0], n: info.big[1] });
    $('#print span').textContent = kit.sheets > 1 ? T('printN', { n: kit.sheets }) : T('print');
    const h = $('#like'); h.dataset.like = id; h.setAttribute('aria-pressed', liked(id)); h.setAttribute('aria-label', T('like', { name: kit.name })); h.innerHTML = ICON.heart;
    $('#rail').innerHTML = kit.steps.map((s, i) => `<button data-step="${i}"><i>${i + 1}</i>${esc(s.title)}</button>`).join('');
    $('#swatches').innerHTML = kit.palette.map(([c, n]) => `<label><input type="color" data-color="${c}" value="${state.colors[c]}"><span>${esc(n)}</span></label>`).join('');
  }
  let load = fresh;
  if (view === 'make') { ready(); if (stage && stage.kit !== kit) { stage.setKit(kit); load = true; } }
  if (load) repaint();
  if (view === 'make') go(Math.min(kit.steps.length - 1, Math.max(0, step))); else { play(false); hot(0); $('#kitMeta').textContent = `${Lang.sheets(kit.sheets)} · ${T('about1', { n: kit.minutes })} · ${level(info.level)}`; }
}
const PAGES = { home, find, me };
function show(view) {
  const was = state.view, page = PAGES[view] ? view : 'detail'; state.view = view; rail(false);
  $$('[data-page]').forEach(p => { p.hidden = p.id !== page; }); $('#paper').hidden = view !== 'prep'; $('#lesson').hidden = view !== 'make'; $('#stepsBtn').hidden = view !== 'make';
  document.body.classList.toggle('inside', page === 'detail');
  $$('#nav [data-tab]').forEach(a => { if (a.dataset.tab === view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  $$('#tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view));
  if (PAGES[view]) { play(false); document.title = T('title'); PAGES[view](); }
  if (was !== view) scrollTo(0, scrolls[view] || 0);
}
addEventListener('scroll', () => { if (PAGES[state.view]) scrolls[state.view] = scrollY; }, { passive: true });
/* 这张 A4 上有哪些零件 */
function pieces(kit, no) {
  const m = new Map(), old = { body: '主体', cover: '大屋顶' };
  kit.parts.filter(p => p.page === no).forEach(p => { const n = p.name || Lang.word(old[p.id] || '轮子'), q = m.get(n) || { n, c: 0, p }; q.c++; m.set(n, q); });
  return [...m.values()].map(({ n, c, p }) => { const id = Object.values(p.color)[0], col = state.line || id === 'plain' ? '#fff' : state.colors[id] || id; return `<li><i style="background:${col}"></i>${esc(n)}${c > 1 ? ` × ${c}` : ''}<small>${T('stepNo', { n: (p.show || 2) + 1 })}</small></li>`; }).join('');
}
const pagesOf = kit => Array.from({ length: kit.sheets }, (_, i) => i), draw = (no, page) => Sheet.draw(state.kit, state.colors, { line: state.line, numbers: state.numbers, page, no });
const fill = nos => { $('#printSheet').innerHTML = nos.map(i => draw(i, true)).join(''); };
function repaint() {
  const { kit } = state, all = pagesOf(kit);
  $('#net').innerHTML = all.map(i => `<figure>${draw(i, true)}<figcaption><b>${T('sheetNo', { n: i + 1 })}</b>${kit.sheets > 1 ? `<button data-print="${i}">${T('only')}</button>` : ''}<ul>${pieces(kit, i)}</ul></figcaption></figure>`).join('');
  fill(all); $('#lineArt').checked = state.line; $('#numbers').checked = state.numbers;
  if (stage && stage.kit === kit) stage.paint(all.map(i => draw(i, false))).catch(console.error);
  hot(state.hot);
}
/* 只印其中一张时，印完再恢复成全部，这样按 Ctrl+P 也对 */
function send(no) { fill(no == null ? pagesOf(state.kit) : [no]); print(); }
addEventListener('afterprint', () => { if (state.kit) fill(pagesOf(state.kit)); });

/* ---------- 分步 ---------- */
function go(i) {
  const { kit } = state, s = kit.steps[i]; state.step = i; history.replaceState(null, '', `#${kit.id}/${i + 1}`);
  /* 翻到第 2 步才算“正在做”；最近做的排在最后 */
  if (i && !saved.done.includes(kit.id)) { delete saved.step[kit.id]; saved.step[kit.id] = i + 1; save(); }
  const tabs = kit.tabs.filter(t => t.step === i), use = [...new Set(kit.parts.filter((p, k) => k ? p.show === i : i > 1 && !kit.parts.some(q => q.show <= i)).map(p => p.page + 1))].sort();
  $('#kitMeta').textContent = T('stepOf', { a: i + 1, b: kit.steps.length }); $('#progress i').style.width = `${(i + 1) / kit.steps.length * 100}%`; $('#stepTitle').textContent = s.title; $('#stepText').textContent = s.text;
  $('#where').hidden = !use.length || kit.sheets < 2; $('#where').textContent = T('where', { n: use.join(T('comma')) });
  $('#check').textContent = s.check; $('#tip').textContent = s.tip || ''; $('#tipBox').hidden = !s.tip;
  $('#glue').hidden = !tabs.length; $('#nums').innerHTML = tabs.map(t => `<button data-n="${t.n}" aria-pressed="false" aria-label="${esc(T('showTab', { n: t.n }))}">${t.n}</button>`).join('');
  $$('#rail button').forEach((b, k) => { if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  $('#next').textContent = T(i === last() ? 'finish' : 'next');
  hot(0); time(0); if (stage) stage.look(); if (calm) { time(1); play(false); } else play(true);
}
function time(t) { state.time = t; const s = $('#seek'); s.value = Math.round(t * 1000); s.style.setProperty('--at', `${t * 100}%`); if (stage) stage.set(state.step, t); }
function play(on) {
  cancelAnimationFrame(timer); state.playing = on; const b = $('#play'), k = on ? 'pause' : state.time >= 1 ? 'replay' : 'play'; b.innerHTML = ICON[k]; b.setAttribute('aria-label', T(k)); if (!on) return;
  if (state.time >= 1) time(0); clock = performance.now();
  const tick = now => {
    const dt = Math.min(60, Math.max(0, now - clock)); clock = now; time(Math.min(1, state.time + dt / ($('#slow').checked ? 9000 : 3800)));
    if (state.time >= 1) play(false); else timer = requestAnimationFrame(tick);
  };
  timer = requestAnimationFrame(tick);
}
function hot(n) {
  state.hot = n; if (stage && stage.kit === state.kit && state.view === 'make') stage.mark(n);
  $$('#net .hot').forEach(g => g.setAttribute('display', +g.dataset.hot === n ? 'inline' : 'none')); $$('#net .tab').forEach(g => g.classList.toggle('on', +g.dataset.n === n)); $$('#nums button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.n === n));
  const t = state.kit.tabs.find(x => x.n === n);
  $('#hotText').textContent = t ? T('tabTo', { n, s: t.step + 1 }) : T('tapTab');
}
function finish() {
  const { kit } = state; if (!saved.done.includes(kit.id)) saved.done.unshift(kit.id); delete saved.step[kit.id]; save(); score(); play(false);
  $('#partyPic').src = `assets/thumbs/${kit.id}.webp`; $('#partyText').textContent = kit.steps[last()].check; $('#party').showModal();
}
const here = () => state.kit.id, last = () => state.kit.steps.length - 1;
function rail(on) { $('#rail').hidden = !on; $('#stepsBtn').setAttribute('aria-expanded', on); }
$('#stepsBtn').onclick = () => { rail($('#rail').hidden); const b = $('#rail [aria-current]'); if (!$('#rail').hidden && b) b.focus(); };
document.addEventListener('click', e => { const h = e.target.closest('[data-like]'); if (h) toggleLike(h.dataset.like); if (!e.target.closest('#rail,#stepsBtn')) rail(false); });
$('#back').onclick = () => { location.hash = state.view === 'make' ? here() : state.from === 'home' ? '' : state.from || ''; };
$('#tabs').onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.view !== state.view) location.hash = b.dataset.view === 'prep' ? here() : `${here()}/${state.step + 1}`; };
$('#go').onclick = () => { location.hash = `${here()}/1`; };
$('#rail').onclick = e => { const b = e.target.closest('button'); if (b) { rail(false); $('#stepsBtn').focus(); go(+b.dataset.step); } };
$('#nums').onclick = e => { const b = e.target.closest('button'); if (b) hot(state.hot === +b.dataset.n ? 0 : +b.dataset.n); };
$('#net').onclick = e => { const p = e.target.closest('[data-print]'); if (p) return send(+p.dataset.print); const g = e.target.closest('.tab'); hot(g && +g.dataset.n !== state.hot ? +g.dataset.n : 0); };
$('#prev').onclick = () => { if (state.step) go(state.step - 1); else location.hash = here(); };
$('#next').onclick = () => { if (state.step === last()) finish(); else go(state.step + 1); };
$('#again').onclick = () => { $('#party').close(); go(0); }; $('#more').onclick = () => { $('#party').close(); location.hash = ''; };
$('#play').onclick = () => play(!state.playing); $('#seek').oninput = e => { time(e.target.value / 1000); play(false); };
$('#reset').onclick = () => stage && stage.look();
$('#swatches').oninput = e => { state.colors[e.target.dataset.color] = e.target.value; state.line = false; clearTimeout(later); later = setTimeout(repaint, 60); };
$('#shuffle').onclick = () => {
  const { kit } = state, now = kit.sets.findIndex(s => s.every((c, i) => c === state.colors[kit.palette[i][0]])), s = kit.sets[(now + 1) % kit.sets.length];
  kit.palette.forEach(([c], i) => { state.colors[c] = s[i]; $(`[data-color=${c}]`).value = s[i]; }); state.line = false; repaint();
};
$('#lineArt').onchange = e => { state.line = e.target.checked; repaint(); }; $('#numbers').onchange = e => { state.numbers = e.target.checked; repaint(); };
$('#big').onchange = e => { saved.big = e.target.checked; save(); open(here(), null); };
$('#print').onclick = () => send();
const read = () => { const [id, n] = decodeURIComponent(location.hash.slice(1)).split('/'); if (byId[id]) { if (PAGES[state.view]) state.from = state.view; open(id, n ? (+n || 1) - 1 : null); } else show(PAGES[id] ? id : 'home'); };
addEventListener('hashchange', read);
addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#rail').hidden) { rail(false); return $('#stepsBtn').focus(); }
  if (e.target.matches('input,select') || $('dialog[open]') || state.view !== 'make') return;
  if (e.key === 'ArrowRight' && state.step < last()) go(state.step + 1); if (e.key === 'ArrowLeft' && state.step) go(state.step - 1);
});
Lang.page(); $('meta[name=description]').content = `${T('app')} · ${T('about', { n: list.length })}`; score(); read();
window.app = { state, list, saved, go, time, play, open, hot };
})();
