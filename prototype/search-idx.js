/* Science History Workbench - Bilingual 16-Bucket VLQ Inverted Index Search Engine */
(function () {
  "use strict";

  let C = null;
  const BUCKETS = Object.create(null); // hex -> { term: base64Vlq }
  const LOADING = Object.create(null); // hex -> Array<Function>

  function utf8Bytes(str) {
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let code = str.charCodeAt(i);
      if (code < 0x80) {
        out.push(code);
      } else if (code < 0x800) {
        out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
        const next = str.charCodeAt(++i);
        code = 0x10000 + (((code & 0x3ff) << 10) | (next & 0x3ff));
        out.push(
          0xf0 | (code >> 18),
          0x80 | ((code >> 12) & 0x3f),
          0x80 | ((code >> 6) & 0x3f),
          0x80 | (code & 0x3f)
        );
      } else {
        out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
      }
    }
    return out;
  }

  function fnv1aBucket(term) {
    const bytes = utf8Bytes(term);
    let h = 0x811c9dc5;
    for (let i = 0; i < bytes.length; i++) {
      h ^= bytes[i];
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return (h & 0x0f).toString(16);
  }

  const B64_LUT = (function () {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    const lut = new Int16Array(128).fill(-1);
    for (let i = 0; i < chars.length; i++) lut[chars.charCodeAt(i)] = i;
    return lut;
  })();

  function decodeBase64Bytes(b64) {
    const len = b64.length;
    const out = [];
    let acc = 0;
    let bits = 0;
    for (let i = 0; i < len; i++) {
      const ch = b64.charCodeAt(i);
      if (ch === 61 || ch >= 128) continue;
      const val = B64_LUT[ch];
      if (val < 0) continue;
      acc = (acc << 6) | val;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        out.push((acc >> bits) & 0xff);
      }
    }
    return out;
  }

  function decodeVlqPostings(b64) {
    if (!b64) return [];
    const bytes = decodeBase64Bytes(b64);
    const docs = [];
    let prev = 0;
    let val = 0;
    let shift = 0;
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      val |= (b & 0x7f) << shift;
      if ((b & 0x80) === 0) {
        prev += val;
        docs.push(prev);
        val = 0;
        shift = 0;
      } else {
        shift += 7;
      }
    }
    return docs;
  }

  function extractTerms(text) {
    const raw = String(text || "").toLowerCase();
    const terms = new Set();
    const ascii = raw.match(/[a-z0-9]{2,}/g);
    if (ascii) {
      for (let i = 0; i < ascii.length; i++) terms.add(ascii[i]);
    }
    const cjkRuns = raw.match(/[\u4e00-\u9fff]+/g);
    if (cjkRuns) {
      for (let r = 0; r < cjkRuns.length; r++) {
        const run = cjkRuns[r];
        if (run.length === 1) {
          terms.add(run);
        } else {
          for (let i = 0; i < run.length - 1; i++) {
            terms.add(run.slice(i, i + 2));
          }
        }
      }
    }
    return Array.from(terms);
  }

  window.SCIHIST_REGISTER_IDX_BUCKET = function (hex, map) {
    const key = String(hex || "").toLowerCase();
    BUCKETS[key] = map || Object.create(null);
    const cbs = LOADING[key];
    if (cbs) {
      delete LOADING[key];
      for (let i = 0; i < cbs.length; i++) {
        try {
          cbs[i]();
        } catch (_) {}
      }
    }
  };

  function ensureBuckets(hexList, onAllReady) {
    const missing = hexList.filter((h) => !BUCKETS[h]);
    if (!missing.length) {
      return 0;
    }
    let remaining = missing.length;
    const doneOne = () => {
      remaining -= 1;
      if (remaining <= 0 && typeof onAllReady === "function") onAllReady();
    };
    missing.forEach((h) => {
      if (LOADING[h]) {
        LOADING[h].push(doneOne);
        return;
      }
      LOADING[h] = [doneOne];
      if (typeof document === "undefined" || !document.head) {
        return;
      }
      const sc = document.createElement("script");
      sc.src = `data/idx/idx_${h}.js`;
      sc.defer = true;
      sc.onerror = () => {
        window.SCIHIST_REGISTER_IDX_BUCKET(h, Object.create(null));
      };
      document.head.appendChild(sc);
    });
    return missing.length;
  }

  function expandQueryTokens(query) {
    const q = String(query || "").trim().toLowerCase();
    const rawTokens = q.split(/\s+/).filter(Boolean);
    const aliasTerms = new Set();
    const aliases = (C && C.TAX && C.TAX.search_aliases) || {};
    rawTokens.forEach((tok) => {
      Object.entries(aliases).forEach(([alias, targets]) => {
        const al = alias.toLowerCase();
        if (al.includes(tok) || tok.includes(al)) {
          (targets || []).forEach((tgt) => aliasTerms.add(String(tgt).toLowerCase()));
        }
      });
    });
    const directIdxTerms = extractTerms(q);
    const aliasIdxTerms = [];
    aliasTerms.forEach((at) => {
      extractTerms(at).forEach((t) => aliasIdxTerms.push(t));
    });
    return { q, rawTokens, aliasTerms: Array.from(aliasTerms), directIdxTerms, aliasIdxTerms };
  }

  function scoreWithLoadedBuckets(query) {
    const t0 = typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
    if (!C || !C.IDX) return { results: [], latencyMs: 0, neededBuckets: [] };
    const { q, rawTokens, aliasTerms, directIdxTerms, aliasIdxTerms } = expandQueryTokens(query);
    if (!q) return { results: [], latencyMs: 0, neededBuckets: [] };

    const allIdxTerms = Array.from(new Set(directIdxTerms.concat(aliasIdxTerms)));
    const neededBuckets = Array.from(new Set(allIdxTerms.map(fnv1aBucket)));

    const docScore = new Map();
    const docDirectHits = new Map();

    // 1. Inverted index lookup across loaded buckets
    for (let i = 0; i < directIdxTerms.length; i++) {
      const term = directIdxTerms[i];
      const b = BUCKETS[fnv1aBucket(term)];
      if (!b || !b[term]) continue;
      const postings = decodeVlqPostings(b[term]);
      for (let j = 0; j < postings.length; j++) {
        const dIdx = postings[j];
        docScore.set(dIdx, (docScore.get(dIdx) || 0) + 14);
        docDirectHits.set(dIdx, (docDirectHits.get(dIdx) || 0) + 1);
      }
    }

    for (let i = 0; i < aliasIdxTerms.length; i++) {
      const term = aliasIdxTerms[i];
      const b = BUCKETS[fnv1aBucket(term)];
      if (!b || !b[term]) continue;
      const postings = decodeVlqPostings(b[term]);
      for (let j = 0; j < postings.length; j++) {
        const dIdx = postings[j];
        docScore.set(dIdx, (docScore.get(dIdx) || 0) + 7);
      }
    }

    // 2. Fast metadata & title/alias precision boost
    const nodes = C.IDX.nodes;
    const enMeta = (C.I18N_INDEX && C.I18N_INDEX.en && C.I18N_INDEX.en.nodes_meta) || {};
    const minDirect = Math.max(1, Math.min(directIdxTerms.length, 2));

    for (let idx = 0; idx < nodes.length; idx++) {
      const n = nodes[idx];
      const titleL = (n.title || "").toLowerCase();
      const enTitleL = (n.english_title || "").toLowerCase();
      const ov = enMeta[n.id];
      const ovTitleL = (ov && ov.title ? ov.title : "").toLowerCase();
      const summaryL = ((n.summary || "") + " " + (ov && ov.summary ? ov.summary : "")).toLowerCase();

      let s = docScore.get(idx) || 0;
      const directMeta = rawTokens.every(
        (tok) => titleL.includes(tok) || enTitleL.includes(tok) || ovTitleL.includes(tok) || summaryL.includes(tok)
      );
      if (directMeta) s += 32;
      if (titleL.includes(q) || enTitleL.includes(q) || ovTitleL.includes(q)) s += 72;
      for (let a = 0; a < aliasTerms.length; a++) {
        const at = aliasTerms[a];
        if (titleL.includes(at) || enTitleL.includes(at) || ovTitleL.includes(at)) s += 26;
      }

      const hitCnt = docDirectHits.get(idx) || 0;
      if (hitCnt >= minDirect && directIdxTerms.length > 0) {
        s += 18;
      }
      if (s > 0) {
        s += Math.min(10, n.degree || 0);
        docScore.set(idx, s);
      }
    }

    const ranked = [];
    docScore.forEach((score, idx) => {
      if (nodes[idx]) ranked.push({ node: nodes[idx], score });
    });
    ranked.sort((a, b) => b.score - a.score || a.node.year - b.node.year);

    const t1 = typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
    return {
      results: ranked.slice(0, 8).map((r) => r.node),
      latencyMs: +(t1 - t0).toFixed(2),
      neededBuckets,
    };
  }

  function searchAsync(query, onResults) {
    const first = scoreWithLoadedBuckets(query);
    if (typeof onResults === "function") onResults(first.results, first);
    const missing = ensureBuckets(first.neededBuckets, () => {
      const updated = scoreWithLoadedBuckets(query);
      if (typeof onResults === "function") onResults(updated.results, updated);
    });
    return { ...first, pendingBuckets: missing };
  }

  window.SCIHIST_SEARCH = {
    init(ctx) {
      C = ctx;
    },
    fnv1aBucket,
    decodeVlqPostings,
    extractTerms,
    searchSync: scoreWithLoadedBuckets,
    searchAsync,
    getLoadedBucketCount() {
      return Object.keys(BUCKETS).length;
    },
  };
})();
