/* 立体零件：长方体、棱柱、旋转体、多面体、双层纸片、单层贴片。
   单位毫米，y 朝上，零件自己的原点在底面中心；ring 是绕一圈的侧面，caps 是两头的面。 */
(function (root) {
'use strict';
const Net = root.Net || require('./net.js'), { sub, dot, cross, len, unit, normal } = Net, PI = Math.PI;
const ids = (p, n) => Array.from({ length: n }, (_, i) => p + i);

/* 长方体；tw / td 是顶面的宽和深（做梯形），dx / dz 是顶面的偏移 */
function box(w, h, d, { tw = w, td = d, dx = 0, dz = 0 } = {}) {
  const v = (x, y, z) => y ? [x * tw / 2 + dx, h, z * td / 2 + dz] : [x * w / 2, 0, z * d / 2];
  const faces = {
    D: [v(-1, 0, -1), v(1, 0, -1), v(1, 0, 1), v(-1, 0, 1)], U: [v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1)],
    F: [v(-1, 0, 1), v(1, 0, 1), v(1, 1, 1), v(-1, 1, 1)], R: [v(1, 0, 1), v(1, 0, -1), v(1, 1, -1), v(1, 1, 1)],
    B: [v(1, 0, -1), v(-1, 0, -1), v(-1, 1, -1), v(1, 1, -1)], L: [v(-1, 0, -1), v(-1, 0, 1), v(-1, 1, 1), v(-1, 1, -1)]
  };
  return { kind: 'box', faces, rings: [['F', 'R', 'B', 'L']], bot: 'D', top: 'U', hulls: [[...faces.D, ...faces.U]] };
}
/* 棱柱：正面轮廓（从前面看逆时针）往后拉出厚度 d。面 F B 是正反面，s0 s1… 是每条边 */
function prism(line, d) {
  if (line.reduce((s, a, i) => { const b = line[(i + 1) % line.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0) < 0) line = [...line].reverse();
  const n = line.length, z = d / 2, faces = { F: line.map(p => [...p, z]), B: [...line].reverse().map(p => [...p, -z]) };
  line.forEach((p, i) => { const q = line[(i + 1) % n]; faces['s' + i] = [[...p, -z], [...q, -z], [...q, z], [...p, z]]; });
  return { kind: 'prism', faces, rings: [ids('s', n)], bot: 'B', top: 'F', org: { F: [0, 0, z], B: [0, 0, -z] }, hulls: Net.triangles(line).map(t => t.flatMap(i => [[...line[i], z], [...line[i], -z]])) };
}
/* 旋转体：n 边形，一层层 [半径, 高度]。半径是到面中心的距离，0 表示尖顶。面 a0 正对前方，一层用一个字母 */
function lathe(n, rows) {
  const R = 1 / Math.cos(PI / n), at = ([r, y], i) => { const t = (i - 0.5) * 2 * PI / n; return [r * R * Math.sin(t), y, r * R * Math.cos(t)]; };
  const faces = {}, rings = [], loop = k => Array.from({ length: n }, (_, i) => at(rows[k], i));
  for (let k = 0; k < rows.length - 1; k++) {
    const c = String.fromCharCode(97 + k); rings.push(ids(c, n));
    for (let i = 0; i < n; i++) {
      const lo = rows[k][0] ? [at(rows[k], i), at(rows[k], i + 1)] : [[0, rows[k][1], 0]], hi = rows[k + 1][0] ? [at(rows[k + 1], i + 1), at(rows[k + 1], i)] : [[0, rows[k + 1][1], 0]];
      faces[c + i] = [...lo, ...hi];
    }
  }
  const last = rows.length - 1, bot = rows[0][0] ? 'D' : null, top = rows[last][0] ? 'U' : null;
  if (bot) faces.D = loop(0).reverse(); if (top) faces.U = loop(last);
  return { kind: 'lathe', faces, rings, bot, top, hulls: rows.slice(1).map((_, k) => [...loop(k), ...loop(k + 1)]) };
}
const cone = (n, r, h) => lathe(n, [[r, 0], [0, h]]);
/* 凸多面体：给出顶点，自动找出每个面 */
function hull(vs) {
  const faces = {}, seen = new Set(), n = vs.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    let m = cross(sub(vs[j], vs[i]), sub(vs[k], vs[i])); if (len(m) < 1e-6) continue; m = unit(m);
    const ds = vs.map(v => dot(sub(v, vs[i]), m)); if (ds.some(d => d > 1e-6)) { if (ds.some(d => d < -1e-6)) continue; m = m.map(v => -v); }
    const on = vs.map((_, q) => q).filter(q => Math.abs(ds[q]) < 1e-6), key = on.join(); if (seen.has(key)) continue; seen.add(key);
    const c = [0, 1, 2].map(a => on.reduce((s, q) => s + vs[q][a], 0) / on.length), x = unit(sub(vs[on[0]], c)), y = cross(m, x);
    faces['f' + (seen.size - 1)] = on.map(q => [Math.atan2(dot(sub(vs[q], c), y), dot(sub(vs[q], c), x)), vs[q]]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
  }
  return { kind: 'hull', faces, hulls: [vs] };
}
/* 双层纸片：正反两面沿 hinge 那条边对折粘平，两面都有颜色 */
function card(line, hinge) {
  const T = 0.3; if (line.reduce((s, a, i) => { const b = line[(i + 1) % line.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0) < 0) line = [...line].reverse();
  const n = line.length, cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), size = i => Math.hypot(...sub(line[(i + 1) % n], line[i]));
  if (hinge == null) hinge = ids('', n).map(Number).filter(i => line.every(p => cr(line[i], line[(i + 1) % n], p) > -1e-6)).sort((a, b) => size(b) - size(a))[0];
  const p = line[hinge], q = line[(hinge + 1) % n];
  return { kind: 'card', faces: { F: line.map(v => [...v, T]), B: [...line].reverse().map(v => [...v, -T]), S: [[...p, -T], [...q, -T], [...q, T], [...p, T]] }, tree: { S: 'F', B: 'S' }, root: 'F', org: { F: [0, 0, T], B: [0, 0, -T] }, hulls: [] };
}
/* 单层贴片：背面涂胶，直接贴 */
const flat = line => ({ kind: 'flat', faces: { F: line.map(v => [...v, 0.5]) }, tree: {}, root: 'F', org: { F: [0, 0, 0.5] }, hulls: [] });

/* 轮廓 */
const oval = (rx, ry = rx, n = 24, cx = 0, cy = 0) => Array.from({ length: n }, (_, i) => [cx + rx * Math.cos(i / n * 2 * PI), cy + ry * Math.sin(i / n * 2 * PI)]);
const starLine = (R, r, n = 5, cy = 0) => Array.from({ length: n * 2 }, (_, i) => { const t = PI / 2 + i * PI / n, q = i % 2 ? r : R; return [q * Math.cos(t), cy + q * Math.sin(t)]; });
const block = (w, h, cx = 0, y = 0) => [[cx - w / 2, y], [cx + w / 2, y], [cx + w / 2, y + h], [cx - w / 2, y + h]];

/* 旋转（度，先 x 再 y 再 z）、左右镜像、平移 */
function place(S, at, rot = [0, 0, 0], flip, scale = 1) {
  const [a, b, c] = rot.map(v => v * PI / 180);
  const spin = ([x, y, z]) => {
    [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
    [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)];
    return [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c), z];
  };
  const move = p => { const q = spin(p); if (flip) q[0] = -q[0]; return q.map((v, i) => +((v + (flip && !i ? -at[0] : at[i])) * scale).toFixed(9)); };
  const faces = {}, frames = {};
  for (const [id, ps] of Object.entries(S.faces)) {
    const n = normal(ps), x = Math.abs(n[1]) < 0.97 ? unit(cross([0, 1, 0], n)) : unit(sub([1, 0, 0], n.map(v => v * n[0]))), y = cross(n, x);
    const X = ps.map(p => dot(p, x)), Y = ps.map(p => dot(p, y)), mid = v => (Math.min(...v) + Math.max(...v)) / 2, k = dot(ps[0], n), mx = mid(X), my = mid(Y);
    const o = S.org && S.org[id] || [0, 1, 2].map(i => x[i] * mx + y[i] * my + n[i] * k);
    faces[id] = flip ? ps.map(move).reverse() : ps.map(move);
    /* 镜像零件上的图案也跟着镜像 */
    const O = move(o); frames[id] = { o: O, x: sub(move(o.map((v, i) => v + x[i])), O), y: sub(move(o.map((v, i) => v + y[i])), O) };
  }
  return { faces, frames, hulls: S.hulls.map(h => h.map(move)) };
}
root.Solid = { box, prism, lathe, cone, hull, card, flat, oval, starLine, block, place };
if (typeof module !== 'undefined') module.exports = root.Solid;
})(typeof window !== 'undefined' ? window : globalThis);
