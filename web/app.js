(() => {
  "use strict";

  // =========================================================================
  // Constants & Spanish Lookups
  // =========================================================================
  const TYPE_COLORS = {
    0: "#94a3b8",  // Normal
    1: "#dc2626",  // Lucha
    2: "#60a5fa",  // Volador
    3: "#a855f7",  // Veneno
    4: "#d97706",  // Tierra
    5: "#a16207",  // Roca
    6: "#65a30d",  // Bicho
    7: "#6366f1",  // Fantasma
    8: "#64748b",  // Acero
    9: "#f97316",  // Fuego
    10: "#0ea5e9", // Agua
    11: "#22c55e", // Planta
    12: "#eab308", // Eléctrico
    13: "#ec4899", // Psíquico
    14: "#06b6d4", // Hielo
    15: "#4f46e5", // Dragón
    16: "#475569", // Siniestro
  };

  const DEFAULT_MOVE_CATEGORIES = [
    { id: 0, name: "Estado" },
    { id: 1, name: "Físico" },
    { id: 2, name: "Especial" },
  ];

  const DEFAULT_MOVE_TARGETS = [
    { id: 0, name: "Un objetivo" },
    { id: 1, name: "Especial / Variable" },
    { id: 2, name: "Aliado" },
    { id: 3, name: "Rivales adyacentes" },
    { id: 4, name: "Todos excepto el usuario" },
    { id: 5, name: "Dos rivales" },
    { id: 6, name: "Equipo aliado" },
    { id: 7, name: "Usuario" },
    { id: 8, name: "Todos en el campo" },
    { id: 9, name: "Rival aleatorio" },
    { id: 10, name: "Todo el campo" },
    { id: 11, name: "Equipo rival" },
    { id: 12, name: "Usuario o aliado" },
  ];

  const DEFAULT_MOVE_STATS = [
    { id: 0, name: "Ninguno" },
    { id: 1, name: "Ataque" },
    { id: 2, name: "Defensa" },
    { id: 3, name: "Velocidad" },
    { id: 4, name: "At. Esp." },
    { id: 5, name: "Def. Esp." },
    { id: 6, name: "Precisión" },
    { id: 7, name: "Evasión" },
  ];

  const DEFAULT_MOVE_FLAGS = [
    { bit: 0, name: "Contacto" },
    { bit: 1, name: "Turno de carga" },
    { bit: 2, name: "Turno de recarga" },
    { bit: 3, name: "Afectado por Protección" },
    { bit: 4, name: "Reflejado por Capa Mágica" },
    { bit: 5, name: "Robable por Robo" },
    { bit: 6, name: "Copiable por Espejo" },
    { bit: 7, name: "Movimiento de puños" },
    { bit: 8, name: "Movimiento de sonido" },
    { bit: 9, name: "Bloqueado por Gravedad" },
    { bit: 10, name: "Descongela al usuario" },
    { bit: 11, name: "Alcance triple" },
    { bit: 12, name: "Curación" },
    { bit: 13, name: "Ignora Sustituto" },
  ];

  const ABILITY_SLOTS = [
    { id: 0, name: "0 — Por defecto (Hab. 1/2)" },
    { id: 1, name: "1 — Habilidad 1" },
    { id: 2, name: "2 — Habilidad 2" },
    { id: 3, name: "3 — Habilidad Oculta" },
  ];

  const GENDER_FLAGS = [
    { id: 0, name: "0 — Aleatorio / Por defecto" },
    { id: 1, name: "1 — Macho" },
    { id: 2, name: "2 — Hembra" },
  ];

  const TERRAIN_PRESETS = {
    floor: { label: "Suelo libre", collision: 0x80, behavior: 0, elevation: 0, flags: 0 },
    wall:  { label: "Pared / Bloqueado", collision: 0x81, behavior: 1, elevation: 0, flags: 0 },
    grass: { label: "Hierba alta", collision: 0x80, behavior: 2, elevation: 0, flags: 0 },
    water: { label: "Agua", collision: 0x80, behavior: 16, elevation: 0, flags: 0 },
    warp:  { label: "Puerta / Warp", collision: 0x80, behavior: 96, elevation: 0, flags: 0 },
    ledge: { label: "Salto Sur", collision: 0x80, behavior: 56, elevation: 0, flags: 0 },
  };

  const DLG_PAGE_LIMIT = 200;
  const LIST_PAGE_SIZE = 120;

  // =========================================================================
  // Reusable Inline Vector SVG Icon Helper (Zero Emojis)
  // =========================================================================
  const SVG_PATHS = {
    close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    arrowRight: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    mapPin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  };

  function iconSvg(name, cls = "btn-svg") {
    const inner = SVG_PATHS[name] || "";
    return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  }

  // =========================================================================
  // Application State
  // =========================================================================
  const state = {
    activeTab: "pokemon",
    status: null,
    metadata: {
      types: [],
      abilities: [],
      items: [],
      moves: [],
      species: [],
      growth_rates: [],
      egg_groups: [],
      evolution_methods: [],
      trainer_classes: [],
      battle_types: [],
      categories: DEFAULT_MOVE_CATEGORIES,
      targets: DEFAULT_MOVE_TARGETS,
      stats: DEFAULT_MOVE_STATS,
      flags: DEFAULT_MOVE_FLAGS,
    },
    optionsHtml: {},
    metadataVersion: 0,
    listLimits: {
      pokemon: LIST_PAGE_SIZE,
      sprites: LIST_PAGE_SIZE,
      trainers: LIST_PAGE_SIZE,
      moves: LIST_PAGE_SIZE,
      dialogues: LIST_PAGE_SIZE,
      zones: LIST_PAGE_SIZE,
    },

    pokemonList: [],
    selectedPokemonId: null,
    currentPokemon: null,

    selectedSpriteId: null,
    spriteInfo: null,
    spriteShiny: false,
    spriteFemale: false,
    spriteScale: 2,
    spriteCacheBust: Date.now(),
    uploadedPngBase64: null,

    trainersList: [],
    selectedTrainerId: null,
    currentTrainer: null,

    trainerSpritesList: [],
    selectedTrainerSpriteId: 0,
    trainerSpriteInfo: null,
    trainerSpriteCacheBust: Date.now(),
    uploadedTrainerPngBase64: null,

    movesList: [],
    selectedMoveId: null,
    currentMove: null,

    dialogueBanks: [],
    dialogueSourceFilter: "all",
    dialogueBankLoaded: null,
    dialogueOffset: 0,
    dialogueDirtyMap: new Map(),
    dialogueHighlightIndex: null,

    // World Map
    worldMapData: null,
    worldZoneFilter: "all",
    wmSelectedCell: null,

    // Map Editor - Terrain & 3D
    mapChunkId: 0,
    mapChunkData: null,
    mapMeshData: null,
    mapMeshTexId: null,
    mapWorkingTiles: [],
    mapDirtyTiles: new Map(),
    mapTool: "brush",
    mapPreset: "floor",
    mapTerrainZoom: 16,
    mapSelectedTile: null,
    mapHoverTile: null,
    mapIsDrawing: false,
    mapViewMode: "3d",
    mapPreferredViewMode: "3d",
    mapPointerMode: "paint",
    mapLayerMesh: true,
    mapLayerTerrain: true,
    mapTerrainOpacity: 0.42,

    // Map Editor - BTX0 Textures
    mapSubtab: "terrain",
    btxTexId: 0,
    btxData: null,
    selectedTexIndex: null,
    texTool: "brush",
    texZoom: 8,
    texShowGrid: true,
    texColor: "#38BDF8",
    texWidth: 0,
    texHeight: 0,
    texOffscreenCanvas: null,
    texOffscreenCtx: null,
    texIsDrawing: false,
    texCacheBust: Date.now(),
  };

  // =========================================================================
  // DOM Helpers & Utilities
  // =========================================================================
  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function padId(n, width = 3) {
    return String(n).padStart(width, "0");
  }

  function debounce(fn, ms = 90) {
    let timer = null;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), ms);
    };
  }

  function typeColor(typeId) {
    return TYPE_COLORS[Number(typeId)] || "#64748b";
  }

  function renderTypeBadge(typeId, name) {
    if (!name && typeId === undefined) return "";
    const label = escapeHtml(name || `Tipo ${typeId}`);
    const bg = typeColor(typeId);
    return `<span class="type-badge" style="background:${bg}">${label}</span>`;
  }

  function showToast(message, type = "info", duration = 3600) {
    const container = $("toast-container");
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 0.22s ease";
      setTimeout(() => toast.remove(), 240);
    }, duration);
  }

  async function apiFetch(url, options = {}) {
    const cfg = {
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      ...options,
    };
    const res = await fetch(url, cfg);
    let data = null;
    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      data = await res.json();
    } else {
      const text = await res.text();
      try {
        data = JSON.parse(text);
      } catch {
        data = { message: text };
      }
    }
    if (!res.ok || (data && data.ok === false)) {
      const errMsg = (data && (data.error || data.message || data.detail)) || `Error HTTP ${res.status}`;
      throw new Error(errMsg);
    }
    return data;
  }

  function unwrapList(res, keys = ["items", "results", "data", "pokemon", "moves", "trainers", "banks", "matches"]) {
    if (Array.isArray(res)) return res;
    if (res && typeof res === "object") {
      for (const k of keys) {
        if (Array.isArray(res[k])) return res[k];
      }
    }
    return [];
  }

  function normalizeIdNameList(raw, fallback = []) {
    if (Array.isArray(raw)) {
      return raw.map((item) => ({
        id: Number(item.id),
        name: String(item.name ?? `#${item.id}`),
        ...item,
      }));
    }
    if (raw && typeof raw === "object") {
      return Object.entries(raw)
        .map(([k, v]) => ({ id: Number(k), name: String(v) }))
        .sort((a, b) => a.id - b.id);
    }
    return fallback;
  }

  function buildOptionsHtml(items, withIdSuffix = false) {
    return items
      .map((item) => {
        const label = withIdSuffix
          ? `${item.name || "---"} (#${item.id})`
          : (item.name || `#${item.id}`);
        return `<option value="${item.id}">${escapeHtml(label)}</option>`;
      })
      .join("");
  }

  function populateSelect(el, html, value) {
    if (!el) return;
    const ver = state.metadataVersion;
    if (el._optVersion !== ver || el._optHtml !== html) {
      el.innerHTML = html;
      el._optHtml = html;
      el._optVersion = ver;
    }
    el.value = String(value ?? 0);
  }

  function renderProgressiveList({
    listEl,
    key,
    items,
    renderItem,
    emptyText = "Sin resultados.",
    isSelected = null,
    ensureSelected = false,
  }) {
    if (!listEl) return;
    if (!items.length) {
      listEl.innerHTML = `<div class="muted-text" style="padding:12px;">${escapeHtml(emptyText)}</div>`;
      return;
    }

    let limit = state.listLimits[key] || LIST_PAGE_SIZE;
    if (ensureSelected && typeof isSelected === "function") {
      const selIdx = items.findIndex(isSelected);
      if (selIdx >= limit) {
        limit = Math.ceil((selIdx + 1) / LIST_PAGE_SIZE) * LIST_PAGE_SIZE;
        state.listLimits[key] = limit;
      }
    }

    const visible = items.slice(0, limit);
    const remaining = items.length - visible.length;
    let html = visible.map(renderItem).join("");
    if (remaining > 0) {
      html += `
        <div class="list-show-more-wrap">
          <button type="button" class="btn btn-glass btn-sm list-show-more">
            Mostrar más (+120) · ${visible.length} / ${items.length}
          </button>
        </div>
      `;
    }

    const prevScroll = listEl.scrollTop;
    listEl.innerHTML = html;
    if (prevScroll > 0) {
      listEl.scrollTop = prevScroll;
    }

    const moreBtn = listEl.querySelector(".list-show-more");
    if (moreBtn) {
      moreBtn.addEventListener("click", () => {
        state.listLimits[key] = limit + LIST_PAGE_SIZE;
        renderProgressiveList({ listEl, key, items, renderItem, emptyText, isSelected, ensureSelected: false });
      });
    }
  }

  function basenameFromPath(fullPath) {
    if (!fullPath) return "—";
    const parts = String(fullPath).split(/[\\/]/);
    return parts[parts.length - 1] || fullPath;
  }

  function parseHexOrInt(val, fallback = 0) {
    const s = String(val ?? "").trim();
    if (!s) return fallback;
    if (/^0x[0-9a-f]+$/i.test(s)) return parseInt(s, 16) & 0xFFFF;
    const n = Number(s);
    return Number.isFinite(n) ? (n & 0xFFFF) : fallback;
  }

  function hexToRgb(hex) {
    const clean = String(hex || "#000000").replace(/^#/, "");
    if (clean.length !== 6) return [0, 0, 0];
    return [
      parseInt(clean.slice(0, 2), 16) || 0,
      parseInt(clean.slice(2, 4), 16) || 0,
      parseInt(clean.slice(4, 6), 16) || 0,
    ];
  }

  function rgbToHex(r, g, b) {
    return (
      "#" +
      [r, g, b]
        .map((v) => Math.max(0, Math.min(255, v | 0)).toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase()
    );
  }

  // =========================================================================
  // Status, ROM Import/Switch & Export Actions
  // =========================================================================
  async function refreshStatus() {
    try {
      const st = await apiFetch("/api/status");
      state.status = st;

      $("rom-code").textContent = st.game_code || "IRAS";
      $("rom-title-label").textContent = st.game_title || "POKEMON BLANCA";
      $("rom-filename-pill").textContent = basenameFromPath(st.rom_path);
      $("rom-subtitle").textContent = st.rom_path || "ROM cargada en memoria";

      const dirty = Number(st.dirty_count || 0);
      const badge = $("dirty-badge");
      const dot = $("status-dot");

      badge.textContent = dirty === 1 ? "1 cambio sin exportar" : `${dirty} cambios sin exportar`;
      badge.classList.toggle("has-changes", dirty > 0);
      dot.classList.toggle("dirty", dirty > 0);
      $("btn-reset").disabled = dirty === 0;
    } catch (err) {
      showToast(`No se pudo obtener el estado de la ROM: ${err.message}`, "error");
    }
  }

  async function handleResetRom() {
    const dirty = Number(state.status?.dirty_count || 0);
    const ok = window.confirm(
      dirty > 0
        ? `¿Seguro que quieres descartar ${dirty} cambio(s) en memoria y recargar desde la ROM actual?`
        : "¿Recargar los datos en memoria desde la ROM actual?"
    );
    if (!ok) return;

    try {
      $("btn-reset").disabled = true;
      await apiFetch("/api/reset", { method: "POST", body: "{}" });
      showToast("Cambios descartados. Datos restaurados desde la ROM.", "success");
      await reloadAllData();
    } catch (err) {
      showToast(`Error al descartar cambios: ${err.message}`, "error");
    } finally {
      await refreshStatus();
    }
  }

  // --- Import ROM Modal ---
  async function loadAvailableRoms() {
    const container = $("rom-list-container");
    container.innerHTML = `<div class="muted-text">Buscando archivos .nds en carpetas locales…</div>`;
    try {
      const res = await apiFetch("/api/roms");
      const roms = unwrapList(res, ["roms", "items"]);
      if (!roms.length) {
        container.innerHTML = `<div class="muted-text">No se encontraron archivos .nds en las carpetas configuradas.</div>`;
        return;
      }

      const order = ["Juego Base", "Exportadas", "Importadas"];
      const groups = new Map();
      for (const label of order) groups.set(label, []);
      for (const r of roms) {
        const g = r.folder || "Otras";
        if (!groups.has(g)) groups.set(g, []);
        groups.get(g).push(r);
      }

      const htmlParts = [];
      for (const [groupName, items] of groups.entries()) {
        if (!items.length) continue;
        const cardsHtml = items
          .map((r) => {
            const sizeMb = r.size_bytes ? `${(r.size_bytes / (1024 * 1024)).toFixed(2)} MB` : "—";
            const dateStr = r.modified_at ? r.modified_at.replace("T", " ").replace("+00:00", " UTC") : "";
            const activeCls = r.is_active ? "is-active" : "";
            const actionHtml = r.is_active
              ? `<span class="rom-active-badge">Activa</span>`
              : `<button type="button" class="btn btn-primary btn-xs btn-load-rom" data-path="${escapeHtml(r.path)}">Cargar</button>`;
            return `
              <div class="rom-card ${activeCls}">
                <div class="rom-card-main">
                  <div class="rom-card-title">
                    <span>${escapeHtml(r.filename)}</span>
                    <span class="code-pill">${escapeHtml(r.game_code || "NDS")}</span>
                  </div>
                  <div class="rom-card-sub">
                    ${escapeHtml(r.game_title || "Sin título")} · ${sizeMb}${dateStr ? ` · ${escapeHtml(dateStr)}` : ""}
                  </div>
                </div>
                <div>${actionHtml}</div>
              </div>
            `;
          })
          .join("");

        htmlParts.push(`
          <div class="rom-group">
            <h4 class="rom-group-title">${escapeHtml(groupName)}</h4>
            <div class="rom-cards-grid">${cardsHtml}</div>
          </div>
        `);
      }

      container.innerHTML = htmlParts.join("");
    } catch (err) {
      container.innerHTML = `<div class="muted-text">Error cargando lista de ROMs: ${escapeHtml(err.message)}</div>`;
    }
  }

  async function switchActiveRom(romPath) {
    try {
      showToast("Cargando ROM seleccionada…", "info", 2400);
      await apiFetch("/api/roms/load", {
        method: "POST",
        body: JSON.stringify({ path: romPath }),
      });
      state.spriteCacheBust = Date.now();
      state.trainerSpriteCacheBust = Date.now();
      state.texCacheBust = Date.now();
      await refreshStatus();
      await reloadAllData();
      await loadAvailableRoms();
      closeImportModal();
      showToast("ROM cargada y editor actualizado correctamente.", "success", 4000);
    } catch (err) {
      showToast(`No se pudo cargar la ROM: ${err.message}`, "error", 5000);
    }
  }

  function uploadRomFile(file) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".nds")) {
      showToast("Selecciona un archivo con extensión .nds válido.", "warning");
      return;
    }

    const wrap = $("rom-upload-progress-wrap");
    const bar = $("rom-upload-progress-bar");
    const pctEl = $("rom-upload-pct");
    const bytesEl = $("rom-upload-bytes");
    const nameEl = $("rom-upload-filename");

    wrap.classList.remove("hidden");
    nameEl.textContent = `Subiendo ${file.name}…`;
    bar.style.width = "0%";
    pctEl.textContent = "0%";
    const totalMb = (file.size / (1024 * 1024)).toFixed(2);
    bytesEl.textContent = `0.00 MB / ${totalMb} MB`;

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/roms/upload?filename=${encodeURIComponent(file.name)}`);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.setRequestHeader("X-Filename", file.name);

    xhr.upload.onprogress = (ev) => {
      if (!ev.lengthComputable) return;
      const pct = Math.min(100, Math.round((ev.loaded / ev.total) * 100));
      const loadedMb = (ev.loaded / (1024 * 1024)).toFixed(2);
      bar.style.width = `${pct}%`;
      pctEl.textContent = `${pct}%`;
      bytesEl.textContent = `${loadedMb} MB / ${totalMb} MB`;
    };

    xhr.onload = async () => {
      try {
        const res = JSON.parse(xhr.responseText || "{}");
        if (xhr.status >= 200 && xhr.status < 300 && res.ok !== false) {
          bar.style.width = "100%";
          pctEl.textContent = "100%";
          state.spriteCacheBust = Date.now();
          state.trainerSpriteCacheBust = Date.now();
          state.texCacheBust = Date.now();
          await refreshStatus();
          await reloadAllData();
          await loadAvailableRoms();
          wrap.classList.add("hidden");
          $("rom-file-input").value = "";
          closeImportModal();
          showToast(`ROM "${file.name}" importada y cargada correctamente.`, "success", 4500);
        } else {
          throw new Error(res.error || `Error HTTP ${xhr.status}`);
        }
      } catch (err) {
        showToast(`Error al importar ROM: ${err.message}`, "error", 5500);
      }
    };

    xhr.onerror = () => {
      showToast("Error de red durante la subida del archivo .nds.", "error", 5000);
    };

    xhr.send(file);
  }

  function openImportModal() {
    $("import-modal").classList.remove("hidden");
    loadAvailableRoms();
  }

  function closeImportModal() {
    $("import-modal").classList.add("hidden");
  }

  // --- Export ROM Modal ---
  function openExportModal() {
    const modal = $("export-modal");
    const summaryEl = $("export-changes-summary");
    const resultEl = $("export-result-box");
    const historyBox = $("export-history-box");
    const historyList = $("export-history-list");

    resultEl.classList.add("hidden");
    resultEl.innerHTML = "";

    const st = state.status || {};
    const dirty = Number(st.dirty_count || 0);
    const narcs = Array.isArray(st.dirty_narcs) ? st.dirty_narcs : [];
    const changes = Array.isArray(st.changes) ? st.changes : [];

    if (dirty === 0) {
      summaryEl.innerHTML = `<span class="muted-text">No hay cambios pendientes en memoria (se exportará una copia limpia).</span>`;
    } else {
      const listItems = (changes.length ? changes : narcs)
        .map((c) => {
          if (typeof c === "string") return `<li><code>${escapeHtml(c)}</code></li>`;
          const lbl = c.domain ? `[${c.domain}] ${c.target || ""}` : JSON.stringify(c);
          return `<li><code>${escapeHtml(lbl)}</code></li>`;
        })
        .join("");
      summaryEl.innerHTML = `
        <strong>${dirty} archivo(s) NARC modificados listos para empaquetar:</strong>
        <ul style="margin:6px 0 0;padding-left:18px;">${listItems}</ul>
      `;
    }

    const exportsList = Array.isArray(st.exports) ? st.exports : [];
    if (exportsList.length > 0) {
      historyBox.classList.remove("hidden");
      historyList.innerHTML = exportsList
        .slice(0, 8)
        .map((ex) => {
          if (typeof ex === "string") return `<li><code>${escapeHtml(ex)}</code></li>`;
          const name = ex.filename || ex.name || ex.path || "ROM";
          return `<li><code>${escapeHtml(name)}</code></li>`;
        })
        .join("");
    } else {
      historyBox.classList.add("hidden");
    }

    modal.classList.remove("hidden");
    $("export-filename").focus();
  }

  function closeExportModal() {
    $("export-modal").classList.add("hidden");
  }

  async function handleExportSubmit(ev) {
    ev.preventDefault();
    const filename = $("export-filename").value.trim() || "Pokemon_Blanca_Editada.nds";
    const btn = $("btn-confirm-export");
    const resultEl = $("export-result-box");

    btn.disabled = true;
    btn.textContent = "Exportando ROM…";
    try {
      const res = await apiFetch("/api/export", {
        method: "POST",
        body: JSON.stringify({ filename }),
      });
      const outPath = res.output_path || res.path || res.rom_path || filename;
      const crcInfo = res.header_crc !== undefined
        ? `CRC-16 cabecera: ${res.header_crc}${res.valid_crc === false ? " (Advertencia)" : " (Verificado)"}`
        : res.crc16 !== undefined
        ? `CRC-16 cabecera: 0x${Number(res.crc16).toString(16).toUpperCase().padStart(4, "0")}`
        : "CRC-16 verificado correctamente";
      const sizeBytes = res.size_bytes || res.size || 0;
      const sizeMb = sizeBytes ? ` (${(sizeBytes / (1024 * 1024)).toFixed(2)} MB)` : "";

      resultEl.innerHTML = `
        <div><strong>ROM exportada con éxito</strong>${escapeHtml(sizeMb)}</div>
        <div class="mt-8">Ruta: <code>${escapeHtml(outPath)}</code></div>
        <div class="mt-8">Estado: <strong>${escapeHtml(crcInfo)}</strong></div>
      `;
      resultEl.classList.remove("hidden");
      showToast("Nueva ROM .nds exportada correctamente.", "success", 4500);
      await refreshStatus();
    } catch (err) {
      showToast(`Error al exportar ROM: ${err.message}`, "error", 5000);
    } finally {
      btn.disabled = false;
      btn.textContent = "Exportar ROM ahora";
    }
  }

  // =========================================================================
  // Metadata Loading
  // =========================================================================
  function rebuildOptionCaches() {
    const m = state.metadata;
    const speciesHtml = buildOptionsHtml(m.species, true);
    state.metadataVersion += 1;
    state.optionsHtml = {
      types: buildOptionsHtml(m.types),
      abilities: buildOptionsHtml(m.abilities, true),
      items: buildOptionsHtml(m.items, true),
      moves: buildOptionsHtml(m.moves, true),
      species: speciesHtml,
      speciesWithNone: `<option value="0">— Ninguna —</option>${speciesHtml}`,
      growth_rates: buildOptionsHtml(m.growth_rates),
      egg_groups: buildOptionsHtml(m.egg_groups),
      evolution_methods: buildOptionsHtml(m.evolution_methods),
      trainer_classes: buildOptionsHtml(m.trainer_classes, true),
      battle_types: buildOptionsHtml(m.battle_types),
      categories: buildOptionsHtml(m.categories),
      targets: buildOptionsHtml(m.targets),
      stats: buildOptionsHtml(m.stats),
      ability_slots: buildOptionsHtml(ABILITY_SLOTS),
      gender_flags: buildOptionsHtml(GENDER_FLAGS),
    };
  }

  async function loadMetadata() {
    const raw = await apiFetch("/api/metadata");
    state.metadata = {
      types: normalizeIdNameList(raw.types),
      abilities: normalizeIdNameList(raw.abilities),
      items: normalizeIdNameList(raw.items),
      moves: normalizeIdNameList(raw.moves),
      species: normalizeIdNameList(raw.species),
      growth_rates: normalizeIdNameList(raw.growth_rates),
      egg_groups: normalizeIdNameList(raw.egg_groups),
      evolution_methods: normalizeIdNameList(raw.evolution_methods),
      trainer_classes: normalizeIdNameList(raw.trainer_classes),
      battle_types: normalizeIdNameList(raw.battle_types),
      categories: normalizeIdNameList(raw.move_categories || raw.categories, DEFAULT_MOVE_CATEGORIES),
      targets: normalizeIdNameList(raw.move_targets || raw.targets, DEFAULT_MOVE_TARGETS),
      stats: normalizeIdNameList(raw.move_stats || raw.stats, DEFAULT_MOVE_STATS),
      flags: Array.isArray(raw.move_flags || raw.flags) && (raw.move_flags || raw.flags).length
        ? (raw.move_flags || raw.flags)
        : DEFAULT_MOVE_FLAGS,
    };
    rebuildOptionCaches();
  }

  // =========================================================================
  // Tab Switching
  // =========================================================================
  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === `tab-${tabName}`);
    });
    if (tabName === "worldmap" && worldMapViewer) {
      requestAnimationFrame(() => {
        worldMapViewer.resize();
        worldMapViewer.requestRender();
      });
    } else if (tabName === "mapeditor" && state.mapSubtab === "terrain") {
      requestAnimationFrame(() => {
        if (state.mapViewMode !== "2d" && map3dViewer) {
          map3dViewer.resize();
          map3dViewer.requestRender();
        }
      });
    }
  }

  // =========================================================================
  // TAB 1: POKÉMON
  // =========================================================================
  async function loadPokemonList() {
    const res = await apiFetch("/api/pokemon");
    state.pokemonList = unwrapList(res, ["pokemon", "items", "data"]);
    $("count-pokemon").textContent = String(state.pokemonList.length);
    $("count-sprites").textContent = String(state.pokemonList.length);
    renderPokemonSidebar();
    renderSpriteSidebar();

    if (!state.metadata.species.length && state.pokemonList.length) {
      state.metadata.species = state.pokemonList.map((p) => ({ id: p.id, name: p.name }));
      rebuildOptionCaches();
    }
  }

  function renderPokemonSidebar(ensureSelected = false) {
    const q = $("poke-search").value.trim().toLowerCase();
    const showForms = $("poke-show-forms").checked;

    const filtered = state.pokemonList.filter((p) => {
      if (!showForms && p.is_form) return false;
      if (!q) return true;
      return (
        String(p.id).includes(q) ||
        (p.name || "").toLowerCase().includes(q) ||
        (p.type1_name || "").toLowerCase().includes(q) ||
        (p.type2_name || "").toLowerCase().includes(q)
      );
    });

    renderProgressiveList({
      listEl: $("poke-list"),
      key: "pokemon",
      items: filtered,
      ensureSelected,
      isSelected: (p) => p.id === state.selectedPokemonId,
      renderItem: (p) => {
        const active = p.id === state.selectedPokemonId ? "active" : "";
        const t1 = renderTypeBadge(p.type1, p.type1_name);
        const t2 = p.type2 !== p.type1 ? renderTypeBadge(p.type2, p.type2_name) : "";
        return `
          <button type="button" class="list-item ${active}" data-id="${p.id}">
            <div class="list-item-main">
              <div class="list-item-title">
                <span class="list-item-id">#${padId(p.id)}</span>
                <span>${escapeHtml(p.name)}</span>
              </div>
              <div class="list-item-sub">BST ${p.bst} · PS ${p.hp} / Atq ${p.atk} / Vel ${p.spe}</div>
            </div>
            <div class="list-item-badges">${t1}${t2}</div>
          </button>
        `;
      },
    });
  }

  function updateStatBar(statKey, value) {
    const num = Math.max(0, Math.min(255, Number(value) || 0));
    const pct = Math.min(100, Math.round((num / 200) * 100));
    const fill = $(`bar-${statKey}`);
    if (!fill) return;
    fill.style.width = `${pct}%`;
    if (num < 50) fill.style.backgroundColor = "#ff453a";
    else if (num < 80) fill.style.backgroundColor = "#ffd60a";
    else if (num < 110) fill.style.backgroundColor = "#30d158";
    else fill.style.backgroundColor = "#2997ff";
  }

  function recalcPokemonBst() {
    const keys = ["hp", "atk", "def_", "spa", "spd", "spe"];
    let total = 0;
    for (const k of keys) {
      const val = Number($(`stat-${k}`).value) || 0;
      total += val;
      updateStatBar(k, val);
    }
    $("poke-bst").textContent = String(total);
  }

  function updateHeightWeightHints() {
    const h = Number($("poke-height").value) || 0;
    const w = Number($("poke-weight").value) || 0;
    $("poke-height-m").textContent = `(${(h / 10).toFixed(1)} m)`;
    $("poke-weight-kg").textContent = `(${(w / 10).toFixed(1)} kg)`;
  }

  function appendLearnsetRow(level = 1, moveId = 1) {
    const tbody = $("poke-learnset-body");
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input type="number" class="input input-sm mono ls-level" min="0" max="100" value="${Number(level)}" /></td>
      <td><select class="input input-sm ls-move"></select></td>
      <td><button type="button" class="btn-icon btn-delete-row" title="Eliminar movimiento">${iconSvg("close")}</button></td>
    `;
    const sel = tr.querySelector(".ls-move");
    sel.innerHTML = state.optionsHtml.moves;
    sel.value = String(moveId);
    tr.querySelector(".btn-delete-row").addEventListener("click", () => tr.remove());
    tbody.appendChild(tr);
  }

  function getEvoMethodMeta(methodId) {
    return state.metadata.evolution_methods.find((m) => Number(m.id) === Number(methodId)) || {
      id: methodId,
      param_type: "value",
    };
  }

  function renderEvoParamControl(row, methodId, currentParam = 0) {
    const wrap = row.querySelector(".evo-param-wrap");
    const meta = getEvoMethodMeta(methodId);
    const ptype = meta.param_type || "none";

    if (ptype === "none") {
      wrap.innerHTML = `<input type="text" class="input input-sm evo-param" data-param-type="none" value="0" disabled title="Este método no usa parámetro" />`;
    } else if (ptype === "item") {
      wrap.innerHTML = `<select class="input input-sm evo-param" data-param-type="item">${state.optionsHtml.items}</select>`;
      wrap.querySelector("select").value = String(currentParam);
    } else if (ptype === "move") {
      wrap.innerHTML = `<select class="input input-sm evo-param" data-param-type="move">${state.optionsHtml.moves}</select>`;
      wrap.querySelector("select").value = String(currentParam);
    } else if (ptype === "species") {
      wrap.innerHTML = `<select class="input input-sm evo-param" data-param-type="species">${state.optionsHtml.species}</select>`;
      wrap.querySelector("select").value = String(currentParam);
    } else {
      const placeholder = ptype === "level" ? "Nivel" : "Valor";
      const max = ptype === "level" ? 100 : 65535;
      wrap.innerHTML = `<input type="number" class="input input-sm mono evo-param" data-param-type="${ptype}" min="0" max="${max}" value="${Number(currentParam) || 0}" placeholder="${placeholder}" title="${placeholder}" />`;
    }
  }

  function appendEvolutionRow(evo = { method: 4, param: 16, target_species: 1 }) {
    const list = $("poke-evo-list");
    if (list.children.length >= 7) {
      showToast("Máximo 7 ranuras de evolución por Pokémon.", "warning");
      return;
    }
    const slotNum = list.children.length + 1;
    const row = document.createElement("div");
    row.className = "evo-row";
    row.innerHTML = `
      <span class="evo-slot-num">#${slotNum}</span>
      <select class="input input-sm evo-method"></select>
      <div class="evo-param-wrap"></div>
      <select class="input input-sm evo-target"></select>
      <button type="button" class="btn-icon btn-delete-row" title="Eliminar ranura">${iconSvg("close")}</button>
    `;

    const methodSel = row.querySelector(".evo-method");
    methodSel.innerHTML = state.optionsHtml.evolution_methods;
    methodSel.value = String(evo.method ?? 0);

    const targetSel = row.querySelector(".evo-target");
    targetSel.innerHTML = state.optionsHtml.speciesWithNone;
    targetSel.value = String(evo.target_species ?? 0);

    renderEvoParamControl(row, evo.method ?? 0, evo.param ?? 0);

    methodSel.addEventListener("change", () => {
      renderEvoParamControl(row, Number(methodSel.value), 0);
    });
    row.querySelector(".btn-delete-row").addEventListener("click", () => {
      row.remove();
      [...list.children].forEach((el, idx) => {
        el.querySelector(".evo-slot-num").textContent = `#${idx + 1}`;
      });
    });

    list.appendChild(row);
  }

  async function selectPokemon(speciesId) {
    state.selectedPokemonId = Number(speciesId);
    renderPokemonSidebar(true);

    try {
      const p = await apiFetch(`/api/pokemon/${speciesId}`);
      state.currentPokemon = p;

      $("poke-empty").classList.add("hidden");
      $("poke-form").classList.remove("hidden");

      $("poke-id-badge").textContent = `#${padId(p.id)}`;
      $("poke-name").value = p.name || "";
      $("poke-name").disabled = !p.name_editable;
      $("poke-form-badge").classList.toggle("hidden", !p.is_form);

      $("poke-category").value = p.pokedex_category || "";
      $("poke-category").disabled = Boolean(p.is_form);
      $("poke-description").value = p.pokedex_description || "";
      $("poke-description").disabled = Boolean(p.is_form);

      $("poke-hero-sprite").src = `/api/sprites/${p.id}/image.png?view=front&shiny=0&scale=2&female=0&_t=${state.spriteCacheBust}`;

      const evDetail = p.ev_yield_detail || {};
      for (const k of ["hp", "atk", "def_", "spa", "spd", "spe"]) {
        $(`stat-${k}`).value = p[k] ?? 0;
        $(`ev-${k}`).value = evDetail[k] ?? 0;
      }
      recalcPokemonBst();

      populateSelect($("poke-type1"), state.optionsHtml.types, p.type1);
      populateSelect($("poke-type2"), state.optionsHtml.types, p.type2);
      populateSelect($("poke-ability1"), state.optionsHtml.abilities, p.ability1);
      populateSelect($("poke-ability2"), state.optionsHtml.abilities, p.ability2);
      populateSelect($("poke-hidden-ability"), state.optionsHtml.abilities, p.hidden_ability);
      populateSelect($("poke-egg1"), state.optionsHtml.egg_groups, p.egg_group1);
      populateSelect($("poke-egg2"), state.optionsHtml.egg_groups, p.egg_group2);
      populateSelect($("poke-growth"), state.optionsHtml.growth_rates, p.growth_rate);

      populateSelect($("poke-item1"), state.optionsHtml.items, p.item1);
      populateSelect($("poke-item2"), state.optionsHtml.items, p.item2);
      populateSelect($("poke-item3"), state.optionsHtml.items, p.item3);

      $("poke-catch").value = p.catch_rate ?? 0;
      $("poke-friendship").value = p.base_friendship ?? 0;
      $("poke-base-exp").value = p.base_exp ?? 0;
      $("poke-height").value = p.height ?? 0;
      $("poke-weight").value = p.weight ?? 0;
      $("poke-gender").value = p.gender_ratio ?? 0;
      $("poke-hatch").value = p.hatch_cycles ?? 0;
      $("poke-escape").value = p.escape_rate ?? 0;
      updateHeightWeightHints();

      const lsBody = $("poke-learnset-body");
      lsBody.innerHTML = "";
      (p.learnset || []).forEach((entry) => appendLearnsetRow(entry.level, entry.move_id));

      const evoList = $("poke-evo-list");
      evoList.innerHTML = "";
      (p.evolutions || []).forEach((evo) => appendEvolutionRow(evo));
    } catch (err) {
      showToast(`Error al cargar Pokémon #${speciesId}: ${err.message}`, "error");
    }
  }

  async function savePokemon(ev) {
    ev.preventDefault();
    if (!state.currentPokemon) return;

    const btn = $("btn-save-pokemon");
    btn.disabled = true;
    btn.textContent = "Guardando…";

    try {
      const learnset = [...$("poke-learnset-body").querySelectorAll("tr")].map((tr) => ({
        level: Number(tr.querySelector(".ls-level").value) || 0,
        move_id: Number(tr.querySelector(".ls-move").value) || 0,
      }));

      const evolutions = [...$("poke-evo-list").querySelectorAll(".evo-row")].map((row) => {
        const paramEl = row.querySelector(".evo-param");
        return {
          method: Number(row.querySelector(".evo-method").value) || 0,
          param: paramEl && !paramEl.disabled ? Number(paramEl.value) || 0 : 0,
          target_species: Number(row.querySelector(".evo-target").value) || 0,
        };
      });

      const payload = {
        hp: Number($("stat-hp").value),
        atk: Number($("stat-atk").value),
        def_: Number($("stat-def_").value),
        spa: Number($("stat-spa").value),
        spd: Number($("stat-spd").value),
        spe: Number($("stat-spe").value),
        ev_yield_detail: {
          hp: Number($("ev-hp").value) || 0,
          atk: Number($("ev-atk").value) || 0,
          def_: Number($("ev-def_").value) || 0,
          spa: Number($("ev-spa").value) || 0,
          spd: Number($("ev-spd").value) || 0,
          spe: Number($("ev-spe").value) || 0,
        },
        type1: Number($("poke-type1").value),
        type2: Number($("poke-type2").value),
        ability1: Number($("poke-ability1").value),
        ability2: Number($("poke-ability2").value),
        hidden_ability: Number($("poke-hidden-ability").value),
        egg_group1: Number($("poke-egg1").value),
        egg_group2: Number($("poke-egg2").value),
        growth_rate: Number($("poke-growth").value),
        item1: Number($("poke-item1").value),
        item2: Number($("poke-item2").value),
        item3: Number($("poke-item3").value),
        catch_rate: Number($("poke-catch").value),
        base_friendship: Number($("poke-friendship").value),
        base_exp: Number($("poke-base-exp").value),
        height: Number($("poke-height").value),
        weight: Number($("poke-weight").value),
        gender_ratio: Number($("poke-gender").value),
        hatch_cycles: Number($("poke-hatch").value),
        escape_rate: Number($("poke-escape").value),
        learnset,
        evolutions,
      };

      if (state.currentPokemon.name_editable) {
        payload.name = $("poke-name").value;
      }
      if (!state.currentPokemon.is_form) {
        payload.pokedex_category = $("poke-category").value;
        payload.pokedex_description = $("poke-description").value;
      }

      const updated = await apiFetch(`/api/pokemon/${state.currentPokemon.id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });

      const idx = state.pokemonList.findIndex((x) => x.id === updated.id);
      if (idx >= 0) {
        state.pokemonList[idx] = {
          ...state.pokemonList[idx],
          name: updated.name,
          type1: updated.type1,
          type1_name: updated.type1_name,
          type2: updated.type2,
          type2_name: updated.type2_name,
          hp: updated.hp,
          atk: updated.atk,
          def_: updated.def_,
          spa: updated.spa,
          spd: updated.spd,
          spe: updated.spe,
          bst: updated.bst,
        };
      }

      await selectPokemon(updated.id);
      await refreshStatus();
      showToast(`Pokémon #${padId(updated.id)} (${updated.name}) guardado en memoria.`, "success");
    } catch (err) {
      showToast(`Error al guardar Pokémon: ${err.message}`, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Guardar Pokémon";
    }
  }

  // =========================================================================
  // TAB 2: SPRITES
  // =========================================================================
  function renderSpriteSidebar(ensureSelected = false) {
    const q = $("sprite-search").value.trim().toLowerCase();
    const filtered = state.pokemonList.filter((p) => {
      if (!q) return true;
      return String(p.id).includes(q) || (p.name || "").toLowerCase().includes(q);
    });

    renderProgressiveList({
      listEl: $("sprite-list"),
      key: "sprites",
      items: filtered,
      ensureSelected,
      isSelected: (p) => p.id === state.selectedSpriteId,
      renderItem: (p) => {
        const active = p.id === state.selectedSpriteId ? "active" : "";
        return `
          <button type="button" class="list-item ${active}" data-id="${p.id}">
            <div class="list-item-main">
              <div class="list-item-title">
                <span class="list-item-id">#${padId(p.id)}</span>
                <span>${escapeHtml(p.name)}</span>
              </div>
            </div>
            <div class="list-item-badges">${renderTypeBadge(p.type1, p.type1_name)}</div>
          </button>
        `;
      },
    });
  }

  function renderPaletteGrid(gridEl, colors, idPrefix) {
    gridEl.innerHTML = (colors || [])
      .map((hex, idx) => {
        const cleanHex = /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex.toUpperCase() : "#000000";
        if (idx === 0) {
          return `
            <div class="pal-swatch transparent-slot" title="Color 0: Transparente en NDS">
              <div class="pal-transparent-box checker-bg" data-pal-idx="0" data-hex="${cleanHex}"></div>
              <div class="pal-meta">
                <span class="pal-idx">#0 Transp.</span>
                <span class="pal-hex">${cleanHex}</span>
              </div>
            </div>
          `;
        }
        return `
          <div class="pal-swatch">
            <input type="color" class="pal-color-input" data-pal-idx="${idx}" value="${cleanHex}" />
            <div class="pal-meta">
              <span class="pal-idx">Color #${idx}</span>
              <span class="pal-hex" id="${idPrefix}-${idx}">${cleanHex}</span>
            </div>
          </div>
        `;
      })
      .join("");

    gridEl.querySelectorAll(".pal-color-input").forEach((inp) => {
      inp.addEventListener("input", () => {
        const idx = inp.dataset.palIdx;
        const lbl = $(`${idPrefix}-${idx}`);
        if (lbl) lbl.textContent = inp.value.toUpperCase();
      });
    });
  }

  function renderPaletteEditor() {
    const info = state.spriteInfo;
    if (!info) return;
    const colors = state.spriteShiny ? info.palette_shiny : info.palette_normal;
    $("spr-pal-mode-badge").textContent = state.spriteShiny ? "Shiny (+19)" : "Normal (+18)";
    renderPaletteGrid($("spr-palette-grid"), colors, "pal-hex");
  }

  function refreshSpriteImages() {
    const id = state.selectedSpriteId;
    const info = state.spriteInfo;
    if (!id || !info) return;

    const views = info.views || {};
    const shiny = state.spriteShiny ? 1 : 0;
    const scale = state.spriteScale;
    const ts = state.spriteCacheBust;

    const map = [
      { view: "front", imgId: "spr-img-front", labelId: "spr-info-front", baseOff: "+00", femOff: "+01" },
      { view: "back", imgId: "spr-img-back", labelId: "spr-info-back", baseOff: "+09", femOff: "+10" },
      { view: "front_sheet", imgId: "spr-img-front-sheet", labelId: "spr-info-front-sheet", baseOff: "+02", femOff: "+03" },
      { view: "back_sheet", imgId: "spr-img-back-sheet", labelId: "spr-info-back-sheet", baseOff: "+11", femOff: "+12" },
    ];

    for (const item of map) {
      const img = $(item.imgId);
      const lbl = $(item.labelId);
      const wantFemale = state.spriteFemale && Boolean(views[`${item.view}_female`]);
      const viewMeta = views[wantFemale ? `${item.view}_female` : item.view];

      if (!viewMeta) {
        img.removeAttribute("src");
        img.alt = "Vista no disponible";
        lbl.textContent = "N/D";
        continue;
      }

      const femParam = wantFemale ? 1 : 0;
      const offStr = wantFemale ? item.femOff : item.baseOff;
      const fallbackNote = state.spriteFemale && !wantFemale ? " (base)" : "";
      lbl.textContent = `${offStr} · ${viewMeta.width}×${viewMeta.height}${fallbackNote}`;
      img.src = `/api/sprites/${id}/image.png?view=${item.view}&shiny=${shiny}&scale=${scale}&female=${femParam}&_t=${ts}`;
    }
  }

  async function selectSpriteSpecies(speciesId) {
    state.selectedSpriteId = Number(speciesId);
    renderSpriteSidebar(true);

    try {
      const info = await apiFetch(`/api/sprites/${speciesId}`);
      state.spriteInfo = info;

      if (!info.has_female_variant && state.spriteFemale) {
        state.spriteFemale = false;
      }

      const femaleBtn = $("spr-gender-female");
      femaleBtn.disabled = !info.has_female_variant;
      $("spr-gender-male").classList.toggle("active", !state.spriteFemale);
      femaleBtn.classList.toggle("active", state.spriteFemale);

      const speciesEntry = state.pokemonList.find((p) => p.id === Number(speciesId));
      const spName = speciesEntry ? speciesEntry.name : `Especie #${speciesId}`;

      $("sprite-empty").classList.add("hidden");
      $("sprite-editor").classList.remove("hidden");
      $("spr-title").textContent = `Sprites — #${padId(speciesId)} ${spName}`;
      $("spr-meta-info").textContent = `Slot base en a/0/0/4: índice ${info.slot_base} · Variante hembra: ${info.has_female_variant ? "Disponible" : "No disponible"}`;

      refreshSpriteImages();
      renderPaletteEditor();
    } catch (err) {
      showToast(`Error al cargar sprites de #${speciesId}: ${err.message}`, "error");
    }
  }

  function handlePngFileSelected(file) {
    if (!file) return;
    if (!file.type.includes("png") && !file.name.toLowerCase().endsWith(".png")) {
      showToast("Por favor selecciona un archivo de imagen .PNG válido.", "warning");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const base64 = dataUrl.replace(/^data:image\/[^;]+;base64,/, "");
      state.uploadedPngBase64 = base64;

      const previewImg = $("spr-upload-preview");
      previewImg.onload = () => {
        $("spr-upload-dims").textContent = `${previewImg.naturalWidth}×${previewImg.naturalHeight} px · ${(file.size / 1024).toFixed(1)} KB`;
      };
      previewImg.src = dataUrl;
      $("spr-upload-name").textContent = file.name;
      $("spr-drop-prompt").classList.add("hidden");
      $("spr-upload-preview-wrap").classList.remove("hidden");
      $("btn-replace-sprite").disabled = false;
    };
    reader.readAsDataURL(file);
  }

  function clearUploadedPng() {
    state.uploadedPngBase64 = null;
    $("spr-file-input").value = "";
    $("spr-upload-preview").removeAttribute("src");
    $("spr-drop-prompt").classList.remove("hidden");
    $("spr-upload-preview-wrap").classList.add("hidden");
    $("btn-replace-sprite").disabled = true;
  }

  async function replaceSpriteFromUpload() {
    if (!state.selectedSpriteId || !state.uploadedPngBase64) return;
    const btn = $("btn-replace-sprite");
    btn.disabled = true;
    btn.textContent = "Importando…";

    try {
      const view = $("spr-replace-view").value;
      const updatePalette = $("spr-replace-palette").value;
      const res = await apiFetch(`/api/sprites/${state.selectedSpriteId}/replace`, {
        method: "POST",
        body: JSON.stringify({
          view,
          png_base64: state.uploadedPngBase64,
          update_palette: updatePalette,
          female: state.spriteFemale,
        }),
      });

      state.spriteCacheBust = Date.now();
      await selectSpriteSpecies(state.selectedSpriteId);
      if (state.selectedPokemonId === state.selectedSpriteId) {
        $("poke-hero-sprite").src = `/api/sprites/${state.selectedSpriteId}/image.png?view=front&shiny=0&scale=2&female=0&_t=${state.spriteCacheBust}`;
      }
      await refreshStatus();

      const rep = res.replace_result || res;
      const resizeNote = rep.resized_from ? ` (redimensionado desde ${rep.resized_from[0]}×${rep.resized_from[1]})` : "";
      showToast(`Sprite ${view} reemplazado${resizeNote}.`, "success");
    } catch (err) {
      showToast(`Error al reemplazar sprite: ${err.message}`, "error");
    } finally {
      btn.disabled = !state.uploadedPngBase64;
      btn.textContent = "Importar y Reemplazar Sprite";
    }
  }

  async function applySpritePalette() {
    if (!state.selectedSpriteId || !state.spriteInfo) return;
    const btn = $("btn-apply-palette");
    btn.disabled = true;
    btn.textContent = "Aplicando…";

    try {
      const baseColors = state.spriteShiny
        ? state.spriteInfo.palette_shiny
        : state.spriteInfo.palette_normal;
      const colors = [baseColors[0] || "#000000"];
      const grid = $("spr-palette-grid");
      for (let i = 1; i < 16; i++) {
        const inp = grid.querySelector(`.pal-color-input[data-pal-idx="${i}"]`);
        colors.push(inp ? inp.value.toUpperCase() : (baseColors[i] || "#000000"));
      }

      await apiFetch(`/api/sprites/${state.selectedSpriteId}/palette`, {
        method: "PUT",
        body: JSON.stringify({
          shiny: state.spriteShiny,
          colors,
        }),
      });

      state.spriteCacheBust = Date.now();
      await selectSpriteSpecies(state.selectedSpriteId);
      if (state.selectedPokemonId === state.selectedSpriteId && !state.spriteShiny) {
        $("poke-hero-sprite").src = `/api/sprites/${state.selectedSpriteId}/image.png?view=front&shiny=0&scale=2&female=0&_t=${state.spriteCacheBust}`;
      }
      await refreshStatus();
      showToast(`Paleta ${state.spriteShiny ? "Shiny" : "Normal"} actualizada correctamente.`, "success");
    } catch (err) {
      showToast(`Error al aplicar paleta: ${err.message}`, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Aplicar Paleta";
    }
  }

  // =========================================================================
  // TAB 3: ENTRENADORES + INTEGRATED TRAINER SPRITES (a/0/7/2)
  // =========================================================================
  async function loadTrainersList() {
    const res = await apiFetch("/api/trainers");
    state.trainersList = unwrapList(res, ["trainers", "items", "data"]);
    $("count-trainers").textContent = String(state.trainersList.length);
    renderTrainersSidebar();
  }

  function renderTrainersSidebar(ensureSelected = false) {
    const q = $("trainer-search").value.trim().toLowerCase();
    const filtered = state.trainersList.filter((t) => {
      if (!q) return true;
      return (
        String(t.id).includes(q) ||
        (t.name || "").toLowerCase().includes(q) ||
        (t.class_name || "").toLowerCase().includes(q) ||
        (t.battle_type_name || "").toLowerCase().includes(q)
      );
    });

    renderProgressiveList({
      listEl: $("trainer-list"),
      key: "trainers",
      items: filtered,
      ensureSelected,
      isSelected: (t) => t.id === state.selectedTrainerId,
      renderItem: (t) => {
        const active = t.id === state.selectedTrainerId ? "active" : "";
        return `
          <button type="button" class="list-item ${active}" data-id="${t.id}">
            <div class="list-item-main">
              <div class="list-item-title">
                <span class="list-item-id">#${padId(t.id)}</span>
                <span>${escapeHtml(t.name || "(Sin nombre)")}</span>
              </div>
              <div class="list-item-sub">${escapeHtml(t.class_name)} · ${escapeHtml(t.battle_type_name)}</div>
            </div>
            <div class="list-item-badges">
              <span class="mono-id" style="font-size:11px;">${t.num_pokemon} Pkmn</span>
            </div>
          </button>
        `;
      },
    });
  }

  function appendPartyCard(mon = {}) {
    const grid = $("tr-party-grid");
    if (grid.children.length >= 6) {
      showToast("Un entrenador no puede tener más de 6 Pokémon.", "warning");
      return;
    }

    const idx = grid.children.length;
    const spId = mon.species_id ?? 1;
    const moves = Array.isArray(mon.moves) ? mon.moves : [0, 0, 0, 0];
    const card = document.createElement("div");
    card.className = "party-card";
    card.innerHTML = `
      <div class="party-card-head">
        <div class="party-slot-title">
          <img class="party-mini-sprite checker-bg pixelated" src="/api/sprites/${spId}/image.png?view=front&shiny=0&scale=1&female=0&_t=${state.spriteCacheBust}" alt="" loading="lazy" decoding="async" />
          <span class="party-slot-label">Ranura #${idx + 1}</span>
        </div>
        <button type="button" class="btn btn-xs btn-glass btn-delete-row">Eliminar</button>
      </div>

      <div class="form-grid-2">
        <div class="field">
          <label>Especie</label>
          <select class="input input-sm pk-species"></select>
        </div>
        <div class="field">
          <label>Objeto equipado</label>
          <select class="input input-sm pk-item"></select>
        </div>
      </div>

      <div class="form-grid-3">
        <div class="field">
          <label>Nivel (1–100)</label>
          <input type="number" class="input input-sm mono pk-level" min="1" max="100" value="${mon.level ?? 5}" />
        </div>
        <div class="field">
          <label>IV (0–255)</label>
          <input type="number" class="input input-sm mono pk-iv" min="0" max="255" value="${mon.iv ?? 0}" />
        </div>
        <div class="field">
          <label>Forma</label>
          <input type="number" class="input input-sm mono pk-form" min="0" max="255" value="${mon.form ?? 0}" />
        </div>
      </div>

      <div class="form-grid-2">
        <div class="field">
          <label>Ranura Habilidad</label>
          <select class="input input-sm pk-ability"></select>
        </div>
        <div class="field">
          <label>Género</label>
          <select class="input input-sm pk-gender"></select>
        </div>
      </div>

      <div class="field">
        <label>Movimientos predefinidos (0 = por nivel)</label>
        <div class="party-moves-grid">
          <select class="input input-sm pk-move0"></select>
          <select class="input input-sm pk-move1"></select>
          <select class="input input-sm pk-move2"></select>
          <select class="input input-sm pk-move3"></select>
        </div>
      </div>
    `;

    const spSel = card.querySelector(".pk-species");
    spSel.innerHTML = state.optionsHtml.species;
    spSel.value = String(spId);
    spSel.addEventListener("change", () => {
      const img = card.querySelector(".party-mini-sprite");
      img.src = `/api/sprites/${spSel.value}/image.png?view=front&shiny=0&scale=1&female=0&_t=${state.spriteCacheBust}`;
    });

    const itemSel = card.querySelector(".pk-item");
    itemSel.innerHTML = state.optionsHtml.items;
    itemSel.value = String(mon.held_item ?? 0);

    const abSel = card.querySelector(".pk-ability");
    abSel.innerHTML = state.optionsHtml.ability_slots;
    abSel.value = String(mon.ability_slot ?? 0);

    const genSel = card.querySelector(".pk-gender");
    genSel.innerHTML = state.optionsHtml.gender_flags;
    genSel.value = String(mon.gender_flag ?? 0);

    for (let m = 0; m < 4; m++) {
      const mSel = card.querySelector(`.pk-move${m}`);
      mSel.innerHTML = state.optionsHtml.moves;
      mSel.value = String(moves[m] ?? 0);
    }

    card.querySelector(".btn-delete-row").addEventListener("click", () => {
      card.remove();
      refreshPartyCounters();
    });

    grid.appendChild(card);
    refreshPartyCounters();
  }

  function refreshPartyCounters() {
    const cards = [...$("tr-party-grid").children];
    cards.forEach((c, i) => {
      c.querySelector(".party-slot-label").textContent = `Ranura #${i + 1}`;
    });
    $("tr-party-count").textContent = String(cards.length);
    $("btn-add-party-mon").disabled = cards.length >= 6;
  }

  async function selectTrainer(trainerId) {
    state.selectedTrainerId = Number(trainerId);
    renderTrainersSidebar(true);

    try {
      const tr = await apiFetch(`/api/trainers/${trainerId}`);
      state.currentTrainer = tr;

      $("trainer-empty").classList.add("hidden");
      $("trainer-form").classList.remove("hidden");

      $("tr-id-badge").textContent = `#${padId(tr.id)}`;
      $("tr-header-title").textContent = `${tr.class_name || ""} ${tr.name || "(Sin nombre)"}`.trim();
      $("tr-name").value = tr.name || "";

      populateSelect($("tr-class"), state.optionsHtml.trainer_classes, tr.class_id);
      populateSelect($("tr-battle-type"), state.optionsHtml.battle_types, tr.battle_type);
      $("tr-ai").value = tr.ai_flags ?? 0;
      $("tr-money").value = tr.money ?? 0;
      populateSelect($("tr-prize"), state.optionsHtml.items, tr.prize_item ?? 0);
      $("tr-healer").value = tr.healer ?? 0;
      $("tr-format-badge").textContent = `0x${Number(tr.format ?? 0).toString(16).toUpperCase().padStart(2, "0")}`;

      const items = tr.items || [0, 0, 0, 0];
      for (let i = 0; i < 4; i++) {
        populateSelect($(`tr-item${i}`), state.optionsHtml.items, items[i] ?? 0);
      }

      $("tr-party-grid").innerHTML = "";
      (tr.party || []).forEach((mon) => appendPartyCard(mon));
      refreshPartyCounters();

      // Auto-sync trainer sprite slot to class_id (clamped to available slots 0..94)
      if (state.trainerSpritesList.length > 0) {
        const maxSlot = state.trainerSpritesList.length - 1;
        const targetSlot = Math.max(0, Math.min(Number(tr.class_id || 0), maxSlot));
        selectTrainerSprite(targetSlot);
      }
    } catch (err) {
      showToast(`Error al cargar entrenador #${trainerId}: ${err.message}`, "error");
    }
  }

  async function saveTrainer(ev) {
    ev.preventDefault();
    if (!state.currentTrainer) return;

    const btn = $("btn-save-trainer");
    btn.disabled = true;
    btn.textContent = "Guardando…";

    try {
      const party = [...$("tr-party-grid").querySelectorAll(".party-card")].map((card) => ({
        species_id: Number(card.querySelector(".pk-species").value) || 1,
        held_item: Number(card.querySelector(".pk-item").value) || 0,
        level: Number(card.querySelector(".pk-level").value) || 1,
        iv: Number(card.querySelector(".pk-iv").value) || 0,
        form: Number(card.querySelector(".pk-form").value) || 0,
        ability_slot: Number(card.querySelector(".pk-ability").value) || 0,
        gender_flag: Number(card.querySelector(".pk-gender").value) || 0,
        moves: [
          Number(card.querySelector(".pk-move0").value) || 0,
          Number(card.querySelector(".pk-move1").value) || 0,
          Number(card.querySelector(".pk-move2").value) || 0,
          Number(card.querySelector(".pk-move3").value) || 0,
        ],
      }));

      const payload = {
        name: $("tr-name").value,
        class_id: Number($("tr-class").value),
        battle_type: Number($("tr-battle-type").value),
        ai_flags: Number($("tr-ai").value) || 0,
        money: Number($("tr-money").value) || 0,
        prize_item: Number($("tr-prize").value) || 0,
        healer: Number($("tr-healer").value) || 0,
        items: [
          Number($("tr-item0").value) || 0,
          Number($("tr-item1").value) || 0,
          Number($("tr-item2").value) || 0,
          Number($("tr-item3").value) || 0,
        ],
        party,
      };

      const updated = await apiFetch(`/api/trainers/${state.currentTrainer.id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });

      const idx = state.trainersList.findIndex((x) => x.id === updated.id);
      if (idx >= 0) {
        state.trainersList[idx] = {
          ...state.trainersList[idx],
          name: updated.name,
          class_id: updated.class_id,
          class_name: updated.class_name,
          battle_type: updated.battle_type,
          battle_type_name: updated.battle_type_name,
          num_pokemon: updated.num_pokemon,
          format: updated.format,
        };
      }

      await selectTrainer(updated.id);
      await refreshStatus();
      showToast(`Entrenador #${padId(updated.id)} (${updated.name}) guardado.`, "success");
    } catch (err) {
      showToast(`Error al guardar entrenador: ${err.message}`, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Guardar Entrenador";
    }
  }

  // --- Trainer Sprites (a/0/7/2) ---
  async function loadTrainerSpritesList() {
    try {
      const res = await apiFetch("/api/trainer-sprites");
      state.trainerSpritesList = unwrapList(res, ["items", "sprites", "data"]);
      renderTrainerSpriteSlotOptions();
      if (state.trainerSpritesList.length > 0) {
        const initialSlot = state.currentTrainer
          ? Math.max(0, Math.min(Number(state.currentTrainer.class_id || 0), state.trainerSpritesList.length - 1))
          : (state.selectedTrainerSpriteId || 0);
        await selectTrainerSprite(initialSlot);
      }
    } catch (err) {
      $("tr-spr-meta").textContent = `No se pudieron cargar los sprites de entrenador: ${err.message}`;
    }
  }

  function renderTrainerSpriteSlotOptions() {
    const q = $("tr-spr-search").value.trim().toLowerCase();
    const sel = $("tr-spr-slot");
    const filtered = state.trainerSpritesList.filter((s) => {
      if (!q) return true;
      return String(s.id).includes(q) || (s.name || "").toLowerCase().includes(q);
    });

    sel.innerHTML = filtered
      .map((s) => `<option value="${s.id}">#${padId(s.id, 2)} — ${escapeHtml(s.name)}</option>`)
      .join("");

    if (filtered.some((s) => s.id === state.selectedTrainerSpriteId)) {
      sel.value = String(state.selectedTrainerSpriteId);
    } else if (filtered.length > 0) {
      sel.value = String(filtered[0].id);
    }
  }

  function refreshTrainerSpriteImages() {
    const id = state.selectedTrainerSpriteId;
    const info = state.trainerSpriteInfo;
    if (info === null || id === null || id === undefined) return;

    const views = Array.isArray(info.views) ? info.views : [];
    const dims = info.dimensions || {};
    const ts = state.trainerSpriteCacheBust;

    const frontImg = $("tr-spr-img-front");
    const sheetImg = $("tr-spr-img-sheet");

    if (views.includes("front")) {
      const d = dims.front || [80, 80];
      $("tr-spr-info-front").textContent = `+0 · ${d[0]}×${d[1]}`;
      frontImg.src = `/api/trainer-sprites/${id}/image.png?view=front&scale=2&_t=${ts}`;
    } else {
      frontImg.removeAttribute("src");
      $("tr-spr-info-front").textContent = "N/D";
    }

    if (views.includes("sheet")) {
      const d = dims.sheet || [256, 128];
      $("tr-spr-info-sheet").textContent = `+1 · ${d[0]}×${d[1]}`;
      sheetImg.src = `/api/trainer-sprites/${id}/image.png?view=sheet&scale=1&_t=${ts}`;
    } else {
      sheetImg.removeAttribute("src");
      $("tr-spr-info-sheet").textContent = "N/D";
    }
  }

  async function selectTrainerSprite(spriteId) {
    state.selectedTrainerSpriteId = Number(spriteId);
    const sel = $("tr-spr-slot");
    if ([...sel.options].some((o) => Number(o.value) === state.selectedTrainerSpriteId)) {
      sel.value = String(state.selectedTrainerSpriteId);
    }

    try {
      const info = await apiFetch(`/api/trainer-sprites/${spriteId}`);
      state.trainerSpriteInfo = info;
      const entry = state.trainerSpritesList.find((s) => s.id === Number(spriteId));
      const slotName = entry ? entry.name : `Slot #${spriteId}`;
      $("tr-spr-meta").textContent = `Slot #${spriteId} (${slotName}) · Índice NARC base ${info.slot_base} · Vistas: ${(info.views || []).join(", ")}`;
      refreshTrainerSpriteImages();
      renderPaletteGrid($("tr-spr-palette-grid"), info.palette || [], "tr-pal-hex");
    } catch (err) {
      showToast(`Error al cargar sprite de entrenador #${spriteId}: ${err.message}`, "error");
    }
  }

  function handleTrainerPngSelected(file) {
    if (!file) return;
    if (!file.type.includes("png") && !file.name.toLowerCase().endsWith(".png")) {
      showToast("Selecciona un archivo PNG válido.", "warning");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      state.uploadedTrainerPngBase64 = dataUrl.replace(/^data:image\/[^;]+;base64,/, "");
      const img = $("tr-spr-upload-preview");
      img.onload = () => {
        $("tr-spr-upload-dims").textContent = `${img.naturalWidth}×${img.naturalHeight} px · ${(file.size / 1024).toFixed(1)} KB`;
      };
      img.src = dataUrl;
      $("tr-spr-upload-name").textContent = file.name;
      $("tr-spr-drop-prompt").classList.add("hidden");
      $("tr-spr-upload-preview-wrap").classList.remove("hidden");
      $("btn-tr-spr-replace").disabled = false;
    };
    reader.readAsDataURL(file);
  }

  function clearTrainerUploadedPng() {
    state.uploadedTrainerPngBase64 = null;
    $("tr-spr-file-input").value = "";
    $("tr-spr-upload-preview").removeAttribute("src");
    $("tr-spr-drop-prompt").classList.remove("hidden");
    $("tr-spr-upload-preview-wrap").classList.add("hidden");
    $("btn-tr-spr-replace").disabled = true;
  }

  async function replaceTrainerSpriteFromUpload() {
    if (state.selectedTrainerSpriteId === null || !state.uploadedTrainerPngBase64) return;
    const btn = $("btn-tr-spr-replace");
    btn.disabled = true;
    btn.textContent = "Importando…";
    try {
      const view = $("tr-spr-replace-view").value;
      const updatePalette = $("tr-spr-update-pal").checked;
      await apiFetch(`/api/trainer-sprites/${state.selectedTrainerSpriteId}/replace`, {
        method: "POST",
        body: JSON.stringify({
          view,
          png_base64: state.uploadedTrainerPngBase64,
          update_palette: updatePalette,
        }),
      });
      state.trainerSpriteCacheBust = Date.now();
      await selectTrainerSprite(state.selectedTrainerSpriteId);
      await refreshStatus();
      showToast(`Sprite de entrenador #${state.selectedTrainerSpriteId} (${view}) actualizado.`, "success");
    } catch (err) {
      showToast(`Error al reemplazar sprite de entrenador: ${err.message}`, "error");
    } finally {
      btn.disabled = !state.uploadedTrainerPngBase64;
      btn.textContent = "Reemplazar Sprite de Entrenador";
    }
  }

  async function applyTrainerSpritePalette() {
    if (!state.trainerSpriteInfo) return;
    const btn = $("btn-tr-spr-apply-palette");
    btn.disabled = true;
    btn.textContent = "Aplicando…";
    try {
      const baseColors = state.trainerSpriteInfo.palette || [];
      const colors = [baseColors[0] || "#000000"];
      const grid = $("tr-spr-palette-grid");
      for (let i = 1; i < 16; i++) {
        const inp = grid.querySelector(`.pal-color-input[data-pal-idx="${i}"]`);
        colors.push(inp ? inp.value.toUpperCase() : (baseColors[i] || "#000000"));
      }
      await apiFetch(`/api/trainer-sprites/${state.selectedTrainerSpriteId}/palette`, {
        method: "PUT",
        body: JSON.stringify({ colors }),
      });
      state.trainerSpriteCacheBust = Date.now();
      await selectTrainerSprite(state.selectedTrainerSpriteId);
      await refreshStatus();
      showToast(`Paleta de entrenador #${state.selectedTrainerSpriteId} actualizada.`, "success");
    } catch (err) {
      showToast(`Error al aplicar paleta: ${err.message}`, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Aplicar Paleta";
    }
  }

  // =========================================================================
  // TAB 4: MOVIMIENTOS
  // =========================================================================
  async function loadMovesList() {
    const res = await apiFetch("/api/moves");
    state.movesList = unwrapList(res, ["moves", "items", "data"]);
    $("count-moves").textContent = String(state.movesList.length);
    renderMovesSidebar();
  }

  function renderMovesSidebar(ensureSelected = false) {
    const q = $("move-search").value.trim().toLowerCase();
    const filtered = state.movesList.filter((m) => {
      if (!q) return true;
      return (
        String(m.id).includes(q) ||
        (m.name || "").toLowerCase().includes(q) ||
        (m.type_name || "").toLowerCase().includes(q) ||
        (m.category_name || "").toLowerCase().includes(q)
      );
    });

    renderProgressiveList({
      listEl: $("move-list"),
      key: "moves",
      items: filtered,
      ensureSelected,
      isSelected: (m) => m.id === state.selectedMoveId,
      renderItem: (m) => {
        const active = m.id === state.selectedMoveId ? "active" : "";
        const powStr = m.power > 0 ? `Pot ${m.power}` : "Pot —";
        return `
          <button type="button" class="list-item ${active}" data-id="${m.id}">
            <div class="list-item-main">
              <div class="list-item-title">
                <span class="list-item-id">#${padId(m.id)}</span>
                <span>${escapeHtml(m.name)}</span>
              </div>
              <div class="list-item-sub">${powStr} · Prec ${m.accuracy || "∞"} · PP ${m.pp}</div>
            </div>
            <div class="list-item-badges">
              <span class="cat-badge cat-${m.category}">${escapeHtml(m.category_name)}</span>
              ${renderTypeBadge(m.type, m.type_name)}
            </div>
          </button>
        `;
      },
    });
  }

  function renderMoveFlags(flagsVal) {
    const grid = $("mv-flags-grid");
    const flagsList = state.metadata.flags || DEFAULT_MOVE_FLAGS;
    grid.innerHTML = flagsList
      .map((f) => {
        const checked = (Number(flagsVal) & (1 << f.bit)) !== 0 ? "checked" : "";
        return `
          <label class="flag-item">
            <input type="checkbox" class="mv-flag-cb" data-bit="${f.bit}" ${checked} />
            <span>${escapeHtml(f.name)}</span>
          </label>
        `;
      })
      .join("");

    grid.querySelectorAll(".mv-flag-cb").forEach((cb) => {
      cb.addEventListener("change", updateMoveFlagsHex);
    });
    updateMoveFlagsHex();
  }

  function computeMoveFlagsValue() {
    let val = Number(state.currentMove?.flags || 0) >>> 0;
    document.querySelectorAll(".mv-flag-cb").forEach((cb) => {
      const bit = Number(cb.dataset.bit);
      if (cb.checked) val = (val | (1 << bit)) >>> 0;
      else val = (val & ~(1 << bit)) >>> 0;
    });
    return val >>> 0;
  }

  function updateMoveFlagsHex() {
    const val = computeMoveFlagsValue();
    $("mv-flags-hex").textContent = `0x${val.toString(16).toUpperCase().padStart(8, "0")}`;
  }

  async function selectMove(moveId) {
    state.selectedMoveId = Number(moveId);
    renderMovesSidebar(true);

    try {
      const mv = await apiFetch(`/api/moves/${moveId}`);
      state.currentMove = mv;

      if (mv.metadata) {
        if (Array.isArray(mv.metadata.categories)) state.metadata.categories = mv.metadata.categories;
        if (Array.isArray(mv.metadata.targets)) state.metadata.targets = mv.metadata.targets;
        if (Array.isArray(mv.metadata.stats)) state.metadata.stats = mv.metadata.stats;
        if (Array.isArray(mv.metadata.flags)) state.metadata.flags = mv.metadata.flags;
        rebuildOptionCaches();
      }

      $("move-empty").classList.add("hidden");
      $("move-form").classList.remove("hidden");

      $("mv-id-badge").textContent = `#${padId(mv.id)}`;
      $("mv-header-title").textContent = mv.name || `Movimiento #${mv.id}`;
      $("mv-name").value = mv.name || "";
      $("mv-desc").value = mv.description || "";

      populateSelect($("mv-type"), state.optionsHtml.types, mv.type);
      populateSelect($("mv-category"), state.optionsHtml.categories, mv.category);
      populateSelect($("mv-target"), state.optionsHtml.targets, mv.target);

      $("mv-power").value = mv.power ?? 0;
      $("mv-accuracy").value = mv.accuracy ?? 0;
      $("mv-pp").value = mv.pp ?? 0;
      $("mv-priority").value = mv.priority ?? 0;
      $("mv-min-hits").value = mv.min_hits ?? 0;
      $("mv-max-hits").value = mv.max_hits ?? 0;
      $("mv-effect-id").value = mv.effect_id ?? 0;

      $("mv-status").value = mv.status ?? 0;
      $("mv-status-chance").value = mv.status_chance ?? 0;
      $("mv-crit").value = mv.crit_stage ?? 0;
      $("mv-flinch").value = mv.flinch ?? 0;
      $("mv-recoil").value = mv.recoil ?? 0;
      $("mv-heal").value = mv.heal ?? 0;
      $("mv-min-turns").value = mv.min_turns ?? 0;
      $("mv-max-turns").value = mv.max_turns ?? 0;
      $("mv-quality").value = mv.quality ?? 0;

      for (let i = 1; i <= 3; i++) {
        populateSelect($(`mv-stat${i}`), state.optionsHtml.stats, mv[`stat${i}`] ?? 0);
        $(`mv-stat${i}-delta`).value = mv[`stat${i}_delta`] ?? 0;
        $(`mv-stat${i}-chance`).value = mv[`stat${i}_chance`] ?? 0;
      }

      renderMoveFlags(mv.flags ?? 0);
    } catch (err) {
      showToast(`Error al cargar movimiento #${moveId}: ${err.message}`, "error");
    }
  }

  async function saveMove(ev) {
    ev.preventDefault();
    if (!state.currentMove) return;

    const btn = $("btn-save-move");
    btn.disabled = true;
    btn.textContent = "Guardando…";

    try {
      const payload = {
        name: $("mv-name").value,
        description: $("mv-desc").value,
        type: Number($("mv-type").value),
        category: Number($("mv-category").value),
        target: Number($("mv-target").value),
        power: Number($("mv-power").value),
        accuracy: Number($("mv-accuracy").value),
        pp: Number($("mv-pp").value),
        priority: Number($("mv-priority").value),
        min_hits: Number($("mv-min-hits").value),
        max_hits: Number($("mv-max-hits").value),
        effect_id: Number($("mv-effect-id").value),
        status: Number($("mv-status").value),
        status_chance: Number($("mv-status-chance").value),
        crit_stage: Number($("mv-crit").value),
        flinch: Number($("mv-flinch").value),
        recoil: Number($("mv-recoil").value),
        heal: Number($("mv-heal").value),
        min_turns: Number($("mv-min-turns").value),
        max_turns: Number($("mv-max-turns").value),
        quality: Number($("mv-quality").value),
        stat1: Number($("mv-stat1").value),
        stat2: Number($("mv-stat2").value),
        stat3: Number($("mv-stat3").value),
        stat1_delta: Number($("mv-stat1-delta").value),
        stat2_delta: Number($("mv-stat2-delta").value),
        stat3_delta: Number($("mv-stat3-delta").value),
        stat1_chance: Number($("mv-stat1-chance").value),
        stat2_chance: Number($("mv-stat2-chance").value),
        stat3_chance: Number($("mv-stat3-chance").value),
        flags: computeMoveFlagsValue(),
      };

      const updated = await apiFetch(`/api/moves/${state.currentMove.id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });

      const idx = state.movesList.findIndex((x) => x.id === updated.id);
      if (idx >= 0) {
        state.movesList[idx] = {
          ...state.movesList[idx],
          name: updated.name,
          type: updated.type,
          type_name: updated.type_name,
          category: updated.category,
          category_name: updated.category_name,
          power: updated.power,
          accuracy: updated.accuracy,
          pp: updated.pp,
          priority: updated.priority,
        };
      }

      await selectMove(updated.id);
      await refreshStatus();
      showToast(`Movimiento #${padId(updated.id)} (${updated.name}) guardado.`, "success");
    } catch (err) {
      showToast(`Error al guardar movimiento: ${err.message}`, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Guardar Movimiento";
    }
  }

  // =========================================================================
  // TAB 5: DIÁLOGOS Y TEXTOS
  // =========================================================================
  async function loadDialogueBanks(source = state.dialogueSourceFilter) {
    state.dialogueSourceFilter = source;
    const res = await apiFetch(`/api/dialogues/banks?source=${encodeURIComponent(source)}`);
    state.dialogueBanks = unwrapList(res, ["banks", "items", "data"]);
    $("count-dialogues").textContent = String(state.dialogueBanks.length);
    renderDialogueBanksSidebar();
  }

  function renderDialogueBanksSidebar(ensureSelected = false) {
    const q = $("dlg-bank-filter").value.trim().toLowerCase();
    const loaded = state.dialogueBankLoaded;

    const filtered = state.dialogueBanks.filter((b) => {
      if (!q) return true;
      const previewStr = Array.isArray(b.preview) ? b.preview.join(" ").toLowerCase() : "";
      return (
        String(b.bank_id).includes(q) ||
        (b.label || "").toLowerCase().includes(q) ||
        (b.narc || "").toLowerCase().includes(q) ||
        previewStr.includes(q)
      );
    });

    renderProgressiveList({
      listEl: $("dlg-bank-list"),
      key: "dialogues",
      items: filtered,
      emptyText: "Sin bancos coincidentes.",
      ensureSelected,
      isSelected: (b) => Boolean(loaded && loaded.narc === b.narc && Number(loaded.bank_id) === Number(b.bank_id)),
      renderItem: (b) => {
        const isActive =
          loaded && loaded.narc === b.narc && Number(loaded.bank_id) === Number(b.bank_id)
            ? "active"
            : "";
        const srcTag = b.source === "story" ? "Historia" : "Sistema";
        const preview = Array.isArray(b.preview) && b.preview.length ? b.preview[0] : "(Vacío)";
        return `
          <button type="button" class="list-item ${isActive}" data-narc="${escapeHtml(b.narc)}" data-bank-id="${b.bank_id}">
            <div class="list-item-main">
              <div class="list-item-title">
                <span class="list-item-id">[${b.bank_id}]</span>
                <span>${escapeHtml(b.label)}</span>
              </div>
              <div class="list-item-sub">${escapeHtml(preview)}</div>
            </div>
            <div class="list-item-badges">
              <span class="mono-id" style="font-size:10.5px;">${srcTag} · ${b.count}</span>
            </div>
          </button>
        `;
      },
    });
  }

  function extractControlChips(text) {
    const chips = [];
    const tagMatches = String(text || "").match(/\{(CMD|U):[^}]*\}/g) || [];
    for (const t of tagMatches) chips.push(t);
    const nlCount = (String(text || "").match(/\n/g) || []).length;
    if (nlCount > 0) chips.push(`${nlCount}× \\n`);
    return chips;
  }

  function renderChipsHtml(text) {
    const chips = extractControlChips(text);
    if (!chips.length) return "";
    return `<div class="cmd-chips">${chips.map((c) => `<span class="cmd-chip">${escapeHtml(c)}</span>`).join("")}</div>`;
  }

  async function openDialogueBank(narc, bankId, offset = 0, highlightEntryId = null) {
    if (
      state.dialogueDirtyMap.size > 0 &&
      (!state.dialogueBankLoaded ||
        state.dialogueBankLoaded.narc !== narc ||
        Number(state.dialogueBankLoaded.bank_id) !== Number(bankId) ||
        state.dialogueOffset !== offset)
    ) {
      const discard = window.confirm(
        `Tienes ${state.dialogueDirtyMap.size} línea(s) editada(s) sin guardar en este banco. ¿Continuar sin guardar?`
      );
      if (!discard) return;
    }

    try {
      const url = `/api/dialogues/bank?narc=${encodeURIComponent(narc)}&id=${encodeURIComponent(bankId)}&offset=${offset}&limit=${DLG_PAGE_LIMIT}`;
      const bank = await apiFetch(url);
      state.dialogueBankLoaded = bank;
      state.dialogueOffset = Number(bank.offset || 0);
      state.dialogueDirtyMap.clear();
      state.dialogueHighlightIndex = highlightEntryId;

      renderDialogueBanksSidebar(true);

      $("dlg-empty").classList.add("hidden");
      $("dlg-bank-editor").classList.remove("hidden");

      $("dlg-bank-title").textContent = `${bank.label} (${bank.narc} [${bank.bank_id}])`;
      $("dlg-bank-meta").textContent = `Total de entradas: ${bank.total} · Mostrando ${bank.entries.length} líneas`;

      const currentPage = Math.floor(state.dialogueOffset / DLG_PAGE_LIMIT) + 1;
      const totalPages = Math.max(1, Math.ceil((bank.total || 0) / DLG_PAGE_LIMIT));
      $("dlg-page-info").textContent = `Página ${currentPage} / ${totalPages}`;
      $("btn-dlg-prev").disabled = state.dialogueOffset <= 0;
      $("btn-dlg-next").disabled = state.dialogueOffset + DLG_PAGE_LIMIT >= bank.total;

      const tbody = $("dlg-entries-body");
      tbody.innerHTML = bank.entries
        .map((entry) => {
          const isHl = highlightEntryId !== null && Number(entry.index) === Number(highlightEntryId);
          return `
            <tr data-index="${entry.index}" class="${isHl ? "dlg-row-highlight" : ""}">
              <td class="mono muted-text">#${entry.index}</td>
              <td>
                <textarea class="input dlg-textarea" data-index="${entry.index}" data-flags="${entry.flags}">${escapeHtml(entry.text)}</textarea>
                <div class="dlg-chips-slot">${renderChipsHtml(entry.text)}</div>
              </td>
              <td class="mono muted-text">flags: ${entry.flags}</td>
            </tr>
          `;
        })
        .join("");

      tbody.querySelectorAll(".dlg-textarea").forEach((ta) => {
        ta.addEventListener("input", () => {
          const idx = Number(ta.dataset.index);
          const flags = Number(ta.dataset.flags) || 0;
          const row = ta.closest("tr");
          row.classList.add("dlg-row-dirty");
          row.querySelector(".dlg-chips-slot").innerHTML = renderChipsHtml(ta.value);
          state.dialogueDirtyMap.set(idx, { index: idx, text: ta.value, flags });
        });
      });

      if (highlightEntryId !== null) {
        const targetRow = tbody.querySelector(`tr[data-index="${highlightEntryId}"]`);
        if (targetRow) {
          targetRow.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }
    } catch (err) {
      showToast(`Error al abrir banco de texto: ${err.message}`, "error");
    }
  }

  async function saveDialogueChanges() {
    if (!state.dialogueBankLoaded) return;
    if (state.dialogueDirtyMap.size === 0) {
      showToast("No hay líneas modificadas en esta página para guardar.", "warning");
      return;
    }

    const btn = $("btn-save-dialogues");
    btn.disabled = true;
    btn.textContent = "Guardando…";

    try {
      const updates = [...state.dialogueDirtyMap.values()];
      const res = await apiFetch("/api/dialogues/bank", {
        method: "PUT",
        body: JSON.stringify({
          narc: state.dialogueBankLoaded.narc,
          bank_id: state.dialogueBankLoaded.bank_id,
          updates,
        }),
      });

      state.dialogueDirtyMap.clear();
      document.querySelectorAll("#dlg-entries-body tr.dlg-row-dirty").forEach((r) => {
        r.classList.remove("dlg-row-dirty");
      });
      await refreshStatus();
      await loadDialogueBanks(state.dialogueSourceFilter);
      showToast(`${res.updated_count ?? updates.length} línea(s) guardada(s) en ${state.dialogueBankLoaded.narc}[${state.dialogueBankLoaded.bank_id}].`, "success");
    } catch (err) {
      showToast(`Error al guardar textos: ${err.message}`, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Guardar Cambios de Texto";
    }
  }

  async function runGlobalDialogueSearch(ev) {
    ev.preventDefault();
    const q = $("dlg-global-q").value.trim();
    const source = $("dlg-global-source").value;
    const resultsEl = $("dlg-search-results");
    const clearBtn = $("btn-dlg-clear-search");

    if (!q) {
      showToast("Escribe una palabra o frase para buscar.", "warning");
      return;
    }

    const btn = $("btn-dlg-search");
    btn.disabled = true;
    btn.textContent = "Buscando…";

    try {
      const res = await apiFetch(`/api/dialogues/search?q=${encodeURIComponent(q)}&source=${encodeURIComponent(source)}`);
      const hits = unwrapList(res, ["results", "matches", "items", "data"]);
      resultsEl.classList.remove("hidden");
      clearBtn.classList.remove("hidden");

      if (!hits.length) {
        resultsEl.innerHTML = `<div class="muted-text" style="padding:12px;">No se encontraron coincidencias para "${escapeHtml(q)}".</div>`;
        return;
      }

      resultsEl.innerHTML = hits
        .map((h) => `
          <button type="button" class="dlg-search-hit" data-narc="${escapeHtml(h.narc)}" data-bank-id="${h.bank_id}" data-entry-id="${h.entry_id}">
            <div class="dlg-search-hit-meta">
              <span class="mono">${escapeHtml(h.narc)} [${h.bank_id}] · Línea #${h.entry_id}</span>
              <strong>${escapeHtml(h.label)}</strong>
            </div>
            <div class="dlg-search-hit-text">${escapeHtml(String(h.text || "").replace(/\n/g, " / "))}</div>
          </button>
        `)
        .join("");
    } catch (err) {
      showToast(`Error en la búsqueda de textos: ${err.message}`, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Buscar texto";
    }
  }

  // =========================================================================
  // TAB 6: MAPA DEL MUNDO (Interactive Zoomable Canvas + 427 Zones)
  // =========================================================================
  function worldCategoryKey(cat) {
    const c = String(cat || "").toLowerCase();
    if (c.includes("ciudad")) return "ciudad";
    if (c.includes("pueblo")) return "pueblo";
    if (c.includes("ruta")) return "ruta";
    if (c.includes("puente")) return "puente";
    return "especial";
  }

  const WORLD_CAT_PALETTE = {
    ciudad:   { fill: "rgba(41, 151, 255, 0.42)", hover: "rgba(56, 189, 248, 0.58)", stroke: "#5cc8ff", dot: "#38bdf8" },
    pueblo:   { fill: "rgba(245, 179, 56, 0.38)", hover: "rgba(251, 191, 36, 0.54)", stroke: "#fbbf24", dot: "#fbbf24" },
    ruta:     { fill: "rgba(34, 197, 94, 0.34)",  hover: "rgba(52, 211, 153, 0.50)", stroke: "#34d399", dot: "#34d399" },
    puente:   { fill: "rgba(148, 226, 255, 0.36)", hover: "rgba(186, 238, 255, 0.52)", stroke: "#94e2ff", dot: "#94e2ff" },
    especial: { fill: "rgba(168, 85, 247, 0.34)", hover: "rgba(192, 132, 252, 0.50)", stroke: "#c084fc", dot: "#c084fc" },
  };

  const PREVIEW_CHAR_COLORS = {
    w: "#48bb78",
    ".": "#1b283b",
    a: "#0ea5e9",
    g: "#15803d",
    d: "#c084fc",
    l: "#facc15",
    b: "#f97316",
  };

  class WorldMapViewer {
    constructor(canvas, wrap) {
      this.canvas = canvas;
      this.wrap = wrap;
      this.ctx = canvas.getContext("2d");
      this.data = null;
      this.grid = [];
      this.previewCanvases = new Map();
      this.cssW = 800;
      this.cssH = 600;
      this.dpr = 1;
      this.fitScale = 20;
      this.cam = { centerX: 14.5, centerY: 13.5, zoom: 1.0 };
      this.hoveredCell = null;
      this.selectedCell = null;
      this._rafPending = false;
      this._animFrame = null;
      this._ro = null;

      if (typeof ResizeObserver !== "undefined" && this.wrap) {
        this._ro = new ResizeObserver(() => {
          this.resize();
          this.requestRender();
        });
        this._ro.observe(this.wrap);
      }
    }

    resize() {
      if (!this.wrap || !this.canvas) return;
      const rect = this.wrap.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.cssW = rect.width;
      this.cssH = rect.height;
      this.canvas.width = Math.round(this.cssW * this.dpr);
      this.canvas.height = Math.round(this.cssH * this.dpr);
      if (this.data) {
        const pad = 28;
        this.fitScale = Math.max(
          8,
          Math.min((this.cssW - pad * 2) / this.data.width, (this.cssH - pad * 2) / this.data.height)
        );
      }
    }

    setData(data) {
      this.data = data;
      this.grid = new Array(data.width * data.height).fill(null);
      for (const cell of data.cells || []) {
        this.grid[cell.y * data.width + cell.x] = cell;
      }
      this.previewCanvases.clear();
      const previews = data.chunk_previews || {};
      for (const [cid, str] of Object.entries(previews)) {
        if (typeof str !== "string" || str.length < 64) continue;
        const off = document.createElement("canvas");
        off.width = 8;
        off.height = 8;
        const octx = off.getContext("2d");
        for (let py = 0; py < 8; py++) {
          for (let px = 0; px < 8; px++) {
            const ch = str[py * 8 + px];
            octx.fillStyle = PREVIEW_CHAR_COLORS[ch] || PREVIEW_CHAR_COLORS["."];
            octx.fillRect(px, py, 1, 1);
          }
        }
        this.previewCanvases.set(cid, off);
      }
      this.hoveredCell = null;
      this.selectedCell = null;
      this.resize();
      this.fitToViewport(false);
    }

    fitToViewport(animate = true) {
      if (!this.data) return;
      this.resize();
      const targetX = this.data.width * 0.5;
      const targetY = this.data.height * 0.5;
      if (animate) {
        this.animateCamera(targetX, targetY, 1.0);
      } else {
        this._cancelAnim();
        this.cam.centerX = targetX;
        this.cam.centerY = targetY;
        this.cam.zoom = 1.0;
        this._updateZoomLabel();
        this.requestRender();
      }
    }

    focusRegion(minX, maxX, minY, maxY, cellToSelect = null) {
      if (!this.data) return;
      this.resize();
      const cx = (minX + maxX + 1) * 0.5;
      const cy = (minY + maxY + 1) * 0.5;
      const spanW = Math.max(2.5, maxX - minX + 3);
      const spanH = Math.max(2.5, maxY - minY + 3);
      const fitW = (this.cssW * 0.68) / (spanW * this.fitScale);
      const fitH = (this.cssH * 0.68) / (spanH * this.fitScale);
      const targetZoom = Math.max(1.85, Math.min(4.2, Math.min(fitW, fitH)));
      if (cellToSelect) {
        this.selectedCell = cellToSelect;
      }
      this.animateCamera(cx, cy, targetZoom);
    }

    _cancelAnim() {
      if (this._animFrame !== null) {
        cancelAnimationFrame(this._animFrame);
        this._animFrame = null;
      }
    }

    animateCamera(targetX, targetY, targetZoom) {
      this._cancelAnim();
      const startX = this.cam.centerX;
      const startY = this.cam.centerY;
      const startZ = this.cam.zoom;
      const t0 = performance.now();
      const dur = 240;

      const step = (now) => {
        const raw = Math.min(1, (now - t0) / dur);
        const ease = 1 - Math.pow(1 - raw, 3);
        this.cam.centerX = startX + (targetX - startX) * ease;
        this.cam.centerY = startY + (targetY - startY) * ease;
        this.cam.zoom = startZ + (targetZoom - startZ) * ease;
        this._updateZoomLabel();
        this.render();
        if (raw < 1) {
          this._animFrame = requestAnimationFrame(step);
        } else {
          this._animFrame = null;
        }
      };
      this._animFrame = requestAnimationFrame(step);
    }

    zoomAt(factor, clientX = null, clientY = null) {
      if (!this.data) return;
      this._cancelAnim();
      const oldCellPx = this.fitScale * this.cam.zoom;
      const nextZoom = Math.max(0.65, Math.min(8.0, this.cam.zoom * factor));
      if (Math.abs(nextZoom - this.cam.zoom) < 1e-4) return;

      let sx = this.cssW * 0.5;
      let sy = this.cssH * 0.5;
      if (clientX !== null && clientY !== null) {
        const rect = this.canvas.getBoundingClientRect();
        sx = clientX - rect.left;
        sy = clientY - rect.top;
      }

      const wx = this.cam.centerX + (sx - this.cssW * 0.5) / oldCellPx;
      const wy = this.cam.centerY + (sy - this.cssH * 0.5) / oldCellPx;

      this.cam.zoom = nextZoom;
      const newCellPx = this.fitScale * this.cam.zoom;
      this.cam.centerX = wx - (sx - this.cssW * 0.5) / newCellPx;
      this.cam.centerY = wy - (sy - this.cssH * 0.5) / newCellPx;
      this._updateZoomLabel();
      this.requestRender();
    }

    panByPixels(dx, dy) {
      if (!this.data) return;
      this._cancelAnim();
      const cellPx = this.fitScale * this.cam.zoom;
      this.cam.centerX -= dx / cellPx;
      this.cam.centerY -= dy / cellPx;
      this.requestRender();
    }

    cellAtClientPos(clientX, clientY) {
      if (!this.data) return null;
      const rect = this.canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const cellPx = this.fitScale * this.cam.zoom;
      const wx = this.cam.centerX + (sx - this.cssW * 0.5) / cellPx;
      const wy = this.cam.centerY + (sy - this.cssH * 0.5) / cellPx;
      const gx = Math.floor(wx);
      const gy = Math.floor(wy);
      if (gx < 0 || gy < 0 || gx >= this.data.width || gy >= this.data.height) return null;
      return this.grid[gy * this.data.width + gx] || null;
    }

    _updateZoomLabel() {
      const el = $("wm-zoom-label");
      if (el) el.textContent = `${this.cam.zoom.toFixed(1)}×`;
    }

    requestRender() {
      if (this._rafPending) return;
      this._rafPending = true;
      requestAnimationFrame(() => {
        this._rafPending = false;
        this.render();
      });
    }

    _sameRegion(a, b) {
      if (!a || !b) return false;
      if (a.chunk_id === null || a.chunk_id === undefined) return false;
      if (b.chunk_id === null || b.chunk_id === undefined) return false;
      const na = a.location_name || `#${a.header_id}`;
      const nb = b.location_name || `#${b.header_id}`;
      return na === nb;
    }

    _getCell(x, y) {
      if (!this.data || x < 0 || y < 0 || x >= this.data.width || y >= this.data.height) return null;
      return this.grid[y * this.data.width + x];
    }

    render() {
      const ctx = this.ctx;
      if (!ctx) return;
      const w = this.cssW;
      const h = this.cssH;
      if (w <= 0 || h <= 0) return;

      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // 1. Maritime Backdrop
      const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.42, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      bgGrad.addColorStop(0, "#0e1d3b");
      bgGrad.addColorStop(0.65, "#091328");
      bgGrad.addColorStop(1, "#050b18");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      if (!this.data) {
        ctx.restore();
        return;
      }

      const gw = this.data.width;
      const gh = this.data.height;
      const cellPx = this.fitScale * this.cam.zoom;
      const ox = w * 0.5 - this.cam.centerX * cellPx;
      const oy = h * 0.5 - this.cam.centerY * cellPx;
      const detailed = this.cam.zoom >= 1.65;

      // 2. Subtle Maritime Grid
      ctx.strokeStyle = "rgba(120, 175, 255, 0.08)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= gw; x++) {
        const sx = Math.round(ox + x * cellPx) + 0.5;
        if (sx >= -2 && sx <= w + 2) {
          ctx.moveTo(sx, Math.max(0, oy));
          ctx.lineTo(sx, Math.min(h, oy + gh * cellPx));
        }
      }
      for (let y = 0; y <= gh; y++) {
        const sy = Math.round(oy + y * cellPx) + 0.5;
        if (sy >= -2 && sy <= h + 2) {
          ctx.moveTo(Math.max(0, ox), sy);
          ctx.lineTo(Math.min(w, ox + gw * cellPx), sy);
        }
      }
      ctx.stroke();

      // Coordinate axis hints when zoomed enough
      if (cellPx >= 22) {
        ctx.font = "10px Consolas, monospace";
        ctx.fillStyle = "rgba(148, 163, 184, 0.45)";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        for (let x = 0; x < gw; x++) {
          const sx = ox + (x + 0.5) * cellPx;
          if (sx > 10 && sx < w - 10) ctx.fillText(String(x), sx, oy - 4);
        }
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        for (let y = 0; y < gh; y++) {
          const sy = oy + (y + 0.5) * cellPx;
          if (sy > 10 && sy < h - 10) ctx.fillText(String(y), ox - 5, sy);
        }
      }

      // 3. Soft Coastal Glow around active cells
      ctx.fillStyle = "rgba(56, 189, 248, 0.11)";
      const halo = Math.max(3, cellPx * 0.16);
      for (let y = 0; y < gh; y++) {
        const py = oy + y * cellPx;
        if (py + cellPx + halo < 0 || py - halo > h) continue;
        for (let x = 0; x < gw; x++) {
          const cell = this.grid[y * gw + x];
          if (!cell || cell.chunk_id === null || cell.chunk_id === undefined) continue;
          const px = ox + x * cellPx;
          if (px + cellPx + halo < 0 || px - halo > w) continue;
          ctx.fillRect(px - halo, py - halo, cellPx + halo * 2, cellPx + halo * 2);
        }
      }

      // 4. Unified Region Fills & Progressive 8x8 Terrain Mini-maps
      const hovName = this.hoveredCell && this.hoveredCell.chunk_id !== null
        ? (this.hoveredCell.location_name || `#${this.hoveredCell.header_id}`)
        : null;
      const selName = this.selectedCell && this.selectedCell.chunk_id !== null
        ? (this.selectedCell.location_name || `#${this.selectedCell.header_id}`)
        : null;

      ctx.imageSmoothingEnabled = false;
      for (let y = 0; y < gh; y++) {
        const py = oy + y * cellPx;
        if (py + cellPx < 0 || py > h) continue;
        for (let x = 0; x < gw; x++) {
          const cell = this.grid[y * gw + x];
          if (!cell || cell.chunk_id === null || cell.chunk_id === undefined) continue;
          const px = ox + x * cellPx;
          if (px + cellPx < 0 || px > w) continue;

          const catKey = worldCategoryKey(cell.category);
          const pal = WORLD_CAT_PALETTE[catKey] || WORLD_CAT_PALETTE.especial;
          const rName = cell.location_name || `#${cell.header_id}`;
          const isRegionActive = (hovName && rName === hovName) || (selName && rName === selName);

          ctx.fillStyle = isRegionActive ? pal.hover : pal.fill;
          ctx.fillRect(px, py, cellPx + 0.6, cellPx + 0.6);

          if (detailed) {
            const mini = this.previewCanvases.get(String(cell.chunk_id));
            if (mini) {
              ctx.save();
              ctx.globalAlpha = 0.86;
              ctx.drawImage(mini, px + 1, py + 1, Math.max(2, cellPx - 2), Math.max(2, cellPx - 2));
              ctx.restore();
            }
          }
        }
      }

      // 5. Inner Chunk Borders (when zoomed) + Outer Unified Region Borders
      if (detailed) {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let y = 0; y < gh; y++) {
          for (let x = 0; x < gw; x++) {
            const cell = this._getCell(x, y);
            if (!cell || cell.chunk_id === null || cell.chunk_id === undefined) continue;
            const px = ox + x * cellPx;
            const py = oy + y * cellPx;
            if (this._sameRegion(cell, this._getCell(x + 1, y))) {
              ctx.moveTo(px + cellPx, py);
              ctx.lineTo(px + cellPx, py + cellPx);
            }
            if (this._sameRegion(cell, this._getCell(x, y + 1))) {
              ctx.moveTo(px, py + cellPx);
              ctx.lineTo(px + cellPx, py + cellPx);
            }
          }
        }
        ctx.stroke();
      }

      // Outer region perimeter strokes
      ctx.lineWidth = detailed ? 2 : 1.5;
      for (let y = 0; y < gh; y++) {
        const py = oy + y * cellPx;
        if (py + cellPx < 0 || py > h) continue;
        for (let x = 0; x < gw; x++) {
          const cell = this._getCell(x, y);
          if (!cell || cell.chunk_id === null || cell.chunk_id === undefined) continue;
          const px = ox + x * cellPx;
          if (px + cellPx < 0 || px > w) continue;

          const catKey = worldCategoryKey(cell.category);
          const pal = WORLD_CAT_PALETTE[catKey] || WORLD_CAT_PALETTE.especial;
          ctx.strokeStyle = pal.stroke;
          ctx.beginPath();
          if (!this._sameRegion(cell, this._getCell(x, y - 1))) {
            ctx.moveTo(px, py);
            ctx.lineTo(px + cellPx, py);
          }
          if (!this._sameRegion(cell, this._getCell(x + 1, y))) {
            ctx.moveTo(px + cellPx, py);
            ctx.lineTo(px + cellPx, py + cellPx);
          }
          if (!this._sameRegion(cell, this._getCell(x, y + 1))) {
            ctx.moveTo(px, py + cellPx);
            ctx.lineTo(px + cellPx, py + cellPx);
          }
          if (!this._sameRegion(cell, this._getCell(x - 1, y))) {
            ctx.moveTo(px, py);
            ctx.lineTo(px, py + cellPx);
          }
          ctx.stroke();

          // Subtle #chunk_id badge when zoomed in
          if (detailed && cellPx >= 40) {
            const tag = `#${cell.chunk_id}`;
            ctx.font = "600 9.5px Consolas, monospace";
            const tw = ctx.measureText(tag).width + 8;
            ctx.fillStyle = "rgba(6, 12, 24, 0.78)";
            ctx.fillRect(px + 3, py + 3, tw, 14);
            ctx.fillStyle = "#e2e8f0";
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillText(tag, px + 7, py + 10);
          }
        }
      }

      // 6. Selected & Hovered Cell Highlight
      const drawFocusCell = (cell, color, lineW) => {
        if (!cell || cell.chunk_id === null || cell.chunk_id === undefined) return;
        const px = ox + cell.x * cellPx;
        const py = oy + cell.y * cellPx;
        ctx.strokeStyle = color;
        ctx.lineWidth = lineW;
        ctx.strokeRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
      };
      drawFocusCell(this.selectedCell, "#ffffff", 2.5);
      drawFocusCell(this.hoveredCell, "#7cc4ff", 2);

      // 7. Non-overlapping Spanish Region Labels
      const labels = Array.isArray(this.data.region_labels) ? [...this.data.region_labels] : [];
      labels.sort((a, b) => {
        const pa = (a.category === "Ciudad" || a.category === "Pueblo" ? 10 : 0) + (a.cell_count || 1);
        const pb = (b.category === "Ciudad" || b.category === "Pueblo" ? 10 : 0) + (b.cell_count || 1);
        return pb - pa;
      });

      const placedBoxes = [];
      const fontSize = detailed ? 11.5 : (this.cam.zoom >= 1.25 ? 11 : 10);
      ctx.font = `600 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";

      for (const lbl of labels) {
        if (!lbl.location_name) continue;
        const lxCenter = ox + (lbl.cx + 0.5) * cellPx;
        const lyCenter = detailed
          ? oy + lbl.min_y * cellPx + 14
          : oy + (lbl.cy + 0.5) * cellPx;
        if (lxCenter < -80 || lxCenter > w + 80 || lyCenter < -30 || lyCenter > h + 30) continue;

        const textW = ctx.measureText(lbl.location_name).width;
        const pillW = textW + 18;
        const pillH = fontSize + 8;
        const rx = Math.max(6, Math.min(w - pillW - 6, lxCenter - pillW * 0.5));
        const ry = Math.max(6, Math.min(h - pillH - 6, lyCenter - pillH * 0.5));

        const padBox = detailed ? 2 : 4;
        const overlaps = placedBoxes.some(
          (b) => !(rx + pillW + padBox < b.x || rx - padBox > b.x + b.w || ry + pillH + padBox < b.y || ry - padBox > b.y + b.h)
        );
        if (overlaps) continue;
        placedBoxes.push({ x: rx, y: ry, w: pillW, h: pillH });

        const catKey = worldCategoryKey(lbl.category);
        const pal = WORLD_CAT_PALETTE[catKey] || WORLD_CAT_PALETTE.especial;

        ctx.fillStyle = "rgba(8, 13, 28, 0.84)";
        ctx.strokeStyle = pal.stroke;
        ctx.lineWidth = 1;
        this._roundRect(ctx, rx, ry, pillW, pillH, pillH * 0.5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = pal.dot;
        ctx.beginPath();
        ctx.arc(rx + 8, ry + pillH * 0.5, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#f8fafc";
        ctx.fillText(lbl.location_name, rx + 14, ry + pillH * 0.5 + 0.5);
      }

      ctx.restore();
    }

    _roundRect(ctx, x, y, w, h, r) {
      const rad = Math.min(r, w * 0.5, h * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.lineTo(x + w - rad, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
      ctx.lineTo(x + w, y + h - rad);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      ctx.lineTo(x + rad, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
      ctx.lineTo(x, y + rad);
      ctx.quadraticCurveTo(x, y, x + rad, y);
      ctx.closePath();
    }
  }

  let worldMapViewer = null;

  function selectWorldMapCell(cell) {
    state.wmSelectedCell = cell || null;
    if (worldMapViewer) {
      worldMapViewer.selectedCell = cell || null;
      worldMapViewer.requestRender();
    }
    const bar = $("wm-selected-bar");
    if (!cell || cell.chunk_id === null || cell.chunk_id === undefined) {
      bar.classList.add("hidden");
      return;
    }
    $("wm-selected-label").textContent = `${cell.location_name || "Zona"} · Chunk #${cell.chunk_id} (${cell.x},${cell.y})`;
    bar.classList.remove("hidden");
  }

  async function loadWorldMap() {
    try {
      const data = await apiFetch("/api/maps/world");
      state.worldMapData = data;
      const zones = Array.isArray(data.zones) ? data.zones : [];
      $("count-worldmap").textContent = String(zones.length);
      $("wm-zones-count").textContent = String(zones.length);
      $("wm-summary-meta").textContent = `Grid ${data.width}×${data.height} · ${data.total_chunks} chunks · ${data.total_matrices} matrices · ${data.total_textures} paquetes BTX0`;

      if (data.total_chunks) {
        $("map-chunk-id-input").max = String(data.total_chunks - 1);
      }
      if (data.total_textures) {
        $("tex-btx-id").max = String(data.total_textures - 1);
        $("map-tex-id-input").max = String(data.total_textures - 1);
      }

      if (worldMapViewer) {
        worldMapViewer.setData(data);
      }
      selectWorldMapCell(null);
      renderWorldZonesList();
    } catch (err) {
      $("wm-summary-meta").textContent = `Error al cargar el mapa del mundo: ${err.message}`;
    }
  }

  function renderWorldZonesList() {
    const data = state.worldMapData;
    if (!data) return;
    const q = $("wm-zone-search").value.trim().toLowerCase();
    const filter = state.worldZoneFilter;

    const filtered = (data.zones || []).filter((z) => {
      if (filter === "world" && !z.in_world_map) return false;
      if (filter === "cities" && z.category !== "Ciudad" && z.category !== "Pueblo") return false;
      if (filter === "routes" && z.category !== "Ruta" && z.category !== "Puente") return false;
      if (
        filter === "interiors" &&
        (z.in_world_map && z.category !== "Interior" && z.category !== "Cueva / Mazmorra")
      ) {
        return false;
      }

      if (!q) return true;
      return (
        String(z.header_id).includes(q) ||
        String(z.matrix_id).includes(q) ||
        (z.chunk_id !== null && String(z.chunk_id).includes(q)) ||
        (z.location_name || "").toLowerCase().includes(q) ||
        (z.category || "").toLowerCase().includes(q)
      );
    });

    renderProgressiveList({
      listEl: $("wm-zone-list"),
      key: "zones",
      items: filtered,
      emptyText: "Sin zonas coincidentes.",
      renderItem: (z) => {
        const cLabel = z.chunk_id !== null ? `Chunk #${z.chunk_id}` : "Sin chunk";
        const mLabel = z.matrix_id === 0 ? "Teselia" : `Matrix ${z.matrix_id}`;
        const badgeTxt = z.chunk_count > 1 ? `${z.chunk_count} chunks` : cLabel;
        return `
          <button type="button" class="list-item" data-header-id="${z.header_id}">
            <div class="list-item-main">
              <div class="list-item-title">
                <span class="list-item-id">#${padId(z.header_id)}</span>
                <span>${escapeHtml(z.location_name)}</span>
              </div>
              <div class="list-item-sub">${escapeHtml(z.category)} · ${mLabel} · Tex #${z.texture_id}</div>
            </div>
            <div class="list-item-badges">
              <span class="mono-id" style="font-size:10.5px;">${escapeHtml(badgeTxt)}</span>
            </div>
          </button>
        `;
      },
    });
  }

  async function inspectMatrix(matrixId, zoneTitle = "") {
    try {
      const mat = await apiFetch(`/api/maps/matrices/${matrixId}`);
      const box = $("wm-matrix-inspector");
      box.classList.remove("hidden");
      $("wm-matrix-title").textContent = zoneTitle
        ? `${zoneTitle} — Matrix #${mat.matrix_id}`
        : `Matrix #${mat.matrix_id}`;
      $("wm-matrix-meta").textContent = `Dimensiones: ${mat.width}×${mat.height} · ${mat.cells.filter((c) => c.chunk_id !== null).length} chunk(s) asignados`;

      const hdrBadges = (mat.headers || [])
        .map((h) => `<span class="mono-id">${escapeHtml(h.location_name)} (H#${h.header_id}, Tex #${h.texture_id})</span>`)
        .join("");
      $("wm-matrix-headers").innerHTML = hdrBadges || `<span class="muted-text">Sin cabeceras vinculadas</span>`;

      const grid = $("wm-matrix-grid");
      grid.style.gridTemplateColumns = `repeat(${Math.max(1, Math.min(8, mat.width || 1))}, minmax(110px, 1fr))`;
      grid.innerHTML = (mat.cells || [])
        .map((c) => {
          const hasChunk = c.chunk_id !== null && c.chunk_id !== undefined;
          if (!hasChunk) {
            return `<div class="wm-matrix-cell empty"><div class="mono">(${c.x},${c.y})</div><div>Vacío</div></div>`;
          }
          return `
            <button type="button" class="wm-matrix-cell" data-chunk-id="${c.chunk_id}" data-tex-id="${c.texture_id ?? ""}">
              <div class="mono" style="font-size:11px;color:#93cfff;">Chunk #${c.chunk_id} · (${c.x},${c.y})</div>
              <div style="font-weight:700;font-size:12px;margin-top:2px;">${escapeHtml(c.location_name || "Interior")}</div>
              <div class="muted-text" style="font-size:11px;">Tex #${c.texture_id ?? 0}</div>
            </button>
          `;
        })
        .join("");

      box.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } catch (err) {
      showToast(`Error al inspeccionar matrix #${matrixId}: ${err.message}`, "error");
    }
  }

  function jumpToMapEditor(chunkId, textureId = null) {
    if (chunkId === null || chunkId === undefined) return;
    switchTab("mapeditor");
    openMapChunk(Number(chunkId), textureId !== null && textureId !== undefined ? Number(textureId) : null);
  }

  // =========================================================================
  // TAB 7: EDITOR DE MAPAS (WebGL 3D Textured + 2D Fallback + BTX0)
  // =========================================================================
  function mat4Perspective(out, fovy, aspect, near, far) {
    const f = 1.0 / Math.tan(fovy * 0.5);
    const nf = 1.0 / (near - far);
    out.fill(0);
    out[0] = f / aspect;
    out[5] = f;
    out[10] = (far + near) * nf;
    out[11] = -1;
    out[14] = 2 * far * near * nf;
    return out;
  }

  function mat4LookAt(out, eye, target, up) {
    let zx = eye[0] - target[0];
    let zy = eye[1] - target[1];
    let zz = eye[2] - target[2];
    let len = Math.hypot(zx, zy, zz);
    if (len < 1e-6) { zz = 1; len = 1; }
    zx /= len; zy /= len; zz /= len;

    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    len = Math.hypot(xx, xy, xz);
    if (len < 1e-6) {
      xx = 1; xy = 0; xz = 0;
    } else {
      xx /= len; xy /= len; xz /= len;
    }

    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;

    out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
    out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
    out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
    out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    out[15] = 1;
    return out;
  }

  function mat4Multiply(out, a, b) {
    for (let c = 0; c < 4; c++) {
      const b0 = b[c * 4];
      const b1 = b[c * 4 + 1];
      const b2 = b[c * 4 + 2];
      const b3 = b[c * 4 + 3];
      out[c * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
      out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
      out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  }

  function mat4Invert(out, a) {
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
    const b00 = a00 * a11 - a01 * a10;
    const b01 = a00 * a12 - a02 * a10;
    const b02 = a00 * a13 - a03 * a10;
    const b03 = a01 * a12 - a02 * a11;
    const b04 = a01 * a13 - a03 * a11;
    const b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30;
    const b07 = a20 * a32 - a22 * a30;
    const b08 = a20 * a33 - a23 * a30;
    const b09 = a21 * a32 - a22 * a31;
    const b10 = a21 * a33 - a23 * a31;
    const b11 = a22 * a33 - a23 * a32;
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (Math.abs(det) < 1e-10) return false;
    det = 1.0 / det;
    out[0]  = (a11 * b11 - a12 * b10 + a13 * b09) * det;
    out[1]  = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    out[2]  = (a31 * b05 - a32 * b04 + a33 * b03) * det;
    out[3]  = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    out[4]  = (a12 * b08 - a10 * b11 - a13 * b07) * det;
    out[5]  = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    out[6]  = (a32 * b02 - a30 * b05 - a33 * b01) * det;
    out[7]  = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    out[8]  = (a10 * b10 - a11 * b08 + a13 * b06) * det;
    out[9]  = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
    out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
    out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
    out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return true;
  }

  function tileColorRgba(tile) {
    const beh = Number(tile.behavior || 0);
    const col = Number(tile.collision || 0);
    const elev = Number(tile.elevation || 0);
    const walkable = Boolean(tile.walkable);

    if ((beh >= 16 && beh <= 24) || (beh >= 148 && beh <= 151)) return [0.04, 0.52, 1.0, 1.0];
    if (beh >= 96 && beh <= 111) return [0.75, 0.35, 0.95, 1.0];
    if (beh >= 56 && beh <= 59) return [1.0, 0.84, 0.04, 1.0];
    if ([2, 3, 4, 5, 6, 7, 11, 12, 13].includes(beh)) return [0.06, 0.73, 0.51, 1.0];
    if (!walkable || (col & 0xFF) === 0x81 || (col & 0xFF) === 0x01) return [1.0, 0.27, 0.23, 1.0];
    const boost = Math.min(40, elev * 8);
    return [(42 + boost) / 255, (196 + Math.min(35, elev * 5)) / 255, (88 + boost) / 255, 1.0];
  }

  class Map3DViewer {
    constructor(canvas, wrap) {
      this.canvas = canvas;
      this.wrap = wrap;
      this.gl = null;
      this.supported = false;
      this.extDeriv = null;
      this.extUint = null;
      this.meshProg = null;
      this.overlayProg = null;
      this.batches = [];
      this.textures = new Map();
      this.texMetaList = [];
      this.texVersion = 1;

      this.tileMapping = {
        origin_x: -256,
        origin_z: -256,
        tile_size: 16,
        grid_width: 32,
        grid_height: 32,
      };
      this.meshBounds = null;
      this.viewMode = "3d";
      this.showMesh = true;
      this.showTerrain = true;
      this.showGrid = true;
      this.showBuildings = true;
      this.terrainOpacity = 0.42;

      this.cam = {
        target: [0, 12, 0],
        yaw: 0.28,
        pitch: 0.78,
        distance: 590,
      };

      this.cssW = 800;
      this.cssH = 600;
      this.dpr = 1;
      this.projMat = new Float32Array(16);
      this.viewMat = new Float32Array(16);
      this.mvpMat = new Float32Array(16);
      this.invVpMat = new Float32Array(16);

      this.terrainBuf = null;
      this.terrainVertCount = 0;
      this.dirtyBuf = null;
      this.dirtyVertCount = 0;
      this.gridBuf = null;
      this.gridVertCount = 0;
      this.bldFillBuf = null;
      this.bldFillCount = 0;
      this.bldWireBuf = null;
      this.bldWireCount = 0;
      this.cursorBuf = null;
      this.cursorCount = 0;
      this.selBuf = null;
      this.selCount = 0;

      this.hoverTile = null;
      this.selectedTile = null;
      this._rafPending = false;
      this._ro = null;

      this._initGl();
      if (typeof ResizeObserver !== "undefined" && this.wrap) {
        this._ro = new ResizeObserver(() => {
          this.resize();
          this.requestRender();
        });
        this._ro.observe(this.wrap);
      }
    }

    _compileShader(type, src) {
      const gl = this.gl;
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    _linkProgram(vsSrc, fsSrc) {
      const gl = this.gl;
      const vs = this._compileShader(gl.VERTEX_SHADER, vsSrc);
      const fs = this._compileShader(gl.FRAGMENT_SHADER, fsSrc);
      if (!vs || !fs) return null;
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        gl.deleteProgram(prog);
        return null;
      }
      return prog;
    }

    _initGl() {
      if (!this.canvas) return;
      const gl = this.canvas.getContext("webgl", {
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: false,
      });
      if (!gl) return;
      this.gl = gl;
      this.extDeriv = gl.getExtension("OES_standard_derivatives");
      this.extUint = gl.getExtension("OES_element_index_uint");

      const meshVs = `
        attribute vec3 a_pos;
        attribute vec2 a_uv;
        attribute vec3 a_col;
        uniform mat4 u_mvp;
        varying vec2 v_uv;
        varying vec3 v_col;
        varying vec3 v_worldPos;
        void main() {
          v_uv = a_uv;
          v_col = a_col;
          v_worldPos = a_pos;
          gl_Position = u_mvp * vec4(a_pos, 1.0);
        }
      `;
      const meshFs = this.extDeriv
        ? `
          #extension GL_OES_standard_derivatives : enable
          precision mediump float;
          varying vec2 v_uv;
          varying vec3 v_col;
          varying vec3 v_worldPos;
          uniform sampler2D u_tex;
          uniform float u_hasTex;
          uniform float u_alpha;
          void main() {
            vec4 texel = u_hasTex > 0.5 ? texture2D(u_tex, v_uv) : vec4(1.0);
            if (texel.a < 0.1) discard;
            vec3 dx = dFdx(v_worldPos);
            vec3 dy = dFdy(v_worldPos);
            vec3 c = cross(dx, dy);
            float lenC = length(c);
            vec3 N = lenC > 0.0001 ? c / lenC : vec3(0.0, 1.0, 0.0);
            float ndotl = abs(dot(N, normalize(vec3(0.45, 0.84, 0.32))));
            float light = 0.72 + 0.28 * ndotl;
            gl_FragColor = vec4(texel.rgb * v_col * light, texel.a * u_alpha);
          }
        `
        : `
          precision mediump float;
          varying vec2 v_uv;
          varying vec3 v_col;
          varying vec3 v_worldPos;
          uniform sampler2D u_tex;
          uniform float u_hasTex;
          uniform float u_alpha;
          void main() {
            vec4 texel = u_hasTex > 0.5 ? texture2D(u_tex, v_uv) : vec4(1.0);
            if (texel.a < 0.1) discard;
            gl_FragColor = vec4(texel.rgb * v_col * 0.94, texel.a * u_alpha);
          }
        `;

      const ovVs = `
        attribute vec3 a_pos;
        attribute vec4 a_col;
        uniform mat4 u_mvp;
        varying vec4 v_col;
        void main() {
          v_col = a_col;
          gl_Position = u_mvp * vec4(a_pos, 1.0);
        }
      `;
      const ovFs = `
        precision mediump float;
        varying vec4 v_col;
        uniform float u_opacity;
        void main() {
          gl_FragColor = vec4(v_col.rgb, v_col.a * u_opacity);
        }
      `;

      const mp = this._linkProgram(meshVs, meshFs);
      const op = this._linkProgram(ovVs, ovFs);
      if (!mp || !op) return;

      this.meshProg = {
        prog: mp,
        aPos: gl.getAttribLocation(mp, "a_pos"),
        aUv: gl.getAttribLocation(mp, "a_uv"),
        aCol: gl.getAttribLocation(mp, "a_col"),
        uMvp: gl.getUniformLocation(mp, "u_mvp"),
        uTex: gl.getUniformLocation(mp, "u_tex"),
        uHasTex: gl.getUniformLocation(mp, "u_hasTex"),
        uAlpha: gl.getUniformLocation(mp, "u_alpha"),
      };
      this.overlayProg = {
        prog: op,
        aPos: gl.getAttribLocation(op, "a_pos"),
        aCol: gl.getAttribLocation(op, "a_col"),
        uMvp: gl.getUniformLocation(op, "u_mvp"),
        uOpacity: gl.getUniformLocation(op, "u_opacity"),
      };

      this.terrainBuf = gl.createBuffer();
      this.dirtyBuf = gl.createBuffer();
      this.gridBuf = gl.createBuffer();
      this.bldFillBuf = gl.createBuffer();
      this.bldWireBuf = gl.createBuffer();
      this.cursorBuf = gl.createBuffer();
      this.selBuf = gl.createBuffer();

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.CULL_FACE);
      this.supported = true;
    }

    resize() {
      if (!this.wrap || !this.canvas || !this.gl) return;
      const rect = this.wrap.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.cssW = rect.width;
      this.cssH = rect.height;
      this.canvas.width = Math.round(this.cssW * this.dpr);
      this.canvas.height = Math.round(this.cssH * this.dpr);
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }

    requestRender() {
      if (this._rafPending || !this.supported) return;
      this._rafPending = true;
      requestAnimationFrame(() => {
        this._rafPending = false;
        this.render();
      });
    }

    invalidateTextures() {
      this.texVersion += 1;
      if (this.gl) {
        for (const tex of this.textures.values()) {
          if (tex) this.gl.deleteTexture(tex);
        }
      }
      this.textures.clear();
      if (this.texMetaList.length) {
        this._loadTextures(this.texMetaList);
      }
      this.requestRender();
    }

    _disposeBatches() {
      const gl = this.gl;
      if (!gl) return;
      for (const b of this.batches) {
        if (b.posBuf) gl.deleteBuffer(b.posBuf);
        if (b.uvBuf) gl.deleteBuffer(b.uvBuf);
        if (b.colBuf) gl.deleteBuffer(b.colBuf);
        if (b.idxBuf) gl.deleteBuffer(b.idxBuf);
      }
      this.batches = [];
    }

    _loadTextures(texList) {
      const gl = this.gl;
      if (!gl) return;
      const isPot = (n) => n > 0 && (n & (n - 1)) === 0;
      for (const tm of texList) {
        if (!tm || !tm.url || !tm.tex_key) continue;
        const cacheKey = `${tm.tex_key}|${tm.url}|v${this.texVersion}`;
        if (this.textures.has(cacheKey)) continue;
        this.textures.set(cacheKey, null);

        const img = new Image();
        img.crossOrigin = "anonymous";
        const sep = tm.url.includes("?") ? "&" : "?";
        img.onload = () => {
          if (!this.gl) return;
          const tex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

          if (isPot(img.width) && isPot(img.height)) {
            const wrapS = tm.repeat_s
              ? (tm.flip_s ? gl.MIRRORED_REPEAT : gl.REPEAT)
              : gl.CLAMP_TO_EDGE;
            const wrapT = tm.repeat_t
              ? (tm.flip_t ? gl.MIRRORED_REPEAT : gl.REPEAT)
              : gl.CLAMP_TO_EDGE;
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT);
          } else {
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          }
          gl.bindTexture(gl.TEXTURE_2D, null);
          this.textures.set(cacheKey, tex);
          this.requestRender();
        };
        img.src = `${tm.url}${sep}_v=${this.texVersion}`;
      }
    }

    setMesh(mesh3d, resetCam = false) {
      if (!this.supported) return;
      const gl = this.gl;
      this._disposeBatches();
      this.meshBounds = mesh3d?.bounds || null;
      if (mesh3d?.tile_mapping) {
        this.tileMapping = { ...mesh3d.tile_mapping };
      }
      this.texMetaList = Array.isArray(mesh3d?.textures) ? mesh3d.textures : [];

      const texLookup = new Map();
      for (const tm of this.texMetaList) {
        if (tm.tex_key) texLookup.set(tm.tex_key, tm);
      }

      for (const b of mesh3d?.batches || []) {
        if (!b.positions || !b.indices || b.indices.length === 0) continue;
        const posBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.positions), gl.STATIC_DRAW);

        const uvBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.uvs), gl.STATIC_DRAW);

        const colBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.colors), gl.STATIC_DRAW);

        const useUint = Boolean(this.extUint && b.vertex_count > 65535);
        const idxBuf = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
        gl.bufferData(
          gl.ELEMENT_ARRAY_BUFFER,
          useUint ? new Uint32Array(b.indices) : new Uint16Array(b.indices),
          gl.STATIC_DRAW
        );

        const tm = b.tex_key ? texLookup.get(b.tex_key) : null;
        this.batches.push({
          posBuf,
          uvBuf,
          colBuf,
          idxBuf,
          indexCount: b.indices.length,
          indexType: useUint ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
          alpha: b.alpha !== undefined ? Number(b.alpha) : 1.0,
          texCacheKey: tm ? `${tm.tex_key}|${tm.url}|v${this.texVersion}` : null,
        });
      }

      this._loadTextures(this.texMetaList);
      if (resetCam) {
        this.resetCamera(this.viewMode);
      } else {
        this.requestRender();
      }
    }

    setTerrainData(tiles, width, height, dirtySet) {
      if (!this.supported) return;
      const gl = this.gl;
      const tm = this.tileMapping;
      const ox = tm.origin_x ?? -(width * 16 * 0.5);
      const oz = tm.origin_z ?? -(height * 16 * 0.5);
      const ts = tm.tile_size ?? 16;

      const tArr = new Float32Array((tiles?.length || 0) * 6 * 7);
      let ti = 0;
      const dLines = [];
      const yT = 0.6;
      const yD = 0.9;

      for (const t of tiles || []) {
        const x0 = ox + t.x * ts;
        const z0 = oz + t.y * ts;
        const x1 = x0 + ts;
        const z1 = z0 + ts;
        const [r, g, b, a] = tileColorRgba(t);
        const verts = [
          x0, yT, z0, x1, yT, z0, x1, yT, z1,
          x0, yT, z0, x1, yT, z1, x0, yT, z1,
        ];
        for (let k = 0; k < 6; k++) {
          tArr[ti++] = verts[k * 3];
          tArr[ti++] = verts[k * 3 + 1];
          tArr[ti++] = verts[k * 3 + 2];
          tArr[ti++] = r;
          tArr[ti++] = g;
          tArr[ti++] = b;
          tArr[ti++] = a;
        }
        if (dirtySet && dirtySet.has(`${t.x},${t.y}`)) {
          const pad = 1.1;
          const dx0 = x0 + pad, dz0 = z0 + pad, dx1 = x1 - pad, dz1 = z1 - pad;
          dLines.push(
            dx0, yD, dz0, 1, 1, 1, 0.95, dx1, yD, dz0, 1, 1, 1, 0.95,
            dx1, yD, dz0, 1, 1, 1, 0.95, dx1, yD, dz1, 1, 1, 1, 0.95,
            dx1, yD, dz1, 1, 1, 1, 0.95, dx0, yD, dz1, 1, 1, 1, 0.95,
            dx0, yD, dz1, 1, 1, 1, 0.95, dx0, yD, dz0, 1, 1, 1, 0.95
          );
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.terrainBuf);
      gl.bufferData(gl.ARRAY_BUFFER, tArr, gl.DYNAMIC_DRAW);
      this.terrainVertCount = ti / 7;

      gl.bindBuffer(gl.ARRAY_BUFFER, this.dirtyBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dLines), gl.DYNAMIC_DRAW);
      this.dirtyVertCount = dLines.length / 7;

      const gLines = [];
      const yG = 0.72;
      const gx1 = ox + width * ts;
      const gz1 = oz + height * ts;
      for (let x = 0; x <= width; x++) {
        const wx = ox + x * ts;
        gLines.push(wx, yG, oz, 0.08, 0.12, 0.22, 0.48, wx, yG, gz1, 0.08, 0.12, 0.22, 0.48);
      }
      for (let z = 0; z <= height; z++) {
        const wz = oz + z * ts;
        gLines.push(ox, yG, wz, 0.08, 0.12, 0.22, 0.48, gx1, yG, wz, 0.08, 0.12, 0.22, 0.48);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.gridBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(gLines), gl.STATIC_DRAW);
      this.gridVertCount = gLines.length / 7;

      this.requestRender();
    }

    setBuildings(buildings) {
      if (!this.supported) return;
      const gl = this.gl;
      const ts = this.tileMapping.tile_size ?? 16;
      const fill = [];
      const wire = [];
      const half = 6.5;
      const bh = 18.0;

      const pushTri = (arr, p0, p1, p2, c) => {
        arr.push(
          p0[0], p0[1], p0[2], c[0], c[1], c[2], c[3],
          p1[0], p1[1], p1[2], c[0], c[1], c[2], c[3],
          p2[0], p2[1], p2[2], c[0], c[1], c[2], c[3]
        );
      };
      const pushEdge = (arr, p0, p1, c) => {
        arr.push(
          p0[0], p0[1], p0[2], c[0], c[1], c[2], c[3],
          p1[0], p1[1], p1[2], c[0], c[1], c[2], c[3]
        );
      };

      for (const b of buildings || []) {
        const cx = Number(b.x) * ts;
        const cy = Number(b.y) * ts;
        const cz = Number(b.z) * ts;
        const x0 = cx - half, x1 = cx + half;
        const z0 = cz - half, z1 = cz + half;
        const y0 = cy, y1 = cy + bh;

        const cTop = [0.98, 0.48, 0.14, 0.45];
        const cSide = [0.95, 0.42, 0.10, 0.34];
        const cEdge = [1.0, 0.72, 0.34, 0.95];

        const p000 = [x0, y0, z0], p100 = [x1, y0, z0], p101 = [x1, y0, z1], p001 = [x0, y0, z1];
        const p010 = [x0, y1, z0], p110 = [x1, y1, z0], p111 = [x1, y1, z1], p011 = [x0, y1, z1];

        pushTri(fill, p010, p110, p111, cTop); pushTri(fill, p010, p111, p011, cTop);
        pushTri(fill, p000, p100, p110, cSide); pushTri(fill, p000, p110, p010, cSide);
        pushTri(fill, p100, p101, p111, cSide); pushTri(fill, p100, p111, p110, cSide);
        pushTri(fill, p101, p001, p011, cSide); pushTri(fill, p101, p011, p111, cSide);
        pushTri(fill, p001, p000, p010, cSide); pushTri(fill, p001, p010, p011, cSide);

        pushEdge(wire, p000, p100, cEdge); pushEdge(wire, p100, p101, cEdge);
        pushEdge(wire, p101, p001, cEdge); pushEdge(wire, p001, p000, cEdge);
        pushEdge(wire, p010, p110, cEdge); pushEdge(wire, p110, p111, cEdge);
        pushEdge(wire, p111, p011, cEdge); pushEdge(wire, p011, p010, cEdge);
        pushEdge(wire, p000, p010, cEdge); pushEdge(wire, p100, p110, cEdge);
        pushEdge(wire, p101, p111, cEdge); pushEdge(wire, p001, p011, cEdge);
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, this.bldFillBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(fill), gl.STATIC_DRAW);
      this.bldFillCount = fill.length / 7;

      gl.bindBuffer(gl.ARRAY_BUFFER, this.bldWireBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(wire), gl.STATIC_DRAW);
      this.bldWireCount = wire.length / 7;
      this.requestRender();
    }

    _uploadTileBox(buf, tile, color, yBase, yTop) {
      const gl = this.gl;
      if (!tile) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(0), gl.DYNAMIC_DRAW);
        return 0;
      }
      const tm = this.tileMapping;
      const x0 = (tm.origin_x ?? -256) + tile.x * (tm.tile_size ?? 16);
      const z0 = (tm.origin_z ?? -256) + tile.y * (tm.tile_size ?? 16);
      const x1 = x0 + (tm.tile_size ?? 16);
      const z1 = z0 + (tm.tile_size ?? 16);
      const [r, g, b, a] = color;
      const lines = [
        x0, yBase, z0, r, g, b, a, x1, yBase, z0, r, g, b, a,
        x1, yBase, z0, r, g, b, a, x1, yBase, z1, r, g, b, a,
        x1, yBase, z1, r, g, b, a, x0, yBase, z1, r, g, b, a,
        x0, yBase, z1, r, g, b, a, x0, yBase, z0, r, g, b, a,
        x0, yTop, z0, r, g, b, a,  x1, yTop, z0, r, g, b, a,
        x1, yTop, z0, r, g, b, a,  x1, yTop, z1, r, g, b, a,
        x1, yTop, z1, r, g, b, a,  x0, yTop, z1, r, g, b, a,
        x0, yTop, z1, r, g, b, a,  x0, yTop, z0, r, g, b, a,
        x0, yBase, z0, r, g, b, a, x0, yTop, z0, r, g, b, a,
        x1, yBase, z0, r, g, b, a, x1, yTop, z0, r, g, b, a,
        x1, yBase, z1, r, g, b, a, x1, yTop, z1, r, g, b, a,
        x0, yBase, z1, r, g, b, a, x0, yTop, z1, r, g, b, a,
      ];
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lines), gl.DYNAMIC_DRAW);
      return lines.length / 7;
    }

    setHoverTile(tile) {
      if (!this.supported) return;
      const same =
        (!tile && !this.hoverTile) ||
        (tile && this.hoverTile && tile.x === this.hoverTile.x && tile.y === this.hoverTile.y);
      if (same) return;
      this.hoverTile = tile ? { x: tile.x, y: tile.y } : null;
      this.cursorCount = this._uploadTileBox(this.cursorBuf, this.hoverTile, [0.35, 0.85, 1.0, 1.0], 0.95, 5.0);
      this.requestRender();
    }

    setSelectedTile(tile) {
      if (!this.supported) return;
      this.selectedTile = tile ? { x: tile.x, y: tile.y } : null;
      this.selCount = this._uploadTileBox(this.selBuf, this.selectedTile, [1.0, 1.0, 1.0, 1.0], 1.0, 6.5);
      this.requestRender();
    }

    setViewMode(mode) {
      this.viewMode = mode;
      if (mode === "3d" || mode === "top25d") {
        this.resize();
        this.resetCamera(mode);
      }
    }

    resetCamera(mode = this.viewMode) {
      const tm = this.tileMapping;
      const gw = tm.grid_width ?? 32;
      const gh = tm.grid_height ?? 32;
      const ts = tm.tile_size ?? 16;
      const cx = (tm.origin_x ?? -256) + gw * ts * 0.5;
      const cz = (tm.origin_z ?? -256) + gh * ts * 0.5;
      const span = Math.max(gw * ts, gh * ts);

      if (mode === "top25d") {
        this.cam.target = [cx, 0, cz];
        this.cam.yaw = 0;
        this.cam.pitch = (89.5 * Math.PI) / 180;
        this.cam.distance = span * 1.26;
      } else {
        this.cam.target = [cx, 12, cz];
        this.cam.yaw = 0.28;
        this.cam.pitch = 0.78;
        this.cam.distance = span * 1.15;
      }
      this.requestRender();
    }

    orbit(dYaw, dPitch) {
      if (this.viewMode === "top25d") return;
      this.cam.yaw += dYaw;
      this.cam.pitch = Math.max(0.10, Math.min((89.0 * Math.PI) / 180, this.cam.pitch + dPitch));
      this.requestRender();
    }

    pan(dx, dy) {
      const scale = this.cam.distance * 0.0014;
      const sy = Math.sin(this.cam.yaw);
      const cy = Math.cos(this.cam.yaw);
      this.cam.target[0] -= (cy * dx + sy * dy) * scale;
      this.cam.target[2] += (sy * dx - cy * dy) * scale;
      this.requestRender();
    }

    zoom(deltaY) {
      const factor = Math.exp(deltaY * 0.0011);
      this.cam.distance = Math.max(70, Math.min(2200, this.cam.distance * factor));
      this.requestRender();
    }

    _updateMatrices() {
      const aspect = Math.max(0.1, this.cssW / Math.max(1, this.cssH));
      mat4Perspective(this.projMat, (45 * Math.PI) / 180, aspect, 2.0, 4800.0);

      const cp = Math.cos(this.cam.pitch);
      const sp = Math.sin(this.cam.pitch);
      const sy = Math.sin(this.cam.yaw);
      const cy = Math.cos(this.cam.yaw);
      const eye = [
        this.cam.target[0] + this.cam.distance * cp * sy,
        this.cam.target[1] + this.cam.distance * sp,
        this.cam.target[2] + this.cam.distance * cp * cy,
      ];
      mat4LookAt(this.viewMat, eye, this.cam.target, [0, 1, 0]);
      mat4Multiply(this.mvpMat, this.projMat, this.viewMat);
      mat4Invert(this.invVpMat, this.mvpMat);
    }

    raycastTile(clientX, clientY) {
      if (!this.supported || !this.canvas) return null;
      this._updateMatrices();
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ny = 1 - ((clientY - rect.top) / rect.height) * 2;

      const unproject = (ndcZ) => {
        const m = this.invVpMat;
        const x = m[0] * nx + m[4] * ny + m[8] * ndcZ + m[12];
        const y = m[1] * nx + m[5] * ny + m[9] * ndcZ + m[13];
        const z = m[2] * nx + m[6] * ny + m[10] * ndcZ + m[14];
        const w = m[3] * nx + m[7] * ny + m[11] * ndcZ + m[15];
        if (Math.abs(w) < 1e-7) return null;
        return [x / w, y / w, z / w];
      };

      const near = unproject(-1);
      const far = unproject(1);
      if (!near || !far) return null;
      const dy = far[1] - near[1];
      if (Math.abs(dy) < 1e-6) return null;
      const t = -near[1] / dy;
      if (t <= 0) return null;

      const wx = near[0] + t * (far[0] - near[0]);
      const wz = near[2] + t * (far[2] - near[2]);
      const tm = this.tileMapping;
      const tx = Math.floor((wx - (tm.origin_x ?? -256)) / (tm.tile_size ?? 16));
      const tz = Math.floor((wz - (tm.origin_z ?? -256)) / (tm.tile_size ?? 16));
      const gw = tm.grid_width ?? 32;
      const gh = tm.grid_height ?? 32;
      if (tx < 0 || tz < 0 || tx >= gw || tz >= gh) return null;
      return { x: tx, y: tz };
    }

    _drawOverlay(buf, count, mode, opacity) {
      if (!buf || count <= 0) return;
      const gl = this.gl;
      const op = this.overlayProg;
      gl.uniform1f(op.uOpacity, opacity);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.vertexAttribPointer(op.aPos, 3, gl.FLOAT, false, 28, 0);
      gl.vertexAttribPointer(op.aCol, 4, gl.FLOAT, false, 28, 12);
      gl.drawArrays(mode, 0, count);
    }

    render() {
      if (!this.supported || !this.gl) return;
      const gl = this.gl;
      if (this.canvas.width === 0 || this.canvas.height === 0) return;

      this._updateMatrices();
      gl.clearColor(0.035, 0.055, 0.11, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      if (this.showMesh && this.batches.length > 0) {
        const mp = this.meshProg;
        gl.useProgram(mp.prog);
        gl.uniformMatrix4fv(mp.uMvp, false, this.mvpMat);
        gl.uniform1i(mp.uTex, 0);
        gl.enableVertexAttribArray(mp.aPos);
        gl.enableVertexAttribArray(mp.aUv);
        gl.enableVertexAttribArray(mp.aCol);

        const drawBatch = (b) => {
          const tex = b.texCacheKey ? this.textures.get(b.texCacheKey) : null;
          if (tex) {
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.uniform1f(mp.uHasTex, 1.0);
          } else {
            gl.uniform1f(mp.uHasTex, 0.0);
          }
          gl.uniform1f(mp.uAlpha, b.alpha);

          gl.bindBuffer(gl.ARRAY_BUFFER, b.posBuf);
          gl.vertexAttribPointer(mp.aPos, 3, gl.FLOAT, false, 0, 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, b.uvBuf);
          gl.vertexAttribPointer(mp.aUv, 2, gl.FLOAT, false, 0, 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, b.colBuf);
          gl.vertexAttribPointer(mp.aCol, 3, gl.FLOAT, false, 0, 0);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.idxBuf);
          gl.drawElements(gl.TRIANGLES, b.indexCount, b.indexType, 0);
        };

        gl.disable(gl.BLEND);
        gl.depthMask(true);
        for (const b of this.batches) {
          if (b.alpha >= 0.99) drawBatch(b);
        }

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        for (const b of this.batches) {
          if (b.alpha < 0.99) drawBatch(b);
        }

        gl.disableVertexAttribArray(mp.aPos);
        gl.disableVertexAttribArray(mp.aUv);
        gl.disableVertexAttribArray(mp.aCol);
      }

      const op = this.overlayProg;
      gl.useProgram(op.prog);
      gl.uniformMatrix4fv(op.uMvp, false, this.mvpMat);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.enableVertexAttribArray(op.aPos);
      gl.enableVertexAttribArray(op.aCol);

      if (this.showTerrain && this.terrainOpacity > 0.005) {
        this._drawOverlay(this.terrainBuf, this.terrainVertCount, gl.TRIANGLES, this.terrainOpacity);
        this._drawOverlay(this.dirtyBuf, this.dirtyVertCount, gl.LINES, 0.95);
      }
      if (this.showGrid) {
        this._drawOverlay(this.gridBuf, this.gridVertCount, gl.LINES, 0.75);
      }
      if (this.showBuildings) {
        this._drawOverlay(this.bldFillBuf, this.bldFillCount, gl.TRIANGLES, 1.0);
        this._drawOverlay(this.bldWireBuf, this.bldWireCount, gl.LINES, 1.0);
      }

      gl.disable(gl.DEPTH_TEST);
      this._drawOverlay(this.selBuf, this.selCount, gl.LINES, 1.0);
      this._drawOverlay(this.cursorBuf, this.cursorCount, gl.LINES, 1.0);
      gl.enable(gl.DEPTH_TEST);

      gl.disableVertexAttribArray(op.aPos);
      gl.disableVertexAttribArray(op.aCol);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  }

  let map3dViewer = null;

  function updateMapPointerModeUi() {
    const btn = $("btn-map-pointer-mode");
    const c3d = $("map-3d-canvas");
    const hint = $("map-cam-hint");
    const isCam = state.mapPointerMode === "camera";
    if (btn) {
      btn.textContent = isCam ? "Modo: Mover Cámara" : "Modo: Pintar";
      btn.classList.toggle("btn-accent-outline", isCam);
    }
    if (c3d) {
      c3d.classList.toggle("orbit-mode", isCam);
    }
    if (hint) {
      if (state.mapViewMode === "2d") {
        hint.textContent = "Vista 2D Capas · Clic izq.: pintar / aplicar herramienta";
      } else if (isCam) {
        hint.textContent = state.mapViewMode === "top25d"
          ? "Modo Cámara · Arrastrar: desplazar · Rueda: zoom"
          : "Modo Cámara · Arrastrar: orbitar · Shift+arrastrar: desplazar · Rueda: zoom";
      } else {
        hint.textContent = state.mapViewMode === "top25d"
          ? "Clic izq.: pintar · Clic der./Alt: desplazar · Rueda: zoom"
          : "Clic izq.: pintar · Clic der./Alt: orbitar · Shift+der.: desplazar · Rueda: zoom";
      }
    }
  }

  function switchMapViewMode(mode, isAutoFallback = false) {
    if (!isAutoFallback) {
      state.mapPreferredViewMode = mode;
    }
    const effectiveMode = (!map3dViewer || !map3dViewer.supported) ? "2d" : mode;
    state.mapViewMode = effectiveMode;

    document.querySelectorAll("#map-view-modes .seg-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.view === effectiveMode);
    });

    const c3d = $("map-3d-canvas");
    const scroll2d = $("map-2d-scroll");
    const zoom2d = $("map-2d-zoom-wrap");
    const is2d = effectiveMode === "2d";

    c3d.classList.toggle("hidden", is2d);
    scroll2d.classList.toggle("hidden", !is2d);
    zoom2d.classList.toggle("hidden", !is2d);

    $("btn-map-pointer-mode").disabled = is2d;
    $("btn-map-reset-cam").disabled = is2d;
    $("map-layer-mesh").disabled = is2d;

    if (is2d) {
      renderMapTerrainCanvas();
    } else if (map3dViewer) {
      map3dViewer.setViewMode(effectiveMode);
    }
    updateMapPointerModeUi();
  }

  function switchMapSubtab(subtab) {
    state.mapSubtab = subtab;
    document.querySelectorAll("#map-subtabs .seg-btn").forEach((b) => {
      const isAct = b.dataset.subtab === subtab;
      b.classList.toggle("active", isAct);
      b.setAttribute("aria-selected", isAct ? "true" : "false");
    });
    $("map-subtab-terrain").classList.toggle("active", subtab === "terrain");
    $("map-subtab-textures").classList.toggle("active", subtab === "textures");
    if (subtab === "terrain" && state.mapViewMode !== "2d" && map3dViewer) {
      requestAnimationFrame(() => {
        map3dViewer.resize();
        map3dViewer.requestRender();
      });
    }
  }

  function tileColorFor(tile) {
    const beh = Number(tile.behavior || 0);
    const col = Number(tile.collision || 0);
    const elev = Number(tile.elevation || 0);
    const walkable = Boolean(tile.walkable);

    if ((beh >= 16 && beh <= 24) || (beh >= 148 && beh <= 151)) return "#0a84ff";
    if (beh >= 96 && beh <= 111) return "#bf5af2";
    if (beh >= 56 && beh <= 59) return "#ffd60a";
    if ([2, 3, 4, 5, 6, 7, 11, 12, 13].includes(beh)) return "#10b981";
    if (!walkable || (col & 0xFF) === 0x81 || (col & 0xFF) === 0x01) return "#ff453a";
    const boost = Math.min(40, elev * 8);
    return `rgb(${42 + boost}, ${196 + Math.min(35, elev * 5)}, ${88 + boost})`;
  }

  function updateDirtyTilesUi() {
    const cnt = state.mapDirtyTiles.size;
    const badge = $("map-dirty-tiles-badge");
    badge.textContent = cnt === 1 ? "1 tile editado" : `${cnt} tiles editados`;
    badge.classList.toggle("has-changes", cnt > 0);
    $("btn-map-revert-chunk").disabled = cnt === 0;
  }

  function syncTerrainToViews() {
    const chunk = state.mapChunkData;
    if (map3dViewer && map3dViewer.supported && chunk) {
      map3dViewer.setTerrainData(
        state.mapWorkingTiles,
        chunk.width || 32,
        chunk.height || 32,
        state.mapDirtyTiles
      );
      map3dViewer.setSelectedTile(state.mapSelectedTile);
    }
    if (state.mapViewMode === "2d") {
      renderMapTerrainCanvas();
    }
  }

  function renderMapTerrainCanvas() {
    const chunk = state.mapChunkData;
    const canvas = $("map-terrain-canvas");
    if (!chunk || !chunk.editable || !chunk.width || !chunk.height) {
      canvas.width = 340;
      canvas.height = 120;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.font = "13px sans-serif";
      ctx.fillText("Este chunk no contiene cuadrícula de terreno editable.", 16, 64);
      return;
    }

    const w = chunk.width;
    const h = chunk.height;
    const z = state.mapTerrainZoom;
    canvas.width = w * z;
    canvas.height = h * z;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (state.mapLayerTerrain) {
      ctx.save();
      ctx.globalAlpha = Math.max(0.05, state.mapTerrainOpacity);
      for (let i = 0; i < state.mapWorkingTiles.length; i++) {
        const t = state.mapWorkingTiles[i];
        ctx.fillStyle = tileColorFor(t);
        ctx.fillRect(t.x * z, t.y * z, z, z);
      }
      ctx.restore();

      for (let i = 0; i < state.mapWorkingTiles.length; i++) {
        const t = state.mapWorkingTiles[i];
        if (state.mapDirtyTiles.has(`${t.x},${t.y}`)) {
          ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(t.x * z + 1, t.y * z + 1, z - 2, z - 2);
        }
      }
    }

    if ($("map-terrain-grid").checked) {
      ctx.strokeStyle = "rgba(15, 23, 42, 0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= w; x++) {
        ctx.moveTo(x * z + 0.5, 0);
        ctx.lineTo(x * z + 0.5, h * z);
      }
      for (let y = 0; y <= h; y++) {
        ctx.moveTo(0, y * z + 0.5);
        ctx.lineTo(w * z, y * z + 0.5);
      }
      ctx.stroke();
    }

    if ($("map-terrain-bld").checked && Array.isArray(chunk.buildings)) {
      for (const b of chunk.buildings) {
        let bx = Number(b.x);
        let bz = Number(b.z);
        if (bx < 0 || bz < 0 || Math.abs(bx) <= w * 0.5) {
          bx += w / 2;
          bz += h / 2;
        }
        if (bx >= 0 && bx < w && bz >= 0 && bz < h) {
          const px = bx * z;
          const py = bz * z;
          ctx.fillStyle = "rgba(249, 115, 22, 0.88)";
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(px + z * 0.5, py + z * 0.5, Math.max(4, z * 0.34), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    if (state.mapSelectedTile) {
      const { x, y } = state.mapSelectedTile;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.strokeRect(x * z + 1, y * z + 1, z - 2, z - 2);
    }
  }

  function renderBuildingsList(buildings) {
    const list = $("map-buildings-list");
    $("map-bld-count").textContent = String((buildings || []).length);
    if (!buildings || !buildings.length) {
      list.innerHTML = `<div class="muted-text">Sin edificios registrados en sec 2.</div>`;
      return;
    }
    list.innerHTML = buildings
      .map(
        (b) => `
          <div class="building-item">
            <span><strong>Modelo #${b.model_id}</strong> <span class="muted-text">(#${b.index})</span></span>
            <span class="mono muted-text">x:${b.x} z:${b.z}</span>
          </div>
        `
      )
      .join("");
  }

  async function loadChunkMesh3D(chunkId, textureId = null, resetCam = true) {
    try {
      const qs = textureId !== null && textureId !== undefined ? `?texture_id=${encodeURIComponent(textureId)}` : "";
      const mesh = await apiFetch(`/api/maps/chunks/${chunkId}/mesh3d${qs}`);
      if (Number(state.mapChunkId) !== Number(chunkId)) return;

      state.mapMeshData = mesh;
      state.mapMeshTexId = mesh.texture_id ?? null;
      if (mesh.texture_id !== null && mesh.texture_id !== undefined) {
        $("map-tex-id-input").value = String(mesh.texture_id);
      }

      const tris = Number(mesh.triangle_count || 0);
      const texCnt = Array.isArray(mesh.textures) ? mesh.textures.length : 0;
      if (!map3dViewer || !map3dViewer.supported) {
        $("map-mesh-stats").textContent = "WebGL no disponible (modo 2D)";
        switchMapViewMode("2d", true);
        return;
      }

      if (tris === 0) {
        $("map-mesh-stats").textContent = "Sin geometría 3D · Vista 2D";
        map3dViewer.setMesh(mesh, resetCam);
        switchMapViewMode("2d", true);
        return;
      }

      $("map-mesh-stats").textContent = `${tris} tris · ${texCnt} tex · BTX0 #${mesh.texture_id ?? "emb."}`;
      map3dViewer.setMesh(mesh, resetCam);
      syncTerrainToViews();
      if (state.mapChunkData) {
        map3dViewer.setBuildings(state.mapChunkData.buildings || []);
      }

      if (state.mapPreferredViewMode !== "2d" && state.mapViewMode === "2d") {
        switchMapViewMode(state.mapPreferredViewMode, true);
      } else {
        map3dViewer.requestRender();
      }
    } catch (err) {
      $("map-mesh-stats").textContent = "Error cargando 3D (vista 2D)";
      if (state.mapViewMode !== "2d") {
        switchMapViewMode("2d", true);
      }
    }
  }

  async function openMapChunk(chunkId, preferredTextureId = null) {
    try {
      const chunk = await apiFetch(`/api/maps/chunks/${chunkId}`);
      state.mapChunkId = Number(chunk.chunk_id);
      state.mapChunkData = chunk;
      state.mapWorkingTiles = (chunk.tiles || []).map((t) => ({ ...t }));
      state.mapDirtyTiles.clear();
      state.mapSelectedTile = null;
      state.mapHoverTile = null;

      $("map-chunk-id-input").value = String(chunk.chunk_id);
      $("count-mapeditor").textContent = `#${chunk.chunk_id}`;

      const hdrNames = (chunk.headers || []).map((h) => h.location_name).filter(Boolean);
      const uniqueNames = [...new Set(hdrNames)];
      $("map-chunk-title").textContent = uniqueNames.length
        ? `Chunk #${chunk.chunk_id} — ${uniqueNames.join(" / ")}`
        : `Chunk #${chunk.chunk_id}`;
      $("map-chunk-meta").textContent = `${chunk.width}×${chunk.height} · Formato ${chunk.magic} · ${chunk.editable ? "Editable" : "Solo lectura"} · Tex por defecto #${chunk.default_texture_id ?? 0}`;
      $("map-default-tex-label").textContent = String(chunk.default_texture_id ?? 0);
      $("map-sel-coords").textContent = "—";
      $("btn-map-apply-tile").disabled = true;

      const texToLoad = preferredTextureId !== null ? preferredTextureId : (chunk.default_texture_id ?? 0);
      if (texToLoad !== null && texToLoad !== undefined) {
        $("map-tex-id-input").value = String(texToLoad);
      }

      updateDirtyTilesUi();
      renderBuildingsList(chunk.buildings);
      syncTerrainToViews();
      if (map3dViewer && map3dViewer.supported) {
        map3dViewer.setBuildings(chunk.buildings || []);
        map3dViewer.setHoverTile(null);
      }

      loadChunkMesh3D(chunk.chunk_id, preferredTextureId, true);

      if (texToLoad !== null && texToLoad !== undefined) {
        loadBtxArchive(Number(texToLoad));
      }
    } catch (err) {
      showToast(`Error al cargar chunk #${chunkId}: ${err.message}`, "error");
    }
  }

  function isWalkableGuess(collision, behavior) {
    const lo = collision & 0xFF;
    if (lo === 0x00 && behavior === 0x01) return false;
    return [0x00, 0x02, 0x08, 0x0C, 0x10, 0x40, 0x80, 0x84, 0x88, 0x8C, 0xC0].includes(lo);
  }

  function getActiveBrushTileValues() {
    const collision = parseHexOrInt($("map-val-collision").value, 0x80);
    const behavior = Number($("map-val-behavior").value) || 0;
    const elevation = Number($("map-val-elevation").value) || 0;
    const flags = Number($("map-val-flags").value) || 0;
    return {
      collision,
      behavior: behavior & 0xFFFF,
      elevation: elevation & 0xFFFF,
      flags: flags & 0xFFFF,
      walkable: isWalkableGuess(collision, behavior),
    };
  }

  function setBrushInspectorValues(t) {
    $("map-val-collision").value = `0x${Number(t.collision || 0).toString(16).toUpperCase().padStart(2, "0")}`;
    $("map-val-behavior").value = String(t.behavior ?? 0);
    $("map-val-elevation").value = String(t.elevation ?? 0);
    $("map-val-flags").value = String(t.flags ?? 0);
  }

  function applyBrushToTile(x, y) {
    const chunk = state.mapChunkData;
    if (!chunk || !chunk.editable) return;
    if (x < 0 || y < 0 || x >= chunk.width || y >= chunk.height) return;

    const idx = y * chunk.width + x;
    const vals = getActiveBrushTileValues();
    const updated = { x, y, ...vals };
    state.mapWorkingTiles[idx] = updated;
    state.mapDirtyTiles.set(`${x},${y}`, {
      x,
      y,
      flags: updated.flags,
      elevation: updated.elevation,
      behavior: updated.behavior,
      collision: updated.collision,
    });
    updateDirtyTilesUi();
  }

  function floodFillTiles(startX, startY) {
    const chunk = state.mapChunkData;
    if (!chunk || !chunk.editable) return;
    const w = chunk.width;
    const h = chunk.height;
    const startIdx = startY * w + startX;
    const target = state.mapWorkingTiles[startIdx];
    if (!target) return;

    const brush = getActiveBrushTileValues();
    if (
      target.collision === brush.collision &&
      target.behavior === brush.behavior &&
      target.elevation === brush.elevation &&
      target.flags === brush.flags
    ) {
      return;
    }

    const tCol = target.collision;
    const tBeh = target.behavior;
    const queue = [[startX, startY]];
    const visited = new Set([`${startX},${startY}`]);

    while (queue.length > 0) {
      const [cx, cy] = queue.shift();
      const idx = cy * w + cx;
      const cur = state.mapWorkingTiles[idx];
      if (!cur || cur.collision !== tCol || cur.behavior !== tBeh) continue;

      applyBrushToTile(cx, cy);

      const neighbors = [
        [cx + 1, cy],
        [cx - 1, cy],
        [cx, cy + 1],
        [cx, cy - 1],
      ];
      for (const [nx, ny] of neighbors) {
        if (nx >= 0 && ny >= 0 && nx < w && ny < h) {
          const key = `${nx},${ny}`;
          if (!visited.has(key)) {
            visited.add(key);
            queue.push([nx, ny]);
          }
        }
      }
    }
    syncTerrainToViews();
  }

  function applyTileActionAt(x, y, isMove = false) {
    const chunk = state.mapChunkData;
    if (!chunk || !chunk.editable) return;
    if (x < 0 || y < 0 || x >= chunk.width || y >= chunk.height) return;

    const tile = state.mapWorkingTiles[y * chunk.width + x];
    if (tile) {
      $("map-hover-coords").textContent = `x: ${x}, y: ${y}`;
      $("map-hover-info").textContent = `Col 0x${Number(tile.collision).toString(16).toUpperCase().padStart(2, "0")} · Beh ${tile.behavior} · Elev ${tile.elevation}`;
    }

    if (isMove && !state.mapIsDrawing) return;

    if (state.mapTool === "brush") {
      applyBrushToTile(x, y);
      state.mapSelectedTile = { x, y };
      $("map-sel-coords").textContent = `${x}, ${y}`;
      $("btn-map-apply-tile").disabled = false;
      syncTerrainToViews();
    } else if (!isMove && state.mapTool === "fill") {
      floodFillTiles(x, y);
    } else if (!isMove && state.mapTool === "eyedropper" && tile) {
      setBrushInspectorValues(tile);
      state.mapSelectedTile = { x, y };
      $("map-sel-coords").textContent = `${x}, ${y}`;
      $("btn-map-apply-tile").disabled = false;
      syncTerrainToViews();
      showToast(`Muestra copiada del tile (${x}, ${y}).`, "info", 1800);
    } else if (!isMove && state.mapTool === "select" && tile) {
      state.mapSelectedTile = { x, y };
      setBrushInspectorValues(tile);
      $("map-sel-coords").textContent = `${x}, ${y}`;
      $("btn-map-apply-tile").disabled = false;
      syncTerrainToViews();
    }
  }

  function handleTerrainCanvasPointer(ev, isMove = false) {
    const chunk = state.mapChunkData;
    if (!chunk || !chunk.editable) return;
    const canvas = $("map-terrain-canvas");
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const px = (ev.clientX - rect.left) * scaleX;
    const py = (ev.clientY - rect.top) * scaleY;
    const x = Math.floor(px / state.mapTerrainZoom);
    const y = Math.floor(py / state.mapTerrainZoom);
    applyTileActionAt(x, y, isMove);
  }

  async function saveMapChunkTerrain() {
    if (!state.mapChunkData) return;
    if (state.mapDirtyTiles.size === 0) {
      showToast("No hay tiles modificados en este chunk.", "warning");
      return;
    }

    const btn = $("btn-map-save-chunk");
    btn.disabled = true;
    btn.textContent = "Guardando…";
    try {
      const updates = [...state.mapDirtyTiles.values()];
      await apiFetch(`/api/maps/chunks/${state.mapChunkId}`, {
        method: "PUT",
        body: JSON.stringify({ updates }),
      });
      await openMapChunk(state.mapChunkId);
      await refreshStatus();
      showToast(`Terreno de Chunk #${state.mapChunkId} guardado (${updates.length} tiles).`, "success");
    } catch (err) {
      showToast(`Error al guardar terreno: ${err.message}`, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Guardar Terreno";
    }
  }

  // --- Sub-tab B: BTX0 Textures & Pixel Art Canvas Editor ---
  async function loadBtxArchive(texId) {
    try {
      const data = await apiFetch(`/api/maps/textures/${texId}`);
      state.btxTexId = Number(texId);
      state.btxData = data;
      $("tex-btx-id").value = String(texId);
      $("tex-list-title").textContent = `Texturas en a/0/1/4[${texId}]`;

      const pals = Array.isArray(data.palettes) ? data.palettes : [];
      const palSel = $("tex-pal-select");
      palSel.innerHTML = `<option value="">Paleta automática</option>` + pals
        .map((p) => `<option value="${p.index}">#${p.index} — ${escapeHtml(p.name)}</option>`)
        .join("");

      renderBtxThumbGrid();
    } catch (err) {
      showToast(`Error al cargar BTX0 #${texId}: ${err.message}`, "error");
    }
  }

  function renderBtxThumbGrid() {
    const data = state.btxData;
    const grid = $("tex-thumb-grid");
    if (!data || !Array.isArray(data.textures)) {
      grid.innerHTML = "";
      $("tex-list-count").textContent = "0";
      return;
    }

    const q = $("tex-search").value.trim().toLowerCase();
    const palOverride = $("tex-pal-select").value;
    const filtered = data.textures.filter((t) => {
      if (!q) return true;
      return String(t.index).includes(q) || (t.name || "").toLowerCase().includes(q) || (t.fmt_name || "").toLowerCase().includes(q);
    });

    $("tex-list-count").textContent = String(filtered.length);
    const palParam = palOverride !== "" ? `&pal_index=${encodeURIComponent(palOverride)}` : "";

    grid.innerHTML = filtered
      .map((t) => {
        const activeCls = t.index === state.selectedTexIndex ? "active" : "";
        const src = `/api/maps/textures/${state.btxTexId}/${t.index}.png?scale=2${palParam}&_t=${state.texCacheBust}`;
        const roTag = t.editable ? "" : " · Lectura";
        return `
          <button type="button" class="tex-thumb-card ${activeCls}" data-tex-index="${t.index}">
            <div class="tex-thumb-stage checker-bg">
              <img src="${src}" class="pixelated" alt="${escapeHtml(t.name)}" loading="lazy" decoding="async" />
            </div>
            <div class="tex-thumb-name" title="${escapeHtml(t.name)}">${escapeHtml(t.name)}</div>
            <div class="tex-thumb-meta">#${t.index} · ${t.width}×${t.height} · ${escapeHtml(t.fmt_name)}${roTag}</div>
          </button>
        `;
      })
      .join("") || `<div class="muted-text" style="padding:12px;">Sin texturas coincidentes.</div>`;
  }

  function renderTexPixelCanvas() {
    const canvas = $("tex-pixel-canvas");
    const off = state.texOffscreenCanvas;
    if (!off || !state.texWidth || !state.texHeight) return;

    const w = state.texWidth;
    const h = state.texHeight;
    const z = state.texZoom;
    canvas.width = w * z;
    canvas.height = h * z;

    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(off, 0, 0, w, h, 0, 0, w * z, h * z);

    if (state.texShowGrid && z >= 4) {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= w; x++) {
        ctx.moveTo(x * z + 0.5, 0);
        ctx.lineTo(x * z + 0.5, h * z);
      }
      for (let y = 0; y <= h; y++) {
        ctx.moveTo(0, y * z + 0.5);
        ctx.lineTo(w * z, y * z + 0.5);
      }
      ctx.stroke();
    }
  }

  function refreshTexSwatches() {
    const container = $("tex-palette-swatches");
    const ctx = state.texOffscreenCtx;
    if (!ctx) return;

    const imgData = ctx.getImageData(0, 0, state.texWidth, state.texHeight).data;
    const seen = new Set();
    const colors = [];

    for (let i = 0; i < imgData.length; i += 4) {
      if (imgData[i + 3] < 128) continue;
      const hex = rgbToHex(imgData[i], imgData[i + 1], imgData[i + 2]);
      if (!seen.has(hex)) {
        seen.add(hex);
        colors.push(hex);
        if (colors.length >= 24) break;
      }
    }

    // Also append bound BTX0 palette colors if available
    const texMeta = (state.btxData?.textures || []).find((t) => t.index === state.selectedTexIndex);
    const palOverride = $("tex-pal-select").value;
    const palIdx = palOverride !== "" ? Number(palOverride) : texMeta?.auto_pal_index;
    const palObj = (state.btxData?.palettes || []).find((p) => p.index === palIdx);
    if (palObj && Array.isArray(palObj.hex_colors)) {
      for (const h of palObj.hex_colors) {
        const up = String(h).toUpperCase();
        if (!seen.has(up) && colors.length < 32) {
          seen.add(up);
          colors.push(up);
        }
      }
    }

    container.innerHTML = colors
      .map(
        (hex) =>
          `<button type="button" class="tex-swatch-btn ${hex === state.texColor.toUpperCase() ? "active" : ""}" style="background:${hex}" data-color="${hex}" title="${hex}"></button>`
      )
      .join("");
  }

  function openTexturePixelEditor(texIndex) {
    const texMeta = (state.btxData?.textures || []).find((t) => t.index === Number(texIndex));
    if (!texMeta) return;
    if (!texMeta.editable) {
      showToast(`La textura "${texMeta.name}" usa formato ${texMeta.fmt_name} (solo lectura).`, "warning");
      return;
    }

    state.selectedTexIndex = Number(texIndex);
    renderBtxThumbGrid();

    $("tex-editor-empty").classList.add("hidden");
    $("tex-pixel-editor").classList.remove("hidden");
    $("tex-editor-title").textContent = `${texMeta.name} (#${texMeta.index})`;
    $("tex-editor-meta").textContent = `${texMeta.width}×${texMeta.height} px · Formato ${texMeta.fmt_name} · Paleta #${texMeta.auto_pal_index ?? "N/A"}`;

    const palOverride = $("tex-pal-select").value;
    const palParam = palOverride !== "" ? `&pal_index=${encodeURIComponent(palOverride)}` : "";
    const url = `/api/maps/textures/${state.btxTexId}/${texMeta.index}.png?scale=1${palParam}&_t=${state.texCacheBust}`;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      state.texWidth = texMeta.width;
      state.texHeight = texMeta.height;
      const off = document.createElement("canvas");
      off.width = texMeta.width;
      off.height = texMeta.height;
      const octx = off.getContext("2d", { willReadFrequently: true });
      octx.clearRect(0, 0, off.width, off.height);
      octx.drawImage(img, 0, 0, texMeta.width, texMeta.height);
      state.texOffscreenCanvas = off;
      state.texOffscreenCtx = octx;

      // Auto-pick sensible zoom based on texture size
      const autoZoom = texMeta.width <= 16 ? 12 : texMeta.width <= 32 ? 8 : 4;
      state.texZoom = autoZoom;
      $("tex-pixel-zoom").value = String(autoZoom);

      renderTexPixelCanvas();
      refreshTexSwatches();
    };
    img.src = url;
  }

  function paintTexturePixel(x, y, rgba) {
    const ctx = state.texOffscreenCtx;
    if (!ctx) return;
    const imgData = ctx.createImageData(1, 1);
    imgData.data[0] = rgba[0];
    imgData.data[1] = rgba[1];
    imgData.data[2] = rgba[2];
    imgData.data[3] = rgba[3];
    ctx.putImageData(imgData, x, y);
  }

  function floodFillTexture(startX, startY, targetRgba) {
    const ctx = state.texOffscreenCtx;
    if (!ctx) return;
    const w = state.texWidth;
    const h = state.texHeight;
    const data = ctx.getImageData(0, 0, w, h);
    const px = data.data;
    const sIdx = (startY * w + startX) * 4;
    const sr = px[sIdx];
    const sg = px[sIdx + 1];
    const sb = px[sIdx + 2];
    const sa = px[sIdx + 3];

    if (sr === targetRgba[0] && sg === targetRgba[1] && sb === targetRgba[2] && sa === targetRgba[3]) {
      return;
    }

    const queue = [[startX, startY]];
    const visited = new Uint8Array(w * h);
    visited[startY * w + startX] = 1;

    while (queue.length > 0) {
      const [cx, cy] = queue.shift();
      const i = (cy * w + cx) * 4;
      if (px[i] !== sr || px[i + 1] !== sg || px[i + 2] !== sb || px[i + 3] !== sa) continue;

      px[i] = targetRgba[0];
      px[i + 1] = targetRgba[1];
      px[i + 2] = targetRgba[2];
      px[i + 3] = targetRgba[3];

      const dirs = [
        [cx + 1, cy],
        [cx - 1, cy],
        [cx, cy + 1],
        [cx, cy - 1],
      ];
      for (const [nx, ny] of dirs) {
        if (nx >= 0 && ny >= 0 && nx < w && ny < h) {
          const pIdx = ny * w + nx;
          if (!visited[pIdx]) {
            visited[pIdx] = 1;
            queue.push([nx, ny]);
          }
        }
      }
    }

    ctx.putImageData(data, 0, 0);
    renderTexPixelCanvas();
    refreshTexSwatches();
  }

  function handleTexCanvasPointer(ev, isMove = false) {
    if (!state.texOffscreenCtx) return;
    const canvas = $("tex-pixel-canvas");
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const px = (ev.clientX - rect.left) * scaleX;
    const py = (ev.clientY - rect.top) * scaleY;
    const x = Math.floor(px / state.texZoom);
    const y = Math.floor(py / state.texZoom);
    if (x < 0 || y < 0 || x >= state.texWidth || y >= state.texHeight) return;

    $("tex-pixel-coords").textContent = `x: ${x}, y: ${y}`;
    if (isMove && !state.texIsDrawing) return;

    if (state.texTool === "brush") {
      const [r, g, b] = hexToRgb(state.texColor);
      paintTexturePixel(x, y, [r, g, b, 255]);
      renderTexPixelCanvas();
    } else if (state.texTool === "eraser") {
      paintTexturePixel(x, y, [0, 0, 0, 0]);
      renderTexPixelCanvas();
    } else if (!isMove && state.texTool === "eyedropper") {
      const d = state.texOffscreenCtx.getImageData(x, y, 1, 1).data;
      if (d[3] < 128) {
        showToast("Píxel transparente.", "info", 1400);
        return;
      }
      const hex = rgbToHex(d[0], d[1], d[2]);
      state.texColor = hex;
      $("tex-color-picker").value = hex;
      $("tex-color-hex").textContent = hex;
      refreshTexSwatches();
    } else if (!isMove && state.texTool === "fill") {
      const [r, g, b] = hexToRgb(state.texColor);
      floodFillTexture(x, y, [r, g, b, 255]);
    }
  }

  async function applyTexturePixelsToRom() {
    if (!state.texOffscreenCanvas || state.selectedTexIndex === null) return;
    const btn = $("btn-tex-apply");
    btn.disabled = true;
    btn.textContent = "Aplicando…";

    try {
      const dataUrl = state.texOffscreenCanvas.toDataURL("image/png");
      const pngBase64 = dataUrl.replace(/^data:image\/[^;]+;base64,/, "");
      const palOverride = $("tex-pal-select").value;
      const payload = {
        png_base64: pngBase64,
        pal_index: palOverride !== "" ? Number(palOverride) : null,
        update_palette: true,
      };

      await apiFetch(`/api/maps/textures/${state.btxTexId}/${state.selectedTexIndex}/replace`, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      state.texCacheBust = Date.now();
      if (map3dViewer) {
        map3dViewer.invalidateTextures();
      }
      await loadBtxArchive(state.btxTexId);
      openTexturePixelEditor(state.selectedTexIndex);
      if (state.mapChunkId !== null && Number(state.mapMeshTexId) === Number(state.btxTexId)) {
        loadChunkMesh3D(state.mapChunkId, state.mapMeshTexId, false);
      }
      await refreshStatus();
      showToast(`Textura BTX0 #${state.btxTexId}[${state.selectedTexIndex}] aplicada a la ROM.`, "success");
    } catch (err) {
      showToast(`Error al aplicar textura: ${err.message}`, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Aplicar Píxeles a la ROM";
    }
  }

  function exportTextureCanvasPng() {
    if (!state.texOffscreenCanvas) return;
    const a = document.createElement("a");
    a.href = state.texOffscreenCanvas.toDataURL("image/png");
    a.download = `btx_${state.btxTexId}_tex_${state.selectedTexIndex}.png`;
    a.click();
  }

  function importPngIntoTextureCanvas(file) {
    if (!file || !state.texOffscreenCtx) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const ctx = state.texOffscreenCtx;
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, state.texWidth, state.texHeight);
        ctx.drawImage(img, 0, 0, state.texWidth, state.texHeight);
        renderTexPixelCanvas();
        refreshTexSwatches();
        showToast("PNG cargado en el lienzo. Pulsa \"Aplicar Píxeles a la ROM\" para guardar.", "info", 3200);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  }

  // =========================================================================
  // Initialization & Event Wiring
  // =========================================================================
  async function reloadAllData() {
    for (const k of Object.keys(state.listLimits)) {
      state.listLimits[k] = LIST_PAGE_SIZE;
    }
    await loadMetadata();
    await Promise.all([
      loadPokemonList(),
      loadTrainersList(),
      loadTrainerSpritesList(),
      loadMovesList(),
      loadDialogueBanks(state.dialogueSourceFilter),
      loadWorldMap(),
    ]);

    if (state.pokemonList.length) {
      const validPoke = state.pokemonList.some((p) => p.id === state.selectedPokemonId)
        ? state.selectedPokemonId
        : state.pokemonList[0].id;
      const validSpr = state.pokemonList.some((p) => p.id === state.selectedSpriteId)
        ? state.selectedSpriteId
        : state.pokemonList[0].id;
      await selectPokemon(validPoke);
      await selectSpriteSpecies(validSpr);
    }
    if (state.trainersList.length) {
      const validTr = state.trainersList.some((t) => t.id === state.selectedTrainerId)
        ? state.selectedTrainerId
        : state.trainersList[0].id;
      await selectTrainer(validTr);
    }
    if (state.movesList.length) {
      const validMv = state.movesList.some((m) => m.id === state.selectedMoveId)
        ? state.selectedMoveId
        : state.movesList[0].id;
      await selectMove(validMv);
    }
    if (state.dialogueBankLoaded) {
      await openDialogueBank(state.dialogueBankLoaded.narc, state.dialogueBankLoaded.bank_id, state.dialogueOffset);
    }
    await openMapChunk(state.mapChunkId || 0);
  }

  function wireEvents() {
    // Topbar actions & Modals
    $("btn-open-import").addEventListener("click", openImportModal);
    $("btn-close-import").addEventListener("click", closeImportModal);
    $("import-modal").addEventListener("click", (e) => {
      if (e.target === $("import-modal")) closeImportModal();
    });
    $("btn-refresh-roms").addEventListener("click", loadAvailableRoms);
    $("rom-list-container").addEventListener("click", (e) => {
      const btn = e.target.closest(".btn-load-rom");
      if (btn && btn.dataset.path) {
        switchActiveRom(btn.dataset.path);
      }
    });

    const romDrop = $("rom-upload-dropzone");
    const romInput = $("rom-file-input");
    romDrop.addEventListener("click", () => romInput.click());
    romInput.addEventListener("change", () => {
      if (romInput.files && romInput.files[0]) {
        uploadRomFile(romInput.files[0]);
      }
    });
    romDrop.addEventListener("dragover", (e) => {
      e.preventDefault();
      romDrop.classList.add("drag-over");
    });
    romDrop.addEventListener("dragleave", () => romDrop.classList.remove("drag-over"));
    romDrop.addEventListener("drop", (e) => {
      e.preventDefault();
      romDrop.classList.remove("drag-over");
      const file = e.dataTransfer?.files?.[0];
      if (file) uploadRomFile(file);
    });

    $("btn-reset").addEventListener("click", handleResetRom);
    $("btn-open-export").addEventListener("click", openExportModal);
    $("btn-close-export").addEventListener("click", closeExportModal);
    $("btn-cancel-export").addEventListener("click", closeExportModal);
    $("export-modal").addEventListener("click", (e) => {
      if (e.target === $("export-modal")) closeExportModal();
    });
    $("export-form").addEventListener("submit", handleExportSubmit);

    // Nav tabs
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    // Tab 1: Pokémon
    $("poke-search").addEventListener("input", debounce(() => {
      state.listLimits.pokemon = LIST_PAGE_SIZE;
      renderPokemonSidebar();
    }, 80));
    $("poke-show-forms").addEventListener("change", () => {
      state.listLimits.pokemon = LIST_PAGE_SIZE;
      renderPokemonSidebar();
    });
    $("poke-list").addEventListener("click", (e) => {
      const btn = e.target.closest(".list-item");
      if (btn) selectPokemon(Number(btn.dataset.id));
    });
    document.querySelectorAll(".stat-input").forEach((inp) => {
      inp.addEventListener("input", recalcPokemonBst);
    });
    $("poke-height").addEventListener("input", updateHeightWeightHints);
    $("poke-weight").addEventListener("input", updateHeightWeightHints);
    $("btn-add-learnset").addEventListener("click", () => appendLearnsetRow(1, 1));
    $("btn-sort-learnset").addEventListener("click", () => {
      const tbody = $("poke-learnset-body");
      const rows = [...tbody.querySelectorAll("tr")];
      rows.sort(
        (a, b) =>
          (Number(a.querySelector(".ls-level").value) || 0) -
          (Number(b.querySelector(".ls-level").value) || 0)
      );
      rows.forEach((r) => tbody.appendChild(r));
    });
    $("btn-add-evo").addEventListener("click", () => appendEvolutionRow({ method: 4, param: 16, target_species: 1 }));
    $("poke-form").addEventListener("submit", savePokemon);
    $("btn-jump-sprite").addEventListener("click", () => {
      if (!state.currentPokemon) return;
      switchTab("sprites");
      selectSpriteSpecies(state.currentPokemon.id);
    });

    // Tab 2: Sprites
    $("sprite-search").addEventListener("input", debounce(() => {
      state.listLimits.sprites = LIST_PAGE_SIZE;
      renderSpriteSidebar();
    }, 80));
    $("sprite-list").addEventListener("click", (e) => {
      const btn = e.target.closest(".list-item");
      if (btn) selectSpriteSpecies(Number(btn.dataset.id));
    });
    $("spr-mode-normal").addEventListener("click", () => {
      state.spriteShiny = false;
      $("spr-mode-normal").classList.add("active");
      $("spr-mode-shiny").classList.remove("active");
      refreshSpriteImages();
      renderPaletteEditor();
    });
    $("spr-mode-shiny").addEventListener("click", () => {
      state.spriteShiny = true;
      $("spr-mode-shiny").classList.add("active");
      $("spr-mode-normal").classList.remove("active");
      refreshSpriteImages();
      renderPaletteEditor();
    });
    $("spr-gender-male").addEventListener("click", () => {
      state.spriteFemale = false;
      $("spr-gender-male").classList.add("active");
      $("spr-gender-female").classList.remove("active");
      refreshSpriteImages();
    });
    $("spr-gender-female").addEventListener("click", () => {
      if ($("spr-gender-female").disabled) return;
      state.spriteFemale = true;
      $("spr-gender-female").classList.add("active");
      $("spr-gender-male").classList.remove("active");
      refreshSpriteImages();
    });
    $("spr-scale").addEventListener("change", (e) => {
      state.spriteScale = Number(e.target.value) || 2;
      refreshSpriteImages();
    });

    const dropzone = $("spr-dropzone");
    const fileInput = $("spr-file-input");
    dropzone.addEventListener("click", (e) => {
      if (e.target.id === "btn-clear-upload") return;
      fileInput.click();
    });
    fileInput.addEventListener("change", () => {
      if (fileInput.files && fileInput.files[0]) {
        handlePngFileSelected(fileInput.files[0]);
      }
    });
    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("drag-over");
    });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("drag-over"));
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("drag-over");
      const file = e.dataTransfer?.files?.[0];
      if (file) handlePngFileSelected(file);
    });
    $("btn-clear-upload").addEventListener("click", (e) => {
      e.stopPropagation();
      clearUploadedPng();
    });
    $("btn-replace-sprite").addEventListener("click", replaceSpriteFromUpload);
    $("btn-apply-palette").addEventListener("click", applySpritePalette);

    // Tab 3: Entrenadores & Trainer Sprites
    $("trainer-search").addEventListener("input", debounce(() => {
      state.listLimits.trainers = LIST_PAGE_SIZE;
      renderTrainersSidebar();
    }, 80));
    $("trainer-list").addEventListener("click", (e) => {
      const btn = e.target.closest(".list-item");
      if (btn) selectTrainer(Number(btn.dataset.id));
    });
    $("btn-add-party-mon").addEventListener("click", () => {
      appendPartyCard({ species_id: 1, level: 5, iv: 0, form: 0, held_item: 0, moves: [0, 0, 0, 0] });
    });
    $("trainer-form").addEventListener("submit", saveTrainer);

    $("tr-spr-search").addEventListener("input", debounce(renderTrainerSpriteSlotOptions, 80));
    $("tr-spr-slot").addEventListener("change", (e) => {
      selectTrainerSprite(Number(e.target.value));
    });
    $("btn-tr-spr-sync").addEventListener("click", () => {
      if (!state.currentTrainer || !state.trainerSpritesList.length) return;
      const clsId = Number($("tr-class").value || state.currentTrainer.class_id || 0);
      const target = Math.max(0, Math.min(clsId, state.trainerSpritesList.length - 1));
      selectTrainerSprite(target);
    });

    const trDrop = $("tr-spr-dropzone");
    const trInput = $("tr-spr-file-input");
    trDrop.addEventListener("click", (e) => {
      if (e.target.id === "btn-tr-spr-clear-upload") return;
      trInput.click();
    });
    trInput.addEventListener("change", () => {
      if (trInput.files && trInput.files[0]) handleTrainerPngSelected(trInput.files[0]);
    });
    trDrop.addEventListener("dragover", (e) => {
      e.preventDefault();
      trDrop.classList.add("drag-over");
    });
    trDrop.addEventListener("dragleave", () => trDrop.classList.remove("drag-over"));
    trDrop.addEventListener("drop", (e) => {
      e.preventDefault();
      trDrop.classList.remove("drag-over");
      const file = e.dataTransfer?.files?.[0];
      if (file) handleTrainerPngSelected(file);
    });
    $("btn-tr-spr-clear-upload").addEventListener("click", (e) => {
      e.stopPropagation();
      clearTrainerUploadedPng();
    });
    $("btn-tr-spr-replace").addEventListener("click", replaceTrainerSpriteFromUpload);
    $("btn-tr-spr-apply-palette").addEventListener("click", applyTrainerSpritePalette);

    // Tab 4: Movimientos
    $("move-search").addEventListener("input", debounce(() => {
      state.listLimits.moves = LIST_PAGE_SIZE;
      renderMovesSidebar();
    }, 80));
    $("move-list").addEventListener("click", (e) => {
      const btn = e.target.closest(".list-item");
      if (btn) selectMove(Number(btn.dataset.id));
    });
    $("move-form").addEventListener("submit", saveMove);

    // Tab 5: Diálogos
    document.querySelectorAll("[data-dlg-src]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        document.querySelectorAll("[data-dlg-src]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.listLimits.dialogues = LIST_PAGE_SIZE;
        await loadDialogueBanks(btn.dataset.dlgSrc);
      });
    });
    $("dlg-bank-filter").addEventListener("input", debounce(() => {
      state.listLimits.dialogues = LIST_PAGE_SIZE;
      renderDialogueBanksSidebar();
    }, 80));
    $("dlg-bank-list").addEventListener("click", (e) => {
      const btn = e.target.closest(".list-item");
      if (btn) openDialogueBank(btn.dataset.narc, Number(btn.dataset.bankId), 0);
    });
    $("btn-dlg-prev").addEventListener("click", () => {
      if (!state.dialogueBankLoaded) return;
      const nextOff = Math.max(0, state.dialogueOffset - DLG_PAGE_LIMIT);
      openDialogueBank(state.dialogueBankLoaded.narc, state.dialogueBankLoaded.bank_id, nextOff);
    });
    $("btn-dlg-next").addEventListener("click", () => {
      if (!state.dialogueBankLoaded) return;
      const nextOff = state.dialogueOffset + DLG_PAGE_LIMIT;
      if (nextOff < state.dialogueBankLoaded.total) {
        openDialogueBank(state.dialogueBankLoaded.narc, state.dialogueBankLoaded.bank_id, nextOff);
      }
    });
    $("btn-save-dialogues").addEventListener("click", saveDialogueChanges);
    $("dlg-global-search-form").addEventListener("submit", runGlobalDialogueSearch);
    $("btn-dlg-clear-search").addEventListener("click", () => {
      $("dlg-search-results").classList.add("hidden");
      $("btn-dlg-clear-search").classList.add("hidden");
    });
    $("dlg-search-results").addEventListener("click", (e) => {
      const hit = e.target.closest(".dlg-search-hit");
      if (!hit) return;
      const entryId = Number(hit.dataset.entryId);
      const pageOffset = Math.floor(entryId / DLG_PAGE_LIMIT) * DLG_PAGE_LIMIT;
      openDialogueBank(hit.dataset.narc, Number(hit.dataset.bankId), pageOffset, entryId);
    });

    // Tab 6: Mapa del Mundo (Canvas interactivo con Pan + Zoom)
    const wmCanvas = $("wm-canvas");
    const wmWrap = $("wm-canvas-wrap");
    const tooltip = $("wm-tooltip");
    worldMapViewer = new WorldMapViewer(wmCanvas, wmWrap);

    let wmDragging = false;
    let wmDragMoved = false;
    let wmLastX = 0;
    let wmLastY = 0;
    let wmHoverKey = "";

    wmCanvas.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      wmDragging = true;
      wmDragMoved = false;
      wmLastX = e.clientX;
      wmLastY = e.clientY;
      wmCanvas.classList.add("dragging");
    });

    window.addEventListener("mousemove", (e) => {
      if (!wmDragging) return;
      const dx = e.clientX - wmLastX;
      const dy = e.clientY - wmLastY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        wmDragMoved = true;
      }
      wmLastX = e.clientX;
      wmLastY = e.clientY;
      tooltip.classList.add("hidden");
      worldMapViewer.panByPixels(dx, dy);
    });

    window.addEventListener("mouseup", () => {
      if (wmDragging) {
        wmDragging = false;
        wmCanvas.classList.remove("dragging");
      }
    });

    wmCanvas.addEventListener("mousemove", (e) => {
      if (wmDragging || !state.worldMapData) return;
      const cell = worldMapViewer.cellAtClientPos(e.clientX, e.clientY);
      const nextKey = cell ? `${cell.x},${cell.y}` : "";
      if (nextKey !== wmHoverKey) {
        wmHoverKey = nextKey;
        worldMapViewer.hoveredCell = cell;
        worldMapViewer.requestRender();
      }
      if (!cell || cell.chunk_id === null || cell.chunk_id === undefined) {
        tooltip.classList.add("hidden");
        return;
      }
      if (tooltip.dataset.cellKey !== nextKey) {
        tooltip.dataset.cellKey = nextKey;
        tooltip.innerHTML = `
          <div class="wm-tooltip-title">${escapeHtml(cell.location_name || `Chunk #${cell.chunk_id}`)}</div>
          <div class="wm-tooltip-meta">
            <span>Categoría:</span><span>${escapeHtml(cell.category || "Zona")}</span>
            <span>Chunk:</span><strong class="mono">#${cell.chunk_id}</strong>
            <span>Coordenadas:</span><span class="mono">(${cell.x}, ${cell.y})</span>
            <span>Textura BTX0:</span><span class="mono">#${cell.texture_id ?? 0}</span>
          </div>
          <div class="wm-tooltip-hint">Clic para seleccionar · Doble clic para abrir en Editor 3D</div>
        `;
      }
      tooltip.classList.remove("hidden");
      const tx = Math.min(window.innerWidth - 280, e.clientX + 14);
      const ty = Math.min(window.innerHeight - 160, e.clientY + 14);
      tooltip.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
    });

    wmCanvas.addEventListener("mouseleave", () => {
      tooltip.classList.add("hidden");
      if (wmHoverKey !== "") {
        wmHoverKey = "";
        worldMapViewer.hoveredCell = null;
        worldMapViewer.requestRender();
      }
    });

    wmCanvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.0014);
      worldMapViewer.zoomAt(factor, e.clientX, e.clientY);
    }, { passive: false });

    wmCanvas.addEventListener("click", (e) => {
      if (wmDragMoved) return;
      const cell = worldMapViewer.cellAtClientPos(e.clientX, e.clientY);
      if (cell && cell.chunk_id !== null && cell.chunk_id !== undefined) {
        selectWorldMapCell(cell);
      } else {
        selectWorldMapCell(null);
      }
    });

    wmCanvas.addEventListener("dblclick", (e) => {
      const cell = worldMapViewer.cellAtClientPos(e.clientX, e.clientY);
      if (cell && cell.chunk_id !== null && cell.chunk_id !== undefined) {
        tooltip.classList.add("hidden");
        jumpToMapEditor(cell.chunk_id, cell.texture_id);
      }
    });

    $("btn-wm-zoom-in").addEventListener("click", () => worldMapViewer.zoomAt(1.3));
    $("btn-wm-zoom-out").addEventListener("click", () => worldMapViewer.zoomAt(1 / 1.3));
    $("btn-wm-fit").addEventListener("click", () => worldMapViewer.fitToViewport(true));
    $("btn-wm-open-selected").addEventListener("click", () => {
      const cell = state.wmSelectedCell;
      if (cell && cell.chunk_id !== null && cell.chunk_id !== undefined) {
        jumpToMapEditor(cell.chunk_id, cell.texture_id);
      }
    });

    $("wm-zone-search").addEventListener("input", debounce(() => {
      state.listLimits.zones = LIST_PAGE_SIZE;
      renderWorldZonesList();
    }, 80));
    $("wm-zone-filters").addEventListener("click", (e) => {
      const pill = e.target.closest(".filter-pill");
      if (!pill) return;
      document.querySelectorAll("#wm-zone-filters .filter-pill").forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      state.worldZoneFilter = pill.dataset.filter || "all";
      state.listLimits.zones = LIST_PAGE_SIZE;
      renderWorldZonesList();
    });

    $("wm-zone-list").addEventListener("click", (e) => {
      const btn = e.target.closest(".list-item");
      if (!btn || !state.worldMapData) return;
      const hid = Number(btn.dataset.headerId);
      const z = (state.worldMapData.zones || []).find((item) => item.header_id === hid);
      if (!z) return;
      if (z.matrix_id !== 0) {
        inspectMatrix(z.matrix_id, z.location_name);
      } else if (z.in_world_map) {
        const lbl = (state.worldMapData.region_labels || []).find((r) => r.header_id === hid);
        const repCell = (state.worldMapData.cells || []).find(
          (c) => c.header_id === hid && c.chunk_id !== null && c.chunk_id !== undefined
        );
        if (repCell) selectWorldMapCell(repCell);
        if (lbl) {
          worldMapViewer.focusRegion(lbl.min_x, lbl.max_x, lbl.min_y, lbl.max_y, repCell);
        } else if (repCell) {
          worldMapViewer.focusRegion(repCell.x, repCell.x, repCell.y, repCell.y, repCell);
        } else if (z.chunk_id !== null && z.chunk_id !== undefined) {
          jumpToMapEditor(z.chunk_id, z.texture_id);
        }
      } else if (z.chunk_id !== null && z.chunk_id !== undefined) {
        jumpToMapEditor(z.chunk_id, z.texture_id);
      } else {
        showToast(`La zona "${z.location_name}" no tiene chunks asignados.`, "warning");
      }
    });

    $("wm-zone-list").addEventListener("dblclick", (e) => {
      const btn = e.target.closest(".list-item");
      if (!btn || !state.worldMapData) return;
      const hid = Number(btn.dataset.headerId);
      const z = (state.worldMapData.zones || []).find((item) => item.header_id === hid);
      if (z && z.chunk_id !== null && z.chunk_id !== undefined) {
        jumpToMapEditor(z.chunk_id, z.texture_id);
      }
    });

    $("btn-wm-close-matrix").addEventListener("click", () => {
      $("wm-matrix-inspector").classList.add("hidden");
    });
    $("wm-matrix-grid").addEventListener("click", (e) => {
      const cell = e.target.closest(".wm-matrix-cell[data-chunk-id]");
      if (!cell) return;
      const cid = Number(cell.dataset.chunkId);
      const tid = cell.dataset.texId !== "" ? Number(cell.dataset.texId) : null;
      jumpToMapEditor(cid, tid);
    });

    // Tab 7: Editor de Mapas (WebGL 3D + 2D Fallback)
    const canvas3d = $("map-3d-canvas");
    const viewportWrap = $("map-viewport-wrap");
    map3dViewer = new Map3DViewer(canvas3d, viewportWrap);

    $("btn-map-load-chunk").addEventListener("click", () => {
      openMapChunk(Number($("map-chunk-id-input").value) || 0);
    });
    $("map-chunk-id-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        openMapChunk(Number($("map-chunk-id-input").value) || 0);
      }
    });
    $("btn-map-prev-chunk").addEventListener("click", () => {
      openMapChunk(Math.max(0, state.mapChunkId - 1));
    });
    $("btn-map-next-chunk").addEventListener("click", () => {
      const maxC = Number($("map-chunk-id-input").max) || 648;
      openMapChunk(Math.min(maxC, state.mapChunkId + 1));
    });
    $("btn-map-apply-tex").addEventListener("click", () => {
      const tid = Number($("map-tex-id-input").value);
      if (!Number.isNaN(tid)) {
        loadChunkMesh3D(state.mapChunkId, tid, false);
      }
    });
    $("map-tex-id-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const tid = Number($("map-tex-id-input").value);
        if (!Number.isNaN(tid)) loadChunkMesh3D(state.mapChunkId, tid, false);
      }
    });
    $("btn-map-open-tex").addEventListener("click", () => {
      switchMapSubtab("textures");
      const tid = state.mapMeshTexId ?? state.mapChunkData?.default_texture_id ?? 0;
      loadBtxArchive(tid);
    });

    document.querySelectorAll("#map-view-modes .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchMapViewMode(btn.dataset.view || "3d"));
    });

    document.querySelectorAll("#map-subtabs .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchMapSubtab(btn.dataset.subtab));
    });

    // Floating Layer Bar & Camera Controls
    $("map-layer-mesh").addEventListener("change", (e) => {
      state.mapLayerMesh = e.target.checked;
      if (map3dViewer) {
        map3dViewer.showMesh = state.mapLayerMesh;
        map3dViewer.requestRender();
      }
    });
    $("map-layer-terrain").addEventListener("change", (e) => {
      state.mapLayerTerrain = e.target.checked;
      if (map3dViewer) {
        map3dViewer.showTerrain = state.mapLayerTerrain;
        map3dViewer.requestRender();
      }
      if (state.mapViewMode === "2d") renderMapTerrainCanvas();
    });
    $("map-terrain-opacity").addEventListener("input", (e) => {
      const pct = Number(e.target.value) || 0;
      $("map-terrain-opacity-val").textContent = `${pct}%`;
      state.mapTerrainOpacity = pct / 100;
      if (map3dViewer) {
        map3dViewer.terrainOpacity = state.mapTerrainOpacity;
        map3dViewer.requestRender();
      }
      if (state.mapViewMode === "2d") renderMapTerrainCanvas();
    });
    $("map-terrain-grid").addEventListener("change", (e) => {
      if (map3dViewer) {
        map3dViewer.showGrid = e.target.checked;
        map3dViewer.requestRender();
      }
      if (state.mapViewMode === "2d") renderMapTerrainCanvas();
    });
    $("map-terrain-bld").addEventListener("change", (e) => {
      if (map3dViewer) {
        map3dViewer.showBuildings = e.target.checked;
        map3dViewer.requestRender();
      }
      if (state.mapViewMode === "2d") renderMapTerrainCanvas();
    });
    $("btn-map-pointer-mode").addEventListener("click", () => {
      state.mapPointerMode = state.mapPointerMode === "paint" ? "camera" : "paint";
      updateMapPointerModeUi();
    });
    $("btn-map-reset-cam").addEventListener("click", () => {
      if (map3dViewer && map3dViewer.supported) {
        map3dViewer.resetCamera(state.mapViewMode);
      }
    });

    // 3D Viewport Pointer & Raycasting
    let camDragMode = null;
    let camLastX = 0;
    let camLastY = 0;

    canvas3d.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas3d.addEventListener("mousedown", (e) => {
      const wantsCamera =
        e.button === 2 ||
        e.button === 1 ||
        e.altKey ||
        (e.button === 0 && state.mapPointerMode === "camera");

      if (wantsCamera) {
        camDragMode = (e.shiftKey || state.mapViewMode === "top25d") ? "pan" : "orbit";
        camLastX = e.clientX;
        camLastY = e.clientY;
        canvas3d.classList.add("orbiting");
        return;
      }

      if (e.button === 0) {
        state.mapIsDrawing = true;
        const hit = map3dViewer.raycastTile(e.clientX, e.clientY);
        if (hit) applyTileActionAt(hit.x, hit.y, false);
      }
    });

    window.addEventListener("mousemove", (e) => {
      if (!camDragMode) return;
      const dx = e.clientX - camLastX;
      const dy = e.clientY - camLastY;
      camLastX = e.clientX;
      camLastY = e.clientY;
      if (camDragMode === "pan") {
        map3dViewer.pan(dx, dy);
      } else {
        map3dViewer.orbit(-dx * 0.0075, dy * 0.0065);
      }
    });

    window.addEventListener("mouseup", () => {
      if (camDragMode) {
        camDragMode = null;
        canvas3d.classList.remove("orbiting");
      }
      state.mapIsDrawing = false;
      state.texIsDrawing = false;
    });

    canvas3d.addEventListener("mousemove", (e) => {
      if (camDragMode || !state.mapChunkData) return;
      const hit = map3dViewer.raycastTile(e.clientX, e.clientY);
      map3dViewer.setHoverTile(hit);
      if (hit) {
        applyTileActionAt(hit.x, hit.y, true);
      }
    });

    canvas3d.addEventListener("mouseleave", () => {
      if (map3dViewer) map3dViewer.setHoverTile(null);
    });

    canvas3d.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (map3dViewer) map3dViewer.zoom(e.deltaY);
    }, { passive: false });

    // 2D Terrain Fallback Events
    $("map-terrain-zoom").addEventListener("change", (e) => {
      state.mapTerrainZoom = Number(e.target.value) || 16;
      renderMapTerrainCanvas();
    });

    document.querySelectorAll("#map-tool-group .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#map-tool-group .seg-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.mapTool = btn.dataset.tool || "brush";
      });
    });

    $("map-presets-grid").addEventListener("click", (e) => {
      const btn = e.target.closest(".preset-btn");
      if (!btn) return;
      const preset = TERRAIN_PRESETS[btn.dataset.preset];
      if (!preset) return;
      document.querySelectorAll("#map-presets-grid .preset-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.mapPreset = btn.dataset.preset;
      setBrushInspectorValues(preset);
    });

    const terrainCanvas = $("map-terrain-canvas");
    terrainCanvas.addEventListener("mousedown", (e) => {
      state.mapIsDrawing = true;
      handleTerrainCanvasPointer(e, false);
    });
    terrainCanvas.addEventListener("mousemove", (e) => handleTerrainCanvasPointer(e, true));

    $("btn-map-apply-tile").addEventListener("click", () => {
      if (!state.mapSelectedTile) return;
      applyBrushToTile(state.mapSelectedTile.x, state.mapSelectedTile.y);
      syncTerrainToViews();
    });
    $("btn-map-revert-chunk").addEventListener("click", () => openMapChunk(state.mapChunkId));
    $("btn-map-save-chunk").addEventListener("click", saveMapChunkTerrain);

    // BTX0 Texture Pixel Editor Events
    $("btn-load-btx").addEventListener("click", () => {
      loadBtxArchive(Number($("tex-btx-id").value) || 0);
    });
    $("tex-btx-id").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        loadBtxArchive(Number($("tex-btx-id").value) || 0);
      }
    });
    $("btn-tex-prev").addEventListener("click", () => {
      loadBtxArchive(Math.max(0, state.btxTexId - 1));
    });
    $("btn-tex-next").addEventListener("click", () => {
      const maxT = Number($("tex-btx-id").max) || 281;
      loadBtxArchive(Math.min(maxT, state.btxTexId + 1));
    });
    $("tex-search").addEventListener("input", debounce(renderBtxThumbGrid, 80));
    $("tex-pal-select").addEventListener("change", () => {
      renderBtxThumbGrid();
      if (state.selectedTexIndex !== null) openTexturePixelEditor(state.selectedTexIndex);
    });

    $("tex-thumb-grid").addEventListener("click", (e) => {
      const card = e.target.closest(".tex-thumb-card");
      if (card) openTexturePixelEditor(Number(card.dataset.texIndex));
    });

    $("tex-pixel-zoom").addEventListener("change", (e) => {
      state.texZoom = Number(e.target.value) || 8;
      renderTexPixelCanvas();
    });
    $("tex-pixel-grid").addEventListener("change", (e) => {
      state.texShowGrid = e.target.checked;
      renderTexPixelCanvas();
    });
    document.querySelectorAll("#tex-tool-group .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#tex-tool-group .seg-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.texTool = btn.dataset.texTool || "brush";
      });
    });
    $("tex-color-picker").addEventListener("input", (e) => {
      state.texColor = e.target.value.toUpperCase();
      $("tex-color-hex").textContent = state.texColor;
    });
    $("tex-palette-swatches").addEventListener("click", (e) => {
      const sw = e.target.closest(".tex-swatch-btn");
      if (!sw) return;
      state.texColor = sw.dataset.color.toUpperCase();
      $("tex-color-picker").value = state.texColor;
      $("tex-color-hex").textContent = state.texColor;
      refreshTexSwatches();
    });

    const texCanvas = $("tex-pixel-canvas");
    texCanvas.addEventListener("mousedown", (e) => {
      state.texIsDrawing = true;
      handleTexCanvasPointer(e, false);
    });
    texCanvas.addEventListener("mousemove", (e) => handleTexCanvasPointer(e, true));

    $("btn-tex-export-png").addEventListener("click", exportTextureCanvasPng);
    $("btn-tex-import-png").addEventListener("click", () => $("tex-file-input").click());
    $("tex-file-input").addEventListener("change", () => {
      const f = $("tex-file-input").files?.[0];
      if (f) importPngIntoTextureCanvas(f);
      $("tex-file-input").value = "";
    });
    $("btn-tex-reset-canvas").addEventListener("click", () => {
      if (state.selectedTexIndex !== null) openTexturePixelEditor(state.selectedTexIndex);
    });
    $("btn-tex-apply").addEventListener("click", applyTexturePixelsToRom);
  }

  async function init() {
    document.querySelectorAll("img").forEach((img) => {
      img.loading = "lazy";
      img.decoding = "async";
    });
    wireEvents();
    await refreshStatus();
    try {
      await reloadAllData();
      showToast("PokéForge Gen 5 listo.", "info", 2200);
    } catch (err) {
      showToast(`Error inicializando datos de la ROM: ${err.message}`, "error", 6000);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
