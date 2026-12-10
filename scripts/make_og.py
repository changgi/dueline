#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Dueline 아이콘·공유 카드(og.png 1200×630)를 만든다. 화면과 같은 팔레트, Pillow 만 사용.

실행: python3 scripts/make_og.py
"""
from __future__ import annotations

import pathlib

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"

SANS = ["/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf", "/usr/share/fonts/truetype/nanum/NanumGothic.ttf"]
SERIF = ["/usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Regular.otf", "/usr/share/fonts/truetype/nanum/NanumMyeongjo.ttf"]
MONO = ["/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"]

PAPER = (243, 241, 234)
CARD = (252, 251, 246)
INK = (22, 24, 30)
DEEP = (42, 48, 80)
DEEP2 = (69, 76, 116)
MUT = (76, 80, 92)
FAINT = (93, 97, 109)
RULE = (201, 200, 189)
SIGNAL = (163, 58, 42)
OCHRE = (150, 96, 26)
GOLD = (248, 240, 219)

NAME = "Dueline"
SUB = "세외수입 부과·징수 점검"
HEAD_1 = "부과는 근거로,"
HEAD_2 = "수납은 번호로"
BODY = "부과 근거 · 산정 검산 · 고지 송달 · 납기 · 체납 독촉 · 분납·유예 · 결손 요건 · 수납 대사"
CHIPS = [("17", "표본 부과"), ("8", "판정 신호"), ("4", "기준 입력"), ("0", "전송")]

SVG = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Dueline">\n'
    '<rect width="64" height="64" rx="13" fill="#2a3050"/>\n'
    '<path d="M17 12h22l8 8v30a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V15a3 3 0 0 1 3-3z" fill="none" stroke="#e6e7f0" stroke-width="3" stroke-linejoin="round"/>\n'
    '<path d="M39 12v8h8" fill="none" stroke="#e6e7f0" stroke-width="3" stroke-linejoin="round"/>\n'
    '<path d="M21 29h16M21 36h11" stroke="#e6e7f0" stroke-width="3" stroke-linecap="round"/>\n'
    '<circle cx="44" cy="46" r="10" fill="#96601a"/>\n'
    '<path d="M39.6 46.2l3 3.1 5.8-6.6" fill="none" stroke="#f8f0db" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>\n'
    '</svg>\n'
)


def _font(paths, size):
    for p in paths:
        if pathlib.Path(p).exists():
            try:
                return ImageFont.truetype(p, size)
            except OSError:
                continue
    return ImageFont.load_default()


def sans(size):
    return _font(SANS, size)


def serif(size):
    return _font(SERIF, size)


def mono(size):
    return _font(MONO, size)


def main() -> int:
    ASSETS.mkdir(parents=True, exist_ok=True)
    (ASSETS / "favicon.svg").write_text(SVG, encoding="utf-8")

    W, H = 1200, 630
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)
    for y in range(0, H, 4):
        d.line([(0, y), (W, y)], fill=(236, 234, 225))
    d.ellipse([-260, -260, 520, 300], fill=(228, 229, 238))
    d.ellipse([840, -180, 1480, 320], fill=(247, 237, 224))

    d.rounded_rectangle([72, 62, 130, 120], radius=13, fill=DEEP)
    d.text((83, 77), "DL", font=sans(24), fill=(232, 234, 244))
    d.text((148, 66), NAME, font=serif(38), fill=DEEP)
    d.text((148, 112), SUB, font=sans(19), fill=FAINT)
    d.text((W - 76, 74), "due line · non-tax revenue", font=mono(17), fill=FAINT, anchor="ra")

    d.text((74, 172), HEAD_1, font=serif(66), fill=INK)
    d.text((74, 256), HEAD_2, font=serif(78), fill=DEEP)

    d.text((78, 376), BODY, font=sans(19), fill=DEEP2)

    d.rounded_rectangle([74, 424, W - 74, 540], radius=14, fill=CARD, outline=RULE, width=1)
    x = 100
    for num, label in CHIPS:
        d.text((x, 440), num, font=serif(36), fill=DEEP)
        d.text((x, 490), label, font=sans(17), fill=FAINT)
        x += 168

    d.rounded_rectangle([W - 316, 442, W - 100, 526], radius=12, fill=GOLD, outline=(216, 197, 150), width=1)
    d.text((W - 292, 452), "표본 80.8 · B", font=sans(24), fill=(122, 90, 18))
    d.text((W - 292, 490), "지적 26건 · 전송 0", font=sans(18), fill=MUT)

    d.text((76, 574), "changgi.github.io/dueline", font=mono(17), fill=FAINT)
    d.text((W - 76, 574), "MIT · KO/EN · 0 bytes sent", font=mono(17), fill=FAINT, anchor="ra")

    img.save(ROOT / "og.png", optimize=True)

    def icon(size: int, path: pathlib.Path):
        icon_img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        di = ImageDraw.Draw(icon_img)
        r = max(2, size // 5)
        di.rounded_rectangle([0, 0, size - 1, size - 1], radius=r, fill=DEEP + (255,))
        w = max(2, size // 20)
        di.polygon([(size * 0.28, size * 0.18), (size * 0.52, size * 0.18), (size * 0.66, size * 0.32),
                    (size * 0.66, size * 0.74), (size * 0.28, size * 0.74)], outline=(230, 232, 242, 255))
        di.line([(size * 0.52, size * 0.18), (size * 0.52, size * 0.32), (size * 0.66, size * 0.32)],
                fill=(230, 232, 242, 255), width=w)
        di.line([(size * 0.35, size * 0.46), (size * 0.59, size * 0.46)], fill=(230, 232, 242, 255), width=w)
        di.line([(size * 0.35, size * 0.56), (size * 0.50, size * 0.56)], fill=(230, 232, 242, 255), width=w)
        cx, cy, rad = size * 0.70, size * 0.71, size * 0.18
        di.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=OCHRE + (255,))
        di.line([(cx - rad * 0.5, cy), (cx - rad * 0.08, cy + rad * 0.4), (cx + rad * 0.55, cy - rad * 0.42)],
                fill=(248, 240, 219, 255), width=max(1, size // 26), joint="curve")
        icon_img.save(path)

    icon(512, ASSETS / "icon-512.png")
    icon(192, ASSETS / "icon-192.png")
    icon(180, ASSETS / "apple-touch-icon.png")
    icon(32, ASSETS / "favicon-32.png")
    print("wrote og.png, favicon.svg, icons")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
