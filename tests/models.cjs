// 几何检查：展开图不重叠、不出界、折起来和立体形状完全一致、白边够大又藏得住、零件贴得牢、不互相穿过、站得稳
// 标准尺寸和“做大一点”都查，分成几份同时跑。加编号只查几套：node tests/models.cjs cat,dog
const { spawn } = require('child_process'), [arg = '', part] = process.argv.slice(2), N = 6;
if (!arg) {
  Promise.all(Array.from({ length: N }, (_, i) => new Promise(ok => { let out = ''; const c = spawn(process.execPath, [__filename, '*', String(i)]); c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { out += d; }); c.on('close', code => ok([code, out])); })))
    .then(r => { const bad = r.some(([c]) => c); r.forEach(([c, o]) => { if (c) console.log(o.trim()); }); console.log(bad ? '几何检查没有通过' : `几何检查全部通过：${r.reduce((n, [, o]) => n + +/(\d+) 份/.exec(o)[1], 0)} 份图纸`); process.exit(bad ? 1 : 0); });
  return;
}
globalThis.window = globalThis; require('../src/data/catalog.js');
const kits = require('./load.cjs'), { len, sub, dot, cross, unit, PAGE } = Net, only = arg !== '*' && arg.split(',');
const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const area = q => Math.abs(q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0) / 2);
const planes = new Map(), hullOf = h => { if (!planes.has(h)) { const uniq = h.filter((p, i) => h.findIndex(q => len(sub(p, q)) < 1e-6) === i), S = Solid.hull(uniq); planes.set(h, { pts: uniq, ns: Object.values(S.faces).map(f => ({ n: Net.normal(f), d: dot(Net.normal(f), f[0]) })), es: Object.values(S.faces).flatMap(f => f.map((a, i) => unit(sub(f[(i + 1) % f.length], a)))).filter((e, i, l) => l.findIndex(o => len(cross(e, o)) < 1e-6) === i) }); } return planes.get(h); };
/* 两个凸块互相穿进去多深（分离轴） */
function deep(a, b) {
  const A = hullOf(a), B = hullOf(b); let least = Infinity;
  const axes = [...A.ns, ...B.ns].map(p => p.n); for (const x of A.es) for (const y of B.es) { const c = cross(x, y); if (len(c) > 1e-6) axes.push(unit(c)); }
  for (const n of axes) { const p = A.pts.map(v => dot(v, n)), q = B.pts.map(v => dot(v, n)), d = Math.min(Math.max(...p) - Math.min(...q), Math.max(...q) - Math.min(...p)); if (d < least) least = d; if (least <= 0) return 0; }
  return least;
}
const depthIn = (p, h) => Math.min(...hullOf(h).ns.map(({ n, d }) => d - dot(p, n)));
let bad = 0; const stat = {}, seen = new Set();
const jobs = kits.flatMap(k => [[k, 1], ...(PaperCatalog[k.id].big ? [[k, PaperCatalog[k.id].big[0]]] : [])]).filter((_, i) => !part || i % N === +part);
for (const [base, big] of jobs) {
  const def = big === 1 ? base : { ...base, scale: (base.scale || 1) * big };
  if (only && !only.includes(def.id)) continue;
  const err = []; let kit; const mark = `${def.id}×${big}`; if (seen.has(mark)) err.push('编号重复'); seen.add(mark);
  try { kit = Net.build(def); } catch (e) { console.log('✗', def.id, e.message); bad++; continue; }
  const auto = !!def.solids, shapes = kit.parts.flatMap(p => [...p.faces, ...p.tabs].map(s => ({ name: `${p.name || ''} ${s.id || `白边${s.n}`}`, page: p.page, ...Unfold.shape(s.q) })));
  shapes.forEach((s, i) => {
    s.q.forEach(([x, y]) => { if (x < PAGE.margin - 0.01 || y < PAGE.margin + 11.99 || x > PAGE.w - PAGE.margin + 0.01 || y > PAGE.h - PAGE.margin - 11.99) err.push(`${s.name} 超出可打印范围 ${x.toFixed(1)},${y.toFixed(1)}`); });
    if (Math.abs(s.t.reduce((a, t) => a + area(t), 0) - area(s.q)) > 1e-5) err.push(`${s.name} 三角形面积不对`);
    shapes.slice(i + 1).forEach(o => { if (s.page === o.page && Unfold.hit(s, o)) err.push(`${s.name} 和 ${o.name} 重叠`); });
  });
  for (const p of kit.parts) {
    const M = Net.fold(p, p.home, () => 1);
    p.faces.forEach(f => f.q.forEach((q, i) => { const d = len(sub(Net.apply(M.get(f), q), f.p[i])); if (d > 1e-5) err.push(`${p.name} ${f.id} 折好后偏了 ${d.toFixed(4)} 毫米`); }));
    p.faces.forEach(f => f.p.forEach(v => { if (Math.abs(dot(sub(v, f.p[0]), f.n)) > 1e-5) err.push(`${p.name} ${f.id} 不是平面`); }));
    p.tabs.forEach(t => {
      if (Math.abs(len(sub(t.a, t.b)) - len(sub(t.ma, t.mb))) > 1e-5) err.push(`白边 ${t.n} 两侧不等长`);
      if (auto && (t.h < 3 || len(sub(t.a, t.b)) < 5.5)) err.push(`${p.name} 白边 ${t.n} 太小，不好粘：${len(sub(t.a, t.b)).toFixed(1)}×${t.h}`);
      t.q.forEach(q => { const v = Net.apply(M.get(t), q), d = dot(sub(v, t.B.p[0]), t.B.n); if (d > 0.01 || d < -0.6) err.push(`白边 ${t.n} 没贴在 ${t.B.id} 里侧 ${d.toFixed(2)}`); });
      if (t.step < Math.max(t.A.step || 0, t.B.step || 0)) err.push(`白边 ${t.n} 在面折好之前就要粘`);
    });
    if (p.tabs.length) p.faces.forEach(f => f.p.forEach((_, i) => { const on = (f.parent && f.used === i) || p.faces.some(c => c.parent === f && c.edge === i) || p.tabs.some(t => (t.A === f && t.i === i) || (t.B === f && t.j === i)); if (!on) err.push(`${p.name} ${f.id} 的第 ${i} 条边没有接上，会留口子`); }));
  }
  const top = Math.max(...kit.parts.flatMap(p => [p.show || 0, ...Object.values(p.fold || {})])); if (top !== kit.steps.length - 1) err.push(`步骤数 ${kit.steps.length} 和动作 ${top + 1} 对不上`);
  if (auto) {
    kit.parts.forEach((p, i) => {
      if (p.show && !p.hold) err.push(`「${p.name}」悬在空中，没有贴住别的零件`); else if (p.show && p.hold.area < 25) err.push(`「${p.name}」只贴住 ${p.hold.area.toFixed(0)} 平方毫米，粘不牢`);
      kit.parts.slice(i + 1).forEach(o => {
        const d = Math.max(0, ...p.hulls.flatMap(a => o.hulls.map(b => deep(a, b)))); if (d > 0.6) err.push(`「${p.name}」和「${o.name}」互相穿过 ${d.toFixed(1)} 毫米`);
      });
      if (p.kind === 'card' || p.kind === 'flat') kit.parts.forEach(o => { if (o === p) return; const f = p.by.F, d = Math.max(0, ...Net.triangles(f.q).flatMap(t => { const [a, b, c] = t.map(k => f.p[k]); return [[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4], [8, 1, 1], [1, 8, 1], [1, 1, 8]].map(w => a.map((v, k) => (v * w[0] + b[k] * w[1] + c[k] * w[2]) / (w[0] + w[1] + w[2]))); }).flatMap(q => o.hulls.map(h => depthIn(q, h)))); if (d > 1) err.push(`纸片「${p.name}」插进了「${o.name}」 ${d.toFixed(1)} 毫米`); });
    });
    /* 站得稳：重心落在底面接触点围成的范围里 */
    const low = Math.min(...kit.parts.flatMap(p => p.faces.flatMap(f => f.p.map(v => v[1])))); if (Math.abs(low) > 0.35) err.push(`最低点在 ${low.toFixed(1)}，没有贴着桌面`);
    const foot = kit.parts.flatMap(p => p.faces.flatMap(f => f.p.filter(v => v[1] < low + 0.5).map(v => [v[0], v[2]]))); let m = 0, c = [0, 0];
    kit.parts.forEach(p => p.faces.forEach(f => Net.triangles(f.q).forEach(t => { const [a, b, d] = t.map(k => f.p[k]), s = len(cross(sub(b, a), sub(d, a))) / 2; m += s; c[0] += s * (a[0] + b[0] + d[0]) / 3; c[1] += s * (a[2] + b[2] + d[2]) / 3; }))); c = c.map(v => v / m);
    let safe = Infinity; for (let k = 0; k < 72; k++) { const n = [Math.cos(k * Math.PI / 36), Math.sin(k * Math.PI / 36)]; safe = Math.min(safe, Math.max(...foot.map(q => q[0] * n[0] + q[1] * n[1])) - c[0] * n[0] - c[1] * n[1]); }
    if (safe < 3) err.push(`容易倒：重心离支撑边只有 ${safe.toFixed(1)} 毫米`);
  }
  if (new Set(kit.tabs.map(t => t.n)).size !== kit.tabs.length) err.push('白边编号重复');
  (stat[kit.sheets] = stat[kit.sheets] || []).push(kit.name);
  if (err.length || only) console.log(err.length ? '✗' : '✓', def.id, def.name, big > 1 ? `放大 ${big} 倍` : '', `${kit.sheets} 张，${kit.parts.length} 块，${kit.tabs.length} 条白边`); [...new Set(err)].slice(0, 12).forEach(e => console.log('   ', e)); if (err.length) bad++;
}
console.log(Object.entries(stat).map(([k, v]) => `${k} 张 A4：${v.length} 套`).join('，')); console.log(bad ? `${bad} 个有问题` : `${seen.size} 份，几何检查全部通过`); process.exit(bad ? 1 : 0);
