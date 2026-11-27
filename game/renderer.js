// Oakhaven Canvas 2D Renderer — Pre-baked Terrain, Y-Sorted Pixel Sprites, Plumbob, Lighting, Ambient Particles & Debug Overlays

import { TILE_SIZE, ZONES, isMeadowWaterKey } from "./mapData.js";
import {
  SUB_TILE,
  DEFAULT_CHAR_FOOT_RADIUS,
  getPropCollider,
  getPropSortY,
  isPointClear,
  auditCharacterPropOverlaps,
} from "./collision.js";

const CHAR_PIXEL_SCALE = 2.05; // 64px sprite (~24px tall hero) -> ~49px tall on 64px tile!

// Architectural wall tile classifiers for automatic 2.5D Y-sorted wall occlusion!
// Elevated walls sort at their true ground base (frieze = r+1, upper brick = r+2, cutaway cap = r+3),
// so rocks, trees, and NPCs behind a wall automatically tuck behind it while props in front draw over it.
const UPPER_BRICK_RE = /^(c_tile_(5|6|7|8|21)|d_tile_(5|6|7|8))$/;
const LOWER_FRIEZE_RE = /^(c_tile_(9|10|11|12|22)|d_tile_(9|10|11|12))$/;
const WALL_CAP_RE = /^(c_tile_(1|2|3|4|37|39|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81)|d_tile_(1|2|3|4|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|72|73|74|75|76|77|78|79))$/;

function getWallTileSortY(key, r) {
  if (!key) return null;
  if (LOWER_FRIEZE_RE.test(key)) return (r + 1) * TILE_SIZE;
  if (UPPER_BRICK_RE.test(key)) return (r + 2) * TILE_SIZE;
  if (WALL_CAP_RE.test(key)) return (r + 3) * TILE_SIZE;
  return null;
}

function isWaterTileKey(key) {
  if (!key) return false;
  if (isMeadowWaterKey(key)) return true;
  if (key.startsWith("g_tile_")) {
    const n = Number(key.slice(7));
    return n >= 50 && n <= 84 && n !== 54 && n !== 72;
  }
  return false;
}

export class TownRenderer {
  constructor(canvas, map, assets) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.map = map;
    this.assets = assets;
    this.clock = 0;

    this.worldW = map.cols * TILE_SIZE;
    this.worldH = map.rows * TILE_SIZE;
    this.wallTiles = []; // Precomputed elevated wall tiles sorted dynamically against props & NPCs!
    this.waterBounds = null; // Tight bounding box covering all water tiles for pixel-exact masking
    this.bridgeWakes = [];   // Automatically detected bridge spans over water for downstream wakes

    // Offscreen pre-baked water base layer (rendered UNDER animated water FX)
    this.waterCanvas = document.createElement("canvas");
    this.waterCanvas.width = this.worldW;
    this.waterCanvas.height = this.worldH;
    this.waterCtx = this.waterCanvas.getContext("2d", { willReadFrequently: true });

    // Tight offscreen pixel mask & FX buffer so animated water particles draw ONLY on water pixels & UNDER every non-water tile/overlay!
    this.waterMaskCanvas = document.createElement("canvas");
    this.waterMaskCtx = this.waterMaskCanvas.getContext("2d");
    this.waterFxCanvas = document.createElement("canvas");
    this.waterFxCtx = this.waterFxCanvas.getContext("2d");

    // Offscreen pre-baked static map canvas (all non-water ground + bridges/carpets/fences + floor decals — renders ABOVE water FX!)
    this.staticCanvas = document.createElement("canvas");
    this.staticCanvas.width = this.worldW;
    this.staticCanvas.height = this.worldH;
    this.staticCtx = this.staticCanvas.getContext("2d");
    this.rebakeStaticMap();

    // Quarter-res offscreen lightmap canvas for smooth night darkness with warm carved light pools!
    this.lightScale = 0.25;
    this.lightCanvas = document.createElement("canvas");
    this.lightCanvas.width = Math.ceil(this.worldW * this.lightScale);
    this.lightCanvas.height = Math.ceil(this.worldH * this.lightScale);
    this.lightCtx = this.lightCanvas.getContext("2d");

