#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""출시 전 점검 하네스 H1~H7.

  H1 파일·발행 메타·KO/EN 사전   H2 표본 엔진 수치   H3 비밀값·개인정보   H4 단위 테스트
  H5 화면 실조작                   H6 디자인 감사      H7 외부 리소스(CDN 0)

빠른 점검(기본): H1·H2·H3·H4·H7
전체 점검: --with-e2e --with-audit  (브라우저 필요)

사용법: python3 harness/check.py [--with-e2e] [--with-audit] [--json 보고서경로]
"""
from __future__ import annotations

import argparse
import json
import os
import pathlib
import re
import struct
import subprocess
import sys
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).resolve().parents[1]
PB: list[tuple[str, str, bool, str]] = []
NODE_BIN = pathlib.Path("/workspace/.node/node-v22.23.5-linux-x64/bin")
NODE = str(NODE_BIN / "node") if (NODE_BIN / "node").exists() else "node"
NODE_PATH = str(NODE_BIN) + ":/workspace/.tools/node/bin"


def ok(key: str, name: str, detail: str = "") -> None:
    PB.append((key, name, True, detail))
    print(f"  ✓ {key} {name}" + (f" — {detail}" if detail else ""))


def bad(key: str, name: str, detail: str = "") -> None:
    PB.append((key, name, False, detail))
    print(f"  ✗ {key} {name}" + (f" — {detail}" if detail else ""))


def png_size(path: pathlib.Path):
    with open(path, "rb") as fh:
        head = fh.read(24)
    if head[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    return struct.unpack(">II", head[16:24])


class Nodes(HTMLParser):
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


def h1_files() -> None:
    need = [
        "index.html", "og.png", "robots.txt", "sitemap.xml", "manifest.webmanifest",
        "assets/app.css", "assets/app.js", "assets/dueline.js",
        "assets/favicon.svg", "assets/favicon-32.png", "assets/apple-touch-icon.png",
        "assets/icon-192.png", "assets/icon-512.png",
        "data/samples.js", "data/i18n-pairs.json", "i18n.js", "README.md", "LICENSE",
        "tests/dueline.test.js",
    ]
    missing = [f for f in need if not (ROOT / f).exists()]
    if missing:
        bad("H1", "필수 파일", ",".join(missing))
    else:
        ok("H1", "필수 파일", f"{len(need)}개")

    html = (ROOT / "index.html").read_text(encoding="utf-8")
    meta_need = [
        'property="og:image"', 'property="og:image:width"', 'property="og:image:height"',
        'rel="canonical"', 'property="og:url"', 'rel="apple-touch-icon"', 'rel="icon"',
        'name="viewport"', 'name="twitter:card"', 'name="theme-color"', "application/ld+json",
    ]
    missing_meta = [m for m in meta_need if m not in html]
    if missing_meta:
        bad("H1", "발행 메타", ", ".join(missing_meta))
    else:
        ok("H1", "발행 메타", "og·canonical·아이콘·viewport·JSON-LD")

    size = png_size(ROOT / "og.png")
    if size == (1200, 630):
        ok("H1", "공유 카드 크기", "1200×630")
    else:
        bad("H1", "공유 카드 크기", str(size))

    sitemap = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
    if "<urlset" in sitemap and "dueline" in sitemap:
        ok("H1", "sitemap", "URL 1건")
    else:
        bad("H1", "sitemap", "형식 오류")

    pairs = json.loads((ROOT / "data/i18n-pairs.json").read_text(encoding="utf-8"))["dict"]
    parser = Nodes()
    parser.feed(html)
    missing_keys = [n for n in dict.fromkeys(parser.nodes) if n not in pairs]
    if missing_keys:
        bad("H1", "KO/EN 사전 커버리지", f"{len(missing_keys)}개 누락 — {missing_keys[0][:40]}")
    else:
        ok("H1", "KO/EN 사전 커버리지", f"{len(set(parser.nodes))}/{len(pairs)} 키")


def h2_engine() -> None:
    script = r"""
