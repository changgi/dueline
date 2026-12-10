/*!
 * app.js — Dueline 화면 제어. 엔진(dueline.js)은 순수 함수, 여기서는 DOM·내보내기만 다룬다.
 * 입력은 브라우저를 떠나지 않는다. 저장소·쿠키·네트워크를 쓰지 않는다.
 */
import { analyze, parseTable, toCsv, AXES, CODES, DEFAULTS } from "./dueline.js";
import { SAMPLE_BAD_KO, SAMPLE_CLEAN_KO, SAMPLE_BAD_EN, SAMPLE_CLEAN_EN } from "../data/samples.js";

const EN = (document.documentElement.lang || "ko").toLowerCase().startsWith("en");
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const nf = new Intl.NumberFormat(EN ? "en-US" : "ko-KR");
const fmtInt = (n) => (n == null || Number.isNaN(n) ? "—" : nf.format(Math.round(n)));
const won = (n) => (n == null || Number.isNaN(n) ? "—" : EN ? `KRW ${nf.format(Math.round(n))}` : `${nf.format(Math.round(n))}원`);
const short = (n) => {
  if (n == null || Number.isNaN(n)) return "—";
  if (Math.abs(n) >= 100000000) return EN ? `KRW ${Math.round((n / 100000000) * 10) / 10}bn` : `${Math.round((n / 100000000) * 10) / 10}억원`;
  if (Math.abs(n) >= 1000000) return EN ? `KRW ${Math.round(n / 10000)}0k` : `${Math.round(n / 10000)}만원`;
  if (Math.abs(n) >= 10000) return EN ? `KRW ${Math.round((n / 10000) * 10) / 10}0k` : `${Math.round((n / 10000) * 10) / 10}만원`;
  return won(n);
};
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const L = (ko, en) => (EN ? en : ko);

const VLABEL = {
  ko: { ok: "정상", note: "참고", review: "확인", problem: "문제", improper: "부적정" },
  en: { ok: "Sound", note: "Note", review: "Review", problem: "Problem", improper: "Improper" },
};
const SEV = { ko: { high: "높음", med: "보통", low: "낮음" }, en: { high: "High", med: "Medium", low: "Low" } };
const STATE = {
  ko: { paid: "납부", late: "연체 납부", overdue: "체납", writeoff: "결손", pending: "미납" },
  en: { paid: "Paid", late: "Paid late", overdue: "In arrears", writeoff: "Written off", pending: "Unpaid" },
};
const vlabel = (v) => (EN ? VLABEL.en : VLABEL.ko)[v] || v;
const sevLabel = (s) => (EN ? SEV.en : SEV.ko)[s] || s;
const slabel = (s) => (EN ? STATE.en : STATE.ko)[s] || s;
const SAMPLE = (kind) => (EN ? (kind === "bad" ? SAMPLE_BAD_EN : SAMPLE_CLEAN_EN) : (kind === "bad" ? SAMPLE_BAD_KO : SAMPLE_CLEAN_KO));
const msg = (code) => (EN ? CODES[code].en : CODES[code].ko);

/* ── 발견 코드 → 문장 ─────────────────────────────────────────────────── */
function findingTitle(f, row) {
  const who = row && row.pyer ? row.pyer : row && row.payer ? row.payer : L("대장", "the register");
  const item = row && row.item ? ` · ${row.item}` : "";
  return `${who}${item} · ${msg(f.code)}`;
}

