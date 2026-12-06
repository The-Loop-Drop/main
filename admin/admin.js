/* The Loop Drop — admin helpers: shop check, photo uploads to GitHub, drop time helper. */
(function () {
  const C = window.LOOP_CONFIG || {};
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => (n == null ? "—" : "$" + n);
  const KEY = "loopdrop_gh_token";
  const ROOT = window.LoopData.ROOT;

  /* ---------- Quick links ---------- */
  function quickLinks(settings) {
    const L = [];
    if (C.SHEET_ID) L.push(["Edit products (Google Sheet)", "https://docs.google.com/spreadsheets/d/" + encodeURIComponent(C.SHEET_ID) + "/edit", "Prices, statuses, spots, drop dates"]);
    else L.push(["Google Sheet not connected", "#check-h", "Add SHEET_ID in assets/js/config.js"]);
    L.push(["Stripe payment links", "https://dashboard.stripe.com/payment-links", "Create and manage checkout links"]);
    L.push(["Stripe payments", "https://dashboard.stripe.com/payments", "See who paid, colors and sizes"]);
    L.push(["Formspree inbox", "https://formspree.io/forms", "Drop alerts and custom requests"]);
    if (C.GITHUB_OWNER && C.GITHUB_REPO) L.push(["GitHub repository", `https://github.com/${C.GITHUB_OWNER}/${C.GITHUB_REPO}`, "Website files and photos"]);
    L.push(["View the live site", ROOT, "Open the shop in a new tab"]);
    $("#quick").innerHTML = L.map(([t, u, d]) => `<a href="${esc(u)}" ${u.startsWith("http") ? 'target="_blank" rel="noopener"' : ""}>${esc(t)}<span>${esc(d)}</span></a>`).join("");
  }

  /* ---------- Shop check ---------- */
  async function check() {
    $("#rows").innerHTML = `<tr><td colspan="7">Loading…</td></tr>`;
    let d;
    try { d = await window.LoopData.loadAll(); } catch (e) {
      $("#rows").innerHTML = `<tr><td colspan="7" class="issues">Couldn't load data: ${esc(e.message)}</td></tr>`; return;
    }
    const tag = $("#source-tag");
    if (d.source === "sheet") { tag.textContent = "Connected to Google Sheet"; tag.className = "tag ok"; }
    else { tag.textContent = C.SHEET_ID ? "Sheet not readable — showing sample data" : "Using sample data (no sheet yet)"; tag.className = "tag warn"; }
    quickLinks(d.settings);

    const s = d.settings, sIssues = [];
    const dropNums = d.drops.map((x) => x.drop);
    const okDate = (v) => !v || !isNaN(new Date(String(v).replace(" ", "T")));
    if (!okDate(s.drop_opens)) sIssues.push("drop_opens isn't a date the site understands. Use the Drop time helper below.");
    if (!okDate(s.drop_closes)) sIssues.push("drop_closes isn't a date the site understands. Use the Drop time helper below.");
    if (s.drop_opens && s.drop_closes && new Date(s.drop_closes) <= new Date(s.drop_opens)) sIssues.push("drop_closes is before drop_opens.");
    if (s.current_drop && !dropNums.includes(s.current_drop)) sIssues.push(`current_drop is "${s.current_drop}" but there's no drop with that number in the Drops tab.`);
    if (!s.alerts_form_endpoint) sIssues.push("Drop alerts sign-up isn't connected yet (alerts_form_endpoint).");
    if (!s.request_form_endpoint) sIssues.push("Custom request form isn't connected yet (request_form_endpoint).");
    if (/\[.+\]/.test(s.contact_email || "") || !s.contact_email) sIssues.push("Add a contact_email.");
    if (/\[.+\]/.test(s.shipping_note || "")) sIssues.push("Fill in the placeholder in shipping_note.");
    $("#settings-issues").innerHTML = sIssues.length
      ? `<p><strong>Settings to fix:</strong></p><ul class="issues">${sIssues.map((i) => `<li>${esc(i)}</li>`).join("")}</ul><br>`
      : `<p class="good">Settings look good.</p>`;

    const ids = {};
    let fix = 0;
    const rows = d.products.map((p) => {
      const iss = [];
      if (!p.id) iss.push("Missing id");
      else if (ids[p.id]) iss.push("Duplicate id"); ids[p.id] = 1;
      if (!p.name) iss.push("Missing name");
      if (p.price == null) iss.push("Missing price");
      if (!p.images.length) iss.push("No photo");
      if (p.images.some((u) => /\.svg$/i.test(u))) iss.push("Using placeholder art — add a real photo");
      if (["preorder", "in_stock"].includes(p.status) && !p.stripe_link) iss.push("No Stripe link (button shows “Ask about this piece”)");
      if (p.stripe_link && !/^https:\/\/(buy|checkout)\.stripe\.com\//.test(p.stripe_link)) iss.push("Stripe link doesn't look right");
      if (p.status === "preorder" && !p.drop) iss.push("Pre-order with no drop number");
      if (p.drop && !dropNums.includes(p.drop)) iss.push(`Drop ${p.drop} isn't in the Drops tab`);
      if (p.spotsTotal != null && p.spotsClaimed > p.spotsTotal) iss.push("More spots claimed than available");
      if (/\[.+\]/.test((p.description || "") + (p.sizes || "") + (p.colors || ""))) iss.push("Has a [placeholder] to fill in");
      if (iss.length) fix++;
      const status = { preorder: "Pre-order", in_stock: "In stock", coming_soon: "Coming soon", sold_out: "Sold out", custom: "Custom order" }[p.status];
      return `<tr${p.show ? "" : ' style="opacity:.55"'}>
        <td>${p.images[0] ? `<img src="${esc(p.images[0])}" alt="">` : ""}</td>
        <td><strong>${esc(p.name)}</strong><br><small>${esc(p.id)}${p.show ? "" : " · hidden"}</small></td>
        <td>${esc(status)}${p.soldOut && p.status !== "sold_out" ? " (sold out)" : ""}${p.drop ? "<br><small>Drop " + esc(p.drop) + "</small>" : ""}</td>
        <td>${money(p.price)}${p.deposit ? "<br><small>dep. " + money(p.deposit) + "</small>" : ""}</td>
        <td>${p.spotsLeft == null ? "—" : p.spotsLeft + " of " + p.spotsTotal}</td>
        <td>${p.stripe_link ? `<a href="${esc(p.stripe_link)}" target="_blank" rel="noopener">Test link</a>` : "—"}</td>
        <td>${iss.length ? `<ul class="issues">${iss.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : '<span class="good">Ready</span>'}</td></tr>`;
    });
    $("#rows").innerHTML = rows.join("") || `<tr><td colspan="7">No products yet.</td></tr>`;
    const count = (f) => d.products.filter((p) => p.show && f(p)).length;
    $("#stats").innerHTML = [
      [count((p) => p.status === "preorder"), "Pre-order pieces"],
      [count((p) => p.status === "in_stock" && !p.soldOut), "In stock"],
      [d.products.filter((p) => p.show && p.status === "preorder").reduce((a, p) => a + (p.spotsClaimed || 0), 0), "Spots claimed"],
      [fix, "Need attention"]
    ].map(([n, l]) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`).join("");
  }
  $("#refresh").addEventListener("click", check);

  /* ---------- GitHub token ---------- */
  const tokenInput = $("#token");
  const getToken = () => sessionStorage.getItem(KEY) || localStorage.getItem(KEY) || "";
  if (getToken()) { tokenInput.value = getToken(); $("#token-msg").textContent = "Connected on this device."; $("#token-msg").className = "msg ok"; }
  else $("#token-box").open = true;
  $("#save-token").addEventListener("click", async () => {
    const t = tokenInput.value.trim(), m = $("#token-msg");
    localStorage.removeItem(KEY); sessionStorage.removeItem(KEY);
    if (!t) { m.textContent = "Token removed from this device."; m.className = "msg"; return; }
    (($("#remember").checked) ? localStorage : sessionStorage).setItem(KEY, t);
    m.textContent = "Checking…"; m.className = "msg";
    try { await gh(""); m.textContent = "Connected! You can upload photos now."; m.className = "msg ok"; }
    catch (e) { m.textContent = "That token didn't work: " + e.message; m.className = "msg err"; }
  });

  async function gh(path, opts = {}) {
    if (!C.GITHUB_OWNER || !C.GITHUB_REPO) throw new Error("Add GITHUB_OWNER and GITHUB_REPO in assets/js/config.js first.");
    const t = getToken(); if (!t) throw new Error("Connect to GitHub first (see above).");
    const url = `https://api.github.com/repos/${encodeURIComponent(C.GITHUB_OWNER)}/${encodeURIComponent(C.GITHUB_REPO)}` + (path ? "/contents/" + path.split("/").map(encodeURIComponent).join("/") : "");
    const res = await fetch(url + (opts.method ? "" : (path ? "?ref=" + encodeURIComponent(C.GITHUB_BRANCH || "main") : "")), {
      ...opts, headers: { Authorization: "Bearer " + t, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(opts.headers || {}) }
    });
    if (res.status === 404 && opts.allow404) return null;
    if (!res.ok) { let msg = res.status + ""; try { msg = (await res.json()).message || msg; } catch (e) {} throw new Error(msg); }
    return res.json();
  }

  /* ---------- Photo uploads ---------- */
  const slug = (s) => s.toLowerCase().replace(/\.[a-z0-9]+$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "photo";

  function shrink(file, max = 1600, quality = 0.84) {
    return new Promise((resolve, reject) => {
      const img = new Image(); const url = URL.createObjectURL(file);
      img.onload = () => {
        const r = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * r); c.height = Math.round(img.naturalHeight * r);
        const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        c.toBlob((b) => (b ? resolve({ blob: b, preview: c.toDataURL("image/jpeg", 0.5) }) : reject(new Error("Couldn't read photo"))), "image/jpeg", quality);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("This browser can't open that photo type. Try saving it as a JPG first.")); };
      img.src = url;
    });
  }
  const b64 = (blob) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.readAsDataURL(blob); });

  async function upload(files) {
    files = [...files].filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name)).slice(0, 10);
    const prefix = slug($("#prefix").value || "");
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const row = document.createElement("div"); row.className = "up";
      row.innerHTML = `<img alt=""><div class="meta"><strong>${esc(f.name)}</strong><div class="msg">Preparing…</div></div>`;
      $("#uploads").prepend(row);
      const msg = $(".msg", row);
      try {
        const { blob, preview } = await shrink(f);
        $("img", row).src = preview;
        let name = ($("#prefix").value ? prefix + "-" + (i + 1) : slug(f.name)) + ".jpg";
        let path = `${C.PHOTO_FOLDER || "images/products"}/${name}`;
        // if a file with this name already exists, add a number
        let base = path.replace(/\.jpg$/, ""), n = 2;
        while (await gh(path, { allow404: true })) path = `${base}-${n++}.jpg`;
        msg.textContent = "Uploading…";
        await gh(path, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: "Add photo " + path.split("/").pop(), content: await b64(blob), branch: C.GITHUB_BRANCH || "main" }) });
        msg.className = "msg ok"; msg.textContent = "Uploaded! Paste this into the sheet (live on the site in about a minute):";
        const code = document.createElement("code"); code.textContent = path; $(".meta", row).append(code);
        const btn = document.createElement("button"); btn.className = "btn btn-sm btn-dark"; btn.type = "button"; btn.textContent = "Copy";
        btn.onclick = () => copy(path, btn); row.append(btn);
      } catch (e) { msg.className = "msg err"; msg.textContent = e.message; }
    }
  }
  const zone = $("#zone");
  $("#files").addEventListener("change", (e) => { upload(e.target.files); e.target.value = ""; });
  ["dragenter", "dragover"].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add("over"); }));
  ["dragleave", "drop"].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove("over"); }));
  zone.addEventListener("drop", (e) => upload(e.dataTransfer.files));

  $("#load-lib").addEventListener("click", async () => {
    const lib = $("#lib"); lib.innerHTML = "<p>Loading…</p>";
    try {
      const items = await gh(C.PHOTO_FOLDER || "images/products");
      lib.innerHTML = items.filter((x) => /\.(jpe?g|png|webp|svg|gif)$/i.test(x.name)).map((x) =>
        `<figure><img src="${esc(ROOT + x.path)}" alt="" loading="lazy"><figcaption><span>${esc(x.path)}</span><button class="btn btn-sm btn-outline" type="button" data-path="${esc(x.path)}">Copy path</button></figcaption></figure>`).join("");
    } catch (e) { lib.innerHTML = `<p class="msg err">${esc(e.message)}</p>`; }
  });
  $("#lib").addEventListener("click", (e) => { const b = e.target.closest("[data-path]"); if (b) copy(b.dataset.path, b); });

  /* ---------- Helpers ---------- */
  async function copy(text, btn) {
    try { await navigator.clipboard.writeText(text); } catch (e) {
      const t = document.createElement("textarea"); t.value = text; document.body.append(t); t.select(); document.execCommand("copy"); t.remove();
    }
    const old = btn.textContent; btn.textContent = "Copied!"; setTimeout(() => (btn.textContent = old), 1500);
  }
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-copy]"); if (b) copy($(b.dataset.copy).value, b); });

  $("#dt").addEventListener("input", (e) => {
    const v = e.target.value; if (!v) { $("#dt-out").value = ""; return; }
    const d = new Date(v), off = -d.getTimezoneOffset(), sign = off >= 0 ? "+" : "-", a = Math.abs(off);
    $("#dt-out").value = `${v}:00${sign}${String(Math.floor(a / 60)).padStart(2, "0")}:${String(a % 60).padStart(2, "0")}`;
  });

  check();
})();
