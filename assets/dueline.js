/*!
 * dueline.js — 세외수입 부과·징수 대장 점검 엔진.
 *
 * 순수 함수만 둔다(DOM·네트워크·저장소 없음). 부과의 적법성이나 회계 처리를 판정하지 않고,
 * 부과 근거·산정·고지·납기·체납·유예·결손·수납 대사 여덟 자리가 대장에서 설명되는지만 본다.
 */

export const DEFAULTS = {
  asOf: "2026-12-10", // 체납 일수와 결손 요건을 재는 기준일
  writeoffYears: 5, // 징수권 소멸시효(년) — 지방세기본법 준용, 기관 지침 확인
  dunningTarget: 3, // 체납 90일 초과 시 기대하는 독촉 횟수
  dunningGrace: 30, // 납기 뒤 이만큼 지나면 독촉을 봐야 하는 체납
};

export const AXES = [
  { key: "basis", max: 13, ko: "부과 근거", en: "Basis" },
  { key: "calc", max: 15, ko: "산정", en: "Arithmetic" },
  { key: "notice", max: 12, ko: "고지·송달", en: "Notice" },
  { key: "due", max: 15, ko: "납기", en: "Due date" },
  { key: "dunning", max: 12, ko: "체납·독촉", en: "Arrears" },
  { key: "defer", max: 8, ko: "분납·유예", en: "Deferral" },
  { key: "writeoff", max: 10, ko: "결손", en: "Write-off" },
  { key: "reconcile", max: 15, ko: "수납 대사", en: "Reconciliation" },
];

export const CODES = {
  basis_missing: { axis: "basis", sev: "high", ko: "부과 근거 없음", en: "No basis" },
  rate_missing: { axis: "basis", sev: "low", ko: "단가 없음", en: "No unit rate" },
  calc_mismatch: { axis: "calc", sev: "high", ko: "산정 불일치", en: "Arithmetic mismatch" },
  amount_invalid: { axis: "calc", sev: "high", ko: "금액 없음", en: "No amount" },
  notice_missing: { axis: "notice", sev: "med", ko: "고지일 없음", en: "No notice date" },
  notice_after_due: { axis: "notice", sev: "high", ko: "납기 뒤 고지", en: "Noticed after due" },
  delivery_missing: { axis: "notice", sev: "low", ko: "송달 방법 없음", en: "No delivery method" },
  due_missing: { axis: "due", sev: "high", ko: "납기 없음", en: "No due date" },
  due_weekend: { axis: "due", sev: "low", ko: "납기가 주말", en: "Due on a weekend" },
  paid_before_levy: { axis: "due", sev: "high", ko: "납부일 역전", en: "Paid before levy" },
  paid_after_due: { axis: "due", sev: "med", ko: "납기 후 납부", en: "Paid late" },
  overdue_no_dunning: { axis: "dunning", sev: "high", ko: "체납인데 독촉 없음", en: "Arrears without dunning" },
  dunning_short: { axis: "dunning", sev: "med", ko: "독촉 부족", en: "Too few dunning notices" },
  defer_no_reason: { axis: "defer", sev: "med", ko: "유예 사유 없음", en: "Deferral without reason" },
  writeoff_no_reason: { axis: "writeoff", sev: "high", ko: "결손 사유 없음", en: "Write-off without reason" },
  writeoff_early: { axis: "writeoff", sev: "med", ko: "결손 요건 미확인", en: "Write-off ground unclear" },
  receipt_missing: { axis: "reconcile", sev: "med", ko: "영수번호 없음", en: "No receipt number" },
  receipt_dup: { axis: "reconcile", sev: "high", ko: "영수번호 중복", en: "Duplicate receipt number" },
  method_missing: { axis: "reconcile", sev: "low", ko: "수납 방법 없음", en: "No payment method" },
};

