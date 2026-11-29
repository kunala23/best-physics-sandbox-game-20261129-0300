// Tumbang! — configuration for the physics sandbox.
// One place for every tunable number: world size, engine steps, level
// budgets and the palette. Nothing here is read from the network.
export const WORLD = {
  width: 1280,
  height: 800,
  groundY: 740,
  gravity: 0.55,
  airDrag: 0.995,
  substeps: 3,
  constraintPasses: 6,
  maxStrain: 0.22,
};

export const PALETTE = {
  skyTop: '#1d2b4a',
  skyBottom: '#0e1626',
  ground: '#3a2f28',
  groundTop: '#5a4636',
  wood: '#b07a3e',
  woodDark: '#7d5527',
  plank: '#c98f4e',
  steel: '#8fa3b8',
  gold: '#f2c230',
  rope: '#d8c9a3',
  ball: '#e4572e',
  wheel: '#2e3440',
  bomb: '#22242c',
  bombFuse: '#ff9d2e',
  crate: '#a4713b',
  text: '#f4ead8',
  dim: '#9aa7bd',
  accent: '#ffd166',
};

export const LEVELS = [
  {
    id: 'tower',
    name: 'Menara Runtuh',
    goal: 'Jatuhkan kedua balok emas dari alasnya!',
    hint: 'Tembak bola (klik) atau ledakkan bom (tombol 8). Sisa: 3 bom, 5 bola.',
    bombs: 3,
    balls: 5,
    budget: 0,
  },
  {
    id: 'bridge',
    name: 'Jembatan',
    goal: 'Bangun jembatan, lalu kirim gerobak ke seberang.',
    hint: 'Pasang papan & tali (tombol 1-4), lalu tekan Kirim Gerobak.',
    bombs: 0,
    balls: 0,
    budget: 26,
  },
  {
    id: 'free',
    name: 'Bebas',
    goal: 'Bermain bebas — bangun apa saja, lalu robohkan!',
    hint: 'Semua alat terbuka. Seret balok, lempar bola, ledakkan bom.',
    bombs: 5,
    balls: 10,
    budget: 99,
  },
];

export const TOOL_NAMES = {
  1: 'Balok kayu',
  2: 'Papan',
  3: 'Kotak',
  4: 'Tali',
  5: 'Bola',
  6: 'Roda motor',
  7: 'Bola besi',
  8: 'Bom',
  9: 'Hapus',
};
