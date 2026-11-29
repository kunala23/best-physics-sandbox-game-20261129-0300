# Tumbang! Physics Sandbox

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/kunala23/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/kunala23/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

**Tumbang!** is an original 2D physics sandbox game built for the
[make.fun "Make the best physics sandbox game" bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).
Build with beams, planks, boxes, ropes, wheels and bombs — then knock it
all down. It runs in a desktop browser from static files, with no network
request: open `game/index.html` (or `node serve.ts` and visit
http://localhost:8080).

## How to play

- **Tools (keys 1–9):** Balok, Papan, Kotak, Tali, Bola, Roda, Besi, Bom, Hapus.
  Click to shoot a ball or drop a bomb; drag to place a beam, plank, box,
  rope, wheel or iron ball. Drag any loose part to grab and throw it.
- **U** undoes the last placement, **Space** pauses, **R** restarts the
  level, **M** mutes, **Shift+1/2/3** switches level.
- **Level 1 — Menara Runtuh:** knock both gold blocks off the tower
  pedestal with 3 bombs and 5 balls.
- **Level 2 — Jembatan:** build a bridge across the chasm within a
  26-part budget, then press **Kirim Gerobak** and drive the cart across.
- **Level 3 — Bebas:** free play — a crate house, a rope swing, balls,
  bombs and everything unlocked.

## Under the hood

A hand-written Verlet particle engine (`game/src/physics.js`): particles
plus distance constraints, segment and circle collision, constraint
breaking by strain (over-stressed beams glow orange before they snap),
and radial bomb blasts as velocity kicks. Boxes are four corner particles
with edge links and diagonals so they stack and rest. Sound is
synthesised WebAudio (thud, snap, boom, win) — no audio files.

## Layout

- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `game/` — the playable game as static files (`index.html`, `style.css`,
  `src/`).
- `screenshots/` — four real renders of the game's own code.
- `vendor/makefun-game.ts` — the kit's library, unchanged.
- `shots.json` — the `?shot=` scenes behind the screenshots.

## License

MIT — see [LICENSE](LICENSE).
