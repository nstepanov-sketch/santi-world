// =============================================================================
// МИР САНТИ — UNIFIED RUSSIAN EARLY LEARNING CURRICULUM
// Level 1 (Pre-reader): 16 Cyrillic letters with vivid vector picture icons + audio
// Level 2 (Early Syllables): 12 core open Russian syllables (Слоги)
// Level 3 (Short Words): 12 concrete words split into syllables
// Level 4 (Mission Phrases): Short 2-word action orders
// Plus Numberblocks 1–20 color/character specs & Russian number names!
// =============================================================================

(function (global) {
  const SW = (global.SW = global.SW || {});

  if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const rad = Math.min(typeof r === "number" ? r : 0, Math.abs(w) / 2, Math.abs(h) / 2);
      this.moveTo(x + rad, y);
      this.lineTo(x + w - rad, y);
      this.quadraticCurveTo(x + w, y, x + w, y + rad);
      this.lineTo(x + w, y + h - rad);
      this.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      this.lineTo(x + rad, y + h);
      this.quadraticCurveTo(x, y + h, x, y + h - rad);
      this.lineTo(x, y + rad);
      this.quadraticCurveTo(x, y, x + rad, y);
      this.closePath();
      return this;
    };
  }

  SW.svgDataUri = function (svg) {
    const withNs = svg.includes("xmlns=")
      ? svg
      : svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ');
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(withNs);
  };

  // Crisp bespoke vector illustrations (Zero blurry OS emojis!)
  SW.ART_SVGS = {
    arbuz: `<svg viewBox="0 0 64 64" fill="none"><path d="M8 40a24 24 0 0 0 48 0H8Z" fill="#16a34a"/><path d="M12 40a20 20 0 0 0 40 0H12Z" fill="#f43f5e"/><circle cx="24" cy="46" r="2.2" fill="#1e293b"/><circle cx="32" cy="50" r="2.2" fill="#1e293b"/><circle cx="40" cy="46" r="2.2" fill="#1e293b"/><circle cx="28" cy="43" r="1.8" fill="#1e293b"/><circle cx="36" cy="43" r="1.8" fill="#1e293b"/></svg>`,
    bashnya: `<svg viewBox="0 0 64 64" fill="none"><rect x="20" y="20" width="24" height="36" rx="3" fill="#60a5fa"/><path d="M18 20v-8h6v4h5v-4h6v4h5v-4h6v8H18Z" fill="#3b82f6"/><path d="M27 56V42a5 5 0 0 1 10 0v14H27Z" fill="#1e3a8a"/><rect x="28" y="26" width="8" height="8" rx="4" fill="#fef08a"/><path d="M32 12V4l10 3-10 3" fill="#f43f5e" stroke="#f43f5e" stroke-width="2" stroke-linejoin="round"/></svg>`,
    volna: `<svg viewBox="0 0 64 64" fill="none"><path d="M6 42c6-14 14-22 24-22 10 0 14 7 12 13-2 4-7 4-9 1 3-3 1-7-4-6-6 1-10 8-10 14h39v10H6V42Z" fill="#0ea5e9"/><path d="M8 48c8-4 14 4 22 0s14 4 26 0" stroke="#bae6fd" stroke-width="3.5" stroke-linecap="round"/></svg>`,
    gonka: `<svg viewBox="0 0 64 64" fill="none"><path d="M10 38h44l-4-11H24l-6 5-8 6Z" fill="#ef4444"/><path d="M25 27h14l4 6H23l2-6Z" fill="#bae6fd"/><rect x="8" y="37" width="48" height="7" rx="3.5" fill="#dc2626"/><circle cx="20" cy="46" r="7" fill="#1e293b"/><circle cx="20" cy="46" r="3" fill="#e2e8f0"/><circle cx="46" cy="46" r="7" fill="#1e293b"/><circle cx="46" cy="46" r="3" fill="#e2e8f0"/><path d="M44 27h10l2-5H46l-2 5Z" fill="#fbbf24"/></svg>`,
    dinozavr: `<svg viewBox="0 0 64 64" fill="none"><path d="M14 48c0-10 8-14 16-14h4V18c0-6 5-10 11-10 6 0 11 4 11 10 0 5-4 8-9 8h-3v24H14v-2Z" fill="#22c55e"/><circle cx="48" cy="16" r="2.5" fill="#0f172a"/><circle cx="49" cy="15.2" r="0.9" fill="#fff"/><path d="M28 20l-5-3 5-3M28 27l-5-3 5-3M24 34l-5-3 5-3" fill="#fbbf24"/><rect x="20" y="48" width="7" height="9" rx="3" fill="#16a34a"/><rect x="35" y="48" width="7" height="9" rx="3" fill="#16a34a"/></svg>`,
    zvezda: `<svg viewBox="0 0 64 64" fill="none"><path d="M32 6l7.5 15.8L57 24.3 44.3 36.5 47.4 54 32 45.6 16.6 54l3.1-17.5L7 24.3l17.5-2.5L32 6Z" fill="#fbbf24" stroke="#fef08a" stroke-width="2.5" stroke-linejoin="round"/><circle cx="26" cy="31" r="2.4" fill="#451a03"/><circle cx="38" cy="31" r="2.4" fill="#451a03"/><path d="M28 37c2.5 2.5 5.5 2.5 8 0" stroke="#451a03" stroke-width="2.5" stroke-linecap="round"/></svg>`,
    kot: `<svg viewBox="0 0 64 64" fill="none"><path d="M14 28L18 11l11 10h6l11-10 4 17a19 19 0 1 1-36 0Z" fill="#fb923c"/><circle cx="25" cy="34" r="3" fill="#1e293b"/><circle cx="39" cy="34" r="3" fill="#1e293b"/><circle cx="24.2" cy="33" r="1" fill="#fff"/><circle cx="38.2" cy="33" r="1" fill="#fff"/><polygon points="32,38 29,41 35,41" fill="#f43f5e"/><path d="M27 44c2.5 2 4.5 1 5-1 .5 2 2.5 3 5 1" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round"/><path d="M11 36h9M11 41h9M44 36h9M44 41h9" stroke="#7c2d12" stroke-width="2" stroke-linecap="round"/></svg>`,
    lev: `<svg viewBox="0 0 64 64" fill="none"><circle cx="32" cy="33" r="23" fill="#d97706"/><circle cx="32" cy="33" r="16" fill="#fcd34d"/><circle cx="19" cy="19" r="5" fill="#fbbf24"/><circle cx="45" cy="19" r="5" fill="#fbbf24"/><circle cx="26" cy="31" r="2.6" fill="#1e293b"/><circle cx="38" cy="31" r="2.6" fill="#1e293b"/><polygon points="32,35 28.5,39 35.5,39" fill="#92400e"/><path d="M27 42c3 2.2 7 2.2 10 0" stroke="#78350f" stroke-width="2.2" stroke-linecap="round"/></svg>`,
    mashina: `<svg viewBox="0 0 64 64" fill="none"><path d="M12 34l6-13h24l8 13H12Z" fill="#38bdf8"/><path d="M21 24h19l5 8H17l4-8Z" fill="#e0f2fe"/><rect x="8" y="33" width="48" height="13" rx="5" fill="#0284c7"/><circle cx="20" cy="46" r="7" fill="#0f172a"/><circle cx="20" cy="46" r="3" fill="#cbd5e1"/><circle cx="44" cy="46" r="7" fill="#0f172a"/><circle cx="44" cy="46" r="3" fill="#cbd5e1"/><circle cx="52" cy="38" r="2.5" fill="#fef08a"/></svg>`,
    ogon: `<svg viewBox="0 0 64 64" fill="none"><path d="M33 6c11 11 19 20 19 32a20 20 0 1 1-40 0c0-8 4-15 9-20 0 5 2 8 5 9-1-8 2-15 7-21Z" fill="#f97316"/><path d="M32 24c6 7 10 12 10 19a10 10 0 1 1-20 0c0-5 4-11 10-19Z" fill="#fde047"/></svg>`,
    pozharnaya: `<svg viewBox="0 0 64 64" fill="none"><rect x="8" y="22" width="34" height="22" rx="4" fill="#ef4444"/><path d="M42 26h10l5 9v9H42V26Z" fill="#dc2626"/><rect x="44" y="29" width="8" height="6" rx="1.5" fill="#bae6fd"/><rect x="11" y="16" width="28" height="5" rx="2" fill="#e2e8f0"/><rect x="44" y="21" width="6" height="4" rx="2" fill="#38bdf8"/><circle cx="18" cy="46" r="6.5" fill="#0f172a"/><circle cx="18" cy="46" r="2.8" fill="#cbd5e1"/><circle cx="47" cy="46" r="6.5" fill="#0f172a"/><circle cx="47" cy="46" r="2.8" fill="#cbd5e1"/></svg>`,
    raketa: `<svg viewBox="0 0 64 64" fill="none"><path d="M32 6c10 8 14 20 14 34H18C18 26 22 14 32 6Z" fill="#f8fafc"/><path d="M32 6c5 4 8.5 9.5 10.8 16H21.2C23.5 15.5 27 10 32 6Z" fill="#ef4444"/><circle cx="32" cy="29" r="6.5" fill="#38bdf8" stroke="#0284c7" stroke-width="2.5"/><path d="M18 32l-8 10h8V32ZM46 32l8 10h-8V32Z" fill="#ef4444"/><path d="M26 40h12l-6 17-6-17Z" fill="#fbbf24"/></svg>`,
    sobaka: `<svg viewBox="0 0 64 64" fill="none"><ellipse cx="14" cy="34" rx="7" ry="13" transform="rotate(14 14 34)" fill="#92400e"/><ellipse cx="50" cy="34" rx="7" ry="13" transform="rotate(-14 50 34)" fill="#92400e"/><circle cx="32" cy="34" r="18" fill="#f59e0b"/><ellipse cx="32" cy="41" rx="10" ry="7.5" fill="#fef3c7"/><circle cx="25" cy="31" r="3" fill="#1e293b"/><circle cx="39" cy="31" r="3" fill="#1e293b"/><circle cx="24" cy="30" r="1" fill="#fff"/><circle cx="38" cy="30" r="1" fill="#fff"/><ellipse cx="32" cy="38" rx="4" ry="2.8" fill="#1e293b"/><path d="M29 44c1.5 2 4.5 2 6 0" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="32" cy="46.5" rx="2.8" ry="3.4" fill="#fb7185"/></svg>`,
    tigr: `<svg viewBox="0 0 64 64" fill="none"><circle cx="18" cy="18" r="6" fill="#f97316"/><circle cx="46" cy="18" r="6" fill="#f97316"/><circle cx="32" cy="34" r="19" fill="#fb923c"/><path d="M32 15v8M24 18l2 6M40 18l-2 6M14 33h7M43 33h7" stroke="#1e293b" stroke-width="3" stroke-linecap="round"/><ellipse cx="32" cy="41" rx="9" ry="6.5" fill="#fff7ed"/><circle cx="25" cy="32" r="2.8" fill="#1e293b"/><circle cx="39" cy="32" r="2.8" fill="#1e293b"/><polygon points="32,37 29,40 35,40" fill="#1e293b"/></svg>`,
    flag: `<svg viewBox="0 0 64 64" fill="none"><rect x="14" y="10" width="4.5" height="46" rx="2" fill="#cbd5e1"/><path d="M18.5 13h32l-6 11 6 11h-32V13Z" fill="#ef4444"/><rect x="26" y="13" width="8" height="11" fill="#fff"/><rect x="34" y="24" width="8" height="11" fill="#fff"/><rect x="18.5" y="24" width="7.5" height="11" fill="#1e293b"/><rect x="34" y="13" width="8" height="11" fill="#1e293b"/></svg>`,
    shar: `<svg viewBox="0 0 64 64" fill="none"><ellipse cx="32" cy="26" rx="16" ry="19" fill="#ec4899"/><ellipse cx="26" cy="19" rx="4" ry="7" transform="rotate(-18 26 19)" fill="#fbcfe8" fill-opacity="0.7"/><polygon points="32,45 28,49 36,49" fill="#be185d"/><path d="M32 49c-4 5 5 7 0 12" stroke="#e2e8f0" stroke-width="2.2" stroke-linecap="round"/></svg>`,
    dom: `<svg viewBox="0 0 64 64" fill="none"><path d="M10 30L32 11l22 19v24H10V30Z" fill="#fef3c7"/><path d="M6 31L32 9l26 22-4 4L32 16 10 35l-4-4Z" fill="#ef4444"/><rect x="26" y="37" width="12" height="17" rx="2" fill="#92400e"/><rect x="15" y="34" width="8" height="8" rx="1.5" fill="#38bdf8"/><rect x="41" y="34" width="8" height="8" rx="1.5" fill="#38bdf8"/></svg>`,
    most: `<svg viewBox="0 0 64 64" fill="none"><path d="M6 40h52v6H6v-6Z" fill="#f59e0b"/><path d="M14 40V18M50 40V18" stroke="#dc2626" stroke-width="4" stroke-linecap="round"/><path d="M6 38Q14 18 32 34Q50 18 58 38" stroke="#fbbf24" stroke-width="2.8" fill="none"/><path d="M6 52c8-4 14 4 22 0s14 4 30 0" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/></svg>`
  };

  // 16 Starter Cyrillic Letters tailored to Santi's favorite themes!
  SW.LETTERS = [
    { id: "a",  char: "А", word: "АРБУЗ",    en: "Watermelon", es: "Sandía",      art: "arbuz",      color: "#f43f5e", audio: "let_a",  strokes: [[[0.5,0.14],[0.2,0.86]], [[0.5,0.14],[0.8,0.86]], [[0.3,0.62],[0.7,0.62]]] },
    { id: "b",  char: "Б", word: "БАШНЯ",    en: "Tower",      es: "Torre",       art: "bashnya",    color: "#3b82f6", audio: "let_b",  strokes: [[[0.26,0.16],[0.74,0.16]], [[0.26,0.16],[0.26,0.86]], [[0.26,0.48],[0.68,0.48],[0.76,0.67],[0.68,0.86],[0.26,0.86]]] },
    { id: "v",  char: "В", word: "ВОЛНА",    en: "Wave",       es: "Ola",         art: "volna",      color: "#0ea5e9", audio: "let_v",  strokes: [[[0.26,0.16],[0.26,0.86]], [[0.26,0.16],[0.68,0.16],[0.72,0.34],[0.64,0.49],[0.26,0.49]], [[0.26,0.49],[0.72,0.49],[0.78,0.68],[0.68,0.86],[0.26,0.86]]] },
    { id: "g",  char: "Г", word: "ГОНКА",    en: "Race Car",   es: "Carrera",     art: "gonka",      color: "#ef4444", audio: "let_g",  strokes: [[[0.28,0.86],[0.28,0.16],[0.76,0.16]]] },
    { id: "d",  char: "Д", word: "ДИНОЗАВР", en: "Dinosaur",   es: "Dinosaurio",  art: "dinozavr",   color: "#22c55e", audio: "let_d",  strokes: [[[0.26,0.74],[0.36,0.16],[0.68,0.16],[0.68,0.74]], [[0.18,0.74],[0.82,0.74]], [[0.2,0.74],[0.2,0.88]], [[0.8,0.74],[0.8,0.88]]] },
    { id: "z",  char: "З", word: "ЗВЕЗДА",   en: "Star",       es: "Estrella",    art: "zvezda",     color: "#f59e0b", audio: "let_z",  strokes: [[[0.26,0.22],[0.68,0.16],[0.72,0.34],[0.42,0.49],[0.74,0.64],[0.68,0.84],[0.24,0.78]]] },
    { id: "k",  char: "К", word: "КОТ",      en: "Cat",        es: "Gato",        art: "kot",        color: "#fb923c", audio: "let_k",  strokes: [[[0.26,0.16],[0.26,0.86]], [[0.76,0.16],[0.28,0.52]], [[0.34,0.48],[0.78,0.86]]] },
    { id: "l",  char: "Л", word: "ЛЕВ",      en: "Lion",       es: "León",        art: "lev",        color: "#eab308", audio: "let_l",  strokes: [[[0.22,0.86],[0.42,0.16],[0.74,0.16],[0.74,0.86]]] },
    { id: "m",  char: "М", word: "МАШИНА",   en: "Car",        es: "Auto",        art: "mashina",    color: "#0284c7", audio: "let_m",  strokes: [[[0.18,0.86],[0.22,0.16],[0.5,0.56],[0.78,0.16],[0.82,0.86]]] },
    { id: "o",  char: "О", word: "ОГОНЬ",    en: "Fire",       es: "Fuego",       art: "ogon",       color: "#f97316", audio: "let_o",  strokes: [[[0.5,0.16],[0.76,0.28],[0.8,0.52],[0.74,0.76],[0.5,0.86],[0.26,0.76],[0.2,0.52],[0.24,0.28],[0.5,0.16]]] },
    { id: "p",  char: "П", word: "ПОЖАРНАЯ", en: "Fire Truck", es: "Bomberos",    art: "pozharnaya", color: "#dc2626", audio: "let_p",  strokes: [[[0.24,0.86],[0.24,0.16],[0.76,0.16],[0.76,0.86]]] },
    { id: "r",  char: "Р", word: "РАКЕТА",   en: "Rocket",     es: "Cohete",      art: "raketa",     color: "#8b5cf6", audio: "let_r",  strokes: [[[0.28,0.16],[0.28,0.86]], [[0.28,0.16],[0.68,0.16],[0.76,0.34],[0.68,0.52],[0.28,0.52]]] },
    { id: "s",  char: "С", word: "САНТИ",    en: "Santi / Pup",es: "Santi / Perro",art:"sobaka",     color: "#10b981", audio: "let_s",  strokes: [[[0.76,0.26],[0.54,0.16],[0.28,0.28],[0.22,0.52],[0.28,0.76],[0.54,0.86],[0.76,0.76]]] },
    { id: "t",  char: "Т", word: "ТИГР",     en: "Tiger",      es: "Tigre",       art: "tigr",       color: "#ea580c", audio: "let_t",  strokes: [[[0.18,0.18],[0.82,0.18]], [[0.5,0.18],[0.5,0.86]]] },
    { id: "f",  char: "Ф", word: "ФЛАГ",     en: "Flag",       es: "Bandera",     art: "flag",       color: "#e11d48", audio: "let_f",  strokes: [[[0.5,0.14],[0.5,0.86]], [[0.5,0.24],[0.78,0.34],[0.78,0.54],[0.5,0.62],[0.22,0.54],[0.22,0.34],[0.5,0.24]]] },
    { id: "sh", char: "Ш", word: "ШАР",      en: "Balloon",    es: "Globo",       art: "shar",       color: "#ec4899", audio: "let_sh", strokes: [[[0.2,0.18],[0.2,0.84],[0.8,0.84],[0.8,0.18]], [[0.5,0.18],[0.5,0.84]]] }
  ];

  // Level 2: 12 Core Open Syllables (Слоги)
  SW.SYLLABLES = [
    { id: "ma",  text: "МА", word: "МАШИНА",   art: "mashina",    audio: "syl_ma",  color: "#0284c7" },
    { id: "ra",  text: "РА", word: "РАКЕТА",   art: "raketa",     audio: "syl_ra",  color: "#8b5cf6" },
    { id: "ko",  text: "КО", word: "КОТ",      art: "kot",        audio: "syl_ko",  color: "#fb923c" },
    { id: "do",  text: "ДО", word: "ДОМ",      art: "dom",        audio: "syl_do",  color: "#ef4444" },
    { id: "sa",  text: "СА", word: "САНТИ",    art: "sobaka",     audio: "syl_sa",  color: "#10b981" },
    { id: "pa",  text: "ПА", word: "ПОЖАРНАЯ", art: "pozharnaya", audio: "syl_pa",  color: "#dc2626" },
    { id: "ti",  text: "ТИ", word: "ТИГР",     art: "tigr",       audio: "syl_ti",  color: "#ea580c" },
    { id: "le",  text: "ЛЕ", word: "ЛЕВ",      art: "lev",        audio: "syl_le",  color: "#eab308" },
    { id: "go",  text: "ГО", word: "ГОНКА",    art: "gonka",      audio: "syl_go",  color: "#f43f5e" },
    { id: "ba",  text: "БА", word: "БАШНЯ",    art: "bashnya",    audio: "syl_ba",  color: "#3b82f6" },
    { id: "sha", text: "ША", word: "ШАР",      art: "shar",       audio: "syl_sha", color: "#ec4899" },
    { id: "vo",  text: "ВО", word: "ВОЛНА",    art: "volna",      audio: "syl_vo",  color: "#0ea5e9" }
  ];

  // Level 3: 12 Starter Words (with syllable splits!)
  SW.WORDS = [
    { id: "kot",      word: "КОТ",      parts: ["КО", "Т"],         en: "Cat",        es: "Gato",       art: "kot",        audio: "w_kot",      color: "#fb923c" },
    { id: "dom",      word: "ДОМ",      parts: ["ДО", "М"],         en: "House",      es: "Casa",       art: "dom",        audio: "w_dom",      color: "#ef4444" },
    { id: "lev",      word: "ЛЕВ",      parts: ["ЛЕ", "В"],         en: "Lion",       es: "León",       art: "lev",        audio: "w_lev",      color: "#eab308" },
    { id: "shar",     word: "ШАР",      parts: ["ША", "Р"],         en: "Balloon",    es: "Globo",      art: "shar",       audio: "w_shar",     color: "#ec4899" },
    { id: "most",     word: "МОСТ",     parts: ["МО", "СТ"],        en: "Bridge",     es: "Puente",     art: "most",       audio: "w_most",     color: "#f59e0b" },
    { id: "tigr",     word: "ТИГР",     parts: ["ТИ", "ГР"],        en: "Tiger",      es: "Tigre",      art: "tigr",       audio: "w_tigr",     color: "#ea580c" },
    { id: "raketa",   word: "РАКЕТА",   parts: ["РА", "КЕ", "ТА"],  en: "Rocket",     es: "Cohete",     art: "raketa",     audio: "w_raketa",   color: "#8b5cf6" },
    { id: "mashina",  word: "МАШИНА",   parts: ["МА", "ШИ", "НА"],  en: "Car",        es: "Auto",       art: "mashina",    audio: "w_mashina",  color: "#0284c7" },
    { id: "sobaka",   word: "СОБАКА",   parts: ["СО", "БА", "КА"],  en: "Dog",        es: "Perro",      art: "sobaka",     audio: "w_sobaka",   color: "#10b981" },
    { id: "bashnya",  word: "БАШНЯ",    parts: ["БА", "ШНЯ"],       en: "Tower",      es: "Torre",      art: "bashnya",    audio: "w_bashnya",  color: "#3b82f6" },
    { id: "zvezda",   word: "ЗВЕЗДА",   parts: ["ЗВЕ", "ЗДА"],      en: "Star",       es: "Estrella",   art: "zvezda",     audio: "w_zvezda",   color: "#f59e0b" },
    { id: "dinozavr", word: "ДИНОЗАВР", parts: ["ДИ", "НО", "ЗАВР"],en: "Dinosaur",   es: "Dinosaurio", art: "dinozavr",   audio: "w_dinozavr", color: "#22c55e" }
  ];

  // Authentic Numberblocks 1–20 palette, names & visual block layouts!
  SW.NUMBERBLOCKS = {
    1:  { ru: "ОДИН",       en: "One",       es: "Uno",       colors: ["#ef4444"], cols: 1 },
    2:  { ru: "ДВА",        en: "Two",       es: "Dos",       colors: ["#f97316"], cols: 1 },
    3:  { ru: "ТРИ",        en: "Three",     es: "Tres",      colors: ["#facc15"], cols: 1 },
    4:  { ru: "ЧЕТЫРЕ",     en: "Four",      es: "Cuatro",    colors: ["#22c55e"], cols: 2 },
    5:  { ru: "ПЯТЬ",       en: "Five",      es: "Cinco",     colors: ["#38bdf8"], cols: 1 },
    6:  { ru: "ШЕСТЬ",      en: "Six",       es: "Seis",      colors: ["#8b5cf6"], cols: 2 },
    7:  { ru: "СЕМЬ",       en: "Seven",     es: "Siete",     colors: ["#ef4444","#f97316","#facc15","#22c55e","#38bdf8","#6366f1","#a855f7"], cols: 1 },
    8:  { ru: "ВОСЕМЬ",     en: "Eight",     es: "Ocho",      colors: ["#ec4899"], cols: 2 },
    9:  { ru: "ДЕВЯТЬ",     en: "Nine",      es: "Nueve",     colors: ["#94a3b8","#cbd5e1","#64748b"], cols: 3 },
    10: { ru: "ДЕСЯТЬ",     en: "Ten",       es: "Diez",      colors: ["#ffffff"], border: "#ef4444", cols: 2 },
    11: { ru: "ОДИННАДЦАТЬ",en: "Eleven",    es: "Once",      colors: ["#ffffff","#ef4444"], border: "#ef4444", cols: 2 },
    12: { ru: "ДВЕНАДЦАТЬ", en: "Twelve",    es: "Doce",      colors: ["#ffffff","#f97316"], border: "#ef4444", cols: 3 },
    13: { ru: "ТРИНАДЦАТЬ", en: "Thirteen",  es: "Trece",     colors: ["#ffffff","#facc15"], border: "#ef4444", cols: 3 },
    14: { ru: "ЧЕТЫРНАДЦАТЬ",en:"Fourteen",  es: "Catorce",   colors: ["#ffffff","#22c55e"], border: "#ef4444", cols: 2 },
    15: { ru: "ПЯТНАДЦАТЬ", en: "Fifteen",   es: "Quince",    colors: ["#ffffff","#38bdf8"], border: "#ef4444", cols: 3 },
    16: { ru: "ШЕСТНАДЦАТЬ",en: "Sixteen",   es: "Dieciséis", colors: ["#ffffff","#8b5cf6"], border: "#ef4444", cols: 4 },
    17: { ru: "СЕМНАДЦАТЬ", en: "Seventeen", es: "Diecisiete",colors: ["#ffffff","#ef4444","#facc15","#38bdf8"], border: "#ef4444", cols: 3 },
    18: { ru: "ВОСЕМНАДЦАТЬ",en:"Eighteen",  es: "Dieciocho", colors: ["#ffffff","#ec4899"], border: "#ef4444", cols: 3 },
    19: { ru: "ДЕВЯТНАДЦАТЬ",en:"Nineteen",  es: "Diecinueve",colors: ["#ffffff","#94a3b8"], border: "#ef4444", cols: 4 },
    20: { ru: "ДВАДЦАТЬ",   en: "Twenty",    es: "Veinte",    colors: ["#fed7aa"], border: "#f97316", cols: 4 }
  };

  // Helper: generate a challenge item matching the Parent's selected Reading Level (1..3)
  SW.pickChallenge = function (level) {
    const lvl = Math.max(1, Math.min(3, level || 1));
    if (lvl === 1) {
      const pool = SW.LETTERS;
      const target = pool[Math.floor(Math.random() * pool.length)];
      const others = pool.filter((x) => x.id !== target.id).sort(() => Math.random() - 0.5).slice(0, 2);
      return {
        level: 1,
        target: { id: target.id, label: target.char, sub: target.word, en: target.en, es: target.es, art: target.art, color: target.color, audio: target.audio },
        options: [target, ...others].sort(() => Math.random() - 0.5).map((x) => ({
          id: x.id, label: x.char, sub: x.word, art: x.art, color: x.color, correct: x.id === target.id
        }))
      };
    }
    if (lvl === 2) {
      const pool = SW.SYLLABLES;
      const target = pool[Math.floor(Math.random() * pool.length)];
      const others = pool.filter((x) => x.id !== target.id).sort(() => Math.random() - 0.5).slice(0, 2);
      return {
        level: 2,
        target: { id: target.id, label: target.text, sub: target.word, en: target.text, es: target.text, art: target.art, color: target.color, audio: target.audio },
        options: [target, ...others].sort(() => Math.random() - 0.5).map((x) => ({
          id: x.id, label: x.text, sub: "", art: x.art, color: x.color, correct: x.id === target.id
        }))
      };
    }
    const pool = SW.WORDS;
    const target = pool[Math.floor(Math.random() * pool.length)];
    const others = pool.filter((x) => x.id !== target.id).sort(() => Math.random() - 0.5).slice(0, 2);
    return {
      level: 3,
      target: { id: target.id, label: target.word, sub: target.parts.join("·"), en: target.en, es: target.es, art: target.art, color: target.color, audio: target.audio },
      options: [target, ...others].sort(() => Math.random() - 0.5).map((x) => ({
        id: x.id, label: x.word, sub: "", art: x.art, color: x.color, correct: x.id === target.id
      }))
    };
  };
})(window);
