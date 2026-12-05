/* =========================================================
   Husky Pools: the cartoon husky
   Draws an SVG husky head into every element with
   data-husky="grey" or data-husky="brown".
   Moods (class on the <svg>): mood-happy, mood-meh, mood-sick, mood-howl
   ========================================================= */
window.Husky = (() => {
  const COATS = {
    grey:  { fur: "#5a616e", light: "#8a93a3" },  // like the right pup in the logo
    brown: { fur: "#8b5a3c", light: "#b98563" },  // like the left pup in the logo
  };

  function svg(coat = "grey") {
    const c = COATS[coat] || COATS.grey;
    return `
<svg class="husky mood-happy" viewBox="0 0 200 200" aria-hidden="true" focusable="false">
  <g class="ear ear--l">
    <path d="M48 98 L52 22 Q55 12 63 19 L104 64 Z" fill="${c.fur}" />
    <path class="ns" d="M58 82 L60 36 L88 64 Z" fill="#f4a7ad" />
  </g>
  <g class="ear ear--r">
    <path d="M152 98 L148 22 Q145 12 137 19 L96 64 Z" fill="${c.fur}" />
    <path class="ns" d="M142 82 L140 36 L112 64 Z" fill="#f4a7ad" />
  </g>
  <path class="head" d="M100 46 C146 46 176 80 174 120 C172 158 140 182 100 182 C60 182 28 158 26 120 C24 80 54 46 100 46 Z" fill="${c.fur}" />
  <path class="ns cheek-fur" d="M100 48 C96 60 96 70 100 80 C104 70 104 60 100 48 Z" fill="${c.light}" />
  <path class="ns mask" d="M100 78 C90 78 90 100 74 102 C54 104 41 118 43 136 C47 164 76 179 100 179 C124 179 153 164 157 136 C159 118 146 104 126 102 C110 100 110 78 100 78 Z" fill="#fffaf2" />
  <ellipse class="ns mask" cx="73" cy="86" rx="10" ry="6.5" fill="#fffaf2" />
  <ellipse class="ns mask" cx="127" cy="86" rx="10" ry="6.5" fill="#fffaf2" />

  <g class="brows">
    <path d="M62 97 L86 88" fill="none" />
    <path d="M138 97 L114 88" fill="none" />
  </g>

  <g class="eyes">
    <circle cx="76" cy="114" r="13.5" fill="#7a4523" />
    <circle cx="124" cy="114" r="13.5" fill="#7a4523" />
    <g class="pupils">
      <circle class="ns" cx="76" cy="115" r="7.5" fill="#1d120b" />
      <circle class="ns" cx="124" cy="115" r="7.5" fill="#1d120b" />
      <circle class="ns" cx="80" cy="109" r="3.8" fill="#fff" />
      <circle class="ns" cx="128" cy="109" r="3.8" fill="#fff" />
    </g>
  </g>
  <g class="eyes-closed">
    <path d="M63 116 Q76 104 89 116" fill="none" />
    <path d="M111 116 Q124 104 137 116" fill="none" />
  </g>

  <ellipse class="ns blush" cx="52" cy="140" rx="10" ry="6" fill="#ff8fa3" />
  <ellipse class="ns blush" cx="148" cy="140" rx="10" ry="6" fill="#ff8fa3" />

  <path class="nose" d="M87 136 Q100 129 113 136 Q113 146 100 150 Q87 146 87 136 Z" fill="#1d120b" />
  <circle class="ns" cx="95" cy="135" r="2.5" fill="#fff" opacity=".7" />

  <g class="m-happy">
    <path d="M93 167 Q93 182 100 182 Q107 182 107 167 Z" fill="#f27a8a" />
    <path d="M100 150 L100 157 M84 155 Q92 166 100 157 Q108 166 116 155" fill="none" />
  </g>
  <g class="m-meh">
    <path d="M100 150 L100 157" fill="none" />
    <path d="M86 163 Q93 157 100 163 Q107 169 114 163" fill="none" />
  </g>
  <g class="m-sick">
    <ellipse cx="100" cy="164" rx="7" ry="9" fill="#3a1410" />
  </g>
</svg>`;
  }

  function mount(root = document) {
    root.querySelectorAll("[data-husky]").forEach(el => {
      if (!el.querySelector("svg.husky")) el.insertAdjacentHTML("beforeend", svg(el.dataset.husky));
    });
  }

  function setMood(el, mood) {
    const s = el.matches("svg.husky") ? el : el.querySelector("svg.husky");
    if (!s) return;
    s.classList.remove("mood-happy", "mood-meh", "mood-sick", "mood-howl");
    s.classList.add("mood-" + mood);
  }

  /* ---- A synthesized husky howl (Web Audio, no sound files needed) ---- */
  let audioCtx;
  function howl() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const ctx = audioCtx, t = ctx.currentTime, dur = 1.9;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const vib = ctx.createOscillator();
      const vibGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = "triangle"; osc2.type = "sine";
      // "A-woo-OOOO-ooo": rise, hold, fall
      [osc, osc2].forEach((o, i) => {
        const m = i ? 2 : 1;
        o.frequency.setValueAtTime(330 * m, t);
        o.frequency.exponentialRampToValueAtTime(420 * m, t + 0.18);
        o.frequency.exponentialRampToValueAtTime(640 * m, t + 0.7);
        o.frequency.linearRampToValueAtTime(600 * m, t + 1.3);
        o.frequency.exponentialRampToValueAtTime(380 * m, t + dur);
      });
      vib.frequency.value = 5.5; vibGain.gain.value = 9;
      vib.connect(vibGain); vibGain.connect(osc.frequency); vibGain.connect(osc2.frequency);

      filter.type = "lowpass"; filter.frequency.value = 1400; filter.Q.value = 3;
      const g2 = ctx.createGain(); g2.gain.value = 0.25;
      osc.connect(filter); osc2.connect(g2); g2.connect(filter);
      filter.connect(gain); gain.connect(ctx.destination);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.15);
      gain.gain.setValueAtTime(0.16, t + 1.2);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      [osc, osc2, vib].forEach(o => { o.start(t); o.stop(t + dur + 0.05); });
    } catch (e) { /* audio not available; the visual howl still plays */ }
  }

  /* Show a speech bubble (.say inside el) for a moment */
  function say(el, text, ms = 1800) {
    const b = el.querySelector(".say");
    if (!b) return;
    b.textContent = text;
    b.classList.remove("is-on"); void b.offsetWidth; b.classList.add("is-on");
    clearTimeout(b._t);
    b._t = setTimeout(() => b.classList.remove("is-on"), ms);
  }

  return { svg, mount, setMood, howl, say };
})();
