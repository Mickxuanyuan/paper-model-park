// 按 index.html 里的顺序加载，得到全部作品
const fs = require('fs'), path = require('path'), html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
globalThis.Net = require('../src/core/net.js');
for (const f of [...html.matchAll(/src="(src\/(?:core\/(?:solid|unfold)|data\/[\w]+)\.js)"/g)].map(m => m[1])) if (!f.endsWith("catalog.js")) require('../' + f);
module.exports = globalThis.PaperKits;