function findingText(f, row) {
  const d = f;
  const map = {
    ko: {
      basis_missing: () => "부과 근거가 비어 있습니다. 어떤 법령·조례와 요율로 부과했는지 적으세요.",
      rate_missing: () => "수량은 있는데 단가가 없어 산정을 검산할 수 없습니다.",
      calc_mismatch: () => `수량 ${d.qty}×단가 ${won(d.unit)}은 ${won(d.expected)}인데 금액은 ${won(d.amount)}입니다(차액 ${won(d.diff)}).`,
      amount_invalid: () => `금액이 ${d.amount == null ? "비어 있습니다" : won(d.amount)}. 부과액이 0 이하이면 고지서를 만들 수 없습니다.`,
      notice_missing: () => "고지일이 없습니다. 언제 고지서가 나갔는지 확인해야 합니다.",
      notice_after_due: () => `고지일 ${d.notice}이 납기 ${d.due}보다 늦습니다. 납기 전 고지가 아닙니다.`,
      delivery_missing: () => "송달 방법이 비어 있습니다. 도달 여부를 다툴 근거가 없습니다.",
      due_missing: () => "납기일이 없습니다. 언제까지 납부해야 했는지 말할 수 없습니다.",
      due_weekend: () => `납기 ${d.due}이 토요일·일요일입니다. 다음 근무일 규칙을 확인하세요.`,
      paid_before_levy: () => `납부일 ${d.paid}이 부과일 ${d.levied}보다 이릅니다. 날짜가 뒤바뀌었는지 확인하세요.`,
      paid_after_due: () => `납부일 ${d.paid}이 납기 ${d.due}보다 ${d.days}일 늦습니다. 연체 납부로 봅니다.`,
      overdue_no_dunning: () => `납기 ${d.due}을 ${d.days}일 넘긴 체납인데 독촉 기록이 없습니다.`,
      dunning_short: () => `${d.days}일 체납인데 독촉이 ${d.dunning}회뿐입니다(기준 ${d.target}회).`,
      defer_no_reason: () => `분납·유예로 표시됐지만(“${d.defer}”) 사유가 없습니다.`,
      writeoff_no_reason: () => "결손으로 표시됐지만 사유가 없습니다. 무재산·소멸시효 등 근거를 남기세요.",
      writeoff_early: () => `결손 사유가 “${d.reason}”이고 납기 뒤 ${d.years}년입니다(시효 ${d.limit}년). 요건을 다시 보세요.`,
      receipt_missing: () => "납부는 됐는데 영수번호가 없습니다. 수납 증거가 남지 않습니다.",
      receipt_dup: () => `영수번호 ${d.receipt}이 ${d.count}건에 쓰였습니다. 중복 수납인지 확인하세요.`,
      method_missing: () => "납부는 됐는데 수납 방법(계좌·카드·현금)이 비어 있습니다.",
    },
    en: {
      basis_missing: () => "No basis is recorded. Note the law or ordinance and the rate it was charged under.",
      rate_missing: () => "A quantity is recorded without a unit rate, so the arithmetic cannot be checked.",
      calc_mismatch: () => `${d.qty} × ${won(d.unit)} is ${won(d.expected)} but the amount is ${won(d.amount)} (difference ${won(d.diff)}).`,
      amount_invalid: () => `The amount is ${d.amount == null ? "empty" : won(d.amount)}. A bill cannot be issued at zero or below.`,
      notice_missing: () => "No notice date. When the bill went out is unknown.",
      notice_after_due: () => `Noticed ${d.notice}, after the ${d.due} due date. The bill was not out before it fell due.`,
      delivery_missing: () => "No delivery method, so service cannot be shown.",
      due_missing: () => "No due date, so the deadline cannot be stated.",
      due_weekend: () => `The ${d.due} due date is a Saturday or Sunday. Check the next-working-day rule.`,
      paid_before_levy: () => `Paid ${d.paid}, before the ${d.levied} levy date. Check for reversed dates.`,
      paid_after_due: () => `Paid ${d.paid}, ${d.days} days after the ${d.due} due date. Treated as a late payment.`,
      overdue_no_dunning: () => `${d.days} days past the ${d.due} due date with no dunning record.`,
      dunning_short: () => `${d.days} days in arrears with only ${d.dunning} reminder(s) against a target of ${d.target}.`,
      defer_no_reason: () => `Marked as deferred (“${d.defer}”) without a reason.`,
      writeoff_no_reason: () => "Written off without a reason. Record the ground, such as no assets or prescription.",
      writeoff_early: () => `Written off for “${d.reason}” ${d.years} years after the due date (prescription ${d.limit} years). Recheck the ground.`,
      receipt_missing: () => "Paid, but no receipt number, so the collection is not evidenced.",
      receipt_dup: () => `Receipt ${d.receipt} is used for ${d.count} entries. Check for a duplicate collection.`,
      method_missing: () => "Paid, but the collection method (transfer, card, cash) is missing.",
    },
  };
  const fn = (EN ? map.en : map.ko)[f.code];
  return typeof fn === "function" ? fn() : f.code;
}

