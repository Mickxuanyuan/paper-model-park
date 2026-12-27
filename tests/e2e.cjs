// 在 Edge 里直接打开 index.html，把主要流程走一遍。可以加名字只跑一项：node tests/e2e.cjs 打印
const { chromium } = require('playwright-core'), assert = require('assert'), path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
const url = pathToFileURL(path.join(__dirname, '../index.html')).href, shot = path.join(__dirname, 'output'); fs.mkdirSync(shot, { recursive: true });
const tests = {
  async '查找：150 套、筛选、搜索、缩略图'(p) {
    await p.goto(url + '#find'); const n = () => p.locator('#kits .kit').count(); assert.equal(await n(), 150);
    await p.click('[data-v="动物"]'); const animals = await n(); assert.ok(animals > 10 && animals < 150);
    await p.click('#sheets [data-v="1"]'); assert.ok((await p.locator('#kits small span').allInnerTexts()).every(t => t === '1 张纸')); assert.ok(await n() < animals);
    await p.click('#sheets [data-v="0"]'); await p.click('#tags [data-v=""]'); await p.click('#levels [data-v="4"]'); assert.ok((await p.locator('#kits small i').allInnerTexts()).every(t => t === '挑战')); await p.click('#levels [data-v="0"]');
    await p.fill('#search input', '霸王龙'); assert.equal(await n(), 1); await p.fill('#search input', '没有这个'); assert.equal(await n(), 0); assert.match(await p.locator('#found').innerText(), /没有找到/);
    const lost = await p.evaluate(() => Promise.all(app.list.map(k => new Promise(ok => { const i = new Image(); i.onload = () => ok(i.naturalWidth ? '' : k.id); i.onerror = () => ok(k.id); i.src = `assets/thumbs/${k.id}.webp`; }))).then(r => r.filter(Boolean))); assert.deepEqual(lost, []);
  },
  async '探索：每一类都有、换一个、全部、菜单'(p) {
    await p.goto(url); assert.equal(await p.locator('.row').count(), 8); assert.equal(await p.locator('#rows .kit').count(), 150);
    const was = await p.locator('.hero h2').innerText(); await p.click('#dice'); assert.notEqual(await p.locator('.hero h2').innerText(), was);
    await p.click('[data-all="美食"]'); await p.waitForSelector('#find:not([hidden])'); assert.equal(await p.locator('#tags [aria-pressed=true]').innerText(), '美食');
    await p.click('#nav [data-tab=me]'); await p.waitForSelector('#me:not([hidden])'); assert.equal(await p.locator('#nav [aria-current]').getAttribute('data-tab'), 'me');
  },
  async '目录里写的张数和真正的图纸一致，繁体是最新的'() {
    const file = f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8').replace(/\r/g, '');
    assert.ok(file('data/catalog.js') === await require('../scripts/catalog.cjs')(), '请运行 npm run catalog'); assert.ok(file('i18n/zh-TW.js') === require('../scripts/tw.cjs'), '请运行 npm run tw');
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
      await p.goto('about:blank'); await p.goto(`${url}#${id}`); const n = +/(\d+) 张纸/.exec(await p.locator('#kitMeta').innerText())[1];
      assert.equal(await p.locator('#net figure').count(), n); await p.click('#print'); assert.equal(await p.evaluate(() => window.printed), 1); assert.equal(await pages(), n, id);
      if (n > 1) { await p.click('[data-print="1"]'); assert.equal(await pages(), 1); await p.evaluate(() => dispatchEvent(new Event('afterprint'))); assert.equal(await pages(), n); }
      await p.emulateMedia({ media: 'print' }); const w = await p.evaluate(() => document.querySelector('#printSheet svg').getBoundingClientRect().width); assert.ok(Math.abs(w - 210 / 25.4 * 96) < 0.5, `不是实际大小：${w}`); await p.emulateMedia({ media: null });
    }
  },
  async '备纸到制作：换色、线稿、看白边、走完所有步骤、进度和收藏'(p) {
    await p.goto(url + '#find'); await p.click('[data-kit=robot]'); await p.waitForSelector('#paper:not([hidden])'); assert.match(await p.locator('#kitName').innerText(), /机器人/);
    const before = await p.locator('#net').innerHTML(); await p.click('#shuffle'); assert.notEqual(await p.locator('#net').innerHTML(), before);
    const color = await p.locator('#swatches input').first().inputValue(); assert.ok((await p.locator('#net').innerHTML()).includes(color)); await p.check('#lineArt'); assert.ok(!(await p.locator('#net').innerHTML()).includes(color)); await p.uncheck('#lineArt');
    await p.locator('#net .tab').first().dispatchEvent('click'); assert.match(await p.locator('#hotText').innerText(), /号白边/); await p.click('#like');
    await p.click('#go'); await p.waitForFunction(() => app.state.time > 0.05); const n = await p.locator('#rail button').count(); assert.ok(n >= 6);
    for (let i = 1; i < n; i++) { await p.click('#next'); assert.match(await p.locator('#kitMeta').innerText(), new RegExp(`第 ${i + 1} 步`)); }
    assert.match(await p.locator('#stepTitle').innerText(), /完成/); await p.locator('#nums button').first().click(); assert.equal(await p.locator('#nums [aria-pressed=true]').count(), 1);
    await p.click('#stepsBtn'); await p.click('#rail [data-step="3"]'); assert.ok(await p.locator('#rail').isHidden()); assert.match(await p.locator('#kitMeta').innerText(), /第 4 步/);
    await p.goto(url); await p.reload(); assert.match(await p.locator('.hero').innerText(), /接着做[^]*机器人/); await p.click('.pill'); await p.waitForSelector('#lesson:not([hidden])'); assert.equal(await p.evaluate(() => app.state.step), 3);
    await p.evaluate(() => app.go(app.state.kit.steps.length - 1)); await p.click('#next'); assert.ok(await p.locator('#party').isVisible()); await p.click('#more'); await p.waitForSelector('#home:not([hidden])');
    await p.click('#nav [data-tab=me]'); assert.equal(await p.locator('#mine .kit').count(), 2); assert.match(await p.locator('.score').innerText(), /1/);
    await p.click('#clear'); await p.click('#yes'); assert.equal(await p.locator('#mine .kit').count(), 0); assert.ok(await p.locator('#clear').isHidden());
    await p.goto('about:blank'); await p.goto(url + '#car/4'); assert.match(await p.locator('#kitMeta').innerText(), /第 4 步/);
  },
  async '做大一点：零件和折边都变大，记得住，放不下的作品不显示'(p) {
    const size = () => p.evaluate(() => { const k = app.state.kit; return [k.sheets, Math.max(...k.parts[0].faces.flatMap(f => f.p.map(v => v[1])))]; });
    await p.goto(url + '#cat'); const a = await size(); await p.check('#big'); const b = await size(), x = await p.evaluate(() => PaperCatalog.cat.big);
    assert.equal(b[0], x[1]); assert.ok(Math.abs(b[1] / a[1] - x[0]) < 0.01); assert.equal(await p.locator('#net figure').count(), x[1]); assert.equal(await p.locator('#printSheet svg').count(), x[1]);
    await p.reload(); assert.ok(await p.isChecked('#big')); await p.click('#go'); await p.waitForFunction(() => app.state.time > 0.05); await p.goto('about:blank'); await p.goto(url + '#dice'); assert.ok(await p.locator('#bigRow').isHidden());
  }
};
/* 每种语言：文字换掉了、手机上不溢出、按钮够大、图纸上的字不出格 */
const LANGS = Object.keys(require('../src/i18n/lang.js').LANGS);
for (const lang of LANGS) tests[`${lang}：手机和电脑布局`] = async p => {
  for (const [w, h] of [[360, 740], [1280, 860]]) {
    await p.setViewportSize({ width: w, height: h });
    for (const at of ['', '#find', '#me', '#castle', '#robot/4', '#dice', '#icosahedron/3']) {
      await p.goto('about:blank'); await p.goto(url + at); await p.waitForTimeout(120); const tag = `${lang} ${w} ${at}`;
      assert.equal(await p.evaluate(() => document.documentElement.lang), lang);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag} 横向溢出`);
      assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('button,.pill,#nav a,select,input[type=search]')].filter(b => b.offsetWidth && b.offsetHeight < 43.5).map(b => b.textContent)), [], `${tag} 按钮太小`);
      assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('button,.pill,#nav a,.kit b,.kit small,h1,h2')].filter(b => b.offsetWidth && b.scrollWidth > b.clientWidth + 1).map(b => b.textContent.trim())), [], `${tag} 文字放不下`);
      if (lang !== 'ja' && !lang.startsWith('zh')) { const left = await p.evaluate(() => { const c = document.body.cloneNode(true); c.querySelectorAll('script,select,#langs').forEach(e => e.remove()); return (c.innerHTML.replace(/<!--.*?-->|data-(v|all)="[^"]*"/g, '').match(/.{0,20}[\u4e00-\u9fff]+/g) || []).slice(0, 5); }); assert.deepEqual(left, [], `${tag} 还有中文`); }
      if (at === '#castle') { const over = await p.evaluate(() => [...document.querySelectorAll('#net > figure > svg > g text, #net > figure > svg > text')].filter(t => { const s = t.ownerSVGElement.getBoundingClientRect(), b = t.getBoundingClientRect(); return b.width && (b.right > s.right + 1 || b.left < s.left - 1); }).map(t => t.textContent)); assert.deepEqual(over, [], `${tag} 图纸上的字出格`); }
      if (at === '#castle' || at === '#dice') assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('#net > figure > svg text')].filter(t => t.textContent.length > 3 && +t.getAttribute('font-size') < 1.9).map(t => t.textContent)), [], `${tag} 图纸上的字太小`);
      await p.screenshot({ path: path.join(shot, `${lang}-${w}-${at.slice(1).replace('/', '-') || 'home'}.png`) });
    }
  }
};
tests['换语言：立刻生效、记得住、留在原来的作品'] = async p => {
  await p.goto(url); await p.selectOption('.lang select', 'ja'); await p.waitForFunction(() => document.documentElement.lang === 'ja'); await p.goto(url + '#cat'); await p.reload(); assert.equal(await p.locator('#kitName').innerText(), 'ねこ');
  await p.goto(url + '#me'); await p.click('[data-code=en]'); await p.waitForFunction(() => document.documentElement.lang === 'en'); assert.ok(await p.locator('#me').isVisible());
  await p.goto('about:blank'); await p.goto(url + '?lang=ko#cat'); assert.equal(await p.locator('#kitName').innerText(), '고양이');
};
/* 每套每一步都在真实画面里走到底，分成几份同时跑 */
for (const w of [0, 1, 2]) tests[`每套的每一步都能播放（${w + 1}/3）`] = async p => {
  await p.goto(url); await p.evaluate(() => app.open('dice', 0));
  const bad = await p.evaluate(w => { const out = []; app.list.filter((_, i) => i % 3 === w).forEach(({ id }) => { try { app.open(id, 0); app.state.kit.steps.forEach((s, i) => { app.go(i); app.play(false); [0, 0.5, 1].forEach(app.time); if (document.querySelector('#stepTitle').textContent !== s.title) out.push(`${id} ${i}`); }); } catch (e) { out.push(`${id}：${e.message}`); } }); return out; }, w);
  assert.deepEqual(bad, []);
};
(async () => {
  const b = await chromium.launch({ channel: 'msedge' }), run = Object.entries(tests).filter(([n]) => !process.argv[2] || n.includes(process.argv[2])); let bad = 0;
  const work = async () => { for (let t; (t = run.shift());) { const [name, fn] = t, c = await b.newContext({ locale: LANGS.find(l => name.startsWith(l + '：')) || 'zh-CN', viewport: { width: 1280, height: 900 } }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); p.setDefaultTimeout(20000);
    try { await fn(p); assert.deepEqual(errors, []); console.log('✓', name); } catch (e) { bad++; console.log('✗', name, '\n   ', String(e.message).slice(0, 1500), errors.slice(0, 2).join(' | ')); } await c.close(); } };
  await Promise.all(Array.from({ length: 6 }, work)); await b.close(); process.exit(bad ? 1 : 0);
})();
