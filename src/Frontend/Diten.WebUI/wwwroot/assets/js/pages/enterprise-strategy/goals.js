(function (window, document) {
  "use strict";

  const tableBody = document.querySelector("#goals-table tbody");
  const createBtn = document.getElementById("goal-create");
  const saveBtn = document.getElementById("goal-save");
  const addMetricBtn = document.getElementById("goal-add-metric");
  const metricHost = document.getElementById("goal-metrics-editor");
  const errorEl = document.getElementById("goal-form-error");
  const modalEl = document.getElementById("goalEditorModal");
  const modal = modalEl ? new bootstrap.Modal(modalEl) : null;
  const governanceModalEl = document.getElementById("goalGovernanceModal");
  const governanceModal = governanceModalEl ? new bootstrap.Modal(governanceModalEl) : null;
  const modalTitle = document.getElementById("goal-modal-title");
  const headerRow = document.getElementById("goals-header-row");
  const moreFiltersPanel = document.getElementById("goal-more-filters");
  const moreFiltersToggle = document.querySelector('[data-bs-target="#goal-more-filters"]');
  const filters = {
    search: document.getElementById("goal-search"),
    category: document.getElementById("goal-filter-category"),
    owner: document.getElementById("goal-filter-owner"),
    status: document.getElementById("goal-filter-status"),
    priority: document.getElementById("goal-filter-priority"),
    scopeMode: document.getElementById("goal-filter-scope-mode"),
    company: document.getElementById("goal-filter-company"),
    yearRange: document.getElementById("goal-filter-year-range"),
    scope: document.getElementById("goal-filter-scope"),
    apply: document.getElementById("goal-apply-filters"),
    reset: document.getElementById("goal-reset-filters")
  };
  const bulkActionsToggle = document.getElementById("goal-bulk-actions-toggle");
  const bulkClearSelectionBtn = document.getElementById("goal-bulk-clear-selection");
  const bulkArchiveBtn = document.getElementById("goal-bulk-archive");
  const densityDefaultBtn = document.getElementById("goal-density-default");
  const densityCompactBtn = document.getElementById("goal-density-compact");
  const budgetFillColumnBtn = document.getElementById("goal-budget-fill-column");
  const budgetInterpolateBtn = document.getElementById("goal-budget-interpolate");
  const budgetCopyDownBtn = document.getElementById("goal-budget-copy-down");
  const budgetClearColumnBtn = document.getElementById("goal-budget-clear-column");
  const budgetHelperColumn = document.getElementById("goal-budget-helper-column");
  const importFileInput = document.getElementById("goal-import-file");
  const importWorkbookInput = document.getElementById("goal-import-workbook-file");
  const importPageActionBtn = document.getElementById("goal-data-import-page");
  const importWorkbookActionBtn = document.getElementById("goal-data-import-workbook");
  const exportCsvBtn = document.getElementById("goal-export-csv");
  const exportXlsxBtn = document.getElementById("goal-export-xlsx");
  const exportWorkbookBtn = document.getElementById("goal-export-workbook");
  let currentVersion = 0;
  let isEditMode = false;
  let isDirty = false;
  let hasSubmitAttempt = false;
  let allowModalClose = false;
  let previousStartYearRaw = "";
  let previousEndYearRaw = "";
  let previousStrategyPeriodIdRaw = "";
  let cachedItems = [];
  let filteredItems = [];
  let filterSummaryHost = null;
  let pager = null;
  const selectedGoalIds = new Set();
  let applicableCompaniesPickerActiveIndex = -1;

  let creationModeCode = "Blank";
  let sourceTemplateId = "";
  let sourceBlueprintPackId = "";
  let sourceTemplateVersion = null;
  let selectedSourceMeta = null;
  let suppressAutoFilterEvents = false;
  let metricCatalogByName = new Map();
  let activeStrategyPeriods = [];
  let strategyPeriodsById = new Map();
  let selectedStrategyPeriodContext = null;
  let initialStrategyPeriodId = "";
  const goalBudgetTbody = document.getElementById("goal-budget-year-rows");
  const goalSourcePickerModalEl = document.getElementById("goalSourcePickerModal");
  const goalSourcePickerModal = goalSourcePickerModalEl && window.bootstrap?.Modal ? new window.bootstrap.Modal(goalSourcePickerModalEl) : null;
  const fieldIds = [
    "goal-id", "goal-name", "goal-category", "goal-owner", "goal-status", "goal-priority", "goal-statement",
    "goal-strategy-period", "goal-planning-start-year", "goal-planning-end-year", "goal-entity-scope", "goal-change-log-ref",
    "goal-scope-mode", "goal-primary-company", "goal-applies-to-all-companies", "goal-applicable-companies", "goal-related-entity-scope-summary", "goal-decision-reference", "goal-evidence-reference",
    "goal-template-save-name", "goal-budget-year-table", "goal-metrics-editor"
  ];
  const sectionByField = {
    "goal-id": "goal-sec-identity",
    "goal-name": "goal-sec-identity",
    "goal-category": "goal-sec-identity",
    "goal-owner": "goal-sec-identity",
    "goal-status": "goal-sec-identity",
    "goal-priority": "goal-sec-identity",
    "goal-statement": "goal-sec-identity",
    "goal-strategy-period": "goal-sec-planning",
    "goal-planning-start-year": "goal-sec-planning",
    "goal-planning-end-year": "goal-sec-planning",
    "goal-entity-scope": "goal-sec-planning",
    "goal-change-log-ref": "goal-sec-governance",
    "goal-scope-mode": "goal-sec-company",
    "goal-primary-company": "goal-sec-company",
    "goal-applies-to-all-companies": "goal-sec-company",
    "goal-applicable-companies": "goal-sec-company",
    "goal-related-entity-scope-summary": "goal-sec-company",
    "goal-decision-reference": "goal-sec-governance",
    "goal-evidence-reference": "goal-sec-governance",
    "goal-template-save-name": "goal-sec-template-options",
    "goal-budget-year-table": "goal-sec-budget",
    "goal-metrics-editor": "goal-sec-metrics"
  };

  const yearRegex = /^\d{4}$/;
  const workbook = window.enterpriseWorkbookOptions || {};
  const uniq = (values) => [...new Set((values || []).filter(Boolean).map((v) => String(v).trim()))];
  const nonEmpty = (values, fallback) => (Array.isArray(values) && values.length ? values : fallback);
  const notify = (m, k = "success") => window.enterpriseStrategyUi?.notify?.(m, k);
  const debounce = (fn, wait = 250) => {
    let timerId = null;
    return (...args) => {
      if (timerId) clearTimeout(timerId);
      timerId = setTimeout(() => fn(...args), wait);
    };
  };
  const resolveUserId = (value) => workbook.userId?.(value) || String(value || "").trim();
  const resolveUserName = (value) => workbook.userDisplayName?.(value) || String(value || "").trim();
  const userOptions = () => workbook.userOptions?.() || [];
  const fallbackColumns = [
    { key: "id", label: "Goal ID" }, { key: "name", label: "Goal" }, { key: "category", label: "Category" },
    { key: "owner", label: "Owner" }, { key: "status", label: "Status" }, { key: "priority", label: "Priority" },
    { key: "scopeMode", label: "Applicability Mode" }, { key: "primaryCompanyId", label: "Primary Company" }, { key: "applicableCompanyIds", label: "Applicable Companies" },
    { key: "startYear", label: "Start Year" }, { key: "endYear", label: "End Year" }, { key: "metricCount", label: "Metric Count" },
    { key: "version", label: "Version" }, { key: "actions", label: "Actions" }
  ];
  let tableControls = null;
  try {
    tableControls = window.enterpriseTableControls?.create({
      pageKey: "goals",
      storageKey: "goalsTableLayout",
      columnsButtonId: "goal-columns-btn",
      columns: [
        { key: "id", label: "Goal ID", defaultVisible: false },
        { key: "name", label: "Goal", defaultVisible: true },
        { key: "category", label: "Category", defaultVisible: true },
        { key: "owner", label: "Owner", defaultVisible: true },
        { key: "status", label: "Status", defaultVisible: true },
        { key: "priority", label: "Priority", defaultVisible: true },
        { key: "scopeMode", label: "Applicability Mode", defaultVisible: false },
        { key: "primaryCompanyId", label: "Primary Company", defaultVisible: false },
        { key: "applicableCompanyIds", label: "Applicable Companies", defaultVisible: false },
        { key: "startYear", label: "Start Year", defaultVisible: true },
        { key: "endYear", label: "End Year", defaultVisible: true },
        { key: "metricCount", label: "Metric Count", defaultVisible: false },
        { key: "entityScope", label: "Entity Scope", defaultVisible: false },
        { key: "changeLogRef", label: "Change Log Ref", defaultVisible: false },
        { key: "version", label: "Version", defaultVisible: false },
        { key: "actions", label: "Actions", defaultVisible: true }
      ],
      onChange: () => renderFiltered()
    }) || null;
  } catch (err) {
    console.error("goals table controls init failed", err);
  }
  filterSummaryHost = document.getElementById("goal-active-filters");
  pager = window.enterpriseTablePageUtils?.createPager?.({
    pageKey: "goalsTable",
    tableEl: document.getElementById("goals-table"),
    tableControls,
    defaultPageSize: 25,
    onChange: () => renderFiltered(false)
  });
  const parseYear = (v) => {
    const s = String(v ?? "").trim();
    if (!s) return null;
    if (/^\d{4}$/.test(s)) {
      const n = Number(s);
      return Number.isInteger(n) ? n : null;
    }
    const dmy = s.match(/^(\d{2})[./-](\d{2})[./-](\d{4})$/);
    if (dmy) {
      const day = Number(dmy[1]);
      const month = Number(dmy[2]);
      const year = Number(dmy[3]);
      const dt = new Date(year, month - 1, day);
      if (dt.getFullYear() === year && dt.getMonth() === month - 1 && dt.getDate() === day) return year;
      return null;
    }
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) {
      const year = Number(iso[1]);
      const month = Number(iso[2]);
      const day = Number(iso[3]);
      const dt = new Date(year, month - 1, day);
      if (dt.getFullYear() === year && dt.getMonth() === month - 1 && dt.getDate() === day) return year;
      return null;
    }
    return null;
  };
  const parseDecimal = (value) => {
    const text = String(value ?? "").trim();
    if (!text) return null;
    const num = Number(text);
    return Number.isFinite(num) ? num : null;
  };
  const escapeHtml = (value) => String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
  const parseYearRange = (value) => {
    const text = String(value || "").trim();
    if (!text) return null;
    const parts = text.split(/\s*[-–:]\s*/).map((x) => x.trim()).filter(Boolean);
    if (parts.length === 1) {
      const year = parseYear(parts[0]);
      return year ? { from: year, to: year } : null;
    }
    if (parts.length === 2) {
      const from = parseYear(parts[0]);
      const to = parseYear(parts[1]);
      if (!from || !to || to < from) return null;
      return { from, to };
    }
    return null;
  };
  const getPlanningYears = () => {
    const start = planningYearFromInput("goal-planning-start-year");
    const end = planningYearFromInput("goal-planning-end-year");
    if (!start || !end || end < start) return [];
    const years = [];
    for (let y = start; y <= end; y++) years.push(y);
    return years;
  };
  const filterLabels = {
    search: "Search",
    category: "Category",
    owner: "Owner",
    status: "Status",
    priority: "Priority",
    scopeMode: "Applicability Mode",
    company: "Company",
    yearRange: "Year Range",
    scope: "Entity Scope"
  };

  function syncFilterUi() {
    const scopeMode = String(filters.scopeMode?.value || "").trim();
    const companyEnabled = scopeMode === "AppliesToSelectedCompanies" || scopeMode === "MultiCompany" || scopeMode === "SingleCompany";
    if (filters.company) {
      filters.company.disabled = !companyEnabled;
      if (!companyEnabled) filters.company.value = "";
    }
  }

  function syncMoreFiltersPanel() {
    const hasAdvancedFilter = [filters.scopeMode, filters.company, filters.yearRange, filters.scope]
      .some((el) => String(el?.value || "").trim() !== "");
    if (!moreFiltersPanel || !moreFiltersToggle) return;
    moreFiltersPanel.classList.toggle("show", hasAdvancedFilter);
    moreFiltersToggle.setAttribute("aria-expanded", hasAdvancedFilter ? "true" : "false");
  }

  function applyFiltersAuto() {
    if (suppressAutoFilterEvents) return;
    renderFiltered(true);
  }

  function updateBulkActionsState() {
    if (bulkActionsToggle) bulkActionsToggle.disabled = selectedGoalIds.size === 0;
  }

  function getSelectedItems() {
    return cachedItems.filter((x) => selectedGoalIds.has(String(x.id || "")));
  }

  function clearSelection({ rerender = true } = {}) {
    selectedGoalIds.clear();
    updateBulkActionsState();
    if (rerender) renderFiltered(false);
  }

  function renderActiveFilterChips(filterState) {
    if (!filterSummaryHost) return;
    const active = Object.entries(filterState || {}).filter(([, value]) => String(value ?? "").trim() !== "");
    if (!active.length) {
      filterSummaryHost.innerHTML = "";
      return;
    }
    filterSummaryHost.innerHTML =
      `<div class="d-flex flex-wrap align-items-center gap-2">` +
      active.map(([key, value]) => (
        `<span class="goal-filter-chip">` +
        `<span>${filterLabels[key] || key}: ${String(value)}</span>` +
        `<button type="button" class="goal-filter-chip-remove" data-key="${key}" aria-label="Remove ${key} filter">×</button>` +
        `</span>`
      )).join("") +
      `<button type="button" class="btn btn-link btn-sm p-0 text-decoration-none" id="goal-clear-all-filters">Clear all</button>` +
      `</div>`;
    filterSummaryHost.querySelectorAll(".goal-filter-chip-remove").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = String(btn.dataset.key || "");
        const el = filters[key];
        if (!el) return;
        el.value = "";
        if (window.jQuery && window.jQuery(el).hasClass("select2-hidden-accessible")) window.jQuery(el).trigger("change.select2");
        if (key === "scopeMode") syncFilterUi();
        renderFiltered(true);
      });
    });
    filterSummaryHost.querySelector("#goal-clear-all-filters")?.addEventListener("click", () => {
      Object.keys(filters).forEach((key) => {
        const el = filters[key];
        if (!el || key === "apply" || key === "reset") return;
        el.value = "";
        if (window.jQuery && window.jQuery(el).hasClass("select2-hidden-accessible")) window.jQuery(el).trigger("change.select2");
      });
      syncFilterUi();
      renderFiltered(true);
    });
  }

  function setTableDensity(mode) {
    const table = document.getElementById("goals-table");
    if (!table) return;
    table.classList.toggle("table-sm", mode === "compact");
  }

  function initFilterSelect2() {
    // Keep owner filter as native select to avoid duplicate label/search UI.
  }

  function renderBudgetYearRows(existing) {
    if (!goalBudgetTbody) return;
    const years = getPlanningYears();
    const map = new Map((existing || []).map((x) => [Number(x.year), x]));
    goalBudgetTbody.innerHTML = "";
    years.forEach((year) => {
      const row = map.get(year) || {};
      const tr = document.createElement("tr");
      tr.innerHTML =
        `<td><input class="form-control form-control-sm budget-year" value="${year}" readonly /></td>` +
        `<td><input type="number" class="form-control form-control-sm budget-rev text-end" step="any" value="${row.revenueTarget ?? ""}" /></td>` +
        `<td><input type="number" class="form-control form-control-sm budget-ebitda text-end" step="any" value="${row.ebitdaTarget ?? ""}" /></td>` +
        `<td><input type="number" class="form-control form-control-sm budget-capex text-end" step="any" value="${row.capexEnvelope ?? ""}" /></td>` +
        `<td><input type="number" class="form-control form-control-sm budget-opex text-end" step="any" value="${row.opexEnvelope ?? ""}" /></td>` +
        `<td><input type="number" class="form-control form-control-sm budget-savings text-end" step="any" value="${row.savingsTarget ?? ""}" /></td>` +
        `<td><input type="number" class="form-control form-control-sm budget-funding text-end" step="any" value="${row.fundingPoolEnvelope ?? row.fundingPool ?? ""}" /></td>` +
        `<td><input class="form-control form-control-sm budget-commentary" maxlength="300" value="${String(row.commentary || "").replace(/"/g, "&quot;")}" /></td>`;
      tr.querySelectorAll("input").forEach((input) => {
        input.addEventListener("input", markDirty);
        input.addEventListener("change", markDirty);
      });
      goalBudgetTbody.appendChild(tr);
    });
  }

  function budgetSelectorForKey(key) {
    const selectorByKey = {
      revenue: ".budget-rev",
      revenueTarget: ".budget-rev",
      ebitda: ".budget-ebitda",
      ebitdaTarget: ".budget-ebitda",
      capex: ".budget-capex",
      capexEnvelope: ".budget-capex",
      opex: ".budget-opex",
      opexEnvelope: ".budget-opex",
      savings: ".budget-savings",
      savingsTarget: ".budget-savings",
      funding: ".budget-funding",
      fundingPoolEnvelope: ".budget-funding"
    };
    return selectorByKey[String(key || "").trim()] || "";
  }

  function promptDecimalValue(message) {
    const raw = window.prompt(message);
    if (raw == null) return null;
    const parsed = parseDecimal(raw);
    if (parsed === null && String(raw).trim() !== "") {
      notify("Enter a valid numeric value.", "warning");
      return undefined;
    }
    return parsed;
  }

  function fillBudgetColumn(key, value) {
    const selector = budgetSelectorForKey(key);
    if (!selector) {
      notify("Choose a valid budget column key.", "warning");
      return;
    }
    goalBudgetTbody?.querySelectorAll(selector).forEach((input) => {
      input.value = value ?? "";
    });
    markDirty();
  }

  function copyBudgetColumnDown(key) {
    const selector = budgetSelectorForKey(key);
    if (!selector) return;
    const rows = Array.from(goalBudgetTbody?.querySelectorAll("tr") || []);
    if (rows.length < 2) return;
    rows.slice(1).forEach((tr) => {
      const prev = tr.previousElementSibling;
      if (!prev) return;
      tr.querySelector(selector).value = prev.querySelector(selector)?.value || "";
    });
    markDirty();
  }

  function interpolateBudgetColumn(key) {
    const selector = budgetSelectorForKey(key);
    if (!selector) return;
    const rows = Array.from(goalBudgetTbody?.querySelectorAll("tr") || []);
    if (rows.length < 2) return;
    const startValue = promptDecimalValue("Start value:");
    if (startValue === null || startValue === undefined) return;
    const endValue = promptDecimalValue("End value:");
    if (endValue === null || endValue === undefined) return;
    const steps = rows.length - 1;
    rows.forEach((tr, idx) => {
      const value = steps === 0 ? startValue : startValue + ((endValue - startValue) * idx / steps);
      tr.querySelector(selector).value = Number.isFinite(value) ? value.toFixed(2).replace(/\.00$/, "") : "";
    });
    markDirty();
  }

  function clearBudgetColumn(key) {
    const selector = budgetSelectorForKey(key);
    if (!selector) return;
    goalBudgetTbody?.querySelectorAll(selector).forEach((input) => {
      input.value = "";
    });
    markDirty();
  }

  function collectYearlyBudgetsFromDom() {
    return Array.from(goalBudgetTbody?.querySelectorAll("tr") || []).map((tr) => ({
      year: Number(tr.querySelector(".budget-year")?.value || 0),
      revenueTarget: parseDecimal(tr.querySelector(".budget-rev")?.value),
      ebitdaTarget: parseDecimal(tr.querySelector(".budget-ebitda")?.value),
      capexEnvelope: parseDecimal(tr.querySelector(".budget-capex")?.value),
      opexEnvelope: parseDecimal(tr.querySelector(".budget-opex")?.value),
      savingsTarget: parseDecimal(tr.querySelector(".budget-savings")?.value),
      fundingPoolEnvelope: parseDecimal(tr.querySelector(".budget-funding")?.value),
      fundingPool: parseDecimal(tr.querySelector(".budget-funding")?.value),
      commentary: String(tr.querySelector(".budget-commentary")?.value || "").trim() || null
    })).filter((x) => Number.isInteger(x.year) && x.year > 0);
  }

  function syncBudgetYearRowsWithHorizonChange(options = {}) {
    const { skipConfirm = false, skipMarkDirty = false } = options;
    const years = getPlanningYears();
    const existing = collectYearlyBudgetsFromDom();
    if (!skipConfirm) {
      const removedRowsWithData = existing.some((row) => !years.includes(Number(row.year)) && budgetRowHasData(row));
      if (removedRowsWithData) {
        const ok = window.confirm("Changing planning horizon will remove yearly budget values outside the new horizon. Continue?");
        if (!ok) return false;
      }
    }
    renderBudgetYearRows(existing);
    if (!skipMarkDirty) markDirty();
    return true;
  }

  function updateSourceSummary() {
    const host = document.getElementById("goal-source-summary");
    if (!host) return;
    if (creationModeCode === "Blank") {
      host.className = "goal-source-summary-card is-empty";
      host.innerHTML = `<div class="goal-source-summary-name">Blank Goal create</div><div class="goal-source-summary-note">Start from an empty Goal form, or switch to a template or pack to prefill values.</div>`;
      return;
    }
    const id = creationModeCode === "Template" ? sourceTemplateId : sourceBlueprintPackId;
    if (!id) {
      host.className = "goal-source-summary-card is-empty";
      host.innerHTML = `<div class="goal-source-summary-name">No source selected</div><div class="goal-source-summary-note">Browse the catalog to pick a ${creationModeCode === "Template" ? "Goal template" : "Blueprint Pack"} and prefill the form.</div>`;
      return;
    }
    const typeLabel = selectedSourceMeta?.sourceType || (creationModeCode === "Template" ? "Goal Template" : "Blueprint Pack");
    const name = selectedSourceMeta?.name || id;
    const version = selectedSourceMeta?.version ?? (creationModeCode === "Template" ? sourceTemplateVersion : null);
    const note = selectedSourceMeta?.note || "Values prefilled; adjust before save.";
    host.className = "goal-source-summary-card";
    host.innerHTML =
      `<div class="goal-source-summary-meta">` +
      `<span class="badge bg-label-primary">${escapeHtml(typeLabel)}</span>` +
      (version != null ? `<span class="badge bg-label-secondary">Version ${escapeHtml(version)}</span>` : "") +
      `</div>` +
      `<div class="goal-source-summary-name">${escapeHtml(name)}</div>` +
      `<div class="small text-muted">Source ID: <code>${escapeHtml(id)}</code></div>` +
      `<div class="goal-source-summary-note">${escapeHtml(note)}</div>`;
  }
  const getMultiValues = (el) => Array.from(el?.selectedOptions || []).map((x) => String(x.value || "").trim()).filter(Boolean);
  const getApplicableCompaniesElements = () => ({
    select: getEl("goal-applicable-companies"),
    root: getEl("goal-applicable-companies-picker"),
    toggle: getEl("goal-applicable-companies-toggle"),
    display: getEl("goal-applicable-companies-display"),
    panel: getEl("goal-applicable-companies-panel"),
    search: getEl("goal-applicable-companies-search"),
    options: getEl("goal-applicable-companies-options"),
    selectAll: getEl("goal-applicable-companies-select-all"),
    clearAll: getEl("goal-applicable-companies-clear-all")
  });
  const applicableCompaniesPlaceholder = () => {
    const { root } = getApplicableCompaniesElements();
    return String(root?.dataset?.placeholder || "Select applicable companies...").trim();
  };
  const isApplicableCompaniesPanelOpen = () => {
    const { panel } = getApplicableCompaniesElements();
    return Boolean(panel && !panel.classList.contains("d-none"));
  };
  const visibleApplicableOptionButtons = () => {
    const { options } = getApplicableCompaniesElements();
    return Array.from(options?.querySelectorAll(".es-company-multi-select-option") || []);
  };
  const setApplicableCompaniesPanelOpen = (open) => {
    const { root, toggle, panel, search, options } = getApplicableCompaniesElements();
    if (!root || !toggle || !panel) return;
    const allowOpen = open && !toggle.disabled;
    panel.classList.toggle("d-none", !allowOpen);
    toggle.classList.toggle("is-open", allowOpen);
    toggle.setAttribute("aria-expanded", allowOpen ? "true" : "false");
    if (allowOpen) {
      syncApplicableCompaniesPickerFromSelect();
      if (search) {
        search.focus();
        search.select?.();
      } else {
        options?.focus();
      }
      return;
    }
    applicableCompaniesPickerActiveIndex = -1;
  };
  const ensureApplicableOptionInView = (btn) => {
    if (!btn) return;
    const { options } = getApplicableCompaniesElements();
    if (!options) return;
    const top = options.scrollTop;
    const bottom = top + options.clientHeight;
    const itemTop = btn.offsetTop;
    const itemBottom = itemTop + btn.offsetHeight;
    if (itemTop < top) options.scrollTop = itemTop;
    if (itemBottom > bottom) options.scrollTop = itemBottom - options.clientHeight;
  };
  const setApplicableActiveIndex = (nextIndex) => {
    const buttons = visibleApplicableOptionButtons();
    if (!buttons.length) {
      applicableCompaniesPickerActiveIndex = -1;
      return;
    }
    const bounded = Math.max(0, Math.min(nextIndex, buttons.length - 1));
    applicableCompaniesPickerActiveIndex = bounded;
    buttons.forEach((btn, idx) => {
      const isActive = idx === bounded;
      btn.classList.toggle("is-active", isActive);
      if (isActive) ensureApplicableOptionInView(btn);
    });
  };
  const applyApplicableSelections = (values, dispatchChange = true) => {
    const { select } = getApplicableCompaniesElements();
    if (!select) return;
    const selected = new Set((values || []).map((v) => String(v || "").trim()).filter(Boolean));
    let changed = false;
    Array.from(select.options || []).forEach((opt) => {
      const shouldBeSelected = selected.has(String(opt.value || "").trim());
      if (opt.selected !== shouldBeSelected) {
        opt.selected = shouldBeSelected;
        changed = true;
      }
    });
    if (dispatchChange && changed) {
      select.dispatchEvent(new Event("change", { bubbles: true }));
    } else if (!dispatchChange || !changed) {
      syncApplicableCompaniesPickerFromSelect();
    }
  };
  const toggleApplicableCompanyValue = (value) => {
    const { select } = getApplicableCompaniesElements();
    if (!select) return;
    const targetValue = String(value || "").trim();
    if (!targetValue) return;
    const targetOption = Array.from(select.options || []).find((opt) => String(opt.value || "").trim() === targetValue);
    if (!targetOption) return;
    targetOption.selected = !targetOption.selected;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const syncApplicableCompaniesDisplay = () => {
    const { select, display, toggle } = getApplicableCompaniesElements();
    if (!display || !select) return;
    const selectedOptions = Array.from(select.selectedOptions || []);
    const names = selectedOptions.map((opt) => String(opt.textContent || "").trim()).filter(Boolean);
    const count = names.length;
    if (!count) {
      display.textContent = applicableCompaniesPlaceholder();
      if (toggle) toggle.title = "";
      return;
    }
    if (count <= 2) {
      display.textContent = names.join(", ");
    } else {
      const preview = names.slice(0, 2).join(", ");
      display.textContent = `${preview} +${count - 2} more (${count} selected)`;
    }
    if (toggle) toggle.title = names.join(", ");
  };
  const renderApplicableCompaniesOptions = () => {
    const { select, search, options } = getApplicableCompaniesElements();
    if (!select || !options) return;
    const query = String(search?.value || "").trim().toLowerCase();
    const all = Array.from(select.options || []).map((opt) => ({
      value: String(opt.value || "").trim(),
      label: String(opt.textContent || "").trim(),
      selected: Boolean(opt.selected)
    }));
    const filtered = all.filter((row) => {
      if (!row.value || !row.label) return false;
      return !query || row.label.toLowerCase().includes(query);
    });
    options.innerHTML = "";
    if (!filtered.length) {
      const empty = document.createElement("div");
      empty.className = "es-company-multi-select-empty";
      empty.textContent = "No matching companies.";
      options.appendChild(empty);
      applicableCompaniesPickerActiveIndex = -1;
      return;
    }
    filtered.forEach((row, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "es-company-multi-select-option";
      btn.dataset.companyValue = row.value;
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", row.selected ? "true" : "false");
      btn.innerHTML = `<input type="checkbox" class="form-check-input" ${row.selected ? "checked" : ""} tabindex="-1" aria-hidden="true" /><span>${escapeHtml(row.label)}</span>`;
      if (idx === 0) btn.classList.add("is-active");
      options.appendChild(btn);
    });
    setApplicableActiveIndex(0);
  };
  const syncApplicableCompaniesPickerFromSelect = () => {
    const { select, toggle } = getApplicableCompaniesElements();
    if (!select || !toggle) return;
    const isDisabled = Boolean(select.disabled);
    toggle.disabled = isDisabled;
    toggle.classList.toggle("disabled", isDisabled);
    if (isDisabled) setApplicableCompaniesPanelOpen(false);
    syncApplicableCompaniesDisplay();
    if (isApplicableCompaniesPanelOpen()) renderApplicableCompaniesOptions();
  };
  function onApplicableCompaniesPickerKeyDown(event) {
    const { search } = getApplicableCompaniesElements();
    const open = isApplicableCompaniesPanelOpen();
    if (!open && (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      setApplicableCompaniesPanelOpen(true);
      return;
    }
    if (!open) return;
    const buttons = visibleApplicableOptionButtons();
    if (!buttons.length) {
      if (event.key === "Escape") {
        event.preventDefault();
        setApplicableCompaniesPanelOpen(false);
      }
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setApplicableActiveIndex(applicableCompaniesPickerActiveIndex + 1);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setApplicableActiveIndex(applicableCompaniesPickerActiveIndex - 1);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      setApplicableActiveIndex(0);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      setApplicableActiveIndex(buttons.length - 1);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      if (event.target === search && event.key === " ") return;
      event.preventDefault();
      const activeBtn = buttons[applicableCompaniesPickerActiveIndex] || buttons[0];
      const value = String(activeBtn?.dataset?.companyValue || "").trim();
      if (value) toggleApplicableCompanyValue(value);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      setApplicableCompaniesPanelOpen(false);
      const { toggle } = getApplicableCompaniesElements();
      toggle?.focus();
    }
  }
  function initApplicableCompaniesPicker() {
    const { select, root, toggle, panel, search, options, selectAll, clearAll } = getApplicableCompaniesElements();
    if (!select || !root || !toggle || !panel || !options) return;
    if (root.dataset.initialized === "1") {
      syncApplicableCompaniesPickerFromSelect();
      return;
    }
    root.dataset.initialized = "1";
    toggle.addEventListener("click", () => {
      setApplicableCompaniesPanelOpen(!isApplicableCompaniesPanelOpen());
    });
    toggle.addEventListener("keydown", onApplicableCompaniesPickerKeyDown);
    panel.addEventListener("keydown", onApplicableCompaniesPickerKeyDown);
    search?.addEventListener("input", () => {
      renderApplicableCompaniesOptions();
    });
    options.addEventListener("click", (event) => {
      const btn = event.target.closest(".es-company-multi-select-option");
      if (!btn) return;
      const value = String(btn.dataset.companyValue || "").trim();
      if (!value) return;
      toggleApplicableCompanyValue(value);
    });
    options.addEventListener("mousemove", (event) => {
      const btn = event.target.closest(".es-company-multi-select-option");
      if (!btn) return;
      const buttons = visibleApplicableOptionButtons();
      const idx = buttons.indexOf(btn);
      if (idx >= 0) setApplicableActiveIndex(idx);
    });
    selectAll?.addEventListener("click", () => {
      const values = Array.from(select.options || []).map((opt) => String(opt.value || "").trim()).filter(Boolean);
      applyApplicableSelections(values, true);
      search?.focus();
    });
    clearAll?.addEventListener("click", () => {
      applyApplicableSelections([], true);
      search?.focus();
    });
    select.addEventListener("change", () => {
      syncApplicableCompaniesPickerFromSelect();
    });
    document.addEventListener("mousedown", (event) => {
      if (!isApplicableCompaniesPanelOpen()) return;
      const target = event.target;
      if (root.contains(target)) return;
      setApplicableCompaniesPanelOpen(false);
    });
    modalEl?.addEventListener("hide.bs.modal", () => {
      setApplicableCompaniesPanelOpen(false);
    });
    syncApplicableCompaniesPickerFromSelect();
  }
  const isValidAbsoluteUrl = (value) => {
    const text = String(value || "").trim();
    if (!text) return true;
    try {
      const parsed = new URL(text);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  };
  function companyLabelById(id) {
    return String(workbook.companyDisplayName?.(id) || "").trim();
  }
  function resolveCompanyId(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    const options = workbook.companyOptions?.() || [];
    const byValue = options.find((x) => String(x.value || "").toLowerCase() === raw.toLowerCase());
    if (byValue?.value) return String(byValue.value);
    const byLabel = options.find((x) => String(x.label || "").toLowerCase() === raw.toLowerCase());
    if (byLabel?.value) return String(byLabel.value);
    return "";
  }
  function resolveCompanyIdFromElement(el) {
    if (!el) return "";
    const direct = resolveCompanyId(el.value);
    if (direct) return direct;
    const selectedText = String(el.selectedOptions?.[0]?.text || "").trim();
    const mapped = resolveCompanyId(selectedText);
    if (mapped) return mapped;
    return "";
  }
  function resolveCompanyIds(values) {
    return (values || []).map(resolveCompanyId).filter(Boolean);
  }
  function normalizeCompanyScopeForMode(scopeMode, primaryCompanyId, applicableCompanyIds) {
    const mode = String(scopeMode || "").trim();
    const primary = String(primaryCompanyId || "").trim();
    let applicable = resolveCompanyIds(applicableCompanyIds || []);
    if (mode === "Enterprise") {
      return { primaryCompanyId: null, applicableCompanyIds: [] };
    }
    if (mode === "SingleCompany") {
      if (!primary) return { primaryCompanyId: null, applicableCompanyIds: [] };
      return { primaryCompanyId: primary, applicableCompanyIds: [primary] };
    }
    if (mode === "MultiCompany" || mode === "AppliesToSelectedCompanies") {
      return { primaryCompanyId: null, applicableCompanyIds: applicable };
    }
    return { primaryCompanyId: null, applicableCompanyIds: applicable };
  }
  function toStoredScopeMode(scopeModeUi) {
    const mode = String(scopeModeUi || "").trim();
    return mode === "Enterprise" ? "Enterprise" : "MultiCompany";
  }
  function toUiScopeMode(scopeModeStored) {
    const mode = String(scopeModeStored || "").trim();
    return mode === "Enterprise" ? "Enterprise" : "AppliesToSelectedCompanies";
  }
  const toStartDateIso = (year) => (year ? `${year}-01-01` : null);
  const toEndDateIso = (year) => (year ? `${year}-12-31` : null);
  const fromDateToYear = (value) => {
    if (value == null || value === "") return "";
    if (typeof value === "number" && Number.isFinite(value)) {
      const d = new Date(value);
      return Number.isNaN(d.getTime()) ? "" : String(d.getUTCFullYear());
    }
    const s = String(value).trim();
    if (yearRegex.test(s.slice(0, 4))) return s.slice(0, 4);
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? "" : String(d.getUTCFullYear());
  };
  const parseDmyToIso = (value) => {
    const s = String(value || "").trim();
    const m = s.match(/^(\d{2})[./-](\d{2})[./-](\d{4})$/);
    if (!m) return "";
    const day = Number(m[1]);
    const month = Number(m[2]);
    const year = Number(m[3]);
    const dt = new Date(year, month - 1, day);
    if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) return "";
    return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  };
  const formatIsoToDmy = (value) => {
    const iso = normalizeIsoDate(value);
    if (!iso) return "";
    const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return "";
    return `${m[3]}/${m[2]}/${m[1]}`;
  };
  const formatIsoRangeToDmy = (startIso, endIso) => {
    const start = formatIsoToDmy(startIso);
    const end = formatIsoToDmy(endIso);
    if (!start && !end) return "";
    if (start && end) return `${start} - ${end}`;
    return start || end;
  };
  const normalizeIsoDate = (value) => {
    const raw = String(value || "").trim();
    if (!raw) return "";
    const isoPrefix = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    const isoCandidate = isoPrefix ? `${isoPrefix[1]}-${isoPrefix[2]}-${isoPrefix[3]}` : "";
    const iso = parseDmyToIso(raw) || isoCandidate || (/^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : "");
    if (!iso) return "";
    const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return "";
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return "";
    return iso;
  };
  const goalHorizonIsoFromInput = (id) => {
    const el = getEl(id);
    if (!el) return "";
    return normalizeIsoDate(el.value);
  };
  const planningYearFromInput = (id) => parseYear(goalHorizonIsoFromInput(id));
  const setPlanningInputIso = (id, iso, triggerChange = false) => {
    const el = getEl(id);
    if (!el) return;
    el.value = normalizeIsoDate(iso);
    if (triggerChange) el.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const setPlanningInputFromYear = (id, year, isEnd, triggerChange = false) => {
    const y = parseYear(year);
    if (!y) {
      setPlanningInputIso(id, "", triggerChange);
      return;
    }
    const iso = isEnd ? `${y}-12-31` : `${y}-01-01`;
    setPlanningInputIso(id, iso, triggerChange);
  };
  const setPlanningInputFromRaw = (id, raw, isEnd, triggerChange = false) => {
    const text = String(raw || "").trim();
    if (!text) {
      setPlanningInputIso(id, "", triggerChange);
      return;
    }
    const iso = normalizeIsoDate(text);
    if (iso) {
      setPlanningInputIso(id, iso, triggerChange);
      return;
    }
    const year = parseYear(text);
    if (year) {
      setPlanningInputFromYear(id, year, isEnd, triggerChange);
      return;
    }
    setPlanningInputIso(id, "", triggerChange);
  };
  const setPlanningInputBounds = (id, bounds, isEnd) => {
    const el = getEl(id);
    if (!el) return;
    const minIso = bounds?.minIso || "1900-01-01";
    const maxIso = bounds?.maxIso || "2100-12-31";
    if (el._flatpickr) {
      el._flatpickr.set("minDate", minIso);
      el._flatpickr.set("maxDate", maxIso);
      return;
    }
    el.min = minIso;
    el.max = maxIso;
    if (isEnd && el.placeholder === "dd/mm/yyyy") {
      // no-op; keeps intent explicit for end-date input
    }
  };
  const strategyPeriodLabel = (period) => {
    const name = String(period?.name || "").trim();
    const type = String(
      period?.periodType ||
      period?.planningCycleType ||
      period?.scenarioType ||
      period?.type ||
      ""
    ).trim();
    const bounds = strategyPeriodDateBounds(period);
    const startYear = bounds?.minYear ? String(bounds.minYear) : fromDateToYear(period?.startDate);
    const endYear = bounds?.maxYear ? String(bounds.maxYear) : fromDateToYear(period?.endDate);
    const dateRange = bounds ? formatIsoRangeToDmy(bounds.minIso, bounds.maxIso) : "";
    const periodRange = startYear && endYear ? `${startYear}\u2013${endYear}` : "No period";
    const owner = String(
      period?.ownerDisplayName ||
      period?.ownerName ||
      period?.owner ||
      period?.ownerId ||
      ""
    ).trim() || "Unassigned";
    const envelope = startYear && endYear ? `${startYear}\u2013${endYear} Strategy Period` : "Strategy Period";
    const envelopeWithDates = dateRange ? `${envelope} (${dateRange})` : envelope;
    return [envelopeWithDates, name || "Unnamed", type || "N/A", owner].join(" | ");
  };
  const strategyPeriodDateBounds = (period) => {
    const startYear = parseYear(period?.startYear);
    const endYear = parseYear(period?.endYear);
    const minIso =
      normalizeIsoDate(period?.startDate) ||
      normalizeIsoDate(period?.effectiveFrom) ||
      (startYear ? `${startYear}-01-01` : "");
    const maxIso =
      normalizeIsoDate(period?.endDate) ||
      normalizeIsoDate(period?.effectiveTo) ||
      (endYear ? `${endYear}-12-31` : "");
    if (!minIso || !maxIso || maxIso < minIso) return null;
    return {
      minIso,
      maxIso,
      minYear: parseYear(minIso),
      maxYear: parseYear(maxIso)
    };
  };
  const isActiveStatus = (value) => String(value || "").trim().toLowerCase() === "active";
  function getStrategyPeriodScopeQuery() {
    const scopeMode = String(getEl("goal-scope-mode")?.value || "Enterprise").trim();
    const primaryCompanyId = resolveCompanyIdFromElement(getEl("goal-primary-company")) || "";
    const applicableCompanyIds = resolveCompanyIds(getMultiValues(getEl("goal-applicable-companies")));
    const companyId = scopeMode === "Enterprise" ? "" : (primaryCompanyId || applicableCompanyIds[0] || "");
    return { companyId: companyId || undefined };
  }
  function applyGoalStrategyPeriodConstraints({ applyDefaults = false } = {}) {
    const helper = getEl("goal-strategy-period-helper");
    const summary = getEl("goal-allowed-horizon-summary");
    const startEl = getEl("goal-planning-start-year");
    const endEl = getEl("goal-planning-end-year");
    const bounds = strategyPeriodDateBounds(selectedStrategyPeriodContext);
    setPlanningInputBounds("goal-planning-start-year", bounds, false);
    setPlanningInputBounds("goal-planning-end-year", bounds, true);
    if (helper) {
      helper.textContent = bounds
        ? "Start Date and End Date are derived from the selected Strategy Period envelope."
        : "Select an Active Strategy Period to derive Goal Start and End Date.";
    }
    if (summary) {
      summary.textContent = bounds
        ? `Allowed horizon: ${formatIsoToDmy(bounds.minIso)} to ${formatIsoToDmy(bounds.maxIso)}. You may narrow, but not extend.`
        : "Allowed horizon: ---. You may narrow, but not extend.";
    }
    syncGoalHorizonUiState();
    if (!applyDefaults || !bounds) return;
    let changed = false;
    const startIso = goalHorizonIsoFromInput("goal-planning-start-year");
    const endIso = goalHorizonIsoFromInput("goal-planning-end-year");
    if (startEl && startIso !== bounds.minIso) {
      setPlanningInputIso("goal-planning-start-year", bounds.minIso, false);
      changed = true;
    }
    if (endEl && endIso !== bounds.maxIso) {
      setPlanningInputIso("goal-planning-end-year", bounds.maxIso, false);
      changed = true;
    }
    if (changed) {
      previousStartYearRaw = String(startEl?.value || "").trim();
      previousEndYearRaw = String(endEl?.value || "").trim();
      startEl?.dispatchEvent(new Event("change", { bubbles: true }));
      endEl?.dispatchEvent(new Event("change", { bubbles: true }));
    }

    const period = selectedStrategyPeriodContext || {};
    const periodScopeParts = [];
    const periodCompany = String(period.companyName || period.companyCode || period.companyId || "").trim();
    const periodBu = String(period.businessUnitName || period.businessUnitCode || period.businessUnitId || "").trim();
    const periodRegion = String(period.regionName || period.regionCode || period.regionId || "").trim();
    if (periodCompany) periodScopeParts.push(`Company: ${periodCompany}`);
    if (periodBu) periodScopeParts.push(`BU/Function: ${periodBu}`);
    if (periodRegion) periodScopeParts.push(`Region: ${periodRegion}`);
    const derivedScope = periodScopeParts.join(" | ");
    if (derivedScope) {
      const scopeEl = getEl("goal-entity-scope");
      const relatedScopeEl = getEl("goal-related-entity-scope-summary");
      if (scopeEl && !String(scopeEl.value || "").trim()) scopeEl.value = derivedScope;
      if (relatedScopeEl && !String(relatedScopeEl.value || "").trim()) relatedScopeEl.value = derivedScope;
    }
  }
  function syncSelectedGoalStrategyPeriod({ applyDefaults = false } = {}) {
    const selectedId = String(getEl("goal-strategy-period")?.value || "").trim();
    selectedStrategyPeriodContext = strategyPeriodsById.get(selectedId) || activeStrategyPeriods.find((x) => String(x.id || "") === selectedId) || null;
    applyGoalStrategyPeriodConstraints({ applyDefaults });
  }
  async function ensureStrategyPeriodInLookup(selectEl, periodId) {
    const id = String(periodId || "").trim();
    if (!selectEl || !id || strategyPeriodsById.has(id)) return;
    try {
      const period = await window.strategyPlanningApi?.getStrategyPeriod?.(id);
      if (!period) return;
      strategyPeriodsById.set(id, period);
      const option = document.createElement("option");
      option.value = id;
      const activeTag = isActiveStatus(period.status) ? "" : " [Current, inactive]";
      option.textContent = `${strategyPeriodLabel(period)}${activeTag}`;
      selectEl.appendChild(option);
    } catch {
      // If period lookup fails, keep only active catalog options.
    }
  }
  async function refreshGoalStrategyPeriodLookup({ applyDefaults = false, preserveId = "" } = {}) {
    const selectEl = getEl("goal-strategy-period");
    if (!selectEl || !window.strategyPlanningApi?.listActiveByScope) return;
    const selectedBefore = String(preserveId || selectEl.value || "").trim();
    const query = getStrategyPeriodScopeQuery();
    try {
      const response = await window.strategyPlanningApi.listActiveByScope(query.companyId, null, null, null);
      const rows = Array.isArray(response) ? response : (response?.items || []);
      activeStrategyPeriods = (rows || []).filter((x) => String(x?.status || "Active").toLowerCase() === "active");
    } catch {
      activeStrategyPeriods = [];
    }
    strategyPeriodsById = new Map();
    selectEl.innerHTML = '<option value="">Select active strategy period...</option>';
    activeStrategyPeriods.forEach((period) => {
      strategyPeriodsById.set(String(period.id || ""), period);
      const option = document.createElement("option");
      option.value = String(period.id || "");
      option.textContent = strategyPeriodLabel(period);
      selectEl.appendChild(option);
    });
    if (selectedBefore && activeStrategyPeriods.some((x) => String(x.id || "") === selectedBefore)) {
      selectEl.value = selectedBefore;
    } else if (selectedBefore) {
      await ensureStrategyPeriodInLookup(selectEl, selectedBefore);
      if (strategyPeriodsById.has(selectedBefore)) {
        selectEl.value = selectedBefore;
      } else {
        selectEl.value = "";
      }
    } else {
      selectEl.value = "";
    }
    if (window.jQuery && window.jQuery(selectEl).hasClass("select2-hidden-accessible")) {
      window.jQuery(selectEl).trigger("change.select2");
    }
    syncSelectedGoalStrategyPeriod({ applyDefaults });
  }

  function applyMetricCatalogDefaults(row) {
    const metricName = String(row.querySelector(".metric-name")?.value || "").trim().toLowerCase();
    if (!metricName || !metricCatalogByName.size) return;
    const hit = metricCatalogByName.get(metricName);
    if (!hit) return;
    if (row.querySelector(".metric-unit") && !row.querySelector(".metric-unit").value) row.querySelector(".metric-unit").value = hit.unitOfMeasure || "";
    if (row.querySelector(".metric-aggregation") && !row.querySelector(".metric-aggregation").value) row.querySelector(".metric-aggregation").value = hit.aggregationMethod || "";
    if (row.querySelector(".metric-threshold-model") && !row.querySelector(".metric-threshold-model").value) row.querySelector(".metric-threshold-model").value = hit.thresholdModel || "";
    if (row.querySelector(".metric-reporting-frequency") && !row.querySelector(".metric-reporting-frequency").value) row.querySelector(".metric-reporting-frequency").value = hit.reportingFrequency || "";
    if (row.querySelector(".metric-polarity") && !row.querySelector(".metric-polarity").value) row.querySelector(".metric-polarity").value = hit.polarity || "";
    if (row.querySelector(".metric-def-id") && !row.querySelector(".metric-def-id").value) row.querySelector(".metric-def-id").value = hit.id || "";
  }

  function markDirty() {
    isDirty = true;
    applyValidation();
  }

  function syncGoalCompanyScopeUi() {
    const mode = String(getEl("goal-scope-mode")?.value || "Enterprise");
    const appliesAll = getEl("goal-applies-to-all-companies");
    const primary = getEl("goal-primary-company");
    const applicable = getEl("goal-applicable-companies");
    const modeHint = getEl("goal-company-mode-hint");
    const primaryHint = getEl("goal-primary-company-hint");
    const applicableHint = getEl("goal-applicable-companies-hint");
    if (!applicable) return;
    const primaryHost = primary?.closest(".form-control-validation") || primary?.parentElement;
    const applicableHost = applicable.closest(".form-control-validation") || applicable.parentElement;
    const isEnterprise = mode === "Enterprise";
    const isSelectedCompanies = mode === "MultiCompany" || mode === "AppliesToSelectedCompanies";
    if (appliesAll) appliesAll.checked = isEnterprise;
    const disablePrimary = true;
    const disableApplicable = isEnterprise || Boolean(appliesAll?.checked) || !isSelectedCompanies;
    if (primary) primary.disabled = disablePrimary;
    if (primaryHost) primaryHost.classList.toggle("opacity-75", disablePrimary);
    applicable.disabled = disableApplicable;
    if (applicableHost) applicableHost.classList.toggle("opacity-75", disableApplicable);
    if (primary) primary.value = "";
    if (isEnterprise) {
      Array.from(applicable.options || []).forEach((o) => { o.selected = false; });
    }
    const selectedApplicableCount = getMultiValues(applicable).length;
    if (modeHint) {
      modeHint.textContent = isEnterprise
        ? "Enterprise applicability metadata only."
        : "Selected companies are applicability metadata only; commitments are managed at Objective level.";
    }
    if (primaryHint) {
      primaryHint.textContent = "Primary Company is not a controlling master field at Goal level.";
    }
    if (applicableHint) {
      applicableHint.textContent = isEnterprise
        ? "Applicable Companies is disabled for Enterprise applicability."
          : `${selectedApplicableCount} compan${selectedApplicableCount === 1 ? "y" : "ies"} selected.`;
    }
    if (window.jQuery && primary) window.jQuery(primary).trigger("change.select2");
    syncApplicableCompaniesPickerFromSelect();
  }

  function getEl(id) {
    return document.getElementById(id);
  }

  function expandErrorSections(fieldMap) {
    Array.from(fieldMap.keys()).forEach((fieldId) => {
      const sectionId = sectionByField[fieldId];
      if (!sectionId) return;
      const section = document.getElementById(sectionId);
      if (section) section.open = true;
    });
  }

  function initGoalSelect2() {
    if (!window.jQuery || !window.jQuery.fn?.select2 || !modalEl) return;
    const $ = window.jQuery;
    const $legacyApplicable = $("#goal-applicable-companies");
    if ($legacyApplicable.length && $legacyApplicable.hasClass("select2-hidden-accessible")) {
      try { $legacyApplicable.select2("destroy"); } catch (_) { }
    }
    ["#goal-owner", "#goal-primary-company", "#goal-strategy-period"].forEach((selector) => {
      const $el = $(selector);
      if (!$el.length) return;
      if ($el.hasClass("select2-hidden-accessible")) {
        try { $el.select2("destroy"); } catch (_) { }
      }
      $el.select2({
        width: "100%",
        dropdownParent: $("#goalEditorModal"),
        placeholder: $el.data("placeholder") || ($el.attr("multiple") ? "Search and select..." : "Select..."),
        allowClear: !$el.attr("multiple"),
        closeOnSelect: !$el.attr("multiple")
      });
      $el.off("select2:select select2:unselect select2:clear");
      $el.on("select2:select select2:unselect select2:clear", function () {
        this.dispatchEvent(new Event("change", { bubbles: true }));
      });
    });
  }

  function buildDefaultYearlyTargets(metric, years) {
    const fallbackTarget = metric?.targetValue ?? null;
    return years.map((year, idx) => ({
      year,
      targetValue: fallbackTarget,
      actualValue: null,
      forecastValue: null,
      thresholdMin: null,
      thresholdMax: null,
      commentary: "",
      thresholdCommentary: ""
    }));
  }

  function normalizeYearlyTargets(metric, years) {
    const existing = Array.isArray(metric?.yearlyValues)
      ? metric.yearlyValues
      : (Array.isArray(metric?.yearlyTargets) ? metric.yearlyTargets : []);
    const map = new Map(existing.map((x) => [Number(x.year), x]));
    const normalized = years.map((year) => {
      const found = map.get(Number(year));
      return {
        year,
        targetValue: found?.targetValue ?? null,
        actualValue: found?.actualValue ?? null,
        forecastValue: found?.forecastValue ?? null,
        thresholdMin: found?.thresholdMin ?? null,
        thresholdMax: found?.thresholdMax ?? null,
        commentary: found?.commentary ?? found?.thresholdCommentary ?? "",
        thresholdCommentary: found?.thresholdCommentary ?? found?.commentary ?? ""
      };
    });
    const hasAny = normalized.some((x) =>
      x.targetValue !== null ||
      x.actualValue !== null ||
      x.forecastValue !== null ||
      x.thresholdMin !== null ||
      x.thresholdMax !== null ||
      String(x.commentary || "").trim().length > 0 ||
      String(x.thresholdCommentary || "").trim().length > 0);
    if (hasAny || existing.length) return normalized;
    return buildDefaultYearlyTargets(metric, years);
  }

  function renderMetricYearRows(row, years, metricData) {
    const tbody = row.querySelector(".metric-year-rows");
    if (!tbody) return;
    const showRuntime = isEditMode || row.dataset.showRuntime === "true";
    syncMetricRuntimeFields(row);
    const targets = normalizeYearlyTargets(metricData || {}, years);
    tbody.innerHTML = "";
    targets.forEach((entry) => {
      const tr = document.createElement("tr");
      tr.innerHTML =
        `<td><input class="form-control form-control-sm metric-year" value="${entry.year}" readonly /></td>` +
        `<td><input type="number" class="form-control form-control-sm metric-year-target text-end" value="${entry.targetValue ?? ""}" /></td>` +
        `<td class="metric-runtime-col ${showRuntime ? "" : "d-none"}"><input type="number" class="form-control form-control-sm metric-year-actual text-end" value="${entry.actualValue ?? ""}" /></td>` +
        `<td class="metric-runtime-col ${showRuntime ? "" : "d-none"}"><input type="number" class="form-control form-control-sm metric-year-forecast text-end" value="${entry.forecastValue ?? ""}" /></td>` +
        `<td><input type="number" class="form-control form-control-sm metric-year-threshold-min text-end" value="${entry.thresholdMin ?? ""}" /></td>` +
        `<td><input type="number" class="form-control form-control-sm metric-year-threshold-max text-end" value="${entry.thresholdMax ?? ""}" /></td>` +
        `<td><input class="form-control form-control-sm metric-year-commentary" maxlength="300" value="${String(entry.commentary || entry.thresholdCommentary || "").replace(/"/g, "&quot;")}" /></td>`;
      tr.querySelectorAll("input").forEach((input) => {
        input.addEventListener("input", markDirty);
        input.addEventListener("change", markDirty);
      });
      tbody.appendChild(tr);
    });
  }

  function collectYearlyTargetsFromRow(row) {
    return Array.from(row.querySelectorAll(".metric-year-rows tr")).map((tr) => ({
      year: Number(tr.querySelector(".metric-year")?.value || 0),
      targetValue: parseDecimal(tr.querySelector(".metric-year-target")?.value),
      actualValue: parseDecimal(tr.querySelector(".metric-year-actual")?.value),
      forecastValue: parseDecimal(tr.querySelector(".metric-year-forecast")?.value),
      thresholdMin: parseDecimal(tr.querySelector(".metric-year-threshold-min")?.value),
      thresholdMax: parseDecimal(tr.querySelector(".metric-year-threshold-max")?.value),
      commentary: String(tr.querySelector(".metric-year-commentary")?.value || "").trim(),
      thresholdCommentary: String(tr.querySelector(".metric-year-commentary")?.value || "").trim()
    })).filter((x) => Number.isInteger(x.year) && x.year > 0);
  }

  function metricYearValueHasData(value) {
    if (!value) return false;
    return value.targetValue !== null && value.targetValue !== undefined ||
      value.actualValue !== null && value.actualValue !== undefined ||
      value.forecastValue !== null && value.forecastValue !== undefined ||
      value.thresholdMin !== null && value.thresholdMin !== undefined ||
      value.thresholdMax !== null && value.thresholdMax !== undefined ||
      String(value.commentary || value.thresholdCommentary || "").trim().length > 0;
  }

  function budgetRowHasData(row) {
    if (!row) return false;
    return row.revenueTarget !== null && row.revenueTarget !== undefined ||
      row.ebitdaTarget !== null && row.ebitdaTarget !== undefined ||
      row.capexEnvelope !== null && row.capexEnvelope !== undefined ||
      row.opexEnvelope !== null && row.opexEnvelope !== undefined ||
      row.savingsTarget !== null && row.savingsTarget !== undefined ||
      row.fundingPoolEnvelope !== null && row.fundingPoolEnvelope !== undefined ||
      row.fundingPool !== null && row.fundingPool !== undefined ||
      String(row.commentary || "").trim().length > 0;
  }

  function refreshMetricYearRowsWithHorizonChange(options = {}) {
    const { skipConfirm = true } = options;
    const years = getPlanningYears();
    const rows = Array.from(metricHost?.querySelectorAll(".metric-row") || []);
    if (!rows.length) return true;

    if (!skipConfirm) {
      const removedYears = rows.some((row) => {
        const existing = collectYearlyTargetsFromRow(row);
        return existing.some((v) => !years.includes(v.year) && metricYearValueHasData(v));
      });
      if (removedYears) {
        notify("Planning horizon updated. Metric yearly values outside the new horizon were removed.", "warning");
      }
    }
    rows.forEach((row) => {
      const existing = collectYearlyTargetsFromRow(row);
      renderMetricYearRows(row, years, { yearlyValues: existing });
      updateMetricSummary(row);
    });
    if (!options.skipMarkDirty) markDirty();
    return true;
  }

  function syncGoalHorizonDrivenRows(options = {}) {
    const { skipConfirm = false, markAsDirty = true } = options;
    const newYears = getPlanningYears();
    const prevBudget = collectYearlyBudgetsFromDom();
    const metricRows = Array.from(metricHost?.querySelectorAll(".metric-row") || []);
    const metricLoss = metricRows.some((row) => {
      const existing = collectYearlyTargetsFromRow(row);
      return existing.some((v) => metricYearValueHasData(v) && (!newYears.length || !newYears.includes(v.year)));
    });
    const budgetLoss = prevBudget.some((b) => budgetRowHasData(b) && (!newYears.length || !newYears.includes(b.year)));
    if (!skipConfirm && (metricLoss || budgetLoss)) {
      notify("Planning horizon updated. KPI/budget values outside the new year range were removed.", "warning");
    }
    refreshMetricYearRowsWithHorizonChange({ skipConfirm: true, skipMarkDirty: true });
    renderBudgetYearRows(prevBudget);
    if (markAsDirty) markDirty();
    return true;
  }

  function syncGoalHorizonUiState() {
    const hasHorizon = getPlanningYears().length > 0;
    if (addMetricBtn) addMetricBtn.disabled = !hasHorizon;
    [budgetFillColumnBtn, budgetInterpolateBtn, budgetCopyDownBtn, budgetClearColumnBtn, budgetHelperColumn]
      .forEach((el) => { if (el) el.disabled = !hasHorizon; });
  }

  function syncMetricInheritedLock(row) {
    const origin = String(row.querySelector(".metric-origin")?.value || "Local");
    const inherited = origin.toLowerCase() === "inherited";
    row.querySelectorAll(".metric-def-lock").forEach((el) => {
      el.disabled = inherited;
      el.classList.toggle("bg-light", inherited);
    });
  }

  function getMetricHorizonMeta(row) {
    const years = collectYearlyTargetsFromRow(row).map((x) => Number(x.year)).filter(Number.isInteger);
    const source = years.length ? years : getPlanningYears();
    if (!source.length) return { range: "No horizon", count: "No years" };
    const start = Math.min(...source);
    const end = Math.max(...source);
    return {
      range: start === end ? `${start}` : `${start}\u2013${end}`,
      count: `${source.length} year${source.length === 1 ? "" : "s"}`
    };
  }

  function updateMetricSummary(row) {
    const horizon = getMetricHorizonMeta(row);
    const setText = (selector, value) => {
      const el = row.querySelector(selector);
      if (el) el.textContent = value;
    };
    setText(".metric-summary-name", row.querySelector(".metric-name")?.value.trim() || "Untitled metric");
    setText(".metric-summary-type", row.querySelector(".metric-type")?.value.trim() || "Type not set");
    setText(".metric-summary-unit", row.querySelector(".metric-unit")?.value.trim() || "Unit not set");
    setText(".metric-summary-role", row.querySelector(".metric-role")?.value.trim() || "Strategic");
    setText(".metric-summary-range", horizon.range);
    setText(".metric-summary-count", horizon.count);
    const cascadeBadge = row.querySelector(".metric-summary-cascade");
    const rollupBadge = row.querySelector(".metric-summary-rollup");
    if (cascadeBadge) {
      const enabled = String(row.querySelector(".metric-cascade")?.value || "true") === "true";
      cascadeBadge.textContent = enabled ? "Cascade Enabled" : "Cascade Disabled";
      cascadeBadge.className = `badge metric-summary-cascade ${enabled ? "bg-label-success" : "bg-label-secondary"}`;
    }
    if (rollupBadge) {
      const eligible = String(row.querySelector(".metric-rollup")?.value || "true") === "true";
      rollupBadge.textContent = eligible ? "Roll-up Eligible" : "Roll-up Off";
      rollupBadge.className = `badge metric-summary-rollup ${eligible ? "bg-label-info" : "bg-label-secondary"}`;
    }
  }

  function setMetricExpanded(row, expanded) {
    const editor = row.querySelector(".goal-metric-editor");
    const btn = row.querySelector(".metric-toggle");
    if (editor) editor.classList.toggle("d-none", !expanded);
    if (btn) btn.textContent = expanded ? "Collapse" : "Expand";
    row.dataset.expanded = expanded ? "true" : "false";
  }

  function setMetricPinned(row, pinned) {
    row.dataset.pinned = pinned ? "true" : "false";
    const btn = row.querySelector(".metric-pin");
    if (btn) {
      btn.textContent = pinned ? "Unpin" : "Pin open";
      btn.classList.toggle("btn-outline-primary", pinned);
      btn.classList.toggle("btn-outline-secondary", !pinned);
    }
  }

  function collapseOtherMetrics(activeRow) {
    Array.from(metricHost?.querySelectorAll(".metric-row") || []).forEach((row) => {
      const keepOpen = row === activeRow || (row.dataset.pinned === "true" && row.dataset.expanded === "true");
      setMetricExpanded(row, keepOpen);
    });
  }

  function activateMetricTab(row, tabKey) {
    row.querySelectorAll(".goal-metric-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabKey);
    });
    row.querySelectorAll(".goal-metric-panel").forEach((panel) => {
      panel.classList.toggle("d-none", panel.dataset.panel !== tabKey);
    });
  }

  function syncMetricRuntimeFields(row) {
    const showRuntime = isEditMode || row.dataset.showRuntime === "true";
    row.querySelectorAll(".metric-runtime-col").forEach((el) => el.classList.toggle("d-none", !showRuntime));
    const toggle = row.querySelector(".metric-toggle-runtime");
    if (toggle) {
      toggle.classList.toggle("d-none", isEditMode);
      toggle.textContent = showRuntime ? "Hide advanced yearly fields" : "Advanced yearly fields";
    }
  }

  function applyMetricFlatFill(row) {
    const value = promptDecimalValue("Flat fill Target Value for all years:");
    if (value === null || value === undefined) return;
    row.querySelectorAll(".metric-year-target").forEach((input) => { input.value = value ?? ""; });
    updateMetricSummary(row);
    markDirty();
  }

  function interpolateMetricTargets(row) {
    const rows = Array.from(row.querySelectorAll(".metric-year-rows tr"));
    if (rows.length < 2) return;
    const startValue = promptDecimalValue("Start Target Value:");
    if (startValue === null || startValue === undefined) return;
    const endValue = promptDecimalValue("End Target Value:");
    if (endValue === null || endValue === undefined) return;
    const steps = rows.length - 1;
    rows.forEach((tr, idx) => {
      const value = steps === 0 ? startValue : startValue + ((endValue - startValue) * idx / steps);
      tr.querySelector(".metric-year-target").value = Number.isFinite(value) ? value.toFixed(2).replace(/\.00$/, "") : "";
    });
    updateMetricSummary(row);
    markDirty();
  }

  function copyMetricPreviousRows(row) {
    const rows = Array.from(row.querySelectorAll(".metric-year-rows tr"));
    rows.slice(1).forEach((tr, idx) => {
      const prev = rows[idx];
      tr.querySelector(".metric-year-target").value = prev.querySelector(".metric-year-target").value;
      tr.querySelector(".metric-year-threshold-min").value = prev.querySelector(".metric-year-threshold-min").value;
      tr.querySelector(".metric-year-threshold-max").value = prev.querySelector(".metric-year-threshold-max").value;
      tr.querySelector(".metric-year-commentary").value = prev.querySelector(".metric-year-commentary").value;
      const actual = tr.querySelector(".metric-year-actual");
      const forecast = tr.querySelector(".metric-year-forecast");
      const prevActual = prev.querySelector(".metric-year-actual");
      const prevForecast = prev.querySelector(".metric-year-forecast");
      if (actual && prevActual) actual.value = prevActual.value;
      if (forecast && prevForecast) forecast.value = prevForecast.value;
    });
    updateMetricSummary(row);
    markDirty();
  }

  function clearMetricYearRows(row) {
    row.querySelectorAll(".metric-year-target, .metric-year-actual, .metric-year-forecast, .metric-year-threshold-min, .metric-year-threshold-max, .metric-year-commentary").forEach((input) => {
      input.value = "";
    });
    updateMetricSummary(row);
    markDirty();
  }

  function duplicateMetricRow(row) {
    const metric = {
      metricName: `${row.querySelector(".metric-name")?.value.trim() || "Metric"} (Copy)`,
      metricDefId: row.querySelector(".metric-def-id")?.value || "",
      metricType: row.querySelector(".metric-type")?.value || "",
      unitOfMeasure: row.querySelector(".metric-unit")?.value || "",
      aggregationMethod: row.querySelector(".metric-aggregation")?.value || "",
      polarityCode: row.querySelector(".metric-polarity")?.value || "",
      thresholdModelCode: row.querySelector(".metric-threshold-model")?.value || "",
      reportingFrequencyCode: row.querySelector(".metric-reporting-frequency")?.value || "",
      cascadeMetric: String(row.querySelector(".metric-cascade")?.value || "true") === "true",
      metricOrigin: row.querySelector(".metric-origin")?.value || "Local",
      metricRole: row.querySelector(".metric-role")?.value || "Strategic",
      restrictionMode: row.querySelector(".metric-restriction")?.value || "GoalGovernedStructure",
      rollupEligible: String(row.querySelector(".metric-rollup")?.value || "true") === "true",
      yearlyValues: collectYearlyTargetsFromRow(row)
    };
    const clone = metricRow(metric);
    metricHost?.appendChild(clone);
    collapseOtherMetrics(clone);
    updateMetricSummary(clone);
    markDirty();
  }

  function metricRow(metric) {
    const metricTypeOpts = (workbook.goalMetricType || ["%"]).map((v) => `<option value="${v}">${v}</option>`).join("");
    const uomOpts = (workbook.unitOfMeasure || ["Percentage"]).map((v) => `<option value="${v}">${v}</option>`).join("");
    const aggOpts = (workbook.goalAggregation || ["Managed", "Sum"]).map((v) => `<option value="${v}">${v}</option>`).join("");
    const restrictionOpts = [
      ["GoalGovernedStructure", "Goal-governed structure"],
      ["LocalEditable", "Local editable"],
      ["ParentGovernedStructure", "Parent-governed structure"]
    ].map(([v, l]) => `<option value="${v}">${l}</option>`).join("");
    const row = document.createElement("div");
    row.className = "metric-row goal-metric-card";
    row.innerHTML =
      '<div class="goal-metric-summary">' +
      '<div class="goal-metric-summary-main">' +
      '<div class="goal-metric-summary-name metric-summary-name">Untitled metric</div>' +
      '<div class="goal-metric-summary-meta">' +
      '<span class="goal-metric-meta-chip metric-summary-type">Type not set</span>' +
      '<span class="goal-metric-meta-chip metric-summary-unit">Unit not set</span>' +
      '<span class="goal-metric-meta-chip metric-summary-role">Strategic</span>' +
      '<span class="goal-metric-meta-chip metric-summary-range">No horizon</span>' +
      '<span class="goal-metric-meta-chip metric-summary-count">No years</span>' +
      '<span class="badge bg-label-success metric-summary-cascade">Cascade Enabled</span>' +
      '<span class="badge bg-label-info metric-summary-rollup">Roll-up Eligible</span>' +
      '</div></div>' +
      '<div class="goal-metric-actions">' +
      '<button type="button" class="btn btn-sm btn-outline-secondary metric-toggle">Expand</button>' +
      '<button type="button" class="btn btn-sm btn-outline-secondary metric-duplicate">Duplicate</button>' +
      '<button type="button" class="btn btn-sm btn-outline-danger metric-remove">Remove</button>' +
      '</div></div>' +
      '<div class="invalid-feedback es-inline-error metric-card-error d-none"></div>' +
      '<div class="goal-metric-editor d-none">' +
      '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">' +
      '<div class="goal-metric-tabs mb-0">' +
      '<button type="button" class="goal-metric-tab active" data-tab="definition">Definition</button>' +
      '<button type="button" class="goal-metric-tab" data-tab="governance">Governance</button>' +
      '<button type="button" class="goal-metric-tab" data-tab="yearly">Yearly Plan</button>' +
      '</div>' +
      '<button type="button" class="btn btn-sm btn-outline-secondary metric-pin">Pin open</button>' +
      '</div>' +
      '<div class="goal-metric-panel" data-panel="definition">' +
      '<div class="goal-metric-band mt-0">' +
      '<div class="goal-metric-band-title">Metric Definition</div>' +
      '<div class="row g-2">' +
      '<div class="col-12 col-lg-6"><label class="form-label">Metric *</label><input class="form-control form-control-sm metric-name metric-def-lock" aria-label="Metric" /></div>' +
      '<div class="col-12 col-lg-6"><label class="form-label">Metric Definition ID</label><input class="form-control form-control-sm metric-def-id metric-def-lock" aria-label="Metric Definition ID" /></div>' +
      `<div class="col-12 col-lg-6"><label class="form-label">Goal Metric Type *</label><select class="form-select form-select-sm metric-type metric-def-lock" aria-label="Goal Metric Type"><option value="">Select</option>${metricTypeOpts}</select></div>` +
      `<div class="col-12 col-lg-6"><label class="form-label">Unit of Measure *</label><select class="form-select form-select-sm metric-unit metric-def-lock" aria-label="Unit of Measure"><option value="">Select</option>${uomOpts}</select></div>` +
      `<div class="col-12 col-lg-6"><label class="form-label">Aggregation Method *</label><select class="form-select form-select-sm metric-aggregation metric-def-lock" aria-label="Aggregation Method"><option value="">Select</option>${aggOpts}</select></div>` +
      `<div class="col-12 col-lg-6"><label class="form-label">Direction / Polarity *</label><select class="form-select form-select-sm metric-polarity metric-def-lock" aria-label="Polarity"><option value="">Select</option>${(workbook.directionOfPerformance || []).map((v) => `<option value="${v}">${v}</option>`).join("")}</select></div>` +
      `<div class="col-12 col-lg-6"><label class="form-label">Threshold Model *</label><select class="form-select form-select-sm metric-threshold-model metric-def-lock" aria-label="Threshold Model"><option value="">Select</option>${(workbook.thresholdModels || []).map((v) => `<option value="${v}">${v}</option>`).join("")}</select></div>` +
      `<div class="col-12 col-lg-6"><label class="form-label">Reporting Frequency *</label><select class="form-select form-select-sm metric-reporting-frequency metric-def-lock" aria-label="Reporting Frequency"><option value="">Select</option>${(workbook.reportingFrequencies || []).map((v) => `<option value="${v}">${v}</option>`).join("")}</select></div>` +
      '</div></div></div>' +
      '<div class="goal-metric-panel d-none" data-panel="governance">' +
      '<div class="goal-metric-band mt-0">' +
      '<div class="goal-metric-band-title">Metric Governance</div>' +
      '<div class="row g-2">' +
      '<div class="col-12 col-lg-4"><label class="form-label">Cascade Metric *</label><select class="form-select form-select-sm metric-cascade"><option value="true">Enabled</option><option value="false">Disabled</option></select></div>' +
      '<div class="col-12 col-lg-4"><label class="form-label">Metric Origin *</label><select class="form-select form-select-sm metric-origin" aria-label="Metric Origin"><option value="Local">Local</option><option value="Inherited">Inherited</option></select></div>' +
      '<div class="col-12 col-lg-4"><label class="form-label">Metric Role *</label><select class="form-select form-select-sm metric-role" aria-label="Metric Role"><option value="Strategic">Strategic</option></select></div>' +
      `<div class="col-12 col-lg-6"><label class="form-label">Restriction Mode *</label><select class="form-select form-select-sm metric-restriction" aria-label="Restriction Mode"><option value="">Select</option>${restrictionOpts}</select></div>` +
      '<div class="col-12 col-lg-6"><label class="form-label">Roll-up Eligible *</label><select class="form-select form-select-sm metric-rollup"><option value="true">Eligible — roll-up allowed</option><option value="false">Not eligible — no roll-up</option></select></div>' +
      '</div></div></div>' +
      '<div class="goal-metric-panel d-none" data-panel="yearly">' +
      '<div class="goal-metric-band mt-0">' +
      '<div class="goal-metric-band-title">Yearly Plan</div>' +
      '<div class="metric-year-tools">' +
      '<button type="button" class="btn btn-sm btn-outline-secondary metric-toggle-runtime">Advanced yearly fields</button>' +
      '<div class="metric-year-action-buttons">' +
      '<button type="button" class="btn btn-sm btn-outline-secondary metric-fill-flat">Fill flat</button>' +
      '<button type="button" class="btn btn-sm btn-outline-secondary metric-copy-prev">Copy down</button>' +
      '<button type="button" class="btn btn-sm btn-outline-secondary metric-fill-linear">Interpolate</button>' +
      '<button type="button" class="btn btn-sm btn-outline-secondary metric-clear-years">Clear yearly values</button>' +
      '</div>' +
      '</div>' +
      '<div class="table-responsive metric-year-wrap"><table class="table table-sm table-bordered metric-year-table goal-kpi-year-table mb-0"><thead><tr><th>Year</th><th>Target Value *</th><th class="metric-runtime-col">Actual Value</th><th class="metric-runtime-col">Forecast Value</th><th>Threshold Min</th><th>Threshold Max</th><th>Commentary</th></tr></thead><tbody class="metric-year-rows"></tbody></table></div>' +
      '</div></div></div>';
    row.querySelector(".metric-remove").addEventListener("click", () => {
      row.remove();
      markDirty();
    });
    row.querySelector(".metric-toggle").addEventListener("click", () => {
      const expand = row.dataset.expanded !== "true";
      collapseOtherMetrics(expand ? row : null);
      if (!expand) setMetricExpanded(row, false);
    });
    row.querySelector(".metric-pin").addEventListener("click", () => {
      setMetricPinned(row, row.dataset.pinned !== "true");
    });
    row.querySelector(".metric-duplicate").addEventListener("click", () => duplicateMetricRow(row));
    row.querySelector(".metric-toggle-runtime").addEventListener("click", () => {
      row.dataset.showRuntime = row.dataset.showRuntime === "true" ? "false" : "true";
      syncMetricRuntimeFields(row);
    });
    row.querySelector(".metric-fill-flat").addEventListener("click", () => applyMetricFlatFill(row));
    row.querySelector(".metric-fill-linear").addEventListener("click", () => interpolateMetricTargets(row));
    row.querySelector(".metric-copy-prev").addEventListener("click", () => copyMetricPreviousRows(row));
    row.querySelector(".metric-clear-years").addEventListener("click", () => clearMetricYearRows(row));
    row.querySelectorAll(".goal-metric-tab").forEach((btn) => {
      btn.addEventListener("click", () => activateMetricTab(row, btn.dataset.tab));
    });
    row.querySelectorAll("input, select").forEach((input) => input.addEventListener("input", () => {
      updateMetricSummary(row);
      markDirty();
    }));
    row.querySelectorAll("input, select").forEach((input) => input.addEventListener("change", () => {
      updateMetricSummary(row);
      markDirty();
    }));
    row.querySelectorAll("input, select").forEach((input) => input.addEventListener("focus", () => {
      if (row.dataset.expanded !== "true") {
        collapseOtherMetrics(row);
        setMetricExpanded(row, true);
      }
      const panel = input.closest(".goal-metric-panel");
      const tabKey = String(panel?.dataset?.panel || "");
      if (tabKey) activateMetricTab(row, tabKey);
    }));
    row.querySelectorAll("input, select").forEach((input) => input.addEventListener("focus", () => {
      if (row.dataset.expanded !== "true") {
        collapseOtherMetrics(row);
        setMetricExpanded(row, true);
      }
      const panel = input.closest(".goal-metric-panel");
      const tabKey = String(panel?.dataset?.panel || "");
      if (tabKey) activateMetricTab(row, tabKey);
    }));
    row.querySelector(".metric-origin")?.addEventListener("change", () => {
      syncMetricInheritedLock(row);
      updateMetricSummary(row);
      markDirty();
    });
    row.querySelector(".metric-name")?.addEventListener("change", () => {
      applyMetricCatalogDefaults(row);
      updateMetricSummary(row);
      markDirty();
    });
    if (metric) {
      const mo = (metric.metricOrigin || "Local").toLowerCase() === "strategic" ? "Local" : (metric.metricOrigin || "Local");
      row.querySelector(".metric-name").value = metric.metricName || "";
      row.querySelector(".metric-def-id").value = metric.metricDefId || "";
      row.querySelector(".metric-type").value = metric.metricType || "";
      row.querySelector(".metric-unit").value = metric.unitOfMeasure || "";
      row.querySelector(".metric-aggregation").value = metric.aggregationMethod || "";
      row.querySelector(".metric-polarity").value = metric.polarityCode || "";
      row.querySelector(".metric-threshold-model").value = metric.thresholdModelCode || "";
      row.querySelector(".metric-reporting-frequency").value = metric.reportingFrequencyCode || "";
      row.querySelector(".metric-cascade").value = String(metric.cascadeMetric !== false);
      row.querySelector(".metric-origin").value = mo === "Inherited" ? "Inherited" : "Local";
      row.querySelector(".metric-role").value = metric.metricRole || "Strategic";
      row.querySelector(".metric-restriction").value = metric.restrictionMode || "GoalGovernedStructure";
      row.querySelector(".metric-rollup").value = String(metric.rollupEligible !== false);
    }
    syncMetricInheritedLock(row);
    row.dataset.showRuntime = "false";
    setMetricPinned(row, false);
    activateMetricTab(row, "definition");
    renderMetricYearRows(row, getPlanningYears(), metric || {});
    syncMetricRuntimeFields(row);
    updateMetricSummary(row);
    return row;
  }

  async function refreshGoalIdPreview() {
    const el = getEl("goal-id");
    if (!el || isEditMode) return;
    el.readOnly = true;
    el.placeholder = "Loading preview…";
    try {
      const p = await window.strategyEnterpriseMetaApi?.runtimeIdPreview?.();
      el.value = p?.goalId || "";
      el.placeholder = "";
    } catch {
      el.value = "";
      el.placeholder = "Assigned when you save";
    }
  }

  function openEditor(item) {
    isEditMode = Boolean(item?.id);
    if (!isEditMode) {
      creationModeCode = "Blank";
      sourceTemplateId = "";
      sourceBlueprintPackId = "";
      sourceTemplateVersion = null;
      selectedSourceMeta = null;
    } else {
      creationModeCode = item?.sourceBlueprintPackId ? "BlueprintPack" : (item?.sourceTemplateId ? "Template" : "Blank");
      sourceTemplateId = item?.sourceTemplateId || "";
      sourceBlueprintPackId = item?.sourceBlueprintPackId || "";
      sourceTemplateVersion = item?.sourceTemplateVersion ?? null;
      selectedSourceMeta = (sourceTemplateId || sourceBlueprintPackId) ? {
        id: sourceBlueprintPackId || sourceTemplateId,
        name: sourceBlueprintPackId || sourceTemplateId,
        version: sourceTemplateVersion,
        sourceType: sourceBlueprintPackId ? "Blueprint Pack" : "Goal Template",
        note: "Values prefilled; adjust before save."
      } : null;
    }
    modalTitle.textContent = isEditMode ? "Edit Goal" : "Create Goal";
    saveBtn.textContent = isEditMode ? "Save Changes" : "Create Goal";

    if (getEl("goal-id")) {
      if (isEditMode) {
        getEl("goal-id").value = item?.id || "";
        getEl("goal-id").readOnly = true;
        getEl("goal-id").placeholder = "";
      } else {
        getEl("goal-id").value = "";
        void refreshGoalIdPreview();
      }
    }
    if (getEl("goal-name")) getEl("goal-name").value = item?.name || "";
    if (getEl("goal-category")) getEl("goal-category").value = item?.category || "";
    if (getEl("goal-owner")) getEl("goal-owner").value = resolveUserId(item?.ownerId || item?.owner || item?.ownerDisplayName || "");
    if (getEl("goal-status")) getEl("goal-status").value = item?.status || "Active";
    if (getEl("goal-priority")) getEl("goal-priority").value = item?.priority || "Medium";
    if (getEl("goal-statement")) getEl("goal-statement").value = item?.statement || "";
    const strategyPeriodId = String(item?.strategyPeriodId || item?.planning?.strategyPeriodId || "").trim();
    initialStrategyPeriodId = strategyPeriodId;
    previousStrategyPeriodIdRaw = strategyPeriodId;
    if (getEl("goal-strategy-period")) getEl("goal-strategy-period").value = strategyPeriodId;
    setPlanningInputFromRaw("goal-planning-start-year", item?.planningHorizonStart || String(item?.startYear || ""), false);
    setPlanningInputFromRaw("goal-planning-end-year", item?.planningHorizonEnd || String(item?.endYear || ""), true);
    previousStartYearRaw = String(getEl("goal-planning-start-year")?.value || "").trim();
    previousEndYearRaw = String(getEl("goal-planning-end-year")?.value || "").trim();
    if (getEl("goal-entity-scope")) getEl("goal-entity-scope").value = item?.entityScope || "";
    if (getEl("goal-change-log-ref")) getEl("goal-change-log-ref").value = item?.changeLogRef || "";
    const rawScopeModeValue = item?.scopeMode || item?.companyScope?.scopeModeCode || "Enterprise";
    const scopeModeValue = toUiScopeMode(rawScopeModeValue);
    if (getEl("goal-scope-mode")) getEl("goal-scope-mode").value = scopeModeValue;
    if (getEl("goal-primary-company")) getEl("goal-primary-company").value = resolveCompanyId(item?.primaryCompanyId || item?.companyScope?.primaryCompanyId || "") || "";
    if (getEl("goal-applies-to-all-companies")) getEl("goal-applies-to-all-companies").checked = Boolean(item?.appliesToAllCompaniesFlag || item?.companyScope?.appliesToAllCompaniesFlag || scopeModeValue === "Enterprise");
    if (getEl("goal-applicable-companies")) {
      const selected = new Set(resolveCompanyIds(item?.applicableCompanyIds || item?.companyScope?.applicableCompanyIds || []));
      Array.from(getEl("goal-applicable-companies").options || []).forEach((o) => { o.selected = selected.has(o.value); });
    }
    if (getEl("goal-related-entity-scope-summary")) getEl("goal-related-entity-scope-summary").value = item?.relatedEntityScopeSummary || item?.companyScope?.relatedEntityScopeSummary || item?.entityScope || "";
    if (getEl("goal-decision-reference")) getEl("goal-decision-reference").value = item?.decisionReference || "";
    if (getEl("goal-evidence-reference")) getEl("goal-evidence-reference").value = item?.evidenceReference || "";
    if (getEl("goal-version")) getEl("goal-version").value = item?.version || 0;
    currentVersion = item?.version || 0;

    if (metricHost) {
      metricHost.innerHTML = "";
      (item?.metrics || []).forEach((m) => metricHost.appendChild(metricRow(m)));
      collapseOtherMetrics(null);
    }
    renderBudgetYearRows(item?.yearlyBudgets || []);
    const modeSel = getEl("goal-creation-mode-select");
    if (modeSel) {
      modeSel.value = creationModeCode || "Blank";
    }
    updateSourceSummary();
    const saveChk = getEl("goal-save-as-template");
    const saveFields = getEl("goal-template-save-fields");
    if (saveChk) saveChk.checked = false;
    if (saveFields) saveFields.classList.add("d-none");
    ["goal-template-save-name", "goal-template-save-desc", "goal-template-save-tags"].forEach((id) => {
      const el = getEl(id);
      if (el) el.value = "";
    });
    const pub = getEl("goal-template-publish-ready");
    if (pub) pub.checked = false;
    errorEl.classList.add("d-none");
    errorEl.textContent = "";
    isDirty = false;
    hasSubmitAttempt = false;
    ["goal-sec-identity", "goal-sec-planning", "goal-sec-company", "goal-sec-metrics", "goal-sec-budget", "goal-sec-template-options"]
      .forEach((id) => { const el = document.getElementById(id); if (el) el.open = true; });
    const gov = document.getElementById("goal-sec-governance");
    if (gov) gov.open = false;
    initGoalSelect2();
    syncGoalCompanyScopeUi();
    syncGoalHorizonUiState();
    void refreshGoalStrategyPeriodLookup({ applyDefaults: !isEditMode, preserveId: strategyPeriodId });
    applyValidation();
    modal?.show();
  }

  function getMetrics() {
    if (!metricHost) return [];
    return Array.from(metricHost.querySelectorAll(".metric-row"))
      .map((row, idx) => ({
        id: `gm-${idx + 1}`,
        metricDefId: row.querySelector(".metric-def-id")?.value.trim() || "",
        metricName: row.querySelector(".metric-name").value.trim(),
        metricType: row.querySelector(".metric-type").value.trim(),
        unitOfMeasure: row.querySelector(".metric-unit").value.trim(),
        aggregationMethod: row.querySelector(".metric-aggregation").value.trim(),
        polarityCode: row.querySelector(".metric-polarity")?.value.trim() || "",
        thresholdModelCode: row.querySelector(".metric-threshold-model")?.value.trim() || "",
        reportingFrequencyCode: row.querySelector(".metric-reporting-frequency")?.value.trim() || "",
        cascadeMetric: String(row.querySelector(".metric-cascade")?.value || "true") === "true",
        metricOrigin: String(row.querySelector(".metric-origin")?.value || "Local").trim() || "Local",
        metricRole: String(row.querySelector(".metric-role")?.value || "Strategic").trim() || "Strategic",
        restrictionMode: String(row.querySelector(".metric-restriction")?.value || "GoalGovernedStructure").trim() || "GoalGovernedStructure",
        rollupEligible: String(row.querySelector(".metric-rollup")?.value || "true") === "true",
        yearlyValues: collectYearlyTargetsFromRow(row),
        metricBindingStatus: "Bound"
      }))
      .map((m) => {
        const sorted = (m.yearlyValues || []).slice().sort((a, b) => a.year - b.year);
        const baseline = sorted.length ? (sorted[0].targetValue ?? 0) : 0;
        const target = sorted.length ? (sorted[sorted.length - 1].targetValue ?? 0) : 0;
        return { ...m, baselineValue: baseline, targetValue: target };
      })
      .filter((m) => m.metricName || m.metricType || m.unitOfMeasure || m.aggregationMethod || (m.yearlyValues || []).length > 0);
  }

  function collectLegacyPayload() {
    const startYear = planningYearFromInput("goal-planning-start-year");
    const endYear = planningYearFromInput("goal-planning-end-year");
    const metrics = getMetrics();
    const yearlyBudgets = collectYearlyBudgetsFromDom();
    return {
      id: isEditMode ? String(getEl("goal-id")?.value || "").trim() : "",
      name: String(getEl("goal-name")?.value || "").trim(),
      category: String(getEl("goal-category")?.value || "").trim(),
      ownerId: String(getEl("goal-owner")?.value || "").trim(),
      owner: resolveUserName(getEl("goal-owner")?.value || getEl("goal-owner")?.selectedOptions?.[0]?.text || ""),
      statement: String(getEl("goal-statement")?.value || "").trim(),
      status: String(getEl("goal-status")?.value || "Active"),
      priority: String(getEl("goal-priority")?.value || "Medium"),
      strategyPeriodId: String(getEl("goal-strategy-period")?.value || "").trim() || null,
      planningHorizonStart: toStartDateIso(startYear),
      planningHorizonEnd: toEndDateIso(endYear),
      entityScope: String(getEl("goal-entity-scope")?.value || "").trim(),
      relatedEntityScopeSummary: String(getEl("goal-related-entity-scope-summary")?.value || "").trim(),
      scopeMode: toStoredScopeMode(String(getEl("goal-scope-mode")?.value || "Enterprise").trim()),
      appliesToSelectedCompaniesFlag: getMultiValues(getEl("goal-applicable-companies")).length > 0,
      appliesToAllCompaniesFlag: Boolean(getEl("goal-applies-to-all-companies")?.checked),
      primaryCompanyId: resolveCompanyIdFromElement(getEl("goal-primary-company")) || null,
      applicableCompanyIds: resolveCompanyIds(getMultiValues(getEl("goal-applicable-companies"))),
      changeLogRef: String(getEl("goal-change-log-ref")?.value || "").trim(),
      decisionReference: String(getEl("goal-decision-reference")?.value || "").trim() || null,
      evidenceReference: String(getEl("goal-evidence-reference")?.value || "").trim() || null,
      metrics: metrics.map((m) => ({
        ...m,
        baselineValue: m.baselineValue,
        targetValue: m.targetValue
      })),
      yearlyBudgets: yearlyBudgets.map((b) => ({
        year: b.year,
        revenueTarget: b.revenueTarget,
        ebitdaTarget: b.ebitdaTarget,
        capexEnvelope: b.capexEnvelope,
        opexEnvelope: b.opexEnvelope,
        savingsTarget: b.savingsTarget,
        fundingPoolEnvelope: b.fundingPoolEnvelope,
        fundingPool: b.fundingPoolEnvelope,
        commentary: b.commentary || null
      })),
      sourceTemplateType: creationModeCode || null,
      sourceTemplateId: sourceTemplateId || null,
      sourceTemplateVersion: sourceTemplateVersion,
      sourceBlueprintPackId: sourceBlueprintPackId || null,
      saveAsTemplate: Boolean(getEl("goal-save-as-template")?.checked),
      templateSave: getEl("goal-save-as-template")?.checked ? {
        templateName: String(getEl("goal-template-save-name")?.value || "").trim(),
        templateDescription: String(getEl("goal-template-save-desc")?.value || "").trim() || null,
        templateCategoryOrTags: String(getEl("goal-template-save-tags")?.value || "").trim() || null,
        publishReady: Boolean(getEl("goal-template-publish-ready")?.checked)
      } : null,
      version: currentVersion || 1,
      _startYearRaw: String(getEl("goal-planning-start-year")?.value || "").trim(),
      _endYearRaw: String(getEl("goal-planning-end-year")?.value || "").trim()
    };
  }

  function collectCreateRequest() {
    const metrics = getMetrics();
    const saveTpl = Boolean(getEl("goal-save-as-template")?.checked);
    const scopeModeUi = String(getEl("goal-scope-mode")?.value || "").trim();
    const scopeModeCode = toStoredScopeMode(scopeModeUi);
    const normalizedScope = normalizeCompanyScopeForMode(
      scopeModeCode,
      resolveCompanyIdFromElement(getEl("goal-primary-company")) || null,
      getMultiValues(getEl("goal-applicable-companies"))
    );
    const startIso = goalHorizonIsoFromInput("goal-planning-start-year");
    const endIso = goalHorizonIsoFromInput("goal-planning-end-year");
    return {
      goal: String(getEl("goal-name")?.value || "").trim(),
      categoryCode: String(getEl("goal-category")?.value || "").trim(),
      ownerId: String(getEl("goal-owner")?.value || "").trim(),
      statusCode: String(getEl("goal-status")?.value || "").trim(),
      priorityCode: String(getEl("goal-priority")?.value || "").trim(),
      goalStatement: String(getEl("goal-statement")?.value || "").trim(),
      planning: {
        startDate: startIso || null,
        endDate: endIso || null,
        startYear: planningYearFromInput("goal-planning-start-year"),
        endYear: planningYearFromInput("goal-planning-end-year"),
        strategyPeriodId: String(getEl("goal-strategy-period")?.value || "").trim() || null,
        relatedEntityScope: String(getEl("goal-entity-scope")?.value || "").trim(),
        changeLogRef: String(getEl("goal-change-log-ref")?.value || "").trim()
      },
      companyScope: {
        scopeModeCode,
        appliesToSelectedCompaniesFlag: normalizedScope.applicableCompanyIds.length > 0,
        appliesToAllCompaniesFlag: scopeModeCode === "Enterprise" || Boolean(getEl("goal-applies-to-all-companies")?.checked),
        primaryCompanyId: normalizedScope.primaryCompanyId,
        applicableCompanyIds: normalizedScope.applicableCompanyIds,
        relatedEntityScopeSummary: String(getEl("goal-related-entity-scope-summary")?.value || "").trim()
      },
      yearlyBudgets: collectYearlyBudgetsFromDom(),
      creationModeCode: creationModeCode,
      sourceTemplateId: sourceTemplateId || null,
      sourceTemplateVersion: sourceTemplateVersion,
      sourceBlueprintPackId: sourceBlueprintPackId || null,
      saveAsTemplate: saveTpl,
      templateSave: saveTpl ? {
        templateName: String(getEl("goal-template-save-name")?.value || "").trim(),
        templateDescription: String(getEl("goal-template-save-desc")?.value || "").trim() || null,
        templateCategoryOrTags: String(getEl("goal-template-save-tags")?.value || "").trim() || null,
        publishReady: Boolean(getEl("goal-template-publish-ready")?.checked)
      } : null,
      metrics: metrics.map((m, i) => ({
        metricDefId: m.metricDefId || null,
        metricName: m.metricName,
        metricTypeCode: m.metricType,
        baselineValue: m.baselineValue ?? null,
        targetValue: m.targetValue ?? null,
        unitOfMeasureCode: m.unitOfMeasure,
        aggregationMethodCode: m.aggregationMethod,
        polarityCode: m.polarityCode || "",
        thresholdModelCode: m.thresholdModelCode || "",
        reportingFrequencyCode: m.reportingFrequencyCode || "",
        cascadeMetric: m.cascadeMetric !== false,
        metricOrigin: m.metricOrigin || "Local",
        metricRole: m.metricRole || "Strategic",
        restrictionMode: m.restrictionMode || "GoalGovernedStructure",
        rollupEligible: m.rollupEligible !== false,
        yearlyValues: (m.yearlyValues || []).map((y) => ({
          year: Number(y.year),
          baselineValue: y.baselineValue ?? null,
          targetValue: y.targetValue ?? null,
          actualValue: y.actualValue ?? null,
          forecastValue: y.forecastValue ?? null,
          thresholdMin: y.thresholdMin ?? null,
          thresholdMax: y.thresholdMax ?? null,
          commentary: String(y.commentary || "").trim() || null,
          thresholdCommentary: String(y.commentary || y.thresholdCommentary || "").trim() || null
        })),
        sortOrder: i + 1
      })),
      governance: {
        decisionReference: String(getEl("goal-decision-reference")?.value || "").trim() || null,
        evidenceLink: String(getEl("goal-evidence-reference")?.value || "").trim() || null
      },
      _startYearRaw: String(getEl("goal-planning-start-year")?.value || "").trim(),
      _endYearRaw: String(getEl("goal-planning-end-year")?.value || "").trim()
    };
  }

  function createRequestToGoalDto(payload) {
    const p = payload || collectCreateRequest();
    const startIso = normalizeIsoDate(p?.planning?.startDate || p?._startYearRaw);
    const endIso = normalizeIsoDate(p?.planning?.endDate || p?._endYearRaw);
    const startYear = parseYear(startIso) || Number(p?.planning?.startYear || 0) || null;
    const endYear = parseYear(endIso) || Number(p?.planning?.endYear || 0) || null;
    return {
      id: isEditMode ? String(getEl("goal-id")?.value || "").trim() : "",
      name: String(p.goal || "").trim(),
      category: String(p.categoryCode || "").trim(),
      ownerId: String(p.ownerId || "").trim(),
      owner: resolveUserName(p.ownerId || ""),
      ownerDisplayName: resolveUserName(p.ownerId || ""),
      status: String(p.statusCode || "").trim(),
      priority: String(p.priorityCode || "").trim(),
      statement: String(p.goalStatement || "").trim(),
      strategyPeriodId: String(p?.planning?.strategyPeriodId || "").trim() || null,
      planningHorizonStart: startIso || (startYear ? toStartDateIso(startYear) : null),
      planningHorizonEnd: endIso || (endYear ? toEndDateIso(endYear) : null),
      startYear,
      endYear,
      entityScope: String(p?.planning?.relatedEntityScope || "").trim(),
      changeLogRef: String(p?.planning?.changeLogRef || "").trim(),
      scopeMode: String(p?.companyScope?.scopeModeCode || "").trim(),
      appliesToSelectedCompaniesFlag: Boolean(p?.companyScope?.appliesToSelectedCompaniesFlag),
      appliesToAllCompaniesFlag: Boolean(p?.companyScope?.appliesToAllCompaniesFlag),
      primaryCompanyId: String(p?.companyScope?.primaryCompanyId || "").trim() || null,
      applicableCompanyIds: resolveCompanyIds(p?.companyScope?.applicableCompanyIds || []),
      relatedEntityScopeSummary: String(p?.companyScope?.relatedEntityScopeSummary || "").trim(),
      yearlyBudgets: (p.yearlyBudgets || []).map((b) => ({
        year: Number(b.year),
        revenueTarget: b.revenueTarget ?? null,
        ebitdaTarget: b.ebitdaTarget ?? null,
        capexEnvelope: b.capexEnvelope ?? null,
        opexEnvelope: b.opexEnvelope ?? null,
        savingsTarget: b.savingsTarget ?? null,
        fundingPoolEnvelope: b.fundingPoolEnvelope ?? b.fundingPool ?? null,
        fundingPool: b.fundingPoolEnvelope ?? b.fundingPool ?? null,
        commentary: String(b.commentary || "").trim() || null
      })),
      metrics: (p.metrics || []).map((m, i) => ({
        id: String(m.metricDefId || m.metricAssignmentId || `gm-${i + 1}`),
        metricAssignmentId: String(m.metricAssignmentId || "").trim(),
        metricDefId: String(m.metricDefId || "").trim(),
        metricName: String(m.metricName || "").trim(),
        metricType: String(m.metricTypeCode || "").trim(),
        baselineValue: m.baselineValue ?? null,
        targetValue: m.targetValue ?? null,
        unitOfMeasure: String(m.unitOfMeasureCode || "").trim(),
        aggregationMethod: String(m.aggregationMethodCode || "").trim(),
        polarityCode: String(m.polarityCode || "").trim(),
        thresholdModelCode: String(m.thresholdModelCode || "").trim(),
        reportingFrequencyCode: String(m.reportingFrequencyCode || "").trim(),
        cascadeMetric: m.cascadeMetric !== false,
        metricOrigin: String(m.metricOrigin || "Local").trim() || "Local",
        metricRole: String(m.metricRole || "Strategic").trim() || "Strategic",
        restrictionMode: String(m.restrictionMode || "GoalGovernedStructure").trim() || "GoalGovernedStructure",
        rollupEligible: m.rollupEligible !== false,
        yearlyValues: (m.yearlyValues || []).map((y) => ({
          year: Number(y.year),
          targetValue: y.targetValue ?? null,
          actualValue: y.actualValue ?? null,
          forecastValue: y.forecastValue ?? null,
          thresholdMin: y.thresholdMin ?? null,
          thresholdMax: y.thresholdMax ?? null,
          commentary: String(y.commentary || "").trim() || null,
          thresholdCommentary: String(y.thresholdCommentary || y.commentary || "").trim() || null
        })),
        sortOrder: Number(m.sortOrder || (i + 1)),
        metricBindingStatus: String(m.metricBindingStatus || "Bound")
      })),
      decisionReference: String(p?.governance?.decisionReference || "").trim() || null,
      evidenceReference: String(p?.governance?.evidenceLink || "").trim() || null,
      sourceTemplateType: String(p.creationModeCode || "").trim() || null,
      sourceTemplateId: String(p.sourceTemplateId || "").trim() || null,
      sourceTemplateVersion: p.sourceTemplateVersion ?? null,
      sourceBlueprintPackId: String(p.sourceBlueprintPackId || "").trim() || null,
      saveAsTemplate: Boolean(p.saveAsTemplate),
      templateSave: p.templateSave || null,
      version: currentVersion || 1
    };
  }

  async function fetchGoalForEdit(item) {
    const fallback = item || {};
    const id = String(fallback.id || "").trim();
    if (!id) return fallback;
    try {
      const detail = await window.strategyGoalsApi.get(id);
      const goal = detail?.goal || detail?.Goal || detail;
      if (goal && typeof goal === "object") return goal;
    } catch (_) { }
    return fallback;
  }

  function validate(payload) {
    const errors = [];
    if (!payload.goal) errors.push("Goal is required.");
    if (!payload.categoryCode) errors.push("Category is required.");
    if (!payload.ownerId) errors.push("Owner is required.");
    if (!payload.statusCode) errors.push("Status is required.");
    if (!payload.priorityCode) errors.push("Priority is required.");
    if (!payload.goalStatement) errors.push("Goal Statement is required.");
    const startIso = normalizeIsoDate(payload._startYearRaw);
    const endIso = normalizeIsoDate(payload._endYearRaw);
    const start = parseYear(startIso);
    const end = parseYear(endIso);
    if (!startIso) errors.push("Start Date is required.");
    if (!endIso) errors.push("End Date is required.");
    if (startIso && endIso && endIso < startIso) errors.push("End Date must be on or after Start Date.");
    const selectedStrategyPeriodId = String(payload?.planning?.strategyPeriodId || payload?.strategyPeriodId || "").trim();
    if (!selectedStrategyPeriodId) {
      errors.push("Strategy Period is required.");
    } else {
      const selectedPeriod = strategyPeriodsById.get(selectedStrategyPeriodId) || activeStrategyPeriods.find((x) => String(x.id || "").trim() === selectedStrategyPeriodId) || null;
      if (!selectedPeriod && !(isEditMode && selectedStrategyPeriodId === initialStrategyPeriodId)) {
        errors.push("Select an Active Strategy Period.");
      } else if (selectedPeriod) {
        const bounds = strategyPeriodDateBounds(selectedPeriod);
        if (bounds && startIso && (startIso < bounds.minIso || startIso > bounds.maxIso)) {
          errors.push(`Start Date must be within Strategy Period range ${bounds.minIso} to ${bounds.maxIso}.`);
        }
        if (bounds && endIso && (endIso < bounds.minIso || endIso > bounds.maxIso)) {
          errors.push(`End Date must be within Strategy Period range ${bounds.minIso} to ${bounds.maxIso}.`);
        }
        if (bounds && startIso && endIso && (startIso < bounds.minIso || endIso > bounds.maxIso)) {
          errors.push("Goal horizon cannot exceed Strategy Period horizon.");
        }
        const periodCompanyId = String(selectedPeriod.companyId || "").trim();
        if (periodCompanyId) {
          const scopeIds = new Set(
            [payload?.companyScope?.primaryCompanyId]
              .concat(payload?.companyScope?.applicableCompanyIds || [])
              .map((x) => String(x || "").trim())
              .filter(Boolean)
          );
          if (scopeIds.size > 0 && !scopeIds.has(periodCompanyId)) {
            errors.push("Goal scope must remain compatible with selected Strategy Period scope.");
          }
        }
      }
    }
    const scopeMode = payload.companyScope?.scopeModeCode || "";
    const applicable = payload.companyScope?.applicableCompanyIds || [];
    if (!scopeMode) errors.push("Applicability Mode is required.");
    if (scopeMode === "MultiCompany" && !applicable.length) errors.push("At least one Applicable Company is required for selected-company applicability.");
    if (scopeMode === "Enterprise" && applicable.length) errors.push("Applicable Companies must be empty for Enterprise applicability.");
    if (!isValidAbsoluteUrl(payload.governance?.evidenceLink || "")) errors.push("Evidence Link must be a valid URL.");
    const mode = String(payload.creationModeCode || "");
    if (mode === "Template" && !String(payload.sourceTemplateId || "").trim()) {
      errors.push("Choose a Goal template when Creation mode is Template.");
    }
    if ((mode === "BlueprintPack" || mode === "Pack") && !String(payload.sourceBlueprintPackId || "").trim()) {
      errors.push("Choose a Blueprint pack when Creation mode is Pack.");
    }
    const metricValidationRows = buildMetricValidationRows(payload, start, end);
    metricValidationRows.forEach((row) => {
      row.messages.forEach((message) => errors.push(`${row.label}: ${message}`));
    });
    const bud = payload.yearlyBudgets || [];
    if (start && end && end >= start) {
      const expected = end - start + 1;
      if (bud.length !== expected) {
        errors.push(`Goal yearly budget must include exactly ${expected} row(s), one per year from ${start} through ${end}.`);
      } else {
        const byYear = new Set(bud.map((x) => Number(x.year)));
        for (let year = start; year <= end; year++) {
          if (!byYear.has(year)) errors.push(`Goal yearly budget is missing year ${year}.`);
        }
        if (byYear.size !== bud.length) errors.push("Goal yearly budget has duplicate years.");
      }
    }
    if (payload.saveAsTemplate && !String(payload.templateSave?.templateName || "").trim()) {
      errors.push("Template Name is required when Save as Template is checked.");
    }
    if ((payload.statusCode || "").toLowerCase() === "active") {
      if ((payload.metrics || []).length < 1) errors.push("At least one metric row is required before Active.");
    }
    return errors;
  }

  function buildMetricValidationRows(payload, startYear, endYear) {
    const originsOk = ["local", "inherited"];
    const rolesOk = ["strategic"];
    const restrOk = ["goalgovernedstructure", "localeditable", "parentgovernedstructure"];
    return (payload.metrics || []).map((m, i) => {
      const label = String(m.metricName || "").trim() || `Metric row ${i + 1}`;
      const messages = [];
      const selectors = new Set();
      if (!String(m.metricName || "").trim()) {
        messages.push("Goal Metric is required.");
        selectors.add(".metric-name");
      }
      if (!String(m.metricTypeCode || "").trim()) {
        messages.push("Goal Metric Type is required.");
        selectors.add(".metric-type");
      }
      if (!String(m.unitOfMeasureCode || "").trim()) {
        messages.push("Unit of Measure is required.");
        selectors.add(".metric-unit");
      }
      if (!String(m.aggregationMethodCode || "").trim()) {
        messages.push("Aggregation Method is required.");
        selectors.add(".metric-aggregation");
      }
      if (!String(m.polarityCode || "").trim()) {
        messages.push("Direction / Polarity is required.");
        selectors.add(".metric-polarity");
      }
      if (!String(m.thresholdModelCode || "").trim()) {
        messages.push("Threshold Model is required.");
        selectors.add(".metric-threshold-model");
      }
      if (!String(m.reportingFrequencyCode || "").trim()) {
        messages.push("Reporting Frequency is required.");
        selectors.add(".metric-reporting-frequency");
      }
      if (!originsOk.includes(String(m.metricOrigin || "").toLowerCase())) {
        messages.push("Metric Origin must be Local or Inherited.");
        selectors.add(".metric-origin");
      }
      if (!rolesOk.includes(String(m.metricRole || "").toLowerCase())) {
        messages.push("Metric Role must be Strategic.");
        selectors.add(".metric-role");
      }
      if (!restrOk.includes(String(m.restrictionMode || "").toLowerCase())) {
        messages.push("Restriction Mode is invalid.");
        selectors.add(".metric-restriction");
      }
      const years = (m.yearlyValues || []).map((x) => Number(x.year)).filter((x) => Number.isInteger(x));
      if (!years.length) {
        messages.push("Yearly Plan is empty.");
        selectors.add(".metric-year-table");
      } else if (startYear && endYear) {
        const missingYears = [];
        for (let year = startYear; year <= endYear; year++) {
          if (!years.includes(year)) missingYears.push(year);
        }
        if (missingYears.length) {
          messages.push(`Yearly Plan missing year(s): ${missingYears.join(", ")}.`);
          selectors.add(".metric-year-table");
        }
        const outOfRangeYears = years.filter((y) => y < startYear || y > endYear);
        if (outOfRangeYears.length) {
          messages.push(`Yearly Plan contains out-of-range year(s): ${[...new Set(outOfRangeYears)].join(", ")}.`);
          selectors.add(".metric-year-table");
        }
      }
      if (years.length) {
        const duplicateYears = years.filter((year, idx) => years.indexOf(year) !== idx);
        if (duplicateYears.length) {
          messages.push(`Duplicate yearly rows found: ${[...new Set(duplicateYears)].join(", ")}.`);
          selectors.add(".metric-year-table");
        }
      }
      const yearlyRows = Array.isArray(m.yearlyValues) ? m.yearlyValues : [];
      if (yearlyRows.length) {
        const yearsMissingTarget = yearlyRows
          .filter((x) => Number.isInteger(Number(x.year)) && (x.targetValue === null || x.targetValue === undefined || Number.isNaN(Number(x.targetValue))))
          .map((x) => Number(x.year));
        if (yearsMissingTarget.length) {
          messages.push(`Target Value is required for year(s): ${yearsMissingTarget.join(", ")}.`);
          selectors.add(".metric-year-table");
          selectors.add(".metric-year-target");
        }
      }
      return { index: i, label, messages, selectors: [...selectors] };
    });
  }

  function clearMetricCardErrors() {
    Array.from(metricHost?.querySelectorAll(".metric-row") || []).forEach((row) => {
      row.classList.remove("metric-row-error");
      row.querySelectorAll(".metric-field-invalid").forEach((el) => el.classList.remove("metric-field-invalid"));
      row.querySelectorAll(".is-invalid").forEach((el) => el.classList.remove("is-invalid"));
      const box = row.querySelector(".metric-card-error");
      if (box) {
        box.textContent = "";
        box.classList.add("d-none");
        box.style.display = "";
      }
    });
  }

  function applyMetricCardErrors(payload) {
    clearMetricCardErrors();
    const startYear = parseYear(payload?._startYearRaw);
    const endYear = parseYear(payload?._endYearRaw);
    const rows = buildMetricValidationRows(payload || {}, startYear, endYear);
    const metricEls = Array.from(metricHost?.querySelectorAll(".metric-row") || []);
    let openedInvalidRow = false;
    rows.forEach((entry) => {
      if (!entry.messages.length) return;
      const rowEl = metricEls[entry.index];
      if (!rowEl) return;
      rowEl.classList.add("metric-row-error");
      if (!openedInvalidRow) {
        const metricsSection = document.getElementById("goal-sec-metrics");
        if (metricsSection) metricsSection.open = true;
        collapseOtherMetrics(rowEl);
        setMetricExpanded(rowEl, true);
        const selectorsText = (entry.selectors || []).join(" ");
        if (selectorsText.includes("metric-year")) activateMetricTab(rowEl, "yearly");
        else if (selectorsText.includes(".metric-cascade") || selectorsText.includes(".metric-origin") || selectorsText.includes(".metric-role") || selectorsText.includes(".metric-restriction") || selectorsText.includes(".metric-rollup")) activateMetricTab(rowEl, "governance");
        else activateMetricTab(rowEl, "definition");
        openedInvalidRow = true;
      }
      entry.selectors.forEach((selector) => {
        rowEl.querySelectorAll(selector).forEach((el) => {
          el.classList.add("is-invalid");
          const host = el.closest(".col-12, .col-lg-6, td, .metric-year-wrap, .goal-metric-band");
          if (host) host.classList.add("metric-field-invalid");
        });
      });
      const box = rowEl.querySelector(".metric-card-error");
      if (!box) return;
      box.innerHTML = `<strong>${entry.label}:</strong> ${entry.messages.join(" ")}`;
      box.classList.remove("d-none");
      box.style.display = "block";
    });
  }

  function sectionTitle(sectionId) {
    const titles = {
      "goal-sec-identity": "Strategic Identity",
      "goal-sec-planning": "Planning & Horizon",
      "goal-sec-company": "Company Scope",
      "goal-sec-metrics": "Strategic KPI",
      "goal-sec-budget": "Goal Yearly Budget",
      "goal-sec-template-options": "Template Options",
      "goal-sec-governance": "Governance & Traceability"
    };
    return titles[sectionId] || "Form Section";
  }

  function buildErrorShortcuts(fieldMap) {
    if (!(fieldMap instanceof Map) || fieldMap.size === 0) return "";
    const seenSections = new Set();
    const links = [];
    fieldMap.forEach((_, fieldId) => {
      const sectionId = sectionByField[fieldId];
      if (!sectionId || seenSections.has(sectionId)) return;
      seenSections.add(sectionId);
      links.push(
        `<button type="button" class="goal-error-jump btn btn-sm btn-outline-danger" data-section-id="${sectionId}" data-field-id="${fieldId}">${sectionTitle(sectionId)}</button>`
      );
    });
    if (!links.length) return "";
    return `<div class="goal-error-shortcuts mt-2"><span class="small me-2">Go to:</span>${links.join("")}</div>`;
  }

  function mergeFieldMaps(primary, fallback) {
    const out = new Map();
    (primary instanceof Map ? primary : new Map()).forEach((v, k) => out.set(k, v));
    (fallback instanceof Map ? fallback : new Map()).forEach((v, k) => {
      if (!out.has(k)) out.set(k, v);
    });
    return out;
  }

  function inferFieldMapFromMessages(messages, payload) {
    const out = new Map();
    const list = (messages || []).map((x) => String(x || "").toLowerCase());
    list.forEach((text) => {
      if (text.includes("metric")) out.set("goal-metrics-editor", "Check metric definition/yearly plan fields.");
      if (text.includes("budget") || text.includes("funding") || text.includes("capex") || text.includes("opex")) out.set("goal-budget-year-table", "Check yearly budget rows.");
      if (text.includes("scope mode")) out.set("goal-scope-mode", "Applicability Mode is required.");
      if (text.includes("applicable compan")) out.set("goal-applicable-companies", "Applicable Companies are required.");
      if (text.includes("strategy period")) out.set("goal-strategy-period", "Strategy Period selection is invalid.");
      if (text.includes("start year") || text.includes("start date")) out.set("goal-planning-start-year", "Start Date is required.");
      if (text.includes("end year") || text.includes("end date")) out.set("goal-planning-end-year", "End Date is required.");
      if (text.includes("owner")) out.set("goal-owner", "Owner is required.");
      if (text.includes("category")) out.set("goal-category", "Category is required.");
      if (text.includes("goal statement")) out.set("goal-statement", "Goal Statement is required.");
      if (text.includes("template")) out.set("goal-template-save-name", "Template selection/name is required.");
      if (text.includes("evidence")) out.set("goal-evidence-reference", "Evidence Link is invalid or missing.");
    });
    if (!out.size) {
      const payloadMap = fieldErrorMap(payload || collectCreateRequest());
      if (payloadMap.size) return payloadMap;
    }
    return out;
  }

  function enrichStrategyPeriodBoundaryMessage(message, payload) {
    const text = String(message || "").trim();
    if (!text) return text;
    const selectedStrategyPeriodId = String(payload?.planning?.strategyPeriodId || payload?.strategyPeriodId || "").trim();
    if (!selectedStrategyPeriodId) return text;
    const selectedPeriod =
      strategyPeriodsById.get(selectedStrategyPeriodId) ||
      activeStrategyPeriods.find((x) => String(x.id || "").trim() === selectedStrategyPeriodId) ||
      null;
    const bounds = strategyPeriodDateBounds(selectedPeriod);
    if (!bounds) return text;
    const startDmy = formatIsoToDmy(bounds.minIso);
    const endDmy = formatIsoToDmy(bounds.maxIso);
    const lc = text.toLowerCase();
    if (lc.includes("start date must be on or after the strategy period start date")) {
      return `${text} (Strategy Period Start: ${startDmy})`;
    }
    if (lc.includes("end date must be on or before the strategy period end date")) {
      return `${text} (Strategy Period End: ${endDmy})`;
    }
    return text;
  }

  function showErrors(errors, fieldMap) {
    if (!errors.length) {
      errorEl.classList.add("d-none");
      errorEl.textContent = "";
      return;
    }
    errorEl.classList.remove("d-none");
    errorEl.innerHTML = `<strong>Please fix the following:</strong><ul class="mb-0">${errors.map((e) => `<li>${e}</li>`).join("")}</ul>${buildErrorShortcuts(fieldMap)}`;
    errorEl.querySelectorAll(".goal-error-jump").forEach((btn) => {
      btn.addEventListener("click", () => {
        const section = document.getElementById(btn.dataset.sectionId || "");
        if (section) section.open = true;
        const field = getEl(btn.dataset.fieldId || "");
        const target = field || section;
        target?.scrollIntoView?.({ behavior: "smooth", block: "center" });
        if (field && typeof field.focus === "function") field.focus();
      });
    });
    const e0 = errors.join(" ").toLowerCase();
    if (e0.includes("budget")) {
      const b = document.getElementById("goal-sec-budget");
      if (b) b.open = true;
    }
    if (e0.includes("template name")) {
      const t = document.getElementById("goal-sec-template-options");
      if (t) t.open = true;
    }
  }

  function fieldErrorMap(payload) {
    const out = new Map();
    if (!payload.goal) out.set("goal-name", "Goal is required.");
    if (!payload.categoryCode) out.set("goal-category", "Category is required.");
    if (!payload.ownerId) out.set("goal-owner", "Owner is required.");
    if (!payload.statusCode) out.set("goal-status", "Status is required.");
    if (!payload.priorityCode) out.set("goal-priority", "Priority is required.");
    if (!String(payload.goalStatement || "").trim()) out.set("goal-statement", "Goal Statement is required.");
    const startIso = normalizeIsoDate(payload._startYearRaw);
    const endIso = normalizeIsoDate(payload._endYearRaw);
    const start = parseYear(startIso);
    const end = parseYear(endIso);
    if (!startIso) out.set("goal-planning-start-year", "Start Date is required.");
    if (!endIso) out.set("goal-planning-end-year", "End Date is required.");
    if (startIso && endIso && endIso < startIso) out.set("goal-planning-end-year", "End Date must be on or after Start Date.");
    const selectedStrategyPeriodId = String(payload?.planning?.strategyPeriodId || payload?.strategyPeriodId || "").trim();
    if (!selectedStrategyPeriodId) {
      out.set("goal-strategy-period", "Strategy Period is required.");
    } else {
      const selectedPeriod = strategyPeriodsById.get(selectedStrategyPeriodId) || activeStrategyPeriods.find((x) => String(x.id || "").trim() === selectedStrategyPeriodId) || null;
      if (!selectedPeriod) {
        if (!(isEditMode && selectedStrategyPeriodId === initialStrategyPeriodId)) {
          out.set("goal-strategy-period", "Select an Active Strategy Period.");
        }
      } else {
        const bounds = strategyPeriodDateBounds(selectedPeriod);
        if (bounds && startIso && (startIso < bounds.minIso || startIso > bounds.maxIso)) {
          out.set("goal-planning-start-year", `Start Date must be within Strategy Period range ${formatIsoToDmy(bounds.minIso)} to ${formatIsoToDmy(bounds.maxIso)}.`);
        }
        if (bounds && endIso && (endIso < bounds.minIso || endIso > bounds.maxIso)) {
          out.set("goal-planning-end-year", `End Date must be within Strategy Period range ${formatIsoToDmy(bounds.minIso)} to ${formatIsoToDmy(bounds.maxIso)}.`);
        }
        if (bounds && startIso && endIso && (startIso < bounds.minIso || endIso > bounds.maxIso)) {
          out.set("goal-planning-end-year", "Goal horizon cannot exceed Strategy Period horizon.");
        }
        const periodCompanyId = String(selectedPeriod.companyId || "").trim();
        if (periodCompanyId) {
          const scopeIds = new Set(
            [payload?.companyScope?.primaryCompanyId]
              .concat(payload?.companyScope?.applicableCompanyIds || [])
              .map((x) => String(x || "").trim())
              .filter(Boolean)
          );
          if (scopeIds.size > 0 && !scopeIds.has(periodCompanyId)) {
            out.set("goal-related-entity-scope-summary", "Goal scope must remain compatible with selected Strategy Period scope.");
          }
        }
      }
    }
    const scopeMode = payload.companyScope?.scopeModeCode || "";
    const applicable = payload.companyScope?.applicableCompanyIds || [];
    if (!scopeMode) out.set("goal-scope-mode", "Applicability Mode is required.");
    if (scopeMode === "MultiCompany" && !applicable.length) out.set("goal-applicable-companies", "Applicable Companies are required for selected-company applicability.");
    if (scopeMode === "Enterprise" && applicable.length) out.set("goal-applicable-companies", "Applicable Companies must be empty for Enterprise applicability.");
    if (!isValidAbsoluteUrl(payload.governance?.evidenceLink || "")) out.set("goal-evidence-reference", "Must be a valid URL.");
    if (payload.saveAsTemplate && !String(payload.templateSave?.templateName || "").trim()) {
      out.set("goal-template-save-name", "Template name is required.");
    }
    const mode = String(payload.creationModeCode || "");
    if (mode === "Template" && !String(payload.sourceTemplateId || "").trim()) {
      out.set("goal-id", "Choose a Goal template when Creation mode is Template.");
    }
    if ((mode === "BlueprintPack" || mode === "Pack") && !String(payload.sourceBlueprintPackId || "").trim()) {
      out.set("goal-id", "Choose a Blueprint pack when Creation mode is Pack.");
    }
    const startYear = parseYear(payload._startYearRaw);
    const endYear = parseYear(payload._endYearRaw);
    const metricRows = payload.metrics || [];
    const hasMetricShapeError = metricRows.some((m) =>
      !m.metricName || !m.metricTypeCode || !m.unitOfMeasureCode || !m.aggregationMethodCode || !m.polarityCode || !m.thresholdModelCode || !m.reportingFrequencyCode);
    const hasMetricYearsError = metricRows.some((m) => {
      const years = (m.yearlyValues || []).map((x) => Number(x.year)).filter((x) => Number.isInteger(x));
      if (!years.length) return true;
      if (!(startYear && endYear)) return false;
      for (let year = startYear; year <= endYear; year++) {
        if (!years.includes(year)) return true;
      }
      return false;
    });
    if (((payload.statusCode || "").toLowerCase() === "active" && metricRows.length < 1) || hasMetricShapeError || hasMetricYearsError) {
      const metricIssues = buildMetricValidationRows(payload, startYear, endYear).filter((x) => x.messages.length > 0);
      const hint = metricIssues.length
        ? `Check "${metricIssues[0].label}" — ${metricIssues[0].messages[0]}`
        : "Complete metric definition fields (name/type/unit/aggregation) and yearly plan rows.";
      out.set("goal-metrics-editor", hint);
    }
    if (start && end && end >= start) {
      const bud = payload.yearlyBudgets || [];
      const expected = end - start + 1;
      if (bud.length !== expected || bud.some((x) => !Number.isInteger(Number(x.year)))) {
        out.set("goal-budget-year-table", `Yearly budget must include one row per year (${start}–${end}).`);
      } else {
        const byYear = new Set(bud.map((x) => Number(x.year)));
        for (let year = start; year <= end; year++) {
          if (!byYear.has(year)) {
            out.set("goal-budget-year-table", `Yearly budget must include year ${year}.`);
            break;
          }
        }
        if (byYear.size !== bud.length) out.set("goal-budget-year-table", "Yearly budget rows must have unique years.");
      }
    }
    return out;
  }

  function highlightErrorSections(map) {
    const sectionIds = [...new Set(Object.values(sectionByField))];
    sectionIds.forEach((id) => {
      const section = document.getElementById(id);
      if (!section) return;
      section.classList.remove("es-goal-section-error");
    });
    map.forEach((_, fieldId) => {
      const sectionId = sectionByField[fieldId];
      if (!sectionId) return;
      const section = document.getElementById(sectionId);
      if (section) section.classList.add("es-goal-section-error");
    });
  }

  function applyFieldErrors(payload, map = fieldErrorMap(payload)) {
    fieldIds.forEach((id) => window.enterpriseModalFormUtils?.clearFieldError?.(getEl(id)));
    map.forEach((message, id) => window.enterpriseModalFormUtils?.setFieldError?.(getEl(id), message));
    applyMetricCardErrors(payload);
    highlightErrorSections(map);
    const firstErrorFieldId = map.keys().next().value;
    if (firstErrorFieldId) {
      const sectionId = sectionByField[firstErrorFieldId];
      const section = sectionId ? document.getElementById(sectionId) : null;
      if (section) section.open = true;
      const target = getEl(firstErrorFieldId) || section;
      target?.scrollIntoView?.({ behavior: "smooth", block: "center" });
    }
  }

  function applyValidation() {
    const payload = collectCreateRequest();
    if (!hasSubmitAttempt) {
      fieldIds.forEach((id) => window.enterpriseModalFormUtils?.clearFieldError?.(getEl(id)));
      clearMetricCardErrors();
      highlightErrorSections(new Map());
      if (!isDirty) showErrors([]);
      saveBtn.disabled = false;
      return;
    }
    const map = fieldErrorMap(payload);
    applyFieldErrors(payload, map);
    const errors = validate(payload);
    const inferredMap = inferFieldMapFromMessages(errors, payload);
    const finalMap = mergeFieldMaps(map, inferredMap);
    const finalErrors = errors.length ? errors : [...new Set(Array.from(finalMap.values()).filter(Boolean))];
    showErrors(finalErrors, finalMap);
    saveBtn.disabled = false;
  }

  function getCell(item, key) {
    const startYear = fromDateToYear(item.planningHorizonStart);
    const endYear = fromDateToYear(item.planningHorizonEnd);
    if (key === "id") return item.id || "";
    if (key === "name") return item.name || "";
    if (key === "category") return item.category || "-";
    if (key === "owner") return resolveUserName(item.ownerDisplayName || item.ownerId || item.owner) || "-";
    if (key === "status") return `<span class="badge bg-label-info">${item.status || "-"}</span>`;
    if (key === "priority") return item.priority || "-";
    if (key === "scopeMode") return toUiScopeMode(item.scopeMode || "Enterprise");
    if (key === "primaryCompanyId") return companyLabelById(item.primaryCompanyId) || "-";
    if (key === "applicableCompanyIds") return (item.applicableCompanyIds || []).map(companyLabelById).join(", ") || "-";
    if (key === "startYear") return startYear || "-";
    if (key === "endYear") return endYear || "-";
    if (key === "metricCount") return String((item.metrics || []).length);
    if (key === "entityScope") return item.entityScope || "-";
    if (key === "changeLogRef") return item.changeLogRef || "-";
    if (key === "version") return String(item.version ?? 0);
    if (key === "actions") return window.enterpriseRowActionsMenu?.render?.(item.id, [
      { action: "view", label: "View", href: `/management-governance/enterprise-strategy-business-performance/goals/${encodeURIComponent(item.id)}` },
      { action: "edit", label: "Edit" },
      { action: "duplicate", label: "Duplicate" },
      { action: "archive", label: "Archive / Delete" },
      { divider: true },
      { action: "governance", label: "Open governance" },
      { action: "exportRow", label: "Export row" }
    ]) || "";
    return "";
  }

  function getSortValue(item, key) {
    if (key === "startYear") return Number(fromDateToYear(item.planningHorizonStart) || 0);
    if (key === "endYear") return Number(fromDateToYear(item.planningHorizonEnd) || 0);
    if (key === "metricCount") return (item.metrics || []).length;
    if (key === "applicableCompanyIds") return (item.applicableCompanyIds || []).join(", ");
    return item[key] ?? "";
  }

  function getExportValue(item, key) {
    if (key === "startYear") return fromDateToYear(item.planningHorizonStart) || "";
    if (key === "endYear") return fromDateToYear(item.planningHorizonEnd) || "";
    if (key === "metricCount") return (item.metrics || []).length;
    if (key === "status") return item.status || "";
    return item[key] ?? "";
  }

  function render(items) {
    tableBody.innerHTML = "";
    const cols = tableControls?.getVisibleColumns?.() || fallbackColumns;
    const hdr = headerRow || document.querySelector("#goals-table thead tr");
    if (hdr) {
      hdr.innerHTML =
        `<th class="text-center" style="width:42px;"><input type="checkbox" id="goal-select-all" aria-label="Select all visible rows" ${items.length && items.every((item) => selectedGoalIds.has(String(item.id || ""))) ? "checked" : ""} /></th>` +
        cols.map((c) => {
          if (c.key === "actions") return `<th data-col-key="${c.key}" class="text-end es-row-actions-col"><span class="es-table-head-label">${c.label}</span></th>`;
          return `<th data-col-key="${c.key}"><span class="es-col-drag-handle me-1" title="Drag to reorder">⋮⋮</span><button type="button" class="btn btn-link btn-sm p-0 text-decoration-none es-table-head-label goal-sort" data-key="${c.key}">${c.label}${tableControls?.sortIndicator?.(c.key) || ""}</button></th>`;
        }).join("");
    }

    items.forEach((item) => {
      const tr = document.createElement("tr");
      const itemId = String(item.id || "");
      tr.innerHTML =
        `<td class="text-center"><input type="checkbox" class="goal-row-select" data-id="${itemId}" aria-label="Select goal ${itemId}" ${selectedGoalIds.has(itemId) ? "checked" : ""} /></td>` +
        cols.map((c) => `<td class="${c.key === "actions" ? "text-end es-row-actions-col" : ""}">${getCell(item, c.key)}</td>`).join("");
      tr.querySelector(".goal-row-select")?.addEventListener("change", (event) => {
        if (event.target.checked) selectedGoalIds.add(itemId);
        else selectedGoalIds.delete(itemId);
        updateBulkActionsState();
        const selectAll = document.getElementById("goal-select-all");
        if (selectAll) {
          selectAll.checked = items.length > 0 && items.every((row) => selectedGoalIds.has(String(row.id || "")));
        }
      });
      tr.querySelectorAll(".es-row-action-item").forEach((el) => {
        el.addEventListener("click", async (event) => {
          const action = String(el.dataset.action || "");
          if (!action || action === "view") return;
          event.preventDefault();
          if (action === "edit") {
            const full = await fetchGoalForEdit(item);
            return openEditor(full);
          }
          if (action === "duplicate") {
            const full = await fetchGoalForEdit(item);
            const clone = structuredClone(full || item);
            clone.id = "";
            clone.name = `${item.name || ""} (Copy)`.trim();
            return openEditor(clone);
          }
          if (action === "archive") {
            try {
              await window.strategyGoalsApi.archive(item.id, item.version || 0);
              await load();
            } catch (err) {
              errorEl.textContent = window.enterpriseStrategyUi.getErrorMessage(err, "Archive failed");
            }
            return;
          }
          if (action === "governance") {
            document.getElementById("goal-gov-id").value = item.id || "";
            document.getElementById("goal-gov-decision").value = item.decisionReference || "";
            document.getElementById("goal-gov-evidence").value = item.evidenceReference || "";
            document.getElementById("goal-gov-version").value = String(item.version ?? 0);
            governanceModal?.show();
            return;
          }
          if (action === "exportRow") {
            window.enterpriseWorkbookIo?.exportCsv?.("goal_row.csv", toGoalSheetRows([item]));
          }
        });
      });
      tableBody.appendChild(tr);
    });
    if (!items.length) {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td colspan="${cols.length + 1}" class="text-center text-muted py-3">No goals found for the current filters.</td>`;
      tableBody.appendChild(tr);
    }
    document.getElementById("goal-select-all")?.addEventListener("change", (event) => {
      if (event.target.checked) items.forEach((item) => selectedGoalIds.add(String(item.id || "")));
      else items.forEach((item) => selectedGoalIds.delete(String(item.id || "")));
      updateBulkActionsState();
      renderFiltered(false);
    });
    (hdr || document).querySelectorAll(".goal-sort").forEach((btn) => btn.addEventListener("click", () => tableControls?.cycleSort?.(btn.dataset.key)));
    window.enterpriseTablePageUtils?.bindHeaderColumnDrag?.(hdr, {
      onReorder: (fromKey, toKey) => tableControls?.moveColumnTo?.(fromKey, toKey)
    });
  }

  async function load() {
    await workbook.ensureLookupsLoaded?.();
    await workbook.ensureUsersLoaded?.();
    await workbook.ensureCompaniesLoaded?.();
    metricCatalogByName = new Map();
    try {
      const kpis = await window.strategyKpisApi?.list?.();
      const items = kpis?.items || [];
      items.forEach((kpi) => {
        const name = String(kpi?.name || "").trim().toLowerCase();
        if (!name) return;
        metricCatalogByName.set(name, {
          id: String(kpi?.id || ""),
          unitOfMeasure: String(kpi?.unitOfMeasure || ""),
          aggregationMethod: String(kpi?.aggregationMethod || ""),
          thresholdModel: String(kpi?.thresholdModel || ""),
          reportingFrequency: String(kpi?.reportingFrequency || ""),
          polarity: String(kpi?.polarity || "")
        });
      });
    } catch (_) { }
    let items = [];
    try {
      const data = await window.strategyGoalsApi.list();
      items = data?.items || [];
    } catch (_) {
      items = [];
    }
    const statusOptions = nonEmpty(uniq(items.map((x) => x.status)), nonEmpty(workbook.lifecycleStatus, ["Draft", "Active", "On Hold", "Archived"]));
    const categoryOptions = nonEmpty(workbook.goalObjectiveTypes, uniq(items.map((x) => x.category)));
    const priorityOptions = nonEmpty(workbook.priorities, uniq(items.map((x) => x.priority)));
    cachedItems = items;
    const ownerEl = document.getElementById("goal-owner");
    if (ownerEl) {
      workbook.fillUserSelect?.(ownerEl, { placeholder: "Select owner" });
    }
    workbook.fillSelect?.(filters.category, categoryOptions, { placeholder: "Category" });
    workbook.fillUserSelect?.(filters.owner, { placeholder: "Owner" });
    workbook.fillSelect?.(filters.status, statusOptions, { placeholder: "Status" });
    workbook.fillSelect?.(filters.priority, priorityOptions, { placeholder: "Priority" });
    workbook.fillSelect?.(filters.scopeMode, [
      { value: "Enterprise", label: "Enterprise" },
      { value: "AppliesToSelectedCompanies", label: "AppliesToSelectedCompanies" }
    ], { placeholder: "Applicability Mode" });
    workbook.fillDatalist?.(document.getElementById("goal-filter-company-list"), (workbook.companyOptions?.() || []).map((x) => x.label));
    const categoryEl = document.getElementById("goal-category");
    const priorityEl = document.getElementById("goal-priority");
    const scopeEl = document.getElementById("goal-entity-scope");
    workbook.fillSelect?.(categoryEl, categoryOptions, { placeholder: "Select category" });
    workbook.fillSelect?.(document.getElementById("goal-status"), statusOptions, { placeholder: "Select status", defaultValue: "Active" });
    workbook.fillSelect?.(priorityEl, priorityOptions, { placeholder: "Select priority", defaultValue: "Medium" });
    workbook.fillSelect?.(document.getElementById("goal-scope-mode"), [
      { value: "Enterprise", label: "Enterprise" },
      { value: "AppliesToSelectedCompanies", label: "AppliesToSelectedCompanies" }
    ], { placeholder: "Select applicability mode", defaultValue: "Enterprise" });
    const fillCompanySelect = (id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const current = el.multiple ? Array.from(el.selectedOptions || []).map((o) => o.value) : [el.value];
      el.innerHTML = el.multiple ? "" : '<option value=""></option>';
      (workbook.companyOptions?.() || []).forEach((c) => {
        const opt = document.createElement("option");
        opt.value = c.value || "";
        opt.textContent = c.label || "";
        if (current.includes(opt.value)) opt.selected = true;
        el.appendChild(opt);
      });
      if (id === "goal-applicable-companies") syncApplicableCompaniesPickerFromSelect();
    };
    fillCompanySelect("goal-primary-company");
    fillCompanySelect("goal-applicable-companies");
    initApplicableCompaniesPicker();
    if (scopeEl && scopeEl.tagName === "INPUT") scopeEl.setAttribute("list", "goal-entity-scope-list");
    const scopeList = document.getElementById("goal-entity-scope-list") || (() => {
      const dl = document.createElement("datalist");
      dl.id = "goal-entity-scope-list";
      scopeEl?.insertAdjacentElement("afterend", dl);
      return dl;
    })();
    workbook.fillDatalist?.(scopeList, workbook.entityScopes || []);
    if (filters.scope) {
      filters.scope.setAttribute("list", "goal-filter-scope-list");
      const filterScopeList = document.getElementById("goal-filter-scope-list") || (() => {
        const dl = document.createElement("datalist");
        dl.id = "goal-filter-scope-list";
        filters.scope.insertAdjacentElement("afterend", dl);
        return dl;
      })();
      workbook.fillDatalist?.(filterScopeList, workbook.entityScopes || []);
    }
    const saved = tableControls?.getFilters?.() || {};
    Object.entries(saved).forEach(([k, v]) => { if (filters[k]) filters[k].value = v; });
    syncFilterUi();
    syncMoreFiltersPanel();
    initGoalSelect2();
    await refreshGoalStrategyPeriodLookup({ applyDefaults: false });
    initFilterSelect2();
    renderFiltered();
  }

  function renderFiltered(resetPage = true) {
    const q = String(filters.search.value || "").trim().toLowerCase();
    const yearRange = parseYearRange(filters.yearRange?.value);
    filteredItems = cachedItems.filter((x) => {
      const ownerId = resolveUserId(x.ownerId || x.owner);
      const ownerName = resolveUserName(x.ownerDisplayName || x.ownerId || x.owner);
      const blob = [x.id, x.name, x.category, ownerName, ownerId, x.status, x.priority, x.scopeMode, x.primaryCompanyId, (x.applicableCompanyIds || []).join(","), x.entityScope].join(" ").toLowerCase();
      if (q && !blob.includes(q)) return false;
      if (filters.category.value && x.category !== filters.category.value) return false;
      if (filters.owner.value && ownerId !== filters.owner.value) return false;
      if (filters.status.value && x.status !== filters.status.value) return false;
      if (filters.priority.value && x.priority !== filters.priority.value) return false;
      if (filters.scopeMode.value && toUiScopeMode(x.scopeMode) !== filters.scopeMode.value) return false;
      if (filters.company.value) {
        const companyNeedle = String(filters.company.value).toLowerCase();
        const companies = [x.primaryCompanyId].concat(x.applicableCompanyIds || [])
          .filter(Boolean)
          .flatMap((v) => [String(v).toLowerCase(), companyLabelById(v).toLowerCase()]);
        if (!companies.some((v) => v.includes(companyNeedle))) return false;
      }
      if (yearRange) {
        const rowStart = Number(fromDateToYear(x.planningHorizonStart) || 0);
        const rowEnd = Number(fromDateToYear(x.planningHorizonEnd) || 0);
        if (!rowStart || !rowEnd || rowEnd < yearRange.from || rowStart > yearRange.to) return false;
      }
      if (filters.scope.value && !String(x.entityScope || "").toLowerCase().includes(String(filters.scope.value).toLowerCase())) return false;
      return true;
    });
    tableControls?.setFilters?.({
      search: filters.search.value,
      category: filters.category.value,
      owner: filters.owner.value,
      status: filters.status.value,
      priority: filters.priority.value,
      scopeMode: filters.scopeMode.value,
      company: filters.company.value,
      yearRange: filters.yearRange.value,
      scope: filters.scope.value
    });
    syncMoreFiltersPanel();
    renderActiveFilterChips(tableControls?.getFilters?.() || {});
    const sorted = tableControls?.sortRows?.(filteredItems, getSortValue) || filteredItems;
    if (resetPage) pager?.resetToFirstPage?.();
    const paged = pager?.paginate?.(sorted) || sorted;
    render(paged);
  }

  function toGoalSheetRows(items) {
    return (items || []).map((item) => {
      const startYear = fromDateToYear(item.planningHorizonStart);
      const endYear = fromDateToYear(item.planningHorizonEnd);
      const metric = (item.metrics || [])[0] || {};
      return {
        "Goal ID": item.id || "",
        "Goal": item.name || "",
        "Goal Metric": metric.metricName || "",
        "Goal Metric Type": metric.metricType || "",
        "Goal Owner": resolveUserName(item.ownerDisplayName || item.ownerId || item.owner),
        "Goal Owner ID": resolveUserId(item.ownerId || item.owner),
        "Goal Status": item.status || "",
        "Goal Category": item.category || "",
        "Scope Mode": toUiScopeMode(item.scopeMode || "Enterprise"),
        "Primary Company": item.primaryCompanyId || "",
        "Applicable Companies": (item.applicableCompanyIds || []).join(", "),
        "Priority": item.priority || "",
        "Start Year": startYear || "",
        "End Year": endYear || "",
        "Baseline Value": metric.baselineValue ?? "",
        "Target Value": metric.targetValue ?? "",
        "Unit of Measure": metric.unitOfMeasure || "",
        "Aggregation Method": metric.aggregationMethod || "",
        "Entity Scope": item.entityScope || "",
        "Decision Ref": item.decisionReference || "",
        "Evidence Ref": item.evidenceReference || "",
        "Version": item.version ?? 0
      };
    });
  }

  async function buildWorkbookSheets() {
    const [goals, objectives, initiatives, projects, connections] = await Promise.all([
      window.strategyGoalsApi.list(),
      window.strategyObjectivesApi.list(),
      window.initiativeStrategyApi.list(),
      window.projectStrategyApi.list(),
      window.strategyConnectionsApi.list()
    ]);
    const goalRows = toGoalSheetRows(goals?.items || []);
    const objectiveRows = (objectives?.items || []).map((x) => ({
      "Objective ID": x.id || "",
      "Objective": x.name || "",
      "Parent Goal ID": x.parentGoalId || "",
      "Owner": resolveUserName(x.owner),
      "Status": x.status || "",
      "Type": x.type || "",
      "Priority": x.priority || "",
      "Contribution Type": x.contributionType || "",
      "Contribution Weight": x.contributionWeight ?? "",
      "Start Year": fromDateToYear(x.timeHorizonStart),
      "End Year": fromDateToYear(x.timeHorizonEnd),
      "Decision Ref": x.decisionReference || "",
      "Evidence Ref": x.evidenceReference || "",
      "Version": x.version ?? 0
    }));
    const initiativeRows = (initiatives?.items || []).map((x) => ({
      "Initiative ID": x.initiativeId || "",
      "Parent Objective ID": x.parentObjectiveId || "",
      "Parent Goal ID": x.parentGoalId || "",
      "Initiative": x.initiativeName || "",
      "Owner": resolveUserName(x.owner),
      "Status": x.status || "",
      "Type": x.type || "",
      "Start Date": x.startDate || "",
      "End Date": x.endDate || "",
      "Planning Wave / Phase": x.waveOrPhase || "",
      "Primary KPI / Success Measure": x.primaryKpi || "",
      "Version": x.version ?? 0
    }));
    const projectRows = (projects?.items || []).map((x) => ({
      "Project ID": x.projectId || "",
      "Parent Initiative ID": x.parentInitiativeId || "",
      "Parent Objective ID": x.parentObjectiveId || "",
      "Parent Goal ID": x.parentGoalId || "",
      "Project": x.projectName || "",
      "Project Owner / PM": resolveUserName(x.ownerPm),
      "Project Status": x.status || "",
      "Stage / Phase": x.phase || "",
      "Start Date": x.startDate || "",
      "End Date": x.endDate || "",
      "Project Success Metric": x.successMetric || "",
      "Risk Rating": x.riskRating || "",
      "Version": x.version ?? 0
    }));
    const connectionRows = (connections?.items || []).map((x) => {
      const meta = JSON.parse(x.metricBindingsJson || "{}");
      const out = {
        "Goal ID": meta.goalId || "",
        "Goal": meta.goal || "",
        "Goal Metric": meta.goalMetric || "",
        "Objective": meta.objective || "",
        "Objective Metric": meta.objectiveMetric || "",
        "Initiative ID": meta.initiativeId || "",
        "Initiative": meta.initiative || "",
        "Initiative Metric": meta.initiativeMetric || "",
        "Project ID": meta.projectId || "",
        "Project": meta.project || "",
        "Project Metric": meta.projectMetric || "",
        "Metric Owner": resolveUserName(meta.metricOwner),
        "Aggregation Method": meta.aggregationMethod || "",
        "Baseline Year": meta.baselineYear || "",
        "Baseline Value": meta.baselineValue ?? "",
        "Target Year": meta.targetYear || "",
        "Target Value": meta.targetValue ?? "",
        "Entry Notes": ""
      };
      for (let y = 2027; y <= 2046; y++) out[String(y)] = meta[String(y)] ?? "";
      return out;
    });
    return {
      Goals_List: goalRows,
      Objectives_List: objectiveRows,
      Initiatives_List: initiativeRows,
      Projects_List: projectRows,
      Connection_Map: connectionRows
    };
  }

  async function importGoalRows(rows) {
    const existing = await window.strategyGoalsApi.list();
    const byId = new Map((existing?.items || []).map((x) => [x.id, x]));
    let created = 0;
    let updated = 0;
    let invalid = 0;
    for (const r of rows) {
      const id = String(r["Goal ID"] || "").trim();
      const name = String(r["Goal"] || "").trim();
      if (!name) {
        invalid++;
        continue;
      }
      const payload = {
        id,
        name,
        category: String(r["Goal Category"] || ""),
        ownerId: String(r["Goal Owner ID"] || r["Goal Owner"] || ""),
        owner: String(r["Goal Owner"] || ""),
        statement: String(r["Goal Statement"] || name),
        status: String(r["Goal Status"] || "Active"),
        scopeMode: String(r["Scope Mode"] || "Enterprise"),
        primaryCompanyId: String(r["Primary Company"] || "").trim() || null,
        applicableCompanyIds: String(r["Applicable Companies"] || "").split(",").map((x) => x.trim()).filter(Boolean),
        priority: String(r["Priority"] || "Medium"),
        planningHorizonStart: yearRegex.test(String(r["Start Year"] || "")) ? `${r["Start Year"]}-01-01` : null,
        planningHorizonEnd: yearRegex.test(String(r["End Year"] || "")) ? `${r["End Year"]}-12-31` : null,
        entityScope: String(r["Entity Scope"] || ""),
        changeLogRef: "",
        decisionReference: String(r["Decision Ref"] || "") || null,
        evidenceReference: String(r["Evidence Ref"] || "") || null,
        metrics: [{
          id: "gm-1",
          metricName: String(r["Goal Metric"] || ""),
          metricDefId: String(r["Goal Metric ID"] || ""),
          metricType: String(r["Goal Metric Type"] || ""),
          baselineValue: Number(r["Baseline Value"] || 0),
          targetValue: Number(r["Target Value"] || 0),
          unitOfMeasure: String(r["Unit of Measure"] || ""),
          aggregationMethod: String(r["Aggregation Method"] || ""),
          polarityCode: String(r["Direction / Polarity"] || workbook.directionOfPerformance?.[0] || "Increase"),
          thresholdModelCode: String(r["Threshold Model"] || workbook.thresholdModels?.[0] || "None"),
          reportingFrequencyCode: String(r["Reporting Frequency"] || workbook.reportingFrequencies?.[2] || "Quarterly"),
          cascadeMetric: true,
          metricOrigin: "Local",
          metricRole: "Strategic",
          restrictionMode: "GoalGovernedStructure",
          rollupEligible: true,
          yearlyValues: (() => {
            const sy = parseYear(r["Start Year"]);
            const ey = parseYear(r["End Year"]);
            if (!sy || !ey || ey < sy) return [];
            const rows = [];
            for (let y = sy; y <= ey; y++) {
              rows.push({
                year: y,
                targetValue: y === sy ? Number(r["Baseline Value"] || 0) : Number(r["Target Value"] || 0),
                actualValue: null,
                forecastValue: null,
                thresholdMin: null,
                thresholdMax: null,
                commentary: null,
                thresholdCommentary: null
              });
            }
            return rows;
          })(),
          metricBindingStatus: "Bound"
        }],
        version: Number(r["Version"] || 0)
      };
      const current = id ? byId.get(id) : null;
      try {
        if (current) {
          if (!id) {
            invalid++;
            continue;
          }
          await window.strategyGoalsApi.update(id, payload, current.version || 0);
          updated++;
        } else {
          await window.strategyGoalsApi.create({
            goal: payload.name,
            categoryCode: payload.category,
            ownerId: payload.ownerId || payload.owner,
            statusCode: payload.status,
            priorityCode: payload.priority,
            goalStatement: payload.statement,
            planning: {
              startYear: parseYear(r["Start Year"]),
              endYear: parseYear(r["End Year"]),
              relatedEntityScope: payload.entityScope,
              changeLogRef: payload.changeLogRef
            },
            companyScope: {
              scopeModeCode: payload.scopeMode,
              primaryCompanyId: payload.primaryCompanyId,
              applicableCompanyIds: payload.applicableCompanyIds
            },
            metrics: payload.metrics.map((m, i) => ({
              metricName: m.metricName,
              metricDefId: m.metricDefId || null,
              metricTypeCode: m.metricType,
              baselineValue: m.baselineValue,
              targetValue: m.targetValue,
              unitOfMeasureCode: m.unitOfMeasure,
              aggregationMethodCode: m.aggregationMethod,
              polarityCode: m.polarityCode || "Increase",
              thresholdModelCode: m.thresholdModelCode || "None",
              reportingFrequencyCode: m.reportingFrequencyCode || "Quarterly",
              cascadeMetric: m.cascadeMetric !== false,
              metricOrigin: m.metricOrigin || "Local",
              metricRole: m.metricRole || "Strategic",
              restrictionMode: m.restrictionMode || "GoalGovernedStructure",
              rollupEligible: m.rollupEligible !== false,
              yearlyValues: m.yearlyValues || [],
              sortOrder: i + 1
            })),
            governance: {
              decisionReference: payload.decisionReference,
              evidenceLink: payload.evidenceReference
            }
          });
          created++;
        }
      } catch {
        invalid++;
      }
    }
    return { created, updated, invalid };
  }

  function exportGoalsCsvFallback(rows) {
    const headers = Object.keys(rows[0] || { "Goal ID": "", Goal: "" });
    const lines = [headers.join(",")].concat(rows.map((r) => headers.map((h) => `"${String(r[h] ?? "").replace(/"/g, '""')}"`).join(",")));
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "goals_list.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function parseCsvFallback(file) {
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter(Boolean);
    if (!lines.length) return [];
    const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
    return lines.slice(1).map((line) => {
      const vals = line.split(",");
      const row = {};
      headers.forEach((h, i) => { row[h] = String(vals[i] || "").trim().replace(/^"|"$/g, ""); });
      return row;
    });
  }

  let pickerCatalogRows = [];

  function normalizeCatalogItems(raw) {
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw?.items)) return raw.items;
    if (Array.isArray(raw?.Items)) return raw.Items;
    return [];
  }

  function normalizeCatalogRow(row) {
    if (!row || typeof row !== "object") return null;
    const rawType = String(row.type ?? row.Type ?? row.templateType ?? row.TemplateType ?? row.itemType ?? row.ItemType ?? "").trim();
    return {
      id: String(row.id ?? row.Id ?? row.templateCode ?? row.TemplateCode ?? "").trim(),
      name: String(row.name ?? row.Name ?? row.templateCode ?? row.TemplateCode ?? "").trim(),
      category: String(row.category ?? row.Category ?? row.categoryOrType ?? row.CategoryOrType ?? "").trim(),
      statement: String(row.statement ?? row.Statement ?? row.description ?? row.Description ?? "").trim(),
      templateType: String(row.templateType ?? row.TemplateType ?? rawType).trim(),
      itemType: String(row.itemType ?? row.ItemType ?? "").trim(),
      kpiType: String(row.type ?? row.Type ?? "").trim(),
      status: String(row.status ?? row.Status ?? "").trim(),
      version: row.version ?? row.Version ?? row.versionLabel ?? row.VersionLabel ?? null
    };
  }

  function isBlueprintPackType(row) {
    const type = String(row?.templateType || row?.itemType || "").trim().toLowerCase();
    return type === "blueprintpack" || type === "blueprint pack";
  }

  function isGoalTemplateType(row) {
    const type = String(row?.templateType || row?.itemType || "").trim().toLowerCase();
    return type === "goal" || type === "goaltemplate" || type === "goal template";
  }

  function normalizeSourceVersion(value) {
    const n = Number(value);
    return Number.isInteger(n) ? n : null;
  }

  function sourceRowTypeLabel(row) {
    return String(row?.kpiType || row?.templateType || row?.itemType || "").trim();
  }

  function fillGoalSourceCategoryFilter(rows) {
    const el = document.getElementById("goal-source-picker-category");
    if (!el) return;
    const prev = String(el.value || "");
    const values = [...new Set((rows || []).map((x) => String(x?.category || "").trim()).filter(Boolean))];
    el.innerHTML = `<option value="">All categories</option>${values.map((x) => `<option value="${escapeHtml(x)}">${escapeHtml(x)}</option>`).join("")}`;
    if (prev && values.includes(prev)) el.value = prev;
  }

  function applyGoalSourcePickerFilters() {
    const q = String(document.getElementById("goal-source-picker-search")?.value || "").trim().toLowerCase();
    const selectedCategory = String(document.getElementById("goal-source-picker-category")?.value || "").trim().toLowerCase();
    const rows = pickerCatalogRows.filter((x) => {
      const haystack = `${x.name} ${x.category} ${x.statement} ${x.templateType} ${x.itemType} ${x.kpiType}`.toLowerCase();
      if (q && !haystack.includes(q)) return false;
      if (selectedCategory && String(x?.category || "").trim().toLowerCase() !== selectedCategory) return false;
      return true;
    });
    renderGoalSourcePickerRows(rows);
  }

  async function applyGoalTemplateDetail(templateId) {
    const detail = await window.strategyLibraryApi.template(templateId);
    const attrs = detail.attributes || {};
    const prefill = detail.goalPrefill || detail.GoalPrefill || null;
    selectedSourceMeta = {
      ...(selectedSourceMeta || {}),
      id: selectedSourceMeta?.id || templateId,
      name: selectedSourceMeta?.sourceType === "Blueprint Pack"
        ? (selectedSourceMeta?.name || detail.name || templateId)
        : (detail.name || selectedSourceMeta?.name || templateId),
      version: detail.version ?? selectedSourceMeta?.version ?? sourceTemplateVersion,
      sourceType: selectedSourceMeta?.sourceType || "Goal Template",
      note: selectedSourceMeta?.sourceType === "Blueprint Pack"
        ? "Values prefilled from the selected pack's Goal template; adjust before save."
        : "Values prefilled; adjust before save."
    };
    if (getEl("goal-name")) getEl("goal-name").value = prefill?.name || detail.name || "";
    if (getEl("goal-statement")) getEl("goal-statement").value = prefill?.statement || attrs.Statement || attrs.statement || "";
    if (getEl("goal-category") && (prefill?.category || attrs.Category || attrs.category)) {
      getEl("goal-category").value = prefill?.category || attrs.Category || attrs.category;
    }
    if (getEl("goal-entity-scope")) getEl("goal-entity-scope").value = prefill?.entityScope || detail.entityScope || "";
    if (getEl("goal-priority")) getEl("goal-priority").value = prefill?.priority || detail.priority || "";
    if (getEl("goal-change-log-ref")) getEl("goal-change-log-ref").value = prefill?.changeLogRef || "";
    if (getEl("goal-decision-reference")) getEl("goal-decision-reference").value = prefill?.decisionReference || "";
    if (getEl("goal-evidence-reference")) getEl("goal-evidence-reference").value = prefill?.evidenceReference || "";
    if (getEl("goal-owner") && prefill?.owner) {
      const ownerSelect = getEl("goal-owner");
      const ownerByValue = Array.from(ownerSelect.options || []).find((o) => String(o.value || "").trim().toLowerCase() === String(prefill.owner || "").trim().toLowerCase());
      const ownerByText = Array.from(ownerSelect.options || []).find((o) => String(o.textContent || "").trim().toLowerCase() === String(prefill.owner || "").trim().toLowerCase());
      if (ownerByValue) ownerSelect.value = ownerByValue.value;
      else if (ownerByText) ownerSelect.value = ownerByText.value;
    }
    setPlanningInputFromRaw("goal-planning-start-year", prefill?.planningStartYear || "", false);
    setPlanningInputFromRaw("goal-planning-end-year", prefill?.planningEndYear || "", true);
    previousStartYearRaw = String(getEl("goal-planning-start-year")?.value || "").trim();
    previousEndYearRaw = String(getEl("goal-planning-end-year")?.value || "").trim();
    const gm = detail.goalMetrics || detail.GoalMetrics || [];
    if (metricHost) {
      metricHost.innerHTML = "";
      if (gm.length) {
        gm.forEach((m) => {
          const metric = {
            metricName: m.metricName || m.MetricName,
            metricType: m.metricType || m.MetricType,
            unitOfMeasure: m.unitOfMeasure || m.UnitOfMeasure,
            aggregationMethod: m.aggregationMethod || m.AggregationMethod,
            cascadeMetric: m.cascadeMetric !== false,
            metricOrigin: m.metricOrigin || m.MetricOrigin || "Local",
            metricRole: m.metricRole || m.MetricRole || "Strategic",
            restrictionMode: m.restrictionMode || m.RestrictionMode || "GoalGovernedStructure",
            rollupEligible: m.rollupEligible !== false,
            yearlyValues: m.yearlyValues || m.YearlyValues || m.yearlyTargets || m.YearlyTargets || []
          };
          metricHost.appendChild(metricRow(metric));
        });
      } else {
        const legacy = detail.metrics || [];
        legacy.forEach((row) => {
          const metric = {
            metricName: row.MetricName || row.metricName,
            metricType: row.MetricType || row.metricType,
            unitOfMeasure: row.UnitOfMeasure || row.unitOfMeasure,
            aggregationMethod: row.AggregationMethod || row.aggregationMethod,
            cascadeMetric: true,
            metricOrigin: "Local",
            metricRole: "Strategic",
            restrictionMode: "GoalGovernedStructure",
            rollupEligible: true,
            yearlyValues: []
          };
          metricHost.appendChild(metricRow(metric));
        });
      }
      collapseOtherMetrics(null);
    }
    const yb = detail.goalYearlyBudgets || detail.GoalYearlyBudgets || [];
    renderBudgetYearRows(yb.map((x) => ({
      year: x.year ?? x.Year,
      revenueTarget: x.revenueTarget ?? x.RevenueTarget,
      ebitdaTarget: x.ebitdaTarget ?? x.EbitdaTarget,
      capexEnvelope: x.capexEnvelope ?? x.CapexEnvelope,
      opexEnvelope: x.opexEnvelope ?? x.OpexEnvelope,
      savingsTarget: x.savingsTarget ?? x.SavingsTarget,
      fundingPoolEnvelope: x.fundingPoolEnvelope ?? x.FundingPoolEnvelope
    })));
    initGoalSelect2();
    syncGoalCompanyScopeUi();
    markDirty();
  }

  function renderGoalSourcePickerRows(rows) {
    const tbody = document.getElementById("goal-source-picker-tbody");
    if (!tbody) return;
    tbody.innerHTML = "";
    if (!(rows || []).length) {
      const tr = document.createElement("tr");
      tr.innerHTML = '<td colspan="5" class="text-center text-muted py-3">No matching sources found.</td>';
      tbody.appendChild(tr);
      return;
    }
    (rows || []).forEach((row) => {
      const tr = document.createElement("tr");
      const rowName = String(row.name || "").trim();
      const rowCategory = String(row.category || "").trim();
      const rowStatement = String(row.statement || "").trim();
      const rowType = sourceRowTypeLabel(row);
      const rowId = String(row.id || "").trim();
      tr.innerHTML = `<td>${escapeHtml(rowName || "-")}</td><td>${escapeHtml(rowCategory || "-")}</td><td>${escapeHtml(rowStatement || "-")}</td><td>${escapeHtml(rowType || "-")}</td><td class="text-end"><button type="button" class="btn btn-sm btn-primary goal-pick-source"${rowId ? "" : " disabled"}>Select</button></td>`;
      tr.querySelector(".goal-pick-source")?.addEventListener("click", async () => {
        try {
          if (creationModeCode === "Template") {
            sourceTemplateId = row.id;
            sourceBlueprintPackId = "";
            sourceTemplateVersion = normalizeSourceVersion(row.version);
            selectedSourceMeta = {
              id: row.id,
              name: row.name || row.id,
              version: row.version ?? null,
              sourceType: "Goal Template",
              note: "Values prefilled; adjust before save."
            };
            await applyGoalTemplateDetail(row.id);
          } else if (creationModeCode === "BlueprintPack") {
            sourceBlueprintPackId = row.id;
            sourceTemplateId = "";
            selectedSourceMeta = {
              id: row.id,
              name: row.name || row.id,
              version: row.version ?? null,
              sourceType: "Blueprint Pack",
              note: "Values prefilled from the selected pack's Goal template; adjust before save."
            };
            const bp = await window.strategyLibraryApi.blueprint(row.id);
            const first = (bp?.hierarchyRows || bp?.HierarchyRows || []).find((h) => h.goalTemplateId || h.GoalTemplateId);
            const gtid = first?.goalTemplateId || first?.GoalTemplateId;
            if (gtid) {
              sourceTemplateId = gtid;
              await applyGoalTemplateDetail(gtid);
            } else {
              notify("This pack has no goal template reference to prefill.", "warning");
            }
          }
          updateSourceSummary();
          goalSourcePickerModal?.hide();
        } catch (err) {
          notify(window.enterpriseStrategyUi?.getErrorMessage(err, "Load failed") || "Load failed", "error");
        }
      });
      tbody.appendChild(tr);
    });
  }

  async function loadGoalSourcePickerCatalog() {
    const mode = creationModeCode;
    try {
      const params = { page: 1, pageSize: 200 };
      if (mode === "Template") params.templateType = "Goal";
      const data = await window.strategyLibraryApi.catalog(params, { skipCache: true });
      let items = normalizeCatalogItems(data).map(normalizeCatalogRow).filter(Boolean);
      if (mode === "Template") {
        if (!items.length) {
          const fallbackData = await window.strategyLibraryApi.catalog({ page: 1, pageSize: 200 }, { skipCache: true });
          items = normalizeCatalogItems(fallbackData).map(normalizeCatalogRow).filter(Boolean);
        }
        items = items.filter((x) => isGoalTemplateType(x) && !isBlueprintPackType(x));
      }
      if (mode === "BlueprintPack") {
        items = items.filter((x) => isBlueprintPackType(x));
      }
      pickerCatalogRows = items;
      fillGoalSourceCategoryFilter(items);
      applyGoalSourcePickerFilters();
    } catch (err) {
      pickerCatalogRows = [];
      fillGoalSourceCategoryFilter([]);
      renderGoalSourcePickerRows([]);
      notify(window.enterpriseStrategyUi?.getErrorMessage(err, "Catalog failed") || "Catalog failed", "error");
    }
  }

  getEl("goal-creation-mode-select")?.addEventListener("change", () => {
    creationModeCode = getEl("goal-creation-mode-select")?.value || "Blank";
    if (creationModeCode === "Blank") {
      sourceTemplateId = "";
      sourceTemplateVersion = null;
      sourceBlueprintPackId = "";
      selectedSourceMeta = null;
    } else if (creationModeCode === "Template") {
      sourceBlueprintPackId = "";
      if (selectedSourceMeta?.sourceType !== "Goal Template") {
        sourceTemplateId = "";
        sourceTemplateVersion = null;
        selectedSourceMeta = null;
      }
    } else if (creationModeCode === "BlueprintPack") {
      sourceTemplateId = "";
      sourceTemplateVersion = null;
      if (selectedSourceMeta?.sourceType !== "Blueprint Pack") {
        sourceBlueprintPackId = "";
        selectedSourceMeta = null;
      }
    }
    updateSourceSummary();
  });
  getEl("goal-save-as-template")?.addEventListener("change", () => {
    const on = Boolean(getEl("goal-save-as-template")?.checked);
    const box = getEl("goal-template-save-fields");
    if (box) box.classList.toggle("d-none", !on);
    markDirty();
  });
  document.getElementById("goal-browse-source")?.addEventListener("click", async () => {
    creationModeCode = getEl("goal-creation-mode-select")?.value || "Blank";
    if (creationModeCode === "Blank") {
      notify("Choose Template mode first.", "warning");
      return;
    }
    const searchInput = document.getElementById("goal-source-picker-search");
    if (searchInput) searchInput.value = "";
    const categoryInput = document.getElementById("goal-source-picker-category");
    if (categoryInput) categoryInput.value = "";
    await loadGoalSourcePickerCatalog();
    goalSourcePickerModal?.show();
  });
  document.getElementById("goal-clear-source")?.addEventListener("click", () => {
    sourceTemplateId = "";
    sourceBlueprintPackId = "";
    sourceTemplateVersion = null;
    selectedSourceMeta = null;
    updateSourceSummary();
    markDirty();
  });
  document.getElementById("goal-source-picker-search")?.addEventListener("input", () => {
    applyGoalSourcePickerFilters();
  });
  document.getElementById("goal-source-picker-category")?.addEventListener("change", () => {
    applyGoalSourcePickerFilters();
  });

  function openCreateWithMode(mode) {
    openEditor(null);
    creationModeCode = mode;
    const modeSelect = getEl("goal-creation-mode-select");
    if (modeSelect) modeSelect.value = mode;
    updateSourceSummary();
    if (mode === "Template") {
      setTimeout(() => document.getElementById("goal-browse-source")?.click(), 0);
    }
  }

  createBtn?.addEventListener("click", async () => {
    await load();
    openCreateWithMode("Blank");
  });
  addMetricBtn?.addEventListener("click", () => {
    if (!metricHost) return;
    const row = metricRow();
    metricHost.appendChild(row);
    refreshMetricYearRowsWithHorizonChange({ skipConfirm: true, skipMarkDirty: true });
    collapseOtherMetrics(row);
    activateMetricTab(row, "definition");
    markDirty();
  });

  fieldIds.forEach((id) => {
    const el = document.getElementById(id);
    el?.addEventListener("input", markDirty);
    el?.addEventListener("change", markDirty);
    el?.addEventListener("blur", () => {
      const map = fieldErrorMap(collectCreateRequest());
      window.enterpriseModalFormUtils?.setFieldError?.(el, map.get(id) || "");
    });
  });
  getEl("goal-scope-mode")?.addEventListener("change", () => {
    syncGoalCompanyScopeUi();
    void refreshGoalStrategyPeriodLookup({ applyDefaults: true });
    markDirty();
  });
  getEl("goal-primary-company")?.addEventListener("change", () => {
    syncGoalCompanyScopeUi();
    void refreshGoalStrategyPeriodLookup({ applyDefaults: true });
    markDirty();
  });
  getEl("goal-applicable-companies")?.addEventListener("change", () => {
    syncGoalCompanyScopeUi();
    void refreshGoalStrategyPeriodLookup({ applyDefaults: true });
    markDirty();
  });
  getEl("goal-strategy-period")?.addEventListener("change", () => {
    const priorPeriodId = previousStrategyPeriodIdRaw;
    const priorStart = previousStartYearRaw;
    const priorEnd = previousEndYearRaw;
    const priorBudget = collectYearlyBudgetsFromDom();
    syncSelectedGoalStrategyPeriod({ applyDefaults: true });
    const ok = refreshMetricYearRowsWithHorizonChange({ skipConfirm: false, skipMarkDirty: true });
    if (!ok) {
      if (getEl("goal-strategy-period")) getEl("goal-strategy-period").value = priorPeriodId;
      if (window.jQuery && window.jQuery(getEl("goal-strategy-period")).hasClass("select2-hidden-accessible")) {
        window.jQuery(getEl("goal-strategy-period")).trigger("change.select2");
      }
      syncSelectedGoalStrategyPeriod({ applyDefaults: false });
      setPlanningInputFromRaw("goal-planning-start-year", priorStart, false);
      setPlanningInputFromRaw("goal-planning-end-year", priorEnd, true);
      return;
    }
    const budgetOk = syncBudgetYearRowsWithHorizonChange({ skipConfirm: false, skipMarkDirty: true });
    if (!budgetOk) {
      if (getEl("goal-strategy-period")) getEl("goal-strategy-period").value = priorPeriodId;
      if (window.jQuery && window.jQuery(getEl("goal-strategy-period")).hasClass("select2-hidden-accessible")) {
        window.jQuery(getEl("goal-strategy-period")).trigger("change.select2");
      }
      syncSelectedGoalStrategyPeriod({ applyDefaults: false });
      setPlanningInputFromRaw("goal-planning-start-year", priorStart, false);
      setPlanningInputFromRaw("goal-planning-end-year", priorEnd, true);
      renderBudgetYearRows(priorBudget);
      return;
    }
    previousStrategyPeriodIdRaw = String(getEl("goal-strategy-period")?.value || "").trim();
    previousStartYearRaw = String(getEl("goal-planning-start-year")?.value || "").trim();
    previousEndYearRaw = String(getEl("goal-planning-end-year")?.value || "").trim();
    syncGoalHorizonUiState();
    markDirty();
  });
  filters.scopeMode?.addEventListener("change", () => {
    syncFilterUi();
    syncMoreFiltersPanel();
    applyFiltersAuto();
  });
  filters.category?.addEventListener("change", applyFiltersAuto);
  filters.owner?.addEventListener("change", applyFiltersAuto);
  filters.status?.addEventListener("change", applyFiltersAuto);
  filters.priority?.addEventListener("change", applyFiltersAuto);
  filters.company?.addEventListener("change", applyFiltersAuto);
  filters.yearRange?.addEventListener("change", applyFiltersAuto);
  filters.scope?.addEventListener("change", applyFiltersAuto);
  const debouncedApplyFiltersAuto = debounce(applyFiltersAuto, 220);
  filters.search?.addEventListener("input", debouncedApplyFiltersAuto);
  filters.company?.addEventListener("input", debouncedApplyFiltersAuto);
  filters.yearRange?.addEventListener("input", debouncedApplyFiltersAuto);
  filters.scope?.addEventListener("input", debouncedApplyFiltersAuto);
  getEl("goal-applies-to-all-companies")?.addEventListener("change", () => {
    syncGoalCompanyScopeUi();
    markDirty();
  });
  const onPlanningYearChanged = () => {
    const ok = syncGoalHorizonDrivenRows({ skipConfirm: false, markAsDirty: false });
    if (!ok) {
      setPlanningInputFromRaw("goal-planning-start-year", previousStartYearRaw, false);
      setPlanningInputFromRaw("goal-planning-end-year", previousEndYearRaw, true);
      return;
    }
    previousStartYearRaw = String(getEl("goal-planning-start-year")?.value || "").trim();
    previousEndYearRaw = String(getEl("goal-planning-end-year")?.value || "").trim();
    syncGoalHorizonUiState();
    markDirty();
  };
  getEl("goal-planning-start-year")?.addEventListener("change", onPlanningYearChanged);
  getEl("goal-planning-end-year")?.addEventListener("change", onPlanningYearChanged);

  modalEl?.addEventListener("hide.bs.modal", (event) => {
    if (!isDirty || allowModalClose) return;
    event.preventDefault();
    window.enterpriseStrategyUi?.confirm?.({
      title: "Discard changes?",
      message: "You have unsaved changes. Discard them?",
      confirmLabel: "Discard",
      confirmKind: "danger"
    }).then((confirmed) => {
      if (!confirmed) return;
      isDirty = false;
      hasSubmitAttempt = false;
      allowModalClose = true;
      modal?.hide();
      allowModalClose = false;
    });
  });
  modalEl?.addEventListener("shown.bs.modal", () => {
    initGoalSelect2();
  });

  saveBtn?.addEventListener("click", async () => {
    const payload = collectCreateRequest();
    const errors = validate(payload);
    let saveFailed = false;
    hasSubmitAttempt = true;
    const fieldMap = mergeFieldMaps(fieldErrorMap(payload), inferFieldMapFromMessages(errors, payload));
    applyFieldErrors(payload, fieldMap);
    expandErrorSections(fieldMap);
    if (errors.length) {
      showErrors(errors, fieldMap);
      window.enterpriseModalFormUtils?.focusFirstInvalid?.(modalEl);
      return;
    }
    delete payload._startYearRaw;
    delete payload._endYearRaw;
    try {
      window.enterpriseModalFormUtils?.setSubmitting?.(saveBtn, true, isEditMode ? "Save Changes" : "Create Goal", "Saving...");
      if (isEditMode) {
        const goalDto = createRequestToGoalDto(payload);
        await window.strategyGoalsApi.update(goalDto.id, goalDto, currentVersion || 0);
      } else {
        await window.strategyGoalsApi.create(payload);
      }
      isDirty = false;
      hasSubmitAttempt = false;
      modal?.hide();
      await load();
    } catch (err) {
      saveFailed = true;
      const rawBackendList = window.enterpriseModalFormUtils?.backendErrors?.(err, "Save failed") || [window.enterpriseStrategyUi.getErrorMessage(err, "Save failed")];
      const backendList = rawBackendList.map((msg) => enrichStrategyPeriodBoundaryMessage(msg, payload));
      window.enterpriseModalFormUtils?.applyBackendFieldErrors?.(err, {
        goal: getEl("goal-name"),
        name: getEl("goal-name"),
        category: getEl("goal-category"),
        categorycode: getEl("goal-category"),
        ownerid: getEl("goal-owner"),
        owner: getEl("goal-owner"),
        goalstatement: getEl("goal-statement"),
        statement: getEl("goal-statement"),
        statuscode: getEl("goal-status"),
        prioritycode: getEl("goal-priority"),
        strategyperiodid: getEl("goal-strategy-period"),
        strategy_period_id: getEl("goal-strategy-period"),
        "planning.strategyperiodid": getEl("goal-strategy-period"),
        "planning.startdate": getEl("goal-planning-start-year"),
        "planning.enddate": getEl("goal-planning-end-year"),
        "planning.startyear": getEl("goal-planning-start-year"),
        "planning.endyear": getEl("goal-planning-end-year"),
        start_year: getEl("goal-planning-start-year"),
        end_year: getEl("goal-planning-end-year"),
        "metricassignments[0].yearlyvalues": getEl("goal-metrics-editor"),
        budgetyearlyvalues: getEl("goal-budget-year-table"),
        "companyscope.scopemodecode": getEl("goal-scope-mode"),
        "companyscope.primarycompanyid": getEl("goal-primary-company"),
        "companyscope.applicablecompanyids": getEl("goal-applicable-companies"),
        "companyscope.relatedentityscopesummary": getEl("goal-related-entity-scope-summary"),
        "governance.evidencelink": getEl("goal-evidence-reference")
      });
      const map = mergeFieldMaps(fieldErrorMap(collectCreateRequest()), inferFieldMapFromMessages(backendList, payload));
      showErrors(backendList, map);
      expandErrorSections(map);
      window.enterpriseModalFormUtils?.focusFirstInvalid?.(modalEl);
    } finally {
      window.enterpriseModalFormUtils?.setSubmitting?.(saveBtn, false, isEditMode ? "Save Changes" : "Create Goal");
      if (!saveFailed) applyValidation();
    }
  });
  window.enterpriseModalFormUtils?.blockEnterSubmit?.(modalEl);

  exportCsvBtn?.addEventListener("click", async () => {
    const rowsToExport = getSelectedItems();
    if (!rowsToExport.length) return notify("Select one or more rows first.", "warning");
    const sorted = tableControls?.sortRows?.(rowsToExport, getSortValue) || rowsToExport;
    const cols = window.enterpriseTablePageUtils?.visibleExportColumns?.(tableControls, fallbackColumns) || fallbackColumns.filter((c) => c.key !== "actions");
    if (window.enterpriseTablePageUtils?.exportVisibleCsv) {
      window.enterpriseTablePageUtils.exportVisibleCsv("goals_selected.csv", sorted, cols, getExportValue);
    } else {
      const rows = toGoalSheetRows(sorted);
      exportGoalsCsvFallback(rows);
      notify("CSV exported with fallback mode.", "warning");
    }
  });

  exportXlsxBtn?.addEventListener("click", async () => {
    const rowsToExport = getSelectedItems();
    if (!rowsToExport.length) return notify("Select one or more rows first.", "warning");
    const sorted = tableControls?.sortRows?.(rowsToExport, getSortValue) || rowsToExport;
    const cols = window.enterpriseTablePageUtils?.visibleExportColumns?.(tableControls, fallbackColumns) || fallbackColumns.filter((c) => c.key !== "actions");
    const rows = sorted.map((item) => {
      const out = {};
      cols.forEach((c) => { out[c.label] = getExportValue(item, c.key); });
      return out;
    });
    if (!window.enterpriseWorkbookIo?.exportWorkbook) return notify("Excel export engine not loaded. Please hard refresh and retry.", "error");
    window.enterpriseWorkbookIo.exportWorkbook("goals_selected.xlsx", { Goals_List: rows });
  });

  exportWorkbookBtn?.addEventListener("click", async () => {
    try {
      const selected = getSelectedItems();
      if (!selected.length) return notify("Select one or more rows first.", "warning");
      const sheets = { Goals_List: toGoalSheetRows(selected) };
      if (!window.enterpriseWorkbookIo?.exportWorkbook) return notify("Workbook export engine not loaded. Please hard refresh and retry.", "error");
      window.enterpriseWorkbookIo.exportWorkbook("goals_selected_workbook.xlsx", sheets);
    } catch (err) {
      notify(window.enterpriseStrategyUi.getErrorMessage(err, "Workbook export failed"), "error");
    }
  });
  budgetFillColumnBtn?.addEventListener("click", () => {
    const key = budgetHelperColumn?.value || "revenueTarget";
    const value = promptDecimalValue("Flat fill value:");
    if (value === null || value === undefined) return;
    fillBudgetColumn(key, value);
  });
  budgetInterpolateBtn?.addEventListener("click", () => interpolateBudgetColumn(budgetHelperColumn?.value || "revenueTarget"));
  budgetCopyDownBtn?.addEventListener("click", () => copyBudgetColumnDown(budgetHelperColumn?.value || "revenueTarget"));
  budgetClearColumnBtn?.addEventListener("click", () => clearBudgetColumn(budgetHelperColumn?.value || "revenueTarget"));
  bulkClearSelectionBtn?.addEventListener("click", () => clearSelection());
  bulkArchiveBtn?.addEventListener("click", async () => {
    const selected = getSelectedItems();
    if (!selected.length) return notify("Select one or more rows first.", "warning");
    const confirmed = await window.enterpriseStrategyUi?.confirm?.({
      title: "Archive selected goals?",
      message: `Archive ${selected.length} selected goal(s)?`,
      confirmLabel: "Archive",
      confirmKind: "danger"
    });
    if (!confirmed) return;
    let archived = 0;
    for (const item of selected) {
      try {
        await window.strategyGoalsApi.archive(item.id, item.version || 0);
        archived++;
      } catch (_) { }
    }
    clearSelection({ rerender: false });
    await load();
    notify(`Archived ${archived} goal(s).`, archived ? "success" : "warning");
  });
  densityDefaultBtn?.addEventListener("click", () => setTableDensity("default"));
  densityCompactBtn?.addEventListener("click", () => setTableDensity("compact"));

  importFileInput?.addEventListener("change", async () => {
    const file = importFileInput.files?.[0];
    if (!file) return;
    try {
      let rows = [];
      if (window.enterpriseWorkbookIo?.parseFile) {
        const parsed = await window.enterpriseWorkbookIo.parseFile(file);
        rows = parsed?.rows || [];
      } else if (file.name.toLowerCase().endsWith(".csv")) {
        rows = await parseCsvFallback(file);
        notify("CSV imported with fallback mode.", "warning");
      } else {
        notify("Import engine not loaded for Excel files. Please hard refresh and retry.", "error");
        return;
      }
      const result = await importGoalRows(rows);
      notify(`Goals import complete. Created ${result.created}, updated ${result.updated}, invalid ${result.invalid}.`);
      await load();
    } catch (err) {
      notify(window.enterpriseStrategyUi.getErrorMessage(err, "Import failed"), "error");
    } finally {
      importFileInput.value = "";
    }
  });

  importWorkbookInput?.addEventListener("change", async () => {
    const file = importWorkbookInput.files?.[0];
    if (!file) return;
    try {
      if (!window.enterpriseWorkbookIo?.parseFile) return notify("Workbook import engine not loaded. Please hard refresh and retry.", "error");
      const parsed = await window.enterpriseWorkbookIo.parseFile(file);
      const rows = parsed?.sheets?.Goals_List || [];
      const result = await importGoalRows(rows);
      notify(`Workbook goals import complete. Created ${result.created}, updated ${result.updated}, invalid ${result.invalid}.`);
      await load();
    } catch (err) {
      notify(window.enterpriseStrategyUi.getErrorMessage(err, "Workbook import failed"), "error");
    } finally {
      importWorkbookInput.value = "";
    }
  });
  importPageActionBtn?.addEventListener("click", () => importFileInput?.click());
  importWorkbookActionBtn?.addEventListener("click", () => importWorkbookInput?.click());
  document.getElementById("goal-cancel-filters")?.addEventListener("click", () => {
    const drawerEl = document.getElementById("goalFilterDrawer");
    const drawer = drawerEl && window.bootstrap?.Offcanvas
      ? (window.bootstrap.Offcanvas.getInstance(drawerEl) || window.bootstrap.Offcanvas.getOrCreateInstance(drawerEl))
      : null;
    drawer?.hide();
  });
  filters.reset?.addEventListener("click", () => {
    suppressAutoFilterEvents = true;
    Object.keys(filters).forEach((key) => {
      const el = filters[key];
      if (!el || key === "apply" || key === "reset") return;
      el.value = "";
    });
    suppressAutoFilterEvents = false;
    syncFilterUi();
    renderFiltered(true);
  });
  filters.apply?.addEventListener("click", () => {
    renderFiltered(true);
    const drawerEl = document.getElementById("goalFilterDrawer");
    const drawer = drawerEl && window.bootstrap?.Offcanvas
      ? (window.bootstrap.Offcanvas.getInstance(drawerEl) || window.bootstrap.Offcanvas.getOrCreateInstance(drawerEl))
      : null;
    drawer?.hide();
  });
  if (window.esbpHorizonDates?.initIn) {
    window.esbpHorizonDates.initIn(modalEl || document);
    modalEl?.addEventListener("shown.bs.modal", () => window.esbpHorizonDates.initIn(modalEl));
  }

  load().catch(() => { });
})(window, document);
