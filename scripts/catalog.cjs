// 改过作品以后运行：算出每套要几张 A4、最多能放大几倍，写进 src/data/catalog.js，并用 Edge 拍缩略图。
// 加作品编号可以只拍几张：node scripts/catalog.cjs cat,dog
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url'), { Worker, isMainThread, workerData, parentPort } = require('worker_threads'), root = path.join(__dirname, '..'), kits = require('../tests/load.cjs');
/* 放得进 A4 的最大倍数；纸最多用 6 张 */
function biggest(k) {
  if (k.solids) for (const x of [1.4, 1.3, 1.2]) { try { const { sheets } = Net.build({ ...k, scale: (k.scale || 1) * x }); if (sheets <= 6) return [x, sheets]; } catch { /* 这个倍数放不下，试小一点 */ } }
  return undefined;
}
const row = k => { const m = Net.build(k); return [k.id, { sheets: m.sheets, pieces: m.parts.length, steps: m.steps.length, minutes: m.minutes, level: m.level || (m.tabs.length + m.parts.length * 2 <= 18 ? 1 : 2), big: biggest(k) }]; };
if (!isMainThread) { const { next, total } = workerData, at = new Int32Array(next), out = []; for (let i; (i = Atomics.add(at, 0, 1)) < total;) out.push([i, row(kits[i])]); parentPort.postMessage(out); }
/* 分给 4 个线程一起算 */
async function text() {
  const next = new SharedArrayBuffer(4), parts = await Promise.all(Array.from({ length: 4 }, () => new Promise((ok, no) => new Worker(__filename, { workerData: { next, total: kits.length } }).on('message', ok).on('error', no))));
  const rows = parts.flat().sort((a, b) => a[0] - b[0]).map(r => r[1]);
  return `/* 由 scripts/catalog.cjs 生成，不要手改：每套要几张 A4、几片纸片、多少步、多少分钟、难度；big 是“做大一点”的倍数和张数 */\nwindow.PaperCatalog = {\n${rows.map(([id, v]) => `  '${id}': ${JSON.stringify(v)}`).join(',\n')}\n};\n`;
}
async function main() {
  const only = process.argv[2] && process.argv[2].split(','), ids = kits.map(k => k.id).filter(id => !only || only.includes(id));
  fs.writeFileSync(path.join(root, 'src/data/catalog.js'), await text()); fs.mkdirSync(path.join(root, 'assets/thumbs'), { recursive: true });
  const { chromium } = require('playwright-core'), b = await chromium.launch({ channel: 'msedge' });
  const N = 6; await Promise.all(Array.from({ length: N }, async (_, w) => {
    const p = await b.newPage({ locale: 'zh-CN' }); p.on('pageerror', e => console.log(e.message)); await p.goto(pathToFileURL(path.join(root, 'index.html')).href);
    await p.evaluate(() => { document.body.innerHTML = '<div style="position:relative;width:480px;height:400px"><canvas id="c"></canvas></div>'; window.st = new Stage(document.querySelector('#c')); st.close = true; st.renderer.setPixelRatio(1); });
    for (const id of ids.filter((_, i) => i % N === w)) {
      const url = await p.evaluate(async id => {
        const k = Net.build(PaperKits.find(q => q.id === id)), col = Object.fromEntries(k.palette.map(q => [q[0], q[2]])); st.setKit(k);
        await st.paint(Array.from({ length: k.sheets }, (_, no) => Sheet.draw(k, col, { numbers: false, no })));
        st.set(k.steps.length - 1, 1); st.resize(); st.controls.update(); st.renderer.render(st.scene, st.camera); return document.querySelector('#c').toDataURL('image/webp', 0.86);
      }, id);
      fs.writeFileSync(path.join(root, `assets/thumbs/${id}.webp`), Buffer.from(url.split(',')[1], 'base64'));
    }
  }));
  await b.close(); console.log(`写好 ${kits.length} 套目录，${ids.length} 张缩略图`);
}
module.exports = text;
if (isMainThread && require.main === module) main();
