/* 纸模引擎：由立体形状算出展开图、粘贴边和折叠角度。
   立体坐标单位是毫米，y 朝上；每个面的顶点从外面看是逆时针。
   展开图坐标也是毫米，左下角为原点，y 朝上；印刷面就是外面。 */
(function (root) {
'use strict';
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(...a), unit = a => { const l = len(a); return a.map(v => v / l); };
const near = (a, b) => len(sub(a, b)) < 1e-6;
const PAGE = { w: 210, h: 297, margin: 8 }, TAB = 8;

function normal(ps) {
  const n = [0, 0, 0];
  ps.forEach((a, i) => { const b = ps[(i + 1) % ps.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); });
  return unit(n);
}
/* 3×4 矩阵，按行存放 */
const mul = (A, B) => { const o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o.push(A[r * 4] * B[c] + A[r * 4 + 1] * B[4 + c] + A[r * 4 + 2] * B[8 + c] + (c === 3 ? A[r * 4 + 3] : 0)); return o; };
const apply = (M, p) => [0, 1, 2].map(r => M[r * 4] * p[0] + M[r * 4 + 1] * p[1] + M[r * 4 + 2] * (p[2] || 0) + M[r * 4 + 3]);
/* 绕展开图里的线 a→b 转；正数是往印刷面的背后折 */
function hinge([a, b], ang) {
  const [x, y] = unit(sub(b, a)), c = Math.cos(ang), s = Math.sin(ang), k = 1 - c;
  const R = [c + x * x * k, x * y * k, y * s, 0, x * y * k, c + y * y * k, -x * s, 0, -y * s, x * s, c, 0], q = apply(R, a);
  R[3] = a[0] - q[0]; R[7] = a[1] - q[1]; R[11] = -q[2]; return R;
}
/* 共用边：A 的第 i 条边和 B 的第 j 条边方向相反 */
function shared(A, B) {
  for (let i = 0; i < A.length; i++) for (let j = 0; j < B.length; j++) if (near(A[i], B[(j + 1) % B.length]) && near(A[(i + 1) % A.length], B[j])) return [i, j];
  return null;
}
/* 相邻两面之间要折的角度：凸边为正（山折），凹边为负（谷折） */
function dihedral(A, B, i) {
  const n = A.n, e = unit(sub(A.p[(i + 1) % A.p.length], A.p[i])), inB = cross(e, B.n);
  return Math.acos(Math.max(-1, Math.min(1, dot(n, B.n)))) * (dot(inB, n) < 0 ? 1 : -1);
}
/* 耳切法，把任意简单多边形切成三角形，返回顶点序号 */
function triangles(ps) {
  const c = (a, b, d) => (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]), idx = ps.map((_, i) => i), out = [];
  while (idx.length > 3) {
    const k = idx.findIndex((q, i) => {
      const a = ps[idx[(i + idx.length - 1) % idx.length]], b = ps[q], d = ps[idx[(i + 1) % idx.length]];
      return c(a, b, d) > 1e-9 && !idx.some(m => { const p = ps[m]; return p !== a && p !== b && p !== d && c(a, b, p) >= 0 && c(b, d, p) >= 0 && c(d, a, p) >= 0; });
    });
    if (k < 0) throw new Error('多边形切不开');
    out.push([idx[(k + idx.length - 1) % idx.length], idx[k], idx[(k + 1) % idx.length]]); idx.splice(k, 1);
  }
  return [...out, idx];
}

/* 长在边 a→b 外侧的粘贴边：高 h，两头各收进 k */
function tabShape(a, b, h, k) {
  const d = unit(sub(b, a)), o = [d[1], -d[0]];
  return [b, a, [a[0] + d[0] * k + o[0] * h, a[1] + d[1] * k + o[1] * h], [b[0] - d[0] * k + o[0] * h, b[1] - d[1] * k + o[1] * h]];
}

function buildPart(def, no) {
  const faces = Object.entries(def.faces).map(([id, p]) => ({ id, p, n: normal(p), color: def.color[id] || def.color.all, step: (def.fold || {})[id], win: (def.win || {})[id], part: no }));
  const by = Object.fromEntries(faces.map(f => [f.id, f])), order = [], tree = def.tree || {};
  const place = (f, q0, rot) => {
    f.e1 = unit(sub(f.p[1], f.p[0])); f.e2 = cross(f.n, f.e1); f.rot = rot; f.q0 = q0;
    const c = Math.cos(rot), s = Math.sin(rot);
    f.flat = v => { const d = sub(v, f.p[0]), x = dot(d, f.e1), y = dot(d, f.e2); return [f.q0[0] + x * c - y * s, f.q0[1] + x * s + y * c]; };
    f.q = f.p.map(f.flat); order.push(f);
  };
  place(by[def.root], [0, 0], (def.rot || 0) * Math.PI / 180);
  for (let i = 0; i < order.length; i++) for (const f of faces) {
    const P = order[i]; if (tree[f.id] !== P.id || f.q) continue;
    const e = shared(P.p, f.p); if (!e) throw new Error(`${P.id} 和 ${f.id} 没有共用边`);
    const a = P.q[e[0]], b = P.q[(e[0] + 1) % P.q.length], j1 = (e[1] + 1) % f.p.length;
    /* 让 f 的那条边正好接在 b→a 上 */
    const e1 = unit(sub(f.p[1], f.p[0])), e2 = cross(f.n, e1), loc = v => { const d = sub(v, f.p[0]); return [dot(d, e1), dot(d, e2)]; };
    const u = sub(loc(f.p[j1]), loc(f.p[e[1]])), w = sub(a, b), rot = Math.atan2(w[1], w[0]) - Math.atan2(u[1], u[0]), l = loc(f.p[e[1]]);
    place(f, [b[0] - l[0] * Math.cos(rot) + l[1] * Math.sin(rot), b[1] - l[0] * Math.sin(rot) - l[1] * Math.cos(rot)], rot);
    f.parent = P; f.edge = e[0]; f.angle = dihedral(P, f, e[0]); f.used = e[1];
  }
  if (order.length !== faces.length) throw new Error('有面没有接到展开图上');
  const tabs = (def.tabs || []).map(([owner, mate, step, size]) => {
    const A = by[owner], B = by[mate], e = shared(A.p, B.p); if (!e) throw new Error(`粘贴边 ${owner}-${mate} 没有共用边`);
    return { A, B, i: e[0], j: e[1], step, size, angle: dihedral(A, B, e[0]), part: no };
  });
  /* 移到纸上指定的位置：at 是整块（含粘贴边）外框的中心 */
  const outline = () => { tabs.forEach(t => {
    const a = t.A.q[t.i], b = t.A.q[(t.i + 1) % t.A.q.length], L = len(sub(b, a)), [h, k] = t.size || [Math.min(TAB, L * 0.36), Math.min(TAB, L * 0.36) * 1.25];
    t.a = a; t.b = b; t.ma = t.B.q[t.j]; t.mb = t.B.q[(t.j + 1) % t.B.q.length];
    t.q = tabShape(a, b, h, k); t.h = h;
  }); };
  outline();
  const all = [...faces, ...tabs].flatMap(f => f.q), box = [0, 1].map(k => [Math.min(...all.map(p => p[k])), Math.max(...all.map(p => p[k]))]);
  const mv = def.at.map((v, k) => v - (box[k][0] + box[k][1]) / 2);
  faces.forEach(f => { f.q0 = [f.q0[0] + mv[0], f.q0[1] + mv[1]]; f.q = f.p.map(f.flat); }); outline();
  /* 根面从展开图回到立体位置的矩阵 */
  const R = by[def.root], c = Math.cos(R.rot), s = Math.sin(R.rot), X = R.e1.map((v, i) => v * c - R.e2[i] * s), Y = R.e1.map((v, i) => v * s + R.e2[i] * c), O = R.p[0].map((v, i) => v - R.q0[0] * X[i] - R.q0[1] * Y[i]);
  const home = [0, 1, 2].flatMap(i => [X[i], Y[i], R.n[i], O[i]]);
  return { page: 0, ...def, no, faces: order, by, tabs, home, center: def.at };
}
/* 每个面和粘贴边的矩阵。amount(面或粘贴边) 返回 0~1 的折叠进度 */
function fold(part, base, amount) {
  const out = new Map();
  part.faces.forEach(f => out.set(f, f.parent ? mul(out.get(f.parent), hinge([f.parent.q[f.edge], f.parent.q[(f.edge + 1) % f.parent.q.length]], f.angle * amount(f))) : base));
  /* 粘贴边多折 2.5 度，压在对面那张纸的里侧 */
  part.tabs.forEach(t => out.set(t, mul(out.get(t.A), hinge([t.a, t.b], (t.angle + 0.044) * amount(t)))));
  return out;
}
function build(model) {
  try {
    if (model.solids) model = (root.Unfold || require('./unfold.js')).plan(model);
    const parts = model.parts.map(buildPart), tabs = parts.flatMap(p => p.tabs);
    tabs.sort((a, b) => a.step - b.step).forEach((t, i) => { t.n = i + 1; });
    const kit = { ...model, parts, tabs, sheets: 1 + Math.max(...parts.map(p => p.page)) };
    return kit.groups ? (root.Unfold || require('./unfold.js')).words(kit) : kit;
  } catch (e) { e.message = `${model.name}：${e.message}`; throw e; }
}
root.Net = { build, buildPart, tabShape, normal, shared, fold, apply, triangles, sub, len, unit, dot, cross, near, PAGE };
if (typeof module !== 'undefined') module.exports = root.Net;
})(typeof window !== 'undefined' ? window : globalThis);