const HEADER_ALIASES = {
  no: ["번호", "연번", "no", "id"],
  levied: ["부과일", "부과일자", "levied", "levydate"],
  item: ["수입과목", "과목", "item", "revenue"],
  basis: ["부과근거", "근거", "basis"],
  payer: ["납부자", "납부의무자", "payer", "taxpayer"],
  qty: ["수량", "qty", "quantity", "count"],
  unit: ["단가", "요율", "unit", "rate"],
  amount: ["금액", "부과액", "amount"],
  due: ["납기", "납기일", "due", "duedate"],
  notice: ["고지일", "고지", "notice", "noticedate"],
  delivery: ["송달", "송달방법", "delivery"],
  paid: ["납부일", "수납일", "paid", "paydate"],
  method: ["수납방법", "수납", "method", "channel"],
  status: ["상태", "납부상태", "status"],
  defer: ["분납", "유예", "분납유예", "분납·유예", "유예·분납", "defer", "deferral"],
  dunning: ["독촉", "독촉횟수", "dunning", "reminders"],
  writeoff: ["결손사유", "결손", "사유", "writeoff", "reason"],
  receipt: ["영수번호", "영수증번호", "receipt"],
  note: ["비고", "메모", "note"],
};

export function parseCsvLine(line, sep) {
  const out = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i += 1; } else if (ch === '"') q = false; else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { out.push(cur); cur = ""; } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

export function parseTable(text) {
  const raw = String(text == null ? "" : text).replace(/\r\n?/g, "\n").trim();
  if (!raw) return { rows: [] };
  const lines = raw.split("\n").filter((l) => l.trim() !== "");
  const sep = lines[0].includes("\t") ? "\t" : ",";
  const head = parseCsvLine(lines[0], sep).map((h) => h.replace(/\s+/g, ""));
  const map = {};
  head.forEach((h, idx) => {
    const norm = h.toLowerCase();
    const keys = Object.keys(HEADER_ALIASES);
    const exact = keys.find((k) => HEADER_ALIASES[k].some((a) => a.toLowerCase() === norm));
    const key = exact || keys.find((k) => HEADER_ALIASES[k].some((a) => a.length > 2 && norm.includes(a.toLowerCase())));
    if (key && map[key] == null) map[key] = idx;
  });
  const rows = lines.slice(1).map((line, i) => {
    const cells = parseCsvLine(line, sep);
    const row = { line: i + 2 };
    Object.keys(HEADER_ALIASES).forEach((k) => { row[k] = map[k] == null ? "" : (cells[map[k]] || ""); });
    return row;
  }).filter((r) => Object.keys(HEADER_ALIASES).some((k) => k !== "no" && String(r[k]).trim() !== ""));
  return { rows, header: head, map };
}

export function parseMoney(raw) {
  const s = String(raw == null ? "" : raw).trim().replace(/\s+/g, "");
  if (!s) return null;
  if (/^[\d,]+(\.\d+)?$/.test(s)) return Math.round(Number(s.replace(/,/g, "")));
  let total = 0;
  let hit = false;
  const eok = s.match(/([\d.]+)억/);
  if (eok) { total += Number(eok[1]) * 100000000; hit = true; }
  const cheonman = s.match(/([\d.]+)천만/);
  if (cheonman) { total += Number(cheonman[1]) * 10000000; hit = true; }
  const man = cheonman ? null : s.match(/([\d.]+)만/);
  if (man) { total += Number(man[1]) * 10000; hit = true; }
  const won = s.match(/([\d,]+)원$/);
  if (won && !hit) { total += Number(won[1].replace(/,/g, "")); hit = true; }
  return hit ? Math.round(total) : null;
}

