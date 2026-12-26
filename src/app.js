/* 页面逻辑：目录、备纸打印、分步动画。地址：# 是目录，#cat 是备纸，#cat/3 是第 3 步 */
(function () {
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const list = PaperKits.map(k => ({ ...PaperCatalog[k.id], def: k, id: k.id, name: k.name, desc: k.desc, tag: k.tag })), built = {}, colors = {};
const LEVEL = ['', '入门', '简单', '进阶', '挑战'], TAGS = ['全部', '动物', '海洋和恐龙', '交通', '建筑', '美食', '生活和玩具', '节日和植物', '数学'];
const state = { view: 'home', kit: null, step: 0, time: 0, playing: false, colors: {}, line: false, numbers: true, hot: 0, tag: '全部', sheets: 0, level: 0, word: '' };
/* 展开图在打开作品时才算，目录才能一下子出来 */
const get = id => { if (!built[id]) { const k = list.find(q => q.id === id); built[id] = Net.build(k.def); colors[id] = Object.fromEntries(k.def.palette.map(([c, , v]) => [c, v])); } return built[id]; };
let stage, tried = false, clock = 0, timer = 0, later = 0, scroll = 0;
function ready() {
  if (tried) return; tried = true;
  try { stage = new Stage($('#scene')); } catch (e) { console.error(e); $('#notice').hidden = false; $('#notice').textContent = '这台设备打不开 3D 画面，但图纸照样可以打印，文字步骤也能看。也可以更新浏览器，或开启“硬件加速”后再试。'; }
}

/* ---------- 目录 ---------- */
const chips = (el, items, key) => { $(el).innerHTML = items.map(([v, n]) => { const on = String(state[key]) === String(v); return `<button data-v="${v}" class="${on ? 'on' : ''}" aria-pressed="${on}">${n}</button>`; }).join(''); };
function home() {
  chips('#tags', TAGS.map(t => [t, t]), 'tag'); chips('#sheets', [[0, '张数不限'], [1, '1 张 A4'], [2, '2 张 A4'], [3, '3 张以上']], 'sheets'); chips('#levels', [[0, '难度不限'], ...LEVEL.slice(1).map((n, i) => [i + 1, n])], 'level');
  const w = state.word.trim().toLowerCase(), hits = list.filter(k => (state.tag === '全部' || k.tag === state.tag) && (!state.sheets || (state.sheets === 3 ? k.sheets >= 3 : k.sheets === state.sheets)) && (!state.level || k.level === state.level) && (!w || `${k.name}${k.desc}${k.tag}${k.id}`.toLowerCase().includes(w)));
  $('#total').textContent = list.length; $('#found').textContent = hits.length ? `找到 ${hits.length} 套` : '没有找到，换个词或者把筛选条件放宽一点试试。';
  $('#kits').innerHTML = hits.map(k => `<a href="#${k.id}" data-kit="${k.id}"><span class="pic"><img src="assets/thumbs/${k.id}.webp" alt="" loading="lazy" width="480" height="400"></span><b>${k.name}<i>A4 × ${k.sheets}</i></b><small>${k.desc}</small><small>${LEVEL[k.level]} · 约 ${k.minutes} 分钟 · ${k.pieces} 片纸片</small></a>`).join('');
}
$('.filters').onclick = e => { const b = e.target.closest('button'); if (!b) return; const box = b.parentElement.id, key = { tags: 'tag', sheets: 'sheets', levels: 'level' }[box], v = b.dataset.v; state[key] = key === 'tag' ? v : +v; home(); $(`#${box} [data-v="${v}"]`).focus(); };
$('#search input').oninput = e => { state.word = e.target.value; if (state.view !== 'home') location.hash = ''; home(); };

/* ---------- 打开一个作品 ---------- */
function open(id, step) {
  const info = list.find(k => k.id === id), kit = get(id), fresh = state.kit !== kit, view = step == null ? 'prep' : 'make';
  if (state.view === 'home') scroll = scrollY;
  show(view); state.kit = kit; state.colors = colors[id]; document.title = `${kit.name} · 纸模乐园`;
  if (fresh) {
    state.hot = 0; state.step = 0; $('#kitName').textContent = kit.name; $('#kitMeta').textContent = `${kit.desc} · ${LEVEL[info.level]} · 约 ${info.minutes} 分钟 · 做好约 ${kit.size}`;
    $('#needNum').textContent = `A4 × ${kit.sheets}`; $('#needText').textContent = `单面打印，剪下来是 ${kit.parts.length} 片${kit.groups && kit.groups.length > 1 ? `，做成 ${kit.groups.length} 种零件再拼起来` : ''}。`;
    $('#print').textContent = kit.sheets > 1 ? `打印全部 ${kit.sheets} 张` : '打印图纸';
    $('#howMany').innerHTML = kit.sheets > 1 ? `点“打印全部 ${kit.sheets} 张”。想先试一试，就用图纸下面的<b>“只印这张”</b>，一张一张印。` : '点“打印图纸”，一共就 1 张。';
    $('#goText').textContent = `一共 ${kit.steps.length} 步，要粘 ${kit.tabs.length} 条白边。`;
    $('#rail').innerHTML = kit.steps.map((s, i) => `<button data-step="${i}"><i>${i + 1}</i>${s.title}</button>`).join('');
    $('#swatches').innerHTML = kit.palette.map(([c, n]) => `<label><input type="color" data-color="${c}" value="${state.colors[c]}"><span>${n}</span></label>`).join('');
  }
  let load = fresh;
  if (view === 'make') { ready(); if (stage && stage.kit !== kit) { stage.setKit(kit); load = true; } }
  if (load) repaint();
  if (view === 'make') go(Math.min(kit.steps.length - 1, Math.max(0, step))); else { play(false); hot(0); }
}
function show(view) {
  const was = state.view; state.view = view; $('#home').hidden = view !== 'home'; $('#detail').hidden = view === 'home'; $('#paper').hidden = view !== 'prep'; $('#lesson').hidden = view !== 'make';
  $$('#tabs button').forEach(b => { b.classList.toggle('on', b.dataset.view === view); b.setAttribute('aria-pressed', b.dataset.view === view); });
  if (view === 'home') { play(false); document.title = '纸模乐园 · 打印出来就能做的 3D 纸模'; }
  if (was !== view) scrollTo(0, view === 'home' ? scroll : 0);
}
/* 这张 A4 上有哪些零件 */
function pieces(kit, no) {
  const m = new Map(), old = { body: '主体', cover: '大屋顶' };
  kit.parts.filter(p => p.page === no).forEach(p => { const n = p.name || old[p.id] || '轮子', q = m.get(n) || { n, c: 0, p }; q.c++; m.set(n, q); });
  return [...m.values()].map(({ n, c, p }) => { const id = Object.values(p.color)[0], col = state.line || id === 'plain' ? '#fff' : state.colors[id] || id; return `<li><i style="background:${col}"></i>${n}${c > 1 ? ` × ${c}` : ''}<small>第 ${(p.show || 2) + 1} 步</small></li>`; }).join('');
}
const pagesOf = kit => Array.from({ length: kit.sheets }, (_, i) => i), draw = (no, page) => Sheet.draw(state.kit, state.colors, { line: state.line, numbers: state.numbers, page, no });
const fill = nos => { $('#printSheet').innerHTML = nos.map(i => draw(i, true)).join(''); };
function repaint() {
  const { kit } = state, all = pagesOf(kit);
  $('#net').innerHTML = all.map(i => `<figure>${draw(i, true)}<figcaption><b>第 ${i + 1} 张 A4</b>${kit.sheets > 1 ? `<button data-print="${i}">只印这张</button>` : ''}<ul>${pieces(kit, i)}</ul></figcaption></figure>`).join('');
  fill(all); $$('.mode button').forEach(b => { const on = (b.dataset.line === '1') === state.line; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  if (stage && stage.kit === kit) stage.paint(all.map(i => draw(i, false))).catch(console.error);
  hot(state.hot);
}
/* 只印其中一张时，印完再恢复成全部，这样按 Ctrl+P 也对 */
function send(no) { fill(no == null ? pagesOf(state.kit) : [no]); print(); }
addEventListener('afterprint', () => { if (state.kit) fill(pagesOf(state.kit)); });

/* ---------- 分步 ---------- */
function go(i) {
  const { kit } = state, s = kit.steps[i]; state.step = i; history.replaceState(null, '', `#${kit.id}/${i + 1}`);
  const tabs = kit.tabs.filter(t => t.step === i), use = [...new Set(kit.parts.filter((p, k) => k ? p.show === i : i > 1 && !kit.parts.some(q => q.show <= i)).map(p => p.page + 1))].sort();
  $('#count').textContent = `第 ${i + 1} 步 / 共 ${kit.steps.length} 步`; $('#stepTitle').textContent = s.title; $('#stepText').textContent = s.text;
  $('#where').hidden = !use.length || kit.sheets < 2; $('#where').textContent = `这一步的纸片在第 ${use.join('、')} 张 A4 上。`;
  $('#check').textContent = s.check; $('#tip').textContent = s.tip || ''; $('#tipBox').hidden = !s.tip;
  $('#glue').hidden = !tabs.length; $('#nums').innerHTML = tabs.map(t => `<button data-n="${t.n}" aria-label="查看 ${t.n} 号粘在哪里">${t.n}</button>`).join('');
  $$('#rail button').forEach((b, k) => {
    b.classList.toggle('on', k === i); if (k !== i) return b.removeAttribute('aria-current');
    b.setAttribute('aria-current', 'step'); const r = $('#rail'); r.scrollLeft = b.offsetLeft - r.clientWidth / 2 + b.offsetWidth / 2;
  });
  $('#prev').textContent = i ? '← 上一步' : '← 回到备纸'; $('#next').textContent = i === kit.steps.length - 1 ? '从头再看' : '下一步 →';
  hot(0); time(0); if (stage) stage.look(); if (calm) { time(1); play(false); } else play(true);
}
function time(t) { state.time = t; $('#seek').value = Math.round(t * 1000); if (stage) stage.set(state.step, t); }
function play(on) {
  cancelAnimationFrame(timer); state.playing = on; $('#play').textContent = on ? '暂停' : state.time >= 1 ? '重播' : '播放'; if (!on) return;
  if (state.time >= 1) time(0); clock = performance.now();
  const tick = now => {
    const dt = Math.min(60, Math.max(0, now - clock)); clock = now; time(Math.min(1, state.time + dt / ($('#slow').checked ? 9000 : 3800)));
    if (state.time >= 1) play(false); else timer = requestAnimationFrame(tick);
  };
  timer = requestAnimationFrame(tick);
}
function hot(n) {
  state.hot = n; if (stage && stage.kit === state.kit && state.view === 'make') stage.mark(n);
  $$('#net .hot').forEach(g => g.setAttribute('display', +g.dataset.hot === n ? 'inline' : 'none')); $$('#net .tab').forEach(g => g.classList.toggle('on', +g.dataset.n === n)); $$('#nums button').forEach(b => b.classList.toggle('on', +b.dataset.n === n));
  const t = state.kit.tabs.find(x => x.n === n);
  $('#hotText').textContent = t ? `${n} 号白边，粘到另一条写着 ${n} 的边的里侧。第 ${t.step + 1} 步粘。` : '点一下图纸上的白边，看它要粘到哪里。';
}
const here = () => state.kit.id;
$('#tabs').onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.view !== state.view) location.hash = b.dataset.view === 'prep' ? here() : `${here()}/${state.step + 1}`; };
$('#go').onclick = () => { location.hash = `${here()}/1`; };
$('#rail').onclick = e => { const b = e.target.closest('button'); if (b) go(+b.dataset.step); };
$('#nums').onclick = e => { const b = e.target.closest('button'); if (b) hot(state.hot === +b.dataset.n ? 0 : +b.dataset.n); };
$('#net').onclick = e => { const p = e.target.closest('[data-print]'); if (p) return send(+p.dataset.print); const g = e.target.closest('.tab'); hot(g && +g.dataset.n !== state.hot ? +g.dataset.n : 0); };
$('#prev').onclick = () => { if (state.step) go(state.step - 1); else location.hash = here(); };
$('#next').onclick = () => go(state.step === state.kit.steps.length - 1 ? 0 : state.step + 1);
$('#play').onclick = () => play(!state.playing); $('#seek').oninput = e => { time(e.target.value / 1000); play(false); };
$('#reset').onclick = () => stage && stage.look();
$('#swatches').oninput = e => { state.colors[e.target.dataset.color] = e.target.value; state.line = false; clearTimeout(later); later = setTimeout(repaint, 60); };
$('#shuffle').onclick = () => {
  const { kit } = state, now = kit.sets.findIndex(s => s.every((c, i) => c === state.colors[kit.palette[i][0]])), s = kit.sets[(now + 1) % kit.sets.length];
  kit.palette.forEach(([c], i) => { state.colors[c] = s[i]; $(`[data-color=${c}]`).value = s[i]; }); state.line = false; repaint();
};
$('.mode').onclick = e => { const b = e.target.closest('button'); if (b) { state.line = b.dataset.line === '1'; repaint(); } };
$('#numbers').onchange = e => { state.numbers = e.target.checked; repaint(); };
$('#print').onclick = () => send();
const read = () => { const [id, n] = decodeURIComponent(location.hash.slice(1)).split('/'); if (list.some(k => k.id === id)) open(id, n ? (+n || 1) - 1 : null); else show('home'); };
addEventListener('hashchange', read);
addEventListener('keydown', e => { if (e.target.matches('input') || state.view !== 'make') return; if (e.key === 'ArrowRight' && state.step < state.kit.steps.length - 1) go(state.step + 1); if (e.key === 'ArrowLeft' && state.step) go(state.step - 1); });
home(); read();
window.app = { state, list, go, time, play, open, hot };
})();
