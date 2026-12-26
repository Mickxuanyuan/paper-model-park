/* 纸模数据。faces 是立体形状（毫米），tree 写「哪个面连在哪个面上」，tabs 写 [粘贴边长在哪个面, 粘到哪个面, 第几步]。
   展开图、折叠角度和粘贴边编号都由 core/net.js 算出。
   art 是画在面上的图案：o 原点、x / y 两个方向（都是立体坐标），省略时用这个面的第一条边。 */
(function (root) {
'use strict';
const box = (x0, x1, y0, y1, z0, z1) => ({
  D: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], U: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]],
  F: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], B: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]],
  R: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], L: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]
});
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], neg = a => a.map(v => -v);
const rect = (c, x, y, w, h, r = 0) => ({ s: 'rect', c, x, y, w, h, r }), dot = (c, x, y, r) => ({ s: 'dot', c, x, y, r }), poly = (c, ...p) => ({ s: 'poly', c, p });
const CUT = { title: '打印，剪下来', text: '用厚一点的纸按 100% 大小打印。沿最外圈的实线剪，白色的粘贴边要留着，别剪掉。', check: '每一块纸片的边上都带着小小的白边。', tip: '先剪大块，再剪细节。用圆头儿童剪刀，大人陪着剪。' };
const CREASE = { title: '压好折痕，翻到背面', text: '红色虚线往背后折，蓝色点划线朝自己折。每一条都折一下再打开，然后把有图案的一面朝下放。', check: '纸会自己微微翘起来，粘的时候就很听话。', tip: '请大人用尺子和没水的圆珠笔先沿线划一遍，折出来特别直。' };

/* ---------- 骰子 ---------- */
const S = 25, H = 50, a = 13, m = 25, z = 37;
const pips = { D: [[a, a], [z, z], [a, z], [z, a], [a, m], [z, m]], U: [[m, m]], F: [[a, a], [z, z]], B: [[a, a], [z, z], [a, z], [z, a], [m, m]], R: [[a, z], [m, m], [z, a]], L: [[a, a], [z, z], [a, z], [z, a]] };
const dice = {
  id: 'dice', name: '骰子', icon: '🎲', tag: '数学', minutes: 15, age: '5 岁以上', size: '5×5×5 厘米',
  desc: '六个正方形，变成一个正方体', palette: [['face', '骰子', '#ffd56b'], ['dot', '点数', '#983b1e']],
  sets: [['#ffd56b', '#983b1e'], ['#9fdcc4', '#17603f'], ['#f7a8c0', '#7a1f45'], ['#a9d3f7', '#1d4f7c']],
  parts: [{
    id: 'body', root: 'D', faces: box(-S, S, 0, H, -S, S), color: { all: 'face' }, at: [105, 140],
    tree: { F: 'D', U: 'F', B: 'U', R: 'F', L: 'F' }, fold: { F: 2, R: 2, L: 2, U: 3, B: 4 },
    tabs: [['R', 'D', 2], ['L', 'D', 2], ['R', 'U', 3], ['L', 'U', 3], ['R', 'B', 4], ['L', 'B', 4], ['B', 'D', 4]],
    art: Object.entries(pips).map(([f, ps]) => ({ f, d: ps.map(([x, y]) => dot('dot', x, y, 5)) }))
  }],
  steps: [CUT, CREASE,
    { title: '立起三面墙', text: '6 点那一面当底。把 2 点、3 点、4 点三面立起来，3 点和 4 点的白边粘到底面里侧。', check: '像一个少了一面墙、没有盖子的小盒子。', tip: '胶涂在白边有图案的那一面。粘好后数十下再松手。' },
    { title: '盖上盖子', text: '把 1 点那一面放平当盖子，两边的白边粘到它的里侧。', check: '只剩后面还开着。' },
    { title: '封上最后一面，完成！', text: '给剩下的白边都涂上胶，把 5 点那一面放下来压平。', check: '相对的两面加起来都是 7：1 对 6，2 对 5，3 对 4。', tip: '拆开看看：这就是正方体 11 种展开图里的一种。' }]
};

