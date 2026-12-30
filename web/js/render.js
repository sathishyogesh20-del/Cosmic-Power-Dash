// Depth-shaded 3D perspective HTML5 Canvas renderer for Cosmic Hero Dash.
// Contains ZERO game rules — purely visualizes snapshots returned from Blood/WASM.
// Upgraded with volumetric 3D-shaded characters, 3D extruded obstacles, and 3D parallax worlds.

export const WORLDS = [
  {
    id: 0,
    name: "Neon City",
    stuntLabel: "CRANE SWING",
    skyTop: "#050918",
    skyMid: "#111b44",
    skyBot: "#2a3b7c",
    horizon: "#38bdf8",
    ground: "#0c1228",
    road: "#19213c",
    roadSide: "#0e152a",
    roadEdge: "#38bdf8",
    stripe: "rgba(125,211,252,0.42)",
    lowColor: "#f97316",
    lowTop: "#fdba74",
    lowSide: "#9a3412",
    highColor: "#ef4444",
    highTop: "#fca5a5",
    highSide: "#991b1b",
    gapColor: "#02040a",
    moveColor: "#a855f7",
    moveTop: "#d8b4fe",
    moveSide: "#581c87",
    bossName: "MECHA OVERLORD",
    bossColor: "#f43f5e",
    bossSide: "#9f1239",
    bossTop: "#fda4af",
    propLeft: "#1e293b",
    propRight: "#0f172a",
    propAccent: "#38bdf8",
  },
  {
    id: 1,
    name: "Ancient Temple",
    stuntLabel: "PILLAR LEAP",
    skyTop: "#0c1e12",
    skyMid: "#1f3e24",
    skyBot: "#486b38",
    horizon: "#f4d35e",
    ground: "#182414",
    road: "#4a4334",
    roadSide: "#2b261c",
    roadEdge: "#e9c46a",
    stripe: "rgba(233,196,106,0.38)",
    lowColor: "#c9923f",
    lowTop: "#f3d58d",
    lowSide: "#7c5218",
    highColor: "#b91c1c",
    highTop: "#f87171",
    highSide: "#690c0c",
    gapColor: "#070c07",
    moveColor: "#14b8a6",
    moveTop: "#5eead4",
    moveSide: "#0f766e",
    bossName: "STONE GUARDIAN",
    bossColor: "#eab308",
    bossSide: "#854d0e",
    bossTop: "#fef08a",
    propLeft: "#574e3d",
    propRight: "#363024",
    propAccent: "#f4d35e",
  },
  {
    id: 2,
    name: "Desert Dunes",
    stuntLabel: "CANYON GRAPPLE",
    skyTop: "#361202",
    skyMid: "#7c2d12",
    skyBot: "#d97706",
    horizon: "#fef08a",
    ground: "#6e320a",
    road: "#b45309",
    roadSide: "#78350f",
    roadEdge: "#fbbf24",
    stripe: "rgba(254,243,199,0.4)",
    lowColor: "#92400e",
    lowTop: "#f59e0b",
    lowSide: "#451a03",
    highColor: "#dc2626",
    highTop: "#fca5a5",
    highSide: "#7f1d1d",
    gapColor: "#1e0c02",
    moveColor: "#f97316",
    moveTop: "#fed7aa",
    moveSide: "#7c2d12",
    bossName: "DUNE SCORPION",
    bossColor: "#fb923c",
    bossSide: "#9a3412",
    bossTop: "#ffedd5",
    propLeft: "#c26d27",
    propRight: "#7c3a0e",
    propAccent: "#fde68a",
  },
  {
    id: 3,
    name: "Snowy Peak",
    stuntLabel: "GLACIER ZIPLINE",
    skyTop: "#081b2e",
    skyMid: "#1e4976",
    skyBot: "#64a7cc",
    horizon: "#e0f2fe",
    ground: "#1a354d",
    road: "#dce6f2",
    roadSide: "#94a3b8",
    roadEdge: "#38bdf8",
    stripe: "rgba(15,23,42,0.22)",
    lowColor: "#0284c7",
    lowTop: "#bae6fd",
    lowSide: "#075985",
    highColor: "#2563eb",
    highTop: "#93c5fd",
    highSide: "#1e3a8a",
    gapColor: "#040c16",
    moveColor: "#ec4899",
    moveTop: "#f9a8d4",
    moveSide: "#831843",
    bossName: "FROST TITAN",
    bossColor: "#38bdf8",
    bossSide: "#0369a1",
    bossTop: "#e0f2fe",
    propLeft: "#e2e8f0",
    propRight: "#64748b",
    propAccent: "#7dd3fc",
  },
];

