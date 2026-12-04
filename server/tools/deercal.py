#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""deercal.py —— 画「本群的鹿日历」那张图（给 QQ 富媒体消息用）

用户 2026-12-04 的 8 条口径，本文件负责其中 4 条视觉相关的：
  ① 单日上限 999（**已由 deer.js 截断成 '999+' 再传进来**，这里只管画）
  ③ 日历做全：7 列（周一→周日），当月每一天都要出现，不许少格
  ④ 图里用**纯文字「鹿」**，不画 emoji 图标
  ⑧ 鹿了 1 次也打勾

用法：
  python3 deercal.py --json '<payload json>' --out /tmp/deer.png
  payload = { year, month, title, today:'YYYY-MM-DD', marks:{'YYYY-MM-DD':'8'}, totalDays, totalTimes, totalTimesShow }

设计（对齐项目 UI 规范）：
  · 纯白卡片 + 细描边 + 大圆角；**不用渐变、不用彩色卡边**
  · 冷色系（深蓝灰文字 + 一个强调色 #3576B3），彩色面积很小
  · 字号只用 4 档：34 标题 / 22 日期 / 20 表头 / 14 标注
  · 勾是用线画的（不依赖字体里有没有 ✓，CJK 字体里常常没有）
"""
import argparse
import calendar
import json
from datetime import date

from PIL import Image, ImageDraw, ImageFont

# 字体候选：服务器（Noto CJK）与本机（Windows 雅黑）都覆盖 ——
# ⚠️ 2026-12-04 踩过：只写服务器路径时，本地跑出来全是「豆腐块」方框，
#    还以为画错了。多给几个候选，找不到才退到 Pillow 默认字体。
CJK_CANDIDATES = [
    ('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'),
    ('/usr/share/fonts/truetype/noto/NotoSansCJK-Bold.ttc', '/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc'),
    ('C:/Windows/Fonts/msyhbd.ttc', 'C:/Windows/Fonts/msyh.ttc'),
    ('C:/Windows/Fonts/simhei.ttf', 'C:/Windows/Fonts/simsun.ttc'),
]

BG = (255, 255, 255)
INK = (27, 42, 58)          # 主文字：深蓝灰（不用纯黑）
INK2 = (91, 107, 127)       # 次文字
INK3 = (139, 155, 176)      # 弱文字
LINE = (215, 226, 239)      # 描边
ACCENT = (53, 118, 179)     # 强调色（与面板同一支）
TODAY_BG = (238, 243, 249)  # 今天那格的浅底


def font(size, bold=False):
    for bold_path, reg_path in CJK_CANDIDATES:
        order = (bold_path, reg_path) if bold else (reg_path, bold_path)
        for p in order:
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                continue
    return ImageFont.load_default()


def rounded_card(w, h, radius=28):
    """白卡片 + 1px 描边（Pillow 直接画圆角矩形，抗锯齿用 4 倍超采样）"""
    S = 4
    img = Image.new('RGBA', (w * S, h * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, w * S - 1, h * S - 1], radius=radius * S, fill=BG + (255,), outline=LINE + (255,), width=S)
    return img.resize((w, h), Image.LANCZOS)


def draw_check(d, x, y, size, color):
    """画一个勾（不依赖字体里的 ✓ —— CJK 字体经常没有这个字形）"""
    d.line([(x, y + size * 0.55), (x + size * 0.38, y + size * 0.92)], fill=color, width=max(2, size // 6))
    d.line([(x + size * 0.38, y + size * 0.92), (x + size, y + size * 0.06)], fill=color, width=max(2, size // 6))


def build(payload):
    year = int(payload.get('year'))
    mon = int(payload.get('month'))
    title = str(payload.get('title') or '本群 的鹿日历')
    today = str(payload.get('today') or '')
    marks = payload.get('marks') or {}
    total_days = int(payload.get('totalDays') or 0)
    total_show = str(payload.get('totalTimesShow') or '0')

    first_weekday, ndays = calendar.monthrange(year, mon)   # first_weekday: 0=周一
    weeks = (first_weekday + ndays + 6) // 7

    # ---- 尺寸 ----
    W = 940
    PAD = 44
    CELL_W = (W - PAD * 2) // 7          # 7 列做全
    CELL_H = 108
    TOP = PAD + 56 + 40                  # 标题下沿
    WEEK_H = 34
    H = TOP + WEEK_H + weeks * CELL_H + 96

    img = rounded_card(W, H)
    d = ImageDraw.Draw(img)

    # ---- 标题 ----
    d.text((PAD, PAD - 6), f'{year}年{mon}月 - {title}', font=font(34, True), fill=INK)

    # ---- 表头：一 二 三 四 五 六 日（做全 7 列） ----
    heads = ['一', '二', '三', '四', '五', '六', '日']
    for i, h in enumerate(heads):
        tw = d.textlength(h, font=font(20))
        d.text((PAD + i * CELL_W + (CELL_W - tw) / 2, TOP - WEEK_H + 6), h, font=font(20), fill=INK3)

    # ---- 格子 ----
    for idx in range(ndays):
        day = idx + 1
        slot = first_weekday + idx
        col = slot % 7
        row = slot // 7
        x0 = PAD + col * CELL_W
        y0 = TOP + row * CELL_H
        key = f'{year}-{mon:02d}-{day:02d}'

        # 今天：一格浅底（圆角），别的格子不画框
        if key == today:
            d.rounded_rectangle([x0 + 3, y0 + 3, x0 + CELL_W - 3, y0 + CELL_H - 5],
                                radius=12, fill=TODAY_BG + (255,))

        num = str(day)
        nw = d.textlength(num, font=font(22, True))
        d.text((x0 + (CELL_W - nw) / 2, y0 + 12), num, font=font(22, True), fill=INK)

        mark = marks.get(key)
        if mark is not None:
            # 勾 + 「鹿了 N 次」（纯文字，不画 emoji）
            label = f'鹿了 {mark} 次'
            lw = d.textlength(label, font=font(14))
            chk = 15
            gap = 5
            block = chk + gap + lw
            bx = x0 + (CELL_W - block) / 2
            draw_check(d, bx, y0 + 52, chk, ACCENT)
            d.text((bx + chk + gap, y0 + 52), label, font=font(14), fill=ACCENT)

    # ---- 底部汇总 ----
    foot = f'本月总结：累计鹿了 {total_days} 天，共 {total_show} 次'
    fw = d.textlength(foot, font=font(20))
    d.text(((W - fw) / 2, TOP + WEEK_H + weeks * CELL_H + 26), foot, font=font(20), fill=INK2)

    return img


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--json', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    payload = json.loads(a.json if a.json.strip().startswith('{') else '{}')
    img = build(payload)
    img.convert('RGB').save(a.out, 'PNG', optimize=True)
    print('OK', img.width, img.height)


if __name__ == '__main__':
    main()