    // Ambient environmental particles (fireflies, golden ginkgo leaves, campfire sparks, cellar bubbles)
    this.particles = [];
    this._seedAmbientParticles();
  }

  setMap(map) {
    this.map = map;
    this.worldW = map.cols * TILE_SIZE;
    this.worldH = map.rows * TILE_SIZE;
    if (this.staticCanvas.width !== this.worldW || this.staticCanvas.height !== this.worldH) {
      this.waterCanvas.width = this.worldW;
      this.waterCanvas.height = this.worldH;
      this.staticCanvas.width = this.worldW;
      this.staticCanvas.height = this.worldH;
      this.lightCanvas.width = Math.ceil(this.worldW * this.lightScale);
      this.lightCanvas.height = Math.ceil(this.worldH * this.lightScale);
    }
    this.rebakeStaticMap();
    this.particles = [];
    this._seedAmbientParticles();
  }

  rebakeStaticMap() {
    this._bakeStaticMap();
  }

  _bakeStaticMap() {
    const wCtx = this.waterCtx;
    const ctx = this.staticCtx;
    wCtx.clearRect(0, 0, this.worldW, this.worldH);
    ctx.clearRect(0, 0, this.worldW, this.worldH);
    this.wallTiles = [];
    this.bridgeWakes = [];

    let minWC = this.map.cols, maxWC = -1, minWR = this.map.rows, maxWR = -1;

    // 1. Split ground terrain tiles cleanly: water tiles -> waterCanvas; non-water flat terrain -> staticCanvas; elevated walls -> wallTiles!
    for (let r = 0; r < this.map.rows; r++) {
      for (let c = 0; c < this.map.cols; c++) {
        const key = this.map.ground[r][c];
        const wallSortY = getWallTileSortY(key, r);
        if (wallSortY !== null) {
          this.wallTiles.push({ c, r, key, sortY: wallSortY });
          continue;
        }
        const img = this.assets.get(key);
        if (!img) continue;
        if (isWaterTileKey(key)) {
          wCtx.drawImage(img, c * TILE_SIZE, r * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          if (c < minWC) minWC = c;
          if (c > maxWC) maxWC = c;
          if (r < minWR) minWR = r;
          if (r > maxWR) maxWR = r;
        } else {
          ctx.drawImage(img, c * TILE_SIZE, r * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        }
      }
    }

    // 1b. Build pixel-exact blue-water alpha mask inside waterBounds so animated river particles NEVER spill onto banks, grass, or dirt!
    if (maxWC >= minWC && maxWR >= minWR) {
      const bx = minWC * TILE_SIZE;
      const by = minWR * TILE_SIZE;
      const bw = (maxWC - minWC + 1) * TILE_SIZE;
      const bh = (maxWR - minWR + 1) * TILE_SIZE;
      this.waterBounds = { x: bx, y: by, w: bw, h: bh, minC: minWC, maxC: maxWC, minR: minWR, maxR: maxWR };
      this.waterMaskCanvas.width = bw;
      this.waterMaskCanvas.height = bh;
      this.waterFxCanvas.width = bw;
      this.waterFxCanvas.height = bh;

      const src = wCtx.getImageData(bx, by, bw, bh);
      const mask = this.waterMaskCtx.createImageData(bw, bh);
      const sd = src.data;
      const md = mask.data;
      for (let i = 0; i < sd.length; i += 4) {
        const r = sd[i], g = sd[i + 1], b = sd[i + 2], a = sd[i + 3];
        if (a > 20 && b >= r + 6 && b > 60 && b >= g - 10) {
          md[i] = 255; md[i + 1] = 255; md[i + 2] = 255; md[i + 3] = 255;
        }
      }
      this.waterMaskCtx.putImageData(mask, 0, 0);
    } else {
      this.waterBounds = null;
    }

    // 2. Tile overlays (bridges, carpets, fences) baked ON staticCanvas so they sit cleanly ABOVE animated water FX!
    for (let r = 0; r < this.map.rows; r++) {
      let spanStart = -1;
      for (let c = 0; c < this.map.cols; c++) {
        const key = this.map.overlay[r][c];
        if (key) {
          const img = this.assets.get(key);
          if (img) {
            ctx.drawImage(img, c * TILE_SIZE, r * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          }
        }
        // Auto-detect horizontal bridge spans crossing water tiles so downstream wakes align under every bridge!
        const isBridgeOverWater = key && /^m_bridge_h_(4|5|6)$/.test(key) && isWaterTileKey(this.map.ground[r][c]);
        if (isBridgeOverWater && spanStart < 0) spanStart = c;
        if ((!isBridgeOverWater || c === this.map.cols - 1) && spanStart >= 0) {
          const spanEnd = isBridgeOverWater ? c : c - 1;
          this.bridgeWakes.push({
            x1: spanStart * TILE_SIZE,
            x2: (spanEnd + 1) * TILE_SIZE,
            y: (r + 0.86) * TILE_SIZE,
          });
          spanStart = -1;
        }
      }
    }

    // 3. Subtle outer drop shadows around buildings so cutaway walls pop off the meadow!
    ctx.save();
    ctx.fillStyle = "rgba(10, 8, 6, 0.24)";
    const shadowZones = this.map.buildingZones || (this.map.isSandbox ? [] : [ZONES.tavern, ZONES.forge, ZONES.study]);
    for (const z of shadowZones) {
      const bx = z.x1 * TILE_SIZE;
      const by = z.y1 * TILE_SIZE;
      const bw = (z.x2 - z.x1 + 1) * TILE_SIZE;
      const bh = (z.y2 - z.y1 + 1) * TILE_SIZE;
      ctx.fillRect(bx + 10, by + bh, bw - 8, 12);
      ctx.fillRect(bx + bw, by + 10, 12, bh);
    }
    ctx.restore();

    // 4. Static floor decals (flowers, rocks, stools, keys, rune pad) baked UNDER elevated cutaway walls!
    for (const prop of this.map.props) {
      if (prop.layer === "floor") {
        const img = this.assets.get(prop.key);
        if (img) {
          ctx.save();
          ctx.imageSmoothingEnabled = !prop.pixel;
          ctx.drawImage(img, prop.x - prop.w / 2, prop.y - prop.h / 2, prop.w, prop.h);
          ctx.restore();
        }
      }
    }
  }

  _seedAmbientParticles() {
    if (this.map.isSandbox) {
      // Optional cellar grate bubbles if sandbox defines gratePos
      const gp = this.map.gratePos;
      if (gp) {
        for (let i = 0; i < 8; i++) {
          this.particles.push({
            kind: "bubble",
            originX: gp.col * TILE_SIZE,
            originY: gp.row * TILE_SIZE,
            life: Math.random(),
            speed: 0.35 + Math.random() * 0.35,
            offsetX: (Math.random() - 0.5) * 32,
          });
        }
      }
      return;
    }
    // Fireflies near river & meadow
    for (let i = 0; i < 28; i++) {
      this.particles.push({
        kind: "firefly",
        x: (1.5 + Math.random() * 34) * TILE_SIZE,
        y: (11 + Math.random() * 14) * TILE_SIZE,
        phase: Math.random() * Math.PI * 2,
        speed: 0.4 + Math.random() * 0.6,
        radius: 1.6 + Math.random() * 1.4,
      });
    }
    // Golden ginkgo leaves drifting around the square tree (13.6, 16.4)
    for (let i = 0; i < 14; i++) {
      this.particles.push({
        kind: "leaf",
        x: (12.2 + Math.random() * 3.0) * TILE_SIZE,
        y: (14.2 + Math.random() * 2.8) * TILE_SIZE,
        vx: -8 + Math.random() * 16,
        vy: 10 + Math.random() * 12,
        phase: Math.random() * Math.PI * 2,
        life: Math.random(),
      });
    }
    // Embers from campfire (18, 17.9) & forge (9.45, 7.55)
    for (let i = 0; i < 18; i++) {
      const isForge = i < 7;
      this.particles.push({
        kind: "ember",
        originX: (isForge ? 9.45 : 18.0) * TILE_SIZE,
        originY: (isForge ? 7.55 : 17.9) * TILE_SIZE,
        x: 0,
        y: 0,
        life: Math.random(),
        speed: 0.45 + Math.random() * 0.4,
        drift: (Math.random() - 0.5) * 18,
      });
    }
    // Mysterious emerald bubbles rising from the tavern cellar grate!
    const gp = this.map.gratePos || { col: 22.5, row: 5.5 };
    for (let i = 0; i < 9; i++) {
      this.particles.push({
        kind: "bubble",
        originX: gp.col * TILE_SIZE,
        originY: (gp.row + 0.05) * TILE_SIZE,
        life: Math.random(),
        speed: 0.35 + Math.random() * 0.35,
        offsetX: (Math.random() - 0.5) * 34,
      });
    }
  }

  updateAmbient(dt) {
    this.clock += dt;
    for (const p of this.particles) {
      if (p.kind === "firefly") {
        p.phase += dt * p.speed;
      } else if (p.kind === "leaf") {
        p.life += dt * 0.24;
        p.x += (p.vx + Math.sin(this.clock * 2 + p.phase) * 14) * dt;
        p.y += p.vy * dt;
        if (p.life > 1) {
          p.life = 0;
          p.x = (12.4 + Math.random() * 2.4) * TILE_SIZE;
          p.y = (14.1 + Math.random() * 0.9) * TILE_SIZE;
        }
      } else if (p.kind === "ember") {
        p.life += dt * p.speed;
        if (p.life > 1) p.life = 0;
        p.x = p.originX + Math.sin(p.life * 6 + p.drift) * 8 + p.drift * p.life * 0.5;
        p.y = p.originY - p.life * 52;
      } else if (p.kind === "bubble") {
        p.life += dt * p.speed;
        if (p.life > 1) {
          p.life = 0;
          p.offsetX = (Math.random() - 0.5) * 38;
        }
      }
    }
  }

  render(camera, state) {
    const { ctx, canvas } = this;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = canvas.width / dpr;
    const vh = canvas.height / dpr;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Rich dark woodland backdrop outside map bounds
    ctx.fillStyle = "#162115";
    ctx.fillRect(0, 0, vw, vh);

    // Apply camera transform
    ctx.translate(vw / 2, vh / 2);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);

    // 1. Pre-baked water terrain -> Animated water FX masked strictly to water pixels -> Non-water terrain, bridges & overlays ABOVE water!
    ctx.imageSmoothingEnabled = true;
    if (this.waterBounds) {
      ctx.drawImage(this.waterCanvas, 0, 0);
      this._drawRiverShimmer(ctx, state.lighting?.nightness ?? 0.35);
    }
    ctx.drawImage(this.staticCanvas, 0, 0);

    // 3. Mysterious emerald cellar bubbles over the iron grate
    if (!this.map.isSandbox || this.map.gratePos) {
      this._drawCellarBubbles(ctx, state.director?.actIndex ?? 0);
    }

    // 4. Explicit `zLayer: "behindWall"` props (always tucked behind all elevated walls)
    for (const prop of this.map.props) {
      if (prop.zLayer === "behindWall") {
        this._drawProp(ctx, prop, state.hoveredProp === prop, state.selectedProp === prop);
      }
    }

    // 5. Unified 2.5D Y-Sorted Draw Queue (Elevated Walls + Wall Decor + Props + Characters + VFX)
    // Secondary `zIndex` breaks ties cleanly: wallTiles (-2) < props/chars (0) < wall-mounted decor (+2)
    const drawList = [];

    for (const wt of this.wallTiles) {
      const img = this.assets.get(wt.key);
      if (!img) continue;
      drawList.push({
        sortY: wt.sortY,
        zIndex: -2,
        draw: () => {
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(img, wt.c * TILE_SIZE, wt.r * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        },
      });
    }

    for (const prop of this.map.props) {
      if (prop.layer === "floor" || prop.zLayer === "behindWall" || prop.zLayer === "aboveWall") continue;
      if (prop.layer === "wall") {
        // Wall-mounted decor sorts immediately ON TOP OF its own wall face (+1px),
        // while remaining properly BEHIND foreground courtyard props & NPCs!
        const wallBaseY = (Math.floor(prop.y / TILE_SIZE) + 1) * TILE_SIZE + 1;
        drawList.push({
          sortY: wallBaseY + (prop.sortOffset || 0),
          zIndex: (prop.zIndex || 0) + 2,
          draw: () => this._drawProp(ctx, prop, state.hoveredProp === prop, state.selectedProp === prop),
        });
        continue;
      }
      if (prop.layer === "prop") {
        drawList.push({
          sortY: getPropSortY(prop),
          zIndex: prop.zIndex || 0,
          draw: () => this._drawProp(ctx, prop, state.hoveredProp === prop, state.selectedProp === prop),
        });
      }
    }

    for (const ch of state.chars) {
      if (!ch.visible) continue;
      drawList.push({
        sortY: ch.y + 4,
        zIndex: 0,
        draw: () =>
          this._drawCharacter(
            ctx,
            ch,
            state.selectedChar === ch,
            state.hoveredChar === ch
          ),
      });
    }

    for (const fx of state.director?.vfxList || []) {
      drawList.push({
        sortY: fx.y + 18,
        zIndex: 1,
        draw: () => this._drawVfx(ctx, fx),
      });
    }

    for (const proj of state.director?.projectiles || []) {
      drawList.push({
        sortY: proj.y + 30,
        zIndex: 1,
        draw: () => this._drawProjectile(ctx, proj),
      });
    }

    drawList.sort((a, b) => a.sortY - b.sortY || (a.zIndex || 0) - (b.zIndex || 0));
    for (const item of drawList) item.draw();

    // 5b. Explicit `zLayer: "aboveWall"` props (always rendered above walls & characters)
    for (const prop of this.map.props) {
      if (prop.zLayer === "aboveWall") {
        this._drawProp(ctx, prop, state.hoveredProp === prop, state.selectedProp === prop);
      }
    }

    // 6. Combat & Ambient particles (sparks, shockwaves, smoke, ale splashes, confetti, leaves, fireflies)
    if (state.director?.particles) this._drawCombatParticles(ctx, state.director.particles);
    this._drawAmbientParticles(ctx, state.lighting?.nightness ?? 0.35);

    // 7. Dynamic Evening-to-Midnight Darkness Lightmap & Warm Flickering Torch/Spell Halos!
    this._drawLighting(ctx, state);

    // 8. World-space Floating UI (Sims Plumbob, Hover Nameplates, Speech & Thought Bubbles, Callouts)
    this._drawWorldOverlays(ctx, state, camera.zoom);

    // 9. Build Mode Grid, Walkability Overlay & Tile/Prop Placement Ghost!
    if (state.editor && state.editor.active) {
      this._drawEditorOverlay(ctx, state.editor);
    }

    // 10. Sandbox / Developer Debug Overlays (colliders, Y-sort lines, half-tile navgrid, NPC paths & clip alerts)
    if (state.debug) {
      this._drawDebugOverlay(ctx, state);
    }

    ctx.restore();
  }

  _drawDebugOverlay(ctx, state) {
    const dbg = state.debug;
    ctx.save();

    // 1. Half-tile (32px) prop-aware walkability grid
    if (dbg.walkable) {
      const useLegacy = Boolean(this.map.disablePropCollisions);
      const step = useLegacy ? TILE_SIZE : SUB_TILE;
      const cols = Math.floor(this.worldW / step);
      const rows = Math.floor(this.worldH / step);
      for (let sr = 0; sr < rows; sr++) {
        for (let sc = 0; sc < cols; sc++) {
          const cx = (sc + 0.5) * step;
          const cy = (sr + 0.5) * step;
          const ok = useLegacy
            ? Boolean(this.map.walkable[sr]?.[sc])
            : isPointClear(this.map, cx, cy, 11.5);
          ctx.fillStyle = ok ? "rgba(75, 215, 138, 0.13)" : "rgba(235, 78, 78, 0.28)";
          ctx.fillRect(sc * step + 1, sr * step + 1, step - 2, step - 2);
        }
      }
    }

    // 2. Crisp 64px tile grid + coordinate labels
    if (dbg.grid) {
      ctx.strokeStyle = "rgba(255, 240, 200, 0.18)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let c = 0; c <= this.map.cols; c++) {
        ctx.moveTo(c * TILE_SIZE, 0);
        ctx.lineTo(c * TILE_SIZE, this.worldH);
      }
      for (let r = 0; r <= this.map.rows; r++) {
        ctx.moveTo(0, r * TILE_SIZE);
        ctx.lineTo(this.worldW, r * TILE_SIZE);
      }
      ctx.stroke();

      ctx.font = "600 10px ui-monospace, monospace";
      ctx.fillStyle = "rgba(255, 244, 210, 0.55)";
      for (let r = 0; r < this.map.rows; r++) {
        for (let c = 0; c < this.map.cols; c++) {
          ctx.fillText(`${c},${r}`, c * TILE_SIZE + 4, r * TILE_SIZE + 12);
        }
      }
    }

    // 3. Prop pixel colliders (amber AABBs) & Y-sort baselines (cyan lines)
    if (dbg.colliders || dbg.sortLines) {
      for (const prop of this.map.props) {
        if (dbg.colliders) {
          const box = getPropCollider(prop);
          if (box) {
            ctx.fillStyle = "rgba(255, 178, 46, 0.22)";
            ctx.strokeStyle = "rgba(255, 198, 72, 0.92)";
            ctx.lineWidth = 1.6;
            ctx.fillRect(box.x1, box.y1, box.x2 - box.x1, box.y2 - box.y1);
            ctx.strokeRect(box.x1, box.y1, box.x2 - box.x1, box.y2 - box.y1);
          }
        }
        if (dbg.sortLines && prop.layer === "prop") {
          const sy = getPropSortY(prop);
          ctx.strokeStyle = prop.sortOffset ? "rgba(110, 232, 255, 0.72)" : "rgba(76, 208, 255, 0.85)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(prop.x - prop.w * 0.45, sy);
          ctx.lineTo(prop.x + prop.w * 0.45, sy);
          ctx.stroke();
        }
      }
    }

    // 4. Waypoints / Seat slots
    if (dbg.waypoints && state.waypoints) {
      for (const [name, wp] of Object.entries(state.waypoints)) {
        const wx = wp.col * TILE_SIZE;
        const wy = wp.row * TILE_SIZE;
        ctx.fillStyle = "rgba(122, 216, 255, 0.88)";
        ctx.beginPath();
        ctx.arc(wx, wy, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = "600 9px ui-monospace, monospace";
        ctx.fillStyle = "rgba(210, 244, 255, 0.9)";
        ctx.fillText(name, wx + 6, wy + 3);
      }
    }

    // 5. Character foot circles, personal-space rings, live A* paths & live overlap violation alerts!
    if (dbg.chars) {
      const violations = auditCharacterPropOverlaps(state.chars || [], this.map, 2.0);
      const violatingIds = new Set(violations.map((v) => v.charId));

      for (const ch of state.chars || []) {
        if (!ch.visible) continue;
        // Live A* path
        if (ch.path && ch.path.length > 0) {
          ctx.save();
          ctx.strokeStyle = "rgba(255, 224, 118, 0.85)";
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(ch.x, ch.y);
          for (const pt of ch.path) {
            ctx.lineTo(pt.col * TILE_SIZE, pt.row * TILE_SIZE);
          }
          ctx.stroke();
          ctx.restore();
        }

        // Personal-space radius
        if (ch.bodyRadius > 0) {
          ctx.strokeStyle = "rgba(96, 178, 255, 0.45)";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(ch.x, ch.y, ch.bodyRadius, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Foot collision circle
        const footR = Math.min(DEFAULT_CHAR_FOOT_RADIUS, Math.max(9, (ch.bodyRadius || 16) * 0.78));
        const isBad = violatingIds.has(ch.id);
        ctx.fillStyle = isBad ? "rgba(255, 42, 146, 0.42)" : "rgba(98, 245, 138, 0.26)";
        ctx.strokeStyle = isBad ? "#ff2a92" : "#62f58a";
        ctx.lineWidth = isBad ? 2.6 : 1.5;
        ctx.beginPath();
        ctx.arc(ch.x, ch.y, footR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Foot Y-sort baseline tick
        ctx.strokeStyle = "#62f58a";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ch.x - 16, ch.y + 4);
        ctx.lineTo(ch.x + 16, ch.y + 4);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  _drawEditorOverlay(ctx, ed) {
    ctx.save();

    // 1. Optional Walkability NavGrid overlay (green = walkable, red = blocked)
    if (ed.showWalkable || ed.layer === "walkable") {
      for (let r = 0; r < this.map.rows; r++) {
        for (let c = 0; c < this.map.cols; c++) {
          const ok = this.map.walkable[r][c];
          ctx.fillStyle = ok ? "rgba(75, 209, 140, 0.16)" : "rgba(228, 93, 93, 0.34)";
          ctx.fillRect(c * TILE_SIZE + 2, r * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        }
      }
    }

    // 2. Crisp tile grid lines
    if (ed.showGrid) {
      ctx.strokeStyle = "rgba(255, 240, 205, 0.14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let c = 0; c <= this.map.cols; c++) {
        ctx.moveTo(c * TILE_SIZE, 0);
        ctx.lineTo(c * TILE_SIZE, this.worldH);
      }
      for (let r = 0; r <= this.map.rows; r++) {
        ctx.moveTo(0, r * TILE_SIZE);
        ctx.lineTo(this.worldW, r * TILE_SIZE);
      }
      ctx.stroke();
    }

    // 3. Hover preview cursor (ghost tile or ghost prop! Skip when Pan hand tool is active)
    if (ed.tool !== "pan" && ed.inBounds(ed.hoverCol, ed.hoverRow)) {
      const c = ed.hoverCol;
      const r = ed.hoverRow;

      if (ed.layer === "prop" && ed.tool === "paint" && ed.selectedProp) {
        const tpl = ed.selectedProp;
        const snapX = Math.round(ed.hoverWorldX / (TILE_SIZE / 2)) * (TILE_SIZE / 2);
        const snapY = Math.round(ed.hoverWorldY / (TILE_SIZE / 2)) * (TILE_SIZE / 2);
        const img = this.assets.get(tpl.key);
        if (img) {
          ctx.save();
          ctx.globalAlpha = 0.72;
          ctx.imageSmoothingEnabled = !tpl.pixel;
          const dy = tpl.layer === "floor" ? snapY - tpl.h / 2 : snapY - tpl.h;
          ctx.drawImage(img, snapX - tpl.w / 2, dy, tpl.w, tpl.h);
          ctx.restore();
        }
        ctx.strokeStyle = "#f5d896";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(snapX, snapY, 6, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const size = ed.tool === "fill" || ed.tool === "eyedropper" || ed.layer === "prop" ? 1 : ed.brushSize;
        const gx = c * TILE_SIZE;
        const gy = r * TILE_SIZE;
        const gw = size * TILE_SIZE;
        const gh = size * TILE_SIZE;

        // Ghost tile texture preview
        if (ed.tool === "paint" && ed.layer !== "walkable") {
          const previewKey =
            ed.activeTab === "smart"
              ? ({
                  smart_grass: "m_tile_5",
                  smart_dirt: "m_tile_10",
                  smart_water: "m_tile_59",
                  smart_grave: "g_tile_5",
                  smart_stone: "c_tile_16",
                  smart_dark_stone: "d_tile_16",
                  smart_carpet: "c_tile_92",
                }[ed.selectedSmart] || "m_tile_5")
              : ed.selectedTile;
          const img = this.assets.get(previewKey);
          if (img) {
            ctx.save();
            ctx.globalAlpha = 0.58;
            for (let dr = 0; dr < size; dr++) {
              for (let dc = 0; dc < size; dc++) {
                if (ed.inBounds(c + dc, r + dr)) {
                  ctx.drawImage(img, (c + dc) * TILE_SIZE, (r + dr) * TILE_SIZE, TILE_SIZE, TILE_SIZE);
                }
              }
            }
            ctx.restore();
          }
        }

        const strokeColor =
          ed.tool === "erase"
            ? "#e45d5d"
            : ed.tool === "eyedropper"
            ? "#6bb6f5"
            : ed.layer === "walkable"
            ? ed.walkBrushValue
              ? "#4bd18c"
              : "#e45d5d"
            : "#f5d896";

        ctx.fillStyle = `${strokeColor}22`;
        ctx.fillRect(gx, gy, gw, gh);
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(gx + 1.2, gy + 1.2, gw - 2.4, gh - 2.4);
      }

      // Crisp coordinate pill just above hovered cell
      this._drawNameTag(ctx, c * TILE_SIZE + TILE_SIZE / 2, r * TILE_SIZE - 4, `${c}, ${r}`);
    }

    ctx.restore();
  }

  _drawRiverShimmer(mainCtx, nightness = 0.35) {
    const wb = this.waterBounds;
    if (!wb) return;

    const t = this.clock;
    const ctx = this.waterFxCtx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, wb.w, wb.h);
    // Work in world coordinates inside the tight water FX buffer — final mask trims strictly to blue water pixels!
    ctx.translate(-wb.x, -wb.y);

    const riverLeft = wb.x;
    const riverRight = wb.x + wb.w;
    const riverW = wb.w;

    // 0. Scrolling caustic-texture parallax layer (makes the water surface itself visibly flow downstream!)
    const waterImg = this.assets.get("m_tile_59");
    if (waterImg) {
      ctx.save();
      const scrollY = (t * 32) % TILE_SIZE;
      const swayX = Math.sin(t * 1.1) * 4.5;
      ctx.globalAlpha = 0.36;
      for (let r = wb.minR - 1; r <= wb.maxR + 1; r++) {
        for (let c = wb.minC - 1; c <= wb.maxC + 1; c++) {
          ctx.drawImage(waterImg, c * TILE_SIZE + swayX, r * TILE_SIZE + scrollY, TILE_SIZE, TILE_SIZE);
        }
      }
      ctx.restore();
    }

    // 1. Delicate continuous wavy current threads (subtle sunlit/deep flow lines across full water span!)
    const threadCount = Math.max(4, Math.round(riverW / 32));
    for (let i = 0; i < threadCount; i++) {
      const u = (i + 0.5) / threadCount;
      const cx = riverLeft + u * riverW;
      const distFromCenter = Math.abs(u - 0.5) * 2;
      const light = i % 3 !== 1;
      const speed = 62 - distFromCenter * 28;
      const amp = 4.0 + (1 - distFromCenter) * 2.2;
      const phase = i * 1.37;

      ctx.lineCap = "round";
      ctx.lineWidth = light ? 3.0 : 4.2;
      ctx.strokeStyle = light
        ? `rgba(175, 232, 255, ${0.14 - nightness * 0.04})`
        : `rgba(12, 42, 98, ${0.13 + nightness * 0.04})`;
      ctx.setLineDash([28, 36]);
      ctx.lineDashOffset = -(t * speed);
      ctx.beginPath();
      for (let y = wb.y - 16; y <= wb.y + wb.h + 16; y += 24) {
        const x = cx + Math.sin(y * 0.016 - t * 1.6 + phase) * amp;
        if (y === wb.y - 16) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // 2. Crisp downstream whitewater flow streaks (center channel runs ~1.6x faster than banks!)
    ctx.lineCap = "round";
    const streakCount = Math.max(40, Math.round((wb.w * wb.h) / 4400));
    for (let i = 0; i < streakCount; i++) {
      const u = ((i * 0.6180339887) % 1);
      const xBase = riverLeft + u * riverW;
      const distFromCenter = Math.abs(u - 0.5) * 2;
      const speed = 82 - distFromCenter * 34 + (i % 5) * 4;
      const len = 16 + (1 - distFromCenter) * 22 + (i % 4) * 3;
      const span = wb.h + 80;
      const y = wb.y + (((i * 63.7 + t * speed) % span) - 40);
      const sway = Math.sin(t * 2.6 + i * 1.7) * 2.5;
      const pulse = 0.45 + 0.55 * Math.sin(t * 2.5 + i * 2.1);
      const alpha = (0.22 + (1 - distFromCenter) * 0.18) * pulse * (1 - nightness * 0.22);

      ctx.strokeStyle = i % 3 === 0
        ? `rgba(235, 250, 255, ${alpha})`
        : `rgba(176, 232, 255, ${alpha * 0.92})`;
      ctx.lineWidth = i % 4 === 0 ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(xBase + sway * 0.4, y - len * 0.5);
      ctx.quadraticCurveTo(xBase + sway, y, xBase + sway * 0.2, y + len * 0.5);
      ctx.stroke();
    }

    // 3. Soft horizontal wave crests riding the downstream current
    const waveCount = Math.max(16, Math.round((wb.w * wb.h) / 13000));
    for (let i = 0; i < waveCount; i++) {
      const u = ((i * 0.381966 + 0.13) % 1);
      const rx = riverLeft + u * riverW;
      const speed = 44 + (i % 4) * 7;
      const ry = wb.y + (((i * 89 + t * speed) % (wb.h + 40)) - 20);
      const w = 7 + (i % 3) * 3.5;
      const wave = Math.sin(t * 3.4 + i * 1.3) * 2.6;
      ctx.strokeStyle = `rgba(210, 242, 255, ${0.24 - nightness * 0.06})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(rx - w, ry);
      ctx.quadraticCurveTo(rx, ry + wave, rx + w, ry);
      ctx.stroke();
    }

    // 4. Lively shoreline lapping foam wisps hugging both outer riverbanks
    const shoreWisps = 34;
    for (let i = 0; i < shoreWisps; i++) {
      const isEast = i % 2 === 1;
      const lap = Math.sin(t * 2.6 + i * 1.9) * 2.8;
      const sx = isEast ? riverRight - 19 - lap : riverLeft + 19 + lap;
      const sy = wb.y + (((i * 61 + t * 24) % (wb.h + 40)) - 20);
      const len = 10 + (i % 3) * 5;
      const a = (0.18 + 0.16 * Math.sin(t * 2.2 + i)) * (1 - nightness * 0.2);
      ctx.strokeStyle = `rgba(232, 248, 255, ${a})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(sx, sy - len * 0.5);
      ctx.quadraticCurveTo(sx + (isEast ? -2 : 2), sy, sx, sy + len * 0.5);
      ctx.stroke();
    }

    // 5. Bridge under-deck shadow + frothy whitewater wakes emerging cleanly FROM UNDERNEATH every bridge!
    for (const br of this.bridgeWakes) {
      const bw = br.x2 - br.x1;
      const shadowGrad = ctx.createLinearGradient(0, br.y, 0, br.y + 30);
      shadowGrad.addColorStop(0, "rgba(8, 22, 46, 0.40)");
      shadowGrad.addColorStop(1, "rgba(8, 22, 46, 0)");
      ctx.fillStyle = shadowGrad;
      ctx.fillRect(br.x1, br.y, bw, 30);

      for (let i = 0; i < 8; i++) {
        const cycle = ((t * 0.85 + i * 0.125) % 1);
        const wx = br.x1 + 14 + ((i + 0.5) / 8) * Math.max(20, bw - 28);
        const wy = br.y + 4 + cycle * 64;
        const fade = Math.sin(cycle * Math.PI);
        const spread = 3 + cycle * 6;
        ctx.strokeStyle = `rgba(230, 248, 255, ${0.38 * fade})`;
        ctx.lineWidth = 2.1 * (1 - cycle * 0.45);
        ctx.beginPath();
        ctx.moveTo(wx - spread, wy - 4);
        ctx.quadraticCurveTo(wx, wy + 3, wx + spread, wy - 4);
        ctx.stroke();

        ctx.fillStyle = `rgba(238, 251, 255, ${0.42 * fade})`;
        ctx.beginPath();
        ctx.arc(wx + Math.sin(t * 4 + i) * 3, wy + 5, 1.8 * (1 - cycle * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 6. Sunlit / moonlit twinkling specular glints & tiny drifting leaves riding continuously beneath bridges!
    const glintCount = Math.max(14, Math.round((wb.w * wb.h) / 17000));
    for (let i = 0; i < glintCount; i++) {
      const u = ((i * 0.754877 + 0.09) % 1);
      const gx = riverLeft + u * riverW;
      const gy = wb.y + (((i * 113 + t * (48 - Math.abs(u - 0.5) * 24)) % (wb.h + 30)) - 15);
      const tw = Math.pow(Math.max(0, Math.sin(t * 3.8 + i * 2.7)), 3);
      if (tw > 0.12) {
        ctx.fillStyle = nightness > 0.45
          ? `rgba(206, 236, 255, ${tw * 0.72})`
          : `rgba(255, 250, 224, ${tw * 0.82})`;
        this._drawStarShape(ctx, gx, gy, 2.2 + tw * 2.6, t * 0.8 + i);
      }
    }

    for (let i = 0; i < 7; i++) {
      const u = 0.18 + ((i * 0.37) % 0.64);
      const speed = 52 - Math.abs(u - 0.5) * 22;
      const ly = wb.y + (((i * 255 + t * speed) % (wb.h + 40)) - 20);
      const lx = riverLeft + u * riverW + Math.sin(t * 1.8 + i * 2.3) * 7;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(t * 1.1 + i * 1.7);
      ctx.strokeStyle = "rgba(210, 240, 255, 0.28)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.5, 3.2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = i % 2 === 0 ? "rgba(136, 198, 86, 0.84)" : "rgba(232, 196, 86, 0.86)";
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.4, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 7. Pixel-exact alpha mask: keep ONLY pixels that lie strictly on open blue water!
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(this.waterMaskCanvas, 0, 0);
    ctx.restore();

    // Blit masked animated water FX directly over waterCanvas (and strictly UNDER staticCanvas bridges/land!)
    mainCtx.drawImage(this.waterFxCanvas, wb.x, wb.y);
  }

  _drawCellarBubbles(ctx, actIndex) {
    const intensity = actIndex === 1 || actIndex === 2 ? 1.0 : 0.55;
    ctx.save();
    // Soft green glow inside the cellar grate
    const gp = this.map.gratePos || { col: 22.5, row: 6.5 };
    const gx = gp.col * TILE_SIZE;
    const gy = gp.row * TILE_SIZE;
    const pulse = 0.22 + Math.sin(this.clock * 3.2) * 0.1;
    const grad = ctx.createRadialGradient(gx, gy, 4, gx, gy, 46);
    grad.addColorStop(0, `rgba(92, 240, 154, ${pulse * intensity})`);
    grad.addColorStop(1, "rgba(92, 240, 154, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(gx, gy, 46, 0, Math.PI * 2);
    ctx.fill();

    for (const p of this.particles) {
      if (p.kind !== "bubble") continue;
      const alpha = Math.sin(p.life * Math.PI) * 0.72 * intensity;
      const r = 2.4 + p.life * 3.2;
      const bx = p.originX + p.offsetX + Math.sin(p.life * 5) * 4;
      const by = p.originY - p.life * 34;
      ctx.fillStyle = `rgba(125, 255, 178, ${alpha})`;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawProp(ctx, prop, isHovered, isSelected) {
    let key = prop.key;
    if (prop.animKeys) {
      const idx = Math.floor(this.clock * (prop.animFps || 8)) % prop.animKeys.length;
      key = prop.animKeys[idx];
    }
    const img = this.assets.get(key);
    if (!img) return;

    // Interactive highlight ring on ground
    if (prop.interactive && (isHovered || isSelected)) {
      ctx.save();
      ctx.strokeStyle = isSelected ? "#eab85c" : "rgba(245, 216, 150, 0.72)";
      ctx.lineWidth = isSelected ? 2.6 : 2;
      ctx.fillStyle = "rgba(234, 184, 92, 0.14)";
      ctx.beginPath();
      ctx.ellipse(prop.x, prop.y - 4, prop.w * 0.56, prop.w * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.imageSmoothingEnabled = !prop.pixel;
    ctx.drawImage(img, prop.x - prop.w / 2, prop.y - prop.h, prop.w, prop.h);
    ctx.restore();

    // Subtle sparkle glint on interactive clues (Chest / Lever / Ale Keg)
    if (prop.interactive && prop.interactive.clueId) {
      const sp = 0.5 + 0.5 * Math.sin(this.clock * 4 + prop.x);
      ctx.save();
      ctx.fillStyle = `rgba(255, 236, 158, ${0.35 + sp * 0.55})`;
      const sx = prop.x + prop.w * 0.22;
      const sy = prop.y - prop.h * 0.72 - sp * 4;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 5);
      ctx.lineTo(sx + 2, sy - 2);
      ctx.lineTo(sx + 5, sy);
      ctx.lineTo(sx + 2, sy + 2);
      ctx.lineTo(sx, sy + 5);
      ctx.lineTo(sx - 2, sy + 2);
      ctx.lineTo(sx - 5, sy);
      ctx.lineTo(sx - 2, sy - 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  _drawCharacter(ctx, ch, isSelected, isHovered) {
    const clip = ch.getActiveClip(this.assets);
    if (!clip || !clip.img) return;

    const rawFrame = Math.floor(ch.animTime * clip.fps);
    const frameIdx = clip.loop ? rawFrame % clip.frames : Math.min(clip.frames - 1, rawFrame);
    const col = frameIdx % clip.cols;
    const row = Math.floor(frameIdx / clip.cols);

    // Ground selection / hover halo
    if (isSelected || isHovered) {
      const moodColor = ch.mood.color;
      ctx.save();
      ctx.strokeStyle = isSelected ? moodColor : "rgba(255, 240, 200, 0.65)";
      ctx.lineWidth = isSelected ? 2.5 : 1.6;
      ctx.fillStyle = isSelected ? `${moodColor}28` : "rgba(255, 240, 200, 0.12)";
      const pulse = isSelected ? 1 + Math.sin(this.clock * 5) * 0.06 : 1;
      ctx.beginPath();
      ctx.ellipse(ch.x, ch.y, 20 * pulse, 10 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Soft contact shadow directly pinned under measured feet!
    ctx.save();
    const shadowW = ch.isFlying ? 11 : ch.sprite === "golem" ? 21 : ch.sprite === "orc" ? 16 : 13;
    const shadowH = ch.isFlying ? 5 : ch.sprite === "golem" ? 8.5 : 6;
    const shadowAlpha = ch.isFlying ? 0.22 : 0.34;
    ctx.fillStyle = `rgba(8, 6, 5, ${shadowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(ch.x, ch.y, shadowW, shadowH, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp nearest-neighbor pixel-art sprite anchored accurately at feet pivot (px, py)
    const scale = CHAR_PIXEL_SCALE;
    const dw = clip.fw * scale;
    const dh = clip.fh * scale;
    const hoverBob = ch.isFlying ? Math.sin(this.clock * 6 + ch.bobPhase) * 4 - 12 : 0;
    const dx = Math.round(ch.x - clip.px * scale);
    const dy = Math.round(ch.y - clip.py * scale + hoverBob);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (ch.hitFlash > 0) {
      ctx.filter = "brightness(2.2) contrast(1.15)";
    }
    ctx.drawImage(
      clip.img,
      col * clip.fw,
      row * clip.fh,
      clip.fw,
      clip.fh,
      dx,
      dy,
      dw,
      dh
    );
    ctx.restore();

    // Circling comic stars when dazed from a tavern wallop!
    if (ch.dazedTimer > 0) {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const a = this.clock * 7 + (i * Math.PI * 2) / 3;
        const sx = ch.x + Math.cos(a) * 16;
        const sy = ch.y - 54 + Math.sin(a) * 5 + hoverBob;
        ctx.fillStyle = i % 2 === 0 ? "#ffe77a" : "#ffffff";
        this._drawStarShape(ctx, sx, sy, 4.2, a);
      }
      ctx.restore();
    }
  }

  _drawProjectile(ctx, p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.imageSmoothingEnabled = false;

    if (p.kind === "arrow") {
      const img = this.assets.get("arrow_right");
      if (img) {
        const s = 1.9;
        ctx.drawImage(img, (-img.width * s) / 2, (-img.height * s) / 2, img.width * s, img.height * s);
      }
    } else if (p.kind === "fireball") {
      // Glowing blazing fireball core + rotated tail
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
      grad.addColorStop(0, "#fff8c8");
      grad.addColorStop(0.4, "#ff9d3b");
      grad.addColorStop(0.8, "rgba(255, 78, 22, 0.7)");
      grad.addColorStop(1, "rgba(255, 60, 10, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fffbe0";
      ctx.beginPath();
      ctx.ellipse(2, 0, 9, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === "magic") {
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.45, "#7be0ff");
      grad.addColorStop(0.85, "rgba(130, 110, 255, 0.6)");
      grad.addColorStop(1, "rgba(110, 120, 255, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      this._drawStarShape(ctx, 0, 0, 8, p.age * 10);
    } else if (p.kind === "sonic") {
      const clip = this.assets.clips.vfx?.bat_sonic;
      if (clip && clip.img) {
        const fi = Math.floor(p.age * clip.fps) % clip.frames;
        const s = 1.6;
        ctx.drawImage(clip.img, fi * clip.fw, 0, clip.fw, clip.fh, (-clip.fw * s) / 2, (-clip.fh * s) / 2, clip.fw * s, clip.fh * s);
      }
    }
    ctx.restore();
  }

  _drawCombatParticles(ctx, particles) {
    if (!particles || particles.length === 0) return;
    ctx.save();
    for (const pt of particles) {
      const t = pt.life / pt.maxLife;
      const alpha = Math.max(0, 1 - t);

      if (pt.kind === "ring") {
        ctx.strokeStyle = `rgba(${pt.rgb}, ${alpha * 0.85})`;
        ctx.lineWidth = Math.max(1, 3.8 * (1 - t));
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.kind === "spark") {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = pt.size * (1 - t * 0.4);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - (pt.vx || 0) * 0.045, pt.y - (pt.vy || 0) * 0.045);
        ctx.stroke();
      } else if (pt.kind === "smoke") {
        ctx.fillStyle = `rgba(${pt.rgb}, ${alpha * 0.55})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (0.65 + t * 0.9), 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === "droplet") {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (1 - t * 0.35), 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === "star") {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        this._drawStarShape(ctx, pt.x, pt.y, pt.size * (1 - t * 0.3), pt.rot + t * 4);
      } else if (pt.kind === "confetti") {
        ctx.save();
        ctx.globalAlpha = Math.min(1, alpha * 1.4);
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        ctx.fillRect(-pt.size, -pt.size * 0.5, pt.size * 2, pt.size);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  _drawStarShape(ctx, x, y, r, rot = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.3, -r * 0.3);
    ctx.lineTo(r, 0);
    ctx.lineTo(r * 0.3, r * 0.3);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.3, r * 0.3);
    ctx.lineTo(-r, 0);
    ctx.lineTo(-r * 0.3, -r * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawVfx(ctx, fx) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (fx.type === "atlas") {
      const clip = this.assets.clips.vfx?.[fx.clipKey];
      if (clip && clip.img) {
        const frameIdx = Math.min(clip.frames - 1, Math.floor(fx.time * clip.fps));
        const dw = clip.fw * fx.scale;
        const dh = clip.fh * fx.scale;
        ctx.drawImage(
          clip.img,
          frameIdx * clip.fw,
          0,
          clip.fw,
          clip.fh,
          fx.x - clip.px * fx.scale,
          fx.y - clip.py * fx.scale,
          dw,
          dh
        );
      }
    } else if (fx.type === "frames") {
      const idx = Math.min(fx.count, Math.floor(fx.time * fx.fps) + 1);
      const img = this.assets.get(`${fx.prefix}${idx}`);
      if (img) {
        const dw = img.width * fx.scale;
        const dh = img.height * fx.scale;
        ctx.drawImage(img, fx.x - dw / 2, fx.y - 48 * fx.scale, dw, dh);
      }
    } else if (fx.type === "arrow") {
      const img = this.assets.get(fx.key);
      if (img) {
        const dw = img.width * fx.scale;
        const dh = img.height * fx.scale;
        ctx.drawImage(img, fx.x - dw / 2, fx.y - dh / 2, dw, dh);
      }
    }
    ctx.restore();
  }

  _drawAmbientParticles(ctx, nightness = 0.35) {
    ctx.save();
    for (const p of this.particles) {
      if (p.kind === "leaf") {
        const alpha = Math.sin(p.life * Math.PI) * 0.85;
        ctx.fillStyle = `rgba(246, 206, 78, ${alpha})`;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, 3.8, 2.1, p.life * 5 + p.phase, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "ember") {
        const alpha = (1 - p.life) * 0.85;
        ctx.fillStyle = `rgba(255, ${150 + Math.floor((1 - p.life) * 90)}, 60, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.8 * (1 - p.life * 0.5), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "firefly") {
        // Fireflies gradually emerge and glow brighter as evening deepens!
        const nightVis = Math.max(0.08, Math.min(1, nightness * 1.2));
        const fx = p.x + Math.sin(p.phase * 1.3) * 24;
        const fy = p.y + Math.cos(p.phase * 0.9) * 16;
        const glow = (0.25 + 0.75 * (0.5 + 0.5 * Math.sin(p.phase * 3.1))) * nightVis;
        ctx.fillStyle = `rgba(235, 255, 145, ${glow * 0.92})`;
        ctx.beginPath();
        ctx.arc(fx, fy, p.radius * (0.85 + nightness * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  _drawLighting(ctx, state) {
    const lt = state.lighting || { r: 18, g: 20, b: 42, alpha: 0.22, nightness: 0.35 };
    const inBuild = Boolean(state.editor && state.editor.active);
    const darkAlpha = inBuild ? Math.min(0.24, lt.alpha) : lt.alpha;
    const nightness = lt.nightness;
    const flicker = 0.93 + 0.07 * Math.sin(this.clock * 11.5) * Math.cos(this.clock * 5.7);

    // Collect all active light sources (torches, chandeliers, campfires, runes, spells, projectiles)
    const lights = [];
    for (const prop of this.map.props) {
      if (!prop.glow) continue;
      const g = prop.glow;
      const r = g.radius * (0.96 + 0.04 * Math.sin(this.clock * 7 + prop.x));
      const gy = prop.layer === "floor" ? prop.y : prop.y - prop.h * 0.55;
      lights.push({ x: prop.x, y: gy, r, color: g.color, intensity: g.intensity * flicker, punch: 0.85 });
    }
    // Gentle warm interior tavern ambiance so the main hall stays inviting even at deep midnight
    const amb = this.map.ambientCenter || { x: 18.0 * TILE_SIZE, y: 8.0 * TILE_SIZE, r: 340 };
    lights.push({ x: amb.x, y: amb.y, r: amb.r, color: "255, 194, 118", intensity: 0.22 * flicker, punch: 0.65 });

    for (const fx of state.director?.vfxList || []) {
      if (!fx.glow) continue;
      lights.push({ x: fx.x, y: fx.y, r: fx.glow.radius, color: fx.glow.color, intensity: fx.glow.intensity, punch: 0.95 });
    }
    for (const p of state.director?.projectiles || []) {
      const col = p.kind === "fireball" ? "255, 138, 42" : p.kind === "magic" ? "110, 210, 255" : p.kind === "sonic" ? "196, 128, 255" : null;
      if (!col) continue;
      const r = p.kind === "fireball" ? 140 : 90;
      lights.push({ x: p.x, y: p.y, r, color: col, intensity: 0.7, punch: 0.92 });
    }

    // 1. Render smooth darkness lightmap with carved warm pools around every flame & spell!
    if (darkAlpha > 0.015) {
      const lctx = this.lightCtx;
      const s = this.lightScale;
      const lw = this.lightCanvas.width;
      const lh = this.lightCanvas.height;

      lctx.save();
      lctx.globalCompositeOperation = "source-over";
      lctx.clearRect(0, 0, lw, lh);
      lctx.fillStyle = `rgba(${lt.r}, ${lt.g}, ${lt.b}, ${darkAlpha})`;
      lctx.fillRect(0, 0, lw, lh);

      // Carve light pools cleanly out of the night darkness
      lctx.globalCompositeOperation = "destination-out";
      for (const L of lights) {
        const lx = L.x * s;
        const ly = L.y * s;
        const lr = L.r * s * (1.05 + nightness * 0.25);
        const grad = lctx.createRadialGradient(lx, ly, lr * 0.08, lx, ly, lr);
        grad.addColorStop(0, `rgba(0, 0, 0, ${L.punch})`);
        grad.addColorStop(0.55, `rgba(0, 0, 0, ${L.punch * 0.48})`);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        lctx.fillStyle = grad;
        lctx.beginPath();
        lctx.arc(lx, ly, lr, 0, Math.PI * 2);
        lctx.fill();
      }
      lctx.restore();

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.lightCanvas, 0, 0, this.worldW, this.worldH);
      ctx.restore();
    }

    // 2. Additive warm torchlight, hearth & spell glows (bloom richer as evening turns to night!)
    const glowScale = 0.55 + nightness * 0.65;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const L of lights) {
      const inten = Math.min(0.92, L.intensity * glowScale);
      const grad = ctx.createRadialGradient(L.x, L.y, 6, L.x, L.y, L.r);
      grad.addColorStop(0, `rgba(${L.color}, ${inten})`);
      grad.addColorStop(0.5, `rgba(${L.color}, ${inten * 0.36})`);
      grad.addColorStop(1, `rgba(${L.color}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(L.x, L.y, L.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawWorldOverlays(ctx, state, zoom) {
    // 1. Sims Plumbob above selected character!
    if (state.selectedChar && state.selectedChar.visible) {
      this._drawPlumbob(ctx, state.selectedChar);
    }

    // 2. Subtle hover nameplate (for character or interactive prop)
    if (state.hoveredChar && state.hoveredChar !== state.selectedChar && state.hoveredChar.visible) {
      this._drawNameTag(ctx, state.hoveredChar.x, state.hoveredChar.y - 62, state.hoveredChar.name);
    } else if (state.hoveredProp && state.hoveredProp.interactive) {
      this._drawNameTag(ctx, state.hoveredProp.x, state.hoveredProp.y - state.hoveredProp.h - 10, state.hoveredProp.interactive.title);
    }

    // 3. Thought icon bubbles, AI Thinking clouds & Speech bubbles!
    // Only show speech/thought bubbles when reasonably readable (zoom >= 0.52)
    if (zoom >= 0.52) {
      for (const ch of state.chars) {
        if (!ch.visible) continue;
        if (ch.isThinking) {
          this._drawThinkingCloud(ctx, ch, state.selectedChar === ch);
        } else if (ch.speech) {
          this._drawSpeechBubble(ctx, ch, state.selectedChar === ch);
        } else if (ch.thoughtIcon) {
          this._drawThoughtIcon(ctx, ch, state.selectedChar === ch);
        }
      }
    }

    // 4. Floating event callouts ("CLANG!", "⚡ WARP!", etc.)
    ctx.save();
    ctx.font = "700 13px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "center";
    for (const ft of state.director?.floatingTexts || []) {
      const alpha = Math.max(0, 1 - ft.life / ft.maxLife);
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(18, 12, 8, 0.9)";
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  _drawPlumbob(ctx, ch) {
    const bob = Math.sin(this.clock * 4.2) * 4;
    const cx = ch.x;
    const cy = ch.y - 72 + bob;
    const color = ch.mood.color;

    ctx.save();
    // Soft glow behind crystal
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 22);
    grad.addColorStop(0, `${color}77`);
    grad.addColorStop(1, `${color}00`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fill();

    // Faceted 3D-feel spinning diamond
    const spin = 0.65 + 0.35 * Math.abs(Math.cos(this.clock * 2.2));
    const hw = 9 * spin;
    const hh = 15;

    // Left facet
    ctx.beginPath();
    ctx.moveTo(cx, cy - hh);
    ctx.lineTo(cx - hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    // Right brighter highlight facet
    ctx.beginPath();
    ctx.moveTo(cx, cy - hh);
    ctx.lineTo(cx + hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.closePath();
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    ctx.fill();

    // Crisp rim
    ctx.beginPath();
    ctx.moveTo(cx, cy - hh);
    ctx.lineTo(cx + hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx - hw, cy);
    ctx.closePath();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  _drawNameTag(ctx, x, y, text) {
    ctx.save();
    ctx.font = "600 11px -apple-system, BlinkMacSystemFont, sans-serif";
    const tw = ctx.measureText(text).width;
    const pw = tw + 14;
    const ph = 20;
    const rx = x - pw / 2;
    const ry = y - ph;

    ctx.fillStyle = "rgba(22, 18, 14, 0.88)";
    ctx.strokeStyle = "rgba(234, 184, 92, 0.55)";
    ctx.lineWidth = 1;
    this._roundRect(ctx, rx, ry, pw, ph, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f5e6cc";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, ry + ph / 2 + 0.5);
    ctx.restore();
  }

  _drawThinkingCloud(ctx, ch, hasPlumbob) {
    const bx = ch.x + 18;
    const by = ch.y - (hasPlumbob ? 88 : 66) + Math.sin(this.clock * 3.6 + ch.bobPhase) * 2.5;
    ctx.save();
    ctx.fillStyle = "rgba(25, 22, 34, 0.92)";
    ctx.strokeStyle = "rgba(130, 206, 255, 0.85)";
    ctx.lineWidth = 1.6;
    this._roundRect(ctx, bx - 18, by - 12, 36, 22, 11);
    ctx.fill();
    ctx.stroke();

    // Animated pulsing thinking dots
    for (let i = 0; i < 3; i++) {
      const pulse = 0.4 + 0.6 * Math.max(0, Math.sin(this.clock * 5.2 - i * 0.9));
      ctx.fillStyle = `rgba(154, 224, 255, ${pulse})`;
      ctx.beginPath();
      ctx.arc(bx - 8 + i * 8, by - 1, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawThoughtIcon(ctx, ch, hasPlumbob) {
    const img = this.assets.get(ch.thoughtIcon);
    if (!img) return;
    const bx = ch.x + 18;
    const by = ch.y - (hasPlumbob ? 86 : 64) + Math.sin(this.clock * 3.2 + ch.bobPhase) * 2.5;
    ctx.save();
    ctx.fillStyle = "rgba(252, 246, 232, 0.94)";
    ctx.strokeStyle = "rgba(86, 64, 42, 0.7)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bx, by, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Little thought trail dots
    ctx.beginPath();
    ctx.arc(bx - 10, by + 15, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.imageSmoothingEnabled = false;
    // Crop tightly around centered 22x22 pixel icon inside 48x48 transparent frame!
    ctx.drawImage(img, 13, 13, 22, 22, bx - 11, by - 11, 22, 22);
    ctx.restore();
  }

  _drawSpeechBubble(ctx, ch, hasPlumbob) {
    ctx.save();
    const fade = Math.min(1, ch.speechTimer / 0.45);
    ctx.globalAlpha = fade;

    ctx.font = "600 11.5px -apple-system, BlinkMacSystemFont, sans-serif";
    const maxW = 195;
    const words = ch.speech.split(" ");
    const lines = [];
    let curr = "";
    for (const w of words) {
      const test = curr ? `${curr} ${w}` : w;
      if (ctx.measureText(test).width > maxW && curr) {
        lines.push(curr);
        curr = w;
      } else {
        curr = test;
      }
    }
    if (curr) lines.push(curr);

    const iconImg = ch.thoughtIcon ? this.assets.get(ch.thoughtIcon) : null;
    const iconPad = iconImg ? 24 : 0;
    let textW = 0;
    for (const ln of lines) textW = Math.max(textW, ctx.measureText(ln).width);

    const lineH = 14.5;
    const padX = 10;
    const padY = 6;
    const bw = textW + padX * 2 + iconPad;
    const bh = lines.length * lineH + padY * 2;
    const bx = ch.x - bw / 2;
    const by = ch.y - (hasPlumbob ? 96 : 66) - bh;

    // Warm parchment speech bubble
    ctx.fillStyle = "rgba(252, 245, 229, 0.96)";
    ctx.strokeStyle = "rgba(102, 72, 42, 0.85)";
    ctx.lineWidth = 1.5;
    this._roundRect(ctx, bx, by, bw, bh, 9);
    ctx.fill();
    ctx.stroke();

    // Tail triangle
    ctx.beginPath();
    ctx.moveTo(ch.x - 5, by + bh - 1);
    ctx.lineTo(ch.x, by + bh + 6);
    ctx.lineTo(ch.x + 5, by + bh - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (iconImg) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(iconImg, 13, 13, 22, 22, bx + 7, by + (bh - 18) / 2, 18, 18);
    }

    ctx.fillStyle = "#2b1f14";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, bx + padX + iconPad, by + padY + idx * lineH);
    });
    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // Render live animated pixel portrait into the bottom-left Sims inspector box
  renderPortrait(portraitCanvas, ch) {
    const pctx = portraitCanvas.getContext("2d");
    pctx.clearRect(0, 0, portraitCanvas.width, portraitCanvas.height);
    if (!ch) return;
    const bank = this.assets.clips[ch.sprite];
    const clip = bank?.idle_down;
    if (!clip || !clip.img) return;
    const frameIdx = Math.floor(this.clock * clip.fps) % clip.frames;
    const scale = 1.9;
    const dw = clip.fw * scale;
    const dh = clip.fh * scale;
    pctx.save();
    pctx.imageSmoothingEnabled = false;
    pctx.drawImage(
      clip.img,
      frameIdx * clip.fw,
      0,
      clip.fw,
      clip.fh,
      portraitCanvas.width / 2 - clip.px * scale,
      portraitCanvas.height * 0.86 - clip.py * scale,
      dw,
      dh
    );
    pctx.restore();
  }
}
