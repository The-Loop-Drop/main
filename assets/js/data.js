/* Loads products, drops and settings from the Google Sheet (or the sample CSV files). */
(function () {
  const C = window.LOOP_CONFIG || {};

  // Small, forgiving CSV parser (handles quotes, commas and line breaks inside cells).
  function parseCSV(text) {
    const rows = [];
    let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === ",") { row.push(cell); cell = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(cell); rows.push(row); row = []; cell = "";
      } else cell += ch;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    const head = (rows.shift() || []).map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
    return rows
      .filter((r) => r.some((c) => String(c).trim() !== ""))
      .map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] || "").trim()])));
  }

  function sheetURL(tab) {
    return "https://docs.google.com/spreadsheets/d/" + encodeURIComponent(C.SHEET_ID) +
      "/gviz/tq?tqx=out:csv&headers=1&sheet=" + encodeURIComponent(tab) + "&t=" + Date.now();
  }

  async function getCSV(url) {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(url + " → " + res.status);
    const text = await res.text();
    if (/^\s*</.test(text)) throw new Error("Sheet is not shared as 'Anyone with the link'");
    return parseCSV(text);
  }

  function base() {
    // Works at the site root and inside /admin/
    const s = document.currentScript || document.querySelector('script[src*="data.js"]');
    return s ? s.src.replace(/assets\/js\/data\.js.*$/, "") : "./";
  }
  const ROOT = base();

  const STATUS = {
    "pre-order": "preorder", preorder: "preorder", "pre order": "preorder",
    "in stock": "in_stock", in_stock: "in_stock", available: "in_stock", "ready now": "in_stock",
    "coming soon": "coming_soon", coming_soon: "coming_soon", teaser: "coming_soon",
    "sold out": "sold_out", sold_out: "sold_out",
    "custom order": "custom", custom: "custom", "made to order": "custom"
  };

  // "3", "03" and 3 all mean drop 03
  function dropKey(v) { v = String(v ?? "").trim().replace(/^drop\s*/i, ""); return /^\d+(\.0+)?$/.test(v) ? String(parseInt(v, 10)).padStart(2, "0") : v; }

  function num(v) { const n = parseFloat(String(v || "").replace(/[^0-9.\-]/g, "")); return isNaN(n) ? null : n; }

  function img(v) {
    v = (v || "").trim();
    if (!v) return "";
    // Turn a Google Drive share link into a direct image link
    const m = v.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]+)/);
    if (m) return "https://drive.google.com/thumbnail?id=" + m[1] + "&sz=w1600";
    if (/^https?:\/\//.test(v)) return v;
    return ROOT + v.replace(/^\/+/, "");
  }

  function normProduct(p) {
    const status = STATUS[(p.status || "").toLowerCase()] || "in_stock";
    const total = num(p.spots_total), claimed = num(p.spots_claimed) || 0;
    const left = total == null ? null : Math.max(0, total - claimed);
    return {
      ...p,
      status,
      show: !/^(no|n|false|0|hide|hidden)$/i.test(p.show || "yes"),
      sort: num(p.sort) ?? 999,
      price: num(p.price),
      deposit: num(p.deposit),
      spotsTotal: total,
      spotsClaimed: claimed,
      spotsLeft: left,
      soldOut: status === "sold_out" || (left === 0 && status !== "custom" && status !== "coming_soon"),
      images: [p.image_1, p.image_2, p.image_3].map(img).filter(Boolean),
      colorList: (p.colors || "").split(/[;|]/).map((s) => s.trim()).filter(Boolean),
      sizeList: (p.sizes || "").split(/[;|]/).map((s) => s.trim()).filter(Boolean),
      drop: dropKey(p.drop)
    };
  }

  async function loadAll() {
    const tabs = C.TABS || { products: "Products", drops: "Drops", settings: "Settings" };
    let source = "sample";
    let raw;
    const pub = C.PUBLISHED_CSV || {};
    const useSheet = C.SHEET_ID || (pub.products && pub.drops && pub.settings);
    if (useSheet) {
      try {
        const u = (k) => (pub[k] ? pub[k] + (pub[k].includes("?") ? "&" : "?") + "t=" + Date.now() : sheetURL(tabs[k]));
        raw = await Promise.all([getCSV(u("products")), getCSV(u("drops")), getCSV(u("settings"))]);
        source = "sheet";
      } catch (e) {
        console.warn("[Loop Drop] Could not read the Google Sheet, using sample data instead:", e.message);
        raw = null;
      }
    }
    if (!raw) {
      raw = await Promise.all(["products", "drops", "settings"].map((f) => getCSV(ROOT + "data/" + f + ".csv")));
    }
    const [products, drops, settingsRows] = raw;
    const settings = {};
    settingsRows.forEach((r) => { if (r.key) settings[r.key.trim()] = (r.value || "").trim(); });
    settings.hero_image = img(settings.hero_image);
    settings.current_drop = dropKey(settings.current_drop);
    return {
      source,
      products: products.map(normProduct).sort((a, b) => a.sort - b.sort),
      drops: drops.map((d) => ({ ...d, drop: dropKey(d.drop), status: (d.status || "").toLowerCase() })),
      settings
    };
  }

  window.LoopData = { loadAll, parseCSV, img, ROOT };
})();