/* ── 대장 ─────────────────────────────────────────────────────────────── */
let state = { result: null, sev: "all", code: "all" };

function settings() {
  const num = (sel, fallback) => Number($(sel).value) || fallback;
  return {
    asOf: ($("#s-asof").value || DEFAULTS.asOf).trim(),
    writeoffYears: num("#s-writeoff", DEFAULTS.writeoffYears),
    dunningTarget: num("#s-dunning", DEFAULTS.dunningTarget),
    dunningGrace: Number($("#s-grace").value) || 0,
  };
}

function runRegister(text) {
  const parsed = parseTable(text);
  if (!parsed.rows.length) {
    $("#input-status").textContent = L("읽을 행이 없습니다", "No rows to read");
    return null;
  }
  const result = analyze(parsed.rows, settings());
  state.result = result;
  renderResult(result);
  $("#input-status").textContent = `${fmtInt(result.rows.length)}${L("행", " rows")} · ${L("지적", "findings")} ${fmtInt(result.findings.length)}${L("건", "")}`;
  $("#report-note").textContent = `${fmtInt(result.rows.length)}${L("건", " entries")} · ${result.grade}`;
  return result;
}

function renderResult(res) {
  renderScore(res);
  renderAxes(res);
  renderFindings(res);
  renderChart(res);
  renderTable(res);
  renderItems(res);
  renderStates(res);
  renderTop(res);
  renderReport(res);
}

function renderScore(res) {
  $("#score").textContent = res.score.toFixed(1);
  const grade = $("#grade");
  grade.textContent = res.grade;
  grade.dataset.grade = res.grade;
  $("#c-high").textContent = fmtInt(res.counts.high);
  $("#c-med").textContent = fmtInt(res.counts.med);
  $("#c-low").textContent = fmtInt(res.counts.low);
  const gate = $("#gate");
  gate.textContent = res.blocked
    ? L("보완 전 — 근거·산정·증거가 빈 고지서가 있습니다", "Hold — a bill has no basis, arithmetic or evidence")
    : L("점검 통과 — 부적정 고지서 없음", "Check passed — no improper bill");
  gate.dataset.pass = res.blocked ? "0" : "1";
  $("#score-note").textContent = `${fmtInt(res.rows.length)}${L("건", " entries")} · ${short(res.stats.levyAmount)}`;
  $("#map-note").textContent = `${L("가장 낮은 건", "Lowest")} ${res.stats.worst}${L("점", "")}`;
}

function renderAxes(res) {
  const box = $("#axis-bars");
  box.innerHTML = "";
  AXES.forEach((a) => {
    const got = res.axes[a.key] || 0;
    const wrap = document.createElement("div");
    wrap.className = "axis";
    wrap.dataset.on = got >= a.max * 0.75 ? "1" : "0";
    wrap.innerHTML = `<span class="axis__name">${esc(EN ? a.en : a.ko)}</span>`
      + `<span class="axis__track"><i style="width:${Math.round((got / a.max) * 100)}%"></i></span>`
      + `<span class="axis__val">${got.toFixed(1)} / ${a.max}</span>`;
    box.appendChild(wrap);
  });
  const lost = AXES.reduce((acc, a) => (res.axes[a.key] < acc.v ? { ko: a.ko, en: a.en, v: res.axes[a.key] } : acc), { ko: "", en: "", v: 999 });
  $("#axes-note").textContent = `${L("가장 많이 잃은 신호", "Biggest loss")} — ${EN ? lost.en : lost.ko}`;
}

