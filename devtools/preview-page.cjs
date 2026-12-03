// ============================================================
//  devtools/preview-page.cjs —— 本地"静态打样"：把 page.js 渲染成**可直接双击打开的 HTML**
//
//  🔴 为什么需要它（2026-10-08）：
//    改完 UI 不能只跑"语法能解析"就以为成了 —— 那只看得到"语法"，看不到"长得对不对"。
//    而线上面板要密码、要接口数据，改一次就得 scp + 重启，看两眼的成本太高。
//    ⇒ 这里把 /api/* 全部**桩住**（mock），产出一份自包含 HTML：
//        · 真实渲染 page.js 的模板（保真度 = 线上页面）；
//        · 数据用假数据（够把每个区块都填满，能看出排版问题）；
//        · 不需要服务器、不需要密码，浏览器直接开。
//    ⚠️ 它**不是**线上服务，也**不进**部署 —— 只在本地用眼睛验收用。
//
//  跑法： node devtools/preview-page.cjs
//  产物： devtools/_preview/preview-overview.html 等四个页面 + index.html（带跳转）
// ============================================================
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const { PAGE } = require(path.join(ROOT, 'server', 'tools', 'page.js'));
// ⚠️ 2026-10-29：输出目录与"烤进页面的主题"都可用环境变量覆盖 ——
//    受限环境里工作区可能不可写（只有临时目录可写），那时写到临时目录再由静态服务打开；
//    PREVIEW_THEME=dark 则等价于"用户上次选了深色"，打开就是深色，不用手点。
const OUT = process.env.PREVIEW_OUT || path.join(__dirname, '_preview');
const BAKED_THEME = process.env.PREVIEW_THEME === 'light' || process.env.PREVIEW_THEME === 'dark'
  ? process.env.PREVIEW_THEME : '';

// ---------- 假数据（只为把界面填满，看排版；数值本身无意义）----------
const MOCK_DAYS = [];
(function () {
  let seed = 42;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  // 数据区间挑得**有起伏但不极端**：柱子之间看得出高低差，眼睛才验得了"比例"。
  // 🔴 生成 **30 天**（不是 14 天）——因为页面上有 7/14/30 三档，
  //    假数据必须比最大档还多，才验得出"30 天档"是真生效。
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const calls = Math.round(1000 + rnd() * 1400);
    MOCK_DAYS.push({
      date: d.toISOString().slice(0, 10),
      md: (d.getMonth() + 1) + '-' + String(d.getDate()).padStart(2, '0'),
      calls: calls,
      spent: Number((calls * 0.0037).toFixed(4)),
    });
  }
  // 🔴 2026-10-08 故意塞一个"新纪录"：最后一天（今天）给一个明显更大的值（3560 = 破了日上限 3000）。
  //    目的：把用户那条硬要求"**有新的最大值进入表格时不会被卡片固定高度挡住**"
  //    变成**每次跑体检都会被执行到**的场景 —— 光靠"今天的真实数据刚好没溢出"不算验证。
  MOCK_DAYS[MOCK_DAYS.length - 1].calls = 3560;
  MOCK_DAYS[MOCK_DAYS.length - 1].spent = 13.17;
})();

