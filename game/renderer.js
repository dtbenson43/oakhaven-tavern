// Oakhaven Canvas 2D Renderer — Pre-baked Terrain, Y-Sorted Pixel Sprites, Plumbob, Lighting & Ambient Particles

import { TILE_SIZE, WORLD_W, WORLD_H, ZONES } from "./mapData.js";

const CHAR_PIXEL_SCALE = 2.05; // 64px sprite (~24px tall hero) -> ~49px tall on 64px tile!

export class TownRenderer {
  constructor(canvas, map, assets) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.map = map;
    this.assets = assets;
    this.clock = 0;

    // Offscreen pre-baked static map canvas (ground + overlay + static wall decor)
    this.staticCanvas = document.createElement("canvas");
    this.staticCanvas.width = WORLD_W;
    this.staticCanvas.height = WORLD_H;
    this.staticCtx = this.staticCanvas.getContext("2d");
    this.rebakeStaticMap();

    // Quarter-res offscreen lightmap canvas for smooth night darkness with warm carved light pools!
    this.lightScale = 0.25;
    this.lightCanvas = document.createElement("canvas");
    this.lightCanvas.width = Math.ceil(WORLD_W * this.lightScale);
    this.lightCanvas.height = Math.ceil(WORLD_H * this.lightScale);
    this.lightCtx = this.lightCanvas.getContext("2d");

