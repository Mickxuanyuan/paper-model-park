/* 自动展开和排版：给出立体零件，算出怎么剪开、白边长在哪、折叠顺序、零件粘在哪里、每张 A4 放什么。 */
(function (root) {
'use strict';
const Net = root.Net || require('./net.js'), Solid = root.Solid || require('./solid.js'), Lang = root.Lang || require('../i18n/lang.js'), { sub, dot, cross, len, unit, normal, near, PAGE } = Net;
const AREA = { x0: PAGE.margin, x1: PAGE.w - PAGE.margin, y0: PAGE.margin + 12, y1: PAGE.h - PAGE.margin - 12 }, CELL = 2, GAP = 1.5, MINTAB = 3;
const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const split = q => Net.triangles(q).map(t => t.map(i => q[i]));
const bounds = q => { const x = q.map(p => p[0]), y = q.map(p => p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
const apart = (a, b) => a[2] < b[0] + 0.05 || b[2] < a[0] + 0.05 || a[3] < b[1] + 0.05 || b[3] < a[1] + 0.05;
const triHit = (A, B) => ![[A, B], [B, A]].some(([P, Q]) => P.some((a, i) => { const b = P[(i + 1) % 3], L = len(sub(b, a)); return Q.every(q => cr(a, b, q) / L < 0.05); }));
const shape = q => ({ q, t: split(q), b: bounds(q) }), hit = (A, B) => !apart(A.b, B.b) && A.t.some(a => B.t.some(b => triHit(a, b)));
const inside = (p, q) => { let on = false; q.forEach((a, i) => { const b = q[(i + 1) % q.length]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) on = !on; }); return on; };

/* 所有共用边 */
function edges(faces) {
  const key = p => p.map(v => Math.round(v * 1e4) / 1e4 + 0).join(), m = new Map(), out = [];
  for (const [id, ps] of Object.entries(faces)) ps.forEach((a, i) => { const b = ps[(i + 1) % ps.length], back = m.get(key(b) + '|' + key(a)); if (back) out.push([back, id]); else m.set(key(a) + '|' + key(b), id); });
  return out;
}
/* 把一组连接关系改成以 r 为根的树 */
function rootAt(links, r) {
  const tree = {}, done = new Set([r]), go = [r];
  while (go.length) { const a = go.shift(); for (const [p, q] of links) { const b = p === a ? q : q === a ? p : null; if (b && !done.has(b)) { done.add(b); tree[b] = a; go.push(b); } } }
  return tree;
}
/* 可以试的剪法：侧面排成一条、两头各挂一个盖；或者像花瓣一样从底面散开 */
function cuts(S, all) {
  const out = [], { rings, bot, top } = S;
  if (!rings) {
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, ids = Object.keys(S.faces);
    ids.forEach(r => { const done = new Set([r]), go = [r], l = []; while (go.length) { const a = go.shift(); all.forEach(([p, q]) => { const b = p === a ? q : q === a ? p : null; if (b && !done.has(b)) { done.add(b); l.push([a, b]); go.push(b); } }); } out.push(l); });
    for (let k = 0; k < 160; k++) { const set = Object.fromEntries(ids.map(i => [i, i])), find = a => set[a] === a ? a : find(set[a]), l = []; [...all].map(e => [rnd(), e]).sort((a, b) => a[0] - b[0]).forEach(([, [a, b]]) => { if (find(a) !== find(b)) { set[find(a)] = find(b); l.push([a, b]); } }); out.push(l); }
    return out;
  }
  const n = rings[0].length, last = rings.length - 1, pick = n > 8 ? null : rings[0].map((_, i) => i);
  rings.forEach((ring, m) => { for (let s = 0; s < n; s++) for (const j of pick || [s, (s + (n >> 1)) % n, (s + 1) % n, (s + n - 1) % n]) {
    const l = []; for (let i = 0; i < n - 1; i++) l.push([ring[(s + i) % n], ring[(s + i + 1) % n]]);
    rings.forEach((r, k) => { if (k < m) r.forEach((id, i) => l.push([rings[k + 1][i], id])); if (k > m) r.forEach((id, i) => l.push([rings[k - 1][i], id])); });
    if (bot) l.push([rings[0][j], bot]); if (top) l.push([rings[last][j], top]); out.push(l);
  } });
  /* 长轮廓一条排不下：断成两条，分别挂在正面的两条边上 */
  const F = rings.length === 1 && bot && top && S.faces[top], long = F ? F.map((a, i) => len(sub(F[(i + 1) % n], a))) : [];
  if (long.reduce((a, b) => a + b, 0) > 215) {
    const line = F.map(v => [v[0], v[1]]), out2 = i => line.every(p => cr(line[i], line[(i + 1) % n], p) > -1e-6 || S.kind !== 'prism'), ring = rings[0];
    for (let s = 0; s < n; s++) for (let q = s + 2; q < n; q++) {
      const A = [], B = []; for (let i = 0; i < n; i++) (i >= s && i < q ? A : B).push(i < q ? i : i); B.sort((a, b) => ((a - q + n) % n) - ((b - q + n) % n));
      if ([A, B].some(c => c.length < 2 || c.reduce((t, i) => t + long[i], 0) > 235)) continue;
      const chain = [A, B].flatMap(c => c.slice(1).map((i, k) => [ring[c[k]], ring[i]]));
      for (const j of A.filter(out2)) for (const k of B.filter(out2)) for (const z of [j, k]) out.push([...chain, [ring[j], top], [ring[k], top], [ring[z], bot]]);
    }
  }
  const petal = (rs, a, b) => { for (const j of pick || [0]) { const l = []; rs.forEach((r, k) => r.forEach((id, i) => l.push([k ? rs[k - 1][i] : a, id]))); if (b) l.push([rs[rs.length - 1][j], b]); out.push(l); } };
  if (bot) petal(rings, bot, top); if (top) petal([...rings].reverse(), top, bot);
  return out;
}
/* 给一条边配白边：折进去要正好藏在对面那张纸里，摊平时又不能碰到别的部分 */
function fitTab(A, i, B, j, used, top) {
  const a = A.q[i], b = A.q[(i + 1) % A.q.length], L = len(sub(b, a)), ma = B.q[j], mb = B.q[(j + 1) % B.q.length], d = unit(sub(mb, ma)), o = [-d[1], d[0]];
  for (let h = top; h >= MINTAB; h--) for (const c of [1.25, 0.7, 1.5, 2, 0.4, 3]) {
    const k = h * c; if (L - 2 * k < Math.max(1.8, L * 0.2)) continue;
    const e = 0.4, far = [[k, h], [L - k, h]].map(([x, y]) => [ma[0] + d[0] * x + o[0] * y, ma[1] + d[1] * x + o[1] * y]), low = [[k * 0.1 + e, 0.1], [L - k * 0.1 - e, 0.1]].map(([x, y]) => [ma[0] + d[0] * x + o[0] * y, ma[1] + d[1] * x + o[1] * y]);
    if (!far.every(p => inside(p, B.q)) || !low.every(p => inside(p, B.q)) || B.q.some(p => inside(p, [low[0], low[1], far[1], far[0]]))) continue;
    const t = shape(Net.tabShape(a, b, h, k)); if (used.some(s => hit(s, t))) continue;
    return { h, k, t };
  }
  return null;
}
/* 折边越宽越好粘：先按 10 毫米试，排不下再试 8 毫米 */
const unfold = (S, world) => cutOpen(S, world, 10) || cutOpen(S, world, 8);
function cutOpen(S, world, top) {
  const ids = Object.keys(S.faces), all = edges(world), down = ids.map(id => [normal(world[id])[1], Math.min(...world[id].map(p => p[1])), id]).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0][2];
  if (S.tree) return { root: S.root, tree: S.tree, tabs: [] };
  let best = null; const why = {}, no = k => { why[k] = (why[k] || 0) + 1; };
  const caps = new Set([S.top, S.bot]);
  for (const links of cuts(S, all)) {
    const tree = rootAt(links, down); let P; try { P = Net.buildPart({ faces: world, color: {}, root: down, tree, at: [0, 0] }, 0); } catch { continue; }
    const fs = P.faces.map(f => ({ ...shape(f.q), id: f.id })), bb = bounds(fs.flatMap(f => f.q)), w = bb[2] - bb[0], h = bb[3] - bb[1], long = Math.max(w, h), short = Math.min(w, h);
    if (long > AREA.y1 - AREA.y0 || short > AREA.x1 - AREA.x0) { no('太大'); continue; }
    let score = w * h; if (best && score > best.score) continue;
    if (fs.some((a, i) => fs.slice(i + 1).some(b => hit(a, b)))) { no('重叠'); continue; }
    const used = [...fs], tabs = [], hinge = ([a, b]) => tree[a] === b || tree[b] === a; let ok = true;
    for (const e of all.filter(e => !hinge(e))) {
      /* 盖子上的白边最后塞进去，最好粘 */
      const two = caps.has(e[0]) ? e : [e[1], e[0]]; let got = null;
      for (const [o, m] of [two, [two[1], two[0]]]) { const A = P.by[o], B = P.by[m], [i, j] = Net.shared(A.p, B.p), t = fitTab(A, i, B, j, used, top); if (t && (!got || t.h > got.h + 1.5)) got = { ...t, o, m }; }
      if (!got) { ok = false; no(e.join()); break; }
      used.push(got.t); tabs.push([got.o, got.m, 0, [got.h, got.k]]); /* 窄折边很难粘，宁可多用点纸 */ score += (top - got.h) * 60 + Math.max(0, 7 - got.h) * 1500;
    }
    if (!ok || (best && score > best.score)) continue;
    const b2 = bounds(used.flatMap(f => f.q)); if (Math.max(b2[2] - b2[0], b2[3] - b2[1]) > AREA.y1 - AREA.y0 - 6 || Math.min(b2[2] - b2[0], b2[3] - b2[1]) > AREA.x1 - AREA.x0 - 1) continue;
    best = { score, root: down, tree, tabs };
  }
  if (!best && root.WHY) console.log(root.WHY = why);
  return best;
}
/* 折叠分两段：先立起一圈，再封口；棱柱是先立起两个大面，再绕一圈 */
function stages(S, U) {
  const st = {}, prism = S.kind === 'prism', cap = id => id === S.top || id === S.bot;
  for (const id of Object.keys(U.tree)) st[id] = S.kind === 'hull' ? 0 : cap(id) ? (prism ? 0 : id === S.top ? 1 : 0) : prism ? (cap(U.tree[id]) ? 0 : 1) : 0;
  return st;
}
const deep = (tree, st, id) => { let s = 0; for (let f = id; f; f = tree[f]) s = Math.max(s, st[f] || 0); return s; };

/* 两个面贴在一起的部分：在 B 面的平面里裁出 A 的轮廓 */
function clip(P, T) { let out = P; for (let i = 0; i < 3 && out.length; i++) { const a = T[i], b = T[(i + 1) % 3], src = out; out = []; src.forEach((p, k) => { const q = src[(k + 1) % src.length], u = cr(a, b, p), v = cr(a, b, q); if (u >= 0) out.push(p); if ((u >= 0) !== (v >= 0)) { const s = u / (u - v); out.push([p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s]); } }); } return out; }
const area = q => Math.abs(q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0) / 2);
const ccw = t => cr(...t) < 0 ? [...t].reverse() : t;
function touch(A, B) {
  let best = null;
  for (const [i, p] of Object.entries(A.faces)) for (const [j, q] of Object.entries(B.faces)) {
    const nb = normal(q), na = normal(p), d = dot(nb, na); if (A.kind === 'flat' ? d < 0.9999 : d > -0.9999) continue;
    if (Math.abs(dot(sub(p[0], q[0]), nb)) > (A.kind === 'flat' ? 1.25 : 0.75)) continue;
    const x = unit(sub(q[1], q[0])), y = cross(nb, x), to = v => { const e = sub(v, q[0]); return [dot(e, x), dot(e, y)]; }, P = p.map(to), Q = q.map(to); let sum = 0, cx = 0, cy = 0;
    split(d < 0 ? [...P].reverse() : P).forEach(a => split(Q).forEach(b => { const c = clip(ccw(a), ccw(b)); if (c.length < 3) return; const s = area(c); sum += s; cx += s * c.reduce((m, v) => m + v[0], 0) / c.length; cy += s * c.reduce((m, v) => m + v[1], 0) / c.length; }));
    if (sum > 12 && (!best || sum > best.area)) best = { area: sum, own: i, face: j, n: nb, line: p, mid: [0, 1, 2].map(k => q[0][k] + x[k] * cx / sum + y[k] * cy / sum), share: sum / area(P) };
  }
  return best;
}

/* 排版：把每片展开图画成小格子，从上往下、从左往右找第一个放得下的位置 */
function mask(P, label) {
  const list = [...P.faces, ...P.tabs].map(s => shape(s.q)), all = bounds(list.flatMap(s => s.q)), w = Math.max(all[2] - all[0], label), h = all[3] - all[1] + 5, nx = Math.ceil((w + GAP) / CELL), ny = Math.ceil((h + GAP) / CELL), cells = [];
  const bits = new Uint8Array(nx * ny);
  /* 每个三角形往外扩一点，留出剪刀走的缝 */
  list.forEach(s => s.t.forEach(t => { const T = ccw(t), b = bounds(T), E = T.map((a, i) => { const c = T[(i + 1) % 3], L = len(sub(c, a)); return [a, c, L]; });
    for (let x = Math.max(0, Math.floor((b[0] - all[0] - GAP) / CELL)); x < nx && x * CELL + all[0] < b[2] + GAP; x++) for (let y = Math.max(0, Math.floor((all[3] - b[3] - GAP) / CELL)); y < ny && all[3] - y * CELL > b[1] - GAP; y++) {
      const p = [all[0] + (x + 0.5) * CELL, all[3] - (y + 0.5) * CELL]; if (E.every(([a, c, L]) => cr(a, c, p) / L > -(GAP / 2 + CELL * 0.71))) bits[y * nx + x] = 1;
    } }));
  for (let y = ny - Math.ceil(6 / CELL); y < ny; y++) for (let x = 0; x < Math.min(nx, Math.ceil((label + GAP) / CELL)); x++) bits[y * nx + x] = 1;
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) if (bits[y * nx + x]) cells.push([x, y]);
  /* 先查四周的格子，撞上了能早点放弃 */
  cells.sort((a, b) => ((a[0] * 7 + a[1] * 13) % 17) - ((b[0] * 7 + b[1] * 13) % 17));
  return { cells, nx, ny, w: all[2] - all[0], h: all[3] - all[1] };
}
function pack(items) {
  const NX = Math.floor((AREA.x1 - AREA.x0) / CELL), NY = Math.floor((AREA.y1 - AREA.y0) / CELL), pages = [];
  const seek = (pg, m) => { for (let y = 0; y * CELL + m.h + 5.5 <= NY * CELL; y++) for (let x = 0; x * CELL + m.w + 0.5 <= NX * CELL; x++) { let ok = true; for (const [a, b] of m.cells) if (x + a < NX && y + b < NY && pg[(y + b) * NX + x + a]) { ok = false; break; } if (ok) return [x, y]; } return null; };
  for (const it of items.sort((a, b) => b.size - a.size)) {
    let done = false;
    for (let k = 0; !done; k++) {
      if (!pages[k]) pages[k] = new Uint8Array(NX * NY);
      let best = null;
      for (const m of it.masks) { const p = seek(pages[k], m); if (p && (!best || p[1] + m.ny < best.p[1] + best.m.ny)) best = { p, m }; }
      if (!best) { if (k > pages.length + 1 || !pages[k].some(v => v)) throw new Error(`「${it.name}」放不进一张 A4`); continue; }
      const { p, m } = best; m.cells.forEach(([a, b]) => { if (p[0] + a < NX && p[1] + b < NY) pages[k][(p[1] + b) * NX + p[0] + a] = 1; });
      const x = AREA.x0 + p[0] * CELL + 0.5, y = AREA.y1 - p[1] * CELL - 0.5;
      it.def.page = k; it.def.rot = m.rot; it.def.at = [x + m.w / 2, y - m.h / 2]; it.def.tag = { x, y: y - m.h - 3.8, w: it.label }; done = true;
    }
  }
}