const MOCK = {
  '/api/state': {
    service: 'active',
    build: '2026-10-08 18:00',
    log: [
      '[2026-10-08 18:12:03] [群] 摸鱼小分队(123456789) 阿伟: 鱼你今天吃什么了',
      '[2026-10-08 18:12:04] [群] 摸鱼小分队(123456789) 决策: 轮到本次回复（@ 命中）',
      '[2026-10-08 18:12:06] [群] 摸鱼小分队(123456789) 回复: 喵呜~ 才不是吃鱼呢，你才是鱼！',
      '[2026-10-08 18:13:11] [私聊] 主人: 试一下新的人设看看',
      '[2026-10-08 18:13:15] [私聊] 决策: 不回（冷却中，剩 12 秒）',
    ].join('\n'),
    power: { on: true, by: '面板' },
    budget: {
      daySpent: 1.2345, dailyLimit: 3, spentYuan: 12.6789, totalLimit: 30,
      dayCalls: 812, dailyCallLimit: 3000, dayLeft: 1.7655,
    },
    // 🆕 2026-10-11：识图用量（额度区那张「今日识图 / 上限 N 张」）。
    //    ⚠️ 桩数据必须**仿真**：字段名/口径都照 logweb 的 visionState() 来，
    //       否则预览里那张卡渲染不出来，theme-audit / btn-probe 就成了"盲区"。
    vision: { used: 312, cached: 58, seen: 400, miss: 4, limit: 800 },
    // 🆕 2026-11-28：概览页新增的「最近消息 / 运行状态」两块要用到的桩数据
    //    （字段照 logweb 的 recentEvents() / diskState() 来，别自创字段名）
    events: [
      { t: 'GROUP_MESSAGE_CREATE', time: '18:08:55', who: '阿伟', text: '这个链接能解析吗，抖音的', kind: 'group' },
      { t: 'GROUP_MESSAGE_CREATE', time: '18:10:02', who: '路人甲', text: '今天的天气真好啊，适合出去走走', kind: 'group' },
      { t: 'GROUP_MESSAGE_CREATE', time: '18:11:40', who: '小美', text: '(动图)', kind: 'group' },
      { t: 'GROUP_MESSAGE_CREATE', time: '18:12:03', who: '阿伟', text: '鱼你今天吃什么了', kind: 'group' },
      { t: 'GROUP_MESSAGE_CREATE', time: '18:13:11', who: '主人', text: '试一下新的人设看看', kind: 'private' },
    ],
    disk: { pct: 41, usedGB: 9.8, totalGB: 24, logMB: 88, logOldest: '2026-11-02', warn: false },
    settings: {
      aiApiKey:   { label: 'AI 密钥', value: 'sk-abc…(只显示前后几位)…8f21', secret: true },
      budgetDaily:{ label: '每日金额上限（元）', value: 3, min: 0.1, max: 1000 },
      budgetTotal:{ label: '累计金额上限（元）', value: 30, min: 1, max: 100000 },
      dailyCalls: { label: '每日调用次数上限', value: 3000, min: 10, max: 100000, int: true },
      // 🆕 2026-10-11：识图上限（面板可改项）
      visionDaily:{ label: '每天识图上限（张）', value: 800, min: 1, max: 100000, int: true },
      personaText:{ label: '人设（system 提示词）', value: '你叫巧克力，是一只甜系傲娇的猫娘……（这行只是打样的占位文本）' },
      // 🆕 2026-11-28：补齐真实存在的下拉与概率项（设置页现在是"全部平铺 + 搜索"，
      //   桩数据缺项就没法验"搜得到 / 滑得动 / 下拉能选"）
      aiModel: { label: '对话模型（改完需重启）', value: 'deepseek-flash',
        options: [{ value: 'deepseek-flash', label: 'V4.1 Flash（推荐：便宜、能识图）' },
                  { value: 'deepseek-v4-pro', label: 'V4-Pro（贵约 3.4 倍、纯文本，不能识图）' }],
        note: '改完先点这一行的「保存」，再点「重启机器人」才生效。' },
      aiEffort: { label: '思考强度（改完需重启）', value: 'high',
        options: [{ value: 'off', label: '关' }, { value: 'low', label: '低' },
                  { value: 'high', label: '高' }, { value: 'max', label: '最高' }],
        note: '越高越费；「关」= 完全不思考（也不发 effort）。' },
      imglibChance:{ label: '主动配图概率', value: 0.33, min: 0, max: 1 },
      interjectChance:{ label: '主动接话概率', value: 0.08, min: 0, max: 1 },
      submitEnabled:{ label: '投稿开关（#tg）', value: 1, options: [{ value: 0, label: '关' }, { value: 1, label: '开' }] },
      linkParseEnabled:{ label: '链接解析', value: 1, options: [{ value: 0, label: '关' }, { value: 1, label: '开' }] },
      submitCooldownMin:{ label: '投稿冷却（分钟）', value: 30, min: 0, max: 10080, int: true },
      imgCooldownSec:{ label: '要图冷却（秒）', value: 60, min: 0, max: 86400, int: true },
    },
    convos: [
      { scope: 'group:123456789', kind: 'group', groupName: '摸鱼小分队', groupNo: '998877', realId: 'A1B2C3D4E5',
        who: '阿伟', time: '18:12:03', text: '鱼你今天吃什么了',
        decision: '回了：@ 命中', replies: ['喵呜~ 才不是吃鱼呢，你才是鱼！'], notes: ['收到一张图，已识别成文字'] },
      { scope: 'group:123456789', kind: 'group', groupName: '摸鱼小分队',
        who: '小美', time: '18:11:40', text: '(动图)',
        decision: '回了：命中关键词', replies: ['哼哼~ 又发这种图，阿巴阿巴'], notes: ['GIF 抽了 4 帧拼成网格'] },
      { scope: 'group:123456789', kind: 'group', groupName: '摸鱼小分队',
        who: '路人甲', time: '18:10:02', text: '今天的天气真好啊，适合出去走走',
        decision: '不回：跟鱼无关' },
      { scope: 'private:owner', kind: 'private', groupName: '主人',
        who: '主人', time: '18:13:11', text: '试一下新的人设看看',
        decision: '回了：主人身份', replies: ['喵呜！主人说什么都对~', '哼哼~ 这次就勉为其难夸你一下'] },
    ],
  },
  // 🆕 2026-11-28：图库页的桩数据（不桩的话 file:// 下 /api/imglib 直接 Failed to fetch，
  //   整个网格变成一行报错，等于没验版式）
  '/api/imglib': {
    ok: true,
    status: { pending: 3, approved: 12, rejected: 1, total: 16, maxMB: 8, maxItems: 400 },
    items: [
      { id: 'a1', desc: '海边背影，慢动作', status: 'approved', bytes: 184320, used: 6 },
      { id: 'a2', desc: '小猫翻肚皮', status: 'approved', bytes: 96256, used: 3 },
      { id: 'a3', desc: '深夜书桌与台灯', status: 'approved', bytes: 143360, used: 2 },
      { id: 'a4', desc: '雨天车窗水珠', status: 'pending', bytes: 121600, used: 0 },
      { id: 'a5', desc: '鱼尾摆动循环', status: 'pending', bytes: 254976, used: 0 },
      { id: 'a6', desc: '群友截图，聊天记录', status: 'rejected', bytes: 78848, used: 0 },
      { id: 'a7', desc: '鲸鱼贴纸，蓝色', status: 'approved', bytes: 51200, used: 9 },
      { id: 'a8', desc: '夜空与烟花', status: 'approved', bytes: 168960, used: 1 }
    ]
  },
  // 🆕 2026-11-28：直发页（群列表 / 最近发送）也桩住，否则 file:// 下一页空白 + 骨架不收敛
  '/api/panel-groups': {
    ok: true, all: false, days: 7,
    groups: [
      { openid: 'g1', name: '摸鱼小分队', lastSeen: Date.now() },
      { openid: 'g2', name: '测试群', lastSeen: Date.now() },
      { openid: 'g3', name: '临时群', lastSeen: 0 }
    ]
  },
  '/api/panel-sent': {
    ok: true,
    items: [
      { id: 's1', name: '摸鱼小分队', ts: Date.now() - 120000, content: '这条是主动消息测试', recalled: false },
      { id: 's2', name: '测试群', ts: Date.now() - 3600000, content: '#cd 菜单图已更新', recalled: false },
      { id: 's3', name: '摸鱼小分队', ts: Date.now() - 86400000, content: '晚安，明天见', recalled: true }
    ]
  },
  '/api/usage': { days: MOCK_DAYS },
  '/api/examples': {
    status: {
      fromFile: true,
      items: [
        { u: '鱼鱼在吗', a: '喵呜~ 在的在的，找本喵干嘛？' },
        { u: '你好笨', a: '哼哼！你才笨，杂鱼一个', role: '普通群员' },
        { u: '摸摸头', a: '喵呜~ 主人的话……那就勉强让你摸一下', role: '主人' },
        { u: '今天几号', a: '阿巴阿巴……本喵才不看日历呢', role: '普通群员' },
      ],
    },
  },
  '/api/presets': {
    ok: true,
    items: [
      { id: 'p1', name: '猫娘·傲娇·中二', active: true, usesDefault: false, personaChars: 761,
        personaEffectiveChars: 761, exampleCount: 17, preview: '你叫巧克力，是一只甜系傲娇的猫娘，偶尔中二' },
      { id: 'p2', name: '冷静毒舌', active: false, usesDefault: false, personaChars: 402,
        personaEffectiveChars: 402, exampleCount: 9, preview: '你说话短促、不解释、不哄人' },
      { id: 'p3', name: '默认人设', active: false, usesDefault: true, personaChars: 0,
        personaEffectiveChars: 646, exampleCount: 14, preview: '（用代码里那份默认人设）' },
    ],
  },
};