/* ---------- 小房子 ---------- */
const W = 25, G = 30, E = 40, P = 65, b = box(-W, W, 0, E, -G, G);
const house = {
  id: 'house', name: '小房子', icon: '🏠', tag: '建筑', minutes: 30, age: '6 岁以上', size: '6×7×7 厘米',
  desc: '带大屋檐的小屋，能摆成一条街', palette: [['wall', '墙', '#ffe3b8'], ['roof', '屋顶', '#e8735a'], ['door', '门', '#8a5a3c'], ['glass', '窗户', '#9fd4f2']],
  sets: [['#ffe3b8', '#e8735a', '#8a5a3c', '#9fd4f2'], ['#e6f4d8', '#5a9a6b', '#b5633a', '#fff0a8'], ['#fbdce6', '#8f6fc4', '#c24a74', '#c9e9ff'], ['#dcebfa', '#3f6fa8', '#d9862f', '#fff3b5']],
  parts: [{
    id: 'body', root: 'D', at: [115, 148], color: { all: 'wall', D: 'door', roofR: 'plain', roofL: 'plain' },
    faces: { D: b.D, R: b.R, L: b.L, F: [[-W, 0, G], [W, 0, G], [W, E, G], [0, P, G], [-W, E, G]], B: [[W, 0, -G], [-W, 0, -G], [-W, E, -G], [0, P, -G], [W, E, -G]], roofR: [[W, E, G], [W, E, -G], [0, P, -G], [0, P, G]], roofL: [[-W, E, -G], [-W, E, G], [0, P, G], [0, P, -G]] },
    tree: { R: 'D', F: 'R', B: 'R', L: 'F', roofR: 'R', roofL: 'L' }, fold: { R: 2, F: 2, B: 2, L: 3, roofR: 4, roofL: 4 },
    tabs: [['D', 'F', 2], ['D', 'B', 2], ['D', 'L', 3], ['L', 'B', 3], ['roofR', 'F', 4], ['roofR', 'B', 4], ['roofL', 'F', 4], ['roofL', 'B', 4], ['roofR', 'roofL', 4]],
    art: [
      { f: 'F', d: [rect('door', 18, 0, 14, 24, 2), dot('#ffd56b', 29, 12, 1.2), dot('glass', 25, 43, 6), rect('glass', 5, 13, 9, 10, 1), rect('glass', 36, 13, 9, 10, 1)] },
      { f: 'B', d: [rect('glass', 10, 14, 12, 13, 1), rect('glass', 28, 14, 12, 13, 1)] },
      ...['R', 'L'].map(f => ({ f, d: [rect('glass', 9, 13, 14, 14, 1), rect('glass', 37, 13, 14, 14, 1), rect('door', 7, 9, 18, 3, 1), rect('door', 35, 9, 18, 3, 1)] }))
    ]
  }, {
    id: 'cover', root: 'r', rot: 90, at: [53, 218], from: [0, 45, 0], show: 5, color: { all: 'roof' },
    faces: { r: [[31, 35, 35], [31, 35, -35], [0, 66, -35], [0, 66, 35]], l: [[-31, 35, -35], [-31, 35, 35], [0, 66, 35], [0, 66, -35]] },
    tree: { l: 'r' }, fold: { l: 5 },
    art: ['r', 'l'].map(f => ({ f, d: [8, 18, 28].flatMap(y => [0, 1, 2, 3, 4, 5].map(i => ({ s: 'arc', c: 'shade', x: 5.8 + i * 11.6, y: y + 5, r: 5.4 }))) }))
  }],
  steps: [CUT, CREASE,
    { title: '立起三面墙', text: '和门颜色一样的长方形是地板。先立起连着地板的侧墙，再把前墙和后墙转过来，地板上的白边粘到墙的里侧。', check: '三面墙站好了，像一间打开的娃娃屋。', tip: '先粘有门的前墙，等它干了再粘后墙。' },
    { title: '关上最后一面墙', text: '把另一面侧墙合过来，和地板、后墙粘在一起。', check: '四面墙都站直了，上面还开着。' },
    { title: '合上屋顶', text: '把左右两片斜面盖上去，边上的白边粘到前后墙的里侧，最上面的白边把两片接在一起。', check: '房子完全封好了，屋顶还没有瓦片。', tip: '这一步的白边最多，请大人帮忙扶一下。' },
    { title: '铺上瓦片，完成！', text: '把有瓦片的大屋顶沿中线对折，背面涂满胶，对准屋脊盖上去。', check: '四周都露出一圈屋檐。', tip: '多打印几张、换几套颜色，就能摆出一条小街。' }]
};

/* ---------- 小汽车 ---------- */
const V = 20, C = [[0, 0], [92, 0], [92, 18], [68, 23], [56, 42], [16, 42], [0, 22]].map(([x, y]) => [x - 46, y]);
const strip = i => { const p = C[i], q = C[(i + 1) % C.length]; return [[...p, -V], [...q, -V], [...q, V], [...p, V]]; };
const wheel = (cx, s) => Array.from({ length: 28 }, (_, i) => { const t = i / 14 * Math.PI * s; return [cx + 11 * Math.cos(t), 8 + 11 * Math.sin(t), s * (V + 0.7)]; });
const names = ['D', 'nose', 'hood', 'wind', 'roof', 'slope', 'tail'];
const carSide = (f, s) => ({ f, o: [-46, 0, s * V], x: X, y: Y, d: [
  poly('glass', [19, 38], [34, 38], [34, 25], [9, 25]), poly('glass', [38, 38], [54, 38], [62, 25], [38, 25]),
  rect('trim', 2, 9, 88, 3), rect('trim', 40, 18, 7, 2, 1), dot('guide', 20, 8, 8), dot('guide', 72, 8, 8)] });
