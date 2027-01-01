/* Planificador: nivel, rutina, prescripción, progresión y recomendaciones */
const Planner = (() => {
  const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  const DAYS_S = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

  const GOALS = {
    salud: { n: 'Salud y forma general', icon: '💚', sets: 3, reps: [8, 12], rest: 75, ts: 1 },
    fuerza: { n: 'Ganar fuerza', icon: '🏋️', sets: 4, reps: [4, 8], rest: 150, ts: 0.85 },
    hipertrofia: { n: 'Ganar músculo', icon: '💪', sets: 3, reps: [8, 15], rest: 90, ts: 1 },
    perder_grasa: { n: 'Perder grasa', icon: '🔥', sets: 3, reps: [10, 15], rest: 50, ts: 1.15 },
    resistencia: { n: 'Resistencia muscular', icon: '🫀', sets: 3, reps: [15, 25], rest: 45, ts: 1.4 },
    habilidades: { n: 'Aprender habilidades', icon: '🤸', sets: 3, reps: [5, 10], rest: 120, ts: 1 },
  };

  const DAY_TPL = {
    FB_A: { n: 'Cuerpo completo A', slots: ['push_h', 'pull_v', 'squat', 'core_a', 'hinge', 'dips', 'calves', 'core_p'] },
    FB_B: { n: 'Cuerpo completo B', slots: ['pull_h', 'push_v', 'hinge', 'core_p', 'squat', 'push_h*', 'core_a', 'calves'] },
    FB_C: { n: 'Cuerpo completo C', slots: ['dips', 'pull_v', 'squat', 'core_a', 'hinge', 'pull_h', 'core_p', 'push_v'] },
    UP_A: { n: 'Tren superior A', slots: ['push_h', 'pull_v', 'push_v', 'pull_h', 'dips', 'core_a', 'core_p'] },
    UP_B: { n: 'Tren superior B', slots: ['pull_h', 'push_v', 'pull_v*', 'push_h*', 'dips', 'core_p', 'core_a'] },
    LO_A: { n: 'Tren inferior A', slots: ['squat', 'hinge', 'core_a', 'calves', 'squat*', 'core_p', 'hinge*'] },
    LO_B: { n: 'Tren inferior B', slots: ['hinge', 'squat', 'core_p', 'calves', 'hinge*', 'core_a', 'squat*'] },
    PUSH: { n: 'Empuje', slots: ['push_h', 'push_v', 'dips', 'push_h*', 'core_a', 'push_v*', 'core_p'] },
    PULL: { n: 'Tracción', slots: ['pull_v', 'pull_h', 'pull_v*', 'pull_h*', 'core_p', 'core_a', 'hinge'] },
    LEGS: { n: 'Piernas y core', slots: ['squat', 'hinge', 'squat*', 'calves', 'core_a', 'hinge*', 'core_p'] },
    PUSH2: { n: 'Empuje B', slots: ['push_v', 'push_h', 'dips*', 'push_h*', 'core_p', 'push_v*', 'core_a'] },
    PULL2: { n: 'Tracción B', slots: ['pull_h', 'pull_v', 'pull_h*', 'pull_v*', 'core_a', 'core_p', 'hinge'] },
    LEGS2: { n: 'Piernas y core B', slots: ['hinge', 'squat', 'hinge*', 'calves', 'core_p', 'squat*', 'core_a'] },
    MOB: { n: 'Movilidad y recuperación', slots: ['core_p', 'core_a', 'hinge'], mobility: true },
  };
  const SPLITS = {
    1: ['FB_A'], 2: ['FB_A', 'FB_B'], 3: ['FB_A', 'FB_B', 'FB_C'],
    4: ['UP_A', 'LO_A', 'UP_B', 'LO_B'], 5: ['PUSH', 'PULL', 'LEGS', 'UP_A', 'LO_A'],
    6: ['PUSH', 'PULL', 'LEGS', 'PUSH2', 'PULL2', 'LEGS2'], 7: ['PUSH', 'PULL', 'LEGS', 'MOB', 'PUSH2', 'PULL2', 'LEGS2'],
  };
  const SPLIT_NAMES = { 1: 'Cuerpo completo', 2: 'Cuerpo completo A/B', 3: 'Cuerpo completo A/B/C', 4: 'Torso / Pierna', 5: 'Empuje / Tracción / Pierna + Torso / Pierna', 6: 'Empuje / Tracción / Pierna ×2', 7: 'Empuje / Tracción / Pierna ×2 + recuperación' };
  const FALLBACK = { pull_v: ['pull_h', 'core_p'], pull_h: ['pull_v', 'core_p'], dips: ['push_h'], push_v: ['push_h'], calves: ['squat'], skill: [] };
  const EX_BY_MIN = m => (m <= 20 ? 4 : m <= 30 ? 5 : m <= 45 ? 6 : m <= 60 ? 7 : 8);

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const r5 = v => Math.max(5, Math.round(v / 5) * 5);
  const clone = obj => JSON.parse(JSON.stringify(obj));
  function dateKeyOf(d = new Date()) {
    const x = d instanceof Date ? d : new Date(d);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  }
  function getDayTargetMin(p, weekday) {
    const raw = +(p?.dayMinutes?.[weekday] || p?.minutes || 45);
    return clamp(Number.isFinite(raw) ? Math.round(raw) : 45, 10, 90);
  }
  const EXTRA_STRETCHES = ['deep_squat', 'child_pose', 'hinge_stretch', 'lat_hang', 'hamstring', 'chest_stretch', 'hip_flexor'];

  /* ---------- Perfil ---------- */
  function bmi(p) { return p.weight && p.height ? p.weight / Math.pow(p.height / 100, 2) : null; }
  function bmiLabel(b) { return b == null ? '' : b < 18.5 ? 'Bajo peso' : b < 25 ? 'Normal' : b < 30 ? 'Sobrepeso' : 'Obesidad'; }
  function lowImpact(p) { const b = bmi(p); return (b && b >= 30) || p.age >= 55 || (p.limits || []).includes('knees'); }

  function assess(p) {
    const t = p.tests || {};
    const pu = +t.pushups || 0, pl = t.pullups, sq = +t.squats || 0, pk = +t.plank || 0;
    const L = {};
    L.push_h = pu === 0 ? 1 : pu < 5 ? 2 : pu < 13 ? 3 : pu < 25 ? 4 : pu < 40 ? 5 : pu < 60 ? 6 : 7;
    L.push_v = Math.max(1, L.push_h - 1);
    L.dips = L.push_h;
    if (pl == null || pl === '' || pl < 0) {
      L.pull_v = clamp(L.push_h - 1, 1, 4);
    } else {
      const n = +pl;
      L.pull_v = n === 0 ? (pu < 5 ? 2 : 3) : n < 3 ? 4 : n < 6 ? 5 : n < 10 ? 6 : n < 15 ? 7 : 8;
    }
    L.pull_h = clamp(Math.max(L.pull_v, L.push_h - 1), 1, 7);
    L.squat = sq < 10 ? 1 : sq < 25 ? 2 : sq < 40 ? 3 : sq < 60 ? 4 : 5;
    if (p.experience === 'advanced') L.squat += 1;
    const b = bmi(p);
    if (b && b >= 30) L.squat = Math.min(L.squat, 3);
    L.hinge = L.squat;
    L.calves = L.squat >= 3 ? 3 : 1;
    L.core_a = pk < 20 ? 1 : pk < 45 ? 2 : pk < 90 ? 3 : pk < 150 ? 4 : 5;
    L.core_p = clamp(L.core_a, 1, 3);
    L.skill = Math.round((L.push_h + L.pull_v) / 2);
    L.cond = { sedentary: 1, light: 2, moderate: 3, active: 5 }[p.activity] || 2;
    if (p.experience === 'advanced') for (const k of ['push_h', 'pull_v', 'core_a']) L[k] = Math.min(10, L[k] + 1);
    return L;
  }

  function hasEq(ex, eq) {
    const set = new Set(eq || []);
    return (ex.eq || []).every(req => req.split('|').some(r => set.has(r)));
  }
  function allowed(ex, p) {
    if (!hasEq(ex, p.equipment)) return false;
    const lim = p.limits || [];
    if ((ex.avoid || []).some(a => lim.includes(a))) return false;
    if (ex.impact && lowImpact(p)) return false;
    return true;
  }
  function family(fam, p) {
    return EXERCISES
      .filter(e => e.fam === fam && (!p || allowed(e, p)))
      .sort((a, b) => a.lvl - b.lvl || a.id.localeCompare(b.id));
  }

  function pick(fam, level, p, exclude = []) {
    const list = family(fam, p).filter(e => !exclude.includes(e.id));
    if (!list.length) return null;
    const under = list.filter(e => e.lvl <= level);
    return under.length ? under[under.length - 1] : (list[0].lvl <= level + 1 ? list[0] : null);
  }

  function pickClosestAllowed(fam, targetLvl, p, exclude = [], maxLvl = targetLvl + 1) {
    const list = family(fam, p).filter(e => !exclude.includes(e.id) && e.lvl <= maxLvl);
    if (!list.length) return null;
    return list.sort((a, b) => {
      const da = Math.abs(a.lvl - targetLvl);
      const db = Math.abs(b.lvl - targetLvl);
      if (da !== db) return da - db;
      return a.lvl - b.lvl || a.id.localeCompare(b.id);
    })[0];
  }

  /* ---------- Prescripción ---------- */
  function prescribe(ex, p, role = 'main') {
    const g = GOALS[p.goal] || GOALS.salud;
    let sets = g.sets, rest = g.rest;
    if (p.goal === 'hipertrofia' && ex.lvl >= 4) sets = 4;
    if (p.experience === 'none' && ex.lvl <= 3) sets = Math.max(2, sets - 1);
    if (role === 'alt') sets = Math.max(2, sets - 1);
    if (ex.fam === 'core_a' || ex.fam === 'core_p' || ex.fam === 'calves') rest = Math.min(rest, 60);
    let target;
    if (ex.type === 'time') {
      const s = role === 'skill' ? 1 : g.ts;
      target = [r5(ex.time[0] * s), r5(ex.time[1] * s)];
      if (target[1] <= target[0]) target[1] = target[0] + 10;
    } else {
      target = ex.reps ? ex.reps.slice() : g.reps.slice();
      if (ex.reps && p.goal === 'resistencia' && ex.reps[1] >= 12) target = [ex.reps[0] + 3, ex.reps[1] + 5];
      if (ex.reps && p.goal === 'fuerza' && ex.reps[1] > 10) target = [Math.max(5, ex.reps[0] - 4), ex.reps[1] - 5];
    }
    if (role === 'skill') { sets = 4; rest = 120; }
    return { exId: ex.id, fam: ex.fam, sets, target, rest, type: ex.type, role };
  }

  function extractCurrentLevels(plan, p) {
    const L = { ...assess(p), ...(plan && plan.levels ? plan.levels : {}) };
    if (plan && Array.isArray(plan.days)) {
      for (const d of plan.days) {
        for (const it of d.items || []) {
          const ex = EX[it.exId];
          if (ex) L[ex.fam] = Math.max(L[ex.fam] || 1, ex.lvl);
        }
      }
    }
    return L;
  }

  function extractPreferredExercises(plan) {
    const pref = {};
    const firstAny = {};
    if (!plan || !Array.isArray(plan.days)) return pref;
    for (const d of plan.days) {
      for (const it of d.items || []) {
        const ex = EX[it.exId];
        if (!ex) continue;
        const fam = it.fam || ex.fam;
        if (!firstAny[fam]) firstAny[fam] = it.exId;
        if (it.role === 'main' && !pref[fam]) pref[fam] = it.exId;
      }
    }
    for (const fam in firstAny) {
      if (!pref[fam]) pref[fam] = firstAny[fam];
    }
    return pref;
  }

  function normalizeCooldown(ids) {
    const valid = [...new Set((ids || []).filter(id => MOBILITY[id]))];
    const hasBreath = valid.includes('breathing');
    const rest = valid.filter(id => id !== 'breathing');
    return hasBreath ? [...rest, 'breathing'] : rest;
  }

  function baseRestFor(ex, p, role) {
    if (role === 'skill') return 120;
    const g = GOALS[p.goal] || GOALS.salud;
    let rest = g.rest;
    if (ex && (ex.fam === 'core_a' || ex.fam === 'core_p' || ex.fam === 'calves')) rest = Math.min(rest, 60);
    return rest;
  }

  function minRestFor(it, p, targetMin) {
    const fam = it.fam || EX[it.exId]?.fam;
    if (fam === 'core_a' || fam === 'core_p' || fam === 'calves') return 30;
    if (p.goal === 'fuerza') return targetMin <= 20 ? 60 : 90;
    return 35;
  }

  function pickSlotExercise(slot, p, levels, preferred, used, isMobility = false) {
    const alt = slot.endsWith('*');
    const fam = slot.replace('*', '');
    const baseLvl = levels[fam] || 1;
    const minGoodLvl = Math.max(1, baseLvl - 2);
    let lvl = baseLvl - (alt ? 1 : 0);
    if (isMobility) lvl = Math.min(lvl, 2);

    let ex = null;
    if (!alt && preferred[fam] && EX[preferred[fam]] && allowed(EX[preferred[fam]], p) && !used.includes(preferred[fam])) {
      ex = EX[preferred[fam]];
    } else {
      ex = pick(fam, lvl, p, used);
    }

    // Para slots alt, si no hay opción o queda demasiado fácil, buscar la más cercana en la misma familia (hasta +1)
    if (alt && !isMobility && (!ex || ex.lvl < minGoodLvl)) {
      const closer = pickClosestAllowed(fam, baseLvl, p, used, baseLvl + 1);
      if (closer && (!ex || closer.lvl > ex.lvl)) ex = closer;
    }

    // Evitar degradar slots alt a ejercicios muy fáciles (ej. wall_pushup L1 con L.push_h >= 4) si un fallback ofrece mejor nivel
    const needFallback = !ex || (alt && !isMobility && (ex.lvl < minGoodLvl || (ex.lvl === 1 && baseLvl >= 4))) || (alt && used.includes(ex.id));
    if (needFallback) {
      let bestFb = null;
      for (const fb of FALLBACK[fam] || []) {
        const fbBase = levels[fb] || 1;
        const fbMin = Math.max(1, fbBase - 2);
        let fbEx = pick(fb, alt ? fbBase - 1 : fbBase, p, used);
        if (!isMobility && (!fbEx || fbEx.lvl < fbMin)) {
          const fbCloser = pickClosestAllowed(fb, fbBase, p, used, fbBase + 1);
          if (fbCloser && (!fbEx || fbCloser.lvl > fbEx.lvl)) fbEx = fbCloser;
        }
        if (fbEx && (isMobility || fbEx.lvl >= fbMin) && (!ex || used.includes(ex.id) || fbEx.lvl > ex.lvl)) {
          bestFb = fbEx;
          break;
        }
        if ((!ex || used.includes(ex.id)) && !bestFb && fbEx) bestFb = fbEx;
      }
      if (bestFb) ex = bestFb;
    }

    // Último recurso para slots vacíos: cualquier ejercicio permitido no usado de un fallback cercano
    if (!ex && !isMobility) {
      for (const fb of FALLBACK[fam] || []) {
        const fbEx = pick(fb, (levels[fb] || 1) + 1, p, used);
        if (fbEx) { ex = fbEx; break; }
      }
    }

    // No meter un ejercicio L1 trivial (como wall_pushup) en un slot alt para un usuario con nivel >= 4
    if (alt && !isMobility && ex && ex.lvl === 1 && Math.max(baseLvl, levels[ex.fam] || 1) >= 4) {
      return null;
    }

    return ex ? { ex, alt } : null;
  }

  function addNextMissingSlot(day, tpl, p, levels, preferred, triedIdx) {
    if (!tpl || !Array.isArray(tpl.slots)) return false;
    const maxItems = tpl.slots.length + (day.items.some(it => it.role === 'skill') ? 1 : 0);
    if (day.items.length >= maxItems) return false;
    const used = day.items.map(it => it.exId);
    const presentCounts = {};
    for (const it of day.items) {
      const fam = it.fam || EX[it.exId]?.fam;
      const key = `${fam}${it.role === 'alt' ? '*' : ''}`;
      presentCounts[key] = (presentCounts[key] || 0) + 1;
    }
    for (let i = 0; i < tpl.slots.length; i++) {
      if (triedIdx.has(i)) continue;
      const slot = tpl.slots[i];
      if (presentCounts[slot] > 0) {
        presentCounts[slot]--;
        triedIdx.add(i);
        continue;
      }
      triedIdx.add(i);
      const picked = pickSlotExercise(slot, p, levels, preferred, used, !!tpl.mobility);
      if (!picked) continue;
      day.items.push(prescribe(picked.ex, p, picked.alt ? 'alt' : 'main'));
      return true;
    }
    return false;
  }

  function fitDayToMinutes(day, targetMin, p, opts = {}) {
    const effP = opts.noEquip ? { ...p, equipment: [] } : p;
    const tMin = clamp(Math.round(+targetMin || 45), 10, 90);
    const light = !!opts.light;
    const noImpact = !!opts.noImpact;
    const keepFinisher = !!opts.keepFinisher;
    const levels = opts.levels || assess(effP);
    const preferred = opts.preferred || {};
    const tpl = DAY_TPL[day.key];
    const wantsCond = effP.goal === 'perder_grasa' || effP.goal === 'resistencia' || (effP.interests || []).includes('cardio');
    const wantsMob = (effP.interests || []).includes('movilidad') || effP.age >= 40;

    day.targetMinutes = tMin;
    day.light = light;
    day.noEquip = !!opts.noEquip;
    day.items = Array.isArray(day.items) ? day.items : [];
    const fullWarm = (tpl ? warmupFor(tpl, effP) : (day.warmup || [])).filter(id => MOBILITY[id]);
    const fullCool = normalizeCooldown(tpl ? cooldownFor(tpl, effP, wantsMob) : (day.cooldown || []));

    if (light) {
      for (const it of day.items) it.sets = Math.max(2, (it.sets || 2) - 1);
      day.finisher = null;
      day.cooldown = normalizeCooldown([...(day.cooldown || fullCool), 'breathing']);
    }

    // Ajuste inicial de calentamiento, vuelta a la calma y finisher según duración objetivo
    if (tMin <= 15) {
      const warm = [(lowImpact(effP) || noImpact) ? 'march' : 'jacks', 'cat_cow'];
      if (tMin >= 13 && tpl) {
        const upper = tpl.slots.filter(s => /push|pull|dips/.test(s)).length;
        const lower = tpl.slots.filter(s => /squat|hinge|calves/.test(s)).length;
        const extra = upper >= lower ? 'arm_circles' : 'hip_circles';
        if (MOBILITY[extra]) warm.push(extra);
      }
      day.warmup = [...new Set(warm.filter(id => MOBILITY[id]))];
      const mainStretch = fullCool.find(id => id !== 'breathing') || 'hinge_stretch';
      day.cooldown = normalizeCooldown([mainStretch, 'breathing']);
      if (!keepFinisher) day.finisher = null;
    } else if (tMin <= 25) {
      day.warmup = fullWarm.slice(0, tMin <= 20 ? 3 : 4);
      const stretches = fullCool.filter(id => id !== 'breathing').slice(0, 2);
      day.cooldown = normalizeCooldown([...stretches, 'breathing']);
      if (!light && (wantsCond || keepFinisher) && tMin >= 22 && !tpl?.mobility) {
        const baseFin = day.finisher || makeFinisher(effP, levels, noImpact);
        day.finisher = { ...baseFin, rounds: 2, work: 25, rest: 15 };
      } else if (!keepFinisher) {
        day.finisher = null;
      }
    } else if (tMin <= 40) {
      day.warmup = fullWarm.slice(0, tMin <= 32 ? 4 : 5);
      const stretches = fullCool.filter(id => id !== 'breathing').slice(0, 3);
      day.cooldown = normalizeCooldown([...stretches, 'breathing']);
    } else {
      day.warmup = fullWarm.slice();
      day.cooldown = fullCool.slice();
    }

    const minEx = opts.minEx || (tMin <= 12 ? 2 : tMin <= 18 ? 3 : tMin <= 28 ? 4 : 5);

    // Bucle de recorte si excede targetMin + 2
    for (let iter = 0; iter < 60 && estimateMin(day) > tMin + 2; iter++) {
      if (day.finisher && (!keepFinisher || day.finisher.rounds > 1)) {
        if (!keepFinisher && (tMin <= 22 || day.finisher.rounds <= 2)) day.finisher = null;
        else day.finisher.rounds--;
        continue;
      }
      const minWarm = tMin <= 15 ? 2 : 3;
      if (day.warmup.length > minWarm) {
        day.warmup.pop();
        continue;
      }
      const minCool = tMin <= 15 ? 2 : 3;
      if (day.cooldown.length > minCool) {
        const hasBreath = day.cooldown.includes('breathing');
        const nonBreath = day.cooldown.filter(id => id !== 'breathing');
        if (nonBreath.length > (hasBreath ? minCool - 1 : minCool)) {
          nonBreath.pop();
          day.cooldown = hasBreath ? [...nonBreath, 'breathing'] : nonBreath;
          continue;
        }
      }
      if (day.items.length > minEx) {
        day.items.pop();
        continue;
      }
      // Reducir descansos priorizando los ejercicios con mayor descanso
      let bestRestIdx = -1;
      let maxRest = -1;
      for (let i = 0; i < day.items.length; i++) {
        const it = day.items[i];
        const minR = minRestFor(it, effP, tMin);
        if (it.rest > minR && it.rest > maxRest) {
          maxRest = it.rest;
          bestRestIdx = i;
        }
      }
      if (bestRestIdx >= 0) {
        const it = day.items[bestRestIdx];
        const minR = minRestFor(it, effP, tMin);
        const step = estimateMin(day) - tMin <= 3 ? 10 : 15;
        it.rest = Math.max(minR, it.rest - step);
        continue;
      }
      // Reducir series de atrás hacia delante
      let reducedSet = false;
      for (let i = day.items.length - 1; i >= 0; i--) {
        const minSets = (tMin <= 15 && i === day.items.length - 1 && i > 0) ? 1 : 2;
        if (day.items[i].sets > minSets) {
          day.items[i].sets--;
          reducedSet = true;
          break;
        }
      }
      if (reducedSet) continue;
      if (day.items.length > minEx) {
        day.items.pop();
        continue;
      }
      break;
    }

    // Bucle de expansión si falta tiempo (> 4 min) y no es sesión suave
    const triedSlots = new Set();
    let extraStretchIdx = 0;
    for (let iter = 0; iter < 60 && !light && estimateMin(day) < tMin - 4; iter++) {
      if (day.warmup.length < fullWarm.length || day.cooldown.length < fullCool.length) {
        day.warmup = fullWarm.slice();
        day.cooldown = fullCool.slice();
        continue;
      }
      if (tpl?.mobility) {
        if (addNextMissingSlot(day, tpl, effP, levels, preferred, triedSlots)) continue;
        break;
      }
      if (tpl && addNextMissingSlot(day, tpl, effP, levels, preferred, triedSlots)) {
        continue;
      }
      if (wantsCond && !tpl?.mobility && !day.finisher && tMin >= 25) {
        const baseFin = makeFinisher(effP, levels, noImpact);
        day.finisher = tMin < 32 ? { ...baseFin, rounds: 2, work: 25, rest: 15 } : baseFin;
        continue;
      }
      if (wantsCond && !tpl?.mobility && day.finisher && tMin >= 45 && day.finisher.rounds < Math.max(3, makeFinisher(effP, levels, noImpact).rounds)) {
        day.finisher.rounds++;
        continue;
      }
      // Subir series equilibradas en ejercicios principales
      const baseCap = ['fuerza', 'hipertrofia', 'habilidades'].includes(effP.goal) ? 5 : 4;
      let setIdx = -1;
      let minSets = Infinity;
      for (let i = 0; i < day.items.length; i++) {
        const it = day.items[i];
        const fam = it.fam || EX[it.exId]?.fam;
        const isComp = !['core_a', 'core_p', 'calves'].includes(fam);
        const cap = (tMin >= 70 && isComp) ? 5 : baseCap;
        if (it.role !== 'alt' && it.sets < cap && it.sets < minSets) {
          minSets = it.sets;
          setIdx = i;
        }
      }
      if (setIdx >= 0) {
        day.items[setIdx].sets++;
        continue;
      }
      if (tMin >= 50) {
        // Subir descanso en principales (hasta +45 s sobre base del objetivo)
        let restIdx = -1;
        let lowestDelta = Infinity;
        for (let i = 0; i < day.items.length; i++) {
          const it = day.items[i];
          if (it.role === 'alt') continue;
          const ex = EX[it.exId];
          const bRest = baseRestFor(ex, effP, it.role);
          const delta = it.rest - bRest;
          if (delta < 45 && delta < lowestDelta) {
            lowestDelta = delta;
            restIdx = i;
          }
        }
        if (restIdx >= 0) {
          day.items[restIdx].rest += 15;
          continue;
        }
        // Finisher ligero si falta >= 6 min
        if (!tpl?.mobility && !day.finisher && tMin - estimateMin(day) >= 6) {
          day.finisher = { ...makeFinisher(effP, levels, noImpact), rounds: tMin >= 75 ? 3 : 2 };
          continue;
        }
        // Estiramientos extra sin repetir
        let addedStretch = false;
        while (extraStretchIdx < EXTRA_STRETCHES.length) {
          const sid = EXTRA_STRETCHES[extraStretchIdx++];
          if (MOBILITY[sid] && !day.cooldown.includes(sid)) {
            day.cooldown = normalizeCooldown([...day.cooldown, sid]);
            addedStretch = true;
            break;
          }
        }
        if (addedStretch) continue;
      }
      break;
    }

    // Ajuste fino final para mantener ±3 min en días normales (no MOB)
    if (!tpl?.mobility) {
      for (let i = 0; i < 40 && estimateMin(day) > tMin + 3; i++) {
        let changed = false;
        if (day.finisher && !keepFinisher) {
          if (day.finisher.rounds <= 1) day.finisher = null;
          else day.finisher.rounds--;
          changed = true;
        } else if (day.items.length > minEx) {
          const maxR = Math.max(...day.items.map(it => it.rest));
          const rIdx = day.items.findIndex(it => it.rest === maxR && it.rest > 30);
          if (rIdx >= 0) { day.items[rIdx].rest = Math.max(30, day.items[rIdx].rest - 15); changed = true; }
          else {
            const sIdx = day.items.findLastIndex ? day.items.findLastIndex(it => it.sets > 2) : -1;
            let lastS = sIdx;
            if (lastS < 0) for (let k = day.items.length - 1; k >= 0; k--) if (day.items[k].sets > 2) { lastS = k; break; }
            if (lastS >= 0) { day.items[lastS].sets--; changed = true; }
            else { day.items.pop(); changed = true; }
          }
        } else {
          const rIdx = day.items.findIndex(it => it.rest > 30);
          if (rIdx >= 0) { day.items[rIdx].rest = Math.max(30, day.items[rIdx].rest - 15); changed = true; }
          else {
            let lastS = -1;
            for (let k = day.items.length - 1; k >= 0; k--) if (day.items[k].sets > 1) { lastS = k; break; }
            if (lastS >= 0) { day.items[lastS].sets--; changed = true; }
            else if (day.finisher && day.finisher.rounds > 1) { day.finisher.rounds--; changed = true; }
          }
        }
        if (!changed) break;
      }

      if (!light) {
        const allMobIds = Object.keys(MOBILITY);
        let mobPtr = 0;
        for (let i = 0; i < 40 && estimateMin(day) < tMin - 3; i++) {
          let changed = false;
          // 1) Subir series en accesorios/restantes hasta 5 en sesiones largas
          const altCap = tMin >= 65 ? 5 : 4;
          let altIdx = -1;
          let minAltS = Infinity;
          for (let k = 0; k < day.items.length; k++) {
            if (day.items[k].sets < altCap && day.items[k].sets < minAltS) {
              minAltS = day.items[k].sets;
              altIdx = k;
            }
          }
          if (altIdx >= 0 && tMin >= 35) {
            day.items[altIdx].sets++;
            changed = true;
          } else if (day.finisher && day.finisher.rounds < 5 && tMin >= 45) {
            day.finisher.rounds++;
            changed = true;
          } else if (!day.finisher && tMin >= 50 && tMin - estimateMin(day) >= 5) {
            day.finisher = { ...makeFinisher(effP, levels, noImpact), rounds: 2 };
            changed = true;
          } else {
            // 2) Subir descansos en +15 s de forma equilibrada
            let rIdx = -1;
            let lowestDelta = Infinity;
            for (let k = 0; k < day.items.length; k++) {
              const it = day.items[k];
              const ex = EX[it.exId];
              const bRest = baseRestFor(ex, effP, it.role);
              const maxDelta = tMin >= 65 ? 90 : 45;
              const delta = it.rest - bRest;
              if (delta < maxDelta && delta < lowestDelta) {
                lowestDelta = delta;
                rIdx = k;
              }
            }
            if (rIdx >= 0) {
              day.items[rIdx].rest += 15;
              changed = true;
            } else {
              // 3) Añadir movilidad extra sin repetir
              while (mobPtr < allMobIds.length) {
                const mid = allMobIds[mobPtr++];
                if (MOBILITY[mid] && !day.cooldown.includes(mid) && !day.warmup.includes(mid)) {
                  day.cooldown = normalizeCooldown([...day.cooldown, mid]);
                  changed = true;
                  break;
                }
              }
            }
          }
          if (!changed) break;
        }
      }
    }

    return day;
  }

  function adaptDayForToday(day, targetMin, p, levels, opts = {}) {
    const cloned = clone(day);
    const tMin = clamp(Math.round(+targetMin || 45), 10, 90);
    const effP = opts.noEquip ? { ...p, equipment: [] } : p;
    const L = levels || assess(effP);

    if (opts.noEquip) {
      const used = [];
      for (const it of cloned.items || []) {
        const ex = EX[it.exId];
        if (ex && !(ex.eq && ex.eq.length) && allowed(ex, effP)) used.push(ex.id);
      }
      const adaptedItems = [];
      for (const it of cloned.items || []) {
        const ex = EX[it.exId];
        if (ex && !(ex.eq && ex.eq.length)) {
          adaptedItems.push(it);
          continue;
        }
        const fam = it.fam || ex?.fam;
        const targetLvl = L[fam] || ex?.lvl || 1;
        let sub = fam ? pick(fam, targetLvl, effP, used) : null;
        if (fam && (!sub || (it.role === 'alt' && sub.lvl < Math.max(1, targetLvl - 2)))) {
          const closer = pickClosestAllowed(fam, targetLvl, effP, used, targetLvl + 1);
          if (closer && (!sub || closer.lvl > sub.lvl)) sub = closer;
        }
        if (!sub && fam) {
          for (const fb of FALLBACK[fam] || []) {
            sub = pick(fb, L[fb] || 1, effP, used);
            if (sub) break;
          }
        }
        if (!sub && fam) {
          for (const fb of FALLBACK[fam] || []) {
            sub = pickClosestAllowed(fb, L[fb] || 1, effP, used, (L[fb] || 1) + 1);
            if (sub) break;
          }
        }
        if (sub) {
          used.push(sub.id);
          adaptedItems.push({ ...prescribe(sub, effP, it.role || 'main'), sets: it.sets });
        }
      }
      cloned.items = adaptedItems;
      cloned.noEquip = true;
      if (cloned.finisher && Array.isArray(cloned.finisher.ids)) {
        const badFin = cloned.finisher.ids.some(id => {
          const fx = EX[id];
          return !fx || (fx.eq && fx.eq.length > 0) || (fx.impact && lowImpact(effP)) || !allowed(fx, effP);
        });
        if (badFin) cloned.finisher = makeFinisher(effP, L, !!opts.noImpact);
      }
    }

    return fitDayToMinutes(cloned, tMin, effP, { ...opts, levels: L });
  }

  function updateSchedule(plan, p, { days, minutes, dayMinutes, dayOrder } = {}) {
    const rawDays = Array.isArray(days) ? days : (Array.isArray(p.days) ? p.days : []);
    const normDays = [...new Set(rawDays.map(d => Math.round(+d)).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
    const finalDays = normDays.length ? normDays : [0, 2, 4];

    const rawMin = +(minutes ?? p.minutes ?? 45);
    const finalMin = clamp(Number.isFinite(rawMin) ? Math.round(rawMin) : 45, 10, 90);

    const srcDM = dayMinutes !== undefined ? dayMinutes : (p.dayMinutes || {});
    const cleanedDM = {};
    if (srcDM && typeof srcDM === 'object') {
      for (const [k, v] of Object.entries(srcDM)) {
        if (!/^[0-6]$/.test(k)) continue;
        const num = +v;
        if (Number.isFinite(num) && num > 0) cleanedDM[Number(k)] = clamp(Math.round(num), 10, 90);
      }
    }

    p.days = finalDays;
    p.minutes = finalMin;
    p.dayMinutes = cleanedDM;

    if (plan && Array.isArray(plan.days) && finalDays.length === plan.days.length) {
      let ordered = plan.days.slice();
      if (Array.isArray(dayOrder) && dayOrder.length === plan.days.length) {
        const valid = dayOrder.every(idx => Number.isInteger(idx) && idx >= 0 && idx < plan.days.length) && new Set(dayOrder).size === plan.days.length;
        if (valid) ordered = dayOrder.map(idx => plan.days[idx]);
      }
      const levels = extractCurrentLevels(plan, p);
      plan.days = ordered.map((d, i) => {
        const w = finalDays[i];
        d.weekday = w;
        const adapted = adaptDayForToday(d, getDayTargetMin(p, w), p, levels);
        adapted.weekday = w;
        return adapted;
      });
      return plan;
    }

    return generate(p, plan);
  }

  function updateDayDuration(plan, dayIndex, newMin, p) {
    const day = plan && Array.isArray(plan.days) ? plan.days[dayIndex] : null;
    if (!day) return null;
    const rawMin = +newMin;
    const mins = clamp(Number.isFinite(rawMin) ? Math.round(rawMin) : (p.minutes || 45), 10, 90);
    p.dayMinutes = { ...(p.dayMinutes || {}), [day.weekday]: mins };
    const adapted = adaptDayForToday(day, mins, p, plan.levels);
    adapted.weekday = day.weekday;
    adapted.targetMinutes = mins;
    plan.days[dayIndex] = adapted;
    return plan.days[dayIndex];
  }

  function moveDayToWeekday(plan, dayIndex, newWeekday, p) {
    if (!plan || !Array.isArray(plan.days) || !plan.days[dayIndex]) return plan ? plan.days : [];
    const targetW = clamp(Math.round(+newWeekday), 0, 6);
    const oldW = plan.days[dayIndex].weekday;
    if (oldW === targetW) return plan.days;
    p.dayMinutes = { ...(p.dayMinutes || {}) };
    const otherIdx = plan.days.findIndex((d, idx) => idx !== dayIndex && d.weekday === targetW);
    if (otherIdx >= 0) {
      plan.days[dayIndex].weekday = targetW;
      plan.days[otherIdx].weekday = oldW;
      const oldVal = p.dayMinutes[oldW];
      const newVal = p.dayMinutes[targetW];
      if (oldVal !== undefined) p.dayMinutes[targetW] = oldVal; else delete p.dayMinutes[targetW];
      if (newVal !== undefined) p.dayMinutes[oldW] = newVal; else delete p.dayMinutes[oldW];
    } else {
      plan.days[dayIndex].weekday = targetW;
      if (p.dayMinutes[oldW] !== undefined) {
        p.dayMinutes[targetW] = p.dayMinutes[oldW];
        delete p.dayMinutes[oldW];
      }
    }
    plan.days.sort((a, b) => a.weekday - b.weekday);
    p.days = plan.days.map(d => d.weekday);
    return plan.days;
  }

  /* ---------- Generación ---------- */
  function generate(p, existingPlan = null) {
    const L = existingPlan ? extractCurrentLevels(existingPlan, p) : assess(p);
    const preferred = existingPlan ? extractPreferredExercises(existingPlan) : {};
    const days = (p.days || []).slice().sort((a, b) => a - b);
    const n = clamp(days.length, 1, 7);
    const split = SPLITS[n];
    const wantsSkill = p.goal === 'habilidades' || (p.interests || []).includes('habilidades');
    const wantsCond = p.goal === 'perder_grasa' || p.goal === 'resistencia' || (p.interests || []).includes('cardio');
    const wantsMob = (p.interests || []).includes('movilidad') || p.age >= 40;
    const plan = { createdAt: Date.now(), split: SPLIT_NAMES[n], levels: L, days: [], mobV: 2 };

    split.forEach((key, i) => {
      const tpl = DAY_TPL[key];
      const items = [];
      const used = [];
      if (wantsSkill && !tpl.mobility && L.skill >= 4) {
        const sk = pick('skill', L.skill, p, used);
        if (sk) { items.push(prescribe(sk, p, 'skill')); used.push(sk.id); }
      }
      const limit = tpl.mobility ? 3 : 8;
      for (const slot of tpl.slots) {
        if (items.length >= limit) break;
        const picked = pickSlotExercise(slot, p, L, preferred, used, !!tpl.mobility);
        if (!picked) continue;
        used.push(picked.ex.id);
        items.push(prescribe(picked.ex, p, picked.alt ? 'alt' : 'main'));
      }
      let finisher = null;
      if (wantsCond && !tpl.mobility) finisher = makeFinisher(p, L);
      const weekday = days[i] ?? i;
      const dayObj = {
        key, name: tpl.name || tpl.n, weekday, items, finisher,
        warmup: warmupFor(tpl, p), cooldown: cooldownFor(tpl, p, wantsMob), mobility: !!tpl.mobility,
      };
      fitDayToMinutes(dayObj, getDayTargetMin(p, weekday), p, { levels: L, preferred });
      plan.days.push(dayObj);
    });
    return plan;
  }

  function makeFinisher(p, L, quiet = false) {
    let list = family('cond', p).filter(e => e.lvl <= Math.max(2, L.cond) && (!quiet || !e.impact));
    const padded = list.length < 3;
    if (padded) {
      const extra = [
        pick('squat', 2, p),
        pick('push_h', Math.min(3, L.push_h), p),
        EX.mountain_climber,
        EX.plank,
        EX.glute_bridge,
      ].filter(e => e && allowed(e, p) && (!quiet || !e.impact));
      list = [...list, ...extra];
    }
    const dedup = [...new Map(list.map(e => [e.id, e])).values()];
    const uniq = padded ? dedup.slice(0, 3) : dedup.slice(-3);
    const adv = (L.push_h + L.squat) / 2;
    return { ids: uniq.map(e => e.id), work: adv >= 5 ? 40 : 30, rest: adv >= 5 ? 15 : 20, rounds: adv <= 2 ? 2 : adv >= 5 ? 4 : 3 };
  }

  // Calentamiento (5-7 min): general para subir pulsaciones y específico de las zonas del día
  function warmupFor(tpl, p) {
    const upper = tpl.slots.filter(s => /push|pull|dips/.test(s)).length;
    const lower = tpl.slots.filter(s => /squat|hinge|calves/.test(s)).length;
    const ids = [lowImpact(p) ? 'march' : 'jacks', 'cat_cow'];
    if (upper) ids.push('arm_circles', 'wrists', 'scap');
    if (lower) ids.push('hip_circles', 'leg_swings', 'deep_squat');
    if (lower && (p.age >= 40 || (p.limits || []).length)) ids.push('bridge_warm');
    return [...new Set(ids)];
  }
  // Estiramientos finales (4-6 min) de los músculos trabajados
  function cooldownFor(tpl, p, mob) {
    const upper = tpl.slots.filter(s => /push|pull|dips/.test(s)).length;
    const lower = tpl.slots.filter(s => /squat|hinge|calves/.test(s)).length;
    const ids = [];
    if (tpl.mobility) ids.push('cat_cow', 'deep_squat', 'leg_swings', 'arm_circles', 'hip_circles');
    if (upper) ids.push('chest_stretch', 'shoulder_stretch', 'lat_hang');
    if (lower) ids.push('quad', 'hip_flexor', 'hamstring', 'calf_stretch');
    if (mob || tpl.mobility || !lower) ids.push('child_pose');
    if (mob || tpl.mobility) ids.push('hinge_stretch');
    ids.push('breathing');
    return [...new Set(ids)];
  }
  // Actualiza calentamiento y estiramientos de un plan guardado con una versión anterior
  function refreshMobility(plan, p) {
    if (!plan || plan.mobV === 2) return false;
    const wantsMob = (p.interests || []).includes('movilidad') || p.age >= 40;
    for (const d of plan.days) {
      const tpl = DAY_TPL[d.key];
      if (!tpl) continue;
      d.warmup = warmupFor(tpl, p);
      d.cooldown = cooldownFor(tpl, p, wantsMob);
    }
    plan.mobV = 2;
    return true;
  }
  const mobMin = ids => Math.round(ids.reduce((a, id) => a + (MOBILITY[id]?.secs || 40), 0) / 60);

  function estimateMin(day) {
    let s = (day.warmup || []).reduce((a, id) => a + (MOBILITY[id]?.secs || 40), 0);
    s += (day.cooldown || []).reduce((a, id) => a + (MOBILITY[id]?.secs || 40), 0);
    for (const it of day.items) {
      const ex = EX[it.exId];
      const work = it.type === 'time' ? (it.target[0] + it.target[1]) / 2 : (it.target[0] + it.target[1]) / 2 * 3;
      s += it.sets * work * (ex && ex.uni ? 2 : 1) + Math.max(0, it.sets - 1) * it.rest + 40;
    }
    if (day.finisher) s += 60 + day.finisher.rounds * day.finisher.ids.length * (day.finisher.work + day.finisher.rest);
    return Math.max(5, Math.round(s / 60));
  }

  /* ---------- Progresión ---------- */
  function entriesFor(sessions, exId) {
    const out = [];
    for (const s of sessions) for (const e of s.entries) if (e.exId === exId && e.sets.some(x => x.done)) out.push({ date: s.date, ...e });
    return out.sort((a, b) => a.date - b.date);
  }
  function setVal(x) { return x.reps ?? x.secs ?? 0; }

  // Evalúa el rendimiento de un ejercicio en la sesión: 'up' | 'keep' | 'down'
  function evaluate(entry, item, prevEntry) {
    const done = entry.sets.filter(x => x.done);
    if (!done.length) return 'keep';
    const [mn, mx] = item.target;
    const allTop = done.length >= item.sets && done.every(x => setVal(x) >= mx);
    if (allTop) return 'up';
    const avg = done.reduce((a, x) => a + setVal(x), 0) / done.length;
    if (avg < mn * 0.75) {
      if (prevEntry) {
        const pd = prevEntry.sets.filter(x => x.done);
        const pavg = pd.reduce((a, x) => a + setVal(x), 0) / (pd.length || 1);
        if (pavg < mn * 0.75) return 'down';
      }
    }
    return 'keep';
  }

  function nextIn(exId, p, dirn) {
    const ex = EX[exId];
    const fam = family(ex.fam, p);
    if (dirn > 0) return fam.find(e => e.lvl > ex.lvl && e.id !== exId) || null;
    const lower = fam.filter(e => e.lvl < ex.lvl);
    return lower.length ? lower[lower.length - 1] : null;
  }

  // Aplica la progresión al plan tras una sesión. Devuelve la lista de cambios.
  function applyProgress(plan, session, p, sessions, auto) {
    const changes = [];
    const day = plan.days[session.dayIndex];
    if (!day) return changes;
    for (const entry of session.entries) {
      const item = day.items.find(i => i.exId === entry.exId);
      if (!item) continue;
      const hist = entriesFor(sessions.filter(s => s.id !== session.id), entry.exId);
      const res = evaluate(entry, item, hist[hist.length - 1]);
      if (res === 'keep') continue;
      const ex = EX[entry.exId];
      const nx = nextIn(entry.exId, p, res === 'up' ? 1 : -1);
      const change = { exId: entry.exId, kind: res, to: nx ? nx.id : null, applied: false };
      if (res === 'up' && !nx) change.note = item.type === 'time' ? 'Has llegado al tope: +5 s al objetivo' : 'Has llegado al tope: +2 repeticiones al objetivo';
      if (auto) {
        for (const d of plan.days) for (let k = 0; k < d.items.length; k++) {
          const it = d.items[k];
          if (it.exId !== entry.exId) continue;
          if (nx) d.items[k] = { ...prescribe(nx, p, it.role), sets: it.sets };
          else if (res === 'up') it.target = it.type === 'time' ? [it.target[0] + 5, it.target[1] + 5] : [it.target[0] + 2, it.target[1] + 2];
        }
        if (nx && plan.levels && EX[entry.exId]) plan.levels[EX[entry.exId].fam] = nx.lvl;
        change.applied = true;
      }
      if (res === 'down' && !nx) continue;
      changes.push({ ...change, name: ex.n });
    }
    return changes;
  }

  function swapExercise(plan, dayIdx, itemIdx, newId, p) {
    const it = plan.days[dayIdx].items[itemIdx];
    plan.days[dayIdx].items[itemIdx] = { ...prescribe(EX[newId], p, it.role), sets: it.sets };
    if (plan.levels && EX[newId]) plan.levels[EX[newId].fam] = EX[newId].lvl;
  }

  /* ---------- Recomendaciones ---------- */
  function energy(p) {
    if (!p.weight || !p.height || !p.age) return null;
    const base = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === 'm' ? 5 : p.sex === 'f' ? -161 : -78);
    const f = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 }[p.activity] || 1.375;
    const tdee = base * f + (p.days || []).length * 35;
    let target = tdee, note = 'mantenimiento';
    if (p.goal === 'perder_grasa') { target = tdee - 400; note = 'déficit moderado (-400 kcal)'; }
    if (p.goal === 'hipertrofia') { target = tdee + 250; note = 'superávit ligero (+250 kcal)'; }
    const b = bmi(p);
    if (b && b < 18.5 && p.goal !== 'perder_grasa') { target = tdee + 300; note = 'superávit (+300 kcal)'; }
    const refW = b && b > 27 ? 25 * Math.pow(p.height / 100, 2) : p.weight;
    const prot = { hipertrofia: [1.6, 2.2], fuerza: [1.6, 2.0], perder_grasa: [1.8, 2.2] }[p.goal] || [1.2, 1.6];
    return { bmr: Math.round(base), tdee: Math.round(tdee), target: Math.round(target / 10) * 10, note, prot: prot.map(x => Math.round(x * refW)), water: Math.round((refW * 35 + 500) / 100) / 10 };
  }

  function recommendations(p, plan, sessions, wellness = null) {
    const R = [];
    const add = (cat, icon, title, text, prio = 2) => R.push({ cat, icon, title, text, prio });
    const b = bmi(p);
    const L = plan ? plan.levels : assess(p);
    const avgL = (L.push_h + L.pull_v + L.squat) / 3;
    const eq = new Set(p.equipment || []);
    const lim = p.limits || [];
    const now = Date.now();
    const last = sessions.length ? Math.max(...sessions.map(s => s.date)) : null;

    // Dinámicas a partir del historial
    if (last && now - last > 7 * 864e5) add('Progreso', '⏰', 'Retoma con calma', `Llevas ${Math.floor((now - last) / 864e5)} días sin entrenar. Haz la primera sesión con una serie menos por ejercicio para recuperar el ritmo sin agujetas excesivas.`, 0);
    const recent = sessions.slice(-4);
    if (recent.length >= 3 && recent.reduce((a, s) => a + (s.feeling || 3), 0) / recent.length <= 2.2) add('Progreso', '🔋', 'Toca una semana de descarga', 'Tus últimas sesiones las has valorado como muy duras. Reduce un 40% el número de series durante una semana manteniendo los ejercicios. Volverás más fuerte.', 0);
    if (plan) {
      const stalled = [];
      for (const d of plan.days) for (const it of d.items) {
        const h = entriesFor(sessions, it.exId).slice(-3);
        if (h.length === 3) {
          const tot = h.map(e => e.sets.reduce((a, x) => a + (x.done ? setVal(x) : 0), 0));
          if (tot[2] <= tot[0]) stalled.push(EX[it.exId].n);
        }
      }
      if (stalled.length) add('Progreso', '📉', 'Estancamiento detectado', `Sin mejora en 3 sesiones: ${[...new Set(stalled)].slice(0, 3).join(', ')}. Prueba a bajar 3 s en la fase excéntrica (tempo 3-1-1), añadir una serie o descansar 30 s más.`, 1);
    }
    const weekAgo = now - 7 * 864e5;
    const thisWeek = sessions.filter(s => s.date > weekAgo).length;
    if (sessions.length && thisWeek >= (p.days || []).length && (p.days || []).length) add('Progreso', '🏆', '¡Semana completada!', `Has hecho ${thisWeek} sesiones en los últimos 7 días. La constancia es el factor nº1 de progreso.`, 1);

    // Nutrición
    const E = energy(p);
    if (E) {
      add('Nutrición', '🍽️', `Energía orientativa: ~${E.target} kcal/día`, `Gasto estimado ${E.tdee} kcal (Mifflin-St Jeor × actividad). Objetivo: ${E.note}. Es una estimación: ajústala según la evolución de tu peso en 2-3 semanas.`, 1);
      add('Nutrición', '🥚', `Proteína: ${E.prot[0]}–${E.prot[1]} g/día`, 'Repártela en 3-5 tomas de 25-40 g (huevos, lácteos, legumbres, carne, pescado, tofu). Es clave para recuperar y ganar fuerza.', 1);
      add('Nutrición', '💧', `Agua: ~${E.water} L/día`, 'Bebe algo más los días de entrenamiento y si hace calor. Orina clara = buena hidratación.', 3);
    }
    if (p.diet === 'irregular') add('Nutrición', '🥗', 'Ordena tus comidas', 'Empieza por algo simple: verdura y proteína en cada comida principal, y reduce ultraprocesados y bebidas azucaradas. Pequeños cambios sostenidos funcionan mejor que dietas estrictas.', 1);
    if (b && b < 18.5) add('Nutrición', '⚖️', 'IMC bajo', 'Prioriza comer suficiente: añade frutos secos, aceite de oliva y una comida extra. Con déficit de energía apenas ganarás fuerza.', 1);

    // Descanso y hábitos
    if (p.sleep && p.sleep < 7) add('Hábitos', '😴', 'Duerme más', `Duermes ~${p.sleep} h. Con menos de 7 h la recuperación y la fuerza se resienten. Objetivo: 7-9 h con horario regular y sin pantallas 30-60 min antes.`, 0);
    let hasRecentSleep = false;
    if (wellness && wellness.days && typeof wellness.days === 'object') {
      const last7Keys = new Set();
      for (let i = 0; i < 7; i++) {
        if (i === 0 && typeof U !== 'undefined' && typeof U.todayKey === 'function') {
          last7Keys.add(U.todayKey());
        } else {
          const dt = new Date(now);
          dt.setDate(dt.getDate() - i);
          last7Keys.add(dateKeyOf(dt));
        }
      }
      const sleepVals = [];
      const waterVals = [];
      for (const [k, d] of Object.entries(wellness.days)) {
        if (!last7Keys.has(k) || !d) continue;
        const sh = d.sleep && +d.sleep.hours;
        if (Number.isFinite(sh) && sh > 0) sleepVals.push(sh);
        const w = +d.water;
        if (Number.isFinite(w) && w > 0) waterVals.push(w);
      }
      if (sleepVals.length) {
        hasRecentSleep = true;
        const avgSleep = sleepVals.reduce((a, x) => a + x, 0) / sleepVals.length;
        if (avgSleep < 6.5) add('Hábitos', '😴', 'Sueño insuficiente esta semana', `Has promediado ${avgSleep.toFixed(1)} h en los últimos ${sleepVals.length} día${sleepVals.length === 1 ? '' : 's'} registrados. Con menos de 6,5 h cae la recuperación: prioriza acostarte 30-45 min antes.`, 0);
        else if (avgSleep >= 7.5 && sleepVals.length >= 3) add('Hábitos', '🌙', 'Buen descanso semanal', `Media de ${avgSleep.toFixed(1)} h en ${sleepVals.length} días registrados. Mantén esa regularidad para consolidar tus avances.`, 2);
      }
      if (waterVals.length) {
        const targetGlasses = E ? Math.max(6, Math.round(E.water * 4)) : 8;
        const avgWater = waterVals.reduce((a, x) => a + x, 0) / waterVals.length;
        if (avgWater < targetGlasses * 0.6) add('Nutrición', '💧', 'Hidratación baja esta semana', `Has promediado ${avgWater.toFixed(1)} vasos/día frente a un objetivo orientativo de ${targetGlasses} (~${Math.round(targetGlasses * 2.5) / 10} L). Ten agua a mano y bebe un vaso en cada comida.`, 1);
      }
    }
    if (!hasRecentSleep && p.sleep >= 7) add('Hábitos', '🌙', 'Cuida la regularidad del sueño', `Duermes ~${p.sleep} h, buena base. Acuéstate y levántate a horas parecidas y evita pantallas 30-60 min antes para mejorar la calidad del descanso.`, 3);
    if (p.stress === 'high') add('Hábitos', '🧘', 'Estrés alto', 'El estrés también fatiga. En semanas malas reduce el volumen en lugar de saltarte la sesión, y termina con 2-3 min de respiración diafragmática.', 1);
    if (p.activity === 'sedentary') add('Hábitos', '🚶', 'Muévete fuera del entrenamiento', 'Suma pasos poco a poco (objetivo 7.000-10.000/día) y levántate cada 45-60 min si trabajas sentado. Mejora salud y recuperación.', 1);
    if (p.goal === 'perder_grasa') add('Hábitos', '👟', 'El NEAT importa', 'Caminar a diario quema más calorías a la semana que los finishers de alta intensidad. Combina ambos.', 2);

    // Entrenamiento según perfil
    const nd = (p.days || []).length;
    if (avgL <= 3 && nd >= 5) add('Entrenamiento', '⚠️', 'Cuidado con el volumen', 'Al empezar, 3-4 días por semana son suficientes. Si notas agujetas fuertes o dolor articular, convierte un día en sesión de movilidad.', 0);
    if (nd === 7) add('Entrenamiento', '🛌', 'Descanso', 'Entrenar los 7 días exige dormir y comer bien. Hemos incluido un día de recuperación activa: no lo conviertas en intenso.', 1);
    if (nd === 1) add('Entrenamiento', '📅', 'Un día es un buen comienzo', 'Con una sesión semanal mantendrás la forma; para progresar de verdad intenta llegar a 2-3 días.', 1);
    add('Entrenamiento', '🎯', 'Técnica antes que repeticiones', 'Termina cada serie con 1-3 repeticiones "en la recámara" (RIR 1-3). Cuando completes todas las series en el máximo del rango, la app te subirá de nivel.', 2);
    add('Entrenamiento', '📈', 'Descarga cada 6-8 semanas', 'Planifica una semana con la mitad de series cada 6-8 semanas de progreso continuado, o antes si te notas estancado.', 3);
    const g = p.goal;
    if (g === 'fuerza') add('Entrenamiento', '⏱️', 'Descansa lo necesario', 'Para fuerza los descansos largos (2-3 min) son productivos. No acortes el temporizador si la siguiente serie va a salir peor.', 2);
    if (g === 'hipertrofia') add('Entrenamiento', '💪', 'Volumen semanal', 'Apunta a 10-20 series semanales por grupo muscular, cerca del fallo técnico. Prioriza la fase excéntrica lenta (2-3 s).', 2);
    if (g === 'resistencia') add('Entrenamiento', '🔁', 'Densidad', 'Cuando la rutina se quede corta, reduce descansos 10-15 s antes de subir de variante.', 2);
    if (g === 'habilidades' || (p.interests || []).includes('habilidades')) {
      if (L.skill >= 4) add('Entrenamiento', '🤸', 'Habilidades al principio', 'Practica la habilidad al inicio de la sesión, fresco. Calidad sobre cantidad: para la serie cuando pierdas la forma.', 1);
      else add('Entrenamiento', '🧱', 'Primero la base', 'Para habilidades como el pino o el front lever necesitas una base: ~15 flexiones, 5 dominadas y 45 s de hollow body. La rutina está enfocada a construirla.', 1);
    }

    // Material (siempre opcional, prioridad baja)
    if (!eq.size) add('Entrenamiento', '🏠', 'Progresar sin material', 'Puedes seguir subiendo dificultad sin comprar nada: baja lento (tempo excéntrico 3-1-1), añade pausas isométricas de 2-3 s, pasa a variantes unilaterales o usa ejercicios deslizantes con calcetines o una toalla.', 2);
    if (!eq.has('bar')) add('Material', '🛒', 'La mejor inversión: barra de dominadas', 'Una barra de puerta (20-35 €) desbloquea dominadas, elevaciones de piernas y front lever. Mientras tanto, la rutina usa remos con toalla y jalones tumbado.', 3);
    if (eq.has('bar') && !eq.has('band') && L.pull_v <= 4) add('Material', '🎗️', 'Bandas elásticas', 'Un juego de bandas (15-25 €) permite hacer dominadas asistidas con recorrido completo, la forma más rápida de llegar a la primera dominada.', 3);
    if (!eq.has('rings') && avgL >= 5) add('Material', '⭕', 'Anillas', 'Con tu nivel, unas anillas de madera (25-40 €) añaden fondos, remos y flexiones mucho más exigentes y se cuelgan en cualquier árbol o barra.', 3);
    if (!eq.has('parallels') && L.push_h >= 4) add('Material', '🟰', 'Fondos', 'Dos sillas robustas enfrentadas o unas paralelas bajas sirven para fondos completos, uno de los mejores ejercicios de empuje.', 3);

    // Limitaciones
    if (lim.includes('wrists')) add('Salud', '✋', 'Muñecas', 'Calienta bien las muñecas, haz flexiones sobre puños o agarres (paralelas, mancuernas) y evita apoyos con la muñeca muy extendida si duele.', 0);
    if (lim.includes('shoulders')) add('Salud', '🦴', 'Hombros', 'Hemos retirado fondos profundos y pinos. Añade rotaciones externas con banda y retracciones escapulares. Si un ejercicio duele (no confundir con esfuerzo), para.', 0);
    if (lim.includes('knees')) add('Salud', '🦵', 'Rodillas', 'Sin saltos y con sentadillas a caja para controlar la profundidad. Fortalecer cuádriceps y glúteo suele mejorar las molestias, sin superar un dolor 3/10.', 0);
    if (lim.includes('back')) add('Salud', '🔙', 'Espalda baja', 'Prioriza dead bug, bird dog y plancha lateral (los "tres grandes" de McGill). Mantén la columna neutra y evita ejercicios que reproduzcan el dolor.', 0);
    if (lim.includes('elbows')) add('Salud', '💪', 'Codos', 'Evita las flexiones diamante y calienta con series ligeras. Aumenta el volumen de tracción poco a poco.', 1);
    if (p.age >= 40) add('Salud', '🧓', 'Calentamiento más largo', 'A partir de los 40 conviene alargar el calentamiento y la movilidad. Ya los hemos incluido en cada sesión.', 2);
    if (p.age >= 60 || (b && b >= 35)) add('Salud', '🩺', 'Revisión médica', 'Antes de aumentar la intensidad es recomendable una revisión médica, sobre todo si hay hipertensión, diabetes o problemas cardiacos.', 0);
    if (b && b >= 30) add('Salud', '🦶', 'Bajo impacto', 'Hemos eliminado saltos para proteger articulaciones. Caminar a diario y la fuerza son la mejor combinación para perder grasa de forma sostenible.', 1);

    return R.sort((a, b) => a.prio - b.prio);
  }

  /* ---------- Sesiones rápidas 100 % sin material ---------- */
  const QUICK_WORKOUTS = [
    { id: 'movilidad_express', n: 'Movilidad y espalda sana', mins: 8, icon: '🧘', desc: 'Suelta cuello, hombros, cadera y zona lumbar sin sudar.', tag: 'Movilidad' },
    { id: 'core_acero', n: 'Core de acero', mins: 10, icon: '🧱', desc: '4 ejercicios de abdomen, oblicuos y control lumbar en el suelo.', tag: 'Core' },
    { id: 'cardio_silencioso', n: 'Cardio sin saltos (sin ruido)', mins: 12, icon: '🤫', desc: 'Sube pulsaciones sin molestar a los vecinos ni cargar rodillas.', tag: 'Bajo impacto' },
    { id: 'espalda_postura', n: 'Espalda y postura en casa', mins: 15, icon: '🦴', desc: 'Tracción horizontal, vertical y lumbar 100% en el suelo.', tag: 'Tracción' },
    { id: 'fullbody_express', n: 'Cuerpo completo exprés', mins: 15, icon: '⚡', desc: 'Empuje, tracción, piernas y core adaptados a tu nivel.', tag: 'Completo' },
    { id: 'hiit_quema', n: 'Circuito metabólico HIIT', mins: 12, icon: '🔥', desc: 'Fuerza breve + finisher por intervalos de alta densidad.', tag: 'HIIT' },
  ];

  const isNoEqEx = ex => !!ex && (!ex.eq || ex.eq.length === 0);
  const allowedNoEq = (ex, effP, quiet = false) => isNoEqEx(ex) && allowed(ex, effP) && (!quiet || !ex.impact);

  function pickNoEq(fam, targetLvl, effP, used = [], quiet = false) {
    const list = family(fam, effP).filter(e => isNoEqEx(e) && (!quiet || !e.impact) && !used.includes(e.id));
    if (!list.length) return null;
    const under = list.filter(e => e.lvl <= targetLvl);
    return under.length ? under[under.length - 1] : (list[0].lvl <= targetLvl + 1 ? list[0] : null);
  }

  function pickFirstNoEq(ids, effP, used = [], quiet = false) {
    for (const id of ids) {
      const ex = EX[id];
      if (ex && allowedNoEq(ex, effP, quiet) && !used.includes(id)) return ex;
    }
    return null;
  }

  function quickItem(ex, effP, sets = 2, rest = 30, role = 'main') {
    const it = { ...prescribe(ex, effP, role), sets, rest };
    if (it.type === 'time') it.target = [Math.min(it.target[0], 25), Math.min(it.target[1], 35)];
    return it;
  }

  function buildQuickWorkout(quickId, p, levels = null) {
    const meta = QUICK_WORKOUTS.find(q => q.id === quickId);
    if (!meta) return null;
    const effP = { ...p, equipment: [] };
    const L = levels || assess(effP);
    const items = [];
    const used = [];
    let finisher = null;
    let warmup = [];
    let cooldown = [];
    const quiet = quickId === 'cardio_silencioso';
    const isMob = quickId === 'movilidad_express';

    const pushEx = (ex, sets = 2, rest = 30, role = 'main') => {
      if (!ex || used.includes(ex.id) || !allowedNoEq(ex, effP, quiet)) return false;
      used.push(ex.id);
      items.push(quickItem(ex, effP, sets, rest, role));
      return true;
    };

    if (quickId === 'movilidad_express') {
      warmup = ['cat_cow', 'arm_circles', 'hip_circles', 'deep_squat', 'leg_swings', 'wrists'].filter(id => MOBILITY[id]);
      cooldown = ['chest_stretch', 'child_pose', 'hamstring', 'quad', 'hinge_stretch', 'breathing'].filter(id => MOBILITY[id]);
    } else if (quickId === 'core_acero') {
      const c1 = pickNoEq('core_a', L.core_a, effP, used) || pickFirstNoEq(['dead_bug', 'plank', 'hollow_tuck'], effP, used);
      pushEx(c1, 2, 25);
      const p1 = pickFirstNoEq(['side_plank'], effP, used) || pickNoEq('core_p', L.core_p, effP, used);
      pushEx(p1, 2, 25);
      const c2 = pickNoEq('core_a', L.core_a, effP, used) || pickFirstNoEq(['plank', 'hollow_tuck', 'dead_bug', 'lying_leg_raise'], effP, used);
      pushEx(c2, 2, 25);
      const p2 = pickNoEq('core_p', L.core_p, effP, used) || pickFirstNoEq(['bird_dog', 'superman', 'arch_hold', 'side_plank'], effP, used);
      pushEx(p2, 2, 25);
      // Ajustar objetivos para caber con comodidad en ~10 min manteniendo los 4 ejercicios
      for (const it of items) {
        if (it.type === 'time') it.target = [15, 25];
        else it.target = [Math.min(it.target[0], 8), Math.min(it.target[1], 10)];
      }
      warmup = ['cat_cow', 'hip_circles'].filter(id => MOBILITY[id]);
      cooldown = ['child_pose', 'breathing'].filter(id => MOBILITY[id]);
    } else if (quickId === 'cardio_silencioso') {
      const sq = pickFirstNoEq(L.squat <= 1 ? ['chair_squat', 'squat'] : ['squat', 'pause_squat', 'chair_squat'], effP, used, true) || pickNoEq('squat', L.squat, effP, used, true);
      pushEx(sq, 2, 30);
      const pu = pickFirstNoEq(L.push_h <= 1 ? ['wall_pushup', 'knee_pushup'] : L.push_h <= 2 ? ['knee_pushup', 'wall_pushup', 'pushup'] : ['pushup', 'knee_pushup', 'wall_pushup'], effP, used, true) || pickNoEq('push_h', L.push_h, effP, used, true);
      pushEx(pu, 2, 30);
      const finIds = ['mountain_climber', 'glute_bridge', 'plank', 'squat', 'pushup', 'knee_pushup']
        .filter(id => EX[id] && allowedNoEq(EX[id], effP, true))
        .slice(0, 3);
      if (finIds.length) finisher = { ids: finIds, work: 25, rest: 15, rounds: 2 };
      warmup = ['march', 'cat_cow'].filter(id => MOBILITY[id]);
      cooldown = ['hinge_stretch', 'breathing'].filter(id => MOBILITY[id]);
    } else if (quickId === 'espalda_postura') {
      const ph = pickNoEq('pull_h', L.pull_h, effP, used);
      pushEx(ph, 2, 35);
      const pv = pickNoEq('pull_v', L.pull_v, effP, used);
      pushEx(pv, 2, 35);
      const cp1 = pickNoEq('core_p', L.core_p, effP, used);
      pushEx(cp1, 2, 30);
      // Completar hasta 4 ejercicios priorizando tracción y cadena posterior en suelo
      for (const fam of ['pull_h', 'pull_v', 'core_p', 'hinge']) {
        if (items.length >= 4) break;
        const extra = pickNoEq(fam, L[fam] || 1, effP, used);
        pushEx(extra, 2, 30);
      }
      warmup = ['cat_cow', 'arm_circles', 'hip_circles'].filter(id => MOBILITY[id]);
      cooldown = ['chest_stretch', 'child_pose', 'breathing'].filter(id => MOBILITY[id]);
    } else if (quickId === 'fullbody_express') {
      const pu = pickNoEq('push_h', L.push_h, effP, used);
      pushEx(pu, 2, 30);
      const pl = pickNoEq('pull_v', L.pull_v, effP, used) || pickNoEq('pull_h', L.pull_h, effP, used) || pickNoEq('core_p', L.core_p, effP, used);
      pushEx(pl, 2, 30);
      const sq = pickNoEq('squat', L.squat, effP, used);
      pushEx(sq, 2, 30);
      const cr = pickNoEq('core_a', L.core_a, effP, used);
      pushEx(cr, 2, 30);
      warmup = [lowImpact(effP) ? 'march' : 'jacks', 'cat_cow', 'arm_circles'].filter(id => MOBILITY[id]);
      cooldown = ['hinge_stretch', 'breathing'].filter(id => MOBILITY[id]);
    } else if (quickId === 'hiit_quema') {
      const pu = pickNoEq('push_h', L.push_h, effP, used);
      pushEx(pu, 2, 30);
      const sq = pickNoEq('squat', L.squat, effP, used) || pickNoEq('hinge', L.hinge, effP, used);
      pushEx(sq, 2, 30);
      const baseFin = makeFinisher(effP, L, false);
      const validIds = (baseFin.ids || []).filter(id => EX[id] && allowedNoEq(EX[id], effP, false));
      finisher = validIds.length ? { ids: validIds, work: 25, rest: 15, rounds: 2 } : null;
      warmup = [lowImpact(effP) ? 'march' : 'jacks', 'cat_cow'].filter(id => MOBILITY[id]);
      cooldown = ['hinge_stretch', 'breathing'].filter(id => MOBILITY[id]);
    }

    const day = {
      key: 'QUICK_' + quickId,
      quickId,
      name: meta.n,
      weekday: null,
      items,
      finisher,
      warmup,
      cooldown,
      targetMinutes: meta.mins,
      noEquip: true,
      light: isMob,
      mobility: isMob,
    };

    if (!isMob) {
      const fitOpts = {
        levels: L,
        noEquip: true,
        noImpact: quiet,
        keepFinisher: quickId === 'hiit_quema' || quickId === 'cardio_silencioso',
        minEx: quickId === 'core_acero' ? 4 : undefined,
      };
      fitDayToMinutes(day, meta.mins, effP, fitOpts);
      if (quiet) {
        day.warmup = day.warmup.map(id => (id === 'jacks' ? 'march' : id)).filter((id, idx, arr) => MOBILITY[id] && arr.indexOf(id) === idx);
      }
      day.items = day.items.filter(it => allowedNoEq(EX[it.exId], effP, quiet));
      if (day.finisher) {
        day.finisher.ids = (day.finisher.ids || []).filter(id => allowedNoEq(EX[id], effP, quiet));
        if (!day.finisher.ids.length) day.finisher = null;
      }
    }

    return day;
  }

  /* ---------- Equilibrio muscular semanal ---------- */
  function weeklyVolume(plan, sessions) {
    const groups = [
      { id: 'push', n: 'Empuje', fams: ['push_h', 'push_v', 'dips'], planned: 0, done: 0, color: 'var(--accent)' },
      { id: 'pull', n: 'Tracción', fams: ['pull_v', 'pull_h'], planned: 0, done: 0, color: 'var(--sleep)' },
      { id: 'legs', n: 'Piernas', fams: ['squat', 'hinge', 'calves'], planned: 0, done: 0, color: 'var(--food)' },
      { id: 'core', n: 'Core', fams: ['core_a', 'core_p'], planned: 0, done: 0, color: 'var(--muted)' },
    ];
    const byFam = {};
    for (const g of groups) for (const f of g.fams) byFam[f] = g;

    for (const d of (plan && Array.isArray(plan.days) ? plan.days : [])) {
      for (const it of (d.items || [])) {
        const fam = it.fam || EX[it.exId]?.fam;
        if (fam && byFam[fam]) byFam[fam].planned += (+it.sets || 0);
      }
    }

    const weekAgo = Date.now() - 7 * 864e5;
    for (const s of (Array.isArray(sessions) ? sessions : [])) {
      if (!s || !(s.date >= weekAgo)) continue;
      for (const e of (s.entries || [])) {
        const fam = EX[e.exId]?.fam;
        if (!fam || !byFam[fam]) continue;
        byFam[fam].done += (e.sets || []).filter(x => x && x.done).length;
      }
    }

    const push = groups[0];
    const pull = groups[1];
    const legs = groups[2];
    let insight;
    if (pull.planned === 0 || pull.planned < push.planned * 0.65) {
      insight = 'Conviene equilibrar la semana añadiendo más tracción o probando «Espalda y postura en casa».';
    } else if (legs.planned < (push.planned + pull.planned) * 0.3) {
      insight = 'No descuides piernas y cadena posterior: equilibrar tren inferior mejora fuerza y postura.';
    } else {
      insight = 'Tu reparto semanal entre empuje, tracción, piernas y core está bien equilibrado.';
    }

    return {
      groups: groups.map(({ id, n, planned, done, color }) => ({ id, n, planned, done, color })),
      insight,
    };
  }

  /* ---------- Mapa de progresiones ---------- */
  function progressionPaths(p, plan, noEquipOnly = false) {
    const fams = ['push_h', 'push_v', 'dips', 'pull_v', 'pull_h', 'squat', 'hinge', 'core_a'];
    const effP = noEquipOnly ? { ...p, equipment: [] } : p;
    const L = extractCurrentLevels(plan, effP);
    const inPlanIds = new Set();
    for (const d of (plan && Array.isArray(plan.days) ? plan.days : [])) {
      for (const it of (d.items || [])) inPlanIds.add(it.exId);
    }

    return fams.map(fam => {
      const list = family(fam, effP);
      const exactMatches = list.filter(e => inPlanIds.has(e.id));
      let curIds;
      let curLvl;
      if (exactMatches.length) {
        curIds = new Set(exactMatches.map(e => e.id));
        curLvl = Math.max(...exactMatches.map(e => e.lvl));
      } else {
        const targetL = L[fam] || 1;
        const under = list.filter(e => e.lvl <= targetL);
        const curEx = under.length ? under[under.length - 1] : null;
        curIds = curEx ? new Set([curEx.id]) : new Set();
        curLvl = curEx ? curEx.lvl : 0;
      }

      let nextAssigned = false;
      const steps = list.map(e => {
        let state;
        if (curIds.has(e.id)) state = 'cur';
        else if (e.lvl < curLvl) state = 'done';
        else if (!nextAssigned && e.lvl > curLvl) { state = 'next'; nextAssigned = true; }
        else state = 'locked';
        return { id: e.id, n: e.n, lvl: e.lvl, noEq: !(e.eq && e.eq.length), state };
      });

      const meta = FAMILIES[fam] || { name: fam, short: fam, color: 'var(--accent)' };
      return { fam, name: meta.name, short: meta.short, color: meta.color, curLvl, steps };
    });
  }

  return { refreshMobility, mobMin, DAYS, DAYS_S, GOALS, SPLITS, SPLIT_NAMES, QUICK_WORKOUTS, assess, generate, prescribe, family, allowed, hasEq, pick, estimateMin, getDayTargetMin, fitDayToMinutes, adaptDayForToday, updateSchedule, updateDayDuration, moveDayToWeekday, extractCurrentLevels, entriesFor, setVal, applyProgress, swapExercise, recommendations, energy, bmi, bmiLabel, lowImpact, nextIn, DAY_TPL, buildQuickWorkout, weeklyVolume, progressionPaths };
})();