// ---------- 把页面脚本里的 fetch 换成"桩数据" ----------
// ⚠️ 只改**渲染产物**里的字符串，不动源文件：把 fetch(...) 包一层。
//    （用 String.replace 作用于渲染后的 HTML，源模板一个字都不动。）
function stubFetch(html) {
  const shim = `
<script>
(function(){
  var MOCK = ${JSON.stringify(MOCK)};
  var MOCK_DAYS = ${JSON.stringify(MOCK_DAYS)};
  var real = window.fetch;
  // 🆕 2026-10-11：**记录每一次请求**，让 btn-probe 能断言"点了一下按钮，到底有没有真的发出请求"。
  //   起因：设置区的「保存」按钮曾经**完全没反应**（事件委托被吞进函数体内部），
  //   而当时的探针只读"渲染出来的东西"，压根没看"点了之后发生了什么" ⇒ 全绿但线上是坏的。
  window.__calls = [];
  // 🔴 2026-10-08 修（用户报「切换天数貌似用不了」）：
  //    原来所有 /api/* 都返回同一份**固定**数据，于是 /api/usage 不管你传 days=7 还是 30，
  //    都回同一批 14 天 ⇒ 打样页上"7/14/30 天"按钮**点了没反应**（永远 14 根柱子）。
  //    但**真面板是好的**（logweb.js 里 days = usage.summary(n) 会真切片）——
  //    也就是说：是我的**打样工具在骗人**，让用户以为线上坏了。
  //    ⇒ 这里必须**看懂请求参数**再答，跟真实接口一个行为：按 days 取最后 N 天。
  //    ⚠️ 教训：桩数据不仿真 = 用假象验收，比不验收更坏。
  window.fetch = function (u, o) {
    try {
      window.__calls.push({
        url: String(u).split('?')[0],
        method: (o && o.method) || 'GET',
        body: String((o && o.body) || ''),
      });
    } catch (e) {}
    try {
      var raw = String(u);
      var url = raw.split('?')[0];
      if (url === '/api/usage') {
        var m = /[?&]days=(\\d+)/.exec(raw);
        var n = m ? parseInt(m[1], 10) : 14;
        if (!n || n < 1) n = 14;
        var days = MOCK_DAYS.slice(Math.max(0, MOCK_DAYS.length - n));
        return Promise.resolve({ ok:true, status:200,
          json:function(){ return Promise.resolve({ ok:true, days:days }); },
          text:function(){ return Promise.resolve(JSON.stringify({ ok:true, days:days })); } });
      }
      // 🆕 2026-10-11：POST /api/settings 也桩住（否则 file:// 下真 fetch 失败，看不到"已保存"提示）
      // 🆕 2026-11-19 梗库 meta 桩数据：不桩的话会落到 real fetch，file:// 下直接 Failed to fetch，
      //   状态行永远停在「…」——之前就这么把自己骗过去了。
      if (url === '/api/memes/list') {
        // ⚠️ mock 里必须带 id：memeRowHtml() 里是 var acts = id ? … : '' ——
        //    没有 id 就一行按钮都不渲染，打样页看起来像"面板不支持增删改"（假象，今天误导我一次）。
        var sample = [
          { id:'m_demo1', triggers:['尼罗河二圣','河马'], meaning:'网友对河马和尼罗鳄的调侃称呼。', origin:'wiki', enabled:true },
          { id:'m_demo2', triggers:['恶意图'], meaning:'指用梗图刷屏的整活。', origin:'wiki', enabled:true },
          { id:'m_demo3', triggers:['久留美的小曲'], meaning:'B站整活视频里的配乐梗。', origin:'wiki', enabled:false }
        ];
        var lst = { ok:true, total:6791, all:6791, offset:0, items:sample };
        return Promise.resolve({ ok:true, status:200, json:function(){ return Promise.resolve(lst); },
                                 text:function(){ return Promise.resolve(JSON.stringify(lst)); } });
      }
      if (url === '/api/memes/meta') {
        var metaMock = { ok:true, source:'file:astrbot-memewiki.json', lastImport:'2026-11-19T08:32:46.801Z', total:6791 };
        return Promise.resolve({ ok:true, status:200, json:function(){ return Promise.resolve(metaMock); },
                                 text:function(){ return Promise.resolve(JSON.stringify(metaMock)); } });
      }
      if (url === '/api/settings') {
        return Promise.resolve({ ok:true, status:200,
          json:function(){ return Promise.resolve({ ok:true, applied:['budgetTotal'], needRestart:false,
                                                   snapshot:MOCK['/api/state'].settings }); },
          text:function(){ return Promise.resolve('{"ok":true}'); } });
      }
      if (MOCK[url]) {
        return Promise.resolve({ ok:true, status:200, json:function(){ return Promise.resolve(MOCK[url]); },
                                 text:function(){ return Promise.resolve(JSON.stringify(MOCK[url])); } });
      }
      if (real) return real.apply(window, arguments);
    } catch (e) {}
    return Promise.resolve({ ok:true, status:200, json:function(){ return Promise.resolve({ ok:true }); } });
  };
  // 🆕 2026-10-31：可选**人为延迟**（PREVIEW_LATENCY=800），用来验"三段式骨架"——
  //   不延迟的话本地桩数据 0ms 返回，骨架按设计根本不该出现，等于验不了。
  var LAT = Number(${JSON.stringify(Number(process.env.PREVIEW_LATENCY || 0))}) || 0;
  if (LAT > 0) {
    var _rawFetch = window.fetch;
    window.fetch = function (u, o) {
      return new Promise(function (res) {
        setTimeout(function () { res(_rawFetch(u, o)); }, LAT);
      });
    };
  }
})();
</script>
`;
  // 插在页面主脚本**之前**（主脚本会在最后调 load()）
  return html.replace('</head>', shim + '</head>');
}

