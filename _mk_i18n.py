#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""index.html 의 한국어 노드를 영어와 짝지어 data/i18n-pairs.json 과 i18n.js 를 만든다.

사용법: python3 _mk_i18n.py          (누락·불일치 보고)
        python3 _mk_i18n.py --write  (파일 두 개를 쓴다)
"""
from __future__ import annotations

import json
import pathlib
import re
import sys
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).resolve().parent

TITLE_EN = "Dueline — is this bill within its due date?"
META_EN = {
    "og:locale": "en_US",
    "og:title": "Is this bill within its due date?",
    "og:description": "Basis, arithmetic, notice, due date, arrears, deferral, write-off and reconciliation. Eight signals on a non-tax revenue ledger. Never sent.",
    "twitter:title": "Dueline — is this bill within its due date?",
    "twitter:description": "Basis, arithmetic, notice, due date, arrears, deferral, write-off, reconciliation. Eight signals on revenue bills.",
    "og:image:alt": "Dueline screen — eight signals on a non-tax revenue ledger",
}

TR = {i: t for i, t in enumerate(json.loads((ROOT / "data/tr.json").read_text(encoding="utf-8")))}


class P(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.skip = 0
        self.nodes: list[str] = []

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "noscript"):
            self.skip += 1
        for k, v in attrs:
            if k in ("aria-label", "title", "alt", "placeholder") and v and re.search(r"[\uac00-\ud7af]", v):
                self.nodes.append(re.sub(r"\s+", " ", v).strip())

    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript") and self.skip:
            self.skip -= 1

    def handle_data(self, d):
        if self.skip:
            return
        s = re.sub(r"\s+", " ", d).strip()
        if s and re.search(r"[\uac00-\ud7af]", s):
            self.nodes.append(s)


def main() -> int:
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    p = P()
    p.feed(html)
    nodes = list(dict.fromkeys(p.nodes))
    (ROOT / "data/_nodes.json").write_text(json.dumps(nodes, ensure_ascii=False, indent=0), encoding="utf-8")
    missing = [i for i in range(len(nodes)) if i not in TR]
    extra = [i for i in TR if i >= len(nodes)]
    print(f"nodes={len(nodes)} translated={len(TR)} missing={len(missing)} extra={extra}")
    for i in missing[:10]:
        print("  missing", i, nodes[i][:60])
    if missing or extra:
        return 1
    pairs = {nodes[i]: TR[i] for i in range(len(nodes))}
    if "--write" in sys.argv:
        data = {"title_en": TITLE_EN, "meta_en": META_EN, "dict": pairs}
        (ROOT / "data/i18n-pairs.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
        runtime = (ROOT / "data/i18n-runtime.js").read_text(encoding="utf-8")
        out = runtime.replace("__DICT__", json.dumps(pairs, ensure_ascii=False, indent=0))
        out = out.replace("__TITLE_EN__", json.dumps(TITLE_EN, ensure_ascii=False))
        out = out.replace("__META_EN__", json.dumps(META_EN, ensure_ascii=False))
        (ROOT / "i18n.js").write_text(out, encoding="utf-8")
        print("written data/i18n-pairs.json and i18n.js:", len(pairs), "pairs")
    return 0


if __name__ == "__main__":
    sys.exit(main())
