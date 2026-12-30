// Real-time 3D WebGL Renderer (Three.js) for Cosmic Hero Dash.
// - ZERO game rules live here: purely visualizes snapshots from Blood/WASM.
// - Loads the actual .glb 3D hero models from ./assets/sprites/<hero>/model.glb
// - Object pooling for obstacles, items, particles, and world props => silky 60fps, zero GC lag!
// - Snappy lane response: moves toward target lane immediately on input.

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export const WORLDS = [
  {
    id: 0,
    name: "Neon City",
    stuntLabel: "CRANE SWING",
    sky: 0x1a56db,
    skyTop: 0x0f172a,
    skyMid: 0x3b82f6,
    skyBot: 0xf472b6,
    fog: 0x60a5fa,
    cloud: 0xfdf2f8,
    ground: 0x1e293b,
    road: 0x263354,
    edge: 0x38bdf8,
    low: 0xf97316,
    high: 0xef4444,
    gap: 0x070a14,
    move: 0xa855f7,
    bossName: "MECHA OVERLORD",
    bossColor: 0xf43f5e,
    propColor: 0x334155,
    propAccent: 0x38bdf8,
  },
  {
    id: 1,
    name: "Ancient Temple",
    stuntLabel: "PILLAR LEAP",
    sky: 0x38bdf8,
    skyTop: 0x0284c7,
    skyMid: 0x38bdf8,
    skyBot: 0xfef08a,
    fog: 0x7dd3fc,
    cloud: 0xffffff,
    ground: 0x166534,
    road: 0xa16207,
    edge: 0xfde047,
    low: 0xea580c,
    high: 0xdc2626,
    gap: 0x0c140c,
    move: 0x14b8a6,
    bossName: "STONE GUARDIAN",
    bossColor: 0xeab308,
    propColor: 0x78716c,
    propAccent: 0xfbbf24,
  },
  {
    id: 2,
    name: "Desert Dunes",
    stuntLabel: "CANYON GRAPPLE",
    sky: 0xfb923c,
    skyTop: 0x7c2d12,
    skyMid: 0xf97316,
    skyBot: 0xfef08a,
    fog: 0xfdba74,
    cloud: 0xffedd5,
    ground: 0xd97706,
    road: 0xb45309,
    edge: 0xfef08a,
    low: 0x9a3412,
    high: 0xdc2626,
    gap: 0x241103,
    move: 0xec4899,
    bossName: "DUNE SCORPION",
    bossColor: 0xf97316,
    propColor: 0xea580c,
    propAccent: 0xfde68a,
  },
  {
    id: 3,
    name: "Snowy Peak",
    stuntLabel: "GLACIER ZIPLINE",
    sky: 0x38bdf8,
    skyTop: 0x0c4a6e,
    skyMid: 0x38bdf8,
    skyBot: 0xe0f2fe,
    fog: 0xbae6fd,
    cloud: 0xffffff,
    ground: 0xe0f2fe,
    road: 0xf8fafc,
    edge: 0x0284c7,
    low: 0x0284c7,
    high: 0x4f46e5,
    gap: 0x082f49,
    move: 0xec4899,
    bossName: "FROST TITAN",
    bossColor: 0x06b6d4,
    propColor: 0xcbd5e1,
    propAccent: 0x7dd3fc,
  },
];

export const CAMERA_PRESETS = [
  { name: "Auto", mode: "auto", y: 4.5, z: 8.4, lookY: 1.35, lookZ: -16, fov: 56 },
  { name: "Chase", mode: "chase", y: 4.4, z: 8.2, lookY: 1.4, lookZ: -16, fov: 56 },
  { name: "Close", mode: "close", y: 2.9, z: 5.8, lookY: 1.6, lookZ: -18, fov: 64 },
  { name: "Wide", mode: "wide", y: 7.4, z: 12.2, lookY: 0.9, lookZ: -18, fov: 52 },
  { name: "Tilt", mode: "tilt", y: 4.8, z: 8.8, lookY: 1.3, lookZ: -16, fov: 58 },
];

export const HERO_PALETTES = [
  { id: 0, slug: "astronaut", name: "Astronaut", body: "#e2e8f0", accent: "#38bdf8", ability: "Zero-G Glide" },
  { id: 1, slug: "naruto", name: "Naruto", body: "#f97316", accent: "#1e293b", ability: "Shadow Dash" },
  { id: 2, slug: "gojo", name: "Gojo", body: "#1e293b", accent: "#6366f1", ability: "Infinity Shield" },
  { id: 3, slug: "tanjiro", name: "Tanjiro", body: "#10b981", accent: "#111827", ability: "Sun Burst 2x" },
];

const LANE_SPACING = 2.6;
const MAX_OBS = 10;
const MAX_ITEMS = 18;
const MAX_PROPS = 16;
const MAX_PARTICLES = 48;
const MAX_SLASHES = 4;

