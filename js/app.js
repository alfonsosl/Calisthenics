/* Estado persistente */
const Store = (() => {
  const KEY = 'calistenia.v1';
  const def = () => ({
    profile: null,
    plan: null,
    sessions: [],
    body: [],
    wellness: {
      dietPref: 'omnivora',
      mealsPerDay: 4,
      sleepTarget: 8,
      wakeTime: '07:30',
      days: {},
    },
    todayAdapt: null,
    settings: { sound: true, vibrate: true, auto: true, voice: false, prep: 5, theme: 'auto', hideInstall: false },
    active: null,
  });

  function mergeState(raw) {
    const base = def();
    const obj = raw && typeof raw === 'object' ? raw : {};
    const out = { ...base, ...obj };
    out.settings = { ...base.settings, ...(obj.settings || {}) };
    out.todayAdapt = obj.todayAdapt && typeof obj.todayAdapt === 'object'
      ? { ...obj.todayAdapt, light: !!obj.todayAdapt.light, noEquip: !!obj.todayAdapt.noEquip }
      : null;
    out.wellness = {
      ...base.wellness,
      ...(obj.wellness || {}),
      days: { ...(obj.wellness?.days || {}) },
    };
    return out;
  }

  let rawLoaded = {};
  try { rawLoaded = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { rawLoaded = {}; }
  let hadSleepTarget = !!(rawLoaded.wellness && rawLoaded.wellness.sleepTarget != null);
  let s = mergeState(rawLoaded);

  return {
    get: () => s,
    hadSleepTarget: () => hadSleepTarget,
    save() {
      try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* almacenamiento no disponible */ }
    },
    reset() {
      hadSleepTarget = false;
      s = def();
      this.save();
    },
    replace(obj) {
      hadSleepTarget = !!(obj && obj.wellness && obj.wellness.sleepTarget != null);
      s = mergeState(obj);
      this.save();
    },
  };
})();

/* Utilidades compartidas */
const U = {
  esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  fmt: sec => { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec / 60), s = sec % 60; return `${m}:${String(s).padStart(2, '0')}`; },
  dateKey: d => {
    const x = d instanceof Date ? d : new Date(d);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  },
  todayKey: () => U.dateKey(new Date()),
  todayIdx: () => (new Date().getDay() + 6) % 7,
  dayStart: d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); },
  weekStart: d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.getTime(); },
  dateStr: t => new Date(t).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }),
  lvlCls: l => (l <= 3 ? 'l1' : l <= 6 ? 'l2' : 'l3'),
  targetText: (it, ex) => (it.type === 'time' ? `${it.target[0]}–${it.target[1]} s` : `${it.target[0]}–${it.target[1]} reps`) + (ex && ex.uni ? ' por lado' : ''),
  uid: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
};

