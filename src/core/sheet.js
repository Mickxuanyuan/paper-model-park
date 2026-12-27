/* 把展开图画成 SVG，单位就是毫米。屏幕上的图纸、打印的图纸和 3D 模型的贴图都来自这里，所以永远一致。 */
(function () {
'use strict';
const { PAGE, sub, len } = Net, H = PAGE.h, r3 = v => +v.toFixed(3);
const pts = ps => ps.map(([x, y]) => `${r3(x)},${r3(H - y)}`).join(' ');
const add = (a, b) => a.map((v, i) => v + b[i]);
function shape(d, col, line) {
  const guide = d.c === 'guide', shade = d.c === 'shade', fill = guide || shade ? 'none' : line ? '#fff' : col(d.c);
  const paint = line ? 'fill="#fff" stroke="#999" stroke-width=".3"' : shade ? 'fill="#000" fill-opacity=".14"' : `fill="${col(d.c)}"`;
  const st = shade && d.s !== 'arc' ? paint : `fill="${fill}" ${guide ? 'stroke="#000" stroke-opacity=".35" stroke-width=".3" stroke-dasharray="1 1"' : shade ? `stroke="${line ? '#999' : '#000'}" stroke-opacity="${line ? 1 : 0.2}" stroke-width=".5"` : line ? 'stroke="#999" stroke-width=".3"' : ''}`;
  if (d.s === 'line') return `<polyline points="${d.p.map(p => p.join()).join(' ')}" fill="none" stroke="${line ? '#999' : shade ? '#000' : col(d.c)}" ${shade && !line ? 'stroke-opacity=".2"' : ''} stroke-width="${line ? Math.min(d.w, 0.5) : d.w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (d.s === 'smile') return `<path d="M${d.x - d.w / 2} ${d.y}q${d.w / 2} ${-d.w * 0.55} ${d.w} 0" fill="none" stroke="${line ? '#999' : shade ? '#000' : col(d.c)}" ${shade && !line ? 'stroke-opacity=".22"' : ''} stroke-width="${line ? 0.4 : shade ? 0.8 : 1.1}" stroke-linecap="round"/>`;
  if (d.s === 'oval') return `<ellipse cx="${d.x}" cy="${d.y}" rx="${d.a}" ry="${d.b}" ${d.t ? `transform="rotate(${d.t} ${d.x} ${d.y})"` : ''} ${paint}/>`;
  if (d.s === 'text') return `<text transform="translate(${d.x} ${d.y}) scale(${d.back ? -1 : 1} -1)" font-size="${d.z}" text-anchor="middle" font-family="Poppins,'Microsoft YaHei','PingFang SC',sans-serif" font-weight="700" ${line ? 'fill="#fff" stroke="#999" stroke-width=".3"' : `fill="${col(d.c)}"`}>${d.text}</text>`;
  if (d.s === 'heart') { const k = d.z / 20; return `<path transform="translate(${d.x} ${d.y}) scale(${k} ${-k})" d="M0 9C-16-2-9-11-4-9-1-8 0-5 0-4 0-5 1-8 4-9 9-11 16-2 0 9Z" ${paint}/>`; }
  if (d.s === 'rect') return `<rect x="${d.x}" y="${d.y}" width="${d.w}" height="${d.h}" rx="${d.r}" ${st}/>`;
  if (d.s === 'dot') return `<circle cx="${d.x}" cy="${d.y}" r="${d.r}" ${st}/>`;
  if (d.s === 'arc') return `<path d="M${d.x - d.r} ${d.y}a${d.r} ${d.r} 0 0 0 ${2 * d.r} 0" ${st}/>`;
  return `<polygon points="${d.p.map(p => p.join()).join(' ')}" ${st}/>`;
}
/* colors: { 区域: 颜色 }；line 线稿；numbers 标编号；page 加上页眉和校准尺 */
const FONT = "Poppins,'PingFang SC','Microsoft YaHei',sans-serif";
/* 字号不超过 size，也不超过能放下的宽度；汉字算 1 个字宽，其他算 0.6，叠在上下的泰文符号不占宽度 */
const fit = (s, size, room) => r3(Math.min(size, room / [...s].reduce((n, c) => n + (/[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/.test(c) ? 0 : c > '\u2e80' ? 1 : 0.6), 0)));
let uid = 0;
function draw(kit, colors, { line = false, numbers = true, page = false, no = 0 } = {}) {
  const col = c => c === 'plain' ? '#ffffff' : colors[c] || c, out = [], cuts = [], folds = [], nums = [];
  const seg = (a, b) => `<line x1="${r3(a[0])}" y1="${r3(H - a[1])}" x2="${r3(b[0])}" y2="${r3(H - b[1])}"`;
  const foldLine = (a, b, ang) => folds.push(`${seg(a, b)} ${ang > 0 ? 'stroke="#d92f4b" stroke-dasharray="2.2 1.2"' : 'stroke="#2563eb" stroke-dasharray="3 1 .6 1"'} stroke-width=".35"/>`);
  const num = (n, p, size, op) => nums.push(`<text x="${r3(p[0])}" y="${r3(H - p[1] + size * 0.36)}" font-size="${size}" text-anchor="middle" font-family="Poppins,Arial,sans-serif" font-weight="700" fill="#241911" fill-opacity="${op}">${n}</text>`);
  for (const p of kit.parts) {
    if (p.page !== no) continue;
    for (const t of p.tabs) out.push(`<polygon class="tab" data-n="${t.n}" points="${pts(t.q)}" fill="#fff" stroke="#241911" stroke-width=".35" stroke-linejoin="round"/>`);
    for (const f of p.faces) {
      out.push(`<polygon points="${pts(f.q)}" fill="${line ? '#fff' : col(f.color)}"/>`);
      for (const a of (p.art || []).filter(q => q.f === f.id)) {
        const e2 = Net.cross(f.n, f.e1), O = a.o || f.p[0], o = f.flat(O), x = sub(f.flat(add(O, a.x || f.e1)), o), y = sub(f.flat(add(O, a.y || e2)), o);
        if (a.guide) {
          /* 对位虚线框：别的零件粘在这里。字母两边一样 */
          const g = a.guide, id = `c${++uid}`, q = f.flat(g.mid), box = g.line.map(f.flat), c = box.reduce((s, v) => add(s, v.map(k => k / box.length)), [0, 0]), ins = box.map(v => { const d = sub(c, v), L = len(d) || 1; return add(v, d.map(k => k / L * Math.min(0.7, L * 0.1))); });
          if (!g.only) out.push(`<clipPath id="${id}"><polygon points="${pts(f.q)}"/></clipPath><polygon clip-path="url(#${id})" points="${pts(ins)}" fill="#fff" fill-opacity="${line ? 0 : 0.35}" stroke="#241911" stroke-opacity=".6" stroke-width=".3" stroke-dasharray="1.2 1"/>`);
          out.push(`<text x="${r3(q[0])}" y="${r3(H - q[1] + 1.4)}" font-size="4" text-anchor="middle" font-family="Poppins,Arial,sans-serif" font-weight="700" fill="#241911" fill-opacity=".5">${g.t}</text>`); continue;
        }
        const id = `c${++uid}`;
        out.push(`<clipPath id="${id}"><polygon points="${pts(f.q)}"/></clipPath><g clip-path="url(#${id})"><g transform="matrix(${[x[0], -x[1], y[0], -y[1], o[0], H - o[1]].map(r3).join(' ')})">${a.d.map(d => shape(d, col, line)).join('')}</g></g>`);
      }
      f.q.forEach((a, i) => {
        const b = f.q[(i + 1) % f.q.length], kid = p.faces.find(c => c.parent === f && c.edge === i), tab = p.tabs.find(t => t.A === f && t.i === i);
        if (kid) foldLine(a, b, kid.angle); else if (tab) foldLine(a, b, tab.angle); else if (!(f.parent && f.used === i)) cuts.push(`${seg(a, b)} stroke="#241911" stroke-width=".35" stroke-linecap="round"/>`);
      });
    }
    for (const t of p.tabs) {
      if (numbers) {
        num(t.n, t.q.reduce((s, q) => add(s, q.map(v => v / 4)), [0, 0]), Math.min(4, t.h * 0.62), 0.85);
        const m = add(t.ma, t.mb).map(v => v / 2), d = sub(t.mb, t.ma), L = len(d); num(t.n, [m[0] - d[1] / L * 1.9, m[1] + d[0] / L * 1.9], 2.3, 0.5);
      }
      if (page) nums.push(`<g class="hot" data-hot="${t.n}" display="none">${[[t.a, t.b], [t.ma, t.mb]].map(([a, b]) => `${seg(a, b)} stroke="#7c3aed" stroke-width="1.6" stroke-linecap="round"/>`).join('')}</g>`);
    }
  }
  /* 每片旁边写上名字和第几步用；一行放得下就写一行，外文长就分两行 */
  if (page) kit.parts.filter(p => p.page === no && p.tag).forEach(p => {
    const { x, y, w } = p.tag, step = Lang.ui('stepNo', { n: (p.show || 2) + 1 }), one = `${p.name} · ${step}`, size = fit(one, 3.1, w - 1), rows = size >= 2.3 ? [[one, size, 0]] : [[p.name, fit(p.name, 2.4, w - 1), 1.3], [step, 2.2, -1.2]];
    rows.forEach(([s, z, up]) => nums.push(`<text x="${r3(x)}" y="${r3(H - y - up)}" font-size="${z}" font-family="${FONT}" fill="#56423c">${s}</text>`));
  });
  const title = kit.name + (kit.sheets > 1 ? ` · ${Lang.ui('pageOf', { a: no + 1, b: kit.sheets })}` : ''), rule = Lang.ui('rule') + (kit.solids ? Lang.ui('rule2') : ''), ruler = Lang.ui('ruler');
  const head = page ? `<g font-family="${FONT}" fill="#56423c"><text x="10" y="13" font-size="5" font-weight="700">${title}</text><text x="10" y="17.6" font-size="${fit(rule, 2.9, 188)}">${rule}</text>
<path d="M10 285h50M10 283v4M60 283v4" stroke="#56423c" stroke-width=".3" fill="none"/><text x="63" y="286.2" font-size="${fit(ruler, 3.2, 136)}">${ruler}</text></g>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297" width="210mm" height="297mm" role="img" aria-label="${Lang.ui('svg', { name: kit.name, n: no + 1 })}">${page ? '<rect width="210" height="297" fill="#fff"/>' : ''}${out.join('')}${folds.join('')}${cuts.join('')}${nums.join('')}${head}</svg>`;
}
window.Sheet = { draw };
})();