function renderFindings(res) {
  const list = $("#findings");
  list.innerHTML = "";
  const items = res.findings
    .filter((f) => (state.sev === "all" ? true : f.sev === state.sev))
    .sort((a, b) => ({ high: 0, med: 1, low: 2 }[a.sev] - { high: 0, med: 1, low: 2 }[b.sev]) || a.row - b.row);
  if (!items.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = L("이 필터에서는 발견한 것이 없습니다.", "Nothing found under this filter.");
    list.appendChild(li);
    return;
  }
  items.slice(0, 60).forEach((f) => {
    const row = res.rows[f.row - 1];
    const li = document.createElement("li");
    li.dataset.sev = f.sev;
    const where = row ? `${L("행", "Row")} ${esc(row.no)} · ${esc(row.line)}${L("번째 줄", " line")}` : L("합계", "Total");
    li.innerHTML = `<span class="sev" data-sev="${f.sev}">${sevLabel(f.sev)}</span>`
      + `<span class="finding__body"><span class="finding__head"><span class="finding__title">${esc(findingTitle(f, row))}</span>`
      + `<span class="finding__line">${where}</span></span>`
      + `<p class="finding__text">${esc(findingText(f, row))}</p></span>`;
    list.appendChild(li);
  });
  if (items.length > 60) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = L(`${items.length - 60}건이 더 있습니다. CSV로 내려받아 보세요.`, `${items.length - 60} more findings. Download the CSV to see all.`);
    list.appendChild(li);
  }
}

const statusOf = (r) => (r.score >= 90 ? "ok" : r.score >= 75 ? "watch" : "tight");

function renderChart(res) {
  const chart = $("#row-chart");
  chart.innerHTML = "";
  res.rows.forEach((r) => {
    const row = document.createElement("div");
    row.className = "srow";
    row.dataset.status = statusOf(r);
    row.innerHTML = `<span class="srow__name">${esc(r.no)}</span>`
      + `<span class="srow__track"><i style="width:${r.score}%"></i></span>`
      + `<span class="srow__val">${r.score} · ${esc(vlabel(r.verdict))}</span>`;
    row.title = `${r.payer} ${r.item} — ${vlabel(r.verdict)} ${r.score}`;
    chart.appendChild(row);
  });
  $("#k-rows").textContent = fmtInt(res.stats.total);
  $("#k-calc").textContent = fmtInt(res.stats.calcCount);
  $("#k-overdue").textContent = fmtInt(res.stats.overdueCount);
  $("#k-writeoff").textContent = fmtInt(res.states.writeoff);
}

const CODE_GROUP = {
  calc: ["calc_mismatch", "amount_invalid", "rate_missing"],
  due: ["due_missing", "due_weekend", "paid_before_levy", "paid_after_due", "notice_missing", "notice_after_due", "delivery_missing"],
  dunning: ["overdue_no_dunning", "dunning_short"],
  writeoff: ["writeoff_no_reason", "writeoff_early"],
  reconcile: ["receipt_missing", "receipt_dup", "method_missing"],
};

function renderTable(res) {
  const body = $("#ident-table tbody");
  body.innerHTML = "";
  const rows = res.rows.filter((r) => (state.code === "all" ? true : (r.findings || []).some((f) => CODE_GROUP[state.code].includes(f.code))));
  rows.forEach((r) => {
    const tr = document.createElement("tr");
    const due = r.due ? r.due.date : L("납기 없음", "no due date");
    const color = r.verdict === "ok" ? "var(--ok)" : r.verdict === "note" ? "#5d7f78" : r.verdict === "review" ? "#a8741c" : "var(--signal)";
    tr.innerHTML = `<td class="name">${esc(r.payer || "—")} <span style="color:var(--faint);font-size:13px">${esc(r.item || "")}</span></td>`
      + `<td>${esc(due)} · ${esc(slabel(r.state))}</td>`
      + `<td class="num">${won(r.amount)} <span style="color:var(--faint)">/ ${esc(r.receipt || "—")}</span></td>`
      + `<td><span class="dot" style="background:${color}"></span>${esc(vlabel(r.verdict))}</td>`;
    body.appendChild(tr);
  });
  $("#ident-note").textContent = `${fmtInt(rows.length)} / ${fmtInt(res.rows.length)}${L("건", "")}`;
  $("#ident-hint").textContent = rows.length
    ? L("납부가 끝난 건도 영수번호와 수납 방법이 없으면 대사에서 걸립니다.", "A paid entry without a receipt number or method still fails reconciliation.")
    : L("이 필터에 맞는 건이 없습니다.", "No entry matches this filter.");
}

