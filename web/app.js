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

  const DLG_PAGE_LIMIT = 200;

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

    movesList: [],
    selectedMoveId: null,
    currentMove: null,

    dialogueBanks: [],
    dialogueSourceFilter: "all",
    dialogueBankLoaded: null,
    dialogueOffset: 0,
    dialogueDirtyMap: new Map(),
    dialogueHighlightIndex: null,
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
      toast.style.transition = "opacity 0.2s ease";
      setTimeout(() => toast.remove(), 220);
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
    if (el.dataset.optKey !== html.slice(0, 64) + html.length) {
      el.innerHTML = html;
      el.dataset.optKey = html.slice(0, 64) + html.length;
    }
    if (value !== undefined && value !== null) {
      el.value = String(value);
    }
  }

  // =========================================================================
  // Status & Global Actions (Header, Reset, Export)
  // =========================================================================
  async function refreshStatus() {
    try {
      const st = await apiFetch("/api/status");
      state.status = st;

      $("rom-code").textContent = st.game_code || "IRAS";
      $("rom-title-label").textContent = st.game_title || "POKEMON BLANCA";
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
        ? `¿Seguro que quieres descartar ${dirty} cambio(s) en memoria y recargar desde la ROM original?`
        : "¿Recargar los datos en memoria desde la ROM original?"
    );
    if (!ok) return;

    try {
      $("btn-reset").disabled = true;
      await apiFetch("/api/reset", { method: "POST", body: "{}" });
      showToast("Cambios descartados. Datos restaurados desde la ROM original.", "success");
      await reloadAllData();
    } catch (err) {
      showToast(`Error al descartar cambios: ${err.message}`, "error");
    } finally {
      await refreshStatus();
    }
  }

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
        .map((c) => `<li><code>${escapeHtml(typeof c === "string" ? c : JSON.stringify(c))}</code></li>`)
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
      const outPath = res.path || res.output_path || res.rom_path || filename;
      const crcInfo = res.crc16 !== undefined
        ? `CRC-16 cabecera: 0x${Number(res.crc16).toString(16).toUpperCase().padStart(4, "0")}`
        : res.header_crc16 !== undefined
        ? `CRC-16 cabecera: ${res.header_crc16}`
        : (res.crc_valid === false ? "Advertencia CRC" : "CRC-16 verificado correctamente");
      const sizeMb = res.size_bytes
        ? ` (${(res.size_bytes / (1024 * 1024)).toFixed(2)} MB)`
        : res.size
        ? ` (${(res.size / (1024 * 1024)).toFixed(2)} MB)`
        : "";

      resultEl.innerHTML = `
        <div><strong>¡ROM exportada con éxito!</strong>${escapeHtml(sizeMb)}</div>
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
    state.optionsHtml = {
      types: buildOptionsHtml(m.types),
      abilities: buildOptionsHtml(m.abilities, true),
      items: buildOptionsHtml(m.items, true),
      moves: buildOptionsHtml(m.moves, true),
      species: buildOptionsHtml(m.species, true),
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
      categories: normalizeIdNameList(raw.categories, DEFAULT_MOVE_CATEGORIES),
      targets: normalizeIdNameList(raw.targets, DEFAULT_MOVE_TARGETS),
      stats: normalizeIdNameList(raw.stats, DEFAULT_MOVE_STATS),
      flags: Array.isArray(raw.flags) && raw.flags.length ? raw.flags : DEFAULT_MOVE_FLAGS,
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

    // Ensure species metadata exists even if /api/metadata didn't include species
    if (!state.metadata.species.length && state.pokemonList.length) {
      state.metadata.species = state.pokemonList.map((p) => ({ id: p.id, name: p.name }));
      rebuildOptionCaches();
    }
  }

  function renderPokemonSidebar() {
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

    const html = filtered
      .map((p) => {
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
      })
      .join("");

    $("poke-list").innerHTML = html || `<div class="muted-text" style="padding:12px;">Sin resultados.</div>`;
  }

  function updateStatBar(statKey, value) {
    const num = Math.max(0, Math.min(255, Number(value) || 0));
    const pct = Math.min(100, Math.round((num / 200) * 100));
    const fill = $(`bar-${statKey}`);
    if (!fill) return;
    fill.style.width = `${pct}%`;
    if (num < 50) fill.style.backgroundColor = "#ef4444";
    else if (num < 80) fill.style.backgroundColor = "#f59e0b";
    else if (num < 110) fill.style.backgroundColor = "#22c55e";
    else fill.style.backgroundColor = "#38bdf8";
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
      <td><button type="button" class="btn-icon btn-delete-row" title="Eliminar movimiento">✕</button></td>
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
      <button type="button" class="btn-icon btn-delete-row" title="Eliminar ranura">✕</button>
    `;

    const methodSel = row.querySelector(".evo-method");
    methodSel.innerHTML = state.optionsHtml.evolution_methods;
    methodSel.value = String(evo.method ?? 0);

    const targetSel = row.querySelector(".evo-target");
    targetSel.innerHTML = `<option value="0">— Ninguna —</option>${state.optionsHtml.species}`;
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
    renderPokemonSidebar();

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

      // Stats & EVs
      const evDetail = p.ev_yield_detail || {};
      for (const k of ["hp", "atk", "def_", "spa", "spd", "spe"]) {
        $(`stat-${k}`).value = p[k] ?? 0;
        $(`ev-${k}`).value = evDetail[k] ?? 0;
      }
      recalcPokemonBst();

      // Dropdowns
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

      // Learnset
      const lsBody = $("poke-learnset-body");
      lsBody.innerHTML = "";
      (p.learnset || []).forEach((entry) => appendLearnsetRow(entry.level, entry.move_id));

      // Evolutions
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

      // Update sidebar summary cache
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
  function renderSpriteSidebar() {
    const q = $("sprite-search").value.trim().toLowerCase();
    const filtered = state.pokemonList.filter((p) => {
      if (!q) return true;
      return String(p.id).includes(q) || (p.name || "").toLowerCase().includes(q);
    });

    const html = filtered
      .map((p) => {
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
      })
      .join("");

    $("sprite-list").innerHTML = html || `<div class="muted-text" style="padding:12px;">Sin resultados.</div>`;
  }

  function renderPaletteEditor() {
    const info = state.spriteInfo;
    if (!info) return;
    const colors = state.spriteShiny ? info.palette_shiny : info.palette_normal;
    $("spr-pal-mode-badge").textContent = state.spriteShiny ? "Shiny (+19)" : "Normal (+18)";

    const grid = $("spr-palette-grid");
    grid.innerHTML = (colors || [])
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
              <span class="pal-hex" id="pal-hex-${idx}">${cleanHex}</span>
            </div>
          </div>
        `;
      })
      .join("");

    grid.querySelectorAll(".pal-color-input").forEach((inp) => {
      inp.addEventListener("input", () => {
        const idx = inp.dataset.palIdx;
        const lbl = $(`pal-hex-${idx}`);
        if (lbl) lbl.textContent = inp.value.toUpperCase();
      });
    });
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
    renderSpriteSidebar();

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

      const resizeNote = res.resized_from ? ` (redimensionado desde ${res.resized_from[0]}×${res.resized_from[1]})` : "";
      showToast(`Sprite ${view} reemplazado (${res.width}×${res.height})${resizeNote}.`, "success");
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
      for (let i = 1; i < 16; i++) {
        const inp = document.querySelector(`.pal-color-input[data-pal-idx="${i}"]`);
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
  // TAB 3: ENTRENADORES
  // =========================================================================
  async function loadTrainersList() {
    const res = await apiFetch("/api/trainers");
    state.trainersList = unwrapList(res, ["trainers", "items", "data"]);
    $("count-trainers").textContent = String(state.trainersList.length);
    renderTrainersSidebar();
  }

  function renderTrainersSidebar() {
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

    const html = filtered
      .map((t) => {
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
      })
      .join("");

    $("trainer-list").innerHTML = html || `<div class="muted-text" style="padding:12px;">Sin resultados.</div>`;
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
          <img class="party-mini-sprite checker-bg pixelated" src="/api/sprites/${spId}/image.png?view=front&shiny=0&scale=1&female=0&_t=${state.spriteCacheBust}" alt="" />
          <span class="party-slot-label">Ranura #${idx + 1}</span>
        </div>
        <button type="button" class="btn btn-xs btn-ghost btn-delete-row">Eliminar</button>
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
    renderTrainersSidebar();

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

  // =========================================================================
  // TAB 4: MOVIMIENTOS
  // =========================================================================
  async function loadMovesList() {
    const res = await apiFetch("/api/moves");
    state.movesList = unwrapList(res, ["moves", "items", "data"]);
    $("count-moves").textContent = String(state.movesList.length);
    renderMovesSidebar();
  }

  function renderMovesSidebar() {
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

    const html = filtered
      .map((m) => {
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
      })
      .join("");

    $("move-list").innerHTML = html || `<div class="muted-text" style="padding:12px;">Sin resultados.</div>`;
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
    renderMovesSidebar();

    try {
      const mv = await apiFetch(`/api/moves/${moveId}`);
      state.currentMove = mv;

      // Sync move metadata if returned inline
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

  function renderDialogueBanksSidebar() {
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

    const html = filtered
      .map((b) => {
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
      })
      .join("");

    $("dlg-bank-list").innerHTML = html || `<div class="muted-text" style="padding:12px;">Sin bancos coincidentes.</div>`;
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

      renderDialogueBanksSidebar();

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
            <div class="dlg-search-hit-text">${escapeHtml(String(h.text || "").replace(/\n/g, " ↵ "))}</div>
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
  // Initialization & Event Wiring
  // =========================================================================
  async function reloadAllData() {
    await loadMetadata();
    await Promise.all([
      loadPokemonList(),
      loadTrainersList(),
      loadMovesList(),
      loadDialogueBanks(state.dialogueSourceFilter),
    ]);

    if (state.pokemonList.length) {
      await selectPokemon(state.selectedPokemonId || state.pokemonList[0].id);
      await selectSpriteSpecies(state.selectedSpriteId || state.pokemonList[0].id);
    }
    if (state.trainersList.length) {
      await selectTrainer(state.selectedTrainerId !== null ? state.selectedTrainerId : state.trainersList[0].id);
    }
    if (state.movesList.length) {
      await selectMove(state.selectedMoveId || state.movesList[0].id);
    }
    if (state.dialogueBankLoaded) {
      await openDialogueBank(state.dialogueBankLoaded.narc, state.dialogueBankLoaded.bank_id, state.dialogueOffset);
    }
  }

  function wireEvents() {
    // Topbar actions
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
    $("poke-search").addEventListener("input", debounce(renderPokemonSidebar, 80));
    $("poke-show-forms").addEventListener("change", renderPokemonSidebar);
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
    $("sprite-search").addEventListener("input", debounce(renderSpriteSidebar, 80));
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

    // Dropzone PNG upload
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

    // Tab 3: Entrenadores
    $("trainer-search").addEventListener("input", debounce(renderTrainersSidebar, 80));
    $("trainer-list").addEventListener("click", (e) => {
      const btn = e.target.closest(".list-item");
      if (btn) selectTrainer(Number(btn.dataset.id));
    });
    $("btn-add-party-mon").addEventListener("click", () => {
      appendPartyCard({ species_id: 1, level: 5, iv: 0, form: 0, held_item: 0, moves: [0, 0, 0, 0] });
    });
    $("trainer-form").addEventListener("submit", saveTrainer);

    // Tab 4: Movimientos
    $("move-search").addEventListener("input", debounce(renderMovesSidebar, 80));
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
        await loadDialogueBanks(btn.dataset.dlgSrc);
      });
    });
    $("dlg-bank-filter").addEventListener("input", debounce(renderDialogueBanksSidebar, 80));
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
  }

  async function init() {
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
