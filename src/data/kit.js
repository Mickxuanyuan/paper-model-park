/* 写作品用的小工具。一个作品 = 一串立体零件，第一个是主体，后面的零件要贴着前面某个零件的面。
   图案坐标是毫米，原点在面的中心（棱柱、纸片的正反面用轮廓自己的原点），x 朝右 y 朝上。 */
(function (root) {
'use strict';
const S = root.Solid || require('../core/solid.js'), K = '#3b2b26', W = '#ffffff', PINK = '#ff9db0', { flat, oval } = S;
const r = (c, x, y, w, h, q = 0) => ({ s: 'rect', c, x: x - w / 2, y: y - h / 2, w, h, r: q });
const o = (c, x, y, q) => ({ s: 'dot', c, x, y, r: q });
const e = (c, x, y, a, b, t = 0) => ({ s: 'oval', c, x, y, a, b, t });
const p = (c, ...q) => ({ s: 'poly', c, p: q });
const l = (c, w, ...q) => ({ s: 'line', c, w, p: q });
const t = (c, x, y, z, text) => ({ s: 'text', c, x, y, z, text });
const smile = (x, y, w, c = K) => ({ s: 'smile', c, x, y, w });
const star = (c, x, y, q, n = 5) => p(c, ...S.starLine(q, q * 0.45, n).map(v => [v[0] + x, v[1] + y]));
const heart = (c, x, y, z) => ({ s: 'heart', c, x, y, z });
const eyes = (dx, y, q = 2.6, c = K) => [-dx, dx].flatMap(x => [o(c, x, y, q), o(W, x + q * 0.35, y + q * 0.35, q * 0.33)]);
const cheeks = (dx, y, q = 2.6, c = PINK) => [e(c, -dx, y, q, q * 0.7), e(c, dx, y, q, q * 0.7)];
/* 一排排重复的小图案 */
const grid = (nx, ny, dx, dy, f, cx = 0, cy = 0) => Array.from({ length: nx * ny }, (_, i) => f(cx + (i % nx - (nx - 1) / 2) * dx, cy + (Math.floor(i / nx) - (ny - 1) / 2) * dy, i)).flat();
const stripes = (c, n, gap, w, h) => grid(n, 1, gap, 0, x => [r(c, x, 0, w, h)]), bands = (c, n, gap, w, h) => grid(1, n, 0, gap, (x, y) => [r(c, x, y, h, w)]);

const P = (name, solid, color, at = [0, 0, 0], opt = {}) => ({ name, solid, color, ...(Array.isArray(at[0]) ? { copies: at } : { at }), ...opt });
/* 颜色写成「a身体#ffcc00 b耳朵#aa8800」 */
function M(id, name, tag, desc, colors, solids, done, scale) {
  const palette = [...colors.matchAll(/(\w)([^#\s]+)(#[0-9a-f]{6})/g)].map(m => [m[1], m[2], m[3]]), base = palette.map(q => q[2]);
  const kit = { id, name, tag, desc, palette, sets: [base, 100, 200, 290].map(d => Array.isArray(d) ? d : base.map(c => turn(c, d))), solids: solids.flat(), done, scale };
  root.PaperKits.push(kit); return kit;
}
/* 换一套颜色：转动色相，黑白灰保持不变 */
function turn(hex, deg) {
  const [R, G, B] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), hi = Math.max(R, G, B), lo = Math.min(R, G, B), d = hi - lo, L = (hi + lo) / 2; if (d < 0.12) return hex;
  const s = d / (1 - Math.abs(2 * L - 1)), h = ((hi === R ? (G - B) / d : hi === G ? 2 + (B - R) / d : 4 + (R - G) / d) * 60 + deg + 360) % 360, a = s * Math.min(L, 1 - L);
  return '#' + [0, 8, 4].map(n => { const k = (n + h / 30) % 12; return Math.round((L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255).toString(16).padStart(2, '0'); }).join('');
}
/* 四条腿的动物：身体、四条腿、头。耳朵和尾巴用 top / side / back 另外加 */
function beast({ b, leg, hd, hy, c = 'a', hc = c, lc = c, foot, face, body = {}, head = {}, leg2 }) {
  const [w, h, d] = b, y = leg[1], z = d / 2, x = w / 2 - leg[0] / 2 - 1, q = z - leg[0] / 2 - 2;
  return [P('身体', S.box(w, h, d), c, [0, y, 0], { art: body }), P('头', S.box(...hd), hc, [0, hy, z + hd[2] / 2], { art: { F: face, ...head } }),
    P('腿', S.box(leg[0], y, leg[0]), foot ? { all: lc, D: foot } : lc, [[-x, 0, -q], [x, 0, -q], [-x, 0, q], [x, 0, q]], { art: leg2 || { F: grid(3, 1, 3.4, 0, a => [l('shade', 0.8, [a, -y / 2 + 1], [a, -y / 2 + 4])]) } })];
}
/* 贴在 z 平面上的双层纸片（朝前），和贴在左右侧面上的（x 是到中间的距离，轮廓的 +x 朝后） */
const back = (name, line, c, at, opt) => P(name, S.card(line), c, at, opt);
const side = (name, line, c, at, opt) => P(name, S.card(line), c, at, { rot: [0, 90, 0], mirror: true, ...opt });
/* 车轮、车灯、窗户、门洞、瓦片 */
const wheelArt = (R, c = '#e9e4dc') => ({ F: [o(c, 0, 0, R * 0.55), o(K, 0, 0, R * 0.18)] });
/* 两边的贴片轮子：xs 是前后位置，z 是车身半宽 */
const wheels = (R, xs, z, c = 'k', hub, name = '轮子') => [P(`右边的${name}`, flat(oval(R, R, 24)), c, xs.map(x => [x, R, z]), { art: wheelArt(R, hub) }), P(`左边的${name}`, flat(oval(R, R, 24)), c, xs.map(x => [x, R, -z]), { rot: [0, 180, 0], art: wheelArt(R, hub) })];
const lamps = (dx, y, c = '#fff3b0', q = 3) => [o(c, -dx, y, q), o(c, dx, y, q)], plate = (y, s) => [r(W, 0, y, 18, 6, 1), t(K, 0, y - 1.6, 4.6, s)];
const wins = (c, n, gap, w, h, y, x = 0) => grid(n, 1, gap, 0, a => [r(c, a, y, w, h, 1.5)], x);
const tiles = (w, h) => grid(Math.ceil(w / 9) + 1, Math.ceil(h / 7), 9, 7, (x, y, i) => [{ s: 'smile', c: 'shade', x, y, w: 9 }]);
const win = (x, y, w = 9, h = 11, c = 'g') => [r(c, x, y, w, h, 1), l(W, 1, [x, y - h / 2], [x, y + h / 2]), l(W, 1, [x - w / 2, y], [x + w / 2, y])];
const arch = (c, x, y, w, h) => [r(c, x, y + h / 2 - w / 4, w, h - w / 2), o(c, x, y + h - w / 2, w / 2)];
const all = (c, n) => Array.from({ length: n }, (_, i) => c + i).join(' ');
root.PaperKits = root.PaperKits || [];
root.Kit = { ...S, K, W, PINK, r, o, e, p, l, t, smile, star, heart, eyes, cheeks, grid, stripes, bands, P, M, beast, back, side, wheels, lamps, plate, wins, win, arch, tiles, all };
if (typeof module !== 'undefined') module.exports = root.Kit;
})(typeof window !== 'undefined' ? window : globalThis);
