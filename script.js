/* =========================================================
   Husky Pools — interactions
   ========================================================= */
(() => {
  /* ---------- Loading screen ---------- */
  const loader = document.getElementById("loader");
  const loaderWater = document.getElementById("loaderWater");
  const pctEl = document.getElementById("loaderPct");
  let level = 0, loaded = false, hidden = false;
  const MIN_MS = 4000; // the pool takes a moment to fill
  const started = performance.now();
  const setLevel = p => {
    level = p;
    loaderWater.style.transform = `translateY(${100 - p}%)`;
    pctEl.textContent = Math.round(p) + "%";
  };
  const hideLoader = () => {
    if (hidden || !loader) return;
    hidden = true;
    loader.classList.add("is-done");
    document.body.classList.remove("is-loading");
    setTimeout(() => loader.remove(), 700);
  };
  const tick = () => {
    if (hidden) return;
    const t = performance.now() - started;
    // ease toward 90% while loading; finish to 100% once loaded + min time elapsed
    const target = loaded && t >= MIN_MS ? 100 : Math.min(90, (t / MIN_MS) * 90);
    const next = level + (target - level) * 0.08;
    if (target === 100 && next > 99.5) { setLevel(100); setTimeout(hideLoader, 500); return; }
    setLevel(next);
    requestAnimationFrame(tick);
  };
  const markLoaded = () => { loaded = true; };
  if (document.readyState === "complete") markLoaded();
  else window.addEventListener("load", markLoaded);
  setTimeout(() => { loaded = true; }, 6000); // safety net
  requestAnimationFrame(tick);

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- Sticky mobile bar: show after the hero, hide at the contact form ---------- */
  const mobileBar = document.getElementById("mobileBar");
  if (mobileBar) {
    let pastHero = false, atContact = false;
    const sync = () => mobileBar.classList.toggle("is-visible", pastHero && !atContact);
    const heroEl = document.getElementById("top"), contactEl = document.getElementById("contact");
    if (heroEl) new IntersectionObserver(([e]) => { pastHero = !e.isIntersecting; sync(); }).observe(heroEl);
    if (contactEl) new IntersectionObserver(([e]) => { atContact = e.isIntersecting; sync(); }).observe(contactEl);
  }

  /* ---------- Pool year tabs ---------- */
  const seasonTabs = $$(".season-tab");
  const showSeason = tab => {
    seasonTabs.forEach(t => {
      const on = t === tab;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", on);
      t.tabIndex = on ? 0 : -1;
      const p = document.getElementById(t.getAttribute("aria-controls"));
      p.hidden = !on; p.classList.toggle("is-active", on);
    });
  };
  seasonTabs.forEach((t, i) => {
    t.addEventListener("click", () => showSeason(t));
    t.addEventListener("keydown", e => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const n = seasonTabs[(i + (e.key === "ArrowRight" ? 1 : -1) + seasonTabs.length) % seasonTabs.length];
      n.focus(); showSeason(n);
    });
  });

  /* ---------- Nav ---------- */
  const nav = $("#nav");
  const toggle = $("#navToggle");
  const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 40);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", open);
    document.body.style.overflow = open ? "hidden" : "";
  });
  $$("#navLinks a").forEach(a => a.addEventListener("click", () => {
    nav.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
  }));

  // Highlight the nav link for the section in view
  const navMap = new Map($$("#navLinks a[href^='#']").map(a => [a.getAttribute("href").slice(1), a]));
  const spy = new IntersectionObserver(entries => {
    entries.forEach(e => {
      const link = navMap.get(e.target.id);
      if (link && e.isIntersecting) {
        navMap.forEach(l => l.classList.remove("is-active"));
        link.classList.add("is-active");
      }
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  navMap.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });

  /* ---------- Wavy headline letters ---------- */
  $$("[data-wavy]").forEach(el => {
    const text = el.textContent;
    el.textContent = "";
    el.setAttribute("aria-hidden", "true");
    let i = 0;
    text.split(" ").forEach((word, w) => {
      if (w > 0) { el.appendChild(document.createTextNode(" ")); i++; }
      const wordEl = document.createElement("span");
      wordEl.className = "word";
      [...word].forEach(ch => {
        const s = document.createElement("span");
        s.className = "ch";
        s.style.setProperty("--i", i++);
        s.textContent = ch;
        wordEl.appendChild(s);
      });
      el.appendChild(wordEl);
    });
  });

  /* ---------- Hero water ripple simulation ---------- */
  const canvas = $("#water");
  const ctx = canvas.getContext("2d");
  const SCALE = 3;                 // simulate at 1/3 resolution, CSS scales it up smoothly
  let W, H, cur, prev, img, baseR, baseG, baseB;
  let t = 0;

  function resizeWater() {
    const r = canvas.getBoundingClientRect();
    W = Math.max(2, Math.ceil(r.width / SCALE));
    H = Math.max(2, Math.ceil(r.height / SCALE));
    canvas.width = W; canvas.height = H;
    cur = new Float32Array(W * H);
    prev = new Float32Array(W * H);
    img = ctx.createImageData(W, H);
    // Vertical gradient base colors (light at top, deep at bottom)
    baseR = new Float32Array(H); baseG = new Float32Array(H); baseB = new Float32Array(H);
    for (let y = 0; y < H; y++) {
      const k = y / H;
      // light blue -> brand blue (#12a4ec) -> brand deep blue (#0a63b0)
      const k2 = k < 0.45 ? k / 0.45 : (k - 0.45) / 0.55;
      const [r0, g0, b0, r1, g1, b1] = k < 0.45 ? [111, 211, 255, 18, 164, 236] : [18, 164, 236, 10, 99, 176];
      baseR[y] = r0 + (r1 - r0) * k2; baseG[y] = g0 + (g1 - g0) * k2; baseB[y] = b0 + (b1 - b0) * k2;
    }
  }

  function drop(x, y, radius, strength) {
    x |= 0; y |= 0;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const px = x + dx, py = y + dy;
        if (px < 1 || py < 1 || px >= W - 1 || py >= H - 1) continue;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < radius) prev[py * W + px] += strength * (Math.cos((d / radius) * Math.PI) + 1) * 0.5;
      }
    }
  }

  function stepWater() {
    // Classic two-buffer wave equation
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        prev[i] = ((cur[i - 1] + cur[i + 1] + cur[i - W] + cur[i + W]) * 0.5 - prev[i]) * 0.975;
      }
    }
    const tmp = prev; prev = cur; cur = tmp;
  }

  // Cartoon-style water: flat brand-blue gradient with crisp white ripple highlights,
  // deeper-blue troughs and a few squiggly "toon" light lines instead of photoreal shimmer.
  const sstep = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  function renderWater() {
    const d = img.data;
    const tt = t * 0.02;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const sx = x > 0 && x < W - 1 ? cur[i - 1] - cur[i + 1] : 0;
        const sy = y > 0 && y < H - 1 ? cur[i - W] - cur[i + W] : 0;
        const l = (sx + sy) * 1.6;
        const c = Math.sin(x * 0.16 + tt) + Math.sin(y * 0.19 - tt * 1.3) + Math.sin((x + y) * 0.1 + tt * 0.7);
        const squiggle = sstep(2.0, 2.08, c) * (1 - sstep(2.28, 2.36, c)) * 0.3;
        const hi = Math.max(sstep(9, 12, l) * 0.8, sstep(3, 4.5, l) * 0.22, squiggle);
        const lo = sstep(-9, -12, l) * 0.3;
        const o = i * 4;
        let r = baseR[y], g = baseG[y], b = baseB[y];
        r += (10 - r) * lo; g += (99 - g) * lo; b += (176 - b) * lo;      // trough -> brand deep blue
        d[o]     = r + (255 - r) * hi;
        d[o + 1] = g + (255 - g) * hi;
        d[o + 2] = b + (255 - b) * hi;
        d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  let heroVisible = true;
  new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; }).observe(canvas);

  function loop() {
    if (heroVisible && !document.hidden) {
      t++;
      if (!reduceMotion && Math.random() < 0.04) drop(Math.random() * W, Math.random() * H, 3, 80);
      stepWater();
      renderWater();
    }
    requestAnimationFrame(loop);
  }

  function toSim(e) {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  }
  let lastMove = 0;
  const hero = $(".hero");
  hero.addEventListener("pointermove", e => {
    const now = performance.now();
    if (now - lastMove < 16) return;
    lastMove = now;
    const [x, y] = toSim(e);
    drop(x, y, 3, 40);
  });
  hero.addEventListener("pointerdown", e => {
    const [x, y] = toSim(e);
    drop(x, y, 7, 260);
  });

  resizeWater();
  window.addEventListener("resize", () => { clearTimeout(resizeWater._t); resizeWater._t = setTimeout(resizeWater, 150); });
  if (reduceMotion) renderWater(); else loop();

  /* ---------- Bubbles ---------- */
  const bubbleBox = $("#bubbles");
  function makeBubble() {
    if (document.hidden || !heroVisible) return;
    const b = document.createElement("span");
    const size = 6 + Math.random() * 26;
    b.className = "bubble";
    b.style.width = b.style.height = size + "px";
    b.style.left = Math.random() * 100 + "%";
    b.style.setProperty("--sway", (Math.random() * 60 - 30) + "px");
    b.style.animationDuration = (6 + Math.random() * 8) + "s";
    b.addEventListener("animationend", () => b.remove());
    bubbleBox.appendChild(b);
  }
  if (!reduceMotion) setInterval(makeBubble, 380);

  /* ---------- Click splash droplets (outside the hero) ---------- */
  if (!reduceMotion) {
    document.addEventListener("pointerdown", e => {
      if (e.target.closest(".hero, input, textarea, label, .lab")) return;
      const s = document.createElement("div");
      s.className = "splash";
      s.style.left = e.clientX + "px";
      s.style.top = e.clientY + "px";
      for (let i = 0; i < 9; i++) {
        const dot = document.createElement("i");
        const a = (Math.PI * 2 * i) / 9 + Math.random() * 0.4;
        const dist = 30 + Math.random() * 30;
        dot.style.setProperty("--x", Math.cos(a) * dist + "px");
        dot.style.setProperty("--y", Math.sin(a) * dist - 10 + "px");
        s.appendChild(dot);
      }
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 800);
    });
  }

  /* ---------- Button ripple + magnetic hover ---------- */
  $$(".btn").forEach(btn => {
    btn.addEventListener("pointerdown", e => {
      const r = btn.getBoundingClientRect();
      const size = Math.max(r.width, r.height);
      const rip = document.createElement("span");
      rip.className = "ripple";
      rip.style.width = rip.style.height = size + "px";
      rip.style.left = e.clientX - r.left - size / 2 + "px";
      rip.style.top = e.clientY - r.top - size / 2 + "px";
      btn.appendChild(rip);
      setTimeout(() => rip.remove(), 650);
    });
  });
  if (!reduceMotion && window.matchMedia("(hover: hover)").matches) {
    $$(".magnetic").forEach(el => {
      el.addEventListener("pointermove", e => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.25;
        const y = (e.clientY - r.top - r.height / 2) * 0.35;
        el.style.transform = `translate(${x}px, ${y - 3}px)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });
  }

  /* ---------- Service cards: tap to flip on touch ---------- */
  $$(".card").forEach(card => {
    let touch = false;
    card.addEventListener("pointerdown", e => { touch = e.pointerType !== "mouse"; });
    card.addEventListener("click", () => { if (touch || !window.matchMedia("(hover: hover)").matches) card.classList.toggle("is-flipped"); });
    card.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); card.classList.toggle("is-flipped"); } });
  });

  /* ---------- Scroll reveal ---------- */
  const revealer = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("is-visible"); revealer.unobserve(e.target); }
    });
  }, { threshold: 0.15 });
  $$(".reveal").forEach(el => revealer.observe(el));

  /* ---------- Count-up stats ---------- */
  const counter = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      counter.unobserve(e.target);
      const el = e.target;
      const to = parseFloat(el.dataset.count);
      const from = parseFloat(el.dataset.from || 0);
      const decimals = (el.dataset.count.split(".")[1] || "").length;
      const suffix = el.dataset.suffix || "";
      const dur = reduceMotion ? 1 : 1600;
      const start = performance.now();
      const tick = now => {
        const p = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = (from + (to - from) * eased).toFixed(decimals) + suffix;
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }, { threshold: 0.6 });
  $$("[data-count]").forEach(el => counter.observe(el));

  /* ---------- Pool Lab ---------- */
  const ph = $("#ph"), cl = $("#cl"), wk = $("#wk");
  const water = $("#labWater"), algaeBox = $("#labAlgae");
  const status = $("#labStatus"), face = $("#labFace"), title = $("#labTitle"), msg = $("#labMsg");

  // Scatter algae blobs + leaves once; their opacity is driven by the sliders
  const algae = [], leaves = [];
  for (let i = 0; i < 14; i++) {
    const a = document.createElement("span");
    a.className = "algae";
    const s = 30 + Math.random() * 70;
    Object.assign(a.style, { width: s + "px", height: s + "px", left: Math.random() * 90 + "%", top: Math.random() * 85 + "%", opacity: 0 });
    algaeBox.appendChild(a); algae.push(a);
  }
  for (let i = 0; i < 10; i++) {
    const l = document.createElement("span");
    l.className = "leaf";
    Object.assign(l.style, { left: Math.random() * 92 + "%", top: Math.random() * 88 + "%", opacity: 0, animationDelay: -Math.random() * 6 + "s", rotate: Math.random() * 360 + "deg" });
    algaeBox.appendChild(l); leaves.push(l);
  }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let lastMood = "";

  function setFill(input) {
    const p = ((input.value - input.min) / (input.max - input.min)) * 100;
    input.style.setProperty("--fill", p + "%");
  }

  function updateLab() {
    const P = parseFloat(ph.value), C = parseFloat(cl.value), K = parseInt(wk.value, 10);
    $("#phOut").textContent = P.toFixed(1);
    $("#clOut").textContent = C.toFixed(1) + " ppm";
    $("#wkOut").textContent = K === 0 ? "0" : K === 1 ? "1 week" : K + " weeks";
    [ph, cl, wk].forEach(setFill);

    // Algae grows with low chlorine + neglect
    const green = clamp((1 - C) / 1 * 0.7 + K / 6 * 0.6 - (C > 2 ? 0.3 : 0), 0, 1);
    // Cloudiness from high pH and neglect
    const cloudy = clamp((P - 7.8) / 0.6 + K / 10 + green * 0.4, 0, 1);

    water.style.setProperty("--hue", 198 - green * 110);
    water.style.setProperty("--sat", (85 - green * 30) + "%");
    water.style.setProperty("--light", (55 - green * 15) + "%");
    water.style.setProperty("--murk", cloudy.toFixed(2));
    algae.forEach((a, i) => { a.style.opacity = clamp(green * 1.4 - i / algae.length * 0.6, 0, 1); });
    leaves.forEach((l, i) => { l.style.opacity = K > i * 0.6 ? 1 : 0; });

    let mood, head, text, cls = "";
    if (green > 0.55) { mood = "🤢"; head = "Swamp alert!"; text = "That's an algae party. Time for a Green-to-Clean."; cls = "bad"; }
    else if (C > 4.5) { mood = "😵"; head = "Too much chlorine!"; text = "Itchy skin and a strong smell. Ease off the shock."; cls = "bad"; }
    else if (P < 7.0) { mood = "😖"; head = "Too acidic"; text = "Stinging eyes and corroded equipment. pH needs a boost."; cls = "warn"; }
    else if (P > 7.8) { mood = "😕"; head = "pH too high"; text = "Cloudy water and scale build-up. Chlorine stops working well."; cls = "warn"; }
    else if (C < 1) { mood = "😬"; head = "Low chlorine"; text = "Algae is about to move in. Top it off soon."; cls = "warn"; }
    else if (K >= 2) { mood = "🙄"; head = "Needs a scrub"; text = "Chemistry's okay, but the leaves and grime are piling up."; cls = "warn"; }
    else { mood = "😊"; head = "Perfect!"; text = "Clear, comfy and ready to swim."; }

    status.className = "lab__status " + cls;
    title.textContent = head; msg.textContent = text;
    if (mood !== lastMood) {
      face.textContent = mood;
      face.classList.remove("pop"); void face.offsetWidth; face.classList.add("pop");
      lastMood = mood;
    }
  }
  [ph, cl, wk].forEach(i => i.addEventListener("input", updateLab));

  // "Send in the Huskies" — animate sliders back to ideal
  $("#labFix").addEventListener("click", () => {
    const targets = [[ph, 7.4], [cl, 2], [wk, 0]];
    const starts = targets.map(([el]) => parseFloat(el.value));
    const dur = reduceMotion ? 1 : 1200;
    const t0 = performance.now();
    const anim = now => {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      targets.forEach(([el, to], i) => { el.value = starts[i] + (to - starts[i]) * e; });
      updateLab();
      if (p < 1) requestAnimationFrame(anim);
    };
    requestAnimationFrame(anim);
  });
  updateLab();

  /* ---------- Quote form ---------- */
  // NOTE: this form doesn't send anywhere yet. Hook it up to a service like
  // Formspree / Netlify Forms / Basin, then replace the fake delay below with a fetch().
  const form = $("#quoteForm");
  form.addEventListener("submit", async e => {
    e.preventDefault();
    let ok = true;
    $$("input[required]", form).forEach(input => {
      const field = input.closest(".field");
      const valid = input.type === "email" ? /\S+@\S+\.\S+/.test(input.value) : input.value.trim() !== "";
      field.classList.toggle("invalid", !valid);
      if (!valid) ok = false;
    });
    if (!ok) return;
    const btn = $("#submitBtn .btn__label");
    btn.textContent = "Fetching… 🐕";
    await new Promise(r => setTimeout(r, 900));
    $("#formSuccess").hidden = false;
  });
  $$(".field input", form).forEach(i => i.addEventListener("input", () => i.closest(".field").classList.remove("invalid")));

  $("#year").textContent = new Date().getFullYear();
})();
