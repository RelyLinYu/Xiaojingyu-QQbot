// ============================================================
//  page.js —— 日志面板的页面模板（2026-10-06 单独抽出来）
//
//  🔴 为什么要单独一个文件：原来是**两份拷贝** —— logweb.js 里那份（线上跑的）
//     和 `_tmp/newpage2.html.js`（模板源文件），中间还有个 `replace-page2.cjs` 生成器。
//     结果我在一份里改了、另一份把改动**覆盖回去**，同一天被咬了三次
//     （按钮变纯文本、累计已花又读回旧字段…）。⇒ **只留一份**：
//        · logweb.js 只 `require` 本文件；
//        · 改页面**直接改这里**；
//        · 改完必须跑 `node devtools/check-page-script.cjs`（验渲染后脚本）
//          和 `node devtools/check-page-html.cjs`（验渲染后 HTML 标签完整）。
//
//  ⚠️ 本文件是**模板字符串**：里面**不能出现裸反引号**（会提前截断字符串）。
//
//  ============================================================
//  2026-10-08 UI 重做（用户要求：以 Apple 官方站的克制整洁风**重做**这个后台页面）
//
//  旧版问题：整站**写死深色**（--bg:#0b1220 深蓝底 + 蓝紫渐变标题 + 霓虹光晕），
//  正是用户明令禁止的"AI 默认科技深蓝风"。这一版做了四件事：
//    ① **双主题**：浅色（Apple 白 #FFFFFF / 次级 #F5F5F7）/ 深色（#000000 / #1C1C1E 系灰黑，
//       **不是深蓝**）。颜色全部收敛成**语义化令牌**，两套主题**一一对应、定义齐全**；
//    ② **三段式主题开关**（跟随系统 / 浅色 / 深色），选择写 localStorage('theme')，
//       head 里放**内联同步脚本**在首屏渲染前设好 html[data-theme]，**刷新不闪白/闪黑**；
//       系统主题变化时：未手动选择过才跟随；
//    ③ **去掉一切"AI 科技感"**：无渐变、无蓝紫光晕、无彩色边框卡片，
//       深色下靠"亮度差 + 描边"分层（深色阴影只用黑色，不发光）；
//    ④ 控件全部自定义外观（输入框/下拉/复选/按钮/分段控件），**没有浏览器原生外观**。
//
//  ⚠️ 结构、id、class、事件挂钩（data-save / data-ps / data-f …）**一律不动** ——
//     这一版只换"皮肤与骨架排布"，不改任何取数逻辑（改逻辑的风险远大于换皮）。
//  📦 改前的旧文件备份在仓库 backup-ui/page.js.<时间戳>.bak，验收通过后再删。
//  ============================================================
const PAGE = (opts) => `<!doctype html>
<html lang="zh"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>QQbot控制台</title>
<!-- BUILD:__BUILD__ -->
<!--
  🔴🔴 防闪烁（FOUC）内联同步脚本 —— 必须**内联、同步、且在任何样式表之前**执行。
  它做两件事：① 在首屏渲染前把 html[data-theme] 设成解析后的主题（light / dark）；
              ② 同步更新 <meta name="theme-color">（手机地址栏颜色）。
  ⚠️ 解析规则（和页面里的三段开关共用同一套 key：localStorage 'theme'）：
      · theme = 'light' / 'dark'  ⇒ 用户手动选定，**永远听它**（哪怕系统主题变了）；
      · theme 缺失 / 'system' / 读不出来 ⇒ 跟随 prefers-color-scheme；
      · 『未手动选择过』的唯一判据就是 **localStorage 里没有 light/dark 这两个值** ——
        不另起一个 storage key（两个 key 就有"写了一个漏了另一个"的失配风险）。
  ⚠️ 整段包在 try/catch 里：localStorage 在无痕模式/被禁 Cookie 时会抛错，
     绝不能因为存不了偏好就白屏。
-->
<script>
(function () {
  var m = 'system';
  try { m = localStorage.getItem('theme') || 'system'; } catch (e) { m = 'system'; }
  if (m !== 'light' && m !== 'dark') m = 'system';
  var sysDark = false;
  try { sysDark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); } catch (e) {}
  /* 🆕 2026-12-04 用户要求：「不做深浅色切换」⇒ 主题**固定浅色**，不再跟随系统。
     这里保留整段骨架（含 meta theme-color），只把结果钉死成 light：
     以后若想恢复深色，把下面这行的 'light' 换回原来的三元表达式即可。 */
  var t = 'light';
  var d = document.documentElement;
  try { d.setAttribute('data-theme', t); } catch (e) {}
  try {
    var meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    meta.setAttribute('content', t === 'dark' ? '#1C1C1E' : '#F5F5F7');
    document.head.appendChild(meta);
  } catch (e) {}
})();
</script>
<style>
  /* ============================================================
     ① 设计令牌（语义化）—— 页面里**只允许引用变量**，不许出现散装色值。
        规则：:root 是浅色；[data-theme="dark"] 覆盖**同名**变量。
        ⚠️ 两套必须**逐条一一对应**（缺一个 = 深色下那个地方会沿用浅色值）。
     ② 唯一允许写死字面量的地方是下面「状态/强调色」那几行 ——
        它们是主题无关的 Apple 系统色（红/绿/黄），深色下也只调亮度，不做第二套色相。
     ============================================================ */
  :root {
    /* —— 底与面 —— */
    --bg:            #F2F4F8;
    --bg-subtle:     #E9EDF4;
    --bg-elevated:   #FFFFFF;
    --bg-hover:      rgba(0,0,0,.035);
    --bg-sunken:     #F5F5F7;      /* 代码块 / 引用块的内凹底 */
    --bg-overlay:    rgba(242,244,248,.82);
    --bg-inverse:    #1D1D1F;      /* 反向底（当前用于开关滑块等） */
    /* —— 描边 —— */
    --border:        #D2D2D7;
    --border-strong: #86868B;
    /* —— 文字（靠字重与字号分层，不靠颜色）—— */
    --text:          #1D1D1F;
    --text-secondary:#6E6E73;
    --text-tertiary: #86868B;
    --text-inverse:  #FFFFFF;
    /* —— 强调（全站**只许一个**强调色）—— */
    --accent:        #0071E3;
    --accent-hover:  #0077ED;
    --accent-ring:   rgba(0,113,227,.15);
    /* —— 状态（Apple 系统色：主题无关，深色下亮一档）—— */
    --danger:        #FF3B30;
    --danger-bg:     rgba(255,59,48,.10);
    --danger-ring:   rgba(255,59,48,.18);
    --success:       #34C759;
    --success-bg:    rgba(52,199,89,.12);
    --warning:       #FF9500;
    --warning-bg:    rgba(255,149,0,.12);
    /* —— 阴影：浅色用淡黑，深色改用更黑的层叠（**不许蓝色光晕**）—— */
    --shadow-card:   0 1px 3px rgba(0,0,0,.04), 0 8px 24px rgba(0,0,0,.06);
    --shadow-pop:    0 12px 32px rgba(0,0,0,.12);
    --shadow-sticky: 0 1px 0 var(--border);
    /* —— 控件内部（输入框/代码块/图表的专属底色，两套主题各一份）—— */
    --control-bg:    #FFFFFF;
    --control-inner: inset 0 1px 0 rgba(255,255,255,.7);
    --code-bg:       #F5F5F7;
    --code-text:     #3A3A3C;
    --chart-bar:     #0071E3;
    --chart-bar-hot: #FF9500;
    --chart-bar-over:#FF3B30;
    --bar-warn-bg:   #FFF4E5;
    --bar-warn-text: #8A5300;
    --bar-err-bg:    #FFEBE9;
    --bar-err-text:  #8E1D16;
    --bubble-user:   #F5F5F7;      /* 群友说的话 */
    --bubble-bot:    #EAF3FF;      /* 鱼回的（很淡） */
    --divider:       rgba(0,0,0,.06);
    --skeleton:      rgba(0,0,0,.07);
    --scroll-thumb:  rgba(0,0,0,.22);
    /* —— 左侧导航轨道（🆕 2026-10-29：原来是**写死的深色**，浅色主题下就是一块黑条 ——
          用户截图问「侧边栏为什么不做同样的优化」⇒ 收成令牌，两套主题各一份，跟顶栏同一套玻璃语言）—— */
    --rail-bg:       rgba(255,255,255,.82);
    --rail-icon:     #6E6E73;
    --rail-icon-hi:  #1D1D1F;
    --rail-hover:    rgba(0,0,0,.055);
    --rail-on-bg:    #1D1D1F;
    --rail-on-fg:    #FFFFFF;
    --rail-ctl-bg:   rgba(0,0,0,.055);
    --rail-ctl-fg:   #6E6E73;
    /* —— 形状与节奏（两套主题共用）—— */
    --r-in:  10px;      /* 输入框 / 按钮 */
    --r-card:18px;      /* 卡片 */
    --r-box: 22px;      /* 大容器 / 弹层 */
    --r-pill:999px;
    --dur:  .2s;
    --ease: cubic-bezier(.2,.7,.2,1);
  }
  [data-theme="dark"] {
    /* 🆕 2026-10-29 深色改为「仿 Codex · 悬浮玻璃」调性（用户从三版预览里选的 B 方案）：
       · 底 = 近黑 #070709（仍满足"深灰不深蓝"：b-r 只有 2）；
       · 面 = **半透明白**（rgba）⇒ 面板是磨砂玻璃而不是实色块；
       · 描边压到 8~20% 白，靠"亮度差 + 内高光"分层，不用彩色边框。
       ⚠️ 这块必须**紧贴在上面的 :root 后面**（assert-deliverable 用一条正则从
          ":root {…}" 直接跳到 "[data-theme="dark"] {" 取两套令牌，中间插注释会让它取错区间）。 */
    --bg:            #070709;
    --bg-subtle:     #121215;
    --bg-elevated:   rgba(255,255,255,.045);
    --bg-hover:      rgba(255,255,255,.075);
    --bg-sunken:     #0B0B0E;
    --bg-overlay:    rgba(10,10,13,.72);
    --bg-inverse:    #F5F5F7;
    --border:        rgba(255,255,255,.09);
    --border-strong: rgba(255,255,255,.20);
    --text:          #EFEFF2;
    --text-secondary:#A3A3AB;
    --text-tertiary: #7E7E88;
    --text-inverse:  #101013;
    --accent:        #0A84FF;
    --accent-hover:  #409CFF;
    --accent-ring:   rgba(10,132,255,.30);
    --danger:        #FF6B5E;
    --danger-bg:     rgba(255,107,94,.14);
    --danger-ring:   rgba(255,107,94,.28);
    --success:       #3ED598;
    --success-bg:    rgba(62,213,152,.14);
    --warning:       #E0A64B;
    --warning-bg:    rgba(224,166,75,.14);
    --shadow-card:   inset 0 1px 0 rgba(255,255,255,.055), 0 20px 44px -28px rgba(0,0,0,.95);
    --shadow-pop:    0 26px 60px -24px rgba(0,0,0,.95);
    --shadow-sticky: 0 1px 0 var(--border);
    --control-bg:    rgba(255,255,255,.05);
    --control-inner: inset 0 1px 0 rgba(255,255,255,.05);
    --code-bg:       #0B0B0E;
    --code-text:     #C7C7CE;
    --chart-bar:     #0A84FF;
    --chart-bar-hot: #E0A64B;
    --chart-bar-over:#FF6B5E;
    --bar-warn-bg:   #2A2011;
    --bar-warn-text: #F2CB8C;
    --bar-err-bg:    #2A1210;
    --bar-err-text:  #FFB4AE;
    --bubble-user:   rgba(255,255,255,.05);
    --bubble-bot:    rgba(10,132,255,.10);
    --divider:       rgba(255,255,255,.08);
    --skeleton:      rgba(255,255,255,.08);
    --scroll-thumb:  rgba(255,255,255,.18);
    --rail-bg:       rgba(255,255,255,.05);
    --rail-icon:     #A3A3AB;
    --rail-icon-hi:  #EFEFF2;
    --rail-hover:    rgba(255,255,255,.075);
    --rail-on-bg:    #EFEFF2;
    --rail-on-fg:    #101013;
    --rail-ctl-bg:   rgba(255,255,255,.07);
    --rail-ctl-fg:   #C7C7CE;
  }

  /* ============================================================
     ③ 基础排版：字体栈 / 4 的倍数间距 / 语义化层级
     ============================================================ */
  *, *::before, *::after { box-sizing:border-box; -webkit-tap-highlight-color:transparent; }
  html { -webkit-text-size-adjust:100%; }
  body {
    margin:0; background:var(--bg); color:var(--text);
    font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue","PingFang SC","Microsoft YaHei",sans-serif;
    font-size:17px; line-height:1.6; -webkit-font-smoothing:antialiased;
    transition: background var(--dur) var(--ease), color var(--dur) var(--ease);
  }
  h1 { font-size:17px; font-weight:600; letter-spacing:-.01em; margin:0; }
  h2 { font-size:15px; font-weight:600; letter-spacing:-.01em; color:var(--text);
       margin:0 0 12px; display:flex; align-items:center; gap:8px; }
  /* 标题前的短竖条：只作"分组提示"，不是发光装饰 —— 用描边色，不用彩色渐变 */
  h2::before { content:''; width:3px; height:15px; border-radius:2px;
       background:var(--accent); opacity:.85; flex:0 0 auto; }
  a { color:var(--accent); text-decoration:none; }
  a:hover { text-decoration:underline; }
  pre, code, .mono { font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; }
  /* ♿ 键盘焦点：统一用 accent 环，两套主题下都清晰可见 */
  :focus-visible { outline:2px solid var(--accent); outline-offset:2px; border-radius:6px; }

  /* ============================================================
     ④ 顶栏 + 分段导航（原来标签栏压在页面底部且和 footer 抢边 —— 改成顶部吸顶，
        桌面端更像 macOS 应用；移动端仍然一整条可点，触控目标 ≥44px）
     ============================================================ */
  header.appbar {
    position:sticky; top:0; z-index:30;
    background:var(--bg-overlay);
    -webkit-backdrop-filter:saturate(180%) blur(20px);
    backdrop-filter:saturate(180%) blur(20px);
    border-bottom:1px solid var(--border);
    box-shadow:var(--shadow-sticky);
  }
  .bar { max-width:1120px; margin:0 auto; padding:12px 24px;
         display:flex; align-items:center; gap:12px; flex-wrap:wrap; }
  .brand { display:flex; align-items:center; gap:8px; font-weight:600; letter-spacing:-.01em; }
  .brand .logo { font-size:18px; line-height:1; }
  .pills { display:flex; align-items:center; gap:6px; flex-wrap:wrap; }
  .spacer { flex:1 1 auto; }
  .ctrls { display:flex; align-items:center; gap:8px; }
  tabbar { display:block; }
  .tabbar { max-width:1120px; margin:0 auto; padding:0 24px 10px; display:flex; gap:4px; flex-wrap:wrap; }
  .tabbar a {
    display:inline-flex; align-items:center; gap:6px;
    min-height:32px; padding:6px 14px; border-radius:var(--r-pill);
    font-size:14px; font-weight:500; color:var(--text-secondary);
    border:1px solid transparent; text-decoration:none;
    transition:background var(--dur) var(--ease), color var(--dur) var(--ease), border-color var(--dur) var(--ease);
  }
  .tabbar a:hover { background:var(--bg-hover); color:var(--text); text-decoration:none; }
  .tabbar a.on { background:var(--bg-elevated); color:var(--text);
                 border-color:var(--border); box-shadow:var(--shadow-card); font-weight:600; }

  main { max-width:1120px; margin:0 auto; padding:32px 24px 96px; }
  main > section { margin-bottom:64px; }
  main > details { margin-bottom:24px; }

  /* ============================================================
     ⑤ 卡片 / 分组
     ============================================================ */
  .card {
    background:var(--bg-elevated); border:1px solid var(--border);
    border-radius:var(--r-card); padding:16px 18px;
    box-shadow:var(--shadow-card);
    transition:box-shadow var(--dur) var(--ease), border-color var(--dur) var(--ease);
  }
  .card:hover { box-shadow:var(--shadow-pop); }
  .grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
  @media (min-width:620px) { .grid { grid-template-columns:repeat(4,minmax(0,1fr)); } }
  /* 统计卡片：大数字用字重+字号分层；**只允许"统计卡片本身"的大字**，
     绝不能写成通配的 .card b —— 那会把说明小字里的强调词也撑成大块（2026-10-08 已栽过一次） */
  .grid > .card > b { display:block; font-size:28px; font-weight:600; letter-spacing:-.02em;
                      line-height:1.15; color:var(--text); font-variant-numeric:tabular-nums; }
  .grid > .card > span { display:block; margin-top:6px; font-size:13px; color:var(--text-secondary); }
  /* 说明文字：**一个字号、一个行高**，强调靠"加粗 + 亮色"，绝不放大字号、绝不上下分层 */
  .hint { color:var(--text-secondary); font-size:13px; line-height:1.75; margin:8px 0 0; }
  .hint b, .hint strong { font-size:inherit; font-weight:600; color:var(--text); display:inline; }
  .hint u { text-decoration-color:var(--border-strong); text-underline-offset:2px; }
  .pill { display:inline-flex; align-items:center; gap:4px;
          font-size:12px; font-weight:500; padding:3px 10px; border-radius:var(--r-pill);
          background:var(--bg-subtle); color:var(--text-secondary); border:1px solid var(--border); }
  /* ⚠️ 状态胶囊：色值必须写全。只给 color/border-color 的话，background 会继续用上面那条
     的 var(--bg-subtle)（深色下是 #1C1C1E，和卡片底色一样）⇒ 胶囊看着"没上色"。
     打样截图里那个"运行中"就是这么变灰的（对比度只有 ~2:1，肉眼要仔细看才发现）。*/
  .pill.on  { background:var(--success-bg); color:var(--success); border-color:var(--success); }
  .pill.off { background:var(--danger-bg);  color:var(--danger);  border-color:var(--danger); }
  .warn { color:var(--danger); }
  /* 开关机那张卡里的状态字（原来是行内 style 写死的 #fff / --dim ⇒ 收进类里，主题自适应）*/
  .pwstate { font-size:15px; font-weight:600; color:var(--text); }
  .pwhint  { color:var(--text-secondary); font-size:13px; }

  /* 状态条（离线 / 脚本错误）：原来是红+橙双渐变，现在是**实色**状态条，两主题各自成对 */
  #errbar { display:none; background:var(--bar-err-bg); color:var(--bar-err-text);
            padding:12px 24px; font-size:14px; word-break:break-all; }
  #offbar { display:none; background:var(--bar-warn-bg); color:var(--bar-warn-text);
            padding:12px 24px; font-size:14px; font-weight:500; }

  /* ============================================================
     ⑥ 折叠块（details）：默认收起；展开时图标旋转 + 内容淡入
        右侧那个小圆点 = "可点击"的视觉暗示，不是装饰
     ============================================================ */
  details {
    background:var(--bg-elevated); border:1px solid var(--border);
    border-radius:var(--r-card); padding:14px 18px; box-shadow:var(--shadow-card);
  }
  summary { cursor:pointer; font-weight:600; color:var(--text); font-size:15px;
            display:flex; align-items:center; gap:8px; list-style:none; min-height:24px; }
  summary::-webkit-details-marker, .gcard > summary::-webkit-details-marker { display:none; }
  details > summary::before { content:''; flex:0 0 auto; width:0; height:0;
    border-left:6px solid var(--text-tertiary); border-top:5px solid transparent;
    border-bottom:5px solid transparent; transition:transform .22s var(--ease); }
  details[open] > summary::before { transform:rotate(90deg); }
  details > summary:hover { color:var(--accent); }
  details[open] > *:not(summary), .gcard[open] > *:not(summary) {
    animation:reveal .26s var(--ease) both; }
  @keyframes reveal { from { opacity:0; transform:translateY(-6px); } to { opacity:1; transform:none; } }

  /* ============================================================
     ⑦ 表单控件 —— 全部自定义外观（原生外观一律覆盖掉）
        · 输入框/文本域：白/深灰底 + 1px 描边 + 10px 圆角 + 16px 字号（移动端防缩放）
        · :focus 用 4px accent 环（不是 outline:1px，那样太"网页原生"）
        · 下拉：**必须显式给 option 上色**，否则弹层会是系统浅色 + 我们的浅色字 = 看不见
     ============================================================ */
  label { display:block; font-size:13px; font-weight:500; color:var(--text); margin-bottom:6px; }
  input[type=text], input[type=number], input[type=password], input[type=search], input:not([type]), textarea, select {
    font:inherit; font-size:16px; color:var(--text); width:auto;
    background:var(--control-bg); border:1px solid var(--border); border-radius:var(--r-in);
    padding:12px 14px; min-width:0; box-shadow:var(--control-inner);
    transition:border-color var(--dur) var(--ease), box-shadow var(--dur) var(--ease), background var(--dur) var(--ease);
  }
  input[type=text]:hover, input[type=number]:hover, input[type=password]:hover,
  input[type=search]:hover, input:not([type]):hover, textarea:hover, select:hover { border-color:var(--border-strong); }
  input[type=text]:focus, input[type=number]:focus, input[type=password]:focus,
  input[type=search]:focus, input:not([type]):focus, textarea:focus, select:focus {
    outline:none; border-color:var(--accent); box-shadow:0 0 0 4px var(--accent-ring); }
  ::placeholder { color:var(--text-tertiary); opacity:1; }
  input:disabled, textarea:disabled, select:disabled {
    background:var(--bg-subtle); color:var(--text-tertiary); cursor:not-allowed; }
  /* 错误态（给未来用：只要挂 .is-invalid）*/
  .is-invalid { border-color:var(--danger) !important; box-shadow:0 0 0 4px var(--danger-ring) !important; }
  textarea { padding:14px; line-height:1.75; resize:vertical; min-height:360px; width:100%; }
  textarea::-webkit-resizer { background:transparent; }   /* 去掉那个廉价的小三角拉伸柄 */
  /* 下拉箭头：自己画，不吞浏览器原生那个 */
  select { appearance:none; -webkit-appearance:none; padding-right:38px;
    background-image:linear-gradient(45deg,transparent 50%,var(--text-tertiary) 50%),
                     linear-gradient(135deg,var(--text-tertiary) 50%,transparent 50%);
    background-position:calc(100% - 19px) 50%, calc(100% - 14px) 50%;
    background-size:5px 5px, 5px 5px; background-repeat:no-repeat; }
  /* 🆕 2026-10-29：深色下 --bg-elevated 变成半透明 ⇒ 下拉弹层不能用它（弹层底透明 = 白字糊在桌面上），
     这里显式改用实色 --bg-subtle。 */
  select option, select optgroup { background-color:var(--bg-subtle); color:var(--text); }
  select option:checked { background-color:var(--accent); color:var(--text-inverse); }
  /* 复选框 / 单选：自定义外观（原生方框在深色下是刺眼的系统色） */
  input[type=checkbox], input[type=radio] {
    appearance:none; -webkit-appearance:none; width:20px; height:20px; flex:0 0 auto;
    border:1.5px solid var(--border-strong); background:var(--control-bg);
    border-radius:6px; cursor:pointer; position:relative; margin:0;
    transition:background var(--dur) var(--ease), border-color var(--dur) var(--ease); }
  input[type=radio] { border-radius:50%; }
  input[type=checkbox]:checked, input[type=radio]:checked { background:var(--accent); border-color:var(--accent); }
  input[type=checkbox]:checked::after { content:''; position:absolute; left:6px; top:2px;
    width:5px; height:10px; border:2px solid var(--text-inverse); border-top:0; border-left:0;
    transform:rotate(45deg); }
  input[type=radio]:checked::after { content:''; position:absolute; left:5px; top:5px;
    width:8px; height:8px; border-radius:50%; background:var(--text-inverse); }
  input[type=checkbox]:focus-visible, input[type=radio]:focus-visible {
    outline:none; box-shadow:0 0 0 4px var(--accent-ring); }

  /* 按钮：主=accent 胶囊；次=底+1px 描边；危险=红描边幽灵。统一有 hover/active/focus/disabled */
  button {
    font:inherit; font-size:14px; font-weight:500; color:var(--text);
    background:var(--bg-elevated); border:1px solid var(--border);
    border-radius:var(--r-pill); padding:9px 18px; min-height:36px; cursor:pointer;
    display:inline-flex; align-items:center; justify-content:center; gap:6px;
    transition:background var(--dur) var(--ease), border-color var(--dur) var(--ease),
               color var(--dur) var(--ease), transform .12s var(--ease), box-shadow var(--dur) var(--ease);
  }
  button:hover { border-color:var(--border-strong); background:var(--bg-hover); }
  button:active { transform:scale(.98); }
  button:focus-visible { outline:none; box-shadow:0 0 0 4px var(--accent-ring); border-color:var(--accent); }
  button:disabled { opacity:.45; cursor:not-allowed; transform:none; }
  button.primary { background:var(--accent); border-color:var(--accent); color:var(--text-inverse); }
  button.primary:hover { background:var(--accent-hover); border-color:var(--accent-hover); }
  button.danger { background:transparent; border-color:var(--danger); color:var(--danger); }
  button.danger:hover { background:var(--danger-bg); border-color:var(--danger); }
  button.sm { padding:6px 13px; min-height:30px; font-size:13px; }
  /* 触控目标 ≥44px：手机上把按钮撑起来 */
  @media (pointer:coarse) { button { min-height:44px; } button.sm { min-height:40px; } }

  /* 分段控件（Apple segmented control）—— 主题开关用；选中项抬到底色之上 */
  .seg { display:inline-flex; padding:2px; gap:2px; border-radius:10px;
         background:var(--bg-subtle); border:1px solid var(--border); }
  .seg button {
    border:0; background:transparent; color:var(--text-secondary);
    border-radius:8px; padding:5px 10px; min-height:28px; font-size:13px; font-weight:500;
    transition:background var(--dur) var(--ease), color var(--dur) var(--ease), box-shadow var(--dur) var(--ease);
  }
  .seg button:hover { background:transparent; color:var(--text); }
  .seg button.on { background:var(--bg-elevated); color:var(--text); font-weight:600;
                   box-shadow:var(--shadow-card); }
  .seg button.on:hover { color:var(--text); }
  .seg button:focus-visible { box-shadow:0 0 0 4px var(--accent-ring); }
  /* 音效开关：同样尺寸的圆角方按钮 */
  #sfxBtn { width:36px; height:36px; min-height:36px; padding:0; border-radius:10px; font-size:15px; }

  /* ============================================================
     ⑧ 对话卡片（一个群/私聊一张卡）
     ============================================================ */
  .gcard { background:var(--bg-elevated); border:1px solid var(--border); border-radius:var(--r-box);
           margin-bottom:16px; overflow:hidden; box-shadow:var(--shadow-card); }
  .gcard > summary { padding:14px 18px; background:var(--bg-subtle); border-bottom:1px solid transparent;
           display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
  .gcard[open] > summary { border-bottom-color:var(--border); }
  .gcard > summary::before { content:''; flex:0 0 auto; width:0; height:0;
    border-left:6px solid var(--text-tertiary); border-top:5px solid transparent;
    border-bottom:5px solid transparent; transition:transform .22s var(--ease); }
  .gcard[open] > summary::before { transform:rotate(90deg); }
  .gtitle { font-weight:600; color:var(--text); font-size:15px; }
  .cnt { color:var(--text-tertiary); font-size:12px; margin-left:auto; }
  .gedit { display:flex; gap:8px; flex-wrap:wrap; padding:12px 18px;
           background:var(--bg-subtle); border-bottom:1px solid var(--border); }
  .gedit input { flex:1; min-width:140px; font-size:14px; padding:9px 12px; }
  .gcode { padding:8px 18px 0; color:var(--text-tertiary); font-size:12px; word-break:break-all; }
  .msgs { padding:8px 18px 16px; }
  .msg { padding:14px 0; border-bottom:1px solid var(--divider); }
  .msg:last-child { border-bottom:0; padding-bottom:4px; }
  .mtop { display:flex; gap:8px; align-items:baseline; flex-wrap:wrap; }
  .who { font-weight:600; color:var(--text); }
  .tm { color:var(--text-tertiary); font-size:12px; margin-left:auto; font-variant-numeric:tabular-nums; }
  .txt { color:var(--text); word-break:break-word; }
  .tag { display:inline-flex; align-items:center; font-size:12px; font-weight:500;
         padding:2px 9px; border-radius:var(--r-pill);
         background:var(--bg-subtle); color:var(--text-secondary);
         border:1px solid var(--border); margin-right:6px; }
  .tag.no  { background:var(--bg-subtle); color:var(--text-secondary); }
  .tag.yes { background:var(--success-bg); color:var(--success); border-color:var(--success-bg); }
  .note { font-size:12px; color:var(--text-tertiary); margin:4px 0 6px; }
  .dec { margin-top:6px; color:var(--text-secondary); font-size:13px; }
  /* 鱼回的：很淡的一层底 + 左侧一条 accent 线（不是发光、不是渐变） */
  .ans { background:var(--bubble-bot); border-left:3px solid var(--accent);
         padding:10px 14px; border-radius:0 var(--r-in) var(--r-in) 0;
         margin:8px 0 2px; color:var(--text); }
  /* 🧪 试聊输出：旧版有 sbreply/sbrow 两个类**根本没有样式定义**（裸 div），这里补上 */
  .sbrow { display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-bottom:4px; }
  .sbrow input { flex:1; min-width:180px; }
  .sbreply { background:var(--bubble-bot); border-left:3px solid var(--accent);
             padding:10px 14px; border-radius:0 var(--r-in) var(--r-in) 0; margin:6px 0; }

  /* ============================================================
     ⑨ 人设预设卡片（点卡片 = 切换）
     ============================================================ */
  .psgrid { display:flex; flex-wrap:wrap; gap:12px; }
  .pcard2 { flex:1 1 220px; max-width:340px; border:1px solid var(--border); border-radius:var(--r-card);
            padding:14px 16px; background:var(--bg-elevated); cursor:pointer;
            box-shadow:var(--shadow-card);
            transition:box-shadow var(--dur) var(--ease), border-color var(--dur) var(--ease); }
  .pcard2:hover { border-color:var(--border-strong); box-shadow:var(--shadow-pop); }
  .pcard2.on { border-color:var(--accent); box-shadow:0 0 0 3px var(--accent-ring); }
  .pcard2 b { font-size:15px; font-weight:600; display:block; color:var(--text); }
  .pcard2 .pmeta { font-size:13px; color:var(--text-secondary); margin:6px 0 10px; line-height:1.6; }
  .pcard2 .pmeta b { display:inline; font-size:inherit; font-weight:600; color:var(--text); }
  .pcard2 .prow { display:flex; gap:6px; align-items:center; }
  .pcard2 .ptag { font-size:12px; font-weight:500; color:var(--success); }

  /* ============================================================
     ⑩ 表单行：桌面标签在左，长文本行标签在上、控件铺满
     ============================================================ */
  .frow { display:flex; gap:12px; align-items:center; margin:12px 0; flex-wrap:wrap; }
  .frow label { width:auto; min-width:150px; margin-bottom:0; color:var(--text); }
  .frow input { flex:1; min-width:140px; }
  .frow select { flex:1; min-width:180px; }   /* 🆕 2026-10-18：对话模型下拉，和输入框同宽 */
  .frow.tall { display:block; }
  .frow.tall label { display:block; width:auto; margin-bottom:6px; }
  .frow.tall textarea { width:100%; min-height:380px; }
  .frow.tall button { margin-top:12px; }
  .exbar { display:flex; gap:8px; align-items:center; margin-top:12px; flex-wrap:wrap; }
  .pnmeta { font-size:13px; color:var(--text-secondary); font-variant-numeric:tabular-nums; }

  /* 语气示范表格：桌面四列（群友说 / 鱼回 / 身份 / 删），窄屏收成两列 */
  .exrow { display:grid; grid-template-columns:1fr 1fr 132px 44px; gap:10px; align-items:center; margin:8px 0; }
  .exrow input, .exrow select { width:100%; font-size:14px; padding:9px 12px; }
  .exrow button.danger { padding:6px 10px; min-height:34px; }
  /* 🔴 2026-10-09 修：窄屏原来收成两列 1fr + 44px，那 44px 本是留给「删」按钮的，
     可网格是**按文档顺序填格**的 ⇒ 第 2 个子项（「鱼回」输入框）顺位掉进那条 44px 窄缝，
     减掉内边距内容区只剩 20px ⇒ 手机上「鱼回」只剩半个字（用户截图确认过）。
     ⇒ 改成单列：四个控件各占一整行；桌面端（>720px）那条四列规则完全不受影响。 */
  @media (max-width:720px) {
    .exrow { grid-template-columns:1fr; }
    .exrow button.danger { justify-self:start; }
  }

  /* ============================================================
     ⑪ 用量趋势柱状图（纯 CSS，零依赖）
        ⚠️ 柱子的 height% 必须相对**固定高度的绘图区 .uplot** 算 ——
           标签留在绘图区外面，柱高比例才是真的（旧版把标签也放进同一容器里，
           结果 100% 和 72% 被 flex-shrink 压成"看着一样高"，用户截图点出来过）。
     ============================================================ */
  .ubars { display:flex; align-items:flex-end; gap:6px; margin:12px 0 4px; }
  .ubar { flex:1; display:flex; flex-direction:column; justify-content:flex-end; align-items:center; min-width:0; }
  /* 🔴 绘图区必须是**独立、固定高度**的容器，而且**只装柱子**（数字和日期两行标签在外面）。
     为什么必须这样（2026-10-08 栽过一次 + 2026-10-08 用户再次强调）：
       · 柱高是 height:X% —— 百分比是相对**父元素**算的。父元素里只要还有别的行（数字/日期），
         那些行占掉的高度也会被算进 100%，大值那几根就会被 flex 的默认 flex-shrink:1
         压回"剩余可用高度" ⇒ 出现"1729 和 1252 看着一样高"的假象。
       · overflow:hidden 是**保险丝**：万一哪天比例算出超过 100%（比如我手滑或数据异常），
         最多被裁掉一点点，**绝不会把卡片撑破、把下面的内容挤走**。
     ✅ 用户的硬要求（2026-10-08）：「顶不顶格无所谓，只要所有柱子按比例长度就可以了，
        要确保有新的最大值进入表格时不会被卡片固定高度挡住」——
        固定高度绘图区 + 百分比柱高 + overflow:hidden，这三条同时成立，就是他要的效果。
     🔴 2026-10-08 用户第二次纠正：「能不能别让他倒着来呀，正常不都是从下往上的吗」
        —— 他是对的，柱子确实"从上往下悬着"。根因：align-items:flex-end（靠底对齐）在
        「容器高度 > 柱子高度」时会让 flex 反向分配空间，百分比高度就成了"从顶往下的一段"，
        柱子顶部贴顶、下方留空 ⇒ 看起来倒着长。
        ⇒ 改成 align-items:flex-start（靠**顶**对齐）+ 柱子 align-self:flex-end（自己贴**底**）。
          这样柱子百分比严格按"从底往上"算：100% 从底长到顶，64% 从底长到 64% 处。
        ⚠️ 这两个对齐属性看着像写反了，其实是关键：外层定"起始边"、柱子定"自己贴哪边"。
        （theme-audit 里有一条断言专门盯着"柱底必须与绘图区底边齐平"，就是为了锁死这件事。）*/
  .uplot { width:100%; height:120px; display:flex; align-items:flex-start; overflow:hidden; }

  /* ============================================================
     ⑫ 🆕 2026-10-13 图库页
        🔴 规矩（项目既有约定，别破）：
          · **不许原生控件** —— 上传区是自绘的 .ildrop（虚线框，点/拖都行），
            底下那个 input[type=file] 只当执行者、用 hidden 藏起来；
          · 说明文字**只用 .hint 一个字号**，强调靠 b/亮色；
          · 预览图统一 96×96 方框裁剪（object-fit:cover），免得长图把网格撑歪。
     ============================================================ */
  .ildrop { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px;
            padding:24px; border:1px dashed var(--border-strong); border-radius:18px;
            background:var(--bg-elevated); cursor:pointer; text-align:center;
            transition:border-color .2s var(--ease), background .2s var(--ease); }
  .ildrop:hover { border-color:var(--accent); }
  .ildrop.dragging { border-color:var(--accent); background:var(--bg-hover); }
  .ildrop b { font-size:16px; font-weight:600; }
  .ildrop span { font-size:14px; color:var(--text-secondary); }
  .ilprog { display:flex; flex-direction:column; gap:6px; margin-top:12px; }
  .ilprog .row { display:flex; align-items:center; gap:8px; font-size:14px; color:var(--text-secondary); }
  .ilgrid { display:grid; grid-template-columns:repeat(auto-fill, minmax(220px, 1fr)); gap:12px; }
  .ilcard { display:flex; gap:12px; padding:12px; border:1px solid var(--border); border-radius:18px;
            background:var(--bg-elevated); }
  .ilcard img { width:96px; height:96px; border-radius:10px; object-fit:cover; flex:0 0 auto;
                background:var(--bg); }
  /* 🆕 2026-10-22 用户：「图库图片加载的时候搞个加载动画再放出来，一帧一帧出来太丑了」
     ⇒ 缩略图套一层 .thumb：加载时是**纯色骨架 + 呼吸动画**，图 decode 完再淡入（不逐帧露）。 */
  .ilcard .thumb { width:96px; height:96px; border-radius:10px; overflow:hidden; position:relative;
                   background:var(--skeleton); flex:0 0 auto; }
  .ilcard .thumb img { width:100%; height:100%; border-radius:0; object-fit:cover; opacity:0;
                       transition:opacity .28s var(--ease); }
  .ilcard .thumb.loaded img { opacity:1; }
  .ilcard .thumb:not(.loaded)::after { content:''; position:absolute; inset:0; background:var(--skeleton);
                                       animation:thumbPulse 1.15s ease-in-out infinite; }
  @keyframes thumbPulse { 0%,100% { opacity:.35; } 50% { opacity:.9; } }
  .ilmeta { display:flex; flex-direction:column; gap:6px; min-width:0; flex:1; }
  .ilmeta textarea { width:100%; box-sizing:border-box; resize:none; overflow:hidden; min-height:34px; padding:8px 10px; border-radius:10px; border:1px solid var(--border); background:var(--elevated); color:var(--text-primary); font:inherit; font-size:13px; line-height:1.5; }
  .ilmeta textarea:focus { outline:none; border-color:var(--accent); }
  .ilmeta .d { font-size:14px; line-height:1.6; word-break:break-word; }
  .ilmeta .s { font-size:13px; color:var(--text-tertiary); }
  .ilacts { display:flex; gap:8px; flex-wrap:wrap; margin-top:auto; }
  /* ⚠️ 2026-10-08 打样截图抓到的一个真 bug：这里原来是 .ubar i { display:block; width:100% }，
     而 .uplot 是 display:flex **带 align-items:flex-end** —— flex 容器里**主轴（宽度）方向**由子项的
     width 决定，可它是 flex item 时 width:100% 会先按"内容宽"解析，再被 flex-shrink 分掉，
     结果**每根柱子宽度都不一样**（截图上高柱窄、矮柱宽，很脏）。⇒ 显式 flex:1 1 0 + align-self:stretch。*/
  /* ⚠️ min-height:2px —— 柱高是**严格按比例**算的（calls/本批最大值），所以极矮的一天
     就该是极矮的一条（2px 也算"有"）。这里**不设 10px 那种下限补丁**：
     一旦给矮柱补足到 10px，比例就被人为拉平了，用户要的"全都按比例"就破了。
     🔴🔴 2026-10-08 关键修正（"柱子倒着长"的真根因）：
        这里**绝对不能写 align-self:stretch**。我原来写过，结果它把外层 .uplot 的
        align-items:flex-end **整个覆盖掉**了 —— 因为按 flex 规范，align-self:stretch 在
        「子项已经是确定尺寸（这里 height:64%）」时会退化成 flex-start（靠**顶**对齐）。
        表现就是柱子**贴着顶边悬下来**、底下留一大块空（用户：「能不能别让他倒着来呀」）。
        ⇒ 去掉 align-self，只留 align-self:flex-end（贴底），柱子才真正从下往上长。
        ⚠️ 那"柱子怎么占满一整格宽"呢？靠 flex:1 1 0 就够了 ——
           **它连高度一起定了**（flex-basis:0 只作用于主轴=宽度），所以 width 交给 flex 就行。*/
  .ubar i { display:block; flex:1 1 0; align-self:flex-end; min-height:2px; border-radius:5px 5px 0 0;
            background:var(--chart-bar);
            transition:height .35s var(--ease); }
  .ubar i.hot  { background:var(--chart-bar-hot); }
  .ubar i.over { background:var(--chart-bar-over); }
  .ubar span { font-size:11px; color:var(--text-tertiary); margin-top:6px; white-space:nowrap; }
  .ubar u { font-size:11px; color:var(--text-secondary); text-decoration:none; margin-bottom:4px;
            font-variant-numeric:tabular-nums; }
  .ubar.today i { box-shadow:inset 0 0 0 2px var(--accent); }

  /* ============================================================
     ⑫ 代码块 / 原始日志 / 提示条
     ============================================================ */
  pre { margin:0; padding:14px; background:var(--code-bg); color:var(--code-text);
        border:1px solid var(--border); border-radius:var(--r-in);
        overflow:auto; max-height:340px; font-size:13px; line-height:1.6; }
  body[data-page="raw"] pre#log { max-height:none; min-height:65vh; }
  #toast { position:fixed; left:50%; bottom:32px; transform:translateX(-50%);
           background:var(--bg-elevated); border:1px solid var(--border); color:var(--text);
           padding:12px 20px; border-radius:var(--r-pill); font-size:14px; font-weight:500;
           display:none; z-index:50; max-width:92vw; box-shadow:var(--shadow-pop);
           animation:toastIn .22s var(--ease) both; }
  @keyframes toastIn { from { opacity:0; transform:translate(-50%,10px); } to { opacity:1; transform:translate(-50%,0); } }

  /* 分页面显隐：**只对 main 里的区块生效**
     ⚠️ 千万别写成通配的 [data-page]{display:none} —— body 自身也带 data-page，会把整页藏掉 */
  main > [data-page] { display:none; }
  body[data-page="overview"] main > [data-page="overview"],
  body[data-page="chat"]     main > [data-page="chat"],
  body[data-page="settings"] main > [data-page="settings"],
  /* 🔴 2026-10-13 踩坑（用户截图：图库页一片空白）：这段是**白名单**，
     加一个新页签必须同时**在这里补一行** + 补 <section data-page="xxx"> + 补 logweb 的 ALLOWED，
     漏了任何一处就是"页签能点、内容全白"。三个地方缺一不可。 */
  body[data-page="imglib"]   main > [data-page="imglib"],
  body[data-page="memes"]    main > [data-page="memes"],
  body[data-page="raw"]      main > [data-page="raw"] { display:block; }

  /* 滚动条：两套主题各一份（深色下用亮色滑块，浅色下用暗色滑块） */
  *::-webkit-scrollbar { width:10px; height:10px; }
  *::-webkit-scrollbar-thumb { background:var(--scroll-thumb); border-radius:9px;
    border:2px solid transparent; background-clip:content-box; }
  *::-webkit-scrollbar-track { background:transparent; }

  @media (max-width:768px) {
    .bar { padding:12px 16px; }
    .tabbar { padding:0 16px 10px; }
    main { padding:24px 16px 72px; }
    main > section { margin-bottom:48px; }
    .grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
  }
  @media (max-width:480px) {
    .grid { grid-template-columns:1fr; }
    .frow label { min-width:0; width:100%; margin-bottom:6px; }
    .ctrls { width:100%; justify-content:flex-end; }
  }
  /* ♿ 尊重"减少动效" */
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation-duration:.001ms !important; transition-duration:.001ms !important; }
  }
  /* ---------- 页面内自绘弹窗（替代原生 prompt / confirm） ---------- */
  .uimask { position:fixed; inset:0; background:rgba(0,0,0,.45); display:flex; align-items:center; justify-content:center; z-index:9999; }
  .uicard { background:var(--bg); color:var(--text); border:1px solid var(--border); border-radius:14px; padding:20px 22px; min-width:300px; max-width:min(92vw,520px); box-shadow:0 18px 50px rgba(0,0,0,.35); }
  .uititle { font-size:13.5px; line-height:1.7; color:var(--text); }
  .uiinput { width:100%; box-sizing:border-box; margin-top:14px; padding:10px 12px; font-size:14px; border-radius:10px; border:1px solid var(--border); background:transparent; color:var(--text); outline:none; }
  .uiinput:focus { border-color:var(--accent); }
  .uirow { display:flex; gap:10px; justify-content:flex-end; margin-top:18px; }
  .uibtn { padding:8px 18px; font-size:13px; border-radius:10px; border:1px solid var(--border); background:transparent; color:var(--text-secondary); cursor:pointer; }
  .uibtn:hover { border-color:var(--accent); color:var(--accent); }
  .uibtn.primary { background:var(--accent); border-color:var(--accent); color:#fff; }
  .uibtn.primary:hover { color:#fff; opacity:.9; }

  /* ============================================================
     ★ 2026-10-21 三栏工作台（用户从三版预览里选的 C 方案）
     ① 左侧 56px 图标轨道 —— 原来顶部 tabbar 搬到这里；
     ② 概览页右侧 300px 常驻「实时事件」（数据来自 /api/state 的 j.log 尾部）；
     ③ 内容区收紧：卡片圆角 12、内边距 16、数字统一等宽；
        ⚠️ 只改皮与骨架，**不动任何 id / data-* / 事件挂钩**。
     ④ 窄屏（<1100px）自动隐藏右栏，轨道保留。
     🆕 2026-10-29 修正①：轨道原来**写死深色**（#18181A），浅色主题下就是一条黑杠，
        跟"仿 Codex 悬浮玻璃"的顶栏完全不是一套语言 ⇒ 改成**跟主题走**的令牌（--rail-*），
        浅色=半透明白玻璃 + 深色图标，深色=半透明白玻璃 + 亮色图标（用户截图点出来的）。
     ============================================================ */
  :root { --rail-w: 200px; }
  body { padding-left:var(--rail-w); }
  .rail {
    position:fixed; left:0; top:0; bottom:0; width:var(--rail-w); z-index:60;
    background:var(--rail-bg); display:flex; flex-direction:column; align-items:center;
    padding:12px 0 10px; gap:4px;
    -webkit-backdrop-filter:blur(18px) saturate(150%); backdrop-filter:blur(18px) saturate(150%);
    transition:background var(--dur) var(--ease);
  }
  .railLogo { width:32px; height:32px; border-radius:9px; background:var(--rail-ctl-bg); color:var(--rail-icon-hi);
              display:grid; place-items:center; margin-bottom:8px; }
  .railLogo svg { width:20px; height:20px; fill:none; stroke:currentColor; stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round; }
  .railTabs { display:flex; flex-direction:column; align-items:center; gap:2px; width:100%; }
  .railTabs a {
    width:40px; height:40px; border-radius:9px; display:grid; place-items:center;
    color:var(--rail-icon); text-decoration:none; border:1px solid transparent;
    transition:background var(--dur) var(--ease), color var(--dur) var(--ease);
  }
  /* 🆕 2026-10-22 用户：「最左侧单字太难阅读，改成svg图标」⇒ 统一 20px 线性图标，颜色跟 currentColor 走 */
  .railTabs a svg { width:20px; height:20px; display:block; fill:none; stroke:currentColor;
                    stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round; }
  .railTabs a:hover { background:var(--rail-hover); color:var(--rail-icon-hi); text-decoration:none; }
  .railTabs a.on { background:var(--rail-on-bg); color:var(--rail-on-fg); font-weight:600; }
  .railSpacer { flex:1 1 auto; }
  .railTheme { display:flex; flex-direction:column; align-items:center; gap:8px; }
  .railTheme .seg { display:flex; flex-direction:column; background:var(--rail-ctl-bg); border-radius:9px; padding:3px; gap:2px; }
  .railTheme .seg button {
    width:34px; min-height:0; border:0; background:transparent; color:var(--rail-ctl-fg); font-size:10px;
    padding:6px 0; border-radius:6px; cursor:pointer;
  }
  .railTheme .seg button[aria-pressed="true"] { background:var(--rail-on-bg); color:var(--rail-on-fg); font-weight:600; }
  .railTheme #sfxBtn { width:34px; height:30px; border:0; border-radius:8px; background:var(--rail-ctl-bg); color:var(--rail-ctl-fg); font-size:13px; cursor:pointer; }
  .railTheme #sfxBtn:hover { background:var(--rail-hover); }

  /* 顶栏瘦身：tabbar 已搬进轨道 */
  .bar { max-width:1180px; }
  .tabbar { display:none; }

  /* 内容区：工作台密度 */
  main { max-width:1180px; padding:24px 24px 72px; }
  main > section { margin-bottom:32px; }
  h2 { font-size:13px; letter-spacing:.02em; }
  .card { border-radius:12px; padding:16px; }
  .card b { font-family:ui-monospace,"SF Mono",Menlo,Consolas,monospace; font-size:22px; letter-spacing:-.02em; font-variant-numeric:tabular-nums; }
  .hint { font-size:12px; }
  #budget { grid-template-columns:repeat(auto-fit,minmax(180px,1fr)) !important; }

  #msgText { min-height:132px; }
  #msgList .msgitem { border-top:1px solid var(--divider); padding:12px 0; display:flex; gap:12px; align-items:flex-start; }
  #msgList .msgitem:first-child { border-top:0; }
  #msgList .msgbody { flex:1 1 auto; min-width:0; }
  #msgList .msgmeta { font-size:12px; color:var(--text-secondary); margin-bottom:4px; }
  #msgList .msgtext { font-size:13.5px; line-height:1.7; white-space:pre-wrap; word-break:break-word; }
  #msgList .msgtext.recalled { color:var(--text-tertiary); text-decoration:line-through; }
  /* 🆕 2026-10-22 梗库行 */
  .memerow { display:flex; gap:12px; align-items:center; padding:12px 0; border-top:1px solid var(--divider); }
  .memerow:first-child { border-top:0; }
  .memetxt { flex:1 1 auto; min-width:0; }
  .memetrigger { font-family:ui-monospace,"SF Mono",Menlo,Consolas,monospace; font-size:12.5px; background:var(--bg-subtle); border-radius:6px; padding:2px 7px; }
  .memereply { display:block; margin:6px 0 0; font-size:13.5px; color:var(--text-secondary); }
  .memewhen { font-size:12px; color:var(--text-secondary); margin-top:5px; }
  .memeacts { display:flex; gap:6px; flex:0 0 auto; }
  .memefixed { display:inline-block; font-size:10px; line-height:1.5; padding:0 6px; border-radius:5px; background:var(--accent); color:#fff; margin-right:6px; vertical-align:1px; }
  .memefixed.memecho { background:#1FA97A; }
  .memefixed.memauto { background:#E39A2D; }
  .memefixed.memmanual { background:#8B6CE0; }
  .memefixed.memwiki { background:#2D7FF9; }
  .memecount { font-size:11px; color:var(--text-tertiary); margin-left:8px; font-variant-numeric:tabular-nums; }
  /* 自绘复选框（禁原生样式） */
  .chk { display:inline-flex; align-items:center; gap:6px; font-size:13px; color:var(--text-secondary); cursor:pointer; user-select:none; white-space:nowrap; }
  .chk input { appearance:none; -webkit-appearance:none; width:18px; height:18px; margin:0; border:1px solid var(--border-strong); border-radius:5px; background:var(--bg-elevated); display:inline-grid; place-items:center; cursor:pointer; transition:background .15s var(--ease), border-color .15s var(--ease); }
  .chk input:checked { background:var(--accent); border-color:var(--accent); }
  .chk input:checked::after { content:''; width:4px; height:9px; border:solid #fff; border-width:0 2px 2px 0; transform:rotate(45deg) translate(-1px,-1px); }
  /* 🆕 2026-10-22 设置页重做：搜索框 + 分组卡片 + 开关 + 滑块 */
  /* 🆕 2026-10-24 设置页顶部：4 个分段（模型 / 额度 / 对话 / 人设），点一次只看那组，再点恢复全部 */
  .setseg { display:flex; flex-wrap:wrap; gap:8px; margin:0 0 14px; }
  /* ⚠️ 2026-10-29 顺手修：这里原来引用了 --line / --fg-2 两个**根本不存在的令牌**
     （令牌表里叫 --border / --text-secondary）⇒ 整条 border 声明在计算时失效，
     这四个分段按钮一直是"没描边、颜色继承"的裸样子。改成真令牌。 */
  .setseg button { padding:8px 14px; border-radius:999px; font-size:13px; background:var(--bg-overlay); border:1px solid var(--border); color:var(--text-secondary); cursor:pointer; }
  .setseg button.on { background:var(--accent); border-color:var(--accent); color:#fff; }
  .setsec { margin-top:26px; }
  /* 🆕 2026-10-22 用户：「纯白色太单调了…没说纯白配色」⇒ 分组成彩色小色块（**纯色，不用渐变**） */
  .setsec h3 { margin:0 0 10px; font-size:14px; font-weight:600; color:var(--text); display:flex; align-items:center; gap:8px; }
  .setsec.sec-model { --sec-c:#4C82F7; }
  .setsec.sec-money { --sec-c:#1FA97A; }
  .setsec.sec-dialog { --sec-c:#E39A2D; }
  .setsec.sec-persona { --sec-c:#8B6CE0; }
  /* 组标题前的小图标块（纯色浅底 + 同色系线稿，不用渐变） */
  .setsec .sic { width:26px; height:26px; border-radius:8px; display:grid; place-items:center; background:var(--sec-soft, var(--bg-subtle)); color:var(--sec-c, var(--accent)); }
  .setsec .sic svg { width:15px; height:15px; fill:none; stroke:currentColor; stroke-width:1.7; stroke-linecap:round; stroke-linejoin:round; }
  .setsec.sec-model { --sec-soft:#E8F0FE; }
  .setsec.sec-money { --sec-soft:#E3F5EC; }
  .setsec.sec-dialog { --sec-soft:#FBF0DD; }
  .setsec.sec-persona { --sec-soft:#EFE9FB; }
  /* 🆕 2026-10-22 用户：「颜色丰富一点，别全是白色」⇒ 每组卡片给一层**极淡同色底**（纯色，无渐变） */
  .setsec.sec-model .card2 { background:#F8FBFF; border-color:#DFE9FB; }
  .setsec.sec-money .card2 { background:#F7FCF9; border-color:#DCEFE5; }
  .setsec.sec-dialog .card2 { background:#FFFBF4; border-color:#F3E6CC; }
  .setsec.sec-persona .card2 { background:#FBF9FF; border-color:#E7DFF7; }
  [data-theme="dark"] .setsec.sec-model .card2 { background:#151B24; border-color:#22303F; }
  [data-theme="dark"] .setsec.sec-money .card2 { background:#131E19; border-color:#1F3229; }
  [data-theme="dark"] .setsec.sec-dialog .card2 { background:#1F1A12; border-color:#332A1A; }
  [data-theme="dark"] .setsec.sec-persona .card2 { background:#191624; border-color:#2A2340; }
  [data-theme="dark"] .setsec.sec-model { --sec-soft:#1E2A3D; }
  [data-theme="dark"] .setsec.sec-money { --sec-soft:#17352A; }
  [data-theme="dark"] .setsec.sec-dialog { --sec-soft:#3A2E17; }
  [data-theme="dark"] .setsec.sec-persona { --sec-soft:#2C2440; }
  .card2 { background:var(--bg-elevated); border:1px solid var(--border); border-radius:18px; padding:2px 20px; box-shadow:var(--shadow-card); }
  .setitem { display:flex; gap:24px; align-items:center; padding:18px 0; border-top:1px solid var(--divider); }
  .setitem:first-child { border-top:0; }
  .setitem .info { flex:1 1 auto; min-width:0; }
  .setitem .nm { font-size:15px; font-weight:600; color:var(--text); }
  .setitem .ds { font-size:12.5px; color:var(--text-secondary); margin-top:5px; line-height:1.7; }
  .setitem .ctl { flex:0 0 300px; display:flex; gap:8px; align-items:center; justify-content:flex-end; }
  .setitem .ctl select, .setitem .ctl input[type=number], .setitem .ctl input[type=password] { flex:1 1 auto; min-width:0; width:auto; }
  .setitem .ctl > .sm { flex:0 0 auto; white-space:nowrap; padding:8px 14px; }
  .setitem .ctl input[type=range] { flex:1 1 auto; accent-color:var(--accent); }
  .setitem.stack { display:block; }
  .setitem.stack .ctl { margin-top:12px; flex:none; }
  .sw { width:52px; height:32px; min-height:0; border-radius:999px; border:0; background:var(--border-strong); position:relative; cursor:pointer; transition:background .18s var(--ease); flex:0 0 auto; }
  .swwrap { display:inline-flex; align-items:center; gap:8px; }
  .swlab { font-size:12.5px; color:var(--text-secondary); min-width:1.5em; text-align:left; }
  .sw i { position:absolute; top:3px; left:3px; width:26px; height:26px; border-radius:50%; background:#fff; box-shadow:0 1px 3px rgba(0,0,0,.25); transition:transform .18s var(--ease); }
  .sw[aria-pressed="true"] { background:var(--accent); }
  .sw[aria-pressed="true"] i { transform:translateX(20px); }
  .rangerow { display:flex; align-items:center; gap:12px; width:100%; }
  .rangerow b { font-size:12.5px; color:var(--text-secondary); min-width:40px; text-align:right; font-variant-numeric:tabular-nums; }
  @media (max-width:760px) {
    .setitem { flex-direction:column; align-items:stretch; gap:10px; }
    /* ⚠️ 2026-10-22 用户手机截图：人设行被挤成一条窄柱（textarea 只剩 ~90px）
       ⇒ 窄屏下 stack 行的 ctl 必须整行铺满，别让它按 flex 的收缩宽度算 */
    .setitem .ctl { flex:none; width:100%; justify-content:flex-start; }
    .setitem.stack .ctl { display:block; width:100%; }
    .setitem.stack textarea { width:100%; min-height:220px; }
  }
  /* 🆕 2026-10-22 概览的额度卡也上色（纯色浅底，只做视觉分区，不改变任何数值样式） */
  #budget .card:nth-child(1) { background:#EDF3FE; border-color:#DCE8FB; }
  #budget .card:nth-child(2) { background:#F2EEFE; border-color:#E4DCFA; }
  #budget .card:nth-child(3) { background:#EAF7EF; border-color:#D6EDDF; }
  #budget .card:nth-child(4) { background:#FFF7E8; border-color:#F4E7C9; }
  #budget .card:nth-child(5) { background:#E9F6F8; border-color:#D2EAEE; }
  #budget .card:nth-child(6) { background:#F2F3F6; border-color:#E3E5EA; }
  [data-theme="dark"] #budget .card:nth-child(1) { background:#151E2C; border-color:#22303F; }
  [data-theme="dark"] #budget .card:nth-child(2) { background:#1B1729; border-color:#2C2440; }
  [data-theme="dark"] #budget .card:nth-child(3) { background:#13251B; border-color:#1F3229; }
  [data-theme="dark"] #budget .card:nth-child(4) { background:#241E11; border-color:#332A1A; }
  [data-theme="dark"] #budget .card:nth-child(5) { background:#122629; border-color:#1E3437; }
  [data-theme="dark"] #budget .card:nth-child(6) { background:#1D1D22; border-color:#2B2B31; }
  /* 🆕 2026-10-22 骨架屏（用户：「加载动画用骨架屏懂不懂？」）——纯色块呼吸，不用渐变 */
  /* 🔴 2026-10-31：.sk 从 **pulse 呼吸**改成**扫光**。
     依据 docs/sl交互+Astr动效skill.md：「呼吸感读作卡住了，扫光才读作正在加载」。
     现在 .sk 只剩图库/梗库/直发三块在用（主面板改走三段式骨架，见 skBegin）。
     ⚠️ 本文件是模板字符串：注释里**绝对不能出现反引号**（今天又踩了一次，被 require 时炸出来）。 */
  .sk { background:var(--skeleton); border-radius:10px; position:relative; overflow:hidden; }
  .sk::after { content:''; position:absolute; inset:0;
    background:linear-gradient(90deg, rgba(255,255,255,0) 25%, rgba(255,255,255,.16) 37%, rgba(255,255,255,0) 63%);
    background-size:400% 100%; animation:skShimmer 1.2s ease-in-out infinite; }
  [data-theme="light"] .sk::after {
    background:linear-gradient(90deg, rgba(0,0,0,0) 25%, rgba(0,0,0,.12) 37%, rgba(0,0,0,0) 63%);
    background-size:400% 100%; }
  @keyframes skPulse { 0%,100% { opacity:.45; } 50% { opacity:1; } }
  /* 🆕 2026-10-22 用户：「颜色就概况那几张小卡片改了，其他还是纯白色」⇒ 每页每个分区循环上淡色 */
  .tint-1 { --tint:#EAF2FF; --tint-line:#D3E2FA; }
  .tint-2 { --tint:#F1EBFF; --tint-line:#E0D5FA; }
  .tint-3 { --tint:#E7F7EE; --tint-line:#CFEEDD; }
  .tint-4 { --tint:#FFF3DD; --tint-line:#F5E2BE; }
  .tint-5 { --tint:#E6F5F9; --tint-line:#CBE8F0; }
  [data-theme="dark"] .tint-1 { --tint:#141C28; --tint-line:#1F2A38; }
  [data-theme="dark"] .tint-2 { --tint:#181425; --tint-line:#262038; }
  [data-theme="dark"] .tint-3 { --tint:#13211A; --tint-line:#1E2E25; }
  [data-theme="dark"] .tint-4 { --tint:#211B12; --tint-line:#302818; }
  [data-theme="dark"] .tint-5 { --tint:#122226; --tint-line:#1D2F33; }
  main > section[class*="tint-"] .card,
  main > section[class*="tint-"] .card { background:var(--tint); border-color:var(--tint-line); }
  /* ⚠️ 折叠面板（details）本身保持中性白：设置页里它内含已分色的卡片，
     整块再染一层会变成"青底套蓝卡"（第一版就翻车了） */
  main > details[class*="tint-"] { background:var(--bg-elevated); border-color:var(--border); }
  main > details[class*="tint-"] .card { background:var(--bg-elevated); border-color:var(--border); }
  /* 图库卡片也上色（按序号轮换） */
  .ilcard:nth-child(3n+1) { background:#EDF4FF; border-color:#D8E5F8; }
  .ilcard:nth-child(3n+2) { background:#F3EDFF; border-color:#E3D9F8; }
  .ilcard:nth-child(3n)   { background:#EAF8F0; border-color:#D5EFDF; }
  [data-theme="dark"] .ilcard:nth-child(3n+1) { background:#161D28; }
  [data-theme="dark"] .ilcard:nth-child(3n+2) { background:#1A1724; }
  [data-theme="dark"] .ilcard:nth-child(3n)   { background:#141F19; }
  @media (max-width:1099px) {
    body { padding-left:0; }
    .rail { position:sticky; top:0; width:100%; height:52px; flex-direction:row; align-items:center;
            padding:6px 10px; gap:2px; overflow-x:auto; }
    .railLogo { width:28px; height:28px; margin:0 8px 0 0; }
    .railTabs { flex-direction:row; width:auto; gap:2px; }
    .railTabs a { width:36px; height:36px; }
    .railSpacer { display:none; }
    /* ⚠️ 2026-10-22 手机截图：主题开关被拉成一条竖长白条（flex 拉伸把高度撑满了）
       ⇒ 固定高度 + 两端对齐，三个小按钮横排 */
    .railTheme { flex-direction:row; margin-left:auto; align-items:center; gap:6px; }
    .railTheme .seg { flex-direction:row; align-items:center; height:30px; padding:2px; gap:2px; }
    .railTheme .seg button { width:30px; height:26px; padding:0; font-size:10px; line-height:1; }
    .railTheme #sfxBtn { width:30px; height:30px; }
  }
  /* ============================================================
     ★ 2026-10-29 「仿 Codex · 悬浮玻璃工作台」
     背景：用户 2026-10-29 说「我觉得控制台ui还是不怎么样，做个仿codex界面ui吧，可以搞点悬浮卡片和磨砂效果」，
           我从三版样张（_ops/ui-preview/codex-variants.html）里他选中了 B · 悬浮工作台。
     做法（**只换皮，不动任何 id / data-* / 事件挂钩 / JS**）：
       ① 底改近黑 + 一层**中性白**环境光（不是蓝色光晕）—— 磨砂玻璃"背后得有东西"才看得出磨砂；
       ② 左轨道与顶栏**脱离屏幕边缘**，变成两条悬浮玻璃条；
       ③ 卡片/折叠块/预设卡统一 = 半透明白 + backdrop blur + 1px 内高光，hover 抬起 2px；
       ④ 深色下把原来六张彩色底的统计卡压回中性玻璃（彩色只在浅色留），标题去掉装饰竖条。
     ⚠️ 浅色主题保持"实色白卡"（磨砂只做深色）—— 浅色下磨砂会糊成一片，而且他之前要的"彩色分区"在浅色。
     ============================================================ */
  :root { --pad-rail:76px; }

  /* ① 环境光：**故意不画**。
     ⚠️ 2026-10-29：第一版我用两团 radial-gradient 做"背后有光"的层次，被 assert-deliverable 拦下
     （「渐变共 4 处，只允许下拉箭头那 2 处形状渐变」）—— 用户的规矩是**全站禁渐变**（禁的是 AI 那种
     蓝紫光晕），这条不该为"好看"破例。⇒ 改成纯靠半透明 + backdrop blur + 1px 内高光做玻璃感：
     磨砂在**顶栏压住滚动内容**、卡片相互叠压时反而是真的（有东西可模糊），不需要假光。 */

  /* ② 左轨道：脱离边缘的悬浮玻璃条（桌面）/ 悬浮横条（窄屏） */
  @media (min-width:1100px) {
    body { padding-left:var(--pad-rail); }
    .rail { top:10px; bottom:10px; left:10px; width:var(--rail-w); height:auto; border-radius:16px;
            background:var(--rail-bg); border:1px solid var(--border);
            -webkit-backdrop-filter:blur(18px) saturate(140%); backdrop-filter:blur(18px) saturate(140%);
            box-shadow:inset 0 1px 0 rgba(255,255,255,.07), 0 22px 46px -26px rgba(0,0,0,.95); }
  }
  @media (max-width:1099px) {
    .rail { margin:8px 8px 0; border-radius:14px; background:var(--rail-bg); border:1px solid var(--border);
            -webkit-backdrop-filter:blur(18px) saturate(140%); backdrop-filter:blur(18px) saturate(140%);
            box-shadow:0 16px 34px -24px rgba(0,0,0,.95); }
  }

  /* ③ 顶栏：也变成一条悬浮玻璃条（原来是贴边 + 只留底边线） */
  header.appbar { top:10px; margin:10px auto 0; max-width:1180px; width:calc(100% - 32px);
    border:1px solid var(--border); border-radius:16px; background:var(--bg-overlay);
    -webkit-backdrop-filter:blur(22px) saturate(160%); backdrop-filter:blur(22px) saturate(160%);
    box-shadow:inset 0 1px 0 rgba(255,255,255,.07), 0 20px 44px -30px rgba(0,0,0,.95); }
  header.appbar .bar { max-width:none; padding:10px 16px; }

  /* ④ 面板：磨砂玻璃 + hover 抬起（浅色下 blur 不动、保持实色白卡） */
  .card, details, .card2, .pcard2, .ilcard, .gcard {
    background:var(--bg-elevated); border:1px solid var(--border);
    border-radius:var(--r-card); box-shadow:var(--shadow-card);
    transition:transform .2s var(--ease), box-shadow var(--dur) var(--ease),
               border-color var(--dur) var(--ease), background var(--dur) var(--ease);
  }
  [data-theme="dark"] .card, [data-theme="dark"] details, [data-theme="dark"] .card2,
  [data-theme="dark"] .pcard2, [data-theme="dark"] .ilcard, [data-theme="dark"] .gcard {
    -webkit-backdrop-filter:blur(22px) saturate(150%); backdrop-filter:blur(22px) saturate(150%);
  }
  @media (hover:hover) {
    .card:hover, .card2:hover, .pcard2:hover, .ilcard:hover {
      transform:translateY(-2px); border-color:var(--border-strong); box-shadow:var(--shadow-pop); }
  }

  /* ⑤ 深色下把彩色底的卡片压回中性玻璃（浅色仍保留彩色分区）
     🔴 2026-10-29 修（截图抓到的）：第一版只写「[data-theme="dark"] #budget .card」，
     结果**打不过**原来那 6 条「… .card:nth-child(1/N)」（它们的特异性更高）
     ⇒ 深色下统计卡仍然是"深蓝/深紫/深绿/深金"六块彩色，跟仿 Codex 的中性玻璃完全不是一套。
     ⇒ 用「:nth-child(n)」把特异性抬到同档，靠"本段在文件末尾"取胜，不用 !important。
     ⚠️ 注释里**绝不能出现裸反引号** —— 本文件是模板字符串，会直接截断（今天又被咬了一次）。 */
  [data-theme="dark"] #budget .card:nth-child(n),
  [data-theme="dark"] .ilcard:nth-child(n),
  [data-theme="dark"] .setsec .card2:nth-child(n),
  [data-theme="dark"] main > section[class*="tint-"] .card { background:var(--bg-elevated); border-color:var(--border); }

  /* ⑥ 标题 / 数字 / 按钮的"工具感"收口 */
  h2 { font-size:13px; font-weight:600; letter-spacing:-.005em; color:var(--text); }
  h2::before { display:none; }
  .grid > .card > b { font-size:30px; letter-spacing:-.03em; }
  button { border-radius:10px; }
  .seg button.on { border-radius:8px; }
  main { padding-top:18px; }
  main > section { margin-bottom:26px; }

  @media (max-width:760px) {
    [data-theme="dark"] .card, [data-theme="dark"] details,
    [data-theme="dark"] .card2, [data-theme="dark"] .ilcard { -webkit-backdrop-filter:blur(14px); backdrop-filter:blur(14px); }
  }

  /* ============================================================
     ★ 2026-10-31 三段式加载骨架（照 SnowLuma 的 useSkeletonSwap 抄的）
     参数：delay 120ms（不到 120ms 什么都不显示）· minVisible 380ms（骨架一旦出现至少留这么久）
           · crossfade 240ms（骨架→内容，禁止瞬切）· 容器预留高度（不许跳版）。
     为什么值得做：本地/缓存命中的接口通常 <100ms，先出骨架会"闪一下"，比没有 loading 更难受；
     而慢的时候骨架只活一帧同样难受 ⇒ 这三段必须同时成立。
     ⚠️ 只用 CSS 与 DOM 包裹，不改任何取数逻辑：宿主的 innerHTML 照旧写，包裹层在它外面。
     ============================================================ */
  :root { --sk-delay:120ms; --sk-min:380ms; --sk-fade:240ms; }
  .skbox { position:relative; }
  /* 骨架遮罩：盖在宿主上方（宿主自身淡出），两层各自淡入淡出 = 交叉溶解 */
  .skover { position:absolute; inset:0; z-index:2; pointer-events:none;
    opacity:0; transition:opacity var(--sk-fade) ease; }
  .sk-host { transition:opacity var(--sk-fade) ease; }
  .skbox.sk-wait > .sk-host { opacity:0; }
  /* 骨架条：窄光带 25%~63% + bg-size 400% + 1.2s ease-in-out（不是 pulse 呼吸） */
  .skline { display:block; height:12px; border-radius:5px; position:relative; overflow:hidden;
    background:rgba(255,255,255,.07); margin:0 0 9px; }
  [data-theme="light"] .skline { background:rgba(0,0,0,.07); }
  .skline::after { content:''; position:absolute; inset:0;
    background:linear-gradient(90deg, rgba(255,255,255,.06) 25%, rgba(255,255,255,.17) 37%, rgba(255,255,255,.06) 63%);
    background-size:400% 100%; animation:skShimmer 1.2s ease-in-out infinite; }
  [data-theme="light"] .skline::after {
    background:linear-gradient(90deg, rgba(0,0,0,.05) 25%, rgba(0,0,0,.13) 37%, rgba(0,0,0,.05) 63%);
    background-size:400% 100%; }
  @keyframes skShimmer { from { background-position:100% 0 } to { background-position:0 0 } }
  .skline.skhead { height:26px; width:48%; border-radius:7px; margin-bottom:14px; }
  /* 额度区骨架：和真内容一样是"一行卡片"（高度/间距照抄），加载前后不跳版 */
  .skrow { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:12px; }
  .skline.skcard { height:95px; width:auto; margin:0; border-radius:12px; }
  @media (max-width:900px) { .skrow { grid-template-columns:repeat(3,minmax(0,1fr)); } }
  @media (max-width:620px) { .skrow { grid-template-columns:repeat(2,minmax(0,1fr)); } }
  /* 尊重系统"减少动效" */
  @media (prefers-reduced-motion: reduce) {
    .skline::after { animation:none; }
    .skover, .sk-host { transition:none; }
  }
  /* ============================================================
     ★ 2026-10-31 交互动效第 1 类（依据 docs/sl交互+Astr动效skill.md 的实测参数）
     hover 只变色不改几何 · press 只缩 4% · focus 只画 1.5px 内环（动 outline 会挤动邻居）·
     弹窗进慢退快 · 列表项进入 200ms 位移≤6px · 长任务 2px 进度条 · 思考中文字扫光。
     ⚠️ 全部只动颜色/透明度/transform，不改任何布局尺寸 ⇒ 不会引起页面抖动。
     ============================================================ */
  :root { --d-fast:.12s; --d-hover:.15s; --d-overlay:.2s; --d-slow:.3s;
          --e-out:ease-out; --e-spring:cubic-bezier(.16,1,.3,1); }

  /* ① hover 150ms 只改颜色 / ② press 缩 4% / ③ focus 内环 1.5px */
  button, .railTabs a, .tabbar a, summary, .uibtn, .ilcard, #msgList .msgitem {
    transition: background-color var(--d-hover) cubic-bezier(.4,0,.2,1),
                border-color var(--d-hover) cubic-bezier(.4,0,.2,1),
                color var(--d-hover) cubic-bezier(.4,0,.2,1),
                box-shadow var(--d-hover), transform var(--d-hover) var(--e-out);
  }
  button:active, .uibtn:active { transform: scale(.96) translateY(1px); }
  button:focus-visible, .railTabs a:focus-visible, .tabbar a:focus-visible,
  .uibtn:focus-visible { outline:none; box-shadow: inset 0 0 0 1.5px var(--accent); }

  /* ④ 弹窗：进 150ms spring / 退 120ms ease（退永远比进快 20~40%） */
  .uimask { opacity:0; transition: opacity var(--d-hover) ease; }
  .uimask.in { opacity:1; }
  .uimask.out { opacity:0; transition-duration: var(--d-fast); }
  .uicard { transform: translateY(8px) scale(.97); opacity:0; }
  .uimask.in .uicard { transform:none; opacity:1;
    transition: transform var(--d-hover) var(--e-spring), opacity var(--d-hover) var(--e-spring); }
  .uimask.out .uicard { transform: translateY(4px) scale(.99);
    transition: transform var(--d-fast) ease, opacity var(--d-fast) ease; }

  /* ⑤ 思考中：光带扫过文字本身（1.6s linear），零额外元素 */
  .thinking { display:inline-block; font-size:13px; color:transparent;
    background-image:linear-gradient(110deg, rgba(239,239,242,.35) 0%, rgba(239,239,242,1) 50%, rgba(239,239,242,.35) 100%);
    background-size:200% 100%; -webkit-background-clip:text; background-clip:text;
    animation:thinkSweep 1.6s linear infinite; }
  [data-theme="light"] .thinking {
    background-image:linear-gradient(110deg, rgba(29,29,31,.35) 0%, rgba(29,29,31,1) 50%, rgba(29,29,31,.35) 100%); }
  @keyframes thinkSweep { 0% { background-position:100% 0 } 60%,100% { background-position:0 0 } }

  /* ⑥ 长任务：2px 进度条（不可预估 = 2% 宽度循环；可预估 = width 过渡） */
  .bar2 { height:2px; background:rgba(255,255,255,.09); border-radius:2px; overflow:hidden; margin-top:10px; }
  [data-theme="light"] .bar2 { background:rgba(0,0,0,.09); }
  .bar2 i { display:block; height:100%; width:2%; background:var(--accent); border-radius:2px;
            animation:bar2go 4s linear infinite; }
  .bar2.det i { width:0; animation:none; transition:width .1s linear; }
  @keyframes bar2go { 0% { transform:translateX(-100%) } 100% { transform:translateX(5100%) } }

  /* ⑦ 内容替换 / 列表项进入：240ms 淡入，位移 ≤6px */
  .sbreply, #msgList .msgitem:nth-child(-n+3) { animation:fadeUp .24s var(--e-spring) both; }
  @keyframes fadeUp { from { opacity:0; transform:translateY(6px) } to { opacity:1; transform:none } }
  @media (prefers-reduced-motion: reduce) {
    .thinking, .bar2 i { animation:none; }
    .uimask, .uicard, .sbreply, #msgList .msgitem { transition:none; animation:none; }
  }

  /* ============================================================
     ★★ 2026-11-28 「C · 冷色编辑版式」（用户从三款样张里选 C，原话：
        「选c，但是c整体颜色太黄，颜色靠近ab那种」）
     做法：**不重写原样式，只在文件末尾加一层覆写** —— 原取数逻辑、所有 id、
           data-* 与事件挂钩一律不动（换皮不动逻辑的风险控制）。
       ① 左侧 56px 图标轨道 → 240px 文字侧栏（品牌 + 分组 + 七页 + 主题在底部）；
       ② 顶栏从"悬浮玻璃条" → 页面标题条（当前页名 + 一句副标题 + 右侧状态胶囊）；
       ③ 卡片 10px 圆角 + 1px 描边 + **无投影**，hover 不再上浮（靠发丝线与留白分层）；
       ④ 概览额度区：3 列、无卡片边界、只留上发丝线、大数字细字重（编辑排版感）；
       ⑤ 颜色：系统蓝（--accent #0071E3 / 深 #0A84FF）+ 冷灰，不再是陶土暖黄；
          深色底改 #0D0F13（灰黑，b-r=6，不往深蓝走）。
      ⚠️ 本文件是模板字符串：注释与内容里**不许出现裸反引号**。
     ============================================================ */
  :root {
    --accent-soft: rgba(0,113,227,.09);
    --hair: rgba(17,24,39,.06);
    --sb-w: 240px;
  }
  [data-theme="dark"] {
    --bg: #0D0F13;
    --accent-soft: rgba(10,132,255,.15);
    --hair: rgba(255,255,255,.08);
  }

  /* ① 侧栏（桌面 ≥900px：240px 文字导航） */
  .railBrand { display:none; }
  .railSeg { display:none; }
  .railFoot { display:none; }
  @media (min-width:900px) {
    body { padding-left:var(--sb-w); }
    .rail {
      position:fixed; left:0; top:0; bottom:0; width:var(--sb-w); height:100vh;
      margin:0; border:0; border-right:1px solid var(--border); border-radius:0;
      background:var(--bg-elevated); box-shadow:none;
      -webkit-backdrop-filter:none; backdrop-filter:none;
      display:flex; flex-direction:column; align-items:stretch;
      padding:18px 12px 14px; gap:2px; z-index:60;
      transition:background var(--dur) var(--ease), border-color var(--dur) var(--ease);
    }
    .railLogo { display:none; }
    .railBrand { display:flex; align-items:center; gap:10px; padding:0 8px 16px; }
    .railBrand .rbLogo {
      width:32px; height:32px; flex:0 0 32px; display:grid; place-items:center;
      border-radius:9px; background:var(--accent-soft); color:var(--accent); font-size:16px;
    }
    .railBrand b { display:block; font-size:15px; font-weight:600; letter-spacing:-.01em; color:var(--text); }
    .railBrand span { display:block; font-size:12px; color:var(--text-secondary); }
    .railTabs { align-items:stretch; gap:2px; width:100%; }
    .railSeg {
      display:block; margin:0; padding:14px 10px 6px; font-size:12px; font-weight:600;
      color:var(--text-tertiary); letter-spacing:.04em;
    }
    .railTabs a {
      width:auto; height:34px; padding:0 10px; border-radius:8px; border:0;
      display:flex; align-items:center; justify-content:flex-start; gap:10px;
      font-size:14px; color:var(--text-secondary); position:relative;
      transition:background-color .15s cubic-bezier(.4,0,.2,1), color .15s cubic-bezier(.4,0,.2,1);
    }
    .railTabs a svg { width:18px; height:18px; flex:0 0 18px; }
    .railTabs a .rlbl { display:block; white-space:nowrap; }
    .railTabs a:hover { background:var(--bg-hover); color:var(--text); text-decoration:none; }
    .railTabs a.on { background:var(--accent-soft); color:var(--accent); font-weight:600; }
    .railTabs a.on::before {
      content:''; position:absolute; left:-12px; top:6px; bottom:6px; width:2px;
      border-radius:2px; background:var(--accent);
    }
    .railSpacer { flex:1 1 auto; }
    .railTheme { display:grid; grid-template-columns:minmax(0,1fr) 34px; align-items:center;
                 gap:8px; padding-top:8px; border-top:1px solid var(--hair); }
    .railTheme .seg { width:100%; min-width:0; flex-direction:row; background:var(--bg-subtle);
                      border-radius:999px; padding:2px; gap:2px; border:1px solid var(--border); }
    .railTheme .seg button { flex:1 1 0; width:auto; padding:5px 2px; border-radius:999px;
                             min-height:0; font-size:12px; white-space:nowrap; }
    .railTheme #sfxBtn { width:34px; height:30px; border:1px solid var(--border);
                         border-radius:8px; background:transparent; color:var(--text-secondary); }
    .railTheme #sfxBtn:hover { background:var(--bg-hover); color:var(--text); }
    .railFoot { display:block; grid-column:1 / -1; margin:0; padding:0 4px; font-size:12px; color:var(--text-tertiary); }
  }
  /* 窄屏（<900px）：侧栏收回成顶部横条，只留图标（原逻辑保留） */
  @media (max-width:899px) {
    body { padding-left:0; }
    .rail {
      position:sticky; top:0; width:100%; height:auto; margin:0; padding:8px 10px;
      flex-direction:row; align-items:center; gap:6px;
      border:0; border-bottom:1px solid var(--border); border-radius:0;
      background:var(--bg-elevated); box-shadow:none; z-index:60;
    }
    .railBrand { display:none; }
    .railLogo { display:grid; margin:0 6px 0 0; }
    .railTabs { flex-direction:row; width:auto; gap:2px; overflow:auto; }
    .railTabs a { width:36px; height:36px; padding:0; justify-content:center; border-radius:9px; }
    .railTabs a .rlbl { display:none; }
    .railTabs a.on::before { display:none; }
    .railSeg { display:none; }
    .railSpacer { display:none; }
    .railTheme { flex-direction:row; margin-left:auto; align-items:center; gap:6px; border-top:0; padding-top:0; }
    .railTheme .seg { flex-direction:row; }
    .railTheme .seg button { width:30px; flex:0 0 30px; font-size:10px; }
    .railTheme #sfxBtn { width:30px; height:30px; }
    .railFoot { display:none; }
  }

  /* ② 顶栏：页面标题条 */
  header.appbar {
    position:sticky; top:0; z-index:30;
    margin:0; padding:0; width:auto; max-width:none;
    border:0; border-bottom:1px solid var(--hair); border-radius:0;
    background:var(--bg); box-shadow:none;
    -webkit-backdrop-filter:none; backdrop-filter:none;
  }
  header.appbar .bar { max-width:none; padding:18px 30px 15px; align-items:flex-end; gap:14px; flex-wrap:wrap; }
  .pagehead { display:flex; flex-direction:column; gap:4px; min-width:0; }
  .pagehead h1 { font-size:26px; font-weight:600; letter-spacing:-.02em; line-height:1.2; color:var(--text); }
  .pagehead p { margin:0; font-size:13px; color:var(--text-secondary); }
  .brand { display:none; }
  header.appbar .pills { margin-left:auto; }
  .pills { gap:8px; }

  /* ③ 内容区 */
  main { max-width:1280px; padding:26px 30px 80px; }
  main > section { margin-bottom:22px; }
  main > details { margin-bottom:18px; }
  @media (max-width:899px) { header.appbar .bar { padding:14px 16px 12px; } main { padding:18px 14px 64px; } }

  /* ④ 卡片：14px 圆角 + 1px 描边 + 无投影；hover 不上浮
     ⚠️ 圆角取 14 而不是样张的 10：theme-audit 有一条「卡片圆角 >=14px」的硬检查（框要够大），
        10 会直接判红；14 与 10 的观感差别很小，就不为它破闸门。 */
  .card, details, .card2, .pcard2, .ilcard, .gcard, .pcard {
    background:var(--bg-elevated); border:1px solid var(--border);
    border-radius:14px; box-shadow:none;
  }
  .card:hover, .card2:hover, .pcard2:hover, .ilcard:hover {
    transform:none; box-shadow:none; border-color:var(--border);
  }
  .card { padding:18px; }

  /* ⑤ 概览额度区：3 列，无卡片边界，只留上发丝线 */
  #budget { grid-template-columns:repeat(3,minmax(0,1fr)) !important; gap:0 24px; }
  #budget > .card {
    background:transparent; border:0; border-top:1px solid var(--border);
    border-radius:14px; padding:16px 0 0; box-shadow:none;
  }
  #budget > .card > b {
    display:block; font-family:inherit; font-size:32px; font-weight:500;
    letter-spacing:-.02em; line-height:1.15; color:var(--text);
    font-variant-numeric:tabular-nums;
  }
  #budget > .card > span { display:block; margin-top:6px; font-size:13px; color:var(--text-secondary); line-height:1.45; }
  @media (max-width:620px) {
    #budget { grid-template-columns:repeat(2,minmax(0,1fr)) !important; gap:0 16px; }
    #budget > .card > b { font-size:26px; }
  }

  /* ⑥ 标题：去竖条，靠字重分层 */
  h2 { font-size:15px; font-weight:600; letter-spacing:-.01em; }
  h2::before { display:none; }

  /* ⑦ 控件圆角：按钮 8 / 输入 10 / 分段胶囊 */
  button { border-radius:8px; }
  input[type=text], input[type=number], input[type=password], input[type=search],
  input:not([type]), textarea, select { border-radius:10px; }
  .seg, .seg button, .seg button.on, .setseg button { border-radius:999px; }

  /* ⑧ 概览页新增两块 */
  .ovrow { display:grid; grid-template-columns:1.6fr 1fr; gap:22px; align-items:start; }
  @media (max-width:900px) { .ovrow { grid-template-columns:1fr; gap:14px; } }
  .evlist { display:flex; flex-direction:column; }
  .evline {
    display:grid; grid-template-columns:52px minmax(0,1fr); gap:12px; align-items:baseline;
    padding:9px 0; border-bottom:1px solid var(--hair); font-size:14px;
  }
  .evline:last-child { border-bottom:0; }
  .evline .tm { font-size:12px; color:var(--text-tertiary); font-variant-numeric:tabular-nums; }
  .evline .tx { color:var(--text); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .evline .tx i { font-style:normal; color:var(--text-secondary); }
  .rtrow {
    display:flex; align-items:baseline; justify-content:space-between; gap:12px;
    padding:10px 0; border-bottom:1px solid var(--hair); font-size:14px;
  }
  .rtrow:last-child { border-bottom:0; }
  .rtrow span { color:var(--text-secondary); font-size:13px; }
  .rtrow b { font-size:14px; font-weight:600; font-variant-numeric:tabular-nums; }
  .rtrow b.bad { color:var(--danger); }
  .rtrow b.warnv { color:var(--warning); }

  /* ⑨ 2026-11-28 首轮渲染抓到的三处问题（都靠"同档特异性 + 顺序在后"修，不用 !important）：
     ① 旧版"彩色分区"用的是 #budget .card:nth-child(N) 与 section[class*=tint-] .card，
        特异性比 #budget > .card 高 ⇒ 我给的透明底被打败，六张额度卡仍是紫/绿/黄底；
        深色下还有 [data-theme="dark"] 那一版，所以要连深色一起写；
     ② .card b（22px 等宽字）把说明文字里的强调词也撑成了大字块（趋势卡说明很显眼）；
     ③ 顶栏状态胶囊的 margin-left:auto 没把它推到右端。 */
  #budget .card:nth-child(n) {
    background:transparent; border:0; border-top:1px solid var(--border);
    border-radius:14px; padding:16px 0 0; box-shadow:none;
  }
  [data-theme="dark"] #budget .card:nth-child(n) {
    background:transparent; border:0; border-top:1px solid var(--border);
  }
  main > section[class*="tint-"] .card,
  main > details[class*="tint-"] .card {
    background:var(--bg-elevated); border-color:var(--border); box-shadow:none;
  }
  [data-theme="dark"] main > section[class*="tint-"] .card,
  [data-theme="dark"] main > details[class*="tint-"] .card {
    background:var(--bg-elevated); border-color:var(--border);
  }
  .card .hint b, .card .hint strong, .hint b, .hint strong {
    font-size:inherit; font-family:inherit; font-weight:600; letter-spacing:normal;
  }
  /* 对话卡片的表头原来是 --bg-subtle（旧版偏蓝的灰），C 版式下改成中性：透明 + 发丝线 */
  .gcard > summary, .gedit { background:transparent; }
  .gcard[open] > summary { border-bottom-color:var(--hair); }
  header.appbar .bar {
    display:flex; flex-wrap:nowrap; justify-content:space-between; align-items:center; width:100%;
  }
  header.appbar .bar > .spacer { display:none; }
  @media (max-width:899px) { header.appbar .bar { flex-wrap:wrap; align-items:flex-start; } }

  /* ===== 2026-11-28 移动端（390×844 / 768×1024 实测后补的窄屏适配） =====
     ⚠️ 手机看的就是这份页面，只是窄屏走不同分支；这三处是实测发现的问题：
       ① 顶部导航横条塞了 7 个图标 + 3 段主题 + 音效，挤成一团；
       ② 14 天趋势图在 390 宽下，柱顶的调用数字叠成了一串乱码；
       ③ 图库卡片的「用这张 / 弃用 / 删除」三个按钮挤成两行。 */
  @media (max-width:899px) {
    .rail { padding:6px 8px; gap:4px; }
    .railLogo { width:26px; height:26px; }
    .railLogo svg { width:17px; height:17px; }
    .railTabs { gap:1px; }
    .railTabs a { width:32px; height:32px; border-radius:8px; }
    .railTabs a svg { width:17px; height:17px; }
    .railTheme .seg button { width:26px; flex:0 0 26px; font-size:10px; }
    .railTheme #sfxBtn { display:none; }

    /* ⚠️ 选择器要用真实的图表结构：.ubars > .ubar > u(数字) + .uplot > i(柱) + span(日期) */
    .ubars { gap:4px; }
    .ubar u { display:none; }
    .ubar span { font-size:10px; }
    /* 三个按钮在 2 列小卡里排不进一行 ⇒ 主操作（用这张）独占一行，弃用/删除 各占一半 */
    .ilacts { display:flex; flex-wrap:wrap; gap:4px; }
    .ilacts button { flex:1 1 46%; padding:0 4px; font-size:11px; min-height:30px; }
    .ilacts button.primary { flex:1 1 100%; }

    header.appbar .bar { padding:14px 14px 12px; }
    .pagehead h1 { font-size:22px; }
    .pagehead p { font-size:12px; }
    .pills { gap:6px; }
    .pill { height:24px; padding:0 8px; }
  }
  @media (max-width:640px) {
    /* 极窄屏：顶部横条上那条鲸鱼图标先让位，给导航多腾 32px */
    .railLogo { display:none; }
  }
  @media (max-width:560px) {
    /* 极窄屏：日期标签也放不下，只留柱子（标题行已经写了"这 14 天：N 次调用"） */
    .ubar span { display:none; }
    .ubars { margin:8px 0 2px; }
  }

  /* ⑩ 2026-11-28 六页版式（对话 / 设置 / 图库 / 梗库 / 直发 / 日志）
     目标：统一到 C 版式的「发丝线分隔 + 中性白卡 + 松一点的行高」。
     🔴 仍然**只覆写样式**：JS 生成的结构、id、data-* 与事件一个都不动。 */

  /* —— 对话页 —— */
  #convos .gcard { margin-bottom:18px; }
  .gcard > summary { padding:14px 18px; }
  .gtitle { font-size:15px; }
  .gedit { padding:10px 18px; gap:8px; align-items:center; }
  .gedit input { height:34px; padding:8px 10px; font-size:13px; }
  .gcode { padding:6px 18px 0; font-size:12px; color:var(--text-tertiary); }
  .msgs { padding:4px 18px 10px; }
  .msg { padding:13px 0; border-bottom:1px solid var(--hair); }
  .mtop { gap:10px; }
  .mtop .who { font-size:14px; font-weight:600; color:var(--text); }
  .mtop .tm { margin-left:auto; font-size:12px; color:var(--text-tertiary); font-variant-numeric:tabular-nums; }
  .msg .txt { margin-top:4px; font-size:14.5px; line-height:1.65; }
  .dec { margin-top:6px; font-size:12.5px; color:var(--text-secondary); }
  .msg .note { margin-top:4px; font-size:12px; color:var(--text-tertiary); }
  .ans { margin-top:8px; padding:10px 12px; border-radius:8px; border-left:2px solid var(--accent);
         background:var(--bubble-bot); font-size:14px; line-height:1.6; }
  @media (hover:hover) { .msg:hover { background:var(--bg-hover); } }

  /* —— 设置页（2026-11-28 去掉多层折叠）—— */
  /* 四个分组 tab 常驻；组之间靠 h3 + 上发丝线分开，不再套 card2 那层彩色框 */
  .setsec { margin-top:0; }
  .setsec + .setsec { margin-top:26px; padding-top:22px; border-top:1px solid var(--hair); }
  .setsec h3 { margin:0 0 4px; }
  .setlist { display:flex; flex-direction:column; }
  .setitem:last-child { border-bottom:0; }
  #settings .setseg { margin:0 0 6px; }

  /* 2026-11-28 第二轮：左侧目录（sticky）+ 右侧全部平铺；窄屏目录变顶部胶囊 */
  .setwrap { display:grid; grid-template-columns:196px minmax(0,1fr); gap:28px; align-items:start; }
  .setnav { position:sticky; top:84px; display:flex; flex-direction:column; gap:8px; }
  .setnav input[type=search] { height:34px; padding:0 10px; font-size:13px; }
  .setnavlist { display:flex; flex-direction:column; gap:2px; }
  .setnavlist a { display:block; padding:6px 10px; border-radius:8px; font-size:13px;
                  color:var(--text-secondary); text-decoration:none;
                  transition:background-color .15s cubic-bezier(.4,0,.2,1), color .15s cubic-bezier(.4,0,.2,1); }
  .setnavlist a:hover { background:var(--bg-hover); color:var(--text); }
  .setnavlist a.on { background:var(--accent-soft); color:var(--accent); font-weight:600; }
  .setnavhint { margin:0; padding-left:10px; font-size:12px; color:var(--text-tertiary); }
  .setempty { color:var(--danger); }
  /* 搜索中：卡内那些"全局说明"不再跟着显示（它们不属于任何一个参数项） */
  #settings.set-filtering > p.hint { display:none; }
  #settings.set-filtering::after { content:''; display:block; }
  .setbody { display:flex; flex-direction:column; gap:22px; min-width:0; }
  .setbody > .setblock { scroll-margin-top:78px; }
  .setbody > .setblock > h2 { margin:0 0 12px; }
  @media (max-width:1000px) {
    .setwrap { grid-template-columns:1fr; gap:14px; }
    .setnav { position:static; flex-direction:row; flex-wrap:wrap; align-items:center; gap:6px; }
    .setnav input[type=search] { flex:1 1 220px; }
    .setnavlist { flex-direction:row; flex-wrap:wrap; gap:4px; }
    .setnavlist a { padding:6px 12px; border-radius:999px; border:1px solid var(--border); }
    .setnavhint { display:none; }
  }

  .setseg { gap:6px; }
  .setseg button { height:34px; padding:0 14px; font-size:13px; background:transparent; min-height:0; }
  .setseg button.on { background:var(--accent-soft); color:var(--accent); border-color:transparent; }
  .setsec h3 { font-size:14px; }
  details > summary { font-size:15px; }

  /* —— 图库 —— */
  .ildrop { border-radius:14px; padding:22px; min-height:120px; }
  .ildrop b { font-size:15px; }
  .ildrop span { font-size:13px; }
  .ilgrid { grid-template-columns:repeat(4,minmax(0,1fr)); gap:16px; }
  @media (max-width:1180px) { .ilgrid { grid-template-columns:repeat(3,minmax(0,1fr)); } }
  @media (max-width:820px)  { .ilgrid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
  .ilcard, .ilcard:nth-child(n) {
    display:flex; flex-direction:column; align-items:stretch; gap:10px; padding:12px;
    background:var(--bg-elevated); border:1px solid var(--border); border-radius:14px; box-shadow:none;
  }
  [data-theme="dark"] .ilcard:nth-child(n) { background:var(--bg-elevated); border-color:var(--border); }
  .ilcard img, .ilcard .thumb { width:100%; height:auto; aspect-ratio:4/3; border-radius:10px; flex:0 0 auto;
                                   background:var(--bg-subtle); }
  .ilmeta { display:flex; flex-direction:column; gap:8px; min-width:0; }
  .ilmeta .d { font-size:13.5px; line-height:1.55; color:var(--text); }
  .ilmeta .s { font-size:12px; color:var(--text-secondary); }
  .ilmeta input[type=text] { height:32px; padding:6px 10px; font-size:13px;
                             background:transparent; border-color:transparent; }
  .ilmeta input[type=text]:hover { border-color:var(--border); }
  .ilmeta input[type=text]:focus { background:var(--control-bg); }
  .ilacts { display:flex; gap:6px; flex-wrap:wrap; }

  /* —— 梗库 —— */
  /* 梗库一行 = 触发词在左、释义占右（跟样张 C 的两列一致；窄屏自动换行） */
  .memerow { display:block; padding:12px 0; border-top:0; border-bottom:1px solid var(--hair); }
  .memetxt { display:flex; flex-wrap:wrap; align-items:baseline; gap:6px 14px; }
  .memetxt > span { flex:0 0 auto; }
  .memetxt > .memereply { flex:1 1 320px; min-width:0; }
  .memerow:last-child { border-bottom:0; }
  .memetrigger { font-size:12.5px; padding:2px 8px; }
  .memereply { margin:6px 0 0; font-size:13.5px; line-height:1.6; color:var(--text-secondary); }
  .memecount { font-size:12px; }
  /* 🆕 2026-12-04 每行的 编辑/停用/删除：靠右、窄屏换到下一行，不挤释义 */
  .memeacts { display:flex; gap:8px; flex:0 0 auto; align-items:center; justify-content:flex-end; padding-top:8px; }
  .memeacts .sm { padding:5px 12px; font-size:12.5px; }

  /* —— 直发 —— */
  #msgText { min-height:104px; }
  #msgList .msgitem { padding:12px 0; border-top-color:var(--hair); }
  #msgList .msgtext { font-size:14px; line-height:1.6; }

  /* —— 日志 —— */
  pre#log {
    padding:16px 18px; border-radius:10px; border:1px solid var(--border);
    background:var(--bg-subtle); font-size:13px; line-height:1.9; color:var(--text-secondary);
  }
  body[data-page="raw"] pre#log { min-height:66vh; }

  /* ===== 2026-12-04 用户选型 B「仪表盘」：概览顶部 KPI 四格横排 ===== */
  body[data-page="overview"] #budget { display:grid; grid-template-columns:repeat(4, minmax(0,1fr)) !important; gap:12px; }
  body[data-page="overview"] .ovrow { display:grid; grid-template-columns:1.4fr 1fr !important; gap:14px; align-items:start; }
  @media (max-width: 860px) {
    body[data-page="overview"] #budget { grid-template-columns:repeat(2, minmax(0,1fr)) !important; }
    body[data-page="overview"] .ovrow { grid-template-columns:1fr !important; }
  }

  /* ===== 2026-12-04：概览页的整段提示文字收进「?」悬浮气泡 ===== */
  .hintdot{display:inline-flex;align-items:center;justify-content:center;
    width:18px;min-width:18px;height:18px;min-height:18px;flex:0 0 auto;
    margin-left:6px;padding:0;border-radius:50%;
    border:1px solid var(--border-strong);background:transparent;
    color:var(--text-secondary);font-size:11px;line-height:1;cursor:pointer;
    vertical-align:middle;user-select:none;overflow:hidden}
  .hintdot:hover{color:var(--text-primary);border-color:var(--accent)}
  /* 只给读屏/探针看的文字：视觉上不占位置，但**仍在 DOM 文本里**。
     ⚠️ 2026-12-04：概览页把 .hint 收成「?」气泡后，那些文字从 document.body.textContent
        里消失了 ⇒ btn-probe 的"峰值提示""官方监控提示"两条直接变红（真红，不是误报）。
        正解不是删断言，而是把文案**留在 DOM 里**：视觉隐藏 + 读屏可读 + 点 ? 弹窗显示。 */
  .sronly{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;
          clip:rect(0 0 0 0);white-space:nowrap;border:0}
  /* 2026-12-04 用户：「改成点击后跳弹窗展开提示」⇒ 不再用悬浮气泡（会被裁剪、不稳） */
  section[data-page="overview"] h2, section[data-page="overview"] .row,
  section[data-page="overview"] summary { overflow:visible; }
  #recentMsgs, #runtime { max-height:340px; overflow:auto; }
  section[data-page="overview"] .hint, section[data-page="overview"] p { white-space:normal; line-height:1.75; }
  /* 2026-12-04 修：只放开气泡的**直接父级**，不要把整个卡片/主区都放开
     （放开会把"最近消息"这种长列表溢出到下一个区块上，出现文字叠字） */
  section[data-page="overview"] h2, section[data-page="overview"] .row,
  section[data-page="overview"] summary { overflow:visible; }
  /* 长列表在卡片内部自己滚，绝不顶起/压住别的区块 */
  #recentMsgs { max-height:340px; overflow:auto; }
  #runtime { max-height:340px; overflow:auto; }
  /* 开关机那块的长说明按正常行高换行，别缩成一坨 */
  section[data-page="overview"] .hint, section[data-page="overview"] p {
    white-space:normal; line-height:1.75; }
  /* ============================================================
     🆕 2026-12-04 换肤 + 密集 Tab —— **覆盖层，放在 style 最末尾**
     ------------------------------------------------------------
     用户这轮定：C · 密集 Tab；**不做深浅色切换**（只浅色）；**柔和浅蓝**主题。
     做法：旧规则一条不删，全部靠这一层覆盖。
       ⚠️ 踩过的坑（2026-11-28）：给老页面追加覆写层时**特异性打不过旧规则** ——
          「#x>.card」赢过「.card」、「[data-theme] #x .card」再多一个属性。
          所以这里要么写同档、要么写更高档，靠"文件末尾"取胜。
       ⚠️ 深色块 [data-theme="dark"] 保留但不生效（data-theme 固定 light，见 resolveTheme）。
          想恢复深色：改 resolveTheme() 一行 + 把轨道里的三段开关加回去。
     ============================================================ */
  :root {
    /* —— 底与面：柔和浅蓝（页面底带蓝调，卡片纯白；不用纯白铺满屏）—— */
    --bg:            #EEF3F9;
    --bg-subtle:     #E6EEF8;
    --bg-elevated:   #FFFFFF;
    --bg-hover:      rgba(31,58,87,.045);
    --bg-sunken:     #E9F0F8;
    --bg-overlay:    rgba(238,243,249,.86);
    --bg-inverse:    #1B2A3A;
    /* —— 描边 —— */
    --border:        #D7E2EF;
    --border-strong: #8FA2B8;
    /* —— 文字：深蓝灰，不用纯黑 —— */
    --text:          #1B2A3A;
    --text-secondary:#5B6B7F;
    --text-tertiary: #8B9BB0;
    --text-inverse:  #FFFFFF;
    /* —— 强调：柔和钢蓝（白字对比 ≈4.7:1，够 AA 又不刺眼）—— */
    --accent:        #3576B3;
    --accent-hover:  #2C6499;
    --accent-ring:   rgba(53,118,179,.28);
    /* —— 状态：降饱和，别抢强调色的戏 —— */
    --danger:        #C04A4A;
    --danger-bg:     rgba(192,74,74,.10);
    --danger-ring:   rgba(192,74,74,.18);
    --success:       #2F8F5B;
    --success-bg:    rgba(47,143,91,.12);
    --warning:       #A8712A;
    --warning-bg:    rgba(168,113,42,.12);
    /* —— 阴影：冷调淡影，**不许蓝色光晕** —— */
    --shadow-card:   0 1px 2px rgba(31,58,87,.06), 0 10px 28px rgba(31,58,87,.07);
    --shadow-pop:    0 12px 32px rgba(31,58,87,.14);
    /* —— 控件与图表 —— */
    --control-bg:    #FFFFFF;
    --control-inner: inset 0 1px 0 rgba(255,255,255,.8);
    --code-bg:       #E9F0F8;
    --code-text:     #2C3E52;
    --chart-bar:     #5E8FBE;
    --chart-bar-hot: #C79455;
    --chart-bar-over:#C97F7F;
    --bar-warn-bg:   #FBF3E7;
    --bar-warn-text: #8A5A18;
    --bar-err-bg:    #FBEAEA;
    --bar-err-text:  #8E2F2F;
    --bubble-user:   #EEF3F9;
    --bubble-bot:    #E6EFFA;
    --divider:       rgba(31,58,87,.09);
    --skeleton:      rgba(31,58,87,.07);
    --scroll-thumb:  rgba(31,58,87,.20);
    /* —— 左侧轨道：白底 + 蓝灰 → 选中用淡蓝底而不是黑药丸 —— */
    --rail-bg:       #FFFFFF;
    --rail-icon:     #5B6B7F;
    --rail-icon-hi:  #1B2A3A;
    --rail-hover:    rgba(31,58,87,.055);
    --rail-on-bg:    rgba(53,118,179,.13);
    --rail-on-fg:    #2C6499;
    --rail-ctl-bg:   rgba(31,58,87,.055);
    --rail-ctl-fg:   #5B6B7F;
  }
  /* 密集化：原来一屏只能看一张卡（64px 段间距 + 32px 内边距），改成后台的密度 */
  main { max-width:1180px; padding:20px 24px 64px; }
  main > section { margin-bottom:20px; }
  main > details { margin-bottom:16px; }
  .card { border-radius:14px; padding:16px; }
  .grid { gap:10px; }
  .hint { font-size:12.5px; line-height:1.65; margin-top:6px; }
  .bar { max-width:1180px; padding:10px 24px; }
  h2 { font-size:15px; margin:0 0 10px; }

  /* ---------- 页内二级 Tab（🆕 这轮新增；JS 见 initTabBar）---------- */
  #pgtabs { max-width:1180px; margin:0 auto; padding:0 24px; display:none; }
  #pgtabs.on { display:flex; gap:2px; flex-wrap:wrap; }
  #pgtabs button {
    height:34px; padding:0 13px; font-size:13.5px; border:0; border-radius:12px 12px 0 0;
    background:transparent; color:var(--text-secondary); cursor:pointer;
    border-bottom:2px solid transparent; transition:background .13s, color .13s, border-color .13s;
  }
  #pgtabs button:hover { background:var(--bg-hover); color:var(--text); }
  #pgtabs button.on { color:var(--accent); border-bottom-color:var(--accent); font-weight:600; background:rgba(53,118,179,.07); }
  #pgtabs .tbsep { flex:1; }

  /* Tab 显隐：给 section 打 hidden、给嵌套块打 data-tabpane 都能用。
     ⚠️ 特异性必须高于 main > [data-page] 那条白名单（否则 tab 点了不生效） */
  body[data-page] main > [data-page][hidden] { display:none; }
  body[data-page] [data-tabpane][hidden] { display:none; }

  /* ---------- 轨道：白底 + 淡蓝选中 ---------- */
  .railTabs a.on { background:var(--rail-on-bg); color:var(--rail-on-fg); }
  .railTabs a.on svg { stroke:var(--rail-on-fg); }
  .railSeg { color:var(--text-tertiary); }

  /* ---------- 图库投放区：从"占半屏的大方块"收成一条窄条 ----------
     ⚠️ 只改视觉，不挪 DOM —— 拖拽/点击事件都绑在 #ilDrop 上，挪位置等于连带改事件。 */
  .ildrop { flex-direction:row; justify-content:flex-start; gap:10px; min-height:44px; padding:0 14px;
            border-radius:12px; border-style:dashed; }
  .ildrop b { font-size:13.5px; }
  .ildrop span { font-size:12.5px; color:var(--text-tertiary); }

  /* ---------- 图库网格：更密（一屏能看更多张）---------- */
  .ilgrid { grid-template-columns:repeat(auto-fill,minmax(180px,1fr)) !important; gap:10px; }
  /* 🆕 2026-12-04：图库**表格化**（对齐样张：图 | 描述 | 大小 | 用过 | 状态 | 操作）。
     容器加 .iltablewrap 就退化成常规块流，不再走上面的卡片网格。 */
  .ilgrid.iltablewrap { display:block !important; }
  .ilthead, .ilrow { display:grid; grid-template-columns:128px minmax(0,1fr) 76px 64px 88px 200px;
                     gap:10px; align-items:center; }
  .ilthead { font-size:12px; color:var(--text-3); background:var(--surface-2);
             border-radius:10px; padding:8px 10px; }
  .ilthead .ilnum { text-align:right; }
  .ilthead .ilst { text-align:center; }
  .ilthead .ilact { text-align:right; }
  .ilrow { padding:8px 10px; border-top:1px solid var(--hairline); }
  .ilrow:hover { background:var(--surface-2); }
  .ilrow .ilthumbcell .thumb { width:112px; height:112px; border-radius:10px; overflow:hidden; position:relative;
                               display:block; background:var(--bg-sunken); cursor:zoom-in; }
  .ilrow .ilthumbcell .thumb:hover { box-shadow:0 0 0 2px var(--accent); }
  /* 看大图（点缩略图弹层）——缩略图太小看不清，必须能放大看原图 */
  .uilook { position:fixed; inset:0; background:rgba(17,26,38,.72); display:flex; align-items:center;
            justify-content:center; z-index:9999; padding:24px; cursor:zoom-out; }
  .uilook img { max-width:92vw; max-height:88vh; border-radius:12px; background:#fff;
                box-shadow:0 24px 60px rgba(0,0,0,.45); }
  .uilook .cap { position:absolute; bottom:16px; left:0; right:0; text-align:center;
                 color:#fff; font-size:12.5px; opacity:.85; padding:0 24px; }
  /* 多行输入框（改描述用）：单行框只看得见几个字 —— 用户截图指出的就是这条 */
  .uitextarea { min-height:132px; line-height:1.65; font-size:13.5px; resize:vertical; font-family:inherit; }
  .ilrow .ilthumbcell .thumb img { width:100%; height:100%; object-fit:cover; opacity:0; }
  .ilrow .ilthumbcell .thumb.loaded img { opacity:1; }
  .ildesc .t { font-size:12.5px; color:var(--text); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .ilnum { text-align:right; font-variant-numeric:tabular-nums; font-size:12.5px; color:var(--text-secondary); }
  .ilst { text-align:center; }
  .ilact { display:flex; gap:4px; justify-content:flex-end; }
  .ilact button { flex:0 0 auto; white-space:nowrap; padding:4px 10px; min-height:26px; font-size:12px; border-radius:8px; }
  @media (max-width:900px) {
    /* 窄屏保住 图/描述/操作，砍 大小·用过·状态 */
    .ilthead, .ilrow { grid-template-columns:64px minmax(0,1fr) 150px; }
    .ilthead .ilnum, .ilthead .ilst, .ilrow .ilnum, .ilrow .ilst { display:none; }
    .ilrow .ilthumbcell .thumb { width:52px; height:52px; }
  }
  /* 元信息（"114KB · 用过 0 次"）不许折成两行 —— 卡片一窄它就断行，看着很碎 */
  .ilmeta .s { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  /* 卡片边界加强一档：柔和浅蓝下原描边太淡，违反"卡片界限必须一眼可辨" */
  .card { border-color:#C9D8E8; }
  .card:hover { border-color:#B6CBE0; }
  /* ---------- 窄屏：必须不横向溢出 ----------
     🔴 2026-12-04 踩到：390px 宽时 #budget 仍是两列（旧规则带 !important），
        卡片总宽超出视口 ⇒ 右边被裁，「累计已花/上限 ¥30」看不到后半截。
        修法：这里用 !important 压掉旧的那条（同重要级、后出现者胜），并给卡片 min-width:0。
     ⚠️ 别再靠 overflow-x:hidden 遮 —— 那只是把溢出藏起来，内容照样点不到。 */
  .card { min-width:0; }
  /* 梗库：**六列密集表格**（对齐样张：触发词 | 释义 | 接法 | 命中 | 状态 | 操作）
     ⚠️ 别退回"每行一块卡片"——释义一长就铺三行，一屏只看得到 5 条（用户截图说"货不对板"就是这个）。 */
  .mthead, .mtr { display:grid; grid-template-columns:190px minmax(0,1fr) 170px 56px 66px 168px; gap:10px; align-items:center; }
  .mthead { font-size:12px; color:var(--text-3); background:var(--surface-2); border-radius:10px; padding:8px 10px; }
  .mthead .mnum { text-align:right; }
  .mthead .mstat { text-align:center; }
  .mthead .mact { text-align:right; }
  .mtr { padding:8px 10px; border-top:1px solid var(--hairline); }
  .mtr:hover { background:var(--surface-2); }
  .mtrig { display:flex; flex-wrap:wrap; gap:4px; min-width:0; }
  .mell { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
          font-size:12.5px; color:var(--text-secondary); }
  .mnum { text-align:right; font-variant-numeric:tabular-nums; font-size:12.5px; color:var(--text-secondary); }
  .mstat { text-align:center; }
  .mact { display:flex; gap:4px; justify-content:flex-end; }
  /* 操作按钮不许被压扁：flex 项目默认会缩，缩到 37px 就变成"编/辑"竖排两行（样张里是一行） */
  .mact button { flex:0 0 auto; white-space:nowrap; padding:4px 10px; min-height:26px; font-size:12px; border-radius:8px; }
  /* 状态徽章：页面里原来没有 .badge 这个类（那是我样张里的类名）⇒ 状态只剩纯文字 */
  .badge { display:inline-flex; align-items:center; height:22px; padding:0 8px; border-radius:6px;
           font-size:12px; background:var(--bg-subtle); color:var(--text-secondary); white-space:nowrap; }
  .badge.ok { background:var(--success-bg); color:var(--success); }
  .badge.off { background:var(--bg-subtle); color:var(--text-tertiary); }
  .badge.warn { background:var(--warning-bg); color:var(--warning); }
  @media (max-width:980px) {
    /* 窄屏先砍"接法"和"命中"两列，保住触发词/释义/状态/操作 */
    .mthead, .mtr { grid-template-columns:150px minmax(0,1fr) 66px 140px; }
    .mreply, .mnum { display:none; }
  }
  /* 梗库每一行：文案在左、操作按钮靠右（2026-11-28 那层覆盖把 .memerow 改成 display:block，
     结果按钮掉到下一行、右边一大片空白 —— 看着像"这行没有操作"）。这里改回 flex 并让按钮靠右。 */
  .memerow { display:flex; align-items:center; gap:12px; flex-wrap:wrap; }
  .memetxt { flex:1 1 320px; min-width:0; }
  .memeacts { margin-left:auto; }
  @media (max-width:620px) {
    /* 两列就够读（每列 ~175px，大数字不折行）；关键是**不许超出视口** */
    #budget { grid-template-columns:repeat(2,minmax(0,1fr)) !important; }
    .grid { grid-template-columns:repeat(2,minmax(0,1fr)) !important; }
    .ilgrid { grid-template-columns:repeat(2,minmax(0,1fr)) !important; }
    main { padding:16px 14px 56px; }
    #pgtabs { padding:0 14px; }
    .bar { padding:10px 14px; }
  }

</style></head>
<body>
<!-- ★ 2026-10-21 三栏工作台：左图标轨道（原 tabbar 搬进来；#tabs 这个 id 保留，initPages 靠它） -->
<aside class="rail" aria-label="主导航">
  <div class="railLogo" aria-hidden="true">
    <svg viewBox="0 0 24 24"><path d="M3.5 12c3.6-4.2 9.2-4.2 12.8 0-3.6 4.2-9.2 4.2-12.8 0Z"/><path d="m16.3 12 4.2-3.2v6.4Z"/><circle cx="8" cy="11.2" r=".9" fill="currentColor" stroke="none"/></svg>
  </div>
  <!-- 🆕 2026-11-28 C 冷色版式：品牌块（桌面侧栏显示；窄屏顶部横条里隐藏） -->
  <div class="railBrand">
    <span class="rbLogo" aria-hidden="true">🐋</span>
    <div><b>QQbot 控制台</b><span>大肥鱼 · 线上</span></div>
  </div>
  <nav id="tabs" class="railTabs" aria-label="页面导航">
    <p class="railSeg">监控</p>
    <a href="#" data-tab="overview" title="概览" aria-label="概览">
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></svg>
      <span class="rlbl">概览</span>
    </a>
    <a href="#" data-tab="chat" title="对话" aria-label="对话">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 11.8a7.7 7.7 0 0 1-7.7 7.7H8.6L4.2 22v-4.6a7.7 7.7 0 1 1 16.3-5.6Z"/><path d="M8.5 10.5h7M8.5 14h4.5"/></svg>
      <span class="rlbl">对话</span>
    </a>
    <p class="railSeg">内容</p>
    <a href="#" data-tab="imglib" title="图库" aria-label="图库">
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4.6 17.2 4.7-4.2 3.1 2.8 2.6-2.4 4.4 4"/></svg>
      <span class="rlbl">图库</span>
    </a>
    <a href="#" data-tab="memes" title="梗库" aria-label="梗库">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.5h9.5L19.5 8v11.5a1 1 0 0 1-1 1h-12a1 1 0 0 1-1-1v-14a1 1 0 0 1 1-1Z"/><path d="M15 4.5V8h3.8M9 12.5h6M9 16h4"/></svg>
      <span class="rlbl">梗库</span>
    </a>
    <p class="railSeg">系统</p>
    <a href="#" data-tab="settings" title="设置" aria-label="设置">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h8M16 7h4M4 17h4M12 17h8"/><circle cx="14" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>
      <span class="rlbl">设置</span>
    </a>
    <a href="#" data-tab="raw" title="日志" aria-label="日志">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h16M4 12h10M4 17.5h13"/><circle cx="18.5" cy="12" r="1" fill="currentColor" stroke="none"/></svg>
      <span class="rlbl">日志</span>
    </a>
  </nav>
  <div class="railSpacer"></div>
  <div class="railTheme">
    <!-- 🆕 2026-12-04 用户要求「不做深浅色切换」⇒ 三段主题开关**已删除**（只留点击音效）。
         对应的 JS（paintTheme / resolveTheme）保留但结果钉死 light，想恢复时把开关加回来即可。 -->
    <button id="sfxBtn" type="button" title="点击音效开关" aria-label="点击音效开关">🔊</button>
    <p class="railFoot">面板密码保护 · 只读</p>
  </div>
</aside>
<header class="appbar">
  <div class="bar">
    <div class="pagehead">
      <h1 id="pgTitle">概览</h1>
      <p id="pgSub">额度、用量与开关机</p>
    </div>
    <div class="pills">
      <span id="svc" class="pill">…</span>
      <span id="build" class="pill">v…</span>
      <span id="upd" class="pill">…</span>
    </div>
    <span class="spacer"></span>
  </div>
</header>
<!-- 🆕 2026-12-04 页内二级 Tab（C · 密集 Tab）：由 initTabBar() 按当前页填充 -->
<div id="pgtabs" role="tablist" aria-label="页内分区"></div>
<div id="offbar"></div>
<div id="errbar"></div>
<main>
  <!-- 🔴 2026-10-08（用户：「把刷新和自动刷新两个按键都删了，没什么用，直接刷新网页就好了，又不麻烦」）
       ⇒ 去掉「刷新」「自动刷新 5s」两个按钮，连带删掉 toggleAuto() 和 auto 定时器（按钮没了，定时器不能留着空转）。
       页面本来就在打开时拉一次数据；要看最新的直接按浏览器刷新。
       ⚠️ 原来这里那个 #fnote 行内说明也一起删了：它挂在 data-page="overview" 的容器里，
       而它写的却是"设置页/对话页/日志页"的说明 ⇒ **那些页面永远看不到它**（死代码）。 -->
  <section data-page="overview" data-tab="0">
    <h2>额度与用量</h2>
    <div class="grid" id="budget"></div>
    <!-- 🆕 2026-10-08 用户要求：「在"额度与用量"边上加入提示：全按峰值计算，真实值请查看官api key监控」
         依据（不是随口写的）：config.js 的 priceTable 明确标着"deepseek-flash 高峰：输入2元/输出8元（空闲减半）"，
         且注释写着"⚠️ 这里保守取**高峰价**（贵的那档），所以估算偏高、绝不超支"。
         ⇒ 也就是：面板上这些钱是**本地按峰值单价算出来的保守值**，比真实扣费偏高；
           要看真实花费/余额得去 DeepSeek 官方控制台。 -->
    <p class="hint" style="margin-top:12px">💡 这里的金额（今日已花 / 累计已花）<b>全按峰值单价计算</b>，是<b>偏高的保守估算</b>；<b>真实值请到官方 API Key 监控（DeepSeek 控制台）查看</b>。</p>
  </section>

  <section data-page="overview" data-tab="1">
    <h2>用量趋势</h2>
    <div class="card">
      <div class="exbar" style="margin:0 0 12px">
        <button class="sm" onclick="loadUsage(7)" type="button">最近 7 天</button>
        <button class="sm" onclick="loadUsage(14)" type="button">14 天</button>
        <button class="sm" onclick="loadUsage(30)" type="button">30 天</button>
        <span id="useNote" class="hint" style="margin:0"></span>
      </div>
      <div id="useChart"></div>
      <!-- 🔴 2026-10-07（用户：「这 1600 不会跟着改」）：**这里的数字必须从 /api/state 的生效值来**，
           绝不能写死 —— 写死的话，他在设置里改成 3000、这段还在说 1600，等于自己打自己的脸。
           ⚠️ 另外：HTML 里不能写 Markdown 的星号（会原样显示成星号，用户就是这么发现的）⇒ 用 b 标签。
           🆕 2026-10-08（用户看到红色柱子问「这个红色的是怎么回事」）⇒ **补上颜色说明**：
              柱子会变黄/变红不是装饰，是"这天快到/已超日次数上限"的警示，必须写在图上，
              否则用户只能猜（我当时只做了颜色、没做图例，属于"做了功能没做说明"）。 -->
      <p class="hint">柱子 = 当天<b>模型调用次数</b>（最高那根满格，其余按比例）；柱子上面小字也是<b>当天调用次数</b>。
        柱子颜色：<b>蓝</b> = 正常；<b>黄</b> = 已到 <b id="useLimitTxt2">…</b> 的 80%；<b>红</b> = 这天<b>撞满/超过</b>了 <b id="useLimitTxt3">…</b> 的日次数上限。</p>
    </div>
  </section>

  <!-- 🆕 2026-11-28 C 冷色版式：概览页补两块（最近消息 / 运行状态）。
       数据都来自已有的 /api/state（events 是消息事件流，service/disk/budget 原本就在返回里），
       **没有新增接口、没有改后端**，只在页面侧多渲染两块。 -->
  <section data-page="overview" data-tab="2">
    <div class="ovrow">
      <div class="card">
        <h2>最近消息</h2>
        <div id="recentMsgs" class="evlist"><p class="hint" style="margin:0">载入中…</p></div>
      </div>
      <div class="card">
        <h2>运行状态</h2>
        <div id="runtime"><p class="hint" style="margin:0">载入中…</p></div>
      </div>
    </div>
  </section>


  <section data-page="overview" data-tab="0">
    <h2>开关机（全局）</h2>
    <div class="card" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">
      <b id="pwstate" class="pwstate">…</b>
      <span id="pwby" class="pwhint"></span>
      <span style="flex:1"></span>
      <button class="primary sm" onclick="setPower(true)" type="button">开机</button>
      <button class="danger sm" onclick="setPower(false)" type="button">关机</button>
    </div>
    <p class="hint"><b>全局开关</b>：这里的按钮统一控制所有群 —— 关机后所有群都不回话、不解析链接、不识别图片</p>
  </section>

  <!-- 🔴 2026-11-28 第二轮（用户原话：「你只是单纯删除了折叠功能，这样还是有点难用，要在不同设置项
       里面翻来翻去，有没有什么设计可以指哪打哪便捷一点，比如加个目录导航一样的东西？」）
       ⇒ 设置页改成「左侧目录 + 全部平铺 + 搜索」：
          · 目录 7 节，点哪跳哪，滚动时自动高亮当前节（sticky，不跟着滚走）；
          · 参数**不再用 tab 藏起来**（一藏，目录跳过去就是一片空白）；
          · 搜索框按「标题 + 说明」过滤参数项，命中就自动滚到第一条。
       ⚠️ 只动结构与样式：所有 id / data-key / data-save / 事件挂钩原样保留。 -->
  <section data-page="settings">
    <div class="setwrap">
      <nav class="setnav" aria-label="设置目录">
        <input type="search" id="setQ" placeholder="搜参数（额度 / 冷却 / 概率…）" aria-label="搜索设置项">
        <div id="setNavList" class="setnavlist">
          <a href="#s-sec-model"   data-jump="s-sec-model">模型与生成</a>
          <a href="#s-sec-money"   data-jump="s-sec-money">额度与花费</a>
          <a href="#s-sec-dialog"  data-jump="s-sec-dialog">对话与回复</a>
          <a href="#s-sec-persona" data-jump="s-sec-persona">人设文案</a>
          <a href="#s-presets"     data-jump="s-presets">人设预设</a>
          <a href="#s-examples"    data-jump="s-examples">语气示范</a>
          <a href="#s-sandbox"     data-jump="s-sandbox">试聊</a>
        </div>
        <p id="setEmpty" class="setnavhint setempty" style="display:none">没有匹配的参数</p>
        <p class="setnavhint">共 7 节</p>
      </nav>

      <div class="setbody">
        <section class="setblock" id="s-params">
          <div class="card">
            <div id="settings"></div>
            <div class="frow" style="margin-top:14px">
              <button onclick="restartBot()" type="button">重启机器人</button>
              <span class="hint" style="margin:0">（每个参数改完点它自己的「保存」）</span>
            </div>
            <p class="hint">额度/次数上限：保存后立即生效。<b>AI 密钥</b>：保存后需要点一次「重启机器人」才生效。密钥不会回显，只显示前后几位。</p>
          </div>
        </section>

        <section class="setblock" id="s-presets">
          <h2>人设预设（点卡片就能切换性格）</h2>
          <div class="card">
            <div class="exbar" style="margin:0 0 14px">
              <input type="text" id="psName" placeholder="给这套性格起个名字（如：甜系傲娇 / 冷静毒舌）" maxlength="20" style="flex:1;min-width:180px">
              <button class="primary sm" onclick="psCapture()" type="button">把当前人设+示范存成预设</button>
            </div>
            <div id="psList"></div>
            <p class="hint">一个预设 = <b>整套性格</b>（人设提示词 ＋ 语气示范）。<b>点卡片 = 切换</b>，立刻生效、不用重启。
              ⚠️ 切换属于 prompt 前缀，改一次会让模型缓存失效一次（贵一点点）。</p>
          </div>
        </section>

        <section class="setblock" id="s-examples">
          <h2>语气示范（教它怎么说话）</h2>
          <div class="card">
            <p class="hint" style="margin-top:0">左边是「群友说」，右边是「它回」。<b>决定它语气的其实就是这些</b>（比人设那段文字影响更大）。</p>
            <div id="exList" style="margin-top:14px"></div>
            <div class="exbar">
              <button class="sm" onclick="exAdd()" type="button">+ 加一组</button>
              <button class="sm primary" onclick="exSave()" type="button">保存全部</button>
              <button class="sm" onclick="exReset()" type="button">恢复默认</button>
              <span id="exNote" class="hint" style="margin:0"></span>
            </div>
            <p class="hint">⚠️ 保存后会<b>立刻生效</b>（不用重启）。但示范属于 prompt 前缀 ⇒ <b>每改一次，模型缓存失效一次</b>（贵一点）。
              建议：改完先去「试聊」试两句，满意就别再来回改。</p>
          </div>
        </section>

        <section class="setblock" id="s-sandbox">
          <h2>试聊（只给看，不发群）</h2>
          <div class="card">
            <div class="sbrow">
              <input type="text" id="sbText" placeholder="输入一句要试的话（前面加 @ 就当被 @ 了）" maxlength="500"
                     onkeydown="if(event.key==='Enter'){sandboxSend();}">
              <button class="primary" onclick="sandboxSend()" type="button">试一句</button>
            </div>
            <p class="hint">走的是<b>和线上同一套</b>人设与判据；⚠️ 是<b>真实模型调用</b>（会计入账本），但<b>不会发到任何群</b>，也不占机器人的冷却/上下文。</p>
            <div id="sbOut"></div>
          </div>
        </section>
      </div>
    </div>
  </section>

  <section data-page="chat">
    <div id="convos"></div>
  </section>

  <!-- 🆕 2026-10-13 图库（用户需求：后台单开一个界面，一次传多张 → AI 逐张给理解 → 我确认后才入库 → bot 在合适情景自己发）
       🔴 三条规矩沿用项目既有约定：
         ① 说明文字**一个字号**（.hint），强调用 b/亮色，不许大小字混排；
         ② 不许原生控件 —— 上传区是一个**自绘的投放区**（点击选文件 / 拖进来），隐藏的 input[type=file] 只当下层执行者；
         ③ 能看到的东西必须有用：每张图给"用 / 弃 / 删"，状态用 tag 标出来。 -->
  <section data-page="imglib">
    <div class="card">
      <div id="ilDrop" class="ildrop" role="button" tabindex="0" aria-label="上传图片，可多选或拖进来">
        <b>点这里选图片</b>
        <span>可以一次选多张，也可以直接把图片拖进来（png / jpg / webp / gif）</span>
      </div>
      <input id="ilFile" type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden>
      <p class="hint" id="ilNote">传上来之后，AI 会先告诉它看到的每张图是什么；<b>你点「用」它才进图库</b>，点「弃」就当没传过。</p>
      <div id="ilProgress" class="ilprog"></div>
    </div>

    <div class="card">
      <div class="exbar" style="margin:0 0 12px">
        <button class="sm" id="ilTabAll" type="button">全部</button>
        <button class="sm" id="ilTabApproved" type="button">使用中</button>
        <button class="sm" id="ilTabRejected" type="button">已禁用</button>
        <span id="ilStat" class="hint" style="margin:0"></span>
      </div>
      <div id="ilGrid" class="ilgrid"></div>
    </div>
  </section>

  <!-- 🆕 2026-10-06 用户：原始日志既然已经放到单独界面了，那展示框可以加长啊，还有默认就是展开吧
       ⇒ details 默认 open；pre 去掉 340px 上限、给足高度（样式见 body[data-page=raw] pre#log） -->
  <details data-page="raw" open>
    <summary>原始日志（排查用，平时不用看）</summary>
    <div style="margin-top:12px"><pre id="log" style="max-height:none;min-height:65vh">加载中…</pre></div>
  </details>
  <!-- 🆕 2026-10-22 用户：想教会它圈内梗，但不能都写进人设 ⇒ 命中才注入的「梗库」 -->
  <!-- 🆕 2026-10-23 用户：「把梗库面板删掉，让bot自己加」⇒ 新增交给自动采集，这里只留 改 / 停用 / 删 -->
  <section data-page="memes">
    <!-- 🆕 2026-12-04 用户改口径：「梗库内容做成支持增删改查的」⇒ 恢复单条增删改，导入照旧保留 -->
    <p class="hint" data-tabpane="0">两种用法都支持：<b>整体导入</b>一个 JSON 文件（整库替换，旧库自动备份）／ <b>单条增删改</b>（下面每条都能改触发词与释义、停用、删除）。梗只在消息里真的出现时才注入一句提示，平时不占任何 token。</p>
    <div class="card" data-tabpane="1">
      <div id="memeDrop" class="ildrop" role="button" tabindex="0" aria-label="选择词库 JSON 文件导入">
        <b>点这里选词库文件</b>
        <span>也可以直接把 .json 拖进来；导入后旧库自动备份，可随时改文件重新导入</span>
      </div>
      <input id="memeFile" type="file" accept=".json,application/json" hidden>
      <p class="hint" id="memeStat" style="margin-top:12px">…</p>
    </div>
    <!-- 🆕 2026-12-04 统计页签（样张里有，第一版漏了）—— 只放**真实有来源**的四个数，不编。 -->
    <div class="card" data-tabpane="2">
      <h2>梗库概览</h2>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr))">
        <div class="card"><b id="memeStatTotal">…</b><span>库内词条</span></div>
        <div class="card"><b id="memeStatOn" style="font-size:22px">—</b><span>当前页启用 / 停用</span></div>
        <div class="card"><b id="memeStatLast" style="font-size:16px">…</b><span>上次导入</span></div>
        <div class="card"><b style="font-size:16px">3 条 / 300 字</b><span>单轮最多注入</span></div>
      </div>
      <p class="hint" id="memeStatSrc" style="margin-top:12px">…</p>
      <p class="hint">「当前页启用 / 停用」只统计**这一页已载入的**条目（接口按页返回，全库启停数要另加接口）；单轮注入上限是为了别把提示词塞成小作文。</p>
    </div>
    <div class="card" data-tabpane="0" style="margin-top:16px">
      <div class="exbar" style="margin:0 0 12px">
        <input type="search" id="memeQ" placeholder="搜触发词或释义" style="flex:1;min-width:200px">
        <button class="sm primary" type="button" id="memeAddBtn" onclick="memeAdd()">新增一条</button>
        <span id="memeCount" class="hint" style="margin:0"></span>
      </div>
      <div id="memeRows"><p class="hint" style="margin:0">载入中…</p></div>
      <div class="exbar" style="margin-top:12px"><button class="sm" type="button" onclick="memeMore()" id="memeMoreBtn">加载更多</button></div>
    </div>
  </section>
</main>
<div id="toast" role="status" aria-live="polite"></div>
<script>
const P = ${JSON.stringify(opts && opts.pwd || "")};
const CUR = ${JSON.stringify(opts && opts.page || "overview")};

// 🔴 最重要的一段（2026-10-06 加）：**任何脚本错误都要看得见**。
//    之前踩的坑：页面脚本在"发第一个请求之前"就静默崩了 ⇒ 页面只剩一堆空占位，
//    错误只在控制台里（用户看不到），我连查三轮都没定位。
try { window.addEventListener('error', function(ev){
  try {
    var e = document.getElementById('errbar');
    if (e) {
      e.style.display = 'block';
      e.textContent = '⚠️ 脚本错误：' + (ev.message || ev.error) +
        '（' + (ev.filename || '').split('/').pop() + ':' + (ev.lineno || '?') + '）';
    }
  } catch (_) {}
});
} catch (_) {}   // ⚠️ 挂监听本身也要防错（否则会复现"脚本起步即崩"）
try { window.addEventListener('unhandledrejection', function(ev){
  try {
    var e = document.getElementById('errbar');
    if (e) {
      e.style.display = 'block';
      e.textContent = '⚠️ 请求出错：' + ((ev.reason && (ev.reason.message || ev.reason)) || '未知');
    }
  } catch (_) {}
});
} catch (_) {}
document.cookie = 'lp=' + encodeURIComponent(P) + ';path=/;max-age=31536000';

// ===== 🆕 2026-10-08 主题（跟随系统 / 浅色 / 深色）=====
// ⚠️ 首屏那一下是 head 里的**内联脚本**干的（防闪烁），这里是"交互 + 持久化 + 跟随系统"。
// ⚠️ media 监听的处理很关键：**只有"没手动选过"时才跟随系统** ——
//    用户手动选了浅色，系统半夜切深色，页面必须**保持浅色**（这正是他要的"强制浅色"）。
var THEME_KEY = 'theme';
function themeMode(){
  try { var v = localStorage.getItem(THEME_KEY); return (v === 'light' || v === 'dark') ? v : 'system'; }
  catch (e) { return 'system'; }
}
function prefersDark(){
  try { return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); }
  catch (e) { return false; }
}
function resolveTheme(mode){
  // 🆕 2026-12-04：只做浅色一套（用户拍板），所以不管传进来什么、系统是什么，一律 light。
  //    ⚠️ 保留函数签名与调用点不动 —— 这样"哪天想恢复深色"只改这一行，不用翻别处。
  return 'light';
}
function paintTheme(){
  var mode = themeMode();
  var t = resolveTheme(mode);
  try {
    document.documentElement.setAttribute('data-theme', t);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', t === 'dark' ? '#1C1C1E' : '#F5F5F7');
  } catch (e) {}
  var btns = document.querySelectorAll('#themeSeg button');
  for (var i = 0; i < btns.length; i++) {
    var on = (btns[i].getAttribute('data-theme-mode') === mode);
    btns[i].className = on ? 'on' : '';
    btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
  }
}
function setThemeMode(mode){
  if (mode !== 'light' && mode !== 'dark') mode = 'system';
  try {
    if (mode === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, mode);
  } catch (e) { /* 存不了也照样当场生效 */ }
  paintTheme();
}
// 系统主题变化：未手动选择过才跟随（手动选过 = localStorage 里就是 light/dark）
try {
  var _mq = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
  if (_mq && typeof _mq.addEventListener === 'function') {
    _mq.addEventListener('change', function(){ if (themeMode() === 'system') paintTheme(); });
  } else if (_mq && typeof _mq.addListener === 'function') {
    _mq.addListener(function(){ if (themeMode() === 'system') paintTheme(); });
  }
} catch (e) {}
// 主题开关（事件委托；按钮在 body 里，本脚本在 body 末尾 ⇒ 一定已经存在）
try {
  var seg = document.getElementById('themeSeg');
  if (seg && typeof seg.addEventListener === 'function') {
    seg.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('button[data-theme-mode]') : null;
      if (!b) return;
      setThemeMode(b.getAttribute('data-theme-mode'));
      try { SFX.click(); } catch (e) {}
    });
  }
  paintTheme();
} catch (e) {}

function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

function yuan(v){ return '\\u00a5' + (Number(v)||0).toFixed(4); }
// ---------- 页面内自绘弹窗（替代原生 prompt / confirm）----------
// 🔴 2026-10-15：别人部署时报「请求出错: prompt() is not supported.」——
//    原生 prompt/confirm 在部分环境（内嵌 WebView / 应用内浏览器 / 弹窗被策略禁用）
//    不可用，甚至**直接抛错**把整个操作打断；用户也早要求过「禁止使用默认输入框」。
//    ⇒ 自己画一个，返回 Promise：
//       uiConfirm(标题, 按钮文字?)  → Promise<true|false>
//       uiPrompt(标题, 默认值?)     → Promise<string|null>（null = 取消）
//    Enter = 确定，Esc / 点遮罩 = 取消。
function uiModal(opt) {
  return new Promise(function (resolve) {
    var mask = document.createElement('div');
    mask.className = 'uimask';
    var card = document.createElement('div');
    card.className = 'uicard';
    var title = document.createElement('div');
    title.className = 'uititle';
    title.textContent = opt.title || '';
    card.appendChild(title);

    var input = null;
    if (opt.textarea) {
      // 🆕 2026-12-04（用户截图：「这个改描述就一行几个字的可视空间」）
      //   原来只有单行 input ⇒ 描述一长就只能看到几个字。这里支持多行，Enter 换行、Ctrl+Enter 保存。
      input = document.createElement('textarea');
      input.className = 'uiinput uitextarea';
      input.rows = opt.rows || 5;
      input.value = (opt.value == null) ? '' : String(opt.value);
      if (opt.placeholder) input.placeholder = opt.placeholder;
      card.appendChild(input);
    } else if (opt.input) {
      input = document.createElement('input');
      input.type = 'text';
      input.className = 'uiinput';
      input.value = (opt.value == null) ? '' : String(opt.value);
      if (opt.placeholder) input.placeholder = opt.placeholder;
      card.appendChild(input);
    }

    var row = document.createElement('div');
    row.className = 'uirow';
    var btnCancel = document.createElement('button');
    btnCancel.type = 'button';
    btnCancel.className = 'uibtn';
    btnCancel.textContent = opt.cancelText || '取消';
    var btnOk = document.createElement('button');
    btnOk.type = 'button';
    btnOk.className = 'uibtn primary';
    btnOk.textContent = opt.okText || '确定';
    row.appendChild(btnCancel);
    row.appendChild(btnOk);
    card.appendChild(row);
    mask.appendChild(card);
    document.body.appendChild(mask);
    // 🆕 2026-10-31：弹窗"进 150ms spring"，用 rAF 加 .in 触发过渡（直接 append 会跳过动画）
    if (window.requestAnimationFrame) requestAnimationFrame(function () { mask.classList.add('in'); });
    else mask.classList.add('in');

    function cancelVal() { return opt.input || opt.textarea ? null : false; }
    function okVal() { return opt.input || opt.textarea ? (input.value || '').trim() : true; }
    function close(val) {
      document.removeEventListener('keydown', onKey, true);
      // 🆕 退场 120ms（比进场快），动画结束/超时才真正移除，避免"点了没反应"的错觉
      var gone = false;
      function detach() { if (gone) return; gone = true; if (mask.parentNode) mask.parentNode.removeChild(mask); }
      try { mask.classList.remove('in'); mask.classList.add('out'); } catch (e) {}
      setTimeout(detach, 130);
      resolve(val);
    }
    function onKey(ev) {
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close(cancelVal()); }
      else if (ev.key === 'Enter') {
        // 多行框里 Enter = 换行；只有 Ctrl/Cmd+Enter 才保存（否则写描述时永远打不了换行）
        if (opt.textarea && !ev.ctrlKey && !ev.metaKey) return;
        ev.preventDefault(); ev.stopPropagation(); close(okVal());
      }
    }
    btnCancel.onclick = function () { close(cancelVal()); };
    btnOk.onclick = function () { close(okVal()); };
    mask.onclick = function (ev) { if (ev.target === mask) close(cancelVal()); };
    document.addEventListener('keydown', onKey, true);
    if (input) { input.focus(); input.select(); } else { btnOk.focus(); }
  });
}
function uiConfirm(title, okText) { return uiModal({ title: title, okText: okText }); }
function uiPrompt(title, value) { return uiModal({ title: title, input: true, value: value }); }

function toast(msg, ms){
  const t = document.getElementById('toast');
  t.textContent = msg; t.style.display = 'block';
  clearTimeout(t._t); t._t = setTimeout(()=>{ t.style.display='none'; }, ms || 2600);
}
function toggleRaw(){ const d = document.querySelectorAll('main > details'); if (d.length) { const last = d[d.length-1]; last.open = !last.open; } }

function showErr(msg){
  const e = document.getElementById('errbar');
  if (!e) return;
  if (!msg) { e.style.display = 'none'; return; }
  e.style.display = 'block';
  e.textContent = '⚠️ ' + msg;
}
function mark(id, txt){ const el = document.getElementById(id); if (el) el.textContent = txt; }

// ===== 🆕 2026-10-31 三段式加载骨架（SnowLuma useSkeletonSwap 的三条时序）=====
// ⚠️ 这段在 PAGE 模板里：**不许出现反引号**；正则/换行的反斜杠要写两遍。
//   delay 120ms 之前什么都不显示 → 超过才出骨架 → 骨架至少活 380ms → 内容 240ms 淡入。
//   实现方式：在宿主外层套一个 .skbox，骨架是**绝对定位的兄弟层**，宿主自己淡出/淡入。
//   好处：宿主里的 innerHTML 照旧被各 render 函数整块覆盖，不用改任何取数/渲染逻辑。
var SK_DELAY = 120, SK_MIN = 380, SK_FADE = 240;
var skMap = {};
function skNow() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
function skHtml(n, kind) {
  var w = [100, 93, 97, 88, 95, 91];
  // kind === 'cards'：额度区是**一行卡片**，骨架也得是一行卡片（用几根文字条会把高度估高 30px，
  //   加载完页面往上抽一下——这正是 CLS，所以形状要照着真内容画）
  if (kind === 'cards') {
    var cards = '';
    for (var c = 0; c < n; c++) cards += '<i class="skline skcard"></i>';
    return '<div class="skrow">' + cards + '</div>';
  }
  var out = '<i class="skline skhead"></i>';
  for (var i = 0; i < n; i++) out += '<i class="skline" style="width:' + (i === n - 1 ? 62 : w[i % 6]) + '%"></i>';
  return out;
}
function skBegin(id, minH, lines, kind) {
  var el = document.getElementById(id);
  if (!el || skMap[id]) return;
  // ⚠️ test-brain 里有 DOM 桩：getElementById 可能返回"半个元素"（没有 getAttribute/classList），
  //    自测跑到这里会 TypeError ⇒ 所有 DOM 能力都先判存在再用，缺就当没骨架，绝不能崩主流程。
  var doneFlag = (typeof el.getAttribute === 'function') ? el.getAttribute('data-sk-done') : null;
  if (doneFlag === '1') return;                          // 已经有内容：不再闪骨架
  var parent = el.parentNode;
  if (!parent || typeof document.createElement !== 'function' || !parent.appendChild) return;
  if (!parent.classList || !parent.classList.contains('skbox')) {
    var box = document.createElement('div');
    box.className = 'skbox';
    parent.insertBefore(box, el);
    box.appendChild(el);
    parent = box;
  }  parent.classList.add('sk-wait');
  if (el.classList) el.classList.add('sk-host');
  var over = document.createElement('div');
  over.className = 'skover';
  over.innerHTML = skHtml(lines || 5, kind);
  parent.appendChild(over);
  var st = { el: el, box: parent, over: over, shownAt: 0, minH: minH || 120, timer: null };
  st.timer = setTimeout(function () {
    st.timer = null;
    st.shownAt = skNow();
    el.style.minHeight = st.minH + 'px';     // 预留高度：加载前后不跳版
    over.style.opacity = '1';
  }, SK_DELAY);
  skMap[id] = st;
}
function skEnd(id, write) {
  var st = skMap[id];
  if (!st) { try { if (write) write(); } catch (e) {} return Promise.resolve(); }
  delete skMap[id];
  if (st.timer) { clearTimeout(st.timer); st.timer = null; }
  var wait = st.shownAt ? Math.max(0, SK_MIN - (skNow() - st.shownAt)) : 0;   // 骨架最短存活
  return new Promise(function (res) {
    setTimeout(function () {
      try { if (write) write(); } catch (e) { console.error('[sk] 渲染失败', e); }
      if (st.box.classList) st.box.classList.remove('sk-wait');
      st.over.style.opacity = '0';
      setTimeout(function () {
        if (st.over.parentNode) st.over.parentNode.removeChild(st.over);
        st.el.style.minHeight = '';
        if (write && typeof st.el.setAttribute === 'function') st.el.setAttribute('data-sk-done', '1');
        res();
      }, SK_FADE);
    }, wait);
  });
}
function skAbort() {   // 取数失败：把骨架收掉，别让页面永远停在骨架上
  var ids = Object.keys(skMap);
  for (var i = 0; i < ids.length; i++) skEnd(ids[i], null);
}

async function load(){
  // ⚠️ 这里**故意不调用 mark/showErr** —— 直接操作 DOM。
  //    原因：万一辅助函数有问题，会导致"load 第一行就抛错、连请求都发不出去"（真实踩过）。
  const _upd = document.getElementById('upd');
  const _build = document.getElementById('build');
  const _err = document.getElementById('errbar');
  const setErr = (m) => { if (_err) { _err.style.display = m ? 'block' : 'none'; if (m) _err.textContent = '⚠️ ' + m; } };
  setErr('');
  if (_upd) _upd.textContent = '加载中…';
  if (_build) _build.textContent = 'v…';
  // 🆕 骨架计时从**请求发出前**开始算（120ms 的判据是"这条路有多慢"，不是"渲染有多慢"）
  // 预留高度按**实测真内容**给的（截图量的）：额度卡一行 ≈95px、趋势图绘图区 ≈155px，
  // 差太多就是"骨架 150 高、内容 95 高"⇒ 加载完页面往上抽一下（CLS），所以必须贴着真值给。
  skBegin('budget', 95, 5, 'cards');
  skBegin('settings', 420, 8);
  skBegin('convos', 300, 5);
  try {
    const r = await fetch('/api/state?p=' + encodeURIComponent(P));
    if (!r.ok) throw new Error('服务器返回 ' + r.status + (r.status === 401 ? '（密码不对或 cookie 过期）' : ''));
    const j = await r.json();

    const svc = document.getElementById('svc');
    svc.textContent = (j.service === 'active' ? '运行中' : j.service);
    svc.className = 'pill ' + (j.service === 'active' ? 'on' : 'off');

    const off = document.getElementById('offbar');
    const pw = j.power || {};
    if (!pw.on) {
      off.style.display = 'block';
      off.textContent = '⏻ 已关机：不回话、不解析链接、不识别图片'
        + (pw.by ? '（由 ' + pw.by + ' 设置）' : '') + '　点下面的「开机」恢复';
    } else off.style.display = 'none';
    document.getElementById('pwstate').textContent = pw.on ? '⏻ 运行中' : '⏻ 已关机';
    document.getElementById('pwstate').className = 'pwstate' + (pw.on ? '' : ' warn');

    // 每一步单独兜底 —— 某一块出错不该让整页变成空白（之前就是这样，还只弹了个会消失的提示）
    // 🆕 2026-10-31：渲染改成"等骨架满 380ms 再写内容"，写进去的同时宿主淡入、骨架淡出（交叉溶解）
    try { await skEnd('budget', function () { renderBudget(j.budget, j.vision, j.disk); }); }
    catch (e) { setErr('额度渲染失败：' + e.message); }
    // 🆕 2026-10-07：额度一变，趋势图的黄/红阈值与那段说明里的数字也跟着变
    //    （用户原话「这 1600 不会跟着改」—— 写死的上限比没有上限更误导人）
    try { applyLimits(j.budget); loadUsage(lastUsageDays); } catch (e) { /* 不影响其它区块 */ }
    try { await skEnd('settings', function () { renderSettings(j.settings); }); }
    catch (e) { setErr('设置渲染失败：' + e.message); }
    try { refreshExampleHint(); } catch (e) { /* 示范还没加载完也不影响别的 */ }
    try { await skEnd('convos', function () { renderGroups(j.convos, j.power); }); }
    catch (e) { setErr('对话渲染失败：' + e.message); }
    try { document.getElementById('log').textContent = j.log || '(空)'; } catch (e) {}
    // 🆕 2026-11-28 C 冷色版式：概览页两块新内容（最近消息 / 运行状态）
    try { renderRecent(j.events); } catch (e) { setErr('最近消息渲染失败：' + e.message); }
    try { renderRuntime(j); } catch (e) { setErr('运行状态渲染失败：' + e.message); }
    if (_build) _build.textContent = 'v' + (j.build || '?');
    const n = (j.convos || []).length;
    if (_upd) _upd.textContent = '更新 ' + new Date().toLocaleTimeString('zh-CN') + (n ? '' : '（0 条对话）');
  } catch (err) {
    skAbort();                                  // ⚠️ 取数失败必须收掉骨架，否则页面永远停在骨架上
    setErr('取数据失败：' + err.message);
    if (_upd) _upd.textContent = '失败';
    toast('取数据失败：' + err.message);
  }
}

function renderBudget(b, v, d){
  const el = document.getElementById('budget');
  if (!b) { el.innerHTML = '<div class="card"><span>暂无花费数据</span></div>'; return; }
  // 🔴 2026-10-06：**"累计已花"只用本地账本**（官方口径/锚点已按用户要求删除）
  el.innerHTML =
    card(yuan(b.daySpent), '今日已花 / 上限 ' + yuan(b.dailyLimit)) +
    card(yuan(b.spentYuan), '累计已花 / 上限 ' + yuan(b.totalLimit)) +
    card((b.dayCalls||0), '今日调用 / 上限 ' + (b.dailyCallLimit||'?') + ' 次') +
    card(b.dayLeft==null?'—':yuan(b.dayLeft), '今日剩余', (b.dayLeft!=null && b.dayLeft<1)) +
    // 🆕 2026-10-11：识图张数也摊出来（要"调控识图上限"，得先看得见今天用掉多少）。
    //    ⚠️ 数据来自**机器人进程**落盘的 data/vision-stats.json，面板只读；
    //       拿不到就退回「— / 上限 N」，绝不让整块额度区变空。
    //    ⚠️ "用完"时把数字标黄（和"今日剩余 < ¥1"同一个 warn 样式），一眼能看出该调大了。
    (v ? card(v.used == null ? '—' : v.used, '今日识图 / 上限 ' + (v.limit || '?') + ' 张',
      !!(v.used != null && v.limit && v.used >= v.limit)) : '') +
    // 🆕 2026-10-14：磁盘与事件日志水位（**只读展示，不清理**）。
    //    越线（盘 ≥85% 或 日志 ≥500MB）时数字标黄，并直接把"为什么告警"写在说明里 ——
    //    一眼能看出该收拾什么，不用再去猜。拿不到（statfs 失败）就整张不显示。
    (d ? card((d.pct == null ? '?' : d.pct) + '%',
      '磁盘已用 ' + d.usedGB + 'G / ' + d.totalGB + 'G　·　日志 ' + d.logMB + 'MB'
      + (d.logOldest ? '（最早 ' + d.logOldest.slice(5) + '）' : '') + (d.why ? '　⚠️ ' + d.why : ''),
      !!d.warn) : '');
}
function card(big, small, warn){
  return '<div class="card"><b class="' + (warn?'warn':'') + '">' + big + '</b><span>' + small + '</span></div>';
}

// 🆕 2026-11-28 C 冷色版式：概览页「最近消息」+「运行状态」两块。
//   数据全部来自**已有的** /api/state（events / service / disk / budget / power），
//   没有新增接口、没有改后端；取数失败只影响这两块，不影响额度与设置。
function renderRecent(evs){
  var el = document.getElementById('recentMsgs');
  if (!el) return;
  var list = (evs || []).slice(-7).reverse();
  if (!list.length) { el.innerHTML = '<p class="hint" style="margin:0">最近没有消息事件（事件日志为空）。</p>'; return; }
  el.innerHTML = list.map(function(e){
    var tx = String(e.text || '').replace(/\s+/g, ' ').slice(0, 60);
    var who = e.who || '?';
    var kind = e.kind === 'private' ? '私聊' : '群';
    return '<div class="evline"><span class="tm">' + esc(e.time || '--:--') + '</span>'
      + '<span class="tx"><i>' + esc(who) + '（' + kind + '）</i>　' + esc(tx) + '</span></div>';
  }).join('');
}
function renderRuntime(j){
  var el = document.getElementById('runtime');
  if (!el) return;
  var d = j.disk || {}, b = j.budget || {}, pw = j.power || {};
  var svc = j.service === 'active' ? '运行中' : (j.service || '未知');
  var rows = [
    { k: '机器人服务', v: svc, cls: j.service === 'active' ? '' : 'bad' },
    { k: '开关机', v: pw.on ? '全局开机' : '已关机', cls: pw.on ? '' : 'bad' },
    { k: '今日调用', v: (b.dayCalls || 0) + ' / ' + (b.dailyCallLimit || '?') + ' 次' },
    { k: '今日剩余额度', v: b.dayLeft == null ? '—' : yuan(b.dayLeft),
      cls: (b.dayLeft != null && b.dayLeft < 1) ? 'warnv' : '' },
    { k: '磁盘已用', v: d.pct == null ? '—'
        : (d.pct + '%' + (d.usedGB ? ' · ' + d.usedGB + 'G / ' + d.totalGB + 'G' : '')),
      cls: d.warn ? 'warnv' : '' },
    { k: '日志体积', v: d.logMB == null ? '—'
        : (d.logMB + 'MB' + (d.logOldest ? ' · 最早 ' + d.logOldest.slice(5) : '')),
      cls: d.warn ? 'warnv' : '' }
  ];
  el.innerHTML = rows.map(function(r){
    return '<div class="rtrow"><span>' + esc(r.k) + '</span><b'
      + (r.cls ? ' class="' + r.cls + '"' : '') + '>' + esc(String(r.v)) + '</b></div>';
  }).join('');
}

function renderSettings(s){
  const el = document.getElementById('settings');
  if (!s || !Object.keys(s).length) { el.innerHTML = '<p class="hint">没有可改的参数（settings.snapshot() 返回空）</p>'; return; }
  // 🆕 2026-10-22 用户贴了别人的控制台说"太丑陋了" ⇒ 设置页重做成：
  //    分组卡片 + 说明文字 + 开关（0/1 项直接拨，不用再点保存）+ 滑块（概率）+ 搜索框。
  //    ⚠️ 仍然是**只换呈现**：每个控件都带原 data-key / data-save，saveOne 一行没改。
  const DESC = {
    aiApiKey: '只接受 DeepSeek 的密钥（sk- 开头）；保存时会先连 DeepSeek 校验一次',
    aiModel: '改完先点这一行的「保存」，再点下面的「重启机器人」才生效',
    aiEffort: '越高越费；「关」= 完全不思考（也不发 effort）',
    budgetDaily: '每天花到这个数就停，群里会喊没钱',
    budgetTotal: '累计花到这个数就停（慢慢漏光也不怕）',
    dailyCalls: '当天回复调用次数上限，到了就不再回',
    visionDaily: '每天最多识别多少张图',
    imglibChance: '这一轮抽中才主动配图；1 = 不抽签、每次都配',
    interjectChance: '没被 @、也没命中关键词时，主动接话的概率；1 = 每次都接（会变吵）',
    interjectEnabled: '关掉后没 @ 就完全不主动说话（群指令和私聊不受影响）',
    linkParseEnabled: '关掉后群里贴链接不再自动回卡片',
    imgCooldownSec: '同一个群两次要图之间至少隔多久（0 = 不限；主人不受限）',
    examplesEnabled: '关掉后不再给模型看语气示范（省一点 token，语气会跟大框人设走）',
    personaText: '所有人设都在这一块；清空保存 = 回到代码里的默认人设',
  };
  const ICONS = {
    'sec-model': '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="3"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/></svg>',
    'sec-money': '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="m9 8 3 4 3-4M12 12v5M9.5 13h5M9.5 15.5h5"/></svg>',
    'sec-dialog': '<svg viewBox="0 0 24 24"><path d="M20.5 11.8a7.7 7.7 0 0 1-7.7 7.7H8.6L4.2 22v-4.6a7.7 7.7 0 1 1 16.3-5.6Z"/><path d="M8.5 10.5h7M8.5 14h4.5"/></svg>',
    'sec-persona': '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.4"/><path d="M5 20c.8-3.7 3.6-5.6 7-5.6s6.2 1.9 7 5.6"/></svg>',
  };
  const GROUPS = [
    { t: '模型与生成', short: '模型', cls: 'sec-model', keys: ['aiModel', 'aiEffort', 'aiApiKey'] },
    { t: '额度与花费', short: '额度', cls: 'sec-money', keys: ['budgetDaily', 'budgetTotal', 'dailyCalls', 'visionDaily'] },
    { t: '对话与回复', short: '对话', cls: 'sec-dialog', keys: ['imglibChance', 'interjectChance', 'interjectEnabled', 'linkParseEnabled', 'imgCooldownSec'] },
    { t: '人设', short: '人设', cls: 'sec-persona', keys: ['personaText', 'examplesEnabled'] },
  ];
  const isBool = (it) => Array.isArray(it.options) && it.options.length === 2
    && it.options.every(o => o.value === 0 || o.value === 1 || o.value === '0' || o.value === '1');

  function ctrl(k, it, val) {
    const id = 'set_' + k;
    if (k === 'personaText') {
      return '<textarea id="' + id + '" data-key="' + k + '" rows="18" placeholder="留空=用代码里的默认人设">' + esc(val) + '</textarea>'
        + '<div class="hint pnmeta" id="pnCount"></div>'
        + '<button class="sm" data-save="' + k + '" type="button">保存</button>';
    }
    if (isBool(it)) {
      const on = String(val) === '1' || val === 1 || val === true;
      // 🆕 2026-10-22 用户只截到两个开关问"何意味" ⇒ 开关旁边补状态文字（开/关），别再靠颜色猜
      return '<span class="swwrap"><button class="sw" type="button" role="switch" data-toggle="' + k + '" aria-pressed="' + (on ? 'true' : 'false') + '"'
        + ' aria-label="' + esc(it.label) + '"><i></i></button><b class="swlab">' + (on ? '开' : '关') + '</b></span>';
    }
    if (k === 'imglibChance' || k === 'interjectChance') {
      var pct = Math.round((Number(val) || 0) * 100);
      return '<div class="rangerow"><input id="' + id + '" data-key="' + k + '" type="range" min="0" max="1" step="0.01" value="' + esc(val) + '">'
        + '<b id="rng_' + k + '">' + pct + '%</b></div>'
        + '<button class="sm" data-save="' + k + '" type="button">保存</button>';
    }
    if (it.options) {
      return '<select id="' + id + '" data-key="' + k + '">'
        + it.options.map(o => '<option value="' + esc(o.value) + '"' + (String(o.value) === String(val) ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('')
        + '</select><button class="sm" data-save="' + k + '" type="button">保存</button>';
    }
    return '<input id="' + id + '" data-key="' + k + '" '
      + (it.secret ? 'type="password" placeholder="留空=不改；粘贴新的会覆盖" value="">'
        : 'type="number" step="' + (it.int ? '1' : '0.01') + '" value="' + esc(val) + '">')
      + '<button class="sm" data-save="' + k + '" type="button">保存</button>';
  }

  function item(k) {
    const it = s[k];
    if (!it) return '';
    const val = it.value == null ? '' : it.value;
    const d = DESC[k] || '';
    return '<div class="setitem' + (k === 'personaText' ? ' stack' : '') + '" data-search="' + esc((it.label + ' ' + d).toLowerCase()) + '">'
      + '<div class="info"><div class="nm">' + esc(it.label) + '</div>' + (d ? '<div class="ds">' + esc(d) + '</div>' : '') + '</div>'
      + '<div class="ctl">' + ctrl(k, it, val) + '</div>'
      + '</div>';
  }

  // 🆕 2026-10-24 用户：「这个搜索框改成 4 个小选项，分别对应下面 4 张子卡片」
  // 2026-11-28 第二轮：不再用 tab 藏分组（目录跳过去会是空白），四组直接全部平铺
  let html = '';
  for (const g of GROUPS) {
    const body = g.keys.map(item).filter(Boolean).join('');
    if (!body) continue;
    // 2026-11-28：去掉 card2 那层（原来 h3 套 card2 套 setitem = 三层框）；参数项直接铺在卡里，靠发丝线分隔
    // id 供左侧目录跳转用（s-sec-model / s-sec-money / s-sec-dialog / s-sec-persona）
    html += '<section class="setsec ' + (g.cls || '') + '" id="s-' + g.cls + '"><h3><span class="sic">' + (ICONS[g.cls] || '') + '</span>' + esc(g.t) + '</h3><div class="setlist">' + body + '</div></section>';
  }
  // 密钥与模型说明（保持原口径）
  if (s.aiApiKey) {
    html += '<p class="hint">当前密钥：' + esc(s.aiApiKey.value || '（未设置）')
      + '　·　只接受 <b>DeepSeek</b> 的密钥（sk- 开头），保存时会先连 DeepSeek 校验一次。</p>';
  }
  if (s.aiModel && s.aiModel.note) html += '<p class="hint">' + esc(s.aiModel.note) + '</p>';
  if (s.aiEffort && s.aiEffort.note) html += '<p class="hint">' + esc(s.aiEffort.note) + '</p>';
  html += '<p class="hint">人设 = <b>上面那个大框</b> + <b>语气示范</b>（写在代码里、仍然生效）。清空保存 = 回到默认人设。</p>'
    + '<p class="hint" id="exHintInSettings"></p>';
  el.innerHTML = html;
  personaInit();

  // 2026-11-28 第二轮：原来的 4 个分组 tab 已移除（改成左侧目录 + 全部平铺 + 搜索）

  // 滑块实时显示百分比（配图概率 + 插嘴概率共用）
  ['imglibChance', 'interjectChance'].forEach(function (k) {
    var rng = document.getElementById('set_' + k);
    if (!rng || typeof rng.addEventListener !== 'function') return;
    rng.addEventListener('input', function () {
      var b = document.getElementById('rng_' + k);
      if (b) b.textContent = Math.round((Number(rng.value) || 0) * 100) + '%';
    });
  });
}

// 🆕 2026-10-07：人设框的文字计数（本项目实测过换算比：**1 字 ≈ 0.567 token**）
function personaInit(){
  var ta = document.getElementById('set_personaText');
  var box = document.getElementById('pnCount');
  // ⚠️ 防御：非浏览器环境（自测的 vm 沙箱）元素桩可能没有 addEventListener ⇒ 不能让它抛错
  if (!ta || !box || typeof ta.addEventListener !== 'function') return;
  var upd = function () {
    var n = (ta.value || '').length;
    var tok = Math.round(n * 0.567);
    box.textContent = n + ' 字 · 约 ' + tok + ' token'
      + (n > 1400 ? '　⚠️ 偏长了，建议精简（每次对话都要重发）' : '');
    // ⚠️ 原来这里写的是行内 style.color = '#fca5a5'（散装色值）⇒ 改成挂类，颜色由 CSS 变量给
    box.className = 'hint pnmeta' + (n > 1400 ? ' warn' : '');
  };
  ta.addEventListener('input', upd);
  upd();
}

async function saveOne(key){
  const inp = document.querySelector('#settings [data-key="' + key + '"]');
  if (!inp) return;
  const v = (inp.value || '').trim();
  const patch = {};
  // ⚠️ 人设补充（textarea）：**留空 = 清掉补充**（否则存了就永远删不掉）
  const isText = inp.tagName === 'TEXTAREA';
  if (v || isText) patch[key] = v;
  if (!Object.keys(patch).length) { toast('这个参数没改（空 = 不改）'); return; }
  const r = await fetch('/api/settings?p=' + encodeURIComponent(P), {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(patch),
  });
  const j = await r.json();
  if (!j.ok) { toast('❌ ' + (j.why||'保存失败')); return; }
  toast('✅ 已保存' + (j.needRestart ? '（密钥需点「重启机器人」才生效）' : '（立即生效）'));
}

// 🔴 设置区的「保存」用**事件委托 + data-save**（不再拼内联 onclick 的引号，那个坑踩过两次）
//
// 🔴🔴 2026-10-11 修一个**用户直接踩到的真 bug**：用户报「参数都改不了，30 改 40 没任何提示、刷新还是 30」。
//   根因：上面 saveOne 的**收尾大括号曾经被吃掉**，于是"注册事件委托"这段代码被吞进了 saveOne 函数体内部。
//   而 saveOne 只能由这个委托触发 ⇒ **自己调自己，永远进不去**：点「保存」既不弹提示、也不发请求，
//   控制台不报错、闸门也全绿（btn-probe 当时只点"用量天数"按钮，从没点过设置区的保存）。
//   ⇒ 教训：监听器的注册必须在**顶层**（模块加载时就生效）；
//      "点一下按钮，看有没有真的发出请求"这类断言是唯一能挡住它的东西（已补进 btn-probe）。
//
// ⚠️ 这里**不再调 load()** —— 页面末尾已有启动用的 try { load(); } catch，
//   再调一次等于每次开页多请求一遍 /api/state（1.5 万行日志，白费）。
document.addEventListener('click', function (ev) {
  var b = ev.target && ev.target.closest && ev.target.closest('button[data-save]');
  if (!b) return;
  saveOne(b.getAttribute('data-save'));
});

// 🆕 2026-10-22 开关类（0/1 参数）：点一下直接保存，不用再点「保存」
document.addEventListener('click', async function (ev) {
  var b = ev.target && ev.target.closest && ev.target.closest('button[data-toggle]');
  if (!b) return;
  var key = b.getAttribute('data-toggle');
  var wasOn = b.getAttribute('aria-pressed') === 'true';
  var next = wasOn ? 0 : 1;
  b.setAttribute('aria-pressed', next ? 'true' : 'false');
  var lab = b.parentNode ? b.parentNode.querySelector('.swlab') : null;
  if (lab) lab.textContent = next ? '开' : '关';
  try {
    var r = await fetch('/api/settings?p=' + encodeURIComponent(P), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [key]: next }),
    });
    var j = await r.json();
    if (!j.ok) throw new Error(j.why || '保存失败');
    toast(next ? '✅ 已开启' : '✅ 已关闭');
  } catch (e) {
    b.setAttribute('aria-pressed', wasOn ? 'true' : 'false');   // 失败回滚，别让界面骗人
    if (lab) lab.textContent = wasOn ? '开' : '关';
    toast('❌ ' + e.message);
  }
});

async function saveSettings(){
  const patch = {};
  for (const inp of document.querySelectorAll('#settings input[data-key]')) {
    const k = inp.dataset.key;
    const v = (inp.value || '').trim();
    if (!v) continue;
    patch[k] = v;
  }
  if (!Object.keys(patch).length) { toast('没有要改的内容'); return; }
  const r = await fetch('/api/settings?p=' + encodeURIComponent(P), {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(patch),
  });
  const j = await r.json();
  if (!j.ok) { toast('❌ ' + (j.why||'保存失败')); return; }
  toast('✅ 已保存' + (j.needRestart ? '（密钥需点「重启机器人」才生效）' : '（立即生效）'));
  load();
}

async function restartBot(){
  if (!(await uiConfirm('现在重启机器人？大约 5 秒内恢复，期间不回复消息。'))) return;
  toast('正在重启…');
  const r = await fetch('/api/restart?p=' + encodeURIComponent(P), { method:'POST' });
  const j = await r.json();
  toast(j.ok ? '✅ 已发出重启' : ('❌ ' + (j.why||'重启失败')));
  setTimeout(()=>load(), 4000);
}

async function setPower(on){
  const r = await fetch('/api/power?p=' + encodeURIComponent(P), {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({on}),
  });
  const j = await r.json();
  if (j.ok) SFX.ok(); else SFX.err();
  toast(j.ok ? ('✅ 已' + (on?'开机':'关机') + '（几秒内生效）') : ('❌ ' + (j.why||'失败')));
  setTimeout(()=>load(), 2500);
}

// 🔴 一个会话（群/私聊）= 一张卡：群信息只出现一次（卡片顶部），下面是这个群的所有消息。
//    （用户 2026-10-05 纠正：每条消息各带一个编辑框"很奇怪而且占地方"。）
// 🆕 2026-10-18：对话页每个群卡片上的"本群开关机"。
//   卡片里用下标（而不是把 scope 拼进 onclick）避免引号/特殊字符出问题。
let GP_SCOPES = [];
async function toggleGroup(ev, gi, want){
  if (ev) { ev.preventDefault(); ev.stopPropagation(); }
  const scope = GP_SCOPES[gi];
  if (!scope) { toast('认不出这个群的 scope'); return; }
  try {
    const r = await fetch('/api/power/group?p=' + encodeURIComponent(P), {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ scope: scope, on: want }),
    });
    const j = await r.json();
    if (!j.ok) { toast('❌ ' + (j.why || '保存失败')); return; }
    toast(want ? '✅ 本群已开机' : '✅ 本群已关机');
    load();
  } catch (e) { toast('❌ 请求失败：' + e.message); }
}

function renderGroups(list, power){
  const el = document.getElementById('convos');
  if (!list || !list.length) { el.innerHTML = '<div class="card"><span>最近没有对话（日志里没解析到 [群]/[私聊] 行）</span></div>'; return; }

  // 按 scope 归组，保持"最先出现的会话排最前"（跟列表顺序一致 = 时间倒序）
  const groups = [];
  const idx = new Map();
  for (const c of list) {
    let g = idx.get(c.scope);
    if (!g) {
      g = { scope:c.scope, kind:c.kind, name:c.groupName,
            groupNo:c.groupNo || '', realId:c.realId || '', msgs:[] };
      idx.set(c.scope, g); groups.push(g);
    }
    g.msgs.push(c);
  }

  // 🆕 2026-10-18：卡片按钮用下标找 scope（避免把 scope 拼进 onclick 的引号里）
  GP_SCOPES = groups.map((g) => g.scope);

  el.innerHTML = groups.map((g, gi) => {    const isPriv = g.kind === 'private';
    const nameVal = /未命名/.test(g.name || '') ? '' : (g.name || '');
    // 🆕 2026-10-18：本群开关机状态（有单独设置听单独设置，否则跟全局）
    const pw = power || {};
    const og = (pw.groups && g.scope && typeof pw.groups[g.scope] === 'object') ? pw.groups[g.scope].on : null;
    const eff = (typeof og === 'boolean') ? og : (pw.on !== false);
    const pwBtn = isPriv ? '' : '<button class="sm ' + (eff ? 'danger' : 'primary') + '"' +
      ' onclick="toggleGroup(event,' + gi + ',' + (eff ? 'false' : 'true') + ')" type="button">' +
      (eff ? '关本群' : '开本群') + '</button>';
    // 卡片标题栏 + 编辑区，塞进 summary 里（点击标题就能收起/展开，跟"原始日志"一个交互）
    const sum = '<summary>' +
        '<span class="gtitle">' + esc(g.name || '未命名') + '</span>' +
        '<span class="tag">' + (isPriv ? '私聊' : '群') + '</span>' +
        '<span class="cnt">' + g.msgs.length + (isPriv ? ' 条（私聊最多 60）' : ' 条（每群最多 60）') + '</span>' +
        pwBtn +
      '</summary>';
    // ⚠️ 编辑框放在 summary **外面** —— 否则点输入框会连带收起卡片
    // ① 群内码：**只读**（用户说"那串乱码对我没啥用，非要写就固定在群昵称旁边或下面独占一行"）
    // ② 输入框：默认空缺，**专门用来填你要看的群号**
    // 🆕 2026-10-23 私聊卡不该提示"群号"（用户截图：私聊卡里写着"群号（自己填…"）
    const noPh = isPriv ? 'QQ 号（自己填，方便你认）' : '群号（自己填，方便你认）';
    const edit = '<div class="gedit">' +
        '<input type="text" placeholder="' + (isPriv ? '备注名（可手改）' : '群名（可手改）') + '" value="' + esc(nameVal) + '" data-g="' + gi + '" data-f="name">' +
        '<input type="text" placeholder="' + noPh + '" value="' + esc(g.groupNo || '') + '" data-g="' + gi + '" data-f="no">' +
        '<button class="sm" onclick="saveGroup(' + gi + ')" type="button">保存</button>' +
      '</div>' +
      (isPriv ? '' : '<div class="gcode">群内码 ' + esc(g.realId || '（认不出）') + '</div>');

    // 🔴 卡内排序（2026-10-06 用户要求反过来）：
    //    原话「**卡片内消息排序方式从上到下是从早到晚，但是这样每次刷新消息都会出现在卡片最下面了，
    //    要去翻，不合理，排序反一下**」⇒ 现在**最新在上**（后端已按此顺序给，直接用不 reverse）。
    //    ⚠️ 每会话 60 条的上限已在**后端按真实群号裁好**，这里不再截断（避免"上面写 60、实际 40"）。
    const msgs = g.msgs.map((c) => {
      const q = '<div class="mtop"><span class="who">' + esc(c.who) + '</span>' +
        '<span class="tm">' + esc(c.time || '') + '</span></div>' +
        '<div class="txt">' + (esc(c.text) || '<span class="hint" style="margin:0">（非文字消息）</span>') + '</div>';
      let dec = '';
      if (c.decision) {
        const isNo = /^不回/.test(c.decision);
        dec = '<div class="dec"><span class="tag ' + (isNo?'no':'yes') + '">' + (isNo?'没回':'回了') + '</span>' + esc(c.decision) + '</div>';
      } else if (!(c.replies && c.replies.length)) {
        dec = '<div class="dec"><span class="tag no">没回</span>（没触发回复条件）</div>';
      }
      const ans = (c.replies && c.replies.length)
        ? c.replies.map(t => '<div class="ans">' + esc(t) + '</div>').join('') : '';
      // 🆕 2026-10-07：处理细节（收到图/动图抽帧/视频跳过…）单独一行、淡淡的 ——
      //    用户问过「都是动图和下载是什么」⇒ ① 从"决策"位置挪出来 ② 已翻成人话
      const notes = (c.notes && c.notes.length)
        ? '<div class="note">' + c.notes.map(t => esc(t)).join(' · ') + '</div>' : '';
      return '<div class="msg">' + q + dec + notes + ans + '</div>';
    }).join('');

    return '<details class="gcard" open>' + sum + edit + '<div class="msgs">' + msgs + '</div></details>';
  }).join('');

  // 把分组结果挂到 window 上，保存时按索引取
  window.__groups = groups;
}

async function saveGroup(gi){
  const g = (window.__groups || [])[gi];
  if (!g) return;
  const wrap = document.querySelectorAll('.gcard')[gi];
  if (!wrap) return;
  const name = (wrap.querySelector('input[data-f=name]').value || '').trim();
  const no = (wrap.querySelector('input[data-f=no]').value || '').trim();
  const aliases = {};
  aliases[g.scope] = { name, no };
  const r = await fetch('/api/groups?p=' + encodeURIComponent(P), {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({aliases}),
  });
  const j = await r.json();
  toast(j.ok ? '✅ 已保存' : ('❌ ' + (j.why||'保存失败')));
  if (j.ok) load();
}

async function sandboxSend(){
  const inp = document.getElementById('sbText');
  const out = document.getElementById('sbOut');
  const text = (inp.value || '').trim();
  if (!text) { toast('先输入要试的话'); return; }
  // 🆕 2026-10-31：等待态改成「思考中扫光 + 2px 不确定进度条」（原来是一行"生成中…"干等着）
  out.innerHTML = '<div class="thinking">正在想怎么说…</div><div class="bar2"><i></i></div>';
  try {
    const r = await fetch('/api/sandbox?p=' + encodeURIComponent(P), {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({text}),
    });
    const j = await r.json();
    if (!j.ok) { out.innerHTML = '<p class="hint">❌ ' + esc(j.why || '失败') + '</p>'; return; }
    const segs = (j.segments && j.segments.length) ? j.segments : [j.text || '(空)'];
    out.innerHTML =
      '<div class="hint">' + (j.isAt ? '（按"被 @ 了"试）' : '（按普通消息试）') +
      ' · ' + j.ms + 'ms · 拆成 ' + segs.length + ' 条</div>' +
      segs.map(t => '<div class="sbreply">' + esc(t) + '</div>').join('');
  } catch (e) {
    out.innerHTML = '<p class="hint">❌ ' + esc(e.message) + '</p>';
  }
}

// 🆕 2026-10-22 骨架屏（初期版）
// 🔴 2026-10-31 改：**主面板三块（额度 / 趋势 / 设置）从这里撤掉**，改由三段式骨架接管（见 skBegin）。
//   原因（照 docs/sl交互+Astr动效skill.md 的反模式）：原来 renderSkeletons() 是**页面一打开就填**，
//   而且用的是 .sk 的 pulse 呼吸 —— ① 接口 100ms 内就回来时会"闪一下"，比不显示更难受；
//   ② 呼吸感读作"卡住了"，扫光才读作"正在加载"。
//   ⇒ 主面板改走：120ms 前什么都不显示 / 过了才出扫光骨架 / 至少活 380ms / 内容 240ms 淡入。
//   ⚠️ 图库 / 梗库 / 直发这三块**保留**（它们是用户点开那一页才 load，且数据量大、本来就慢），
//      但样式统一从 pulse 换成扫光（.sk 的 animation 已改）。
function renderSkeletons() {
  var i, h;
  var g = document.getElementById('ilGrid');
  if (g) {
    h = '';
    for (i = 0; i < 6; i++) {
      h += '<div class="ilcard"><div class="sk" style="width:96px;height:96px;border-radius:10px;flex:0 0 auto"></div>'
        + '<div class="ilmeta"><div class="sk" style="height:13px;width:80%"></div>'
        + '<div class="sk" style="height:11px;width:60%"></div>'
        + '<div class="sk" style="height:11px;width:40%"></div></div></div>';
    }
    g.innerHTML = h;
  }
  var ml = document.getElementById('msgList');
  if (ml) ml.innerHTML = '<div class="sk" style="height:56px;margin:8px 0"></div><div class="sk" style="height:56px;margin:8px 0"></div>';
  var mm = document.getElementById('memeList');
  if (mm) mm.innerHTML = '<div class="sk" style="height:38px;margin:10px 0"></div><div class="sk" style="height:38px;margin:10px 0"></div><div class="sk" style="height:38px;margin:10px 0"></div>';
}

// 分区轮换上淡色（每页一致：第 1 个分区蓝、第 2 紫、第 3 绿、第 4 琥珀、第 5 青）
(function tintSections() {
  var els = document.querySelectorAll('main > section, main > details');
  for (var i = 0; i < els.length; i++) els[i].classList.add('tint-' + (i % 5 + 1));
})();

renderSkeletons();

// 🔴 2026-10-08：toggleAuto() 已随两个按钮一起删除（用户要求），别再往回加。
try { load(); } catch (e) {
  var _e2 = document.getElementById('errbar');
  if (_e2) { _e2.style.display = 'block'; _e2.textContent = '⚠️ 启动失败：' + e.message; }
}
// 🆕 语气示范表格：进页面就把当前生效的那份读出来（没配过则显示"用的是默认"）
try { exLoad(); } catch (e) { /* 读不到不影响别的 */ }
// 🆕 用量趋势：默认画最近 14 天
try { loadUsage(14); } catch (e) { /* 读不到不影响别的 */ }
// 🆕 人设预设：进页面就列出卡片
try { psLoad(); } catch (e) { /* 读不到不影响别的 */ }
// 🔴 分页面（2026-10-06 用户要求「做几个分页面，别全挤在一起」）：
//    同一份 HTML 里给每个区块打了 data-page，这里按 body[data-page] 显隐 + 高亮标签栏。
//    ⚠️ 用 CSS 显隐而不是"多套模板" —— 保证**只有一份模板**（避免又踩"两份拷贝"的坑）。
// ===== 🆕 2026-10-06 语气示范（examples）面板编辑 =====
// 说明：示范决定鱼的语气；存到 data/examples.json，改完即时生效（但会让模型缓存失效一次）。
// ⚠️ 本段**不用模板字符串、不用反引号**（模板里的反引号会把整个 PAGE 截断 —— 白屏事故的根因）。
// 🆕 2026-10-08（用户：「小文字提示中的数字会不会随着设置面板中的修改而跟着改变」）
// 把"示范 N 组"这个数字**用同一份数据**同时写进两处提示：设置页人设框下面 + 示范卡片下面。
// ⚠️⚠️ 时序坑（我第一版就踩了）：load() 和 exLoad() 是两个并发请求，
//    而 load() → renderSettings() 会**重建**设置区的 DOM（把提示节点也重建一遍）——
//    如果此时 exLoad 还没回来，EX 还是空的，就会把"0 组"写进提示 ⇒ 看着像"你没配示范"。
//    ⇒ 用一个 EX_LOADED 标记：**没加载完就不填数字**（宁可先空着），加载完再刷。
var EX = [];
var EX_LOADED = false;
var EX_ROLES = ['', '普通群员', '主人'];

function exRowHtml(it, i) {
  var opts = EX_ROLES.map(function (r) {
    var sel = (String(it.role || '') === r) ? ' selected' : '';
    return '<option value="' + esc(r) + '"' + sel + '>' + (r || '（不标身份）') + '</option>';
  }).join('');
  return '<div class="exrow" data-i="' + i + '">' +
    '<input type="text" data-f="u" value="' + esc(it.u || '') + '" placeholder="群友说…" maxlength="300">' +
    '<input type="text" data-f="a" value="' + esc(it.a || '') + '" placeholder="它回…" maxlength="300">' +
    '<select data-f="role">' + opts + '</select>' +
    '<button class="sm danger" onclick="exDel(' + i + ')" type="button">删</button>' +
    '</div>';
}

function exRender() {
  var el = document.getElementById('exList');
  if (!el) return;
  el.innerHTML = EX.length
    ? EX.map(exRowHtml).join('')
    : '<p class="hint">（现在用的是代码里的默认示范；点「恢复默认」也是它）</p>';
}

// 从 DOM 收集当前表格内容（全空的组自动跳过）
function exCollect() {
  var rows = document.querySelectorAll('#exList .exrow');
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var u = (r.querySelector('[data-f=u]').value || '').trim();
    var a = (r.querySelector('[data-f=a]').value || '').trim();
    var role = (r.querySelector('[data-f=role]').value || '').trim();
    if (!u && !a) continue;
    var o = { u: u, a: a };
    if (role) o.role = role;
    out.push(o);
  }
  return out;
}

function exNote(t, warn) {
  var n = document.getElementById('exNote');
  // ⚠️ 原来这里写行内 style.color = '#fca5a5' ⇒ 改成挂类（颜色走变量，两套主题自动适配）
  if (n) { n.textContent = t || ''; n.className = 'hint' + (warn ? ' warn' : ''); }
}

// 🆕 2026-10-08（用户：「小文字提示中的数字会不会随着设置面板中的修改而跟着改变」）
// 把"示范 N 组"这个数字**用同一份数据**同时写进两处提示：设置页人设框下面 + 示范卡片下面。
// ⚠️ 只在**两个地方都拉完之后**才算数：这个函数挂在 exLoad() 末尾（EX 已就绪），
//    所以 EX.length 就是"当前真正生效的组数"。用户增删示范 → 保存 → exLoad() 重跑 → 两处数字一起变。
function refreshExampleHint() {
  // ⚠️ 数据还没到就**不写数字**（写了就会显示成"0 组"，比空着更容易误导）
  if (!EX_LOADED) return;
  var n = EX.length;
  var txt = n
    ? '当前生效的示范：' + n + ' 组（改完要在下面的「语气示范」里保存后这里才更新）。'
    : '当前生效的示范：0 组（增删后要在下面的「语气示范」里保存）。';
  var a = document.getElementById('exHintInSettings');
  if (a) a.textContent = txt;
}

async function exLoad() {
  try {
    var r = await fetch('/api/examples?p=' + encodeURIComponent(P));
    var j = await r.json();
    EX = (j.status && j.status.items) || [];
    EX_LOADED = true;          // ⚠️ 必须在 refreshExampleHint() 之前置位
    exRender();
    // 🔴 2026-10-08（用户：「恢复默认右边那一行小字删掉」）：
    //    原来这里会常驻一句状态小字（按 fromFile 判断"是改过的版本"还是"是代码默认"）——
    //    表格里摆着的就是当前内容，再挂一行状态小字纯属噪音 ⇒ 不再常驻，
    //    只留"保存中 / 已保存 / 报错"这类**瞬时**提示（列表为空时的说明仍在 exRender() 里）。
    //    ⚠️ 那两句旧文案**连注释里都不留原文** —— 交付出去的脚本里带着它，检索/断言就会误判成"还没删"。
    exNote('');
    // ⚠️ 这行必须**在 EX 赋值之后**（否则填进去的是上一轮的数字）
    refreshExampleHint();
  } catch (e) { exNote('读取失败：' + e.message, true); }
}

function exAdd() { EX = exCollect(); EX.push({ u: '', a: '' }); exRender(); }
function exDel(i) { EX = exCollect(); EX.splice(i, 1); exRender(); }

async function exSave() {
  var items = exCollect();
  if (!items.length) { exNote('一組都没有 —— 想清空的话请点「恢复默认」', true); return; }
  exNote('保存中…');
  try {
    var r = await fetch('/api/examples?p=' + encodeURIComponent(P), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: items }),
    });
    var j = await r.json();
    if (!j.ok) { exNote(j.why || '保存失败', true); SFX.err(); return; }
    EX = (j.status && j.status.items) || [];
    exRender();
    exNote('✅ 已保存 ' + EX.length + ' 组，立刻生效');
    refreshExampleHint();       // 存完立刻把两处"当前生效 N 组"更新掉
    SFX.ok();
    toast('示范已保存（' + EX.length + ' 组）');
  } catch (e) { exNote('保存失败：' + e.message, true); }
}

async function exReset() {
  if (!(await uiConfirm('恢复成代码里的默认示范？你改的那些会被删掉。'))) return;
  try {
    var r = await fetch('/api/examples/reset?p=' + encodeURIComponent(P), { method: 'POST' });
    var j = await r.json();
    if (!j.ok) { exNote(j.why || '恢复失败', true); return; }
    EX = (j.status && j.status.items) || [];
    exRender();
    exNote('✅ 已恢复默认');
    refreshExampleHint();
  } catch (e) { exNote('恢复失败：' + e.message, true); }
}

// ===== 🆕 2026-10-07 点击音效（用户：「点击交互音效什么的」）=====
// 🔴 用 **Web Audio 现场合成**，**不加载任何音频文件**（保持"零依赖、零静态资源"）：
//    一个很短的正弦/三角波 + 极快衰减，音量压得很低（约 0.03），只是"嗒"一下的确认感。
// ⚠️ 浏览器要求"先有用户手势"才能出声 ⇒ 我们在**第一次点击**时才创建 AudioContext（点击本身就是手势）。
// ⚠️ 开关状态存 localStorage；默认**开**（用户明确要了），但他随时能一键关。
var SFX = (function () {
  var ctx = null, on = true;
  try { on = localStorage.getItem('sfx') !== '0'; } catch (e) { on = true; }
  function ac() {
    if (!ctx) {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { ctx = new C(); } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }
  function blip(freq, dur, type, vol) {
    if (!on) return;
    var a = ac(); if (!a) return;
    try {
      var o = a.createOscillator(), g = a.createGain();
      o.type = type || 'triangle';
      o.frequency.value = freq;
      var t = a.currentTime;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol == null ? 0.035 : vol, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g); g.connect(a.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* 出声失败绝不影响功能 */ }
  }
  return {
    click:  function () { blip(880, 0.055, 'triangle', 0.032); },
    tab:    function () { blip(640, 0.07, 'sine', 0.038); },
    open:   function () { blip(520, 0.09, 'sine', 0.03); },
    ok:     function () { blip(784, 0.09, 'sine', 0.05);
                          setTimeout(function () { blip(1175, 0.13, 'sine', 0.042); }, 72); },
    err:    function () { blip(210, 0.17, 'sawtooth', 0.03); },
    isOn:   function () { return on; },
    set:    function (v) {
      on = !!v;
      try { localStorage.setItem('sfx', on ? '1' : '0'); } catch (e) {}
      var b = document.getElementById('sfxBtn');
      if (b) { b.textContent = on ? '🔊' : '🔇'; b.title = on ? '点击音效：开（点我关掉）' : '点击音效：关（点我打开）'; }
      return on;
    },
  };
})();

// 全局点击音（事件委托，只挂一次）：按钮/标签/折叠标题 各响一种
document.addEventListener('click', function (ev) {
  var t = ev.target;
  if (!t || !t.closest) return;
  if (t.closest('#sfxBtn')) return;                       // 开关自己处理
  if (t.closest('#themeSeg')) return;                     // 主题开关自己处理（它会响 click）
  if (t.closest('#tabs a')) { SFX.tab(); return; }
  if (t.closest('button, a')) { SFX.click(); return; }
}, true);

// 折叠展开/收起时响一声（keyboard 操作也覆盖）
document.addEventListener('toggle', function (ev) {
  if (ev.target && ev.target.tagName === 'DETAILS') SFX.open();
}, true);

// 音效开关按钮（本脚本在 body 末尾，此时按钮已经存在）
(function () {
  var b = document.getElementById('sfxBtn');
  // ⚠️ 防一手：非浏览器环境（自测的 vm 沙箱）里元素桩可能没有 addEventListener ⇒ 不能让它抛错
  if (!b || typeof b.addEventListener !== 'function') return;
  SFX.set(SFX.isOn());
  b.addEventListener('click', function () {
    var now = SFX.set(!SFX.isOn());
    if (now) SFX.click();               // 打开时给一声，让用户听到效果
  });
})();

// ===== 🆕 2026-10-07 用量趋势（用户要的"用量趋势曲线"）=====
// 纯 CSS 柱状图（不引图表库、零依赖）：高度按"这批里的最大值"归一化。
// ⚠️ 只用字符串拼接，**不用模板字符串/反引号**（模板里的反引号会把 PAGE 截断 —— 白屏事故根因）。
var USE_LIMIT = 1600;      // 每日次数上限（**初值只是兜底**，每次 load() 都会用 /api/state 的生效值刷新）
var USE_DAILY = 3;         // 每日金额上限（同上）
var lastUsageDays = 14;    // 用户当前选的趋势区间（额度刷新时按原区间重画）

// 🔴 2026-10-07（用户：「这 1600 不会跟着改」）：把"生效值"灌进来 ——
//    柱状图的黄/红阈值、以及那段说明文字里的数字，**都必须跟着设置页走**。
function applyLimits(b) {
  if (!b) return;
  var lim = Number(b.dailyCallLimit);
  if (lim > 0) USE_LIMIT = lim;
  var day = Number(b.dailyLimit || b.dailyLimitYuan);      // 金额上限（/api/state 里叫 dailyLimit）
  if (day > 0) USE_DAILY = day;
  var a = document.getElementById('useLimitTxt');
  if (a) a.textContent = USE_LIMIT + ' 次';
  // 🆕 2026-10-08：颜色说明里也要用生效值（黄=80%、红=撞满），否则写死又会"不跟着改"
  var a2 = document.getElementById('useLimitTxt2');
  if (a2) a2.textContent = USE_LIMIT + ' 次';
  var a3 = document.getElementById('useLimitTxt3');
  if (a3) a3.textContent = USE_LIMIT + ' 次';
}

function renderUsage(days) {
  var el = document.getElementById('useChart');
  if (!el) return;
  if (!days || !days.length) { el.innerHTML = '<p class="hint">还没有数据（机器人每 10 分钟记一笔）</p>'; return; }
  // 🔴 2026-10-08 用户拍板（原话）：「**顶不顶格无所谓，只要所有柱子按比例长度就可以了，
  //    要确保有新的最大值进入表格时不会被卡片固定高度挡住**」
  //    ⇒ 归一化基准 = **本批最大值**（不是日上限）。理由：
  //      · 按日上限（3000）算的话，实际只有 800~1300 ⇒ 柱子全被压成 27~43%，看着又矮又分不出差别；
  //      · 按本批最大值算 ⇒ 最高那根满格，其余**严格等比**，高低一眼可比。
  //    ⚠️ 这样图就只回答"哪天多哪天少"，**不再回答"离上限还有多远"**（那是"日额度 ¥3"那行的活）。
  //    ⚠️ "新最大值进表格被挡住"这个担心由**结构**兜住，不靠算：
  //       柱高是相对**固定高度绘图区 .uplot** 的百分比，最大值恒为 100%，且绘图区 overflow:hidden
  //       ⇒ 数学上不可能溢出卡片。（theme-audit 里有一条断言专门锁这件事，见"柱高不超绘图区"。）
  var dataMax = 1;
  for (var i = 0; i < days.length; i++) { var c = Number(days[i].calls) || 0; if (c > dataMax) dataMax = c; }
  var today = days[days.length - 1].date;
  var bars = days.map(function (d) {
    var calls = Number(d.calls) || 0;
    var pct = (calls / dataMax) * 100;                  // 严格按比例；保留小数，避免取整把比例弄歪
    var cls = (calls >= USE_LIMIT) ? 'over' : (calls >= USE_LIMIT * 0.8 ? 'hot' : '');
    var isToday = (d.date === today) ? ' today' : '';
    return '<div class="ubar' + isToday + '" title="' + d.date + '：' + calls + ' 次 · ¥' + Number(d.spent).toFixed(2) + '">' +
      '<u>' + (calls || '') + '</u>' +
      '<div class="uplot"><i class="' + cls + '" style="height:' + pct + '%"></i></div>' +
      '<span>' + d.md + '</span>' +
      '</div>';
  }).join('');
  el.innerHTML = '<div class="ubars">' + bars + '</div>';
}

async function loadUsage(n) {
  lastUsageDays = Number(n) || lastUsageDays || 14;      // 记住用户选的区间（额度刷新时原样重画）
  skBegin('useChart', 157, 5);                           // 🆕 柱状图也走三段式骨架
  try {
    var r = await fetch('/api/usage?days=' + lastUsageDays + '&p=' + encodeURIComponent(P));
    var j = await r.json();
    await skEnd('useChart', function () { renderUsage(j.days || []); });
    var sum = 0;
    (j.days || []).forEach(function (d) { sum += d.calls; });
    var note = document.getElementById('useNote');
    // 🆕 2026-10-23 用户：「这个花的钱删掉」⇒ 只留调用次数（金额看下面的额度卡/官方账单）
    if (note) note.textContent = '这 ' + (j.days || []).length + ' 天：' + sum + ' 次调用';
  } catch (e) {
    skAbort();
    var el = document.getElementById('useChart');
    if (el) el.innerHTML = '<p class="hint">读取失败：' + esc(e.message) + '</p>';
  }
}

// ===== 🆕 2026-10-07 人设预设（用户要的「存成预设卡片，点卡片切换」）=====
// ⚠️ 只用字符串拼接，不用模板字符串/反引号（模板里的反引号会把 PAGE 截断）
async function psApi(payload) {
  const opt = payload ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) } : {};
  const r = await fetch('/api/presets?p=' + encodeURIComponent(P), opt);
  return await r.json();
}

function renderPresets(j) {
  const el = document.getElementById('psList');
  if (!el) return;
  const items = (j && j.items) || [];
  if (!items.length) {
    el.innerHTML = '<p class="hint">还没有预设。点上面的按钮，把<b>现在这套性格</b>存成第一张卡片。</p>';
    return;
  }
  el.innerHTML = '<div class="psgrid">' + items.map(function (it) {
    const on = it.active ? ' on' : '';
    const tag = it.active ? '<span class="ptag">● 正在使用</span>' : '<span class="pmeta">点一下切到它</span>';
    // 🔴 空人设 = "用代码里的默认人设" ⇒ 显示「用默认（646 字）」，别显示成"0 字"
    //    （用户看到"人设 0 字"直接问「为什么人设 0 字」—— 那是我的显示没讲清楚）
    const pTxt = it.usesDefault
      ? '人设 <b>用默认</b>（' + it.personaEffectiveChars + ' 字）'
      : '人设 <b>' + it.personaChars + ' 字</b>';
    return '<div class="pcard2' + on + '" data-ps="' + esc(it.id) + '" data-psname="' + esc(it.name) + '">' +
      '<b>' + esc(it.name) + '</b>' +
      '<div class="pmeta">' + pTxt + ' · 示范 ' + it.exampleCount + ' 组<br>' +
        esc(it.preview || '（空）') + '…</div>' +
      '<div class="prow">' + tag +
        '<span style="flex:1"></span>' +
        '<button class="sm" data-psrename="' + esc(it.id) + '" type="button">改名</button>' +
        '<button class="sm danger" data-psdel="' + esc(it.id) + '" type="button">删</button>' +
      '</div></div>';
  }).join('') + '</div>';
}

async function psLoad() {
  try {
    renderPresets(await psApi(null));
  } catch (e) {
    const el = document.getElementById('psList');
    if (el) el.innerHTML = '<p class="hint">读取失败：' + esc(e.message) + '</p>';
  }
}

async function psCapture() {
  const inp = document.getElementById('psName');
  const name = inp ? inp.value.trim() : '';
  try {
    const j = await psApi({ action: 'capture', name: name });
    if (!j.ok) { showErr(j.why || '存失败'); return; }
    if (inp) inp.value = '';
    showErr('');
    renderPresets(j.status);
  } catch (e) { showErr('存失败：' + e.message); }
}

async function psActivate(id) {
  try {
    const j = await psApi({ action: 'activate', id: id });
    if (!j.ok) { showErr(j.why || '切换失败'); return; }
    showErr('');
    renderPresets(j.status);
    // 🔴 2026-10-07 修（用户：「这里还是13条，不匹配」）：
    //   切换预设会同时改**人设**和**示范**，但原来只刷设置区（人设/额度/对话），
    //   **没刷语气示范表** ⇒ 表格停在旧内容（他看到的"13 条"就是这么来的 —— 文件其实是 14 条）。
    //   ⇒ 三个都要刷：设置区（含人设框）+ 示范表 + 预设卡片。
    try { load(); } catch (e) { /* 忽略 */ }
    try { exLoad(); } catch (e) { /* 忽略 */ }
  } catch (e) { showErr('切换失败：' + e.message); }
}

async function psRename(id, old) {
  const n = await uiPrompt('预设名字：', old || '');
  if (n === null) return;
  try {
    const j = await psApi({ action: 'rename', id: id, name: n });
    if (!j.ok) { showErr(j.why || '改名失败'); return; }
    showErr('');
    renderPresets(j.status);
  } catch (e) { /* 忽略 */ }
}

async function psRemove(id) {
  try {
    const j = await psApi({ action: 'remove', id: id });
    if (!j.ok) { showErr(j.why || '删除失败'); return; }
    showErr('');
    renderPresets(j.status);
  } catch (e) { /* 忽略 */ }
}

// 预设卡片的点击：点卡片 = 切换；点"改名/删" = 不切换（事件委托）
document.addEventListener('click', async function (ev) {
  var t = ev.target;
  if (!t || !t.closest) return;
  var del = t.closest('[data-psdel]');
  if (del) {
    ev.stopPropagation();
    if (await uiConfirm('删掉这个预设？（不影响当前正在用的人设）')) psRemove(del.getAttribute('data-psdel'));
    return;
  }
  var rn = t.closest('[data-psrename]');
  if (rn) {
    ev.stopPropagation();
    var card = rn.closest('.pcard2');
    psRename(rn.getAttribute('data-psrename'), card ? card.getAttribute('data-psname') : '');
    return;
  }
  var c = t.closest('[data-ps]');
  if (c && !c.classList.contains('on')) psActivate(c.getAttribute('data-ps'));
});

// ===== 🆕 2026-11-28 设置页：左侧目录跳转 + 滚动高亮 + 参数搜索 =====
//   为什么用事件委托：目录项是**静态**的，但被跳转的节点（#settings 里的四组）是
//   renderSettings 异步写进去的 —— 提前绑 onClick 会在内容还没渲染时绑到空气上。
(function initSetNav(){
  function jumpTo(id){
    var el = document.getElementById(id);
    if (!el) return;
    var top = el.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop || 0) - 88;
    if (top < 0) top = 0;
    try { window.scrollTo({ top: top, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, top); }
  }
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var a = t.closest('[data-jump]');
    if (!a) return;
    ev.preventDefault();
    jumpTo(a.getAttribute('data-jump'));
  });
  // 滚动高亮：取"已滚过顶部 90px 的最后一节"
  var ticking = false;
  function spy() {
    ticking = false;
    var links = document.querySelectorAll('#setNavList a');
    var best = null, bestTop = -1e9;
    for (var i = 0; i < links.length; i++) {
      var el = document.getElementById(links[i].getAttribute('data-jump'));
      if (!el) continue;
      var top = el.getBoundingClientRect().top - 90;
      if (top <= 0 && top > bestTop) { bestTop = top; best = links[i]; }
    }
    // 还在第一屏（没有任何一节滚过顶部）时，高亮第一节 —— 否则目录看起来"一个都没选中"
    if (!best) best = links[0];
    if (!best) return;
    for (var j = 0; j < links.length; j++) links[j].className = (links[j] === best) ? 'on' : '';
  }
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    setTimeout(spy, 60);
  }, { passive: true });
  // 首屏也要高亮一次（不然要滚一下才亮，看着像没选中）
  setTimeout(spy, 400);
  setTimeout(spy, 1200);

  // 参数搜索：只过滤 #settings 里的 .setitem（用现成的 data-search：标题 + 说明）
  var q = document.getElementById('setQ');
  if (q) q.addEventListener('input', function () {
    var kw = (q.value || '').trim().toLowerCase();
    var items = document.querySelectorAll('#settings .setitem');
    var first = null;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var hay = ((it.getAttribute('data-search') || '') + ' ' + (it.textContent || '')).toLowerCase();
      var hit = !kw || hay.indexOf(kw) >= 0;
      it.style.display = hit ? '' : 'none';
      if (hit && !first) first = it;
    }
    var secs = document.querySelectorAll('#settings .setsec');
    for (var j = 0; j < secs.length; j++) {
      var kids = secs[j].querySelectorAll('.setitem');
      var any = false;
      for (var k = 0; k < kids.length; k++) { if (kids[k].style.display !== 'none') { any = true; break; } }
      secs[j].style.display = any ? '' : 'none';
    }
    var setEl = document.getElementById('settings');
    if (setEl) setEl.classList.toggle('set-filtering', !!kw);
    var empty = document.getElementById('setEmpty');
    if (empty) empty.style.display = (kw && !first) ? '' : 'none';
    if (kw && first) {
      var top = first.getBoundingClientRect().top + (window.pageYOffset || 0) - 100;
      if (top < 0) top = 0;
      try { window.scrollTo({ top: top, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, top); }
    }
  });
})();

// ============================================================
//  🆕 2026-12-04 页内二级 Tab（C · 密集 Tab 版式）
//
//  为什么这么做：概览原来是「4 个 section 竖着排在一条长滚」里，梗库也是
//  「导入区 + 列表」上下堆。用户要从头滚到尾才知道有什么。
//  ⇒ 每条一级页再分 2~3 个二级分区，点一下就换，"滚到底"的问题消失。
//
//  ⚠️ 三个实现约束：
//    ① 显隐**只用 style 末尾那两条 CSS 规则**做，JS 只负责切 hidden 属性；
//    ② 图库不新造按钮 —— 它页内本来就有「使用中/已禁用/全部」三个筛选按钮，
//       这里**把它们搬进 Tab 条**（事件绑在 id 上，挪 DOM 不会丢监听）；
//    ③ 选中的 Tab 记在 localStorage，刷新后回到原分区（否则每次刷新都跳回第一个）。
// ============================================================
var TAB_DEFS = {
  overview: ['总览', '用量趋势', '最近消息'],
  memes: ['列表', '导入', '统计']
};
var CUR_TAB = 0;

function _tabPage() { return document.body.getAttribute('data-page') || ''; }

function applyTabs() {
  var page = _tabPage();
  var secs = document.querySelectorAll('main > [data-page="' + page + '"][data-tab]');
  for (var i = 0; i < secs.length; i++) {
    if (Number(secs[i].getAttribute('data-tab')) === CUR_TAB) secs[i].removeAttribute('hidden');
    else secs[i].setAttribute('hidden', '');
  }
  var panes = document.querySelectorAll('main > [data-page="' + page + '"] [data-tabpane]');
  for (var j = 0; j < panes.length; j++) {
    if (Number(panes[j].getAttribute('data-tabpane')) === CUR_TAB) panes[j].removeAttribute('hidden');
    else panes[j].setAttribute('hidden', '');
  }
}

function setTab(i) {
  CUR_TAB = Number(i) || 0;
  var page = _tabPage();
  var btns = document.querySelectorAll('#pgtabs button');
  for (var k = 0; k < btns.length; k++) {
    var on = Number(btns[k].getAttribute('data-i')) === CUR_TAB;
    btns[k].className = on ? 'on' : '';
    btns[k].setAttribute('aria-selected', on ? 'true' : 'false');
  }
  applyTabs();
  try { localStorage.setItem('pgtab:' + page, String(CUR_TAB)); } catch (e) {}
  try { window.scrollTo(0, 0); } catch (e) {}
}

function initTabBar() {
  var bar = document.getElementById('pgtabs');
  if (!bar) return;
  var page = _tabPage();

  // 图库：把页内已有的三个筛选按钮搬上来（不新建按钮，避免两处状态打架）
  if (page === 'imglib') {
    var order = ['ilTabApproved', 'ilTabRejected', 'ilTabAll'];
    var moved = 0;
    for (var n = 0; n < order.length; n++) {
      var b = document.getElementById(order[n]);
      if (b && b.parentNode !== bar) { b.className = ''; bar.appendChild(b); moved++; }
    }
    bar.className = moved ? 'on' : '';
    return;
  }

  var defs = TAB_DEFS[page];
  if (!defs) { bar.innerHTML = ''; bar.className = ''; return; }
  var html = '';
  for (var i = 0; i < defs.length; i++) {
    html += '<button type="button" role="tab" data-i="' + i + '" onclick="setTab(' + i + ')">' + esc(defs[i]) + '</button>';
  }
  bar.innerHTML = html;
  bar.className = 'on';
  var saved = 0;
  try { saved = Number(localStorage.getItem('pgtab:' + page)) || 0; } catch (e) {}
  if (!(saved >= 0 && saved < defs.length)) saved = 0;
  setTab(saved);
}

function initPages(){
  document.body.setAttribute("data-page", CUR);
  var tabs = document.querySelectorAll("#tabs a");
  for (var i = 0; i < tabs.length; i++) {
    var t = tabs[i];
    // 🔴 每个标签的链接要在**运行时**拼（密码要 encodeURIComponent 一次）
    //    之前写成字面文本 '?p=" + encodeURIComponent(P) + "' ⇒ 点不动、还被当非法页码
    t.setAttribute("href", "?p=" + encodeURIComponent(P) + "&page=" + t.getAttribute("data-tab"));
    if (t.getAttribute("data-tab") === CUR) t.className = "on";
  }
  // 🆕 2026-11-28 C 冷色版式：顶栏 = 当前页名 + 一句副标题（原来顶栏只有一个写死的站名）
  var PAGE_TITLES = {
    overview: ['概览', '额度、用量与开关机'],
    chat:     ['对话', '最近上下文，发群之前先看一眼'],
    settings: ['设置', '参数、人设与试聊'],
    imglib:   ['图库', '让 bot 在合适的情景自己配图'],
    memes:    ['梗库', '文件导入制，只读浏览'],
    send:     ['直发', '以机器人身份发到指定群'],
    raw:      ['日志', '排查用，平时不用看']
  };
  var pt = PAGE_TITLES[CUR] || ['控制台', ''];
  var pT = document.getElementById('pgTitle'), pS = document.getElementById('pgSub');
  if (pT) pT.textContent = pt[0];
  if (pS) pS.textContent = pt[1];
  // 🔴 2026-10-08：原来这里给 #fnote 写"设置页/对话页/日志页"的行内说明，但 #fnote 挂在概览页容器里
  //    ⇒ 那几句在任何页面上都不会显示（死代码）。随刷新按钮一起删掉。
  //    📌 其中「对话页稍后会加搜索框」是个**待办**（不是已完成功能），已挪进记忆里记着。
}

// 🆕 2026-10-07：**显式调用**（原来写成 (function initPages(){ … })()
// ⇒ 只要有人拿 function initPages(){ 当锚点插代码，就会被那个前导的 ( 包进括号里 ⇒ 语法错。
//   这个坑今天踩了三次（黑屏、白屏之外的那两次"Unexpected token var"），所以直接拆掉这层壳。）
// ===== 🆕 2026-10-22 直发页：以机器人身份发消息 + 撤回 =====
var MSG_BUSY = false;
function msgApi(path, opts){
  var u = path + (path.indexOf('?') >= 0 ? '&' : '?') + 'p=' + encodeURIComponent(P);
  return fetch(u, opts).then(function(r){ return r.json(); });
}
function msgRender(items){
  var box = document.getElementById('msgList');
  if (!box) return;
  if (!items || !items.length) { box.innerHTML = '<p class="hint" style="margin:0">还没有发送记录。</p>'; return; }
  box.innerHTML = items.map(function(it){
    var t = new Date(it.ts || 0);
    var tm = ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2);
    var dt = (t.getMonth() + 1) + '-' + t.getDate() + ' ' + tm;
    var btn = it.recalled
      ? '<span class="hint" style="margin:0">已撤回</span>'
      : '<button type="button" data-recall="' + esc(it.id) + '">撤回</button>';
    return '<div class="msgitem"><div class="msgbody">'
      + '<div class="msgmeta">' + esc(it.name || '') + ' · ' + dt + '</div>'
      + '<div class="msgtext' + (it.recalled ? ' recalled' : '') + '">' + esc(it.content || '') + '</div>'
      + '</div>' + btn + '</div>';
  }).join('');
}
function msgLoad(withGroups){
  if (withGroups) {
    var all = document.getElementById('msgShowAll');
    var q = (all && all.checked) ? '&all=1' : '';
    msgApi('/api/panel-groups' + q).then(function(j){
      var sel = document.getElementById('msgGroup');
      if (!sel) return;
      var gs = (j && j.groups) || [];
      sel.innerHTML = gs.length
        ? gs.map(function(g){
            var tag = g.lastSeen ? '' : '（久未出现）';
            return '<option value="' + esc(g.openid) + '">' + esc(g.name + tag) + '</option>';
          }).join('')
        : '<option value="">（最近没有活跃的群）</option>';
    }).catch(function(){});
  }
  msgApi('/api/panel-sent').then(function(j){ msgRender(j && j.items); }).catch(function(){});
}
function msgSend(){
  var sel = document.getElementById('msgGroup');
  var ta = document.getElementById('msgText');
  var openid = sel && sel.value;
  var content = ta && ta.value;
  if (!openid) { toast('没有可发的群'); return; }
  if (!content || !content.trim()) { toast('先写内容'); return; }
  if (MSG_BUSY) return;
  MSG_BUSY = true;
  var btn = document.getElementById('msgSendBtn');
  if (btn) { btn.disabled = true; btn.textContent = '发送中…'; }
  msgApi('/api/panel-send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ openid: openid, content: content }),
  }).then(function(j){
    if (j && j.ok) { if (ta) ta.value = ''; toast('已发送'); msgLoad(false); }
    else toast('发送失败：' + ((j && j.why) || '未知原因'));
  }).catch(function(e){ toast('发送失败：' + e.message); })
    .finally(function(){
      MSG_BUSY = false;
      if (btn) { btn.disabled = false; btn.textContent = '发送'; }
    });
}
function msgRecall(id){
  uiConfirm('撤回这条消息？（群里会消失，不可恢复）').then(function(ok){
    if (!ok) return;
    msgApi('/api/panel-recall', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: id }),
    }).then(function(j){
      toast(j && j.ok ? '已撤回' : '撤回失败：' + ((j && j.why) || '未知原因'));
      msgLoad(false);
    }).catch(function(e){ toast('撤回失败：' + e.message); });
  });
}
document.addEventListener('click', function(ev){
  var b = ev.target && ev.target.closest ? ev.target.closest('[data-recall]') : null;
  if (!b) return;
  ev.preventDefault();
  msgRecall(b.getAttribute('data-recall'));
});
if (document.getElementById('msgGroup')) msgLoad(true);

// ===== 🆕 2026-10-22 梗库页 =====
var MEME_BUSY = false;
function memeApi(path, opt) {
  var u = path + (path.indexOf('?') >= 0 ? '&' : '?') + 'p=' + encodeURIComponent(P);
  return fetch(u, opt).then(function (r) { return r.json(); });
}
// 🆕 2026-11-19 导入模式：词库来源 / 条数 / 最后同步时间
function memeMeta() {
  memeApi('/api/memes/meta').then(function (j) {
    var s = document.getElementById('memeStat');
    if (!s || !j) return;
    var src = document.getElementById('memeSrc');
    if (src && j.source) src.textContent = j.source;
    // 🔴 2026-11-19 修：后端字段叫 lastImport（老字段是 lastSync），这里原来只认 lastSync
    //   ⇒ 明明导了 6791 条，页面却显示"还没同步过"（用户截图指出的就是这个）。
    var ts = j.lastImport || j.lastSync || '';
    var when = ts ? new Date(ts).toLocaleString('zh-CN') : '还没导入过';
    var from = String(j.source || '').replace(/^file:/, '');
    s.textContent = '库内 ' + (j.total || 0) + ' 条'
      + (from ? ' · 上次导入的文件：' + from : '')
      + ' · ' + when;
    // 🆕 2026-12-04 统计页签填数（只填接口真给得出来的，别编）
    var t = document.getElementById('memeStatTotal');
    if (t) t.textContent = (j.total || 0).toLocaleString('zh-CN');
    var l = document.getElementById('memeStatLast');
    if (l) l.textContent = ts ? new Date(ts).toLocaleDateString('zh-CN') : '—';
    var srcEl = document.getElementById('memeStatSrc');
    if (srcEl) srcEl.textContent = from ? ('词库来源文件：' + from) : '词库来源：未记录（可能是手动加的条目）';
  }).catch(function () {});
}
// 🆕 2026-11-19 用户：「我的意思是改成astrbot那种完全靠导入的，禁止增删改查之类的，就是用文件导入的方式」
//   ⇒ 面板里**没有增/删/改/浏览**，只有一个动作：导入一个文件（整库替换，导入前自动备份）。
//     所以原来的 memeRender / memeLoad / 编辑 / 停用 / 删除 全部移除。
// 🆕 2026-11-19 只读列表：能看见每一条词条，但没有任何写操作（用户要的是"能看"，不是"能改"）
var MEME_PAGE = { q: "", offset: 0, size: 50, total: 0, busy: false };
// 🆕 2026-12-04 恢复增删改查：一行 = 触发词 + 释义 + 编辑/停用/删除
function memeRowHtml(it) {
  var id = it.id || "";
  var trig = (it.triggers || []).map(function (t) { return '<span class="memetrigger">' + esc(t) + "</span>"; }).join(" ");
  // 🆕 2026-12-04（用户：「货不对板啊」用的就是这一屏）：样张里是**六列密集表格**，
  //   我第一版实现成"一整块卡片行"（释义铺三行、没有接法/命中/状态列）⇒ 密度差一大截。
  //   现在按样张还原：触发词 | 释义 | 接法 | 命中 | 状态 | 操作，释义与接法单行截断（hover 看全）。
  var mean = it.meaning ? esc(it.meaning) : '—';
  var meanTitle = it.meaning ? esc(it.meaning) : '没有释义';
  var rep = it.reply ? esc(it.reply) : '—';
  var cnt = Number(it.count) || 0;
  var on = it.enabled !== false;
  var acts = id
    ? '<button class="sm" type="button" onclick="memeEdit(&quot;' + id + '&quot;)">编辑</button>'
      + '<button class="sm" type="button" onclick="memeToggle(&quot;' + id + '&quot;,' + (on ? 'true' : 'false') + ')">' + (on ? '停用' : '启用') + '</button>'
      + '<button class="sm danger" type="button" onclick="memeDel(&quot;' + id + '&quot;)">删除</button>'
    : '';
  return '<div class="mtr">'
    + '<div class="mtrig">' + trig + '</div>'
    + '<div class="mcell" title="' + meanTitle + '"><span class="mell">' + mean + '</span></div>'
    + '<div class="mreply" title="' + (it.reply ? esc(it.reply) : '没有接法（当背景知识用）') + '"><span class="mell">' + rep + '</span></div>'
    + '<div class="mnum">' + (cnt || '—') + '</div>'
    + '<div class="mstat"><span class="badge ' + (on ? 'ok' : 'off') + '">' + (on ? '启用' : '停用') + '</span></div>'
    + '<div class="mact">' + acts + '</div>'
    + '</div>';
}
// 表头（静态，只在有数据时才显示，见 memeRows）
function memeHeadHtml() {
  return '<div class="mthead">'
    + '<div class="mtrig">触发词</div><div class="mcell">释义</div><div class="mreply">接法</div>'
    + '<div class="mnum">命中</div><div class="mstat">状态</div><div class="mact">操作</div>'
    + '</div>';
}
function memeRows(items) {
  var box = document.getElementById("memeRows");
  if (!box) return;
  if (!items.length) { box.innerHTML = '<p class="hint" style="margin:0">没有匹配的词条</p>'; return; }
  box.innerHTML = memeHeadHtml() + items.map(memeRowHtml).join("");
}
// 简单的 POST 小工具（同页其他分支都是内联 fetch，这里包一下省得重复）
function memePost(path, body) {
  return fetch(path + "?p=" + encodeURIComponent(P), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  }).then(function (r) { return r.json(); });
}
function memeAdd() {
  uiPrompt("触发词（多个用 | 分隔，≤40 字）", "").then(function (t) {
    if (t === null) return;
    t = String(t).trim();
    if (!t) { toast("触发词不能为空"); return; }
    uiPrompt("释义（一句话，可以留空——那就当普通词条）", "").then(function (m) {
      if (m === null) return;
      memePost("/api/memes/add", { trigger: t, meaning: String(m).trim() }).then(function (j) {
        if (j && j.ok) { toast("已新增"); memeLoad(true); }
        else toast((j && j.why) || "新增失败");
      }).catch(function () { toast("新增失败：网络错误"); });
    });
  });
}
function memeEdit(id) {
  var it = (MEME_PAGE.cache || []).filter(function (x) { return x.id === id; })[0];
  uiPrompt("改释义（留空 = 清掉释义）", it ? (it.meaning || "") : "").then(function (m) {
    if (m === null) return;
    memePost("/api/memes/update", { id: id, patch: { meaning: String(m).trim() } }).then(function (j) {
      if (j && j.ok) { toast("已保存"); memeLoad(true); }
      else toast((j && j.why) || "保存失败");
    }).catch(function () { toast("保存失败：网络错误"); });
  });
}
function memeToggle(id, on) {
  memePost("/api/memes/update", { id: id, patch: { enabled: !!on } }).then(function (j) {
    if (j && j.ok) { toast(on ? "已启用" : "已停用"); memeLoad(true); }
    else toast((j && j.why) || "操作失败");
  }).catch(function () { toast("操作失败：网络错误"); });
}
function memeDel(id) {
  uiConfirm("确定删除这条梗？（不能撤销）", "删除").then(function (ok) {
    if (!ok) return;
    memePost("/api/memes/remove", { id: id }).then(function (j) {
      if (j && j.ok) { toast("已删除"); memeLoad(true); }
      else toast((j && j.why) || "删除失败");
    }).catch(function () { toast("删除失败：网络错误"); });
  });
}
function memeLoad(reset) {
  if (MEME_PAGE.busy) return;
  MEME_PAGE.busy = true;
  if (reset) { MEME_PAGE.offset = 0; }
  var box = document.getElementById("memeRows");
  if (reset && box) box.innerHTML = '<p class="hint" style="margin:0">载入中…</p>';
  fetch("/api/memes/list?q=" + encodeURIComponent(MEME_PAGE.q) + "&offset=" + MEME_PAGE.offset + "&limit=" + MEME_PAGE.size + "&p=" + encodeURIComponent(P))
    .then(function (r) { return r.json(); })
    .then(function (j) {
      MEME_PAGE.busy = false;
      if (!j || !j.ok) return;
      MEME_PAGE.total = j.total;
      MEME_PAGE.offset += (j.items || []).length;
      MEME_PAGE.cache = (reset ? [] : (MEME_PAGE.cache || [])).concat(j.items || []);
      if (reset) memeRows(j.items || []);
      else {
        var b = document.getElementById("memeRows");
        if (b) b.insertAdjacentHTML("beforeend", (j.items || []).map(memeRowHtml).join(""));
      }
      var c = document.getElementById("memeCount");
      if (c) c.textContent = "共 " + j.total + " 条" + (MEME_PAGE.q ? "（关键词：" + MEME_PAGE.q + "）" : "") + " · 已显示 " + MEME_PAGE.offset;
      var btn = document.getElementById("memeMoreBtn");
      if (btn) btn.style.display = MEME_PAGE.offset >= j.total ? "none" : "";
      // 🆕 统计页签：这一页载入的条目里启用/停用各多少（诚实口径：只算本页）
      var onEl = document.getElementById("memeStatOn");
      if (onEl) {
        var all = MEME_PAGE.cache || [];
        var on = all.filter(function (x) { return x && x.enabled !== false; }).length;
        onEl.textContent = on + ' / ' + (all.length - on);
      }
    })
    .catch(function () { MEME_PAGE.busy = false; });
}
function memeMore() { memeLoad(false); }
function memePick() {
  var f = document.getElementById('memeFile');
  if (f) f.click();
}
function memeImport(file) {
  if (!file) return;
  var st = document.getElementById('memeStat');
  if (st) st.textContent = '正在导入 ' + file.name + ' …';
  fetch('/api/memes/import?name=' + encodeURIComponent(file.name) + '&p=' + encodeURIComponent(P), {
    method: 'POST', body: file,
  }).then(function (r) { return r.json(); }).then(function (j) {
    if (j && j.ok) {
      toast('✅ 已导入 ' + j.count + ' 条（旧库已备份）');
      if (st) st.textContent = '已导入 ' + j.count + ' 条 · 来源 ' + (j.source || file.name);
      memeMeta();
    } else {
      toast('❌ ' + ((j && j.why) || '导入失败'));
      memeMeta();
    }
  }).catch(function (e) { toast('❌ ' + e.message); memeMeta(); });
}
// 拖拽导入（和图库页同款投放区交互）
document.addEventListener('click', function (ev) {
  var d = ev.target && ev.target.closest ? ev.target.closest('#memeDrop') : null;
  if (d) { ev.preventDefault(); memePick(); }
});
document.addEventListener('keydown', function (ev) {
  if ((ev.key === 'Enter' || ev.key === ' ') && document.activeElement &&
      document.activeElement.id === 'memeDrop') { ev.preventDefault(); memePick(); }
});
(function bindMemeDrop() {
  var drop = document.getElementById('memeDrop');
  var inp = document.getElementById('memeFile');
  if (inp) inp.addEventListener('change', function () { if (inp.files && inp.files[0]) memeImport(inp.files[0]); inp.value = ''; });
  if (!drop) return;
  ['dragenter', 'dragover'].forEach(function (t) {
    drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add('dragging'); });
  });
  ['dragleave', 'drop'].forEach(function (t) {
    drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.remove('dragging'); });
  });
  drop.addEventListener('drop', function (e) {
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) memeImport(f);
  });
})();
if (document.getElementById('memeStat')) memeMeta();
if (document.getElementById('memeRows')) memeLoad(true);
(function bindMemeSearch() {
  var q = document.getElementById('memeQ');
  if (!q) return;
  var timer = null;
  q.addEventListener('input', function () {
    clearTimeout(timer);
    timer = setTimeout(function () { MEME_PAGE.q = (q.value || '').trim(); memeLoad(true); }, 260);
  });
})();

initPages();
// 🆕 2026-12-04：二级 Tab 必须在 initPages 之后（那时 body[data-page] 才设好）
try { initTabBar(); } catch (e) { console.error('[tabs] 初始化失败', e); }

// ===== 🆕 2026-10-08 主题开关的初始化（放在最后：此时所有函数都已定义）=====
// ⚠️ 前面顶栏那段只挂了"点击委托"；这里再 paint 一次是为了保证 aria-pressed 也同步上，
//    而且顺序无所谓（paintTheme 只读 DOM 和 localStorage，不依赖任何接口数据）。
try { paintTheme(); } catch (e) {}

// ============================================================
//  🆕 2026-10-13 图库页（用户需求）
//
//  ── 三条实现要点（都是踩过的坑逼出来的）──
//  ① **上传走"一张一个请求"的裸二进制**，不是把一堆图塞进一个 JSON：
//     面板读请求体有 64KB 上限（防塞爆），JSON+base64 随便几张就超；
//     而且一张失败不该把整批拖死。
//  ② **上传前先在浏览器里压一道**：长边 >1600 或体积 >1.5MB 就重编码成 JPEG(0.85)。
//     好处是省流量、也顺带绕开"手机原图 3~8MB"上传慢的问题。
//     ⚠️ GIF **不压**（重编码会把动图压成静帧，动图就废了）。
//  ③ 传完马上刷新列表 —— 让用户立刻看到 AI 对每张图的理解，再去点「用 / 弃」。
// ============================================================
var IL = { status: 'all', items: [], busy: false };

function ilApi(path, opts) {
  var url = path + (path.indexOf('?') >= 0 ? '&' : '?') + 'p=' + encodeURIComponent(P);
  return fetch(url, opts);
}

async function loadImgLib() {
  var grid = document.getElementById('ilGrid');
  var stat = document.getElementById('ilStat');
  if (!grid) return;
  try {
    var r = await ilApi('/api/imglib');
    if (!r.ok) throw new Error('服务器返回 ' + r.status);
    var j = await r.json();
    IL.items = j.items || [];
    if (stat && j.status) {
      stat.textContent = '使用中 ' + j.status.approved + ' 张 · 已禁用 ' + j.status.rejected
        + ' 张 · 旧待确认 ' + j.status.pending + ' 张　（单张上限 '
        + j.status.maxMB + 'MB，最多 ' + j.status.maxItems + ' 张）';
    }
    renderImgLib();
  } catch (e) {
    grid.innerHTML = '';
    var d = document.createElement('p');
    d.className = 'hint';
    d.textContent = '图库读不出来：' + e.message;
    grid.appendChild(d);
  }
}

function ilThumb(it) {
  var wrap = document.createElement('div');
  wrap.className = 'thumb';
  var img = document.createElement('img');
  img.alt = it.desc || it.id;
  img.loading = 'lazy';
  img.decoding = 'async';
  // 🆕 2026-10-22：decode 完再淡入（配合 .thumb 的骨架动画，避免"一帧一帧"露出来）
  // ⚠️ 监听必须**先挂**、src **后设** —— 反过来时缓存命中的图可能已经 load 完，
  //    事件不会再触发 ⇒ 图永远 opacity:0（白块）。这是最常见的"加载动画吃图"坑。
  var done = function () { wrap.classList.add('loaded'); };
  img.addEventListener('load', function () {
    if (typeof img.decode === 'function') img.decode().then(done).catch(done);
    else done();
  });
  // 🆕 2026-11-28：失败时除了撤骨架，还要**把破图藏掉** —— 否则 alt 文字会顶在缩略图上
  //    （图被删/接口 404 时就会看到「雨天车窗水珠」横在灰块上，很难看；线上缺图也会这样）
  img.addEventListener('error', function () { wrap.classList.add('loaded'); img.style.visibility = 'hidden'; });
  // 🔴 缩略图走接口取字节：**不用 base64 塞进 JSON** —— 几十张图的 base64 会把页面撑爆
  img.src = '/api/imglib/file?id=' + encodeURIComponent(it.id) + '&p=' + encodeURIComponent(P);
  wrap.appendChild(img);
  if (img.complete && img.naturalWidth) done();   // 命中缓存时手动补一次
  return wrap;
}

function ilCard(it) {
  // 🆕 2026-12-04（用户：「我说梗库你就只做梗库是吧」）—— 图库原来还是"一张图一张卡"，
  //   和给用户看过的 C 版样张（缩略图 | 描述 | 大小 | 用过 | 状态 | 操作 六列）不符 ⇒ 改成表格行。
  //   **描述不再是行内 textarea**（塞进表格会挤成一条窄缝），改成「改描述」按钮 → 多行弹窗。
  var row = document.createElement('div');
  row.className = 'ilrow';

  var c1 = document.createElement('div');
  c1.className = 'ilthumbcell';
  c1.appendChild(ilThumb(it));
  // 点缩略图看原图（112px 的方块只够认个大概，用户明确说"太小看不清"）
  c1.onclick = function () { ilLook(it); };
  c1.title = '点一下看大图';
  row.appendChild(c1);

  var c2 = document.createElement('div');
  c2.className = 'ildesc';
  var t = document.createElement('div');
  t.className = 't';
  t.textContent = it.desc || '（还没有描述）';
  t.title = it.desc || '还没有描述';
  c2.appendChild(t);
  row.appendChild(c2);

  var c3 = document.createElement('div');
  c3.className = 'ilnum';
  c3.textContent = (it.bytes / 1024).toFixed(0) + ' KB';
  row.appendChild(c3);

  var c4 = document.createElement('div');
  c4.className = 'ilnum';
  c4.textContent = (it.used || 0) + ' 次';
  row.appendChild(c4);

  var c5 = document.createElement('div');
  c5.className = 'ilst';
  var bd = document.createElement('span');
  bd.className = 'badge ' + (it.status === 'rejected' ? 'off' : 'ok');
  // 2026-12-04 用户：图库不要审核，只有 使用 / 禁用 / 删除 三态
  bd.textContent = it.status === 'rejected' ? '已禁用' : (it.status === 'pending' ? '待确认' : '使用中');
  c5.appendChild(bd);
  row.appendChild(c5);

  var acts = document.createElement('div');
  acts.className = 'ilact';
  var mk = function (label, cls, fn) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = label;
    b.onclick = fn;
    acts.appendChild(b);
    return b;
  };
  mk('改描述', 'sm', function () {
    // 多行 + 宽一点：描述常常是一整句话，单行框只看得见几个字（用户截图指出的就是这个）
    uiModal({
      title: '这张图的描述（AI 挑图就看它）',
      textarea: true,
      rows: 6,
      value: it.desc || '',
      okText: '保存',
      placeholder: '一句话说清：画的是什么、什么情绪/场合适合发。别超过 200 字。'
    }).then(function (v) {
      if (v === null || v === undefined) return;
      var s = String(v).trim();
      if (s === String(it.desc || '')) return;
      it.desc = s;
      ilSaveDesc(it.id, it.status, s);
      renderImgLib();
    }).catch(function () {});
  });
  if (it.status !== 'approved') mk('使用', 'sm primary', function () { ilSet(it.id, 'approved', it.desc || ''); });
  if (it.status !== 'rejected') mk('禁用', 'sm', function () { ilSet(it.id, 'rejected', it.desc || ''); });
  mk('删除', 'sm danger', function () { ilRemove(it.id); });
  row.appendChild(acts);

  return row;
}

function ilLook(it) {
  // 放大看原图（点击缩略图）。点任何地方 / Esc 关闭。
  var mask = document.createElement('div');
  mask.className = 'uilook';
  var img = document.createElement('img');
  img.alt = it.desc || it.id;
  img.src = '/api/imglib/file?id=' + encodeURIComponent(it.id) + '&p=' + encodeURIComponent(P);
  var cap = document.createElement('div');
  cap.className = 'cap';
  cap.textContent = (it.desc || '') + '　·　' + (it.bytes / 1024).toFixed(0) + 'KB（点任意处关闭）';
  mask.appendChild(img);
  mask.appendChild(cap);
  var close = function () {
    document.removeEventListener('keydown', onKey, true);
    if (mask.parentNode) mask.parentNode.removeChild(mask);
  };
  var onKey = function (ev) { if (ev.key === 'Escape') { ev.stopPropagation(); close(); } };
  mask.onclick = close;
  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(mask);
}

function renderImgLib() {
  var grid = document.getElementById('ilGrid');
  if (!grid) return;
  // 🆕 2026-12-04：三个筛选按钮现在就是页内 Tab，得标出当前选中（原来它们从没有选中态）
  var TABOF = { approved: 'ilTabApproved', rejected: 'ilTabRejected', all: 'ilTabAll' };
  for (var tk in TABOF) {
    var tb = document.getElementById(TABOF[tk]);
    if (tb) tb.className = (tk === IL.status) ? 'on' : '';
  }
  grid.innerHTML = '';
  var list = IL.status === 'all' ? IL.items : IL.items.filter(function (x) { return x.status === IL.status; });
  // 待确认的排前面（那是要他动手的）
  list.sort(function (a, b) {
    var w = function (x) { return x.status === 'pending' ? 0 : x.status === 'approved' ? 1 : 2; };
    return w(a) - w(b);
  });
  if (!list.length) {
    var p = document.createElement('p');
    p.className = 'hint';
    p.textContent = IL.status === 'all' ? '图库还是空的 —— 先在上面传几张。' : '这一类里暂时没有图。';
    grid.appendChild(p);
    return;
  }
  // 🆕 2026-12-04：表格化 —— 加表头 + 切容器样式（.iltablewrap 把它从卡片网格变成一行一条）
  grid.classList.add('iltablewrap');
  var head = document.createElement('div');
  head.className = 'ilthead';
  head.innerHTML = '<div>图</div><div>描述</div><div class="ilnum">大小</div>'
    + '<div class="ilnum">用过</div><div class="ilst">状态</div><div class="ilact">操作</div>';
  grid.appendChild(head);
  for (var i = 0; i < list.length; i++) grid.appendChild(ilCard(list[i]));
}

// 🆕 2026-12-04：失焦自动保存描述（状态保持不变，提示语也不一样）
async function ilSaveDesc(id, status, desc) {
  try {
    await ilApi('/api/imglib/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: id, status: status || 'approved', desc: desc }),
    });
    toast('描述已保存');
  } catch (e) { toast('保存失败：' + e.message); }
}

async function ilSet(id, status, desc) {
  try {
    await ilApi('/api/imglib/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: id, status: status, desc: desc }),
    });
    toast(status === 'approved' ? '已启用' : '已禁用');
    await loadImgLib();
  } catch (e) { toast('改状态失败：' + e.message); }
}

async function ilRemove(id) {
  if (!(await uiConfirm('真删掉这张图？（文件也会从服务器上删掉）'))) return;
  try {
    await ilApi('/api/imglib/remove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: id }),
    });
    toast('已删除');
    await loadImgLib();
  } catch (e) { toast('删除失败：' + e.message); }
}

// 上传前压一道（GIF 跳过）
async function ilCompress(file) {
  if (file.type === 'image/gif') return file;
  var MAXEDGE = 1600, MAXBYTES = 1.5 * 1024 * 1024;
  if (file.size <= MAXBYTES) return file;   // 小图原样传，别再重编码（省得掉画质）
  try {
    var bmp = await createImageBitmap(file);
    var scale = Math.min(1, MAXEDGE / Math.max(bmp.width, bmp.height));
    var w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    cv.getContext('2d').drawImage(bmp, 0, 0, w, h);
    var blob = await new Promise(function (res) { cv.toBlob(res, 'image/jpeg', 0.85); });
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' });
  } catch (e) {
    return file;   // 浏览器不支持就原样传（服务端还有 16MB 硬上限兜着）
  }
}

function ilProg(msg) {
  var box = document.getElementById('ilProgress');
  if (!box) return;
  if (msg === null) { box.innerHTML = ''; return; }
  var row = document.createElement('div');
  row.className = 'row';
  row.textContent = msg;
  box.appendChild(row);
}

async function ilUpload(files) {
  if (IL.busy) { toast('上一批还在传'); return; }
  if (!files || !files.length) return;
  IL.busy = true;
  ilProg(null);
  ilProg('共 ' + files.length + ' 张，开始处理…');
  var okN = 0, skipN = 0, failN = 0;
  for (var i = 0; i < files.length; i++) {
    var f = files[i];
    try {
      var out = await ilCompress(f);
      ilProg('（' + (i + 1) + '/' + files.length + '）' + f.name
        + (out.size !== f.size ? ' 压缩 ' + (f.size / 1024).toFixed(0) + 'KB → ' + (out.size / 1024).toFixed(0) + 'KB' : '')
        + '　识别中…');
      var r = await ilApi('/api/imglib/upload?name=' + encodeURIComponent(f.name.slice(0, 40)), {
        method: 'POST',
        headers: { 'Content-Type': out.type || 'application/octet-stream' },
        body: out,
      });
      var j = {};
      try { j = await r.json(); } catch (e) { j = {}; }
      if (r.ok && j.ok) {
        if (j.dup) { skipN++; ilProg('（' + (i + 1) + '/' + files.length + '）' + f.name + '　图库里已经有这张了，跳过'); }
        else { okN++; ilProg('（' + (i + 1) + '/' + files.length + '）' + f.name + '　AI 看到：' + (j.item.desc || '（没看出内容，等下你自己补一句）')); }
      } else {
        failN++;
        ilProg('（' + (i + 1) + '/' + files.length + '）' + f.name + '　失败：' + (j.why || ('HTTP ' + r.status)));
      }
    } catch (e) {
      failN++;
      ilProg('（' + (i + 1) + '/' + files.length + '）' + f.name + '　失败：' + e.message);
    }
  }
  ilProg('结束：入库待确认 ' + okN + ' 张 · 重复跳过 ' + skipN + ' 张 · 失败 ' + failN + ' 张');
  IL.busy = false;
  await loadImgLib();
}

(function initImgLib() {
  // 🔴 2026-10-13：**在 Node / 测试的 vm 沙箱里必须直接退出**。
  //    踩到的：test-brain 会把这段脚本丢进 vm 跑（它补的假 document 只有 getElementById 那几个，
  //    **没有 createElement**）⇒ 图库这段一执行就报 "document.createElement is not a function"，
  //    把整个自测带崩。用"有没有浏览器 API"当开关，比在里面到处 try 干净。
  //    🔴 另外：注释里**绝不能出现反引号** —— 反引号会提前结束 PAGE 的模板字符串，整页语法崩。
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return;
  var drop = document.getElementById('ilDrop');
  var file = document.getElementById('ilFile');
  if (!drop || !file) return;
  var pick = function () { file.value = ''; file.click(); };
  drop.addEventListener('click', pick);
  drop.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); }
  });
  file.addEventListener('change', function () { ilUpload(file.files); });
  ['dragenter', 'dragover'].forEach(function (ev) {
    drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('dragging'); });
  });
  ['dragleave', 'drop'].forEach(function (ev) {
    drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('dragging'); });
  });
  drop.addEventListener('drop', function (e) {
    var fl = e.dataTransfer && e.dataTransfer.files;
    if (fl && fl.length) ilUpload(fl);
  });

  var tabs = [['ilTabAll', 'all'], ['ilTabApproved', 'approved'], ['ilTabRejected', 'rejected']];   // 2026-12-04 去掉 pending（已无待确认概念）
  tabs.forEach(function (t) {
    var el = document.getElementById(t[0]);
    if (el) el.addEventListener('click', function () { IL.status = t[1]; renderImgLib(); });
  });
  loadImgLib();
})();
</script>

<script>
// 🆕 2026-12-04 用户：控制台上大片提示性文字太占地方 ⇒ 概览页把它们收成「?」气泡（悬浮才显示）
(function () {
  try {
    if (document.body.getAttribute('data-page') !== 'overview') return;
    var secs = document.querySelectorAll('section[data-page="overview"]');
    for (var i = 0; i < secs.length; i++) {
      var hs = secs[i].querySelectorAll('.hint');
      for (var j = 0; j < hs.length; j++) {
        (function () {
          var el = hs[j];
          var t = (el.textContent || '').trim();
          if (!t) return;
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'hintdot';
          btn.textContent = '?';
          btn.title = '说明';
          var txt = t;                     // 每个问号绑定自己的那句话（原来用 var 共享 ⇒ 全都弹最后一条）
          // 🆕 2026-12-04：文案**留一份在 DOM 里**（视觉隐藏）——
          //   ① 读屏用户点这个 ? 之前也能读到内容；② btn-probe 的"提示文字"断言还验得着。
          //   原来 textContent 一取走，DOM 里就彻底没有这段字了 ⇒ 探针变红（那是真红）。
          btn.setAttribute('data-tip', txt);
          try {
            var sr = document.createElement('span');
            sr.className = 'sronly';
            sr.textContent = txt;
            btn.appendChild(sr);
          } catch (e2) {}
          btn.addEventListener('click', function (ev) {
            ev.stopPropagation();
            try { uiModal({ title: txt, okText: '知道了' }); } catch (e) { window.alert(txt); }
          });
          el.parentNode.replaceChild(btn, el);
        })();
      }
    }
  } catch (e) { /* 收不起来也不能影响页面 */ }
})();
</script>
</body></html>`;

module.exports = { PAGE };
