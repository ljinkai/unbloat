(function () {
  const STORAGE_KEY = "unbloat.site.locale";

  const CHROME_DICT = {
    en: {
      navHome: "Home",
      navFeatures: "Features",
      navTools: "Supported Tools",
      navReleases: "Releases",
      backHome: "Back to Home",
      privacyPolicy: "Privacy Policy",
      termsOfService: "Terms of Service",
      tocTitle: "On This Page",
      reportBug: "Report Bug",
      requestRule: "Request Rule"
    },
    "zh-CN": {
      navHome: "首页",
      navFeatures: "核心特性",
      navTools: "支持工具",
      navReleases: "版本下载",
      backHome: "返回首页",
      privacyPolicy: "隐私政策",
      termsOfService: "服务条款",
      tocTitle: "本页目录",
      reportBug: "反馈 Bug",
      requestRule: "提新规则"
    },
    "zh-TW": {
      navHome: "首頁",
      navFeatures: "核心特色",
      navTools: "支援工具",
      navReleases: "版本下載",
      backHome: "返回首頁",
      privacyPolicy: "隱私權政策",
      termsOfService: "服務條款",
      tocTitle: "本頁目錄",
      reportBug: "回報 Bug",
      requestRule: "提新規則"
    },
    ja: {
      navHome: "ホーム",
      navFeatures: "機能",
      navTools: "対応ツール",
      navReleases: "リリース",
      backHome: "ホームに戻る",
      privacyPolicy: "プライバシーポリシー",
      termsOfService: "利用規約",
      tocTitle: "目次",
      reportBug: "バグ報告",
      requestRule: "ルール提案"
    },
    ko: {
      navHome: "홈",
      navFeatures: "주요 기능",
      navTools: "지원 도구",
      navReleases: "릴리스",
      backHome: "홈으로 돌아가기",
      privacyPolicy: "개인정보 처리방침",
      termsOfService: "이용약관",
      tocTitle: "목차",
      reportBug: "버그 제보",
      requestRule: "규칙 제안"
    }
  };

  function detectLocale(locales) {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromQuery = params.get("lang");
      if (fromQuery && locales[fromQuery]) return fromQuery;
    } catch {}
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && locales[saved]) return saved;
    } catch {}
    const raw = (navigator.language || "en").toLowerCase();
    if (raw.startsWith("zh-tw") || raw.startsWith("zh-hk") || raw.startsWith("zh-mo") || raw.includes("hant")) return "zh-TW";
    if (raw.startsWith("zh")) return "zh-CN";
    if (raw.startsWith("ja")) return "ja";
    if (raw.startsWith("ko")) return "ko";
    return "en";
  }

  function appendRichText(parent, text) {
    const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\((?:https?:\/\/|\.?\/)[^)]+\))/g;
    let lastIndex = 0;
    let match;
    while ((match = pattern.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      }
      const token = match[0];
      if (token.startsWith("**") && token.endsWith("**")) {
        const strong = document.createElement("strong");
        appendRichText(strong, token.slice(2, -2));
        parent.appendChild(strong);
      } else if (token.startsWith("`") && token.endsWith("`")) {
        const code = document.createElement("code");
        code.textContent = token.slice(1, -1);
        parent.appendChild(code);
      } else if (token.startsWith("[")) {
        const sep = token.indexOf("](");
        const label = token.slice(1, sep);
        const href = token.slice(sep + 2, -1);
        const a = document.createElement("a");
        a.href = href;
        a.textContent = label;
        if (href.startsWith("http://") || href.startsWith("https://")) {
          a.target = "_blank";
          a.rel = "noopener";
        }
        parent.appendChild(a);
      }
      lastIndex = pattern.lastIndex;
    }
    if (lastIndex < text.length) {
      parent.appendChild(document.createTextNode(text.slice(lastIndex)));
    }
  }

  function renderPage(config, lang) {
    const page = config.locales[lang] || config.locales.en;
    const chrome = CHROME_DICT[lang] || CHROME_DICT.en;

    document.documentElement.lang = lang;
    document.title = page.metaTitle;
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta && page.metaDescription) {
      descMeta.setAttribute("content", page.metaDescription);
    }

    const select = document.getElementById("lang-select");
    if (select) select.value = lang;

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (typeof chrome[key] === "string") {
        el.textContent = chrome[key];
      }
    });

    const badgeEl = document.getElementById("legal-badge");
    const titleEl = document.getElementById("legal-title");
    const leadEl = document.getElementById("legal-lead");
    if (badgeEl) badgeEl.textContent = page.badge;
    if (titleEl) titleEl.textContent = page.title;
    if (leadEl) leadEl.textContent = page.lead;

    const summaryGrid = document.getElementById("summary-grid");
    if (summaryGrid && Array.isArray(page.highlights)) {
      summaryGrid.textContent = "";
      page.highlights.forEach((item) => {
        const card = document.createElement("div");
        card.className = "summary-card";

        const head = document.createElement("div");
        head.className = "summary-card-head";

        const dot = document.createElement("span");
        dot.className = "summary-dot " + (item.dot || "dot-emerald");
        head.appendChild(dot);

        const h2 = document.createElement("h2");
        h2.textContent = item.title;
        head.appendChild(h2);

        const p = document.createElement("p");
        p.textContent = item.desc;

        card.appendChild(head);
        card.appendChild(p);
        summaryGrid.appendChild(card);
      });
    }

    const tocList = document.getElementById("toc-list");
    const article = document.getElementById("legal-article");
    if (tocList && article && Array.isArray(page.sections)) {
      tocList.textContent = "";
      article.textContent = "";

      page.sections.forEach((sec, idx) => {
        const num = String(idx + 1).padStart(2, "0");

        const li = document.createElement("li");
        const tocLink = document.createElement("a");
        tocLink.href = "#" + sec.id;
        tocLink.textContent = num + ". " + sec.title;
        li.appendChild(tocLink);
        tocList.appendChild(li);

        const sectionEl = document.createElement("section");
        sectionEl.className = "legal-section";
        sectionEl.id = sec.id;

        const h2 = document.createElement("h2");
        const numSpan = document.createElement("span");
        numSpan.className = "section-num";
        numSpan.textContent = num;
        h2.appendChild(numSpan);
        h2.appendChild(document.createTextNode(sec.title));
        sectionEl.appendChild(h2);

        if (Array.isArray(sec.paragraphs)) {
          sec.paragraphs.forEach((text) => {
            const p = document.createElement("p");
            appendRichText(p, text);
            sectionEl.appendChild(p);
          });
        }

        if (Array.isArray(sec.bullets) && sec.bullets.length > 0) {
          const ul = document.createElement("ul");
          sec.bullets.forEach((text) => {
            const item = document.createElement("li");
            appendRichText(item, text);
            ul.appendChild(item);
          });
          sectionEl.appendChild(ul);
        }

        if (Array.isArray(sec.afterParagraphs)) {
          sec.afterParagraphs.forEach((text) => {
            const p = document.createElement("p");
            appendRichText(p, text);
            sectionEl.appendChild(p);
          });
        }

        if (sec.callout) {
          const box = document.createElement("div");
          box.className = "callout" + (sec.calloutTone === "amber" ? " callout-amber" : "");
          appendRichText(box, sec.callout);
          sectionEl.appendChild(box);
        }

        article.appendChild(sectionEl);
      });
    }
  }

  function trackEvent(eventName, params) {
    try {
      if (typeof window.gtag === "function") {
        window.gtag("event", eventName, params);
      }
    } catch {}
  }

  window.initUnbloatLegalPage = function (config) {
    let lang = detectLocale(config.locales);
    renderPage(config, lang);

    const select = document.getElementById("lang-select");
    if (select) {
      select.addEventListener("change", (e) => {
        const fromLang = lang;
        const toLang = e.target.value;
        lang = toLang;
        try {
          localStorage.setItem(STORAGE_KEY, lang);
        } catch {}
        renderPage(config, lang);
        if (toLang !== fromLang) {
          trackEvent("unbloat_language_switch", {
            from_lang: fromLang,
            to_lang: toLang
          });
        }
      });
    }

    document.querySelectorAll("[data-ga-event]").forEach((el) => {
      el.addEventListener("click", () => {
        const eventName = el.getAttribute("data-ga-event");
        const target = el.getAttribute("data-ga-target");
        const placement = el.getAttribute("data-ga-placement");
        if (!eventName || !target || !placement) return;
        trackEvent(eventName, { target, placement, lang });
      });
    });
  };
})();