function renderItems(res) {
  const box = $("#item-list");
  box.innerHTML = "";
  const max = Math.max(1, ...res.itemRows.map((i) => i.amount));
  res.itemRows.forEach((i) => {
    const paidW = (i.paid / max) * 100;
    const overdueW = (i.overdue / max) * 100;
    const writeoffW = (i.writeoff / max) * 100;
    const row = document.createElement("div");
    row.className = "itemrow";
    row.innerHTML = `<span>${esc(i.item)}</span>`
      + `<span class="itemrow__track" role="img" aria-label="${esc(`${i.item}: ${won(i.amount)}`)}">`
      + `<i style="width:${paidW}%;background:#2a3050"></i>`
      + `<i style="width:${overdueW}%;background:#a33a2a"></i>`
      + `<i style="width:${writeoffW}%;background:#a8741c"></i>`
      + "</span>"
      + `<span class="itemrow__val">${short(i.amount)} · ${i.count}${L("건", "")}</span>`;
    row.title = `${i.item} — levied ${i.amount}, paid ${i.paid}, overdue ${i.overdue}, written off ${i.writeoff}`;
    box.appendChild(row);
  });
  const top = res.itemRows[0];
  $("#item-note").textContent = top ? `${L("가장 큰 과목", "Largest")} — ${top.item}` : "—";
}

function renderStates(res) {
  const s = res.states;
  const total = Math.max(1, res.rows.length);
  const parts = [
    ["paid", s.paid, "#2a3050"],
    ["late", s.late, "#4e7d74"],
    ["overdue", s.overdue, "#a33a2a"],
    ["writeoff", s.writeoff, "#a8741c"],
    ["pending", s.pending, "#8a8f9c"],
  ].filter(([, n]) => n > 0);
  const bar = $("#state-bar");
  bar.innerHTML = parts.map(([k, n, color]) => `<i data-k="${k}" style="width:${(n / total) * 100}%;background:${color}"></i>`).join("");
  bar.setAttribute("aria-label", L(
    `납부 ${s.paid} · 연체 납부 ${s.late} · 체납 ${s.overdue} · 결손 ${s.writeoff} · 미납 ${s.pending}`,
    `Paid ${s.paid} · paid late ${s.late} · in arrears ${s.overdue} · written off ${s.writeoff} · unpaid ${s.pending}`,
  ));
  $("#state-note").textContent = `${L("납부", "Paid")} ${s.paid} · ${L("연체", "Late")} ${s.late} · ${L("체납", "Arrears")} ${s.overdue} · ${L("결손", "Written off")} ${s.writeoff} · ${L("미납", "Unpaid")} ${s.pending}`;
  $("#k-rate").textContent = `${res.stats.collectRate}%`;
  $("#k-overdue-amount").textContent = short(res.stats.overdueAmount);
  $("#k-writeoff-amount").textContent = short(res.stats.writeoffAmount);
  $("#k-oldest").textContent = res.stats.oldestOverdue ? `${res.stats.oldestOverdue}${L("일", "d")}` : "—";
}

function renderTop(res) {
  const list = $("#top-list");
  list.innerHTML = "";
  res.topRows.forEach((t) => {
    const li = document.createElement("li");
    li.innerHTML = `<span>${esc(t.payer || "—")}<span class="toplist__who">${esc(t.item)} · ${esc(vlabel(t.verdict))}</span></span><b>${won(t.amount)}</b>`;
    list.appendChild(li);
  });
  $("#top-note").textContent = `${res.topRows.length}${L("건", " entries")}`;
}

