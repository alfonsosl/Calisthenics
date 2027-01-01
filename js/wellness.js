/* Bienestar: comidas rápidas, hidratación, sueño y desconexión nocturna */
const Wellness = (() => {
  /* ---------------- Constantes ---------------- */
  const DIETS = {
    omnivora: { label: 'Omnívora', icon: '🍽️' },
    mediterranea: { label: 'Mediterránea', icon: '🫒' },
    vegetariana: { label: 'Vegetariana', icon: '🥚' },
    vegana: { label: 'Vegana', icon: '🌱' },
    sin_gluten: { label: 'Sin gluten', icon: '🌾' },
  };

  const SLOTS = {
    desayuno: { id: 'desayuno', label: 'Desayuno', time: '08:00', icon: '☀️' },
    media_manana: { id: 'media_manana', label: 'Media mañana', time: '11:00', icon: '🥪' },
    comida: { id: 'comida', label: 'Comida', time: '14:00', icon: '🍽️' },
    merienda: { id: 'merienda', label: 'Merienda', time: '17:30', icon: '🍎' },
    cena: { id: 'cena', label: 'Cena', time: '21:00', icon: '🌙' },
  };

  const SLOT_LAYOUTS = {
    3: ['desayuno', 'comida', 'cena'],
    4: ['desayuno', 'comida', 'merienda', 'cena'],
    5: ['desayuno', 'media_manana', 'comida', 'merienda', 'cena'],
  };

  const SLEEP_HABITS = [
    { id: 'no_screens', label: 'Sin pantallas 30 min', icon: '📵' },
    { id: 'light_dinner', label: 'Cena ligera', icon: '🍲' },
    { id: 'cool_room', label: 'Cuarto fresco y oscuro', icon: '🌙' },
  ];

  const SLEEP_HOUR_CHIPS = [5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9];
  const SLEEP_TARGET_CHIPS = [7, 7.5, 8, 8.5, 9];
  const SLEEP_SHEET_TARGETS = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];
  const QUALITY_OPTS = [
    { v: 1, icon: '😫', label: 'Mal' },
    { v: 2, icon: '🙂', label: 'Normal' },
    { v: 3, icon: '✨', label: 'Muy bien' },
  ];

  // 43 ideas rápidas (5-15 min). Cada combinación (slot × dieta) tiene al menos 3 opciones.
  const MEAL_IDEAS = [
    // --- Desayuno (9) ---
    { id: 'd1', slot: 'desayuno', name: 'Tostadas con huevos revueltos y aguacate', desc: 'Pan integral, 2 huevos revueltos con una pizca de sal y medio aguacate.', mins: 8, prot: 18, kcal: 420, diets: ['omnivora', 'mediterranea', 'vegetariana'], post: true },
    { id: 'd2', slot: 'desayuno', name: 'Yogur griego con frutos rojos y nueces', desc: 'Yogur griego natural, un puñado de frutos rojos, 4 nueces y canela.', mins: 5, prot: 16, kcal: 320, diets: ['omnivora', 'mediterranea', 'vegetariana', 'sin_gluten'] },
    { id: 'd3', slot: 'desayuno', name: 'Avena rápida con plátano y bebida de soja', desc: 'Copos de avena cocidos 3 min en bebida de soja con plátano y chía.', mins: 6, prot: 14, kcal: 390, diets: ['omnivora', 'mediterranea', 'vegetariana', 'vegana'] },
    { id: 'd4', slot: 'desayuno', name: 'Tostada con tomate, AOVE y jamón serrano', desc: 'Pan integral con tomate triturado, aceite de oliva virgen y lonchas de jamón.', mins: 5, prot: 17, kcal: 350, diets: ['omnivora', 'mediterranea'] },
    { id: 'd5', slot: 'desayuno', name: 'Tostadas de hummus, tomate y semillas', desc: 'Pan integral con hummus generoso, rodajas de tomate y semillas de sésamo.', mins: 5, prot: 12, kcal: 360, diets: ['omnivora', 'mediterranea', 'vegetariana', 'vegana'] },
    { id: 'd6', slot: 'desayuno', name: 'Tortilla francesa con espinacas y queso fresco', desc: '2 huevos batidos con un puñado de espinacas frescas y queso fresco troceado.', mins: 7, prot: 22, kcal: 310, diets: ['omnivora', 'mediterranea', 'vegetariana', 'sin_gluten'], post: true },
    { id: 'd7', slot: 'desayuno', name: 'Revuelto de tofu con cúrcuma y pan sin gluten', desc: 'Tofu firme desmenuzado salteado con cúrcuma, tomate y 2 rebanadas sin gluten.', mins: 10, prot: 20, kcal: 360, diets: ['omnivora', 'vegetariana', 'vegana', 'sin_gluten'], post: true },
    { id: 'd8', slot: 'desayuno', name: 'Pudin de chía con soja y frutos rojos', desc: 'Semillas de chía hidratadas en bebida de soja sin azúcar con fruta y almendra.', mins: 5, prot: 13, kcal: 300, diets: ['omnivora', 'mediterranea', 'vegetariana', 'vegana', 'sin_gluten'] },
    { id: 'd9', slot: 'desayuno', name: 'Tortitas de maíz con queso cottage y pavo', desc: '3 tortitas de maíz con queso cottage, pavo natural y un toque de pimienta.', mins: 5, prot: 24, kcal: 290, diets: ['omnivora', 'sin_gluten'], post: true },

    // --- Media mañana (8) ---
    { id: 'mm1', slot: 'media_manana', name: 'Manzana con crema de cacahuete', desc: '1 manzana en gajos con una cucharada grande de crema de cacahuete 100%.', mins: 5, prot: 6, kcal: 220, diets: ['omnivora', 'mediterranea', 'vegetariana', 'vegana', 'sin_gluten'] },
    { id: 'mm2', slot: 'media_manana', name: 'Queso fresco batido con nueces', desc: 'Tarrina de queso fresco batido 0% con un puñado de nueces y canela.', mins: 5, prot: 18, kcal: 210, diets: ['omnivora', 'mediterranea', 'vegetariana', 'sin_gluten'], post: true },
    { id: 'mm3', slot: 'media_manana', name: 'Tortitas de arroz con pavo y aguacate', desc: '2 tortitas de arroz integral con lonchas de pavo y aguacate aplastado.', mins: 5, prot: 14, kcal: 230, diets: ['omnivora', 'sin_gluten'] },
    { id: 'mm4', slot: 'media_manana', name: 'Plátano y puñado de almendras', desc: 'Energía limpia y rápida: 1 plátano maduro con 25 g de almendras tostadas.', mins: 5, prot: 7, kcal: 250, diets: ['omnivora', 'mediterranea', 'vegetariana', 'vegana', 'sin_gluten'] },
    { id: 'mm5', slot: 'media_manana', name: 'Vaso de kéfir con pera y lino', desc: 'Kéfir natural frío con pera troceada y una cucharadita de lino molido.', mins: 5, prot: 10, kcal: 200, diets: ['omnivora', 'mediterranea', 'vegetariana', 'sin_gluten'] },
    { id: 'mm6', slot: 'media_manana', name: 'Tostada integral con atún y tomate', desc: 'Rebanada de pan integral con tomate natural y media lata de atún al natural.', mins: 5, prot: 17, kcal: 220, diets: ['omnivora', 'mediterranea'], post: true },
    { id: 'mm7', slot: 'media_manana', name: 'Edamame cocido con escamas de sal', desc: 'Edamame listo en 5 min al microondas o vapor con un toque de sal y limón.', mins: 6, prot: 16, kcal: 190, diets: ['omnivora', 'vegetariana', 'vegana', 'sin_gluten'], post: true },
    { id: 'mm8', slot: 'media_manana', name: 'Hummus con bastones de zanahoria', desc: '3 cucharadas de hummus con zanahoria y pepino cortados en tiras.', mins: 5, prot: 7, kcal: 185, diets: ['omnivora', 'mediterranea', 'vegetariana', 'vegana', 'sin_gluten'] },

    // --- Comida (9) ---
    { id: 'c1', slot: 'comida', name: 'Bol de arroz, pollo y brócoli', desc: 'Arroz cocido rápido, pechuga de pollo a la plancha, brócoli y chorro de AOVE.', mins: 12, prot: 38, kcal: 540, diets: ['omnivora', 'sin_gluten'], post: true },
    { id: 'c2', slot: 'comida', name: 'Ensalada de garbanzos, atún y huevo', desc: 'Garbanzos de bote enjuagados, atún, huevo cocido, tomate y aceite de oliva.', mins: 8, prot: 34, kcal: 490, diets: ['omnivora', 'mediterranea', 'sin_gluten'], post: true },
    { id: 'c3', slot: 'comida', name: 'Pasta integral con salmón y espinacas', desc: 'Pasta integral rápida con salmón a la plancha o ahumado, espinacas y limón.', mins: 14, prot: 32, kcal: 580, diets: ['omnivora', 'mediterranea'], post: true },
    { id: 'c4', slot: 'comida', name: 'Ensalada templada de lentejas y feta', desc: 'Lentejas de bote, queso feta desmenuzado, pepino, tomate cherry y orégano.', mins: 8, prot: 24, kcal: 460, diets: ['omnivora', 'mediterranea', 'vegetariana', 'sin_gluten'] },
    { id: 'c5', slot: 'comida', name: 'Wok de tofu, arroz basmati y verduras', desc: 'Tofu dorado en sartén, arroz basmati, pimiento, brócoli y tamari sin gluten.', mins: 15, prot: 26, kcal: 520, diets: ['omnivora', 'vegetariana', 'vegana', 'sin_gluten'], post: true },
    { id: 'c6', slot: 'comida', name: 'Ensalada de alubias, aguacate y tomate', desc: 'Alubias blancas cocidas, medio aguacate, cebolla morada, tomate y vinagre.', mins: 8, prot: 18, kcal: 450, diets: ['omnivora', 'mediterranea', 'vegetariana', 'vegana', 'sin_gluten'] },
    { id: 'c7', slot: 'comida', name: 'Wrap integral de huevo y aguacate', desc: 'Tortilla integral rellena de 2 huevos picados, aguacate, tomate y canónigos.', mins: 10, prot: 21, kcal: 480, diets: ['omnivora', 'mediterranea', 'vegetariana'] },
    { id: 'c8', slot: 'comida', name: 'Quinoa con garbanzos especiados y espinacas', desc: 'Quinoa cocida con garbanzos salteados al pimentón, espinacas y pipas.', mins: 12, prot: 22, kcal: 510, diets: ['omnivora', 'mediterranea', 'vegetariana', 'vegana', 'sin_gluten'], post: true },
    { id: 'c9', slot: 'comida', name: 'Ternera a la plancha con patata y judías', desc: 'Filete fino de ternera, patata cocida 7 min al microondas y judías verdes.', mins: 14, prot: 36, kcal: 510, diets: ['omnivora', 'sin_gluten'], post: true },

    // --- Merienda (8) ---
    { id: 'm1', slot: 'merienda', name: 'Batido de plátano, yogur griego y cacao', desc: 'Plátano, yogur griego, leche y una cucharadita de cacao puro batidos al momento.', mins: 5, prot: 16, kcal: 270, diets: ['omnivora', 'mediterranea', 'vegetariana', 'sin_gluten'], post: true },
    { id: 'm2', slot: 'merienda', name: 'Tostada integral con cottage y tomate', desc: 'Pan integral con queso cottage cremoso, orégano y un hilo de aceite de oliva.', mins: 5, prot: 17, kcal: 250, diets: ['omnivora', 'mediterranea', 'vegetariana'], post: true },
    { id: 'm3', slot: 'merienda', name: 'Batido de soja, plátano y cacahuete', desc: 'Bebida de soja sin azúcar, 1 plátano y una cucharada de crema de cacahuete.', mins: 5, prot: 14, kcal: 290, diets: ['omnivora', 'mediterranea', 'vegetariana', 'vegana', 'sin_gluten'], post: true },
    { id: 'm4', slot: 'merienda', name: 'Yogur natural con avena, kiwi y pipas', desc: 'Yogur natural, 3 cucharadas de avena fina, kiwi en dados y pipas de calabaza.', mins: 5, prot: 12, kcal: 260, diets: ['omnivora', 'mediterranea', 'vegetariana'] },
    { id: 'm5', slot: 'merienda', name: 'Guacamole con tortitas de maíz', desc: 'Medio aguacate machacado con lima y tomate acompañado de 2 tortitas de maíz.', mins: 6, prot: 5, kcal: 240, diets: ['omnivora', 'mediterranea', 'vegetariana', 'vegana', 'sin_gluten'] },
    { id: 'm6', slot: 'merienda', name: 'Sándwich de pavo, queso y rúcula', desc: 'Dos rebanadas de pan integral con pechuga de pavo, queso tierno y rúcula.', mins: 5, prot: 20, kcal: 280, diets: ['omnivora'] },
    { id: 'm7', slot: 'merienda', name: 'Yogur de soja con frutos rojos y nueces', desc: 'Yogur vegetal de soja natural, frutos rojos y un puñado pequeño de nueces.', mins: 5, prot: 11, kcal: 230, diets: ['omnivora', 'vegetariana', 'vegana', 'sin_gluten'] },
    { id: 'm8', slot: 'merienda', name: 'Rollitos de jamón cocido, queso fresco y pera', desc: 'Lonchas de jamón cocido extra enrolladas con queso fresco y pera en gajos.', mins: 5, prot: 18, kcal: 220, diets: ['omnivora', 'sin_gluten'] },

    // --- Cena (9) ---
    { id: 'ce1', slot: 'cena', name: 'Tortilla de calabacín y ensalada de tomate', desc: 'Calabacín fino pasado 4 min por la sartén con 2 huevos y tomate aliñado.', mins: 12, prot: 18, kcal: 330, diets: ['omnivora', 'mediterranea', 'vegetariana', 'sin_gluten'] },
    { id: 'ce2', slot: 'cena', name: 'Salmón al micro con espárragos verdes', desc: 'Lomo de salmón tapado 4 min al microondas con limón y espárragos salteados.', mins: 10, prot: 30, kcal: 390, diets: ['omnivora', 'mediterranea', 'sin_gluten'], post: true },
    { id: 'ce3', slot: 'cena', name: 'Merluza a la plancha con judías verdes', desc: 'Lomo de merluza con ajo y perejil junto a judías verdes salteadas con AOVE.', mins: 12, prot: 29, kcal: 290, diets: ['omnivora', 'mediterranea', 'sin_gluten'], post: true },
    { id: 'ce4', slot: 'cena', name: 'Crema de calabacín con huevo poché', desc: 'Crema suave caliente con un huevo escalfado o cocido y pipas de calabaza.', mins: 8, prot: 15, kcal: 280, diets: ['omnivora', 'mediterranea', 'vegetariana', 'sin_gluten'] },
    { id: 'ce5', slot: 'cena', name: 'Revuelto de setas, ajos tiernos y queso', desc: 'Salteado rápido de setas con 2 huevos batidos y dados de queso fresco.', mins: 10, prot: 21, kcal: 320, diets: ['omnivora', 'mediterranea', 'vegetariana', 'sin_gluten'] },
    { id: 'ce6', slot: 'cena', name: 'Tofu a la plancha con pimientos y calabacín', desc: 'Tiras de tofu firme doradas con verduras salteadas, pimentón y AOVE.', mins: 12, prot: 22, kcal: 340, diets: ['omnivora', 'vegetariana', 'vegana', 'sin_gluten'], post: true },
    { id: 'ce7', slot: 'cena', name: 'Ensalada tibia de garbanzos y espinacas', desc: 'Espinacas salteadas 2 min con garbanzos, comino y un hilo de tahini con limón.', mins: 10, prot: 17, kcal: 380, diets: ['omnivora', 'mediterranea', 'vegetariana', 'vegana', 'sin_gluten'] },
    { id: 'ce8', slot: 'cena', name: 'Pechuga de pavo con tomate aliñado', desc: 'Filetes finos de pavo a la plancha con tomate maduro, orégano y aceite de oliva.', mins: 10, prot: 34, kcal: 310, diets: ['omnivora', 'mediterranea', 'sin_gluten'], post: true },
    { id: 'ce9', slot: 'cena', name: 'Salteado de verduras con edamame y sésamo', desc: 'Brócoli, zanahoria y calabacín al dente con edamame pelado y semillas de sésamo.', mins: 10, prot: 18, kcal: 310, diets: ['omnivora', 'vegetariana', 'vegana', 'sin_gluten'] },
  ];

  /* ---------------- Estado local de UI (efímero) ---------------- */
  const ui = {
    sub: 'meals',
    ideaSlot: null,
    ideaOffset: {},
    sleepEdit: false,
    sleepDraft: null,
    quickDraft: null,
  };

  let breathState = null;

  /* ---------------- Helpers seguros (sin lecturas globales al evaluar IIFE) ---------------- */
  const esc = s => U.esc(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function localDateKey(d = new Date()) {
    const x = d instanceof Date ? d : new Date(d);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  }

  function todayKey() {
    return (typeof U !== 'undefined' && typeof U.todayKey === 'function') ? U.todayKey() : localDateKey();
  }

  function fmtHours(h) {
    if (h == null || Number.isNaN(+h)) return '–';
    const n = Math.round(+h * 10) / 10;
    return `${Number.isInteger(n) ? n : n.toFixed(1)} h`;
  }

  function defaultWellness() {
    return {
      dietPref: 'omnivora',
      mealsPerDay: 4,
      sleepTarget: 8,
      wakeTime: '07:30',
      days: {},
    };
  }

  function normalizeWellness(raw) {
    const def = defaultWellness();
    const w = raw && typeof raw === 'object' ? raw : {};
    const dietPref = DIETS[w.dietPref] ? w.dietPref : def.dietPref;
    const mealsPerDay = [3, 4, 5].includes(+w.mealsPerDay) ? +w.mealsPerDay : def.mealsPerDay;
    const targetNum = Number(w.sleepTarget);
    const sleepTarget = Number.isFinite(targetNum) ? clamp(Math.round(targetNum * 2) / 2, 6, 10) : def.sleepTarget;
    const wakeTime = typeof w.wakeTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(w.wakeTime) ? w.wakeTime : def.wakeTime;
    const days = w.days && typeof w.days === 'object' ? w.days : {};
    return { dietPref, mealsPerDay, sleepTarget, wakeTime, days };
  }

  function readWellness() {
    const st = Store.get();
    return normalizeWellness(st && st.wellness);
  }

  function ensureWellness() {
    const st = Store.get();
    const norm = normalizeWellness(st.wellness);
    st.wellness = norm;
    return norm;
  }

  function normalizeDay(raw) {
    const d = raw && typeof raw === 'object' ? raw : {};
    const meals = {};
    if (d.meals && typeof d.meals === 'object') {
      for (const [k, v] of Object.entries(d.meals)) {
        if (!v || typeof v !== 'object') continue;
        meals[k] = {
          done: !!v.done,
          protein: !!v.protein,
          veg: !!v.veg,
          ideaId: typeof v.ideaId === 'string' ? v.ideaId : null,
        };
      }
    }
    const sl = d.sleep && typeof d.sleep === 'object' ? d.sleep : {};
    const hrs = sl.hours == null || sl.hours === '' ? null : Number(sl.hours);
    const q = sl.quality == null || sl.quality === '' ? null : Number(sl.quality);
    const habits = Array.isArray(sl.habits) ? [...new Set(sl.habits.filter(h => typeof h === 'string'))] : [];
    return {
      water: Math.max(0, Math.round(Number(d.water) || 0)),
      meals,
      sleep: {
        hours: Number.isFinite(hrs) ? clamp(Math.round(hrs * 2) / 2, 0, 24) : null,
        quality: [1, 2, 3].includes(q) ? q : null,
        habits,
      },
    };
  }

  function getDay(dateKey = todayKey()) {
    const w = readWellness();
    return normalizeDay(w.days[dateKey]);
  }

  function ensureDay(dateKey = todayKey()) {
    const w = ensureWellness();
    const norm = normalizeDay(w.days[dateKey]);
    w.days[dateKey] = norm;
    return norm;
  }

  function saveDay(dayObj, dateKey = todayKey()) {
    const w = ensureWellness();
    w.days[dateKey] = normalizeDay(dayObj);
    Store.save();
    return w.days[dateKey];
  }

  function recentDays(n = 7) {
    const count = Math.max(1, Math.round(Number(n) || 7));
    const w = readWellness();
    const out = [];
    const base = new Date();
    base.setHours(12, 0, 0, 0);
    for (let i = count - 1; i >= 0; i--) {
      const d = new Date(base);
      d.setDate(base.getDate() - i);
      const dateKey = localDateKey(d);
      out.push({ dateKey, day: normalizeDay(w.days[dateKey]) });
    }
    return out;
  }

  function getMealSlots(mealsPerDay) {
    const n = mealsPerDay != null ? +mealsPerDay : readWellness().mealsPerDay;
    const ids = SLOT_LAYOUTS[[3, 4, 5].includes(n) ? n : 4];
    return ids.map(id => SLOTS[id]);
  }

  function timeToMin(hhmm, fallback = 450) {
    if (typeof hhmm !== 'string') return fallback;
    const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
    if (!m) return fallback;
    const h = +m[1], min = +m[2];
    if (h < 0 || h > 23 || min < 0 || min > 59) return fallback;
    return h * 60 + min;
  }

  function minToTime(total) {
    const mod = ((Math.round(total) % 1440) + 1440) % 1440;
    return `${String(Math.floor(mod / 60)).padStart(2, '0')}:${String(mod % 60).padStart(2, '0')}`;
  }

  function calcSleepSchedule(wakeTime, sleepTarget) {
    const wakeMin = timeToMin(wakeTime, 7 * 60 + 30);
    const hrsNum = Number(sleepTarget);
    const hrs = Number.isFinite(hrsNum) ? clamp(hrsNum, 4, 14) : 8;
    const bedMin = wakeMin - hrs * 60;
    return {
      wake: minToTime(wakeMin),
      bed: minToTime(bedMin),
      screens: minToTime(bedMin - 45),
      caffeine: minToTime(bedMin - 8 * 60),
    };
  }

  function getMealSlot(dateKey = todayKey()) {
    const w = readWellness();
    const slots = getMealSlots(w.mealsPerDay);
    const day = normalizeDay(w.days[dateKey]);
    const isToday = dateKey === todayKey();
    if (!isToday) return slots.find(s => !day.meals[s.id]?.done) || slots[0];

    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    let idxByTime = 0;
    for (let i = 0; i < slots.length; i++) {
      const slotMin = timeToMin(slots[i].time, 480);
      if (nowMin >= slotMin - 90) idxByTime = i;
    }
    // Primero busca el primer slot pendiente desde la franja horaria actual
    for (let i = idxByTime; i < slots.length; i++) {
      if (!day.meals[slots[i].id]?.done) return slots[i];
    }
    // Si todo lo posterior está hecho, busca alguno anterior pendiente
    const anyPending = slots.find(s => !day.meals[s.id]?.done);
    return anyPending || slots[idxByTime];
  }

  function isLowSleep(sleep) {
    if (!sleep) return false;
    return (sleep.hours != null && sleep.hours < 6) || sleep.quality === 1;
  }

  function sleepStatus(sleep, target) {
    if (!sleep || sleep.hours == null || sleep.quality == null) return null;
    if (isLowSleep(sleep)) return { label: 'Baja', cls: 'l3' };
    if ((sleep.hours >= target && sleep.quality >= 2) || (sleep.hours >= Math.max(7, target - 0.5) && sleep.quality === 3)) {
      return { label: 'Óptima', cls: 'l1' };
    }
    return { label: 'Correcta', cls: 'l2' };
  }

  function qualityMeta(q) {
    return QUALITY_OPTS.find(x => x.v === q) || null;
  }

  function trainingContext() {
    const st = Store.get();
    const today = U.todayIdx();
    const hasWorkout = !!(st.plan && Array.isArray(st.plan.days) && st.plan.days.some(d => d.weekday === today));
    const day0 = U.dayStart(Date.now());
    const doneToday = !!(st.sessions && st.sessions.some(s => U.dayStart(s.date) === day0));
    return { hasWorkout, doneToday };
  }

  /* ---------------- Guía visual por porciones ---------------- */
  function portionExamples(diet) {
    const prot = {
      vegana: 'Tofu, tempeh, legumbres, edamame, soja texturizada',
      vegetariana: 'Huevos, yogur griego, legumbres, tofu, queso fresco',
      sin_gluten: 'Huevos, pescado, pollo, pavo, legumbres, yogur, tofu',
      mediterranea: 'Pescado, huevos, legumbres, pollo, yogur griego',
    }[diet] || 'Huevos, pollo, pescado, legumbres, yogur griego, tofu';

    const carb = {
      sin_gluten: 'Arroz, patata, boniato, quinoa, fruta, legumbres',
      mediterranea: 'Pan integral, pasta integral, arroz, patata, legumbres, fruta',
    }[diet] || 'Arroz, patata, pan o pasta integral, avena, fruta, legumbres';

    return {
      proteina: prot,
      verdura: 'Brócoli, tomate, espinacas, pimiento, calabacín, fruta',
      carbohidratos: carb,
      grasas: 'Aceite de oliva virgen, aguacate, nueces, almendras, semillas',
    };
  }

  function portionGuide(profile, isTrainingDay = false) {
    const p = profile && typeof profile === 'object' ? profile : {};
    const rawE = (typeof Planner !== 'undefined' && typeof Planner.energy === 'function' && profile)
      ? Planner.energy(profile)
      : null;
    const E = rawE || {
      bmr: 1650,
      tdee: 2200,
      target: 2200,
      note: 'estimación general (completa tu perfil para afinar)',
      prot: [90, 120],
      water: 2.8,
    };

    let diet = 'omnivora';
    try {
      if (typeof Store !== 'undefined') diet = readWellness().dietPref;
    } catch (e) { /* noop en llamadas aisladas */ }
    const ex = portionExamples(diet);

    const goal = p.goal || 'salud';
    const byGoal = {
      perder_grasa: {
        prot: '1,5–2 palmas',
        veg: '2 puños',
        carb: isTrainingDay ? '1 puño' : '½–1 puño',
        fat: '1 pulgar',
        tipT: 'Hoy entrenas: prioriza proteína y verdura, guarda tu ración de carbohidratos para antes o después de moverte y bebe 1-2 vasos extra.',
        tipR: 'Día de descanso: mantén proteína alta y medio plato de verdura para saciarte bien sin pasar hambre.',
      },
      hipertrofia: {
        prot: '1,5–2 palmas',
        veg: '1,5–2 puños',
        carb: isTrainingDay ? '2 puños' : '1,5 puños',
        fat: '1–2 pulgares',
        tipT: 'Hoy entrenas: mete buena proteína y carbohidratos en la comida posterior para recuperar y construir músculo.',
        tipR: 'Día de descanso: hoy es cuando el músculo crece. Mantén tus comidas completas y la proteína repartida.',
      },
      fuerza: {
        prot: '1,5–2 palmas',
        veg: '1,5–2 puños',
        carb: isTrainingDay ? '1,5–2 puños' : '1 puño',
        fat: '1–1,5 pulgares',
        tipT: 'Hoy entrenas: llega con energía comiendo carbohidratos 1,5-3 h antes y repón proteína y agua al terminar.',
        tipR: 'Día de descanso: prioriza proteína, hidratación y buen descanso nocturno para consolidar la fuerza.',
      },
      resistencia: {
        prot: '1–1,5 palmas',
        veg: '1,5–2 puños',
        carb: isTrainingDay ? '2 puños' : '1–1,5 puños',
        fat: '1 pulgar',
        tipT: 'Hoy entrenas: refuerza los carbohidratos y suma 1-2 vasos extra de agua con una pizca de sal si sudas mucho.',
        tipR: 'Día de descanso: recarga despensa con fruta, verdura y cereales o legumbres sin atiborrarte.',
      },
      habilidades: {
        prot: '1,5 palmas',
        veg: '2 puños',
        carb: isTrainingDay ? '1,5 puños' : '1 puño',
        fat: '1 pulgar',
        tipT: 'Hoy entrenas: evita comidas pesadas justo antes de practicar; mejor algo ligero y completa después con proteína y fruta.',
        tipR: 'Día de descanso: comidas sencillas con proteína y verdura te ayudan a mantener energía y ligereza.',
      },
      salud: {
        prot: '1–1,5 palmas',
        veg: '2 puños',
        carb: isTrainingDay ? '1–1,5 puños' : '1 puño',
        fat: '1 pulgar',
        tipT: 'Hoy entrenas: bebe un vaso de agua antes y otro al terminar, y mete una buena fuente de proteína en tu siguiente comida.',
        tipR: 'Día de descanso: busca comidas coloridas con verdura y proteína; come según tu apetito real y sin prisas.',
      },
    };
    const cfg = byGoal[goal] || byGoal.salud;

    return {
      kcal: E.target,
      tdee: E.tdee,
      note: E.note,
      protRange: Array.isArray(E.prot) ? E.prot.slice() : [90, 120],
      waterL: E.water,
      waterGlasses: Math.max(6, Math.round(E.water * 4)),
      portions: [
        { key: 'proteina', icon: '🥚', label: 'Proteína', amount: `${cfg.prot} / comida`, examples: ex.proteina },
        { key: 'verdura', icon: '🥗', label: 'Verdura y fruta', amount: `${cfg.veg} / comida`, examples: ex.verdura },
        { key: 'carbohidratos', icon: '🍚', label: 'Carbohidratos', amount: `${cfg.carb} / comida`, examples: ex.carbohidratos },
        { key: 'grasas', icon: '🫒', label: 'Grasas sanas', amount: `${cfg.fat} / comida`, examples: ex.grasas },
      ],
      dayTip: isTrainingDay ? cfg.tipT : cfg.tipR,
    };
  }

  /* ---------------- Gráfica SVG de barras de sueño ---------------- */
  function sleepBarChart(daysList, target, height = 136) {
    const W = 320, H = height, pt = 18, pb = 22, px = 8;
    const hrs = daysList.map(x => x.day.sleep.hours || 0);
    const mx = Math.max(target + 1, ...hrs, 9);
    const bw = (W - px * 2) / daysList.length;
    const plotH = H - pt - pb;
    const yOf = v => pt + (1 - v / mx) * plotH;
    const ty = yOf(target);
    const dayLetters = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

    const bars = daysList.map((x, i) => {
      const v = x.day.sleep.hours;
      const dt = new Date(x.dateKey + 'T12:00:00');
      const lbl = dayLetters[dt.getDay()];
      const cx = px + i * bw + bw / 2;
      const rx = px + i * bw + Math.max(4, bw * 0.16);
      const rw = Math.max(8, bw - Math.max(8, bw * 0.32));
      if (v == null) {
        return `<rect class="barr well-bar-empty" x="${rx.toFixed(1)}" y="${(H - pb - 3).toFixed(1)}" width="${rw.toFixed(1)}" height="3" rx="2"/><text x="${cx.toFixed(1)}" y="${H - 6}" text-anchor="middle">${lbl}</text>`;
      }
      const h = Math.max(4, (v / mx) * plotH);
      const y = H - pb - h;
      const low = v < 6 || x.day.sleep.quality === 1;
      const met = v >= target;
      const cls = low ? 'barr well-bar-low' : met ? 'barr' : 'barr well-bar-mid';
      const valTxt = Number.isInteger(v) ? String(v) : v.toFixed(1);
      return `<rect class="${cls}" x="${rx.toFixed(1)}" y="${y.toFixed(1)}" width="${rw.toFixed(1)}" height="${h.toFixed(1)}" rx="5"/>
        <text x="${cx.toFixed(1)}" y="${Math.max(10, y - 4).toFixed(1)}" text-anchor="middle" class="well-bar-val">${valTxt}</text>
        <text x="${cx.toFixed(1)}" y="${H - 6}" text-anchor="middle">${lbl}</text>`;
    }).join('');

    return `<svg class="chart" style="height:${H}px" viewBox="0 0 ${W} ${H}" role="img" aria-label="Horas de sueño en los últimos ${daysList.length} días">
      <line class="grid" x1="${px}" x2="${W - px}" y1="${ty.toFixed(1)}" y2="${ty.toFixed(1)}" stroke-dasharray="4 3"/>
      <text x="${W - px}" y="${Math.max(9, ty - 3).toFixed(1)}" text-anchor="end">Meta ${Number.isInteger(target) ? target : target.toFixed(1)}h</text>
      ${bars}
    </svg>`;
  }

  /* ---------------- Subvistas de Bienestar ---------------- */
  function renderMealsSub(st, w, day, guide, hasWorkout) {
    const slots = getMealSlots(w.mealsPerDay);
    const dietInfo = DIETS[w.dietPref] || DIETS.omnivora;
    const pctWater = Math.min(100, Math.round((day.water / guide.waterGlasses) * 100));

    // Checklist de comidas
    const mealRows = slots.map(slot => {
      const m = day.meals[slot.id] || { done: false, protein: false, veg: false, ideaId: null };
      const idea = m.ideaId ? MEAL_IDEAS.find(x => x.id === m.ideaId) : null;
      const title = idea ? idea.name : slot.label;
      const sub = idea ? `${slot.label} · ⏱ ${idea.mins} min · ~${idea.prot} g prot` : `${slot.icon} Toca para marcar como hecha`;
      return `<div class="meal-row ${m.done ? 'done' : ''}">
        <button class="meal-main" data-well="toggle-meal" data-slot="${slot.id}" aria-pressed="${m.done}">
          <span class="meal-time">${esc(slot.time)}</span>
          <span class="grow">
            <b>${esc(title)}</b>
            <span class="meal-sub">${esc(sub)}</span>
          </span>
          <span class="meal-check" aria-hidden="true">${m.done ? '✓' : ''}</span>
        </button>
        ${m.done ? `<div class="meal-tags">
          <button class="chip ${m.protein ? 'on' : ''}" data-well="meal-flag" data-slot="${slot.id}" data-flag="protein" aria-pressed="${m.protein}">🥚 Proteína</button>
          <button class="chip ${m.veg ? 'on' : ''}" data-well="meal-flag" data-slot="${slot.id}" data-flag="veg" aria-pressed="${m.veg}">🥗 Verdura/fruta</button>
        </div>` : ''}
      </div>`;
    }).join('');

    // ¿Qué como ahora?
    const validIds = new Set(slots.map(s => s.id));
    const activeSlot = ui.ideaSlot && validIds.has(ui.ideaSlot) ? ui.ideaSlot : getMealSlot().id;
    let pool = MEAL_IDEAS.filter(x => x.slot === activeSlot && x.diets.includes(w.dietPref));
    if (!pool.length) pool = MEAL_IDEAS.filter(x => x.slot === activeSlot);
    const off = ui.ideaOffset[activeSlot] || 0;
    const shown = pool.length >= 2
      ? [pool[off % pool.length], pool[(off + 1) % pool.length]]
      : pool.slice(0, 2);
    const chosenId = day.meals[activeSlot]?.ideaId || null;

    const ideaCards = shown.map(idea => {
      const picked = chosenId === idea.id;
      return `<div class="idea-card ${picked ? 'picked' : ''}">
        <div class="row between" style="align-items:flex-start;gap:8px">
          <b class="grow">${esc(idea.name)}</b>
          ${idea.post ? '<span class="badge acc">Post-entreno</span>' : ''}
        </div>
        <p class="small muted">${esc(idea.desc)}</p>
        <div class="idea-meta">
          <span>⏱ ${idea.mins} min</span>
          <span>~${idea.prot} g prot</span>
          <span>~${idea.kcal} kcal</span>
        </div>
        <button class="btn sm ${picked ? 'ghost' : 'primary'} block" data-well="pick-idea" data-slot="${activeSlot}" data-id="${idea.id}">
          ${picked ? '✓ Elegida para hoy' : 'Elegir para hoy'}
        </button>
      </div>`;
    }).join('');

    const goalName = (typeof Planner !== 'undefined' && Planner.GOALS?.[st.profile?.goal]?.n) || 'Salud y forma general';

    return `
      <div class="card tight">
        <div class="row between" style="margin-bottom:8px;padding:0 4px">
          <h3 style="margin:0">Tus comidas de hoy</h3>
          <span class="tiny muted">${slots.filter(s => day.meals[s.id]?.done).length}/${slots.length} hechas</span>
        </div>
        ${mealRows}
      </div>

      <div class="card">
        <div class="row between" style="margin-bottom:8px">
          <h3 style="margin:0">💧 Hidratación</h3>
          <span class="small"><b>${day.water} / ${guide.waterGlasses} vasos</b> <span class="tiny muted">(${(day.water * 0.25).toFixed(1)} L)</span></span>
        </div>
        <div class="water-bar" role="progressbar" aria-valuenow="${day.water}" aria-valuemin="0" aria-valuemax="${guide.waterGlasses}">
          <div style="width:${pctWater}%"></div>
        </div>
        <div class="row" style="margin-top:12px">
          <button class="btn ghost" data-well="water" data-d="-1" ${day.water <= 0 ? 'disabled' : ''} aria-label="Quitar un vaso">−</button>
          <button class="btn primary grow" data-well="water" data-d="1">+1 vaso (250 ml)</button>
        </div>
        <p class="tiny muted center" style="margin:8px 0 0">
          ${day.water >= guide.waterGlasses ? '✓ Objetivo diario alcanzado. Buen trabajo.' : `Meta diaria: ${guide.waterL.toFixed(1)} L (${guide.waterGlasses} vasos de 250 ml)`}
        </p>
      </div>

      <div class="card">
        <h3>¿Qué como ahora?</h3>
        <div class="chips" style="margin-bottom:12px">
          ${slots.map(s => `<button class="chip ${s.id === activeSlot ? 'on' : ''}" data-well="idea-slot" data-slot="${s.id}">${s.icon} ${esc(s.label)}</button>`).join('')}
        </div>
        <div class="stack">${ideaCards}</div>
        <button class="btn ghost sm block" style="margin-top:12px" data-well="more-ideas" data-slot="${activeSlot}">🔄 Ver otras ideas</button>
        <p class="tiny muted center" style="margin:8px 0 0">Dieta actual: ${dietInfo.icon} ${esc(dietInfo.label)}</p>
      </div>

      <div class="card">
        <div class="row between" style="margin-bottom:4px">
          <h3 style="margin:0">Tu plato ideal</h3>
          <span class="badge">${esc(goalName)}</span>
        </div>
        <p class="small muted" style="margin-bottom:12px">Sin pesar ni contar calorías: usa tu mano como referencia.</p>
        <div class="plate-grid">
          ${guide.portions.map(pt => `<div class="plate-cell" data-key="${esc(pt.key)}">
            <div class="plate-head"><span>${pt.icon}</span><b>${esc(pt.label)}</b></div>
            <div class="plate-amt">${esc(pt.amount)}</div>
            <div class="tiny muted">${esc(pt.examples)}</div>
          </div>`).join('')}
        </div>
        <p class="small well-tip">${hasWorkout ? '💪' : '😌'} ${esc(guide.dayTip)}</p>
        <details style="margin-bottom:12px">
          <summary>Ver estimación energética orientativa</summary>
          <div class="small muted" style="padding-top:6px">
            Objetivo: <b>~${guide.kcal} kcal/día</b> (${esc(guide.note)})<br>
            Gasto estimado: ~${guide.tdee} kcal (Mifflin-St Jeor × actividad)<br>
            Proteína orientativa: <b>${guide.protRange[0]}–${guide.protRange[1]} g/día</b><br>
            Agua orientativa: <b>~${guide.waterL.toFixed(1)} L/día</b>
          </div>
          <p class="tiny muted" style="margin:6px 0 0">Los números son orientativos; ajústalos según cómo te sientes y evolucionas.</p>
        </details>
        <button class="btn ghost sm block" data-well="diet-sheet">⚙️ Cambiar dieta o nº de comidas</button>
      </div>`;
  }

  function renderSleepLoggerFields(draft, target, scope) {
    const hrs = draft.hours;
    const displayHrs = hrs != null ? fmtHours(hrs) : '–';
    const canSave = draft.hours != null && draft.quality != null;
    return `
      <div class="small muted" style="margin-bottom:8px">¿Cuántas horas dormiste?</div>
      <div class="chips" style="margin-bottom:10px">
        ${SLEEP_HOUR_CHIPS.map(v => `<button class="chip ${hrs === v ? 'on' : ''}" data-well="${scope}-h" data-v="${v}">${Number.isInteger(v) ? v : v.toFixed(1)}h</button>`).join('')}
      </div>
      <div class="well-stepper">
        <button class="icon-btn" data-well="${scope}-step" data-d="-0.5" aria-label="Media hora menos">−</button>
        <div class="well-step-val"><b>${displayHrs}</b><span class="tiny muted">Meta: ${fmtHours(target)}</span></div>
        <button class="icon-btn" data-well="${scope}-step" data-d="0.5" aria-label="Media hora más">+</button>
      </div>
      <div class="small muted" style="margin:12px 0 8px">¿Qué tal te levantaste?</div>
      <div class="feel well-qual">
        ${QUALITY_OPTS.map(q => `<button class="${draft.quality === q.v ? 'on' : ''}" data-well="${scope}-q" data-v="${q.v}" aria-pressed="${draft.quality === q.v}"><span>${q.icon}</span><small>${esc(q.label)}</small></button>`).join('')}
      </div>
      <button class="btn primary block" style="margin-top:12px" data-well="${scope}-save" ${canSave ? '' : 'disabled'}>Guardar sueño</button>`;
  }

  function renderTimelineHtml(sched, sleepTarget) {
    return `
      <div class="sleep-tl-item">
        <span class="ico">☕</span>
        <span class="grow"><b>Última cafeína</b><span class="tiny muted">8 h antes de acostarte</span></span>
        <span class="sleep-tl-time">${esc(sched.caffeine)}</span>
      </div>
      <div class="sleep-tl-item">
        <span class="ico">📵</span>
        <span class="grow"><b>Sin pantallas</b><span class="tiny muted">45 min antes · luz baja</span></span>
        <span class="sleep-tl-time">${esc(sched.screens)}</span>
      </div>
      <div class="sleep-tl-item on">
        <span class="ico">🛏️</span>
        <span class="grow"><b>Acostarse</b><span class="tiny muted">${fmtHours(sleepTarget)} hasta las ${esc(sched.wake)}</span></span>
        <span class="sleep-tl-time">${esc(sched.bed)}</span>
      </div>`;
  }

  function renderSleepSub(w, day, hasWorkout, doneToday) {
    const complete = day.sleep.hours != null && day.sleep.quality != null;
    const showForm = ui.sleepEdit || !complete;
    const sched = calcSleepSchedule(w.wakeTime, w.sleepTarget);
    const status = sleepStatus(day.sleep, w.sleepTarget);
    const qm = qualityMeta(day.sleep.quality);

    if (showForm && !ui.sleepDraft) {
      ui.sleepDraft = { hours: day.sleep.hours, quality: day.sleep.quality };
    }

    const logCard = showForm
      ? `<div class="card">
          <div class="row between" style="margin-bottom:8px">
            <h3 style="margin:0">¿Cómo dormiste anoche?</h3>
            ${complete ? '<button class="link small" data-well="sleep-cancel">Cancelar</button>' : ''}
          </div>
          ${renderSleepLoggerFields(ui.sleepDraft, w.sleepTarget, 'sleep')}
        </div>`
      : `<div class="card">
          <div class="row between" style="margin-bottom:8px">
            <h3 style="margin:0">Sueño de anoche</h3>
            <button class="btn sm ghost" data-well="sleep-edit">Editar</button>
          </div>
          <div class="well-sleep-sum">
            <div class="well-sleep-big">${fmtHours(day.sleep.hours)}</div>
            <div class="grow">
              <div>${qm ? `${qm.icon} <b>${esc(qm.label)}</b>` : ''} ${status ? `<span class="badge ${status.cls}">${esc(status.label)}</span>` : ''}</div>
              <div class="tiny muted">Meta: ${fmtHours(w.sleepTarget)}</div>
            </div>
          </div>
          ${isLowSleep(day.sleep) ? `<div class="well-low-note">
            <p class="small" style="margin:0 0 8px">Hoy conviene bajar un punto la intensidad: prioriza buena técnica, bebe agua y evita llegar al fallo.</p>
            ${!doneToday ? `<button class="btn sm ghost" data-act="adapt-light">${hasWorkout ? 'Adaptar entreno de hoy (20 min suave)' : 'Hacer sesión suave (20 min)'}</button>` : ''}
          </div>` : ''}
        </div>`;

    const last7 = recentDays(7);
    const logged = last7.filter(x => x.day.sleep.hours != null);
    const avgHrs = logged.length ? logged.reduce((a, x) => a + x.day.sleep.hours, 0) / logged.length : null;

    return `
      ${logCard}

      <div class="card">
        <h3>Tu horario ideal para dormir</h3>
        <label class="field">
          <span>Hora a la que te despiertas</span>
          <input type="time" data-well-change="wake-time" data-well-input="wake-time" value="${esc(w.wakeTime)}">
        </label>
        <div class="small muted" style="margin-bottom:6px">Objetivo de sueño</div>
        <div class="chips" style="margin-bottom:14px">
          ${SLEEP_TARGET_CHIPS.map(v => `<button class="chip ${w.sleepTarget === v ? 'on' : ''}" data-well="sleep-target" data-v="${v}">${Number.isInteger(v) ? v : v.toFixed(1)}h</button>`).join('')}
        </div>
        <div class="sleep-timeline" id="well-tl">${renderTimelineHtml(sched, w.sleepTarget)}</div>
      </div>

      <div class="card">
        <h3>Desconexión nocturna (2 min)</h3>
        <p class="small muted" style="margin-bottom:12px">Un ritmo respiratorio lento baja pulsaciones y prepara el cuerpo para dormir.</p>
        <button class="btn primary block" data-well="open-breath" style="margin-bottom:14px">🌬️ Respiración guiada para dormir (2 min)</button>
        <div class="small muted" style="margin-bottom:8px">Hábitos de esta noche</div>
        <div class="stack">
          ${SLEEP_HABITS.map(h => {
            const on = day.sleep.habits.includes(h.id);
            return `<button class="habit-row ${on ? 'on' : ''}" data-well="sleep-habit" data-id="${h.id}" aria-pressed="${on}">
              <span class="ico">${h.icon}</span>
              <span class="grow">${esc(h.label)}</span>
              <span class="check" aria-hidden="true">${on ? '✓' : ''}</span>
            </button>`;
          }).join('')}
        </div>
      </div>

      <div class="card">
        <div class="row between" style="margin-bottom:6px">
          <h3 style="margin:0">Tendencia últimos 7 días</h3>
          <span class="small muted" style="white-space:nowrap;flex:none">${avgHrs != null ? `Media: <b>${fmtHours(avgHrs)}</b>` : 'Sin registros'}</span>
        </div>
        ${sleepBarChart(last7, w.sleepTarget)}
        <p class="tiny muted" style="margin:4px 0 0">Línea discontinua: tu objetivo (${fmtHours(w.sleepTarget)})${logged.length ? ` · ${logged.length} de 7 noches registradas` : ''}</p>
      </div>`;
  }

  /* ---------------- API de vistas y widgets ---------------- */
  function renderView() {
    const st = Store.get();
    const w = readWellness();
    const day = getDay();
    const { hasWorkout, doneToday } = trainingContext();
    const guide = portionGuide(st.profile, hasWorkout);
    const slots = getMealSlots(w.mealsPerDay);
    const doneMeals = slots.filter(s => day.meals[s.id]?.done).length;
    const dietInfo = DIETS[w.dietPref] || DIETS.omnivora;
    const qm = qualityMeta(day.sleep.quality);
    const sleepVal = day.sleep.hours != null ? fmtHours(day.sleep.hours) : 'Pendiente';
    const sleepSub = day.sleep.hours != null ? (qm ? `${qm.icon} ${qm.label}` : 'Sueño') : 'Anoche';
    const dateLabel = new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });

    return `
      <div class="top">
        <div>
          <div class="small muted">${esc(dateLabel)} · ${dietInfo.icon} ${esc(dietInfo.label)}</div>
          <h1>Comida y sueño</h1>
        </div>
        <button class="icon-btn" data-well="diet-sheet" aria-label="Preferencias de dieta y sueño">⚙️</button>
      </div>
      <div class="stats">
        <div class="stat"><b>${doneMeals}/${slots.length}</b><span>Comidas</span></div>
        <div class="stat"><b>${day.water}/${guide.waterGlasses}</b><span>Agua (vasos)</span></div>
        <div class="stat"><b>${esc(sleepVal)}</b><span>${esc(sleepSub)}</span></div>
      </div>
      <div class="seg" role="tablist" aria-label="Secciones de bienestar">
        <button class="seg-btn ${ui.sub === 'meals' ? 'on' : ''}" role="tab" aria-selected="${ui.sub === 'meals'}" data-well="sub" data-v="meals">🍽️ Comidas</button>
        <button class="seg-btn ${ui.sub === 'sleep' ? 'on' : ''}" role="tab" aria-selected="${ui.sub === 'sleep'}" data-well="sub" data-v="sleep">😴 Sueño</button>
      </div>
      ${ui.sub === 'sleep' ? renderSleepSub(w, day, hasWorkout, doneToday) : renderMealsSub(st, w, day, guide, hasWorkout)}`;
  }

  function renderHomeCard() {
    const st = Store.get();
    const w = readWellness();
    const day = getDay();
    const { hasWorkout } = trainingContext();
    const guide = portionGuide(st.profile, hasWorkout);
    const slots = getMealSlots(w.mealsPerDay);
    const doneMeals = slots.filter(s => day.meals[s.id]?.done).length;
    const hasSleep = day.sleep.hours != null;
    const sleepText = hasSleep ? fmtHours(day.sleep.hours) : 'Pendiente';

    return `<div class="card tight well-home-card">
      <div class="row between" style="margin-bottom:10px;padding:0 2px">
        <h3 style="margin:0">Comida y sueño hoy</h3>
        <button class="link small" data-well="go-well" data-sub="meals">Ver todo</button>
      </div>
      <div class="well-grid">
        <button class="well-tile" data-well="go-well" data-sub="meals">
          <span class="tiny muted">🍽️ Comidas</span>
          <b>${doneMeals}/${slots.length}</b>
          <span class="tiny well-tile-act">Marcar</span>
        </button>
        <div class="well-tile">
          <span class="tiny muted">💧 Agua</span>
          <b>${day.water}/${guide.waterGlasses}</b>
          <button class="btn sm primary well-tile-btn" data-well="water" data-d="1">+1</button>
        </div>
        <button class="well-tile" data-well="quick-sleep">
          <span class="tiny muted">😴 Sueño</span>
          <b>${esc(sleepText)}</b>
          <span class="tiny well-tile-act">${hasSleep ? 'Editar' : 'Registrar'}</span>
        </button>
      </div>
    </div>`;
  }

  function renderRecoveryBanner(hasWorkoutToday, doneToday) {
    if (!hasWorkoutToday || doneToday) return '';
    const day = getDay();
    if (!isLowSleep(day.sleep)) return '';
    const st = Store.get();
    const key = todayKey();
    const alreadyLight = !!(st.todayAdapt && st.todayAdapt.dateKey === key && st.todayAdapt.light);
    const parts = [];
    if (day.sleep.hours != null) parts.push(fmtHours(day.sleep.hours));
    if (day.sleep.quality === 1) parts.push('calidad baja');
    if (alreadyLight) {
      return `<div class="card recovery-card">
        <div class="row" style="align-items:center">
          <span style="font-size:22px;line-height:1">✅</span>
          <div class="grow">
            <b>Sesión adaptada a tu descanso</b>
            <p class="small muted" style="margin:2px 0 0">Registraste ${esc(parts.join(' · '))}. Hoy entrenas en modo suave (${st.todayAdapt.minutes} min).</p>
          </div>
        </div>
      </div>`;
    }
    return `<div class="card recovery-card">
      <div class="row" style="align-items:flex-start">
        <span style="font-size:24px;line-height:1">😴</span>
        <div class="grow">
          <b>Hoy dormiste poco</b>
          <p class="small muted" style="margin:3px 0 0">Registraste ${esc(parts.join(' · '))}. Un entreno suave hoy te ayuda a recuperarte sin acumular fatiga.</p>
        </div>
      </div>
      <button class="btn sm ghost block" style="margin-top:10px" data-act="adapt-light">Adaptar a 20 min suave</button>
    </div>`;
  }

  function renderProgressCard() {
    const st = Store.get();
    const w = readWellness();
    const slots = getMealSlots(w.mealsPerDay);
    const last7 = recentDays(7);
    const sleepLogged = last7.filter(x => x.day.sleep.hours != null);
    const avgSleep = sleepLogged.length ? sleepLogged.reduce((a, x) => a + x.day.sleep.hours, 0) / sleepLogged.length : null;
    const avgWater = last7.reduce((a, x) => a + x.day.water, 0) / last7.length;
    const totalSlots = last7.length * slots.length;
    const doneMealsTotal = last7.reduce((a, x) => a + slots.filter(s => x.day.meals[s.id]?.done).length, 0);
    const mealPct = totalSlots ? Math.round((doneMealsTotal / totalSlots) * 100) : 0;

    // Correlación simple sueño vs sensación de las sesiones
    const paired = [];
    for (const s of st.sessions || []) {
      if (!s || !s.feeling || !s.date) continue;
      const dk = localDateKey(s.date);
      const sl = w.days[dk]?.sleep;
      if (sl && sl.hours != null) paired.push({ hours: Number(sl.hours), feeling: Number(s.feeling) });
    }
    let corrHtml = '<p class="tiny muted" style="margin:8px 0 0">Registra tu sueño y tus sesiones para ver cómo influye el descanso en tu energía.</p>';
    if (paired.length >= 2) {
      const good = paired.filter(p => p.hours >= 7);
      const low = paired.filter(p => p.hours < 7);
      if (good.length && low.length) {
        const gAvg = (good.reduce((a, x) => a + x.feeling, 0) / good.length).toFixed(1);
        const lAvg = (low.reduce((a, x) => a + x.feeling, 0) / low.length).toFixed(1);
        corrHtml = `<p class="small" style="margin:8px 0 0">🔗 Sensación media entrenando: <b>${gAvg}/5</b> durmiendo ≥7 h frente a <b>${lAvg}/5</b> con menos de 7 h.</p>`;
      } else {
        const avgF = (paired.reduce((a, x) => a + x.feeling, 0) / paired.length).toFixed(1);
        corrHtml = `<p class="small muted" style="margin:8px 0 0">En ${paired.length} sesiones con sueño registrado, tu sensación media fue <b>${avgF}/5</b>.</p>`;
      }
    }

    return `<div class="card">
      <h3>Bienestar (últimos 7 días)</h3>
      <div class="well-grid" style="margin-bottom:12px">
        <div class="well-tile static">
          <span class="tiny muted">Sueño medio</span>
          <b>${avgSleep != null ? fmtHours(avgSleep) : '–'}</b>
          <span class="tiny muted">${sleepLogged.length}/7 noches</span>
        </div>
        <div class="well-tile static">
          <span class="tiny muted">Agua media</span>
          <b>${avgWater.toFixed(1)}</b>
          <span class="tiny muted">vasos/día</span>
        </div>
        <div class="well-tile static">
          <span class="tiny muted">Comidas</span>
          <b>${mealPct}%</b>
          <span class="tiny muted">completas</span>
        </div>
      </div>
      ${sleepBarChart(last7, w.sleepTarget, 112)}
      ${corrHtml}
    </div>`;
  }

  /* ---------------- Hojas modales ---------------- */
  function updateSheet(html, key) {
    const marker = document.querySelector(`.sheet-wrap .sheet [data-well-sheet="${key}"]`);
    const sh = marker ? marker.closest('.sheet') : null;
    if (sh) {
      const top = sh.scrollTop;
      sh.innerHTML = `<div class="grab"></div><div data-well-sheet="${key}">${html}</div>`;
      sh.scrollTop = top;
    } else {
      App.openSheet(`<div data-well-sheet="${key}">${html}</div>`, key);
    }
  }

  function openDietSheet() {
    const w = readWellness();
    const sched = calcSleepSchedule(w.wakeTime, w.sleepTarget);
    const html = `
      <div class="sheet-head">
        <h2>Dieta y horarios</h2>
        <button class="icon-btn" data-act="close" aria-label="Cerrar">✕</button>
      </div>
      <div class="small muted" style="margin-bottom:8px">Tipo de alimentación (filtra las ideas rápidas)</div>
      <div class="stack" style="gap:8px;margin-bottom:16px">
        ${Object.entries(DIETS).map(([k, d]) => {
          const on = w.dietPref === k;
          return `<button class="opt ${on ? 'on' : ''}" style="margin:0" data-well="set-diet" data-v="${k}">
            <span class="ico">${d.icon}</span>
            <span class="grow"><b>${esc(d.label)}</b></span>
            <span class="check" aria-hidden="true">${on ? '✓' : ''}</span>
          </button>`;
        }).join('')}
      </div>
      <div class="small muted" style="margin-bottom:8px">Comidas al día</div>
      <div class="chips" style="margin-bottom:16px">
        ${[3, 4, 5].map(n => `<button class="chip ${w.mealsPerDay === n ? 'on' : ''}" data-well="set-meals" data-v="${n}">${n} comidas</button>`).join('')}
      </div>
      <label class="field">
        <span>Hora habitual de despertar</span>
        <input type="time" data-well-change="wake-time" data-well-input="wake-time" value="${esc(w.wakeTime)}">
      </label>
      <div class="small muted" style="margin-bottom:8px">Objetivo de sueño</div>
      <div class="chips" style="margin-bottom:12px">
        ${SLEEP_SHEET_TARGETS.map(v => `<button class="chip ${w.sleepTarget === v ? 'on' : ''}" data-well="sleep-target" data-v="${v}">${Number.isInteger(v) ? v : v.toFixed(1)}h</button>`).join('')}
      </div>
      <div class="card tight" style="background:var(--bg2);margin-bottom:14px">
        <div class="small muted" id="well-sheet-preview">Acostarse a las <b>${esc(sched.bed)}</b> · Sin pantallas a las <b>${esc(sched.screens)}</b></div>
      </div>
      <button class="btn primary block" data-act="close">Listo</button>`;
    updateSheet(html, 'well-diet');
  }

  function renderQuickSleepBody() {
    const w = readWellness();
    return `
      <div class="sheet-head">
        <h2>¿Cómo dormiste anoche?</h2>
        <button class="icon-btn" data-act="close" aria-label="Cerrar">✕</button>
      </div>
      ${renderSleepLoggerFields(ui.quickDraft, w.sleepTarget, 'qsleep')}`;
  }

  function openQuickSleepSheet() {
    const day = getDay();
    ui.quickDraft = { hours: day.sleep.hours, quality: day.sleep.quality };
    updateSheet(renderQuickSleepBody(), 'well-qsleep');
  }

  /* ---------------- Respiración guiada (4-2-6 × 10 = 2 min) ---------------- */
  const BREATH_PHASES = [
    { key: 'inhale', label: 'Inhala', secs: 4, hint: 'Por la nariz, llenando el abdomen' },
    { key: 'hold', label: 'Mantén', secs: 2, hint: 'Suave, sin tensionar hombros' },
    { key: 'exhale', label: 'Exhala', secs: 6, hint: 'Despacio, soltando la mandíbula' },
  ];
  const BREATH_CYCLE_SECS = 12;
  const BREATH_TOTAL_CYCLES = 10;
  const BREATH_TOTAL_MS = BREATH_CYCLE_SECS * BREATH_TOTAL_CYCLES * 1000;

  function calcBreathAt(elapsedMs) {
    if (elapsedMs >= BREATH_TOTAL_MS) {
      return { done: true, cycle: BREATH_TOTAL_CYCLES, phase: { key: 'done', label: 'Hecho', secs: 0, hint: 'Buenas noches. Descansa.' }, phaseLeft: 0, totalLeft: 0 };
    }
    const secTotal = elapsedMs / 1000;
    const cycle = Math.min(BREATH_TOTAL_CYCLES, Math.floor(secTotal / BREATH_CYCLE_SECS) + 1);
    let inCycle = secTotal % BREATH_CYCLE_SECS;
    let phase = BREATH_PHASES[0];
    for (const p of BREATH_PHASES) {
      if (inCycle < p.secs) { phase = p; break; }
      inCycle -= p.secs;
    }
    const phaseLeft = Math.max(1, Math.ceil(phase.secs - inCycle));
    const totalLeft = Math.max(0, Math.ceil((BREATH_TOTAL_MS - elapsedMs) / 1000));
    return { done: false, cycle, phase, phaseLeft, totalLeft };
  }

  function fmtMmSs(secs) {
    if (typeof U !== 'undefined' && typeof U.fmt === 'function') return U.fmt(secs);
    const s = Math.max(0, Math.round(secs));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  function syncBreathDom() {
    if (!breathState) return;
    if (!document.querySelector('[data-well-sheet="well-breath"]')) {
      onSheetClose();
      return;
    }
    const elapsed = breathState.paused ? breathState.elapsed : Math.max(0, Date.now() - breathState.startedAt);
    const info = calcBreathAt(elapsed);
    const orb = document.getElementById('well-orb');
    const lbl = document.getElementById('well-b-lbl');
    const cnt = document.getElementById('well-b-cnt');
    const hint = document.getElementById('well-b-hint');
    const meta = document.getElementById('well-b-meta');
    const btn = document.getElementById('well-b-tog');

    if (orb) {
      const nextCls = `breath-orb ${breathState.paused && !info.done ? 'paused' : info.phase.key}`;
      if (orb.className !== nextCls) orb.className = nextCls;
    }
    if (lbl) lbl.textContent = info.done ? 'Completado' : info.phase.label;
    if (cnt) cnt.textContent = info.done ? '✓' : String(info.phaseLeft);
    if (hint) hint.textContent = info.phase.hint;
    if (meta) meta.textContent = info.done ? '2 min completados' : `Ciclo ${info.cycle} de ${BREATH_TOTAL_CYCLES} · Queda ${fmtMmSs(info.totalLeft)}`;
    if (btn) {
      btn.textContent = info.done ? 'Repetir' : breathState.paused ? 'Reanudar' : 'Pausar';
      btn.dataset.well = info.done ? 'breath-restart' : 'breath-toggle';
    }
    if (info.done && breathState.timerId) {
      clearInterval(breathState.timerId);
      breathState.timerId = null;
      breathState.elapsed = BREATH_TOTAL_MS;
      breathState.paused = true;
    }
  }

  function startBreathTimer() {
    if (!breathState) return;
    if (breathState.timerId) clearInterval(breathState.timerId);
    breathState.timerId = setInterval(syncBreathDom, 200);
  }

  function openBreathingSheet() {
    onSheetClose();
    breathState = { startedAt: Date.now(), elapsed: 0, paused: false, timerId: null };
    const html = `
      <div class="sheet-head">
        <h2>Respiración para dormir</h2>
        <button class="icon-btn" data-act="close" aria-label="Cerrar">✕</button>
      </div>
      <div class="breath-wrap">
        <p class="small muted center" style="margin:0">Inhala 4 s · Mantén 2 s · Exhala 6 s</p>
        <div class="breath-stage">
          <div class="breath-orb inhale" id="well-orb">
            <span id="well-b-lbl">Inhala</span>
            <b id="well-b-cnt">4</b>
          </div>
        </div>
        <p class="small center" id="well-b-hint" style="margin:0;min-height:1.4em">Por la nariz, llenando el abdomen</p>
        <div class="tiny muted center" id="well-b-meta">Ciclo 1 de 10 · Queda 2:00</div>
        <div class="row" style="width:100%;margin-top:16px">
          <button class="btn primary grow" id="well-b-tog" data-well="breath-toggle">Pausar</button>
          <button class="btn ghost" data-act="close">Cerrar</button>
        </div>
      </div>`;
    updateSheet(html, 'well-breath');
    startBreathTimer();
    syncBreathDom();
  }

  function onSheetClose() {
    if (breathState && breathState.timerId) {
      clearInterval(breathState.timerId);
      breathState.timerId = null;
    }
    breathState = null;
  }

  function setSub(sub) {
    ui.sub = sub === 'sleep' ? 'sleep' : 'meals';
  }

  /* ---------------- Acciones delegadas ---------------- */
  function commitSleep(draft, closeModal) {
    if (draft.hours == null || draft.quality == null) return false;
    const day = ensureDay();
    day.sleep.hours = clamp(Math.round(Number(draft.hours) * 2) / 2, 0, 24);
    day.sleep.quality = [1, 2, 3].includes(+draft.quality) ? +draft.quality : null;
    saveDay(day);
    if (closeModal) {
      ui.quickDraft = null;
      App.closeSheet();
    } else {
      ui.sleepEdit = false;
      ui.sleepDraft = null;
    }
    App.render();
    App.toast('Sueño guardado');
    return true;
  }

  function refreshOpenDietIfPresent() {
    if (document.querySelector('.sheet-wrap .sheet [data-well-sheet="well-diet"]')) openDietSheet();
  }

  function applyWakeTime(val, silentRerender) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(val)) return;
    const w = ensureWellness();
    w.wakeTime = val;
    Store.save();
    const sched = calcSleepSchedule(w.wakeTime, w.sleepTarget);
    const tl = document.getElementById('well-tl');
    if (tl) tl.innerHTML = renderTimelineHtml(sched, w.sleepTarget);
    const prev = document.getElementById('well-sheet-preview');
    if (prev) prev.innerHTML = `Acostarse a las <b>${esc(sched.bed)}</b> · Sin pantallas a las <b>${esc(sched.screens)}</b>`;
    if (!silentRerender) {
      refreshOpenDietIfPresent();
      App.render();
    }
  }

  const clickActions = {
    sub: el => {
      setSub(el.dataset.v);
      App.render();
    },
    'go-well': el => {
      setSub(el.dataset.sub || 'meals');
      App.go('wellness');
    },
    'diet-sheet': () => openDietSheet(),
    'quick-sleep': () => openQuickSleepSheet(),
    'open-breath': () => openBreathingSheet(),
    'set-diet': el => {
      if (!DIETS[el.dataset.v]) return;
      const w = ensureWellness();
      w.dietPref = el.dataset.v;
      Store.save();
      openDietSheet();
      App.render();
    },
    'set-meals': el => {
      const n = +el.dataset.v;
      if (![3, 4, 5].includes(n)) return;
      const w = ensureWellness();
      w.mealsPerDay = n;
      Store.save();
      openDietSheet();
      App.render();
    },
    'toggle-meal': el => {
      const slot = el.dataset.slot;
      if (!SLOTS[slot]) return;
      const day = ensureDay();
      const cur = day.meals[slot] || { done: false, protein: false, veg: false, ideaId: null };
      cur.done = !cur.done;
      day.meals[slot] = cur;
      saveDay(day);
      App.render();
    },
    'meal-flag': el => {
      const slot = el.dataset.slot;
      const flag = el.dataset.flag;
      if (!SLOTS[slot] || (flag !== 'protein' && flag !== 'veg')) return;
      const day = ensureDay();
      const cur = day.meals[slot] || { done: true, protein: false, veg: false, ideaId: null };
      cur[flag] = !cur[flag];
      day.meals[slot] = cur;
      saveDay(day);
      App.render();
    },
    water: el => {
      const delta = +el.dataset.d || 0;
      const day = ensureDay();
      const prev = day.water;
      day.water = Math.max(0, Math.min(30, day.water + delta));
      saveDay(day);
      App.render();
      if (delta > 0 && prev !== day.water) {
        const g = portionGuide(Store.get().profile, trainingContext().hasWorkout);
        if (day.water === g.waterGlasses) App.toast('💧 ¡Meta de agua alcanzada!');
      }
    },
    'idea-slot': el => {
      if (!SLOTS[el.dataset.slot]) return;
      ui.ideaSlot = el.dataset.slot;
      App.render();
    },
    'more-ideas': el => {
      const slot = el.dataset.slot;
      if (!SLOTS[slot]) return;
      ui.ideaOffset[slot] = (ui.ideaOffset[slot] || 0) + 2;
      App.render();
    },
    'pick-idea': el => {
      const slot = el.dataset.slot;
      const id = el.dataset.id;
      const idea = MEAL_IDEAS.find(x => x.id === id);
      if (!SLOTS[slot] || !idea) return;
      const day = ensureDay();
      const cur = day.meals[slot] || { done: false, protein: false, veg: false, ideaId: null };
      cur.ideaId = idea.id;
      day.meals[slot] = cur;
      saveDay(day);
      App.render();
      App.toast(cur.done ? `Actualizada en ${SLOTS[slot].label}` : `Elegida para ${SLOTS[slot].label}. Márcala al terminarla.`);
    },
    'sleep-edit': () => {
      const day = getDay();
      ui.sleepDraft = { hours: day.sleep.hours, quality: day.sleep.quality };
      ui.sleepEdit = true;
      App.render();
    },
    'sleep-cancel': () => {
      ui.sleepEdit = false;
      ui.sleepDraft = null;
      App.render();
    },
    'sleep-h': el => {
      if (!ui.sleepDraft) ui.sleepDraft = { hours: null, quality: null };
      ui.sleepDraft.hours = clamp(+el.dataset.v, 3, 12);
      if (ui.sleepDraft.quality != null) commitSleep(ui.sleepDraft, false);
      else App.render();
    },
    'sleep-step': el => {
      const w = readWellness();
      if (!ui.sleepDraft) ui.sleepDraft = { hours: w.sleepTarget, quality: null };
      const base = ui.sleepDraft.hours != null ? ui.sleepDraft.hours : w.sleepTarget;
      ui.sleepDraft.hours = clamp(Math.round((base + (+el.dataset.d || 0)) * 2) / 2, 3, 12);
      App.render();
    },
    'sleep-q': el => {
      if (!ui.sleepDraft) ui.sleepDraft = { hours: null, quality: null };
      ui.sleepDraft.quality = +el.dataset.v;
      if (ui.sleepDraft.hours != null) commitSleep(ui.sleepDraft, false);
      else App.render();
    },
    'sleep-save': () => {
      if (ui.sleepDraft) commitSleep(ui.sleepDraft, false);
    },
    'qsleep-h': el => {
      if (!ui.quickDraft) ui.quickDraft = { hours: null, quality: null };
      ui.quickDraft.hours = clamp(+el.dataset.v, 3, 12);
      if (ui.quickDraft.quality != null) commitSleep(ui.quickDraft, true);
      else updateSheet(renderQuickSleepBody(), 'well-qsleep');
    },
    'qsleep-step': el => {
      const w = readWellness();
      if (!ui.quickDraft) ui.quickDraft = { hours: w.sleepTarget, quality: null };
      const base = ui.quickDraft.hours != null ? ui.quickDraft.hours : w.sleepTarget;
      ui.quickDraft.hours = clamp(Math.round((base + (+el.dataset.d || 0)) * 2) / 2, 3, 12);
      updateSheet(renderQuickSleepBody(), 'well-qsleep');
    },
    'qsleep-q': el => {
      if (!ui.quickDraft) ui.quickDraft = { hours: null, quality: null };
      ui.quickDraft.quality = +el.dataset.v;
      if (ui.quickDraft.hours != null) commitSleep(ui.quickDraft, true);
      else updateSheet(renderQuickSleepBody(), 'well-qsleep');
    },
    'qsleep-save': () => {
      if (ui.quickDraft) commitSleep(ui.quickDraft, true);
    },
    'sleep-target': el => {
      const v = Number(el.dataset.v);
      if (!Number.isFinite(v)) return;
      const w = ensureWellness();
      w.sleepTarget = clamp(Math.round(v * 2) / 2, 6, 10);
      Store.save();
      refreshOpenDietIfPresent();
      App.render();
    },
    'sleep-habit': el => {
      const id = el.dataset.id;
      if (!SLEEP_HABITS.some(h => h.id === id)) return;
      const day = ensureDay();
      const idx = day.sleep.habits.indexOf(id);
      if (idx >= 0) day.sleep.habits.splice(idx, 1);
      else day.sleep.habits.push(id);
      saveDay(day);
      App.render();
    },
    'breath-toggle': () => {
      if (!breathState) return;
      if (breathState.paused) {
        breathState.paused = false;
        breathState.startedAt = Date.now() - breathState.elapsed;
        startBreathTimer();
      } else {
        breathState.elapsed = Math.min(BREATH_TOTAL_MS, Math.max(0, Date.now() - breathState.startedAt));
        breathState.paused = true;
        if (breathState.timerId) { clearInterval(breathState.timerId); breathState.timerId = null; }
      }
      syncBreathDom();
    },
    'breath-restart': () => {
      if (!breathState) { openBreathingSheet(); return; }
      breathState.startedAt = Date.now();
      breathState.elapsed = 0;
      breathState.paused = false;
      startBreathTimer();
      syncBreathDom();
    },
  };

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('click', e => {
      const el = e.target.closest && e.target.closest('[data-well]');
      if (!el || el.tagName === 'SELECT') return;
      const fn = clickActions[el.dataset.well];
      if (fn) {
        e.preventDefault();
        fn(el, e);
      }
    });

    document.addEventListener('change', e => {
      const el = e.target;
      if (!el || !el.dataset || !el.dataset.wellChange) return;
      if (el.dataset.wellChange === 'wake-time') applyWakeTime(el.value, false);
    });

    document.addEventListener('input', e => {
      const el = e.target;
      if (!el || !el.dataset || !el.dataset.wellInput) return;
      // Actualiza la línea temporal sin reemplazar el input para no perder el foco
      if (el.dataset.wellInput === 'wake-time') applyWakeTime(el.value, true);
    });
  }

  return {
    DIETS,
    SLOTS,
    SLEEP_HABITS,
    MEAL_IDEAS,
    getDay,
    saveDay,
    recentDays,
    getMealSlots,
    getMealSlot,
    calcSleepSchedule,
    portionGuide,
    renderView,
    renderHomeCard,
    renderRecoveryBanner,
    renderProgressCard,
    openDietSheet,
    openQuickSleepSheet,
    openBreathingSheet,
    onSheetClose,
    setSub,
  };
})();
