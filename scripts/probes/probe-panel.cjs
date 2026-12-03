// ============================================================
//  probe-panel.cjs —— 控制台面板（server/tools/page.js + tools/logweb.js）
//
//  验的是「用户真能点到的那一层」：
//    · 六个页面都能 HTTP 200 打出来，且关键标记齐全（页签能点、内容不白）
//    · 页面里每一段 <script> 都能被解析（模板字符串被反引号提前截断 ⇒ 整页白屏过）
//    · 图库页三态各一个页签、梗库页有「新增一条」+ 行内 编辑/停用/删除
//    · 概览页的「?」是**点击弹 uiModal**（不是 hover 气泡），且**每个按钮绑自己的文案**
//    · /outbox 三态：没配 token → 404；token 不对 → 401；对了 → items + nextSince
//
//  做法：把 logweb **在本进程里**起两个实例（不同端口/不同 OUTBOX_TOKEN），
//        然后用 http 真打它 —— 走的是和手机浏览器完全一样的那条路。
//  不联网（只打 127.0.0.1）、不碰生产数据（APP_DIR 是临时目录）。
// ============================================================
const u = require('./_util.cjs');

const APP = u.makeAppDir('panel');
const fs = require('fs');
const path = require('path');
const http = require('http');
const net = require('net');
const vm = require('vm');

const LOGWEB = path.join(u.SERVER, 'tools', 'logweb.js');
const PW = 'probe-pw';
const OUTBOX = path.join(APP, 'data', 'outbox.jsonl');

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const p = srv.address().port;
      srv.close(() => resolve(p));
    });
    srv.on('error', reject);
  });
}

function httpGet(port, p, headers) {
  return new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port, path: p, method: 'GET', headers: headers || {} }, (res) => {
      let buf = '';
      res.setEncoding('utf8');
      res.on('data', (d) => { buf += d; });
      res.on('end', () => resolve({ status: res.statusCode, body: buf }));
    });
    req.on('error', (e) => resolve({ status: 0, body: 'ERR ' + e.message }));
    req.setTimeout(8000, () => { req.destroy(); resolve({ status: 0, body: 'TIMEOUT' }); });
    req.end();
  });
}

// 起一个面板实例（同一个进程里，不同端口）
function startPanel(port, outboxToken) {
  process.env.APP_DIR = APP;
  process.env.PORT = String(port);
  process.env.LOG_PASSWORD = PW;
  process.env.OUTBOX_TOKEN = outboxToken || '';
  delete require.cache[require.resolve(LOGWEB)];      // 允许起第二个实例
  require(LOGWEB);
}
// 等它真的能连上（logweb 是异步 listen 的，没有导出句柄可以等）
async function waitUp(port) {
  for (let i = 0; i < 60; i++) {
    const r = await httpGet(port, '/?' + 'p=' + PW);
    if (r.status === 200) return true;
    await new Promise((s) => setTimeout(s, 100));
  }
  return false;
}

// 从页面 HTML 里抽出所有 <script> 块（和 devtools/check-page-script.cjs 同一套口径：
// 逐个块分别验，不能用贪婪正则一次性把 HTML 也包进来）
function scriptBlocks(html) {
  const out = [];
  const re = /<script>([\s\S]*?)<\/script>/g;
  let m;
  while ((m = re.exec(html)) !== null) out.push(m[1]);
  return out;
}

