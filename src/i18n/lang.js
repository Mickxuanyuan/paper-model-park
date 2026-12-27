/* 多语言。中文是底稿：界面句子在 UI，步骤句子在 STEP；作品和零件的中文写在 src/data 里。
   其他语言各有一个同样结构的文件（src/i18n/en.js 等），只加载用到的那个；缺的句子会退回中文，npm test 会查出来。
   {名字} 是要填进去的内容。加一种语言：在 LANGS 加一行，再照 en.js 写一个文件。 */
(function (root) {
'use strict';
const LANGS = { 'zh-CN': '简体中文', 'zh-TW': '繁體中文', en: 'English', ja: '日本語', ko: '한국어', vi: 'Tiếng Việt', th: 'ไทย', id: 'Bahasa Indonesia' };
const UI = {
  app: '纸模乐园', slogan: '打印、剪开、粘起来', title: '纸模乐园 · 打印出来就能做的 3D 纸模', about: '{n} 套立体纸模，用 A4 纸单面打印，跟着 3D 动画剪、折、粘成立体作品。',
  explore: '探索', find: '查找', me: '我的', language: '语言', menu: '主菜单', doneN: '做好 {n} 个',
  today: '今天做这个', goon: '接着做', see: '看图纸', resume: '继续', another: '换一个', stepOf: '第 {a} 步，共 {b} 步', all: '全部', left: '往左看', right: '往右看',
  sheetN: '{n} 张纸', sheet1: '1 张纸', about1: '约 {n} 分钟', findTitle: '找一套来做', findNote: '按分类、难度、纸张和时间挑。', search: '搜恐龙、小猫、城堡…', searchLabel: '搜索作品',
  anyTag: '全部分类', anyLevel: '难度不限', anySheet: '张数不限', anyTime: '时间不限', sheet3: '3 张以上', within: '{n} 分钟以内', found: '{n} 套', none: '没有找到，换个词或者把筛选条件放宽一点试试。',
  L1: '入门', L2: '简单', L3: '进阶', L4: '挑战', like: '收藏 {name}', isDone: '做好了',
  meNote: '收藏和进度只存在这台设备上。', mine: '正在做', liked: '收藏', done: '做好的', emptyLiked: '点作品上的爱心，就会收在这里。', emptyDone: '还没有做好的。挑一套开始吧！', clear: '清空记录', clearAsk: '要清空收藏、进度和做好的记录吗？', yes: '清空', no: '不了',
  back: '返回', prep: '备纸打印', make: '跟着动画做', views: '切换备纸和制作', paper: '图纸', lesson: '制作步骤',
  facts: '剪出 {p} 片，粘 {t} 条白边，一共 {s} 步。做好约 {size}。', colors: '颜色', shuffle: '换一套', lineArt: '只印线稿，自己涂色', numbers: '印上粘贴编号', big: '做大一点，更好剪、更好粘', bigNote: '放大到 {x} 倍，折边也更宽，共 {n} 张纸',
  how: '怎么打印', how1: '放 A4 卡纸（160～200 克）。普通打印纸也能做，只是软一些。', how2: '打印设置选 A4、纵向、单面，缩放选 100%（也叫“实际大小”），别选“适合页面”。', how3: '印好后用尺子量每张纸最下面的线，正好 5 厘米就能开剪。', how4: '没有打印机，可以在打印窗口里存成 PDF，拿到打印店。',
  lines: '线条的意思', cutLine: '剪开', foldBack: '往背后折', foldFront: '朝自己折', spot: '别的零件粘在这里', need: '还要准备', needText: '圆头剪刀、直尺、没水的圆珠笔、牙签和白乳胶。固体胶干得快，窄折边常常来不及压，不太合适。剪小零件和划折痕时，请大人陪着。',
  print: '打印', printN: '打印全部 {n} 张', only: '只印这张', start: '开始做', sheetNo: '第 {n} 张 A4', stepNo: '第 {n} 步',
  tapTab: '点一下图纸上的白边，看它要粘到哪里。', tabTo: '{n} 号白边，粘到另一条写着 {n} 的边的里侧。第 {s} 步粘。',
  scene: '3D 演示，可以拖动旋转', play: '播放', pause: '暂停', replay: '重播', seek: '动画进度', slow: '慢放', reset: '摆正', where: '这一步的纸片在第 {n} 张 A4 上。', comma: '、', glue: '点编号，看它粘在哪里', showTab: '查看 {n} 号粘在哪里',
  check: '做好后应该是这样', tip: '小窍门', prev: '上一步', next: '下一步', finish: '我做好了', steps: '全部步骤', hooray: '做好啦！', again: '再看一遍', more: '挑下一个',
  no3d: '这台设备打不开 3D 画面，但图纸照样可以打印，文字步骤也能看。也可以更新浏览器，或开启“硬件加速”后再试。',
  pageOf: '第 {a} 张，共 {b} 张', rule: '实线剪开，红虚线往背后折，蓝点划线朝自己折，相同的数字粘在一起', rule2: '，相同的字母对准贴上去', ruler: '这条线应该正好 5 厘米。不对的话，请把打印比例设成 100%（实际大小）', svg: '{name}展开图，第 {n} 张'
};
const STEP = {
  cutT: '打印，剪下来', cut1: '用厚一点的纸，按 100% 大小打印。沿最外圈的实线剪，白色的粘贴边要留着，别剪掉。', cutN: '用厚一点的纸，按 100% 大小打印这 {n} 张图纸。沿最外圈的实线剪，白色的粘贴边要留着，别剪掉。', cutC: '每一块纸片都剪好了，白边都还在。', cutP: '剪的时候转纸，不转剪刀，会顺手很多。白边最后藏在里面，剪歪一点没关系，有颜色的边剪准就行。',
  creaseT: '压好折痕，翻到背面', creaseX: '红色虚线往背后折，蓝色点划线朝自己折。每一条都折一下再打开，然后把有图案的一面朝下放。', creaseC: '纸会自己微微翘起来，粘的时候就很听话。', creaseP: '别省这一步：请大人用尺子和没水的圆珠笔沿每条折线划一道。折窄边时用尺子压住折线，再往上掰，就能折得准。',
  it: '「{name}」', itN: '「{name}」（{n} 个）', tab: '{a} 号', tabs: '{a}～{b} 号', glue: '粘好 {tabs}白边。', noglue: '这一步先不涂胶。',
  wallT: '立起{name}的两面', wallX: '找到{it}。先把前后两个大面立起来，长条先留着不管。{glue}', wallC: '两个大面面对面站着。',
  ringT: '立起{name}的四周', ringX: '找到{it}。底面朝下放平，把四周立起来围成一圈。{glue}', ringC: '四周围成一圈，上面还开着。', upP: '用牙签挑一点白乳胶，在有编号的那一面抹薄薄一层。一次只粘一条，按住数二十下。太窄粘不住的，从里面贴一小段透明胶带。',
  closeT: '封好{name}', wrapX: '把长条沿着边一段一段绕过来，粘好 {tabs}白边。', lidX: '把剩下的盖子合上，粘好 {tabs}白边。', closeC: '{name}封得严严实实，看不到里面。', wrapP: '一次只涂一条，粘稳了再涂下一条。边对齐了再压，白乳胶没干之前还能挪一挪。', lidP: '最后一面不好按，可以从缝里伸进一支铅笔顶住白边。',
  makeT: '做好{name}', addT: '装上{name}', stickT: '贴上{name}', flat: '剪好{it}，背面涂满胶', card: '把{it}沿中线往背后对折，里面涂满胶，粘成两面都有颜色的硬片', fold: '把{it}折起来，粘好 {tabs}白边',
  one: '{how}。', put: '{how}。再粘到{on}，对准写着 {l} 的虚线框。', putN: '{how}。再分别粘到{on}，对准写着 {l} 的虚线框。', on: '「{name}」{side}', and: '、',
  上面: '上面', 下面: '下面', 前面: '前面', 后面: '后面', 侧面: '侧面', addC: '{name}稳稳地粘在{on}。', makeC: '{name}做好了。', same: '{n} 个都一样，可以分给大家一起做。', end: '{title}，完成！', cm: '{s} 厘米'
};
const KEY = 'paperModelPark.lang', web = typeof document !== 'undefined';
/* 浏览器给的语言代码 → 我们有的语言 */
const match = c => { c = String(c || '').toLowerCase(); if (/^zh\b.*(hant|tw|hk|mo)/.test(c)) return 'zh-TW'; if (/^zh/.test(c)) return 'zh-CN'; c = c.split('-')[0]; return c === 'in' ? 'id' : LANGS[c] ? c : ''; };
function choose() {
  if (!web) return 'zh-CN';
  const saved = () => { try { return localStorage.getItem(KEY); } catch { return ''; } };
  return [new URLSearchParams(location.search).get('lang'), saved(), ...(navigator.languages || [navigator.language])].map(match).find(Boolean) || 'en';
}
const fill = (s, v) => v ? s.replace(/\{(\w+)\}/g, (m, k) => k in v ? v[k] : m) : s;
const Lang = {
  LANGS, UI, STEP, match, code: choose(), pack: {},
  add(pack) { this.pack = pack; },
  ui(k, v) { return fill((this.pack.ui || UI)[k] || UI[k], v); },
  step(k, v) { return fill((Lang.pack.step || STEP)[k] || STEP[k], v); },
  /* 零件名、颜色名、分类名 */
  word(s) { return (this.pack.words || {})[s] || s; },
  sheets(n) { return this.ui(n === 1 ? 'sheet1' : 'sheetN', { n }); },
  opening(n) { const T = this.step; return [{ title: T('cutT'), text: T(n > 1 ? 'cutN' : 'cut1', { n }), check: T('cutC'), tip: T('cutP') }, { title: T('creaseT'), text: T('creaseX'), check: T('creaseC'), tip: T('creaseP') }]; },
  /* 作品目录里的文字 */
  info(kit) { const [name, desc] = (this.pack.kits || {})[kit.id] || [kit.name, kit.desc]; return { name, desc }; },
  /* 整套作品换成当前语言；key 留着中文零件名，排版只看它，所以每种语言的图纸位置一样 */
  kit(kit) {
    const { pack } = this; if (!pack.kits) return kit;
    const say = pack.say || {}, own = pack.kits[kit.id] || [], out = { ...kit, ...this.info(kit), palette: kit.palette.map(([k, n, c]) => [k, this.word(n), c]) }, text = q => q.s === 'text' ? { ...q, text: (pack.art || {})[q.text] || q.text } : q;
    if (!kit.solids) { const hand = (pack.hand || {})[kit.id]; if (hand) out.steps = [...this.opening(1), ...hand.map(([title, t, check, tip]) => ({ title, text: t, check, tip }))]; out.size = this.step('cm', { s: kit.size.match(/[\d.]+/g).join('×') }); return out; }
    out.done = own[2] || kit.done;
    out.solids = kit.solids.map(g => ({ ...g, key: g.name, name: this.word(g.name), say: g.say && (say[`${kit.id}.${g.name}`] || g.say), art: g.art && Object.fromEntries(Object.entries(g.art).map(([f, d]) => [f, d.map(text)])) }));
    return out;
  },
  /* 换语言后重新打开同一页 */
  use(code) {
    const u = new URL(location.href); u.searchParams.delete('lang');
    try { localStorage.setItem(KEY, code); } catch { u.searchParams.set('lang', code); }
    if (u.href === location.href) location.reload(); else location.replace(u.href);
  },
  /* 把页面里写好的中文换掉 */
  page() {
    document.documentElement.lang = this.code; document.title = this.ui('title');
    for (const [attr, put] of [['t', (e, s) => { e.textContent = s; }], ['label', (e, s) => e.setAttribute('aria-label', s)], ['hint', (e, s) => { e.placeholder = s; }]]) document.querySelectorAll(`[data-${attr}]`).forEach(e => put(e, this.ui(e.dataset[attr])));
  }
};
root.Lang = Lang;
/* 传统脚本里同步补上语言文件，保证排在后面的脚本之前执行，双击打开也能用 */
if (web && Lang.code !== 'zh-CN') document.write(`<script src="${document.currentScript.src.replace(/lang\.js.*$/, Lang.code + '.js')}"><\/script>`);
if (typeof module !== 'undefined') module.exports = Lang;
})(typeof window !== 'undefined' ? window : globalThis);
