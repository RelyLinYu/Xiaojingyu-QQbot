#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""joinreq_card.py —— 画「有人申请加入本群」那张卡片图

由线上私有模块 `joinreq.js` 调用（**joinreq.js 不进公开仓库**，这个画图脚本进仓库，
方便以后调样式）。调用形态：
    python3 joinreq_card.py --json '<payload>' --out /tmp/jr.png
stdout 打 JSON：{"ok":true,"w":760,"h":..}（js 侧拿 w/h 写进 markdown 的 ![](#w #h)）

为什么用图：用户 2026-12-05 要求「把进群监控的文字信息转成图片形式，保留同意/拒绝按钮」。
🔴 官方限制：**按钮只能挂 markdown 消息底部**，所以只能是
   「markdown 正文里塞一张 qqbot-media:// 图」+ keyboard，而不是发纯图消息。

设计沿用项目 UI 规范：白卡 + 细描边 + 大圆角；深蓝灰文字 + 一个强调色 #3576B3；
不用渐变、不用彩色卡边；字号只用 4 档（26 标题 / 18 正文 / 16 标签 / 13 提示）。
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

BG = (255, 255, 255)
INK = (27, 42, 58)
INK2 = (91, 107, 127)
INK3 = (139, 155, 176)
LINE = (215, 226, 239)
ACCENT = (53, 118, 179)

W = 760
PAD = 40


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


def rounded_card(w, h, radius=24):
    S = 4
    img = Image.new('RGBA', (w * S, h * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, w * S - 1, h * S - 1], radius=radius * S, fill=BG + (255,), outline=LINE + (255,), width=S)
    return img.resize((w, h), Image.LANCZOS)


def build(p):
    name = str(p.get('name') or '未知用户')
    rows = []          # (标签, 值, 是否强调)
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

    f_title = font(26, True)
    f_name = font(22, True)
    f_label = font(16)
    f_body = font(18)
    f_note = font(13)

    maxw = W - PAD * 2
    # 先量高度：用一张临时图量文字
    tmp = ImageDraw.Draw(Image.new('RGB', (W, 10)))
    # 标签列对齐：所有值从同一个 x 开始（不然每行参差，看着像没排版）
    labels = ['申请人：'] + [f'{r[0]}：' for r in rows]
    label_w = max(int(tmp.textlength(s, font=f_label)) for s in labels) + 10
    body_lines = []
    for label, val, strong in rows:
        wrapped = wrap(tmp, val, f_body, maxw - label_w)
        body_lines.append((label + '：', wrapped, strong))
    # 申请人也可能很长（昵称），先折行再算高度，否则会溢出卡片
    name_lines = wrap(tmp, name, f_name, maxw - label_w)

    h = PAD + 40 + 12                    # 标题区
    h += len(name_lines) * 32 + 10       # 申请人（可能多行）
    for _, wrapped, _ in body_lines:
        h += len(wrapped) * 28 + 10
    h += 16 + 22 + PAD - 12              # 底部提示

    img = rounded_card(W, h)
    d = ImageDraw.Draw(img)

    # 标题 + 强调色竖条
    d.rounded_rectangle([PAD, PAD + 4, PAD + 4, PAD + 32], radius=2, fill=ACCENT + (255,))
    d.text((PAD + 16, PAD), '入群申请', font=f_title, fill=INK)

    y = PAD + 40 + 12
    d.text((PAD, y), '申请人：', font=f_label, fill=INK3)
    for ln in name_lines:
        d.text((PAD + label_w, y - 3), ln, font=f_name, fill=INK)
        y += 32
    y += 10

    for label, wrapped, strong in body_lines:
        # 标签固定列宽，值统一从 PAD+label_w 开始（多行也对齐）
        d.text((PAD, y), label, font=f_label, fill=INK3)
        for ln in wrapped:
            d.text((PAD + label_w, y - 2), ln, font=f_body, fill=(ACCENT if strong else INK2))
            y += 28
        y += 10

    d.text((PAD, h - PAD - 6), '点下面的「同意」或「拒绝」即可审批', font=f_note, fill=INK3)
    return img


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--json', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    payload = json.loads(a.json) if a.json.strip().startswith('{') else {}
    img = build(payload)
    img.convert('RGB').save(a.out, 'PNG', optimize=True)
    print(json.dumps({'ok': True, 'w': img.width, 'h': img.height}))


if __name__ == '__main__':
    main()
