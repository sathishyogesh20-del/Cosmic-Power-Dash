# Cosmic Hero Dash

A browser-based, installable **Progressive Web App (PWA)** — a 3-lane endless-runner game with scripted **Boss Fights**, **4 themed worlds** (each with a timed-tap stunt micro-sequence), and **4 unlockable characters** with unique abilities.

All game logic (physics, lane switching, obstacle spawning, collision detection, scoring/combos, power-ups, hero abilities, stunt sequences, and boss state machines) is written in the **[Blood programming language](https://blood-lang.org)** and compiled to WebAssembly (`wasm32-unknown-unknown`). The browser layer is plain HTML5 Canvas + vanilla ES modules with **zero game rules**.

---

## Folder Structure

```text
cosmic-hero-dash/
├── blood-src/                 # Blood package compiled to WebAssembly
│   ├── package.blood          # Manifest (includes ffi.symbols for @export)
│   ├── shared_types.blood     # Constants, PRNG, difficulty formula, @repr(C) slots
│   ├── run_mode.blood         # 3-lane endless-runner state machine
│   ├── boss_mode.blood        # Separate scripted boss-encounter state machine
│   ├── exports.blood          # C/WASM @export ABI facade
│   └── tests/
│       ├── run_mode_test.blood
│       └── boss_mode_test.blood
├── web/
│   ├── index.html             # Responsive mobile-first shell + HUD + overlays
│   ├── manifest.json          # PWA manifest (standalone, portrait)
│   ├── service-worker.js      # Cache-first SW with offline fallback
│   ├── offline.html           # Offline fallback page
│   ├── icons/                 # 192x192.png, 512x512.png (placeholder icons)
│   ├── js/
│   │   ├── main.js            # Boot, 60fps loop, RUN/BOSS mode switch, localStorage
│   │   ├── wasm_bridge.js     # Thin loader/adapter around cosmic_hero_dash.wasm
│   │   ├── render.js          # Pseudo-3D Canvas renderer, worlds, hero skins, FX
│   │   ├── input.js           # Touch swipe/tap + keyboard controls
│   │   ├── audio.js           # Web Audio API procedural SFX + mute toggle
│   │   └── pwa.js             # Service worker registration + beforeinstallprompt
│   ├── wasm/
│   │   └── cosmic_hero_dash.wasm
│   └── assets/
│       ├── sprites/{astronaut,naruto,gojo,tanjiro}/sheet_placeholder.png
│       ├── sfx/
│       └── worlds/
└── README.md
```

---

## Architecture: Blood ↔ WASM ↔ JS Boundary

- **Blood (`blood-src/*.blood`)**: Owns 100% of game rules as **pure functions** (zero filesystem, zero network, zero hidden globals; randomness uses an explicit seeded `xorshift32` PRNG inside the state structs).
- **WASM ABI (`exports.blood`)**: Because Blood forbids mutable globals across calls, JS allocates `RunState` and `BossState` buffers once in WASM linear memory via `exports.blood_alloc(size, 16)` and passes their pointers into exported functions:
  - `run_state_size`, `run_init`, `run_step`, `run_send_input`, and `run_get_*`
  - `boss_state_size`, `boss_init`, `boss_step`, `boss_send_input`, and `boss_get_*`
- **JavaScript (`web/js/`)**: Only loads `.wasm`, switches which mode (`run` vs `boss`) receives `step(dt)` and `input(action)`, reads back snapshots, renders on HTML5 Canvas, triggers procedural SFX / screen shake / particles, and persists unlocks/best score in `localStorage`.

### Difficulty Curve & Level Threshold
- **Scroll speed formula** (defined in `blood-src/shared_types.blood`):
  `speed = min(MAX_SPEED, BASE_SPEED + distance * SPEED_SCALE)`
  with `BASE_SPEED = 22.0`, `SPEED_SCALE = 0.018`, `MAX_SPEED = 46.0` (multiplied by `1.45` during speed boost / Naruto dash).
- **RUN → BOSS level threshold**: Fixed distance **`LEVEL_DISTANCE_THRESHOLD = 1000.0`** meters per level (single tunable constant in `shared_types.blood`).

---

## Installing the Blood Toolchain

### Windows 10/11 (used to build this project)
Upstream marks native Windows support as experimental. Download the latest `blood-*-windows-x86_64.zip` from [github.com/anomalyco/blood/releases](https://github.com/anomalyco/blood/releases), extract to `%USERPROFILE%\.blood`, and add `%USERPROFILE%\.blood\bin` to your `PATH`.

For **WebAssembly linking (`wasm32`)**, install LLVM (`clang` and `wasm-ld`):
```powershell
winget install --id LLVM.LLVM
```
*(Or set `BLOOD_CC` and `BLOOD_WASM_LD` if installed elsewhere.)*

### macOS / Linux
```sh
curl -fsSL https://blood-lang.org/install.sh | sh
export PATH="$HOME/.blood/bin:$PATH"
```
On macOS, install `llvm` and `lld` via Homebrew (`brew install llvm lld`). On Ubuntu/Debian, install `clang` and `lld`.

---

## Testing & Building

```powershell
cd blood-src

# Typecheck & ownership check
blood check

# Run unit tests (use --engine vm if MSVC Build Tools aren't installed on Windows)
blood test --engine vm

# Compile to WebAssembly (browser cdylib with exported memory)
blood build --target wasm32-unknown-unknown --emit cdylib -o ..\web\wasm\cosmic_hero_dash.wasm
```

---

## Running Locally

Serve `web/` over HTTP (required for ES modules, WebAssembly streaming, and Service Workers):

```powershell
cd web
python -m http.server 8080
```
Open `http://localhost:8080`.

---

## Deploying

`web/` is a completely static folder (HTML + ES modules + `.wasm` + icons):
- **GitHub Pages:** Publish the contents of `web/` (or copy to `docs/` / a `gh-pages` branch).
- **Vercel:** Set the project Root Directory / Output Directory to `web` with no build command required.

---

## Controls

| Action | Desktop | Mobile |
| --- | --- | --- |
| Change lane | Left / Right arrows (or `A` / `D`) | Swipe Left / Right |
| Jump | Up arrow (or `W`) | Swipe Up |
| Slide / Fast-fall | Down arrow (or `S`) | Swipe Down |
| Hero Ability | `Space` | Ability button |
| Stunt / Boss Opening Strike | `Enter` / Jump / Click | Tap / Strike button |

---

## Characters & Worlds

1. **Astronaut** (default unlocked) — *Zero-G Glide* (ignores gap obstacles)
2. **Naruto Uzumaki** (clear Boss 1) — *Shadow Dash* (speed boost + afterimages)
3. **Satoru Gojo** (clear Boss 2) — *Infinity Shield* (absorbs next hit)
4. **Tanjiro Kamado** (clear Boss 3) — *Sun Burst* (2× coin/score burst)

Worlds: **Neon City** (*Crane Swing* stunt), **Ancient Temple** (*Pillar Leap*), **Desert Dunes** (*Canyon Grapple*), **Snowy Peak** (*Glacier Zipline*).

*Note:* The non-original character skins are fan-made placeholder tribute skins; the project owner accepts any associated IP/copyright risk and makes no commercial licensing claim. Placeholder sprite sheets are stored in `web/assets/sprites/*` for future art replacement.

---

## 3D Character `.glb` Models

Real binary glTF 2.0 `.glb` models are generated by `scripts/generate_glb_models.py` (pure Python stdlib, zero dependencies):
- `web/assets/sprites/astronaut/model.glb`
- `web/assets/sprites/naruto/model.glb`
- `web/assets/sprites/gojo/model.glb`
- `web/assets/sprites/tanjiro/model.glb`
- `web/assets/sprites/yuji/model.glb`

Regenerate them anytime with `python scripts/generate_glb_models.py`, or inspect all 5 in 3D via **`web/preview3d.html`** (uses Three.js `GLTFLoader` + `OrbitControls`).

## Pre-Alpha Blood Notes & Workarounds Hit

1. **File extension is `.blood`, not `.bl`**, with a `package.blood` manifest.
2. **Array indexing requires `u64`**, not `i32` (used `.to_u64()` when indexing fixed-size entity arrays).
3. **`@export` symbols must be allow-listed** in `package.blood` under `ffi: Ffi { symbols: ["run_*", "boss_*"] }`.
4. **No mutable globals across FFI calls** — game state lives in caller-owned `@repr(C)` buffers allocated via `blood_alloc`.
5. **Windows native test linking** requires MSVC Build Tools in addition to Clang; **`blood test --engine vm`** runs all unit tests without needing MSVC.
6. **WASM linking** requires `clang` + `wasm-ld` (installed via `LLVM.LLVM`).
