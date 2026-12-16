/* Діагностика пульта · LetMe/teens · урок 8 «Мій план спокою» */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const SVGNS = 'http://www.w3.org/2000/svg';
  const STORE = 'diagnostyka-l8-done';

  const stage = $('#stage');
  const els = {
    start: $('#screen-start'), diag: $('#screen-diag'), cases: $('#cases'), sheet: $('#sheet'),
    ccNum: $('#cc-num'), ccEmoji: $('#cc-emoji'), ccTitle: $('#cc-title'), ccText: $('#cc-text'), card: $('#case-card'),
    qblock: $('#qblock'), question: $('#question'), qnum: $('#qnum'), qtext: $('#qtext'), chips: $('#chips'), think: $('#think'),
    doneBlock: $('#done-block'), blueprint: $('#blueprint'), banner: $('#banner'), confetti: $('#confetti'),
    antLed: $('#ant-led'), body: $('#body'), scan: $('#scan'),
    dispT: $('#disp-t'), dispOk: $('#disp-ok'), dispSub: $('#disp-sub'), sensT: $('#sens-t'),
    btnT: [$('#btn-t-0'), $('#btn-t-1'), $('#btn-t-2')],
    parts: [$('#part-0'), $('#part-1'), $('#part-2')],
    slots: [$('#slot-0'), $('#slot-1'), $('#slot-2')],
    callouts: [$('#co-0'), $('#co-1'), $('#co-2')],
    sparks: $('#sparks'), panel: $('#panel'),
    bExamples: $('#b-examples'), bInstall: $('#b-install'), bBack: $('#b-back'), bHome: $('#b-home'),
    bSound: $('#b-sound'), bFull: $('#b-full'),
  };

  const state = {
    data: null, screen: 'start', caseIdx: 0, n: 0,
    examples: false, busy: false, powered: false,
    done: new Set(), timers: [], justDone: null, token: 0,
  };

  /* ---------- масштаб сцени 1920×1080 ---------- */
  function fit() {
    const w = window.innerWidth, h = window.innerHeight;
    const s = Math.min(w / 1920, h / 1080);
    stage.style.transform = `translate(${(w - 1920 * s) / 2}px, ${(h - 1080 * s) / 2}px) scale(${s})`;
  }
  window.addEventListener('resize', fit);
  fit();

  /* ---------- утиліти ---------- */
  const later = (fn, ms) => { const t = setTimeout(fn, ms); state.timers.push(t); return t; };
  const clearTimers = () => { state.timers.forEach(clearTimeout); state.timers = []; };
  const wait = ms => new Promise(r => later(r, ms));

  // будь-яка зміна тексту — fade + підйом на 12px
  function appear(el, delay = 0, dur = 520) {
    return el.animate(
      [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'translateY(0)' }],
      { duration: dur, delay, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' }
    );
  }
  function fadeTo(el, opacity, dur = 450, delay = 0) {
    const a = el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity }],
      { duration: dur, delay, easing: 'ease', fill: 'forwards' });
    return a;
  }
  function setSvgText(el, text, maxW, size) {
    el.textContent = text;
    el.style.fontSize = size + 'px';
    try {
      const w = el.getComputedTextLength();
      if (w > maxW) el.style.fontSize = Math.floor(size * maxW / w) + 'px';
    } catch (e) { /* not rendered yet */ }
  }
  const svg = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };

  /* ---------- звук (WebAudio), за замовчуванням вимкнено ---------- */
  const sound = {
    on: false, ctx: null, master: null,
    init() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    },
    toggle() {
      this.on = !this.on;
      if (this.on) { this.init(); if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
      els.bSound.textContent = this.on ? '🔊' : '🔇';
      if (this.on) this.click(0.6);
    },
    env(g, t, a, peak, d) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    },
    click(vol = 1) {
      if (!this.on || !this.ctx) return;
      const c = this.ctx, t = c.currentTime;
      // шум-«клац»
      const len = Math.floor(c.sampleRate * 0.04);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      const src = c.createBufferSource(); src.buffer = buf;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 1.2;
      const g = c.createGain(); g.gain.value = 0.5 * vol;
      src.connect(bp).connect(g).connect(this.master); src.start(t);
      // м'який «тук»
      const o = c.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.09);
      const g2 = c.createGain(); this.env(g2, t, 0.004, 0.35 * vol, 0.12);
      o.connect(g2).connect(this.master); o.start(t); o.stop(t + 0.2);
    },
    hum() {
      if (!this.on || !this.ctx) return;
      const c = this.ctx, t = c.currentTime, dur = 2.4;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(250, t);
      lp.frequency.linearRampToValueAtTime(700, t + 1.2);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.5);
      g.gain.setValueAtTime(0.12, t + dur - 0.8);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      lp.connect(g).connect(this.master);
      [[55, 'sawtooth'], [110, 'triangle'], [165, 'sine']].forEach(([f, type]) => {
        const o = c.createOscillator(); o.type = type;
        o.frequency.setValueAtTime(f * 0.8, t); o.frequency.exponentialRampToValueAtTime(f, t + 1.0);
        o.connect(lp); o.start(t); o.stop(t + dur + 0.05);
      });
    },
    chord() {
      if (!this.on || !this.ctx) return;
      const c = this.ctx, t = c.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const o = c.createOscillator(); o.type = i === 3 ? 'sine' : 'triangle';
        o.frequency.value = f;
        const g = c.createGain(); const st = t + i * 0.09;
        g.gain.setValueAtTime(0.0001, st);
        g.gain.exponentialRampToValueAtTime(0.09, st + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, st + 1.6);
        o.connect(g).connect(this.master); o.start(st); o.stop(st + 1.7);
      });
    },
  };

  /* ---------- localStorage ---------- */
  function loadDone() {
    try { (JSON.parse(localStorage.getItem(STORE)) || []).forEach(id => state.done.add(id)); } catch (e) { }
  }
  function saveDone() {
    try { localStorage.setItem(STORE, JSON.stringify([...state.done])); } catch (e) { }
  }

  /* ---------- стартовий екран ---------- */
  function buildCases() {
    els.cases.innerHTML = '';
    state.data.cases.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'case' + (state.done.has(c.id) ? ' done' : '');
      b.innerHTML = `
        <div class="case-num">СПРАВА №${c.id}</div>
        <div class="case-emoji">${c.emoji}</div>
        <div class="case-title"></div>
        <div class="case-key">[${i + 1}]</div>
        <div class="stamp">✓ ПЕРЕВІРЕНО</div>`;
      b.querySelector('.case-title').textContent = c.title;
      b.addEventListener('click', () => openCase(i));
      els.cases.appendChild(b);
    });
  }
  function refreshStamps() {
    $$('.case', els.cases).forEach((b, i) => {
      const id = state.data.cases[i].id;
      b.classList.toggle('done', state.done.has(id));
      b.classList.toggle('stamp-new', state.justDone === id);
    });
    state.justDone = null;
  }

  function showScreen(name) {
    state.screen = name;
    els.start.classList.toggle('active', name === 'start');
    els.diag.classList.toggle('active', name === 'diag');
    stage.classList.toggle('diag', name === 'diag');
    updateSheet();
    updateButtons();
  }

  function updateSheet() {
    const t = state.screen === 'start' ? 'АРК. 1 / 3' : `АРК. ${Math.min(state.n + 1, 3)} / 3`;
    if (els.sheet.textContent !== t) { els.sheet.textContent = t; appear(els.sheet); }
  }

  /* ---------- відкрити справу ---------- */
  async function openCase(i) {
    if (!state.data || !state.data.cases[i]) return;
    if (state.screen === 'diag' && state.n > 0) {
      await resetParts(true);
    } else {
      resetParts(false);
    }
    clearTimers();
    state.caseIdx = i;
    const c = state.data.cases[i];
    els.ccNum.textContent = `СПРАВА №${c.id} · ${c.emoji}`;
    els.ccEmoji.textContent = c.emoji;
    els.ccTitle.textContent = `«${c.title}»`;
    els.ccText.textContent = c.text;

    const wasStart = state.screen !== 'diag';
    showScreen('diag');
    // наповнюємо модулі (поки сховані)
    fillModules(c);
    if (wasStart) {
      els.blueprint.classList.remove('draw');
      void els.blueprint.getBoundingClientRect();
      els.blueprint.classList.add('draw');
    }
    appear(els.card, 100);
    renderQuestion(true);
  }

  function fillModules(c) {
    // тимчасово показуємо для вимірювання ширини тексту
    els.parts.forEach(p => { p.style.visibility = 'visible'; p.style.opacity = '0'; });
    setSvgText(els.dispT, c.display.screen, 400, 38);
    setSvgText(els.dispSub, c.display.screen, 400, 30);
    setSvgText(els.sensT, c.sensors.label, 420, 28);
    c.buttons.labels.forEach((l, k) => setSvgText(els.btnT[k], l, 128, 28));
    els.parts.forEach(p => { p.style.visibility = ''; p.style.opacity = ''; });
  }

  /* ---------- питання ---------- */
  function renderQuestion(animate) {
    const finished = state.n >= 3;
    els.diag.classList.toggle('finished', finished && state.powered);
    $$('.step').forEach((s, k) => {
      s.classList.toggle('ok', k < state.n);
      s.classList.toggle('cur', k === state.n);
    });
    els.slots.forEach((s, k) => s.classList.toggle('cur', k === state.n));
    els.callouts.forEach((co, k) => co.classList.toggle('cur', k === state.n));
    updateSheet();
    if (finished) { updateButtons(); return; }
    const q = state.data.questions[state.n];
    state.examples = false;
    els.qblock.classList.remove('examples');
    els.chips.innerHTML = '';
    els.qnum.textContent = String(state.n + 1);
    els.qtext.textContent = q.text;
    if (animate) { appear(els.question, 60); appear(els.think, 260); }
    updateButtons();
  }

  function currentExamples() {
    const c = state.data.cases[state.caseIdx];
    return [c.display, c.sensors, c.buttons][state.n].examples;
  }

  function toggleExamples() {
    if (state.screen !== 'diag' || state.n >= 3 || state.busy) return;
    if (state.examples) {
      state.examples = false;
      els.qblock.classList.remove('examples');
      els.chips.innerHTML = '';
      appear(els.think);
    } else {
      state.examples = true;
      els.qblock.classList.add('examples');
      els.chips.innerHTML = '';
      currentExamples().forEach((t, k) => {
        const d = document.createElement('div');
        d.className = 'chip';
        d.textContent = t;
        els.chips.appendChild(d);
        appear(d, k * 200, 560);
      });
    }
    updateButtons();
  }

  /* ---------- гвинтики ---------- */
  function buildScrews() {
    els.parts.forEach(p => {
      const plate = p.querySelector('.plate');
      const x = +plate.getAttribute('x'), y = +plate.getAttribute('y');
      const w = +plate.getAttribute('width'), h = +plate.getAttribute('height');
      const g = p.querySelector('.screws');
      g.innerHTML = '';
      const inset = 15;
      [[x + inset, y + inset], [x + w - inset, y + inset], [x + inset, y + h - inset], [x + w - inset, y + h - inset]]
        .forEach(([cx, cy]) => {
          const s = svg('g', { class: 'screw' }, g);
          svg('circle', { cx, cy, r: 8 }, s);
          svg('line', { x1: cx - 5, y1: cy - 5, x2: cx + 5, y2: cy + 5 }, s);
        });
    });
  }

  /* ---------- встановлення модуля ---------- */
  const FROM = [
    'translate(320px, -900px) rotate(-22deg)',
    'translate(900px, -160px) rotate(18deg)',
    'translate(700px, 640px) rotate(-16deg)',
  ];

  function plateBox(i) {
    const r = els.parts[i].querySelector('.plate');
    return { x: +r.getAttribute('x'), y: +r.getAttribute('y'), w: +r.getAttribute('width'), h: +r.getAttribute('height') };
  }

  function sparks(i) {
    const b = plateBox(i);
    const pts = [];
    for (let k = 0; k < 6; k++) pts.push([b.x + 30 + Math.random() * (b.w - 60), b.y, 0, -1]);
    for (let k = 0; k < 4; k++) pts.push([b.x + 30 + Math.random() * (b.w - 60), b.y + b.h, 0, 1]);
    pts.push([b.x, b.y + b.h / 2, -1, 0], [b.x + b.w, b.y + b.h / 2, 1, 0]);
    pts.forEach(([x, y, nx, ny]) => {
      const ang = Math.atan2(ny, nx) + (Math.random() - 0.5) * 1.4;
      const dx = Math.cos(ang), dy = Math.sin(ang);
      const l = svg('line', { x1: x, y1: y, x2: x + dx * 14, y2: y + dy * 14, class: 'spark' }, els.sparks);
      const dist = 40 + Math.random() * 50;
      l.animate([
        { transform: 'translate(0,0)', opacity: 1 },
        { transform: `translate(${dx * dist}px, ${dy * dist}px)`, opacity: 0 },
      ], { duration: 620, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'forwards' }).onfinish = () => l.remove();
    });
  }

  function flyIn(i) {
    const p = els.parts[i];
    p.getAnimations().forEach(a => a.cancel());
    p.classList.add('in');
    const anim = p.animate([
      { transform: FROM[i], easing: 'cubic-bezier(.22,.7,.35,1)' },
      { transform: 'translate(0px, 0px) rotate(0deg) scale(1.05)', offset: 0.7, easing: 'ease-in' },
      { transform: 'translate(0px, 8px) rotate(0deg) scale(1.02, .94)', offset: 0.82, easing: 'ease-out' },
      { transform: 'translate(0px, -4px) rotate(0deg) scale(.99, 1.02)', offset: 0.92 },
      { transform: 'translate(0px, 0px) rotate(0deg) scale(1)' },
    ], { duration: 1250 });
    // «клац» на стику
    later(() => { sound.click(); sparks(i); }, 900);
    // гвинтики закручуються
    $$('.screw', p).forEach((s, k) => {
      s.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(180deg)' }],
        { duration: 420, delay: 1000 + k * 110, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'both' });
    });
    return anim.finished.catch(() => { });
  }

  function flyOut(i, delay = 0) {
    const p = els.parts[i];
    if (!p.classList.contains('in')) return Promise.resolve();
    p.getAnimations().forEach(a => a.cancel());
    $$('.screw', p).forEach(s => s.getAnimations().forEach(a => a.cancel()));
    const a = p.animate([
      { transform: 'translate(0px,0px) rotate(0deg)' },
      { transform: 'translate(0px,-14px) rotate(0deg)', offset: 0.2 },
      { transform: FROM[i] },
    ], { duration: 800, delay, easing: 'cubic-bezier(.55,0,.75,.45)', fill: 'forwards' });
    return a.finished.then(() => { p.classList.remove('in'); a.cancel(); }).catch(() => { });
  }

  function markCallout(i, ok) {
    els.callouts[i].classList.toggle('ok', ok);
  }

  async function install() {
    if (state.screen !== 'diag' || state.busy || state.n >= 3) return;
    state.busy = true;
    const i = state.n, tok = state.token;
    state.examples = false;
    els.slots[i].classList.remove('cur');
    els.callouts[i].classList.remove('cur');
    updateButtons();
    await flyIn(i);
    if (tok !== state.token) return;
    markCallout(i, true);
    state.n = i + 1;
    if (state.n < 3) {
      state.busy = false;
      renderQuestion(true);
    } else {
      renderQuestion(false);
      els.qblock.animate([{ opacity: 1 }, { opacity: 0.25 }], { duration: 500, fill: 'forwards' });
      powerOn();
    }
  }

  async function back() {
    if (state.screen !== 'diag' || state.busy) return;
    if (state.n === 0) { if (state.examples) toggleExamples(); return; }
    state.busy = true;
    if (state.powered || state.n === 3) powerOff();
    const i = state.n - 1, tok = state.token;
    markCallout(i, false);
    await flyOut(i);
    if (tok !== state.token) return;
    state.n = i;
    state.busy = false;
    els.qblock.getAnimations().forEach(a => a.cancel());
    renderQuestion(true);
  }

  /* ---------- ввімкнення пульта ---------- */
  function powerOn() {
    const leds = $$('.led', els.parts[1]);
    const btns = $$('.pbtn', els.parts[2]);
    const t0 = 250;
    later(() => { els.antLed.classList.add('on'); sound.hum(); }, t0);
    leds.forEach((l, k) => later(() => l.classList.add('on'), t0 + 450 + k * 280));
    btns.forEach((b, k) => later(() => b.classList.add('on'), t0 + 1950 + k * 260));
    // дисплей «завантажується»
    later(() => {
      fadeTo(els.dispT, 0, 300);
      els.scan.style.opacity = 1;
      els.scan.animate([{ transform: 'translateY(105px)' }, { transform: 'translateY(265px)' }],
        { duration: 900, iterations: 2, easing: 'linear' });
    }, t0 + 2800);
    later(() => {
      els.scan.style.opacity = 0;
      fadeTo(els.dispOk, 1, 10); appear(els.dispOk, 0, 600);
      fadeTo(els.dispSub, 1, 10); appear(els.dispSub, 200, 600);
    }, t0 + 4600);
    // корпус світиться, плашка, конфеті
    later(() => {
      els.body.classList.add('on');
      els.banner.classList.add('show');
      sound.chord();
      confetti();
    }, t0 + 5200);
    later(() => {
      state.powered = true;
      state.busy = false;
      const id = state.data.cases[state.caseIdx].id;
      if (!state.done.has(id)) state.justDone = id;
      state.done.add(id); saveDone();
      els.qblock.getAnimations().forEach(a => a.cancel());
      els.diag.classList.add('finished');
      appear(els.doneBlock, 0, 650);
      updateButtons();
    }, t0 + 5900);
  }

  function powerOff() {
    clearTimers();
    state.powered = false;
    els.antLed.classList.remove('on');
    $$('.led, .pbtn').forEach(e => e.classList.remove('on'));
    els.body.classList.remove('on');
    els.banner.classList.remove('show');
    els.scan.getAnimations().forEach(a => a.cancel());
    els.scan.style.opacity = 0;
    [els.dispT, els.dispOk, els.dispSub].forEach(e => e.getAnimations().forEach(a => a.cancel()));
    els.diag.classList.remove('finished');
    els.qblock.getAnimations().forEach(a => a.cancel());
  }

  async function resetParts(animated) {
    state.token++;
    powerOff();
    const n = state.n;
    state.n = 0;
    state.examples = false;
    els.callouts.forEach(c => c.classList.remove('ok'));
    if (animated && n > 0) {
      state.busy = true;
      const ps = [];
      for (let k = n - 1; k >= 0; k--) ps.push(flyOut(k, (n - 1 - k) * 140));
      await Promise.all(ps);
      state.busy = false;
    } else {
      els.parts.forEach(p => { p.getAnimations().forEach(a => a.cancel()); p.classList.remove('in'); });
      state.busy = false;
    }
  }

  async function again() {
    if (state.screen !== 'diag' || (state.busy && !state.powered)) return;
    await resetParts(true);
    renderQuestion(true);
  }

  async function goHome() {
    if (state.screen === 'start') return;
    clearTimers();
    if (state.n > 0) await resetParts(true); else resetParts(false);
    refreshStamps();
    showScreen('start');
    $$('.case', els.cases).forEach((b, k) => appear(b, 120 + k * 90, 600));
  }

  /* ---------- конфеті з деталей ---------- */
  function gearPath(teeth, ro, ri) {
    let d = '';
    const step = Math.PI * 2 / teeth;
    for (let k = 0; k < teeth; k++) {
      const a = k * step;
      const pts = [[ri, a], [ro, a + step * 0.15], [ro, a + step * 0.45], [ri, a + step * 0.6]];
      pts.forEach(([r, t], j) => { d += (k === 0 && j === 0 ? 'M' : 'L') + (r * Math.cos(t)).toFixed(1) + ' ' + (r * Math.sin(t)).toFixed(1); });
    }
    return d + 'Z';
  }
  function starPath(ro, ri) {
    let d = '';
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? ri : ro, t = -Math.PI / 2 + k * Math.PI / 5;
      d += (k ? 'L' : 'M') + (r * Math.cos(t)).toFixed(1) + ' ' + (r * Math.sin(t)).toFixed(1);
    }
    return d + 'Z';
  }
  const COLORS = ['#FFC629', '#2EE6C9', '#7FA6FF', '#F3F4F7', '#F0432E'];
  function piece() {
    const s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('width', 60); s.setAttribute('height', 60); s.setAttribute('viewBox', '-30 -30 60 60');
    const c = COLORS[Math.floor(Math.random() * COLORS.length)];
    const kind = Math.floor(Math.random() * 4);
    if (kind === 0) { // шестерня
      svg('path', { d: gearPath(8, 22, 16), fill: c }, s);
      svg('circle', { r: 7, fill: '#0E1A4A' }, s);
    } else if (kind === 1) { // гвинтик
      svg('circle', { r: 15, fill: c }, s);
      svg('line', { x1: -9, y1: -9, x2: 9, y2: 9, stroke: '#0E1A4A', 'stroke-width': 5, 'stroke-linecap': 'round' }, s);
      svg('line', { x1: 9, y1: -9, x2: -9, y2: 9, stroke: '#0E1A4A', 'stroke-width': 5, 'stroke-linecap': 'round' }, s);
    } else if (kind === 2) { // зірочка
      svg('path', { d: starPath(22, 10), fill: c }, s);
    } else { // гайка
      svg('path', { d: 'M18 0 L9 15.6 L-9 15.6 L-18 0 L-9 -15.6 L9 -15.6 Z', fill: c }, s);
      svg('circle', { r: 7, fill: '#0E1A4A' }, s);
    }
    return s;
  }
  function confetti() {
    const ox = 1400, oy = 620; // центр пульта на сцені
    for (let k = 0; k < 38; k++) {
      const p = piece();
      els.confetti.appendChild(p);
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const sp = 260 + Math.random() * 380;
      const x1 = ox + Math.cos(ang) * sp, y1 = oy + Math.sin(ang) * sp;
      const x2 = x1 + (Math.random() - 0.5) * 260, y2 = 1160;
      const r1 = (Math.random() - 0.5) * 360, r2 = r1 + (Math.random() - 0.5) * 540;
      const sc = 0.6 + Math.random() * 0.7;
      const dur = 3400 + Math.random() * 1400;
      p.animate([
        { transform: `translate(${ox - 30}px, ${oy - 30}px) rotate(0deg) scale(.2)`, opacity: 0, easing: 'cubic-bezier(.15,.75,.35,1)' },
        { transform: `translate(${x1 - 30}px, ${y1 - 30}px) rotate(${r1}deg) scale(${sc})`, opacity: 1, offset: 0.28, easing: 'cubic-bezier(.45,0,.75,.6)' },
        { transform: `translate(${x2 - 30}px, ${y2}px) rotate(${r2}deg) scale(${sc})`, opacity: 0.9 },
      ], { duration: dur, delay: Math.random() * 250, fill: 'backwards' }).onfinish = () => p.remove();
    }
  }

  /* ---------- кнопки панелі ---------- */
  function updateButtons() {
    const d = state.screen === 'diag';
    els.bExamples.disabled = !d || state.n >= 3 || state.busy;
    els.bInstall.disabled = !d || state.n >= 3 || state.busy;
    els.bBack.disabled = !d || state.busy || (state.n === 0 && !state.examples);
    els.bHome.disabled = !d;
  }

  function toggleFull() {
    if (!document.fullscreenElement) {
      (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen || (() => { })).call(document.documentElement);
    } else {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    }
  }

  els.bExamples.addEventListener('click', toggleExamples);
  els.bInstall.addEventListener('click', install);
  els.bBack.addEventListener('click', back);
  els.bHome.addEventListener('click', goHome);
  els.bSound.addEventListener('click', () => sound.toggle());
  els.bFull.addEventListener('click', toggleFull);
  $('#btn-next-case').addEventListener('click', goHome);
  $('#btn-again').addEventListener('click', again);
  $('#btn-reset-lesson').addEventListener('click', () => {
    if (!confirm('Скинути позначки «✓ ПЕРЕВІРЕНО» для всіх справ?')) return;
    state.done.clear(); saveDone(); refreshStamps();
  });
  // щоб пробіл/Enter не «натискали» кнопку, що в фокусі
  document.addEventListener('click', e => { const b = e.target.closest('button'); if (b) b.blur(); });

  /* ---------- клавіші (за фізичною клавішею: працює з UA та EN розкладкою) ---------- */
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const code = e.code, key = (e.key || '').toLowerCase();
    let act = null;
    if (code === 'Space' || key === ' ') act = 'examples';
    else if (code === 'Enter' || code === 'NumpadEnter' || key === 'enter') act = 'install';
    else if (code === 'Backspace' || key === 'backspace') act = 'back';
    else if (code === 'Escape' || key === 'escape') act = 'home';
    else if (code === 'KeyM' || key === 'm' || key === 'ь') act = 'sound';
    else if (code === 'KeyF' || key === 'f' || key === 'а') act = 'full';
    else {
      const m = /^(?:Digit|Numpad)([1-4])$/.exec(code) || /^([1-4])$/.exec(key);
      if (m) act = 'case' + m[1];
    }
    if (!act) return;
    e.preventDefault();
    if (e.repeat) return;
    if (act === 'examples') toggleExamples();
    else if (act === 'install') install();
    else if (act === 'back') back();
    else if (act === 'home') goHome();
    else if (act === 'sound') sound.toggle();
    else if (act === 'full') toggleFull();
    else if (act.startsWith('case')) {
      const i = +act.slice(4) - 1;
      if (!state.busy || state.powered) openCase(i);
    }
  });

  /* ---------- панель ховається через 3 с без руху миші ---------- */
  let idleT = null;
  function wake() {
    els.panel.classList.remove('hidden');
    stage.classList.remove('idle');
    clearTimeout(idleT);
    idleT = setTimeout(() => {
      if (els.panel.matches(':hover')) return wake();
      els.panel.classList.add('hidden');
      stage.classList.add('idle');
    }, 3000);
  }
  ['mousemove', 'mousedown', 'touchstart'].forEach(ev => document.addEventListener(ev, wake, { passive: true }));
  wake();

  /* ---------- старт ---------- */
  fetch('data/cases.json', { cache: 'no-cache' })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(data => {
      state.data = data;
      $('#start-title').textContent = data.title;
      $('#start-sub').textContent = data.subtitle;
      loadDone();
      buildCases();
      buildScrews();
      showScreen('start');
      $$('.case', els.cases).forEach((b, k) => appear(b, 200 + k * 120, 650));
    })
    .catch(() => {
      const d = document.createElement('div');
      d.className = 'error';
      d.textContent = 'Не вдалося завантажити data/cases.json. Відкрийте сторінку за посиланням GitHub Pages або через локальний сервер.';
      els.start.appendChild(d);
    });
})();
