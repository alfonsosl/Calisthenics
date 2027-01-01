/*
 * Modo entrenamiento: subaplicación a pantalla completa.
 * Calentamiento guiado -> series con registro -> descansos cronometrados ->
 * finisher por intervalos -> vuelta a la calma -> resumen y progresión.
 * Los temporizadores usan marcas de tiempo absolutas, así que siguen siendo
 * correctos aunque la pantalla se apague o la app pase a segundo plano.
 */
const Workout = (() => {
  const S = () => Store.get();
  const { esc } = U;
  let W = null; // estado activo (también se guarda en Store.active)
  let tickId = null;
  let audio = null;
  let wakeLock = null;
  let lastBeep = null;

  /* ---------- Sonido, vibración y pantalla ---------- */
  function beep(freq = 880, ms = 120, vol = 0.25) {
    if (!S().settings.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = freq; o.type = 'sine';
      g.gain.setValueAtTime(vol, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + ms / 1000);
      o.connect(g); g.connect(audio.destination);
      o.start(); o.stop(audio.currentTime + ms / 1000 + 0.02);
    } catch (e) { /* sin audio */ }
  }
  function buzz(p) { if (S().settings.vibrate && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* noop */ } }
  function speak(text) {
    if (!text || !S().settings.voice) return;
    try {
      if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text));
      u.lang = 'es-ES';
      u.rate = 1.02;
      const voices = typeof window.speechSynthesis.getVoices === 'function' ? window.speechSynthesis.getVoices() : [];
      const esVoice = voices.find(v => /^es/i.test(v.lang));
      if (esVoice) u.voice = esVoice;
      window.speechSynthesis.speak(u);
    } catch (e) { /* síntesis de voz no disponible */ }
  }
  function stopVoice() {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.speechSynthesis.cancel === 'function') {
        window.speechSynthesis.cancel();
      }
    } catch (e) { /* noop */ }
  }
  async function keepAwake() {
    try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (e) { /* no soportado */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && W) { keepAwake(); render(); } });

  /* ---------- Construcción de pasos ---------- */
  function buildSteps(day) {
    const steps = [];
    for (const id of day.warmup) if (MOBILITY[id]) steps.push({ k: 'warm', id, secs: MOBILITY[id].secs });
    day.items.forEach((it, ii) => {
      const ex = EX[it.exId];
      for (let s = 0; s < it.sets; s++) {
        if (ex.type === 'time' && ex.uni) {
          steps.push({ k: 'set', ii, s, side: 1 });
          steps.push({ k: 'switch', ii, s, secs: 5 });
          steps.push({ k: 'set', ii, s, side: 2 });
        } else steps.push({ k: 'set', ii, s });
        const lastOfAll = ii === day.items.length - 1 && s === it.sets - 1;
        if (!lastOfAll) steps.push({ k: 'rest', secs: it.rest, ii, s });
      }
    });
    if (day.finisher) {
      const f = day.finisher;
      steps.push({ k: 'rest', secs: 60, fin: true });
      for (let r = 0; r < f.rounds; r++) f.ids.forEach((id, j) => {
        steps.push({ k: 'int', id, secs: f.work, r, j });
        const last = r === f.rounds - 1 && j === f.ids.length - 1;
        if (!last) steps.push({ k: 'irest', secs: j === f.ids.length - 1 ? f.rest * 2 : f.rest, r, j });
      });
    }
    for (const id of day.cooldown) if (MOBILITY[id]) steps.push({ k: 'cool', id, secs: MOBILITY[id].secs });
    steps.push({ k: 'summary' });
    return steps;
  }

  function todayDateKey() {
    if (typeof U !== 'undefined' && typeof U.todayKey === 'function') return U.todayKey();
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  async function start(dayIndex, customDay = null) {
    const st = S();
    if (st.active && !(await App.ask('Ya tienes una sesión a medias. ¿Empezar una nueva y descartar la anterior?', 'Empezar nueva', true))) { resume(); return; }
    const isQuick = dayIndex < 0;
    const planDay = (!isQuick && st.plan && st.plan.days) ? st.plan.days[dayIndex] : null;
    const day = customDay || planDay;
    if (!day) return;
    const planTarget = planDay ? (planDay.targetMinutes || Planner.getDayTargetMin(st.profile, planDay.weekday)) : null;
    const targetMinutes = day.targetMinutes || (day.weekday != null ? Planner.getDayTargetMin(st.profile, day.weekday) : (st.profile?.minutes || 45));
    const light = !!day.light;
    const noEquip = !!day.noEquip;
    const adapted = isQuick ? false : (light || noEquip || (planTarget != null && targetMinutes !== planTarget));
    W = {
      dayIndex,
      day: JSON.parse(JSON.stringify(day)),
      targetMinutes,
      light,
      noEquip,
      quickId: day.quickId || null,
      adapted,
      steps: buildSteps(day),
      i: 0,
      startedAt: Date.now(),
      results: {},
      timer: null,
      finDone: false,
      feeling: 0,
      notes: '',
      inputs: {},
    };
    st.active = W; Store.save();
    open(true);
  }
  function resume() { W = S().active; if (!W) return; open(false); }

  function open(isNew = false) {
    let el = document.getElementById('workout');
    if (!el) { el = document.createElement('div'); el.id = 'workout'; document.body.appendChild(el); }
    el.classList.remove('hidden');
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    try { history.pushState({ workout: 1 }, ''); } catch (e) { /* noop */ }
    keepAwake();
    enterStep(false, isNew);
    clearInterval(tickId);
    tickId = setInterval(tick, 250);
  }
  function close() {
    clearInterval(tickId); tickId = null;
    stopVoice();
    const el = document.getElementById('workout');
    if (el) { el.innerHTML = ''; el.classList.add('hidden'); }
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
    W = null;
    App.render();
  }
  const isOpen = () => !!W && !!tickId;
  function save() { S().active = W; Store.save(); }

  /* ---------- Navegación entre pasos ---------- */
  const cur = () => W.steps[W.i];
  const timed = st => ['warm', 'cool', 'rest', 'int', 'irest', 'switch'].includes(st.k);

  function announceStep(st) {
    if (!st) return;
    if (st.k === 'warm' && MOBILITY[st.id]) speak('Calentamiento: ' + MOBILITY[st.id].n);
    else if (st.k === 'cool' && MOBILITY[st.id]) speak('Estiramiento: ' + MOBILITY[st.id].n);
    else if (st.k === 'set') {
      const it = W.day.items[st.ii];
      const ex = it && EX[it.exId];
      if (!ex) return;
      if (st.side === 2) speak('Cambia de lado: ' + ex.n);
      else speak(ex.n + ', ' + U.targetText(it, ex));
    } else if (st.k === 'rest') speak('Descanso, ' + st.secs + ' segundos');
    else if (st.k === 'int' && EX[st.id]) speak('¡Ya! ' + EX[st.id].n);
    else if (st.k === 'summary') speak('Sesión terminada. ¡Buen trabajo!');
  }

  function enterStep(fresh = true, announce = fresh) {
    const st = cur();
    lastBeep = null;
    if (fresh || !W.timer) {
      W.timer = timed(st) ? { end: Date.now() + st.secs * 1000, total: st.secs, paused: null } : null;
      if (st.k === 'set') W.timer = null;
    }
    if (st.k === 'int' && W.i > 0) W.finDone = true;
    save();
    render();
    if (announce) announceStep(st);
  }
  function next() {
    if (W.i < W.steps.length - 1) { W.i++; enterStep(); }
  }
  function prev() {
    let j = W.i - 1;
    while (j > 0 && ['rest', 'irest', 'switch'].includes(W.steps[j].k)) j--;
    if (j >= 0) { W.i = j; enterStep(); }
  }
  function remaining() {
    const t = W.timer;
    if (!t) return 0;
    return t.paused != null ? t.paused : Math.max(0, (t.end - Date.now()) / 1000);
  }

  function tick() {
    if (!W) return;
    const el = document.getElementById('workout');
    const clock = el && el.querySelector('#wo-clock');
    if (clock) clock.textContent = U.fmt((Date.now() - W.startedAt) / 1000);
    const st = cur();
    const t = W.timer;
    if (t && t.mode === 'hold') {
      // Ejercicio por tiempo en curso (cuenta hacia arriba)
      const el2 = el.querySelector('#hold-num');
      const secs = (Date.now() - t.start) / 1000;
      if (el2) el2.textContent = Math.floor(secs);
      const it = W.day.items[st.ii];
      const ring = el.querySelector('.ring .fg');
      if (ring) ring.style.strokeDashoffset = String(ringLen * (1 - Math.min(1, secs / it.target[1])));
      const s = Math.floor(secs);
      if (s !== lastBeep && (s === it.target[0] || s === it.target[1])) { lastBeep = s; beep(s === it.target[1] ? 1320 : 990, 180); buzz(s === it.target[1] ? [120, 80, 120] : 80); }
      return;
    }
    if (t && t.mode === 'prep') {
      const left = Math.ceil((t.end - Date.now()) / 1000);
      const n = el.querySelector('#prep-num');
      if (n) n.textContent = Math.max(0, left);
      if (left !== lastBeep && left > 0 && left <= 3) { lastBeep = left; beep(660); }
      if (left <= 0) { beep(1100, 250); buzz(150); speak('¡Ya!'); W.timer = { mode: 'hold', start: Date.now() }; save(); render(); }
      return;
    }
    if (!t || !timed(st) || t.paused != null) return;
    const left = remaining();
    const n = el.querySelector('#t-num');
    if (n) n.textContent = U.fmt(Math.ceil(left));
    const ring = el.querySelector('.ring .fg');
    if (ring) ring.style.strokeDashoffset = String(ringLen * (1 - left / t.total));
    const sec = Math.ceil(left);
    if (sec !== lastBeep && sec > 0 && sec <= 3) { lastBeep = sec; beep(660); }
    if (left <= 0) {
      beep(1100, 300); buzz([200, 100, 200]);
      next();
    }
  }

  /* ---------- Registro de series ---------- */
  function lastResults(exId) {
    const h = Planner.entriesFor(S().sessions, exId);
    return h.length ? h[h.length - 1].sets : null;
  }
  function defaultVal(it, s) {
    const key = it.exId + ':' + s;
    if (W.inputs[key] != null) return W.inputs[key];
    const last = lastResults(it.exId);
    let v = it.target[0];
    if (last && last[s] && last[s].done) v = Math.min(it.target[1], Planner.setVal(last[s]) + (it.type === 'time' ? 0 : 1));
    if (it.type === 'time') v = it.target[0];
    return v;
  }
  function logSet(val, done = true) {
    const st = cur();
    const it = W.day.items[st.ii];
    const arr = W.results[st.ii] || (W.results[st.ii] = []);
    const rec = it.type === 'time' ? { secs: Math.round(val), done } : { reps: Math.round(val), done };
    if (st.side === 2 && arr[st.s]) {
      // Ejercicio unilateral por tiempo: se registra el lado más débil
      if (done) arr[st.s].secs = Math.min(arr[st.s].secs, rec.secs);
    } else arr[st.s] = rec;
    W.timer = null;
    save();
    next();
  }

  /* ---------- Render ---------- */
  const ringLen = 2 * Math.PI * 54;
  function ring(numHtml, frac, cls = '') {
    return `<div class="ring ${cls}"><svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="54"/><circle class="fg" cx="60" cy="60" r="54" stroke-dasharray="${ringLen}" style="stroke-dashoffset:${ringLen * (1 - frac)}"/></svg><div class="num">${numHtml}</div></div>`;
  }
  function adaptedBadge() {
    const st = S();
    if (W.dayIndex < 0) {
      const targetMin = W.targetMinutes || (W.day && W.day.targetMinutes) || 0;
      const lbl = W.day && W.day.mobility ? 'Movilidad exprés' : 'Sesión rápida';
      return `<div style="margin:-6px 0 8px"><span class="badge acc">${esc(lbl)}${targetMin ? ` · ${targetMin} min` : ''} · Sin material</span></div>`;
    }
    const planDay = st.plan && st.plan.days ? st.plan.days[W.dayIndex] : null;
    const planMin = planDay ? (planDay.targetMinutes || Planner.getDayTargetMin(st.profile, planDay.weekday)) : null;
    const targetMin = W.targetMinutes || (W.day && W.day.targetMinutes) || planMin;
    const isLight = !!(W.light || (W.day && W.day.light));
    const isNoEq = !!(W.noEquip || (W.day && W.day.noEquip));
    const isAdapted = isLight || isNoEq || !!W.adapted || (planMin != null && targetMin != null && targetMin !== planMin);
    if (!isAdapted || targetMin == null) return '';
    return `<div style="margin:-6px 0 8px"><span class="badge acc">Sesión adaptada · ${targetMin} min${isLight ? ' suave' : ''}${isNoEq ? ' · Sin material' : ''}</span></div>`;
  }
  function header(title) {
    const pct = W.steps.length > 1 ? W.i / (W.steps.length - 1) * 100 : 100;
    const voiceOn = !!S().settings.voice;
    return `<div class="wo-top"><button class="icon-btn" data-wo="exit" aria-label="Salir">✕</button><div class="ttl"><b>${esc(W.day.name)}</b><span class="small muted">${title}</span></div><button class="icon-btn wo-voice-btn ${voiceOn ? 'on' : ''}" data-wo="toggle-voice" aria-label="Activar o silenciar guía por voz" aria-pressed="${voiceOn}">${voiceOn ? '🔊' : '🔇'}</button><span class="clock" id="wo-clock">${U.fmt((Date.now() - W.startedAt) / 1000)}</span></div><div class="wo-prog"><div style="width:${pct}%"></div></div>${adaptedBadge()}`;
  }
  function setDots(it, s) {
    return `<div class="sets-dots">${Array.from({ length: it.sets }, (_, k) => `<i class="${k < s ? 'done' : k === s ? 'cur' : ''}"></i>`).join('')}</div>`;
  }
  function nextInfo() {
    for (let j = W.i + 1; j < W.steps.length; j++) {
      const s = W.steps[j];
      if (s.k === 'set') { const it = W.day.items[s.ii]; const ex = EX[it.exId]; return { fig: ex.id, name: ex.n, sub: `Serie ${s.s + 1} de ${it.sets} · ${U.targetText(it, ex)}` }; }
      if (s.k === 'int') return { fig: s.id, name: EX[s.id].n, sub: `Finisher · ronda ${s.r + 1} · ${s.secs}s` };
      if (s.k === 'cool') return { fig: MOBILITY[s.id].fig, name: MOBILITY[s.id].n, sub: 'Vuelta a la calma' };
      if (s.k === 'summary') return { fig: null, name: 'Fin de la sesión', sub: '¡Ya casi está!' };
    }
    return null;
  }
  function nextCard() {
    const n = nextInfo();
    if (!n) return '';
    return `<div class="small muted" style="margin:4px 0 6px">A continuación</div><div class="next-card">${n.fig && Fig.has(n.fig) ? `<div class="thumb">${Fig.svg(n.fig)}</div>` : '<div class="thumb" style="display:grid;place-items:center;font-size:26px">🏁</div>'}<div class="grow"><b>${esc(n.name)}</b><div class="small muted">${esc(n.sub)}</div></div></div>`;
  }
  const timerControls = () => {
    const paused = W.timer && W.timer.paused != null;
    return `<div class="row"><button class="btn ghost" data-wo="prev" aria-label="Anterior">⏮</button><button class="btn" data-wo="pause">${paused ? '▶ Reanudar' : '⏸ Pausa'}</button><button class="btn ghost" data-wo="skip">Saltar ⏭</button></div>`;
  };

  function viewMob(st, phase) {
    const m = MOBILITY[st.id];
    const left = remaining();
    const n = W.steps.filter(s => s.k === st.k).length;
    const idx = W.steps.filter((s, j) => s.k === st.k && j <= W.i).length;
    const skipLbl = st.k === 'warm' ? 'Saltar calentamiento' : 'Ir al resumen';
    return `${header(`${phase} ${idx}/${n}`)}<div class="wo-body">
      <div class="row between" style="align-items:center;margin-bottom:2px"><div class="phase" style="margin:0">${phase}</div><button class="link small" data-wo="skip-phase">${skipLbl}</button></div>
      <h2 class="wo-name">${esc(m.n)}</h2><p class="muted small" style="margin:0 0 6px">${esc(m.desc)}</p>
      ${m.fig && Fig.has(m.fig) ? `<div class="wo-fig" style="margin:4px 0 8px">${Fig.svg(m.fig, { animate: true, marks: cueMarks(m.cues) })}</div>` : ''}
      ${m.cues && m.cues.length ? `<div class="wo-keys">${App.keyList(m.cues)}</div>` : ''}
      ${ring(`<div><b id="t-num">${U.fmt(Math.ceil(left))}</b></div>`, left / W.timer.total, 'small work')}
      <div class="wo-actions">${timerControls()}</div></div>`;
  }

  function viewSet(st) {
    const it = W.day.items[st.ii];
    const ex = EX[it.exId];
    const last = lastResults(ex.id);
    const lastTxt = last ? last.map(x => (x.done ? Planner.setVal(x) : '–')).join(' · ') + (ex.type === 'time' ? ' s' : '') : null;
    const side = st.side ? ` · lado ${st.side === 1 ? 'derecho' : 'izquierdo'}` : '';
    const mainCue = ex.cues && ex.cues[0] ? (Array.isArray(ex.cues[0]) ? ex.cues[0][1] : ex.cues[0]) : '';
    const safeListHtml = ex.safe && ex.safe.length ? `<ul class="wo-safe-list">${ex.safe.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : '';
    const tipsHtml = ex.cues && ex.cues.length
      ? `${mainCue ? `<p class="wo-safe"><b>Clave:</b> ${esc(mainCue)}</p>` : ''}<details class="wo-tips"><summary>📋 Ver técnica completa (${ex.cues.length} claves y seguridad)</summary><div class="wo-keys">${App.keyList(ex.cues)}</div>${safeListHtml}</details>`
      : (safeListHtml ? `<details class="wo-tips"><summary>📋 Ver seguridad</summary>${safeListHtml}</details>` : '');
    const head = `${header(`Ejercicio ${st.ii + 1}/${W.day.items.length}`)}<div class="wo-body">
      <div class="row between" style="align-items:center"><div class="phase" style="margin:0">${it.role === 'skill' ? 'Habilidad' : 'Serie'} ${st.s + 1} de ${it.sets}${side}</div><button class="link small" data-wo="swap-live">🔄 Cambiar</button></div>
      <h2 class="wo-name">${esc(ex.n)}</h2>
      <div class="target">Objetivo: <b>${U.targetText(it, ex)}</b></div>
      ${setDots(it, st.s)}
      <div class="wo-fig">${Fig.svg(ex.id, { animate: true, marks: cueMarks(ex.cues) })}</div>
      ${tipsHtml}
      ${lastTxt ? `<div class="lastline">Última vez: ${lastTxt}</div>` : '<div class="lastline">Primera vez: elige una cifra cómoda con buena técnica.</div>'}`;
    if (ex.type === 'time') {
      const t = W.timer;
      if (t && t.mode === 'prep') {
        return head + `${ring(`<div><b id="prep-num">${Math.max(0, Math.ceil((t.end - Date.now()) / 1000))}</b><span>Prepárate</span></div>`, 1)}<div class="wo-actions"><button class="btn ghost block" data-wo="cancel-hold">Cancelar</button></div></div>`;
      }
      if (t && t.mode === 'hold') {
        const secs = (Date.now() - t.start) / 1000;
        return head + `${ring(`<div><b id="hold-num">${Math.floor(secs)}</b><span>segundos · objetivo ${it.target[0]}–${it.target[1]}</span></div>`, Math.min(1, secs / it.target[1]), 'work')}<div class="wo-actions"><button class="btn primary lg block" data-wo="stop-hold">⏹ Terminar</button></div></div>`;
      }
      const v = defaultVal(it, st.s);
      return head + `<div class="wo-actions">
        <button class="btn primary lg block" data-wo="start-hold">▶ Iniciar (${S().settings.prep}s para prepararte)</button>
        <details><summary>Registrar manualmente</summary>
          <div class="stepper"><button data-wo="dec" aria-label="Menos">−</button><div class="val"><span id="val">${v}</span><span class="unit">segundos</span></div><button data-wo="inc" aria-label="Más">+</button></div>
          <button class="btn block" data-wo="done">Guardar ${'serie'}</button></details>
        <div class="row" style="justify-content:space-between;gap:8px"><button class="btn ghost sm grow" data-wo="add-set">+1 serie</button><button class="btn ghost sm grow" data-wo="skipset">Saltar serie</button></div></div></div>`;
    }
    const v = defaultVal(it, st.s);
    return head + `<div class="stepper"><button data-wo="dec" aria-label="Menos">−</button><div class="val"><span id="val">${v}</span><span class="unit">${ex.uni ? 'reps por lado' : 'repeticiones'}</span></div><button data-wo="inc" aria-label="Más">+</button></div>
      <div class="wo-actions"><button class="btn primary lg block" data-wo="done">✓ Serie completada</button><div class="row" style="justify-content:space-between;gap:8px"><button class="btn ghost sm grow" data-wo="add-set">+1 serie</button><button class="btn ghost sm grow" data-wo="skipset">Saltar serie</button></div></div></div>`;
  }

  function viewRest(st, label = 'Descanso') {
    const left = remaining();
    const paused = W.timer.paused != null;
    return `${header(label)}<div class="wo-body">
      <div class="phase rest">${label}${paused ? ' · en pausa' : ''}</div>
      ${ring(`<div><b id="t-num">${U.fmt(Math.ceil(left))}</b><span>${st.fin ? 'Prepárate para el finisher' : 'Respira y recupera'}</span></div>`, left / W.timer.total)}
      <div class="row" style="justify-content:center;gap:10px;margin-bottom:14px"><button class="btn sm ghost" data-wo="minus">−15 s</button><button class="btn sm ghost" data-wo="pause">${paused ? '▶' : '⏸'}</button><button class="btn sm ghost" data-wo="plus">+15 s</button></div>
      ${nextCard()}
      <div class="wo-actions"><button class="btn primary lg block" data-wo="skip">Saltar descanso ⏭</button></div></div>`;
  }

  function viewInterval(st) {
    const ex = EX[st.id];
    const f = W.day.finisher;
    const left = remaining();
    return `${header(`Finisher · ronda ${st.r + 1}/${f.rounds}`)}<div class="wo-body">
      <div class="phase">⚡ Finisher · ronda ${st.r + 1} de ${f.rounds}</div><h2 class="wo-name">${esc(ex.n)}</h2><p class="muted small">Máximas repeticiones con buena técnica</p>
      <div class="wo-fig">${Fig.svg(ex.id, { animate: true, marks: cueMarks(ex.cues) })}</div>
      ${ring(`<div><b id="t-num">${U.fmt(Math.ceil(left))}</b></div>`, left / W.timer.total, 'small work')}
      <div class="wo-actions">${timerControls()}</div></div>`;
  }

  function buildSession() {
    const day = W.day;
    return {
      id: U.uid(), date: W.startedAt, end: Date.now(), dayIndex: W.dayIndex, dayName: day.name,
      quickId: day.quickId || W.quickId || null,
      noEquip: !!(W.noEquip || day.noEquip),
      targetMinutes: W.targetMinutes || day.targetMinutes || (day.weekday != null ? Planner.getDayTargetMin(S().profile, day.weekday) : (S().profile?.minutes || 45)),
      light: !!(W.light || day.light),
      duration: Math.round((Date.now() - W.startedAt) / 1000),
      entries: day.items.map((it, ii) => ({ exId: it.exId, target: it.target, sets: (W.results[ii] || []).filter(Boolean) })),
      finisher: !!(day.finisher && W.finDone), feeling: W.feeling, notes: W.notes,
    };
  }

  function viewSummary() {
    const st = S();
    const ses = buildSession();
    const done = ses.entries.reduce((a, e) => a + e.sets.filter(x => x.done).length, 0);
    const reps = ses.entries.reduce((a, e) => a + e.sets.reduce((b, x) => b + (x.done && x.reps ? x.reps : 0), 0), 0);
    const holds = ses.entries.reduce((a, e) => a + e.sets.reduce((b, x) => b + (x.done && x.secs ? x.secs : 0), 0), 0);
    // Récords personales
    const prs = [];
    for (const e of ses.entries) {
      const best = Math.max(0, ...e.sets.filter(x => x.done).map(Planner.setVal));
      const prev = Planner.entriesFor(st.sessions, e.exId).reduce((m, h) => Math.max(m, ...h.sets.filter(x => x.done).map(Planner.setVal)), 0);
      if (best > 0 && prev > 0 && best > prev) prs.push(`${EX[e.exId].n}: ${best}${EX[e.exId].type === 'time' ? ' s' : ' reps'}`);
    }
    // Vista previa de la progresión (solo para días de rutina, sin aplicar)
    let changes = [];
    if (W.dayIndex >= 0 && st.plan) {
      const planCopy = JSON.parse(JSON.stringify(st.plan));
      changes = Planner.applyProgress(planCopy, ses, st.profile, st.sessions, false);
    }
    const isMobOnly = !!(W.day.mobility || W.day.items.length === 0);
    const progHtml = changes.length
      ? `<div class="card tight"><b>Progresión</b><p class="small muted" style="margin:2px 0 8px">${st.settings.auto ? 'Se aplicará al guardar:' : 'Sugerencias (progresión automática desactivada):'}</p>${changes.map(App.changeHtml).join('')}</div>`
      : (isMobOnly
        ? '<p class="small muted center">Buen trabajo de movilidad y recuperación: suma a tu constancia semanal.</p>'
        : (W.dayIndex < 0
          ? '<p class="small muted center">Sesión rápida completada: suma a tu racha y minutos semanales sin alterar tu rutina.</p>'
          : '<p class="small muted center">Sigue con las mismas variantes: intenta sumar una repetición por serie la próxima vez.</p>'));
    const faces = ['😫', '😓', '🙂', '😀', '🤩'];
    return `${header('Resumen')}<div class="wo-body">
      <div class="center" style="font-size:48px;margin-top:6px">🎉</div><h2 class="center">¡Sesión terminada!</h2>
      <div class="stats"><div class="stat"><b>${U.fmt(ses.duration)}</b><span>Duración</span></div><div class="stat"><b>${done}</b><span>Series</span></div><div class="stat"><b>${reps || holds + 's'}</b><span>${reps ? 'Repeticiones' : 'En tensión'}</span></div></div>
      ${prs.length ? `<div class="card tight"><b class="pr">🏆 Nuevos récords</b><div class="small">${prs.map(esc).join('<br>')}</div></div>` : ''}
      ${progHtml}
      <label class="field"><span>¿Qué tal ha ido?</span></label>
      <div class="feel">${faces.map((f, k) => `<button class="${W.feeling === k + 1 ? 'on' : ''}" data-wo="feel" data-v="${k + 1}">${f}</button>`).join('')}</div>
      <label class="field" style="margin-top:14px"><span>Notas (opcional)</span><textarea id="wo-notes" placeholder="Molestias, sensaciones, ajustes...">${esc(W.notes)}</textarea></label>
      <div class="wo-actions"><button class="btn primary lg block" data-wo="save">Guardar sesión</button><button class="btn ghost block sm" data-wo="discard">Descartar sin guardar</button></div></div>`;
  }

  function render() {
    const el = document.getElementById('workout');
    if (!el || !W) return;
    const st = cur();
    let html;
    switch (st.k) {
      case 'warm': html = viewMob(st, 'Calentamiento'); break;
      case 'cool': html = viewMob(st, 'Vuelta a la calma'); break;
      case 'set': html = viewSet(st); break;
      case 'rest': html = viewRest(st); break;
      case 'switch': html = viewRest(st, 'Cambia de lado'); break;
      case 'irest': html = viewRest(st, 'Descanso'); break;
      case 'int': html = viewInterval(st); break;
      default: html = viewSummary();
    }
    el.innerHTML = `<div class="wo">${html}</div>`;
    el.scrollTop = 0;
    Fig.activate(el);
  }

  /* ---------- Salida ---------- */
  function exitSheet() {
    App.openSheet(`<div class="sheet-head"><h2>¿Salir del entrenamiento?</h2><button class="icon-btn" data-act="close">✕</button></div>
      <p class="muted">Puedes terminar ahora y guardar lo que llevas, o salir y continuar más tarde desde Inicio.</p>
      <div class="stack"><button class="btn primary block" data-wo="finish-now">Terminar y guardar lo hecho</button><button class="btn block" data-wo="later">Continuar más tarde</button><button class="btn danger block" data-wo="discard">Descartar sesión</button></div>`, 'exit');
  }
  function onBack() {
    if (document.querySelector('.sheet-wrap')) { App.closeSheet(true); }
    else exitSheet();
    try { history.pushState({ workout: 1 }, ''); } catch (e) { /* noop */ }
  }

  /* ---------- Cambio de ejercicio al vuelo ---------- */
  function swapCandidates(ex, p) {
    const allowedFam = Planner.family(ex.fam, p).filter(e => e.id !== ex.id);
    const chosen = new Map();
    const add = (e, tag) => { if (e && !chosen.has(e.id)) chosen.set(e.id, { ex: e, tag }); };

    // Más fácil: el permitido más cercano por debajo
    const easierList = allowedFam.filter(e => e.lvl < ex.lvl);
    const easier = easierList.length ? easierList[easierList.length - 1] : null;
    add(easier, 'Más fácil');

    // Sin material: si el actual usa equipo
    const curNeedsEq = !!(ex.eq && ex.eq.length);
    if (curNeedsEq) {
      const noEqAllowed = allowedFam.filter(e => !(e.eq && e.eq.length));
      let bestNoEq = null;
      if (noEqAllowed.length) {
        bestNoEq = noEqAllowed.slice().sort((a, b) => Math.abs(a.lvl - ex.lvl) - Math.abs(b.lvl - ex.lvl) || a.lvl - b.lvl)[0];
      } else if ((p.equipment || []).length > 0) {
        const noEqLimOnly = Planner.family(ex.fam, { ...p, equipment: [] }).filter(e => e.id !== ex.id);
        if (noEqLimOnly.length) {
          bestNoEq = noEqLimOnly.slice().sort((a, b) => Math.abs(a.lvl - ex.lvl) - Math.abs(b.lvl - ex.lvl) || a.lvl - b.lvl)[0];
        }
      }
      if (bestNoEq) {
        if (chosen.has(bestNoEq.id)) chosen.get(bestNoEq.id).tag = 'Más fácil · Sin material';
        else add(bestNoEq, 'Sin material');
      }
    }

    // Más difícil: el permitido más cercano por encima
    const harder = allowedFam.find(e => e.lvl > ex.lvl) || null;
    add(harder, 'Más difícil');

    // Otras opciones permitidas de la misma familia (máx. 8 en total)
    const rest = allowedFam
      .filter(e => !chosen.has(e.id))
      .sort((a, b) => Math.abs(a.lvl - ex.lvl) - Math.abs(b.lvl - ex.lvl) || a.lvl - b.lvl);
    for (const e of rest) {
      if (chosen.size >= 8) break;
      add(e, '');
    }

    return [...chosen.values()];
  }

  function openSwapSheet() {
    const st = cur();
    const it = W.day.items[st.ii];
    const ex = it && EX[it.exId];
    if (!ex) return;
    const cands = swapCandidates(ex, S().profile);
    const canPerm = W.dayIndex >= 0 && !!(S().plan && S().plan.days && S().plan.days[W.dayIndex]);
    const listHtml = cands.length
      ? `<div class="list ladder">${cands.map(c => {
        const noEq = !(c.ex.eq && c.ex.eq.length);
        return `<div class="li" style="align-items:flex-start">
          <div class="thumb">${Fig.svg(c.ex.id)}</div>
          <div class="grow" style="min-width:0">
            <b>${esc(c.ex.n)}</b>
            <div class="meta">Nivel ${c.ex.lvl}${noEq ? ' · Sin material' : ''}${c.tag ? ` <span class="badge acc" style="margin-left:4px">${esc(c.tag)}</span>` : ''}</div>
            <div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">
              <button class="btn sm primary" data-wo="apply-swap" data-id="${esc(c.ex.id)}" data-perm="0">Solo hoy</button>
              ${canPerm ? `<button class="btn sm ghost" data-wo="apply-swap" data-id="${esc(c.ex.id)}" data-perm="1">En mi rutina</button>` : ''}
            </div>
          </div>
        </div>`;
      }).join('')}</div>`
      : '<p class="muted small">No hay otras alternativas compatibles con tus limitaciones y material para este ejercicio.</p>';
    App.openSheet(`<div class="sheet-head"><div><h2 style="margin-bottom:2px">Cambiar ejercicio</h2><div class="small muted">${esc(ex.n)} · ${esc(FAMILIES[ex.fam]?.name || ex.fam)}</div></div><button class="icon-btn" data-act="close" aria-label="Cerrar">✕</button></div>${listHtml}`, 'swap-live');
  }

  /* ---------- Acciones ---------- */
  const act = {
    exit: () => exitSheet(),
    'finish-now': () => { App.closeSheet(true); W.i = W.steps.length - 1; enterStep(); },
    later: () => { App.closeSheet(true); save(); close(); },
    discard: async () => {
      if (!(await App.ask('¿Descartar esta sesión? No se guardará nada.', 'Descartar', true))) return;
      App.closeSheet(true);
      S().active = null; Store.save(); close();
    },
    prev: () => prev(),
    skip: () => next(),
    'skip-phase': () => {
      const k = cur().k;
      let j = W.i + 1;
      while (j < W.steps.length - 1 && W.steps[j].k === k) j++;
      W.i = j;
      enterStep();
    },
    'toggle-voice': () => {
      const st = S();
      st.settings.voice = !st.settings.voice;
      Store.save();
      if (st.settings.voice) speak('Voz activada');
      else stopVoice();
      render();
    },
    'swap-live': () => openSwapSheet(),
    'apply-swap': el => {
      const st = cur();
      const oldIt = W.day.items[st.ii];
      const newId = el.dataset.id;
      const perm = el.dataset.perm === '1';
      const newEx = EX[newId];
      if (!oldIt || !newEx || newEx.id === oldIt.exId) return;
      const profile = S().profile;
      const newIt = { ...Planner.prescribe(newEx, profile, oldIt.role), sets: oldIt.sets };
      W.day.items[st.ii] = newIt;

      let firstCurSetIdx = W.steps.findIndex(x => x.ii === st.ii && x.s === st.s && x.k === 'set');
      if (firstCurSetIdx < 0) firstCurSetIdx = W.i;
      let lastExStepIdx = firstCurSetIdx;
      for (let j = firstCurSetIdx; j < W.steps.length; j++) {
        const sObj = W.steps[j];
        if (sObj.ii === st.ii && (sObj.k === 'set' || sObj.k === 'switch' || sObj.k === 'rest')) lastExStepIdx = j;
        else break;
      }
      const tailStep = W.steps[lastExStepIdx];
      const hasTrailingRest = tailStep && tailStep.k === 'rest' && tailStep.ii === st.ii && tailStep.s === oldIt.sets - 1;

      const rebuilt = [];
      for (let s = st.s; s < newIt.sets; s++) {
        if (newEx.type === 'time' && newEx.uni) {
          rebuilt.push({ k: 'set', ii: st.ii, s, side: 1 });
          rebuilt.push({ k: 'switch', ii: st.ii, s, secs: 5 });
          rebuilt.push({ k: 'set', ii: st.ii, s, side: 2 });
        } else {
          rebuilt.push({ k: 'set', ii: st.ii, s });
        }
        const isLastSet = s === newIt.sets - 1;
        if (!isLastSet || hasTrailingRest) rebuilt.push({ k: 'rest', secs: newIt.rest, ii: st.ii, s });
      }
      W.steps.splice(firstCurSetIdx, lastExStepIdx - firstCurSetIdx + 1, ...rebuilt);
      W.i = firstCurSetIdx;
      W.timer = null;
      lastBeep = null;

      if (W.results[st.ii]) {
        const curDone = !!(W.results[st.ii][st.s] && W.results[st.ii][st.s].done);
        const kept = W.results[st.ii].slice(0, curDone ? st.s + 1 : st.s);
        if (kept.some(Boolean)) W.results[st.ii] = kept;
        else delete W.results[st.ii];
      }

      if (perm && W.dayIndex >= 0 && S().plan && S().plan.days && S().plan.days[W.dayIndex]) {
        Planner.swapExercise(S().plan, W.dayIndex, st.ii, newId, profile);
      }

      App.closeSheet(true);
      save();
      render();
      App.toast('Ejercicio cambiado');
    },
    'add-set': () => {
      const st = cur();
      const it = W.day.items[st.ii];
      const ex = it && EX[it.exId];
      if (!it || !ex) return;
      const oldSets = it.sets;
      it.sets++;
      let lastSetIdx = -1;
      for (let j = W.steps.length - 1; j >= 0; j--) {
        if (W.steps[j].k === 'set' && W.steps[j].ii === st.ii) { lastSetIdx = j; break; }
      }
      if (lastSetIdx >= 0) {
        const insert = [{ k: 'rest', secs: it.rest, ii: st.ii, s: oldSets - 1 }];
        if (ex.type === 'time' && ex.uni) {
          insert.push({ k: 'set', ii: st.ii, s: oldSets, side: 1 });
          insert.push({ k: 'switch', ii: st.ii, s: oldSets, secs: 5 });
          insert.push({ k: 'set', ii: st.ii, s: oldSets, side: 2 });
        } else {
          insert.push({ k: 'set', ii: st.ii, s: oldSets });
        }
        W.steps.splice(lastSetIdx + 1, 0, ...insert);
      }
      save();
      render();
      App.toast('Serie añadida');
    },
    pause: () => {
      const t = W.timer;
      if (!t) return;
      if (t.paused != null) { t.end = Date.now() + t.paused * 1000; t.paused = null; } else t.paused = remaining();
      save(); render();
    },
    plus: () => { const t = W.timer; if (t.paused != null) t.paused += 15; else t.end += 15000; t.total += 15; save(); tick(); },
    minus: () => { const t = W.timer; if (t.paused != null) t.paused = Math.max(1, t.paused - 15); else t.end = Math.max(Date.now() + 1000, t.end - 15000); save(); tick(); },
    inc: () => { const st = cur(); const it = W.day.items[st.ii]; const k = it.exId + ':' + st.s; W.inputs[k] = defaultVal(it, st.s) + (it.type === 'time' ? 5 : 1); document.getElementById('val').textContent = W.inputs[k]; },
    dec: () => { const st = cur(); const it = W.day.items[st.ii]; const k = it.exId + ':' + st.s; W.inputs[k] = Math.max(0, defaultVal(it, st.s) - (it.type === 'time' ? 5 : 1)); document.getElementById('val').textContent = W.inputs[k]; },
    done: () => { const st = cur(); const it = W.day.items[st.ii]; logSet(defaultVal(it, st.s)); },
    skipset: () => logSet(0, false),
    'start-hold': () => { W.timer = { mode: 'prep', end: Date.now() + S().settings.prep * 1000 }; lastBeep = null; save(); render(); },
    'cancel-hold': () => { W.timer = null; save(); render(); },
    'stop-hold': () => { const secs = (Date.now() - W.timer.start) / 1000; beep(880, 150); logSet(secs); },
    feel: el => { W.feeling = +el.dataset.v; const ta = document.getElementById('wo-notes'); if (ta) W.notes = ta.value; save(); render(); },
    save: async () => {
      const ta = document.getElementById('wo-notes');
      if (ta) W.notes = ta.value;
      const st = S();
      const ses = buildSession();
      const isMobOnly = !!(W.day.mobility || W.day.items.length === 0);
      if (!isMobOnly && !ses.entries.some(e => e.sets.some(x => x.done)) && !(await App.ask('No has registrado ninguna serie. ¿Guardar igualmente?', 'Guardar'))) return;
      st.sessions.push(ses);
      if (W.dayIndex >= 0 && st.plan) {
        ses.changes = Planner.applyProgress(st.plan, ses, st.profile, st.sessions, st.settings.auto);
        if (st.todayAdapt && st.todayAdapt.dateKey === todayDateKey()) st.todayAdapt = null;
      } else {
        ses.changes = [];
      }
      st.active = null;
      Store.save();
      close();
      App.go('home');
      App.toast(ses.changes.some(c => c.applied && c.kind === 'up') ? '¡Sesión guardada y nivel subido! 🚀' : 'Sesión guardada 💪');
    },
  };

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-wo]');
    if (!el || !W) return;
    // Desbloquea el audio en iOS con el primer toque
    if (!audio) try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (err) { /* noop */ }
    const fn = act[el.dataset.wo];
    if (fn) { e.preventDefault(); fn(el); }
  });

  return { start, resume, isOpen, onBack };
})();
