#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""joinreq_card.py —— 画「有人申请加入本群」那张卡片图

由线上私有模块 `joinreq.js` 调用（**joinreq.js 不进公开仓库**，这个画图脚本进仓库，
方便以后调样式）。调用形态：
    python3 joinreq_card.py --json '<payload>' --out /tmp/jr.png
stdout 打 JSON：{"ok":true,"w":740,"h":..}（js 侧拿 w/h 写进 markdown 的 ![](#w #h)）

为什么用图：用户 2026-12-05「把进群监控的文字信息转成图片形式，保留同意/拒绝按钮」。
🔴 官方限制：**按钮只能挂 markdown 消息底部** ⇒ 只能是
   「markdown 正文里塞一张 qqbot-media:// 图」+ keyboard，而不是发纯图消息。

🎨 风格（2026-12-06 用户：「能不能做成和下面那种同风格的，而且你现在做这个是字太小了」）：
   **完全对齐 `#cd/#op` 那张菜单图**（`_srv/ark-joingroup/gen_menu_img.py`）——
   同宽 740、同深色卡片、同亮蓝标题、字号整体上调（标题 34 / 值 30 / 正文 26 / 标签 24 / 提示 20），
   左侧一条 6px 亮蓝竖条，贴 QQ 深色聊天气泡。
"""
import argparse
import json

from PIL import Image, ImageDraw, ImageFont

# 候选字体：服务器（Noto CJK）与本机（Windows 雅黑）
CJK_CANDIDATES = [
    ('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'),
    ('/usr/share/fonts/truetype/noto/NotoSansCJK-Bold.ttc', '/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc'),
    ('C:/Windows/Fonts/msyhbd.ttc', 'C:/Windows/Fonts/msyh.ttc'),
    ('C:/Windows/Fonts/simhei.ttf', 'C:/Windows/Fonts/simsun.ttc'),
]

# 配色 = **直接照搬 `#op` 菜单图**（用户 2026-12-06「改成#op那种蓝色」）：
#   #op 图里就三档色：亮蓝标题 (76,154,255) · 命令蓝 (127,179,255) · 描述白 (222,232,241)
#   映射到这张卡：标题=亮蓝，**所有值=命令蓝**（相当于 #op 的命令列），标签=白（相当于描述列）。
#   这样既和 #op 同构，标签又是白的高对比度（13.7:1），不会再"发灰看不清"。
BG = (18, 22, 28)
CARD = (23, 29, 37)
BORDER = (43, 55, 67)
ACCENT = (76, 154, 255)
# 🔵 2026-12-06 用户：「把申请人/申请时间这一列的字体颜色改成 #op 同款蓝色，
#    同一行后面具体信息的文字保持原来的白色不变」⇒ **标签列=命令蓝、值列=白**（与上一版互换）。
LABEL = (127, 179, 255)         # 标签列（申请人/申请时间/来源…）= #op 那条命令蓝
TEXT = (222, 232, 241)          # 值列 = 白
VALUE_CMD = TEXT                # 值（兼容旧名）
VALUE_STRONG = TEXT             # 强调值也保持白（用户要求"后面具体信息保持原来的白色"）
MUTED = LABEL                   # 标签统一用蓝

W = 740
PAD = 34
HEAD = 76          # 标题区高度（与菜单图一致）
LH = 56            # 一行的高度
LABEL_W = 150      # 标签列宽（值统一从这里开始）
BAR_W = 6          # 左侧亮蓝竖条


def font(size, bold=False):
    for bold_path, reg_path in CJK_CANDIDATES:
        order = (bold_path, reg_path) if bold else (reg_path, bold_path)
        for p in order:
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                continue
    return ImageFont.load_default()


def wrap(d, text, f, maxw):
    """按像素宽度折行（中文没有词边界，逐字累加最稳）"""
    out, cur = [], ''
    for ch in str(text):
        if ch == '\n':
            out.append(cur)
            cur = ''
            continue
        if d.textlength(cur + ch, font=f) > maxw and cur:
            out.append(cur)
            cur = ch
        else:
            cur += ch
    if cur:
        out.append(cur)
    return out or ['']


def build(p):
    name = str(p.get('name') or '未知用户')
    rows = []          # (标签, 值, 是否用亮蓝强调)
    if p.get('applyAt'):
        rows.append(('申请时间', str(p['applyAt']).replace('T', ' ')[:19], False))
    if p.get('source'):
        rows.append(('来源', '被邀请' if p['source'] == 'invited' else '主动申请', False))
    if p.get('verifyMessage'):
        rows.append(('验证消息', str(p['verifyMessage'])[:120], True))
    qa = p.get('qa') or {}
    if qa.get('q') or qa.get('a'):
        rows.append(('问答', f"{qa.get('q', '')} → {qa.get('a', '')}", True))
    if p.get('riskTips'):
        rows.append(('安全提示', str(p['riskTips'])[:120], True))
    if p.get('isBot'):
        rows.append(('注意', '这是机器人账号', True))

    f_title = font(34, True)
    f_name = font(30, True)
    f_label = font(24)
    f_body = font(26)
    f_note = font(20)

    maxw = W - PAD * 2
    tmp = ImageDraw.Draw(Image.new('RGB', (W, 10)))
    body_lines = []
    for label, val, strong in rows:
        body_lines.append((label, wrap(tmp, val, f_body, maxw - LABEL_W), strong))
    name_lines = wrap(tmp, name, f_name, maxw - LABEL_W)

    h = HEAD + 12
    h += len(name_lines) * LH
    for _, wrapped, _ in body_lines:
        h += len(wrapped) * LH
    h += 24 + 18               # 🆕 底部小提示已删（用户 2026-12-06 要求），只留下边距，不留空行

    im = Image.new('RGB', (W, h), BG)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, W - 1, h - 1], radius=20, fill=CARD, outline=BORDER, width=2)
    d.rounded_rectangle([0, 0, BAR_W, h - 1], radius=0, fill=ACCENT)

    d.text((PAD, 26), '入群申请', font=f_title, fill=ACCENT)

    y = HEAD + 12
    d.text((PAD, y + 4), '申请人', font=f_label, fill=MUTED)
    for ln in name_lines:
        d.text((PAD + LABEL_W, y), ln, font=f_name, fill=TEXT)
        y += LH
    for label, wrapped, strong in body_lines:
        d.text((PAD, y + 4), label, font=f_label, fill=MUTED)
        for ln in wrapped:
            d.text((PAD + LABEL_W, y + 2), ln, font=f_body, fill=(VALUE_STRONG if strong else VALUE_CMD))
            y += LH
    return im


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--json', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    payload = json.loads(a.json) if a.json.strip().startswith('{') else {}
    img = build(payload)
    img.save(a.out, 'PNG', optimize=True)
    print(json.dumps({'ok': True, 'w': img.width, 'h': img.height}))


if __name__ == '__main__':
    main()
