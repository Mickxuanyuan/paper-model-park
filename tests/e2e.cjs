// 在 Edge 里直接打开 index.html，把主要流程走一遍。可以加名字只跑一项：node tests/e2e.cjs 打印
const { chromium } = require('playwright-core'), assert = require('assert'), path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
const url = pathToFileURL(path.join(__dirname, '../index.html')).href, shot = path.join(__dirname, 'output'); fs.mkdirSync(shot, { recursive: true });
const tests = {
  async '目录：100 套、筛选、搜索、缩略图'(p) {
    await p.goto(url); const n = () => p.locator('#kits a').count(); assert.equal(await n(), 100);
    await p.click('[data-v="动物"]'); const animals = await n(); assert.ok(animals > 10 && animals < 100);
    await p.click('#sheets [data-v="1"]'); assert.ok((await p.locator('#kits i').allInnerTexts()).every(t => t === 'A4 × 1')); assert.ok(await n() < animals);
    await p.click('#sheets [data-v="0"]'); await p.click('[data-v="全部"]'); await p.fill('#search input', '霸王龙'); assert.equal(await n(), 1);
    await p.fill('#search input', '没有这个'); assert.equal(await n(), 0); assert.match(await p.locator('#found').innerText(), /没有找到/); await p.fill('#search input', '');
    const lost = await p.evaluate(() => Promise.all(app.list.map(k => new Promise(ok => { const i = new Image(); i.onload = () => ok(i.naturalWidth ? '' : k.id); i.onerror = () => ok(k.id); i.src = `assets/thumbs/${k.id}.webp`; }))).then(r => r.filter(Boolean))); assert.deepEqual(lost, []);
  },
  async '目录里写的张数和真正的图纸一致'(p) {
    const text = require('../scripts/catalog.cjs'); assert.equal(fs.readFileSync(path.join(__dirname, '../src/data/catalog.js'), 'utf8').replace(/\r/g, ''), text, '请运行 npm run catalog');
    await p.goto(url);
  },
  async '每套图纸：颜色都有定义、没有无效数值、对位字母成对'(p) {
    await p.goto(url);
    const bad = await p.evaluate(() => {
      const out = [];
      for (const def of PaperKits) {
        const k = Net.build(def), ids = new Set(k.palette.map(q => q[0])), ok = c => ids.has(c) || /^#[0-9a-f]{6}$/i.test(c) || ['plain', 'shade', 'guide'].includes(c), col = Object.fromEntries(k.palette.map(q => [q[0], q[2]]));
        if (!k.palette.length || k.sets.some(s => s.length !== k.palette.length || s.some(c => !/^#[0-9a-f]{6}$/i.test(c)))) out.push(`${k.name} 配色不对`);
        k.parts.forEach(q => { Object.values(q.color).concat((q.art || []).flatMap(a => (a.d || []).map(d => d.c))).forEach(c => { if (!ok(c)) out.push(`${k.name} ${q.name} 用了没定义的颜色 ${c}`); }); });
        for (const line of [false, true]) for (let no = 0; no < k.sheets; no++) { const s = Sheet.draw(k, col, { line, page: true, no }); if (/NaN|undefined|Infinity/.test(s)) out.push(`${k.name} 第 ${no + 1} 张有无效内容`); if (new DOMParser().parseFromString(s, 'image/svg+xml').querySelector('parsererror')) out.push(`${k.name} 第 ${no + 1} 张不是有效的 SVG`); }
        k.steps.forEach((s, i) => { if (!s.title || !s.text || !s.check || /undefined|「」|好 白边/.test(s.title + s.text + s.check)) out.push(`${k.name} 第 ${i + 1} 步文字不完整：${s.text}`); });
      }
      return [...new Set(out)];
    });
    assert.deepEqual(bad, []);
  },
  async '备纸打印：张数、A4 大小、实际尺寸、只印一张'(p) {
    await p.addInitScript(() => { window.print = () => { window.printed = (window.printed || 0) + 1; }; });
    const pages = async () => { const s = (await p.pdf({ preferCSSPageSize: true })).toString('latin1'); assert.ok([...s.matchAll(/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)].every(x => Math.abs(x[1] - 595.28) < 1 && Math.abs(x[2] - 841.89) < 1), '不是 A4'); return (s.match(/\/Type \/Page\b/g) || []).length; };
    for (const id of ['cat', 'dice', 'castle', 'pagoda']) {
      await p.goto('about:blank'); await p.goto(`${url}#${id}`); const n = +/× (\d+)/.exec(await p.locator('#needNum').innerText())[1];
      assert.equal(await p.locator('#net figure').count(), n); await p.click('#print'); assert.equal(await p.evaluate(() => window.printed), 1); assert.equal(await pages(), n, id);
      if (n > 1) { await p.click('[data-print="1"]'); assert.equal(await pages(), 1); await p.evaluate(() => dispatchEvent(new Event('afterprint'))); assert.equal(await pages(), n); }
      await p.emulateMedia({ media: 'print' }); const w = await p.evaluate(() => document.querySelector('#printSheet svg').getBoundingClientRect().width); assert.ok(Math.abs(w - 210 / 25.4 * 96) < 0.5, `不是实际大小：${w}`); await p.emulateMedia({ media: null });
    }
  },
  async '备纸到制作：换色、线稿、看白边、走完所有步骤'(p) {
    await p.goto(url); await p.click('[data-kit=robot]'); await p.waitForSelector('#paper:not([hidden])'); assert.match(await p.locator('#kitName').innerText(), /机器人/);
    const before = await p.locator('#net').innerHTML(); await p.click('#shuffle'); assert.notEqual(await p.locator('#net').innerHTML(), before);
    await p.click('[data-line="1"]'); assert.ok(!(await p.locator('#net').innerHTML()).includes('#9fc1e8')); await p.click('[data-line="0"]');
    await p.locator('#net .tab').first().dispatchEvent('click'); assert.match(await p.locator('#hotText').innerText(), /号白边/);
    await p.click('#go'); await p.waitForFunction(() => app.state.time > 0.05); const n = await p.locator('#rail button').count(); assert.ok(n >= 6);
    for (let i = 1; i < n; i++) { await p.click('#next'); assert.match(await p.locator('#count').innerText(), new RegExp(`第 ${i + 1} 步`)); }
    assert.match(await p.locator('#stepTitle').innerText(), /完成/); await p.locator('#nums button').first().click(); assert.equal(await p.locator('#nums button.on').count(), 1);
    await p.click('#tabs [data-view=prep]'); await p.waitForSelector('#paper:not([hidden])'); assert.ok(await p.locator('#net').isVisible()); await p.click('.top .btn'); await p.waitForSelector('#home:not([hidden])'); assert.equal(await p.locator('#kits a').count(), 100); assert.ok(await p.locator('#home').isVisible());
    await p.goto('about:blank'); await p.goto(url + '#car/4'); assert.match(await p.locator('#count').innerText(), /第 4 步/);
  },
  async '手机布局不横向溢出，按钮够大'(p) {
    await p.setViewportSize({ width: 360, height: 740 });
    for (const h of ['', '#castle', '#robot/4', '#dice', '#icosahedron/3']) {
      await p.goto('about:blank'); await p.goto(url + h); await p.waitForTimeout(150);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${h} 横向溢出`);
      assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('button,a.btn,input[type=search]')].filter(b => b.offsetWidth && b.offsetHeight < 43.5).map(b => b.textContent)), [], h);
      await p.screenshot({ path: path.join(shot, `phone-${h.slice(1).replace('/', '-') || 'home'}.png`) });
    }
  }
};
/* 每套每一步都在真实画面里走到底，分成几份同时跑 */
for (const w of [0, 1, 2]) tests[`每套的每一步都能播放（${w + 1}/3）`] = async p => {
  await p.goto(url); await p.evaluate(() => app.open('dice', 0));
  const bad = await p.evaluate(w => { const out = []; app.list.filter((_, i) => i % 3 === w).forEach(({ id }) => { try { app.open(id, 0); app.state.kit.steps.forEach((s, i) => { app.go(i); app.play(false); [0, 0.5, 1].forEach(app.time); if (document.querySelector('#stepTitle').textContent !== s.title) out.push(`${id} ${i}`); }); } catch (e) { out.push(`${id}：${e.message}`); } }); return out; }, w);
  assert.deepEqual(bad, []);
};
(async () => {
  const b = await chromium.launch({ channel: 'msedge' }), run = Object.entries(tests).filter(([n]) => !process.argv[2] || n.includes(process.argv[2])); let bad = 0;
  const work = async () => { for (let t; (t = run.shift());) { const [name, fn] = t, c = await b.newContext({ viewport: { width: 1280, height: 900 } }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); p.setDefaultTimeout(20000);
    try { await fn(p); assert.deepEqual(errors, []); console.log('✓', name); } catch (e) { bad++; console.log('✗', name, '\n   ', String(e.message).slice(0, 1500), errors.slice(0, 2).join(' | ')); } await c.close(); } };
  await Promise.all([work(), work(), work(), work()]); await b.close(); process.exit(bad ? 1 : 0);
})();
