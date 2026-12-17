/* Science History Workbench - Primary Source Excerpts & Lab Diagram Supplements Layer */
(function () {
  "use strict";

  let C = null;
  let LOADED = false;
  let LOADING = false;
  const BY_NODE = Object.create(null);
  const WAITERS = [];

  window.SCIHIST_REGISTER_SUPPLEMENTS = function (payload) {
    LOADED = true;
    LOADING = false;
    const items = (payload && payload.items) || [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it || !it.node_id) continue;
      if (!BY_NODE[it.node_id]) BY_NODE[it.node_id] = [];
      if (!BY_NODE[it.node_id].some((x) => x.id === it.id)) {
        BY_NODE[it.node_id].push(it);
      }
    }
    while (WAITERS.length) {
      const fn = WAITERS.shift();
      try {
        fn();
      } catch (_) {}
    }
  };

  function ensureLoaded(cb) {
    if (LOADED) {
      if (typeof cb === "function") cb();
      return;
    }
    if (typeof cb === "function") WAITERS.push(cb);
    if (LOADING) return;
    LOADING = true;
    if (typeof document === "undefined" || !document.head) return;
    const sc = document.createElement("script");
    sc.src = "data/supplements.js";
    sc.defer = true;
    sc.onerror = () => {
      window.SCIHIST_REGISTER_SUPPLEMENTS({ items: [] });
    };
    document.head.appendChild(sc);
  }

  function kindBadge(kind, en) {
    if (kind === "nobel_citation") return en ? "Official Prize Citation" : "诺奖/阿贝尔奖颁奖词";
    if (kind === "lab_diagram") return en ? "Experiment & Diagram Guide" : "实验原理与图解导读";
    return en ? "Primary Archival Excerpt" : "一手原著节选";
  }

  function renderInto(nodeId, slotEl, openLightbox) {
    if (!slotEl || !C) return;
    const items = BY_NODE[nodeId] || [];
    if (!items.length) {
      slotEl.innerHTML = "";
      return;
    }
    const en = C.isEn();
    const esc = C.escapeHtml;
    const summaryLabel = en
      ? "Primary Excerpts & Diagram Guides"
      : "一手原著节选、颁奖词与实验图解";

    const cards = items
      .map((it, idx) => {
        const title = en ? it.title_en || it.title : it.title;
        const work = en ? it.source_work_en || it.source_work : it.source_work;
        const excerpt = en ? it.excerpt_en || it.excerpt_zh : it.excerpt_zh;
        const note = en ? it.reading_note_en || it.reading_note_zh : it.reading_note_zh;
        const diagBtn = it.diagram_src
          ? `<button type="button" class="btn btn-xs supp-diag-btn" data-supp-diag="${idx}">${esc(
              en ? "View Concept Diagram" : "查看配套原理图解"
            )}</button>`
          : "";
        return `<article class="supp-card">
          <div class="supp-head">
            <span class="conf-badge conf-A">${esc(kindBadge(it.kind, en))}</span>
            <span class="supp-year">${esc(it.year < 0 ? (en ? `${Math.abs(it.year)} BCE` : `公元前 ${Math.abs(it.year)} 年`) : String(it.year))}</span>
          </div>
          <div class="supp-title">${esc(title)}</div>
          <blockquote class="supp-quote">${esc(excerpt)}</blockquote>
          <div class="supp-source">${esc(en ? "Source: " : "出处：")}${esc(work)}</div>
          <div class="supp-note"><strong>${esc(en ? "Reading Note: " : "研读要点：")}</strong>${esc(note)}</div>
          ${diagBtn}
        </article>`;
      })
      .join("");

    slotEl.innerHTML = `<details class="scholarly-details supp-details" open>
      <summary>
        <span>${esc(summaryLabel)}</span>
        <span class="conf-badge conf-A">${items.length} ${esc(en ? "item(s)" : "条精读")}</span>
      </summary>
      <div class="supp-list">${cards}</div>
    </details>`;

    slotEl.querySelectorAll("[data-supp-diag]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = items[Number(btn.dataset.suppDiag)];
        if (item && item.diagram_src && typeof openLightbox === "function") {
          openLightbox({
            src: item.diagram_src,
            caption: en ? item.title_en || item.title : item.title,
            credit: en ? item.source_work_en || item.source_work : item.source_work,
          });
        }
      });
    });
  }

  function mountDrawerSupplements(nodeId, slotEl, openLightbox) {
    if (!slotEl) return;
    if (LOADED) {
      renderInto(nodeId, slotEl, openLightbox);
      return;
    }
    ensureLoaded(() => {
      if (C && C.state && C.state.selectedId === nodeId) {
        renderInto(nodeId, slotEl, openLightbox);
      }
    });
  }

  window.SCIHIST_SUPPLEMENTS_UI = {
    init(ctx) {
      C = ctx;
    },
    ensureLoaded,
    mountDrawerSupplements,
    getItemsForNode(nodeId) {
      return BY_NODE[nodeId] || [];
    },
    getTotalCount() {
      return Object.values(BY_NODE).reduce((s, arr) => s + arr.length, 0);
    },
  };
})();