import { analyze, parseTable } from './assets/dueline.js';
import { SAMPLE_BAD_KO, SAMPLE_CLEAN_KO, SAMPLE_BAD_EN, SAMPLE_CLEAN_EN } from './data/samples.js';
const bad = analyze(parseTable(SAMPLE_BAD_KO).rows);
const clean = analyze(parseTable(SAMPLE_CLEAN_KO).rows);
const en = analyze(parseTable(SAMPLE_BAD_EN).rows);
const enClean = analyze(parseTable(SAMPLE_CLEAN_EN).rows);
const HEAD = ['번호','부과일','수입과목','부과근거','납부자','수량','단가','금액','납기','고지일','송달','납부일','수납방법','상태','분납·유예','독촉','결손사유','영수번호','비고'];
const base = ['T-1','2026-10-05','사용료','조례 제20조','시험상회','10','50000','500000','2026-10-30','2026-10-06','등기','2026-10-20','계좌','납부','','0','','R-9001',''];
const one = (patch) => {
  const cells = HEAD.map((_, i) => (patch[i] !== undefined ? patch[i] : base[i]));
  return analyze(parseTable(HEAD.join(',') + '\n' + cells.join(',')).rows);
};
const got = {
  badScore: bad.score, badGrade: bad.grade, badFindings: bad.findings.length,
  badCounts: bad.counts, blocked: bad.blocked, improper: bad.stats.improper,
  rate: bad.stats.collectRate, oldest: bad.stats.oldestOverdue,
  cleanScore: clean.score, cleanGrade: clean.grade, cleanFindings: clean.findings.length,
  enScore: en.score, enFindings: en.findings.length, enClean: enClean.score,
  calc: one({ 7: '510000' }).findings.map((f) => f.code)[0],
  weekend: one({ 8: '2026-10-31', 11: '2026-10-28' }).findings.map((f) => f.code)[0],
};
const want = {
  badScore: 80.8, badGrade: 'B', badFindings: 26,
  badCounts: { high: 12, med: 9, low: 5 }, blocked: true, improper: 7,
  rate: 70.5, oldest: 132,
  cleanScore: 100, cleanGrade: 'A+', cleanFindings: 0,
  enScore: 80.8, enFindings: 26, enClean: 100,
  calc: 'calc_mismatch', weekend: 'due_weekend',
};
const eq = (a, b) => {
  if (a && b && typeof a === 'object') {
    const ka = Object.keys(a).sort(), kb = Object.keys(b).sort();
    return ka.length === kb.length && ka.every((k, i) => k === kb[i] && eq(a[k], b[k]));
  }
  return a === b;
};
const diff = Object.keys(want).filter((k) => !eq(got[k], want[k]));
console.log(JSON.stringify({ ok: diff.length === 0, diff, got }));
"""
    (ROOT / ".engine_probe.mjs").write_text(script, encoding="utf-8")
    out = subprocess.run([NODE, str(ROOT / ".engine_probe.mjs")], cwd=ROOT, capture_output=True, text=True, timeout=120)
    (ROOT / ".engine_probe.mjs").unlink(missing_ok=True)
    try:
        data = json.loads(out.stdout.strip().splitlines()[-1])
    except Exception:
        bad("H2", "표본 엔진 수치", (out.stdout + out.stderr).strip()[-160:])
        return
    if data["ok"]:
        ok("H2", "표본 엔진 수치", "bad 80.8 B · clean 100.0 A+ · EN 동일 · 경계 2종")
    else:
        bad("H2", "표본 엔진 수치", "불일치 " + ", ".join(data["diff"]))


def h3_secrets() -> None:
    pats = [
        (re.compile(r"(AKIA[0-9A-Z]{16})"), "AWS 키"),
        (re.compile(r"(ghp_[A-Za-z0-9]{30,})"), "GitHub 토큰"),
        (re.compile(r"(sk-[A-Za-z0-9]{20,})"), "API 키"),
        (re.compile(r"\b\d{6}-?[1-4]\d{6}\b"), "주민등록번호꼴"),
    ]
    hits: list[str] = []
    for path in ROOT.rglob("*"):
        if not path.is_file() or "node_modules" in path.parts or ".git" in path.parts:
            continue
        if path.suffix not in {".js", ".mjs", ".json", ".html", ".css", ".py", ".md", ".txt", ".xml", ".webmanifest"}:
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        for rx, name in pats:
            if rx.search(text):
                hits.append(f"{path.relative_to(ROOT)}:{name}")
    if hits:
        bad("H3", "비밀값·개인정보", ", ".join(hits[:4]))
    else:
        ok("H3", "비밀값·개인정보", "0건")


def h4_tests() -> None:
    env = {"PATH": NODE_PATH, "NODE_OPTIONS": f"--require {ROOT}/scripts/local-dns.cjs"}
    out = subprocess.run(
        [NODE, "node_modules/vitest/vitest.mjs", "run", "--pool=forks", "--reporter=dot"],
        cwd=ROOT, capture_output=True, text=True, timeout=240, env={**os.environ, **env},
    )
    tail = (out.stdout or "").strip().splitlines()
    line = next((l for l in tail if "Tests" in l), tail[-1] if tail else "")
    if out.returncode == 0:
        ok("H4", "단위 테스트", line.strip()[:60])
    else:
        bad("H4", "단위 테스트", line.strip()[:120])


def h7_cdn() -> None:
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    ext = re.findall(r'<(?:script|link|img)[^>]+(?:src|href)="(https?://[^"]+)"', html)
    ext = [u for u in ext if "changgi.github.io" not in u]
    css = (ROOT / "assets/app.css").read_text(encoding="utf-8")
    font = re.findall(r"@import|url\((https?://[^)]+)\)", css)
    if ext or font:
        bad("H7", "외부 리소스", ", ".join((ext + [str(f) for f in font])[:3]))
    else:
        ok("H7", "외부 리소스", "CDN 0 · 자체 폰트 스택")


def h5_e2e() -> None:
    out = subprocess.run([sys.executable, "scripts/e2e_check.py"], cwd=ROOT, capture_output=True, text=True, timeout=600)
    line = next((l for l in reversed(out.stdout.splitlines()) if "통과" in l), "")
    if out.returncode == 0:
        ok("H5", "화면 실조작", line.strip())
    else:
        bad("H5", "화면 실조작", line.strip() or out.stdout[-160:])


def h6_audit() -> None:
    url = "https://changgi.github.io/dueline/"
    out = subprocess.run(
        [sys.executable, "/workspace/scripts/design_17_audit.py", url, "--out-dir", str(ROOT / "reports/d17"), "--no-shots"],
        cwd=ROOT, capture_output=True, text=True, timeout=600,
    )
    m = re.search(r"(\d{2,3}\.\d)\s*([A-F]\+?)", out.stdout)
    if m:
        ok("H6", "디자인 감사(design-17)", f"{m.group(1)} {m.group(2)}")
    else:
        bad("H6", "디자인 감사(design-17)", out.stdout.strip()[-160:])


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--with-e2e", action="store_true")
    ap.add_argument("--with-audit", action="store_true")
    ap.add_argument("--json", default="")
    args = ap.parse_args()

    print("Dueline 출시 전 점검")
    h1_files()
    h2_engine()
    h3_secrets()
    h4_tests()
    h7_cdn()
    if args.with_e2e:
        h5_e2e()
    if args.with_audit:
        h6_audit()

    passed = sum(1 for _, _, o, _ in PB if o)
    print(f"\n{passed}/{len(PB)} 통과")
    if args.json:
        pathlib.Path(args.json).write_text(json.dumps(
            [{"key": k, "name": n, "ok": o, "detail": d} for k, n, o, d in PB], ensure_ascii=False, indent=1), encoding="utf-8")
    return 0 if passed == len(PB) else 1


if __name__ == "__main__":
    sys.exit(main())
