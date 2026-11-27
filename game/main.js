// Oakhaven Main Entry — Camera Pan/Zoom, Character Selection, Sims HUD & Main Loop

import { AssetStore } from "./assets.js";
import { createTownMap, LANDMARKS, WAYPOINTS, TILE_SIZE, WORLD_W, WORLD_H } from "./mapData.js";
import { updateAutoDoors } from "./roomBuilder.js";
import { createCharacters, resolveCharacterSeparation } from "./characters.js";
import { TavernEventDirector, CLUE_DEFS } from "./tavernEvent.js";
import { TownRenderer } from "./renderer.js";
import { SoundEngine } from "./audio.js";
import { MapEditor, SMART_BRUSHES, TILE_PALETTES, PROP_TEMPLATES } from "./editor.js";
import { MindBridge } from "../src/bridge/mindBridge.ts";
import { MindUiController } from "../src/bridge/mindUi.ts";

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2.4;

class OakhavenGame {
  constructor() {
    this.canvas = document.getElementById("gameCanvas");
    this.assets = new AssetStore();
    this.sound = new SoundEngine();

    // Camera starts framed cleanly on The Golden Tankard Tavern + Upper Market Square!
    const initZoom = window.innerWidth < 768 ? 0.72 : 1.08;
    this.camera = {
      x: LANDMARKS.tavern.x,
      y: LANDMARKS.tavern.y + (window.innerWidth < 768 ? 40 : 70),
      zoom: initZoom,
      targetX: LANDMARKS.tavern.x,
      targetY: LANDMARKS.tavern.y + (window.innerWidth < 768 ? 40 : 70),
      targetZoom: initZoom,
    };

    this.simSpeed = 1;
    this.gameMinutes = 18 * 60; // Starts at 18:00 Golden Hour and gradually deepens into night
    this.selectedChar = null;
    this.selectedProp = null;
    this.hoveredChar = null;
    this.hoveredProp = null;
    this.following = false;

    // Input & multi-touch state
    this.keys = new Set();
    this.activePointers = new Map(); // pointerId -> { x, y, type }
    this.pinchActive = false;
    this.pinchStartDist = 0;
    this.pinchStartZoom = 1;
    this.pinchLastMidX = 0;
    this.pinchLastMidY = 0;
    this.dragging = false;
    this.painting = false;
    this.dragMoved = false;
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.lastPointerX = 0;
    this.lastPointerY = 0;
    this.lastClickTime = 0;
    this.lastClickedCharId = null;
    this._resetArmUntil = 0;

    this.uiRefs = this._bindDomRefs();
  }

  _bindDomRefs() {
    return {
      loadingOverlay: document.getElementById("loadingOverlay"),
      loadingBarFill: document.getElementById("loadingBarFill"),
      loadingText: document.getElementById("loadingText"),
      clockDisplay: document.getElementById("clockDisplay"),
      eventBanner: document.getElementById("eventBanner"),
      eventActTag: document.getElementById("eventActTag"),
      eventTickerText: document.getElementById("eventTickerText"),
      zoomReadout: document.getElementById("zoomReadout"),
      soundToggleBtn: document.getElementById("soundToggleBtn"),
      buildModeBtn: document.getElementById("buildModeBtn"),
      chronicleToggleBtn: document.getElementById("chronicleToggleBtn"),
      clueCounter: document.getElementById("clueCounter"),

      editorPanel: document.getElementById("editorPanel"),
      editorStatusText: document.getElementById("editorStatusText"),
      editorPalette: document.getElementById("editorPalette"),
      editorWalkBar: document.getElementById("editorWalkBar"),
      collapseEditorBtn: document.getElementById("collapseEditorBtn"),
      closeEditorBtn: document.getElementById("closeEditorBtn"),
      edGridBtn: document.getElementById("edGridBtn"),
      edWalkBtn: document.getElementById("edWalkBtn"),
      edUndoBtn: document.getElementById("edUndoBtn"),
      edRedoBtn: document.getElementById("edRedoBtn"),
      edExportBtn: document.getElementById("edExportBtn"),
      edImportBtn: document.getElementById("edImportBtn"),
      edImportFile: document.getElementById("edImportFile"),
      edResetBtn: document.getElementById("edResetBtn"),
      controlsHint: document.getElementById("controlsHint"),

      inspectorPanel: document.getElementById("inspectorPanel"),
      portraitCanvas: document.getElementById("portraitCanvas"),
      moodBadge: document.getElementById("moodBadge"),
      inspName: document.getElementById("inspName"),
      inspRole: document.getElementById("inspRole"),
      inspTraits: document.getElementById("inspTraits"),
      inspActivity: document.getElementById("inspActivity"),
      inspThought: document.getElementById("inspThought"),
      inspClueBox: document.getElementById("inspClueBox"),
      inspClueText: document.getElementById("inspClueText"),
      nudgeRow: document.getElementById("nudgeRow"),
      followBtn: document.getElementById("followBtn"),
      closeInspectorBtn: document.getElementById("closeInspectorBtn"),

      objectPanel: document.getElementById("objectPanel"),
      objTitle: document.getElementById("objTitle"),
      objSubtitle: document.getElementById("objSubtitle"),
      objDesc: document.getElementById("objDesc"),
      objActions: document.getElementById("objActions"),
      closeObjBtn: document.getElementById("closeObjBtn"),

      chroniclePanel: document.getElementById("chroniclePanel"),
      closeChronicleBtn: document.getElementById("closeChronicleBtn"),
      drawerActBadge: document.getElementById("drawerActBadge"),
      drawerActDesc: document.getElementById("drawerActDesc"),
      actProgressFill: document.getElementById("actProgressFill"),
      advanceActBtn: document.getElementById("advanceActBtn"),
      clueCountDetail: document.getElementById("clueCountDetail"),
      clueList: document.getElementById("clueList"),
      rosterList: document.getElementById("rosterList"),
      toastStack: document.getElementById("toastStack"),
    };
  }

