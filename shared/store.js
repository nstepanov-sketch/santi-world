// =============================================================================
// МИР САНТИ — UNIFIED SHARED ARCADE STORE (Stars, Passport, Unlocks, Parent Gate)
// Synced across Hub, Santi Kart, Numberblocks, and Magic Drawing via localStorage!
// =============================================================================

(function (global) {
  const SW = (global.SW = global.SW || {});
  const KEY = "santi_world_arcade_v1";

  const DEFAULTS = {
    stars: 10,
    readingLevel: 1,       // 1 = Pre-reader Letters+Art, 2 = Syllables, 3 = Words
    parentHelper: "off",   // "off" | "en" | "es"
    soundOn: true,
    masteredLetters: {},   // { a: 2, r: 4, ... }
    masteredWords: {},     // { kot: 1, ... }
    unlockedKarts: ["red_bolid"],
    selectedKart: "red_bolid",
    kartBestCups: {},
    unlockedStamps: ["zvezda", "arbuz", "mashina"],
    nbMissionsDone: 0
  };

  let state = null;

  function load() {
    if (state) return state;
    try {
      const raw = localStorage.getItem(KEY);
      state = raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS };
    } catch {
      state = { ...DEFAULTS };
    }
    return state;
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(load()));
    } catch {}
  }

  SW.store = {
    get() {
      return load();
    },
    addStars(n) {
      const s = load();
      s.stars = Math.max(0, (s.stars || 0) + n);
      save();
      return s.stars;
    },
    spendStars(n) {
      const s = load();
      if ((s.stars || 0) < n) return false;
      s.stars -= n;
      save();
      return true;
    },
    recordLetter(id) {
      const s = load();
      s.masteredLetters[id] = (s.masteredLetters[id] || 0) + 1;
      save();
    },
    recordWord(id) {
      const s = load();
      s.masteredWords[id] = (s.masteredWords[id] || 0) + 1;
      save();
    },
    unlockKart(id) {
      const s = load();
      if (!s.unlockedKarts.includes(id)) s.unlockedKarts.push(id);
      s.selectedKart = id;
      save();
    },
    selectKart(id) {
      const s = load();
      if (s.unlockedKarts.includes(id)) {
        s.selectedKart = id;
        save();
      }
    },
    unlockStamp(artId) {
      const s = load();
      if (!s.unlockedStamps.includes(artId)) s.unlockedStamps.push(artId);
      save();
    },
    incNbMissions() {
      const s = load();
      s.nbMissionsDone = (s.nbMissionsDone || 0) + 1;
      save();
      return s.nbMissionsDone;
    },
    setReadingLevel(lvl) {
      const s = load();
      s.readingLevel = Math.max(1, Math.min(3, Number(lvl) || 1));
      save();
    },
    setParentHelper(mode) {
      const s = load();
      s.parentHelper = mode;
      save();
    },
    setSound(on) {
      const s = load();
      s.soundOn = !!on;
      save();
    },
    resetAll() {
      state = { ...DEFAULTS, masteredLetters: {}, masteredWords: {}, unlockedKarts: ["red_bolid"], unlockedStamps: ["zvezda", "arbuz", "mashina"], kartBestCups: {} };
      save();
    }
  };
})(window);
