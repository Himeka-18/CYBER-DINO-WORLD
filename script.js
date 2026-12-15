const homeScreen = document.getElementById("homeScreen");
const playScreen = document.getElementById("playScreen");
const mapViewport = document.getElementById("mapViewport");
const worldMapSvg = document.getElementById("worldMapSvg");
const mapNodesLayer = document.getElementById("mapNodesLayer");
const dinoMapWalker = document.getElementById("dinoMapWalker");

const totalDistText = document.getElementById("totalDistText");
const totalCoinsText = document.getElementById("totalCoinsText");
const openShopBtn = document.getElementById("openShopBtn");
const equippedItemsCount = document.getElementById("equippedItemsCount");
const openGarageBtn = document.getElementById("openGarageBtn");

const shopModal = document.getElementById("shopModal");
const closeShopBtn = document.getElementById("closeShopBtn");
const shopCoinsText = document.getElementById("shopCoinsText");
const shopGrid = document.getElementById("shopGrid");

const garageModal = document.getElementById("garageModal");
const closeGarageBtn = document.getElementById("closeGarageBtn");
const garageDistText = document.getElementById("garageDistText");
const charGrid = document.getElementById("charGrid");

const stageInfoPanel = document.getElementById("stageInfoPanel");
const selectedStageCode = document.getElementById("selectedStageCode");
const selectedStageSpeed = document.getElementById("selectedStageSpeed");
const selectedStageBest = document.getElementById("selectedStageBest");
const selectedStageName = document.getElementById("selectedStageName");
const abortBtn = document.getElementById("abortBtn");

const stageTitle = document.getElementById("stageTitle");
const activeBuffs = document.getElementById("activeBuffs");
const runCoinsText = document.getElementById("runCoinsText");
const scoreText = document.getElementById("scoreText");
const bestScoreText = document.getElementById("bestScoreText");
const btnCrouch = document.getElementById("btnCrouch");
const btnJump = document.getElementById("btnJump");
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

let groundBaseY = 400;
function getViewportSize() {
  const w = window.visualViewport ? window.visualViewport.width : window.innerWidth;
  const h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  return { w: Math.floor(w), h: Math.floor(h) };
}

function resizeCanvas() {
  const { w, h } = getViewportSize();
  canvas.width = w;
  canvas.height = h;
  // スマホ・タブレットでボタンが地面と重ならないよう下部に少し余裕を持たせる
  const isTouchDevice = window.matchMedia("(max-width: 1024px), (pointer: coarse)").matches;
  groundBaseY = h - (isTouchDevice ? 145 : 130);
}

window.addEventListener("resize", () => {
  resizeCanvas();
  if (!homeScreen.classList.contains("hidden")) renderWorldMap();
});
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", resizeCanvas);
}
resizeCanvas();

// ==========================================
// 1. セーブデータ管理（8ステージ対応）
// ==========================================
const STORAGE_KEY = "cyber_dino_save_v3";
let saveData = {
  coins: 0,
  totalDistance: 0,
  equippedChar: "rex",
  bestDistances: [0, 0, 0, 0, 0, 0, 0, 0],
  nextRunItems: {
    shield: false,
    extraLife: false,
    magnet: false
  }
};

function loadSaveData() {
  try {
    // 旧バージョン(v2)のデータがあれば引き継ぐ
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("cyber_dino_save_v2");
    if (raw) {
      const parsed = JSON.parse(raw);
      const oldBest = parsed.bestDistances || [];
      const mergedBest = [0, 0, 0, 0, 0, 0, 0, 0].map((v, idx) => oldBest[idx] || v);
      saveData = {
        ...saveData,
        ...parsed,
        bestDistances: mergedBest,
        nextRunItems: { ...saveData.nextRunItems, ...(parsed.nextRunItems || {}) }
      };
    }
  } catch (e) {
    console.warn("Save load failed", e);
  }
}

function writeSaveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
  } catch (e) {
    console.warn("Save write failed", e);
  }
}

loadSaveData();

// ==========================================
// 2. キャラクター定義（目標距離を引き上げ）
// ==========================================
const characters = [
  {
    id: "rex",
    name: "CYBER REX",
    unlockDist: 0,
    perk: "標準バランスモデル / 3段ジャンプ対応",
    jumpForce: 13.2,
    gravity: 0.72,
    maxJumps: 3,
    hasInnateShield: false,
    speedBonus: 0
  },
  {
    id: "raptor",
    name: "RAPTOR-X",
    unlockDist: 4000,
    perk: "高機動モデル / ジャンプ力UP & スピードブースト",
    jumpForce: 14.5,
    gravity: 0.72,
    maxJumps: 3,
    hasInnateShield: false,
    speedBonus: 0.8
  },
  {
    id: "tricera",
    name: "TRICERA-GUARD",
    unlockDist: 10000,
    perk: "重装甲モデル / 常にシールドを1枚装備して出撃！",
    jumpForce: 13.0,
    gravity: 0.74,
    maxJumps: 3,
    hasInnateShield: true,
    speedBonus: 0
  },
  {
    id: "ptera",
    name: "PTERA-WING",
    unlockDist: 20000,
    perk: "翼ユニット搭載 / 低重力滑空 & 驚異の4段ジャンプ！",
    jumpForce: 12.8,
    gravity: 0.56,
    maxJumps: 4,
    hasInnateShield: false,
    speedBonus: 0.4
  }
];

function isCharUnlocked(char) {
  return saveData.totalDistance >= char.unlockDist;
}

function getEquippedCharObj() {
  const found = characters.find((c) => c.id === saveData.equippedChar);
  if (found && isCharUnlocked(found)) return found;
  return characters[0];
}

// ==========================================
// 3. 1回使い切りアイテム定義
// ==========================================
const shopItems = [
  {
    key: "shield",
    name: "ENERGY SHIELD",
    cost: 50,
    color: "#00f3ff",
    desc: "障害物・ドローンへの衝突を1回だけ無効化するバリアを展開",
    iconSvg: `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#00f3ff" stroke-width="2.2">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    </svg>`
  },
  {
    key: "extraLife",
    name: "BACKUP LIFE (+1残機)",
    cost: 100,
    color: "#ff0055",
    desc: "衝突や穴に落下しても、その場で1回だけ緊急復活して走り続ける！",
    iconSvg: `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#ff0055" stroke-width="2.2">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
    </svg>`
  },
  {
    key: "magnet",
    name: "COIN MAGNET",
    cost: 80,
    color: "#ffea00",
    desc: "1プレイの間、周囲のネオンコインを自動で吸い寄せる磁場を発生",
    iconSvg: `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#ffea00" stroke-width="2.2">
      <path d="M6 15V9a6 6 0 0 1 12 0v6"/><line x1="6" y1="12" x2="10" y2="12"/><line x1="14" y1="12" x2="18" y2="12"/>
    </svg>`
  }
];

// ==========================================
// 4. SVGアセット生成（全8テーマ×3種類障害物）
// ==========================================
const SVG_ICONS = {
  desert: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
    <path d="M12 21V5a2 2 0 0 1 4 0v16M12 13H8a2 2 0 0 1-2-2V8M16 11h2a2 2 0 0 0 2-2V7"/>
  </svg>`,
  volcano: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
    <path d="M12 2c1 4-2 6-2 9a4 4 0 0 0 8 0c0-2-1-4-2-5 0 2-1 3-2 3s-2-3-2-7z"/>
    <path d="M5 21l4-7h6l4 7H5z"/>
  </svg>`,
  ice: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
    <line x1="12" y1="2" x2="12" y2="22"/><line x1="3.3" y1="7" x2="20.7" y2="17"/><line x1="20.7" y1="7" x2="3.3" y2="17"/>
  </svg>`,
  city: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
    <rect x="4" y="8" width="7" height="13"/><rect x="13" y="3" width="7" height="18"/>
    <line x1="7" y1="12" x2="8" y2="12"/><line x1="16" y1="7" x2="17" y2="7"/><line x1="16" y1="12" x2="17" y2="12"/>
  </svg>`,
  abyss: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
    <path d="M6 12a6 6 0 0 1 12 0c0 2-2 3-6 3s-6-1-6-3z"/>
    <path d="M8 15v5M12 15v6M16 15v5"/>
  </svg>`,
  jungle: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
    <path d="M12 21V9"/><path d="M12 13C7 13 4 9 4 5c4 0 8 3 8 8z"/><path d="M12 11c5 0 8-4 8-8-4 0-8 3-8 8z"/>
  </svg>`,
  orbital: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
    <circle cx="12" cy="12" r="5"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-25 12 12)"/>
  </svg>`,
  ruins: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
    <polygon points="12,3 21,8 3,8"/><line x1="6" y1="8" x2="6" y2="19"/><line x1="12" y1="8" x2="12" y2="19"/><line x1="18" y1="8" x2="18" y2="19"/><line x1="3" y1="19" x2="21" y2="19"/>
  </svg>`
};