/* ── 보고서·내보내기 ─────────────────────────────────────────────────── */
function reportLines(res) {
  const s = res.stats;
  const lines = [];
  if (EN) {
    lines.push(`Dueline review — ${s.total} bills totalling ${won(s.levyAmount)}: ${s.paidAmount} collected (${s.collectRate}%), ${s.overdueCount} in arrears for ${won(s.overdueAmount)}, written off ${won(s.writeoffAmount)}. ${s.ok} sound, ${s.note} for note, ${s.review} to review, ${s.problem} with a problem and ${s.improper} improper; register score ${res.score.toFixed(1)} (${res.grade}).`);
    lines.push(`Look first at ${s.calcCount} bills whose quantity × rate does not match the amount, ${s.overdueNoDunning} in arrears without a dunning record, ${s.basisCount} without a basis and ${s.reconcileCount} with a receipt or collection method missing.`);
    lines.push(`The oldest overdue bill is ${s.oldestOverdue} days past its due date; the weakest signal is ${AXES.reduce((a, x) => (res.axes[x.key] < a.v ? { ko: x.ko, en: x.en, v: res.axes[x.key] } : a), { ko: "", en: "", v: 999 }).en}.`);
    lines.push(`The reference is ${res.opts.asOf}, dunning from ${res.opts.dunningGrace} days after the due date and ${res.opts.dunningTarget} reminders past 90 days, with a ${res.opts.writeoffYears}-year prescription — an illustrative setting, changed on screen.`);
    lines.push("This report does not decide legality, the adequacy of rates or accounting treatment, and does not replace an audit or disciplinary process.");
  } else {
    lines.push(`Dueline 점검 — ${s.total}건 ${won(s.levyAmount)} 가운데 수납 ${won(s.paidAmount)}(징수율 ${s.collectRate}%), 체납 ${s.overdueCount}건 ${won(s.overdueAmount)}, 결손 ${won(s.writeoffAmount)}입니다. 판정은 정상 ${s.ok}건, 참고 ${s.note}건, 확인 ${s.review}건, 문제 ${s.problem}건, 부적정 ${s.improper}건이고 대장 점수는 ${res.score.toFixed(1)}점(${res.grade})입니다.`);
    lines.push(`수량×단가가 금액과 다른 ${s.calcCount}건, 체납인데 독촉이 없는 ${s.overdueNoDunning}건, 부과 근거가 없는 ${s.basisCount}건, 영수번호·수납 방법이 빠진 ${s.reconcileCount}건을 먼저 보세요.`);
    lines.push(`가장 긴 체납은 납기 뒤 ${s.oldestOverdue}일이고, 가장 많이 잃은 신호는 ‘${AXES.reduce((a, x) => (res.axes[x.key] < a.v ? { ko: x.ko, en: x.en, v: res.axes[x.key] } : a), { ko: "", en: "", v: 999 }).ko}’입니다.`);
    lines.push(`기준은 ${res.opts.asOf}을 기준일로, 납기 뒤 ${res.opts.dunningGrace}일부터 독촉 대상, 90일 초과 시 ${res.opts.dunningTarget}회, 소멸시효 ${res.opts.writeoffYears}년이며 법정 기준이 아니라 화면에서 바꾼 값입니다.`);
    lines.push("이 보고서는 부과의 적법성, 요율의 적정성, 회계 처리를 판정하지 않으며 감사·징계를 대신하지 않습니다.");
  }
  return lines;
}

function renderReport(res) {
  const list = $("#report-list");
  list.innerHTML = "";
  reportLines(res).forEach((line) => {
    const li = document.createElement("li");
    li.textContent = line;
    list.appendChild(li);
  });
}