// Volumetric 3D placeholder hero palettes (swap with PNG sprite sheets in web/assets/sprites/* later)
export const HERO_PALETTES = [
  { name: "Astronaut", body: "#e2e8f0", shade: "#94a3b8", highlight: "#ffffff", accent: "#38bdf8", hair: "#0f172a", visor: "#7dd3fc", ability: "Zero-G Glide" },
  { name: "Naruto", body: "#f97316", shade: "#c2410c", highlight: "#fdba74", accent: "#1e293b", hair: "#facc15", visor: "#94a3b8", ability: "Shadow Dash" },
  { name: "Gojo", body: "#1e293b", shade: "#0f172a", highlight: "#475569", accent: "#6366f1", hair: "#f8fafc", visor: "#0f172a", ability: "Infinity Shield" },
  { name: "Tanjiro", body: "#10b981", shade: "#047857", highlight: "#6ee7b7", accent: "#111827", hair: "#7f1d1d", visor: "#f8fafc", ability: "Sun Burst 2x" },
];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.width = 400;
    this.height = 700;
    this.dpr = 1;
    this.scrollOffset = 0;
    this.propOffset = 0;
    this.shake = 0;
    this.particles = [];
    this.stars = Array.from({ length: 42 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 30) / 100,
      r: 1 + (i % 3) * 0.7,
      a: 0.35 + ((i * 19) % 60) / 100,
    }));
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(300, rect.width || window.innerWidth);
    this.height = Math.max(400, rect.height || window.innerHeight);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  addShake(amount) {
    this.shake = Math.min(18, Math.max(this.shake, amount));
  }

  spawnParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 170;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 45,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.55,
        color,
        r: 2.5 + Math.random() * 3.5,
      });
    }
  }

  project(laneX, z, yOffset = 0) {
    const w = this.width;
    const h = this.height;
    const horizonY = h * 0.30;
    const groundY = h * 0.87;
    const depth = Math.max(0.05, (z + 8) / 106);
    const inv = 1 - Math.min(1, depth);
    const p = Math.pow(inv, 1.55);
    const screenY = horizonY + (groundY - horizonY) * p;
    const roadHalfW = w * 0.085 + w * 0.415 * p;
    const screenX = w * 0.5 + laneX * (roadHalfW * 0.66);
    const scale = 0.2 + 0.9 * p;
    return { x: screenX, y: screenY - yOffset * 60 * scale, scale, roadHalfW, groundY, horizonY };
  }

  // Draw a 3D perspective-extruded box with front, top, and angled side face
  drawBox3D(x, y, w, h, depth, sideDir, frontCol, topCol, sideCol) {
    const ctx = this.ctx;
    const dx = depth * sideDir;
    const dy = -depth * 0.55;

    // Top face
    ctx.fillStyle = topCol;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w + dx, y + dy);
    ctx.lineTo(x + dx, y + dy);
    ctx.closePath();
    ctx.fill();

    // Side face (facing center vanishing point)
    ctx.fillStyle = sideCol;
    ctx.beginPath();
    if (sideDir > 0) {
      ctx.moveTo(x + w, y);
      ctx.lineTo(x + w + dx, y + dy);
      ctx.lineTo(x + w + dx, y + h + dy);
      ctx.lineTo(x + w, y + h);
    } else {
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y + dy);
      ctx.lineTo(x + dx, y + h + dy);
      ctx.lineTo(x, y + h);
    }
    ctx.closePath();
    ctx.fill();

    // Front face
    ctx.fillStyle = frontCol;
    ctx.fillRect(x, y, w, h);
  }

  // Draw a volumetric 3D-looking cylinder/limb with highlight + shade gradient
  drawLimb3D(x, y, w, h, baseCol, shadeCol, lightCol, radius = 6) {
    const ctx = this.ctx;
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, shadeCol);
    g.addColorStop(0.38, lightCol);
    g.addColorStop(0.72, baseCol);
    g.addColorStop(1, shadeCol);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.min(radius, w * 0.5));
    ctx.fill();
  }

  drawWorldProps(world, dt, speed) {
    const ctx = this.ctx;
    this.propOffset = (this.propOffset + dt * speed * 0.95) % 18;

    // Parallax 3D props flanking BOTH sides of the track (sorted far-to-near)
    for (let i = 5; i >= 0; i--) {
      const z = i * 18 + (18 - this.propOffset);
      if (z < -4 || z > 102) continue;

      for (const side of [-1, 1]) {
        const p = this.project(side * 2.15, z);
        const s = p.scale;
        const sideDir = side < 0 ? 1 : -1; // side face angled inward toward camera center

        if (world.id === 0) {
          // Neon City 3D skyscrapers with glowing window strips
          const bw = 54 * s;
          const bh = (110 + ((i * 29 + (side > 0 ? 17 : 0)) % 75)) * s;
          this.drawBox3D(p.x - bw * 0.5, p.y - bh, bw, bh, 22 * s, sideDir, world.propLeft, "#334155", world.propRight);
          // Neon window bands
          ctx.fillStyle = world.propAccent;
          ctx.globalAlpha = 0.65 * Math.min(1, s * 1.4);
          for (let wy = 16; wy < bh - 12; wy += 20 * s) {
            ctx.fillRect(p.x - bw * 0.34, p.y - bh + wy, bw * 0.68, Math.max(2, 4 * s));
          }
          ctx.globalAlpha = 1;
        } else if (world.id === 1) {
          // Ancient Temple 3D carved stone pillars + torches
          const bw = 30 * s;
          const bh = 95 * s;
          this.drawBox3D(p.x - bw * 0.5, p.y - bh, bw, bh, 14 * s, sideDir, world.propLeft, "#786b54", world.propRight);
          // Capital cap
          this.drawBox3D(p.x - bw * 0.7, p.y - bh - 12 * s, bw * 1.4, 12 * s, 10 * s, sideDir, "#8c7d63", "#a89879", "#463f31");
          // Glowing torch ember
          ctx.fillStyle = "#fbbf24";
          ctx.beginPath();
          ctx.arc(p.x, p.y - bh - 18 * s, 6 * s, 0, Math.PI * 2);
          ctx.fill();
        } else if (world.id === 2) {
          // Desert Dunes 3D stepped pyramids & sandstone obelisks
          const bw = 58 * s;
          const bh = 68 * s;
          ctx.fillStyle = world.propLeft;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - bh);
          ctx.lineTo(p.x + bw * 0.5, p.y);
          ctx.lineTo(p.x - bw * 0.5, p.y);
          ctx.closePath();
          ctx.fill();
          // Shaded 3D facet
          ctx.fillStyle = world.propRight;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - bh);
          ctx.lineTo(p.x + bw * 0.5, p.y);
          ctx.lineTo(p.x, p.y + 4 * s);
          ctx.closePath();
          ctx.fill();
        } else {
          // Snowy Peak 3D ice-capped pine/mountain crystals
          const bw = 48 * s;
          const bh = (88 + ((i * 23) % 35)) * s;
          ctx.fillStyle = world.propLeft;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - bh);
          ctx.lineTo(p.x + bw * 0.5, p.y);
          ctx.lineTo(p.x - bw * 0.5, p.y);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = world.propRight;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - bh);
          ctx.lineTo(p.x + bw * 0.5, p.y);
          ctx.lineTo(p.x + bw * 0.08, p.y);
          ctx.closePath();
          ctx.fill();
          // Snow glint peak
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - bh);
          ctx.lineTo(p.x + bw * 0.16, p.y - bh * 0.65);
          ctx.lineTo(p.x - bw * 0.16, p.y - bh * 0.65);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }

  drawBackground(world, dt, speed, timeSec) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const horizonY = h * 0.30;

    // 3-stop atmospheric sky
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 35);
    sky.addColorStop(0, world.skyTop);
    sky.addColorStop(0.55, world.skyMid);
    sky.addColorStop(1, world.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizonY + 35);

    // Subtle stars (night/city/peak)
    if (world.id === 0 || world.id === 3) {
      for (const st of this.stars) {
        ctx.fillStyle = `rgba(255,255,255,${st.a * (0.7 + 0.3 * Math.sin(timeSec * 2 + st.x * 12))})`;
        ctx.beginPath();
        ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Horizon sun/planet glow
    const sunGrad = ctx.createRadialGradient(w * 0.5, horizonY - 10, 12, w * 0.5, horizonY - 10, w * 0.52);
    sunGrad.addColorStop(0, world.horizon + "bb");
    sunGrad.addColorStop(0.35, world.horizon + "44");
    sunGrad.addColorStop(1, "transparent");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, w, h * 0.55);

    // Distant planetary disc / sun sphere
    ctx.save();
    const discG = ctx.createLinearGradient(0, horizonY - 58, 0, horizonY + 8);
    discG.addColorStop(0, "#ffffff");
    discG.addColorStop(1, world.horizon);
    ctx.fillStyle = discG;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(w * 0.5, horizonY - 16, Math.min(46, w * 0.11), Math.PI, 0);
    ctx.fill();
    ctx.restore();

    // Ground plane gradient for depth
    const groundG = ctx.createLinearGradient(0, horizonY, 0, h);
    groundG.addColorStop(0, world.skyBot);
    groundG.addColorStop(0.18, world.ground);
    groundG.addColorStop(1, "#05070e");
    ctx.fillStyle = groundG;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // Perspective 3D road deck + raised side curbs
    const topL = w * 0.5 - w * 0.085;
    const topR = w * 0.5 + w * 0.085;
    const botL = w * 0.5 - w * 0.50;
    const botR = w * 0.5 + w * 0.50;

    // 3D curb aprons
    ctx.fillStyle = world.roadSide;
    ctx.beginPath();
    ctx.moveTo(topL - 10, horizonY);
    ctx.lineTo(topR + 10, horizonY);
    ctx.lineTo(botR + 28, h);
    ctx.lineTo(botL - 28, h);
    ctx.closePath();
    ctx.fill();

    // Road surface gradient (lit near horizon, rich deep closer)
    const roadG = ctx.createLinearGradient(0, horizonY, 0, h);
    roadG.addColorStop(0, world.skyMid);
    roadG.addColorStop(0.28, world.road);
    roadG.addColorStop(1, world.roadSide);
    ctx.fillStyle = roadG;
    ctx.beginPath();
    ctx.moveTo(topL, horizonY);
    ctx.lineTo(topR, horizonY);
    ctx.lineTo(botR, h);
    ctx.lineTo(botL, h);
    ctx.closePath();
    ctx.fill();

    // Glowing 3D side rails
    ctx.strokeStyle = world.roadEdge;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(topL, horizonY);
    ctx.lineTo(botL, h);
    ctx.moveTo(topR, horizonY);
    ctx.lineTo(botR, h);
    ctx.stroke();

    // Lane dividers
    this.scrollOffset = (this.scrollOffset + dt * speed * 1.35) % 14;
    ctx.strokeStyle = world.stripe;
    ctx.lineWidth = 2.5;
    for (const div of [-0.333, 0.333]) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + div * (topR - topL), horizonY);
      ctx.lineTo(w * 0.5 + div * (botR - botL), h);
      ctx.stroke();
    }

    // Moving perspective floor slabs / cross-ties
    ctx.strokeStyle = "rgba(255,255,255,0.09)";
    ctx.lineWidth = 2;
    for (let z = 0; z < 98; z += 14) {
      const zz = z - this.scrollOffset;
      if (zz < -6) continue;
      const pL = this.project(-1.52, zz);
      const pR = this.project(1.52, zz);
      ctx.beginPath();
      ctx.moveTo(pL.x, pL.y);
      ctx.lineTo(pR.x, pR.y);
      ctx.stroke();
    }

    // Draw 3D flanking world structures
    this.drawWorldProps(world, dt, speed);

    // Horizon depth fog fade
    const fog = ctx.createLinearGradient(0, horizonY - 12, 0, horizonY + 34);
    fog.addColorStop(0, world.horizon + "00");
    fog.addColorStop(0.45, world.horizon + "38");
    fog.addColorStop(1, "transparent");
    ctx.fillStyle = fog;
    ctx.fillRect(0, horizonY - 12, w, 46);
  }

  // Volumetric 3D-shaded Hero character with limbs, torso, specular sphere head, visor/hair & shadow
  drawHero(laneX, y, heroId, sliding, shield, abilityTimer, invuln, timeSec) {
    const ctx = this.ctx;
    const pal = HERO_PALETTES[heroId] || HERO_PALETTES[0];
    const p = this.project(laneX, 0, y);
    const s = p.scale;

    // Grounded 3D oval contact shadow
    const sh = this.project(laneX, 0, 0);
    const shadowScale = Math.max(0.42, 1 - y * 0.22);
    const shG = ctx.createRadialGradient(sh.x, sh.y + 4, 2, sh.x, sh.y + 4, 28 * s * shadowScale);
    shG.addColorStop(0, "rgba(0,0,0,0.58)");
    shG.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = shG;
    ctx.beginPath();
    ctx.ellipse(sh.x, sh.y + 4, 28 * s * shadowScale, 10 * s * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Naruto 3D afterimage clones during Dash ability
    if (heroId === 1 && abilityTimer > 0) {
      for (let i = 1; i <= 2; i++) {
        ctx.save();
        ctx.globalAlpha = 0.26 / i;
        ctx.translate(p.x - Math.sin(timeSec * 14) * 18 * i, p.y);
        this.drawLimb3D(-15 * s, -54 * s, 30 * s, 44 * s, pal.body, pal.shade, pal.highlight, 10 * s);
        ctx.restore();
      }
    }

    ctx.save();
    if (invuln > 0 && Math.floor(timeSec * 18) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }
    ctx.translate(p.x, p.y);

    // Subtle 3D bank/lean while switching lanes
    ctx.rotate(laneX * 0.08);

    const bob = sliding ? 0 : Math.sin(timeSec * 16) * 3.8 * s;
    const hBody = sliding ? 24 * s : 44 * s;
    const wBody = sliding ? 40 * s : 32 * s;
    const swing = sliding ? 0 : Math.sin(timeSec * 18) * 11 * s;

    // Back backpack / cape / jetpack for 3D silhouette depth
    if (heroId === 0) {
      this.drawBox3D(-16 * s, -hBody - 6 * s + bob, 32 * s, 30 * s, 8 * s, 1, "#cbd5e1", "#f8fafc", "#64748b");
    }

    // Volumetric 3D Legs
    if (!sliding) {
      this.drawLimb3D(-12 * s, -16 * s + swing * 0.35, 10 * s, 21 * s, pal.accent, "#020617", "#475569", 5 * s);
      this.drawLimb3D(2 * s, -16 * s - swing * 0.35, 10 * s, 21 * s, pal.accent, "#020617", "#475569", 5 * s);
    }

    // 3D Torso cylinder
    this.drawLimb3D(-wBody * 0.5, -hBody - 10 * s + bob, wBody, hBody * 0.86, pal.body, pal.shade, pal.highlight, 10 * s);

    // Checkered haori pattern for Tanjiro
    if (heroId === 3) {
      ctx.fillStyle = "rgba(15,23,42,0.8)";
      ctx.fillRect(-wBody * 0.48, -hBody * 0.65 - 6 * s + bob, wBody * 0.45, hBody * 0.34);
      ctx.fillRect(0, -hBody * 0.32 - 6 * s + bob, wBody * 0.45, hBody * 0.28);
    }

    // Volumetric swinging 3D Arms
    if (!sliding) {
      this.drawLimb3D(-wBody * 0.5 - 9 * s, -hBody - 4 * s + bob - swing * 0.45, 9 * s, 24 * s, pal.body, pal.shade, pal.highlight, 5 * s);
      this.drawLimb3D(wBody * 0.5, -hBody - 4 * s + bob + swing * 0.45, 9 * s, 24 * s, pal.body, pal.shade, pal.highlight, 5 * s);
    }

    // Spherical 3D-shaded Head
    const headY = -hBody - 24 * s + bob;
    const hr = 17 * s;
    const headG = ctx.createRadialGradient(-5 * s, headY - 6 * s, 2 * s, 0, headY, hr);
    if (heroId === 0) {
      headG.addColorStop(0, "#ffffff");
      headG.addColorStop(0.65, "#e2e8f0");
      headG.addColorStop(1, "#64748b");
    } else {
      headG.addColorStop(0, "#ffedd5");
      headG.addColorStop(0.65, "#fdba74");
      headG.addColorStop(1, "#c2410c");
    }
    ctx.fillStyle = headG;
    ctx.beginPath();
    ctx.arc(0, headY, hr, 0, Math.PI * 2);
    ctx.fill();

    // 3D Helmet Visor / Hair / Blindfold
    if (heroId === 0) {
      const vg = ctx.createLinearGradient(-10 * s, headY - 7 * s, 10 * s, headY + 7 * s);
      vg.addColorStop(0, "#e0f2fe");
      vg.addColorStop(0.35, "#38bdf8");
      vg.addColorStop(1, "#0c4a6e");
      ctx.fillStyle = vg;
      ctx.beginPath();
      ctx.roundRect(-11 * s, headY - 6 * s, 22 * s, 12 * s, 6 * s);
      ctx.fill();
      // Specular glint on visor
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.beginPath();
      ctx.ellipse(-4 * s, headY - 3 * s, 4 * s, 2 * s, -0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (heroId === 1) {
      ctx.fillStyle = pal.hair;
      ctx.beginPath();
      ctx.moveTo(-18 * s, headY - 1 * s);
      ctx.lineTo(-12 * s, headY - 22 * s);
      ctx.lineTo(-2 * s, headY - 15 * s);
      ctx.lineTo(6 * s, headY - 24 * s);
      ctx.lineTo(18 * s, headY - 2 * s);
      ctx.closePath();
      ctx.fill();
      // Headband
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(-15 * s, headY - 6 * s, 30 * s, 5 * s);
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(-6 * s, headY - 5 * s, 12 * s, 3.5 * s);
    } else if (heroId === 2) {
      const hg = ctx.createRadialGradient(-4 * s, headY - 14 * s, 2 * s, 0, headY - 4 * s, 18 * s);
      hg.addColorStop(0, "#ffffff");
      hg.addColorStop(1, "#cbd5e1");
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(0, headY - 4 * s, 17 * s, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(-15 * s, headY - 5 * s, 30 * s, 8 * s);
    } else {
      ctx.fillStyle = pal.hair;
      ctx.beginPath();
      ctx.moveTo(-16 * s, headY + 1 * s);
      ctx.lineTo(-13 * s, headY - 20 * s);
      ctx.lineTo(-1 * s, headY - 17 * s);
      ctx.lineTo(12 * s, headY - 21 * s);
      ctx.lineTo(16 * s, headY + 1 * s);
      ctx.closePath();
      ctx.fill();
    }

    // Active ability aura ring
    if (abilityTimer > 0) {
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, -hBody * 0.52, 40 * s + Math.sin(timeSec * 14) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3D translucent glass shield sphere
    if (shield) {
      const sg = ctx.createRadialGradient(-10 * s, -hBody * 0.8, 4 * s, 0, -hBody * 0.55, 42 * s);
      sg.addColorStop(0, "rgba(224,242,254,0.45)");
      sg.addColorStop(0.7, "rgba(56,189,248,0.18)");
      sg.addColorStop(1, "rgba(56,189,248,0.55)");
      ctx.fillStyle = sg;
      ctx.strokeStyle = "#7dd3fc";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -hBody * 0.55, 42 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  // 3D Perspective-extruded obstacles
  drawObstacle(world, obs) {
    const ctx = this.ctx;
    const p = this.project(obs.lane - 1, obs.z);
    const s = p.scale;
    const w = 66 * s;
    const sideDir = obs.lane === 0 ? 1 : obs.lane === 2 ? -1 : 1;

    ctx.save();
    if (obs.kind === 1) {
      // 3D LOW barrier (jump over)
      this.drawBox3D(p.x - w * 0.5, p.y - 34 * s, w, 34 * s, 14 * s, sideDir, world.lowColor, world.lowTop, world.lowSide);
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.fillRect(p.x - w * 0.42, p.y - 26 * s, w * 0.84, Math.max(2, 6 * s));
    } else if (obs.kind === 2) {
      // 3D HIGH overhead beam (slide under)
      this.drawBox3D(p.x - w * 0.52, p.y - 84 * s, w * 1.04, 34 * s, 14 * s, sideDir, world.highColor, world.highTop, world.highSide);
      ctx.fillStyle = "#334155";
      ctx.fillRect(p.x - w * 0.48, p.y - 50 * s, 7 * s, 50 * s);
      ctx.fillRect(p.x + w * 0.48 - 7 * s, p.y - 50 * s, 7 * s, 50 * s);
    } else if (obs.kind === 3) {
      // Deep 3D GAP pit (jump over)
      ctx.fillStyle = world.gapColor;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - 4 * s, w * 0.58, 18 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f43f5e";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else if (obs.kind === 4) {
      // 3D MOVING faceted hazard prism
      ctx.fillStyle = world.moveColor;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 60 * s);
      ctx.lineTo(p.x + w * 0.46, p.y);
      ctx.lineTo(p.x - w * 0.46, p.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = world.moveSide;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 60 * s);
      ctx.lineTo(p.x + w * 0.46, p.y);
      ctx.lineTo(p.x + 2 * s, p.y + 4 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = world.moveTop;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 60 * s);
      ctx.lineTo(p.x - w * 0.14, p.y - 12 * s);
      ctx.lineTo(p.x - w * 0.46, p.y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 3D metallic spinning coins, faceted gems & glowing power-up orbs
  drawItem(it, timeSec) {
    const ctx = this.ctx;
    const bob = Math.sin(timeSec * 6 + it.z * 0.2) * 0.14;
    const p = this.project(it.lane - 1, it.z, 0.55 + bob);
    const s = p.scale;

    ctx.save();
    if (it.kind === 1) {
      // Spinning 3D gold coin
      const spinW = Math.max(0.28, Math.abs(Math.cos(timeSec * 4 + it.z * 0.25)));
      ctx.fillStyle = "#b45309";
      ctx.beginPath();
      ctx.ellipse(p.x + 2 * s, p.y, 13 * s * spinW, 13 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      const cg = ctx.createRadialGradient(p.x - 3 * s, p.y - 4 * s, 1, p.x, p.y, 13 * s);
      cg.addColorStop(0, "#fef9c3");
      cg.addColorStop(0.6, "#fbbf24");
      cg.addColorStop(1, "#d97706");
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 13 * s * spinW, 13 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (it.kind === 2) {
      // Faceted 3D cyan gem
      ctx.fillStyle = "#0891b2";
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 18 * s);
      ctx.lineTo(p.x + 13 * s, p.y);
      ctx.lineTo(p.x, p.y + 18 * s);
      ctx.lineTo(p.x - 13 * s, p.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#a5f3fc";
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 18 * s);
      ctx.lineTo(p.x, p.y);
      ctx.lineTo(p.x - 13 * s, p.y);
      ctx.closePath();
      ctx.fill();
    } else {
      const col = it.kind === 3 ? "#ec4899" : it.kind === 4 ? "#22c55e" : "#38bdf8";
      const lbl = it.kind === 3 ? "M" : it.kind === 4 ? "⚡" : "🛡";
      const og = ctx.createRadialGradient(p.x - 4 * s, p.y - 5 * s, 2, p.x, p.y, 17 * s);
      og.addColorStop(0, "#ffffff");
      og.addColorStop(0.45, col);
      og.addColorStop(1, "#0f172a");
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 16 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = `bold ${Math.max(10, Math.round(14 * s))}px system-ui`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(lbl, p.x, p.y);
    }
    ctx.restore();
  }

  drawParticles(dt) {
    const ctx = this.ctx;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 320 * dt;
      ctx.globalAlpha = pt.life / pt.maxLife;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  renderRun(snap, dt, timeSec) {
    const world = WORLDS[snap.world] || WORLDS[0];
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.86;
    }

    this.drawBackground(world, dt, snap.speed, timeSec);

    const sortedItems = [...snap.items].sort((a, b) => b.z - a.z);
    const sortedObs = [...snap.obstacles].sort((a, b) => b.z - a.z);
    for (const obs of sortedObs) this.drawObstacle(world, obs);
    for (const it of sortedItems) this.drawItem(it, timeSec);

    this.drawHero(
      snap.laneX,
      snap.y,
      snap.hero,
      snap.sliding,
      snap.shield,
      snap.abilityTimer,
      snap.invuln,
      timeSec
    );

    if (snap.stuntActive) {
      const cx = this.width * 0.5;
      const cy = this.height * 0.44;
      const barW = Math.min(280, this.width * 0.72);
      ctx.fillStyle = "rgba(15,23,42,0.88)";
      ctx.beginPath();
      ctx.roundRect(cx - barW * 0.5 - 16, cy - 42, barW + 32, 86, 16);
      ctx.fill();

      ctx.fillStyle = "#fde047";
      ctx.font = "bold 16px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(`${world.stuntLabel}! TAP (${snap.stuntTapsDone}/${snap.stuntTapsNeeded})`, cx, cy - 16);

      ctx.fillStyle = "#334155";
      ctx.fillRect(cx - barW * 0.5, cy + 4, barW, 18);
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(cx - barW * 0.25, cy + 4, barW * 0.5, 18);
      const nx = cx - barW * 0.5 + snap.stuntWindowPos * barW;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(nx - 4, cy - 2, 8, 30);
    }

    this.drawParticles(dt);
    ctx.restore();
  }

  renderBoss(snap, heroId, dt, timeSec) {
    const world = WORLDS[snap.bossId] || WORLDS[0];
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.86;
    }

    this.drawBackground(world, dt, 24, timeSec);

    // Volumetric 3D Boss monolith near horizon
    const bp = this.project(snap.bossLane - 1, 78, 0.35 + Math.sin(timeSec * 3.5) * 0.16);
    const bs = bp.scale * 2.2;
    const bw = 88 * bs;
    const bh = 78 * bs;
    ctx.save();
    this.drawBox3D(
      bp.x - bw * 0.5,
      bp.y - bh - 20,
      bw,
      bh,
      20 * bs,
      snap.bossLane === 0 ? 1 : -1,
      snap.openingActive ? "#22c55e" : world.bossColor,
      snap.openingActive ? "#86efac" : world.bossTop,
      snap.openingActive ? "#166534" : world.bossSide
    );
    // Boss glowing eyes
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(bp.x - bw * 0.28, bp.y - bh * 0.72 - 20, bw * 0.19, bh * 0.18);
    ctx.fillRect(bp.x + bw * 0.09, bp.y - bh * 0.72 - 20, bw * 0.19, bh * 0.18);
    ctx.fillStyle = snap.openingActive ? "#fde047" : "#ffffff";
    ctx.fillRect(bp.x - bw * 0.22, bp.y - bh * 0.67 - 20, bw * 0.09, bh * 0.09);
    ctx.fillRect(bp.x + bw * 0.13, bp.y - bh * 0.67 - 20, bw * 0.09, bh * 0.09);
    ctx.restore();

    if (snap.openingActive) {
      const pNear = this.project(snap.openingLane - 1, 2);
      const pFar = this.project(snap.openingLane - 1, 78);
      ctx.strokeStyle = "rgba(34,197,94,0.9)";
      ctx.fillStyle = "rgba(34,197,94,0.22)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(pFar.x - 16, pFar.y);
      ctx.lineTo(pFar.x + 16, pFar.y);
      ctx.lineTo(pNear.x + 48, pNear.y);
      ctx.lineTo(pNear.x - 48, pNear.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#86efac";
      ctx.font = "bold 16px system-ui";
      ctx.textAlign = "center";
      ctx.fillText("TAP / JUMP TO STRIKE!", this.width * 0.5, this.height * 0.42);
    }

    const sorted = [...snap.hazards].sort((a, b) => b.z - a.z);
    for (const hz of sorted) {
      this.drawObstacle(world, { lane: hz.lane, z: hz.z, kind: hz.kind === 3 ? 4 : hz.kind });
    }

    this.drawHero(
      snap.laneX,
      snap.y,
      heroId,
      snap.sliding,
      snap.shield,
      snap.abilityTimer,
      snap.invuln,
      timeSec
    );

    this.drawParticles(dt);
    ctx.restore();
  }
}
