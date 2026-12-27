// 由中文底稿自动转出繁体（台湾用词）：npm run tw。改过简体文字以后运行；要改用词，写在 FIX 里
const fs = require('fs'), path = require('path'), kits = require('../tests/load.cjs'), Lang = require('../src/i18n/lang.js'), opencc = require('opencc-js');
const turn = opencc.Converter({ from: 'cn', to: 'twp' });
const FIX = Object.entries({ 白乳膠: '白膠', 固體膠: '口紅膠', 圓珠筆: '原子筆', 出租車: '計程車', 菠蘿: '鳳梨', 考拉: '無尾熊', 三文魚: '鮭魚', 乳酪: '起司', 奶酪: '起司', 芝士: '起司', 洗衣液: '洗衣精', 臺歷: '桌曆', 臺曆: '桌曆', 打印店: '影印店', 列印店: '影印店', 挖掘機: '挖土機', 翻鬥車: '傾卸車', 翻斗車: '傾卸車', 霸王龍: '暴龍', 西紅柿: '番茄', 冰激凌: '冰淇淋', 幼兒園: '幼稚園', 幹得: '乾得', 沒幹: '沒乾', 膠幹: '膠乾', 等它幹: '等它乾', 查詢: '尋找', 打印: '列印', 粘: '黏', 這臺: '這台', 魚籽: '魚卵', 尺子: '尺', 餐臺: '餐台' });
const tw = s => FIX.reduce((t, [a, b]) => t.split(a).join(b), turn(s)), deep = v => typeof v === 'string' ? tw(v) : Array.isArray(v) ? v.map(deep) : Object.fromEntries(Object.entries(v).map(([k, q]) => [k, deep(q)]));
const words = new Set(['主体', '大屋顶', '轮子']), art = new Set(), say = {}, hand = {}, own = {};
for (const k of kits) {
  words.add(k.tag); k.palette.forEach(q => words.add(q[1])); own[k.id] = [k.name, k.desc, k.done].filter(Boolean).map(tw);
  if (!k.solids) hand[k.id] = k.steps.slice(2).map(s => [s.title, s.text, s.check, s.tip].filter(Boolean).map(tw));
  for (const g of k.solids || []) { words.add(g.name); if (g.say) say[`${k.id}.${g.name}`] = tw(g.say); Object.values(g.art || {}).flat().forEach(q => { if (q.s === 'text' && tw(q.text) !== q.text) art.add(q.text); }); }
}
const map = l => Object.fromEntries([...l].map(w => [w, tw(w)])), pack = { ui: deep(Lang.UI), step: deep(Lang.STEP), words: map(words), kits: own, say, hand, art: map(art) };
const text = `/* 繁體中文（zh-TW）。由 scripts/tw.cjs 从简体底稿生成，不要手改 */\nLang.add(${JSON.stringify(pack, null, 1)});\n`;
module.exports = text;
if (require.main === module) { fs.writeFileSync(path.join(__dirname, '../src/i18n/zh-TW.js'), text); console.log('写好 src/i18n/zh-TW.js'); }
