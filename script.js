/* =========================================================
   Husky Pools — interactions
   ========================================================= */
(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Draw all the cartoon huskies (see husky.js)
  Husky.mount();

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
  const SCALE = 4;                 // simulate at 1/4 resolution, CSS scales it up smoothly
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
      baseR[y] = 76 + (10 - 76) * k;
      baseG[y] = 198 + (99 - 198) * k;
      baseB[y] = 255 + (176 - 255) * k;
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

  function renderWater() {
    const d = img.data;
    const tt = t * 0.02;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const sx = x > 0 && x < W - 1 ? cur[i - 1] - cur[i + 1] : 0;
        const sy = y > 0 && y < H - 1 ? cur[i - W] - cur[i + W] : 0;
        // Soft animated caustic shimmer
        const c = Math.sin(x * 0.11 + tt) + Math.sin(y * 0.13 - tt * 1.3) + Math.sin((x + y) * 0.07 + tt * 0.7);
        const caustic = c > 1.6 ? (c - 1.6) * 40 : 0;
        const light = (sx + sy) * 1.6 + caustic;
        const o = i * 4;
        d[o]     = baseR[y] + light;
        d[o + 1] = baseG[y] + light;
        d[o + 2] = baseB[y] + light * 0.6;
        d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  let heroVisible = true;
  new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; }).observe(canvas);

  function loop(now) {
    if (heroVisible && !document.hidden) {
      t++;
      if (!reduceMotion && Math.random() < 0.04) drop(Math.random() * W, Math.random() * H, 3, 80);
      updateSwimmer(now || 0);
      stepWater();
      renderWater();
    }
    requestAnimationFrame(loop);
  }

  /* ---------- Swimming husky in the hero ---------- */
  const swimmer = $("#swimmer");
  const sw = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, chaseUntil: 0, nextWander: 0 };
  function placeSwimmer() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    sw.x = sw.tx = w * (w < 900 ? 0.5 : 0.3);
    sw.y = sw.ty = h * 0.8;
    drawSwimmer();
  }
  function drawSwimmer() {
    swimmer.style.transform = `translate(${sw.x}px, ${sw.y}px) translate(-50%, -60%) rotate(${clamp(sw.vx * 5, -18, 18)}deg)`;
  }
  function setSwimTarget(e) {
    const r = canvas.getBoundingClientRect();
    sw.tx = e.clientX - r.left;
    sw.ty = clamp(e.clientY - r.top, 110, r.height - 70);
    sw.chaseUntil = performance.now() + 2500;
  }
  function updateSwimmer(now) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    // Wander around on its own when nobody's playing
    if (now > sw.chaseUntil && now > sw.nextWander) {
      sw.tx = w * (0.08 + Math.random() * 0.84);
      sw.ty = h * (0.55 + Math.random() * 0.32);
      sw.nextWander = now + 3500 + Math.random() * 3500;
    }
    const chasing = now < sw.chaseUntil;
    const accel = chasing ? 0.0018 : 0.0006;
    sw.vx = (sw.vx + (sw.tx - sw.x) * accel) * 0.94;
    sw.vy = (sw.vy + (sw.ty - sw.y) * accel) * 0.94;
    const speed = Math.hypot(sw.vx, sw.vy);
    const max = chasing ? 5 : 2.2;
    if (speed > max) { sw.vx *= max / speed; sw.vy *= max / speed; }
    sw.x += sw.vx; sw.y += sw.vy;
    drawSwimmer();
    swimmer.classList.toggle("is-paddling", speed > 0.35);
    // Leave a wake in the water simulation
    if (t % 5 === 0) drop((sw.x / w) * W, ((sw.y + 30) / h) * H, 3, 14 + speed * 10);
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
    setSwimTarget(e);
  });
  hero.addEventListener("pointerdown", e => {
    const [x, y] = toSim(e);
    drop(x, y, 7, 260);
    setSwimTarget(e);
  });

  resizeWater();
  placeSwimmer();
  window.addEventListener("resize", () => {
    clearTimeout(resizeWater._t);
    resizeWater._t = setTimeout(() => { resizeWater(); placeSwimmer(); }, 150);
  });
  if (reduceMotion) renderWater(); else requestAnimationFrame(loop);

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
  const labPup = $("#labPup");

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

    let head, text, cls = "";
    if (green > 0.55) { head = "Swamp alert!"; text = "That's an algae party. Time for a Green to Clean."; cls = "bad"; }
    else if (C > 4.5) { head = "Too much chlorine!"; text = "Itchy skin and a strong smell. Ease off the shock."; cls = "bad"; }
    else if (P < 7.0) { head = "Too acidic"; text = "Stinging eyes and corroded equipment. pH needs a boost."; cls = "warn"; }
    else if (P > 7.8) { head = "pH too high"; text = "Cloudy water and scale build-up. Chlorine stops working well."; cls = "warn"; }
    else if (C < 1) { head = "Low chlorine"; text = "Algae is about to move in. Top it off soon."; cls = "warn"; }
    else if (K >= 2) { head = "Needs a scrub"; text = "Chemistry's okay, but the leaves and grime are piling up."; cls = "warn"; }
    else { head = "Perfect!"; text = "Clear, comfy and ready to swim."; }

    // The lab pup's face shows how it feels about the water
    const mood = cls === "bad" ? "sick" : cls === "warn" ? "meh" : "happy";
    status.className = "lab__status " + cls;
    title.textContent = head; msg.textContent = text;
    if (mood !== lastMood) {
      Husky.setMood(face, mood);
      Husky.setMood(labPup, mood);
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
      else { labPup.classList.remove("is-cheering"); void labPup.offsetWidth; labPup.classList.add("is-cheering"); }
    };
    requestAnimationFrame(anim);
  });
  updateLab();

  /* ---------- Howling: the big pup + the hero logo ---------- */
  const bigPup = $("#bigPup");
  bigPup.addEventListener("click", () => {
    if (bigPup.classList.contains("is-howling")) return;
    bigPup.classList.add("is-howling");
    Husky.setMood(bigPup, "howl");
    Husky.say(bigPup, "AWOOOOO!", 1900);
    Husky.howl();
    setTimeout(() => { bigPup.classList.remove("is-howling"); Husky.setMood(bigPup, "happy"); }, 1900);
  });
  const heroLogo = $("#heroLogo");
  const woofs = ["Woof!", "AWOO!", "Arf arf!", "Splash time!", "Wanna swim?"];
  let woofI = 0;
  heroLogo.querySelector("img").addEventListener("click", () => {
    Husky.say(heroLogo, woofs[woofI++ % woofs.length]);
    if (woofI % woofs.length === 2) Husky.howl();
  });

  /* ---------- Husky eyes follow your cursor ---------- */
  const eyeSets = $$("svg.husky .pupils");
  let lookX = innerWidth / 2, lookY = innerHeight / 2, lookQueued = false;
  function updateEyes() {
    lookQueued = false;
    eyeSets.forEach(p => {
      const r = p.ownerSVGElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const cx = r.left + r.width / 2, cy = r.top + r.height * 0.57;
      const dx = lookX - cx, dy = lookY - cy;
      const d = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, d / 300) * 5;
      p.setAttribute("transform", `translate(${(dx / d) * reach} ${(dy / d) * reach})`);
    });
  }
  if (!reduceMotion) {
    window.addEventListener("pointermove", e => {
      lookX = e.clientX; lookY = e.clientY;
      if (!lookQueued) { lookQueued = true; requestAnimationFrame(updateEyes); }
    }, { passive: true });
  }

  /* ---------- Helper husky peeking from the corner ---------- */
  const helper = $("#helper");
  let contactInView = false, helperGreeted = false;
  new IntersectionObserver(([e]) => { contactInView = e.isIntersecting; updateHelper(); }, { threshold: 0.15 }).observe($("#contact"));
  function updateHelper() {
    const on = window.scrollY > window.innerHeight * 0.7 && !contactInView;
    helper.classList.toggle("is-on", on);
    if (on && !helperGreeted) {
      helperGreeted = true;
      setTimeout(() => { helper.classList.add("is-talking"); setTimeout(() => helper.classList.remove("is-talking"), 3500); }, 700);
    }
  }
  window.addEventListener("scroll", updateHelper, { passive: true });

  /* ---------- Scroll progress paw bar ---------- */
  const progress = $("#progress");
  const updateProgress = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.width = (max > 0 ? (scrollY / max) * 100 : 0) + "%";
  };
  window.addEventListener("scroll", updateProgress, { passive: true });
  updateProgress();

  /* ---------- Paw-print trail behind the mouse ---------- */
  const NS = "http://www.w3.org/2000/svg";
  function pawEl(cls) {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("class", cls);
    s.setAttribute("aria-hidden", "true");
    const u = document.createElementNS(NS, "use");
    u.setAttribute("href", "#paw");
    s.appendChild(u);
    return s;
  }
  if (!reduceMotion && matchMedia("(hover: hover)").matches) {
    let px = null, py = null, side = 1;
    window.addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse") return;
      if (e.target.closest(".hero, input, textarea, .lab__controls")) { px = null; return; }
      if (px === null) { px = e.clientX; py = e.clientY; return; }
      const dx = e.clientX - px, dy = e.clientY - py, d = Math.hypot(dx, dy);
      if (d < 46) return;
      const ang = Math.atan2(dy, dx) * 180 / Math.PI + 90;
      side *= -1;
      const paw = pawEl("trail-paw");
      paw.style.left = e.clientX + (-dy / d) * 9 * side + "px";
      paw.style.top = e.clientY + (dx / d) * 9 * side + "px";
      paw.style.transform = `translate(-50%, -50%) rotate(${ang}deg)`;
      document.body.appendChild(paw);
      setTimeout(() => paw.remove(), 1400);
      px = e.clientX; py = e.clientY;
    }, { passive: true });
  }

  /* ---------- Paw prints walking across the "Why Huskies" section ---------- */
  const walk = $(".paw-walk");
  for (let i = 0; i < 18; i++) {
    const p = pawEl("");
    const x = 3 + i * 5.5;
    p.style.left = x + "%";
    p.style.top = `calc(${12 + Math.sin(i / 2.5) * 4}% + ${i % 2 ? 14 : -14}px)`;
    p.style.transform = "rotate(90deg)";
    p.style.animationDelay = i * 0.28 + "s";
    walk.appendChild(p);
  }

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
