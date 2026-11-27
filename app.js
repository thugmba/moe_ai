/* ==========================================================================
   TAIWAN MOE TPR AI RADAR — UNIFIED BILINGUAL CONTROLLER
   All metrics, charts, tables, and filters computed live from TPR_PROJECTS
   and TPR_TOPICS.
   ========================================================================== */
(() => {
  const allProjects = window.TPR_PROJECTS || [];
  const topicData = window.TPR_TOPICS || { topics: [], points: [], explained_variance_ratio: [0, 0, 0] };

  const el = sel => document.querySelector(sel);
  const els = sel => document.querySelectorAll(sel);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));

  let currentLang = localStorage.getItem("tpr_lang") === "ko" ? "ko" : "zh";
  let currentTab = "tab-strategy";
  let currentDeepDomain = "all";
  let currentBizSub = "all";
  let currentBizKw = "";
  let currentQuickFilter = "all";
  let schHeatMode = "count"; // "count" | "pct"
  let selectedClusterHeat = null; // { clusterId, domainKey }
  let filtered = [...allProjects];
  let currentPage = 1;
  const pageSize = 15;

  // Map projectId -> cluster id for quick modal lookup
  const projectClusterMap = new Map((topicData.points || []).map(pt => [pt.id, pt.cluster]));

  // ================= LABEL & TRANSLATION MAPS =================
  const DOMAIN_KO = {
    "人文藝術及設計": "인문예술·디자인",
    "商業及管理": "상업 및 경영",
    "教育": "교육학문",
    "工程": "공학학문",
    "通識(含體育)-通識課程": "교양(일반교양)",
    "[專案]技術實作": "[전안]기술실작",
    "醫護": "의호·간호",
    "民生": "민생·관광",
    "社會(含法政)": "사회(법정 포함)",
    "通識(含體育)-體育課程": "교양(체육)",
    "數理": "수리·자연과학",
    "[專案]大學社會責任(USR)": "[전안]대학사회책임(USR)",
    "生技農科": "생명과학·농학",
    "[專案]情緒健康與福祉": "[전안]정서건강과 복지",
    "通識(含體育)": "교양(기타)"
  };

  const SCHOOL_TYPE_KO = {
    "私立大學": "사립대학",
    "公立大學": "공립(국립)대학",
    "公立技專校院": "공립 기전교원(과기대)",
    "私立技專校院": "사립 기전교원(과기대)",
    "軍警校院": "군경학교",
    "公立空中大學": "공립 방송통신대"
  };

  const TYPE_ZH = {
    "생성·창작": "生成·創作 (GenAI)",
    "전공 도구·분석": "專業工具·數據/程式",
    "대화·피드백": "對話式家教·反饋/助教",
    "AI 리터러시": "AI 素養·倫理/思辨"
  };

  const TYPE_KO = {
    "생성·창작": "생성·창작 (GenAI)",
    "전공 도구·분석": "전공 도구·데이터/코딩",
    "대화·피드백": "대화형 튜터·피드백/조교",
    "AI 리터러시": "AI 리터러시·윤리/비판"
  };

  const PED_ZH = {
    "강의·실습연계": "講授·實作整合",
    "PBL·프로젝트": "PBL 問題/專題導向",
    "체험·게임화": "體驗學習·遊戲化",
    "협력·동료학습": "合作學習·同儕共創",
    "플립드·BOPPPS": "翻轉課堂·BOPPPS",
    "EMI·다국어": "EMI 全英語·多語"
  };

  const PED_KO = {
    "강의·실습연계": "강의·실습 연계",
    "PBL·프로젝트": "PBL 문제/프로젝트 기반",
    "체험·게임화": "체험·게임화/시뮬레이션",
    "협력·동료학습": "협동·동료학습",
    "플립드·BOPPPS": "플립러닝·BOPPPS",
    "EMI·다국어": "EMI·다국어"
  };

  const BIZ_SUBS = [
    { key: "all", zh: "全部商管領域", ko: "경영학 전체" },
    { key: "경영전략·HR·국제기업", zh: "企管 · 組織 · 人資 · 國企", ko: "경영전략·조직·HR·국제경영" },
    { key: "재무·회계·금융", zh: "財務 · 會計 · 稅務 · 金融", ko: "재무·회계·세무·금융" },
    { key: "MIS·데이터·통계", zh: "資管 · 商業數據 · 程式", ko: "MIS·비즈니스 데이터·코딩" },
    { key: "마케팅·유통·이커머스", zh: "行銷 · 流通 · 數位電商", ko: "마케팅·유통·이커머스" }
  ];

  // Title-based descriptive feature dictionary (computed dynamically)
  const FEATURES = [
    {
      key: "genai",
      zh: "生成式 AI",
      ko: "생성형 AI",
      terms: ["生成式AI", "生成式人工智慧", "generative ai", "genai", "aigc"],
      descZh: "題名出現「生成式 AI」或「AIGC」等字詞（僅依題名比對）。",
      descKo: "과제명에 '생성형 AI' 또는 'AIGC' 표현이 포함된 경우입니다 (제목 문자열 기준).",
      qZh: "能否具體說明教師、學生與生成式 AI 在課堂各週次的角色邊界？",
      qKo: "생성형 AI가 수업 주차별로 맡는 역할과 학생 활동의 경계를 구체화했는가?"
    },
    {
      key: "chat",
      zh: "對話式 AI · 助教",
      ko: "대화형 AI · AI 조교",
      terms: ["聊天機器人", "對話機器人", "對話式ai", "ai助教", "ai助理", "chatgpt", "智慧家教", "智慧助教"],
      descZh: "題名提及聊天機器人、對話式 AI、ChatGPT 或課程助教等詞彙。",
      descKo: "제목에 챗봇, 대화형 AI, ChatGPT, AI 조교 등의 표현이 포함된 과제입니다.",
      qZh: "學生與 AI 助教的對話如何回扣核心學習任務，而非僅止於閒聊問答？",
      qKo: "AI 조교와의 대화 기록이 단순 질의를 넘어 어떤 학습 과업으로 연결되는가?"
    },
    {
      key: "theory",
      zh: "理論 · 教學架構",
      ko: "이론 · 교수 프레임워크",
      terms: ["理論", "架構", "模型", "鷹架", "boppps", "tpack", "認知負荷", "自我調節", "ubd"],
      descZh: "題名出現理論、架構、模型或鷹架等詞彙（實際執行深度須查閱原文）。",
      descKo: "제목에 이론, 모형, 비계(Scaffolding) 등의 표현이 포함되었습니다 (실제 설계 깊이는 원문 확인 필요).",
      qZh: "所選理論如何實際轉換為可操作的教學步驟與鷹架工具，而非僅列於名稱？",
      qKo: "제시한 이론을 이름만 나열하지 않고 실제 수업 활동과 어떻게 1:1로 연결하는가?"
    },
    {
      key: "active",
      zh: "專題 · 問題 · 翻轉",
      ko: "PBL · 프로젝트 · 플립러닝",
      terms: ["pbl", "專題導向", "問題導向", "專案導向", "翻轉", "合作學習", "設計思考"],
      descZh: "題名提及專題導向 (PBL)、翻轉課堂、合作學習或設計思考等詞彙。",
      descKo: "제목에 PBL, 플립러닝, 협동학습, 디자인씽킹 관련 표현이 포함되었습니다.",
      qZh: "在主動學習流程中，AI 工具介入前後學生的產出分工如何設計？",
      qKo: "PBL·플립러닝 흐름에서 AI 개입 전후의 학생 주도 활동은 어떻게 구분되는가?"
    },
    {
      key: "assessment",
      zh: "學習成效 · 表現",
      ko: "학습성과 · 수행 평가",
      terms: ["學習成效", "學習成就", "學習表現", "學習成果", "學習績效", "能力提升"],
      descZh: "題名提及學習成效、成就或表現等詞彙（實際評量工具須查閱原文）。",
      descKo: "제목에 학습성과, 학업성취, 수행 향상 등의 표현이 포함되었습니다 (실제 평가 도구는 원문 확인 필요).",
      qZh: "除了滿意度問卷外，預計使用何種客觀作業評分規準或前後測檢驗成效？",
      qKo: "만족도 설문 외에 어떤 학생 산출물 루브릭이나 객관적 지표로 성과를 검증할 것인가?"
    },
    {
      key: "critical",
      zh: "批判 · 查核 · 解題",
      ko: "비판 · 검증 · 문제해결",
      terms: ["批判", "查核", "事實查核", "問題解決", "問題分析", "思辨", "素養"],
      descZh: "題名提及批判思考、素養、事實查核或問題解決等詞彙。",
      descKo: "제목에 비판적 사고, AI 리터러시, 팩트체크, 문제해결 관련 표현이 포함되었습니다.",
      qZh: "學生如何對 AI 生成內容進行事實核對、辨識偏誤或反思限制？",
      qKo: "학생이 AI 산출물의 오류·가정을 직접 검증하고 성찰하는 과업이 설계되어 있는가?"
    },
    {
      key: "affect",
      zh: "動機 · 效能 · 焦慮",
      ko: "동기 · 자기효능 · 불안",
      terms: ["動機", "自我效能", "焦慮", "學習投入", "參與度", "自信"],
      descZh: "題名提及學習動機、自我效能、投入或焦慮等構念（量表設計須查閱原文）。",
      descKo: "제목에 학습동기, 자기효능감, 참여도, 불안 등 정서 변인을 언급했습니다 (척도 사용 여부는 원문 확인 필요).",
      qZh: "採用之心理量表是否具有信效度文獻依據，並與認知表現指標互補？",
      qKo: "사용할 정서 척도의 타당도 근거와 함께 학업 성취 지표를 병행 측정하는가?"
    },
    {
      key: "language",
      zh: "EMI · 雙語 · 英語",
      ko: "EMI · 이중언어 · 영어",
      terms: ["emi", "全英語", "雙語", "英語", "英文", "esp"],
      descZh: "題名提及 EMI、全英語、雙語、英語或英文等詞彙。",
      descKo: "제목에 EMI, 전영어, 이중언어, 영어 관련 표현이 포함되었습니다.",
      qZh: "語言中心課程與專業學科 EMI 的學習者差異（語文 vs 專業負荷）如何處理？",
      qKo: "어학 수업과 전공 EMI 수업 간 학습자 이질성(언어 부담 vs 전공 난이도)을 어떻게 다루는가?"
    },
    {
      key: "action",
      zh: "行動研究",
      ko: "실행연구 (Action Research)",
      terms: ["行動研究"],
      descZh: "題名標示「行動研究」之計畫（實際研究循環與資料蒐集須查閱原文）。",
      descKo: "제목에 '실행연구'를 명시한 과제입니다 (실제 순환 실행과 자료 수집 절차는 원문 확인 필요).",
      qZh: "研究問題、多輪教學循環修正紀錄與資料三角檢證步驟是否一致？",
      qKo: "연구질문과 다회차 수업 개선 사이클, 자료 삼각검증 절차가 서로 맞물리는가?"
    }
  ];

  const BIZ_KEYWORDS = [
    { key: "生成式AI", zh: "生成式 AI", ko: "생성형 AI", terms: ["生成式ai", "生成式人工智慧", "genai", "aigc"] },
    { key: "聊天/助教", zh: "聊天 / 助教", ko: "챗봇 / AI 조교", terms: ["聊天", "對話", "助教", "助理", "chatgpt"] },
    { key: "PBL/專題", zh: "PBL / 專題", ko: "PBL / 프로젝트", terms: ["pbl", "專題", "問題導向", "專案"] },
    { key: "翻轉/BOPPPS", zh: "翻轉 / BOPPPS", ko: "플립러닝 / BOPPPS", terms: ["翻轉", "boppps"] },
    { key: "學習成效", zh: "學習成效", ko: "학습성과", terms: ["成效", "成就", "表現", "績效"] },
    { key: "批判/查核", zh: "批判 / 查核", ko: "비판 / 검증", terms: ["批判", "查核", "檢核", "問題解決", "問題分析"] },
    { key: "EMI/雙語", zh: "EMI / 雙語", ko: "EMI / 이중언어", terms: ["emi", "全英語", "雙語", "英語", "英文"] },
    { key: "鷹架", zh: "學習鷹架", ko: "스캐폴딩(비계)", terms: ["鷹架", "梯子", "scaffold"] },
    { key: "行動研究", zh: "行動研究", ko: "실행연구", terms: ["行動研究"] }
  ];

  function matchesTerms(project, terms) {
    const title = ((project.name || "") + " " + (project.nameKo || "")).toLowerCase();
    return terms.some(t => title.includes(t.toLowerCase()));
  }

  function getProjectTitle(p) {
    if (currentLang === "ko" && p && p.nameKo) {
      return p.nameKo;
    }
    return (p && p.name) || "";
  }

  function translateDomain(dom) {
    return currentLang === "ko" ? (DOMAIN_KO[dom] || dom) : dom;
  }

  function translateSchoolType(st) {
    return currentLang === "ko" ? (SCHOOL_TYPE_KO[st] || st) : st;
  }

  function translateType(t) {
    return currentLang === "ko" ? (TYPE_KO[t] || t) : (TYPE_ZH[t] || t);
  }

  function translatePedagogy(p) {
    return currentLang === "ko" ? (PED_KO[p] || p) : (PED_ZH[p] || p);
  }

  function translateDownload(d) {
    if (currentLang === "zh") return d;
    return d === "可下載" ? "다운로드 가능" : "공개 유예";
  }

  // ================= KPI STRIP =================
  function renderKPIs() {
    const ko = currentLang === "ko";
    const total = allProjects.length;
    const y113 = allProjects.filter(p => p.y === 113).length;
    const y114 = allProjects.filter(p => p.y === 114).length;
    const growth = y113 ? (((y114 - y113) / y113) * 100).toFixed(1) : "0.0";
    const domCount = new Set(allProjects.map(p => p.domain)).size;
    const schoolCount = new Set(allProjects.map(p => p.school)).size;
    const openCount = allProjects.filter(p => p.download === "可下載").length;
    const openPct = ((openCount / total) * 100).toFixed(1);
    const clusterCount = (topicData.topics || []).length || 8;

    const kpis = ko ? [
      { label: "수집 과제 총수", val: total, unit: "건", cls: "", sub: `113년 ${y113}건 → 114년 ${y114}건 (+${growth}%)` },
      { label: "원본 학문분야", val: domCount, unit: "개 분류", cls: "c-blue", sub: "인문예술 85 · 상업경영 77 · 교육 67" },
      { label: "표본 내 대학교 수", val: schoolCount, unit: "개교", cls: "c-purple", sub: "국·사립대, 과기대, 군경·방통대 포함" },
      { label: "보고서 즉시 다운로드", val: openCount, unit: "건", cls: "c-green", sub: `전체의 ${openPct}% (공개 유예 ${total - openCount}건)` },
      { label: "3D 의미 군집", val: clusterCount, unit: "개", cls: "c-amber", sub: "MiniLM 임베딩 · K-means k=8" }
    ] : [
      { label: "樣本計畫總數", val: total, unit: "件", cls: "", sub: `113年 ${y113}件 → 114年 ${y114}件 (+${growth}%)` },
      { label: "原始學門分類", val: domCount, unit: "類", cls: "c-blue", sub: "人文藝術 85 · 商管 77 · 教育 67" },
      { label: "樣本涵蓋校院", val: schoolCount, unit: "所", cls: "c-purple", sub: "含公私立大學、技專、軍警及空大" },
      { label: "即時可下載報告", val: openCount, unit: "件", cls: "c-green", sub: `占全體 ${openPct}% (延後公開 ${total - openCount}件)` },
      { label: "語意主題群集", val: clusterCount, unit: "群", cls: "c-amber", sub: "MiniLM 嵌入向量 · K-means k=8" }
    ];

    el("#kpiTicker").innerHTML = kpis.map(k => `
      <div class="kpi-item">
        <span class="kpi-label">${k.label}</span>
        <span class="kpi-val ${k.cls}">${k.val}<small>${k.unit}</small></span>
        <span class="kpi-sub">${k.sub}</span>
      </div>
    `).join("");
  }

  // ================= TAB 1: STRATEGY & FEATURES =================
  function renderTab1() {
    const ko = currentLang === "ko";

    el("#officialLinks").innerHTML = `
      <a class="official-link" href="https://www.ouk.edu.tw/FileDownload/Activities/20261109111634235274338.pdf" target="_blank" rel="noopener noreferrer">
        ${ko ? "116년도 공식 모집 공고·계획서 양식 (PDF) ↗" : "116年度官方徵件規範與計畫書格式 (PDF) ↗"}
      </a>
      <a class="official-link" href="https://www.npust.edu.tw/portaldoc/news/117044_1.PDF" target="_blank" rel="noopener noreferrer">
        ${ko ? "116년도 전안 통합(EMI·정서건강·전환정의) 공문 ↗" : "116年度專案整合說明公文 (EMI/情緒健康/轉型正義) ↗"}
      </a>
      <a class="official-link" href="https://tpr.moe.edu.tw/zh/result/achievements" target="_blank" rel="noopener noreferrer">
        ${ko ? "교육부 교학실천연구 성과 포털 ↗" : "教育部教學實踐研究計畫成果專區 ↗"}
      </a>
    `;

    const steps = ko ? [
      { num: "STEP 01", title: "수업 문제와 근거 진단", desc: "특정 과목에서 어떤 학생이 어떤 과업에 어려움을 겪는지 기존 과제·성적·관찰 자료 등 확인 가능한 근거로 출발점을 제시합니다." },
      { num: "STEP 02", title: "연구질문과 AI 역할 설계", desc: "관찰할 변화를 연구질문으로 정하고, AI의 기능과 학생·교수자의 주차별 활동 및 인지 지원(예: 비계/점검표)을 구체화합니다." },
      { num: "STEP 03", title: "성과평가와 분석 정렬", desc: "연구질문마다 자료, 측정 시점, 평가 루브릭과 분석 방법을 1:1로 대응시킵니다. 가능하면 사전·사후 비교를 활용하고 단일집단 인과 해석에 유의합니다." },
      { num: "STEP 04", title: "문헌 비교와 윤리·116 규범", desc: "국내외 선행연구와 수업 맥락을 비교하고, 학생 연구참여 동의 및 성적 평가 분리 원칙과 116년도 개편 학문 기준을 확인합니다." }
    ] : [
      { num: "STEP 01", title: "教學問題與實證基準", desc: "清楚界定哪類學生在何種學習任務遇到瓶頸，並以過往作業、評量表現或課堂觀察作為可查證之起點依據。" },
      { num: "STEP 02", title: "研究問題與 AI 角色分工", desc: "將欲觀察的改變轉化為明確研究問題，依週次說明 AI、教師與學生在教學介入（如鷹架或檢核表）中的具體分工。" },
      { num: "STEP 03", title: "評量對齊與成效檢驗", desc: "為每項研究問題對應蒐集資料、測量時點、評量規準 (Rubric) 與分析方法；可行時納入試前試後比較，謹慎推論單組因果。" },
      { num: "STEP 04", title: "文獻對話與研究倫理", desc: "連結國內外相關研究與自身課堂情境，檢視學生知情同意、研究參與與學期成績評量之區隔，並核對 116 年度官方徵件規定。" }
    ];

    el("#frameworkGrid").innerHTML = steps.map(s => `
      <article class="card step-card">
        <span class="step-num">${s.num}</span>
        <h4>${s.title}</h4>
        <p>${s.desc}</p>
      </article>
    `).join("");

    // Domain dropdown for Feature Explorer
    const domains = [...new Set(allProjects.map(p => p.domain))].sort((a, b) => {
      const ca = allProjects.filter(p => p.domain === a).length;
      const cb = allProjects.filter(p => p.domain === b).length;
      return cb - ca;
    });
    const domSelect = el("#featDomainSelect");
    const prevDom = domSelect.value || "all";
    domSelect.innerHTML = `<option value="all">${ko ? `전체 학문 (${allProjects.length}건)` : `全部學門 (${allProjects.length}件)`}</option>` +
      domains.map(d => {
        const cnt = allProjects.filter(p => p.domain === d).length;
        return `<option value="${esc(d)}">${esc(translateDomain(d))} (${cnt})</option>`;
      }).join("");
    if ([...domSelect.options].some(o => o.value === prevDom)) domSelect.value = prevDom;

    // Pair dropdowns
    const selA = el("#pairSelectA");
    const selB = el("#pairSelectB");
    const prevA = selA.value || "theory";
    const prevB = selB.value || "assessment";
    const optsHtml = FEATURES.map(f => `<option value="${f.key}">${esc(ko ? f.ko : f.zh)}</option>`).join("");
    selA.innerHTML = optsHtml;
    selB.innerHTML = optsHtml;
    selA.value = prevA;
    selB.value = prevB;

    // Preset pair buttons
    const presets = [
      ["theory", "assessment"],
      ["active", "critical"],
      ["language", "critical"],
      ["action", "assessment"]
    ];
    el("#pairPresets").innerHTML = presets.map(([a, b]) => {
      const fa = FEATURES.find(f => f.key === a);
      const fb = FEATURES.find(f => f.key === b);
      return `<button type="button" class="btn-secondary" data-pair-a="${a}" data-pair-b="${b}">${esc(ko ? fa.ko : fa.zh)} &times; ${esc(ko ? fb.ko : fb.zh)}</button>`;
    }).join("");

    el("#pairPresets").querySelectorAll("button").forEach(btn => {
      btn.addEventListener("click", () => {
        el("#pairSelectA").value = btn.dataset.pairA;
        el("#pairSelectB").value = btn.dataset.pairB;
        renderFeatureExplorer();
      });
    });

    renderFeatureExplorer();
  }

  function renderFeatureExplorer() {
    const ko = currentLang === "ko";
    const dom = el("#featDomainSelect").value || "all";
    const subset = dom === "all" ? allProjects : allProjects.filter(p => p.domain === dom);
    const total = subset.length;

    el("#featSummaryStrip").innerHTML = ko
      ? `<span>현재 범위: <strong>${esc(dom === "all" ? "전체 학문" : translateDomain(dom))}</strong> · <strong>${total}건</strong> (제목 내 지정 키워드 포함 건수, 중복 허용)</span>`
      : `<span>目前檢視：<strong>${esc(dom === "all" ? "全部學門" : dom)}</strong> · <strong>${total}件</strong>（依計畫題名關鍵詞比對，可重複歸類）</span>`;

    const ranked = FEATURES.map(f => ({
      f,
      items: subset.filter(p => matchesTerms(p, f.terms))
    })).sort((a, b) => b.items.length - a.items.length);

    el("#featureCardsGrid").innerHTML = ranked.map(({ f, items }) => {
      const pct = total ? ((items.length / total) * 100).toFixed(1) : "0.0";
      const examplesHtml = items.slice(0, 2).map(p => `
        <div>
          <button type="button" class="example-btn" data-open-id="${esc(p.id)}">${esc(getProjectTitle(p))}</button>
          <span class="example-meta">${esc(p.school)} · ${p.y}</span>
        </div>
      `).join("") || `<span class="example-meta">${ko ? "해당 범위 내 일치 제목 없음" : "此範圍內無符合題名"}</span>`;

      return `
        <article class="card feat-card">
          <div class="feat-head">
            <h4>${esc(ko ? f.ko : f.zh)}</h4>
            <span class="feat-stat">${items.length} / ${total} (${pct}%)</span>
          </div>
          <div class="feat-bar-track"><div class="feat-bar-fill" style="width:${pct}%"></div></div>
          <p class="feat-desc">${esc(ko ? f.descKo : f.descZh)}</p>
          <div class="feat-question"><strong>${ko ? "설계 점검 질문:" : "撰寫檢核提問："}</strong> ${esc(ko ? f.qKo : f.qZh)}</div>
          <details class="feat-terms">
            <summary>${ko ? "판정 키워드 보기" : "檢視比對關鍵詞"} (${f.terms.length})</summary>
            <p>${f.terms.map(esc).join(" · ")}</p>
          </details>
          <div class="feat-examples">
            <span class="feat-examples-label">${ko ? "선정 사례 예시" : "核定案例參考"}</span>
            ${examplesHtml}
          </div>
        </article>
      `;
    }).join("");

    // Render 9x9 Feature Co-occurrence Upper-Triangular Heatmap
    const keyA = el("#pairSelectA").value;
    const keyB = el("#pairSelectB").value;
    const shortFeat = f => (ko ? f.ko : f.zh).split("·")[0].trim();
    const pairCounts = [];
    let maxPair = 1;
    for (let i = 0; i < FEATURES.length; i++) {
      for (let j = i + 1; j < FEATURES.length; j++) {
        const cnt = subset.filter(p => matchesTerms(p, FEATURES[i].terms) && matchesTerms(p, FEATURES[j].terms)).length;
        pairCounts.push({ i, j, cnt });
        if (cnt > maxPair) maxPair = cnt;
      }
    }

    el("#featMatrixWrap").innerHTML = `
      <table class="matrix-table" aria-label="Feature Co-occurrence Matrix">
        <thead>
          <tr>
            <th class="row-head">${ko ? "특징 쌍 (클릭하여 조회)" : "特徵組合（點擊查詢）"}</th>
            ${FEATURES.map(f => `<th title="${esc(ko ? f.ko : f.zh)}">${esc(shortFeat(f))}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${FEATURES.map((fi, i) => `
            <tr>
              <th class="row-head">${esc(ko ? fi.ko : fi.zh)}</th>
              ${FEATURES.map((fj, j) => {
                if (i === j) return `<td class="matrix-cell is-diag">&mdash;</td>`;
                const a = Math.min(i, j);
                const b = Math.max(i, j);
                const cnt = pairCounts.find(x => x.i === a && x.j === b)?.cnt || 0;
                const isSel = (fi.key === keyA && fj.key === keyB) || (fj.key === keyA && fi.key === keyB);
                const alpha = cnt ? (0.12 + 0.65 * (cnt / maxPair)).toFixed(2) : 0;
                const style = cnt ? `background:rgba(74, 21, 75, ${alpha}); color:${cnt / maxPair > 0.72 ? "#fff" : "#1d1d1d"};` : "";
                return `<td class="matrix-cell ${cnt === 0 ? "is-empty" : ""} ${isSel ? "is-selected" : ""}" style="${style}" data-mx-a="${fi.key}" data-mx-b="${fj.key}" title="${esc(shortFeat(fi))} × ${esc(shortFeat(fj))}: ${cnt}">${cnt}</td>`;
              }).join("")}
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;

    el("#featMatrixWrap").querySelectorAll("[data-mx-a]").forEach(cell => {
      cell.addEventListener("click", () => {
        el("#pairSelectA").value = cell.dataset.mxA;
        el("#pairSelectB").value = cell.dataset.mxB;
        renderFeatureExplorer();
      });
    });

    // Render Co-occurrence result
    const fA = FEATURES.find(f => f.key === keyA);
    const fB = FEATURES.find(f => f.key === keyB);
    const matched = (fA && fB)
      ? subset.filter(p => matchesTerms(p, fA.terms) && matchesTerms(p, fB.terms))
      : [];
    const pairPct = total ? ((matched.length / total) * 100).toFixed(1) : "0.0";

    el("#pairResultBox").innerHTML = `
      <div class="cooccur-result-head">
        <span><strong>${esc(ko ? fA.ko : fA.zh)}</strong> &times; <strong>${esc(ko ? fB.ko : fB.zh)}</strong></span>
        <span class="cooccur-count">${matched.length} / ${total} ${ko ? "건" : "件"} (${pairPct}%)</span>
      </div>
      ${matched.length ? `
        <div class="cooccur-list">
          ${matched.slice(0, 6).map(p => `
            <div class="cooccur-item">
              <button type="button" class="example-btn" data-open-id="${esc(p.id)}">${esc(getProjectTitle(p))}</button>
              <span class="example-meta">${esc(p.school)} · ${esc(translateDomain(p.domain))} · ${p.y}</span>
            </div>
          `).join("")}
        </div>
      ` : `<p class="example-meta">${ko ? "현재 범위에서 두 조건을 동시에 포함한 제목이 없습니다." : "目前學門範圍內無同時包含兩項字詞之計畫題名。"}</p>`}
    `;
  }

  // ================= TAB 2: DOMAIN & EMI DEEP DIVE =================
  function renderTab2() {
    const ko = currentLang === "ko";
    const domCounts = {};
    for (const p of allProjects) domCounts[p.domain] = (domCounts[p.domain] || 0) + 1;
    const sortedDoms = Object.entries(domCounts).sort((a, b) => b[1] - a[1]);

    // Populate 15-domain dropdown
    const sel = el("#domDeepSelect");
    sel.innerHTML = `<option value="all">${ko ? `전체 학문 (${allProjects.length}건)` : `全部學門 (${allProjects.length}件)`}</option>` +
      sortedDoms.map(([d, c]) => `<option value="${esc(d)}">${esc(translateDomain(d))} (${c})</option>`).join("");
    sel.value = currentDeepDomain;

    // Top 6 quick pills + All
    const quickDoms = [["all", allProjects.length], ...sortedDoms.slice(0, 6)];
    el("#domQuickPills").innerHTML = quickDoms.map(([d, c]) => {
      const label = d === "all" ? (ko ? "전체" : "全部") : translateDomain(d);
      const active = currentDeepDomain === d ? "active" : "";
      return `<button type="button" class="filter-pill ${active}" data-deep-dom="${esc(d)}">${esc(label)} (${c})</button>`;
    }).join("");

    el("#domQuickPills").querySelectorAll("[data-deep-dom]").forEach(btn => {
      btn.addEventListener("click", () => {
        currentDeepDomain = btn.dataset.deepDom;
        currentBizSub = "all";
        currentBizKw = "";
        renderTab2();
      });
    });

    const domProjects = currentDeepDomain === "all"
      ? allProjects
      : allProjects.filter(p => p.domain === currentDeepDomain);

    const y113 = domProjects.filter(p => p.y === 113).length;
    const y114 = domProjects.filter(p => p.y === 114).length;
    const yoyText = y113 > 0
      ? `${y114 >= y113 ? "+" : ""}${(((y114 - y113) / y113) * 100).toFixed(1)}%`
      : (y114 > 0 ? "NEW" : "0%");
    const openCnt = domProjects.filter(p => p.download === "可下載").length;
    const openPct = domProjects.length ? ((openCnt / domProjects.length) * 100).toFixed(1) : "0.0";
    const schCnt = new Set(domProjects.map(p => p.school)).size;
    const sharePct = ((domProjects.length / allProjects.length) * 100).toFixed(1);

    el("#domKpiStrip").innerHTML = ko ? `
      <div class="emi-stat-box"><span>선택 범위 과제 수</span><strong>${domProjects.length}건 <small style="font-size:12px; color:var(--ink-mute);">(${sharePct}%)</small></strong></div>
      <div class="emi-stat-box"><span>연도별 추이 (113→114)</span><strong>${y113} → ${y114} <small style="font-size:12px; color:var(--semantic-success);">(${yoyText})</small></strong></div>
      <div class="emi-stat-box"><span>보고서 즉시 다운로드</span><strong>${openCnt}건 <small style="font-size:12px; color:var(--ink-mute);">(${openPct}%)</small></strong></div>
      <div class="emi-stat-box"><span>참여 대학 수</span><strong>${schCnt}개교</strong></div>
    ` : `
      <div class="emi-stat-box"><span>所選範圍計畫數</span><strong>${domProjects.length}件 <small style="font-size:12px; color:var(--ink-mute);">(${sharePct}%)</small></strong></div>
      <div class="emi-stat-box"><span>年度變化 (113→114)</span><strong>${y113} → ${y114} <small style="font-size:12px; color:var(--semantic-success);">(${yoyText})</small></strong></div>
      <div class="emi-stat-box"><span>即時可下載報告</span><strong>${openCnt}件 <small style="font-size:12px; color:var(--ink-mute);">(${openPct}%)</small></strong></div>
      <div class="emi-stat-box"><span>涵蓋校院數</span><strong>${schCnt}所</strong></div>
    `;

    // Optional exploratory sub-domain filter when 商業及管理 is selected
    const bizWrap = el("#bizSubWrap");
    if (currentDeepDomain === "商業及管理") {
      bizWrap.hidden = false;
      el("#bizSubGrid").innerHTML =
        `<span class="quick-pill-label">${ko ? "경영 세부(탐색):" : "商管次領域(探索)："}</span>` +
        BIZ_SUBS.map(sub => {
          const list = sub.key === "all" ? domProjects : domProjects.filter(p => p.bizSub === sub.key);
          const active = currentBizSub === sub.key ? "active" : "";
          return `<button type="button" class="filter-pill ${active}" data-biz-sub="${esc(sub.key)}">${esc(ko ? sub.ko : sub.zh)} (${list.length})</button>`;
        }).join("");
      el("#bizSubGrid").querySelectorAll("[data-biz-sub]").forEach(btn => {
        btn.addEventListener("click", () => {
          currentBizSub = btn.dataset.bizSub;
          renderTab2();
        });
      });
    } else {
      bizWrap.hidden = true;
      currentBizSub = "all";
    }

    // Domain Keyword chips
    const domDisplayName = currentDeepDomain === "all" ? (ko ? "전체 학문" : "全部學門") : translateDomain(currentDeepDomain);
    el("#bizKwHead").textContent = ko
      ? `${domDisplayName} 과제명 키워드 스캔 (${domProjects.length}건 중)`
      : `${domDisplayName} 題名關鍵字掃描 (${domProjects.length}件中)`;

    el("#bizKwChips").innerHTML = BIZ_KEYWORDS.map(kw => {
      const count = domProjects.filter(p => matchesTerms(p, kw.terms)).length;
      const active = currentBizKw === kw.key ? "active" : "";
      return `
        <button type="button" class="kw-chip ${active}" data-biz-kw="${esc(kw.key)}">
          <span>${esc(ko ? kw.ko : kw.zh)}</span>
          <strong>${count}</strong>
        </button>
      `;
    }).join("");

    el("#bizKwChips").querySelectorAll(".kw-chip").forEach(chip => {
      chip.addEventListener("click", () => {
        currentBizKw = currentBizKw === chip.dataset.bizKw ? "" : chip.dataset.bizKw;
        renderTab2();
      });
    });

    el("#bizKwNote").textContent = ko
      ? `선택한 범위(${domDisplayName}, 총 ${domProjects.length}건)의 제목 내 키워드 포함 건수입니다. 키워드를 누르면 아래 표가 즉시 필터링됩니다.`
      : `統計目前範圍（${domDisplayName}，共 ${domProjects.length} 件）題名中出現該字詞之件數；點擊膠囊可即時篩選下方清單。`;

    // EMI mini stats for selected domain vs overall
    const emiAll = allProjects.filter(p => p.isEmi);
    const emiDom = domProjects.filter(p => p.isEmi);
    const emiTitleDom = domProjects.filter(p => matchesTerms(p, ["emi", "全英語", "雙語"]));

    el("#emiMiniStats").innerHTML = ko ? `
      <div class="emi-stat-box"><span>전체 EMI 탐색 태그</span><strong>${emiAll.length}건</strong></div>
      <div class="emi-stat-box"><span>선택 학문 EMI 태그</span><strong>${emiDom.length}건</strong></div>
      <div class="emi-stat-box"><span>제목 내 EMI·이중언어</span><strong>${emiTitleDom.length}건</strong></div>
    ` : `
      <div class="emi-stat-box"><span>全體 EMI 探索標籤</span><strong>${emiAll.length}件</strong></div>
      <div class="emi-stat-box"><span>本學門 EMI 標籤</span><strong>${emiDom.length}件</strong></div>
      <div class="emi-stat-box"><span>題名含 EMI/雙語</span><strong>${emiTitleDom.length}件</strong></div>
    `;

    const emiList = emiDom.length ? emiDom : emiTitleDom;
    el("#emiBizList").innerHTML = emiList.length
      ? emiList.slice(0, 5).map(p => `
          <div class="emi-preview-row">
            <button type="button" class="example-btn" data-open-id="${esc(p.id)}">${esc(getProjectTitle(p))}</button>
            <span class="example-meta">${esc(p.school)} · ${esc(translateDomain(p.domain))} · ${p.y}</span>
          </div>
        `).join("")
      : `<p class="example-meta">${ko ? "선택한 학문에 EMI 태그/키워드가 포함된 과제가 없습니다." : "所選學門目前無含 EMI 標籤或關鍵字之計畫。"}</p>`;

    renderBizTable();
  }

  function renderBizTable() {
    const ko = currentLang === "ko";
    const domProjects = currentDeepDomain === "all"
      ? allProjects
      : allProjects.filter(p => p.domain === currentDeepDomain);
    const q = (el("#bizSearch").value || "").trim().toLowerCase();
    const yVal = el("#bizYearFilter").value || "all";
    const kwObj = BIZ_KEYWORDS.find(k => k.key === currentBizKw);

    const list = domProjects.filter(p => {
      if (currentDeepDomain === "商業及管理" && currentBizSub !== "all" && p.bizSub !== currentBizSub) return false;
      if (yVal !== "all" && String(p.y) !== yVal) return false;
      if (kwObj && !matchesTerms(p, kwObj.terms)) return false;
      if (q) {
        const hay = `${p.school} ${p.dept} ${p.teacher} ${p.name} ${p.nameKo || ""} ${translateDomain(p.domain)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const domLabel = currentDeepDomain === "all" ? (ko ? "전체 학문" : "全部學門") : translateDomain(currentDeepDomain);
    el("#bizTableHead").textContent = ko
      ? `${domLabel} 과제 목록 (${list.length} / ${domProjects.length}건)`
      : `${domLabel} 核定計畫清單 (${list.length} / ${domProjects.length}件)`;

    const isBiz = currentDeepDomain === "商業及管理";
    el("#bizTableThead").innerHTML = ko ? `
      <th style="width:70px;">연도</th>
      <th style="width:170px;">${isBiz ? "세부 분야(탐색)" : "원본 학문분야"}</th>
      <th style="width:185px;">대학 · 학과</th>
      <th style="width:120px;">연구자</th>
      <th>과제명</th>
      <th style="width:100px;">보고서</th>
    ` : `
      <th style="width:70px;">年度</th>
      <th style="width:170px;">${isBiz ? "細部次領域(探索)" : "原始學門"}</th>
      <th style="width:185px;">學校 · 系所</th>
      <th style="width:120px;">計畫主持人</th>
      <th>計畫名稱</th>
      <th style="width:100px;">成果報告</th>
    `;

    el("#bizRows").innerHTML = list.length ? list.slice(0, 120).map(p => {
      const subObj = BIZ_SUBS.find(s => s.key === p.bizSub);
      const col2 = isBiz ? (subObj ? (ko ? subObj.ko : subObj.zh) : "-") : translateDomain(p.domain);
      return `
        <tr>
          <td><span class="p-tag">${p.y}</span></td>
          <td><span class="p-tag sub">${esc(col2)}</span></td>
          <td><strong>${esc(p.school)}</strong><br><small style="color:var(--ink-mute);">${esc(p.dept)}</small></td>
          <td>${esc(p.teacher)} <small style="color:var(--ink-mute);">${esc(p.title)}</small></td>
          <td><button type="button" class="p-name" data-open-id="${esc(p.id)}">${esc(ko && p.nameKo ? p.nameKo : p.name)}</button>${ko && p.nameKo ? `<div class="p-name-orig">${esc(p.name)}</div>` : ""}</td>
          <td><span class="${p.download === "可下載" ? "status-open" : "status-embargo"}">${esc(translateDownload(p.download))}</span></td>
        </tr>
      `;
    }).join("") : `<tr><td colspan="6" style="text-align:center; padding:24px; color:var(--ink-mute);">${ko ? "조건에 맞는 과제가 없습니다." : "無符合條件之計畫。"}</td></tr>`;
  }

  // ================= TAB 3: 3D CLUSTERS & DOMAINS =================
  function renderTab3() {
    const ko = currentLang === "ko";
    const topics = topicData.topics || [];
    const colors = (window.TopicViz && window.TopicViz.COLORS) || ["#4a154b"];
    const activeCluster = window.TopicViz ? window.TopicViz.getActiveCluster() : "all";
    const projectMap = new Map(allProjects.map(p => [p.id, p]));

    // Cluster filter pills
    el("#clusterFilterPills").innerHTML =
      `<button type="button" class="cluster-pill ${activeCluster === "all" ? "active" : ""}" data-cluster="all">${ko ? `전체 군집 (${allProjects.length})` : `全部群集 (${allProjects.length})`}</button>` +
      topics.map(t => `
        <button type="button" class="cluster-pill ${activeCluster === t.id ? "active" : ""}" data-cluster="${t.id}">
          <span class="cluster-dot" style="background:${colors[t.id % colors.length]}"></span>
          <span>${ko ? `군집 ${t.id + 1}` : `群集 ${t.id + 1}`} (${t.size})</span>
        </button>
      `).join("");

    el("#clusterFilterPills").querySelectorAll(".cluster-pill").forEach(btn => {
      btn.addEventListener("click", () => {
        const val = btn.dataset.cluster === "all" ? "all" : Number(btn.dataset.cluster);
        if (window.TopicViz) window.TopicViz.setCluster(val);
        renderTab3();
      });
    });

    const expVar = (topicData.explained_variance_ratio || []).reduce((a, b) => a + b, 0) * 100;
    el("#topicMetaBar").innerHTML = ko
      ? `<span>모델: paraphrase-multilingual-MiniLM-L12-v2 · K-means k=${topics.length} · 3D PCA</span><span>상위 3개 주성분 누적 설명 분산: ${expVar.toFixed(1)}% (투영 거리 왜곡 유의)</span>`
      : `<span>模型：paraphrase-multilingual-MiniLM-L12-v2 · K-means k=${topics.length} · 3D PCA</span><span>前 3 主成分累積解釋變異：${expVar.toFixed(1)}%（3D 投影僅供探索）</span>`;

    // Cluster cards
    el("#clusterCardsGrid").innerHTML = topics.map(t => {
      const col = colors[t.id % colors.length];
      const highlighted = activeCluster === t.id ? "is-highlighted" : "";
      const reps = (t.representatives || []).map(id => projectMap.get(id)).filter(Boolean);
      return `
        <article class="card cluster-card ${highlighted}">
          <div class="cluster-card-head">
            <span class="cluster-card-title" style="color:${col};">
              <span class="cluster-dot" style="background:${col};"></span>
              ${ko ? `군집 ${t.id + 1}` : `群集 ${t.id + 1}`}
            </span>
            <span class="count-badge">${t.size} ${ko ? "건" : "件"}</span>
          </div>
          <div class="cluster-terms">
            ${(t.terms || []).map(term => `<span class="term-tag">${esc(term)}</span>`).join("")}
          </div>
          <button type="button" class="cluster-focus-btn" data-focus-cluster="${t.id}">
            ${activeCluster === t.id ? (ko ? "전체 보기 해제" : "取消高亮") : (ko ? "3D 성도에서 강조" : "於 3D 星圖高亮")}
          </button>
          <div class="cluster-reps">
            ${reps.map(r => `<button type="button" class="example-btn" data-open-id="${esc(r.id)}">${esc(getProjectTitle(r))}</button>`).join("")}
          </div>
        </article>
      `;
    }).join("");

    el("#clusterCardsGrid").querySelectorAll(".cluster-focus-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = Number(btn.dataset.focusCluster);
        const next = activeCluster === id ? "all" : id;
        if (window.TopicViz) window.TopicViz.setCluster(next);
        renderTab3();
      });
    });

    // Original 15 MOE Domains chart
    const domCounts = {};
    for (const p of allProjects) {
      domCounts[p.domain] = (domCounts[p.domain] || 0) + 1;
    }
    const sortedDoms = Object.entries(domCounts).sort((a, b) => b[1] - a[1]);
    const maxDom = sortedDoms[0] ? sortedDoms[0][1] : 1;

    el("#barsDomains").innerHTML = sortedDoms.map(([dom, cnt]) => {
      const wPct = ((cnt / maxDom) * 100).toFixed(1);
      const totPct = ((cnt / allProjects.length) * 100).toFixed(1);
      return `
        <button type="button" class="bar-row" data-jump-domain="${esc(dom)}">
          <div class="bar-info">
            <span class="bar-name" title="${esc(translateDomain(dom))}">${esc(translateDomain(dom))}</span>
            <span class="bar-val">${cnt} (${totPct}%)</span>
          </div>
          <div class="bar-track"><div class="bar-fill blue" style="width:${wPct}%"></div></div>
        </button>
      `;
    }).join("");

    el("#barsDomains").querySelectorAll("[data-jump-domain]").forEach(btn => {
      btn.addEventListener("click", () => {
        resetExplorerFilters(true);
        el("#domain").value = btn.dataset.jumpDomain;
        switchTab("tab-explorer", true);
        applyFilters();
      });
    });

    // Exploratory AI Types & Title Keywords bars
    const typeCounts = {};
    for (const p of allProjects) {
      const label = translateType(p.type);
      typeCounts[label] = { count: (typeCounts[label]?.count || 0) + 1, rawKey: p.type };
    }
    const sortedTypes = Object.entries(typeCounts).sort((a, b) => b[1].count - a[1].count);
    const maxType = sortedTypes[0] ? sortedTypes[0][1].count : 1;

    el("#barsDerived").innerHTML = sortedTypes.map(([label, obj]) => {
      const wPct = ((obj.count / maxType) * 100).toFixed(1);
      const totPct = ((obj.count / allProjects.length) * 100).toFixed(1);
      return `
        <button type="button" class="bar-row" data-jump-type="${esc(obj.rawKey)}">
          <div class="bar-info">
            <span class="bar-name">${esc(label)}</span>
            <span class="bar-val">${obj.count} (${totPct}%)</span>
          </div>
          <div class="bar-track"><div class="bar-fill emerald" style="width:${wPct}%"></div></div>
        </button>
      `;
    }).join("");

    el("#barsDerived").querySelectorAll("[data-jump-type]").forEach(btn => {
      btn.addEventListener("click", () => {
        resetExplorerFilters(true);
        el("#type").value = btn.dataset.jumpType;
        switchTab("tab-explorer", true);
        applyFilters();
      });
    });

    el("#derivedChartNote").textContent = ko
      ? "교육부 원본 학문분야가 아닌 후속 탐색 분류입니다. 막대를 클릭하면 해당 조건의 과제 목록으로 이동합니다."
      : "此項 AI 類型為後設探索分類標籤（非教育部原始欄位）。點擊任一長條即可跳轉檢索對應計畫。";

    // Render YoY Dumbbell Chart (113 -> 114 by Domain)
    const yoyMap = {};
    for (const p of allProjects) {
      if (!yoyMap[p.domain]) yoyMap[p.domain] = { y113: 0, y114: 0 };
      if (p.y === 113) yoyMap[p.domain].y113 += 1;
      if (p.y === 114) yoyMap[p.domain].y114 += 1;
    }
    const yoyRows = Object.entries(yoyMap).sort((a, b) => (b[1].y114 + b[1].y113) - (a[1].y114 + a[1].y113));
    const maxYoy = Math.max(1, ...yoyRows.map(([, v]) => Math.max(v.y113, v.y114)));

    el("#yoyDumbbell").innerHTML = yoyRows.map(([dom, v]) => {
      const p113 = ((v.y113 / maxYoy) * 92 + 4).toFixed(1);
      const p114 = ((v.y114 / maxYoy) * 92 + 4).toFixed(1);
      const left = Math.min(Number(p113), Number(p114));
      const width = Math.abs(Number(p114) - Number(p113));
      const deltaStr = v.y113 > 0
        ? `${v.y114 >= v.y113 ? "+" : ""}${(((v.y114 - v.y113) / v.y113) * 100).toFixed(0)}%`
        : (v.y114 > 0 ? "NEW" : "0%");
      const deltaCls = v.y114 > v.y113 ? "dumbbell-delta" : "dumbbell-delta flat";
      return `
        <button type="button" class="dumbbell-row" data-jump-domain="${esc(dom)}" title="${esc(translateDomain(dom))}: 113(${v.y113}) → 114(${v.y114})">
          <span class="dumbbell-name">${esc(translateDomain(dom))}</span>
          <span class="dumbbell-track">
            <span class="dumbbell-axis"></span>
            <span class="dumbbell-span" style="left:${left}%; width:${width}%;"></span>
            <span class="dumbbell-pt y113" style="left:${p113}%;"></span>
            <span class="dumbbell-pt y114" style="left:${p114}%;"></span>
          </span>
          <span class="dumbbell-vals">${v.y113}→${v.y114} <span class="${deltaCls}">${deltaStr}</span></span>
        </button>
      `;
    }).join("");

    el("#yoyDumbbell").querySelectorAll("[data-jump-domain]").forEach(btn => {
      btn.addEventListener("click", () => {
        resetExplorerFilters(true);
        el("#domain").value = btn.dataset.jumpDomain;
        switchTab("tab-explorer", true);
        applyFilters();
      });
    });

    // Render 8 Clusters x Top 10 Domains (+ Other) Heatmap
    const topDoms = sortedDoms.slice(0, 10).map(([d]) => d);
    const topDomSet = new Set(topDoms);
    const OTHER_COL = "__other__";
    const colKeys = [...topDoms, OTHER_COL];
    const clDomGrid = new Map();
    let maxClDom = 1;
    for (const t of topics) {
      const row = new Map(colKeys.map(k => [k, []]));
      clDomGrid.set(t.id, row);
    }
    for (const p of allProjects) {
      const cid = projectClusterMap.get(p.id);
      if (cid === undefined || !clDomGrid.has(cid)) continue;
      const col = topDomSet.has(p.domain) ? p.domain : OTHER_COL;
      const list = clDomGrid.get(cid).get(col);
      list.push(p);
      if (list.length > maxClDom) maxClDom = list.length;
    }

    const colLabel = k => k === OTHER_COL ? (ko ? "기타(5개)" : "其他(5類)") : translateDomain(k);
    el("#clusterDomainHeatmap").innerHTML = `
      <table class="matrix-table" aria-label="Cluster by Domain Heatmap">
        <thead>
          <tr>
            <th class="row-head">${ko ? "의미 군집 \\ 학문" : "語意群集 \\ 學門"}</th>
            ${colKeys.map(k => `<th title="${esc(colLabel(k))}">${esc(colLabel(k).replace("通識(含體育)-", "通識·").slice(0, 7))}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${topics.map(t => {
            const row = clDomGrid.get(t.id);
            return `
              <tr>
                <th class="row-head"><span class="cluster-dot" style="display:inline-block; background:${colors[t.id % colors.length]}; margin-right:6px;"></span>${ko ? `군집 ${t.id + 1}` : `群集 ${t.id + 1}`} (${t.size})</th>
                ${colKeys.map(k => {
                  const cnt = row.get(k).length;
                  const isSel = selectedClusterHeat && selectedClusterHeat.clusterId === t.id && selectedClusterHeat.domainKey === k;
                  const alpha = cnt ? (0.14 + 0.68 * (cnt / maxClDom)).toFixed(2) : 0;
                  const style = cnt ? `background:rgba(18, 100, 163, ${alpha}); color:${cnt / maxClDom > 0.72 ? "#fff" : "#1d1d1d"};` : "";
                  return `<td class="matrix-cell ${cnt === 0 ? "is-empty" : ""} ${isSel ? "is-selected" : ""}" style="${style}" data-cl-id="${t.id}" data-cl-dom="${esc(k)}" title="${ko ? `군집 ${t.id + 1}` : `群集 ${t.id + 1}`} × ${esc(colLabel(k))}: ${cnt}">${cnt}</td>`;
                }).join("")}
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    `;

    el("#clusterDomainHeatmap").querySelectorAll("[data-cl-id]").forEach(cell => {
      cell.addEventListener("click", () => {
        const cid = Number(cell.dataset.clId);
        const dk = cell.dataset.clDom;
        if (!clDomGrid.get(cid).get(dk).length) return;
        selectedClusterHeat = { clusterId: cid, domainKey: dk };
        renderTab3();
      });
    });

    const detailBox = el("#clusterHeatDetail");
    if (selectedClusterHeat && clDomGrid.has(selectedClusterHeat.clusterId)) {
      const items = clDomGrid.get(selectedClusterHeat.clusterId).get(selectedClusterHeat.domainKey) || [];
      detailBox.hidden = false;
      detailBox.innerHTML = `
        <div class="cooccur-result-head">
          <span><strong>${ko ? `군집 ${selectedClusterHeat.clusterId + 1}` : `群集 ${selectedClusterHeat.clusterId + 1}`}</strong> &times; <strong>${esc(colLabel(selectedClusterHeat.domainKey))}</strong></span>
          <span class="cooccur-count">${items.length} ${ko ? "건" : "件"}</span>
        </div>
        <div class="cooccur-list">
          ${items.slice(0, 6).map(p => `
            <div class="cooccur-item">
              <button type="button" class="example-btn" data-open-id="${esc(p.id)}">${esc(getProjectTitle(p))}</button>
              <span class="example-meta">${esc(p.school)} · ${esc(translateDomain(p.domain))} · ${p.y}</span>
            </div>
          `).join("")}
        </div>
      `;
    } else {
      detailBox.hidden = true;
    }

    if (window.TopicViz) window.TopicViz.redraw();
  }

  // ================= TAB 4: UNIVERSITIES =================
  function renderTab4() {
    const ko = currentLang === "ko";

    // School type distribution
    const stCounts = {};
    for (const p of allProjects) {
      stCounts[p.schoolType] = (stCounts[p.schoolType] || 0) + 1;
    }
    const sortedSt = Object.entries(stCounts).sort((a, b) => b[1] - a[1]);
    const maxSt = sortedSt[0] ? sortedSt[0][1] : 1;

    el("#barsSchoolTypes").innerHTML = sortedSt.map(([st, cnt]) => {
      const wPct = ((cnt / maxSt) * 100).toFixed(1);
      const totPct = ((cnt / allProjects.length) * 100).toFixed(1);
      return `
        <button type="button" class="bar-row" data-jump-st="${esc(st)}">
          <div class="bar-info">
            <span class="bar-name">${esc(translateSchoolType(st))}</span>
            <span class="bar-val">${cnt} (${totPct}%)</span>
          </div>
          <div class="bar-track"><div class="bar-fill emerald" style="width:${wPct}%"></div></div>
        </button>
      `;
    }).join("");

    el("#barsSchoolTypes").querySelectorAll("[data-jump-st]").forEach(btn => {
      btn.addEventListener("click", () => {
        resetExplorerFilters(true);
        el("#schoolType").value = btn.dataset.jumpSt;
        switchTab("tab-explorer", true);
        applyFilters();
      });
    });

    const pubTotal = (stCounts["公立大學"] || 0) + (stCounts["公立技專校院"] || 0) + (stCounts["公立空中大學"] || 0);
    const privTotal = (stCounts["私立大學"] || 0) + (stCounts["私立技專校院"] || 0);
    const techTotal = (stCounts["公立技專校院"] || 0) + (stCounts["私立技專校院"] || 0);
    el("#schoolTypeSummary").innerHTML = ko ? `
      <div class="type-box"><strong>사립 vs 공립 (일반·과기대 합산)</strong><p>사립 ${privTotal}건 (${(privTotal/484*100).toFixed(1)}%) · 공립 ${pubTotal}건 (${(pubTotal/484*100).toFixed(1)}%) · 기전/과기대 합계 ${techTotal}건 (${(techTotal/484*100).toFixed(1)}%)</p></div>
    ` : `
      <div class="type-box"><strong>公私立與技專體系概況</strong><p>私立校院 ${privTotal} 件 (${(privTotal/484*100).toFixed(1)}%) · 公立校院 ${pubTotal} 件 (${(pubTotal/484*100).toFixed(1)}%) · 技專體系合計 ${techTotal} 件 (${(techTotal/484*100).toFixed(1)}%)</p></div>
    `;

    // Top 15 schools
    const schCounts = {};
    for (const p of allProjects) {
      schCounts[p.school] = (schCounts[p.school] || 0) + 1;
    }
    const top15 = Object.entries(schCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 15);
    const maxSch = top15[0] ? top15[0][1] : 1;

    el("#barsTopSchools").innerHTML = top15.map(([sch, cnt]) => {
      const wPct = ((cnt / maxSch) * 100).toFixed(1);
      const totPct = ((cnt / allProjects.length) * 100).toFixed(1);
      return `
        <button type="button" class="bar-row" data-jump-sch="${esc(sch)}">
          <div class="bar-info">
            <span class="bar-name">${esc(sch)}</span>
            <span class="bar-val">${cnt} (${totPct}%)</span>
          </div>
          <div class="bar-track"><div class="bar-fill blue" style="width:${wPct}%"></div></div>
        </button>
      `;
    }).join("");

    el("#barsTopSchools").querySelectorAll("[data-jump-sch]").forEach(btn => {
      btn.addEventListener("click", () => switchToExplorerWithSearch(btn.dataset.jumpSch));
    });

    // Render Institution Type x Top Domains Heatmap
    const domTotals = {};
    for (const p of allProjects) domTotals[p.domain] = (domTotals[p.domain] || 0) + 1;
    const topDomCols = Object.entries(domTotals).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([d]) => d);
    const topDomSet = new Set(topDomCols);
    const OTHER_D = "__other__";
    const heatCols = [...topDomCols, OTHER_D];
    const mainTypes = ["私立大學", "公立大學", "公立技專校院", "私立技專校院"];

    let maxCellVal = 1;
    const typeRowTotals = {};
    const typeCells = {};
    for (const st of mainTypes) {
      const sub = allProjects.filter(p => p.schoolType === st);
      typeRowTotals[st] = sub.length || 1;
      typeCells[st] = {};
      for (const c of heatCols) {
        const cnt = c === OTHER_D
          ? sub.filter(p => !topDomSet.has(p.domain)).length
          : sub.filter(p => p.domain === c).length;
        typeCells[st][c] = cnt;
        const metric = schHeatMode === "pct" ? (cnt / typeRowTotals[st]) * 100 : cnt;
        if (metric > maxCellVal) maxCellVal = metric;
      }
    }

    const colTitle = c => c === OTHER_D ? (ko ? "기타(7개)" : "其他(7類)") : translateDomain(c);
    el("#schoolTypeHeatmap").innerHTML = `
      <table class="matrix-table" aria-label="Institution Type by Domain Heatmap">
        <thead>
          <tr>
            <th class="row-head">${ko ? "설립체계 \\ 학문" : "設立體系 \\ 學門"}</th>
            ${heatCols.map(c => `<th title="${esc(colTitle(c))}">${esc(colTitle(c).replace("通識(含體育)-", "通識·").slice(0, 7))}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${mainTypes.map(st => `
            <tr>
              <th class="row-head">${esc(translateSchoolType(st))} (${typeRowTotals[st]})</th>
              ${heatCols.map(c => {
                const cnt = typeCells[st][c];
                const pct = ((cnt / typeRowTotals[st]) * 100).toFixed(1);
                const val = schHeatMode === "pct" ? Number(pct) : cnt;
                const ratio = val / maxCellVal;
                const alpha = cnt ? (0.14 + 0.68 * ratio).toFixed(2) : 0;
                const style = cnt ? `background:rgba(0, 122, 90, ${alpha}); color:${ratio > 0.72 ? "#fff" : "#1d1d1d"};` : "";
                const label = schHeatMode === "pct" ? `${pct}%` : `${cnt}`;
                return `<td class="matrix-cell ${cnt === 0 ? "is-empty" : ""}" style="${style}" data-st-heat="${esc(st)}" data-dom-heat="${esc(c)}" title="${esc(translateSchoolType(st))} × ${esc(colTitle(c))}: ${cnt} (${pct}%)">${label}</td>`;
              }).join("")}
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;

    el("#schoolTypeHeatmap").querySelectorAll("[data-st-heat]").forEach(cell => {
      cell.addEventListener("click", () => {
        const st = cell.dataset.stHeat;
        const dk = cell.dataset.domHeat;
        if (!typeCells[st][dk]) return;
        resetExplorerFilters(true);
        el("#schoolType").value = st;
        if (dk !== OTHER_D) el("#domain").value = dk;
        switchTab("tab-explorer", true);
        applyFilters();
      });
    });

    if (window.SankeyViz) {
      window.SankeyViz.render(translateDomain);
    }

    renderSchoolDirectory();
  }

  function renderSchoolDirectory() {
    const ko = currentLang === "ko";
    const q = (el("#schoolDirSearch").value || "").trim().toLowerCase();
    const sortBy = el("#schoolDirSort").value || "total";

    const bySchool = new Map();
    for (const p of allProjects) {
      if (!bySchool.has(p.school)) {
        bySchool.set(p.school, {
          school: p.school,
          schoolType: p.schoolType,
          total: 0,
          y113: 0,
          y114: 0,
          biz: 0,
          domains: {}
        });
      }
      const s = bySchool.get(p.school);
      s.total += 1;
      if (p.y === 113) s.y113 += 1;
      if (p.y === 114) s.y114 += 1;
      if (p.domain === "商業及管理") s.biz += 1;
      s.domains[p.domain] = (s.domains[p.domain] || 0) + 1;
    }

    let list = [...bySchool.values()];
    if (q) {
      list = list.filter(s => `${s.school} ${s.schoolType} ${translateSchoolType(s.schoolType)}`.toLowerCase().includes(q));
    }

    list.sort((a, b) => {
      if (sortBy === "y114") return b.y114 - a.y114 || b.total - a.total;
      if (sortBy === "biz") return b.biz - a.biz || b.total - a.total;
      return b.total - a.total || a.school.localeCompare(b.school);
    });

    el("#schDirThead").innerHTML = ko ? `
      <th style="width:55px;">#</th>
      <th>대학명</th>
      <th style="width:150px;">설립체계</th>
      <th style="width:80px;">113년</th>
      <th style="width:80px;">114년</th>
      <th style="width:80px;">합계</th>
      <th style="width:85px;">경영(건)</th>
      <th>주요 학문분야</th>
    ` : `
      <th style="width:55px;">#</th>
      <th>學校名稱</th>
      <th style="width:150px;">設立體系</th>
      <th style="width:80px;">113年</th>
      <th style="width:80px;">114年</th>
      <th style="width:80px;">合計</th>
      <th style="width:85px;">商管(件)</th>
      <th>主要學門分布</th>
    `;

    el("#schDirRows").innerHTML = list.map((s, idx) => {
      const topDoms = Object.entries(s.domains)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2)
        .map(([d, c]) => `${translateDomain(d)} (${c})`)
        .join(" · ");
      return `
        <tr class="clickable-row" data-dir-school="${esc(s.school)}">
          <td>${idx + 1}</td>
          <td><strong>${esc(s.school)}</strong></td>
          <td><span class="p-tag sub">${esc(translateSchoolType(s.schoolType))}</span></td>
          <td>${s.y113}</td>
          <td>${s.y114}</td>
          <td><strong style="color:var(--primary);">${s.total}</strong></td>
          <td>${s.biz || "-"}</td>
          <td style="font-size:12px; color:var(--ink-mute);">${esc(topDoms)}</td>
        </tr>
      `;
    }).join("");

    el("#schDirRows").querySelectorAll("[data-dir-school]").forEach(row => {
      row.addEventListener("click", () => switchToExplorerWithSearch(row.dataset.dirSchool));
    });
  }

  // ================= TAB 5: EXPLORER & MODAL =================
  function populateExplorerDropdowns() {
    const ko = currentLang === "ko";
    const fill = (sel, allLabel, options) => {
      const node = el(sel);
      const prev = node.value || "all";
      node.innerHTML = `<option value="all">${esc(allLabel)}</option>` +
        options.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("");
      if ([...node.options].some(o => o.value === prev)) node.value = prev;
    };

    const y114 = allProjects.filter(p => p.y === 114).length;
    const y113 = allProjects.filter(p => p.y === 113).length;
    fill("#year", ko ? `전체 연도 (${allProjects.length})` : `全部年度 (${allProjects.length})`, [
      ["114", ko ? `114년도 (${y114})` : `114年度 (${y114})`],
      ["113", ko ? `113년도 (${y113})` : `113年度 (${y113})`]
    ]);

    const domMap = {};
    for (const p of allProjects) domMap[p.domain] = (domMap[p.domain] || 0) + 1;
    fill("#domain", ko ? "전체 학문분야" : "全部原始學門",
      Object.entries(domMap).sort((a, b) => b[1] - a[1]).map(([d, c]) => [d, `${translateDomain(d)} (${c})`] ));

    const typeKeys = ["생성·창작", "전공 도구·분석", "대화·피드백", "AI 리터러시"];
    fill("#type", ko ? "전체 AI 유형" : "全部 AI 類型",
      typeKeys.map(k => [k, `${translateType(k)} (${allProjects.filter(p => p.type === k).length})`]));

    const pedKeys = ["강의·실습연계", "PBL·프로젝트", "체험·게임화", "협력·동료학습", "플립드·BOPPPS", "EMI·다국어"];
    fill("#pedagogy", ko ? "전체 교수법" : "全部教學法",
      pedKeys.map(k => [k, `${translatePedagogy(k)} (${allProjects.filter(p => p.pedagogy === k).length})`]));

    const stMap = {};
    for (const p of allProjects) stMap[p.schoolType] = (stMap[p.schoolType] || 0) + 1;
    fill("#schoolType", ko ? "전체 대학구분" : "全部學校體系",
      Object.entries(stMap).sort((a, b) => b[1] - a[1]).map(([st, c]) => [st, `${translateSchoolType(st)} (${c})`]));

    const openCnt = allProjects.filter(p => p.download === "可下載").length;
    const embCnt = allProjects.length - openCnt;
    fill("#download", ko ? "전체 공개 상태" : "全部狀態", [
      ["可下載", `${translateDownload("可下載")} (${openCnt})`],
      ["延後公開", `${translateDownload("延後公開")} (${embCnt})`]
    ]);
  }

  function resetExplorerFilters(skipApply = false) {
    ["#year", "#domain", "#type", "#pedagogy", "#schoolType", "#download"].forEach(s => {
      if (el(s)) el(s).value = "all";
    });
    if (el("#explorerSort")) el("#explorerSort").value = "default";
    if (el("#search")) el("#search").value = "";
    if (el("#clearSearchBtn")) el("#clearSearchBtn").hidden = true;
    currentQuickFilter = "all";
    els(".filter-pill").forEach(p => p.classList.remove("active"));
    if (el("#pillAll")) el("#pillAll").classList.add("active");
    if (!skipApply) applyFilters();
  }

  function switchToExplorerWithSearch(q) {
    resetExplorerFilters(true);
    switchTab("tab-explorer", true);
    if (el("#search")) el("#search").value = q;
    if (el("#clearSearchBtn")) el("#clearSearchBtn").hidden = !q;
    applyFilters();
  }

  function applyFilters() {
    const ko = currentLang === "ko";
    const yVal = el("#year").value;
    const domVal = el("#domain").value;
    const typeVal = el("#type").value;
    const pedVal = el("#pedagogy").value;
    const stVal = el("#schoolType").value;
    const downVal = el("#download").value;
    const sortBy = el("#explorerSort").value;
    const query = (el("#search").value || "").trim().toLowerCase();

    filtered = allProjects.filter(p => {
      if (currentQuickFilter === "biz" && p.domain !== "商業及管理") return false;
      if (currentQuickFilter === "emi" && !p.isEmi) return false;
      if (currentQuickFilter === "accuracy" && !matchesTerms(p, ["查核", "檢核", "批判", "事實", "幻覺", "素養"])) return false;
      if (currentQuickFilter === "prepost" && !(p.methodologies || []).includes("학습성과 검증")) return false;
      if (currentQuickFilter === "open" && p.download !== "可下載") return false;

      if (yVal !== "all" && String(p.y) !== yVal) return false;
      if (domVal !== "all" && p.domain !== domVal) return false;
      if (typeVal !== "all" && p.type !== typeVal) return false;
      if (pedVal !== "all" && p.pedagogy !== pedVal) return false;
      if (stVal !== "all" && p.schoolType !== stVal) return false;
      if (downVal !== "all" && p.download !== downVal) return false;

      if (query) {
        const corpus = [
          p.school, p.dept, p.teacher, p.name, p.nameKo || "", p.domain,
          translateDomain(p.domain), p.schoolType, translateSchoolType(p.schoolType),
          p.type, translateType(p.type), p.pedagogy, translatePedagogy(p.pedagogy)
        ].join(" ").toLowerCase();
        if (!corpus.includes(query)) return false;
      }
      return true;
    });

    if (sortBy === "school") {
      filtered.sort((a, b) => a.school.localeCompare(b.school) || b.y - a.y);
    } else if (sortBy === "name") {
      filtered.sort((a, b) => getProjectTitle(a).localeCompare(getProjectTitle(b)));
    }

    currentPage = 1;
    renderExplorerTable();

    el("#activeFilterBadge").textContent = (
      currentQuickFilter !== "all" || yVal !== "all" || domVal !== "all" ||
      typeVal !== "all" || pedVal !== "all" || stVal !== "all" || downVal !== "all" || query
    ) ? (ko ? "필터 적용 중" : "條件篩選中") : (ko ? "전체 과제" : "全部計畫");

    el("#filterMatchCount").textContent = ko
      ? `총 ${allProjects.length}건 중 ${filtered.length}건 일치`
      : `總計 ${allProjects.length} 件中符合 ${filtered.length} 件`;
  }

  function renderExplorerTable() {
    const ko = currentLang === "ko";
    const totalPages = Math.ceil(filtered.length / pageSize) || 1;
    if (currentPage > totalPages) currentPage = totalPages;

    el("#resultCountText").textContent = ko
      ? `표시 과제 수: ${filtered.length}건`
      : `顯示計畫數：${filtered.length} 件`;
    el("#pageInfo").textContent = `${currentPage} / ${totalPages}`;
    el("#prevPage").disabled = currentPage <= 1;
    el("#nextPage").disabled = currentPage >= totalPages;

    el("#explorerTableThead").innerHTML = ko ? `
      <th style="width:65px;">연도</th>
      <th style="width:155px;">원본 학문분야</th>
      <th style="width:190px;">대학 · 연구책임자</th>
      <th>과제명 (클릭 시 상세 보기)</th>
      <th style="width:165px;">탐색 태그 (AI/교수법)</th>
      <th style="width:95px;">보고서</th>
    ` : `
      <th style="width:65px;">年度</th>
      <th style="width:155px;">原始學門</th>
      <th style="width:190px;">學校 · 主持人</th>
      <th>計畫名稱 (點擊查看詳情)</th>
      <th style="width:165px;">探索標籤 (AI/教學法)</th>
      <th style="width:95px;">成果報告</th>
    `;

    const start = (currentPage - 1) * pageSize;
    const pageItems = filtered.slice(start, start + pageSize);

    el("#explorerRows").innerHTML = pageItems.length ? pageItems.map(p => `
      <tr>
        <td><span class="p-tag">${p.y}</span></td>
        <td><span class="p-tag sub">${esc(translateDomain(p.domain))}</span></td>
        <td><strong>${esc(p.school)}</strong><br><small style="color:var(--ink-mute);">${esc(p.teacher)} (${esc(p.dept)})</small></td>
        <td><button type="button" class="p-name" data-open-id="${esc(p.id)}">${esc(ko && p.nameKo ? p.nameKo : p.name)}</button>${ko && p.nameKo ? `<div class="p-name-orig">${esc(p.name)}</div>` : ""}</td>
        <td><span class="p-tag">${esc(translateType(p.type))}</span><br><small style="color:var(--ink-mute);">${esc(translatePedagogy(p.pedagogy))}</small></td>
        <td><span class="${p.download === "可下載" ? "status-open" : "status-embargo"}">${esc(translateDownload(p.download))}</span></td>
      </tr>
    `).join("") : `<tr><td colspan="6" style="text-align:center; padding:28px; color:var(--ink-mute);">${ko ? "검색 조건에 맞는 과제가 없습니다." : "無符合篩選條件之計畫。"}</td></tr>`;
  }

  // ================= PROJECT MODAL =================
  window.openModal = function openModal(id) {
    const p = allProjects.find(x => x.id === id);
    if (!p) return;
    const ko = currentLang === "ko";
    const clId = projectClusterMap.get(p.id);
    const clObj = clId !== undefined ? (topicData.topics || []).find(t => t.id === clId) : null;

    el("#modalDomain").textContent = `${p.y}${ko ? "년" : "年度"} · ${translateDomain(p.domain)}`;
    if (ko && p.nameKo) {
      el("#modalTitle").innerHTML = `${esc(p.nameKo)}<div class="modal-title-orig">${esc(p.name)}</div>`;
    } else {
      el("#modalTitle").textContent = p.name;
    }
    el("#modalTeacher").textContent = `${p.teacher} (${p.title})`;
    el("#modalSchoolDept").textContent = `${p.school} · ${p.dept} (${translateSchoolType(p.schoolType)})`;
    el("#modalYear").textContent = `${p.yearText} · ${p.tYear}${ko ? "년차" : "年期"}`;
    el("#modalDownload").textContent = `${translateDownload(p.download)} (${ko ? "공개일: " : "公開日："}${p.pubDate})`;

    const tags = [
      `${ko ? "AI유형(추정)" : "AI類型(探索)"}: ${translateType(p.type)}`,
      `${ko ? "교수법(추정)" : "教學法(探索)"}: ${translatePedagogy(p.pedagogy)}`
    ];
    if (p.isEmi) tags.push("EMI");
    if (clObj) {
      tags.push(`${ko ? `군집 ${clObj.id + 1}` : `語意群集 ${clObj.id + 1}`}: ${(clObj.terms || []).slice(0, 3).join(", ")}`);
    }

    el("#modalTags").innerHTML = tags.map(t => `<span class="p-tag">${esc(t)}</span>`).join("");

    el("#modalInsight").textContent = ko
      ? "이 화면의 학교·학과·연구자·과제명·공개상태는 교육부 원자료에 기반하며, AI 유형·교수법·EMI·군집 라벨은 탐색용 후속 분류입니다. 실제 연구설계와 평가 도구는 아래 교육부 성과 포털 원문에서 확인하세요."
      : "本視窗之年度、學門、學校、主持人、計畫名稱與公開狀態取自教育部原始資料；AI 類型、教學法、EMI 與語意群集為探索性後設分類，實際教學介入與評量工具請點選下方連結查閱官方成果報告原文。";

    el("#modalTprLink").href = `https://tpr.moe.edu.tw/zh/result/report?keyword=${encodeURIComponent(p.teacher)}`;
    el("#projectModal").hidden = false;
  };

  function closeModal() {
    el("#projectModal").hidden = true;
  }

  // ================= LANGUAGE & STATIC TEXTS =================
  function applyStaticCopy() {
    const ko = currentLang === "ko";
    document.documentElement.lang = ko ? "ko" : "zh-TW";
    document.title = ko
      ? "대만 교육부 교학실천연구 | 113–114년도 AI 관련 과제 분석 대시보드"
      : "教育部教學實踐研究計畫｜113–114年度 AI 相關計畫情報儀表板";

    el("#langZhBtn").classList.toggle("active", !ko);
    el("#langKoBtn").classList.toggle("active", ko);

    const copy = ko ? {
      brandTitle: "TAIWAN MOE <b>TPR AI RADAR</b>",
      brandSub: "대만 교육부 교학실천연구 · 113–114년도 AI 검색 표본 (484건) 분석 대시보드",
      dataTag: `표본: 113–114년도 · ${allProjects.length}건`,
      tab1Title: "작성 가이드 · 특징 인사이트",
      tab2Title: "학문별 · EMI 심층 분석",
      tab3Title: "학문 분포 · 3D 주제 군집",
      tab4Title: "전국 대학 · 기관 생태계",
      tab5Title: `과제 검색 (${allProjects.length}건)`,
      scopeBadge: "자료 범위",
      scopeText: "113–114학년도 대만 교육부 포털에서 ‘AI’ 키워드로 검색된 선정과제 484건(자료 기준일: 2026-11-25)을 분석합니다.",
      scopeMoreBtn: "분석 기준 및 한계 보기",
      scopeMoreText: "본 자료는 ‘AI’ 키워드 검색으로 추출된 선정과제 표본(제목에 AI가 없는 1건 포함)이며, 전체 교학실천연구 과제나 미선정 과제·심사 점수를 포함하지 않습니다. 따라서 선정률이나 심사 선호를 직접 추론할 수 없습니다. AI 유형·교수법·EMI 태그는 탐색적 후속 분류이며, 제목 키워드 집계는 동의어·약어에 따라 누락될 수 있습니다.",
      stratBannerBadge: "PROPOSAL DESIGN & EVIDENCE EXPLORER",
      stratBannerTitle: "선정 과제 제목 특징 탐색 및 계획서 작성 참고",
      stratBannerDesc: "113–114년도 ‘AI’ 키워드 검색으로 수집한 484건의 제목 표현과 116년도 교육부 공식 모집 문서를 정리했습니다. 심사 점수나 미선정 과제가 포함되지 않아 합격 법칙이 아닌 참고용 탐색 도구입니다.",
      stratFrameworkHead: "계획서 정합성 점검: 4단계 핵심 설계 흐름",
      stratFrameworkSub: "수업 문제 → 연구질문 및 개입 → 성과평가 정렬 → 문헌·윤리 점검",
      featHead: "과제 제목 특징 분포 및 선정 사례 탐색",
      featSub: "원본 학문분야별로 제목 표현 빈도를 비교하고, 예시 과제명을 클릭해 상세 정보를 확인하세요",
      featDomainLabel: "비교 학문:",
      cooccurHead: "제목 특징 조합 교차 조회 (Co-occurrence)",
      cooccurSub: "두 가지 특징을 동시에 포함한 과제 수와 사례를 확인합니다 (낮은 건수는 표기 차이의 영향을 받습니다)",
      bizBannerBadge: "ACADEMIC DOMAIN &amp; EMI EXPLORER",
      bizBannerTitle: "학문분야별 심층 분석 · EMI / 이중언어 탐색",
      bizBannerDesc: "교육부 원본 15개 학문분야 또는 전체 484건 중 원하는 분야를 선택해 연도별 추이, 제목 키워드, EMI 현황 및 과제 목록을 실시간으로 탐색합니다.",
      bizSubHead: "분석할 학문분야 선택 (빠른 버튼 또는 드롭다운)",
      bizSubSub: "모든 지표, 키워드 빈도 및 하단 목록은 선택한 학문 기준으로 실시간 계산됩니다",
      bizKwBadge: "클릭하여 하단 표 필터",
      emiCardHead: "전영어(EMI) · 이중언어 관련 과제 현황",
      emiCardBadge: "탐색 태그 vs 제목 검색",
      bizTableSub: "과제명을 클릭하면 상세 정보 모달이 열립니다 (최대 120건 미리보기, 전체는 검색 탭 이용)",
      bizSearchPh: "과제명, 대학명, 연구자 검색...",
      methBannerBadge: "DOMAIN LANDSCAPE &amp; SEMANTIC EMBEDDINGS",
      methBannerTitle: "원본 학문분야 분포 (15개 분류) 및 3D 과제명 의미 군집",
      methBannerDesc: "먼저 교육부 원본 학문분야별 건수 분포를 확인하고, 이어서 다국어 문장 임베딩과 K-means(k=8) 3D PCA 지도로 과제 제목의 의미 군집을 탐색합니다.",
      topicVizTitle: "과제명 의미 공간 3D 인터랙티브 맵 (484건 · 8개 군집)",
      topicVizSub: "드래그로 3D 회전, 휠로 확대/축소, 점을 클릭하면 과제 상세가 열립니다",
      vizReset: "시점 초기화",
      clustersHead: "8대 의미 군집 요약 및 대표 과제",
      clustersSub: "군집 내 제목 단어 TF-IDF 기반 핵심 키워드이며 원문 내용 검증 결과가 아닙니다",
      domainChartHead: "원본 학문분야 분포 (15개 분류)",
      domainChartBadge: "클릭 시 검색 탭 이동",
      yoyDumbbellHead: "학문별 113 → 114년 변화 (덤벨 차트)",
      yoyDumbbellSub: "빈 원은 113년, 채운 원은 114년 건수입니다 (클릭 시 검색 이동)",
      clusterHeatHead: "8대 의미 군집 × 주요 학문분야 히트맵",
      clusterHeatSub: "군집이 특정 학문에 집중되는지 여러 학문을 가로지르는지 확인합니다 (셀 클릭 시 해당 과제 표시)",
      derivedChartHead: "AI 유형 탐색 태그 분포",
      derivedChartBadge: "클릭 시 검색 탭 이동",
      schBannerBadge: "INSTITUTIONAL DISTRIBUTION",
      schBannerTitle: "표본 내 103개 대학 분포 및 설립체계 비교",
      schBannerDesc: "484건 표본의 원본 대학명과 설립체계를 실시간 집계했습니다. 건수는 대학 규모와 검색 범위의 영향을 받으며, 전체 대학 현황이나 경쟁력을 뜻하지 않습니다.",
      schTypeHead: "대학 설립체계 분포 (484건)",
      schTypeBadge: "클릭하여 필터 적용",
      schTopHead: "표본 내 상위 15개 대학",
      schTopBadge: "클릭 시 해당 대학 검색",
      schHeatHead: "설립체계 × 학문분야 히트맵 (4대 대학 유형)",
      schHeatSub: "국·사립 일반대 및 과기대의 학문별 건수·비중 차이를 비교합니다 (셀 클릭 시 검색 이동)",
      schHeatModeCount: "건수",
      schHeatModePct: "유형 내 비중 %",
      schDirHead: "표본 내 103개 대학 통계 디렉터리",
      schDirSub: "행을 클릭하면 검색 탭에서 해당 대학의 모든 과제를 볼 수 있습니다",
      sankeyHead: "대학 ↔ 학문분야 흐름도 (Sankey): 상위 대학별 분야 분포",
      sankeySub: "동률 대학 배제를 위해 건수 기준(≥8건 19개교 등)으로 선택했습니다. 대학/학문에 마우스를 올리거나 클릭하면 흐름이 강조되며, 선을 클릭하면 검색 탭으로 이동합니다.",
      sankeyClearBtn: "선택 해제",
      schDirSearchPh: "대학명 또는 설립체계 검색...",
      searchPh: "대학명, 연구자, 학과, 과제명, 키워드 검색...",
      quickFilterLabel: "빠른 필터:",
      pillAll: `전체 (${allProjects.length})`,
      pillBiz: "경영학 (77)",
      pillEmi: "EMI 태그 (19)",
      pillAccuracy: "비판·검증 키워드",
      pillPrepost: "성과검증 태그",
      pillOpen: "다운로드 가능 (227)",
      lblYear: "연도",
      lblDomain: "원본 학문분야",
      lblType: "AI 유형 (탐색)",
      lblPedagogy: "교수법 (탐색)",
      lblSchoolType: "설립체계",
      lblDownload: "공개 상태",
      exportCsvBtn: "필터 결과 내보내기 (CSV)",
      resetBtnText: "필터 초기화",
      prevPage: "‹ 이전",
      nextPage: "다음 ›",
      modalTeacherLabel: "연구책임자 (PI)",
      modalSchoolDeptLabel: "소속 대학 / 학과",
      modalYearLabel: "수행 연도 / 기간",
      modalDownloadLabel: "보고서 공개 상태",
      modalTagsLabel: "탐색적 분류 및 의미 군집",
      modalInsightLabel: "자료 활용 안내",
      modalTprLink: "교육부 성과 포털에서 원문 검색 ↗",
      footerSource: "출처: 대만 교육부 교학실천연구 성과보고서 포털 (tpr.moe.edu.tw) · 113–114년도 484건"
    } : {
      brandTitle: "TAIWAN MOE <b>TPR AI RADAR</b>",
      brandSub: "教育部教學實踐研究計畫 · 113–114年度 AI 關鍵字樣本 (484件) 分析儀表板",
      dataTag: `樣本：113–114年度 · ${allProjects.length}件`,
      tab1Title: "撰寫指南與特徵洞察",
      tab2Title: "學門與 EMI 深度剖析",
      tab3Title: "學門分布與 3D 主題群集",
      tab4Title: "全國大學與機構生態",
      tab5Title: `計畫檢索庫 (${allProjects.length}件)`,
      scopeBadge: "資料口徑",
      scopeText: "113–114 學年度以「AI」關鍵字於教育部平台檢索之 484 件核定計畫（資料基準日：2026-11-25）。",
      scopeMoreBtn: "方法與限制說明",
      scopeMoreText: "此樣本僅含「AI」關鍵字檢索所得之獲核定計畫（含 1 件題名未直接含 AI 字串之紀錄），不代表全體教學實踐研究計畫，亦不含未獲核定案件或審查評分，無法直接推論通過率。AI 類型、教學法與 EMI 標籤為後設探索分類；題名關鍵字統計可能遺漏同義詞或英文縮寫。",
      stratBannerBadge: "PROPOSAL DESIGN &amp; EVIDENCE EXPLORER",
      stratBannerTitle: "核定計畫題名特徵分析與撰寫參考",
      stratBannerDesc: "整理 113–114 年度以「AI」關鍵字檢索取得之 484 件核定計畫題名特徵，並附上教育部 116 年度官方徵件文件連結，供教師對照課堂問題與研究設計（本工具僅供資料探索，非審查評分或通過法則）。",
      stratFrameworkHead: "計畫邏輯校準：四大核心設計步驟",
      stratFrameworkSub: "對齊「教學問題 → 研究問題與介入 → 成效評量 → 文獻與倫理」之結構化檢核",
      featHead: "計畫題名特徵分布與實例解析",
      featSub: "依原始學門篩選，檢視各類教學與研究特徵出現頻率，點擊案例可直接開啟詳細資料",
      featDomainLabel: "比較學門：",
      cooccurHead: "特徵組合交叉查詢 (Co-occurrence Explorer)",
      cooccurSub: "比較兩種題名特徵同時出現的計畫件數與案例（低件數受題名表述影響，請搭配原文與文獻判讀）",
      bizBannerBadge: "ACADEMIC DOMAIN &amp; EMI EXPLORER",
      bizBannerTitle: "各學門深度剖析與 EMI / 雙語計畫探索",
      bizBannerDesc: "任選教育部 15 個原始學門或全體 484 件，即時檢視年度變化、題名關鍵字分布、EMI 標籤概況與完整計畫清單。",
      bizSubHead: "選擇分析學門（點擊快速切換或使用下拉選單）",
      bizSubSub: "所有指標、關鍵字統計與下方清單皆依所選學門即時計算",
      bizKwBadge: "點擊篩選下方清單",
      emiCardHead: "全英語 / EMI 與雙語相關計畫概況",
      emiCardBadge: "探索標籤 vs 題名關鍵字",
      bizTableSub: "點擊計畫名稱可檢視完整後設資料與語意群集（最多顯示前 120 筆，完整分頁請至檢索庫）",
      bizSearchPh: "篩選計畫、學校或教師...",
      methBannerBadge: "DOMAIN LANDSCAPE &amp; SEMANTIC EMBEDDINGS",
      methBannerTitle: "教育部原始學門分布 (15類) 與 3D 題名語意群集",
      methBannerDesc: "先依教育部原始「學門名稱」掌握各領域件數多寡，再以多語言句向量模型與 K-means (k=8) 探索 484 件計畫題名之語意聚類結構。",
      topicVizTitle: "題名語意空間 3D 互動星圖 (484件 · 8個群集)",
      topicVizSub: "拖曳旋轉 3D 視角、滾輪縮放、點擊任一資料點開啟計畫詳情；下方群集卡片可聯動高亮顯示",
      vizReset: "重設視角",
      clustersHead: "8 大語意主題群集摘要與代表計畫",
      clustersSub: "關鍵詞依群內題名 jieba 分詞 TF-IDF 相對顯著性萃取（探索性聚類，點擊群集可於上方星圖高亮，點擊題名可看詳情）",
      domainChartHead: "原始學門分類分布 (15類)",
      domainChartBadge: "點擊跳轉檢索",
      yoyDumbbellHead: "各學門 113 → 114 年度變化 (啞鈴圖)",
      yoyDumbbellSub: "空心點為 113 年度、實心點為 114 年度（點擊可跳轉檢索）",
      clusterHeatHead: "8 大語意群集 × 主要學門熱力矩陣",
      clusterHeatSub: "檢視各語意群集是集中於單一學門或跨學門共通主題（點擊格子查看對應計畫）",
      derivedChartHead: "AI 類型探索標籤分布",
      derivedChartBadge: "點擊跳轉檢索",
      schBannerBadge: "INSTITUTIONAL DISTRIBUTION",
      schBannerTitle: "樣本涵蓋 103 所大專校院分布與設立體系比較",
      schBannerDesc: "依 484 筆資料之原始學校與體系欄位即時統計。件數受學校規模與 AI 關鍵字搜尋範圍影響，不代表全體校院表現或競爭力。",
      schTypeHead: "學校設立體系分布 (484件)",
      schTypeBadge: "點擊套用篩選",
      schTopHead: "樣本內件數前 15 大專校院",
      schTopBadge: "點擊查看該校計畫",
      schHeatHead: "設立體系 × 學門領域熱力分布",
      schHeatSub: "比較公立／私立／技專校院在各學門的件數與體系內比重（點擊格子直接檢索）",
      schHeatModeCount: "件數",
      schHeatModePct: "體系內比重 %",
      schDirHead: "樣本內 103 所大專校院統計目錄",
      schDirSub: "點擊任一學校列可直接跳轉至檢索庫查看該校全部案件",
      sankeyHead: "各校與學門流向圖 (Sankey)：高件數校院之領域分布",
      sankeySub: "為避免同分校院截斷，依件數門檻選取校院（預設 ≥8 件共 19 校）；停駐或點擊節點可高亮流向，點擊連線可直接檢索該校該學門計畫。",
      sankeyClearBtn: "清除選取",
      schDirSearchPh: "搜尋學校名稱或體系...",
      searchPh: "搜尋學校、主持人、系所、計畫名稱、關鍵字...",
      quickFilterLabel: "快速篩選：",
      pillAll: `全部 (${allProjects.length})`,
      pillBiz: "商業及管理 (77)",
      pillEmi: "EMI 標籤 (19)",
      pillAccuracy: "批判/查核字詞",
      pillPrepost: "成效驗證標籤",
      pillOpen: "可下載報告 (227)",
      lblYear: "年度",
      lblDomain: "原始學門",
      lblType: "AI 類型 (探索標籤)",
      lblPedagogy: "教學法 (探索標籤)",
      lblSchoolType: "學校體系",
      lblDownload: "報告公開狀態",
      exportCsvBtn: "匯出篩選結果 (CSV)",
      resetBtnText: "重設條件",
      prevPage: "‹ 上一頁",
      nextPage: "下一頁 ›",
      modalTeacherLabel: "計畫主持人 (PI)",
      modalSchoolDeptLabel: "學校 / 系所",
      modalYearLabel: "執行年度 / 期程",
      modalDownloadLabel: "報告公開狀態",
      modalTagsLabel: "探索性分類與語意群集",
      modalInsightLabel: "資料檢索參考提示",
      modalTprLink: "前往教育部成果專區查詢 ↗",
      footerSource: "資料來源：中華民國教育部教學實踐研究計畫成果報告平台 (tpr.moe.edu.tw) · 113–114年度 484 件"
    };

    el("#brandTitle").innerHTML = copy.brandTitle;
    el("#scopeText").innerHTML = copy.scopeText;
    el("#stratBannerBadge").innerHTML = copy.stratBannerBadge;
    el("#bizBannerBadge").innerHTML = copy.bizBannerBadge;

    const textIds = [
      "brandSub", "dataTag", "tab1Title", "tab2Title", "tab3Title", "tab4Title", "tab5Title",
      "scopeBadge", "scopeMoreBtn", "scopeMoreText",
      "stratBannerTitle", "stratBannerDesc", "stratFrameworkHead", "stratFrameworkSub",
      "featHead", "featSub", "featDomainLabel", "cooccurHead", "cooccurSub",
      "bizBannerTitle", "bizBannerDesc", "bizSubHead", "bizSubSub", "bizKwBadge",
      "emiCardHead", "emiCardBadge", "bizTableSub",
      "methBannerBadge", "methBannerTitle", "methBannerDesc", "topicVizTitle", "topicVizSub",
      "vizReset", "clustersHead", "clustersSub", "domainChartHead", "domainChartBadge",
      "yoyDumbbellHead", "yoyDumbbellSub", "clusterHeatHead", "clusterHeatSub",
      "derivedChartHead", "derivedChartBadge",
      "schBannerBadge", "schBannerTitle", "schBannerDesc", "schTypeHead", "schTypeBadge",
      "schTopHead", "schTopBadge", "schHeatHead", "schHeatSub", "schHeatModeCount", "schHeatModePct",
      "schDirHead", "schDirSub",
      "sankeyHead", "sankeySub", "sankeyClearBtn",
      "quickFilterLabel", "pillAll", "pillBiz", "pillEmi", "pillAccuracy", "pillPrepost", "pillOpen",
      "lblYear", "lblDomain", "lblType", "lblPedagogy", "lblSchoolType", "lblDownload",
      "exportCsvBtn", "resetBtnText", "prevPage", "nextPage",
      "modalTeacherLabel", "modalSchoolDeptLabel", "modalYearLabel", "modalDownloadLabel",
      "modalTagsLabel", "modalInsightLabel", "modalTprLink", "footerSource"
    ];
    for (const id of textIds) {
      const node = el(`#${id}`);
      if (node && copy[id] !== undefined) node.textContent = copy[id];
    }

    el("#bizSearch").placeholder = copy.bizSearchPh;
    el("#schoolDirSearch").placeholder = copy.schDirSearchPh;
    el("#search").placeholder = copy.searchPh;

    const prevBizYear = el("#bizYearFilter").value || "all";
    el("#bizYearFilter").innerHTML = ko
      ? '<option value="all">전체 연도</option><option value="114">114년도</option><option value="113">113년도</option>'
      : '<option value="all">全部年度</option><option value="114">114年度</option><option value="113">113年度</option>';
    el("#bizYearFilter").value = prevBizYear;

    const prevSchSort = el("#schoolDirSort").value || "total";
    el("#schoolDirSort").innerHTML = ko
      ? '<option value="total">총 건수 순</option><option value="y114">114년도 건수 순</option><option value="biz">경영학 건수 순</option>'
      : '<option value="total">依總件數排序</option><option value="y114">依 114 年度排序</option><option value="biz">依商管件數排序</option>';
    el("#schoolDirSort").value = prevSchSort;

    const prevExpSort = el("#explorerSort").value || "default";
    el("#explorerSort").innerHTML = ko
      ? '<option value="default">기본 정렬 (114→113)</option><option value="school">대학명 순</option><option value="name">과제명 순</option>'
      : '<option value="default">預設排序 (114→113)</option><option value="school">依學校名稱</option><option value="name">依計畫名稱</option>';
    el("#explorerSort").value = prevExpSort;

    const prevSankeyMin = el("#sankeyMinCount").value || "8";
    el("#sankeyMinCount").innerHTML = ko
      ? '<option value="10">10건 이상 (12개교)</option><option value="9">9건 이상 (16개교)</option><option value="8">8건 이상 (19개교 · 기본)</option><option value="7">7건 이상 (23개교)</option>'
      : '<option value="10">10 件以上 (12 校)</option><option value="9">9 件以上 (16 校)</option><option value="8">8 件以上 (19 校 · 預設)</option><option value="7">7 件以上 (23 校)</option>';
    el("#sankeyMinCount").value = prevSankeyMin;

    const prevSankeyDom = el("#sankeyDomainMode").value || "top8";
    el("#sankeyDomainMode").innerHTML = ko
      ? '<option value="top8">상위 8개 학문 + 기타</option><option value="all">원본 15개 학문 전체</option>'
      : '<option value="top8">前 8 大學門 + 其他</option><option value="all">原始 15 類學門全顯示</option>';
    el("#sankeyDomainMode").value = prevSankeyDom;
  }

  function setLanguage(lang) {
    currentLang = lang;
    localStorage.setItem("tpr_lang", lang);
    applyStaticCopy();
    renderKPIs();
    populateExplorerDropdowns();
    renderTab1();
    renderTab2();
    renderTab3();
    renderTab4();
    applyFilters();
  }

  function switchTab(tabId, scrollTop = false) {
    currentTab = tabId;
    els(".tab-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === tabId));
    els(".tab-content").forEach(c => c.classList.toggle("active", c.id === tabId));
    if (tabId === "tab-methods" && window.TopicViz) {
      window.TopicViz.redraw();
    }
    if (scrollTop && typeof window.scrollTo === "function") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  // ================= EVENT BINDINGS =================
  function initEvents() {
    el("#langZhBtn").addEventListener("click", () => setLanguage("zh"));
    el("#langKoBtn").addEventListener("click", () => setLanguage("ko"));

    els(".tab-btn").forEach(btn => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    // Global delegated click for any [data-open-id] project button
    document.addEventListener("click", e => {
      const btn = e.target.closest("[data-open-id]");
      if (btn) window.openModal(btn.dataset.openId);
    });

    // Tab 1 controls
    el("#featDomainSelect").addEventListener("change", renderFeatureExplorer);
    el("#pairSelectA").addEventListener("change", renderFeatureExplorer);
    el("#pairSelectB").addEventListener("change", renderFeatureExplorer);

    // Tab 2 controls
    el("#domDeepSelect").addEventListener("change", () => {
      currentDeepDomain = el("#domDeepSelect").value;
      currentBizSub = "all";
      currentBizKw = "";
      renderTab2();
    });
    el("#bizSearch").addEventListener("input", renderBizTable);
    el("#bizYearFilter").addEventListener("change", renderBizTable);

    // Tab 3 Topic Viz toolbar
    els("[data-viz-mode]").forEach(btn => {
      btn.addEventListener("click", () => {
        els("[data-viz-mode]").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        if (window.TopicViz) window.TopicViz.setMode(btn.dataset.vizMode);
      });
    });
    el("#vizZoomIn").addEventListener("click", () => window.TopicViz && window.TopicViz.zoom(1.2));
    el("#vizZoomOut").addEventListener("click", () => window.TopicViz && window.TopicViz.zoom(0.83));
    el("#vizReset").addEventListener("click", () => {
      els("[data-viz-mode]").forEach(b => b.classList.toggle("active", b.dataset.vizMode === "3d"));
      if (window.TopicViz) window.TopicViz.reset();
    });

    // Tab 4 controls
    els("[data-sch-heat-mode]").forEach(btn => {
      btn.addEventListener("click", () => {
        els("[data-sch-heat-mode]").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        schHeatMode = btn.dataset.schHeatMode;
        renderTab4();
      });
    });
    el("#schoolDirSearch").addEventListener("input", renderSchoolDirectory);
    el("#schoolDirSort").addEventListener("change", renderSchoolDirectory);
    el("#sankeyMinCount").addEventListener("change", () => {
      if (window.SankeyViz) {
        window.SankeyViz.setOptions({ minCount: el("#sankeyMinCount").value });
        window.SankeyViz.render(translateDomain);
      }
    });
    el("#sankeyDomainMode").addEventListener("change", () => {
      if (window.SankeyViz) {
        window.SankeyViz.setOptions({ domainMode: el("#sankeyDomainMode").value });
        window.SankeyViz.render(translateDomain);
      }
    });
    el("#sankeyClearBtn").addEventListener("click", () => {
      if (window.SankeyViz) window.SankeyViz.clearPin(translateDomain);
    });

    // Tab 5 controls
    els(".filter-pill").forEach(pill => {
      pill.addEventListener("click", () => {
        els(".filter-pill").forEach(p => p.classList.remove("active"));
        pill.classList.add("active");
        currentQuickFilter = pill.dataset.filter;
        applyFilters();
      });
    });

    ["#year", "#domain", "#type", "#pedagogy", "#schoolType", "#download", "#explorerSort"].forEach(s => {
      el(s).addEventListener("change", applyFilters);
    });

    el("#search").addEventListener("input", () => {
      el("#clearSearchBtn").hidden = !el("#search").value.trim();
      applyFilters();
    });

    el("#clearSearchBtn").addEventListener("click", () => {
      el("#search").value = "";
      el("#clearSearchBtn").hidden = true;
      applyFilters();
    });

    el("#resetBtn").addEventListener("click", () => resetExplorerFilters(false));

    el("#prevPage").addEventListener("click", () => {
      if (currentPage > 1) {
        currentPage -= 1;
        renderExplorerTable();
      }
    });
    el("#nextPage").addEventListener("click", () => {
      const totalPages = Math.ceil(filtered.length / pageSize) || 1;
      if (currentPage < totalPages) {
        currentPage += 1;
        renderExplorerTable();
      }
    });

    // CSV Export (exports currently filtered rows!)
    el("#exportCsvBtn").addEventListener("click", () => {
      const ko = currentLang === "ko";
      const headers = ko
        ? ["ID", "연도", "원본학문분야", "대학구분", "대학명", "학과", "연구자", "직급", "과제명(한국어)", "원문과제명(번체)", "AI유형(탐색)", "교수법(탐색)", "EMI", "공개상태", "공개일"]
        : ["計畫ID", "年度", "原始學門", "學校體系", "學校名稱", "系所", "主持人", "職稱", "計畫名稱", "AI類型(探索)", "教學法(探索)", "EMI", "報告狀態", "公開日期"];

      const csvCell = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = filtered.map(p => (ko ? [
        p.id, p.y, translateDomain(p.domain), translateSchoolType(p.schoolType),
        p.school, p.dept, p.teacher, p.title, p.nameKo || p.name, p.name,
        translateType(p.type), translatePedagogy(p.pedagogy),
        p.isEmi ? "Y" : "N", translateDownload(p.download), p.pubDate
      ] : [
        p.id, p.y, translateDomain(p.domain), translateSchoolType(p.schoolType),
        p.school, p.dept, p.teacher, p.title, p.name,
        translateType(p.type), translatePedagogy(p.pedagogy),
        p.isEmi ? "Y" : "N", translateDownload(p.download), p.pubDate
      ]).map(csvCell).join(","));

      const csv = "\uFEFF" + [headers.map(csvCell).join(","), ...rows].join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = ko ? `moe_tpr_ai_filtered_${filtered.length}.csv` : `教育部教學實踐AI計畫_${filtered.length}件.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });

    // Modal close events
    el("#closeModalBtn").addEventListener("click", closeModal);
    el("#projectModal").addEventListener("click", e => {
      if (e.target === el("#projectModal")) closeModal();
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && !el("#projectModal").hidden) closeModal();
    });
  }

  // ================= BOOT =================
  if (window.TopicViz) window.TopicViz.init();
  if (window.SankeyViz) {
    window.SankeyViz.init(el("#sankeyWrap"), el("#sankeyReadout"), (school, domain) => {
      resetExplorerFilters(true);
      switchTab("tab-explorer", true);
      el("#search").value = school;
      el("#clearSearchBtn").hidden = false;
      if (domain) el("#domain").value = domain;
      applyFilters();
    });
  }
  initEvents();
  setLanguage(currentLang);
})();