function createSvgImage(svgString) {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString.trim())}`;
  return img;
}

function buildDinoSvgString(charId, color, step = 0) {
  const leg1 = step === 0 ? "M14 32 L10 45" : "M14 32 L18 45";
  const leg2 = step === 0 ? "M23 32 L27 45" : "M23 32 L19 45";

  if (charId === "raptor") {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="50" viewBox="0 0 42 48">
      <polygon points="18,4 40,6 34,16 24,18 24,32 10,32 1,18 11,22 16,12"
        fill="${color}" fill-opacity="0.3" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>
      <line x1="16" y1="6" x2="10" y2="2" stroke="${color}" stroke-width="2"/>
      <rect x="29" y="8" width="4" height="3" fill="#ffffff"/>
      <path d="${leg1} ${leg2}" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`;
  }
  if (charId === "tricera") {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="50" viewBox="0 0 42 48">
      <polygon points="18,6 24,2 24,12 38,16 38,26 26,26 26,33 8,33 2,24 8,22 14,14"
        fill="${color}" fill-opacity="0.3" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>
      <line x1="36" y1="16" x2="41" y2="12" stroke="#ffffff" stroke-width="2.5"/>
      <line x1="38" y1="22" x2="42" y2="21" stroke="#ffffff" stroke-width="2.5"/>
      <rect x="28" y="16" width="3" height="3" fill="#ffffff"/>
      <path d="${leg1} ${leg2}" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`;
  }
  if (charId === "ptera") {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="50" viewBox="0 0 42 48">
      <polygon points="15,4 40,8 26,16 26,32 10,32 2,20 10,22 15,12"
        fill="${color}" fill-opacity="0.28" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>
      <polygon points="14,16 2,4 20,12" fill="#ffffff" fill-opacity="0.35" stroke="#ffffff" stroke-width="2"/>
      <rect x="27" y="8" width="4" height="3" fill="#ffffff"/>
      <path d="${leg1} ${leg2}" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="50" viewBox="0 0 42 48">
    <polygon points="15,2 38,2 38,16 26,16 26,32 10,32 2,20 10,22 15,10"
      fill="${color}" fill-opacity="0.28" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>
    <rect x="28" y="6" width="4" height="4" fill="#ffffff"/>
    <path d="${leg1} ${leg2}" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`;
}

function getCrouchDinoSvg(color, step) {
  const leg1 = step === 0 ? "M16 20 L12 27" : "M16 20 L20 27";
  const leg2 = step === 0 ? "M26 20 L30 27" : "M26 20 L22 27";
  return createSvgImage(`
    <svg xmlns="http://www.w3.org/2000/svg" width="54" height="28" viewBox="0 0 54 28">
      <polygon points="24,4 50,4 50,15 36,15 34,20 12,20 2,12 12,13 18,7"
        fill="${color}" fill-opacity="0.32" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="40" y="7" width="4" height="3" fill="#ffffff"/>
      <path d="${leg1} ${leg2}" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>
    </svg>
  `);
}

const coinSprite = createSvgImage(`
  <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">
    <polygon points="14,2 25,8 25,20 14,26 3,20 3,8" fill="#ffea00" fill-opacity="0.28" stroke="#ffea00" stroke-width="2.5"/>
    <polygon points="14,7 19,14 14,21 9,14" fill="#ffffff"/>
  </svg>
`);

function getFlyerSvg(color) {
  return createSvgImage(`
    <svg xmlns="http://www.w3.org/2000/svg" width="46" height="26" viewBox="0 0 46 26">
      <polygon points="2,13 16,5 32,5 44,13 32,21 16,21" fill="${color}" fill-opacity="0.3" stroke="${color}" stroke-width="2.5"/>
      <polygon points="18,5 24,1 28,5" fill="${color}"/>
      <circle cx="14" cy="13" r="3" fill="#ffffff"/>
      <line x1="34" y1="13" x2="42" y2="13" stroke="#ffffff" stroke-width="2"/>
    </svg>
  `);
}

