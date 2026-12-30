// Cosmic Hero Dash — main ES module (game loop, mode switcher, persistence, UI wiring).
// ZERO game rules live here: every movement, collision, scoring, ability, stunt,
// and boss-timeline decision executes inside the compiled Blood/WASM module.
//
// NOTE on characters (fan-made tribute skins):
// Astronaut is original; Naruto Uzumaki, Satoru Gojo, and Tanjiro Kamado are
// fan-made tribute skins using real character names/likenesses. The project owner
// is aware of and accepts the associated IP/copyright risk; this is not a claim
// of any license to use these names commercially.

import { loadCosmicWasm } from "./wasm_bridge.js";
import { Renderer3D, WORLDS, HERO_PALETTES } from "./render3d.js?v=13";
import { attachInput, INPUT } from "./input.js";
import { SoundEngine } from "./audio.js";
import { initPWA } from "./pwa.js";

const SAVE_KEY = "chd_save_v1";

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore corrupted save
  }
  return {
    bestScore: 0,
    totalRuns: 0,
    totalCoins: 0,
    gems: 0,
    bossTokens: 0,
    clearedBosses: [],
    selectedHero: 0,
    selectedWorld: 0,
  };
}

function writeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // ignore quota error
  }
}

function isHeroUnlocked(save, heroId) {
  if (heroId === 0) return true;
  return save.clearedBosses.includes(heroId - 1);
}

const el = (id) => document.getElementById(id);

