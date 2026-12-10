/*!
 * i18n.js — KO/EN bilingual overlay, zero network requests. (i18n.template v3.0 런타임)
 *
 * 화면의 한국어 문자열을 그대로 키로 삼아 영어판으로 바꾼다. ?lang=en 링크·저장된 선택·
 * 브라우저 언어 순으로 언어를 정하고, 언어 바꿈 링크를 헤더에 끼워 넣는다.
 * 동적으로 그려지는 내용은 MutationObserver 로 다시 훑는다.
 */
(function () {
  'use strict';

  var DICT = {
"Dueline — 이 고지서, 납기 안인가": "Dueline — is this bill within its due date?",
"대장 넣기로 바로 가기": "Skip to the register",
"Dueline 홈": "Dueline home",
"세외수입 부과·징수 점검": "Non-tax revenue bills and collections",
"주요 섹션": "Main sections",
"대장": "Register",
"판정": "Verdict",
"과목·수납": "Items and collection",
"건별": "By bill",
"보고서": "Report",
"기준": "Rules",
"Due line · 세외수입": "Due line · non-tax revenue",
"부과는 근거로,": "Charged on a basis,",
"수납은 번호로": "collected with a number",
"세외수입은 부과한 이유와 받은 증거가 함께 남아야 합니다.": "Non-tax revenue needs both the reason it was charged and the evidence it was received.",
"부과 근거 조문, 수량과 단가의 산정, 고지일과 송달 방법, 납기와 납부일, 체납 뒤의 독촉, 분납·유예 사유, 결손 요건, 영수번호와 수납 방법을 여덟 신호로 봅니다. 어느 고지서가 설명되지 않는지, 징수율과 체납액이 얼마인지, 보고 문장까지 한 화면에서 만들고 입력은 저장하지도 전송하지도 않습니다.": " The basis article, the quantity × rate arithmetic, the notice date and delivery method, the due date and payment date, dunning after the due date, the reason for any deferral, the ground for a write-off, and the receipt number and collection method are read as eight signals. Which bill cannot be explained, what the collection rate and arrears are, and the report sentences are built on one screen; nothing you enter is stored or sent.",
"표본으로 점검하기": "Check the sample",
"내 대장 넣기": "Add my register",
"기준 보기": "View the rules",
"표본 부과": "sample bills",
"판정 신호": "signals",
"기준 입력": "reference settings",
"전송": "sent",
"표본 세외수입 점검 요약": "Sample non-tax revenue review summary",
"표본 · 열일곱 건 부과": "Sample · seventeen bills",
"17행 · 19열": "17 rows · 19 fields",
"지적 26건": "26 findings",
"판정 분포 — 정상 2 · 참고 1 · 확인 3 · 문제 4 · 부적정 7": "Verdict mix — 2 sound · 1 note · 3 to review · 4 problems · 7 improper",
"정상": "Sound",
"참고": "Note",
"확인": "Review",
"문제": "Problem",
"부적정": "Improper",
"납부자 · 과목": "Payer · item",
"어긋난 자리": "Where it fails",
"한빛 · 수수료": "Hanbit · service fee",
"정우건설 · 사용료": "Jeongwoo Construction · usage fee",
"R-1002 중복": "duplicate R-1002",
"최민석 · 과태료": "Choi Min-seok · fine",
"결손 사유 없음": "write-off with no reason",
"체납": "In arrears ",
"산정 불일치": "Arithmetic mismatches ",
"영수 중복": "Duplicate receipts ",
"01 — 대장": "01 — Register",
"고지서 한 건에 한 줄이면 됩니다": "One line per bill is enough",
"머리글 한 줄과 부과 건당 한 줄입니다. 쉼표와 탭을 모두 받고 엑셀에서 복사한 표를 붙여넣어도 됩니다. 금액은 6000000 또는 6,000,000원처럼 적고, 날짜는 2026-10-30 형식으로 적습니다. 상태는 납부·미납·체납·결손 가운데 하나이고, 비어 있어도 날짜로 다시 판단합니다. 결손사유에는 무재산·소멸시효처럼 근거가 되는 말을 적으세요. 대장은 브라우저 안에서만 읽습니다.": "A header line, then one line per bill. Commas and tabs both work, and a table copied from Excel pastes straight in. Write the amount as 6000000 or 6,000,000 and dates as 2026-10-30. Status takes paid, pending, overdue or written off, and the dates decide it when the status is empty. In the write-off reason, record the ground such as no assets or prescription. The register is read inside the browser only.",
"세외수입 부과·징수 대장": "Non-tax revenue bills and collections register",
"기준일": "Reference date",
"소멸시효 (년)": "Prescription (years)",
"독촉 기준 (회)": "Dunning target (times)",
"독촉 착수 (일)": "Dunning start (days)",
"대장 파일 고르기": "Choose a register file",
"표본 — 어긋난 대장": "Sample — bills that fail",
"표본 — 맞는 대장": "Sample — bills that hold up",
"점검하기": "Check",
"비우기": "Clear",
"머리글 예 — 번호, 부과일, 수입과목, 부과근거, 납부자, 수량, 단가, 금액, 납기, 고지일, 송달, 납부일, 수납방법, 상태, 분납·유예, 독촉, 결손사유, 영수번호, 비고. 열 이름이 조금 달라도 알아보고, 없는 열은 건너뜁니다.": "Header example — no, levied, item, basis, payer, quantity, unit rate, amount, due, noticed, delivery, paid, method, status, deferral, reminders, write-off reason, receipt, note. Similar column names are recognised; missing ones are skipped.",
"02 — 판정": "02 — Verdict",
"이 고지서, 설명되는가": "Can this bill be explained?",
"여덟 신호는 각각 다른 자리를 봅니다. 근거는 어떤 조문·요율로 부과했는가, 산정은 수량×단가가 금액과 맞는가, 고지는 납기 전에 고지서가 나갔는가, 납기는 납기일이 있고 납부가 그 안에 있었는가, 체납은 연체 뒤 독촉이 있었는가, 유예는 사유가 남았는가, 결손은 사유와 시효 요건이 맞는가, 대사는 영수번호와 수납 방법이 남았는가입니다. 각 신호는 그 신호에 걸린 건의 비율만큼 점수를 잃습니다.": "Each of the eight signals looks somewhere else. Basis: which article and rate was it charged under? Arithmetic: does quantity × rate equal the amount? Notice: was the bill out before the due date? Due date: is there a deadline, and was payment inside it? Arrears: was there dunning after the due date? Deferral: is there a reason? Write-off: does the ground match the prescription? Reconciliation: is there a receipt number and collection method? Each signal loses points in proportion to the bills it catches.",
"대장 점수": "Register score",
"높음": "High",
"보통": "Medium",
"낮음": "Low",
"여덟 신호": "Eight signals",
"발견한 것": "What was found",
"심각도 필터": "Severity filter",
"전체": "All",
"03 — 과목·수납": "03 — Items and collection",
"어디서 들어오고, 어디서 멈췄나": "Where the money comes in, and where it stopped",
"수입과목별로 얼마를 부과했고 그중 얼마가 들어왔는지, 납부·연체 납부·체납·결손이 어떻게 나뉘는지 봅니다. 징수율이 낮아도 체납관리대장과 독촉 기록이 있으면 설명되는 체납입니다. 결손액은 사유가 남아 있어야 결손으로 설명됩니다.": "How much was charged by revenue item and how much of it arrived, and how paid, paid late, arrears and write-offs divide. A low collection rate is still explainable when the arrears ledger and dunning records exist. A write-off is explained only when its ground is recorded.",
"수입과목별 금액": "Amount by item",
"수납": "Collected",
"결손": "Written off",
"수납 상태": "Collection status",
"수납 상태 분포": "Collection status distribution",
"납부": "Paid",
"연체 납부": "Paid late",
"미납": "Unpaid",
"징수율": "Collection rate",
"체납액": "In arrears",
"결손액": "Written off amount",
"가장 긴 체납": "Oldest arrears",
"부과액 상위": "Largest bills",
"04 — 건별": "04 — By bill",
"어느 고지서부터 다시 볼까": "Which bill to look at first",
"막대 하나가 부과 한 건이고, 길이는 그 건이 근거·산정·고지·납기·체납·유예·결손·대사에서 얼마나 걸렸는지입니다. 짧은 막대는 “아직 영수번호와 근거로 설명되지 않는 건”입니다. 산정 불일치와 영수 중복부터 손대면, 돌려받아야 할 돈과 사유만 남기면 되는 건을 나눌 수 있습니다.": "One bar is one bill, and its length is how much it lost on basis, arithmetic, notice, due date, arrears, deferral, write-off and reconciliation. A short bar cannot yet be explained by a receipt number and a basis. Starting with arithmetic mismatches and duplicate receipts separates money to recover from entries that need only a ground recorded.",
"건별 완성도": "Bill completeness",
"90점 이상": "90 and above",
"75–90점": "75–90",
"75점 미만": "Below 75",
"부과 건": " bills",
"납부자·과목·금액": "Payer, item, amount",
"문제 유형 필터": "Issue filter",
"산정": "Arithmetic",
"납기": "Due date",
"대사": "Reconciliation",
"납기 · 상태": "Due · status",
"금액 / 영수번호": "Amount / receipt",
"05 — 보고서": "05 — Report",
"징수율에 조건을 붙여": "Put the conditions beside the collection rate",
"몇 건 가운데 몇 건이 어떤 근거·기준일로 점검됐는지, 징수율과 체납액·결손액이 얼마인지 함께 적습니다. 이 보고서는 부과의 적법성이나 회계 처리를 판정하지 않고, 다시 볼 고지서와 남길 증거를 정리할 뿐입니다.": "How many bills out of how many were checked against which basis and reference date, and what the collection rate, arrears and write-offs are. The report does not decide legality or accounting treatment; it lists the bills to look at again and the evidence to keep.",
"보고 문장": "Report sentences",
"문장 복사": "Copy text",
"Markdown 저장": "Save Markdown",
"TXT 저장": "Save TXT",
"JSON 저장": "Save JSON",
"CSV 저장": "Save CSV",
"인쇄 · PDF": "Print · PDF",
"06 — 기준": "06 — Rules",
"무엇을 세고, 무엇은 세지 않는가": "What is counted, and what is not",
"A — 근거": "A — Basis",
"조문과 요율이 먼저": "The article and the rate come first",
"사용료·수수료·부담금·과태료는 저마다 근거 법령과 조례, 산정 요율이 다릅니다. 근거가 비어 있으면 나중에 왜 이 금액을 부과했는지 설명할 수 없습니다. 이 도구는 근거의 내용이 옳은지 판단하지 않고 적혀 있는지만 봅니다.": "Usage fees, service fees, levies and fines each rest on their own law and ordinance and their own rate. Without a recorded basis there is nothing to explain the amount later. This tool does not judge whether the basis is sound, only that it is recorded.",
"B — 산정": "B — Arithmetic",
"수량 × 단가 = 금액": "Quantity × rate = amount",
"수량과 단가가 모두 있으면 곱한 값과 금액을 맞대어 보고, 다르면 차액과 함께 표시합니다. 요율이 정액인 과태료처럼 수량·단가가 없는 건은 이 검산을 건너뜁니다. 금액이 비었거나 0 이하면 부적정입니다.": "When both quantity and rate are present, the product is compared with the amount and any difference is shown. A fixed-amount fine without quantity or rate skips this check. An empty amount, or one at or below zero, is improper.",
"C — 고지·송달": "C — Notice and delivery",
"납기 전에 나갔는가": "Was it out before the due date?",
"고지일이 없거나 고지일이 납기보다 늦으면 납부자가 납기를 지킬 수 없습니다. 송달 방법(등기·전자·직접)이 비면 나중에 도달 여부를 다툴 근거가 없습니다. 고지일 자체가 없는 건은 납기 전 고지를 판단할 수 없어 따로 표시합니다.": "A missing notice date, or a notice date after the due date, leaves the payer no deadline to meet. Without a delivery method, such as registered, electronic or in person, service cannot be shown later. A bill with no notice date at all is marked separately, because early notice cannot be judged.",
"D — 납기": "D — Due date",
"납기일과 납부일": "The deadline and the payment",
"납기일이 없으면 언제까지였는지 말할 수 없습니다. 납기일이 토·일이면 다음 근무일로 보는 것이 보통이라 표시만 해 둡니다. 납부일이 부과일보다 이르면 역전, 납기보다 늦으면 연체 납부로 봅니다.": "Without a due date the deadline cannot be stated. A due date on a Saturday or Sunday is normally moved to the next working day, so it is only flagged. A payment dated before the levy date is reversed; a payment after the due date is late.",
"E — 체납·유예·결손": "E — Arrears, deferral, write-off",
"독촉과 사유가 남았는가": "Is the dunning and the reason on the record?",
"납기를 넘긴 미납은 체납입니다. 기준일(기본 30일)을 넘긴 체납에 독촉이 한 번도 없으면, 90일을 넘겼는데 기준 횟수(기본 3회)에 못 미치면 표시합니다. 결손은 사유가 있어야 하고, 무재산·소멸시효 같은 요건 없이 5년이 지나지 않았으면 요건을 다시 봅니다.": "An unpaid bill past its due date is in arrears. A bill in arrears beyond the grace period, 30 days by default, with no dunning at all is flagged, as is one past 90 days short of the target of three. A write-off needs a reason, and one without a ground such as no assets or prescription before the five-year mark is sent back for review.",
"F — 한계": "F — Limits",
"이 도구가 하지 않는 일": "What this tool does not do",
"부과의 적법성, 요율의 적정성, 회계 처리를 판정하지 않고 감사·징계를 대신하지 않습니다. 가산금·중가산금 계산과 압류 절차는 다루지 않습니다. 현금 수납 영수증과 카드사 입금 내역 대사는 원 시스템에서 확인하세요.": "It does not decide legality, the adequacy of rates or accounting treatment, and does not replace an audit or disciplinary process. It does not compute surcharges and does not cover seizure procedure. Cash receipts and card settlement are reconciled in the source system.",
"표본에 쓴 기준": "Reference used by the sample",
"화면에서 바꿀 수 있습니다": "Changeable on screen",
"항목": "Item",
"기본값": "Default",
"비고": "Note",
"체납 일수를 재는 날": "The day arrears are measured from",
"독촉 착수": "Dunning start",
"30일": "30 days",
"납기 뒤 이만큼 지나면 독촉 대상": "Past this, dunning is due",
"독촉 기준": "Dunning target",
"3회": "3 times",
"체납 90일 초과 시": "Past 90 days in arrears",
"소멸시효": "Prescription",
"5년": "5 years",
"징수권 소멸 — 지방세기본법 준용": "The collection right lapses — local tax act applied",
"납기 연장": "Due-date shift",
"주말 표시": "Weekend flag",
"다음 근무일 규칙은 기관 지침 확인": "Confirm the next-working-day rule",
"산정 검산": "Arithmetic check",
"수량 × 단가": "Quantity × rate",
"둘 다 있을 때만": "Only when both are present",
"이 값은 예시이며 법정 기준이 아닙니다. 기관 지침의 기준을 넣으면 그 값으로 다시 계산합니다.": "These values are examples, not a statutory rate. Enter your institution's rule and the review recalculates.",
"낮은 점수는 “이 대장은 아직 부과와 수납을 근거·증거로 설명하지 못했다”는 뜻입니다. 점수는 부과 건수에 비례하므로, 표본처럼 열일곱 건 가운데 일곱 건이 부적정이면 크게 떨어집니다.": "A low score means the ledger cannot yet explain its charges and collections by basis and evidence. The score is proportional to the number of bills, so a sample where seven of seventeen are improper falls far.",
"세외수입 부과·징수 점검 — 근거·산정·고지·납기·체납·유예·결손·대사를 여덟 신호로. 입력은 저장하지 않고 어디로도 보내지 않습니다.": "Dueline — non-tax revenue bills and collections: basis, arithmetic, notice, due date, arrears, deferral, write-off and reconciliation as eight signals. Nothing you enter is stored or sent.",
"바닥글 링크": "Footer links",
"GitHub 저장소": "GitHub repository",
"대장 넣기": "Add a register",
"기준과 한도": "Rules and reference",
"MIT 라이선스": "MIT licence",
"만든 사람": "Made by",
"© 2026 송창기 · MIT License · 개인정보 처리 없음": "© 2026 Song Chang-gi · MIT License · no personal data",
"버전": "Version"
};
  var TITLE_EN = "Dueline — is this bill within its due date?";
  var META_EN = {"og:locale": "en_US", "og:title": "Is this bill within its due date?", "og:description": "Basis, arithmetic, notice, due date, arrears, deferral, write-off and reconciliation. Eight signals on a non-tax revenue ledger. Never sent.", "twitter:title": "Dueline — is this bill within its due date?", "twitter:description": "Basis, arithmetic, notice, due date, arrears, deferral, write-off, reconciliation. Eight signals on revenue bills.", "og:image:alt": "Dueline screen — eight signals on a non-tax revenue ledger"};

  var KO = /[\uac00-\ud7af]/;
  var LS_KEY = 'i18n-lang';
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt', 'aria-description'];
  var BOT = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|pinterest|kakaotalk|telegrambot|whatsapp|discordbot/i;

  var script = document.currentScript || document.querySelector('script[src*="i18n.js"]');
  var ds = (script && script.dataset) || {};
  var slotSel = ds.slot || '';

  function paramLang() {
    try {
      var v = String(new URLSearchParams(location.search).get('lang') || '').toLowerCase();
      return v === 'en' || v === 'ko' ? v : '';
    } catch (e) { return ''; }
  }
  function storedLang() {
    try {
      var v = String(localStorage.getItem(LS_KEY) || '').toLowerCase();
      return v === 'en' || v === 'ko' ? v : '';
    } catch (e) { return ''; }
  }
  function remember(lang) {
    try { localStorage.setItem(LS_KEY, lang); } catch (e) { /* private mode */ }
  }
  function autoLang() {
    try {
      if (BOT.test(navigator.userAgent || '')) return 'ko';
      var tz = '';
      try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { tz = ''; }
      var nav = String(navigator.language || '').toLowerCase();
      if (tz === 'Asia/Seoul' || nav.indexOf('ko') === 0) return 'ko';
      return 'en';
    } catch (e) { return 'ko'; }
  }

  var q = paramLang();
  var lang = q || storedLang() || autoLang();
  if (q) remember(q);
  var isEN = lang === 'en';

  try {
    document.documentElement.lang = lang;
    document.documentElement.setAttribute('data-lang', lang);
  } catch (e) { /* noop */ }

  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function lookup(s) {
    var k = norm(s);
    if (!k || !KO.test(k)) return null;
    return Object.prototype.hasOwnProperty.call(DICT, k) ? DICT[k] : null;
  }

  function applyAttrs(root) {
    var els = root.querySelectorAll('[placeholder],[aria-label],[title],[alt],[aria-description]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var tag = (el.tagName || '').toLowerCase();
      if (tag === 'script' || tag === 'style') continue;
      for (var j = 0; j < ATTRS.length; j++) {
        var a = ATTRS[j];
        var v = el.getAttribute(a);
        if (!v || !KO.test(v)) continue;
        var t = lookup(v);
        if (t != null) el.setAttribute(a, t);
      }
    }
  }

  function applyText(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var jobs = [];
    var n;
    while ((n = walker.nextNode())) {
      if (!n.nodeValue || !KO.test(n.nodeValue)) continue;
      var parent = (n.parentNode && n.parentNode.nodeName || '').toLowerCase();
      if (parent === 'script' || parent === 'style') continue;
      var t = lookup(n.nodeValue);
      if (t != null) jobs.push([n, t]);
    }
    for (var i = 0; i < jobs.length; i++) jobs[i][0].nodeValue = jobs[i][1];
  }

  function applyAll() {
    if (!document.body) return;
    applyText(document.body);
    applyAttrs(document.body);
    if (isEN) {
      if (document.title) document.title = TITLE_EN;
      Object.keys(META_EN).forEach(function (k) {
        var sel = 'meta[property="' + k + '"],meta[name="' + k + '"]';
        var el = document.querySelector(sel);
        if (el) el.setAttribute('content', META_EN[k]);
      });
    }
  }

  function buildSwitch() {
    var host = null;
    if (slotSel) {
      try { host = document.querySelector(slotSel); } catch (e) { host = null; }
    }
    var box = document.createElement('span');
    box.className = 'lang-switch';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', isEN ? 'Language' : '언어');
    function hrefFor(l) {
      try {
        var u = new URL(location.href);
        u.searchParams.set('lang', l);
        return u.pathname + u.search;
      } catch (e) { return '?lang=' + l; }
    }
    box.innerHTML =
      '<a href="' + hrefFor('ko') + '" lang="ko" hreflang="ko" data-set="ko"' + (isEN ? '' : ' aria-current="true"') + '>KO</a>' +
      '<span class="ls-sep" aria-hidden="true">/</span>' +
      '<a href="' + hrefFor('en') + '" lang="en" hreflang="en" data-set="en"' + (isEN ? ' aria-current="true"' : '') + '>EN</a>';
    box.addEventListener('click', function (e) {
      var a = e.target;
      while (a && a !== box && !(a.getAttribute && a.getAttribute('data-set'))) a = a.parentNode;
      if (a && a !== box) remember(a.getAttribute('data-set'));
    });
    var css = '.lang-switch{display:inline-flex;align-items:center;gap:2px;margin-left:10px;font:700 12px/1 var(--mono,system-ui);letter-spacing:.04em}'
      + '.lang-switch a{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;border-radius:999px;color:var(--muted,#44524d);text-decoration:none}'
      + '.lang-switch a[aria-current="true"]{background:var(--navy-soft,#dde8e1);color:var(--navy,#1f3b33)}'
      + '.lang-switch .ls-sep{color:var(--rule,#c8d2cb)}';
    var st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);
    if (host) host.appendChild(box); else document.body.appendChild(box);
  }

  function start() {
    if (isEN) applyAll();
    buildSwitch();
    if (!isEN) return;
    var pending = false;
    var obs = new MutationObserver(function () {
      if (pending) return;
      pending = true;
      setTimeout(function () { pending = false; applyAll(); }, 60);
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