export class Renderer3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(WORLDS[0].sky);
    this.scene.fog = new THREE.FogExp2(WORLDS[0].fog, 0.0115);

    this.camera = new THREE.PerspectiveCamera(56, 1, 0.1, 160);
    this.camera.position.set(0, 4.6, 8.6);
    this.camera.lookAt(0, 1.4, -14);

    // Bright, colorful 3-point lighting (no expensive shadow maps => buttery 60fps)
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x334155, 1.9);
    this.scene.add(this.hemi);

    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.6);
    this.dirLight.position.set(8, 16, 10);
    this.scene.add(this.dirLight);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 1.0);
    this.rimLight.position.set(-8, 6, -12);
    this.scene.add(this.rimLight);

    this.currentWorldId = -1;
    this.shake = 0;
    this.visualLaneX = 0;
    this.scrollZ = 0;
    this.camPresetIdx = 0; // 0 = Auto (dynamic Talking Tom Hero Dash style!)
    this.curCamY = 4.5;
    this.curCamZ = 8.4;
    this.curLookY = 1.35;
    this.curLookZ = -16;
    this.curFov = 56;
    this.curRoll = 0;

    // Colorful gradient sky backdrop & drifting 3D fluffy clouds
    this._buildSkyAndClouds();
    // Build reusable 3D track
    this._buildTrack();
    // Build reusable hero container + load GLB models lazily with caching
    this.heroGroup = new THREE.Group();
    this.scene.add(this.heroGroup);
    this.loader = new GLTFLoader();
    this.heroModels = new Map();
    this.activeHeroId = -1;
    this.activeHeroModel = null;
    this._buildFallbackHero();

    // Shield bubble & ability aura
    this.shieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.38, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.28,
        wireframe: false,
      })
    );
    this.shieldMesh.position.y = 1.0;
    this.shieldMesh.visible = false;
    this.heroGroup.add(this.shieldMesh);

    this.auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.08, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85 })
    );
    this.auraRing.rotation.x = Math.PI / 2;
    this.auraRing.position.y = 0.22;
    this.auraRing.visible = false;
    this.heroGroup.add(this.auraRing);

    // Contact shadow disc under hero
    this.heroShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.9, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42 })
    );
    this.heroShadow.rotation.x = -Math.PI / 2;
    this.heroShadow.position.y = 0.03;
    this.scene.add(this.heroShadow);

    // Opening lane highlight for Boss mode
    this.openingPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(LANE_SPACING * 0.92, 54),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.26, side: THREE.DoubleSide })
    );
    this.openingPlane.rotation.x = -Math.PI / 2;
    this.openingPlane.position.set(0, 0.04, -27);
    this.openingPlane.visible = false;
    this.scene.add(this.openingPlane);

    // Build Boss monolith
    this._buildBoss();
    // Build object pools (zero runtime allocations!)
    this._buildPools();
    // Build 3D Laser Slash wave pool (triggered on Jump & Crouch/Slide!)
    this._buildSlashPool();
    this.zappedRaccoons = new Set();
    // Pre-apply world 0 & hero 0, pre-compile shaders, and warm-cache other .glb models
    this.applyWorld(0);
    this.setHero(0);
    this.bossGroup.visible = true;
    this.renderer.compile(this.scene, this.camera);
    this.bossGroup.visible = false;
    this.resize();
    this._preloadAllHeroes();
  }

  _preloadAllHeroes() {
    for (const pal of HERO_PALETTES) {
      if (this.heroModels.has(pal.id)) continue;
      this.loader.load(
        `./assets/sprites/${pal.slug}/model.glb`,
        (gltf) => {
          const model = gltf.scene;
          model.scale.setScalar(1.08);
          model.rotation.y = Math.PI;
          model.userData.parts = this._findHeroParts(model);
          this.heroModels.set(pal.id, model);
          if (this.activeHeroId === pal.id && !this.activeHeroModel) {
            this.fallbackHero.visible = false;
            this.activeHeroModel = model;
            this.heroGroup.add(model);
          }
        },
        undefined,
        () => {}
      );
    }
  }

  _findHeroParts(model) {
    const parts = { legL: null, legR: null, armL: null, armR: null, shoeL: null, shoeR: null, handL: null, handR: null };
    model.traverse((obj) => {
      if (obj.name === "leg_l") parts.legL = obj;
      else if (obj.name === "leg_r") parts.legR = obj;
      else if (obj.name === "arm_l") parts.armL = obj;
      else if (obj.name === "arm_r") parts.armR = obj;
      else if (obj.name === "shoe_l") parts.shoeL = obj;
      else if (obj.name === "shoe_r") parts.shoeR = obj;
      else if (obj.name === "hand_l") parts.handL = obj;
      else if (obj.name === "hand_r") parts.handR = obj;
    });
    return parts;
  }

  _buildSkyAndClouds() {
    // Colorful vertical-gradient sky dome using CanvasTexture (zero shader cost!)
    this.skyCanvas = document.createElement("canvas");
    this.skyCanvas.width = 4;
    this.skyCanvas.height = 128;
    this.skyCtx = this.skyCanvas.getContext("2d");
    this.skyTex = new THREE.CanvasTexture(this.skyCanvas);
    this.skyTex.colorSpace = THREE.SRGBColorSpace;
    this.skyDome = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 120),
      new THREE.MeshBasicMaterial({ map: this.skyTex, fog: false, depthWrite: false })
    );
    this.skyDome.position.set(0, 34, -128);
    this.scene.add(this.skyDome);

    // Drifting low-poly 3D fluffy clouds (shared geometry/material)
    this.cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, fog: false });
    const puffGeo = new THREE.SphereGeometry(1, 8, 6);
    this.clouds = [];
    for (let i = 0; i < 12; i++) {
      const g = new THREE.Group();
      const p1 = new THREE.Mesh(puffGeo, this.cloudMat);
      p1.scale.set(3.8, 1.9, 2.2);
      const p2 = new THREE.Mesh(puffGeo, this.cloudMat);
      p2.position.set(-2.6, -0.35, 0.2);
      p2.scale.set(2.4, 1.35, 1.8);
      const p3 = new THREE.Mesh(puffGeo, this.cloudMat);
      p3.position.set(2.7, -0.25, -0.2);
      p3.scale.set(2.6, 1.45, 1.9);
      g.add(p1, p2, p3);
      g.position.set(
        -55 + (i * 11) + (Math.random() - 0.5) * 6,
        14 + (i % 4) * 5.5,
        -35 - (i % 5) * 18
      );
      g.userData = { speed: 1.4 + (i % 4) * 0.55 };
      this.scene.add(g);
      this.clouds.push(g);
    }
  }

  _updateSkyGradient(w) {
    const ctx = this.skyCtx;
    const cTop = `#${w.skyTop.toString(16).padStart(6, "0")}`;
    const cMid = `#${w.skyMid.toString(16).padStart(6, "0")}`;
    const cBot = `#${w.skyBot.toString(16).padStart(6, "0")}`;
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, cTop);
    g.addColorStop(0.55, cMid);
    g.addColorStop(1, cBot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 128);
    this.skyTex.needsUpdate = true;
    this.cloudMat.color.setHex(w.cloud);
  }

  _buildTrack() {
    this.groundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshLambertMaterial({ color: WORLDS[0].ground })
    );
    this.groundMesh.rotation.x = -Math.PI / 2;
    this.groundMesh.position.set(0, -0.08, -60);
    this.scene.add(this.groundMesh);

    this.roadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(LANE_SPACING * 3 + 0.8, 150),
      new THREE.MeshLambertMaterial({ color: WORLDS[0].road })
    );
    this.roadMesh.rotation.x = -Math.PI / 2;
    this.roadMesh.position.set(0, 0, -56);
    this.scene.add(this.roadMesh);

    // Glowing side rails
    const railGeo = new THREE.BoxGeometry(0.18, 0.28, 150);
    this.railMat = new THREE.MeshBasicMaterial({ color: WORLDS[0].edge });
    const leftRail = new THREE.Mesh(railGeo, this.railMat);
    leftRail.position.set(-(LANE_SPACING * 1.5 + 0.4), 0.14, -56);
    const rightRail = new THREE.Mesh(railGeo, this.railMat);
    rightRail.position.set(LANE_SPACING * 1.5 + 0.4, 0.14, -56);
    this.scene.add(leftRail, rightRail);

    // Moving lane dashes
    this.dashes = [];
    const dashGeo = new THREE.PlaneGeometry(0.14, 3.2);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32 });
    for (let z = 0; z < 110; z += 9) {
      for (const x of [-LANE_SPACING * 0.5, LANE_SPACING * 0.5]) {
        const m = new THREE.Mesh(dashGeo, dashMat);
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, 0.02, -z);
        this.scene.add(m);
        this.dashes.push(m);
      }
    }

    // Horizon sun disc
    this.sunMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });
    const sun = new THREE.Mesh(new THREE.CircleGeometry(14, 24), this.sunMat);
    sun.position.set(0, 9, -110);
    this.scene.add(sun);

    // Flanking parallax 3D props pool — UNIQUE 3D architecture per world!
    this.props = [];
    const towerGeo = new THREE.BoxGeometry(1, 1, 1);
    const windowGeo = new THREE.BoxGeometry(1.06, 0.08, 1.06);
    const pillarGeo = new THREE.CylinderGeometry(0.42, 0.48, 1, 8);
    const capGeo = new THREE.BoxGeometry(1.25, 0.14, 1.25);
    const flameGeo = new THREE.OctahedronGeometry(0.28, 0);
    const pyramidGeo = new THREE.ConeGeometry(1.0, 1.0, 4);
    const mountainGeo = new THREE.ConeGeometry(1.0, 1.0, 6);
    const snowGeo = new THREE.ConeGeometry(0.42, 0.42, 6);

    const cityMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const winMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const stoneMat = new THREE.MeshLambertMaterial({ color: 0x78716c });
    const capMat = new THREE.MeshLambertMaterial({ color: 0xa8a29e });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const sandMat = new THREE.MeshLambertMaterial({ color: 0xea580c });
    const mtnMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });

    for (let i = 0; i < MAX_PROPS; i++) {
      const wrap = new THREE.Group();
      const side = i % 2 === 0 ? -1 : 1;
      const z = -(Math.floor(i / 2) * 13);
      const baseH = 5.5 + (i % 4) * 3.0;

      // World 0: Neon City skyscraper + glowing neon window bands
      const city = new THREE.Group();
      const bldg = new THREE.Mesh(towerGeo, cityMat);
      bldg.position.y = 0.5;
      const w1 = new THREE.Mesh(windowGeo, winMat);
      w1.position.y = 0.35;
      const w2 = new THREE.Mesh(windowGeo, winMat);
      w2.position.y = 0.65;
      const w3 = new THREE.Mesh(windowGeo, winMat);
      w3.position.y = 0.88;
      city.add(bldg, w1, w2, w3);
      city.scale.set(4.0, baseH, 4.0);

      // World 1: Ancient Temple carved pillar + wide cap + fire brazier
      const temple = new THREE.Group();
      const pil = new THREE.Mesh(pillarGeo, stoneMat);
      pil.position.y = 0.5;
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.y = 1.0;
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.y = 1.24;
      temple.add(pil, cap, flame);
      temple.scale.set(2.4, baseH * 0.72, 2.4);

      // World 2: Desert Dunes 4-sided sandstone pyramid
      const desert = new THREE.Group();
      const pyr = new THREE.Mesh(pyramidGeo, sandMat);
      pyr.rotation.y = Math.PI / 4;
      pyr.position.y = 0.5;
      desert.add(pyr);
      desert.scale.set(4.6 + (i % 3) * 1.4, baseH * 0.85, 4.6 + (i % 3) * 1.4);

      // World 3: Snowy Peak jagged mountain + white snow cap
      const snow = new THREE.Group();
      const mtn = new THREE.Mesh(mountainGeo, mtnMat);
      mtn.position.y = 0.5;
      const capS = new THREE.Mesh(snowGeo, snowMat);
      capS.position.y = 0.82;
      snow.add(mtn, capS);
      snow.scale.set(4.8 + (i % 3) * 1.2, baseH * 1.05, 4.8 + (i % 3) * 1.2);

      wrap.add(city, temple, desert, snow);
      wrap.userData = { side, z, baseH, city, temple, desert, snow };
      this.scene.add(wrap);
      this.props.push(wrap);
    }
  }

  _buildFallbackHero() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.42, 0.8, 6, 10),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
    );
    body.position.y = 0.85;
    g.add(body);
    this.fallbackHero = g;
    this.heroGroup.add(g);
  }

  _buildBoss() {
    this.bossGroup = new THREE.Group();
    this.bossBodyMat = new THREE.MeshStandardMaterial({
      color: WORLDS[0].bossColor,
      metalness: 0.35,
      roughness: 0.35,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.6, 2.8), this.bossBodyMat);
    body.position.y = 2.2;
    this.bossGroup.add(body);

    // Colorful hovering shoulder wings / arms for dynamic 3D silhouette
    const wingGeo = new THREE.BoxGeometry(1.1, 2.2, 1.4);
    this.bossWingL = new THREE.Mesh(wingGeo, this.bossBodyMat);
    this.bossWingL.position.set(-2.9, 2.3, 0);
    this.bossWingR = new THREE.Mesh(wingGeo, this.bossBodyMat);
    this.bossWingR.position.set(2.9, 2.3, 0);
    this.bossGroup.add(this.bossWingL, this.bossWingR);

    // Glowing crown horn
    const crown = new THREE.Mesh(
      new THREE.ConeGeometry(1.1, 1.6, 6),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    crown.position.set(0, 4.7, 0);
    this.bossGroup.add(crown);

    // Glowing eyes
    this.bossEyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const eyeGeo = new THREE.BoxGeometry(0.7, 0.45, 0.2);
    const eL = new THREE.Mesh(eyeGeo, this.bossEyeMat);
    eL.position.set(-0.9, 2.8, 1.45);
    const eR = new THREE.Mesh(eyeGeo, this.bossEyeMat);
    eR.position.set(0.9, 2.8, 1.45);
    this.bossGroup.add(eL, eR);

    this.bossGroup.position.set(0, 0, -44);
    this.bossGroup.visible = false;
    this.scene.add(this.bossGroup);
  }

  _buildPools() {
    // Shared geometries (huge GPU win!)
    const lowGeo = new THREE.BoxGeometry(2.05, 1.15, 0.9);
    const highGeo = new THREE.BoxGeometry(2.25, 0.95, 0.85);
    const gapGeo = new THREE.BoxGeometry(2.15, 0.12, 2.8);
    const moveGeo = new THREE.ConeGeometry(0.95, 2.2, 6);

    this.obsMats = {
      low: new THREE.MeshStandardMaterial({ color: WORLDS[0].low, roughness: 0.45 }),
      high: new THREE.MeshStandardMaterial({ color: WORLDS[0].high, roughness: 0.45 }),
      gap: new THREE.MeshBasicMaterial({ color: WORLDS[0].gap }),
      move: new THREE.MeshStandardMaterial({ color: WORLDS[0].move, metalness: 0.3, roughness: 0.4 }),
    };

    this.obsPool = [];
    for (let i = 0; i < MAX_OBS; i++) {
      const low = new THREE.Mesh(lowGeo, this.obsMats.low);
      low.position.y = 0.58;
      const high = new THREE.Mesh(highGeo, this.obsMats.high);
      high.position.y = 2.05;
      const gap = new THREE.Mesh(gapGeo, this.obsMats.gap);
      gap.position.y = 0.04;
      const move = new THREE.Mesh(moveGeo, this.obsMats.move);
      move.position.y = 1.1;

      const wrap = new THREE.Group();
      wrap.add(low, high, gap, move);
      wrap.visible = false;
      this.scene.add(wrap);
      this.obsPool.push({ wrap, low, high, gap, move });
    }

    // Item pool
    const coinGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.14, 12);
    coinGeo.rotateX(Math.PI / 2);
    const gemGeo = new THREE.OctahedronGeometry(0.48, 0);
    const orbGeo = new THREE.SphereGeometry(0.5, 10, 8);

    const coinMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.7, roughness: 0.25, emissive: 0x78350f });
    const gemMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, metalness: 0.4, roughness: 0.2, emissive: 0x0e7490 });
    const magMat = new THREE.MeshBasicMaterial({ color: 0xec4899 });
    const spdMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const shdMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // Shared materials/geometry for 3D Raccoon bandits!
    const racGrey = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
    const racDark = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const racEye = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const racBodyGeo = new THREE.BoxGeometry(0.95, 1.05, 0.72);
    const racHeadGeo = new THREE.SphereGeometry(0.46, 10, 8);
    const racMaskGeo = new THREE.BoxGeometry(0.76, 0.24, 0.22);
    const racEarGeo = new THREE.ConeGeometry(0.16, 0.28, 5);
    const racTailGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.75, 6);
    racTailGeo.rotateX(Math.PI / 3);

    this.itemPool = [];
    for (let i = 0; i < MAX_ITEMS; i++) {
      const coin = new THREE.Mesh(coinGeo, coinMat);
      const gem = new THREE.Mesh(gemGeo, gemMat);
      const mag = new THREE.Mesh(orbGeo, magMat);
      const spd = new THREE.Mesh(orbGeo, spdMat);
      const shd = new THREE.Mesh(orbGeo, shdMat);

      const raccoon = new THREE.Group();
      const rb = new THREE.Mesh(racBodyGeo, racGrey);
      rb.position.y = -0.15;
      const rh = new THREE.Mesh(racHeadGeo, racGrey);
      rh.position.y = 0.62;
      const rmask = new THREE.Mesh(racMaskGeo, racDark);
      rmask.position.set(0, 0.64, 0.36);
      const reL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.1), racEye);
      reL.position.set(-0.18, 0.66, 0.45);
      const reR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.1), racEye);
      reR.position.set(0.18, 0.66, 0.45);
      const earL = new THREE.Mesh(racEarGeo, racDark);
      earL.position.set(-0.28, 1.05, 0);
      const earR = new THREE.Mesh(racEarGeo, racDark);
      earR.position.set(0.28, 1.05, 0);
      const tail = new THREE.Mesh(racTailGeo, racDark);
      tail.position.set(0, -0.15, -0.52);
      raccoon.add(rb, rh, rmask, reL, reR, earL, earR, tail);

      const wrap = new THREE.Group();
      wrap.add(coin, gem, mag, spd, shd, raccoon);
      wrap.visible = false;
      this.scene.add(wrap);
      this.itemPool.push({ wrap, coin, gem, mag, spd, shd, raccoon });
    }

    // Particle pool
    const pGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    this.particles = [];
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
      m.visible = false;
      this.scene.add(m);
      this.particles.push({ mesh: m, life: 0, vx: 0, vy: 0, vz: 0 });
    }
  }

  applyWorld(worldId) {
    if (this.currentWorldId === worldId) return;
    this.currentWorldId = worldId;
    const w = WORLDS[worldId] || WORLDS[0];

    this.scene.background.setHex(w.sky);
    this.scene.fog.color.setHex(w.fog);
    this._updateSkyGradient(w);
    this.groundMesh.material.color.setHex(w.ground);
    this.roadMesh.material.color.setHex(w.road);
    this.railMat.color.setHex(w.edge);
    this.sunMat.color.setHex(w.edge);
    this.rimLight.color.setHex(w.edge);

    this.obsMats.low.color.setHex(w.low);
    this.obsMats.high.color.setHex(w.high);
    this.obsMats.gap.color.setHex(w.gap);
    this.obsMats.move.color.setHex(w.move);
    this.bossBodyMat.color.setHex(w.bossColor);

    this.props.forEach((wrap) => {
      const u = wrap.userData;
      u.city.visible = worldId === 0;
      u.temple.visible = worldId === 1;
      u.desert.visible = worldId === 2;
      u.snow.visible = worldId === 3;
    });
  }

  setHero(heroId) {
    if (this.activeHeroId === heroId) return;
    this.activeHeroId = heroId;
    const pal = HERO_PALETTES[heroId] || HERO_PALETTES[0];

    if (this.activeHeroModel) {
      this.heroGroup.remove(this.activeHeroModel);
      this.activeHeroModel = null;
    }

    if (this.heroModels.has(heroId)) {
      const model = this.heroModels.get(heroId);
      this.fallbackHero.visible = false;
      this.activeHeroModel = model;
      this.heroGroup.add(model);
      return;
    }

    this.fallbackHero.visible = true;
    this.loader.load(
      `./assets/sprites/${pal.slug}/model.glb`,
      (gltf) => {
        const model = gltf.scene;
        model.scale.setScalar(1.08);
        model.rotation.y = Math.PI; // face forward down the -Z track!
        model.userData.parts = this._findHeroParts(model);
        this.heroModels.set(heroId, model);
        if (this.activeHeroId === heroId) {
          this.fallbackHero.visible = false;
          if (this.activeHeroModel) this.heroGroup.remove(this.activeHeroModel);
          this.activeHeroModel = model;
          this.heroGroup.add(model);
        }
      },
      undefined,
      () => {
        // Keep fallback capsule if offline/failed
      }
    );
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(280, rect.width || window.innerWidth);
    const h = Math.max(360, rect.height || window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  addShake(amount) {
    this.shake = Math.min(0.85, Math.max(this.shake, amount * 0.05));
  }

  spawnParticles(x, y, z, colorHex, count = 8) {
    let spawned = 0;
    for (let i = 0; i < MAX_PARTICLES && spawned < count; i++) {
      const p = this.particles[i];
      if (p.life <= 0) {
        p.life = 0.35 + Math.random() * 0.25;
        p.mesh.visible = true;
        p.mesh.position.set(x, y, z);
        p.mesh.material.color.setHex(colorHex);
        p.vx = (Math.random() - 0.5) * 6;
        p.vy = 2 + Math.random() * 4;
        p.vz = (Math.random() - 0.5) * 4;
        spawned++;
      }
    }
  }

  _updateWorldMotion(dt, speed) {
    // Drift fluffy 3D clouds smoothly across the colorful sky
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 68) c.position.x = -68;
    }

    const step = dt * speed * 1.1;
    this.scrollZ = (this.scrollZ + step) % 9;
    for (let i = 0; i < this.dashes.length; i++) {
      const m = this.dashes[i];
      m.position.z += step;
      if (m.position.z > 8) m.position.z -= 108;
    }
    for (let i = 0; i < this.props.length; i++) {
      const wrap = this.props[i];
      const u = wrap.userData;
      u.z += step;
      if (u.z > 10) u.z -= 104;
      const xOffset = this.currentWorldId === 2 || this.currentWorldId === 3 ? 6.2 : 4.8;
      wrap.position.set(u.side * (LANE_SPACING * 1.5 + xOffset), 0, u.z);
    }
  }

  _updateHeroPose(targetLane, y, sliding, shield, abilityTimer, invuln, dt, timeSec) {
    // Ultra-snappy lane move: feels crisp like Talking Tom Hero Dash!
    const targetX = (targetLane - 1) * LANE_SPACING;
    const dx = targetX - this.visualLaneX;
    this.visualLaneX += dx * Math.min(1, dt * 36);
    if (Math.abs(dx) < 0.03) this.visualLaneX = targetX;

    const airborne = y > 0.12;
    const bob = sliding || airborne ? 0 : Math.abs(Math.sin(timeSec * 15)) * 0.18;
    this.heroGroup.position.set(this.visualLaneX, y * 1.28 + bob, 0);

    // Squash when sliding, dynamic forward run lean, bank when dodging
    const targetScaleY = sliding ? 0.50 : 1.0;
    this.heroGroup.scale.set(1, targetScaleY, sliding ? 1.2 : 1.0);
    this.heroGroup.rotation.z = THREE.MathUtils.clamp(-dx * 0.18, -0.28, 0.28);
    this.heroGroup.rotation.x = sliding ? -0.35 : airborne ? -0.18 : 0.14;

    // Real 3D limb animation on the loaded .glb hero model!
    if (this.activeHeroModel && this.activeHeroModel.userData.parts) {
      const pt = this.activeHeroModel.userData.parts;
      const stride = Math.sin(timeSec * 17);
      const narutoRun = this.activeHeroId === 1;
      const swingLeg = airborne ? 0.32 : stride * 0.48;
      const swingArm = airborne ? 0.4 : narutoRun ? -0.75 : -stride * 0.48;

      if (pt.legL) pt.legL.position.z = swingLeg;
      if (pt.shoeL) pt.shoeL.position.z = swingLeg + 0.04;
      if (pt.legR) pt.legR.position.z = -swingLeg;
      if (pt.shoeR) pt.shoeR.position.z = -swingLeg + 0.04;

      if (pt.armL) pt.armL.position.z = swingArm;
      if (pt.handL) pt.handL.position.z = swingArm;
      if (pt.armR) pt.armR.position.z = narutoRun ? -0.75 : -swingArm;
      if (pt.handR) pt.handR.position.z = narutoRun ? -0.75 : -swingArm;
    }

    // Blink on mercy invulnerability
    this.heroGroup.visible = invuln <= 0 || Math.floor(timeSec * 18) % 2 === 0;
    this.shieldMesh.visible = shield;
    this.auraRing.visible = abilityTimer > 0;
    if (abilityTimer > 0) this.auraRing.rotation.z += dt * 5;

    this.heroShadow.position.x = this.visualLaneX;
    const shScale = Math.max(0.45, 1 - y * 0.2);
    this.heroShadow.scale.setScalar(shScale);
  }

  _updateParticles(dt) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const s = Math.max(0.2, p.life * 2);
      p.mesh.scale.setScalar(s);
    }
  }

  cycleCamera() {
    this.camPresetIdx = (this.camPresetIdx + 1) % CAMERA_PRESETS.length;
    return CAMERA_PRESETS[this.camPresetIdx].name;
  }

  getCameraName() {
    return CAMERA_PRESETS[this.camPresetIdx].name;
  }

  _applyCamera(dt, isBoss = false, state = null) {
    let sx = 0;
    let sy = 0;
    if (this.shake > 0.01) {
      sx = (Math.random() - 0.5) * this.shake;
      sy = (Math.random() - 0.5) * this.shake;
      this.shake *= 0.84;
    }

    const preset = CAMERA_PRESETS[this.camPresetIdx] || CAMERA_PRESETS[0];
    let targetY = preset.y;
    let targetZ = preset.z;
    let targetLookY = preset.lookY;
    let targetLookZ = isBoss ? -24 : preset.lookZ;
    let targetFov = preset.fov;
    let targetRoll = 0;

    // Auto dynamic camera angles like Talking Tom Hero Dash
    if (preset.mode === "auto") {
      if (isBoss) {
        targetY = 5.4;
        targetZ = 10.2;
        targetLookY = 1.9;
        targetLookZ = -26;
        targetFov = 58;
      } else if (state) {
        // Dramatic dive on slide, lift on jump, wider speed rush on ability
        if (state.sliding) {
          targetY = 3.0;
          targetZ = 6.9;
          targetFov = 62;
        } else if (state.y > 0.35) {
          targetY = 4.5 + state.y * 0.65;
          targetZ = 9.0;
          targetLookY = 1.3 + state.y * 0.4;
        }
        if (state.abilityTimer > 0) {
          targetZ += 1.4;
          targetFov = 66;
        }
        if (state.stuntActive) {
          targetY = 3.4;
          targetZ = 6.4;
          targetFov = 64;
        }
        // Subtle dynamic bank while dodging left/right
        targetRoll = THREE.MathUtils.clamp(-this.visualLaneX * 0.025, -0.06, 0.06);
      }
    } else if (preset.mode === "tilt") {
      targetRoll = THREE.MathUtils.clamp(-this.visualLaneX * 0.055, -0.12, 0.12);
    }

    const k = Math.min(1, dt * 8);
    this.curCamY += (targetY - this.curCamY) * k;
    this.curCamZ += (targetZ - this.curCamZ) * k;
    this.curLookY += (targetLookY - this.curLookY) * k;
    this.curLookZ += (targetLookZ - this.curLookZ) * k;
    this.curFov += (targetFov - this.curFov) * k;
    this.curRoll += (targetRoll - this.curRoll) * k;

    if (Math.abs(this.camera.fov - this.curFov) > 0.05) {
      this.camera.fov = this.curFov;
      this.camera.updateProjectionMatrix();
    }

    const targetCamX = this.visualLaneX * 0.38 + sx;
    this.camera.position.x += (targetCamX - this.camera.position.x) * Math.min(1, dt * 12);
    this.camera.position.y = this.curCamY + sy;
    this.camera.position.z = this.curCamZ;
    this.camera.lookAt(this.visualLaneX * 0.24, this.curLookY, this.curLookZ);
    this.camera.rotation.z += this.curRoll;
  }

  renderMenu(worldId, heroId, dt, timeSec) {
    this.applyWorld(worldId);
    this.setHero(heroId);
    this.bossGroup.visible = false;
    this.openingPlane.visible = false;
    this._updateWorldMotion(dt, 14);
    this._updateHeroPose(1, 0, false, false, 0, 0, dt, timeSec);
    if (this.activeHeroModel) {
      this.activeHeroModel.rotation.y = Math.PI + Math.sin(timeSec * 0.8) * 0.4;
    }
    for (let i = 0; i < MAX_OBS; i++) this.obsPool[i].wrap.visible = false;
    for (let i = 0; i < MAX_ITEMS; i++) this.itemPool[i].wrap.visible = false;
    this._updateParticles(dt);
    this._applyCamera(dt, false, null);
    this.renderer.render(this.scene, this.camera);
  }

  _buildSlashPool() {
    this.slashes = [];
    const outerGeo = new THREE.TorusGeometry(1.18, 0.14, 8, 20, Math.PI);
    const coreGeo = new THREE.TorusGeometry(1.18, 0.05, 6, 20, Math.PI);
    const beamGeo = new THREE.BoxGeometry(2.2, 0.12, 1.8);
    for (let i = 0; i < MAX_SLASHES; i++) {
      const wrap = new THREE.Group();
      const outerMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const outer = new THREE.Mesh(outerGeo, outerMat);
      outer.rotation.x = Math.PI / 2;
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.rotation.x = Math.PI / 2;
      const beam = new THREE.Mesh(beamGeo, outerMat);
      beam.position.set(0, 0, -0.4);
      wrap.add(outer, core, beam);
      wrap.visible = false;
      this.scene.add(wrap);
      this.slashes.push({ wrap, outerMat, coreMat, active: false, lane: 1, z: 0, life: 0, color: 0x38bdf8 });
    }
  }

  fireLaserSlash(lane, kind = "jump", heroId = 0) {
    const colors = [0x38bdf8, 0xf97316, 0xa855f7, 0x10b981];
    const col = colors[heroId] || 0x38bdf8;
    for (let i = 0; i < MAX_SLASHES; i++) {
      const s = this.slashes[i];
      if (!s.active) {
        s.active = true;
        s.lane = lane;
        s.z = 1.0;
        s.life = 0.65;
        s.color = col;
        s.outerMat.color.setHex(col);
        s.wrap.visible = true;
        s.wrap.position.set((lane - 1) * LANE_SPACING, kind === "slide" ? 0.55 : 1.35, -s.z);
        s.wrap.rotation.z = kind === "slide" ? 0 : Math.PI * 0.14;
        s.wrap.scale.setScalar(1.0);
        return;
      }
    }
  }

  _updateSlashes(dt, items, onRaccoonZap) {
    for (let i = 0; i < MAX_SLASHES; i++) {
      const s = this.slashes[i];
      if (!s.active) continue;
      s.life -= dt;
      s.z += dt * 62;
      if (s.life <= 0 || s.z > 48) {
        s.active = false;
        s.wrap.visible = false;
        continue;
      }
      s.wrap.position.set((s.lane - 1) * LANE_SPACING, s.wrap.position.y, -s.z);
      const grow = 1.0 + (0.65 - s.life) * 0.9;
      s.wrap.scale.set(grow, 1.0, grow * 0.9);
      const fade = Math.max(0, s.life / 0.65);
      s.outerMat.opacity = fade * 0.9;
      s.coreMat.opacity = fade;

      if (items) {
        for (let j = 0; j < items.length; j++) {
          const it = items[j];
          if (it.kind === 6 && it.lane === s.lane && Math.abs(it.z - s.z) < 3.4) {
            const key = `${it.lane}:${Math.round(it.z * 0.5)}`;
            if (!this.zappedRaccoons.has(key)) {
              this.zappedRaccoons.add(key);
              if (this.zappedRaccoons.size > 40) this.zappedRaccoons.clear();
              this.spawnParticles((it.lane - 1) * LANE_SPACING, 1.0, -it.z, s.color, 14);
              this.spawnParticles((it.lane - 1) * LANE_SPACING, 1.1, -it.z, 0xfde047, 8);
              this.addShake(6);
              if (onRaccoonZap) onRaccoonZap();
            }
          }
        }
      }
    }
  }

  renderRun(snap, dt, timeSec, onRaccoonZap = null) {
    this.applyWorld(snap.world);
    this.setHero(snap.hero);
    if (this.activeHeroModel) this.activeHeroModel.rotation.y = Math.PI;
    this.bossGroup.visible = false;
    this.openingPlane.visible = false;

    this._updateWorldMotion(dt, snap.speed);
    this._updateHeroPose(
      snap.lane,
      snap.y,
      snap.sliding,
      snap.shield,
      snap.abilityTimer,
      snap.invuln,
      dt,
      timeSec
    );

    // Sync obstacles pool
    for (let i = 0; i < MAX_OBS; i++) {
      const slot = this.obsPool[i];
      if (i < snap.obstacles.length) {
        const o = snap.obstacles[i];
        slot.wrap.visible = true;
        slot.wrap.position.set((o.lane - 1) * LANE_SPACING, 0, -o.z);
        slot.low.visible = o.kind === 1;
        slot.high.visible = o.kind === 2;
        slot.gap.visible = o.kind === 3;
        slot.move.visible = o.kind === 4;
        if (o.kind === 4) slot.move.rotation.y = timeSec * 4;
      } else {
        slot.wrap.visible = false;
      }
    }

    // Sync items pool
    for (let i = 0; i < MAX_ITEMS; i++) {
      const slot = this.itemPool[i];
      if (i < snap.items.length) {
        const it = snap.items[i];
        const isRaccoon = it.kind === 6;
        const zapKey = isRaccoon ? `${it.lane}:${Math.round(it.z * 0.5)}` : "";
        const zapped = isRaccoon && this.zappedRaccoons.has(zapKey);
        slot.wrap.visible = !zapped;
        slot.wrap.position.set(
          (it.lane - 1) * LANE_SPACING,
          isRaccoon ? 0.75 + Math.abs(Math.sin(timeSec * 8 + it.z)) * 0.22 : 1.0 + Math.sin(timeSec * 5 + it.z) * 0.16,
          -it.z
        );
        slot.wrap.rotation.y = isRaccoon ? Math.sin(timeSec * 6 + it.z) * 0.28 : timeSec * 3.5;
        slot.coin.visible = it.kind === 1;
        slot.gem.visible = it.kind === 2;
        slot.mag.visible = it.kind === 3;
        slot.spd.visible = it.kind === 4;
        slot.shd.visible = it.kind === 5;
        slot.raccoon.visible = isRaccoon;
      } else {
        slot.wrap.visible = false;
      }
    }

    this._updateSlashes(dt, snap.items, onRaccoonZap);
    this._updateParticles(dt);
    this._applyCamera(dt, false, snap);
    this.renderer.render(this.scene, this.camera);
  }

  renderBoss(snap, heroId, dt, timeSec) {
    this.applyWorld(snap.bossId);
    this.setHero(heroId);
    if (this.activeHeroModel) this.activeHeroModel.rotation.y = Math.PI;
    for (let i = 0; i < MAX_ITEMS; i++) this.itemPool[i].wrap.visible = false;

    this._updateWorldMotion(dt, 24);
    this._updateHeroPose(
      snap.lane,
      snap.y,
      snap.sliding,
      snap.shield,
      snap.abilityTimer,
      snap.invuln,
      dt,
      timeSec
    );

    // Boss position, wing animation & telegraphing glow (smooth lerp, zero hitch)
    this.bossGroup.visible = true;
    const bossTargetX = (snap.bossLane - 1) * LANE_SPACING;
    this.bossGroup.position.x += (bossTargetX - this.bossGroup.position.x) * Math.min(1, dt * 6);
    this.bossGroup.position.y = Math.sin(timeSec * 3.2) * 0.42;
    this.bossWingL.position.y = 2.3 + Math.sin(timeSec * 5) * 0.35;
    this.bossWingR.position.y = 2.3 + Math.cos(timeSec * 5) * 0.35;
    if (snap.openingActive) {
      this.bossBodyMat.color.setHex(0x22c55e);
      this.bossEyeMat.color.setHex(0xfde047);
      this.openingPlane.visible = true;
      this.openingPlane.position.x = (snap.openingLane - 1) * LANE_SPACING;
    } else {
      this.bossBodyMat.color.setHex((WORLDS[snap.bossId] || WORLDS[0]).bossColor);
      this.bossEyeMat.color.setHex(0xffffff);
      this.openingPlane.visible = false;
    }

    // Hazards
    for (let i = 0; i < MAX_OBS; i++) {
      const slot = this.obsPool[i];
      if (i < snap.hazards.length) {
        const hz = snap.hazards[i];
        slot.wrap.visible = true;
        slot.wrap.position.set((hz.lane - 1) * LANE_SPACING, 0, -hz.z);
        slot.low.visible = hz.kind === 1;
        slot.high.visible = hz.kind === 2;
        slot.gap.visible = false;
        slot.move.visible = hz.kind === 3;
      } else {
        slot.wrap.visible = false;
      }
    }

    this._updateSlashes(dt, null, null);
    this._updateParticles(dt);
    this._applyCamera(dt, true, snap);
    this.renderer.render(this.scene, this.camera);
  }
}