  async init() {
    this._resize();
    window.addEventListener("resize", () => this._resize());

    await this.assets.loadAll((progress) => {
      const pct = Math.round(progress * 100);
      this.uiRefs.loadingBarFill.style.width = `${pct}%`;
      this.uiRefs.loadingText.textContent = `Loading medieval assets… ${pct}%`;
    });

    this.map = createTownMap();
    this.chars = createCharacters();
    this.director = new TavernEventDirector(this.map, this.chars, this.sound, (ev) =>
      this._handleDirectorEvent(ev)
    );
    this.director.scriptedActsEnabled = true;

    // Attach extracted deterministic Mind Engine + Mind Inspector / AI Settings UI
    this.mindBridge = new MindBridge({
      onWorldEvent: () => {
        this._syncEventBanner();
        if (!this.uiRefs.chroniclePanel.classList.contains("hidden")) {
          this.mindUi?.renderWorldFeed();
          this._renderChronicleLists();
        }
      },
      onTrace: () => {
        this.mindUi?.syncStats();
        if (this.selectedChar) this._syncInspector();
        if (!this.uiRefs.chroniclePanel.classList.contains("hidden")) {
          this.mindUi?.renderWorldFeed();
          this._renderChronicleLists();
        }
      },
      onToast: (msg) => this._showToast(msg),
    });
    this.mindBridge.attach(this.map, this.chars, WAYPOINTS, this.sound, this.director);

    this.mindUi = new MindUiController(this.mindBridge, {
      onModeChanged: (mode) => {
        this.director.scriptedActsEnabled = mode === "brawl";
        if (mode === "brawl") {
          this.director.startAct(0, false);
        }
        this._syncEventBanner();
        this._renderChronicleLists();
        if (this.selectedChar) this._syncInspector();
      },
      onShowToast: (msg) => this._showToast(msg),
    });

    this.renderer = new TownRenderer(this.canvas, this.map, this.assets);
    this.editor = new MapEditor(this.map, this.renderer, this.director, (reason) =>
      this._handleEditorChange(reason)
    );
    if (this.editor.loadSavedMapIfPresent()) {
      this._showToast("Loaded your saved custom Oakhaven map!");
    }

    this._setupControls();
    this._setupEditorUI();
    this._renderChronicleLists();
    this._syncEventBanner();

    // Fade out loading screen
    this.uiRefs.loadingOverlay.classList.add("done");

    this._lastFrame = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(window.innerWidth * dpr);
    this.canvas.height = Math.floor(window.innerHeight * dpr);
  }