function plan(kit) {
  const items = [], groups = []; let step = 2;
  /* 整体抬高或放低，让最低点正好在桌面上 */
  const low = Math.min(...kit.solids.flatMap(g => (g.copies || [g.at]).flatMap(at => Object.values(Solid.place(g.solid, at, g.rot).faces).flatMap(f => f.map(v => v[1])))));
  kit = { ...kit, solids: kit.solids.map(g => ({ ...g, copies: (g.copies || [g.at]).map(([x, y, z]) => [x, y - low, z]) })) };
  kit.solids.forEach((g, no) => {
    const ats = (g.copies || [g.at || [0, 0, 0]]).flatMap(at => g.mirror ? [[at, false], [at, true]] : [[at, false]]);
    const list = ats.map(([at, flip]) => ({ ...Solid.place(g.solid, at, g.rot, flip, kit.scale), kind: g.solid.kind, flip, g: no })), cache = {};
    list.forEach(it => {
      const U = cache[it.flip] = cache[it.flip] || unfold(g.solid, it.faces); if (!U) throw new Error(`「${g.name}」找不到合适的展开方法`);
      it.U = U; it.st = stages(g.solid, U);
    });
    const two = !no && Object.values(list[0].st).includes(1) && g.solid.kind !== 'card', from = step; step += two ? 2 : 1;
    groups.push({ name: g.name, kind: g.solid.kind, say: g.say, count: list.length, from, to: step - 1, two, letter: no ? String.fromCharCode(64 + no) : '', on: [] });
    list.forEach((it, k) => {
      const color = typeof g.color === 'string' ? { all: g.color } : { ...g.color }, art = [], fold = {}, win = {}, most = Math.max(0, ...Object.values(it.st));
      for (const id of Object.keys(it.U.tree)) { const s = it.st[id]; fold[id] = from + (two ? s : 0); if (!two && most) win[id] = s ? [0.55, 0.95] : [0.22, 0.58]; }
      for (const [ids, d] of Object.entries(g.art || {})) for (const id of ids.split(' ')) { if (!it.frames[id]) throw new Error(`「${g.name}」没有 ${id} 这个面`); art.push({ f: id, d, ...it.frames[id] }); }
      if (g.solid.kind === 'card' && g.art && g.art.F && !g.art.B) art.push({ f: 'B', d: g.art.F.map(q => ({ ...q, back: true })), ...it.frames.B });
      const def = { id: `${no}-${k}`, name: g.name, group: no, root: it.U.root, faces: it.faces, color, art, tree: it.U.tree, fold, win, tabs: it.U.tabs.map(([o, m, , z]) => [o, m, from + (two ? Math.max(deep(it.U.tree, it.st, o), deep(it.U.tree, it.st, m)) : 0), z]), kind: g.solid.kind, hulls: it.hulls };
      if (items.length) {
        def.show = from; let best = null;
        for (const o of items) { if (o.g === no) continue; const c = touch(it, o); if (c && (!best || c.area > best.area)) best = { ...c, o }; }
        def.hold = best && { area: best.area, on: best.o.def.id }; if (best) {
          const { n, o } = best, grp = groups[no], name = kit.solids[o.g].name, side = Math.abs(n[1]) > 0.7 ? (n[1] > 0 ? '上面' : '下面') : Math.abs(n[2]) > 0.7 ? (n[2] > 0 ? '前面' : '后面') : '侧面';
          if (!grp.on.some(q => q[0] === name && q[1] === side)) grp.on.push([name, side]);
          const reach = 45; def.from = n[1] < -0.7 ? [0, 0, reach + 30] : n.map(v => v * reach);
          const guide = { s: 'guide', line: best.line, mid: best.mid, t: grp.letter };
          o.def.art.push({ f: best.face, guide }); def.art.push({ f: best.own, guide: { ...guide, only: true } });
        } else def.from = [0, 40, 0];
      }
      it.def = def; items.push(it);
    });
  });
  const labels = items.map(it => (kit.solids[it.g].key || kit.solids[it.g].name).length * 3.3 + 21);
  const cache = {};
  pack(items.map((it, i) => {
    const key = it.g + '|' + it.flip;
    if (!cache[key]) cache[key] = [0, 90, 180, 270].map(rot => { const P = Net.buildPart({ ...it.def, rot, at: [0, 0] }, 0); return { ...mask(P, labels[i]), rot }; }).filter(m => m.w <= AREA.x1 - AREA.x0 - 1 && m.h <= AREA.y1 - AREA.y0 - 6);
    if (!cache[key].length) throw new Error(`「${it.def.name}」比一张 A4 还大`);
    return { name: it.def.name, label: labels[i], def: it.def, size: cache[key][0].w * cache[key][0].h, masks: cache[key] };
  }));
  return { ...kit, parts: items.map(i => i.def), groups };
}

