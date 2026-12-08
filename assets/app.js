(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const gridEl = $("#grid");
  const emptyEl = $("#empty");
  const featureEl = $("#feature");
  const railWrap = $("#railWrap");
  const railEl = $("#rail");
  const qEl = $("#q");
  const clearEl = $("#clear");
  const chipsEl = $("#chips");
  const listTitle = $("#listTitle");
  const listCount = $("#listCount");
  const sentinel = $("#sentinel");
  const scrim = $("#scrim");
  const sheet = $("#sheet");
  const toastEl = $("#toast");
  const favBtn = $("#favBtn");

  const BROWSER_URL = id => `https://play.roblox.com/games/start?placeId=${id}`;
  const APP_URL = id => `roblox://experiences/start?placeId=${id}`;
  const PAGE_URL = id => `https://www.roblox.com/games/${id}/`;
  const STORE_URL = "https://apps.apple.com/app/roblox/id431946152";

  const store = {
    get(k, f) { try { const v = localStorage.getItem("arcade." + k); return v ? JSON.parse(v) : f; } catch { return f; } },
    set(k, v) { try { localStorage.setItem("arcade." + k, JSON.stringify(v)); } catch {} }
  };

  let all = [];
  let view = [];
  let cat = "trending";
  let query = "";
  let savedOnly = false;
  let saved = new Set(store.get("saved", []));
  let recent = store.get("recent", []);
  let shown = 0;
  let io = null;
  let activeGame = null;

  const PAGE = 48;

  /* ---------------- formatting ---------------- */
  function compact(n) {
    n = Number(n) || 0;
    if (n >= 1e9) return (n / 1e9).toFixed(n >= 1e10 ? 0 : 1).replace(/\.0$/, "") + "B";
    if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, "") + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, "") + "K";
    return String(n);
  }
  const rating = g => {
    const t = (g.up || 0) + (g.dn || 0);
    return t ? (g.up / t) * 100 : 0;
  };
  const score = g => {
    const t = (g.up || 0) + (g.dn || 0);
    return rating(g) * Math.log10(t + 10);
  };
  const cleanName = s => s.replace(/^\[[^\]]{0,24}\]\s*/g, "").replace(/^[\p{Emoji}\s]+/u, "").trim() || s;

  function matches(g, q) {
    if (!q) return true;
    const hay = (g.n + " " + g.c + " " + g.g + " " + g.d).toLowerCase();
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return words.every(w => hay.includes(w));
  }

  const CATS = {
    obby: ["obby", "parkour", "tower", "jump", "escape"],
    tycoon: ["tycoon", "empire", "business"],
    simulator: ["simulator", "sim"],
    horror: ["horror", "scary", "night", "doors", "granny", "backrooms"],
    survival: ["survival", "survive", "battle royale", "island"],
    rpg: ["rpg", "adventure", "anime", "fighting", "battlegrounds", "legends"],
    shooter: ["shooter", "gun", "fps", "combat"]
  };

  function inCat(g, c) {
    if (c === "trending" || c === "top" || c === "saved") return true;
    const keys = CATS[c] || [c];
    const hay = (g.n + " " + g.g + " " + g.d).toLowerCase();
    return keys.some(k => hay.includes(k));
  }

  function computeView() {
    savedOnly = false;
    let v = all.filter(g => matches(g, query) && inCat(g, cat));
    if (cat === "trending") v.sort((a, b) => b.p - a.p);
    else if (cat === "top") v.sort((a, b) => score(b) - score(a) || b.p - a.p);
    else v.sort((a, b) => b.p - a.p);
    view = v;
    listTitle.textContent = query
      ? `Results for “${query}”`
      : ({ trending: "Trending now", top: "Top rated", obby: "Obby & parkour", tycoon: "Tycoons", simulator: "Simulators", horror: "Horror", survival: "Survival", rpg: "RPG & anime", shooter: "Shooters" }[cat] || "Games");
    listCount.textContent = v.length ? `${v.length} game${v.length === 1 ? "" : "s"}` : "";
    renderList(true);
  }

  /* ---------------- card building ---------------- */
  function buildCard(g, variant) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = variant === "tile" ? "card tile" : "card";
    el.setAttribute("aria-label", `${cleanName(g.n)} — ${compact(g.p)} playing`);

    const thumb = document.createElement("div");
    thumb.className = "thumb";

    const img = document.createElement("img");
    img.loading = "lazy";
    img.decoding = "async";
    img.alt = "";
    img.addEventListener("load", () => img.classList.add("is-loaded"), { once: true });
    if (g.t) img.src = g.t;
    thumb.appendChild(img);

    if (g.p > 0) {
      const badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = compact(g.p);
      thumb.appendChild(badge);
    }

    const title = document.createElement("p");
    title.className = "card-title";
    title.textContent = cleanName(g.n);

    const sub = document.createElement("p");
    sub.className = "card-sub";
    sub.textContent = g.c || (g.g || "Roblox");

    el.append(thumb, title, sub);
    el.addEventListener("click", () => openSheet(g));
    return el;
  }

  function renderList(reset) {
    if (reset) {
      gridEl.replaceChildren();
      shown = 0;
    }
    const frag = document.createDocumentFragment();
    const end = Math.min(shown + PAGE, view.length);
    for (let i = shown; i < end; i++) frag.appendChild(buildCard(view[i]));
    gridEl.appendChild(frag);
    shown = end;

    const isEmpty = view.length === 0;
    emptyEl.hidden = !isEmpty;
    if (isEmpty) {
      const a = $("#webSearch");
      a.href = "https://www.roblox.com/discover?Keyword=" + encodeURIComponent(query || "");
    }
  }

  function observeSentinel() {
    if (io) io.disconnect();
    io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting) && shown < view.length) renderList(false);
    }, { rootMargin: "600px 0px" });
    io.observe(sentinel);
  }

  /* ---------------- feature ---------------- */
  function renderFeature() {
    const g = all[0];
    if (!g) return;
    featureEl.replaceChildren();

    const media = document.createElement("div");
    media.className = "feature-media";
    if (g.t) {
      const img = document.createElement("img");
      img.alt = "";
      img.src = g.t;
      media.appendChild(img);
    }

    const body = document.createElement("div");
    body.className = "feature-body";

    const eyebrow = document.createElement("p");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = "Most played right now";

    const h1 = document.createElement("h1");
    h1.textContent = cleanName(g.n);

    const meta = document.createElement("p");
    meta.className = "meta";
    meta.innerHTML = `<span>${compact(g.p)} playing</span><span>${rating(g) ? Math.round(rating(g)) + "% liked" : g.g || "Roblox"}</span>`;

    const row = document.createElement("div");
    row.className = "cta-row";

    const play = document.createElement("button");
    play.type = "button";
    play.className = "cta";
    play.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5l10 6.5-10 6.5z"/></svg>Play now`;
    play.addEventListener("click", () => openSheet(g));

    const seeAll = document.createElement("button");
    seeAll.type = "button";
    seeAll.className = "cta ghost";
    seeAll.textContent = "Browse all";
    seeAll.addEventListener("click", () => {
      qEl.value = "";
      query = "";
      clearEl.hidden = true;
      cat = "trending";
      syncChips();
      computeView();
      document.querySelector(".list-wrap").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    row.append(play, seeAll);
    body.append(eyebrow, h1, meta, row);
    featureEl.append(media, body);
  }

  /* ---------------- recent rail ---------------- */
  function renderRail() {
    const items = recent.map(id => all.find(g => g.id === id)).filter(Boolean).slice(0, 10);
    railWrap.hidden = items.length < 1;
    railEl.replaceChildren();
    items.forEach(g => railEl.appendChild(buildCard(g, "tile")));
  }

  /* ---------------- sheet ---------------- */
  let lastFocus = null;

  function openSheet(g) {
    activeGame = g;
    lastFocus = document.activeElement;

    const art = $("#sheetArt");
    art.replaceChildren();
    art.style.display = g.t ? "" : "none";
    if (g.t) {
      const img = document.createElement("img");
      img.src = g.t;
      img.alt = "";
      art.appendChild(img);
    }
    $("#sheetTitle").textContent = cleanName(g.n);
    $("#sheetCreator").textContent = g.c ? `by ${g.c}` : "Roblox experience";
    $("#sheetDesc").textContent = g.d || "";

    const stats = $("#sheetStats");
    stats.replaceChildren();
    const add = (label, value) => {
      const s = document.createElement("span");
      s.className = "stat";
      s.innerHTML = `<b>${value}</b> ${label}`;
      stats.appendChild(s);
    };
    if (g.p > 0) add("playing", compact(g.p));
    if (rating(g)) add("liked", Math.round(rating(g)) + "%");
    if (g.v) add("visits", compact(g.v));
    if (g.g) add("", g.g);

    $("#pageLink").href = PAGE_URL(g.id);
    const saveBtn = $("#saveBtn");
    saveBtn.textContent = saved.has(g.id) ? "Saved ✓" : "Save";
    $("#sheetNote").textContent = "Browser play opens Roblox's own beta client in a new tab and needs you signed in to Roblox. The app hand-off needs the Roblox app installed.";

    scrim.hidden = false;
    sheet.hidden = false;
    document.body.classList.add("is-locked");
    requestAnimationFrame(() => {
      scrim.classList.add("is-in");
      sheet.classList.add("is-in");
    });
    setTimeout(() => $("#sheetClose").focus({ preventScroll: true }), 60);
  }

  function closeSheet() {
    scrim.classList.remove("is-in");
    sheet.classList.remove("is-in");
    document.body.classList.remove("is-locked");
    setTimeout(() => {
      scrim.hidden = true;
      sheet.hidden = true;
    }, 380);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  function openInTab(url) {
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 400);
  }

  function pushRecent(g) {
    recent = [g.id, ...recent.filter(id => id !== g.id)].slice(0, 12);
    store.set("recent", recent);
    renderRail();
  }

  function launchBrowser() {
    if (!activeGame) return;
    pushRecent(activeGame);
    const url = BROWSER_URL(activeGame.id);
    openInTab(url);
    showToast("Opening Roblox’s browser client…", "Not signed in? Sign in there once, then play.");
  }

  function launchApp() {
    if (!activeGame) return;
    pushRecent(activeGame);
    const url = APP_URL(activeGame.id);
    const start = Date.now();
    window.location.href = url;
    setTimeout(() => {
      if (document.visibilityState === "visible" && Date.now() - start < 2600) {
        showToast("Roblox app didn’t open.", "Get Roblox", () => window.open(STORE_URL, "_blank"));
      }
    }, 1500);
  }

  /* ---------------- toast ---------------- */
  let toastTimer = null;
  function showToast(msg, action, fn) {
    toastEl.replaceChildren();
    const p = document.createElement("span");
    p.textContent = msg + (action && !fn ? " " + action : "");
    toastEl.appendChild(p);
    if (fn && action) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = action;
      b.style.cssText = "margin-left:10px;font-weight:800;color:#dfff6a";
      b.addEventListener("click", () => { fn(); hideToast(); });
      toastEl.appendChild(b);
    }
    toastEl.hidden = false;
    requestAnimationFrame(() => toastEl.classList.add("is-in"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 4200);
  }
  function hideToast() {
    toastEl.classList.remove("is-in");
    setTimeout(() => { toastEl.hidden = true; }, 260);
  }

  /* ---------------- events ---------------- */
  function syncChips() {
    chipsEl.querySelectorAll(".chip").forEach(c =>
      c.classList.toggle("is-on", c.dataset.cat === cat)
    );
  }

  let searchTimer = null;
  qEl.addEventListener("input", () => {
    clearEl.hidden = !qEl.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      query = qEl.value.trim();
      computeView();
      if (query) window.scrollTo({ top: 0, behavior: "smooth" });
    }, 130);
  });

  clearEl.addEventListener("click", () => {
    qEl.value = "";
    query = "";
    clearEl.hidden = true;
    computeView();
    qEl.focus();
  });

  chipsEl.addEventListener("click", e => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    cat = chip.dataset.cat;
    syncChips();
    computeView();
  });

  favBtn.addEventListener("click", () => {
    savedOnly = !savedOnly;
    favBtn.setAttribute("aria-pressed", String(savedOnly));
    if (savedOnly) {
      view = all.filter(g => saved.has(g.id)).sort((a, b) => b.p - a.p);
      listTitle.textContent = "Saved";
      listCount.textContent = view.length ? `${view.length} saved` : "";
      renderList(true);
      if (!view.length) showToast("Nothing saved yet. Open a game and tap Save.");
    } else {
      computeView();
    }
  });

  $("#clearRecent").addEventListener("click", () => {
    recent = [];
    store.set("recent", []);
    renderRail();
  });

  $("#sheetClose").addEventListener("click", closeSheet);
  scrim.addEventListener("click", closeSheet);
  $("#playBrowser").addEventListener("click", launchBrowser);
  $("#playApp").addEventListener("click", launchApp);
  $("#saveBtn").addEventListener("click", () => {
    if (!activeGame) return;
    if (saved.has(activeGame.id)) saved.delete(activeGame.id);
    else saved.add(activeGame.id);
    store.set("saved", [...saved]);
    $("#saveBtn").textContent = saved.has(activeGame.id) ? "Saved ✓" : "Save";
    if (savedOnly) favBtn.click(), favBtn.click();
  });

  document.addEventListener("keydown", e => {
    if (sheet.hidden) return;
    if (e.key === "Escape") { closeSheet(); return; }
    if (e.key !== "Tab") return;
    const f = [...sheet.querySelectorAll("button, a[href]")].filter(el => el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") hideToast();
  });

  /* ---------------- boot ---------------- */
  async function boot() {
    try {
      const res = await fetch("data/games.json", { cache: "force-cache" });
      if (!res.ok) throw new Error(res.status);
      all = await res.json();
    } catch (err) {
      featureEl.innerHTML = `<div class="feature-body"><p class="eyebrow">Offline</p><h1>Couldn’t load games</h1><p class="meta">Check your connection and reload.</p></div>`;
      return;
    }
    all = all.filter(g => g.id && g.n && !/\[content deleted\]/i.test(g.n));
    renderFeature();
    renderRail();
    computeView();
    observeSentinel();
  }

  boot();
})();