  _setupControls() {
    // Auto-unlock audio cleanly on first tap/click anywhere on the game (unless user manually muted!)
    const autoUnlockAudio = (e) => {
      if (e.target.closest("#soundToggleBtn")) return;
      if (this.sound.unlockFromGesture()) {
        this._syncSoundBtn();
      }
    };
    window.addEventListener("pointerdown", autoUnlockAudio, { passive: true });
    window.addEventListener("keydown", () => {
      if (this.sound.unlockFromGesture()) this._syncSoundBtn();
    }, { passive: true });

    // Prevent context menu on canvas so right-drag smoothly pans in Build Mode
    this.canvas.addEventListener("contextmenu", (e) => {
      if (this.editor?.active) e.preventDefault();
    });

    // Pointer Pan, Multi-Touch Pinch-Zoom, Click/Tap Selection & Build Mode Painting
    this.canvas.addEventListener("pointerdown", (e) => {
      try { this.canvas.setPointerCapture(e.pointerId); } catch {}
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });

      // Two-finger pinch-zoom + two-finger pan (works in BOTH Live Mode & Build Mode!)
      if (this.activePointers.size === 2) {
        if (this.painting) {
          this.painting = false;
          this.editor.endStroke();
        }
        this.dragging = false;
        this.dragMoved = true;
        this.pinchActive = true;
        this.following = false;
        this.uiRefs.followBtn.classList.remove("active");
        const [p1, p2] = [...this.activePointers.values()];
        this.pinchStartDist = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y));
        this.pinchStartZoom = this.camera.zoom;
        this.pinchLastMidX = (p1.x + p2.x) / 2;
        this.pinchLastMidY = (p1.y + p2.y) / 2;
        return;
      }

      if (this.activePointers.size > 2) return;

      const world = this._screenToWorld(e.clientX, e.clientY);

      if (this.editor?.active) {
        const wantsPan =
          e.button === 2 || e.button === 1 || this.keys.has(" ") || this.editor.tool === "pan";
        if (wantsPan) {
          this.dragging = true;
          this.dragMoved = true;
          this.canvas.classList.add("dragging");
          this.lastPointerX = e.clientX;
          this.lastPointerY = e.clientY;
        } else if (e.button === 0) {
          this.editor.setHover(world.x, world.y);
          if (e.altKey) {
            const prevTool = this.editor.tool;
            this.editor.tool = "eyedropper";
            this.editor.applyAt(world.x, world.y, false);
            this.editor.tool = prevTool === "eyedropper" ? "paint" : prevTool;
            this._syncEditorUI();
          } else {
            this.painting = true;
            this.editor.beginStroke();
            if (this.editor.applyAt(world.x, world.y, false)) {
              this.sound.playSelect();
            }
          }
        }
        return;
      }

      this.dragging = true;
      this.dragMoved = false;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    });

    this.canvas.addEventListener("pointermove", (e) => {
      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
      }

      // Handle live 2-finger pinch zoom & simultaneous pan
      if (this.pinchActive && this.activePointers.size === 2) {
        const [p1, p2] = [...this.activePointers.values()];
        const dist = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y));
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2;

        // Pan by midpoint delta
        const dx = midX - this.pinchLastMidX;
        const dy = midY - this.pinchLastMidY;
        this.camera.targetX -= dx / this.camera.zoom;
        this.camera.targetY -= dy / this.camera.zoom;
        this.camera.x = this.camera.targetX;
        this.camera.y = this.camera.targetY;

        // Zoom toward current pinch midpoint
        const wantZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.pinchStartZoom * (dist / this.pinchStartDist)));
        const before = this._screenToWorld(midX, midY);
        this.camera.zoom = wantZoom;
        this.camera.targetZoom = wantZoom;
        const after = this._screenToWorld(midX, midY);
        this.camera.x += before.x - after.x;
        this.camera.y += before.y - after.y;
        this.camera.targetX = this.camera.x;
        this.camera.targetY = this.camera.y;
        this._clampCamera();

        this.pinchLastMidX = midX;
        this.pinchLastMidY = midY;
        return;
      }

      const world = this._screenToWorld(e.clientX, e.clientY);

      if (this.editor?.active) {
        this.editor.setHover(world.x, world.y);
        if (this.dragging) {
          const dx = e.clientX - this.lastPointerX;
          const dy = e.clientY - this.lastPointerY;
          this.camera.targetX -= dx / this.camera.zoom;
          this.camera.targetY -= dy / this.camera.zoom;
          this.camera.x = this.camera.targetX;
          this.camera.y = this.camera.targetY;
          this._clampCamera();
          this.lastPointerX = e.clientX;
          this.lastPointerY = e.clientY;
        } else if (this.painting) {
          this.editor.applyAt(world.x, world.y, true);
        }
        return;
      }

      if (this.dragging) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        const tapSlop = e.pointerType === "touch" ? 12 : 5;
        if (Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY) > tapSlop) {
          this.dragMoved = true;
          this.canvas.classList.add("dragging");
          this.following = false;
          this.uiRefs.followBtn.classList.remove("active");
        }
        if (this.dragMoved) {
          this.camera.targetX -= dx / this.camera.zoom;
          this.camera.targetY -= dy / this.camera.zoom;
          this.camera.x = this.camera.targetX;
          this.camera.y = this.camera.targetY;
          this._clampCamera();
        }
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      } else if (e.pointerType !== "touch") {
        this._updateHover(world.x, world.y);
      }
    });

    const endDrag = (e) => {
      this.activePointers.delete(e.pointerId);
      if (this.pinchActive) {
        if (this.activePointers.size < 2) {
          this.pinchActive = false;
          if (this.activePointers.size === 1) {
            const [rem] = this.activePointers.values();
            this.lastPointerX = rem.x;
            this.lastPointerY = rem.y;
          }
        }
        return;
      }

      if (this.painting) {
        this.painting = false;
        this.editor.endStroke();
        this._syncEditorUI();
      }
      if (!this.dragging) return;
      this.dragging = false;
      this.canvas.classList.remove("dragging");
      if (!this.dragMoved && !this.editor?.active) {
        const world = this._screenToWorld(e.clientX, e.clientY);
        this._handleWorldClick(world.x, world.y, e.pointerType === "touch");
      }
    };
    this.canvas.addEventListener("pointerup", endDrag);
    this.canvas.addEventListener("pointercancel", endDrag);

    // Smooth Wheel / Pinch Zoom toward cursor
    this.canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.13 : 1 / 1.13;
        this._zoomAt(e.clientX, e.clientY, this.camera.targetZoom * factor);
      },
      { passive: false }
    );

    // Keyboard Controls
    window.addEventListener("keydown", (e) => {
      if (
        e.target.tagName === "INPUT" ||
        e.target.tagName === "TEXTAREA" ||
        e.target.tagName === "SELECT"
      ) return;
      const k = e.key.toLowerCase();
      this.keys.add(k);

      // Undo / Redo shortcuts in Build Mode
      if ((e.metaKey || e.ctrlKey) && k === "z" && this.editor?.active) {
        e.preventDefault();
        if (e.shiftKey) this.editor.redo();
        else this.editor.undo();
        this._syncEditorUI();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && k === "y" && this.editor?.active) {
        e.preventDefault();
        this.editor.redo();
        this._syncEditorUI();
        return;
      }

      if (k === "b") {
        this._toggleBuildMode();
        return;
      }

      if (this.editor?.active) {
        if (k === "g") {
          this.editor.showGrid = !this.editor.showGrid;
          this._syncEditorUI();
          return;
        }
        if (k === "n") {
          this.editor.showWalkable = !this.editor.showWalkable;
          this._syncEditorUI();
          return;
        }
        if (k === "p") { this.editor.tool = "paint"; this._syncEditorUI(); return; }
        if (k === "e") { this.editor.tool = "erase"; this._syncEditorUI(); return; }
        if (k === "escape") { this._toggleBuildMode(false); return; }
      }

      if (k === " " && !this.editor?.active) {
        e.preventDefault();
        this._setSpeed(this.simSpeed === 0 ? 1 : 0);
      } else if (k === "1") this._setSpeed(1);
      else if (k === "2") this._setSpeed(2);
      else if (k === "3") this._setSpeed(3);
      else if (k === "=" || k === "+") this._zoomAt(window.innerWidth / 2, window.innerHeight / 2, this.camera.targetZoom * 1.2);
      else if (k === "-" || k === "_") this._zoomAt(window.innerWidth / 2, window.innerHeight / 2, this.camera.targetZoom / 1.2);
      else if (k === "f" && this.selectedChar) this._toggleFollow();
      else if (k === "escape") this._clearSelection();
      else if (k === "j") this.uiRefs.chroniclePanel.classList.toggle("hidden");
      else if (k === "m") this._toggleSound();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));

    // Speed buttons
    document.querySelectorAll("[data-speed]").forEach((btn) => {
      btn.addEventListener("click", () => this._setSpeed(Number(btn.dataset.speed)));
    });

    // Zoom buttons
    document.getElementById("zoomInBtn").addEventListener("click", () => {
      this._zoomAt(window.innerWidth / 2, window.innerHeight / 2, this.camera.targetZoom * 1.22);
    });
    document.getElementById("zoomOutBtn").addEventListener("click", () => {
      this._zoomAt(window.innerWidth / 2, window.innerHeight / 2, this.camera.targetZoom / 1.22);
    });

    // Sound & Chronicle toggles
    this.uiRefs.soundToggleBtn.addEventListener("click", () => this._toggleSound());
    this.uiRefs.chronicleToggleBtn.addEventListener("click", () => {
      this.uiRefs.chroniclePanel.classList.toggle("hidden");
      this._renderChronicleLists();
    });
    this.uiRefs.closeChronicleBtn.addEventListener("click", () => {
      this.uiRefs.chroniclePanel.classList.add("hidden");
    });

    // Event Banner -> jump straight to the Tavern!
    this.uiRefs.eventBanner.addEventListener("click", () => this._jumpToLandmark("tavern"));

    // Next Beat button
    this.uiRefs.advanceActBtn.addEventListener("click", () => {
      this.director.advanceToNextAct();
      this._jumpToLandmark("tavern");
    });

    // Landmark pills
    document.querySelectorAll(".landmark-pill").forEach((pill) => {
      pill.addEventListener("click", () => this._jumpToLandmark(pill.dataset.loc));
    });

    // Inspector buttons
    this.uiRefs.followBtn.addEventListener("click", () => this._toggleFollow());
    this.uiRefs.closeInspectorBtn.addEventListener("click", () => this._clearSelection());
    this.uiRefs.closeObjBtn.addEventListener("click", () => this._clearSelection());

    document.querySelectorAll(".nudge-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!this.selectedChar) return;
        this.sound.playSelect();
        if (this.mindBridge?.simMode === "minds" && this.mindBridge.getNpc(this.selectedChar.id)) {
          this.mindBridge.nudgeNpc(this.selectedChar.id, btn.dataset.nudge);
        } else {
          this.selectedChar.applyNudge(btn.dataset.nudge, this.map, this.chars);
        }
        this._syncInspector();
      });
    });
  }

  _setupEditorUI() {
    this.uiRefs.buildModeBtn.addEventListener("click", () => this._toggleBuildMode());
    this.uiRefs.closeEditorBtn.addEventListener("click", () => this._toggleBuildMode(false));
    this.uiRefs.collapseEditorBtn?.addEventListener("click", () => {
      const collapsed = this.uiRefs.editorPanel.classList.toggle("collapsed");
      this.uiRefs.collapseEditorBtn.textContent = collapsed ? "⌃" : "⌄";
    });

    // Tool buttons
    document.querySelectorAll(".ed-tool-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.editor.tool = btn.dataset.tool;
        this._syncEditorUI();
      });
    });

    // Brush sizes
    document.querySelectorAll("[data-brush]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.editor.brushSize = Number(btn.dataset.brush);
        this._syncEditorUI();
      });
    });

    // Grid & Walkability overlays
    this.uiRefs.edGridBtn.addEventListener("click", () => {
      this.editor.showGrid = !this.editor.showGrid;
      this._syncEditorUI();
    });
    this.uiRefs.edWalkBtn.addEventListener("click", () => {
      this.editor.showWalkable = !this.editor.showWalkable;
      this._syncEditorUI();
    });

    // Undo / Redo
    this.uiRefs.edUndoBtn.addEventListener("click", () => {
      if (this.editor.undo()) this._showToast("Undid last map change");
      this._syncEditorUI();
    });
    this.uiRefs.edRedoBtn.addEventListener("click", () => {
      if (this.editor.redo()) this._showToast("Redid map change");
      this._syncEditorUI();
    });

    // Category Tabs
    document.querySelectorAll(".ed-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        const t = tab.dataset.tab;
        this.editor.activeTab = t;
        if (t === "smart") {
          const sb = SMART_BRUSHES.find((s) => s.id === this.editor.selectedSmart) || SMART_BRUSHES[0];
          this.editor.layer = sb.layer;
        } else if (t === "overlays") {
          this.editor.layer = "overlay";
          if (!TILE_PALETTES.overlays.items.some((i) => i.key === this.editor.selectedTile)) {
            this.editor.selectedTile = TILE_PALETTES.overlays.items[4].key;
          }
        } else if (t === "props") {
          this.editor.layer = "prop";
        } else if (t === "walkable") {
          this.editor.layer = "walkable";
          this.editor.showWalkable = true;
        } else {
          this.editor.layer = "ground";
          const pal = TILE_PALETTES[t];
          if (pal && !pal.items.some((i) => i.key === this.editor.selectedTile)) {
            this.editor.selectedTile = pal.items[0].key;
          }
        }
        if (this.editor.tool === "eyedropper") this.editor.tool = "paint";
        this._syncEditorUI();
      });
    });

    // Walkability brush value toggle
    document.querySelectorAll("[data-walk]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.editor.walkBrushValue = btn.dataset.walk === "allow";
        this.editor.tool = "paint";
        this._syncEditorUI();
      });
    });

    // Export JSON
    this.uiRefs.edExportBtn.addEventListener("click", () => {
      const json = this.editor.exportJsonString();
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "oakhaven-map.json";
      a.click();
      URL.revokeObjectURL(url);
      this._showToast("Exported oakhaven-map.json!");
    });

    // Import JSON
    this.uiRefs.edImportBtn.addEventListener("click", () => this.uiRefs.edImportFile.click());
    this.uiRefs.edImportFile.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        this.editor.importJsonString(text);
        this._showToast(`Imported ${file.name}!`);
        this._syncEditorUI();
      } catch (err) {
        this._showToast(`Import failed: ${err.message}`);
      }
      e.target.value = "";
    });

    // Reset Map (2-click confirm so you never reset accidentally!)
    this.uiRefs.edResetBtn.addEventListener("click", () => {
      const now = performance.now();
      if (now < this._resetArmUntil) {
        this._resetArmUntil = 0;
        this.uiRefs.edResetBtn.textContent = "Reset Map";
        this.editor.resetToDefault();
        this._showToast("Restored original Oakhaven village map!");
        this._syncEditorUI();
      } else {
        this._resetArmUntil = now + 3500;
        this.uiRefs.edResetBtn.textContent = "Confirm?";
        this._showToast("Click Confirm? again to restore default village");
        setTimeout(() => {
          if (performance.now() >= this._resetArmUntil) {
            this.uiRefs.edResetBtn.textContent = "Reset Map";
          }
        }, 3600);
      }
    });

    this._syncEditorUI();
  }

  _toggleBuildMode(forceState = null) {
    const next = forceState !== null ? forceState : !this.editor.active;
    this.editor.active = next;
    this.painting = false;
    this.dragging = false;

    this.uiRefs.buildModeBtn.classList.toggle("active", next);
    this.uiRefs.editorPanel.classList.toggle("hidden", !next);
    this.uiRefs.editorPanel.classList.remove("collapsed");
    if (this.uiRefs.collapseEditorBtn) this.uiRefs.collapseEditorBtn.textContent = "⌄";
    this.canvas.classList.toggle("editing", next);
    document.body.classList.toggle("build-mode-active", next);

    if (next) {
      this._clearSelection();
      this.hoveredChar = null;
      this.hoveredProp = null;
      this.uiRefs.controlsHint.innerHTML =
        `<span><strong>Left-Drag</strong> Paint</span><span>·</span><span><strong>Right-Drag / WASD</strong> Pan</span><span>·</span><span><strong>Alt+Click</strong> Pick</span><span>·</span><span><strong>B</strong> Live</span>`;
      this._syncEditorUI();
      this._showToast("Build Mode active — paint tiles, roads, rivers & props live!");
    } else {
      this.uiRefs.controlsHint.innerHTML =
        `<span><strong>Drag / WASD</strong> Pan</span><span>·</span><span><strong>Scroll</strong> Zoom</span><span>·</span><span><strong>Click</strong> Inspect</span><span>·</span><span><strong>2× Click</strong> Follow</span>`;
    }
  }

  _handleEditorChange(reason) {
    if (reason === "stroke" || reason === "undo" || reason === "redo" || reason === "import") {
      this.uiRefs.editorStatusText.textContent = "Auto-saved · Town pathfinding updated";
    } else if (reason === "reset") {
      this.uiRefs.editorStatusText.textContent = "Default village restored";
    } else if (reason === "pick") {
      this._showToast(`Picked tile: ${this.editor.selectedTile}`);
    }
    this._syncEditorUI();
  }

  _syncEditorUI() {
    const ed = this.editor;
    document.querySelectorAll(".ed-tool-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.tool === ed.tool);
    });
    document.querySelectorAll("[data-brush]").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.brush) === ed.brushSize);
    });
    document.querySelectorAll(".ed-tab").forEach((t) => {
      t.classList.toggle("active", t.dataset.tab === ed.activeTab);
    });
    document.querySelectorAll("[data-walk]").forEach((b) => {
      const isAllow = b.dataset.walk === "allow";
      b.classList.toggle("active", ed.walkBrushValue === isAllow);
    });

    this.uiRefs.edGridBtn.classList.toggle("active", ed.showGrid);
    this.uiRefs.edWalkBtn.classList.toggle("active", ed.showWalkable);
    this.uiRefs.edUndoBtn.disabled = ed.undoStack.length === 0;
    this.uiRefs.edRedoBtn.disabled = ed.redoStack.length === 0;
    this.uiRefs.editorWalkBar.classList.toggle("hidden", ed.activeTab !== "walkable");

    this._renderEditorPalette();
  }

  _renderEditorPalette() {
    const ed = this.editor;
    const container = this.uiRefs.editorPalette;
    container.innerHTML = "";

    const makeCard = (imgKey, label, selected, isPixel, onClick) => {
      const btn = document.createElement("button");
      btn.className = `palette-card${selected ? " selected" : ""}`;
      const imgObj = this.assets.get(imgKey);
      const src = imgObj ? imgObj.src : "";
      btn.innerHTML = `
        <div class="palette-thumb">
          ${src ? `<img src="${src}" alt="" class="${isPixel ? "pixel" : ""}" />` : ""}
        </div>
        <span class="palette-label" title="${label}">${label}</span>
      `;
      btn.addEventListener("click", onClick);
      container.appendChild(btn);
    };

    if (ed.activeTab === "smart") {
      for (const sb of SMART_BRUSHES) {
        makeCard(sb.preview, sb.label, ed.selectedSmart === sb.id, false, () => {
          ed.selectedSmart = sb.id;
          ed.layer = sb.layer;
          if (ed.tool === "erase" || ed.tool === "eyedropper") ed.tool = "paint";
          this._syncEditorUI();
        });
      }
    } else if (ed.activeTab === "props") {
      for (const tpl of PROP_TEMPLATES) {
        makeCard(tpl.key, tpl.label, ed.selectedProp?.id === tpl.id, Boolean(tpl.pixel), () => {
          ed.selectedProp = tpl;
          ed.layer = "prop";
          if (ed.tool !== "erase") ed.tool = "paint";
          this._syncEditorUI();
        });
      }
    } else if (ed.activeTab === "walkable") {
      const note = document.createElement("div");
      note.style.gridColumn = "1 / -1";
      note.style.fontSize = "11.5px";
      note.style.color = "#d6cab5";
      note.style.lineHeight = "1.45";
      note.style.padding = "6px 4px";
      note.innerHTML =
        `Paint <strong style="color:#e45d5d">Red (Blocked)</strong> or <strong style="color:#4bd18c">Green (Walkable)</strong> overrides directly onto Oakhaven's A* pathfinding grid.<br/><br/>Use <strong>Erase</strong> to reset a tile back to automatic walkability.`;
      container.appendChild(note);
    } else {
      const pal = TILE_PALETTES[ed.activeTab];
      if (!pal) return;
      for (const item of pal.items) {
        makeCard(item.key, item.label, ed.selectedTile === item.key, false, () => {
          ed.selectedTile = item.key;
          ed.layer = item.layer || pal.layer;
          if (ed.tool === "erase" || ed.tool === "eyedropper") ed.tool = "paint";
          this._syncEditorUI();
        });
      }
    }
  }

  _screenToWorld(sx, sy) {
    return {
      x: (sx - window.innerWidth / 2) / this.camera.zoom + this.camera.x,
      y: (sy - window.innerHeight / 2) / this.camera.zoom + this.camera.y,
    };
  }

  _zoomAt(sx, sy, newZoom) {
    const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newZoom));
    const before = this._screenToWorld(sx, sy);
    this.camera.targetZoom = clamped;
    // Keep pointer focus centered smoothly
    const afterX = (sx - window.innerWidth / 2) / clamped + this.camera.targetX;
    const afterY = (sy - window.innerHeight / 2) / clamped + this.camera.targetY;
    this.camera.targetX += before.x - afterX;
    this.camera.targetY += before.y - afterY;
    this._clampCamera();
  }

  _clampCamera() {
    const pad = 110;
    this.camera.targetX = Math.max(pad, Math.min(WORLD_W - pad, this.camera.targetX));
    this.camera.targetY = Math.max(pad, Math.min(WORLD_H - pad, this.camera.targetY));
    this.camera.x = Math.max(pad, Math.min(WORLD_W - pad, this.camera.x));
    this.camera.y = Math.max(pad, Math.min(WORLD_H - pad, this.camera.y));
  }

  _jumpToLandmark(locKey) {
    const lm = LANDMARKS[locKey];
    if (!lm) return;
    this.following = false;
    this.uiRefs.followBtn.classList.remove("active");
    const mobileScale = window.innerWidth < 768 ? 0.68 : 1.0;
    this.camera.targetX = lm.x;
    this.camera.targetY = lm.y;
    this.camera.targetZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, lm.zoom * mobileScale));
    document.querySelectorAll(".landmark-pill").forEach((p) => {
      p.classList.toggle("active", p.dataset.loc === locKey);
    });
  }

  _setSpeed(spd) {
    this.simSpeed = spd;
    document.querySelectorAll("[data-speed]").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.speed) === spd);
    });
  }

  _syncSoundBtn() {
    const on = this.sound.enabled;
    this.uiRefs.soundToggleBtn.textContent = on ? "🔊" : "🔇";
    this.uiRefs.soundToggleBtn.classList.toggle("active", on);
  }

  _toggleSound() {
    this.sound.toggle();
    this._syncSoundBtn();
  }

  _toggleFollow() {
    if (!this.selectedChar) return;
    this.following = !this.following;
    this.uiRefs.followBtn.classList.toggle("active", this.following);
    if (this.following && this.camera.targetZoom < 1.25) {
      this.camera.targetZoom = 1.45;
    }
  }

  _clearSelection() {
    this.selectedChar = null;
    this.selectedProp = null;
    this.following = false;
    this.uiRefs.followBtn.classList.remove("active");
    this.uiRefs.inspectorPanel.classList.add("hidden");
    this.uiRefs.objectPanel.classList.add("hidden");
    this._renderChronicleLists();
  }

  _pickEntityAt(wx, wy, isTouch = false) {
    // 1. Characters first (generous touch radius on mobile!)
    let bestChar = null;
    let bestDist = isTouch ? 48 : 34;
    for (const ch of this.chars) {
      if (!ch.visible) continue;
      // Character body center is ~24px above feet (ch.y)
      const d = Math.hypot(wx - ch.x, wy - (ch.y - 24));
      if (d < bestDist) {
        bestDist = d;
        bestChar = ch;
      }
    }
    if (bestChar) return { kind: "char", target: bestChar };

    // 2. Interactive props
    const pad = isTouch ? 14 : 6;
    for (const prop of this.map.props) {
      if (!prop.interactive) continue;
      const hw = Math.max(26, prop.w * 0.55) + pad;
      if (wx >= prop.x - hw && wx <= prop.x + hw && wy >= prop.y - prop.h - pad && wy <= prop.y + pad) {
        return { kind: "prop", target: prop };
      }
    }
    return null;
  }

  _updateHover(wx, wy) {
    const hit = this._pickEntityAt(wx, wy, false);
    this.hoveredChar = hit?.kind === "char" ? hit.target : null;
    this.hoveredProp = hit?.kind === "prop" ? hit.target : null;
    this.canvas.classList.toggle("hovering", Boolean(hit));
  }

  _handleWorldClick(wx, wy, isTouch = false) {
    const hit = this._pickEntityAt(wx, wy, isTouch);
    if (!hit) {
      this._clearSelection();
      return;
    }

    if (hit.kind === "char") {
      const ch = hit.target;
      const now = performance.now();
      const isDouble = this.lastClickedCharId === ch.id && now - this.lastClickTime < 380;
      this.lastClickTime = now;
      this.lastClickedCharId = ch.id;

      this.selectCharacter(ch, isDouble);
    } else if (hit.kind === "prop") {
      this.selectProp(hit.target);
    }
  }

  selectCharacter(ch, lockFollow = false) {
    this.selectedProp = null;
    this.uiRefs.objectPanel.classList.add("hidden");

    this.selectedChar = ch;
    this.sound.playSelect();
    this.sound.playVoice(ch);

    if (lockFollow) {
      this.following = true;
      this.uiRefs.followBtn.classList.add("active");
      this.camera.targetZoom = Math.max(this.camera.targetZoom, 1.48);
    }

    // Check if selecting this character uncovers a tavern mystery clue!
    if (ch.clueId) {
      this.director.discoverClue(ch.clueId);
    }

    this._syncInspector();
    this.uiRefs.inspectorPanel.classList.remove("hidden");
    this._renderChronicleLists();
  }

  selectProp(prop) {
    this.selectedChar = null;
    this.following = false;
    this.uiRefs.followBtn.classList.remove("active");
    this.uiRefs.inspectorPanel.classList.add("hidden");

    this.selectedProp = prop;
    this.sound.playSelect();

    const info = prop.interactive;
    if (info.clueId) {
      this.director.discoverClue(info.clueId);
    }

    this.uiRefs.objTitle.textContent = info.title;
    this.uiRefs.objSubtitle.textContent = info.subtitle;
    this.uiRefs.objDesc.textContent = info.desc;
    this.uiRefs.objActions.innerHTML = "";

    if (info.actionLabel) {
      const btn = document.createElement("button");
      btn.className = "mini-btn accent-btn";
      btn.textContent = info.actionLabel;
      btn.addEventListener("click", () => {
        if (this.mindBridge?.simMode === "minds") {
          this.mindBridge.emitPropInteraction(info.actionType);
          this._showToast(`World event emitted (${info.title}) — watch nearby minds react!`);
          return;
        }
        if (info.actionType === "toggle_lever") {
          this.director.toggleLeverManually();
          this._showToast("Lever pulled! Listen to the cellar grate…");
        } else if (info.actionType === "ring_bell") {
          this.director.ringBarBell();
          this._showToast("Maren rings the Golden Tankard bell!");
        } else if (info.actionType === "inspect_chest") {
          this.sound.playMagic();
          this.director.spawnDust(prop.x, prop.y);
          this._showToast("Arcane sparks crackle off the Baron's lock!");
        }
      });
      this.uiRefs.objActions.appendChild(btn);
    }

    this.uiRefs.objectPanel.classList.remove("hidden");
  }

  _syncInspector() {
    const ch = this.selectedChar;
    if (!ch) return;

    this.uiRefs.inspName.textContent = ch.name;
    this.uiRefs.inspRole.textContent = ch.role;
    this.uiRefs.moodBadge.style.background = ch.mood.color;
    this.uiRefs.moodBadge.title = `Mood: ${ch.mood.label}`;
    this.uiRefs.inspActivity.textContent = ch.activity;
    this.uiRefs.inspThought.textContent = `"${ch.thought}"`;

    // Traits
    this.uiRefs.inspTraits.innerHTML = ch.traits
      .map((t) => `<span class="trait-chip">${t}</span>`)
      .join("");

    // Needs bars
    document.querySelectorAll(".need-fill").forEach((el) => {
      const val = Math.round(ch.needs[el.dataset.need] ?? 75);
      el.style.width = `${val}%`;
      el.style.background = val >= 62 ? "#4bd18c" : val >= 38 ? "#eab85c" : "#e45d5d";
    });

    // Clue / Rumor box
    if (ch.clueText) {
      this.uiRefs.inspClueBox.classList.remove("empty");
      this.uiRefs.inspClueText.textContent = ch.clueText;
    } else {
      this.uiRefs.inspClueBox.classList.add("empty");
    }

    // Hide nudges for wild creatures
    this.uiRefs.nudgeRow.style.display = ch.isCreature ? "none" : "flex";

    // Sync extracted Mind Engine inspector tabs (spot, presence, beliefs, memories, traces)
    this.mindUi?.syncInspectorForCharacter(ch.id);
  }

  _syncEventBanner() {
    if (this.mindBridge?.simMode === "minds") {
      this.uiRefs.eventActTag.textContent = this.mindBridge.isLiveLlm ? "LIVE AI" : "MINDS";
      this.uiRefs.eventTickerText.textContent = this.mindBridge.headline;
      return;
    }
    const act = this.director.currentAct;
    this.uiRefs.eventActTag.textContent = act.tag;
    this.uiRefs.eventTickerText.textContent = act.ticker;
    this.uiRefs.drawerActBadge.textContent = `${act.tag} · ${act.title}`;
    this.uiRefs.drawerActDesc.textContent = act.desc;
    this.uiRefs.actProgressFill.style.width = `${Math.round(this.director.actProgress * 100)}%`;
  }

  _renderChronicleLists() {
    const isMinds = this.mindBridge?.simMode === "minds";
    if (isMinds) {
      this.uiRefs.clueCounter.textContent = String(this.mindBridge.stats.totalCalls);
      this.mindUi?.renderWorldFeed();
    } else {
      const count = this.director.foundClues.size;
      const total = CLUE_DEFS.length;
      this.uiRefs.clueCounter.textContent = `${count}/${total}`;
      this.uiRefs.clueCountDetail.textContent = `${count}/${total}`;

      this.uiRefs.clueList.innerHTML = CLUE_DEFS.map((c) => {
        const found = this.director.foundClues.has(c.id);
        return `<li class="clue-item ${found ? "found" : ""}">
          ${found ? `<strong>✦ ${c.title}:</strong> ${c.summary}` : `🔒 <em>Undiscovered — inspect Tavern guests & props</em>`}
        </li>`;
      }).join("");
    }

    const thinkingSet = isMinds ? new Set(this.mindBridge.engine.getThinkingNpcIds()) : new Set();
    this.uiRefs.rosterList.innerHTML = this.chars
      .filter((c) => c.visible)
      .map((c) => {
        const sel = this.selectedChar === c ? "selected" : "";
        const npc = isMinds ? this.mindBridge.getNpc(c.id) : null;
        const sub = npc
          ? `${this.mindBridge.world.getLocation(npc.locationId).getSpot(npc.spotId).name} · ${npc.mind.beliefs.length}B${thinkingSet.has(c.id) ? " 💭" : ""}`
          : c.role;
        return `<button class="roster-btn ${sel}" data-char="${c.id}">
          <span class="roster-name">${c.name}</span>
          <span class="roster-sub">${sub}</span>
        </button>`;
      })
      .join("");

    this.uiRefs.rosterList.querySelectorAll(".roster-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ch = this.chars.find((c) => c.id === btn.dataset.char);
        if (ch && ch.visible) {
          this.selectCharacter(ch, true);
          this.camera.targetX = ch.x;
          this.camera.targetY = ch.y;
          this.camera.targetZoom = 1.48;
        }
      });
    });
  }

  _handleDirectorEvent(ev) {
    if (ev.type === "act") {
      this._syncEventBanner();
      this._renderChronicleLists();
      this._showToast(`${ev.act.tag}: ${ev.act.title}`);
    } else if (ev.type === "clue") {
      this._renderChronicleLists();
      if (ev.count === ev.total) {
        this._showToast("🏆 Mystery Solved! You uncovered all 6 Tavern Clues!");
      } else {
        this._showToast(`✦ Clue Found (${ev.count}/${ev.total}): ${ev.clue.title}`);
      }
    }
  }

  _showToast(msg) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    this.uiRefs.toastStack.appendChild(el);
    setTimeout(() => {
      el.style.transition = "opacity 0.35s ease, transform 0.35s ease";
      el.style.opacity = "0";
      el.style.transform = "translateY(-8px)";
      setTimeout(() => el.remove(), 380);
    }, 3400);
  }

  _computeLightingState() {
    const hours = (this.gameMinutes % 1440) / 60;
    // Keyframed 24h cycle: [hour, r, g, b, darknessAlpha, nightness]
    const keys = [
      [0.0,   8, 12, 34, 0.68, 1.00], // Deep Midnight
      [3.5,   9, 13, 36, 0.65, 0.96], // Late Night
      [5.5,  32, 38, 72, 0.38, 0.56], // Misty Dawn
      [7.2,  82, 56, 46, 0.12, 0.16], // Sunrise Glow
      [9.0,  22, 26, 42, 0.03, 0.02], // Bright Morning
      [15.5, 24, 24, 38, 0.03, 0.02], // Sunny Afternoon
      [17.5, 92, 48, 32, 0.11, 0.18], // Late Golden Hour
      [18.5, 68, 34, 48, 0.22, 0.36], // Amber Dusk
      [19.5, 32, 26, 62, 0.38, 0.62], // Evening Twilight
      [20.8, 16, 20, 48, 0.54, 0.84], // Candlelit Night
      [22.5,  9, 13, 36, 0.66, 0.98], // Deep Night
      [24.0,  8, 12, 34, 0.68, 1.00], // Wrap to Midnight
    ];

    let a = keys[0];
    let b = keys[keys.length - 1];
    for (let i = 0; i < keys.length - 1; i++) {
      if (hours >= keys[i][0] && hours <= keys[i + 1][0]) {
        a = keys[i];
        b = keys[i + 1];
        break;
      }
    }
    const span = Math.max(0.001, b[0] - a[0]);
    const t = Math.max(0, Math.min(1, (hours - a[0]) / span));
    // Smoothstep easing for ultra-gradual dusk transition
    const s = t * t * (3 - 2 * t);
    const lerp = (u, v) => u + (v - u) * s;

    return {
      r: Math.round(lerp(a[1], b[1])),
      g: Math.round(lerp(a[2], b[2])),
      b: Math.round(lerp(a[3], b[3])),
      alpha: lerp(a[4], b[4]),
      nightness: lerp(a[5], b[5]),
    };
  }

  _updateClockUI() {
    const day = Math.floor(this.gameMinutes / (24 * 60)) + 1;
    const minsOfDay = Math.floor(this.gameMinutes) % (24 * 60);
    const hh = String(Math.floor(minsOfDay / 60)).padStart(2, "0");
    const mm = String(minsOfDay % 60).padStart(2, "0");
    const h = minsOfDay / 60;
    const phase =
      h >= 17.5 && h < 19.0
        ? "Golden Dusk"
        : h >= 19.0 && h < 20.5
        ? "Evening Twilight"
        : h >= 20.5 && h < 23.0
        ? "Candlelit Night"
        : h >= 23.0 || h < 4.5
        ? "Deep Midnight"
        : h < 7.0
        ? "Misty Dawn"
        : h < 11.5
        ? "Bright Morning"
        : "Sunny Afternoon";
    this.uiRefs.clockDisplay.textContent = `Day ${day} · ${hh}:${mm} · ${phase}`;
  }

  _loop(now) {
    const rawDt = Math.min(0.05, (now - this._lastFrame) / 1000);
    this._lastFrame = now;
    const simDt = rawDt * this.simSpeed;

    // 1. WASD / Arrow smooth panning
    const panSpeed = (460 / this.camera.zoom) * rawDt;
    let movedKey = false;
    if (this.keys.has("w") || this.keys.has("arrowup"))    { this.camera.targetY -= panSpeed; movedKey = true; }
    if (this.keys.has("s") || this.keys.has("arrowdown"))  { this.camera.targetY += panSpeed; movedKey = true; }
    if (this.keys.has("a") || this.keys.has("arrowleft"))  { this.camera.targetX -= panSpeed; movedKey = true; }
    if (this.keys.has("d") || this.keys.has("arrowright")) { this.camera.targetX += panSpeed; movedKey = true; }
    if (movedKey) {
      this.following = false;
      this.uiRefs.followBtn.classList.remove("active");
    }

    // Follow camera lock (on phones, offset slightly so character stays visible above bottom inspector card!)
    if (this.following && this.selectedChar && this.selectedChar.visible) {
      const mobileYOffset = window.innerWidth < 768 ? 90 / this.camera.zoom : -16;
      this.camera.targetX = this.selectedChar.x;
      this.camera.targetY = this.selectedChar.y + mobileYOffset;
    }

    // Spring-damp camera movement & zoom
    const lerp = 1 - Math.exp(-9.5 * rawDt);
    this.camera.x += (this.camera.targetX - this.camera.x) * lerp;
    this.camera.y += (this.camera.targetY - this.camera.y) * lerp;
    this.camera.zoom += (this.camera.targetZoom - this.camera.zoom) * lerp;
    this._clampCamera();
    this.sound.updateListener(this.camera.x, this.camera.y, this.camera.zoom);
    this.uiRefs.zoomReadout.textContent = `${Math.round(this.camera.zoom * 100)}%`;

    // 2. Advance simulation (Mind Engine drives clock & villager minds; Brawl mode advances scripted acts)
    if (this.mindBridge?.simMode === "minds") {
      this.mindBridge.update(simDt);
      this.gameMinutes = this.mindBridge.minute;
    } else if (simDt > 0) {
      this.gameMinutes += simDt * 2.2;
    }

    if (simDt > 0) {
      this.director.update(simDt, this.assets);
      for (const ch of this.chars) {
        ch.update(simDt, this.map, this.assets, this.chars);
      }
      resolveCharacterSeparation(this.chars, this.map, simDt);
      updateAutoDoors(this.map, this.chars);
      this.renderer.updateAmbient(simDt);
    }

    const lighting = this._computeLightingState();

    // 3. Render World
    this.renderer.render(this.camera, {
      chars: this.chars,
      director: this.director,
      editor: this.editor,
      selectedChar: this.selectedChar,
      selectedProp: this.selectedProp,
      hoveredChar: this.hoveredChar,
      hoveredProp: this.hoveredProp,
      lighting,
    });

    // 4. Periodic UI sync (throttled lightly for smooth performance)
    if (!this._uiTick || now - this._uiTick > 160) {
      this._uiTick = now;
      this._updateClockUI();
      this._syncEventBanner();
      if (this.selectedChar) {
        if (!this.selectedChar.visible) {
          this._clearSelection();
        } else {
          this._syncInspector();
        }
      }
    }

    if (this.selectedChar && this.selectedChar.visible) {
      this.renderer.renderPortrait(this.uiRefs.portraitCanvas, this.selectedChar);
    }

    requestAnimationFrame((t) => this._loop(t));
  }
}

const game = new OakhavenGame();
game.init();
window.__oakhaven = game; // Handy for debugging & inspection