/* 由零件和白边编号写出每一步的说明。句子都在 i18n/lang.js 里，换语言只换句子 */
function words(kit) {
  const T = Lang.step, steps = Lang.opening(kit.sheets), glue = s => { const n = kit.tabs.filter(t => t.step === s).map(t => t.n); return !n.length ? '' : n.length === 1 ? T('tab', { a: n[0] }) : T('tabs', { a: n[0], b: n[n.length - 1] }); };
  const add = (title, text, check, tip) => steps.push({ title, text, check, tip });
  kit.groups.forEach((g, i) => {
    const name = g.name, it = T(g.count > 1 ? 'itN' : 'it', { name, n: g.count });
    if (g.two) {
      const a = glue(g.from), tabs = glue(g.to), wall = g.kind === 'prism';
      add(T(wall ? 'wallT' : 'ringT', { name }), T(wall ? 'wallX' : 'ringX', { it, glue: a ? T('glue', { tabs: a }) : T('noglue') }), T(wall ? 'wallC' : 'ringC'), T('upP'));
      add(T('closeT', { name }), T(wall ? 'wrapX' : 'lidX', { tabs }), T('closeC', { name }), T(wall ? 'wrapP' : 'lidP'));
    } else {
      const on = g.on.map(([o, s]) => T('on', { name: o, side: T(s) })).join(T('and')), how = T(g.kind === 'flat' ? 'flat' : g.kind === 'card' ? 'card' : 'fold', { it, tabs: glue(g.from) });
      add(T(i ? g.kind === 'flat' ? 'stickT' : 'addT' : 'makeT', { name }), T(i ? g.count > 1 ? 'putN' : 'put' : 'one', { how, on, l: g.letter }), T(i ? 'addC' : 'makeC', { name, on }), g.count > 2 ? T('same', { n: g.count }) : '');
    }
    if (g.say) steps[steps.length - 1].tip = g.say;
  });
  const end = steps[steps.length - 1]; end.title = T('end', { title: end.title }); if (kit.done) end.check = kit.done;
  const all = kit.parts.flatMap(p => p.faces.flatMap(f => f.p)), d = [0, 1, 2].map(k => Math.max(...all.map(p => p[k])) - Math.min(...all.map(p => p[k])));
  /* 窄折边难粘，多算一份工夫 */
  const work = kit.tabs.length + kit.parts.length * 2 + kit.tabs.filter(t => t.h < 6).length;
  return { ...kit, steps, size: T('cm', { s: d.map(v => Math.max(1, Math.round(v / 10))).join('×') }), minutes: Math.max(10, Math.round((8 + work * 0.9) / 5) * 5), level: work <= 18 ? 1 : work <= 45 ? 2 : work <= 80 ? 3 : 4 };
}
root.Unfold = { plan, words, touch, hit, shape, AREA };
if (typeof module !== 'undefined') module.exports = root.Unfold;
})(typeof window !== 'undefined' ? window : globalThis);
