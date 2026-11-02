/*
 * Salud: registro diario de sueño y alimentación, puntuaciones, tendencias y conclusiones.
 * Datos en Store.health = { 'AAAA-MM-DD': { sleep: { h, q, bed, wake }, energy, meals: { des, com, cen, snk }, water, veg } }
 * El sueño de un día es el de la noche anterior (se anota al levantarse).
 */
const Health = (() => {
  const S = () => Store.get();
  const { esc } = U;
  const DAY = 864e5;
  const MEALS = [['des', 'Desayuno'], ['com', 'Comida'], ['cen', 'Cena'], ['snk', 'Picoteo']];
  const MEAL_Q = [['good', 'Sana'], ['ok', 'Normal'], ['bad', 'Poco sana'], ['none', 'No comí']];
  const SLEEP_Q = ['Fatal', 'Mal', 'Normal', 'Bien', 'Genial'];
  const FACES = ['😫', '😕', '😐', '🙂', '😄'];
  let day = null; // fecha que se está viendo

  /* ---------- Datos ---------- */
  const key = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const today = () => key(Date.now());
  const parse = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
  const all = () => (S().health = S().health || {});
  const entry = k => all()[k] || {};
  function edit(k, fn) {
    const h = all();
    const e = h[k] || (h[k] = {});
    fn(e);
    e.ts = Date.now();
    Store.save();
  }
  // Agua para beber (sin contar la de los alimentos): ~30 ml/kg, en vasos de 250 ml
  const waterTarget = () => {
    const w = (S().profile || {}).weight;
    return w ? Math.max(6, Math.min(12, Math.round(w * 30 / 250))) : 8;
  };

  /* ---------- Puntuaciones (0-100) ---------- */
  function sleepScore(e) {
    const s = e.sleep;
    if (!s || (s.h == null && s.q == null)) return null;
    const parts = [];
    if (s.h != null) parts.push([s.h >= 7 && s.h <= 9 ? 100 : s.h < 7 ? Math.max(0, 100 - (7 - s.h) * 25) : Math.max(60, 100 - (s.h - 9) * 15), 0.6]);
    if (s.q != null) parts.push([(s.q - 1) / 4 * 100, 0.4]);
    const w = parts.reduce((a, p) => a + p[1], 0);
    return Math.round(parts.reduce((a, p) => a + p[0] * p[1], 0) / w);
  }
  function foodScore(e) {
    const parts = [];
    const m = e.meals || {};
    const vals = MEALS.map(([k]) => m[k] && m[k].q).filter(q => q && q !== 'none').map(q => ({ good: 100, ok: 65, bad: 25 }[q]));
    if (vals.length) parts.push([vals.reduce((a, b) => a + b, 0) / vals.length, 0.45]);
    const main = ['des', 'com', 'cen'].filter(k => m[k] && m[k].q && m[k].q !== 'none');
    if (main.length) parts.push([Math.min(1, main.filter(k => m[k].prot).length / Math.max(2, main.length)) * 100, 0.2]);
    if (e.water != null) parts.push([Math.min(1, e.water / waterTarget()) * 100, 0.2]);
    if (e.veg != null) parts.push([Math.min(1, e.veg / 5) * 100, 0.15]);
    if (!parts.length) return null;
    const w = parts.reduce((a, p) => a + p[1], 0);
    return Math.round(parts.reduce((a, p) => a + p[0] * p[1], 0) / w);
  }
  function dayScore(e) {
    const v = [sleepScore(e), foodScore(e)].filter(x => x != null);
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
  }
  const label = s => (s == null ? 'Sin datos' : s >= 80 ? 'Muy bien' : s >= 60 ? 'Bien' : s >= 40 ? 'Mejorable' : 'Bajo');

  /* ---------- Resumen de los últimos días ---------- */
  function summary(days = 7) {
    const out = { n: 0, sleepH: [], sleepQ: [], food: [], prot: [], water: [], veg: [], bed: [], energy: [] };
    for (let i = 0; i < days; i++) {
      const e = entry(key(Date.now() - i * DAY));
      if (!e.ts) continue;
      out.n++;
      if (e.sleep && e.sleep.h != null) out.sleepH.push(e.sleep.h);
      if (e.sleep && e.sleep.q != null) out.sleepQ.push(e.sleep.q);
      if (e.sleep && e.sleep.bed) { const [hh, mm] = e.sleep.bed.split(':').map(Number); out.bed.push(((hh < 12 ? hh + 24 : hh) * 60) + mm); }
      const f = foodScore(e); if (f != null) out.food.push(f);
      const m = e.meals || {};
      const main = ['des', 'com', 'cen'].filter(k => m[k] && m[k].q && m[k].q !== 'none');
      if (main.length) out.prot.push(main.filter(k => m[k].prot).length);
      if (e.water != null) out.water.push(e.water);
      if (e.veg != null) out.veg.push(e.veg);
      if (e.energy != null) out.energy.push(e.energy);
    }
    const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
    const sd = a => { if (a.length < 3) return null; const m = avg(a); return Math.sqrt(avg(a.map(x => (x - m) ** 2))); };
    return { n: out.n, days, sleepH: avg(out.sleepH), sleepQ: avg(out.sleepQ), food: avg(out.food), prot: avg(out.prot), water: avg(out.water), veg: avg(out.veg), energy: avg(out.energy), bedSd: sd(out.bed) };
  }

  // Conclusiones a partir del registro (y de las sesiones de entrenamiento)
  function insights() {
    const R = [];
    const sm = summary(14);
    if (sm.n < 3) return [{ icon: '📝', title: 'Registra unos días', text: 'Con 3 o más días anotados verás aquí conclusiones sobre tu sueño, tu alimentación y cómo afectan a tus entrenamientos.' }];
    const wt = waterTarget();
    if (sm.sleepH != null) {
      if (sm.sleepH < 7) R.push({ icon: '😴', title: `Duermes ${sm.sleepH.toFixed(1)} h de media`, text: 'En los últimos 14 días, por debajo de las 7 h recomendadas. Adelantar 30 min la hora de acostarte es el cambio más fácil de mantener.' });
      else R.push({ icon: '✅', title: `Buen descanso: ${sm.sleepH.toFixed(1)} h de media`, text: 'Estás en el rango de 7-9 h que favorece la recuperación muscular.' });
    }
    if (sm.bedSd != null && sm.bedSd > 60) R.push({ icon: '🕰️', title: 'Horario de sueño irregular', text: `Tu hora de acostarte varía ±${Math.round(sm.bedSd)} min. Un horario estable (también el fin de semana) mejora la calidad del sueño.` });
    // Relación sueño - entrenamiento
    const ses = S().sessions.filter(s => Date.now() - s.date < 45 * DAY && s.feeling);
    const good = [], bad = [];
    for (const s of ses) { const e = entry(key(s.date)); if (e.sleep && e.sleep.h != null) (e.sleep.h >= 7 ? good : bad).push(s.feeling); }
    if (good.length >= 2 && bad.length >= 2) {
      const a = good.reduce((x, y) => x + y, 0) / good.length, b = bad.reduce((x, y) => x + y, 0) / bad.length;
      R.push({ icon: '🔗', title: 'Tu sueño se nota en el entreno', text: `Tras dormir 7 h o más valoras tus sesiones con ${a.toFixed(1)}/5; tras dormir menos, con ${b.toFixed(1)}/5.` });
    }
    if (sm.food != null) R.push(sm.food >= 70
      ? { icon: '🥗', title: `Alimentación ${Math.round(sm.food)}/100`, text: 'Buen equilibrio general. Mantén la proteína en cada comida principal.' }
      : { icon: '🥗', title: `Alimentación ${Math.round(sm.food)}/100`, text: 'Hay margen de mejora: empieza por cambiar el picoteo por fruta, yogur o frutos secos y añade verdura a la comida y la cena.' });
    if (sm.prot != null && sm.prot < 2) R.push({ icon: '🥚', title: 'Poca proteína', text: `Incluyes proteína en ${sm.prot.toFixed(1)} comidas al día de media. Intenta que esté en las tres principales (huevos, lácteos, legumbres, carne, pescado o tofu).` });
    if (sm.water != null && sm.water < wt * 0.75) R.push({ icon: '💧', title: `Bebes ${sm.water.toFixed(1)} vasos al día`, text: `Tu objetivo orientativo son ${wt} vasos (250 ml). Deja una botella a la vista y bebe antes de cada comida.` });
    if (sm.veg != null && sm.veg < 4) R.push({ icon: '🍎', title: `${sm.veg.toFixed(1)} raciones de fruta y verdura`, text: 'El objetivo son 5 al día. Una pieza de fruta en el desayuno y verdura en comida y cena ya suman 4-5.' });
    return R;
  }

  /* ---------- Interfaz ---------- */
  function scoreCard(title, s) {
    return `<div class="hs"><span class="hs-t">${title}</span><b>${s == null ? '–' : s}</b><span class="hs-l">${label(s)}</span><div class="hs-bar"><div style="width:${s || 0}%"></div></div></div>`;
  }
  const stepper = (field, val, unit, step) => `<div class="hstep"><button data-h="step" data-f="${field}" data-d="-${step}" aria-label="Menos">−</button><div><b>${val == null ? '–' : val}</b><span>${unit}</span></div><button data-h="step" data-f="${field}" data-d="${step}" aria-label="Más">+</button></div>`;

  function trends() {
    const pts = [];
    for (let i = 13; i >= 0; i--) {
      const t = Date.now() - i * DAY, e = entry(key(t));
      pts.push({ l: new Date(t).getDate() + '/' + (new Date(t).getMonth() + 1), h: e.sleep && e.sleep.h != null ? e.sleep.h : 0, f: foodScore(e) });
    }
    const W = 320, H = 140, pb = 20, top = 8, mx = 10;
    const bw = (W - 10) / pts.length;
    const Y = v => top + (1 - v / mx) * (H - pb - top);
    const band = `<rect x="0" y="${Y(9)}" width="${W}" height="${Y(7) - Y(9)}" class="band"/>`;
    const bars = pts.map((p, i) => `<rect class="barr" x="${5 + i * bw + 3}" y="${Y(p.h)}" width="${bw - 6}" height="${Math.max(0, H - pb - Y(p.h))}" rx="3" opacity="${p.h ? 1 : .15}"/>${i % 2 === 1 ? `<text x="${5 + i * bw + bw / 2}" y="${H - 6}" text-anchor="middle">${p.l}</text>` : ''}`).join('');
    const sleepSvg = `<svg class="chart" viewBox="0 0 ${W} ${H}">${band}<text x="${W - 2}" y="${Y(9) - 3}" text-anchor="end">7-9 h</text>${bars}</svg>`;
    const fp = pts.map((p, i) => ({ ...p, i })).filter(p => p.f != null);
    const FY = v => top + (1 - v / 100) * (H - pb - top);
    const X = i => 5 + i * bw + bw / 2;
    const foodSvg = fp.length ? `<svg class="chart" viewBox="0 0 ${W} ${H}">${[0, 50, 100].map(v => `<line class="grid" x1="0" x2="${W}" y1="${FY(v)}" y2="${FY(v)}"/><text x="2" y="${FY(v) - 3}">${v}</text>`).join('')}<path class="ln" d="${fp.map((p, k) => (k ? 'L' : 'M') + X(p.i).toFixed(1) + ',' + FY(p.f).toFixed(1)).join('')}"/>${fp.map(p => `<circle class="pt" cx="${X(p.i)}" cy="${FY(p.f)}" r="3.5"/>`).join('')}${pts.map((p, i) => (i % 2 === 1 ? `<text x="${X(i)}" y="${H - 6}" text-anchor="middle">${p.l}</text>` : '')).join('')}</svg>` : '<p class="small muted">Aún no hay comidas registradas.</p>';
    return { sleepSvg, foodSvg };
  }

  function view() {
    if (!day) day = today();
    const k = day, e = entry(k), isToday = k === today();
    const s = e.sleep || {}, m = e.meals || {};
    const d = new Date(parse(k));
    const dayLabel = isToday ? 'Hoy' : k === key(Date.now() - DAY) ? 'Ayer' : d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' });
    const sm = summary(7);
    const T = trends();
    const wt = waterTarget();
    return `
      <div class="top"><div><div class="small muted">Sueño y alimentación</div><h1>Salud</h1></div></div>
      <div class="daynav"><button class="icon-btn" data-h="day" data-d="-1" aria-label="Día anterior">‹</button><div><b>${esc(dayLabel)}</b><span>${d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}</span></div><button class="icon-btn" data-h="day" data-d="1" aria-label="Día siguiente" ${isToday ? 'disabled' : ''}>›</button></div>
      <div class="hscores">${scoreCard('Sueño', sleepScore(e))}${scoreCard('Comida', foodScore(e))}${scoreCard('Total', dayScore(e))}</div>
      <p class="tiny muted center" id="h-saved" style="margin:-4px 0 12px">Se guarda automáticamente</p>

      <div class="card"><h3>😴 Sueño <span class="hand" style="font-size:17px">noche anterior</span></h3>
        <div class="grid2"><label class="field"><span>Me acosté</span><input type="time" id="h-bed" data-h="time" data-f="bed" value="${esc(s.bed || '')}"></label><label class="field"><span>Me levanté</span><input type="time" id="h-wake" data-h="time" data-f="wake" value="${esc(s.wake || '')}"></label></div>
        <label class="field" style="margin-bottom:8px"><span>Horas dormidas</span></label>${stepper('sleep.h', s.h, 'horas', 0.5)}
        <label class="field" style="margin:14px 0 8px"><span>¿Qué tal has dormido?</span></label>
        <div class="faces">${SLEEP_Q.map((t, i) => `<button class="${s.q === i + 1 ? 'on' : ''}" data-h="set" data-f="sleep.q" data-v="${i + 1}" aria-label="${t}"><span>${FACES[i]}</span>${t}</button>`).join('')}</div>
        <label class="field" style="margin:14px 0 8px"><span>Energía durante el día</span></label>
        <div class="faces">${[1, 2, 3, 4, 5].map(v => `<button class="${e.energy === v ? 'on' : ''}" data-h="set" data-f="energy" data-v="${v}"><span>${'⚡'.repeat(Math.ceil(v / 2))}</span>${['Muy baja', 'Baja', 'Normal', 'Alta', 'Muy alta'][v - 1]}</button>`).join('')}</div>
      </div>

      <div class="card"><h3>🍽️ Comidas</h3>
        ${MEALS.map(([mk, mn]) => `<div class="meal"><div class="row between"><b>${mn}</b>${mk !== 'snk' ? `<button class="chip sm ${m[mk] && m[mk].prot ? 'on' : ''}" data-h="prot" data-m="${mk}">${m[mk] && m[mk].prot ? '✓ ' : ''}Con proteína</button>` : ''}</div>
          <div class="seg">${MEAL_Q.filter(([q]) => mk !== 'snk' || q !== 'none').map(([q, t]) => `<button class="${m[mk] && m[mk].q === q ? 'on' : ''} q-${q}" data-h="meal" data-m="${mk}" data-v="${q}">${mk === 'snk' && q === 'good' ? 'Sano' : mk === 'snk' && q === 'bad' ? 'Poco sano' : t}</button>`).join('')}${mk === 'snk' ? `<button class="${m.snk && m.snk.q === 'none' ? 'on' : ''}" data-h="meal" data-m="snk" data-v="none">Nada</button>` : ''}</div></div>`).join('')}
        <details class="hhelp"><summary>¿Qué es una comida «sana»?</summary><p class="small">Mitad del plato verdura o fruta, una ración de proteína (palma de la mano) y una de hidratos integrales; poca fritura, bollería y bebidas azucaradas. «Normal» es una comida casera sin más; «poco sana», comida rápida o ultraprocesada.</p></details>
        <div class="stack" style="margin-top:12px">
          <div><label class="field" style="margin-bottom:6px"><span>💧 Agua (vasos de 250 ml)</span></label>${stepper('water', e.water, `de ${wt} vasos`, 1)}</div>
          <div><label class="field" style="margin-bottom:6px"><span>🍎 Raciones de fruta y verdura</span></label>${stepper('veg', e.veg, 'de 5 raciones', 1)}</div>
        </div>
      </div>

      <div class="section-title">Últimos 14 días</div>
      <div class="stats"><div class="stat"><b>${sm.sleepH != null ? sm.sleepH.toFixed(1) : '–'}</b><span>Horas de sueño (7 d)</span></div><div class="stat"><b>${sm.food != null ? Math.round(sm.food) : '–'}</b><span>Alimentación (7 d)</span></div><div class="stat"><b>${summary(14).n}/14</b><span>Días registrados</span></div></div>
      <div class="card"><h3>Horas de sueño</h3>${T.sleepSvg}<p class="tiny muted" style="margin:0">Franja: 7-9 h recomendadas</p></div>
      <div class="card"><h3>Puntuación de alimentación</h3>${T.foodSvg}</div>
      <div class="section-title">Conclusiones</div>
      <div class="card tight">${insights().map(r => `<div class="reco"><div class="ico">${r.icon}</div><div><b>${esc(r.title)}</b><p>${esc(r.text)}</p></div></div>`).join('')}</div>
      <p class="tiny muted center">Registro orientativo para crear hábitos. No sustituye el consejo de un médico o dietista-nutricionista.</p>`;
  }

  // Tarjeta para Inicio: registro rápido del sueño o resumen del día
  function homeCard() {
    const e = entry(today());
    const s = e.sleep || {};
    if (s.q == null && s.h == null) {
      return `<div class="card"><div class="row between"><h3 style="margin:0">¿Cómo has dormido?</h3><button class="link small" data-act="tab" data-v="health">Registro completo</button></div>
        <div class="faces" style="margin-top:10px">${SLEEP_Q.map((t, i) => `<button data-h="quick" data-v="${i + 1}" aria-label="${t}"><span>${FACES[i]}</span>${t}</button>`).join('')}</div></div>`;
    }
    return `<button class="card hcard" data-act="tab" data-v="health"><div><span class="hand">Salud de hoy</span><div class="hmini"><span>Sueño <b>${sleepScore(e) ?? '–'}</b></span><span>Comida <b>${foodScore(e) ?? '–'}</b></span>${s.h != null ? `<span><b>${s.h}</b> h</span>` : ''}</div></div><span class="chev">›</span></button>`;
  }
  // Aviso para el entrenamiento si has dormido mal
  function tiredNote() {
    const s = entry(today()).sleep;
    if (!s) return '';
    if ((s.h != null && s.h < 6) || (s.q != null && s.q <= 2)) return '<p class="small" style="margin:0 0 10px;opacity:.9">😴 Has dormido poco: escucha a tu cuerpo. Si cuesta, usa ✋ Parar → «algo más fácil».</p>';
    return '';
  }

  /* ---------- Acciones ---------- */
  const setPath = (o, path, v) => { const ks = path.split('.'); let x = o; for (let i = 0; i < ks.length - 1; i++) x = x[ks[i]] = x[ks[i]] || {}; x[ks[ks.length - 1]] = v; };
  const getPath = (o, path) => path.split('.').reduce((x, k) => (x ? x[k] : undefined), o);
  function hoursFrom(bed, wake) {
    if (!bed || !wake) return null;
    const [a, b] = bed.split(':').map(Number), [c, d] = wake.split(':').map(Number);
    let mins = (c * 60 + d) - (a * 60 + b);
    if (mins <= 0) mins += 24 * 60;
    return Math.round(mins / 15) / 4;
  }
  function refresh() { const y = window.scrollY; App.render(); window.scrollTo(0, y); }
  const act = {
    day: el => { const t = parse(day || today()) + (+el.dataset.d) * DAY; if (t <= parse(today())) { day = key(t); refresh(); } },
    set: el => { edit(day || today(), e => setPath(e, el.dataset.f, getPath(e, el.dataset.f) === +el.dataset.v ? undefined : +el.dataset.v)); refresh(); },
    step: el => {
      const f = el.dataset.f, d = +el.dataset.d;
      edit(day || today(), e => {
        const cur = getPath(e, f);
        const max = f === 'sleep.h' ? 16 : 30;
        // Primer toque: horas empieza en 7; agua y fruta en 0 o 1
        const v = cur == null ? (f === 'sleep.h' ? 7 : Math.max(0, d)) : Math.max(0, Math.min(max, cur + d));
        setPath(e, f, v);
      });
      refresh();
    },
    meal: el => { edit(day || today(), e => { e.meals = e.meals || {}; const m = e.meals[el.dataset.m] = e.meals[el.dataset.m] || {}; m.q = m.q === el.dataset.v ? undefined : el.dataset.v; }); refresh(); },
    prot: el => { edit(day || today(), e => { e.meals = e.meals || {}; const m = e.meals[el.dataset.m] = e.meals[el.dataset.m] || {}; m.prot = !m.prot; }); refresh(); },
    quick: el => { edit(today(), e => { e.sleep = e.sleep || {}; e.sleep.q = +el.dataset.v; }); App.render(); App.toast('Anotado. Puedes añadir horas y comidas en Salud'); },
  };
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-h]');
    if (!el || el.tagName === 'INPUT') return;
    const fn = act[el.dataset.h];
    if (fn) { e.preventDefault(); fn(el); }
  });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.h !== 'time') return;
    edit(day || today(), x => {
      x.sleep = x.sleep || {};
      x.sleep[el.dataset.f] = el.value || undefined;
      const h = hoursFrom(x.sleep.bed, x.sleep.wake);
      if (h != null) x.sleep.h = h;
    });
    refresh();
  });

  function resetDay() { day = null; }
  return { view, homeCard, tiredNote, summary, insights, resetDay, sleepScore, foodScore, today };
})();
window.Health = Health;
