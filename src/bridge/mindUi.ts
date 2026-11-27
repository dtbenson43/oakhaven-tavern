/**
 * @fileoverview UI controller for Oakhaven's Mind Inspector tabs (Overview / Mind / Traces),
 * live World Event & Cognition Feed, and AI Provider Setup modal.
 */

import { WorldState, providers, type ProviderId } from "../mind/index";
import type { MindBridge } from "./mindBridge";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export class MindUiController {
  private activeInspectorTab: "overview" | "mind" | "traces" = "overview";
  private activeFeedFilter: "all" | "speech" | "decisions" | "world" = "all";
  private onModeChanged: (mode: "minds" | "brawl") => void;
  private onShowToast: (msg: string) => void;

  private els: {
    aiSetupBtn: HTMLButtonElement;
    aiModeDot: HTMLElement;
    aiBtnText: HTMLElement;
    stepTickBtn: HTMLButtonElement;
    aiModal: HTMLElement;
    closeAiModalBtn: HTMLButtonElement;
    simModeMindsBtn: HTMLButtonElement;
    simModeBrawlBtn: HTMLButtonElement;
    cognitionModeMockBtn: HTMLButtonElement;
    cognitionModeLlmBtn: HTMLButtonElement;
    llmConfigFields: HTMLElement;
    providerSelect: HTMLSelectElement;
    providerNote: HTMLElement;
    endpointRow: HTMLElement;
    endpointInput: HTMLInputElement;
    apiKeyInput: HTMLInputElement;
    rememberKeyCheck: HTMLInputElement;
    modelInput: HTMLInputElement;
    modelDatalist: HTMLDataListElement;
    fetchModelsBtn: HTMLButtonElement;
    applyAiBtn: HTMLButtonElement;
    resetMindsBtn: HTMLButtonElement;
    aiStatsBar: HTMLElement;
    inspSpotLine: HTMLElement;
    inspPresenceBox: HTMLElement;
    inspTabOverview: HTMLElement;
    inspTabMind: HTMLElement;
    inspTabTraces: HTMLElement;
    chronicleMindSection: HTMLElement;
    chronicleBrawlSection: HTMLElement;
    mindFeedList: HTMLElement;
    cueInput: HTMLInputElement;
    emitCueBtn: HTMLButtonElement;
    exportLogBtn: HTMLButtonElement;
  };

  constructor(
    private readonly bridge: MindBridge,
    options: {
      onModeChanged: (mode: "minds" | "brawl") => void;
      onShowToast: (msg: string) => void;
    },
  ) {
    this.onModeChanged = options.onModeChanged;
    this.onShowToast = options.onShowToast;

    const get = <T extends HTMLElement>(id: string): T => {
      const el = document.getElementById(id);
      if (!el) throw new Error(`Missing Mind UI element #${id}`);
      return el as T;
    };

    this.els = {
      aiSetupBtn: get("aiSetupBtn"),
      aiModeDot: get("aiModeDot"),
      aiBtnText: get("aiBtnText"),
      stepTickBtn: get("stepTickBtn"),
      aiModal: get("aiModal"),
      closeAiModalBtn: get("closeAiModalBtn"),
      simModeMindsBtn: get("simModeMindsBtn"),
      simModeBrawlBtn: get("simModeBrawlBtn"),
      cognitionModeMockBtn: get("cognitionModeMockBtn"),
      cognitionModeLlmBtn: get("cognitionModeLlmBtn"),
      llmConfigFields: get("llmConfigFields"),
      providerSelect: get("providerSelect"),
      providerNote: get("providerNote"),
      endpointRow: get("endpointRow"),
      endpointInput: get("endpointInput"),
      apiKeyInput: get("apiKeyInput"),
      rememberKeyCheck: get("rememberKeyCheck"),
      modelInput: get("modelInput"),
      modelDatalist: get("modelDatalist"),
      fetchModelsBtn: get("fetchModelsBtn"),
      applyAiBtn: get("applyAiBtn"),
      resetMindsBtn: get("resetMindsBtn"),
      aiStatsBar: get("aiStatsBar"),
      inspSpotLine: get("inspSpotLine"),
      inspPresenceBox: get("inspPresenceBox"),
      inspTabOverview: get("inspTabOverview"),
      inspTabMind: get("inspTabMind"),
      inspTabTraces: get("inspTabTraces"),
      chronicleMindSection: get("chronicleMindSection"),
      chronicleBrawlSection: get("chronicleBrawlSection"),
      mindFeedList: get("mindFeedList"),
      cueInput: get("cueInput"),
      emitCueBtn: get("emitCueBtn"),
      exportLogBtn: get("exportLogBtn"),
    };

    this.populateProviders();
    this.bindEvents();
    this.syncSettingsForm();
    this.syncTopBarBadge();
    this.syncModeVisibility();
  }

  private populateProviders(): void {
    this.els.providerSelect.innerHTML = (Object.keys(providers) as ProviderId[])
      .map((id) => `<option value="${id}">${escapeHtml(providers[id].label)}</option>`)
      .join("");
  }

  private bindEvents(): void {
    // Open / close AI Setup modal
    this.els.aiSetupBtn.addEventListener("click", () => {
      this.syncSettingsForm();
      this.syncStats();
      this.els.aiModal.classList.toggle("hidden");
    });
    this.els.closeAiModalBtn.addEventListener("click", () => {
      this.els.aiModal.classList.add("hidden");
    });
    this.els.aiModal.addEventListener("click", (e) => {
      if (e.target === this.els.aiModal) this.els.aiModal.classList.add("hidden");
    });

    // Step +1 simulated minute manually
    this.els.stepTickBtn.addEventListener("click", async () => {
      if (this.bridge.simMode !== "minds") {
        this.onShowToast("Switch to Living Minds mode to step cognition ticks.");
        return;
      }
      await this.bridge.stepOnce();
      this.syncStats();
      this.renderWorldFeed();
    });

    // Switch between Living Minds and Scripted Tavern Brawl
    this.els.simModeMindsBtn.addEventListener("click", () => {
      this.bridge.setSimMode("minds");
      this.onModeChanged("minds");
      this.syncModeVisibility();
      this.syncTopBarBadge();
      this.onShowToast("Living Minds mode active — villagers reason from perceptions & spots!");
    });
    this.els.simModeBrawlBtn.addEventListener("click", () => {
      this.bridge.setSimMode("brawl");
      this.onModeChanged("brawl");
      this.syncModeVisibility();
      this.syncTopBarBadge();
      this.onShowToast("Tavern Brawl spectacle mode active!");
    });

    // Toggle Mock vs Live LLM inside modal
    this.els.cognitionModeMockBtn.addEventListener("click", () => {
      this.setFormCognitionMode("mock");
    });
    this.els.cognitionModeLlmBtn.addEventListener("click", () => {
      this.setFormCognitionMode("llm");
    });

    // Provider select change -> fill default model & note (and reset custom endpoint)
    this.els.providerSelect.addEventListener("change", () => {
      const id = this.els.providerSelect.value as ProviderId;
      const info = providers[id];
      this.els.providerNote.textContent = info.note;
      this.els.modelInput.value = info.defaultModel;
      this.els.endpointRow.classList.toggle("hidden", id !== "custom");
      this.els.endpointInput.value = id === "custom" ? info.baseUrl : "";
    });

    // Fetch live models catalog from chosen provider
    this.els.fetchModelsBtn.addEventListener("click", async () => {
      const providerId = this.els.providerSelect.value as ProviderId;
      const apiKey = this.els.apiKeyInput.value.trim();
      const endpoint = providerId === "custom" ? this.els.endpointInput.value.trim() : "";
      const prevLabel = this.els.fetchModelsBtn.textContent;
      this.els.fetchModelsBtn.disabled = true;
      this.els.fetchModelsBtn.textContent = "Loading…";
      try {
        const models = await this.bridge.fetchModels(providerId, apiKey, endpoint);
        this.els.modelDatalist.innerHTML = models
          .map((m) => `<option value="${escapeHtml(m)}"></option>`)
          .join("");
        this.onShowToast(`Loaded ${models.length} models from ${providers[providerId].label}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.onShowToast(`Fetch models failed: ${msg}`);
      } finally {
        this.els.fetchModelsBtn.disabled = false;
        this.els.fetchModelsBtn.textContent = prevLabel;
      }
    });

    // Apply provider settings
    this.els.applyAiBtn.addEventListener("click", () => {
      const isLlm = this.els.cognitionModeLlmBtn.classList.contains("active");
      const providerId = this.els.providerSelect.value as ProviderId;
      const apiKey = this.els.apiKeyInput.value.trim();
      const model = this.els.modelInput.value.trim() || providers[providerId].defaultModel;
      const endpoint = providerId === "custom" ? this.els.endpointInput.value.trim() : "";
      const rememberInBrowser = this.els.rememberKeyCheck.checked;

      if (isLlm && providerId !== "custom" && !apiKey) {
        this.onShowToast(`Enter your ${providers[providerId].label} API key first.`);
        this.els.apiKeyInput.focus();
        return;
      }

      this.bridge.applySettings({
        mode: isLlm ? "llm" : "mock",
        providerId,
        apiKey,
        model,
        endpoint,
        rememberInBrowser,
      });
      this.syncTopBarBadge();
      this.syncStats();
      this.els.aiModal.classList.add("hidden");
      this.onShowToast(
        isLlm
          ? `Live AI Minds enabled (${providers[providerId].label} · ${model})`
          : "Switched to Offline Heuristic Mock Minds",
      );
    });

    // Reset Mind World
    this.els.resetMindsBtn.addEventListener("click", () => {
      this.bridge.resetWorld();
      this.renderWorldFeed();
      this.syncStats();
      this.onShowToast("Reset Oakhaven Minds to 18:00");
    });

    // Inspector tabs (Overview / Mind / Traces)
    document.querySelectorAll<HTMLButtonElement>(".insp-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.dataset.inspTab as "overview" | "mind" | "traces";
        this.activeInspectorTab = tab;
        document.querySelectorAll(".insp-tab").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        this.els.inspTabOverview.classList.toggle("hidden", tab !== "overview");
        this.els.inspTabMind.classList.toggle("hidden", tab !== "mind");
        this.els.inspTabTraces.classList.toggle("hidden", tab !== "traces");
      });
    });

    // Chronicle feed filters
    document.querySelectorAll<HTMLButtonElement>(".feed-filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.activeFeedFilter = btn.dataset.feedFilter as "all" | "speech" | "decisions" | "world";
        document.querySelectorAll(".feed-filter-btn").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        this.renderWorldFeed();
      });
    });

    // Inject custom world cue
    const emitCue = () => {
      const text = this.els.cueInput.value.trim();
      if (!text) return;
      this.bridge.injectCustomEvent(text);
      this.els.cueInput.value = "";
      this.renderWorldFeed();
    };
    this.els.emitCueBtn.addEventListener("click", emitCue);
    this.els.cueInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") emitCue();
    });

    // Download full run log JSON (includes NPC locations, spots, beliefs, memories & traces)
    this.els.exportLogBtn.addEventListener("click", () => {
      const json = this.bridge.exportRunJson();
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `oakhaven-run-${WorldState.formatTime(this.bridge.minute).replace(":", "-")}.json`;
      a.click();
      URL.revokeObjectURL(url);
      this.onShowToast("Downloaded Oakhaven run log JSON");
    });
  }

  private setFormCognitionMode(mode: "mock" | "llm"): void {
    this.els.cognitionModeMockBtn.classList.toggle("active", mode === "mock");
    this.els.cognitionModeLlmBtn.classList.toggle("active", mode === "llm");
    this.els.llmConfigFields.classList.toggle("hidden", mode !== "llm");
  }

  private syncSettingsForm(): void {
    const s = this.bridge.settings;
    this.els.simModeMindsBtn.classList.toggle("active", this.bridge.simMode === "minds");
    this.els.simModeBrawlBtn.classList.toggle("active", this.bridge.simMode === "brawl");
    this.setFormCognitionMode(s.mode);
    this.els.providerSelect.value = s.providerId;
    this.els.providerNote.textContent = providers[s.providerId].note;
    this.els.endpointInput.value = s.providerId === "custom" ? (s.endpoint || providers.custom.baseUrl) : "";
    this.els.endpointRow.classList.toggle("hidden", s.providerId !== "custom");
    this.els.apiKeyInput.value = s.apiKey;
    this.els.modelInput.value = s.model;
    this.els.rememberKeyCheck.checked = s.rememberInBrowser;
  }

  syncTopBarBadge(): void {
    const isBrawl = this.bridge.simMode === "brawl";
    const isLive = !isBrawl && this.bridge.isLiveLlm;
    this.els.aiModeDot.className = `ai-dot ${isBrawl ? "brawl" : isLive ? "live" : "mock"}`;
    this.els.aiBtnText.textContent = isBrawl ? " Brawl" : isLive ? " Live AI" : " Minds";
    this.els.stepTickBtn.style.display = isBrawl ? "none" : "";
  }

  syncModeVisibility(): void {
    const isMinds = this.bridge.simMode === "minds";
    this.els.chronicleMindSection.classList.toggle("hidden", !isMinds);
    this.els.chronicleBrawlSection.classList.toggle("hidden", isMinds);
    this.els.simModeMindsBtn.classList.toggle("active", isMinds);
    this.els.simModeBrawlBtn.classList.toggle("active", !isMinds);
  }

  syncStats(): void {
    const st = this.bridge.stats;
    const thinking = this.bridge.engine.getThinkingNpcIds();
    const parts = [
      `Time ${WorldState.formatTime(this.bridge.minute)}`,
      `${st.totalCalls} thoughts`,
      st.avgLatencyMs > 0 ? `${st.avgLatencyMs}ms avg` : null,
      st.totalInputTokens > 0 ? `${st.totalInputTokens + st.totalOutputTokens} tok` : null,
      thinking.length > 0 ? `Thinking: ${thinking.join(", ")}` : null,
      st.lastError ? `Last err: ${st.lastError.slice(0, 60)}` : null,
    ].filter(Boolean);
    this.els.aiStatsBar.textContent = parts.join(" · ");
  }

  /** Renders live Mind Engine details into the selected character's Inspector card. */
  syncInspectorForCharacter(charId: string): void {
    const npc = this.bridge.getNpc(charId);
    const presence = this.bridge.getPresenceSummary(charId);

    if (!npc || !presence || this.bridge.simMode !== "minds") {
      this.els.inspSpotLine.textContent = "";
      this.els.inspPresenceBox.innerHTML = "";
      this.els.inspTabMind.innerHTML =
        `<div class="mind-empty">Switch to Living Minds mode (or select a villager) to inspect beliefs, memories, and perceptions.</div>`;
      this.els.inspTabTraces.innerHTML =
        `<div class="mind-empty">No cognition traces recorded for this character yet.</div>`;
      return;
    }

    const thinking = this.bridge.engine.getThinkingNpcIds().includes(charId);
    this.els.inspSpotLine.textContent = `${presence.locationName} · ${presence.spotName}${thinking ? " · 💭 Thinking…" : ""}`;

    // Presence tags (inEarshot vs visibleNearby + salience readout)
    const earshotHtml =
      presence.inEarshot.length > 0
        ? `<span class="presence-chip earshot">Earshot: ${escapeHtml(presence.inEarshot.join(", "))}</span>`
        : `<span class="presence-chip muted">No one in earshot</span>`;
    const visibleHtml =
      presence.visibleNearby.length > 0
        ? `<span class="presence-chip visible">Visible: ${escapeHtml(presence.visibleNearby.slice(0, 3).join(", "))}${presence.visibleNearby.length > 3 ? "…" : ""}</span>`
        : "";
    const saliencePct = Math.round(presence.salience * 100);
    this.els.inspPresenceBox.innerHTML = `${earshotHtml}${visibleHtml}<span class="presence-chip salience">Salience ${saliencePct}%</span>`;

    // Only rebuild the visible tab DOM so scrolling/expanding <details> doesn't reset unnecessarily
    if (this.activeInspectorTab === "mind") {
      this.renderMindTab(npc);
    } else if (this.activeInspectorTab === "traces") {
      this.renderTracesTab(charId);
    }
  }

  private renderMindTab(npc: NonNullable<ReturnType<MindBridge["getNpc"]>>): void {
    const beliefsHtml =
      npc.mind.beliefs.length > 0
        ? npc.mind.beliefs
            .slice()
            .reverse()
            .map((b) => {
              const pct = Math.round(b.confidence * 100);
              const basis = b.basis.length > 0 ? b.basis.join(", ") : "—";
              const reinf = (b.reinforcementCount ?? 1) > 1 ? ` ×${b.reinforcementCount}` : "";
              return `<div class="mind-card">
                <div class="mind-card-top">
                  <span class="certainty-pill ${b.certainty}">${b.certainty}</span>
                  <span class="mind-meta">${pct}%${reinf} · [${escapeHtml(basis)}]</span>
                </div>
                <div class="mind-card-text">${escapeHtml(b.text)}</div>
              </div>`;
            })
            .join("")
        : `<div class="mind-empty">No active beliefs yet — waiting for meaningful evidence.</div>`;

    const memoriesHtml =
      npc.mind.memories.length > 0
        ? npc.mind.memories
            .slice(-6)
            .reverse()
            .map(
              (m) => `<div class="mind-row"><strong>${escapeHtml(m.id)}</strong> ${escapeHtml(m.text)}</div>`,
            )
            .join("")
        : `<div class="mind-empty">No memories stored.</div>`;

    const perceptionsHtml =
      npc.mind.perceptionArchive.length > 0
        ? npc.mind.perceptionArchive
            .slice(-6)
            .reverse()
            .map(
              (p) =>
                `<div class="mind-row"><span class="mind-tag">${escapeHtml(p.id)} · ${p.modality}</span> ${escapeHtml(p.text)}</div>`,
            )
            .join("")
        : `<div class="mind-empty">No perceptions yet.</div>`;

    const actionsHtml =
      npc.mind.recentActions.length > 0
        ? npc.mind.recentActions
            .slice(-4)
            .reverse()
            .map(
              (a) =>
                `<div class="mind-row"><span class="mind-tag">${escapeHtml(a.id)} · ${WorldState.formatTime(a.minute)}</span> ${escapeHtml(a.description)}</div>`,
            )
            .join("")
        : `<div class="mind-empty">No recorded actions yet.</div>`;

    this.els.inspTabMind.innerHTML = `
      <div class="mind-subhead">Active Beliefs (${npc.mind.beliefs.length})</div>
      ${beliefsHtml}
      <div class="mind-subhead">Long-Term Memories (${npc.mind.memories.length})</div>
      ${memoriesHtml}
      <div class="mind-subhead">Recent Perceptions</div>
      ${perceptionsHtml}
      <div class="mind-subhead">Recent Actions</div>
      ${actionsHtml}
    `;
  }

  private renderTracesTab(charId: string): void {
    const traces = this.bridge.getTracesForNpc(charId, 8);
    if (traces.length === 0) {
      this.els.inspTabTraces.innerHTML =
        `<div class="mind-empty">No cognition decisions yet for this character.</div>`;
      return;
    }

    // Preserve which trace details are open by checking existing DOM
    const openKeys = new Set<string>();
    this.els.inspTabTraces.querySelectorAll<HTMLDetailsElement>("details[open]").forEach((d) => {
      if (d.dataset.traceKey) openKeys.add(d.dataset.traceKey);
    });

    this.els.inspTabTraces.innerHTML = traces
      .map((t, idx) => {
        const key = `${t.minute}-${t.attempt}-${idx}`;
        const dec = t.parsedDecision;
        const ok = t.validationErrors.length === 0;
        const speechHtml = dec?.speech
          ? `<div class="trace-speech">"${escapeHtml(dec.speech)}"</div>`
          : "";
        const errHtml = !ok
          ? `<div class="trace-err">${escapeHtml(t.validationErrors.join("; "))}</div>`
          : "";
        const tokens =
          t.inputTokens !== undefined
            ? ` · ${t.inputTokens}/${t.outputTokens ?? 0} tok`
            : "";
        return `<div class="mind-card ${ok ? "" : "error"}">
          <div class="mind-card-top">
            <span class="mind-action-chip">${escapeHtml(dec?.action ?? "invalid")}</span>
            <span class="mind-meta">${WorldState.formatTime(t.minute)} · ${t.latencyMilliseconds}ms${tokens}</span>
          </div>
          <div class="mind-card-text">${escapeHtml(dec?.reason ?? "")}</div>
          ${speechHtml}
          ${errHtml}
          <details class="trace-raw" data-trace-key="${key}" ${openKeys.has(key) ? "open" : ""}>
            <summary>Inspect prompt &amp; JSON</summary>
            <pre>${escapeHtml(t.rawResponse ?? "(no response)")}</pre>
          </details>
        </div>`;
      })
      .join("");
  }

  /** Renders the live World & Cognition Feed in the right-hand Chronicle drawer. */
  renderWorldFeed(): void {
    const filter = this.activeFeedFilter;
    const entries = this.bridge.world.log
      .filter((entry) => {
        if (entry.category === "PERCEPTION") return false;
        if (filter === "world") return entry.category === "WORLD";
        if (filter === "decisions") {
          return (
            entry.category === "DECISION" ||
            entry.category === "VALIDATION" ||
            entry.category === "ACTION_STALE"
          );
        }
        if (filter === "speech") {
          return entry.category === "WORLD" && entry.message.includes("spoke to");
        }
        return (
          entry.category === "WORLD" ||
          entry.category === "DECISION" ||
          entry.category === "VALIDATION"
        );
      })
      .slice(-36)
      .reverse();

    if (entries.length === 0) {
      this.els.mindFeedList.innerHTML =
        `<div class="mind-empty">Waiting for villagers to perceive &amp; act…</div>`;
      return;
    }

    this.els.mindFeedList.innerHTML = entries
      .map((e) => {
        const isSpeech = e.category === "WORLD" && e.message.includes("spoke to");
        const badge = isSpeech ? "SPEECH" : e.category;
        const npcTag = e.npcId ? ` <strong>${escapeHtml(this.bridge.world.npcs.get(e.npcId)?.name ?? e.npcId)}</strong>` : "";
        return `<div class="feed-item cat-${badge.toLowerCase()}">
          <div class="feed-meta">
            <span class="feed-time">${WorldState.formatTime(e.minute)}</span>
            <span class="feed-badge">${badge}</span>${npcTag}
          </div>
          <div class="feed-msg">${escapeHtml(e.message)}</div>
        </div>`;
      })
      .join("");
  }
}