const App = (() => {
  const $ = s => document.querySelector(s);
  const S = () => Store.get();
  const { esc } = U;

  let view = 'home';
  let ob = null; // borrador del cuestionario
  let skipPop = false;
  let obStep = 0;

  // Borradores efímeros de hojas modales
  let schedDraft = null;
  let timeDraft = null;
  let pickDur = null;
  let profileDraft = null;

  const ui = {
    planSub: 'plan',
    libQuery: '',
    libFam: 'all',
    libLvl: 'all',
    libMine: true,
    libNoEq: false,
    progEx: null,
    progNoEq: false,
    openDay: null,
    sheet: null,
  };

  /* ---------------- Iconos SVG nítidos ---------------- */
  const NAV_ICONS = {
    home: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5"/><path d="M9.5 21v-6h5v6"/></svg>',
    plan: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="17" rx="2.5"/><path d="M9 2.5h6"/><path d="M8.5 10h7"/><path d="M8.5 14h7"/><path d="M8.5 18h4"/></svg>',
    wellness: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21c4.5 0 8-3.4 8-8 0-5.2-5.5-9.5-8-10-2.5.5-8 4.8-8 10 0 4.6 3.5 8 8 8Z"/><path d="M12 10v11"/><path d="M12 15.5 15.5 12"/></svg>',
    progress: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h16"/><path d="M7 16v-4"/><path d="M12 16V8"/><path d="M17 16v-6"/><path d="m6.5 9.5 4.5-3.5 3.5 2 3.5-3"/></svg>',
    profile: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.5 20c.8-4 3.9-6 7.5-6s6.7 2 7.5 6"/></svg>',
  };

  const ICO = {
    gear: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>',
    edit: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    clock: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    calendar: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2.5"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    search: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    x: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  };

  /* ---------------- Helpers internos ---------------- */
  const normText = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const pluralWeekday = w => {
    const n = Planner.DAYS[w].toLowerCase();
    return (w === 5 || w === 6) ? n + 's' : n;
  };
  const clampMin = v => Math.max(10, Math.min(90, Math.round((+v || 45) / 5) * 5));

  function getTodayAdapt(di) {
    const st = S();
    if (!st.todayAdapt || di < 0 || !st.plan?.days?.[di]) return null;
    if (st.todayAdapt.dateKey !== U.todayKey() || st.todayAdapt.dayIndex !== di) return null;
    return st.todayAdapt;
  }

  function resolveDay(di) {
    const st = S();
    const baseDay = st.plan?.days?.[di];
    if (!baseDay) return null;
    const baseTarget = baseDay.targetMinutes || Planner.getDayTargetMin(st.profile, baseDay.weekday);
    const adapt = getTodayAdapt(di);
    const day = adapt
      ? Planner.adaptDayForToday(baseDay, adapt.minutes, st.profile, st.plan.levels, { light: !!adapt.light, noEquip: !!adapt.noEquip })
      : baseDay;
    const activeTarget = adapt ? adapt.minutes : baseTarget;
    return { day, baseDay, adapt, baseTarget, activeTarget, estMin: Planner.estimateMin(day) };
  }

  function migrateState() {
    const st = S();
    let changed = false;
    if (st.profile) {
      if (!Store.hadSleepTarget()) {
        st.wellness.sleepTarget = Math.min(9, Math.max(7, Math.round((+st.profile.sleep || 8) * 2) / 2));
        changed = true;
      }
      if (!st.profile.dayMinutes || typeof st.profile.dayMinutes !== 'object') {
        st.profile.dayMinutes = {};
        changed = true;
      }
      if (st.plan && Array.isArray(st.plan.days)) {
        for (const d of st.plan.days) {
          if (d.targetMinutes == null) {
            d.targetMinutes = Planner.getDayTargetMin(st.profile, d.weekday);
            changed = true;
          }
        }
        if (Planner.refreshMobility(st.plan, st.profile)) changed = true;
      }
      if (st.todayAdapt && st.todayAdapt.dateKey !== U.todayKey()) {
        st.todayAdapt = null;
        changed = true;
      }
    }
    if (changed) Store.save();
  }

  function hasDisallowedExercise(plan, profile) {
    if (!plan || !Array.isArray(plan.days)) return false;
    for (const d of plan.days) {
      for (const it of d.items || []) {
        const ex = EX[it.exId];
        if (!ex || !Planner.allowed(ex, profile)) return true;
      }
      if (d.finisher && Array.isArray(d.finisher.ids)) {
        for (const fid of d.finisher.ids) {
          const ex = EX[fid];
          if (!ex || !Planner.allowed(ex, profile)) return true;
        }
      }
    }
    return false;
  }

  /* ---------------- Bloques reutilizables ---------------- */
  function keyList(cues) {
    return `<ol class="keys">${(cues || []).map((c, i) => `<li><span class="kb">${c[0] ? i + 1 : '•'}</span><span>${esc(c[1])}</span></li>`).join('')}</ol>`;
  }
  function safeList(items) {
    return items && items.length ? `<div class="safe"><b>Para no lesionarte</b><ul>${items.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : '';
  }
  function sameEq(a, b) {
    const sa = new Set(Array.isArray(a) ? a : []);
    const sb = new Set(Array.isArray(b) ? b : []);
    if (sa.size !== sb.size) return false;
    for (const x of sa) if (!sb.has(x)) return false;
    return true;
  }
  function renderPresetGrid(curEq, act) {
    const presets = typeof EQUIPMENT_PRESETS !== 'undefined' ? EQUIPMENT_PRESETS : [];
    return `<div class="preset-grid" role="group" aria-label="Perfiles rápidos de material">${presets.map(pr => {
      const on = sameEq(curEq, pr.eq);
      return `<button class="preset-btn ${on ? 'on' : ''}" data-act="${act}" data-id="${esc(pr.id)}" aria-pressed="${on}">
        <span class="ico" aria-hidden="true">${pr.icon}</span>
        <span class="grow"><b>${esc(pr.name)}</b><span class="tiny muted">${esc(pr.sub)}</span></span>
        <span class="check" aria-hidden="true">${on ? '✓' : ''}</span>
      </button>`;
    }).join('')}</div>`;
  }
  function mobRow(id, kind) {
    const m = MOBILITY[id];
    if (!m) return '';
    return `<button class="li" data-act="mob" data-id="${id}"><div class="thumb">${Fig.svg(m.fig)}</div><div class="grow"><b>${esc(m.n)}</b><div class="meta">${m.secs} s · ${kind}</div></div><span class="chev">›</span></button>`;
  }
  function mobSheet(id) {
    const m = MOBILITY[id];
    if (!m) return;
    openSheet(`<div class="sheet-head"><div><h2 style="margin-bottom:4px">${esc(m.n)}</h2><span class="badge">${m.secs} segundos</span></div><button class="icon-btn" data-act="close" aria-label="Cerrar">✕</button></div>
      <div class="fig-hero">${Fig.svg(m.fig, { animate: true, marks: cueMarks(m.cues) })}</div>
      <p>${esc(m.desc)}</p>
      ${m.cues.length ? `<h4>Cómo hacerlo bien</h4>${keyList(m.cues)}` : ''}
      <p class="small muted">Sin rebotes ni dolor: el estiramiento debe notarse como una tensión agradable.</p>`, 'mob');
  }

  /* ---------------- Instalación ---------------- */
  const APP_URL = 'https://alfonsosl.github.io/Calisthenics/';
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    installEvt = e;
    if (view === 'profile' && !ob) render();
  });
  function installCard() {
    let inFrame = false;
    try { inFrame = window.self !== window.top; } catch (e) { inFrame = true; }
    const standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
    if (standalone) return '<div class="card"><h3>App instalada</h3><p class="small muted" style="margin:0">Ya la estás usando como aplicación. Ábrela desde su icono.</p></div>';
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const android = /Android/.test(navigator.userAgent);
    const steps = {
      android: ['Abre la dirección de la app en <b>Chrome</b>.', 'Toca el menú <b>⋮</b> (arriba a la derecha).', 'Elige <b>Instalar aplicación</b> o <b>Añadir a pantalla de inicio</b>.', 'Confirma. El icono aparece con el resto de tus apps.'],
      ios: ['Abre la dirección de la app en <b>Safari</b> (no desde otra app).', 'Toca <b>Compartir</b> (el cuadrado con la flecha hacia arriba).', 'Baja y elige <b>Añadir a pantalla de inicio</b>.', 'Toca <b>Añadir</b>. El icono aparece en tu pantalla.'],
    };
    const block = (k, t) => `<div class="inst"><b>${t}</b><ol>${steps[k].map(s => `<li>${s}</li>`).join('')}</ol></div>`;
    return `<div class="card" id="install"><h3>Instalar en el móvil</h3>
      <p class="small muted">Instalada funciona como una app normal: icono propio, pantalla completa y sin conexión.</p>
      ${installEvt ? '<button class="btn primary block" data-act="install" style="margin-bottom:12px">Instalar ahora</button>' : ''}
      ${inFrame ? `<p class="small">Ahora estás viendo la app en una vista previa integrada, donde no aparece la opción de instalar. Abre la dirección propia en el navegador de tu móvil:</p><div class="row" style="margin-bottom:12px"><code class="url grow">${APP_URL}</code><button class="btn sm" data-act="copy-url">Copiar</button></div>` : ''}
      ${ios ? block('ios', 'iPhone / iPad') : android ? block('android', 'Android') : block('android', 'Android') + block('ios', 'iPhone / iPad')}
      ${ios || android ? `<details><summary>${ios ? 'Instrucciones para Android' : 'Instrucciones para iPhone'}</summary>${ios ? block('android', 'Android') : block('ios', 'iPhone / iPad')}</details>` : ''}
    </div>`;
  }

  /* ---------------- Render principal ---------------- */
  function render() {
    const st = S();
    const app = $('#app');
    if (!st.profile || ob) {
      if (!ob) startOnboarding();
      app.className = 'no-tabs';
      app.innerHTML = renderOnboarding();
      $('#tabbar').innerHTML = '';
    } else {
      app.className = '';
      const V = {
        home: viewHome,
        plan: viewPlan,
        wellness: viewWellness,
        progress: viewProgress,
        profile: viewProfile,
      }[view] || viewHome;
      app.innerHTML = V();
      $('#tabbar').innerHTML = tabbar();
    }
    Fig.activate(app);
  }

  function tabbar() {
    const tabs = [
      ['home', 'Inicio'],
      ['plan', 'Rutina'],
      ['wellness', 'Bienestar'],
      ['progress', 'Progreso'],
      ['profile', 'Perfil'],
    ];
    return `<nav class="tabbar" aria-label="Navegación principal"><div class="in">${tabs.map(([k, n]) =>
      `<button class="tab ${view === k ? 'on' : ''}" data-act="tab" data-v="${k}" aria-current="${view === k ? 'page' : 'false'}"><span class="ti">${NAV_ICONS[k]}</span><span>${n}</span></button>`
    ).join('')}</div></nav>`;
  }

  function go(v) {
    if (v === 'library') {
      view = 'plan';
      ui.planSub = 'library';
    } else {
      view = v;
    }
    window.scrollTo(0, 0);
    render();
    try { history.replaceState(null, '', '#' + (v === 'library' ? 'library' : view)); } catch (e) { /* noop */ }
  }

  function toast(msg) {
    const old = document.querySelector('.toast');
    if (old) old.remove();
    const t = document.createElement('div');
    t.className = 'toast';
    t.setAttribute('role', 'status');
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }

  /* ---------------- Confirmación ---------------- */
  function ask(msg, ok = 'Aceptar', danger = false) {
    return new Promise(res => {
      const w = document.createElement('div');
      w.className = 'sheet-wrap ask-wrap';
      w.innerHTML = `<div class="sheet" role="alertdialog" aria-modal="true"><div class="grab"></div><p class="ask-msg">${esc(msg)}</p><div class="stack"><button class="btn ${danger ? 'danger' : 'primary'} block" data-ask="1">${esc(ok)}</button><button class="btn ghost block" data-ask="0">Cancelar</button></div></div>`;
      const done = v => { w.remove(); res(v); };
      w.addEventListener('click', e => {
        const b = e.target.closest('[data-ask]');
        if (b) { e.stopPropagation(); done(b.dataset.ask === '1'); } else if (e.target === w) done(false);
      });
      document.body.appendChild(w);
      w.querySelector('[data-ask="1"]').focus();
    });
  }

  /* ---------------- Hoja modal ---------------- */
  function openSheet(html, key) {
    closeSheet(true);
    const w = document.createElement('div');
    w.className = 'sheet-wrap';
    w.innerHTML = `<div class="sheet"><div class="grab"></div>${html}</div>`;
    w.addEventListener('click', e => { if (e.target === w) closeSheet(); });
    document.body.appendChild(w);
    ui.sheet = key || 'sheet';
    try { history.pushState({ sheet: 1 }, ''); } catch (e) { /* noop */ }
    Fig.activate(w);
  }
  function closeSheet(silent) {
    const w = document.querySelector('.sheet-wrap');
    if (typeof Wellness !== 'undefined') Wellness.onSheetClose();
    if (!w) return;
    w.remove();
    ui.sheet = null;
    if (!silent && history.state && history.state.sheet) { skipPop = true; history.back(); }
  }
  function refreshSheet(html) {
    const sh = document.querySelector('.sheet');
    if (sh) {
      const top = sh.scrollTop;
      sh.innerHTML = `<div class="grab"></div>${html}`;
      sh.scrollTop = top;
      Fig.activate(sh);
    }
  }

  /* ================= ONBOARDING (6 pasos: 0..5) ================= */
  const OB_DEFAULT = () => ({
    name: '',
    sex: '',
    age: 30,
    weight: 70,
    height: 170,
    activity: 'light',
    experience: 'none',
    diet: 'balanced',
    stress: 'medium',
    tests: { pushups: '', pullups: null, squats: '', plank: '' },
    goal: 'salud',
    interests: [],
    days: [0, 2, 4],
    minutes: 45,
    dayMinutes: {},
    equipment: [],
    limits: [],
    dietPref: 'omnivora',
    mealsPerDay: 4,
    sleepTarget: 8,
    wakeTime: '07:30',
  });

  function startOnboarding(step = 0) {
    const st = S();
    const p = st.profile;
    const w = st.wellness || {};
    if (p) {
      ob = {
        ...OB_DEFAULT(),
        ...JSON.parse(JSON.stringify(p)),
        dayMinutes: { ...(p.dayMinutes || {}) },
        dietPref: w.dietPref || 'omnivora',
        mealsPerDay: +w.mealsPerDay || 4,
        sleepTarget: +w.sleepTarget || 8,
        wakeTime: w.wakeTime || '07:30',
      };
    } else {
      ob = OB_DEFAULT();
    }
    obStep = step;
  }

  function obToProfile(draft) {
    return {
      name: String(draft.name || '').trim(),
      sex: draft.sex || '',
      age: +draft.age || 30,
      weight: +draft.weight || 70,
      height: +draft.height || 170,
      activity: draft.activity || 'light',
      sleep: +draft.sleepTarget || +draft.sleep || 8,
      experience: draft.experience || 'none',
      diet: draft.diet || 'balanced',
      stress: draft.stress || 'medium',
      tests: {
        pushups: draft.tests?.pushups === '' || draft.tests?.pushups == null ? 0 : +draft.tests.pushups,
        pullups: draft.tests?.pullups === '' || draft.tests?.pullups == null ? null : +draft.tests.pullups,
        squats: draft.tests?.squats === '' || draft.tests?.squats == null ? 0 : +draft.tests.squats,
        plank: draft.tests?.plank === '' || draft.tests?.plank == null ? 0 : +draft.tests.plank,
      },
      goal: draft.goal || 'salud',
      interests: Array.isArray(draft.interests) ? draft.interests.slice() : [],
      days: Array.isArray(draft.days) && draft.days.length ? draft.days.slice().sort((a, b) => a - b) : [0, 2, 4],
      minutes: clampMin(draft.minutes || 45),
      dayMinutes: { ...(draft.dayMinutes || {}) },
      equipment: Array.isArray(draft.equipment) ? draft.equipment.slice() : [],
      limits: Array.isArray(draft.limits) ? draft.limits.slice() : [],
    };
  }

  const opt = (k, v, ico, title, sub, multi) => {
    const on = multi ? (ob[k] || []).includes(v) : ob[k] === v;
    return `<button class="opt ${on ? 'on' : ''}" data-act="${multi ? 'ob-tog' : 'ob-set'}" data-k="${k}" data-v="${v}"><span class="ico">${ico}</span><span class="grow"><b>${title}</b>${sub ? `<span class="small muted">${sub}</span>` : ''}</span><span class="check">${on ? '✓' : ''}</span></button>`;
  };
  const chip = (k, v, label, multi, num) => {
    const val = num ? +v : v;
    const on = multi ? (ob[k] || []).includes(val) : ob[k] === val;
    return `<button class="chip ${num && multi ? 'day' : ''} ${on ? 'on' : ''}" data-act="${multi ? 'ob-tog' : 'ob-set'}" data-k="${k}" data-v="${v}"${num ? ' data-num="1"' : ''}>${label}</button>`;
  };
  const num = (path, label, min, max, step = 1, placeholder = '') => {
    const v = path.split('.').reduce((o, k) => o?.[k], ob);
    return `<label class="field"><span>${label}</span><input type="number" inputmode="decimal" min="${min}" max="${max}" step="${step}" data-bind="${path}" value="${v ?? ''}" placeholder="${placeholder}"></label>`;
  };
  function bmiHtml(obj = ob) {
    const b = Planner.bmi(obj);
    return b ? `<span class="muted small">IMC</span><b>${b.toFixed(1)}</b><span class="small">${Planner.bmiLabel(b)}</span>` : '<span class="muted small">Introduce peso y altura</span>';
  }

  const TEST_CHIPS = {
    pushups: [
      { label: '0', val: 0 },
      { label: '1–5', val: 3 },
      { label: '6–15', val: 10 },
      { label: '16–30', val: 22 },
      { label: '30+', val: 35 },
    ],
    pullups: [
      { label: 'Sin barra', val: null },
      { label: '0', val: 0 },
      { label: '1–3', val: 2 },
      { label: '4–8', val: 6 },
      { label: '9+', val: 10 },
    ],
    squats: [
      { label: '0–9', val: 6 },
      { label: '10–20', val: 15 },
      { label: '21–35', val: 28 },
      { label: '36+', val: 45 },
    ],
    plank: [
      { label: '15 s', val: 15 },
      { label: '30 s', val: 30 },
      { label: '60 s', val: 60 },
      { label: '90 s+', val: 95 },
    ],
  };

  function testChipActive(key, chipVal) {
    const cur = ob.tests[key];
    if (chipVal === null) return cur === null;
    if (cur === '' || cur == null) return false;
    return Number(cur) === chipVal;
  }

  function renderTestBlock(key, fig, title, unit, max) {
    const cur = ob.tests[key];
    const detailTxt = cur === null ? 'Sin barra' : cur === '' ? 'Sin ajustar' : `${cur} ${unit}`;
    return `<div class="test-block">
      <div class="test-head">
        <div class="thumb">${Fig.svg(fig)}</div>
        <div class="grow"><b>${title}</b><div class="tiny muted">${key === 'pullups' ? 'Si no tienes barra, elige «Sin barra»' : 'Elige la opción más cercana'}</div></div>
      </div>
      <div class="chips" style="margin-bottom:4px">
        ${TEST_CHIPS[key].map(c => `<button class="chip ${testChipActive(key, c.val) ? 'on' : ''}" data-act="ob-test" data-k="${key}" data-v="${c.val === null ? 'null' : c.val}">${c.label}</button>`).join('')}
      </div>
      <details>
        <summary id="sum-test-${key}">Ajustar número exacto (${detailTxt})</summary>
        <label class="field" style="margin:6px 0 2px">
          <input type="number" inputmode="numeric" min="0" max="${max}" step="${key === 'plank' ? 5 : 1}" data-bind="tests.${key}" value="${cur ?? ''}" placeholder="${key === 'pullups' ? 'Vacío = sin barra' : unit}">
        </label>
      </details>
    </div>`;
  }

  const LIMITS_OPTS = [
    ['wrists', '✋', 'Muñecas'],
    ['shoulders', '🦴', 'Hombros'],
    ['elbows', '💪', 'Codos'],
    ['knees', '🦵', 'Rodillas'],
    ['back', '🔙', 'Zona lumbar'],
  ];

  const OB_STEPS = [
    {
      id: 'welcome',
      render: () => `
        <div style="padding-top:20px">
          <h1>Calistenia</h1>
          <p class="muted">Entrena con tu peso corporal sin complicarte. Responde 5 pasos rápidos y tendrás tu rutina, comidas y sueño listos en este móvil.</p>
        </div>
        <div class="welcome-figs">${Fig.svg('pushup', { animate: true })}${Fig.svg('pullup', { animate: true })}${Fig.svg('squat', { animate: true })}</div>
        <div class="card"><div class="stack small">
          <div><b>⏱️ Rutina adaptada a tu tiempo:</b> de 10 a 90 min, ajustable cada día sin perder tu progreso.</div>
          <div><b>🍽️ Comida y sueño sencillo:</b> ideas rápidas en 5–15 min, agua y horarios de descanso sin contar calorías.</div>
          <div><b>📈 Progreso automático:</b> sube de variante cuando dominas el rango objetivo.</div>
          <div><b>🔒 Todo local:</b> tus datos se guardan únicamente en tu dispositivo.</div>
        </div></div>`,
    },
    {
      id: 'basics',
      title: 'Datos básicos',
      valid: () => ob.age >= 12 && ob.age <= 95 && ob.weight >= 30 && ob.weight <= 250 && ob.height >= 120 && ob.height <= 230,
      render: () => `
        <label class="field"><span>¿Cómo te llamas?</span><input type="text" data-bind="name" value="${esc(ob.name)}" placeholder="Tu nombre (opcional)" maxlength="30"></label>
        <div class="small muted" style="font-weight:650;margin-bottom:6px">Sexo (para estimar gasto energético)</div>
        <div class="chips" style="margin-bottom:14px">${chip('sex', 'm', 'Hombre')}${chip('sex', 'f', 'Mujer')}${chip('sex', 'x', 'Prefiero no decirlo')}</div>
        <div class="grid3">${num('age', 'Edad', 12, 95, 1, 'años')}${num('weight', 'Peso (kg)', 30, 250, 0.5, 'kg')}${num('height', 'Altura (cm)', 120, 230, 1, 'cm')}</div>
        <div class="bmi" id="bmi">${bmiHtml()}</div>
        <p class="tiny muted">El IMC es orientativo: no distingue músculo de grasa.</p>`,
    },
    {
      id: 'level',
      title: 'Tu nivel',
      render: () => `
        <div class="small muted" style="font-weight:650;margin-bottom:6px">Actividad diaria (sin contar entreno)</div>
        ${opt('activity', 'sedentary', '🪑', 'Sedentaria', 'Trabajo sentado, < 5.000 pasos')}
        ${opt('activity', 'light', '🚶', 'Ligera', '5.000–8.000 pasos, algo de movimiento')}
        ${opt('activity', 'moderate', '🚴', 'Moderada', 'De pie gran parte del día o deporte 1–2 días')}
        ${opt('activity', 'active', '🏃', 'Muy activa', 'Trabajo físico o deporte frecuente')}
        <div class="small muted" style="font-weight:650;margin:14px 0 6px">Experiencia entrenando fuerza</div>
        <div class="chips" style="margin-bottom:18px">${chip('experience', 'none', 'Ninguna')}${chip('experience', 'some', '< 1 año')}${chip('experience', 'regular', '1–2 años')}${chip('experience', 'advanced', '+2 años')}</div>
        <h3 style="margin-bottom:4px">Test rápido de nivel</h3>
        <p class="small muted" style="margin-bottom:14px">Estima lo máximo que haces con buena técnica. Los niveles se ajustan solos al entrenar.</p>
        ${renderTestBlock('pushups', 'pushup', 'Flexiones seguidas', 'reps', 150)}
        ${renderTestBlock('pullups', 'pullup', 'Dominadas seguidas', 'reps', 50)}
        ${renderTestBlock('squats', 'squat', 'Sentadillas seguidas', 'reps', 200)}
        ${renderTestBlock('plank', 'plank', 'Plancha frontal', 's', 600)}`,
    },
    {
      id: 'schedule',
      title: 'Objetivo y horario',
      valid: () => Array.isArray(ob.days) && ob.days.length > 0,
      render: () => {
        const splitName = Planner.SPLIT_NAMES[ob.days.length] || 'Elige al menos 1 día';
        return `
          <div class="small muted" style="font-weight:650;margin-bottom:6px">Objetivo principal</div>
          ${Object.entries(Planner.GOALS).map(([k, g]) => opt('goal', k, g.icon, g.n, {
            salud: 'Moverte mejor y sentirte bien',
            fuerza: 'Más fuerza en menos repeticiones',
            hipertrofia: 'Más masa muscular',
            perder_grasa: 'Fuerza + circuitos metabólicos',
            resistencia: 'Más repeticiones, menos descanso',
            habilidades: 'Pino, L-sit, front lever...',
          }[k])).join('')}
          <div class="small muted" style="font-weight:650;margin:12px 0 6px">También me interesa</div>
          <div class="chips" style="margin-bottom:18px">${chip('interests', 'habilidades', 'Habilidades', true)}${chip('interests', 'movilidad', 'Movilidad', true)}${chip('interests', 'cardio', 'Cardio extra', true)}</div>
          <div class="small muted" style="font-weight:650;margin-bottom:6px">¿Qué días puedes entrenar?</div>
          <div class="chips days-row" style="margin-bottom:8px">${Planner.DAYS_S.map((d, i) => chip('days', String(i), d, true, true)).join('')}</div>
          <div class="row between" style="margin:14px 0 6px">
            <span class="small muted" style="font-weight:650">Duración por sesión</span>
            <b id="ob-min-val">${ob.minutes} min</b>
          </div>
          <div class="chips" style="margin-bottom:8px" id="ob-min-chips">${[15, 20, 30, 45, 60].map(m => chip('minutes', String(m), m + "'", false, true)).join('')}</div>
          <div class="range-wrap"><input type="range" min="10" max="90" step="5" value="${ob.minutes}" data-act="ob-min-range" aria-label="Duración por sesión en minutos"></div>
          <div class="card tight" style="background:var(--bg2);margin-top:10px" id="ob-split-preview">
            <div class="small"><b>${esc(splitName)}</b></div>
            <div class="tiny muted">${ob.days.length} día(s)/semana · ~${ob.minutes} min/sesión${ob.days.length >= 5 ? ' · Al empezar se recomiendan 3–4 días' : ''}</div>
          </div>`;
      },
    },
    {
      id: 'lifestyle',
      title: 'Estilo de vida',
      render: () => `
        <div class="small muted" style="font-weight:650;margin-bottom:6px">Preferencia alimentaria</div>
        <div class="chips" style="margin-bottom:14px">${Object.entries(Wellness.DIETS).map(([k, d]) => chip('dietPref', k, `${d.icon} ${d.label}`)).join('')}</div>
        <div class="small muted" style="font-weight:650;margin-bottom:6px">Comidas al día</div>
        <div class="chips" style="margin-bottom:14px">${[3, 4, 5].map(n => chip('mealsPerDay', String(n), `${n} comidas`, false, true)).join('')}</div>
        <div class="small muted" style="font-weight:650;margin-bottom:6px">Objetivo de sueño</div>
        <div class="chips" style="margin-bottom:14px">${[7, 7.5, 8, 8.5, 9].map(h => chip('sleepTarget', String(h), `${h} h`, false, true)).join('')}</div>
        <label class="field"><span>Hora habitual de despertar</span><input type="time" data-bind="wakeTime" value="${esc(ob.wakeTime || '07:30')}"></label>
        <div class="small muted" style="font-weight:650;margin:14px 0 6px">Material disponible</div>
        ${renderPresetGrid(ob.equipment, 'ob-preset')}
        <div class="tiny muted" style="font-weight:650;margin:10px 0 6px">Ajuste fino (opcional)</div>
        <div class="chips" style="margin-bottom:14px">${EQUIPMENT.map(e => chip('equipment', e.id, `${e.icon} ${e.name.split(' (')[0]}`, true)).join('')}</div>
        <div class="small muted" style="font-weight:650;margin-bottom:6px">Lesiones o molestias (opcional)</div>
        <div class="chips" style="margin-bottom:8px">${LIMITS_OPTS.map(([id, ico, label]) => chip('limits', id, `${ico} ${label}`, true)).join('')}</div>
        <p class="tiny muted" style="margin-top:10px">Si tienes dolor persistente, consulta con un profesional sanitario.</p>`,
    },
    {
      id: 'summary',
      title: 'Tu plan',
      render: () => {
        const first = !S().profile;
        const p = obToProfile(ob);
        const pv = Planner.generate(p, first ? null : S().plan);
        const guide = Wellness.portionGuide(p, true);
        const sched = Wellness.calcSleepSchedule(ob.wakeTime, ob.sleepTarget);
        const diet = Wellness.DIETS[ob.dietPref] || Wellness.DIETS.omnivora;
        return `
          <p class="muted small">Este es tu punto de partida. Podrás cambiar días, tiempos y hábitos cuando quieras sin perder tu progreso.</p>
          <div class="card"><h3>Nivel inicial</h3>${levelBars(pv.levels)}</div>
          <div class="card">
            <h3>${esc(pv.split)}</h3>
            ${pv.days.map(d => `<div class="row between small" style="padding:7px 0;border-bottom:1px solid var(--line)"><span><b>${Planner.DAYS[d.weekday]}</b> · ${esc(d.name)}</span><span class="muted">~${Planner.estimateMin(d)} min</span></div>`).join('')}
          </div>
          <div class="card">
            <h3>Comida, agua y sueño</h3>
            <div class="small stack">
              <div><b>Alimentación:</b> ${diet.icon} ${esc(diet.label)} · ${ob.mealsPerDay} comidas/día</div>
              <div><b>Hidratación:</b> ${guide.waterGlasses} vasos/día (~${guide.waterL.toFixed(1)} L)</div>
              <div><b>Descanso:</b> meta ${ob.sleepTarget} h · acostarse sobre las <b>${esc(sched.bed)}</b></div>
            </div>
          </div>`;
      },
    },
  ];

  function renderOnboarding() {
    const step = OB_STEPS[obStep];
    const total = OB_STEPS.length - 1;
    const editing = !!S().profile;
    const canNext = !step.valid || step.valid();
    return `
      ${obStep > 0 ? `<div class="top"><button class="icon-btn" data-act="ob-back" aria-label="Atrás">←</button><div class="grow"><div class="small muted">Paso ${obStep} de ${total}</div><h2 style="margin:0">${step.title}</h2></div>${editing ? '<button class="icon-btn" data-act="ob-cancel" aria-label="Cancelar">✕</button>' : ''}</div><div class="ob-progress"><div style="width:${obStep / total * 100}%"></div></div>` : ''}
      ${step.render()}
      <div class="ob-nav">${obStep === 0 ? '<button class="btn primary lg" data-act="ob-next">Empezar</button>' : obStep === total ? `<button class="btn primary lg" data-act="ob-finish">${editing ? 'Guardar cambios' : 'Crear mi rutina'}</button>` : `<button class="btn primary lg" data-act="ob-next" ${canNext ? '' : 'disabled'}>Siguiente</button>`}</div>`;
  }

  function finishOnboarding() {
    const st = S();
    const first = !st.profile;
    const p = obToProfile(ob);
    st.profile = p;
    st.wellness.dietPref = Wellness.DIETS[ob.dietPref] ? ob.dietPref : 'omnivora';
    st.wellness.mealsPerDay = [3, 4, 5].includes(+ob.mealsPerDay) ? +ob.mealsPerDay : 4;
    st.wellness.sleepTarget = Math.min(10, Math.max(6, Math.round((+ob.sleepTarget || 8) * 2) / 2));
    st.wellness.wakeTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(ob.wakeTime) ? ob.wakeTime : '07:30';
    st.plan = Planner.generate(p, first ? null : st.plan);
    st.todayAdapt = null;
    if (first && p.weight) st.body.push({ date: Date.now(), kg: p.weight });
    Store.save();
    ob = null;
    view = first ? 'home' : 'plan';
    window.scrollTo(0, 0);
    render();
    toast(first ? '¡Rutina creada!' : 'Cambios guardados');
  }

  /* ================= INICIO ================= */
  function weekStrip() {
    const st = S();
    const ws = U.weekStart(Date.now());
    const today = U.todayIdx();
    const byDay = new Map((st.plan?.days || []).map(d => [d.weekday, d]));
    return `
      <div class="row between" style="margin-bottom:8px;padding:0 2px">
        <h3 style="margin:0">Esta semana</h3>
        <button class="link" data-act="open-schedule">Editar horario</button>
      </div>
      <div class="week">${Planner.DAYS_S.map((d, i) => {
        const t0 = ws + i * 864e5;
        const done = st.sessions.some(s => s.date >= t0 && s.date < t0 + 864e5);
        const pd = byDay.get(i);
        const mins = pd ? (pd.targetMinutes || Planner.getDayTargetMin(st.profile, i)) : null;
        return `<button class="week-day" data-act="open-schedule" aria-label="${Planner.DAYS[i]}${pd ? `, ${mins} minutos` : ', descanso'}">
          <span class="d">${d}</span>
          <span class="dot ${done ? 'done' : pd ? 'plan' : ''} ${i === today ? 'today' : ''}">${done ? '✓' : new Date(t0).getDate()}</span>
          <span class="wmin">${pd ? `${mins}'` : '–'}</span>
        </button>`;
      }).join('')}</div>`;
  }

  function stats() {
    const ss = S().sessions;
    const weekAgo = U.weekStart(Date.now());
    let streak = 0;
    let w = U.weekStart(Date.now());
    const has = t => ss.some(s => s.date >= t && s.date < t + 7 * 864e5);
    if (!has(w)) w -= 7 * 864e5;
    while (has(w)) { streak++; w -= 7 * 864e5; }
    let reps = 0;
    for (const s of ss) for (const e of s.entries) for (const x of e.sets) if (x.done && x.reps) reps += x.reps;
    return {
      total: ss.length,
      week: ss.filter(s => s.date >= weekAgo).length,
      streak,
      reps,
      minutes: Math.round(ss.reduce((a, s) => a + (s.duration || 0), 0) / 60),
    };
  }

  function viewHome() {
    const st = S();
    const p = st.profile, plan = st.plan;
    const today = U.todayIdx();
    const h = new Date().getHours();
    const hello = h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
    const di = plan.days.findIndex(d => d.weekday === today);
    const doneToday = st.sessions.find(s => U.dayStart(s.date) === U.dayStart(Date.now()));
    const quickMins = [15, 20, 30, 45, 60];
    const quickList = typeof Planner.QUICK_WORKOUTS !== 'undefined' ? Planner.QUICK_WORKOUTS : [];
    const restQuickIds = ['movilidad_express', 'core_acero', 'espalda_postura'];
    const restQuicks = restQuickIds.map(id => quickList.find(q => q.id === id)).filter(Boolean);
    const hasEquip = (p.equipment || []).length > 0;
    const isRestDay = !st.active && !doneToday && di < 0;

    if (st.active) {
      const activeName = st.active.day?.name || plan.days[st.active.dayIndex]?.name || 'Sesión';
      hero = `<div class="card hero"><div class="phase">Entrenamiento en curso</div><h2>${esc(activeName)}</h2><p class="muted small">Tienes una sesión a medias.</p><div class="row"><button class="btn primary grow" data-act="resume">Continuar</button><button class="btn ghost" data-act="discard-active">Descartar</button></div></div>`;
    } else if (doneToday) {
      hero = `<div class="card hero"><div class="phase">Hoy</div><h2>✓ Sesión completada</h2><p class="muted">${esc(doneToday.dayName)} · ${U.fmt(doneToday.duration)} · ${doneToday.entries.reduce((a, e) => a + e.sets.filter(x => x.done).length, 0)} series</p><p class="small" style="margin:0">Descansa, hidrátate y come bien. Mañana más.</p></div>`;
    } else if (di >= 0) {
      const info = resolveDay(di);
      const d = info.day;
      const warmMin = Planner.mobMin(d.warmup);
      const coolMin = Planner.mobMin(d.cooldown);
      const mainMin = Math.max(1, info.estMin - warmMin - coolMin);
      const badges = [
        info.adapt?.light ? '<span class="adapted-badge">Suave</span>' : '',
        info.adapt?.noEquip ? '<span class="adapted-badge noeq">Sin material</span>' : '',
      ].filter(Boolean).join('');
      hero = `<div class="card hero">
        <div class="row between wrap" style="gap:6px;margin-bottom:4px">
          <div class="phase" style="margin:0">${info.adapt ? 'Hoy · sesión adaptada' : 'Hoy toca'}</div>
          ${badges ? `<div class="row wrap" style="gap:6px">${badges}</div>` : ''}
        </div>
        <h2>${esc(d.name)}</h2>
        <p class="muted small">~${info.estMin} min reales${info.adapt ? ` · habitual ${info.baseTarget} min` : ''}</p>
        <div class="flow">
          <span>Calentamiento<br><b>${warmMin} min</b></span>
          <span>${d.items.length} ejerc.${d.finisher ? ' + fin.' : ''}<br><b>${mainMin} min</b></span>
          <span>Estiramientos<br><b>${coolMin} min</b></span>
        </div>
        <div class="tiny muted" style="font-weight:650;margin-bottom:5px">Tiempo disponible hoy</div>
        <div class="time-pills" role="group" aria-label="Duración para hoy">
          ${quickMins.map(m => `<button class="time-pill ${info.activeTarget === m ? 'on' : ''}" data-act="today-min" data-d="${di}" data-m="${m}" aria-pressed="${info.activeTarget === m}">${m}'</button>`).join('')}
          <button class="time-pill ${!quickMins.includes(info.activeTarget) || info.adapt?.light || info.adapt?.noEquip ? 'on' : ''}" data-act="today-time-sheet" data-d="${di}" aria-label="Ajustar tiempo exacto, modo suave y sin material">${ICO.gear}</button>
        </div>
        ${hasEquip ? `<div class="chip-row" style="margin-bottom:12px">
          <button class="chip ${info.adapt?.noEquip ? 'on' : ''}" data-act="toggle-noeq" data-d="${di}" aria-pressed="${!!info.adapt?.noEquip}">🏠 Sin material hoy</button>
        </div>` : ''}
        <div class="row wrap" style="gap:6px;margin-bottom:14px">${d.items.map(it => `<span class="badge">${esc(EX[it.exId]?.n || it.exId)}</span>`).join('')}</div>
        <button class="btn primary lg block" data-act="start-today" data-d="${di}">▶ Empezar entrenamiento</button>
        <div class="center" style="margin-top:6px"><button class="link" data-act="move-day" data-d="${di}">Mover a otro día</button></div>
      </div>`;
    } else {
      const next = plan.days.slice().sort((a, b) => ((a.weekday - today + 7) % 7) - ((b.weekday - today + 7) % 7))[0];
      hero = `<div class="card hero">
        <div class="phase">Hoy</div>
        <h2>Día de descanso</h2>
        <p class="muted small">Próxima sesión: <b>${Planner.DAYS[next.weekday]}</b> · ${esc(next.name)} (~${Planner.estimateMin(next)} min)</p>
        <p class="small">Caminar, estirar o hacer movilidad suave te ayuda a recuperar mejor.</p>
        <div class="row" style="margin-top:10px">
          <button class="btn primary grow" data-act="pick-day">Entrenar hoy</button>
          <button class="btn ghost grow" data-act="open-schedule">Cambiar mis días</button>
        </div>
      </div>`;
    }

    const quickBlock = isRestDay
      ? `<div class="section-title row between"><span>Sesiones rápidas · 0 material</span><button class="link small" data-act="open-quick">Ver todas (${quickList.length})</button></div>
         <div class="quick-grid">${restQuicks.map(q => `<button class="quick-card" data-act="start-quick" data-id="${esc(q.id)}">
           <div class="quick-head">
             <span class="quick-ico" aria-hidden="true">${q.icon}</span>
             <span class="grow"><b>${esc(q.n)}</b><span class="quick-meta">${q.mins} min · ${esc(q.tag)}</span></span>
             <span class="quick-play" aria-hidden="true">▶</span>
           </div>
         </button>`).join('')}</div>`
      : `<button class="card tight row between quick-banner" data-act="open-quick">
           <span class="grow small"><b>⚡ Sesiones rápidas sin material</b><span class="tiny muted" style="display:block">De 8 a 15 min · movilidad, core, postura o HIIT</span></span>
           <span class="quick-link">Ver ${quickList.length} ›</span>
         </button>`;

    const s = stats();
    const recos = Planner.recommendations(p, plan, st.sessions, st.wellness);
    const lastChanges = (st.sessions[st.sessions.length - 1]?.changes || []).filter(c => !c.applied);
    const showInstall = !st.settings.hideInstall && !((window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone);

    return `
      <div class="top"><div><div class="small muted">${new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</div><h1>${hello}${p.name ? ', ' + esc(p.name) : ''}</h1></div></div>
      ${hero}
      ${Wellness.renderRecoveryBanner(di >= 0, !!doneToday)}
      ${quickBlock}
      <div class="card tight">${weekStrip()}</div>
      ${Wellness.renderHomeCard()}
      ${showInstall ? '<div class="card tight row"><div class="grow small"><b>Instálala en tu móvil</b><div class="muted">Icono propio y uso sin conexión.</div></div><button class="btn sm primary" data-act="go-install">Cómo</button><button class="icon-btn" data-act="hide-install" aria-label="Ocultar aviso">✕</button></div>' : ''}
      <div class="stats"><div class="stat"><b>${s.week}/${plan.days.length}</b><span>Esta semana</span></div><div class="stat"><b>${s.streak}</b><span>Semanas seguidas</span></div><div class="stat"><b>${s.total}</b><span>Sesiones</span></div></div>
      ${lastChanges.length ? `<div class="card"><h3>Progresión sugerida</h3>${lastChanges.map(changeHtml).join('')}<button class="btn primary block sm" data-act="apply-changes">Aplicar cambios</button></div>` : ''}
      <div class="section-title row between"><span>Recomendaciones para ti</span><button class="link small" data-act="all-recos">Ver todas</button></div>
      <div class="card tight">${recos.slice(0, 4).map(recoHtml).join('')}</div>`;
  }

  const recoHtml = r => `<div class="reco"><div class="ico">${r.icon}</div><div class="grow"><b>${esc(r.title)}</b><p>${esc(r.text)}</p></div></div>`;
  function changeHtml(c) {
    const ico = c.kind === 'up' ? '⬆️' : '⬇️';
    const to = c.to ? ` → <b>${esc(EX[c.to].n)}</b>` : '';
    return `<div class="change"><span>${ico}</span><span class="grow">${esc(c.name)}${to}${c.note ? `<div class="tiny muted">${esc(c.note)}</div>` : ''}${c.kind === 'down' ? '<div class="tiny muted">Dos sesiones por debajo del objetivo: bajamos un nivel para consolidar.</div>' : ''}</span>${c.applied ? '<span class="badge acc">Aplicado</span>' : ''}</div>`;
  }

  function allRecos() {
    const st = S();
    const recos = Planner.recommendations(st.profile, st.plan, st.sessions, st.wellness);
    const cats = [...new Set(recos.map(r => r.cat))];
    openSheet(`<div class="sheet-head"><h2>Recomendaciones</h2><button class="icon-btn" data-act="close" aria-label="Cerrar">✕</button></div>
      ${cats.map(c => `<div class="section-title">${c}</div><div class="card tight">${recos.filter(r => r.cat === c).map(recoHtml).join('')}</div>`).join('')}
      <p class="tiny muted">Recomendaciones generales basadas en tu perfil. No sustituyen el consejo de un médico, fisioterapeuta o dietista-nutricionista.</p>`);
  }

  function renderPickDayHtml() {
    const st = S();
    const plan = st.plan;
    const opts = [null, 15, 20, 30, 45, 60];
    return `<div class="sheet-head"><h2>¿Qué sesión haces hoy?</h2><button class="icon-btn" data-act="close" aria-label="Cerrar">✕</button></div>
      <div class="small muted" style="font-weight:650;margin-bottom:6px">Duración para hoy</div>
      <div class="chips" style="margin-bottom:14px">${opts.map(m => `<button class="chip ${pickDur === m ? 'on' : ''}" data-act="pick-dur" data-m="${m ?? ''}">${m == null ? 'Normal' : m + ' min'}</button>`).join('')}</div>
      <div class="list">${plan.days.map((d, i) => {
        const target = pickDur != null ? pickDur : (d.targetMinutes || Planner.getDayTargetMin(st.profile, d.weekday));
        const est = pickDur != null
          ? Planner.estimateMin(Planner.adaptDayForToday(d, pickDur, st.profile, plan.levels))
          : Planner.estimateMin(d);
        return `<button class="li" data-act="start-picked" data-d="${i}"><div class="grow"><b>${esc(d.name)}</b><div class="meta">${Planner.DAYS[d.weekday]} · ${d.items.length} ejercicios · ~${est} min${pickDur != null ? ` (ajustado a ${target}')` : ''}</div></div><span class="chev">▶</span></button>`;
      }).join('')}</div>`;
  }

  function pickDay() {
    pickDur = null;
    openSheet(renderPickDayHtml(), 'pick-day');
  }

  function openQuickWorkoutsSheet() {
    const list = typeof Planner.QUICK_WORKOUTS !== 'undefined' ? Planner.QUICK_WORKOUTS : [];
    const html = `
      <div class="sheet-head"><div><h2 style="margin-bottom:2px">Sesiones rápidas</h2><div class="small muted">100% sin material · listas en 1 toque</div></div><button class="icon-btn" data-act="close" aria-label="Cerrar">✕</button></div>
      <div class="quick-grid">${list.map(q => `<div class="quick-card sheet-mode">
        <div class="quick-head">
          <span class="quick-ico" aria-hidden="true">${q.icon}</span>
          <div class="grow">
            <b>${esc(q.n)}</b>
            <div class="quick-tags"><span class="badge acc">0 material</span> <span class="badge">${q.mins} min</span> <span class="badge sleep">${esc(q.tag)}</span></div>
          </div>
        </div>
        <p class="small muted" style="margin:6px 0 10px">${esc(q.desc)}</p>
        <button class="btn primary sm block" data-act="start-quick" data-id="${esc(q.id)}">▶ Empezar (${q.mins} min)</button>
      </div>`).join('')}</div>`;
    openSheet(html, 'quick');
  }

  /* ================= RUTINA Y BIBLIOTECA ================= */
  function levelBars(L) {
    const fams = ['push_h', 'push_v', 'dips', 'pull_v', 'pull_h', 'squat', 'hinge', 'core_a'];
    return fams.map(f => `<div class="lvlbar"><span>${FAMILIES[f].name}</span><div class="bar"><div style="width:${L[f] * 10}%;background:${FAMILIES[f].color}"></div></div><b>${L[f]}</b></div>`).join('') + '<p class="tiny muted" style="margin:8px 0 0">Nivel 1–3 principiante · 4–6 intermedio · 7–10 avanzado</p>';
  }

  function itemRow(it, di, ii) {
    const ex = EX[it.exId];
    return `<button class="li" data-act="ex" data-id="${ex.id}" data-d="${di}" data-i="${ii}">
      <div class="thumb">${Fig.svg(ex.id)}</div>
      <div class="grow"><b>${esc(ex.n)}</b> ${it.role === 'skill' ? '<span class="badge l3">Skill</span>' : ''}<div class="meta">${it.sets} × ${U.targetText(it, ex)} · descanso ${it.rest}s</div><span class="badge ${U.lvlCls(ex.lvl)}">Nv ${ex.lvl} · ${LEVEL_NAMES(ex.lvl)}</span></div>
      <span class="chev">›</span></button>`;
  }

  function filteredLibrary() {
    const p = S().profile;
    const q = normText(ui.libQuery.trim());
    let list = EXERCISES.slice();
    if (ui.libFam !== 'all') list = list.filter(e => e.fam === ui.libFam);
    if (ui.libLvl !== 'all') list = list.filter(e => LEVEL_NAMES(e.lvl) === ui.libLvl);
    if (ui.libNoEq) list = list.filter(e => !(e.eq && e.eq.length));
    if (ui.libMine) list = list.filter(e => Planner.hasEq(e, p.equipment));
    if (q) {
      list = list.filter(e => {
        const hay = normText(`${e.n} ${e.musc || ''} ${e.desc || ''} ${FAMILIES[e.fam]?.name || ''}`);
        return hay.includes(q);
      });
    }
    const famOrder = Object.keys(FAMILIES);
    list.sort((a, b) => (a.fam === b.fam ? a.lvl - b.lvl : famOrder.indexOf(a.fam) - famOrder.indexOf(b.fam)));
    return list;
  }

  function renderLibraryRows(list) {
    if (!list.length) {
      return '<div class="li" style="flex-direction:column;align-items:flex-start;gap:8px;cursor:default"><span class="muted small">No hay ejercicios con estos filtros.</span><button class="btn sm ghost" data-act="lib-reset">Limpiar filtros</button></div>';
    }
    return list.map(e => {
      const noEq = (e.eq || []).length === 0;
      return `<button class="li" data-act="ex" data-id="${e.id}"><div class="thumb">${Fig.svg(e.id)}</div><div class="grow"><b>${esc(e.n)}</b><div class="meta">${FAMILIES[e.fam].name}</div><div class="row wrap" style="gap:4px;margin-top:3px"><span class="badge ${U.lvlCls(e.lvl)}">Nv ${e.lvl}</span>${noEq ? '<span class="badge acc">Sin material</span>' : ''}</div></div><span class="chev">›</span></button>`;
    }).join('');
  }

  function updateLibraryDom() {
    const list = filteredLibrary();
    const cnt = $('#lib-count');
    if (cnt) cnt.textContent = `Mostrando ${list.length} de ${EXERCISES.length} ejercicios`;
    const box = $('#lib-list');
    if (box) {
      box.innerHTML = renderLibraryRows(list);
      Fig.activate(box);
    }
    const clr = $('#lib-search-clear');
    if (clr) clr.classList.toggle('hidden', !ui.libQuery);
  }

  function viewPlan() {
    const st = S();
    const plan = st.plan;
    const seg = `<div class="seg" role="tablist" aria-label="Secciones de rutina">
      <button class="seg-btn ${ui.planSub === 'plan' ? 'on' : ''}" role="tab" aria-selected="${ui.planSub === 'plan'}" data-act="plan-sub" data-v="plan">Mi rutina</button>
      <button class="seg-btn ${ui.planSub === 'library' ? 'on' : ''}" role="tab" aria-selected="${ui.planSub === 'library'}" data-act="plan-sub" data-v="library">Biblioteca (${EXERCISES.length})</button>
    </div>`;

    if (ui.planSub === 'library') {
      const list = filteredLibrary();
      const c = (k, v, l) => `<button class="chip ${ui[k] === v ? 'on' : ''}" data-act="lib" data-k="${k}" data-v="${v}">${l}</button>`;
      return `
        <div class="top"><div><div class="small muted">${EXERCISES.length} ejercicios · 20 de movilidad</div><h1>Rutina</h1></div></div>
        ${seg}
        <div class="search-box">
          <span class="search-ico">${ICO.search}</span>
          <input type="search" id="lib-search" placeholder="Buscar ejercicio o músculo..." value="${esc(ui.libQuery)}" autocomplete="off" aria-label="Buscar ejercicios">
          <button class="search-clear ${ui.libQuery ? '' : 'hidden'}" id="lib-search-clear" data-act="lib-clear" aria-label="Limpiar búsqueda">${ICO.x}</button>
        </div>
        <div class="chips" style="margin-bottom:8px">${c('libFam', 'all', 'Todos')}${Object.entries(FAMILIES).map(([k, f]) => c('libFam', k, f.short)).join('')}</div>
        <div class="chips" style="margin-bottom:8px">${c('libLvl', 'all', 'Todos los niveles')}${['Principiante', 'Intermedio', 'Avanzado'].map(l => c('libLvl', l, l)).join('')}</div>
        <div class="row between wrap" style="gap:8px;margin:6px 0 12px">
          <div class="chip-row">
            <button class="chip ${ui.libNoEq ? 'on' : ''}" data-act="lib-noeq" aria-pressed="${ui.libNoEq}">✨ Sin material</button>
            <button class="chip ${ui.libMine ? 'on' : ''}" data-act="lib-mine" aria-pressed="${ui.libMine}">🎒 Solo con mi material</button>
          </div>
          <span class="tiny muted" id="lib-count">Mostrando ${list.length} de ${EXERCISES.length} ejercicios</span>
        </div>
        <div class="list" id="lib-list">${renderLibraryRows(list)}</div>`;
    }

    const today = U.todayIdx();
    const byDay = new Map(plan.days.map(d => [d.weekday, d]));
    const quickCount = (typeof Planner.QUICK_WORKOUTS !== 'undefined' ? Planner.QUICK_WORKOUTS.length : 6);
    return `
      <div class="top"><div><div class="small muted">${plan.days.length} días/semana · ${esc(Planner.GOALS[st.profile.goal].n)}</div><h1>Rutina</h1></div></div>
      ${seg}
      <div class="card">
        <div class="row between">
          <div><h3 style="margin:0">${esc(plan.split)}</h3><div class="tiny muted">Horario y tiempos por día</div></div>
        </div>
        <div class="sched-strip">${Planner.DAYS_S.map((ltr, w) => {
          const pd = byDay.get(w);
          const mins = pd ? (pd.targetMinutes || Planner.getDayTargetMin(st.profile, w)) : null;
          return `<div class="sched-day ${pd ? 'on' : ''} ${w === today ? 'today' : ''}"><b>${ltr}</b><span>${pd ? `${mins}'` : '–'}</span></div>`;
        }).join('')}</div>
        <button class="btn ghost block sm" data-act="open-schedule">${ICO.edit} Editar días y tiempos</button>
      </div>
      <button class="card tight row between quick-banner" data-act="open-quick">
        <span class="grow small"><b>⚡ Sesiones rápidas sin material</b><span class="tiny muted" style="display:block">${quickCount} sesiones de 8 a 15 min sin tocar tu plan</span></span>
        <span class="quick-link">Ver ${quickCount} ›</span>
      </button>
      ${plan.days.map((d, i) => {
        const open = ui.openDay === i || (ui.openDay == null && d.weekday === today);
        const targetMin = d.targetMinutes || Planner.getDayTargetMin(st.profile, d.weekday);
        const adapt = d.weekday === today ? getTodayAdapt(i) : null;
        return `<div class="card tight">
          <button class="row between" style="width:100%;background:none;border:0;padding:4px;min-height:48px;cursor:pointer;text-align:left" data-act="toggle-day" data-d="${i}">
            <div class="grow">
              <div class="small muted">${Planner.DAYS[d.weekday]}${d.weekday === today ? ' · <span class="badge sleep">Hoy</span>' : ''}${adapt ? ` <span class="adapted-badge">Hoy ${adapt.minutes}'${adapt.light ? ' suave' : ''}${adapt.noEquip ? ' sin mat.' : ''}</span>` : ''}</div>
              <h3 style="margin:2px 0">${esc(d.name)}</h3>
              <div class="small muted">${d.items.length} ejercicios · ~${Planner.estimateMin(d)} min</div>
            </div>
            <span class="muted" style="font-size:13px">${open ? '▲' : '▼'}</span>
          </button>
          ${open ? `
            <div class="day-actions">
              <button class="btn ghost sm" data-act="day-time-sheet" data-d="${i}">${ICO.clock} Tiempo (${targetMin} min)</button>
              <button class="btn ghost sm" data-act="move-day" data-d="${i}">${ICO.calendar} Mover día</button>
            </div>
            <div class="block-title">1 · Calentamiento <span class="muted">~${Planner.mobMin(d.warmup)} min</span></div>
            <div class="list">${d.warmup.map(id => mobRow(id, 'calentamiento')).join('')}</div>
            <div class="block-title">2 · Entrenamiento</div>
            <div class="list">${d.items.map((it, ii) => itemRow(it, i, ii)).join('')}</div>
            ${d.finisher ? `<div style="background:var(--bg2);border-radius:12px;padding:10px 12px;margin:10px 0 4px"><b>Finisher</b> <span class="small muted">${d.finisher.rounds} rondas · ${d.finisher.work}s trabajo / ${d.finisher.rest}s descanso</span><div class="small" style="margin-top:2px">${d.finisher.ids.map(id => EX[id]?.n || id).join(' → ')}</div></div>` : ''}
            <div class="block-title">3 · Estiramientos <span class="muted">~${Planner.mobMin(d.cooldown)} min</span></div>
            <div class="list">${d.cooldown.map(id => mobRow(id, 'estiramiento')).join('')}</div>
            <button class="btn primary block" style="margin-top:12px" data-act="start-today" data-d="${i}">▶ Empezar ${adapt ? `sesión adaptada (${adapt.minutes}')` : 'esta sesión'}</button>` : ''}
        </div>`;
      }).join('')}
      <div class="section-title">Tus niveles</div>
      <div class="card">${levelBars(plan.levels)}</div>
      <div class="row"><button class="btn ghost grow" data-act="open-schedule">Editar horario</button><button class="btn ghost grow" data-act="regen">Regenerar rutina</button></div>`;
  }

  /* -------- Ficha de ejercicio -------- */
  function exerciseSheet(id, di, ii) {
    const st = S();
    const ex = EX[id];
    const p = st.profile;
    const ctx = di != null && ii != null ? { di: +di, ii: +ii } : null;
    const fam = EXERCISES.filter(e => e.fam === ex.fam).sort((a, b) => a.lvl - b.lvl);
    const hist = Planner.entriesFor(st.sessions, id);
    const best = hist.reduce((m, e) => Math.max(m, ...e.sets.filter(x => x.done).map(Planner.setVal)), 0);
    const eqNames = (ex.eq || []).map(r => r.split('|').map(x => EQUIPMENT.find(e => e.id === x)?.name.split(' (')[0]).join(' o ')).join(' + ') || 'Sin material';
    const isNoEq = (ex.eq || []).length === 0;
    const item = ctx ? st.plan.days[ctx.di]?.items[ctx.ii] : null;
    const html = `
      <div class="sheet-head"><div><h2 style="margin-bottom:4px">${esc(ex.n)}</h2><div class="row wrap" style="gap:4px"><span class="badge ${U.lvlCls(ex.lvl)}">Nivel ${ex.lvl} · ${LEVEL_NAMES(ex.lvl)}</span><span class="badge">${FAMILIES[ex.fam].name}</span>${isNoEq ? '<span class="badge acc">Sin material</span>' : ''}</div></div><button class="icon-btn" data-act="close" aria-label="Cerrar">✕</button></div>
      <div class="fig-hero">${Fig.svg(id, { animate: true, marks: cueMarks(ex.cues) })}<div class="tiny muted center">Los números señalan los puntos clave de la lista</div></div>
      ${item && item.exId === id ? `<div class="card tight row between"><span><b>${item.sets} × ${U.targetText(item, ex)}</b></span><span class="muted small">Descanso ${item.rest}s</span></div>` : ''}
      <p>${esc(ex.desc)}</p>
      <p class="small"><b>Músculos:</b> <span class="muted">${esc(ex.musc)}</span><br><b>Material:</b> <span class="muted">${esc(eqNames)}</span></p>
      ${ex.homeTip ? `<div class="home-tip"><b>💡 En casa sin material</b><p>${esc(ex.homeTip)}</p></div>` : ''}
      <h4>Postura correcta</h4>${keyList(ex.cues)}
      ${safeList(ex.safe)}
      <h4>Errores comunes</h4><ul class="cues bad">${ex.err.map(c => `<li>${esc(c)}</li>`).join('')}</ul>
      ${hist.length ? `<h4>Tu historial</h4><div class="card tight">${lineChart(hist.slice(-12).map(e => ({ l: new Date(e.date).getDate() + '/' + (new Date(e.date).getMonth() + 1), y: Math.max(...e.sets.filter(x => x.done).map(Planner.setVal)), y2: e.sets.reduce((a, x) => a + (x.done ? Planner.setVal(x) : 0), 0) })))}<div class="legend"><span><i></i>Mejor serie</span><span><i class="b"></i>Total</span></div><p class="small" style="margin:8px 0 0">Récord: <b class="pr">${best} ${ex.type === 'time' ? 's' : 'reps'}</b> · ${hist.length} sesiones</p></div>` : ''}
      <h4>Progresión (${FAMILIES[ex.fam].name})</h4>
      <div class="list ladder">${fam.map(e => {
        const ok = Planner.allowed(e, p);
        const eNoEq = (e.eq || []).length === 0;
        const why = !Planner.hasEq(e, p.equipment) ? 'Falta material' : !ok ? 'No recomendado por tus limitaciones' : '';
        return `<div class="li ${e.id === id ? 'cur' : ''} ${ok ? '' : 'locked'}" data-act="ex" data-id="${e.id}" ${ctx ? `data-d="${ctx.di}" data-i="${ctx.ii}" data-preview="1"` : ''}>
          <div class="thumb">${Fig.svg(e.id)}</div><div class="grow"><b>${esc(e.n)}</b><div class="meta">Nivel ${e.lvl}${eNoEq ? ' · Sin material' : ''}${why ? ' · ' + why : ''}</div></div>
          ${ctx && item && ok && e.id !== item.exId ? `<button class="btn sm primary" data-act="swap" data-id="${e.id}" data-d="${ctx.di}" data-i="${ctx.ii}">Usar</button>` : e.id === item?.exId ? '<span class="badge acc">Actual</span>' : ''}</div>`;
      }).join('')}</div>`;
    if (ui.sheet === 'ex') refreshSheet(html); else openSheet(html, 'ex');
  }

  /* ================= EDITORES DE HORARIO, TIEMPO Y DÍAS ================= */
  function schedulePreviewList(d) {
    const st = S();
    const days = d.days.slice().sort((a, b) => a - b);
    const sameCount = days.length === st.plan.days.length;
    const splitKeys = Planner.SPLITS[days.length] || [];
    return days.map((w, idx) => {
      const m = d.perDay ? clampMin(d.dayMinutes[w] || d.minutes) : d.minutes;
      const name = sameCount
        ? (st.plan.days[idx]?.name || Planner.DAY_TPL[splitKeys[idx]]?.n || 'Sesión')
        : (Planner.DAY_TPL[splitKeys[idx]]?.n || 'Sesión');
      return `<div class="row between small" style="padding:5px 0;border-bottom:1px solid var(--line)"><span><b>${Planner.DAYS[w]}</b> · ${esc(name)}</span><span class="muted">${m} min</span></div>`;
    }).join('');
  }

  function renderScheduleSheetHtml() {
    const d = schedDraft;
    const days = d.days.slice().sort((a, b) => a - b);
    const splitName = Planner.SPLIT_NAMES[days.length] || '';
    const chips = [15, 20, 30, 45, 60, 75];
    return `
      <div class="sheet-head"><h2>Días y tiempos</h2><button class="icon-btn" data-act="close" aria-label="Cerrar">✕</button></div>
      <div class="small muted" style="font-weight:650;margin-bottom:6px">Días disponibles</div>
      <div class="chips days-row" style="margin-bottom:8px">
        ${Planner.DAYS_S.map((ltr, i) => `<button class="chip day ${days.includes(i) ? 'on' : ''}" data-act="sched-day" data-w="${i}" aria-pressed="${days.includes(i)}">${ltr}</button>`).join('')}
      </div>
      <p class="tiny muted" style="margin:0 0 14px"><b>${esc(splitName)}</b> · Tus niveles actuales se conservan.</p>
      <div class="row between" style="margin-bottom:6px">
        <span class="small muted" style="font-weight:650">Duración base</span>
        <b id="sched-min-val">${d.minutes} min</b>
      </div>
      <div class="chips" style="margin-bottom:6px" id="sched-min-chips">
        ${chips.map(m => `<button class="chip ${d.minutes === m ? 'on' : ''}" data-act="sched-min" data-m="${m}">${m}'</button>`).join('')}
      </div>
      <div class="range-wrap"><input type="range" min="10" max="90" step="5" value="${d.minutes}" data-act="sched-range" aria-label="Duración base en minutos"></div>
      <button class="toggle-row ${d.perDay ? 'on' : ''}" data-act="sched-perday" aria-pressed="${d.perDay}">
        <span class="grow"><b>Tiempo distinto según el día</b><span class="tiny muted" style="display:block">Ideal si entre semana tienes menos tiempo</span></span>
        <span class="switch" aria-hidden="true"></span>
      </button>
      ${d.perDay ? `<div style="background:var(--bg2);border-radius:12px;padding:6px 12px;margin-bottom:14px">
        ${days.map(w => {
          const val = clampMin(d.dayMinutes[w] || d.minutes);
          return `<div class="day-step-row">
            <b class="small">${Planner.DAYS[w]}</b>
            <div class="day-step-ctrl">
              <button class="icon-btn" data-act="sched-dstep" data-w="${w}" data-delta="-5" aria-label="Menos 5 minutos">−</button>
              <b id="sched-dval-${w}">${val} min</b>
              <button class="icon-btn" data-act="sched-dstep" data-w="${w}" data-delta="5" aria-label="Más 5 minutos">+</button>
            </div>
          </div>`;
        }).join('')}
      </div>` : ''}
      <div class="small muted" style="font-weight:650;margin:8px 0 4px">Vista previa de tu semana</div>
      <div id="sched-preview" style="background:var(--bg2);border-radius:12px;padding:6px 12px;margin-bottom:16px">${schedulePreviewList(d)}</div>
      <button class="btn primary lg block" data-act="sched-save">Guardar cambios</button>`;
  }

  function openScheduleSheet() {
    const p = S().profile;
    const rawDM = { ...(p.dayMinutes || {}) };
    schedDraft = {
      days: [...(p.days || [0, 2, 4])].sort((a, b) => a - b),
      minutes: clampMin(p.minutes || 45),
      perDay: Object.keys(rawDM).length > 0,
      dayMinutes: rawDM,
    };
    openSheet(renderScheduleSheetHtml(), 'schedule');
  }

  function dayTimePreviewText(di, mins, light, noEquip) {
    const st = S();
    const baseDay = st.plan.days[di];
    const adapted = Planner.adaptDayForToday(baseDay, mins, st.profile, st.plan.levels, { light: !!light, noEquip: !!noEquip });
    return `~${Planner.estimateMin(adapted)} min reales · ${adapted.items.length} ejercicios${adapted.finisher ? ' + finisher' : ''}${light ? ' · sin finisher' : ''}${noEquip ? ' · sin material' : ''}`;
  }

  function renderTimeSheetHtml() {
    const d = timeDraft;
    const baseDay = S().plan.days[d.di];
    const chips = [15, 20, 30, 45, 60, 75];
    const isToday = d.scope === 'today';
    return `
      <div class="sheet-head"><div><h2 style="margin-bottom:2px">${isToday ? 'Tiempo disponible hoy' : `Duración · ${Planner.DAYS[baseDay.weekday]}`}</h2><div class="small muted">${esc(baseDay.name)}</div></div><button class="icon-btn" data-act="close" aria-label="Cerrar">✕</button></div>
      <div class="row between" style="margin-bottom:6px">
        <span class="small muted" style="font-weight:650">Minutos objetivo</span>
        <b id="ts-min-val">${d.minutes} min</b>
      </div>
      <div class="chips" style="margin-bottom:8px" id="ts-min-chips">
        ${chips.map(m => `<button class="chip ${d.minutes === m ? 'on' : ''}" data-act="ts-min" data-m="${m}">${m}'</button>`).join('')}
      </div>
      <div class="range-wrap"><input type="range" min="10" max="90" step="5" value="${d.minutes}" data-act="ts-range" aria-label="Minutos objetivo"></div>
      ${isToday ? `<button class="toggle-row ${d.light ? 'on' : ''}" data-act="ts-light" aria-pressed="${d.light}">
        <span class="grow"><b>Modo suave (menos series, sin finisher)</b><span class="tiny muted" style="display:block">Ideal para recuperar o entrenar con menos energía</span></span>
        <span class="switch" aria-hidden="true"></span>
      </button>
      <button class="toggle-row ${d.noEquip ? 'on' : ''}" data-act="ts-noeq" aria-pressed="${d.noEquip}">
        <span class="grow"><b>Entrenar sin material hoy</b><span class="tiny muted" style="display:block">Adapta los ejercicios a variantes sin equipo</span></span>
        <span class="switch" aria-hidden="true"></span>
      </button>` : ''}
      <div class="card tight" style="background:var(--bg2);margin:8px 0 16px" id="ts-preview">
        <div class="small"><b>Vista previa:</b> ${dayTimePreviewText(d.di, d.minutes, isToday && d.light, isToday && d.noEquip)}</div>
      </div>
      ${isToday
        ? `<div class="stack">
            <button class="btn primary lg block" data-act="ts-save-today">Aplicar solo hoy</button>
            <button class="btn ghost block" data-act="ts-save-weekday">Guardar para todos los ${pluralWeekday(baseDay.weekday)}</button>
          </div>`
        : `<button class="btn primary lg block" data-act="ts-save-weekday">Guardar duración</button>`}`;
  }

  function openDayTimeSheet(di) {
    const st = S();
    const d = st.plan.days[di];
    if (!d) return;
    timeDraft = {
      scope: 'day',
      di,
      minutes: clampMin(d.targetMinutes || Planner.getDayTargetMin(st.profile, d.weekday)),
      light: false,
      noEquip: false,
    };
    openSheet(renderTimeSheetHtml(), 'time-sheet');
  }

  function openTodayTimeSheet(di) {
    const info = resolveDay(di);
    if (!info) return;
    timeDraft = {
      scope: 'today',
      di,
      minutes: clampMin(info.activeTarget),
      light: !!info.adapt?.light,
      noEquip: !!info.adapt?.noEquip,
    };
    openSheet(renderTimeSheetHtml(), 'time-sheet');
  }

  function openMoveDaySheet(di) {
    const st = S();
    const curDay = st.plan.days[di];
    if (!curDay) return;
    const byW = new Map(st.plan.days.map((d, idx) => [d.weekday, { d, idx }]));
    openSheet(`
      <div class="sheet-head"><div><h2 style="margin-bottom:2px">Mover sesión</h2><div class="small muted">${esc(curDay.name)} (${Planner.DAYS[curDay.weekday]})</div></div><button class="icon-btn" data-act="close" aria-label="Cerrar">✕</button></div>
      <p class="small muted" style="margin-bottom:12px">Elige un día libre para moverla, o uno ocupado para intercambiar las dos sesiones.</p>
      <div class="list">${Planner.DAYS.map((name, w) => {
        const occ = byW.get(w);
        const isSelf = w === curDay.weekday;
        return `<button class="li ${isSelf ? 'cur-day' : ''}" data-act="${isSelf ? 'close' : 'move-day-do'}" data-d="${di}" data-w="${w}">
          <div class="grow"><b>${name}</b><div class="meta">${isSelf ? 'Día actual' : occ ? `Ocupado · ${esc(occ.d.name)} (intercambiar)` : 'Libre'}</div></div>
          ${isSelf ? '<span class="badge acc">Actual</span>' : '<span class="chev">›</span>'}
        </button>`;
      }).join('')}</div>`, 'move-day');
  }

  /* ================= BIENESTAR ================= */
  function viewWellness() {
    return Wellness.renderView();
  }

  /* ================= PROGRESO ================= */
  function lineChart(pts) {
    if (!pts.length) return '<p class="muted small">Sin datos todavía.</p>';
    const W = 320, H = 150, pl = 28, pr = 8, pt = 10, pb = 22;
    const ys = pts.flatMap(p => [p.y, p.y2 ?? p.y]);
    let mn = Math.min(...ys), mx = Math.max(...ys);
    if (mn === mx) { mn -= 1; mx += 1; }
    mn = Math.max(0, mn - (mx - mn) * 0.1);
    const X = i => pl + (pts.length === 1 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (pts.length - 1));
    const Y = v => pt + (1 - (v - mn) / (mx - mn)) * (H - pt - pb);
    const path = k => pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(p[k]).toFixed(1)).join('');
    const ticks = [mn, (mn + mx) / 2, mx];
    const step = Math.ceil(pts.length / 6);
    return `<svg class="chart" viewBox="0 0 ${W} ${H}">${ticks.map(t => `<line class="grid" x1="${pl}" x2="${W - pr}" y1="${Y(t)}" y2="${Y(t)}"/><text x="${pl - 4}" y="${Y(t) + 3}" text-anchor="end">${Math.round(t * 10) / 10}</text>`).join('')}
      ${pts[0].y2 != null ? `<path class="ln2" d="${path('y2')}"/>` : ''}<path class="ln" d="${path('y')}"/>
      ${pts.map((p, i) => `<circle class="pt" cx="${X(i)}" cy="${Y(p.y)}" r="3"/>${i % step === 0 || i === pts.length - 1 ? `<text x="${X(i)}" y="${H - 6}" text-anchor="middle">${p.l}</text>` : ''}`).join('')}</svg>`;
  }
  function barChart(vals, labels, target) {
    const W = 320, H = 130, pb = 20, mx = Math.max(target || 0, ...vals, 1);
    const bw = (W - 10) / vals.length;
    const ty = 8 + (1 - target / mx) * (H - pb - 8);
    return `<svg class="chart" style="height:130px" viewBox="0 0 ${W} ${H}">${target ? `<line class="grid" x1="0" x2="${W}" y1="${ty}" y2="${ty}" stroke-dasharray="4 3"/>` : ''}${vals.map((v, i) => { const h = v / mx * (H - pb - 8); return `<rect class="barr" x="${5 + i * bw + 4}" y="${H - pb - h}" width="${bw - 8}" height="${Math.max(h, 1)}" rx="4" opacity="${v ? 1 : .25}"/><text x="${5 + i * bw + bw / 2}" y="${H - 6}" text-anchor="middle">${labels[i]}</text>`; }).join('')}</svg>`;
  }

  function viewProgress() {
    const st = S();
    const s = stats();
    const ss = st.sessions;
    const weeks = [];
    const w0 = U.weekStart(Date.now());
    for (let i = 9; i >= 0; i--) {
      const t = w0 - i * 7 * 864e5;
      weeks.push({ v: ss.filter(x => x.date >= t && x.date < t + 7 * 864e5).length, l: new Date(t).getDate() + '/' + (new Date(t).getMonth() + 1) });
    }
    const exIds = [...new Set(ss.flatMap(x => x.entries.filter(e => e.sets.some(y => y.done)).map(e => e.exId)))];
    if (!ui.progEx || !exIds.includes(ui.progEx)) ui.progEx = exIds[0] || null;
    const hist = ui.progEx ? Planner.entriesFor(ss, ui.progEx) : [];
    const exP = ui.progEx ? EX[ui.progEx] : null;
    const body = st.body.slice().sort((a, b) => a.date - b.date);
    const vol = Planner.weeklyVolume(st.plan, st.sessions);
    const paths = Planner.progressionPaths(st.profile, st.plan, ui.progNoEq);
    const stateMarks = { done: '✓', cur: '●', next: '→', locked: '·' };
    return `
      <div class="top"><h1>Progreso</h1></div>
      <div class="stats"><div class="stat"><b>${s.total}</b><span>Sesiones</span></div><div class="stat"><b>${s.minutes}</b><span>Minutos</span></div><div class="stat"><b>${s.reps}</b><span>Repeticiones</span></div></div>
      <div class="card"><h3>Sesiones por semana</h3>${barChart(weeks.map(w => w.v), weeks.map(w => w.l), st.plan.days.length)}<p class="tiny muted" style="margin:0">Línea discontinua: objetivo semanal (${st.plan.days.length})</p></div>
      <div class="card">
        <h3>Equilibrio muscular semanal</h3>
        ${vol.groups.map(g => {
          const pct = g.planned > 0 ? Math.min(100, Math.round(g.done / g.planned * 100)) : (g.done > 0 ? 100 : 0);
          return `<div class="vol-row">
            <div class="vol-head"><b>${esc(g.n)}</b><span class="tiny muted">${g.done}/${g.planned} series</span></div>
            <div class="vol-bar" role="progressbar" aria-valuenow="${g.done}" aria-valuemin="0" aria-valuemax="${Math.max(g.planned, g.done, 1)}" aria-label="${esc(g.n)}"><div style="width:${pct}%;background:${g.color}"></div></div>
          </div>`;
        }).join('')}
        <p class="vol-insight">${esc(vol.insight)}</p>
      </div>
      <div class="card prog-card">
        <div class="row between wrap" style="gap:8px;margin-bottom:6px">
          <h3 style="margin:0">Mapa de progresiones</h3>
          <button class="chip sm-chip ${ui.progNoEq ? 'on' : ''}" data-act="prog-noeq" aria-pressed="${ui.progNoEq}">Solo sin material</button>
        </div>
        <div class="prog-legend tiny muted"><span>✓ Dominado</span><span>● Actual</span><span>→ Siguiente</span></div>
        <div class="prog-map">${paths.map(path => `<div class="prog-row">
          <div class="prog-head"><b>${esc(path.name)}</b><span class="badge">Nv ${path.curLvl}</span></div>
          <div class="prog-nodes">${path.steps.length ? path.steps.map(step => `<button class="prog-node ${step.state}" data-act="ex" data-id="${esc(step.id)}" aria-label="${esc(step.n)}, nivel ${step.lvl}">
            <span class="prog-node-top"><span class="prog-lvl">Nv ${step.lvl}</span><span aria-hidden="true">${stateMarks[step.state] || '·'}</span></span>
            <span class="prog-node-name">${esc(step.n)}</span>
          </button>`).join('') : '<span class="tiny muted">No hay variantes sin material disponibles con tus limitaciones.</span>'}</div>
        </div>`).join('')}</div>
      </div>
      <div class="card"><h3>Evolución por ejercicio</h3>
        ${exIds.length ? `<select data-act="prog-ex">${exIds.map(id => `<option value="${id}" ${id === ui.progEx ? 'selected' : ''}>${esc(EX[id].n)}</option>`).join('')}</select>
        <div style="margin-top:10px">${lineChart(hist.slice(-15).map(e => ({ l: new Date(e.date).getDate() + '/' + (new Date(e.date).getMonth() + 1), y: Math.max(...e.sets.filter(x => x.done).map(Planner.setVal)), y2: e.sets.reduce((a, x) => a + (x.done ? Planner.setVal(x) : 0), 0) })))}</div>
        <div class="legend"><span><i></i>Mejor serie (${exP.type === 'time' ? 's' : 'reps'})</span><span><i class="b"></i>Total sesión</span></div>` : '<p class="muted small">Completa tu primera sesión para ver gráficas de cada ejercicio.</p>'}
      </div>
      <div class="card"><h3>Peso corporal</h3>
        <div class="row"><input type="number" inputmode="decimal" step="0.1" id="bw" placeholder="kg" class="grow"><button class="btn primary" data-act="add-weight">Añadir</button></div>
        ${body.length >= 2 ? `<div style="margin-top:10px">${lineChart(body.slice(-20).map(b => ({ l: new Date(b.date).getDate() + '/' + (new Date(b.date).getMonth() + 1), y: b.kg })))}</div>` : ''}
        ${body.length ? `<p class="small muted" style="margin:8px 0 0">Último: <b>${body[body.length - 1].kg} kg</b>${body.length >= 2 ? ` · Cambio total: ${(body[body.length - 1].kg - body[0].kg).toFixed(1)} kg` : ''}</p>` : ''}
      </div>
      ${Wellness.renderProgressCard()}
      <div class="section-title">Historial</div>
      ${ss.length ? `<div class="list">${ss.slice().reverse().map(x => `<button class="li" data-act="session" data-id="${x.id}"><div class="grow"><b>${esc(x.dayName)}</b><div class="meta">${U.dateStr(x.date)} · ${U.fmt(x.duration)} · ${x.entries.reduce((a, e) => a + e.sets.filter(y => y.done).length, 0)} series ${['', '😫', '😓', '🙂', '😀', '🤩'][x.feeling || 0] || ''}</div></div><span class="chev">›</span></button>`).join('')}</div>` : '<div class="card muted small">Aún no hay sesiones registradas.</div>'}`;
  }

  function sessionSheet(id) {
    const s = S().sessions.find(x => x.id === id);
    if (!s) return;
    openSheet(`<div class="sheet-head"><div><h2 style="margin-bottom:2px">${esc(s.dayName)}</h2><div class="small muted">${new Date(s.date).toLocaleString('es-ES', { dateStyle: 'full', timeStyle: 'short' })}</div></div><button class="icon-btn" data-act="close" aria-label="Cerrar">✕</button></div>
      <div class="stats"><div class="stat"><b>${U.fmt(s.duration)}</b><span>Duración</span></div><div class="stat"><b>${s.entries.reduce((a, e) => a + e.sets.filter(y => y.done).length, 0)}</b><span>Series</span></div><div class="stat"><b>${['–', '😫', '😓', '🙂', '😀', '🤩'][s.feeling || 0]}</b><span>Sensación</span></div></div>
      <div class="list">${s.entries.map(e => { const ex = EX[e.exId]; return `<div class="li"><div class="thumb">${Fig.svg(e.exId)}</div><div class="grow"><b>${esc(ex.n)}</b><div class="meta">Objetivo ${e.target[0]}–${e.target[1]}${ex.type === 'time' ? ' s' : ''}</div><div>${e.sets.map(x => x.done ? `<span class="badge acc">${Planner.setVal(x)}${ex.type === 'time' ? 's' : ''}</span>` : '<span class="badge">–</span>').join(' ')}</div></div></div>`; }).join('')}</div>
      ${s.finisher ? '<p class="small" style="margin-top:10px">Finisher completado</p>' : ''}
      ${s.changes?.length ? `<h4 style="margin-top:14px">Cambios de nivel</h4>${s.changes.map(changeHtml).join('')}` : ''}
      ${s.notes ? `<h4 style="margin-top:14px">Notas</h4><p class="muted">${esc(s.notes)}</p>` : ''}
      <button class="btn danger block" style="margin-top:14px" data-act="del-session" data-id="${s.id}">Eliminar sesión</button>`);
  }

  /* ================= PERFIL (con hojas directas de 1 paso) ================= */
  function openBasicsSheet() {
    const p = S().profile;
    profileDraft = { name: p.name || '', sex: p.sex || '', age: p.age, weight: p.weight, height: p.height };
    openSheet(renderBasicsSheetHtml(), 'prof-basics');
  }
  function renderBasicsSheetHtml() {
    const d = profileDraft;
    const valid = d.age >= 12 && d.age <= 95 && d.weight >= 30 && d.weight <= 250 && d.height >= 120 && d.height <= 230;
    return `<div class="sheet-head"><h2>Datos básicos</h2><button class="icon-btn" data-act="close" aria-label="Cerrar">✕</button></div>
      <label class="field"><span>Nombre</span><input type="text" data-pbind="name" value="${esc(d.name)}" placeholder="Opcional" maxlength="30"></label>
      <div class="small muted" style="font-weight:650;margin-bottom:6px">Sexo</div>
      <div class="chips" style="margin-bottom:14px">${[['m', 'Hombre'], ['f', 'Mujer'], ['x', 'Prefiero no decirlo']].map(([v, l]) => `<button class="chip ${d.sex === v ? 'on' : ''}" data-act="pd-set" data-k="sex" data-v="${v}">${l}</button>`).join('')}</div>
      <div class="grid3">
        <label class="field"><span>Edad</span><input type="number" inputmode="numeric" min="12" max="95" data-pbind="age" value="${d.age}"></label>
        <label class="field"><span>Peso (kg)</span><input type="number" inputmode="decimal" min="30" max="250" step="0.5" data-pbind="weight" value="${d.weight}"></label>
        <label class="field"><span>Altura (cm)</span><input type="number" inputmode="numeric" min="120" max="230" data-pbind="height" value="${d.height}"></label>
      </div>
      <div class="bmi" id="pd-bmi">${bmiHtml(d)}</div>
      <button class="btn primary lg block" id="pd-basics-save" data-act="pd-save-basics" ${valid ? '' : 'disabled'}>Guardar datos</button>`;
  }

  function openGoalSheet() {
    const p = S().profile;
    profileDraft = { goal: p.goal, interests: [...(p.interests || [])] };
    openSheet(renderGoalSheetHtml(), 'prof-goal');
  }
  function renderGoalSheetHtml() {
    const d = profileDraft;
    return `<div class="sheet-head"><h2>Objetivo</h2><button class="icon-btn" data-act="close" aria-label="Cerrar">✕</button></div>
      <p class="small muted" style="margin-bottom:10px">Al guardar se actualizan series, repeticiones y descansos conservando tus niveles y ejercicios.</p>
      ${Object.entries(Planner.GOALS).map(([k, g]) => `<button class="opt ${d.goal === k ? 'on' : ''}" data-act="pd-set" data-k="goal" data-v="${k}"><span class="ico">${g.icon}</span><span class="grow"><b>${g.n}</b></span><span class="check">${d.goal === k ? '✓' : ''}</span></button>`).join('')}
      <div class="small muted" style="font-weight:650;margin:12px 0 6px">También me interesa</div>
      <div class="chips" style="margin-bottom:16px">${[['habilidades', 'Habilidades'], ['movilidad', 'Movilidad'], ['cardio', 'Cardio extra']].map(([v, l]) => `<button class="chip ${d.interests.includes(v) ? 'on' : ''}" data-act="pd-tog" data-k="interests" data-v="${v}">${l}</button>`).join('')}</div>
      <button class="btn primary lg block" data-act="pd-save-goal">Guardar objetivo</button>`;
  }

  function openEquipmentSheet() {
    const p = S().profile;
    profileDraft = { equipment: [...(p.equipment || [])] };
    openSheet(renderEquipmentSheetHtml(), 'prof-eq');
  }
  function renderEquipmentSheetHtml() {
    const d = profileDraft;
    return `<div class="sheet-head"><h2>Material disponible</h2><button class="icon-btn" data-act="close" aria-label="Cerrar">✕</button></div>
      <p class="small muted" style="margin-bottom:10px">Elige un perfil rápido o afina cada elemento. Si quitas material necesario, tus ejercicios se adaptarán conservando el nivel.</p>
      ${renderPresetGrid(d.equipment, 'prof-preset')}
      <div class="tiny muted" style="font-weight:650;margin:12px 0 6px">Ajuste fino (opcional)</div>
      ${EQUIPMENT.map(e => {
        const on = d.equipment.includes(e.id);
        return `<button class="opt ${on ? 'on' : ''}" data-act="pd-tog" data-k="equipment" data-v="${e.id}"><span class="ico">${e.icon}</span><span class="grow"><b>${e.name}</b></span><span class="check">${on ? '✓' : ''}</span></button>`;
      }).join('')}
      <button class="btn primary lg block" style="margin-top:8px" data-act="pd-save-eq">Guardar material</button>`;
  }

  function openLimitsSheet() {
    const p = S().profile;
    profileDraft = { limits: [...(p.limits || [])] };
    openSheet(renderLimitsSheetHtml(), 'prof-lim');
  }
  function renderLimitsSheetHtml() {
    const d = profileDraft;
    return `<div class="sheet-head"><h2>Limitaciones o molestias</h2><button class="icon-btn" data-act="close" aria-label="Cerrar">✕</button></div>
      <p class="small muted" style="margin-bottom:10px">Si algún ejercicio actual no es recomendable para estas zonas, se cambiará conservando tus niveles.</p>
      ${LIMITS_OPTS.map(([id, ico, label]) => {
        const on = d.limits.includes(id);
        return `<button class="opt ${on ? 'on' : ''}" data-act="pd-tog" data-k="limits" data-v="${id}"><span class="ico">${ico}</span><span class="grow"><b>${label}</b></span><span class="check">${on ? '✓' : ''}</span></button>`;
      }).join('')}
      <button class="btn primary lg block" style="margin-top:8px" data-act="pd-save-lim">Guardar limitaciones</button>`;
  }

  function viewProfile() {
    const st = S();
    const p = st.profile, set = st.settings, w = st.wellness;
    const b = Planner.bmi(p);
    const E = Planner.energy(p);
    const diet = Wellness.DIETS[w.dietPref] || Wellness.DIETS.omnivora;
    const hasCustomTimes = Object.keys(p.dayMinutes || {}).length > 0;
    const daysSummary = `${p.days.map(d => Planner.DAYS_S[d]).join(' ')} · ${hasCustomTimes ? 'variable' : p.minutes + ' min'}`;
    const tog = (k, l, sub) => `<button class="opt ${set[k] ? 'on' : ''}" data-act="setting" data-k="${k}"><span class="grow"><b>${l}</b>${sub ? `<span class="small muted">${sub}</span>` : ''}</span><span class="check">${set[k] ? '✓' : ''}</span></button>`;
    const row = (act, l, v) => `<button class="li" data-act="${act}"><span class="grow">${l}</span><span class="muted small" style="text-align:right">${v}</span><span class="chev">›</span></button>`;

    return `
      <div class="top"><h1>Perfil</h1></div>
      <div class="card hero"><h2>${esc(p.name || 'Atleta')}</h2><p class="muted small" style="margin:0">${p.age} años · ${p.weight} kg · ${p.height} cm · IMC ${b ? b.toFixed(1) : '–'} (${Planner.bmiLabel(b)})</p>${E ? `<p class="small" style="margin:6px 0 0">Gasto estimado ${E.tdee} kcal/día · Proteína ${E.prot[0]}–${E.prot[1]} g</p>` : ''}</div>
      <div class="list" style="margin-bottom:14px">
        ${row('prof-basics', 'Datos básicos', `${p.weight} kg · ${p.height} cm`)}
        ${row('open-schedule', 'Días y tiempos de entreno', daysSummary)}
        ${row('prof-diet', 'Comida y sueño', `${esc(diet.label)} · ${w.mealsPerDay} com. · ${w.sleepTarget} h`)}
        ${row('prof-goal', 'Objetivo', esc(Planner.GOALS[p.goal].n))}
        ${row('prof-eq', 'Material', p.equipment.length ? p.equipment.length + ' elementos' : 'Solo mi cuerpo (0 material)')}
        ${row('prof-lim', 'Limitaciones', p.limits.length ? p.limits.length + ' zonas' : 'Ninguna')}
      </div>
      <div class="list" style="margin-bottom:14px">
        <button class="li" data-act="edit-profile" data-step="2"><span class="grow">Test de nivel / Recalibrar</span><span class="muted small">${p.tests.pushups} flex · ${p.tests.pullups ?? 'sin barra'} dom</span><span class="chev">›</span></button>
        <button class="li" data-act="edit-profile" data-step="0"><span class="grow">Repetir cuestionario inicial</span><span class="chev">›</span></button>
      </div>
      <div class="section-title">Entrenamiento</div>
      ${tog('auto', 'Progresión automática', 'Sube o baja de variante según tus resultados')}
      ${tog('sound', 'Sonidos', 'Pitidos en la cuenta atrás')}
      ${tog('vibrate', 'Vibración', 'Al terminar descansos e intervalos')}
      ${tog('voice', 'Guía por voz', 'Anuncia ejercicios y descansos en voz alta')}
      <label class="field"><span>Cuenta atrás antes de ejercicios por tiempo</span><select data-act="prep">${[3, 5, 10].map(v => `<option value="${v}" ${set.prep === v ? 'selected' : ''}>${v} segundos</option>`).join('')}</select></label>
      <label class="field"><span>Tema</span><select data-act="theme">${[['auto', 'Automático'], ['dark', 'Oscuro'], ['light', 'Claro']].map(([v, l]) => `<option value="${v}" ${set.theme === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="section-title">Instalación</div>
      ${installCard()}
      <div class="section-title">Datos</div>
      <div class="row" style="margin-bottom:10px"><button class="btn ghost grow" data-act="export">Exportar copia</button><label class="btn ghost grow" style="cursor:pointer">Importar<input type="file" accept="application/json" id="importFile" hidden></label></div>
      <button class="btn danger block" data-act="reset">Borrar todos los datos</button>
      <p class="tiny muted center" style="margin-top:20px">Tus datos se guardan solo en este dispositivo. Haz una copia de seguridad de vez en cuando.<br>Esta app no sustituye el consejo médico.</p>`;
  }

  let themeSet = false;
  function applyTheme() {
    const t = S().settings.theme;
    if (t === 'auto') {
      if (themeSet) document.documentElement.removeAttribute('data-theme');
      themeSet = false;
    } else {
      document.documentElement.dataset.theme = t;
      themeSet = true;
    }
  }

  /* ================= EVENTOS ================= */
  function setPath(obj, path, val) {
    const ks = path.split('.');
    let o = obj;
    for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]];
    o[ks[ks.length - 1]] = val;
  }

  const actions = {
    tab: el => go(el.dataset.v),
    'plan-sub': el => { ui.planSub = el.dataset.v === 'library' ? 'library' : 'plan'; render(); },
    mob: el => mobSheet(el.dataset.id),
    install: async () => { if (!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice; } catch (e) { /* noop */ } installEvt = null; render(); },
    'copy-url': () => { try { navigator.clipboard.writeText(APP_URL).then(() => toast('Dirección copiada'), () => toast('Mantén pulsada la dirección para copiarla')); } catch (e) { toast('Mantén pulsada la dirección para copiarla'); } },
    'go-install': () => { go('profile'); setTimeout(() => { const el = document.getElementById('install'); if (el) el.scrollIntoView({ behavior: 'smooth' }); }, 50); },
    'hide-install': () => { S().settings.hideInstall = true; Store.save(); render(); },
    close: () => closeSheet(),

    // Onboarding
    'ob-next': () => { if (obStep < OB_STEPS.length - 1) { obStep++; window.scrollTo(0, 0); render(); } },
    'ob-back': () => { if (obStep > 0) { obStep--; render(); } },
    'ob-cancel': () => { ob = null; render(); },
    'ob-finish': async () => {
      if (S().profile && S().sessions.length && !(await ask('Se actualizará la rutina con tus datos conservando tus niveles e historial.', 'Guardar cambios'))) return;
      finishOnboarding();
    },
    'ob-set': el => {
      const v = el.dataset.num ? +el.dataset.v : el.dataset.v;
      ob[el.dataset.k] = v;
      render();
    },
    'ob-tog': el => {
      const k = el.dataset.k;
      const v = el.dataset.num ? +el.dataset.v : el.dataset.v;
      const arr = ob[k] || (ob[k] = []);
      const i = arr.indexOf(v);
      if (i >= 0) arr.splice(i, 1); else arr.push(v);
      if (k === 'days') arr.sort((a, b) => a - b);
      render();
    },
    'ob-test': el => {
      const k = el.dataset.k;
      ob.tests[k] = el.dataset.v === 'null' ? null : +el.dataset.v;
      render();
    },
    'ob-preset': el => {
      const pr = (typeof EQUIPMENT_PRESETS !== 'undefined' ? EQUIPMENT_PRESETS : []).find(x => x.id === el.dataset.id);
      if (!pr || !ob) return;
      ob.equipment = pr.eq.slice();
      render();
    },

    // Inicio y sesiones
    'today-min': el => {
      const st = S();
      const di = +el.dataset.d;
      const m = clampMin(el.dataset.m);
      const baseDay = st.plan.days[di];
      if (!baseDay) return;
      const prev = getTodayAdapt(di);
      const nextLight = !!prev?.light;
      const nextNoEq = !!prev?.noEquip;
      const baseTarget = baseDay.targetMinutes || Planner.getDayTargetMin(st.profile, baseDay.weekday);
      st.todayAdapt = (m === baseTarget && !nextLight && !nextNoEq)
        ? null
        : { dateKey: U.todayKey(), dayIndex: di, minutes: m, light: nextLight, noEquip: nextNoEq };
      Store.save();
      render();
    },
    'toggle-noeq': el => {
      const st = S();
      const di = el.dataset.d != null ? +el.dataset.d : st.plan.days.findIndex(d => d.weekday === U.todayIdx());
      const baseDay = st.plan.days[di];
      if (!baseDay) return;
      const baseTarget = baseDay.targetMinutes || Planner.getDayTargetMin(st.profile, baseDay.weekday);
      const prev = getTodayAdapt(di);
      const nextNoEq = !prev?.noEquip;
      const nextLight = !!prev?.light;
      const nextMin = prev ? clampMin(prev.minutes) : baseTarget;
      st.todayAdapt = (nextMin === baseTarget && !nextLight && !nextNoEq)
        ? null
        : { dateKey: U.todayKey(), dayIndex: di, minutes: nextMin, light: nextLight, noEquip: nextNoEq };
      Store.save();
      render();
      toast(nextNoEq ? 'Sesión de hoy adaptada sin material' : 'Material habitual restaurado para hoy');
    },
    'open-quick': openQuickWorkoutsSheet,
    'start-quick': el => {
      const st = S();
      const qDay = Planner.buildQuickWorkout(el.dataset.id, st.profile, st.plan?.levels || null);
      if (!qDay) return;
      closeSheet(true);
      Workout.start(-1, qDay);
    },
    'today-time-sheet': el => openTodayTimeSheet(+el.dataset.d),
    'day-time-sheet': el => openDayTimeSheet(+el.dataset.d),
    'move-day': el => openMoveDaySheet(+el.dataset.d),
    'move-day-do': el => {
      const st = S();
      const di = +el.dataset.d;
      const w = +el.dataset.w;
      const hadOther = st.plan.days.some((d, idx) => idx !== di && d.weekday === w);
      Planner.moveDayToWeekday(st.plan, di, w, st.profile);
      st.todayAdapt = null;
      Store.save();
      closeSheet();
      render();
      toast(hadOther ? 'Sesiones intercambiadas' : `Sesión movida al ${Planner.DAYS[w].toLowerCase()}`);
    },
    'open-schedule': openScheduleSheet,
    'adapt-light': () => {
      const st = S();
      const today = U.todayIdx();
      const di = st.plan.days.findIndex(d => d.weekday === today);
      if (di >= 0) {
        const prev = getTodayAdapt(di);
        st.todayAdapt = { dateKey: U.todayKey(), dayIndex: di, minutes: 20, light: true, noEquip: !!prev?.noEquip };
        Store.save();
        if (view !== 'home') go('home'); else render();
        toast('Sesión de hoy adaptada a 20 min suave');
      } else {
        const mobIdx = st.plan.days.findIndex(d => d.mobility);
        const pickIdx = mobIdx >= 0 ? mobIdx : 0;
        const softDay = Planner.adaptDayForToday(st.plan.days[pickIdx], 20, st.profile, st.plan.levels, { light: true });
        closeSheet(true);
        Workout.start(pickIdx, softDay);
      }
    },
    'start-today': el => {
      const di = +el.dataset.d;
      const info = resolveDay(di);
      if (!info) return;
      closeSheet(true);
      Workout.start(di, info.adapt ? info.day : null);
    },
    start: el => { closeSheet(true); Workout.start(+el.dataset.d); },
    'pick-dur': el => {
      pickDur = el.dataset.m ? +el.dataset.m : null;
      refreshSheet(renderPickDayHtml());
    },
    'start-picked': el => {
      const st = S();
      const di = +el.dataset.d;
      const d = st.plan.days[di];
      if (!d) return;
      const custom = pickDur != null ? Planner.adaptDayForToday(d, pickDur, st.profile, st.plan.levels) : null;
      closeSheet(true);
      Workout.start(di, custom);
    },
    resume: () => Workout.resume(),
    'discard-active': async () => { if (await ask('¿Descartar la sesión en curso? Se perderá lo registrado.', 'Descartar', true)) { S().active = null; Store.save(); render(); } },
    'pick-day': pickDay,
    'all-recos': allRecos,
    'apply-changes': () => {
      const st = S();
      const last = st.sessions[st.sessions.length - 1];
      for (const c of last.changes || []) {
        if (c.applied) continue;
        for (const d of st.plan.days) d.items.forEach((it, k) => {
          if (it.exId !== c.exId) return;
          if (c.to) d.items[k] = { ...Planner.prescribe(EX[c.to], st.profile, it.role), sets: it.sets };
          else if (c.kind === 'up') it.target = it.type === 'time' ? [it.target[0] + 5, it.target[1] + 5] : [it.target[0] + 2, it.target[1] + 2];
        });
        if (c.to && st.plan.levels && EX[c.to]) st.plan.levels[EX[c.to].fam] = EX[c.to].lvl;
        c.applied = true;
      }
      Store.save();
      render();
      toast('Rutina actualizada');
    },

    // Editor horario modal
    'sched-day': el => {
      const w = +el.dataset.w;
      const idx = schedDraft.days.indexOf(w);
      if (idx >= 0) {
        if (schedDraft.days.length <= 1) { toast('Debes mantener al menos 1 día'); return; }
        schedDraft.days.splice(idx, 1);
      } else {
        schedDraft.days.push(w);
        schedDraft.days.sort((a, b) => a - b);
      }
      refreshSheet(renderScheduleSheetHtml());
    },
    'sched-min': el => {
      schedDraft.minutes = clampMin(el.dataset.m);
      refreshSheet(renderScheduleSheetHtml());
    },
    'sched-perday': () => {
      schedDraft.perDay = !schedDraft.perDay;
      if (schedDraft.perDay) {
        for (const w of schedDraft.days) {
          if (!schedDraft.dayMinutes[w]) schedDraft.dayMinutes[w] = schedDraft.minutes;
        }
      }
      refreshSheet(renderScheduleSheetHtml());
    },
    'sched-dstep': el => {
      const w = +el.dataset.w;
      const cur = clampMin(schedDraft.dayMinutes[w] || schedDraft.minutes);
      schedDraft.dayMinutes[w] = clampMin(cur + (+el.dataset.delta || 0));
      const lbl = document.getElementById(`sched-dval-${w}`);
      if (lbl) lbl.textContent = `${schedDraft.dayMinutes[w]} min`;
      const prev = document.getElementById('sched-preview');
      if (prev) prev.innerHTML = schedulePreviewList(schedDraft);
    },
    'sched-save': () => {
      const st = S();
      const dm = {};
      if (schedDraft.perDay) {
        for (const w of schedDraft.days) dm[w] = clampMin(schedDraft.dayMinutes[w] || schedDraft.minutes);
      }
      st.plan = Planner.updateSchedule(st.plan, st.profile, {
        days: schedDraft.days,
        minutes: schedDraft.minutes,
        dayMinutes: dm,
      });
      st.todayAdapt = null;
      Store.save();
      closeSheet();
      render();
      toast('Horario actualizado');
    },

    // Editor de tiempo (día o solo hoy)
    'ts-min': el => {
      timeDraft.minutes = clampMin(el.dataset.m);
      refreshSheet(renderTimeSheetHtml());
    },
    'ts-light': () => {
      timeDraft.light = !timeDraft.light;
      refreshSheet(renderTimeSheetHtml());
    },
    'ts-noeq': () => {
      timeDraft.noEquip = !timeDraft.noEquip;
      refreshSheet(renderTimeSheetHtml());
    },
    'ts-save-today': () => {
      const st = S();
      const d = st.plan.days[timeDraft.di];
      if (!d) return;
      const baseTarget = d.targetMinutes || Planner.getDayTargetMin(st.profile, d.weekday);
      st.todayAdapt = (timeDraft.minutes === baseTarget && !timeDraft.light && !timeDraft.noEquip)
        ? null
        : { dateKey: U.todayKey(), dayIndex: timeDraft.di, minutes: timeDraft.minutes, light: !!timeDraft.light, noEquip: !!timeDraft.noEquip };
      Store.save();
      closeSheet();
      render();
      toast(`Sesión de hoy ajustada a ${timeDraft.minutes} min${timeDraft.light ? ' suave' : ''}${timeDraft.noEquip ? ' sin material' : ''}`);
    },
    'ts-save-weekday': () => {
      const st = S();
      const d = st.plan.days[timeDraft.di];
      if (!d) return;
      Planner.updateDayDuration(st.plan, timeDraft.di, timeDraft.minutes, st.profile);
      if (st.todayAdapt && st.todayAdapt.dayIndex === timeDraft.di) st.todayAdapt = null;
      Store.save();
      closeSheet();
      render();
      toast(`Duración guardada (${timeDraft.minutes} min)`);
    },

    // Rutina y biblioteca
    'toggle-day': el => {
      const d = +el.dataset.d;
      const open = ui.openDay === d || (ui.openDay == null && S().plan.days[d].weekday === U.todayIdx());
      ui.openDay = open ? -1 : d;
      render();
    },
    ex: (el, e) => { if (e.target.closest('[data-act="swap"]')) return; exerciseSheet(el.dataset.id, el.dataset.d, el.dataset.i); },
    swap: el => {
      const st = S();
      Planner.swapExercise(st.plan, +el.dataset.d, +el.dataset.i, el.dataset.id, st.profile);
      Store.save();
      exerciseSheet(el.dataset.id, el.dataset.d, el.dataset.i);
      render();
      toast('Variante cambiada');
    },
    regen: async () => {
      if (!(await ask('Se actualizará la rutina con tu perfil actual conservando tus niveles y variantes elegidas. ¿Continuar?', 'Regenerar rutina'))) return;
      const st = S();
      st.plan = Planner.generate(st.profile, st.plan);
      st.todayAdapt = null;
      Store.save();
      render();
      toast('Rutina actualizada');
    },
    lib: el => { ui[el.dataset.k] = el.dataset.v; render(); },
    'lib-mine': () => { ui.libMine = !ui.libMine; render(); },
    'lib-noeq': () => { ui.libNoEq = !ui.libNoEq; render(); },
    'prog-noeq': () => { ui.progNoEq = !ui.progNoEq; render(); },
    'lib-clear': () => {
      ui.libQuery = '';
      const inp = $('#lib-search');
      if (inp) { inp.value = ''; inp.focus(); }
      updateLibraryDom();
    },
    'lib-reset': () => {
      ui.libQuery = '';
      ui.libFam = 'all';
      ui.libLvl = 'all';
      ui.libMine = false;
      ui.libNoEq = false;
      render();
    },

    // Perfil directo
    'prof-basics': openBasicsSheet,
    'prof-diet': () => Wellness.openDietSheet(),
    'prof-goal': openGoalSheet,
    'prof-eq': openEquipmentSheet,
    'prof-lim': openLimitsSheet,
    'pd-set': el => {
      profileDraft[el.dataset.k] = el.dataset.v;
      if (ui.sheet === 'prof-basics') refreshSheet(renderBasicsSheetHtml());
      else if (ui.sheet === 'prof-goal') refreshSheet(renderGoalSheetHtml());
    },
    'pd-tog': el => {
      const k = el.dataset.k, v = el.dataset.v;
      const arr = profileDraft[k] || (profileDraft[k] = []);
      const i = arr.indexOf(v);
      if (i >= 0) arr.splice(i, 1); else arr.push(v);
      if (ui.sheet === 'prof-goal') refreshSheet(renderGoalSheetHtml());
      else if (ui.sheet === 'prof-eq') refreshSheet(renderEquipmentSheetHtml());
      else if (ui.sheet === 'prof-lim') refreshSheet(renderLimitsSheetHtml());
    },
    'pd-save-basics': () => {
      const st = S();
      st.profile.name = String(profileDraft.name || '').trim();
      st.profile.sex = profileDraft.sex || '';
      st.profile.age = +profileDraft.age;
      st.profile.weight = +profileDraft.weight;
      st.profile.height = +profileDraft.height;
      Store.save();
      closeSheet();
      render();
      toast('Datos básicos guardados');
    },
    'pd-save-goal': () => {
      const st = S();
      st.profile.goal = profileDraft.goal;
      st.profile.interests = profileDraft.interests.slice();
      st.plan = Planner.generate(st.profile, st.plan);
      st.todayAdapt = null;
      Store.save();
      closeSheet();
      render();
      toast('Objetivo actualizado');
    },
    'prof-preset': el => {
      const pr = (typeof EQUIPMENT_PRESETS !== 'undefined' ? EQUIPMENT_PRESETS : []).find(x => x.id === el.dataset.id);
      if (!pr || !profileDraft) return;
      profileDraft.equipment = pr.eq.slice();
      refreshSheet(renderEquipmentSheetHtml());
    },
    'pd-save-eq': () => {
      const st = S();
      st.profile.equipment = profileDraft.equipment.slice();
      const changedPlan = hasDisallowedExercise(st.plan, st.profile);
      if (changedPlan) {
        st.plan = Planner.generate(st.profile, st.plan);
        st.todayAdapt = null;
      } else if (st.todayAdapt && !st.profile.equipment.length) {
        st.todayAdapt.noEquip = false;
      }
      Store.save();
      closeSheet();
      render();
      toast(changedPlan ? 'Material guardado y rutina adaptada' : 'Material guardado');
    },
    'pd-save-lim': () => {
      const st = S();
      st.profile.limits = profileDraft.limits.slice();
      const changedPlan = hasDisallowedExercise(st.plan, st.profile);
      if (changedPlan) {
        st.plan = Planner.generate(st.profile, st.plan);
        st.todayAdapt = null;
      }
      Store.save();
      closeSheet();
      render();
      toast(changedPlan ? 'Limitaciones guardadas y rutina adaptada' : 'Limitaciones guardadas');
    },
    'edit-profile': el => { startOnboarding(+el.dataset.step || 0); render(); window.scrollTo(0, 0); },

    // Progreso
    session: el => sessionSheet(el.dataset.id),
    'del-session': async el => {
      if (!(await ask('¿Eliminar esta sesión del historial?', 'Eliminar', true))) return;
      const st = S();
      st.sessions = st.sessions.filter(s => s.id !== el.dataset.id);
      Store.save();
      closeSheet();
      render();
    },
    'add-weight': () => {
      const v = parseFloat(($('#bw').value || '').replace(',', '.'));
      if (!(v > 25 && v < 300)) { toast('Introduce un peso válido'); return; }
      const st = S();
      st.body.push({ date: Date.now(), kg: v });
      st.profile.weight = v;
      Store.save();
      render();
      toast('Peso registrado');
    },

    // Ajustes y datos
    setting: el => { const st = S(); st.settings[el.dataset.k] = !st.settings[el.dataset.k]; Store.save(); render(); },
    export: () => {
      const json = JSON.stringify(S(), null, 2);
      openSheet(`<div class="sheet-head"><h2>Copia de seguridad</h2><button class="icon-btn" data-act="close" aria-label="Cerrar">✕</button></div>
        <p class="small muted">Guarda este texto en un archivo .json o en tus notas. Para restaurarlo, usa «Importar» en el perfil.</p>
        <textarea id="exportTxt" readonly class="mono">${esc(json)}</textarea>
        <div class="row" style="margin-top:10px"><button class="btn primary grow" data-act="copy-export">Copiar</button><button class="btn ghost grow" data-act="download-export">Descargar .json</button></div>`);
    },
    'copy-export': () => {
      const ta = $('#exportTxt');
      const fallback = () => { ta.focus(); ta.select(); try { document.execCommand('copy'); toast('Copiado'); } catch (e) { toast('Selecciona el texto y cópialo'); } };
      try { navigator.clipboard.writeText(ta.value).then(() => toast('Copiado'), fallback); } catch (e) { fallback(); }
    },
    'download-export': () => {
      const blob = new Blob([JSON.stringify(S(), null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `calistenia-copia-${U.todayKey()}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    },
    reset: async () => {
      if (!(await ask('Se borrarán perfil, rutina, bienestar e historial de este dispositivo. No se puede deshacer.', 'Borrar todo', true))) return;
      Store.reset();
      ob = null;
      view = 'home';
      render();
    },
  };

  function bind() {
    document.addEventListener('click', e => {
      const el = e.target.closest('[data-act]');
      if (!el || el.tagName === 'SELECT' || el.tagName === 'INPUT') return;
      const fn = actions[el.dataset.act];
      if (fn) { e.preventDefault(); fn(el, e); }
    });

    document.addEventListener('input', e => {
      const el = e.target;

      // Buscador instantáneo de Biblioteca sin perder foco
      if (el.id === 'lib-search') {
        ui.libQuery = el.value;
        updateLibraryDom();
        return;
      }

      // Deslizador de duración en Onboarding
      if (el.dataset.act === 'ob-min-range' && ob) {
        ob.minutes = clampMin(el.value);
        const mv = $('#ob-min-val');
        if (mv) mv.textContent = `${ob.minutes} min`;
        document.querySelectorAll('#ob-min-chips .chip').forEach(ch => ch.classList.toggle('on', +ch.dataset.v === ob.minutes));
        const sp = $('#ob-split-preview');
        if (sp) sp.innerHTML = `<div class="small"><b>${esc(Planner.SPLIT_NAMES[ob.days.length] || 'Elige al menos 1 día')}</b></div><div class="tiny muted">${ob.days.length} día(s)/semana · ~${ob.minutes} min/sesión${ob.days.length >= 5 ? ' · Al empezar se recomiendan 3–4 días' : ''}</div>`;
        return;
      }

      // Deslizador de duración en editor de horario
      if (el.dataset.act === 'sched-range' && schedDraft) {
        schedDraft.minutes = clampMin(el.value);
        const mv = $('#sched-min-val');
        if (mv) mv.textContent = `${schedDraft.minutes} min`;
        document.querySelectorAll('#sched-min-chips .chip').forEach(ch => ch.classList.toggle('on', +ch.dataset.m === schedDraft.minutes));
        const prev = $('#sched-preview');
        if (prev) prev.innerHTML = schedulePreviewList(schedDraft);
        return;
      }

      // Deslizador de tiempo (hoy o día concreto)
      if (el.dataset.act === 'ts-range' && timeDraft) {
        timeDraft.minutes = clampMin(el.value);
        const mv = $('#ts-min-val');
        if (mv) mv.textContent = `${timeDraft.minutes} min`;
        document.querySelectorAll('#ts-min-chips .chip').forEach(ch => ch.classList.toggle('on', +ch.dataset.m === timeDraft.minutes));
        const prev = $('#ts-preview');
        if (prev) prev.innerHTML = `<div class="small"><b>Vista previa:</b> ${dayTimePreviewText(timeDraft.di, timeDraft.minutes, timeDraft.scope === 'today' && timeDraft.light, timeDraft.scope === 'today' && timeDraft.noEquip)}</div>`;
        return;
      }

      // Hoja de datos básicos en Perfil
      if (el.dataset.pbind && profileDraft) {
        profileDraft[el.dataset.pbind] = el.type === 'number' ? (el.value === '' ? '' : +el.value) : el.value;
        const b = $('#pd-bmi');
        if (b) b.innerHTML = bmiHtml(profileDraft);
        const saveBtn = $('#pd-basics-save');
        if (saveBtn) {
          saveBtn.disabled = !(profileDraft.age >= 12 && profileDraft.age <= 95 && profileDraft.weight >= 30 && profileDraft.weight <= 250 && profileDraft.height >= 120 && profileDraft.height <= 230);
        }
        return;
      }

      // Campos del onboarding
      if (el.dataset.bind && ob) {
        const v = el.type === 'number' ? (el.value === '' ? (el.dataset.bind === 'tests.pullups' ? null : '') : +el.value) : el.value;
        setPath(ob, el.dataset.bind, v);
        if (el.dataset.bind === 'weight' || el.dataset.bind === 'height') {
          const b = $('#bmi');
          if (b) b.innerHTML = bmiHtml();
        }
        if (el.dataset.bind.startsWith('tests.')) {
          const key = el.dataset.bind.slice(6);
          const unit = key === 'plank' ? 's' : 'reps';
          const sum = document.getElementById(`sum-test-${key}`);
          if (sum) sum.textContent = `Ajustar número exacto (${v === null ? 'Sin barra' : v === '' ? 'Sin ajustar' : v + ' ' + unit})`;
          const block = el.closest('.test-block');
          if (block) {
            block.querySelectorAll('[data-act="ob-test"]').forEach(ch => {
              const cv = ch.dataset.v === 'null' ? null : +ch.dataset.v;
              ch.classList.toggle('on', testChipActive(key, cv));
            });
          }
        }
        const nx = document.querySelector('[data-act="ob-next"]');
        const step = OB_STEPS[obStep];
        if (nx && step.valid) nx.disabled = !step.valid();
      }
    });

    document.addEventListener('change', e => {
      const el = e.target;
      const st = S();
      if (el.dataset.act === 'prog-ex') { ui.progEx = el.value; render(); }
      if (el.dataset.act === 'prep') { st.settings.prep = +el.value; Store.save(); }
      if (el.dataset.act === 'theme') { st.settings.theme = el.value; Store.save(); applyTheme(); }
      if (el.id === 'importFile' && el.files[0]) {
        const r = new FileReader();
        r.onload = () => {
          try {
            const data = JSON.parse(r.result);
            if (!data.profile || !data.plan) throw new Error('formato');
            Store.replace(data);
            migrateState();
            applyTheme();
            render();
            toast('Copia importada');
          } catch (err) { toast('Archivo no válido'); }
        };
        r.readAsText(el.files[0]);
      }
    });

    window.addEventListener('popstate', () => {
      if (skipPop) { skipPop = false; return; }
      if (Workout.isOpen()) { Workout.onBack(); return; }
      if (ui.sheet) closeSheet(true);
    });
  }

  function init() {
    applyTheme();
    migrateState();
    bind();
    const h = location.hash.slice(1);
    if (h === 'library') {
      view = 'plan';
      ui.planSub = 'library';
    } else if (['home', 'plan', 'wellness', 'progress', 'profile'].includes(h)) {
      view = h;
    }
    render();
    if (S().active && S().profile) setTimeout(() => toast('Tienes un entrenamiento a medias'), 400);
  }

  return {
    init,
    render,
    go,
    toast,
    ask,
    openSheet,
    closeSheet,
    exerciseSheet,
    changeHtml,
    keyList,
    safeList,
    openScheduleSheet,
  };
})();
