// 看图检查，输出到 tests/output/。
// node scripts/look.cjs all            全部成品拼成三张大图
// node scripts/look.cjs steps cat,dog  每一步的中间和结尾画面
// node scripts/look.cjs page  cat,dog  备纸页截图
const { chromium } = require('playwright-core'), path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
const url = pathToFileURL(path.join(__dirname, '../index.html')).href, out = path.join(__dirname, '../tests/output'), [mode = 'all', ids = ''] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ channel: 'msedge' }), save = n => path.join(out, n + '.png');
  if (mode === 'all') await Promise.all([0, 1, 2].map(async k => {
    const p = await b.newPage({ locale: 'zh-CN', viewport: { width: 1500, height: 900 } }); await p.goto(url);
    await p.evaluate(k => { const l = app.list.slice(k * 50, k * 50 + 50); document.body.innerHTML = `<div style="display:grid;grid-template-columns:repeat(8,1fr);gap:4px;padding:4px">${l.map(q => `<div style="background:#e6ecfb;font:14px sans-serif"><img src="assets/thumbs/${q.id}.webp" style="width:100%;display:block">${q.id} ${q.name}</div>`).join('')}</div>`; }, k);
    await p.waitForFunction(() => [...document.images].every(i => i.complete)); await p.screenshot({ path: save('all-' + (k + 1)), fullPage: true });
  }));
  else await Promise.all(ids.split(',').map(async id => {
    const p = await b.newPage({ locale: 'zh-CN', viewport: { width: 1400, height: 1000 } });
    if (mode === 'page') { await p.goto(`${url}#${id}`); await p.waitForTimeout(300); return p.screenshot({ path: save('page-' + id), fullPage: true }); }
    await p.goto(`${url}#${id}/1`); await p.waitForTimeout(900);
    const html = await p.evaluate(async () => { const c = document.querySelector('#scene'), r = []; for (let i = 0; i < app.state.kit.steps.length; i++) { app.go(i); app.play(false); for (const t of [0.5, 1]) { app.time(t); await new Promise(f => setTimeout(f, 700)); r.push(`<div><img src="${c.toDataURL('image/webp', 0.8)}" style="width:100%;background:#dfe8fb"><p style="margin:2px 4px 8px">${i + 1}. ${t === 1 ? app.state.kit.steps[i].text : app.state.kit.steps[i].title}</p></div>`); } } return r.join(''); });
    await p.setContent(`<div style="display:grid;grid-template-columns:repeat(6,1fr);gap:4px;font:12px sans-serif">${html}</div>`); await p.screenshot({ path: save('steps-' + id), fullPage: true });
  }));
  await b.close();
})();