function download(name, text, mime) {
  const blob = new Blob([text], { type: mime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function buildMd(res) {
  const head = EN ? "# Dueline review" : "# Dueline 점검";
  return `${head}\n\n` + reportLines(res).map((l) => `- ${l}`).join("\n") + "\n\n"
    + (EN ? "| No | Payer | Item | Amount | Due | Status | Verdict |\n| --- | --- | --- | --- | --- | --- | --- |\n" : "| 번호 | 납부자 | 과목 | 금액 | 납기 | 상태 | 판정 |\n| --- | --- | --- | --- | --- | --- | --- |\n")
    + res.rows.map((r) => `| ${r.no} | ${r.payer || "—"} | ${r.item || "—"} | ${r.amount == null ? "—" : fmtInt(r.amount)} | ${r.due ? r.due.date : "—"} | ${slabel(r.state)} | ${vlabel(r.verdict)} |`).join("\n") + "\n";
}

/* ── 연결 ─────────────────────────────────────────────────────────────── */
function boot() {
  const rerun = () => { if ($("#doc-text").value.trim()) runRegister($("#doc-text").value); };
  ["#s-asof", "#s-writeoff", "#s-dunning", "#s-grace"].forEach((sel) => {
    $(sel).addEventListener("change", rerun);
    $(sel).addEventListener("input", rerun);
  });
  $("#sample-bad").addEventListener("click", () => { $("#doc-text").value = SAMPLE("bad"); runRegister(SAMPLE("bad")); });
  $("#sample-bad-hero").addEventListener("click", () => {
    $("#doc-text").value = SAMPLE("bad");
    runRegister(SAMPLE("bad"));
    document.getElementById("scorecard").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  $("#sample-clean").addEventListener("click", () => { $("#doc-text").value = SAMPLE("clean"); runRegister(SAMPLE("clean")); });
  $("#run-btn").addEventListener("click", () => runRegister($("#doc-text").value));
  $("#clear-btn").addEventListener("click", () => { $("#doc-text").value = ""; $("#input-status").textContent = L("비었습니다", "Empty"); });
  $("#file-input").addEventListener("change", (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => { $("#doc-text").value = String(reader.result || ""); runRegister($("#doc-text").value); };
    reader.readAsText(f, "utf-8");
  });

  $$(".seg[data-sev]").forEach((b) => b.addEventListener("click", () => {
    state.sev = b.dataset.sev;
    $$(".seg[data-sev]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    if (state.result) renderFindings(state.result);
  }));
  $$(".seg2[data-code]").forEach((b) => b.addEventListener("click", () => {
    state.code = b.dataset.code;
    $$(".seg2[data-code]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    if (state.result) renderTable(state.result);
  }));

  $("#copy-btn").addEventListener("click", async () => {
    if (!state.result) return;
    const text = reportLines(state.result).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      $("#copy-btn").textContent = L("복사됨", "Copied");
      setTimeout(() => { $("#copy-btn").textContent = L("문장 복사", "Copy text"); }, 1600);
    } catch { window.prompt(L("복사할 문장", "Text to copy"), text); }
  });
  $("#md-btn").addEventListener("click", () => state.result && download("dueline-report.md", buildMd(state.result), "text/markdown;charset=utf-8"));
  $("#txt-btn").addEventListener("click", () => state.result && download("dueline-report.txt", reportLines(state.result).join("\n") + "\n", "text/plain;charset=utf-8"));
  $("#json-btn").addEventListener("click", () => state.result && download("dueline-report.json", JSON.stringify({
    tool: "Dueline", version: "1.0.0", generated: new Date().toISOString(), score: state.result.score, grade: state.result.grade,
    opts: state.result.opts, stats: state.result.stats, axes: state.result.axes, items: state.result.itemRows,
    rows: state.result.rows.map((r) => ({
      no: r.no, levied: r.levied ? r.levied.date : null, item: r.item, basis: r.basis, payer: r.payer,
      qty: r.qty, unit: r.unit, amount: r.amount, due: r.due ? r.due.date : null, notice: r.notice ? r.notice.date : null,
      paid: r.paid ? r.paid.date : null, method: r.method, state: r.state, dunning: r.dunning,
      receipt: r.receipt, verdict: r.verdict, findings: r.findings.map((f) => f.code),
    })),
  }, null, 2), "application/json;charset=utf-8"));
  $("#csv-btn").addEventListener("click", () => state.result && download("dueline-register.csv", toCsv(state.result, EN ? "en" : "ko"), "text/csv;charset=utf-8"));
  $("#print-btn").addEventListener("click", () => window.print());

  $("#doc-text").value = SAMPLE("bad");
  runRegister($("#doc-text").value);
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