    // Ambient environmental particles (fireflies, golden ginkgo leaves, campfire sparks, cellar bubbles)
    this.particles = [];
    this._seedAmbientParticles();
  }

  rebakeStaticMap() {
    this._bakeStaticMap();
  }

  _bakeStaticMap() {
    const ctx = this.staticCtx;
    ctx.clearRect(0, 0, WORLD_W, WORLD_H);

    // 1. Base ground tiles
    for (let r = 0; r < this.map.rows; r++) {
      for (let c = 0; c < this.map.cols; c++) {
        const img = this.assets.get(this.map.ground[r][c]);
        if (img) {
          ctx.drawImage(img, c * TILE_SIZE, r * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        }
      }
    }

    // 2. Tile overlays (carpet, bridge, fences)
    for (let r = 0; r < this.map.rows; r++) {
      for (let c = 0; c < this.map.cols; c++) {
        const key = this.map.overlay[r][c];
        if (!key) continue;
        const img = this.assets.get(key);
        if (img) {
          ctx.drawImage(img, c * TILE_SIZE, r * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        }
      }
    }

    // 3. Subtle outer drop shadows around buildings so cutaway walls pop off the meadow!
    ctx.save();
    ctx.fillStyle = "rgba(10, 8, 6, 0.24)";
    for (const z of [ZONES.tavern, ZONES.forge, ZONES.study]) {
      const bx = z.x1 * TILE_SIZE;
      const by = z.y1 * TILE_SIZE;
      const bw = (z.x2 - z.x1 + 1) * TILE_SIZE;
      const bh = (z.y2 - z.y1 + 1) * TILE_SIZE;
      ctx.fillRect(bx + 10, by + bh, bw - 8, 12);
      ctx.fillRect(bx + bw, by + 10, 12, bh);
    }
    ctx.restore();

    // 4. Static wall-mounted decor (windows, banners/flags)
    for (const prop of this.map.props) {
      if (prop.layer === "wall" && !prop.animKeys) {
        const img = this.assets.get(prop.key);
        if (img) {
          ctx.drawImage(img, prop.x - prop.w / 2, prop.y - prop.h, prop.w, prop.h);
        }
      }
    }

    // 5. Static floor decals (flowers, stones, stools, cellar ladder, rune pad)
    for (const prop of this.map.props) {
      if (prop.layer === "floor") {
        const img = this.assets.get(prop.key);
        if (img) {
          ctx.drawImage(img, prop.x - prop.w / 2, prop.y - prop.h / 2, prop.w, prop.h);
        }
      }
    }
  }

  _seedAmbientParticles() {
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
    // Embers from campfire (18, 17.4) & forge (9.45, 7.55)
    for (let i = 0; i < 18; i++) {
      const isForge = i < 7;
      this.particles.push({
        kind: "ember",
        originX: (isForge ? 9.45 : 18.0) * TILE_SIZE,
        originY: (isForge ? 7.55 : 17.1) * TILE_SIZE,
        x: 0,
        y: 0,
        life: Math.random(),
        speed: 0.45 + Math.random() * 0.4,
        drift: (Math.random() - 0.5) * 18,
      });
    }
    // Mysterious emerald bubbles rising from the tavern cellar grate (22.5, 6.5)!
    for (let i = 0; i < 9; i++) {
      this.particles.push({
        kind: "bubble",
        originX: 22.5 * TILE_SIZE,
        originY: 6.55 * TILE_SIZE,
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

    // 1. Pre-baked terrain & cutaway architecture
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.staticCanvas, 0, 0);

    // 2. Subtle animated river shimmer ripples (cols 2..4)
    this._drawRiverShimmer(ctx);

    // 3. Animated wall torches
    for (const prop of this.map.props) {
      if (prop.layer === "wall" && prop.animKeys) {
        const frameIdx = Math.floor(this.clock * (prop.animFps || 8)) % prop.animKeys.length;
        const img = this.assets.get(prop.animKeys[frameIdx]);
        if (img) {
          ctx.drawImage(img, prop.x - prop.w / 2, prop.y - prop.h, prop.w, prop.h);
        }
      }
    }

    // 4. Mysterious emerald cellar bubbles over the iron grate
    this._drawCellarBubbles(ctx, state.director.actIndex);

    // 5. Build Y-Sorted Draw Queue (Props + Characters + VFX)
    const drawList = [];

    for (const prop of this.map.props) {
      if (prop.layer !== "prop") continue;
      drawList.push({
        sortY: prop.y + (prop.sortOffset || 0),
        draw: () => this._drawProp(ctx, prop, state.hoveredProp === prop, state.selectedProp === prop),
      });
    }

    for (const ch of state.chars) {
      if (!ch.visible) continue;
      drawList.push({
        sortY: ch.y + 4,
        draw: () =>
          this._drawCharacter(
            ctx,
            ch,
            state.selectedChar === ch,
            state.hoveredChar === ch
          ),
      });
    }

    for (const fx of state.director.vfxList) {
      drawList.push({
        sortY: fx.y + 18,
        draw: () => this._drawVfx(ctx, fx),
      });
    }

    for (const proj of state.director.projectiles) {
      drawList.push({
        sortY: proj.y + 30,
        draw: () => this._drawProjectile(ctx, proj),
      });
    }

    drawList.sort((a, b) => a.sortY - b.sortY);
    for (const item of drawList) item.draw();

    // 6. Combat & Ambient particles (sparks, shockwaves, smoke, ale splashes, confetti, leaves, fireflies)
    this._drawCombatParticles(ctx, state.director.particles);
    this._drawAmbientParticles(ctx, state.lighting?.nightness ?? 0.35);

    // 7. Dynamic Evening-to-Midnight Darkness Lightmap & Warm Flickering Torch/Spell Halos!
    this._drawLighting(ctx, state);

    // 8. World-space Floating UI (Sims Plumbob, Hover Nameplates, Speech & Thought Bubbles, Callouts)
    this._drawWorldOverlays(ctx, state, camera.zoom);

    // 9. Build Mode Grid, Walkability Overlay & Tile/Prop Placement Ghost!
    if (state.editor && state.editor.active) {
      this._drawEditorOverlay(ctx, state.editor);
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
        ctx.lineTo(c * TILE_SIZE, WORLD_H);
      }
      for (let r = 0; r <= this.map.rows; r++) {
        ctx.moveTo(0, r * TILE_SIZE);
        ctx.lineTo(WORLD_W, r * TILE_SIZE);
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
                  smart_dirt: "m_tile_3",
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

  _drawRiverShimmer(ctx) {
    ctx.save();
    ctx.strokeStyle = "rgba(180, 228, 255, 0.22)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 20; i++) {
      const rx = (2.6 + (i % 3) * 0.52) * TILE_SIZE;
      const ry = ((i * 92 + this.clock * 22) % (WORLD_H - 40)) + 20;
      if (ry > 13.7 * TILE_SIZE && ry < 16.5 * TILE_SIZE) continue; // under bridge
      ctx.beginPath();
      ctx.moveTo(rx - 7, ry);
      ctx.quadraticCurveTo(rx, ry + Math.sin(this.clock * 3 + i) * 3, rx + 7, ry);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawCellarBubbles(ctx, actIndex) {
    const intensity = actIndex === 1 || actIndex === 2 ? 1.0 : 0.55;
    ctx.save();
    // Soft green glow inside the cellar grate
    const gx = 22.5 * TILE_SIZE;
    const gy = 6.5 * TILE_SIZE;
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
    lights.push({ x: 17.8 * TILE_SIZE, y: 8.0 * TILE_SIZE, r: 340, color: "255, 194, 118", intensity: 0.22 * flicker, punch: 0.65 });

    for (const fx of state.director.vfxList) {
      if (!fx.glow) continue;
      lights.push({ x: fx.x, y: fx.y, r: fx.glow.radius, color: fx.glow.color, intensity: fx.glow.intensity, punch: 0.95 });
    }
    for (const p of state.director.projectiles) {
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
      ctx.drawImage(this.lightCanvas, 0, 0, WORLD_W, WORLD_H);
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
    for (const ft of state.director.floatingTexts) {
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
