import { describe, it, expect } from "vitest";
import { analyze, parseTable, parseMoney, parseDate, toCsv, AXES, CODES } from "../assets/dueline.js";
import { SAMPLE_BAD_KO, SAMPLE_CLEAN_KO, SAMPLE_BAD_EN, SAMPLE_CLEAN_EN } from "../data/samples.js";

const HEAD = ["번호", "부과일", "수입과목", "부과근거", "납부자", "수량", "단가", "금액", "납기", "고지일", "송달", "납부일", "수납방법", "상태", "분납·유예", "독촉", "결손사유", "영수번호", "비고"];
const BASE = {
  0: "T-1", 1: "2026-10-05", 2: "사용료", 3: "공유재산 및 물품 관리법 제20조", 4: "시험상회", 5: "10", 6: "50000",
  7: "500000", 8: "2026-10-30", 9: "2026-10-06", 10: "등기", 11: "2026-10-20", 12: "계좌", 13: "납부",
  14: "", 15: "0", 16: "", 17: "R-9001", 18: "",
};
const row = (over = {}) => {
  const cells = HEAD.map((_, i) => String(over[i] !== undefined ? over[i] : BASE[i]));
  return HEAD.join(",") + "\n" + cells.join(",");
};
const one = (over, opts) => analyze(parseTable(row(over)).rows, opts);
const codes = (r) => r.findings.map((f) => f.code).sort();

describe("표본", () => {
  it("KO 표본 17건 · 80.8 B · 지적 26건", () => {
    const r = analyze(parseTable(SAMPLE_BAD_KO).rows);
    expect(r.rows).toHaveLength(17);
    expect(r.score).toBe(80.8);
    expect(r.grade).toBe("B");
    expect(r.findings).toHaveLength(26);
    expect(r.counts).toEqual({ high: 12, med: 9, low: 5 });
    expect(r.blocked).toBe(true);
    expect(r.stats.improper).toBe(7);
    expect(r.stats.collectRate).toBe(70.5);
    expect(r.stats.overdueCount).toBe(4);
    expect(r.stats.oldestOverdue).toBe(132);
    expect(r.states).toEqual({ paid: 6, late: 2, overdue: 4, writeoff: 3, pending: 2 });
  });

  it("맞는 표본 9건 · 100.0 A+ · 지적 0", () => {
    const r = analyze(parseTable(SAMPLE_CLEAN_KO).rows);
    expect(r.rows).toHaveLength(9);
    expect(r.score).toBe(100);
    expect(r.grade).toBe("A+");
    expect(r.findings).toHaveLength(0);
    expect(r.blocked).toBe(false);
  });

  it("영문 표본이 국문과 같은 값", () => {
    const ko = analyze(parseTable(SAMPLE_BAD_KO).rows);
    const en = analyze(parseTable(SAMPLE_BAD_EN).rows);
    expect(en.score).toBe(ko.score);
    expect(en.findings.length).toBe(ko.findings.length);
    expect(en.axes).toEqual(ko.axes);
    expect(en.states).toEqual(ko.states);
    expect(analyze(parseTable(SAMPLE_CLEAN_EN).rows).score).toBe(100);
  });

  it("여덟 신호 가중치 합 100", () => {
    expect(AXES.reduce((a, x) => a + x.max, 0)).toBe(100);
    expect(AXES).toHaveLength(8);
    const keys = new Set(AXES.map((a) => a.key));
    Object.values(CODES).forEach((c) => expect(keys.has(c.axis)).toBe(true));
  });
});