const car = {
  id: 'car', name: '小汽车', icon: '🚗', tag: '交通', minutes: 45, age: '7 岁以上', size: '9×5×4 厘米',
  desc: '有车窗、车灯和四个轮子', palette: [['body', '车身', '#ff8f6b'], ['glass', '车窗', '#bfe6fa'], ['trim', '腰线', '#fff3d6'], ['wheel', '轮胎', '#4a3c38']],
  sets: [['#ff8f6b', '#bfe6fa', '#fff3d6', '#4a3c38'], ['#6fb6ee', '#e5f6ff', '#ffe07a', '#3b4252'], ['#8fcf8a', '#d9f3ff', '#ffffff', '#4b4038'], ['#c79bf0', '#ffe9f3', '#ffd56b', '#4a3560']],
  parts: [{
    id: 'body', root: 'D', rot: 90, at: [78, 148], color: { all: 'body', D: 'trim' },
    faces: { ...Object.fromEntries(names.map((n, i) => [n, strip(i)])), R: C.map(p => [...p, V]), L: [...C].reverse().map(p => [...p, -V]) },
    tree: { nose: 'D', hood: 'nose', wind: 'hood', tail: 'D', slope: 'tail', roof: 'slope', R: 'D', L: 'D' },
    fold: { R: 2, L: 2, nose: 2, tail: 2, hood: 3, wind: 3, slope: 4, roof: 4 },
    tabs: [['R', 'nose', 2], ['L', 'nose', 2], ['R', 'tail', 2], ['L', 'tail', 2], ['R', 'hood', 3], ['L', 'hood', 3], ['R', 'wind', 3], ['L', 'wind', 3], ['R', 'slope', 4], ['L', 'slope', 4], ['R', 'roof', 4], ['L', 'roof', 4], ['wind', 'roof', 4]],
    art: [carSide('R', 1), carSide('L', -1),
      { f: 'nose', o: [46, 0, V], x: neg(Z), y: Y, d: [dot('#fff3b0', 7, 11, 3.6), dot('#fff3b0', 33, 11, 3.6), rect('wheel', 13, 7, 14, 4, 2)] },
      { f: 'tail', o: [-46, 0, -V], x: Z, y: Y, d: [rect('#e5484d', 3, 11, 7, 5, 1.5), rect('#e5484d', 30, 11, 7, 5, 1.5), rect('#ffffff', 13, 7, 14, 6, 1)] },
      { f: 'wind', d: [rect('glass', 0, 0, 0, 0)] }]
  }, ...[[26, 1], [-26, 1], [26, -1], [-26, -1]].map(([x, s], i) => ({
    id: 'wheel' + i, root: 'w', at: [178, 60 + i * 28], from: [0, 0, s * 30], show: 5, color: { all: 'wheel' }, faces: { w: wheel(x, s) },
    art: [{ f: 'w', o: [x, 8, s * V], x: X, y: Y, d: [dot('#f4efe9', 0, 0, 6), dot('wheel', 0, 0, 1.8)] }]
  }))],
  steps: [CUT, CREASE,
    { title: '立起车身', text: '和腰线颜色一样的长方形是车底。把左右两个车身侧面立起来，再立起车头和车尾，和侧面的白边粘好。', check: '像一只没有盖子的小船。', tip: '车头有黄色的车灯，车尾有红色的尾灯。' },
    { title: '粘引擎盖和前窗', text: '从车头往后，把引擎盖放平一点，前窗沿蓝色点划线斜着立起来，两边都粘在侧面的白边上。', check: '前窗的边和侧面的轮廓完全贴合。', tip: '一次只粘一段，粘稳了再粘下一段。' },
    { title: '粘后窗和车顶', text: '从车尾往前，把后窗和车顶盖下来，粘住两边，最后和前窗接在一起。', check: '车身封好了，看不到里面。' },
    { title: '装上轮子，完成！', text: '四个轮子的背面涂胶，对准车身两侧的圆圈贴上去。', check: '四个轮子一样高，车能站稳。', tip: '想让轮子更结实，先把圆片贴在硬纸板上再剪下来。' }]
};
/* 前窗和后窗的玻璃：四周留出 3 毫米 */
const glassOn = (f, i) => { const L = Math.hypot(C[(i + 1) % 7][0] - C[i][0], C[(i + 1) % 7][1] - C[i][1]); return { f, d: [rect('glass', 3, 4, L - 6, 2 * V - 8, 2)] }; };
car.parts[0].art = car.parts[0].art.filter(q => q.f !== 'wind').concat(glassOn('wind', 3), glassOn('slope', 5));

root.PaperKits = root.PaperKits || []; root.PaperKits.push(dice, house, car);
if (typeof module !== 'undefined') module.exports = root.PaperKits;
})(typeof window !== 'undefined' ? window : globalThis);
