// 改过作品以后运行：算出每套要几张 A4，写进 src/data/catalog.js，并用 Edge 拍缩略图。
// 加作品编号可以只拍几张：node scripts/catalog.cjs cat,dog
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url'), root = path.join(__dirname, '..'), kits = require('../tests/load.cjs');
const rows = kits.map(k => { const m = Net.build(k), work = m.tabs.length + m.parts.length * 2; return [k.id, { sheets: m.sheets, pieces: m.parts.length, minutes: m.minutes, level: m.level || (work <= 18 ? 1 : 2) }]; });
const text = `/* 由 scripts/catalog.cjs 生成，不要手改：每套要几张 A4、几片纸片、多少分钟、难度 */\nwindow.PaperCatalog = {\n${rows.map(([id, v]) => `  '${id}': ${JSON.stringify(v)}`).join(',\n')}\n};\n`;
async function main() {
  const only = process.argv[2] && process.argv[2].split(','), ids = kits.map(k => k.id).filter(id => !only || only.includes(id));
  fs.writeFileSync(path.join(root, 'src/data/catalog.js'), text); fs.mkdirSync(path.join(root, 'assets/thumbs'), { recursive: true });
  const { chromium } = require('playwright-core'), b = await chromium.launch({ channel: 'msedge' });
  await Promise.all([0, 1, 2].map(async w => {
    const p = await b.newPage(); p.on('pageerror', e => console.log(e.message)); await p.goto(pathToFileURL(path.join(root, 'index.html')).href);
    await p.evaluate(() => { document.body.innerHTML = '<div style="position:relative;width:480px;height:400px"><canvas id="c"></canvas></div>'; window.st = new Stage(document.querySelector('#c')); st.close = true; st.renderer.setPixelRatio(1); });
    for (const id of ids.filter((_, i) => i % 3 === w)) {
      const url = await p.evaluate(async id => {
        const k = Net.build(PaperKits.find(q => q.id === id)), col = Object.fromEntries(k.palette.map(q => [q[0], q[2]])); st.setKit(k);
        await st.paint(Array.from({ length: k.sheets }, (_, no) => Sheet.draw(k, col, { numbers: false, no })));
        st.set(k.steps.length - 1, 1); st.resize(); st.controls.update(); st.renderer.render(st.scene, st.camera); return document.querySelector('#c').toDataURL('image/webp', 0.86);
      }, id);
      fs.writeFileSync(path.join(root, `assets/thumbs/${id}.webp`), Buffer.from(url.split(',')[1], 'base64'));
    }
  }));
  await b.close(); console.log(`写好 ${rows.length} 套目录，${ids.length} 张缩略图`);
}
module.exports = text;
if (require.main === module) main();
