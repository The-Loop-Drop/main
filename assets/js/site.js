/* The Loop Drop — renders the shop from the Google Sheet data. */
(function () {
  const C = window.LOOP_CONFIG || {};
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => (n == null ? "" : "$" + (Number.isInteger(n) ? n : n.toFixed(2)));
  const safeUrl = (u) => (/^(https?:|mailto:)/i.test(u || "") ? u : "");
  let DATA, phase = "none", current = null;
  const byId = {};

  function parseDate(v) {
    if (!v) return null;
    const d = new Date(String(v).trim().replace(" ", "T"));
    return isNaN(d) ? null : d;
  }
  function fmtDate(d) {
    try {
      return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: C.TIMEZONE || undefined }) +
        (C.TIMEZONE_LABEL ? " " + C.TIMEZONE_LABEL : "");
    } catch (e) { return d.toLocaleString(); }
  }

  /* ---------- Settings ---------- */
  function applySettings(s) {
    document.querySelectorAll("[data-setting]").forEach((el) => { const v = s[el.dataset.setting]; if (v) el.textContent = v; });
    document.querySelectorAll("[data-setting-href]").forEach((el) => {
      const v = s[el.dataset.settingHref];
      if (v && v.includes("@")) el.href = "mailto:" + v;
    });
    if (s.site_name) document.title = s.site_name + " · Hand-hooked crochet by Ashley";
    if (s.tagline) {
      const words = s.tagline.split(" "), last = words.pop();
      $("#hero-title").innerHTML = esc(words.join(" ")) + ' <span class="pink">' + esc(last) + "</span>";
    }
    const a = $("#announce");
    if (s.announcement) { a.textContent = s.announcement; a.hidden = false; }
    if (s.hero_image) $("#hero-img").src = s.hero_image;
    const links = [["Instagram", s.instagram_url], ["TikTok", s.tiktok_url], ["Facebook", s.facebook_url], ["Ashley's books", s.books_url]];
    $("#social").innerHTML = links.filter(([, u]) => safeUrl(u))
      .map(([n, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${n}</a></li>`).join("");
  }

  /* ---------- Drop timing ---------- */
  function setupDrop() {
    const s = DATA.settings;
    const num = (s.current_drop || "").trim();
    current = DATA.drops.find((d) => d.drop === num) || DATA.drops.find((d) => d.status === "current") || null;
    const label = current ? `Drop ${current.drop} · ${current.name}` : "Shop";
    $("#hero-eyebrow").textContent = label;
    $("#drop-eyebrow").textContent = label;
    const opens = parseDate(s.drop_opens), closes = parseDate(s.drop_closes);
    const tick = () => {
      const now = new Date();
      let target = null, text = "";
      if (opens && now < opens) { phase = "before"; target = opens; text = "Pre-orders open in"; }
      else if (closes && now < closes) { phase = "open"; target = closes; text = "Pre-orders close in"; }
      else if (closes && now >= closes) { phase = "closed"; text = `Drop ${current ? current.drop : ""} pre-orders are closed`; }
      else { phase = "open"; }
      $("#count-label").textContent = text;
      const cd = $("#countdown");
      cd.hidden = !target;
      $(".countdown-block").hidden = !text;
      cd.classList.toggle("live", phase === "open");
      if (target) {
        let t = Math.max(0, Math.floor((target - now) / 1000));
        const d = Math.floor(t / 86400); t -= d * 86400;
        const h = Math.floor(t / 3600); t -= h * 3600;
        const m = Math.floor(t / 60); const sec = t - m * 60;
        $("#cd-d").textContent = String(d).padStart(2, "0");
        $("#cd-h").textContent = String(h).padStart(2, "0");
        $("#cd-m").textContent = String(m).padStart(2, "0");
        $("#cd-s").textContent = String(sec).padStart(2, "0");
        cd.setAttribute("aria-label", `${text} ${d} days ${h} hours ${m} minutes`);
      }
      return target;
    };
    const first = phase;
    tick();
    const cta = $("#hero-cta");
    cta.textContent = phase === "before" ? "See what's dropping" : phase === "closed" ? "Shop in-stock pieces" : "Shop the drop";
    cta.href = phase === "closed" ? "#instock" : "#drop";
    const note = $("#drop-note");
    if (phase === "before" && opens) note.textContent = `Pre-orders open ${fmtDate(opens)}. Limited spots per piece.`;
    else if (phase === "open" && closes) note.textContent = `Pre-orders close ${fmtDate(closes)} or when spots run out.`;
    else if (phase === "closed") note.textContent = "This drop is closed. Join drop alerts to hear about the next one first.";
    setInterval(() => { const before = phase; tick(); if (before !== phase) renderAll(); }, 1000);
    return first;
  }

  /* ---------- Buttons ---------- */
  function buyLink(p) {
    const u = safeUrl(p.stripe_link);
    if (!u) return "";
    return u + (u.includes("?") ? "&" : "?") + "client_reference_id=" + encodeURIComponent(p.code || p.id || "item");
  }
  function ctaFor(p, cls = "btn-light") {
    const dis = (t) => `<span class="btn ${cls} btn-block" aria-disabled="true">${esc(t)}</span>`;
    if (p.soldOut) return dis("Sold out");
    if (p.status === "coming_soon") return `<a class="btn btn-ghost btn-block" href="#alerts">Get notified</a>`;
    if (p.status === "custom") return `<a class="btn ${cls} btn-block" href="#custom" data-request="${esc(p.name)}">Request this</a>`;
    if (p.status === "preorder") {
      if (phase === "before") { const o = parseDate(DATA.settings.drop_opens); return dis(o ? "Opens " + fmtDate(o) : "Opening soon"); }
      if (phase === "closed") return dis("Pre-orders closed");
    }
    const link = buyLink(p);
    if (!link) return `<a class="btn ${cls} btn-block" href="#custom" data-request="${esc(p.name)}">Ask about this piece</a>`;
    const label = p.status === "preorder"
      ? (p.deposit ? `Reserve · ${money(p.deposit)} deposit` : `Pre-order · ${money(p.price)}`)
      : `Buy now · ${money(p.price)}`;
    return `<a class="btn ${cls} btn-block" href="${esc(link)}">${label}</a>`;
  }
  function media(p, extra = "") {
    const src = p.images[0] || "images/brand/favicon.svg";
    return `<button class="pcard-media" type="button" data-open="${esc(p.id)}" aria-label="View ${esc(p.name)}">
      <img src="${esc(src)}" alt="${esc(p.name)}" loading="lazy" width="600" height="600" decoding="async">${extra}</button>`;
  }

  /* ---------- Sections ---------- */
  function dropCard(p) {
    const left = p.spotsLeft, total = p.spotsTotal;
    const pct = total ? Math.round((p.spotsClaimed / total) * 100) : 0;
    const badge = p.code ? `<span class="badge">${esc(p.code)}</span>` : "";
    const state = p.soldOut ? `<span class="badge right pink">Sold out</span>`
      : p.status === "coming_soon" ? `<span class="badge right lime">Coming soon</span>`
      : left != null && left <= 3 ? `<span class="badge right lime">Only ${left} left</span>` : "";
    const meter = total ? `<div class="meter-row"><span class="lime">${p.spotsClaimed} of ${total} claimed</span>${p.ships ? `<span class="muted">Ships ${esc(p.ships)}</span>` : ""}</div>
      <div class="meter" role="img" aria-label="${pct}% of spots claimed"><i style="width:${pct}%"></i></div>` : "";
    return `<article class="pcard">${media(p, badge + state)}
      <div class="pcard-body">
        <div class="pcard-top"><h3>${esc(p.name)}</h3><span class="price">${money(p.price)}</span></div>
        <p>${esc(p.description)}</p>${meter}${ctaFor(p)}
      </div></article>`;
  }
  function stockCard(p) {
    const tag = p.soldOut ? `<span class="badge pink">Sold out</span>` : p.spotsLeft != null && p.spotsLeft <= 2 ? `<span class="badge lime">${p.spotsLeft} left</span>` : "";
    return `<article class="scard">${media(p, tag)}
      <div class="row"><h3>${esc(p.name)}</h3><strong>${money(p.price)}</strong></div>
      <p>${esc(p.category)}${p.spotsLeft != null && !p.soldOut ? " · " + p.spotsLeft + " left" : ""}</p></article>`;
  }

  let filter = "All";
  function renderStock() {
    const items = DATA.products.filter((p) => p.show && (p.status === "in_stock" || (p.status === "sold_out" && !p.drop)));
    const cats = ["All", ...new Set(items.map((p) => p.category).filter(Boolean))];
    $("#chips").innerHTML = cats.length > 2 ? cats.map((c) =>
      `<button class="chip" type="button" aria-pressed="${c === filter}" data-chip="${esc(c)}">${esc(c)}</button>`).join("") : "";
    const shown = items.filter((p) => filter === "All" || p.category === filter);
    $("#stock-grid").innerHTML = shown.length ? shown.map(stockCard).join("") :
      `<p class="empty">Everything's been snapped up. New pieces land with every drop.</p>`;
  }

  function renderAll() {
    const P = DATA.products.filter((p) => p.show);
    P.forEach((p) => (byId[p.id] = p));
    const inDrop = P.filter((p) => current && p.drop === current.drop && ["preorder", "coming_soon", "sold_out"].includes(p.status));
    $("#drop-grid").innerHTML = inDrop.length ? inDrop.map(dropCard).join("") :
      `<p class="empty">The next drop is being hooked right now. Join drop alerts to see it first.</p>`;
    renderStock();
    const custom = P.filter((p) => p.status === "custom");
    $("#custom-grid").innerHTML = custom.map((p) => `<article class="pcard">${media(p)}<div class="pcard-body">
      <div class="pcard-top"><h3>${esc(p.name)}</h3><span class="price">${p.price ? "From " + money(p.price) : ""}</span></div>
      ${ctaFor(p)}</div></article>`).join("");
    const sel = $("#request-item");
    const names = [...custom.map((p) => p.name), ...P.filter((p) => p.status !== "custom").map((p) => p.name), "Something else"];
    sel.innerHTML = [...new Set(names)].map((n) => `<option>${esc(n)}</option>`).join("");
    $("#drops-grid").innerHTML = DATA.drops.map((d) => {
      const isCur = current && d.drop === current.drop;
      const st = isCur ? (phase === "before" ? "Opens soon" : phase === "closed" ? "Closed" : "Live now") :
        d.status === "past" ? "Sold out" : d.status === "teaser" ? "Coming " + (d.date_label || "soon") : d.date_label;
      const teasers = DATA.products.filter((p) => p.show && p.drop === d.drop && p.status === "coming_soon" && !isCur).map((p) => p.name);
      const cls = isCur ? "current" : d.status === "teaser" ? "teaser" : "";
      const col = isCur ? "pink" : d.status === "teaser" ? "lime" : "pink";
      return `<div class="drop-card ${cls}"><span class="label">Drop ${esc(d.drop)}${d.date_label ? " · " + esc(d.date_label) : ""}</span>
        <span class="name">${esc(d.name)}</span>${d.blurb ? `<span class="muted">${esc(d.blurb)}</span>` : ""}
        ${teasers.length ? `<span class="small">Includes: ${teasers.map(esc).join(", ")}</span>` : ""}
        <span class="state ${col}">${esc(st)}</span></div>`;
    }).join("");
  }

  /* ---------- Modal ---------- */
  let lastFocus = null;
  function openModal(id) {
    const p = byId[id]; if (!p) return;
    lastFocus = document.activeElement;
    const m = $("#modal");
    const imgs = p.images.length ? p.images : ["images/brand/favicon.svg"];
    const show = (i) => {
      $("#m-img").src = imgs[i]; $("#m-img").alt = p.name + (imgs.length > 1 ? ` (photo ${i + 1} of ${imgs.length})` : "");
      m.querySelectorAll(".thumbs button").forEach((b, j) => b.setAttribute("aria-current", j === i));
    };
    $("#m-thumbs").innerHTML = imgs.length > 1 ? imgs.map((src, i) =>
      `<button type="button" data-i="${i}" aria-label="Photo ${i + 1}"><img src="${esc(src)}" alt=""></button>`).join("") : "";
    $("#m-thumbs").onclick = (e) => { const b = e.target.closest("button"); if (b) show(+b.dataset.i); };
    show(0);
    $("#m-code").textContent = [p.code, p.category].filter(Boolean).join(" · ");
    $("#m-name").textContent = p.name;
    $("#m-price").textContent = p.status === "custom" && p.price ? "From " + money(p.price) : money(p.price);
    $("#m-desc").textContent = p.description || "";
    const specs = [["Colors", p.colorList.join(", ")], ["Sizes", p.sizeList.join(", ")], ["Deposit", p.deposit ? money(p.deposit) : ""], ["Ships", p.ships]];
    $("#m-specs").innerHTML = specs.filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("");
    $("#m-spots").innerHTML = p.spotsTotal && p.status === "preorder" ? `<div class="meter-row"><span class="lime">${p.spotsLeft} of ${p.spotsTotal} spots left</span></div>` : "";
    $("#m-cta").innerHTML = ctaFor(p, "btn-pink");
    $("#m-note").textContent = buyLink(p) && !p.soldOut ? "Secure checkout by Stripe. You'll choose your color and size at checkout." : "";
    m.hidden = false; document.body.style.overflow = "hidden";
    $(".modal-close", m).focus();
  }
  function closeModal() {
    $("#modal").hidden = true; document.body.style.overflow = "";
    if (lastFocus) lastFocus.focus();
  }

  /* ---------- Forms ---------- */
  function wireForm(form, key, okText) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const msg = $(".form-msg", form);
      msg.className = "form-msg";
      if (!form.checkValidity()) { msg.textContent = "Please fill in the required fields."; msg.classList.add("err"); form.reportValidity(); return; }
      const endpoint = safeUrl(DATA && DATA.settings[key]);
      if (!endpoint) {
        msg.textContent = "Sign-ups are almost ready. Follow along on Instagram in the meantime!"; msg.classList.add("err"); return;
      }
      const btn = $("button[type=submit]", form); btn.disabled = true;
      try {
        const res = await fetch(endpoint, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
        if (!res.ok) throw new Error(res.status);
        form.reset(); msg.textContent = okText; msg.classList.add("ok");
      } catch (err) {
        msg.textContent = "Something went wrong. Please try again or send us a DM."; msg.classList.add("err");
      } finally { btn.disabled = false; }
    });
  }

  /* ---------- Events ---------- */
  document.addEventListener("click", (e) => {
    const o = e.target.closest("[data-open]"); if (o) { openModal(o.dataset.open); return; }
    if (e.target.closest("[data-close]")) { closeModal(); return; }
    const c = e.target.closest("[data-chip]"); if (c) { filter = c.dataset.chip; renderStock(); return; }
    const r = e.target.closest("[data-request]");
    if (r) {
      const sel = $("#request-item"); [...sel.options].forEach((op) => { if (op.text === r.dataset.request) sel.value = op.value; });
      if (!$("#modal").hidden) closeModal();
    }
  });
  document.addEventListener("keydown", (e) => {
    const m = $("#modal"); if (m.hidden) return;
    if (e.key === "Escape") closeModal();
    if (e.key === "Tab") {
      const f = [...m.querySelectorAll("button, a[href], [tabindex='0']")].filter((el) => el.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  wireForm($("#alerts-form"), "alerts_form_endpoint", "You're on the list! Watch your inbox for the next drop.");
  wireForm($("#request-form"), "request_form_endpoint", "Request sent! Ashley will reply by email soon.");

  window.LoopData.loadAll().then((d) => {
    DATA = d;
    applySettings(d.settings);
    setupDrop();
    renderAll();
  }).catch((err) => {
    console.error(err);
    $("#drop-grid").innerHTML = `<p class="empty">The shop couldn't load right now. Please refresh in a moment.</p>`;
  });
})();