(async () => {
  // 先造两行 outbox 记录（模拟机器人已经发过话）
  const t1 = 1796300000000;
  const t2 = 1796300001500;
  fs.mkdirSync(path.dirname(OUTBOX), { recursive: true });
  fs.writeFileSync(OUTBOX, [
    JSON.stringify({ id: 'a1', conversationKey: 'group:G1', text: '第一条', at: t1 }),
    JSON.stringify({ id: 'a2', conversationKey: 'c2c:U1', text: '第二条', at: t2 }),
  ].join('\n') + '\n', 'utf8');

  const portNoTok = await freePort();
  const portTok = await freePort();
  startPanel(portNoTok, '');
  startPanel(portTok, 'secret-token-123');

  const up1 = await waitUp(portNoTok);
  const up2 = await waitUp(portTok);
  u.ok('面板能正常起服务（没配 OUTBOX_TOKEN 那个实例）', up1);
  u.ok('面板能正常起服务（配了 OUTBOX_TOKEN 那个实例）', up2);

  // ============================================================
  u.group('① 六个页面都能打出来，关键标记齐全');
  // ============================================================
  const PAGES = [
    ['overview', '概览'],
    ['chat', '对话'],
    ['imglib', '图库'],
    ['memes', '梗库'],
    ['settings', '设置'],
    ['raw', '日志'],
  ];
  const htmls = {};
  for (const [page, label] of PAGES) {
    const r = await httpGet(portTok, '/?p=' + PW + '&page=' + page);
    htmls[page] = r.body;
    u.eq(label + '页 HTTP 200', r.status, 200);
    u.ok(label + '页不是空白（>5000 字符）', r.body.length > 5000, r.body.length + ' 字符');
    u.has(label + '页带 data-page 标记', r.body, 'data-page="' + page + '"');
  }

  const ov = htmls.overview;
  for (const mark of ['<main>', 'id="tabs"', 'renderSettings']) {
    u.has('概览页关键标记在：' + mark, ov, mark);
  }
  // 六个页签都得在导航里（页签能点、内容不白 —— 少一个就是"点进去一片白"）
  for (const [page] of PAGES) u.has('导航里有 ' + page + ' 页签', ov, 'data-tab="' + page + '"');

  // 不缓存：手机"加到主屏幕"那种最容易看旧页面
  {
    const res = await new Promise((resolve) => {
      const req = http.request({ host: '127.0.0.1', port: portTok, path: '/?p=' + PW }, (r) => {
        resolve({ h: r.headers });
        r.resume();
      });
      req.end();
    });
    u.has('首页响应头声明不缓存', String(res.h['cache-control'] || ''), 'no-store');
  }

  // ============================================================
  u.group('② 渲染后的每一段页面脚本都能解析（这一条救过白屏）');
  // ============================================================
  {
    const blocks = scriptBlocks(htmls.overview);
    u.ok('页面里有多段 <script>（防闪烁内联 + 主脚本）', blocks.length >= 2, blocks.length + ' 段');
    let bad = 0;
    for (const b of blocks) {
      // 服务端插值还原成字符串字面量（浏览器实际收到的样子）
      const rendered = b.replace(/\$\{JSON\.stringify\([^)]*\)\}/g, '"PW"');
      try { new vm.Script(rendered); } catch (e) { bad += 1; lastErr = e.message; }
    }
    var lastErr = bad ? lastErr : '';
    u.eq('所有脚本段都能被解析', bad, 0);
    if (bad) console.log('    解析失败：' + lastErr);
  }

  // ============================================================
  u.group('③ 图库页：三个页签一一对应三态');
  // ============================================================
  {
    const h = htmls.imglib;
    u.has('有「全部」页签', h, 'id="ilTabAll"');
    u.has('有「使用中」页签', h, 'id="ilTabApproved"');
    u.has('有「已禁用」页签', h, 'id="ilTabRejected"');
    // 只认**用户看得见的标签形态**（`>已入库<`）—— 代码注释里提到这个词不算（别误报）
    u.notHas('不再有老的「已入库」标签', h, '>已入库<');
    u.notHas('不再有「待确认」页签（审核流程已取消）', h, '>待确认<');
    // 同一个标签不许有两种"使用中"（曾经重复出现两个页签，点了行为还不一样）
    const dup = (h.match(/>使用中</g) || []).length;
    u.eq('「使用中」标签只有一个', dup, 1);
    u.has('上传区是自绘投放区（不是原生 file 控件裸露）', h, 'id="ilDrop"');
    u.has('原生 file 控件是隐藏的', h, 'id="ilFile" type="file"');
  }

  // ============================================================
  u.group('④ 梗库页：能新增、每行能改/停用/删');
  // ============================================================
  {
    const h = htmls.memes;
    u.has('有「新增一条」按钮', h, '新增一条');
    u.has('按下会调 memeAdd()', h, 'onclick="memeAdd()"');
    // 行内按钮是渲染时拼的（在脚本里），所以检查脚本里的模板
    u.has('行内「编辑」按钮', h, 'memeEdit(');
    u.has('行内「停用/启用」按钮', h, 'memeToggle(');
    u.has('行内「删除」按钮', h, 'memeDel(');
    u.has('删之前有二次确认', h, '确定删除这条梗');
    u.has('整体导入入口还在', h, 'id="memeDrop"');
  }

  // ============================================================
  u.group('⑤ 概览页「?」：点击弹窗，且每个按钮绑自己的文案');
  // ============================================================
  {
    const h = htmls.overview;
    u.has('? 是运行时生成的按钮（hintdot）', h, "className = 'hintdot'");
    u.has('点击弹 uiModal（不是 hover 气泡）', h, 'uiModal({ title: txt');
    // 🔴 真踩过的坑：用 var txt 在循环里共享 ⇒ 所有问号都弹最后一句话
    u.has('每段文案被单独捕获（闭包里的 var txt = t）', h, 'var txt = t;');
    u.notHas('没有退化成 hover 气泡（title 提示不是唯一交互）', h, 'onmouseenter="showTip');
  }

  // ============================================================
  u.group('⑥ 密集 Tab 结构（2026-12-04 C 版式）');
  // ============================================================
  {
    // 二级 Tab 容器必须在（JS 按当前页往里填按钮）
    u.has('有页内二级 Tab 容器 #pgtabs', ov, 'id="pgtabs"');
    // 概览的 4 段被分到 3 个 tab（总览/趋势/最近消息），必须打了 data-tab
    const ovTabs = (ov.match(/data-page="overview" data-tab="/g) || []).length;
    u.ok('概览页的 section 都标了 data-tab', ovTabs >= 3, ovTabs + ' 个');
    // 梗库：导入区与列表分属两个 tab
    const memesPanes = (htmls.memes.match(/data-tabpane="/g) || []).length;
    u.ok('梗库页有分区（列表 / 导入）', memesPanes >= 2, memesPanes + ' 个');
    // 切换逻辑必须在：initTabBar + setTab
    u.has('有 initTabBar() 初始化函数', ov, 'function initTabBar');
    u.has('有 setTab() 切换函数', ov, 'function setTab');
    u.has('Tab 选中态会记到 localStorage（刷新不跳回第一个）', ov, "localStorage.setItem('pgtab:'");
    // 显隐规则：靠 CSS 的 hidden 两条，不许用 JS 直接改 style.display（会跟白名单规则打架）
    u.has('显隐规则用 [hidden] 属性', ov, '[data-page][hidden]');
    u.has('嵌套分区也用 [hidden]', ov, '[data-tabpane][hidden]');
  }

  // ============================================================
  u.group('⑦ 主题：按用户要求只做浅色一套（2026-12-04）');
  // ============================================================
  {
    u.notHas('轨道里没有三段主题开关', ov, 'id="themeSeg"');
    u.has('主题结果钉死为 light', ov, "var t = 'light'");
    u.has('resolveTheme 也钉死 light（防止别处再把它翻回深色）', ov, 'function resolveTheme(mode)');
    u.has('深色块还在但已失效（改一行就能恢复）', ov, '[data-theme="dark"]');
    // 柔和浅蓝的关键令牌要在（换肤层的存在证明）
    u.has('柔和浅蓝令牌已生效（--bg）', ov, '#EEF3F9');
    u.has('强调色是钢蓝而不是 Apple 蓝', ov, '#3576B3');
  }

  // ============================================================
  u.group('⑨ 图库是**格子图**、梗库是表格（用户两次改口径，别再退回去）');
  // ============================================================
  {
    // 梗库：六列表头 + 行
    u.has('梗库有表头 .mthead', htmls.memes, 'mthead');
    u.has('梗库行是 .mtr 网格', ov, "'<div class=\"mtr\">'");
    u.has('梗库表头函数存在', ov, 'function memeHeadHtml');
    // 图库：格子图（2026-12-04 用户拍板「还是改成格子图，图片密度高」）
    u.has('图库格子用 .ilcell', ov, "className = 'ilcell'");
    u.notHas('图库不再插表头', ov, 'grid.appendChild(head)');
    u.notHas('图库不再切 .iltablewrap', ov, "grid.classList.add('iltablewrap')");
    u.has('格子上挂状态角标 .ilflag', ov, "className = 'ilflag");
    u.has('格子上挂用过次数 .iluse', ov, "className = 'iluse");
    // 密度：一列 <=140px 才算"密度高"
    const m = /\.ilgrid \{ grid-template-columns:repeat\(auto-fill,minmax\((\d+)px/.exec(ov);
    u.ok('图库每列 <=140px（密度）', !!m && Number(m[1]) <= 140, m ? m[1] + 'px' : '没找到规则');
    // 操作在大图里：点格子能看原图 + 改描述/启停/删除
    u.has('点格子能看原图（ilLook）', ov, 'function ilLook');
    u.has('大图里能改描述（多行 textarea 模式）', ov, 'textarea: true');
    u.has('大图里能设使用中/禁用/删除', ov, 'uilookbar');
    u.has('多行输入框样式 .uitextarea', ov, '.uitextarea');
  }

  // ============================================================
  u.group('⑩ /outbox：没配 token → 404；token 错 → 401；对了 → items + nextSince');
  // ============================================================
  {
    const r404 = await httpGet(portNoTok, '/outbox?since=0');
    u.eq('没配 OUTBOX_TOKEN → 404（不留半成品入口）', r404.status, 404);

    const r401 = await httpGet(portTok, '/outbox?since=0');
    u.eq('不带 token → 401', r401.status, 401);

    const r401b = await httpGet(portTok, '/outbox?since=0', { Authorization: 'Bearer wrong-guess' });
    u.eq('token 不对 → 401', r401b.status, 401);

    const ok = await httpGet(portTok, '/outbox?since=0', { Authorization: 'Bearer secret-token-123' });
    u.eq('token 对 → 200', ok.status, 200);
    let j = null;
    try { j = JSON.parse(ok.body); } catch { j = null; }
    u.ok('返回的是合法 JSON', !!j, ok.body.slice(0, 120));
    u.eq('两条记录都回来了', j && j.items && j.items.length, 2);
    u.eq('nextSince = 最后一条的时间戳', j && j.nextSince, t2);
    u.ok('返回里不含文件路径 / 群名', !ok.body.includes(APP) && !ok.body.includes('G1的群名'));

    const after = await httpGet(portTok, '/outbox?since=' + t1, { Authorization: 'Bearer secret-token-123' });
    const j2 = JSON.parse(after.body);
    u.eq('since 之后只返回新的那条', j2.items.length, 1);
    u.eq('新那条内容对得上', j2.items[0].text, '第二条');
  }

  u.done();
})().catch((e) => {
  u.ok('探针本身没崩', false, (e && e.stack) || String(e));
  u.done();
});
