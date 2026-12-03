// ============================================================
//  probe-linkparse.cjs —— 链接解析（server/linkparse.js）
//
//  从 _ops/probe-linkparse.cjs 搬过来的（那份本来就在跑，语义一字没改），
//  只做了两件适配：① 数据目录走 _util 的临时目录；② 输出格式统一。
//
//  防的是「删死代码有没有误伤」：抖音/快手解析已按用户要求删除，
//  但 B站卡片 / GitHub 卡片 / 三按钮键盘必须还在。
// ============================================================
const u = require('./_util.cjs');
u.makeAppDir('linkparse');          // linkparse 会读 config，先切临时目录

// 默认就是仓库里的真模块。`PROBE_LINKPARSE_FILE` 只给「负面自测」用
// （scripts/negative-check.cjs 会喂一份**故意改坏**的副本，验证本探针真的会变红）。
// ⚠️ 探针的默认行为不受影响：不设这个环境变量时，验的就是线上那份代码。
const lp = require(process.env.PROBE_LINKPARSE_FILE || require('path').join(u.SERVER, 'linkparse.js'));

u.group('平台识别（删掉的不能再冒出来）');
u.eq('v.douyin.com → null（抖音解析已删）', lp.platformOf('v.douyin.com'), null);
u.eq('www.iesdouyin.com → null', lp.platformOf('www.iesdouyin.com'), null);
u.eq('v.kuaishou.com → null（快手解析已删）', lp.platformOf('v.kuaishou.com'), null);
u.eq('v.m.chenzhongtech.com → null', lp.platformOf('v.m.chenzhongtech.com'), null);
u.eq('b23.tv → bilibili', lp.platformOf('b23.tv'), 'bilibili');
u.eq('www.bilibili.com → bilibili', lp.platformOf('www.bilibili.com'), 'bilibili');
u.eq('github.com → github', lp.platformOf('github.com'), 'github');

u.group('B站卡片');
const bili = lp.renderCard({
  platform: 'bilibili', title: 'B站标题', bvid: 'BV1xx', up: 'UP主', view: 100,
  pubdate: '2020-01-01', duration: '3:00', cover: 'https://i0.hdslb.com/x.jpg',
  htmlUrl: 'https://www.bilibili.com/video/BV1xx',
});
u.ok('B站卡片能渲染', typeof bili === 'string' && bili.length > 20, typeof bili === 'string' ? bili.length + ' 字符' : typeof bili);
u.has('B站卡片带标题', bili, 'B站标题');

u.group('GitHub 卡片：只有图片一行');
const gh = lp.renderCard({ platform: 'github', ogImage: 'https://x/y.png', htmlUrl: 'https://github.com/a/b' });
u.eq('GitHub 卡片 = 纯图片标记', String(gh || '').trim(), '![仓库预览 #600px #300px](https://x/y.png)');

u.group('GitHub 三按钮键盘');
const kb = lp.githubKeyboard({ htmlUrl: 'https://github.com/a/b' });
const btns = (kb && kb.content && kb.content.rows[0] && kb.content.rows[0].buttons) || [];
u.eq('三按钮 = 点击/进入/仓库', btns.map((b) => b.render_data.label).join('/'), '点击/进入/仓库');
u.ok('按钮都指向同一个仓库', btns.length > 0 && btns.every((b) => b.action.data === 'https://github.com/a/b'));

u.group('URL 提取：中文紧跟不能被吞');
const ex = lp.extractUrls('看这个 https://b23.tv/abc 好笑吗');
u.ok('提取出 1 条链接', Array.isArray(ex) && ex.length === 1, JSON.stringify(ex));
u.eq('链接没吞掉后面的中文', ex && ex[0], 'https://b23.tv/abc');
u.ok('中文正文里的链接也能认出',
  (lp.extractUrls('标题https://github.com/a/b正文') || [])[0] === 'https://github.com/a/b');

u.group('只解析「本条自己打的」链接');
// ① 102 转发聊天记录：整条不解析（2026-09-23 用户要求）
const fwd = lp.findLinks({
  message_type: 102,
  content: '=== 消息 1 === [某人] https://b23.tv/xyz',
});
u.eq('102 转发聊天记录 → 一条都不解析', (fwd || []).length, 0);

// ② 103 引用消息：正文里自己打的算，引用块（msg_elements）里的一律不算
const quoteWithOwn = lp.findLinks({
  message_type: 103,
  content: '这是啥 https://b23.tv/own',
  msg_elements: [{ content: '被引用的原文 https://github.com/x/y' }],
});
u.eq('103 只解析正文里的 1 条', (quoteWithOwn || []).length, 1);
u.eq('103 解析到的就是正文那条', (quoteWithOwn[0] || {}).url, 'https://b23.tv/own');

const quoteOnly = lp.findLinks({
  message_type: 103,
  content: '这是啥',
  msg_elements: [{ content: '被引用的原文 https://github.com/x/y' }],
});
u.eq('103 正文没链接 → 引用里的也不解析', (quoteOnly || []).length, 0);

u.done();