// 全8ステージの障害物セット（normal / tall / wide）
function getStageObstacleSet(type, color) {
  if (type === "desert") {
    return {
      normal: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="36" height="50" viewBox="0 0 34 48">
        <path d="M17 46 V8 M17 30 H7 V18 M17 24 H27 V14" fill="none" stroke="${color}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M17 46 V8 M17 30 H7 V18 M17 24 H27 V14" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`),
      tall: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="40" height="86" viewBox="0 0 40 86">
        <path d="M20 84 V14 M20 56 H7 V32 M20 44 H33 V22" fill="none" stroke="${color}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M20 84 V14 M20 56 H7 V32 M20 44 H33 V22" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        <polygon points="20,2 25,10 15,10" fill="#ff0055"/>
      </svg>`),
      wide: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="68" height="52" viewBox="0 0 68 52">
        <path d="M18 50 V10 M18 32 H7 V20 M18 26 H28 V16" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M48 50 V16 M48 36 H38 V24 M48 30 H60 V19" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`)
    };
  }

  if (type === "volcano") {
    return {
      normal: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="36" height="50" viewBox="0 0 34 48">
        <polygon points="17,3 31,46 3,46" fill="${color}" fill-opacity="0.3" stroke="${color}" stroke-width="2.5"/>
        <polygon points="17,18 24,46 10,46" fill="#ffffff" fill-opacity="0.7"/>
      </svg>`),
      tall: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="38" height="88" viewBox="0 0 38 88">
        <polygon points="19,4 32,34 27,86 11,86 6,34" fill="${color}" fill-opacity="0.32" stroke="${color}" stroke-width="2.5"/>
        <polygon points="19,20 25,45 19,80 13,45" fill="#ffea00" fill-opacity="0.75"/>
      </svg>`),
      wide: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="68" height="52" viewBox="0 0 68 52">
        <polygon points="18,6 33,50 3,50" fill="${color}" fill-opacity="0.3" stroke="${color}" stroke-width="2.5"/>
        <polygon points="49,10 65,50 33,50" fill="${color}" fill-opacity="0.3" stroke="${color}" stroke-width="2.5"/>
      </svg>`)
    };
  }

  if (type === "ice") {
    return {
      normal: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="36" height="50" viewBox="0 0 34 48">
        <polygon points="12,3 22,46 3,46" fill="${color}" fill-opacity="0.28" stroke="${color}" stroke-width="2.5"/>
        <polygon points="23,15 31,46 15,46" fill="${color}" fill-opacity="0.28" stroke="${color}" stroke-width="2"/>
      </svg>`),
      tall: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="38" height="88" viewBox="0 0 38 88">
        <polygon points="19,2 30,28 26,86 12,86 8,28" fill="${color}" fill-opacity="0.25" stroke="${color}" stroke-width="2.5"/>
        <line x1="19" y1="2" x2="19" y2="86" stroke="#00e5ff" stroke-width="2"/>
      </svg>`),
      wide: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="68" height="52" viewBox="0 0 68 52">
        <polygon points="15,4 26,50 4,50" fill="${color}" fill-opacity="0.28" stroke="${color}" stroke-width="2.5"/>
        <polygon points="34,14 44,50 24,50" fill="#00e5ff" fill-opacity="0.3" stroke="#00e5ff" stroke-width="2"/>
        <polygon points="53,6 64,50 42,50" fill="${color}" fill-opacity="0.28" stroke="${color}" stroke-width="2.5"/>
      </svg>`)
    };
  }

  if (type === "city") {
    return {
      normal: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="34" height="48" viewBox="0 0 34 48">
        <line x1="17" y1="1" x2="17" y2="10" stroke="${color}" stroke-width="2"/>
        <rect x="4" y="10" width="26" height="36" fill="${color}" fill-opacity="0.25" stroke="${color}" stroke-width="2.5"/>
        <rect x="9" y="16" width="6" height="7" fill="${color}"/><rect x="19" y="16" width="6" height="7" fill="${color}"/>
      </svg>`),
      tall: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="38" height="90" viewBox="0 0 38 90">
        <line x1="19" y1="2" x2="19" y2="24" stroke="#ff0055" stroke-width="2.5"/>
        <circle cx="19" cy="4" r="3.5" fill="#ff0055"/>
        <polygon points="10,24 28,24 33,88 5,88" fill="${color}" fill-opacity="0.25" stroke="${color}" stroke-width="2.5"/>
        <rect x="13" y="34" width="12" height="6" fill="${color}"/><rect x="11" y="54" width="16" height="6" fill="${color}"/>
      </svg>`),
      wide: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="68" height="52" viewBox="0 0 68 52">
        <rect x="4" y="8" width="26" height="42" fill="${color}" fill-opacity="0.25" stroke="${color}" stroke-width="2.5"/>
        <line x1="30" y1="22" x2="38" y2="22" stroke="#ffffff" stroke-width="2.5"/>
        <rect x="38" y="12" width="26" height="38" fill="${color}" fill-opacity="0.25" stroke="${color}" stroke-width="2.5"/>
      </svg>`)
    };
  }

  // 5. 深海サーバー (abyss): 海底機雷 / サンゴタワー / 2連電気クラゲ
  if (type === "abyss") {
    return {
      normal: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="36" height="50" viewBox="0 0 36 50">
        <line x1="18" y1="30" x2="18" y2="48" stroke="${color}" stroke-width="2.5"/>
        <circle cx="18" cy="20" r="11" fill="${color}" fill-opacity="0.28" stroke="${color}" stroke-width="2.5"/>
        <line x1="18" y1="4" x2="18" y2="9" stroke="#ffffff" stroke-width="2.5"/>
        <line x1="4" y1="20" x2="8" y2="20" stroke="#ffffff" stroke-width="2.5"/>
        <line x1="28" y1="20" x2="32" y2="20" stroke="#ffffff" stroke-width="2.5"/>
      </svg>`),
      tall: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="38" height="88" viewBox="0 0 38 88">
        <path d="M19 86 V10 M19 60 L8 42 V24 M19 46 L30 28 V14" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"/>
        <circle cx="19" cy="8" r="4" fill="#ffffff"/>
        <circle cx="8" cy="22" r="3" fill="${color}"/><circle cx="30" cy="12" r="3" fill="${color}"/>
      </svg>`),
      wide: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="68" height="52" viewBox="0 0 68 52">
        <path d="M6 22 A12 12 0 0 1 30 22 Z" fill="${color}" fill-opacity="0.3" stroke="${color}" stroke-width="2.5"/>
        <path d="M11 22 V48 M18 22 V50 M25 22 V48" stroke="${color}" stroke-width="2"/>
        <path d="M38 26 A12 12 0 0 1 62 26 Z" fill="${color}" fill-opacity="0.3" stroke="${color}" stroke-width="2.5"/>
        <path d="M43 26 V49 M50 26 V50 M57 26 V49" stroke="${color}" stroke-width="2"/>
      </svg>`)
    };
  }

  // 6. 電脳ジャングル (jungle): 食虫プラント / 巨大シダトゲ柱 / 毒キノコ群
  if (type === "jungle") {
    return {
      normal: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="36" height="50" viewBox="0 0 36 50">
        <path d="M18 48 V26" stroke="${color}" stroke-width="4"/>
        <polygon points="6,14 18,28 30,14 24,6 18,16 12,6" fill="${color}" fill-opacity="0.32" stroke="${color}" stroke-width="2.5"/>
      </svg>`),
      tall: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="38" height="88" viewBox="0 0 38 88">
        <rect x="14" y="8" width="10" height="78" fill="${color}" fill-opacity="0.25" stroke="${color}" stroke-width="2.5"/>
        <polygon points="14,22 4,18 14,30" fill="#ffffff"/><polygon points="24,36 34,32 24,44" fill="#ffffff"/>
        <polygon points="14,52 4,48 14,60" fill="#ffffff"/><polygon points="24,66 34,62 24,74" fill="#ffffff"/>
      </svg>`),
      wide: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="68" height="52" viewBox="0 0 68 52">
        <path d="M6 26 C6 10, 32 10, 32 26 Z" fill="${color}" fill-opacity="0.32" stroke="${color}" stroke-width="2.5"/>
        <rect x="16" y="26" width="6" height="24" stroke="${color}" stroke-width="2" fill="none"/>
        <path d="M36 22 C36 6, 62 6, 62 22 Z" fill="${color}" fill-opacity="0.32" stroke="${color}" stroke-width="2.5"/>
        <rect x="46" y="22" width="6" height="28" stroke="${color}" stroke-width="2" fill="none"/>
      </svg>`)
    };
  }

  // 7. 宇宙ステーション (orbital): 衛星コア / 高出力レーザーゲート / 2連ソーラーパネル
  if (type === "orbital") {
    return {
      normal: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="36" height="50" viewBox="0 0 36 50">
        <polygon points="18,4 32,26 18,48 4,26" fill="${color}" fill-opacity="0.28" stroke="${color}" stroke-width="2.5"/>
        <circle cx="18" cy="26" r="5" fill="#ffffff"/>
      </svg>`),
      tall: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="38" height="88" viewBox="0 0 38 88">
        <rect x="8" y="76" width="22" height="10" fill="${color}" stroke="#ffffff" stroke-width="1.5"/>
        <rect x="14" y="6" width="10" height="70" fill="${color}" fill-opacity="0.35" stroke="${color}" stroke-width="2"/>
        <line x1="19" y1="6" x2="19" y2="76" stroke="#ffffff" stroke-width="3"/>
      </svg>`),
      wide: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="68" height="52" viewBox="0 0 68 52">
        <rect x="4" y="14" width="24" height="34" fill="${color}" fill-opacity="0.25" stroke="${color}" stroke-width="2.5"/>
        <line x1="4" y1="26" x2="28" y2="26" stroke="${color}" stroke-width="1.5"/>
        <circle cx="34" cy="30" r="6" fill="#ffffff"/>
        <rect x="40" y="14" width="24" height="34" fill="${color}" fill-opacity="0.25" stroke="${color}" stroke-width="2.5"/>
        <line x1="40" y1="26" x2="64" y2="26" stroke="${color}" stroke-width="1.5"/>
      </svg>`)
    };
  }

  // 8. 古代サイバー遺跡 (ruins): ピラミッド祭壇 / 古代トーテムポール / 2連守護石像
  return {
    normal: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="36" height="50" viewBox="0 0 36 50">
      <polygon points="18,6 32,48 4,48" fill="${color}" fill-opacity="0.28" stroke="${color}" stroke-width="2.5"/>
      <polygon points="18,16 23,26 18,36 13,26" fill="#00f3ff"/>
    </svg>`),
    tall: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="38" height="88" viewBox="0 0 38 88">
      <rect x="8" y="10" width="22" height="76" fill="${color}" fill-opacity="0.25" stroke="${color}" stroke-width="2.5"/>
      <line x1="2" y1="22" x2="36" y2="22" stroke="${color}" stroke-width="3"/>
      <rect x="12" y="28" width="5" height="5" fill="#00f3ff"/><rect x="21" y="28" width="5" height="5" fill="#00f3ff"/>
      <rect x="12" y="54" width="14" height="6" fill="#00f3ff"/>
    </svg>`),
    wide: createSvgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="68" height="52" viewBox="0 0 68 52">
      <rect x="6" y="10" width="22" height="40" fill="${color}" fill-opacity="0.28" stroke="${color}" stroke-width="2.5"/>
      <circle cx="17" cy="22" r="4" fill="#00f3ff"/>
      <rect x="40" y="10" width="22" height="40" fill="${color}" fill-opacity="0.28" stroke="${color}" stroke-width="2.5"/>
      <circle cx="51" cy="22" r="4" fill="#00f3ff"/>
    </svg>`)
  };
}

// ==========================================
// 5. 全8ステージ定義（初速6.5〜11.0の段階調整）
// ==========================================
const stages = [
  {
    id: 0,
    code: "WORLD 1-1",
    speedLabel: "SPD 6.5",
    name: "DIGITAL DESERT",
    iconKey: "desert",
    obsType: "desert",
    x: 220,
    y: 440,
    themeColor: "#ffea00",
    obsColor: "#39ff14",
    bgColor: "#110e04",
    baseSpeed: 6.5
  },
  {
    id: 1,
    code: "WORLD 1-2",
    speedLabel: "SPD 7.1",
    name: "VOLCANO CORE",
    iconKey: "volcano",
    obsType: "volcano",
    x: 490,
    y: 255,
    themeColor: "#ff5500",
    obsColor: "#ff0044",
    bgColor: "#140604",
    baseSpeed: 7.1
  },
  {
    id: 2,
    code: "WORLD 1-3",
    speedLabel: "SPD 7.7",
    name: "GLACIER MATRIX",
    iconKey: "ice",
    obsType: "ice",
    x: 770,
    y: 430,
    themeColor: "#00e5ff",
    obsColor: "#ffffff",
    bgColor: "#041017",
    baseSpeed: 7.7
  },
  {
    id: 3,
    code: "WORLD 1-4",
    speedLabel: "SPD 8.3",
    name: "CYBER METROPOLIS",
    iconKey: "city",
    obsType: "city",
    x: 1050,
    y: 245,
    themeColor: "#d500f9",
    obsColor: "#00f3ff",
    bgColor: "#0d0417",
    baseSpeed: 8.3
  },
  {
    id: 4,
    code: "WORLD 2-1",
    speedLabel: "SPD 9.0",
    name: "DEEP ABYSS",
    iconKey: "abyss",
    obsType: "abyss",
    x: 1340,
    y: 435,
    themeColor: "#00ffaa",
    obsColor: "#00e5ff",
    bgColor: "#021210",
    baseSpeed: 9.0
  },
  {
    id: 5,
    code: "WORLD 2-2",
    speedLabel: "SPD 9.6",
    name: "TOXIC JUNGLE",
    iconKey: "jungle",
    obsType: "jungle",
    x: 1630,
    y: 250,
    themeColor: "#76ff03",
    obsColor: "#ffea00",
    bgColor: "#071403",
    baseSpeed: 9.6
  },
  {
    id: 6,
    code: "WORLD 2-3",
    speedLabel: "SPD 10.3",
    name: "ORBITAL STATION",
    iconKey: "orbital",
    obsType: "orbital",
    x: 1920,
    y: 430,
    themeColor: "#ff007f",
    obsColor: "#00f3ff",
    bgColor: "#14030d",
    baseSpeed: 10.3
  },
  {
    id: 7,
    code: "WORLD 2-4",
    speedLabel: "SPD 11.0",
    name: "ANCIENT RUINS",
    iconKey: "ruins",
    obsType: "ruins",
    x: 2200,
    y: 245,
    themeColor: "#ff9100",
    obsColor: "#00f3ff",
    bgColor: "#140b02",
    baseSpeed: 11.0
  }
];

let selectedStageId = 0;

function formatDist(num) {
  return `${Math.floor(num)}m`;
}

// ==========================================
// 6. 横スクロール・ワールドマップ描画＆操作
// ==========================================
let isDraggingMap = false;
let dragStartX = 0;
let scrollStartX = 0;
let didDragMove = false;

mapViewport.addEventListener("mousedown", (e) => {
  if (e.target.closest(".map-node")) return;
  isDraggingMap = true;
  didDragMove = false;
  dragStartX = e.pageX - mapViewport.offsetLeft;
  scrollStartX = mapViewport.scrollLeft;
});

window.addEventListener("mousemove", (e) => {
  if (!isDraggingMap) return;
  const x = e.pageX - mapViewport.offsetLeft;
  const walk = (x - dragStartX) * 1.4;
  if (Math.abs(walk) > 6) didDragMove = true;
  mapViewport.scrollLeft = scrollStartX - walk;
});

window.addEventListener("mouseup", () => {
  isDraggingMap = false;
});

function renderWorldMap() {
  totalDistText.innerText = formatDist(saveData.totalDistance);
  totalCoinsText.innerText = saveData.coins;

  const activeCount = Object.values(saveData.nextRunItems).filter(Boolean).length;
  if (activeCount > 0) {
    equippedItemsCount.innerText = activeCount;
    equippedItemsCount.classList.remove("hidden");
  } else {
    equippedItemsCount.classList.add("hidden");
  }

  worldMapSvg.innerHTML = `
    <defs>
      <pattern id="mapGrid" width="50" height="50" patternUnits="userSpaceOnUse">
        <path d="M 50 0 L 0 0 0 50" fill="none" stroke="rgba(255, 255, 255, 0.05)" stroke-width="1"/>
      </pattern>
      <linearGradient id="roadGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#ffea00"/>
        <stop offset="14%" stop-color="#ff5500"/>
        <stop offset="28%" stop-color="#00e5ff"/>
        <stop offset="42%" stop-color="#d500f9"/>
        <stop offset="57%" stop-color="#00ffaa"/>
        <stop offset="71%" stop-color="#76ff03"/>
        <stop offset="85%" stop-color="#ff007f"/>
        <stop offset="100%" stop-color="#ff9100"/>
      </linearGradient>
    </defs>

    <rect width="2400" height="700" fill="url(#mapGrid)" />

    <!-- 8エリア大陸ポリゴン -->
    <polygon points="90,460 150,350 310,360 340,490 210,540 110,510"
      fill="rgba(255, 234, 0, 0.06)" stroke="#ffea00" stroke-width="2" stroke-opacity="0.45"/>
    <polygon points="370,220 480,150 610,190 590,320 440,340 360,280"
      fill="rgba(255, 85, 0, 0.06)" stroke="#ff5500" stroke-width="2" stroke-opacity="0.45"/>
    <polygon points="650,410 770,340 900,380 880,510 740,530 640,470"
      fill="rgba(0, 229, 255, 0.06)" stroke="#00e5ff" stroke-width="2" stroke-opacity="0.45"/>
    <polygon points="930,190 1040,130 1170,180 1150,310 1000,320 920,250"
      fill="rgba(213, 0, 249, 0.07)" stroke="#d500f9" stroke-width="2" stroke-opacity="0.5"/>
    <polygon points="1220,410 1340,340 1470,380 1450,510 1310,530 1210,470"
      fill="rgba(0, 255, 170, 0.06)" stroke="#00ffaa" stroke-width="2" stroke-opacity="0.45"/>
    <polygon points="1510,190 1630,130 1760,180 1740,310 1590,320 1500,250"
      fill="rgba(118, 255, 3, 0.06)" stroke="#76ff03" stroke-width="2" stroke-opacity="0.45"/>
    <polygon points="1800,410 1920,340 2050,380 2030,510 1890,530 1790,470"
      fill="rgba(255, 0, 127, 0.06)" stroke="#ff007f" stroke-width="2" stroke-opacity="0.45"/>
    <polygon points="2080,190 2200,130 2330,180 2310,310 2160,320 2070,250"
      fill="rgba(255, 145, 0, 0.07)" stroke="#ff9100" stroke-width="2.5" stroke-opacity="0.55"/>

    <!-- 全8ステージを結ぶネオンルート -->
    <path d="M 220 440 C 330 440, 380 255, 490 255 C 600 255, 660 430, 770 430 C 880 430, 940 245, 1050 245 C 1160 245, 1230 435, 1340 435 C 1450 435, 1520 250, 1630 250 C 1740 250, 1810 430, 1920 430 C 2030 430, 2090 245, 2200 245"
      fill="none" stroke="url(#roadGrad)" stroke-width="8" stroke-opacity="0.28" stroke-linecap="round"/>
    <path d="M 220 440 C 330 440, 380 255, 490 255 C 600 255, 660 430, 770 430 C 880 430, 940 245, 1050 245 C 1160 245, 1230 435, 1340 435 C 1450 435, 1520 250, 1630 250 C 1740 250, 1810 430, 1920 430 C 2030 430, 2090 245, 2200 245"
      fill="none" stroke="url(#roadGrad)" stroke-width="3" stroke-dasharray="10 8" stroke-linecap="round"/>
  `;

  mapNodesLayer.innerHTML = "";
  stages.forEach((stage) => {
    const btn = document.createElement("button");
    btn.className = "map-node";
    if (stage.id === selectedStageId) btn.classList.add("selected");
    btn.style.left = `${stage.x}px`;
    btn.style.top = `${(stage.y / 700) * 100}%`;
    btn.style.setProperty("--node-color", stage.themeColor);

    btn.innerHTML = `
      ${SVG_ICONS[stage.iconKey]}
      <span class="node-tag">${stage.code}</span>
    `;

    btn.onclick = () => {
      if (selectedStageId === stage.id) {
        startStage(stage.id);
      } else {
        selectedStageId = stage.id;
        updateMapSelection(true);
      }
    };

    mapNodesLayer.appendChild(btn);
  });

  dinoMapWalker.innerHTML = buildDinoSvgString(getEquippedCharObj().id, "#ffffff", 0);
  updateMapSelection(false);
}

function updateMapSelection(smoothScroll = false) {
  const nodes = document.querySelectorAll(".map-node");
  nodes.forEach((node, idx) => {
    node.classList.toggle("selected", idx === selectedStageId);
  });

  const stage = stages[selectedStageId];
  dinoMapWalker.style.left = `${stage.x}px`;
  dinoMapWalker.style.top = `${(stage.y / 700) * 100}%`;

  stageInfoPanel.style.setProperty("--panel-color", stage.themeColor);
  selectedStageCode.innerText = stage.code;
  selectedStageName.innerText = stage.name;
  selectedStageSpeed.innerText = stage.speedLabel;
  selectedStageBest.innerText = `BEST ${formatDist(saveData.bestDistances[stage.id] || 0)}`;

  // スマホ・タブレットではシンプルなタップ案内、PCではキーボード案内を表示
  const hintEl = document.querySelector(".bar-hint");
  if (hintEl) {
    const isMobile = window.matchMedia("(max-width: 1024px), (pointer: coarse)").matches;
    hintEl.innerText = isMobile
      ? "● TAP SELECTED STAGE AGAIN TO RUN"
      : "● [←/→] SELECT  |  [SPACE] / TAP TO RUN";
  }

  // 選択したステージが画面中央に来るようにスクロール調整
  const { w } = getViewportSize();
  const targetScroll = Math.max(0, stage.x - w / 2);
  mapViewport.scrollTo({
    left: targetScroll,
    behavior: smoothScroll ? "smooth" : "auto"
  });
}

// --- ショップ描画 ---
function renderShopModal() {
  shopCoinsText.innerText = saveData.coins;
  shopGrid.innerHTML = "";

  shopItems.forEach((item) => {
    const isPurchased = saveData.nextRunItems[item.key];
    const canAfford = saveData.coins >= item.cost;

    const card = document.createElement("div");
    card.className = `shop-card ${isPurchased ? "ready" : ""}`;

    let btnHtml = "";
    if (isPurchased) {
      btnHtml = `<button class="char-action-btn ready-label" disabled>READY (NEXT RUN)</button>`;
    } else {
      btnHtml = `<button class="char-action-btn buy" ${canAfford ? "" : "disabled"}>BUY (${item.cost})</button>`;
    }

    card.innerHTML = `
      <div class="item-icon-box" style="border: 1px solid ${item.color}55;">
        ${item.iconSvg}
      </div>
      <div class="char-info">
        <div class="char-name" style="color: ${item.color}">${item.name}</div>
        <div class="char-perk">${item.desc}</div>
      </div>
      <div>${btnHtml}</div>
    `;

    const buyBtn = card.querySelector("button");
    if (buyBtn && !buyBtn.disabled) {
      buyBtn.onclick = () => {
        if (saveData.coins >= item.cost && !saveData.nextRunItems[item.key]) {
          saveData.coins -= item.cost;
          saveData.nextRunItems[item.key] = true;
          writeSaveData();
          renderShopModal();
          renderWorldMap();
        }
      };
    }

    shopGrid.appendChild(card);
  });
}

// --- ガレージ描画 ---
function renderGarageModal() {
  garageDistText.innerText = formatDist(saveData.totalDistance);
  charGrid.innerHTML = "";

  characters.forEach((char) => {
    const unlocked = isCharUnlocked(char);
    const equipped = getEquippedCharObj().id === char.id;
    const progressPct = char.unlockDist === 0
      ? 100
      : Math.min(100, (saveData.totalDistance / char.unlockDist) * 100);

    const card = document.createElement("div");
    card.className = `char-card ${equipped ? "equipped" : ""}`;

    let btnHtml = "";
    if (equipped) {
      btnHtml = `<button class="char-action-btn equipped-label" disabled>EQUIPPED</button>`;
    } else if (unlocked) {
      btnHtml = `<button class="char-action-btn equip">SELECT</button>`;
    } else {
      btnHtml = `<button class="char-action-btn locked-label" disabled>LOCKED (${char.unlockDist}m)</button>`;
    }

    const progressHtml = !unlocked
      ? `<div class="unlock-progress"><div class="unlock-progress-fill" style="width: ${progressPct}%"></div></div>`
      : "";

    card.innerHTML = `
      <div class="char-preview">
        ${buildDinoSvgString(char.id, unlocked ? "#00f3ff" : "#475569", 0)}
      </div>
      <div class="char-info">
        <div class="char-name" style="color: ${unlocked ? "#ffffff" : "#64748b"}">${char.name}</div>
        <div class="char-perk">${char.perk}</div>
        ${progressHtml}
      </div>
      <div>${btnHtml}</div>
    `;

    const actionBtn = card.querySelector("button");
    if (actionBtn && !actionBtn.disabled) {
      actionBtn.onclick = () => {
        saveData.equippedChar = char.id;
        writeSaveData();
        renderGarageModal();
        renderWorldMap();
      };
    }

    charGrid.appendChild(card);
  });
}

openShopBtn.onclick = () => {
  renderShopModal();
  shopModal.classList.remove("hidden");
};
closeShopBtn.onclick = () => shopModal.classList.add("hidden");

openGarageBtn.onclick = () => {
  renderGarageModal();
  garageModal.classList.remove("hidden");
};
closeGarageBtn.onclick = () => garageModal.classList.add("hidden");

abortBtn.onclick = () => {
  cancelAnimationFrame(animFrameId);
  saveRunResults();
  backToHome();
};

// ==========================================
// 7. ゲームプレイ処理（全8テーマ背景＆3種障害物）
// ==========================================
let currentStage = null;
let currentChar = null;
let currentSpeed = 6.5;
let runDistance = 0;
let runCoins = 0;

let shieldCount = 0;
let extraLifeCount = 0;
let magnetActive = false;

let invincibleTimer = 0;
let isGameOver = false;
let frameCount = 0;
let animFrameId = null;

let dinoSprites = {};
let obsSprites = {};
let flyerSprite = null;

let platforms = [];
let obstacles = [];
let flyers = [];
let coinsList = [];
let jumpRings = [];
let bgScrollFar = 0;
let bgScrollMid = 0;

const STAND_HEIGHT = 50;
const CROUCH_HEIGHT = 28;

const dino = {
  x: 140,
  y: 200,
  width: 44,
  height: STAND_HEIGHT,
  dy: 0,
  jumpForce: 13.2,
  gravity: 0.72,
  jumpCount: 0,
  maxJumps: 3,
  isCrouching: false
};

function updateActiveBuffsHud() {
  activeBuffs.innerHTML = "";
  if (extraLifeCount > 0) {
    activeBuffs.innerHTML += `<div class="buff-chip" style="--buff-color: #ff0055;">LIFE +${extraLifeCount}</div>`;
  }
  if (shieldCount > 0) {
    activeBuffs.innerHTML += `<div class="buff-chip" style="--buff-color: #00f3ff;">SHIELD x${shieldCount}</div>`;
  }
  if (magnetActive) {
    activeBuffs.innerHTML += `<div class="buff-chip" style="--buff-color: #ffea00;">MAGNET</div>`;
  }
}

function generateNextPlatform(lastPlatform) {
  const typeRoll = Math.random();
  let gap = 0;
  let width = 380 + Math.random() * 280;
  let y = groundBaseY;

  if (typeRoll < 0.30) {
    gap = 115 + Math.random() * 95;
    y = groundBaseY - (Math.random() > 0.65 ? 45 : 0);
  } else if (typeRoll < 0.62) {
    gap = 65 + Math.random() * 60;
    const heightStep = Math.floor(Math.random() * 3) * 55;
    y = groundBaseY - heightStep;
  } else {
    gap = 0;
    y = groundBaseY;
  }

  const newX = lastPlatform.x + lastPlatform.width + gap;
  const plat = { x: newX, y: y, width: width };
  platforms.push(plat);

  if (gap > 90) {
    const midGapX = lastPlatform.x + lastPlatform.width + gap / 2;
    const peakY = Math.min(lastPlatform.y, y) - 95;
    coinsList.push({ x: midGapX - 28, y: peakY + 14, size: 26, collected: false });
    coinsList.push({ x: midGapX, y: peakY, size: 26, collected: false });
    coinsList.push({ x: midGapX + 28, y: peakY + 14, size: 26, collected: false });
  }

  if (width > 310 && Math.random() > 0.20) {
    const gimmickRoll = Math.random();

    if (gimmickRoll < 0.54) {
      const obsRoll = Math.random();
      let variant = "normal";
      let obsW = 36;
      let obsH = 50;

      if (obsRoll < 0.40) {
        variant = "normal";
        obsW = 36;
        obsH = 50;
      } else if (obsRoll < 0.72) {
        variant = "tall";
        obsW = 38;
        obsH = 88;
      } else {
        variant = "wide";
        obsW = 68;
        obsH = 52;
      }

      const obsX = newX + width * 0.52;
      obstacles.push({
        x: obsX,
        y: y - obsH,
        width: obsW,
        height: obsH,
        variant: variant
      });

      coinsList.push({
        x: obsX + obsW / 2 - 13,
        y: y - obsH - 55,
        size: 26,
        collected: false
      });
    } else if (gimmickRoll < 0.77) {
      flyers.push({ x: newX + width * 0.6, y: y - 58, width: 46, height: 26 });
    } else {
      const formationX = newX + width * 0.62;
      flyers.push({ x: formationX, y: y - 56, width: 46, height: 26 });
      flyers.push({ x: formationX, y: y - 104, width: 46, height: 26 });

      coinsList.push({ x: formationX - 20, y: y - 28, size: 24, collected: false });
      coinsList.push({ x: formationX + 12, y: y - 28, size: 24, collected: false });
      coinsList.push({ x: formationX + 44, y: y - 28, size: 24, collected: false });
    }
  }
}

function startStage(stageId) {
  currentStage = stages[stageId];
  currentChar = getEquippedCharObj();

  currentSpeed = currentStage.baseSpeed + currentChar.speedBonus;
  runDistance = 0;
  runCoins = 0;
  invincibleTimer = 0;
  isGameOver = false;
  frameCount = 0;

  shieldCount = (currentChar.hasInnateShield ? 1 : 0) + (saveData.nextRunItems.shield ? 1 : 0);
  extraLifeCount = saveData.nextRunItems.extraLife ? 1 : 0;
  magnetActive = saveData.nextRunItems.magnet;

  saveData.nextRunItems = { shield: false, extraLife: false, magnet: false };
  writeSaveData();

  platforms = [];
  obstacles = [];
  flyers = [];
  coinsList = [];
  jumpRings = [];
  bgScrollFar = 0;
  bgScrollMid = 0;

  const startPlat = { x: 0, y: groundBaseY, width: canvas.width + 200 };
  platforms.push(startPlat);
  for (let i = 0; i < 5; i++) {
    generateNextPlatform(platforms[platforms.length - 1]);
  }

  dino.x = Math.min(180, canvas.width * 0.18);
  dino.height = STAND_HEIGHT;
  dino.width = 44;
  dino.y = groundBaseY - dino.height;
  dino.dy = 0;
  dino.jumpForce = currentChar.jumpForce;
  dino.gravity = currentChar.gravity;
  dino.maxJumps = currentChar.maxJumps;
  dino.jumpCount = 0;
  dino.isCrouching = false;

  dinoSprites = {
    step0: createSvgImage(buildDinoSvgString(currentChar.id, currentStage.themeColor, 0)),
    step1: createSvgImage(buildDinoSvgString(currentChar.id, currentStage.themeColor, 1)),
    crouch0: getCrouchDinoSvg(currentStage.themeColor, 0),
    crouch1: getCrouchDinoSvg(currentStage.themeColor, 1),
    airJump: createSvgImage(buildDinoSvgString(currentChar.id, "#ffffff", 0))
  };
  obsSprites = getStageObstacleSet(currentStage.obsType, currentStage.obsColor);
  flyerSprite = getFlyerSvg(currentStage.obsColor);

  stageTitle.innerText = `${currentStage.code} : ${currentStage.name}`;
  stageTitle.style.color = currentStage.themeColor;
  scoreText.style.color = currentStage.themeColor;
  bestScoreText.style.color = currentStage.themeColor;
  bestScoreText.innerText = formatDist(saveData.bestDistances[stageId] || 0);
  runCoinsText.innerText = "0";

  updateActiveBuffsHud();

  btnCrouch.style.setProperty("--btn-color", currentStage.themeColor);
  btnJump.style.setProperty("--btn-color", currentStage.themeColor);

  homeScreen.classList.add("hidden");
  playScreen.classList.remove("hidden");

  update();
}

function backToHome() {
  playScreen.classList.add("hidden");
  homeScreen.classList.remove("hidden");
  renderWorldMap();
}

function jump() {
  if (isGameOver) {
    startStage(currentStage.id);
    return;
  }
  if (dino.isCrouching) {
    setCrouch(false);
  }
  if (dino.jumpCount < dino.maxJumps) {
    dino.dy = -dino.jumpForce;
    dino.jumpCount++;

    if (dino.jumpCount >= 2) {
      jumpRings.push({
        x: dino.x + dino.width / 2,
        y: dino.y + dino.height,
        radius: dino.jumpCount === 2 ? 6 : 10,
        alpha: 1,
        color: dino.jumpCount >= 3 ? "#ffea00" : "#ffffff"
      });
    }
  }
}

function setCrouch(active) {
  if (isGameOver) return;
  if (active && !dino.isCrouching) {
    dino.isCrouching = true;
    const diff = STAND_HEIGHT - CROUCH_HEIGHT;
    dino.y += diff;
    dino.height = CROUCH_HEIGHT;
    dino.width = 54;
    if (dino.jumpCount > 0 && dino.dy < 9) {
      dino.dy = 9;
    }
  } else if (!active && dino.isCrouching) {
    dino.isCrouching = false;
    const diff = STAND_HEIGHT - CROUCH_HEIGHT;
    dino.y -= diff;
    dino.height = STAND_HEIGHT;
    dino.width = 44;
  }
}

document.addEventListener("keydown", (e) => {
  // 1. ショップやガレージのモーダルが開いている場合
  const isShopOpen = !shopModal.classList.contains("hidden");
  const isGarageOpen = !garageModal.classList.contains("hidden");
  if (isShopOpen || isGarageOpen) {
    if (e.code === "Escape") {
      shopModal.classList.add("hidden");
      garageModal.classList.add("hidden");
    }
    return;
  }

  // 2. ワールドマップ画面での操作（← / → でステージ選択、Space / Enter で決定）
  if (!homeScreen.classList.contains("hidden")) {
    if (e.code === "ArrowRight") {
      e.preventDefault();
      if (selectedStageId < stages.length - 1) {
        selectedStageId++;
        updateMapSelection(true);
      }
    } else if (e.code === "ArrowLeft") {
      e.preventDefault();
      if (selectedStageId > 0) {
        selectedStageId--;
        updateMapSelection(true);
      }
    } else if (e.code === "Space" || e.code === "Enter") {
      e.preventDefault();
      startStage(selectedStageId);
    }
    return;
  }

  // 3. ゲームプレイ画面での操作
  if (playScreen.classList.contains("hidden")) return;
  if (e.code === "Space" || e.code === "ArrowUp") {
    e.preventDefault();
    jump();
  } else if (e.code === "ArrowDown") {
    e.preventDefault();
    setCrouch(true);
  }
});

document.addEventListener("keyup", (e) => {
  if (e.code === "ArrowDown") {
    setCrouch(false);
  }
});

canvas.addEventListener("mousedown", (e) => {
  if (e.button === 0) jump();
});

btnJump.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  e.stopPropagation();
  btnJump.classList.add("active");
  jump();
});
btnJump.addEventListener("pointerup", () => btnJump.classList.remove("active"));
btnJump.addEventListener("pointerleave", () => btnJump.classList.remove("active"));

btnCrouch.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  e.stopPropagation();
  btnCrouch.classList.add("active");
  setCrouch(true);
});
const releaseCrouch = (e) => {
  if (e) e.stopPropagation();
  btnCrouch.classList.remove("active");
  setCrouch(false);
};
btnCrouch.addEventListener("pointerup", releaseCrouch);
btnCrouch.addEventListener("pointerleave", releaseCrouch);
btnCrouch.addEventListener("pointercancel", releaseCrouch);

// 全8ステージ専用パララックス背景
function drawParallaxBackground() {
  ctx.fillStyle = currentStage.bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const color = currentStage.themeColor;
  const type = currentStage.obsType;
  bgScrollFar = (bgScrollFar + currentSpeed * 0.15) % 400;
  bgScrollMid = (bgScrollMid + currentSpeed * 0.4) % 300;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.35;

  for (let x = -bgScrollFar; x < canvas.width + 400; x += 400) {
    const baseH = canvas.height - 60;
    if (type === "desert") {
      ctx.beginPath();
      ctx.moveTo(x + 20, baseH); ctx.lineTo(x + 140, baseH - 220); ctx.lineTo(x + 260, baseH);
      ctx.moveTo(x + 200, baseH); ctx.lineTo(x + 300, baseH - 160); ctx.lineTo(x + 400, baseH);
      ctx.stroke();
    } else if (type === "volcano") {
      ctx.beginPath();
      ctx.moveTo(x, baseH); ctx.lineTo(x + 150, baseH - 260); ctx.lineTo(x + 210, baseH - 260); ctx.lineTo(x + 360, baseH);
      ctx.stroke();
    } else if (type === "ice") {
      ctx.beginPath();
      ctx.moveTo(x + 10, baseH); ctx.lineTo(x + 90, baseH - 290); ctx.lineTo(x + 170, baseH);
      ctx.moveTo(x + 150, baseH); ctx.lineTo(x + 250, baseH - 340); ctx.lineTo(x + 350, baseH);
      ctx.stroke();
    } else if (type === "city") {
      ctx.strokeRect(x + 20, baseH - 280, 90, 280);
      ctx.strokeRect(x + 130, baseH - 360, 110, 360);
      ctx.strokeRect(x + 260, baseH - 220, 100, 220);
    } else if (type === "abyss") {
      // 深海ソナーリング＆データピラー
      ctx.beginPath();
      ctx.arc(x + 180, 200, 95, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 180, 200, 50, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeRect(x + 40, baseH - 240, 30, 240);
    } else if (type === "jungle") {
      // ジャングルの巨大シダ＆樹幹シルエット
      ctx.beginPath();
      ctx.moveTo(x + 80, baseH); ctx.quadraticCurveTo(x + 110, baseH - 240, x + 210, baseH - 310);
      ctx.moveTo(x + 260, baseH); ctx.quadraticCurveTo(x + 240, baseH - 200, x + 150, baseH - 270);
      ctx.stroke();
    } else if (type === "orbital") {
      // 宇宙ステーション・巨大惑星リング
      ctx.beginPath();
      ctx.arc(x + 220, 210, 110, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x + 220, 210, 180, 38, -0.25, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // 古代サイバー遺跡の柱＆神殿屋根
      ctx.beginPath();
      ctx.moveTo(x + 40, baseH - 240); ctx.lineTo(x + 190, baseH - 320); ctx.lineTo(x + 340, baseH - 240); ctx.closePath();
      ctx.stroke();
      ctx.strokeRect(x + 70, baseH - 240, 28, 240);
      ctx.strokeRect(x + 282, baseH - 240, 28, 240);
    }
  }
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.14;
  ctx.lineWidth = 1;
  for (let x = -bgScrollMid; x < canvas.width + 300; x += 300) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  ctx.restore();
}

function handleFatalEvent(isPitfall = false) {
  if (!isPitfall && invincibleTimer > 0) return;

  if (!isPitfall && shieldCount > 0) {
    shieldCount--;
    invincibleTimer = 65;
    updateActiveBuffsHud();
    jumpRings.push({
      x: dino.x + dino.width / 2,
      y: dino.y + dino.height / 2,
      radius: 18,
      alpha: 1,
      color: "#00f3ff"
    });
    return;
  }

  if (extraLifeCount > 0) {
    extraLifeCount--;
    invincibleTimer = 95;
    updateActiveBuffsHud();

    if (isPitfall) {
      dino.y = 80;
      dino.dy = -6;
      dino.jumpCount = 0;
    }

    jumpRings.push({
      x: dino.x + dino.width / 2,
      y: dino.y + dino.height / 2,
      radius: 24,
      alpha: 1,
      color: "#ff0055"
    });
    return;
  }

  triggerGameOver();
}

function update() {
  if (isGameOver) {
    ctx.fillStyle = "rgba(4, 6, 11, 0.82)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#ff0055";
    ctx.shadowColor = "#ff0055";
    ctx.shadowBlur = 24;
    ctx.font = "bold 40px Consolas, monospace";
    ctx.fillText("SYSTEM CRASHED", canvas.width / 2, canvas.height / 2 - 50);

    ctx.shadowBlur = 0;
    ctx.fillStyle = currentStage.themeColor;
    ctx.font = "bold 22px Consolas, monospace";
    ctx.fillText(`DISTANCE : ${formatDist(runDistance)}`, canvas.width / 2, canvas.height / 2 - 4);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "16px Consolas, monospace";
    ctx.fillText(`TOTAL DISTANCE : ${formatDist(saveData.totalDistance)}`, canvas.width / 2, canvas.height / 2 + 28);

    ctx.fillStyle = "#ffea00";
    ctx.font = "bold 18px Consolas, monospace";
    ctx.fillText(`COINS COLLECTED : +${runCoins}`, canvas.width / 2, canvas.height / 2 + 60);

    ctx.fillStyle = "#ffffff";
    ctx.font = "15px Consolas, monospace";
    ctx.fillText("TAP OR PRESS [SPACE] TO RETRY", canvas.width / 2, canvas.height / 2 + 102);
    ctx.restore();
    return;
  }

  frameCount++;
  if (invincibleTimer > 0) invincibleTimer--;

  drawParallaxBackground();

  const prevBottom = dino.y + dino.height;
  dino.dy += dino.gravity;
  dino.y += dino.dy;

  let isOnGround = false;

  for (let i = platforms.length - 1; i >= 0; i--) {
    const plat = platforms[i];
    plat.x -= currentSpeed;

    ctx.save();
    ctx.strokeStyle = currentStage.themeColor;
    ctx.fillStyle = `${currentStage.themeColor}14`;
    ctx.shadowColor = currentStage.themeColor;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2.5;

    ctx.fillRect(plat.x, plat.y, plat.width, canvas.height - plat.y);
    ctx.beginPath();
    ctx.moveTo(plat.x, canvas.height);
    ctx.lineTo(plat.x, plat.y);
    ctx.lineTo(plat.x + plat.width, plat.y);
    ctx.lineTo(plat.x + plat.width, canvas.height);
    ctx.stroke();
    ctx.restore();

    const withinX = dino.x + dino.width - 10 > plat.x && dino.x + 10 < plat.x + plat.width;
    const currentBottom = dino.y + dino.height;

    if (withinX) {
      if (dino.dy >= 0 && prevBottom <= plat.y + 12 && currentBottom >= plat.y) {
        dino.y = plat.y - dino.height;
        dino.dy = 0;
        dino.jumpCount = 0;
        isOnGround = true;
      } else if (currentBottom > plat.y + 14 && dino.x + dino.width - 8 <= plat.x + currentSpeed + 6) {
        handleFatalEvent(false);
      }
    }

    if (plat.x + plat.width < -100) {
      platforms.splice(i, 1);
    }
  }

  const lastPlat = platforms[platforms.length - 1];
  if (lastPlat && lastPlat.x + lastPlat.width < canvas.width + 450) {
    generateNextPlatform(lastPlat);
  }

  if (dino.y > canvas.height) {
    handleFatalEvent(true);
  }

  for (let i = coinsList.length - 1; i >= 0; i--) {
    let c = coinsList[i];
    c.x -= currentSpeed;

    if (!c.collected) {
      if (magnetActive) {
        const dx = (dino.x + dino.width / 2) - (c.x + c.size / 2);
        const dy = (dino.y + dino.height / 2) - (c.y + c.size / 2);
        const dist = Math.hypot(dx, dy);
        if (dist < 260) {
          c.x += (dx / dist) * 11;
          c.y += (dy / dist) * 11;
        }
      }

      const pulseWidth = Math.max(8, Math.abs(Math.cos(frameCount * 0.1 + c.x * 0.01)) * c.size);
      const offsetX = (c.size - pulseWidth) / 2;

      ctx.save();
      ctx.shadowColor = "#ffea00";
      ctx.shadowBlur = 12;
      ctx.drawImage(coinSprite, c.x + offsetX, c.y, pulseWidth, c.size);
      ctx.restore();

      if (
        dino.x < c.x + c.size &&
        dino.x + dino.width > c.x &&
        dino.y < c.y + c.size &&
        dino.y + dino.height > c.y
      ) {
        c.collected = true;
        runCoins++;
        saveData.coins++;
        runCoinsText.innerText = runCoins;
        jumpRings.push({
          x: c.x + c.size / 2,
          y: c.y + c.size / 2,
          radius: 4,
          alpha: 0.9,
          color: "#ffea00"
        });
      }
    }

    if (c.x + c.size < -50 || c.collected) {
      coinsList.splice(i, 1);
    }
  }

  for (let i = jumpRings.length - 1; i >= 0; i--) {
    let r = jumpRings[i];
    r.radius += 3.5;
    r.alpha -= 0.05;
    if (r.alpha <= 0) {
      jumpRings.splice(i, 1);
      continue;
    }
    ctx.save();
    ctx.strokeStyle = r.color || "#ffffff";
    ctx.globalAlpha = Math.max(0, r.alpha);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.radius * 1.5, r.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  if (invincibleTimer > 0 && Math.floor(frameCount / 3) % 2 === 0) {
    ctx.globalAlpha = 0.4;
  }
  ctx.shadowColor = dino.jumpCount >= 2 ? "#ffffff" : currentStage.themeColor;
  ctx.shadowBlur = 16;
  const animStep = Math.floor(frameCount / 5) % 2;
  let currentDinoImg = dinoSprites.step0;

  if (dino.isCrouching) {
    currentDinoImg = animStep === 0 ? dinoSprites.crouch0 : dinoSprites.crouch1;
  } else if (dino.jumpCount >= 2) {
    currentDinoImg = dinoSprites.airJump;
  } else if (isOnGround && animStep === 1) {
    currentDinoImg = dinoSprites.step1;
  }
  ctx.drawImage(currentDinoImg, dino.x, dino.y, dino.width, dino.height);

  if (shieldCount > 0) {
    ctx.strokeStyle = "#00f3ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(
      dino.x + dino.width / 2,
      dino.y + dino.height / 2,
      dino.width * 0.72,
      dino.height * 0.65,
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();
  }
  ctx.restore();

  for (let i = obstacles.length - 1; i >= 0; i--) {
    let obs = obstacles[i];
    obs.x -= currentSpeed;

    ctx.save();
    ctx.shadowColor = currentStage.obsColor;
    ctx.shadowBlur = 15;
    const img = obsSprites[obs.variant] || obsSprites.normal;
    ctx.drawImage(img, obs.x, obs.y, obs.width, obs.height);
    ctx.restore();

    const margin = 8;
    if (
      dino.x + margin < obs.x + obs.width - margin &&
      dino.x + dino.width - margin > obs.x + margin &&
      dino.y + margin < obs.y + obs.height &&
      dino.y + dino.height > obs.y + margin
    ) {
      handleFatalEvent(false);
    }

    if (obs.x + obs.width < -80) {
      obstacles.splice(i, 1);
    }
  }

  for (let i = flyers.length - 1; i >= 0; i--) {
    let fly = flyers[i];
    fly.x -= currentSpeed * 1.15;

    ctx.save();
    ctx.shadowColor = currentStage.obsColor;
    ctx.shadowBlur = 15;
    ctx.drawImage(flyerSprite, fly.x, fly.y, fly.width, fly.height);
    ctx.restore();

    const margin = 6;
    if (
      dino.x + margin < fly.x + fly.width - margin &&
      dino.x + dino.width - margin > fly.x + margin &&
      dino.y + margin < fly.y + fly.height - margin &&
      dino.y + dino.height - margin > fly.y + margin
    ) {
      handleFatalEvent(false);
    }

    if (fly.x + fly.width < -60) {
      flyers.splice(i, 1);
    }
  }

  const deltaDist = currentSpeed * 0.05;
  runDistance += deltaDist;
  saveData.totalDistance += deltaDist;
  scoreText.innerText = formatDist(runDistance);

  if (frameCount % 320 === 0) {
    currentSpeed += 0.25;
  }

  animFrameId = requestAnimationFrame(update);
}

function saveRunResults() {
  const stageId = currentStage.id;
  if (Math.floor(runDistance) > (saveData.bestDistances[stageId] || 0)) {
    saveData.bestDistances[stageId] = Math.floor(runDistance);
    bestScoreText.innerText = formatDist(saveData.bestDistances[stageId]);
  }
  writeSaveData();
}

function triggerGameOver() {
  isGameOver = true;
  saveRunResults();
}

renderWorldMap();