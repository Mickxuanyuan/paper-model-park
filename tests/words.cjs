// 翻译检查：每种语言都不缺句子，占位符一致，没有漏翻的中文；换语言后图纸排版不变
const fs = require('fs'), path = require('path'), kits = require('./load.cjs'), Lang = require('../src/i18n/lang.js'), bad = [];
const holes = s => (s.match(/\{\w+\}/g) || []).sort().join(), han = /[\u4e00-\u9fff]/, need = { words: new Set(['主体', '大屋顶', '轮子']), say: new Set() }, sample = kits.filter((_, i) => i % 10 === 3 || i < 3);
for (const k of kits) { need.words.add(k.tag); k.palette.forEach(q => need.words.add(q[1])); for (const g of k.solids || []) { need.words.add(g.name); if (g.say) need.say.add(`${k.id}.${g.name}`); } }
const shape = k => JSON.stringify([k.sheets, k.steps.length, k.tabs.map(t => [t.n, t.step, t.q.map(p => p.map(v => +v.toFixed(3)))])]), base = sample.map(k => shape(Net.build(k)));
for (const code of Object.keys(Lang.LANGS).slice(1)) {
  const say = (...s) => bad.push([code, ...s].join(' ')), cjk = code === 'ja' || code === 'zh-TW'; new Function('Lang', fs.readFileSync(path.join(__dirname, `../src/i18n/${code}.js`), 'utf8'))(Lang); const p = Lang.pack;
  for (const [k, from] of [['ui', Lang.UI], ['step', Lang.STEP]]) for (const q in from) { if (!p[k][q]) say(k, '缺', q); else if (holes(p[k][q]) !== holes(from[q])) say(k, q, '占位符不一致'); }
  for (const k of ['words', 'say']) for (const q of need[k]) if (!p[k][q]) say(k, '缺', q);
  for (const k of kits) { const o = p.kits[k.id]; if (!o || o.length !== (k.done ? 3 : 2) || o.some(s => !s)) say('作品', k.id); if (!k.solids && (p.hand[k.id] || []).length !== k.steps.length - 2) say('步骤', k.id); }
  const names = kits.map(k => (p.kits[k.id] || [])[0]); names.forEach((n, i) => { if (names.indexOf(n) !== i) say('重名', n); });
  if (!cjk) { const scan = (o, at) => { if (typeof o === 'string') { if (han.test(o)) say('漏翻', at, o); } else for (const q in o) scan(o[q], `${at}.${q}`); }; scan(p, ''); }
  sample.forEach((k, i) => { if (shape(Net.build(Lang.kit(k))) !== base[i]) say('排版变了', k.id); });
}
console.log(bad.length ? bad.join('\n') : `${Object.keys(Lang.LANGS).length} 种语言，翻译检查全部通过`); process.exit(bad.length ? 1 : 0);
