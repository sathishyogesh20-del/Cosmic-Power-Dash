// Thin WASM bridge to the compiled Blood module (cosmic_hero_dash.wasm).
// Contains ZERO game rules — only loads the module, allocates linear memory
// buffers via blood_alloc, calls exported functions, and reads back state.

export async function loadCosmicWasm(url = "./wasm/cosmic_hero_dash.wasm") {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch WASM (${res.status}): ${url}`);
  const bytes = await res.arrayBuffer();

  // Provide empty stub imports if any optional host symbols appear
  const imports = { env: {} };
  const { instance } = await WebAssembly.instantiate(bytes, imports);
  const e = instance.exports;

  if (typeof e.__wasm_call_ctors === "function") {
    e.__wasm_call_ctors();
  }

  const runSize = e.run_state_size();
  const bossSize = e.boss_state_size();
  const runPtr = e.blood_alloc(runSize, 16) >>> 0;
  const bossPtr = e.blood_alloc(bossSize, 16) >>> 0;

  if (!runPtr || !bossPtr) {
    throw new Error("blood_alloc failed for game state buffers");
  }

  const MAX_OBS = 10;
  const MAX_ITEMS = 18;
  const MAX_BHAZ = 10;

  return {
    raw: e,
    run: {
      init(hero, world, seed) {
        e.run_init(runPtr, hero, world, seed >>> 0);
      },
      step(dt) {
        e.run_step(runPtr, dt);
      },
      input(action) {
        e.run_send_input(runPtr, action);
      },
      snapshot() {
        const obstacles = [];
        for (let i = 0; i < MAX_OBS; i++) {
          const kind = e.run_get_obs_kind(runPtr, i);
          if (kind !== 0) {
            obstacles.push({
              kind,
              lane: e.run_get_obs_lane(runPtr, i),
              z: e.run_get_obs_z(runPtr, i),
            });
          }
        }
        const items = [];
        for (let i = 0; i < MAX_ITEMS; i++) {
          const kind = e.run_get_item_kind(runPtr, i);
          if (kind !== 0) {
            items.push({
              kind,
              lane: e.run_get_item_lane(runPtr, i),
              z: e.run_get_item_z(runPtr, i),
            });
          }
        }
        return {
          status: e.run_get_status(runPtr),
          hero: e.run_get_hero(runPtr),
          world: e.run_get_world(runPtr),
          lane: e.run_get_lane(runPtr),
          laneX: e.run_get_lane_x(runPtr),
          y: e.run_get_y(runPtr),
          jumping: e.run_get_jumping(runPtr) === 1,
          sliding: e.run_get_sliding(runPtr) === 1,
          distance: e.run_get_distance(runPtr),
          levelThreshold: e.run_get_level_threshold(runPtr),
          speed: e.run_get_speed(runPtr),
          score: e.run_get_score(runPtr),
          coins: e.run_get_coins(runPtr),
          gems: e.run_get_gems(runPtr),
          combo: e.run_get_combo(runPtr),
          multiplier: e.run_get_multiplier(runPtr),
          raccoons: e.run_get_raccoons(runPtr),
          raccoonMeter: e.run_get_raccoon_meter(runPtr),
          magnetTimer: e.run_get_magnet_timer(runPtr),
          speedTimer: e.run_get_speed_timer(runPtr),
          shield: e.run_get_shield(runPtr) === 1,
          invuln: e.run_get_invuln(runPtr),
          abilityTimer: e.run_get_ability_timer(runPtr),
          abilityCooldown: e.run_get_ability_cooldown(runPtr),
          stuntActive: e.run_get_stunt_active(runPtr) === 1,
          stuntTapsDone: e.run_get_stunt_taps_done(runPtr),
          stuntTapsNeeded: e.run_get_stunt_taps_needed(runPtr),
          stuntWindowPos: e.run_get_stunt_window_pos(runPtr),
          stuntFeedback: e.run_get_stunt_feedback(runPtr),
          events: e.run_get_events(runPtr),
          obstacles,
          items,
        };
      },
    },
    boss: {
      init(bossId, hero, seed) {
        e.boss_init(bossPtr, bossId, hero, seed >>> 0);
      },
      step(dt) {
        e.boss_step(bossPtr, dt);
      },
      input(action) {
        e.boss_send_input(bossPtr, action);
      },
      snapshot() {
        const hazards = [];
        for (let i = 0; i < MAX_BHAZ; i++) {
          const kind = e.boss_get_hazard_kind(bossPtr, i);
          if (kind !== 0) {
            hazards.push({
              kind,
              lane: e.boss_get_hazard_lane(bossPtr, i),
              z: e.boss_get_hazard_z(bossPtr, i),
            });
          }
        }
        return {
          status: e.boss_get_status(bossPtr),
          bossId: e.boss_get_boss_id(bossPtr),
          bossHp: e.boss_get_hp(bossPtr),
          bossMaxHp: e.boss_get_max_hp(bossPtr),
          phase: e.boss_get_phase(bossPtr),
          bossLane: e.boss_get_boss_lane(bossPtr),
          playerHp: e.boss_get_player_hp(bossPtr),
          playerMaxHp: e.boss_get_player_max_hp(bossPtr),
          lane: e.boss_get_lane(bossPtr),
          laneX: e.boss_get_lane_x(bossPtr),
          y: e.boss_get_y(bossPtr),
          jumping: e.boss_get_jumping(bossPtr) === 1,
          sliding: e.boss_get_sliding(bossPtr) === 1,
          shield: e.boss_get_shield(bossPtr) === 1,
          invuln: e.boss_get_invuln(bossPtr),
          abilityTimer: e.boss_get_ability_timer(bossPtr),
          abilityCooldown: e.boss_get_ability_cooldown(bossPtr),
          openingActive: e.boss_get_opening_active(bossPtr) === 1,
          openingLane: e.boss_get_opening_lane(bossPtr),
          openingTimer: e.boss_get_opening_timer(bossPtr),
          tokens: e.boss_get_tokens(bossPtr),
          events: e.boss_get_events(bossPtr),
          hazards,
        };
      },
    },
  };
}