describe("구문", () => {
  it("쉼표·탭 모두 받는다", () => {
    const tsv = row().replace(/,/g, "\t");
    expect(parseTable(tsv).rows).toHaveLength(1);
    expect(analyze(parseTable(tsv).rows).score).toBe(100);
  });

  it("열 이름이 조금 달라도 알아본다", () => {
    const text = "번호,과목,근거,납부자,금액,납기,납부일,독촉\n1,사용료,조례,김,1000,2026-10-30,2026-10-20,0";
    const r = parseTable(text).rows[0];
    expect(r.item).toBe("사용료");
    expect(r.basis).toBe("조례");
    expect(r.dunning).toBe("0");
  });

  it("금액 표기", () => {
    expect(parseMoney("6,000,000원")).toBe(6000000);
    expect(parseMoney("120만")).toBe(1200000);
    expect(parseMoney("")).toBeNull();
  });

  it("날짜 표기 3종", () => {
    expect(parseDate("2026-10-30").date).toBe("2026-10-30");
    expect(parseDate("2026.10.3").date).toBe("2026-10-03");
    expect(parseDate("2026년 10월 3일").date).toBe("2026-10-03");
    expect(parseDate("10/3")).toBeNull();
  });
});

describe("판정", () => {
  it("맞는 한 건은 100점", () => {
    const r = one();
    expect(r.score).toBe(100);
    expect(r.rows[0].verdict).toBe("ok");
    expect(r.rows[0].state).toBe("paid");
  });

  it("근거가 비면 부적정", () => {
    const r = one({ 3: "" });
    expect(codes(r)).toEqual(["basis_missing"]);
    expect(r.rows[0].verdict).toBe("improper");
  });

  it("수량×단가와 금액이 다르면 부적정", () => {
    const r = one({ 7: "510000" });
    expect(codes(r)).toEqual(["calc_mismatch"]);
    expect(r.findings[0].expected).toBe(500000);
    expect(r.findings[0].diff).toBe(10000);
    expect(r.rows[0].verdict).toBe("improper");
  });

  it("수량만 있고 단가가 없으면 참고", () => {
    const r = one({ 6: "", 7: "500000", 5: "10" });
    expect(codes(r)).toEqual(["rate_missing"]);
    expect(r.rows[0].verdict).toBe("note");
  });

  it("금액이 0이면 부적정", () => {
    const r = one({ 7: "0" });
    expect(codes(r)).toContain("amount_invalid");
    expect(r.rows[0].verdict).toBe("improper");
  });

  it("납기 전 고지와 고지일 누락", () => {
    expect(codes(one({ 9: "2026-11-05" }))).toEqual(["notice_after_due"]);
    expect(codes(one({ 9: "" }))).toEqual(["notice_missing"]);
  });

  it("송달 방법 누락은 낮음", () => {
    const r = one({ 10: "" });
    expect(codes(r)).toEqual(["delivery_missing"]);
    expect(r.rows[0].verdict).toBe("note");
  });

  it("납기가 주말이면 표시만 한다", () => {
    const r = one({ 8: "2026-10-31", 11: "2026-10-28" });
    expect(codes(r)).toEqual(["due_weekend"]);
    expect(r.rows[0].verdict).toBe("note");
  });

  it("납기일이 없으면 문제", () => {
    const r = one({ 8: "" });
    expect(codes(r)).toEqual(["due_missing"]);
    expect(r.rows[0].verdict).toBe("problem");
  });

  it("납부일이 부과일보다 이르면 문제", () => {
    const r = one({ 11: "2026-09-30" });
    expect(codes(r)).toEqual(["paid_before_levy"]);
    expect(r.rows[0].verdict).toBe("problem");
  });

  it("납기 뒤 납부는 연체 납부로 센다", () => {
    const r = one({ 11: "2026-11-10" });
    expect(codes(r)).toContain("paid_after_due");
    expect(r.rows[0].lateDays).toBe(11);
    expect(r.rows[0].state).toBe("late");
  });

  it("체납인데 독촉이 없으면 문제", () => {
    const r = one({ 11: "", 13: "체납", 15: "0" });
    expect(codes(r)).toEqual(["overdue_no_dunning"]);
    expect(r.rows[0].overdueDays).toBe(41);
    expect(r.rows[0].state).toBe("overdue");
  });

  it("독촉 착수 기한을 늘리면 독촉 없음이 사라진다", () => {
    const r = one({ 11: "", 13: "체납", 15: "0" }, { dunningGrace: 60 });
    expect(codes(r)).toEqual([]);
  });

  it("90일 넘은 체납에 독촉이 모자라면 독촉 부족", () => {
    const r = one({ 8: "2026-07-31", 9: "2026-07-03", 11: "", 13: "체납", 15: "1" });
    expect(codes(r)).toEqual(["dunning_short"]);
    expect(r.rows[0].verdict).toBe("review");
  });

  it("유예에 사유가 없으면 걸린다", () => {
    expect(codes(one({ 14: "유예" }))).toEqual(["defer_no_reason"]);
    expect(codes(one({ 14: "재난 피해 3개월 유예" }))).toEqual([]);
  });

  it("결손에 사유가 없으면 부적정", () => {
    const r = one({ 11: "", 13: "결손", 16: "" });
    expect(codes(r)).toEqual(["writeoff_no_reason"]);
    expect(r.rows[0].verdict).toBe("improper");
  });

  it("무재산 결손은 걸리지 않는다", () => {
    expect(codes(one({ 11: "", 13: "결손", 16: "무재산" }))).toEqual([]);
  });

  it("시효 전 폐업 결손은 요건 확인", () => {
    const r = one({ 11: "", 13: "결손", 16: "폐업" });
    expect(codes(r)).toEqual(["writeoff_early"]);
    expect(r.rows[0].verdict).toBe("review");
  });

  it("소멸시효를 넘긴 결손은 요건 확인을 건너뛴다", () => {
    const r = one({ 1: "2020-10-05", 8: "2020-10-30", 9: "2020-10-06", 11: "", 13: "결손", 16: "폐업" });
    expect(codes(r)).toEqual([]);
  });

  it("영수번호가 없으면 대사에서 걸린다", () => {
    expect(codes(one({ 17: "" }))).toEqual(["receipt_missing"]);
    expect(codes(one({ 12: "" }))).toEqual(["method_missing"]);
  });

  it("영수번호가 겹치면 두 건 모두 표시", () => {
    const text = [row(), row({ 0: "T-2", 17: "R-9001" })].join("\n");
    const r = analyze(parseTable(text).rows);
    expect(r.findings.filter((f) => f.code === "receipt_dup")).toHaveLength(2);
    expect(r.blocked).toBe(true);
  });

  it("기준일을 바꾸면 체납 일수가 다시 계산된다", () => {
    const rows = parseTable(row({ 11: "", 13: "체납", 15: "0" })).rows;
    expect(analyze(rows).rows[0].overdueDays).toBe(41);
    expect(analyze(rows, { asOf: "2026-11-15" }).rows[0].overdueDays).toBe(16);
    expect(analyze(rows, { asOf: "2026-11-15" }).findings).toHaveLength(0);
    expect(analyze(rows, { asOf: "2026-11-15", dunningGrace: 10 }).findings).toHaveLength(1);
  });
});

describe("집계·내보내기", () => {
  it("과목·상태 집계", () => {
    const r = analyze(parseTable(SAMPLE_BAD_KO).rows);
    expect(r.itemRows).toHaveLength(5);
    expect(r.itemRows[0].item).toBe("사용료");
    expect(r.itemRows[0].amount).toBe(12020000);
    expect(r.stats.levyAmount).toBe(16701000);
    expect(r.stats.overdueAmount).toBe(3540000);
    expect(r.stats.writeoffAmount).toBe(1300000);
  });

  it("CSV는 머리글과 17행", () => {
    const r = analyze(parseTable(SAMPLE_BAD_KO).rows);
    const lines = toCsv(r, "ko").trim().split("\n");
    expect(lines).toHaveLength(18);
    expect(lines[0]).toContain("영수번호");
    expect(toCsv(r, "en").split("\n")[0]).toContain("Receipt");
  });

  it("빈 대장은 점수를 만들지 않는다", () => {
    const r = analyze([]);
    expect(r.rows).toHaveLength(0);
    expect(r.blocked).toBe(false);
    expect(parseTable("").rows).toHaveLength(0);
  });
});