const PAGES = [
  { key: 'overview', title: '概览' },
  { key: 'chat', title: '对话' },
  { key: 'settings', title: '设置' },
  { key: 'imglib', title: '图库' },
  { key: 'memes', title: '梗库' },
  { key: 'raw', title: '日志' },
];

fs.mkdirSync(OUT, { recursive: true });
for (const p of PAGES) {
  let html = stubFetch(PAGE({ pwd: 'PREVIEW', page: p.key }));
  if (BAKED_THEME) {
    // 插在防闪烁内联脚本之前：等价于"用户上次选了深色/浅色"，首屏直接对
    html = html.replace('<style>',
      '<script>try{localStorage.setItem("theme","' + BAKED_THEME + '")}catch(e){}</script><style>');
  }
  fs.writeFileSync(path.join(OUT, 'preview-' + p.key + '.html'), html, 'utf8');
  console.log('  ✅ preview-' + p.key + '.html  (' + html.length + ' 字符)');
}

// 一个中转页，方便一次点开四个
const index = `<!doctype html><meta charset="utf-8"><title>打样索引</title>
<style>
  body { font:16px/1.7 -apple-system,"PingFang SC","Microsoft YaHei",sans-serif; padding:40px; background:#F5F5F7; color:#1D1D1F; }
  h1 { font-size:22px; font-weight:600; letter-spacing:-.01em; }
  a { display:block; max-width:420px; margin:8px 0; padding:14px 18px; background:#fff; border:1px solid #D2D2D7;
      border-radius:14px; color:#0071E3; text-decoration:none; font-weight:500; }
  a:hover { box-shadow:0 8px 24px rgba(0,0,0,.06); }
  p { color:#6E6E73; font-size:14px; max-width:420px; }
</style>
<h1>面板打样（本地静态，数据是假的）</h1>
<p>点开任意一页看排版；右上角三段开关可切浅色 / 深色 / 跟随系统。</p>
${PAGES.map((p) => '<a href="preview-' + p.key + '.html">' + p.title + '</a>').join('\n')}
`;
fs.writeFileSync(path.join(OUT, 'index.html'), index, 'utf8');
console.log('\n产物目录：' + OUT);
console.log('打开：' + path.join(OUT, 'index.html'));