async function boot() {
  const canvas = el("game-canvas");
  const renderer = new Renderer3D(canvas);
  const sound = new SoundEngine();
  initPWA(el("install-btn"));

  let save = loadSave();
  let wasm = null;
  let screen = "loading"; // loading | menu | playing | paused | gameover | boss_win | boss_lose | chars
  let mode = "run"; // run | boss
  let lastTime = performance.now();
  let timeSec = 0;
  let stuntActiveNow = false;
  let openingActiveNow = false;
  // Cache HUD strings so DOM is only touched when a value actually changes (zero reflow lag!)
  const hudCache = { score: -1, dist: -1, coins: -1, mult: -1, spd: -1, raccoons: -1, racMeter: -1, bossHp: -1, playerHp: -1, ability: "", stunt: "", powerups: "" };
  let toastTimer = null;
  function showToast(text, color = "#fde047") {
    const t = el("toast");
    if (!t) return;
    t.textContent = text;
    t.style.color = color;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 700);
  }
  function vibrate(ms) {
    if (navigator.vibrate) {
      try { navigator.vibrate(ms); } catch {}
    }
  }

  window.addEventListener("resize", () => renderer.resize());

  const updateSoundBtn = () => {
    const btn = el("sound-btn");
    if (btn) btn.textContent = sound.muted ? "🔇" : "🔊";
  };
  updateSoundBtn();
  el("sound-btn")?.addEventListener("click", () => {
    sound.toggleMute();
    updateSoundBtn();
  });

  // Dynamic camera angle switcher (button + 'C' key)
  const cycleCam = () => {
    const name = renderer.cycleCamera();
    const cb = el("cam-btn");
    if (cb) cb.textContent = `📷 ${name}`;
  };
  el("cam-btn")?.addEventListener("click", cycleCam);
  window.addEventListener("keydown", (e) => {
    if (e.code === "KeyC" && !e.repeat) cycleCam();
  });

  function showOverlay(name) {
    const ids = [
      "menu-overlay",
      "chars-overlay",
      "ach-overlay",
      "pause-overlay",
      "gameover-overlay",
      "boss-win-overlay",
      "boss-lose-overlay",
      "loading-overlay",
    ];
    for (const id of ids) el(id)?.classList.add("hidden");
    if (name) el(`${name}-overlay`)?.classList.remove("hidden");

    const hud = el("hud");
    const controls = el("touch-controls");
    if (screen === "playing") {
      hud?.classList.remove("hidden");
      controls?.classList.remove("hidden");
    } else {
      hud?.classList.add("hidden");
      controls?.classList.add("hidden");
      el("stunt-banner")?.classList.add("hidden");
      el("opening-banner")?.classList.add("hidden");
    }
  }

  function renderWorldSelector() {
    const box = el("world-select");
    if (!box) return;
    box.innerHTML = "";
    WORLDS.forEach((w) => {
      const unlocked = w.id === 0 || save.clearedBosses.includes(w.id - 1);
      const b = document.createElement("button");
      b.className = "chip" + (save.selectedWorld === w.id ? " active" : "");
      b.disabled = !unlocked;
      b.textContent = unlocked ? w.name : `🔒 ${w.name}`;
      b.addEventListener("click", () => {
        save.selectedWorld = w.id;
        writeSave(save);
        renderWorldSelector();
      });
      box.appendChild(b);
    });
  }

  function renderCharSelect() {
    const grid = el("char-grid");
    if (!grid) return;
    grid.innerHTML = "";
    HERO_PALETTES.forEach((h, idx) => {
      const unlocked = isHeroUnlocked(save, idx);
      const card = document.createElement("button");
      card.className = "char-card" + (save.selectedHero === idx ? " active" : "");
      card.disabled = !unlocked;
      card.innerHTML = `
        <div class="swatch" style="background:${h.body}; border-color:${h.accent}"></div>
        <strong>${unlocked ? h.name : "Locked"}</strong>
        <span>${unlocked ? h.ability : `Clear Boss ${idx}`}</span>
      `;
      card.addEventListener("click", () => {
        if (!unlocked) return;
        save.selectedHero = idx;
        writeSave(save);
        renderer.setHero(idx);
        renderCharSelect();
      });
      grid.appendChild(card);
    });
  }

  function updateMenuMeta() {
    if (el("meta-best")) el("meta-best").textContent = save.bestScore;
    if (el("meta-gems")) el("meta-gems").textContent = save.gems;
    if (el("meta-tokens")) el("meta-tokens").textContent = save.bossTokens;
    renderWorldSelector();
    renderCharSelect();
  }

  function startRun() {
    sound.unlock();
    mode = "run";
    screen = "playing";
    stuntActiveNow = false;
    openingActiveNow = false;
    bonusLaserScore = 0;
    bonusLaserRaccoons = 0;
    lastLane = 1;
    const seed = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
    wasm.run.init(save.selectedHero, save.selectedWorld, seed);
    showOverlay(null);
  }

  function startBoss(bossId) {
    sound.unlock();
    mode = "boss";
    screen = "playing";
    stuntActiveNow = false;
    openingActiveNow = false;
    hudCache.bossHp = -1;
    hudCache.playerHp = -1;
    const seed = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
    wasm.boss.init(bossId, save.selectedHero, seed);
    showOverlay(null);
  }

  let lastLane = 1;
  let bonusLaserScore = 0;
  let bonusLaserRaccoons = 0;
  function handleAction(action) {
    if (screen !== "playing" || !wasm) return;
    sound.unlock();
    if (action === INPUT.JUMP || action === INPUT.SLIDE) {
      renderer.fireLaserSlash(lastLane, action === INPUT.SLIDE ? "slide" : "jump", save.selectedHero);
      sound.ability();
    }
    if (mode === "run") {
      wasm.run.input(action);
    } else {
      wasm.boss.input(action);
    }
  }

  attachInput(
    canvas,
    handleAction,
    () => ({ stunt: stuntActiveNow, opening: openingActiveNow }),
    (meta) => {
      if (meta === "pause") {
        if (screen === "playing") {
          screen = "paused";
          showOverlay("pause");
        } else if (screen === "paused") {
          screen = "playing";
          lastTime = performance.now();
          showOverlay(null);
        }
      } else if (meta === "restart") {
        if (screen === "gameover") startRun();
        else if (screen === "boss_lose") startBoss(save.selectedWorld);
      }
    }
  );
  el("ability-btn")?.addEventListener("click", () => handleAction(INPUT.ABILITY));
  el("tap-btn")?.addEventListener("click", () => handleAction(INPUT.TAP));
  el("btn-left")?.addEventListener("pointerdown", (e) => { e.preventDefault(); handleAction(INPUT.LEFT); });
  el("btn-right")?.addEventListener("pointerdown", (e) => { e.preventDefault(); handleAction(INPUT.RIGHT); });
  el("btn-jump")?.addEventListener("pointerdown", (e) => { e.preventDefault(); handleAction(INPUT.JUMP); });
  el("btn-slide")?.addEventListener("pointerdown", (e) => { e.preventDefault(); handleAction(INPUT.SLIDE); });
  el("pause-btn")?.addEventListener("click", () => {
    if (screen === "playing") {
      screen = "paused";
      showOverlay("pause");
    }
  });
  el("resume-btn")?.addEventListener("click", () => {
    if (screen === "paused") {
      screen = "playing";
      lastTime = performance.now();
      showOverlay(null);
    }
  });
  el("quit-btn")?.addEventListener("click", () => {
    screen = "menu";
    updateMenuMeta();
    showOverlay("menu");
  });

  function renderAchievements() {
    const box = el("ach-list");
    if (!box) return;
    const totalRuns = save.totalRuns || 0;
    const totalCoins = save.totalCoins || 0;
    const goals = [
      { ok: totalRuns >= 1, label: "First Dash", desc: "Complete 1 run" },
      { ok: totalCoins >= 100, label: "Coin Hunter", desc: `Collect 100 coins (${totalCoins}/100)` },
      { ok: save.bestScore >= 5000, label: "High Flyer", desc: `Reach 5,000 score (${save.bestScore}/5000)` },
      { ok: save.gems >= 5, label: "Gem Finder", desc: `Collect 5 gems (${save.gems}/5)` },
      { ok: save.clearedBosses.length >= 1, label: "Boss Slayer", desc: "Defeat any world boss" },
      { ok: save.clearedBosses.length >= 3, label: "Hero Squad", desc: "Unlock all 4 heroes" },
    ];
    box.innerHTML = goals
      .map((g) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid rgba(148,163,184,0.16)">
        <span>${g.ok ? "✅" : "⬜"} <strong>${g.label}</strong></span>
        <span style="font-size:11px;color:#94a3b8">${g.desc}</span>
      </div>`)
      .join("");
  }

  el("play-btn")?.addEventListener("click", startRun);
  el("boss-practice-btn")?.addEventListener("click", () => startBoss(save.selectedWorld));
  el("ach-btn")?.addEventListener("click", () => {
    screen = "ach";
    renderAchievements();
    showOverlay("ach");
  });
  el("ach-back-btn")?.addEventListener("click", () => {
    screen = "menu";
    updateMenuMeta();
    showOverlay("menu");
  });
  el("chars-btn")?.addEventListener("click", () => {
    screen = "chars";
    renderCharSelect();
    showOverlay("chars");
  });
  el("chars-back-btn")?.addEventListener("click", () => {
    screen = "menu";
    updateMenuMeta();
    showOverlay("menu");
  });
  el("play-again-btn")?.addEventListener("click", startRun);
  el("go-chars-btn")?.addEventListener("click", () => {
    screen = "chars";
    renderCharSelect();
    showOverlay("chars");
  });
  el("retry-boss-btn")?.addEventListener("click", () => startBoss(save.selectedWorld));
  el("boss-win-next-btn")?.addEventListener("click", () => {
    save.selectedWorld = Math.min(WORLDS.length - 1, save.selectedWorld + 1);
    writeSave(save);
    startRun();
  });
  el("boss-win-menu-btn")?.addEventListener("click", () => {
    screen = "menu";
    updateMenuMeta();
    showOverlay("menu");
  });

  try {
    wasm = await loadCosmicWasm("./wasm/cosmic_hero_dash.wasm?v=12");
  } catch (err) {
    const msg = el("loading-msg");
    if (msg) msg.textContent = `Could not load cosmic_hero_dash.wasm: ${err.message}`;
    return;
  }

  screen = "menu";
  updateMenuMeta();
  showOverlay("menu");

  function frame(now) {
    requestAnimationFrame(frame);
    try {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    timeSec += dt;

    if (screen === "playing" && wasm) {
      if (mode === "run") {
        wasm.run.step(dt);
        const s = wasm.run.snapshot();
        stuntActiveNow = s.stuntActive;
        openingActiveNow = false;
        lastLane = s.lane;
        renderer.renderRun(s, dt, timeSec, () => {
          bonusLaserScore += 50 * s.multiplier;
          bonusLaserRaccoons += 1;
          sound.bossHit();
          showToast("⚡ LASER SLASH! +50", "#38bdf8");
          vibrate(22);
        });

        // Feedback from Blood event flags
        if (s.events & 1) {
          sound.coin();
          renderer.spawnParticles((s.lane - 1) * 2.6, s.y + 1.0, 0, 0xfbbf24, 6);
        }
        if (s.events & 2) {
          sound.gem();
          showToast("💎 GEM!", "#22d3ee");
          renderer.spawnParticles((s.lane - 1) * 2.6, s.y + 1.0, 0, 0x22d3ee, 10);
        }
        if (s.events & 4) {
          sound.powerup();
          showToast("⚡ POWER-UP!", "#86efac");
          vibrate(25);
        }
        if (s.events & 8) {
          sound.hit();
          renderer.addShake(14);
          vibrate([60, 40, 80]);
        }
        if (s.events & 16) {
          sound.shieldBreak();
          showToast("🛡 SHIELD SAVED YOU!", "#7dd3fc");
          renderer.addShake(9);
          vibrate(45);
        }
        if (s.events & 32) sound.jump();
        if (s.events & 64) {
          sound.ability();
          showToast(`⚡ ${HERO_PALETTES[s.hero].ability}!`, "#c084fc");
          vibrate(30);
        }
        if (s.events & 128) {
          sound.stuntOk();
          showToast("🔥 GREAT!", "#fde047");
          vibrate(20);
        }
        if (s.events & 256) {
          sound.bossHit();
          showToast("🦝 SMASH! +50", "#fdba74");
          renderer.addShake(7);
          renderer.spawnParticles((s.lane - 1) * 2.6, s.y + 1.0, 0, 0x94a3b8, 12);
          vibrate(30);
        }
        if (s.events & 512) {
          sound.win();
          showToast("🔥 RACCOON FEVER! +300", "#fde047");
          vibrate([30, 20, 45]);
        }

        // Speed boost vignette effect
        const speedOn = s.speedTimer > 0 || (s.hero === 1 && s.abilityTimer > 0);
        el("speed-fx")?.classList.toggle("on", speedOn);

        // Active power-up badges (cached!)
        const puParts = [];
        if (s.magnetTimer > 0) puParts.push(`<span class="pu-pill mag">🧲 ${s.magnetTimer.toFixed(0)}s</span>`);
        if (s.speedTimer > 0) puParts.push(`<span class="pu-pill spd">⚡ ${s.speedTimer.toFixed(0)}s</span>`);
        if (s.shield) puParts.push(`<span class="pu-pill shd">🛡 READY</span>`);
        const puHtml = puParts.join("");
        if (hudCache.powerups !== puHtml) {
          hudCache.powerups = puHtml;
          const pb = el("powerup-bar");
          if (pb) pb.innerHTML = puHtml;
        }

        // Update HUD only when values change (eliminates layout thrash!)
        const dispScore = s.score + bonusLaserScore;
        if (hudCache.score !== dispScore) { hudCache.score = dispScore; el("hud-score").textContent = dispScore; }
        const distInt = Math.floor(s.distance);
        if (hudCache.dist !== distInt) {
          hudCache.dist = distInt;
          el("hud-dist").textContent = `${distInt}m / ${Math.floor(s.levelThreshold)}m`;
          const pf = el("level-progress-fill");
          if (pf) pf.style.width = `${Math.min(100, (s.distance / s.levelThreshold) * 100)}%`;
        }
        if (hudCache.coins !== s.coins) { hudCache.coins = s.coins; el("hud-coins").textContent = s.coins; }
        if (hudCache.mult !== s.multiplier) { hudCache.mult = s.multiplier; el("hud-mult").textContent = `${s.multiplier}x`; }
        const spdInt = Math.round(s.speed * 2.2);
        if (hudCache.spd !== spdInt) { hudCache.spd = spdInt; el("hud-spd").textContent = spdInt; }
        const dispRaccoons = s.raccoons + bonusLaserRaccoons;
        if (hudCache.raccoons !== dispRaccoons) {
          hudCache.raccoons = dispRaccoons;
          const rEl = el("hud-raccoons");
          if (rEl) rEl.textContent = dispRaccoons;
        }
        const dispMeter = (s.raccoonMeter + bonusLaserRaccoons) % 10;
        if (hudCache.racMeter !== dispMeter) {
          hudCache.racMeter = dispMeter;
          const rm = el("raccoon-meter-fill");
          if (rm) rm.style.width = `${Math.min(100, (dispMeter / 10) * 100)}%`;
        }

        // Stunt overlay banner
        const sb = el("stunt-banner");
        if (s.stuntActive) {
          sb?.classList.remove("hidden");
          const stKey = `${s.world}-${s.stuntTapsDone}`;
          if (hudCache.stunt !== stKey) {
            hudCache.stunt = stKey;
            const w = WORLDS[s.world] || WORLDS[0];
            el("stunt-title").textContent = `${w.stuntLabel}! TAP (${s.stuntTapsDone}/${s.stuntTapsNeeded})`;
          }
          el("stunt-needle").style.left = `${s.stuntWindowPos * 100}%`;
        } else {
          sb?.classList.add("hidden");
        }
        el("opening-banner")?.classList.add("hidden");

        const ab = el("ability-btn");
        if (ab) {
          const ready = s.abilityCooldown <= 0 && s.abilityTimer <= 0;
          const abText = s.abilityTimer > 0
            ? `ACTIVE ${s.abilityTimer.toFixed(1)}s`
            : ready
              ? `⚡ ${HERO_PALETTES[s.hero].ability}`
              : `${Math.ceil(s.abilityCooldown)}s`;
          if (hudCache.ability !== abText) {
            hudCache.ability = abText;
            ab.textContent = abText;
            ab.classList.toggle("ready", ready);
          }
        }

        el("boss-hud")?.classList.add("hidden");

        if (s.status === 1) {
          save.gems += s.gems;
          save.totalRuns = (save.totalRuns || 0) + 1;
          save.totalCoins = (save.totalCoins || 0) + s.coins;
          if (s.score > save.bestScore) save.bestScore = s.score;
          writeSave(save);
          el("go-dist").textContent = `${Math.floor(s.distance)}m`;
          el("go-coins").textContent = s.coins;
          el("go-best").textContent = save.bestScore;
          screen = "gameover";
          showOverlay("gameover");
        } else if (s.status === 2) {
          save.gems += s.gems;
          save.totalRuns = (save.totalRuns || 0) + 1;
          save.totalCoins = (save.totalCoins || 0) + s.coins;
          if (s.score > save.bestScore) save.bestScore = s.score;
          writeSave(save);
          startBoss(save.selectedWorld);
        }
      } else {
        wasm.boss.step(dt);
        const b = wasm.boss.snapshot();
        stuntActiveNow = false;
        openingActiveNow = b.openingActive;
        renderer.renderBoss(b, save.selectedHero, dt, timeSec);

        if (b.events & 1) {
          sound.bossHit();
          showToast("💥 BOSS HIT!", "#fde047");
          vibrate(40);
          renderer.addShake(12);
          renderer.spawnParticles((b.bossLane - 1) * 2.6, 2.2, -32, 0xfde047, 14);
        }
        if (b.events & 2) {
          sound.hit();
          renderer.addShake(14);
        }
        if (b.events & 4) {
          sound.shieldBreak();
          renderer.addShake(9);
        }
        if (b.events & 16) sound.jump();
        if (b.events & 32) sound.ability();

        el("stunt-banner")?.classList.add("hidden");
        const ob = el("opening-banner");
        if (b.openingActive) ob?.classList.remove("hidden");
        else ob?.classList.add("hidden");

        el("boss-hud")?.classList.remove("hidden");
        const w = WORLDS[b.bossId] || WORLDS[0];
        if (hudCache.bossHp !== b.bossHp) {
          hudCache.bossHp = b.bossHp;
          el("boss-name").textContent = w.bossName;
          el("boss-hp-fill").style.width = `${(b.bossHp / b.bossMaxHp) * 100}%`;
        }
        if (hudCache.playerHp !== b.playerHp) {
          hudCache.playerHp = b.playerHp;
          el("boss-player-hp").textContent = "❤".repeat(b.playerHp) + "♡".repeat(Math.max(0, b.playerMaxHp - b.playerHp));
        }

        if (b.status === 1) {
          sound.win();
          if (!save.clearedBosses.includes(b.bossId)) save.clearedBosses.push(b.bossId);
          save.bossTokens += b.tokens;
          writeSave(save);
          const unlockedHero = HERO_PALETTES[b.bossId + 1];
          el("boss-win-msg").textContent = unlockedHero
            ? `Earned ${b.tokens} Boss Token(s)! Unlocked ${unlockedHero.name} & next world!`
            : `Earned ${b.tokens} Boss Token(s)! All heroes unlocked!`;
          screen = "boss_win";
          showOverlay("boss-win");
        } else if (b.status === 2) {
          screen = "boss_lose";
          showOverlay("boss-lose");
        }
      }
    } else {
      renderer.renderMenu(save.selectedWorld, save.selectedHero, dt, timeSec);
    }
    } catch (err) {
      console.error("Frame error:", err);
      showToast(`ERR: ${err.message}`, "#f87171");
    }
  }

  requestAnimationFrame(frame);
}

boot();