export function parseNum(raw) {
  const s = String(raw == null ? "" : raw).replace(/[^\d.-]/g, "");
  if (!s || s === "-" || s === ".") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/* "2026-10-05", "2026.10.5", "2026년 10월 5일" */
export function parseDate(raw) {
  const s = String(raw == null ? "" : raw).trim();
  if (!s) return null;
  const m = s.match(/^(\d{4})[-./년\s]+(\d{1,2})[-./월\s]+(\d{1,2})/);
  if (!m) return null;
  const y = +m[1];
  const mo = +m[2];
  const d = +m[3];
  if (!y || !mo || !d || mo > 12 || d > 31) return null;
  const ts = Date.UTC(y, mo - 1, d);
  return { ts, y, mo, d, date: `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`, dow: new Date(ts).getUTCDay() };
}

const dayDiff = (a, b) => Math.round((a.ts - b.ts) / 86400000);
const DEFER_WORDS = /^(유예|분납|분납유예|유예분납|분납·유예|유예·분납|defer|deferral|instal?ment)$/i;

export function analyze(inputRows, options = {}) {
  const opt = { ...DEFAULTS, ...options };
  const asOf = parseDate(opt.asOf) || parseDate(DEFAULTS.asOf);
  const rows = (inputRows || []).map((r, i) => {
    const due = parseDate(r.due);
    const paid = parseDate(r.paid);
    const notice = parseDate(r.notice);
    const levied = parseDate(r.levied);
    const amount = parseMoney(r.amount);
    const qty = parseNum(r.qty);
    const unit = parseMoney(r.unit);
    const statusRaw = String(r.status || "").trim();
    const writeoff = /결손|written off|write.?off/i.test(statusRaw);
    const receipt = String(r.receipt || "").trim();
    return {
      idx: i + 1,
      line: r.line || i + 2,
      no: String(r.no || "").trim() || String(i + 1),
      levied, item: String(r.item || "").trim(), basis: String(r.basis || "").trim(),
      payer: String(r.payer || "").trim(), qty, unit, amount, due, notice,
      delivery: String(r.delivery || "").trim(), paid, method: String(r.method || "").trim(),
      statusRaw, declared: writeoff ? "writeoff" : paid ? "paid" : statusRaw,
      defer: String(r.defer || "").trim(), dunning: parseNum(r.dunning) || 0,
      writeoff, reason: String(r.writeoff || "").trim(), receipt,
      note: String(r.note || "").trim(),
      overdueDays: !paid && !writeoff && due && due.ts < asOf.ts ? dayDiff(asOf, due) : 0,
      lateDays: paid && due && paid.ts > due.ts ? dayDiff(paid, due) : 0,
      ageYears: due ? Math.round((dayDiff(asOf, due) / 365) * 10) / 10 : null,
    };
  });

  const total = rows.length || 1;
  const findings = [];
  const addF = (row, code, data = {}) => findings.push({
    row: row.idx, line: row.line, no: row.no, code, sev: CODES[code].sev, ...data,
  });

  /* 영수번호 중복 — 납부가 있는 행만 */
  const seen = new Map();
  rows.forEach((r) => {
    if (!r.receipt || !r.paid) return;
    if (!seen.has(r.receipt)) seen.set(r.receipt, []);
    seen.get(r.receipt).push(r);
  });
  seen.forEach((list, no) => {
    if (list.length < 2) return;
    list.forEach((r) => addF(r, "receipt_dup", { receipt: no, count: list.length }));
  });

  rows.forEach((r) => {
    if (!r.basis) addF(r, "basis_missing");
    if (r.qty != null && r.unit == null) addF(r, "rate_missing");
    if (r.amount == null || r.amount <= 0) addF(r, "amount_invalid", { amount: r.amount });
    else if (r.qty != null && r.unit != null) {
      const expected = Math.round(r.qty * r.unit);
      if (expected !== r.amount) addF(r, "calc_mismatch", { expected, amount: r.amount, diff: r.amount - expected, qty: r.qty, unit: r.unit });
    }
    if (!r.notice) addF(r, "notice_missing");
    else if (r.due && r.notice.ts > r.due.ts) addF(r, "notice_after_due", { notice: r.notice.date, due: r.due.date });
    if (!r.delivery) addF(r, "delivery_missing");
    if (!r.due) addF(r, "due_missing");
    else if (r.due.dow === 0 || r.due.dow === 6) addF(r, "due_weekend", { due: r.due.date });
    if (r.paid && r.levied && r.paid.ts < r.levied.ts) addF(r, "paid_before_levy", { paid: r.paid.date, levied: r.levied.date });
    if (r.paid && r.due && r.paid.ts > r.due.ts) addF(r, "paid_after_due", { days: r.lateDays, due: r.due.date, paid: r.paid.date });
    if (!r.paid && !r.writeoff && r.overdueDays >= opt.dunningGrace && r.dunning === 0) {
      addF(r, "overdue_no_dunning", { days: r.overdueDays, due: r.due.date });
    } else if (!r.paid && !r.writeoff && r.overdueDays > 90 && r.dunning < opt.dunningTarget) {
      addF(r, "dunning_short", { days: r.overdueDays, dunning: r.dunning, target: opt.dunningTarget });
    }
    if (r.defer && DEFER_WORDS.test(r.defer)) addF(r, "defer_no_reason", { defer: r.defer });
    if (r.writeoff) {
      if (!r.reason) addF(r, "writeoff_no_reason");
      else if (!/무재산|소멸시효|시효|no assets|no property|prescri/i.test(r.reason) && r.ageYears != null && r.ageYears < opt.writeoffYears) {
        addF(r, "writeoff_early", { reason: r.reason, years: r.ageYears, limit: opt.writeoffYears });
      }
    }
    if (r.paid && !r.receipt) addF(r, "receipt_missing");
    if (r.paid && !r.method) addF(r, "method_missing");
  });

  const sevOf = { high: 3, med: 2, low: 1 };
  const byRow = new Map();
  findings.forEach((f) => {
    if (!byRow.has(f.row)) byRow.set(f.row, []);
    byRow.get(f.row).push(f);
  });
  const HARD = ["basis_missing", "calc_mismatch", "amount_invalid", "receipt_dup", "writeoff_no_reason"];
  rows.forEach((r) => {
    const fs = byRow.get(r.idx) || [];
    r.findings = fs;
    r.score = Math.max(0, 100 - fs.reduce((a, f) => a + sevOf[f.sev] * 4, 0));
    const high = fs.filter((f) => f.sev === "high");
    if (high.some((f) => HARD.includes(f.code))) r.verdict = "improper";
    else if (high.length) r.verdict = "problem";
    else if (fs.some((f) => f.sev === "med")) r.verdict = "review";
    else if (fs.length) r.verdict = "note";
    else r.verdict = "ok";
    r.state = r.writeoff ? "writeoff" : r.paid ? (r.lateDays > 0 ? "late" : "paid") : r.overdueDays > 0 ? "overdue" : "pending";
  });

  const affected = (codes) => new Set(findings.filter((f) => codes.includes(f.code)).map((f) => f.row)).size;
  const axes = {};
  AXES.forEach((a) => {
    const codes = Object.keys(CODES).filter((c) => CODES[c].axis === a.key);
    axes[a.key] = Math.max(0, a.max * (1 - affected(codes) / total));
  });
  const score = Math.round(Object.values(axes).reduce((a, b) => a + b, 0) * 10) / 10;
  const grade = score >= 95 ? "A+" : score >= 88 ? "A" : score >= 78 ? "B" : score >= 65 ? "C" : "D";
  const blocked = rows.some((r) => r.verdict === "improper");

  const counts = { high: 0, med: 0, low: 0 };
  findings.forEach((f) => { counts[f.sev] += 1; });

  const itemMap = new Map();
  rows.forEach((r) => {
    const key = r.item || "—";
    const cur = itemMap.get(key) || { item: key, count: 0, amount: 0, paid: 0, overdue: 0, writeoff: 0 };
    cur.count += 1;
    cur.amount += r.amount || 0;
    if (r.paid) cur.paid += r.amount || 0;
    if (r.state === "overdue") cur.overdue += r.amount || 0;
    if (r.writeoff) cur.writeoff += r.amount || 0;
    itemMap.set(key, cur);
  });
  const itemRows = [...itemMap.values()].sort((a, b) => b.amount - a.amount);

  const states = { paid: 0, late: 0, overdue: 0, writeoff: 0, pending: 0 };
  rows.forEach((r) => { states[r.state] += 1; });

  const overdueRows = rows.filter((r) => r.state === "overdue").sort((a, b) => b.overdueDays - a.overdueDays);
  const topRows = [...rows].filter((r) => r.amount != null).sort((a, b) => b.amount - a.amount).slice(0, 6)
    .map((r) => ({ no: r.no, item: r.item, payer: r.payer, amount: r.amount, verdict: r.verdict }));

  const paidAmount = rows.filter((r) => r.paid).reduce((a, r) => a + (r.amount || 0), 0);
  const levyAmount = rows.reduce((a, r) => a + (r.amount || 0), 0);
  const overdueAmount = rows.filter((r) => r.state === "overdue").reduce((a, r) => a + (r.amount || 0), 0);
  const writeoffAmount = rows.filter((r) => r.writeoff).reduce((a, r) => a + (r.amount || 0), 0);

  return {
    rows, findings, axes, score, grade, blocked, counts, itemRows, states, overdueRows, topRows, opts: opt,
    stats: {
      total: rows.length,
      ok: rows.filter((r) => r.verdict === "ok").length,
      note: rows.filter((r) => r.verdict === "note").length,
      review: rows.filter((r) => r.verdict === "review").length,
      problem: rows.filter((r) => r.verdict === "problem").length,
      improper: rows.filter((r) => r.verdict === "improper").length,
      levyAmount,
      paidAmount,
      overdueAmount,
      writeoffAmount,
      collectRate: levyAmount ? Math.round((paidAmount / levyAmount) * 1000) / 10 : 0,
      overdueCount: states.overdue,
      overdueNoDunning: rows.filter((r) => (r.findings || []).some((f) => f.code === "overdue_no_dunning")).length,
      calcCount: rows.filter((r) => (r.findings || []).some((f) => f.code === "calc_mismatch")).length,
      basisCount: rows.filter((r) => (r.findings || []).some((f) => f.code === "basis_missing")).length,
      reconcileCount: rows.filter((r) => (r.findings || []).some((f) => ["receipt_missing", "receipt_dup", "method_missing"].includes(f.code))).length,
      worst: rows.length ? Math.min(...rows.map((r) => r.score)) : 0,
      oldestOverdue: overdueRows.length ? overdueRows[0].overdueDays : 0,
    },
  };
}

export function toCsv(result, lang = "ko") {
  const en = lang === "en";
  const head = en
    ? ["No", "Levied", "Item", "Basis", "Payer", "Quantity", "Unit rate", "Amount", "Due", "Noticed", "Delivery", "Paid", "Method", "Status", "Deferral", "Reminders", "Write-off reason", "Receipt", "Verdict", "Findings"]
    : ["번호", "부과일", "수입과목", "부과근거", "납부자", "수량", "단가", "금액", "납기", "고지일", "송달", "납부일", "수납방법", "상태", "분납·유예", "독촉", "결손사유", "영수번호", "판정", "지적"];
  const q = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
  const lines = [head.join(",")];
  result.rows.forEach((r) => {
    lines.push([
      q(r.no), q(r.levied ? r.levied.date : ""), q(r.item), q(r.basis), q(r.payer),
      q(r.qty == null ? "" : r.qty), q(r.unit == null ? "" : r.unit), q(r.amount == null ? "" : r.amount),
      q(r.due ? r.due.date : ""), q(r.notice ? r.notice.date : ""), q(r.delivery),
      q(r.paid ? r.paid.date : ""), q(r.method), q(r.statusRaw), q(r.defer), q(r.dunning || ""),
      q(r.reason), q(r.receipt), q(r.verdict), q((r.findings || []).map((f) => f.code).join("|")),
    ].join(","));
  });
  return lines.join("\n") + "\n";
}
