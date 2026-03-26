(function (window, document) {
  "use strict";

  const tableBody = document.querySelector("#objectives-table tbody");
  const createBtn = document.getElementById("objective-create");
  const saveBtn = document.getElementById("objective-save");
  const targetHost = document.getElementById("objective-targets-editor");
  const budgetHost = document.getElementById("objective-budget-editor");
  const dependencyHost = document.getElementById("objective-dependencies-editor");
  const addDependencyBtn = document.getElementById("objective-add-structured-dependency");
  const errorEl = document.getElementById("objective-form-error");
  const modalTitle = document.getElementById("objective-modal-title");
  const headerRow = document.getElementById("objectives-header-row");
  const filters = {
    search: document.getElementById("objective-search"),
    parent: document.getElementById("objective-filter-parent"),
    owner: document.getElementById("objective-filter-owner"),
    status: document.getElementById("objective-filter-status"),
    type: document.getElementById("objective-filter-type"),
    priority: document.getElementById("objective-filter-priority"),
    contributionType: document.getElementById("objective-filter-contribution-type"),
    inheritCompanyScope: document.getElementById("objective-filter-inherit-company"),
    company: document.getElementById("objective-filter-company"),
    startYear: document.getElementById("objective-filter-start-year"),
    endYear: document.getElementById("objective-filter-end-year"),
    scope: document.getElementById("objective-filter-scope"),
    apply: document.getElementById("objective-apply-filters")
  };
  const importFileInput = document.getElementById("objective-import-file");
  const importWorkbookInput = document.getElementById("objective-import-workbook-file");
  const importPageActionBtn = document.getElementById("objective-data-import-page");
  const importWorkbookActionBtn = document.getElementById("objective-data-import-workbook");
  const exportCsvBtn = document.getElementById("objective-export-csv");
  const exportXlsxBtn = document.getElementById("objective-export-xlsx");
  const exportWorkbookBtn = document.getElementById("objective-export-workbook");
  const modalEl = document.getElementById("objectiveEditorModal");
  const modal = modalEl ? new bootstrap.Modal(modalEl) : null;
  const governanceModalEl = document.getElementById("objectiveGovernanceModal");
  const governanceModal = governanceModalEl ? new bootstrap.Modal(governanceModalEl) : null;
  const coverageWarn = document.getElementById("objective-coverage-warning");
  let currentVersion = 0;
  let currentContributionWeight = 0;
  let isEditMode = false;
  let isDirty = false;
  let hasSubmitAttempt = false;
  let allowModalClose = false;
  let goalsCache = [];
  let objectivesCache = [];
  let metricOptionsCache = [];
  let filteredRows = [];
  let filterSummaryHost = null;
  let pager = null;
  let filterDrawer = null;
  let parentGoalContextCache = new Map();
  let selectedParentGoalContext = null;
  let selectedGoalPlanningContext = null;
  let lastSyncedHorizonYears = { start: null, end: null };
  let lastParentGoalId = "";
  let suppressOverrideTracking = false;
  let userOverrides = new Set();

  const yearRegex = /^\d{4}$/;
  const workbook = window.enterpriseWorkbookOptions || {};
  const resolveUserId = (value) => workbook.userId?.(value) || String(value || "").trim();
  const resolveUserName = (value) => workbook.userDisplayName?.(value) || String(value || "").trim();
  const uniq = (values) => [...new Set((values || []).filter(Boolean).map((v) => String(v).trim()))];
  const nonEmpty = (values, fallback) => (Array.isArray(values) && values.length ? values : fallback);
  const notify = (m, k = "success") => window.enterpriseStrategyUi?.notify?.(m, k);
  const fallbackColumns = [
    { key: "id", label: "Objective ID" }, { key: "name", label: "Objective" }, { key: "parentGoalId", label: "Parent Goal" },
    { key: "owner", label: "Owner" }, { key: "status", label: "Status" }, { key: "type", label: "Type" },
    { key: "priority", label: "Priority" }, { key: "inheritCompanyScope", label: "Inherit Scope" }, { key: "primaryCompanyId", label: "Primary Company" }, { key: "applicableCompanyIds", label: "Applicable Companies" }, { key: "contributionType", label: "Contribution Type" },
    { key: "contributionWeight", label: "Contribution Weight" }, { key: "targetCount", label: "# Targets" },
    { key: "version", label: "Version" }, { key: "actions", label: "Actions" }
  ];
  let tableControls = null;
  try {
    tableControls = window.enterpriseTableControls?.create({
      pageKey: "objectives",
      storageKey: "objectivesTableLayout",
      columnsButtonId: "objective-columns-btn",
      columns: [
        { key: "id", label: "Objective ID", defaultVisible: false },
        { key: "name", label: "Objective", defaultVisible: true },
        { key: "parentGoalId", label: "Parent Goal", defaultVisible: true },
        { key: "owner", label: "Owner", defaultVisible: true },
        { key: "status", label: "Status", defaultVisible: true },
        { key: "type", label: "Type", defaultVisible: true },
        { key: "priority", label: "Priority", defaultVisible: true },
        { key: "inheritCompanyScope", label: "Inherit Scope", defaultVisible: false },
        { key: "primaryCompanyId", label: "Primary Company", defaultVisible: false },
        { key: "applicableCompanyIds", label: "Applicable Companies", defaultVisible: false },
        { key: "contributionType", label: "Contribution Type", defaultVisible: true },
        { key: "contributionWeight", label: "Contribution Weight", defaultVisible: false },
        { key: "startYear", label: "Start Year", defaultVisible: true },
        { key: "endYear", label: "End Year", defaultVisible: true },
        { key: "entityScope", label: "Entity Scope", defaultVisible: false },
        { key: "targetCount", label: "# Targets", defaultVisible: false },
        { key: "version", label: "Version", defaultVisible: false },
        { key: "actions", label: "Actions", defaultVisible: true }
      ],
      onChange: () => renderFiltered()
    }) || null;
  } catch (err) {
    console.error("objectives table controls init failed", err);
  }
  filterSummaryHost = document.getElementById("objective-active-filters")
    || window.enterpriseTablePageUtils?.ensureFilterSummaryHost?.(document.getElementById("objective-open-filters")?.parentElement || null, "objectives");
  pager = window.enterpriseTablePageUtils?.createPager?.({
    pageKey: "objectivesTable",
    tableEl: document.getElementById("objectives-table"),
    tableControls,
    defaultPageSize: 25,
    onChange: () => renderFiltered(false)
  });
  const parseDateIso = (value) => {
    const s = String(value || "").trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
  };
  const parseYear = (value) => {
    const s = String(value || "").trim();
    if (!s) return null;
    const normalize = (year) => (Number.isInteger(year) && year >= 1900 && year <= 2200 ? year : null);
    if (/^\d{4}$/.test(s)) return normalize(Number(s));
    const dmy = s.match(/^(\d{2})[./-](\d{2})[./-](\d{4})$/);
    if (dmy) {
      const day = Number(dmy[1]);
      const month = Number(dmy[2]);
      const year = Number(dmy[3]);
      const dt = new Date(year, month - 1, day);
      if (dt.getFullYear() === year && dt.getMonth() === month - 1 && dt.getDate() === day) return normalize(year);
      return null;
    }
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) {
      const year = Number(iso[1]);
      const month = Number(iso[2]);
      const day = Number(iso[3]);
      const dt = new Date(year, month - 1, day);
      if (dt.getFullYear() === year && dt.getMonth() === month - 1 && dt.getDate() === day) return normalize(year);
      return null;
    }
    return null;
  };
  const yearToStartDateIso = (year) => year ? `${year}-01-01` : null;
  const yearToEndDateIso = (year) => year ? `${year}-12-31` : null;
  const yearValueFromDate = (value) => {
    const year = fromDateToYear(value);
    return year || "";
  };
  const fromDateToYear = (value) => {
    if (!value) return "";
    const year = String(value).slice(0, 4);
    return yearRegex.test(year) ? year : "";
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
  const objectiveHorizonIsoFromInput = (id) => {
    const el = document.getElementById(id);
    if (!el) return "";
    if (window.esbpHorizonDates?.getIsoFromInput) {
      const iso = String(window.esbpHorizonDates.getIsoFromInput(el) || "").trim();
      if (iso) return iso;
    }
    const raw = String(el.value || "").trim();
    return parseDmyToIso(raw) || raw;
  };
  const objectiveHorizonYearFromInput = (id) => parseYear(objectiveHorizonIsoFromInput(id) || document.getElementById(id)?.value);
  const setObjectiveHorizonInputFromYear = (id, year, isEnd, triggerChange = false) => {
    const el = document.getElementById(id);
    if (!el) return;
    const y = parseYear(year);
    if (!y) {
      if (window.esbpHorizonDates?.setInputIso) window.esbpHorizonDates.setInputIso(el, "", triggerChange);
      else {
        el.value = "";
        if (triggerChange) el.dispatchEvent(new Event("change", { bubbles: true }));
      }
      return;
    }
    const iso = isEnd ? `${y}-12-31` : `${y}-01-01`;
    if (window.esbpHorizonDates?.setInputIso) {
      window.esbpHorizonDates.setInputIso(el, iso, triggerChange);
    } else {
      el.value = iso;
      if (triggerChange) el.dispatchEvent(new Event("change", { bubbles: true }));
    }
  };
  const setObjectiveHorizonInputFromRaw = (id, raw, isEnd, triggerChange = false) => {
    const el = document.getElementById(id);
    if (!el) return;
    const text = String(raw || "").trim();
    if (!text) {
      if (window.esbpHorizonDates?.setInputIso) window.esbpHorizonDates.setInputIso(el, "", triggerChange);
      else {
        el.value = "";
        if (triggerChange) el.dispatchEvent(new Event("change", { bubbles: true }));
      }
      return;
    }
    const isoMatch = text.match(/^(\d{4}-\d{2}-\d{2})/);
    const iso = parseDmyToIso(text) || (isoMatch ? isoMatch[1] : "");
    if (iso && window.esbpHorizonDates?.setInputIso) {
      window.esbpHorizonDates.setInputIso(el, iso, triggerChange);
      return;
    }
    const year = parseYear(text);
    if (year) {
      setObjectiveHorizonInputFromYear(id, year, isEnd, triggerChange);
      return;
    }
    el.value = text;
    if (triggerChange) el.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const setObjectiveHorizonBounds = (id, hasBounds, minYear, maxYear, isEnd) => {
    const el = document.getElementById(id);
    if (!el) return;
    const min = hasBounds ? minYear : 2000;
    const max = hasBounds ? maxYear : 2200;
    const minIso = `${String(min).padStart(4, "0")}-01-01`;
    const maxIso = `${String(max).padStart(4, "0")}-12-31`;
    if (el._flatpickr) {
      el._flatpickr.set("minDate", minIso);
      el._flatpickr.set("maxDate", maxIso);
      return;
    }
    el.min = minIso;
    el.max = maxIso;
    if (isEnd && el.placeholder === "dd/mm/yyyy") {
      // no-op; keeps end date intent explicit
    }
  };
  const maxIsoDate = (left, right) => {
    if (!left) return right || null;
    if (!right) return left || null;
    return left > right ? left : right;
  };
  const minIsoDate = (left, right) => {
    if (!left) return right || null;
    if (!right) return left || null;
    return left < right ? left : right;
  };
  const deriveAllowedHorizonBounds = (parentContext, planningContext) => {
    const goalStart = parseDateIso(parentContext?.goalStartDate || parentContext?.startDate || parentContext?.planningHorizonStart || "");
    const goalEnd = parseDateIso(parentContext?.goalEndDate || parentContext?.endDate || parentContext?.planningHorizonEnd || "");
    const periodStart = parseDateIso(planningContext?.strategyPeriodStartDate || planningContext?.startDate || parentContext?.strategyPeriodStartDate || "");
    const periodEnd = parseDateIso(planningContext?.strategyPeriodEndDate || planningContext?.endDate || parentContext?.strategyPeriodEndDate || "");
    // Objective horizon containment is governed only by Parent Goal years.
    // Strategy Period remains contextual/informational in Objective UX.
    const allowedStart = goalStart;
    const allowedEnd = goalEnd;
    return {
      goalStart,
      goalEnd,
      periodStart,
      periodEnd,
      allowedStart,
      allowedEnd,
      hasAllowedBounds: Boolean(allowedStart && allowedEnd && allowedEnd >= allowedStart)
    };
  };
  const clampYearWithin = (yearValue, minYear, maxYear) => {
    const parsed = parseYear(yearValue);
    if (!parsed) return "";
    if (minYear && parsed < minYear) return String(minYear);
    if (maxYear && parsed > maxYear) return String(maxYear);
    return String(parsed);
  };
  const formatDateInput = (value) => {
    const s = String(value || "").trim();
    if (!s) return "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const date = new Date(s);
    if (Number.isNaN(date.getTime())) return "";
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
  };
  const objectiveFieldIds = [
    "objective-id", "objective-name", "objective-parent-goal", "objective-owner", "objective-status", "objective-type",
    "objective-priority", "objective-statement", "objective-strategic-theme", "objective-executive-sponsor",
    "objective-co-owners", "objective-approver", "objective-approval-group", "objective-review-owner", "objective-approval-status",
    "objective-approval-route-type",
    "objective-contribution-type", "objective-contribution-weight", "objective-planning-cycle",
    "objective-horizon-start-date", "objective-horizon-end-date", "objective-dependency-type", "objective-dependency-notes",
    "objective-inherit-company-scope", "objective-primary-company", "objective-applicable-companies",
    "objective-business-unit", "objective-region", "objective-primary-kpi", "objective-kpi-uom",
    "objective-direction", "objective-reporting-frequency", "objective-threshold-model",
    "objective-local-metric", "objective-local-metric-role",
    "objective-allow-multiple-target-metrics", "objective-allow-row-threshold-overrides",
    "objective-linked-initiatives", "objective-linked-projects", "objective-linked-risk-issues", "objective-linked-dependencies",
    "objective-decision-reference", "objective-evidence-reference", "objective-effective-date",
    "objective-review-cadence", "objective-next-review-date", "objective-change-reason"
  ];
  const selectedValues = (id) => {
    const el = document.getElementById(id);
    if (!el) return [];
    return Array.from(el.selectedOptions || []).map((x) => String(x.value || "").trim()).filter(Boolean);
  };
  const setSelectedValues = (id, values) => {
    const set = new Set((values || []).map((x) => String(x || "").trim()).filter(Boolean));
    const el = document.getElementById(id);
    if (!el) return;
    Array.from(el.options || []).forEach((opt) => { opt.selected = set.has(String(opt.value || "").trim()); });
    if (window.jQuery && window.jQuery(el).hasClass("select2-hidden-accessible")) window.jQuery(el).trigger("change.select2");
  };
  const parseDelimitedIds = (value) => String(value || "").split(",").map((x) => x.trim()).filter(Boolean);
  const parseDateOrFiscal = (value) => {
    const s = String(value || "").trim();
    if (!s) return { targetDate: null, fiscalPeriodId: null };
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return { targetDate: s, fiscalPeriodId: null };
    return { targetDate: null, fiscalPeriodId: s };
  };
  const thresholdModelRequiresValue = (thresholdModelId) => {
    const model = String(thresholdModelId || "").toLowerCase();
    return model.includes("rag")
      || model.includes("green / amber / red")
      || model.includes("target range")
      || model.includes("minimum threshold")
      || model.includes("maximum threshold")
      || model.includes("tolerance")
      || model.includes("band");
  };
  const contributionTypeRequiresWeight = (contributionTypeId) => {
    const value = String(contributionTypeId || "").toLowerCase();
    return value === "weighted" || value === "weightedcontribution";
  };
  const filterLabels = {
    search: "Search",
    parent: "Parent Goal",
    owner: "Owner",
    status: "Status",
    type: "Type",
    priority: "Priority",
    contributionType: "Contribution Type",
    inheritCompanyScope: "Inherit Scope",
    company: "Company",
    startYear: "Start Year",
    endYear: "End Year",
    scope: "Entity Scope"
  };
  const editablePrefillFieldIds = [
    "objective-owner", "objective-executive-sponsor", "objective-review-owner", "objective-priority",
    "objective-horizon-start-date", "objective-horizon-end-date", "objective-review-cadence",
    "objective-approval-route-type", "objective-approver", "objective-approval-group",
    "objective-primary-kpi", "objective-kpi-uom", "objective-direction", "objective-reporting-frequency", "objective-threshold-model"
  ];
  const goalTypeObjectiveTypeCompatibility = {
    Growth: ["Growth", "Financial", "Market", "Customer", "Portfolio"],
    Operations: ["Operations", "Capability", "Risk", "Transformation"],
    Transformation: ["Transformation", "Innovation", "Capability", "People", "Portfolio"],
    Risk: ["Risk", "Operations", "Capability"],
    Financial: ["Financial", "Growth", "Portfolio", "Risk"]
  };
  const withSuppressedOverrideTracking = (fn) => {
    suppressOverrideTracking = true;
    try { fn(); } finally { suppressOverrideTracking = false; }
  };
  const trackUserOverride = (fieldId) => {
    if (suppressOverrideTracking || isEditMode) return;
    if (editablePrefillFieldIds.includes(fieldId)) userOverrides.add(fieldId);
  };
  const compatibleObjectiveTypes = (goalType, allTypes) => {
    const key = String(goalType || "").trim();
    const allowed = goalTypeObjectiveTypeCompatibility[key];
    if (!allowed?.length) return allTypes;
    const out = allTypes.filter((x) => allowed.includes(x));
    return out.length ? out : allTypes;
  };
  function companyLabelById(id) {
    const company = (workbook.companies || []).find((c) => String(c.companyId || "").toLowerCase() === String(id || "").toLowerCase());
    return company ? (workbook.companyLabel?.(company) || company.companyName || company.companyId) : String(id || "");
  }

  function goalLabel(goalId) {
    const goal = goalsCache.find((g) => g.id === goalId);
    return goal ? `${goal.id} - ${goal.name}` : goalId || "";
  }

  function selectedGoalIdFromForm() {
    return String(document.getElementById("objective-parent-goal")?.value || "").trim();
  }

  function ensureObjectivePlanningOption(periodId, label) {
    const selectEl = document.getElementById("objective-planning-cycle");
    if (!selectEl || !periodId) return;
    const normalizedId = String(periodId).trim();
    const existing = Array.from(selectEl.options || []).find((o) => String(o.value || "").trim() === normalizedId);
    if (existing) {
      if (label) existing.textContent = label;
      return;
    }
    const option = document.createElement("option");
    option.value = normalizedId;
    option.textContent = label || normalizedId;
    selectEl.appendChild(option);
  }

  function strategyPeriodDisplayLabel(period) {
    const code = String(period?.strategyPeriodCode || period?.code || "").trim();
    const name = String(period?.strategyPeriodName || period?.name || "").trim() || "Strategy Period";
    const startYear = fromDateToYear(period?.strategyPeriodStartDate || period?.startDate || "");
    const endYear = fromDateToYear(period?.strategyPeriodEndDate || period?.endDate || "");
    const periodRange = startYear && endYear ? `${startYear}-${endYear}` : "Year envelope unavailable";
    const title = [code, name].filter(Boolean).join(" - ");
    return `${title || "Inherited Strategy Period"} | ${periodRange}`;
  }

  function applyObjectivePlanningContextUi() {
    const helperEl = document.getElementById("objective-planning-context-helper");
    const allowedHelperEl = document.getElementById("objective-allowed-horizon-helper");
    const planningEl = document.getElementById("objective-planning-cycle");
    const startEl = document.getElementById("objective-horizon-start-date");
    const endEl = document.getElementById("objective-horizon-end-date");
    const parentGoalId = selectedGoalIdFromForm();
    const hasParent = Boolean(parentGoalId);
    const context = selectedGoalPlanningContext || null;
    const bounds = deriveAllowedHorizonBounds(selectedParentGoalContext, context);
    const startBound = parseYear(fromDateToYear(bounds.allowedStart));
    const endBound = parseYear(fromDateToYear(bounds.allowedEnd));
    const hasBounds = Boolean(bounds.hasAllowedBounds && startBound && endBound && endBound >= startBound);

    if (planningEl) {
      planningEl.disabled = true;
      const planningHost = planningEl.closest(".col-12, .col-md-3, .col-md-4, .col-md-6, .col-md-8");
      planningHost?.classList.toggle("es-inherited-scope", hasParent);
    }
    if (startEl) {
      setObjectiveHorizonBounds("objective-horizon-start-date", hasBounds, startBound, endBound, false);
      startEl.disabled = !hasParent;
      const host = startEl.closest(".col-12, .col-md-3, .col-md-4, .col-md-6, .col-md-8");
      host?.classList.toggle("es-inherited-scope", hasParent);
    }
    if (endEl) {
      setObjectiveHorizonBounds("objective-horizon-end-date", hasBounds, startBound, endBound, true);
      endEl.disabled = !hasParent;
      const host = endEl.closest(".col-12, .col-md-3, .col-md-4, .col-md-6, .col-md-8");
      host?.classList.toggle("es-inherited-scope", hasParent);
    }

    if (!hasParent) {
      if (helperEl) helperEl.textContent = "Strategy Period is inherited from Parent Goal.";
      if (allowedHelperEl) allowedHelperEl.textContent = "Inherited bounds: select Parent Goal first.";
      return;
    }

    if (helperEl) {
      helperEl.textContent = context?.strategyPeriodId
        ? "Inherited from Parent Goal. Strategy Period cannot be changed here."
        : "Strategy Period is inherited from Parent Goal.";
    }
    if (allowedHelperEl) {
      allowedHelperEl.textContent = hasBounds
        ? `Inherited bounds: ${startBound}-${endBound}. You may narrow, but not extend.`
        : "Inherited bounds are unavailable from Parent Goal.";
    }
  }

  function refreshParentMetricSummary() {
    const summary = document.getElementById("objective-parent-metric-summary");
    if (!summary) return;
    const parentGoalId = selectedGoalIdFromForm();
    const parentGoalName = selectedParentGoalContext?.goalName || goalsCache.find((g) => g.id === parentGoalId)?.name || "";
    const parentGoalLabel = parentGoalId ? `${parentGoalId}${parentGoalName ? ` - ${parentGoalName}` : ""}` : "-";
    const parentStartYear = fromDateToYear(selectedParentGoalContext?.goalStartDate || selectedParentGoalContext?.startDate || "");
    const parentEndYear = fromDateToYear(selectedParentGoalContext?.goalEndDate || selectedParentGoalContext?.endDate || "");
    const parentHorizonLabel = parentStartYear && parentEndYear ? `${parentStartYear}-${parentEndYear}` : "-";
    const selectedMetric = document.getElementById("objective-primary-kpi");
    const selectedMetricLabel = selectedMetric?.selectedOptions?.[0]?.textContent?.trim() || selectedMetric?.value || "-";
    const unit = document.getElementById("objective-kpi-uom")?.value || "-";
    const direction = document.getElementById("objective-direction")?.value || "-";
    const aggregation = (workbook.objectiveTargetAggregation || ["Sum"])[0] || "Sum";
    summary.innerHTML = [
      '<span class="badge bg-label-primary me-1">Inherited</span>',
      '<span class="badge bg-label-info me-1">Contribution KPI</span>',
      '<span class="badge bg-label-warning">Lineage from Goal</span>',
      `<div class="small text-muted mt-1">Parent Goal ${parentGoalLabel} | Parent Metric ${selectedMetricLabel} | Unit ${unit} | Direction ${direction} | Aggregation ${aggregation} | Goal Horizon ${parentHorizonLabel}</div>`
    ].join("");
  }

  function applyInheritedMetricReadOnlyStyle(fieldId, inheritedLocked) {
    const el = document.getElementById(fieldId);
    if (!el) return;
    const host = el.closest(".col-12, .col-md-4, .col-md-6");
    host?.classList.toggle("es-inherited-scope", inheritedLocked);
    if (inheritedLocked) {
      el.setAttribute("title", "Inherited from Parent Goal");
    } else {
      el.removeAttribute("title");
    }
    if (window.jQuery && window.jQuery(el).hasClass("select2-hidden-accessible")) {
      const s2 = window.jQuery(el).data("select2");
      const container = s2?.$container;
      if (container) {
        container.toggleClass("opacity-75", inheritedLocked);
        container.find(".select2-selection")
          .toggleClass("bg-body-tertiary", inheritedLocked)
          .toggleClass("border-secondary-subtle", inheritedLocked);
      }
    }
  }

  function targetRow(yearlyValue, idx = 1) {
    const rowWrap = document.createElement("div");
    rowWrap.className = "target-row-wrap";
    const row = document.createElement("div");
    row.className = "es-compact-table-row target-row";
    row.innerHTML =
      '<div><input type="number" class="form-control form-control-sm target-year text-center bg-body-tertiary" readonly /></div>' +
      '<div><input type="number" step="0.01" class="form-control form-control-sm target-value text-end" aria-label="Target Value" /></div>' +
      '<div><input type="number" step="0.01" class="form-control form-control-sm target-actual text-end" aria-label="Actual Value" /></div>' +
      '<div><input type="number" step="0.01" class="form-control form-control-sm target-forecast text-end" aria-label="Forecast Value" /></div>' +
      '<div><input type="number" step="0.01" class="form-control form-control-sm target-threshold-min text-end" aria-label="Threshold Min" /></div>' +
      '<div><input type="number" step="0.01" class="form-control form-control-sm target-threshold-max text-end" aria-label="Threshold Max" /></div>' +
      '<div><input type="number" step="0.01" min="0" max="100" class="form-control form-control-sm target-contribution-weight text-end" aria-label="Contribution Weight" /></div>' +
      '<div><input class="form-control form-control-sm target-commentary" aria-label="Commentary" /></div>';
    row.querySelectorAll("input").forEach((el) => {
      el.addEventListener("input", markDirty);
      el.addEventListener("change", markDirty);
    });
    row.dataset.metricName = `Year ${idx}`;
    row.querySelector(".target-year").value = String(yearlyValue?.year || "");
    row.querySelector(".target-value").value = yearlyValue?.targetValue ?? "";
    row.querySelector(".target-actual").value = yearlyValue?.actualValue ?? "";
    row.querySelector(".target-forecast").value = yearlyValue?.forecastValue ?? "";
    row.querySelector(".target-threshold-min").value = yearlyValue?.thresholdMin ?? "";
    row.querySelector(".target-threshold-max").value = yearlyValue?.thresholdMax ?? "";
    row.querySelector(".target-contribution-weight").value = yearlyValue?.contributionWeight ?? "";
    row.querySelector(".target-commentary").value = yearlyValue?.commentary ?? "";
    const rowErrors = document.createElement("div");
    rowErrors.className = "target-row-errors small text-danger d-none";
    rowErrors.setAttribute("aria-live", "polite");
    rowWrap.appendChild(row);
    rowWrap.appendChild(rowErrors);
    return rowWrap;
  }

  function budgetRow(yearlyBudget, idx = 1) {
    const row = document.createElement("div");
    row.className = "es-compact-table-row budget-row";
    row.innerHTML =
      '<div><input type="number" class="form-control form-control-sm budget-year text-center bg-body-tertiary" readonly /></div>' +
      '<div><input type="number" step="0.01" class="form-control form-control-sm budget-requested text-end" /></div>' +
      '<div><input type="number" step="0.01" class="form-control form-control-sm budget-approved text-end" /></div>' +
      '<div><input type="number" step="0.01" class="form-control form-control-sm budget-forecast text-end" /></div>' +
      '<div><input type="number" step="0.01" class="form-control form-control-sm budget-actual text-end" /></div>' +
      '<div><input type="number" step="0.01" class="form-control form-control-sm budget-variance text-end" /></div>' +
      '<div><input class="form-control form-control-sm budget-commentary" /></div>';
    row.querySelectorAll("input").forEach((el) => {
      el.addEventListener("input", markDirty);
      el.addEventListener("change", markDirty);
    });
    row.querySelector(".budget-year").value = String(yearlyBudget?.year || "");
    row.querySelector(".budget-requested").value = yearlyBudget?.requestedBudget ?? "";
    row.querySelector(".budget-approved").value = yearlyBudget?.approvedBudget ?? "";
    row.querySelector(".budget-forecast").value = yearlyBudget?.forecastBudget ?? "";
    row.querySelector(".budget-actual").value = yearlyBudget?.actualBudget ?? "";
    row.querySelector(".budget-variance").value = yearlyBudget?.varianceAmount ?? "";
    row.querySelector(".budget-commentary").value = yearlyBudget?.commentary ?? "";
    row.dataset.rowId = `budget-${idx}`;
    return row;
  }

  function dependencyRow(dep, idx = 1) {
    const depTypeOpts = (workbook.dependencyTypes || []).map((v) => `<option value="${v}">${v}</option>`).join("");
    const objTypeOpts = (workbook.dependencyObjectTypes || ["Objective", "Initiative", "Project", "External", "Milestone", "Other"]).map((v) => `<option value="${v}">${v}</option>`).join("");
    const criticalityOpts = (workbook.dependencyCriticalities || ["Critical", "High", "Medium", "Low"]).map((v) => `<option value="${v}">${v}</option>`).join("");
    const row = document.createElement("div");
    row.className = "es-compact-table-row dependency-row";
    row.innerHTML =
      `<div><select class="form-select form-select-sm dep-type"><option value="">Select</option>${depTypeOpts}</select></div>` +
      `<div><select class="form-select form-select-sm dep-object-type"><option value="">Select</option>${objTypeOpts}</select></div>` +
      '<div><input class="form-control form-control-sm dep-reference-id" /></div>' +
      '<div><input class="form-control form-control-sm dep-reference-text" /></div>' +
      `<div><select class="form-select form-select-sm dep-criticality"><option value="">Select</option>${criticalityOpts}</select></div>` +
      '<div><button type="button" class="btn btn-sm btn-outline-danger dep-remove">Remove</button></div>';
    row.querySelector(".dep-remove").addEventListener("click", () => {
      row.remove();
      syncDependenciesEmptyState();
      markDirty();
    });
    row.querySelectorAll("input, select").forEach((el) => {
      el.addEventListener("input", markDirty);
      el.addEventListener("change", markDirty);
    });
    if (dep) {
      row.querySelector(".dep-type").value = dep.dependencyTypeId || "";
      row.querySelector(".dep-object-type").value = dep.dependencyObjectType || "";
      row.querySelector(".dep-reference-id").value = dep.dependencyReferenceId || "";
      row.querySelector(".dep-reference-text").value = dep.dependencyReferenceText || "";
      row.querySelector(".dep-criticality").value = dep.dependencyCriticality || "";
    } else {
      row.querySelector(".dep-type").value = document.getElementById("objective-dependency-type")?.value || "";
    }
    row.dataset.id = dep?.id || `dep-${idx}`;
    return row;
  }

  function syncTargetsEmptyState() {
    const emptyEl = document.getElementById("objective-targets-empty");
    if (!emptyEl || !targetHost) return;
    emptyEl.classList.toggle("d-none", targetHost.querySelectorAll(".target-row").length > 0);
  }

  function syncBudgetsEmptyState() {
    const emptyEl = document.getElementById("objective-budget-empty");
    if (!emptyEl || !budgetHost) return;
    emptyEl.classList.toggle("d-none", budgetHost.querySelectorAll(".budget-row").length > 0);
  }

  function horizonYearsFromForm() {
    const startYear = objectiveHorizonYearFromInput("objective-horizon-start-date");
    const endYear = objectiveHorizonYearFromInput("objective-horizon-end-date");
    if (!startYear || !endYear || endYear < startYear) return [];
    const years = [];
    for (let year = startYear; year <= endYear; year += 1) years.push(year);
    return years;
  }

  function readCurrentTargetRowsByYear() {
    const out = new Map();
    Array.from(targetHost?.querySelectorAll(".target-row") || []).forEach((row) => {
      const year = Number(row.querySelector(".target-year")?.value || 0);
      if (!year) return;
      out.set(year, {
        year,
        targetValue: row.querySelector(".target-value")?.value || "",
        actualValue: row.querySelector(".target-actual")?.value || "",
        forecastValue: row.querySelector(".target-forecast")?.value || "",
        thresholdMin: row.querySelector(".target-threshold-min")?.value || "",
        thresholdMax: row.querySelector(".target-threshold-max")?.value || "",
        contributionWeight: row.querySelector(".target-contribution-weight")?.value || "",
        commentary: row.querySelector(".target-commentary")?.value || ""
      });
    });
    return out;
  }

  function readCurrentBudgetRowsByYear() {
    const out = new Map();
    Array.from(budgetHost?.querySelectorAll(".budget-row") || []).forEach((row) => {
      const year = Number(row.querySelector(".budget-year")?.value || 0);
      if (!year) return;
      out.set(year, {
        year,
        requestedBudget: row.querySelector(".budget-requested")?.value || "",
        approvedBudget: row.querySelector(".budget-approved")?.value || "",
        forecastBudget: row.querySelector(".budget-forecast")?.value || "",
        actualBudget: row.querySelector(".budget-actual")?.value || "",
        varianceAmount: row.querySelector(".budget-variance")?.value || "",
        commentary: row.querySelector(".budget-commentary")?.value || ""
      });
    });
    return out;
  }

  function hasMeaningfulValue(value) {
    const s = String(value ?? "").trim();
    return s !== "";
  }

  function targetRowHasData(row) {
    if (!row) return false;
    return hasMeaningfulValue(row.targetValue) ||
      hasMeaningfulValue(row.actualValue) ||
      hasMeaningfulValue(row.forecastValue) ||
      hasMeaningfulValue(row.thresholdMin) ||
      hasMeaningfulValue(row.thresholdMax) ||
      hasMeaningfulValue(row.contributionWeight) ||
      hasMeaningfulValue(row.commentary);
  }

  function budgetRowHasData(row) {
    if (!row) return false;
    return hasMeaningfulValue(row.requestedBudget) ||
      hasMeaningfulValue(row.approvedBudget) ||
      hasMeaningfulValue(row.forecastBudget) ||
      hasMeaningfulValue(row.actualBudget) ||
      hasMeaningfulValue(row.varianceAmount) ||
      hasMeaningfulValue(row.commentary);
  }

  function restoreLastSyncedHorizonYears() {
    if (lastSyncedHorizonYears.start) {
      setObjectiveHorizonInputFromYear("objective-horizon-start-date", lastSyncedHorizonYears.start, false);
    }
    if (lastSyncedHorizonYears.end) {
      setObjectiveHorizonInputFromYear("objective-horizon-end-date", lastSyncedHorizonYears.end, true);
    }
  }

  function resyncYearlyGrids(options = {}) {
    const confirmOnShrink = options.confirmOnShrink !== false;
    const years = horizonYearsFromForm();
    const hasParentGoal = Boolean(selectedGoalIdFromForm());
    const hasInheritedMetric = Boolean(document.getElementById("objective-primary-kpi")?.value);
    const targetYears = (hasParentGoal && hasInheritedMetric) ? years : [];
    const existingTargets = readCurrentTargetRowsByYear();
    const existingBudgets = readCurrentBudgetRowsByYear();
    if (confirmOnShrink && years.length) {
      const yearSet = new Set(targetYears);
      const budgetYearSet = new Set(years);
      const droppedTargetYears = Array.from(existingTargets.keys()).filter((y) => !yearSet.has(y) && targetRowHasData(existingTargets.get(y)));
      const droppedBudgetYears = Array.from(existingBudgets.keys()).filter((y) => !budgetYearSet.has(y) && budgetRowHasData(existingBudgets.get(y)));
      if (droppedTargetYears.length || droppedBudgetYears.length) {
        const details = [];
        if (droppedTargetYears.length) details.push(`Contribution rows: ${droppedTargetYears.sort((a, b) => a - b).join(", ")}`);
        if (droppedBudgetYears.length) details.push(`Budget rows: ${droppedBudgetYears.sort((a, b) => a - b).join(", ")}`);
        const ok = window.confirm(`Narrowing horizon will remove out-of-range data.\n${details.join("\n")}\n\nContinue?`);
        if (!ok) {
          restoreLastSyncedHorizonYears();
          return false;
        }
      }
    }
    if (targetHost) {
      targetHost.innerHTML = "";
      targetYears.forEach((year, idx) => targetHost.appendChild(targetRow(existingTargets.get(year) || { year }, idx + 1)));
    }
    if (budgetHost) {
      budgetHost.innerHTML = "";
      years.forEach((year, idx) => budgetHost.appendChild(budgetRow(existingBudgets.get(year) || { year }, idx + 1)));
    }
    syncTargetsEmptyState();
    syncBudgetsEmptyState();
    refreshParentBudgetReference();
    lastSyncedHorizonYears = {
      start: years.length ? years[0] : null,
      end: years.length ? years[years.length - 1] : null
    };
    refreshParentMetricSummary();
    return true;
  }

  function refreshParentBudgetReference() {
    const host = document.getElementById("objective-goal-budget-reference");
    if (!host) return;
    const parentGoalId = selectedGoalIdFromForm();
    if (!parentGoalId) {
      host.textContent = "Parent Goal budget reference: unavailable until Parent Goal is selected.";
      return;
    }
    const parentRowsRaw = selectedParentGoalContext?.yearlyBudgets ||
      selectedParentGoalContext?.budgetYearlyValues ||
      selectedParentGoalContext?.yearlyBudgetSubmission ||
      [];
    const parentRows = Array.isArray(parentRowsRaw) ? parentRowsRaw : [];
    const startYear = objectiveHorizonYearFromInput("objective-horizon-start-date");
    const endYear = objectiveHorizonYearFromInput("objective-horizon-end-date");
    const inRange = parentRows
      .map((x) => Number(x?.year || 0))
      .filter((year) => Number.isInteger(year) && year > 0)
      .filter((year) => (!startYear || year >= startYear) && (!endYear || year <= endYear));
    const uniqueYears = [...new Set(inRange)].sort((a, b) => a - b);
    if (!uniqueYears.length) {
      host.textContent = "Parent Goal budget reference: no yearly reference rows available for current Objective horizon.";
      return;
    }
    const compactYears = uniqueYears.slice(0, 6).join(", ");
    const suffix = uniqueYears.length > 6 ? ` +${uniqueYears.length - 6} more` : "";
    host.textContent = `Parent Goal budget reference years: ${compactYears}${suffix}.`;
  }

  function syncDependenciesEmptyState() {
    const emptyEl = document.getElementById("objective-dependencies-empty");
    if (!emptyEl || !dependencyHost) return;
    emptyEl.classList.toggle("d-none", dependencyHost.querySelectorAll(".dependency-row").length > 0);
  }

  function syncApprovalRouteUi() {
    const routeEl = document.getElementById("objective-approval-route-type");
    if (!routeEl) return;
    const route = routeEl.value || "";
    const approverWrap = document.getElementById("objective-approver-wrap");
    const groupWrap = document.getElementById("objective-approval-group-wrap");
    const approverEl = document.getElementById("objective-approver");
    const groupEl = document.getElementById("objective-approval-group");
    const isIndividual = route === "IndividualApprover";
    const isGroup = route === "ApprovalGroup";
    approverWrap?.classList.toggle("d-none", !isIndividual);
    groupWrap?.classList.toggle("d-none", !isGroup);
    if (approverEl) approverEl.disabled = !isIndividual;
    if (groupEl) groupEl.disabled = !isGroup;
    if (approverEl) approverEl.required = isIndividual;
    if (groupEl) groupEl.required = isGroup;
    if (!isIndividual && approverEl) approverEl.value = "";
    if (!isGroup && groupEl) groupEl.value = "";
    if (window.jQuery) {
      if (approverEl) window.jQuery(approverEl).trigger("change.select2");
      if (groupEl) window.jQuery(groupEl).trigger("change.select2");
    }
  }

  function syncContributionWeightUi() {
    const type = document.getElementById("objective-contribution-type")?.value || "";
    const weightEl = document.getElementById("objective-contribution-weight");
    const required = contributionTypeRequiresWeight(type);
    if (!weightEl) return;
    weightEl.disabled = !required;
    weightEl.required = required;
    if (!required) weightEl.value = "";
    weightEl.closest(".col-12")?.classList.toggle("d-none", !required);
  }

  function syncTargetMetricOverrideUi() {
    // Inherited metric structure must remain locked at objective level.
    const hasParent = Boolean(selectedGoalIdFromForm());
    const primaryMetricSelected = Boolean(document.getElementById("objective-primary-kpi")?.value);
    const inheritedLocked = hasParent && primaryMetricSelected;
    setInheritedFieldState("objective-primary-kpi", inheritedLocked);
    setInheritedFieldState("objective-kpi-uom", inheritedLocked);
    setInheritedFieldState("objective-direction", inheritedLocked);
    setInheritedFieldState("objective-reporting-frequency", inheritedLocked);
    setInheritedFieldState("objective-threshold-model", inheritedLocked);
    applyInheritedMetricReadOnlyStyle("objective-primary-kpi", inheritedLocked);
    applyInheritedMetricReadOnlyStyle("objective-kpi-uom", inheritedLocked);
    applyInheritedMetricReadOnlyStyle("objective-direction", inheritedLocked);
    applyInheritedMetricReadOnlyStyle("objective-reporting-frequency", inheritedLocked);
    applyInheritedMetricReadOnlyStyle("objective-threshold-model", inheritedLocked);
    const multiMetricsEl = document.getElementById("objective-allow-multiple-target-metrics");
    if (multiMetricsEl && hasParent) {
      multiMetricsEl.checked = false;
      multiMetricsEl.disabled = true;
    } else if (multiMetricsEl) {
      multiMetricsEl.disabled = false;
    }
    refreshParentMetricSummary();
    return;
  }

  function syncThresholdOverrideUi() {
    return;
  }

  async function refreshObjectiveIdPreview() {
    const el = document.getElementById("objective-id");
    if (!el || isEditMode) return;
    el.readOnly = true;
    el.placeholder = "Loading preview…";
    try {
      const p = await window.strategyEnterpriseMetaApi?.runtimeIdPreview?.();
      el.value = p?.objectiveId || "";
      el.placeholder = "";
    } catch {
      el.value = "";
      el.placeholder = "Assigned when you save";
    }
  }

  async function openEditor(item) {
    await hydrateObjectiveFormLookups();
    initObjectiveSelect2();
    isEditMode = Boolean(item?.id);
    userOverrides = new Set();
    selectedParentGoalContext = null;
    selectedGoalPlanningContext = null;
    lastParentGoalId = item?.parentGoalId || "";
    modalTitle.textContent = isEditMode ? "Edit Objective" : "Create Objective";
    saveBtn.textContent = isEditMode ? "Save Changes" : "Create Objective";

    const idEl = document.getElementById("objective-id");
    if (idEl) {
      if (isEditMode) {
        idEl.value = item?.id || "";
        idEl.readOnly = true;
        idEl.placeholder = "";
      } else {
        idEl.value = "";
        void refreshObjectiveIdPreview();
      }
    }
    document.getElementById("objective-name").value = item?.name || "";
    document.getElementById("objective-parent-goal").value = item?.parentGoalId || "";
    if (window.jQuery && window.jQuery("#objective-parent-goal").hasClass("select2-hidden-accessible")) {
      window.jQuery("#objective-parent-goal").trigger("change.select2");
    }
    document.getElementById("objective-owner").value = resolveUserId(item?.owner || "");
    document.getElementById("objective-executive-sponsor").value = resolveUserId(item?.executiveSponsor || "");
    const approvalRouteEl = document.getElementById("objective-approval-route-type");
    if (approvalRouteEl) approvalRouteEl.value = item?.approvalRouteType || "IndividualApprover";
    document.getElementById("objective-approver").value = resolveUserId(item?.approverId || item?.approvedById || "");
    setSelectedValues("objective-co-owners", item?.coOwnerIds || []);
    document.getElementById("objective-approval-group").value = item?.approvalGroupId || item?.approvalGroup || "";
    document.getElementById("objective-review-owner").value = resolveUserId(item?.reviewOwnerId || item?.reviewOwner || "");
    document.getElementById("objective-approval-status").value = item?.approvalStatus || "Draft";
    document.getElementById("objective-status").value = item?.status || "Draft";
    document.getElementById("objective-type").value = item?.type || "";
    document.getElementById("objective-priority").value = item?.priority || "Medium";
    document.getElementById("objective-statement").value = item?.statement || "";
    document.getElementById("objective-strategic-theme").value = item?.strategicTheme || "";
    document.getElementById("objective-contribution-type").value = item?.contributionType || "Supports";
    document.getElementById("objective-contribution-weight").value = item?.contributionWeight ?? "";
    currentContributionWeight = item?.contributionWeight ?? 0;
    setObjectiveHorizonInputFromRaw("objective-horizon-start-date", item?.timeHorizonStart || yearValueFromDate(item?.timeHorizonStart), false);
    setObjectiveHorizonInputFromRaw("objective-horizon-end-date", item?.timeHorizonEnd || yearValueFromDate(item?.timeHorizonEnd), true);
    document.getElementById("objective-planning-cycle").value = item?.planningCycleId || item?.planningCycle || "";
    document.getElementById("objective-dependency-type").value = item?.dependencyType || "";
    document.getElementById("objective-dependency-notes").value = item?.dependencyNotes || "";
    document.getElementById("objective-primary-kpi").value = item?.primaryMetricId || item?.primaryKpiMetric || "";
    document.getElementById("objective-kpi-uom").value = item?.unitOfMeasure || "";
    document.getElementById("objective-direction").value = item?.directionOfPerformance || "";
    document.getElementById("objective-reporting-frequency").value = item?.reportingFrequency || "";
    document.getElementById("objective-threshold-model").value = item?.thresholdModel || "";
    const localMetric = (item?.metrics || []).find((m) => String(m.metricClass || "").toLowerCase() === "local");
    document.getElementById("objective-local-metric").value = localMetric?.metricDefId || localMetric?.metricId || "";
    document.getElementById("objective-local-metric-role").value = localMetric?.metricRole || "Local";
    const allowMultiEl = document.getElementById("objective-allow-multiple-target-metrics");
    const allowThresholdOverridesEl = document.getElementById("objective-allow-row-threshold-overrides");
    if (allowMultiEl) allowMultiEl.checked = item?.allowMultipleTargetMetrics === true;
    if (allowThresholdOverridesEl) allowThresholdOverridesEl.checked = item?.allowRowThresholdOverrides === true;
    if (document.getElementById("objective-inherit-company-scope")) document.getElementById("objective-inherit-company-scope").checked = item?.inheritCompanyScope !== false;
    if (document.getElementById("objective-primary-company")) document.getElementById("objective-primary-company").value = item?.primaryCompanyId || "";
    setSelectedValues("objective-applicable-companies", item?.applicableCompanyIds || []);
    document.getElementById("objective-business-unit").value = item?.businessUnit || "";
    document.getElementById("objective-region").value = item?.region || "";
    document.getElementById("objective-entity-scope-summary").value = item?.entityScope || "";
    setSelectedValues("objective-linked-initiatives", item?.linkedInitiativeIds || []);
    setSelectedValues("objective-linked-projects", item?.linkedProjectIds || []);
    setSelectedValues("objective-linked-risk-issues", item?.linkedRiskIssueIds || []);
    setSelectedValues("objective-linked-dependencies", item?.linkedDependencyIds || []);
    document.getElementById("objective-decision-reference").value = item?.decisionReference || "";
    document.getElementById("objective-evidence-reference").value = item?.evidenceReference || "";
    document.getElementById("objective-approved-by").value = item?.approvedBy || "";
    document.getElementById("objective-approved-on").value = formatDateInput(item?.approvedOn);
    document.getElementById("objective-effective-date").value = formatDateInput(item?.effectiveDate);
    document.getElementById("objective-review-cadence").value = item?.reviewCadence || "";
    document.getElementById("objective-next-review-date").value = formatDateInput(item?.nextReviewDate);
    document.getElementById("objective-change-reason").value = item?.changeReason || "";
    document.getElementById("objective-version").value = item?.version || 0;
    currentVersion = item?.version || 0;

    const firstMetric = (item?.metrics || [])[0] || null;
    const metricYearly = (firstMetric?.yearlyValues || []).map((y) => ({
      year: y.year,
      targetValue: y.targetValue,
      actualValue: y.actualValue,
      forecastValue: y.forecastValue,
      thresholdMin: y.thresholdMin,
      thresholdMax: y.thresholdMax,
      contributionWeight: firstMetric?.contributionWeight,
      commentary: y.commentary
    }));
    if (targetHost) targetHost.innerHTML = "";
    metricYearly.forEach((y, idx) => targetHost?.appendChild(targetRow(y, idx + 1)));
    if (budgetHost) budgetHost.innerHTML = "";
    (item?.yearlyBudgets || []).forEach((b, idx) => budgetHost?.appendChild(budgetRow({
      year: b.year,
      requestedBudget: b.requestedBudget,
      approvedBudget: b.approvedBudget,
      forecastBudget: b.forecastBudget,
      actualBudget: b.actualBudget,
      varianceAmount: b.varianceAmount,
      commentary: b.commentary
    }, idx + 1)));
    resyncYearlyGrids({ confirmOnShrink: false });
    if (dependencyHost) {
      dependencyHost.innerHTML = "";
      (item?.dependencyLinks || []).forEach((d, idx) => dependencyHost.appendChild(dependencyRow(d, idx + 1)));
    }
    syncTargetsEmptyState();
    syncBudgetsEmptyState();
    syncDependenciesEmptyState();
    errorEl.classList.add("d-none");
    errorEl.textContent = "";
    coverageWarn.classList.toggle("d-none", isEditMode ? true : false);
    isDirty = false;
    hasSubmitAttempt = false;
    syncCompanyOverrideUi();
    syncApprovalRouteUi();
    syncContributionWeightUi();
    syncTargetMetricOverrideUi();
    syncThresholdOverrideUi();
    updateEntityScopeSummary();
    if (item?.parentGoalId) {
      void applyParentGoalDefaults(item.parentGoalId, { forceRefreshPrefill: false });
    } else {
      applyObjectivePlanningContextUi();
      refreshParentBudgetReference();
    }
    applyValidation();
    modal?.show();
  }

  function markDirty() {
    isDirty = true;
    applyValidation();
  }

  function syncCompanyOverrideUi() {
    const readOnly = document.getElementById("objective-inherit-company-scope")?.checked ?? true;
    const hasParent = Boolean(selectedGoalIdFromForm());
    const primaryEl = document.getElementById("objective-primary-company");
    const applicableEl = document.getElementById("objective-applicable-companies");
    const buEl = document.getElementById("objective-business-unit");
    const regionEl = document.getElementById("objective-region");
    const inheritedBadge = document.getElementById("objective-scope-inherited-badge");
    inheritedBadge?.classList.toggle("d-none", !readOnly);
    [primaryEl, applicableEl, buEl, regionEl].forEach((el) => el?.closest(".col-12, .col-md-4, .col-md-6, .col-md-8")?.classList.toggle("es-inherited-scope", readOnly));
    if (primaryEl) primaryEl.disabled = readOnly;
    if (applicableEl) applicableEl.disabled = readOnly;
    if (buEl) buEl.disabled = readOnly;
    if (regionEl) regionEl.disabled = readOnly;
    if (window.jQuery) {
      if (primaryEl) window.jQuery(primaryEl).trigger("change.select2");
      if (applicableEl) window.jQuery(applicableEl).trigger("change.select2");
      if (buEl) window.jQuery(buEl).trigger("change.select2");
      if (regionEl) window.jQuery(regionEl).trigger("change.select2");
    }
    setInheritedFieldState("objective-strategic-theme", hasParent && !isEditMode);
    setInheritedFieldState("objective-planning-cycle", true);
  }

  function initObjectiveSelect2() {
    if (!window.jQuery || !window.jQuery.fn?.select2 || !modalEl) return;
    const $ = window.jQuery;
    $(modalEl).find("select.select2").each(function () {
      const $el = $(this);
      if ($el.hasClass("select2-hidden-accessible")) {
        try { $el.select2("destroy"); } catch (_) { }
      }
      $el.select2({
        width: "100%",
        dropdownParent: $("#objectiveEditorModal"),
        placeholder: $el.attr("multiple") ? "Search and select..." : "Select...",
        closeOnSelect: !$el.attr("multiple")
      });
      $el.off("select2:select select2:unselect select2:clear");
      $el.on("select2:select select2:unselect select2:clear", function () {
        this.dispatchEvent(new Event("change", { bubbles: true }));
      });
    });
  }

  function updateEntityScopeSummary() {
    const scopeEl = document.getElementById("objective-entity-scope-summary");
    if (!scopeEl) return;
    const inherit = document.getElementById("objective-inherit-company-scope")?.checked ?? true;
    const primary = document.getElementById("objective-primary-company")?.value || "";
    const applicable = selectedValues("objective-applicable-companies");
    const bu = document.getElementById("objective-business-unit")?.value || "";
    const region = document.getElementById("objective-region")?.value || "";
    if (inherit) {
      scopeEl.value = "Inherited from parent goal";
      return;
    }
    const parts = [];
    if (primary) parts.push(`Primary: ${companyLabelById(primary)}`);
    if (applicable.length) parts.push(`Applicable: ${applicable.map(companyLabelById).join(", ")}`);
    if (bu) parts.push(`BU: ${bu}`);
    if (region) parts.push(`Region: ${region}`);
    scopeEl.value = parts.join(" | ");
  }

  function setInheritedFieldState(fieldId, inherited) {
    const el = document.getElementById(fieldId);
    if (!el) return;
    el.disabled = inherited;
    if (window.jQuery && el.tagName === "SELECT" && window.jQuery(el).hasClass("select2-hidden-accessible")) {
      window.jQuery(el).trigger("change.select2");
    }
    const host = el.closest(".col-12, .col-md-3, .col-md-4, .col-md-6, .col-md-8");
    host?.classList.toggle("es-inherited-scope", inherited);
  }

  function clearParentInheritedValues() {
    selectedGoalPlanningContext = null;
    withSuppressedOverrideTracking(() => {
      document.getElementById("objective-strategic-theme").value = "";
      document.getElementById("objective-planning-cycle").value = "";
      setObjectiveHorizonInputFromRaw("objective-horizon-start-date", "", false);
      setObjectiveHorizonInputFromRaw("objective-horizon-end-date", "", true);
      document.getElementById("objective-primary-company").value = "";
      setSelectedValues("objective-applicable-companies", []);
      document.getElementById("objective-business-unit").value = "";
      document.getElementById("objective-region").value = "";
      document.getElementById("objective-entity-scope-summary").value = "";
    });
    applyObjectivePlanningContextUi();
    resyncYearlyGrids({ confirmOnShrink: false });
    refreshParentBudgetReference();
    refreshParentMetricSummary();
  }

  async function getParentGoalContext(goalId) {
    const key = String(goalId || "").trim();
    if (!key) return null;
    if (parentGoalContextCache.has(key)) return parentGoalContextCache.get(key);
    const listed = goalsCache.find((g) => String(g.id || "").toLowerCase() === key.toLowerCase());
    let detail = null;
    let planningContext = null;
    try {
      detail = await window.strategyGoalsApi.get(key);
    } catch (_) {
      detail = listed || null;
    }
    try {
      planningContext = await window.strategyGoalsApi.getPlanningContext?.(key);
    } catch (_) {
      planningContext = null;
    }
    const src = { ...(listed || {}), ...(detail || {}) };
    const strategyPeriodId = String(planningContext?.strategyPeriodId || src.strategyPeriodId || "").trim();
    const strategyPeriodStart = parseDateIso(planningContext?.startDate || "");
    const strategyPeriodEnd = parseDateIso(planningContext?.endDate || "");
    const goalPlanningStart = parseDateIso(src.startDate || src.planningHorizonStart || "");
    const goalPlanningEnd = parseDateIso(src.endDate || src.planningHorizonEnd || "");
    const planningCycleId = planningContext?.planningCycleId || src.planningCycleId || src.planningCycle || "";
    const context = {
      goalId: src.id || key,
      goalCode: src.id || key,
      goalName: src.name || src.goalName || "",
      goalType: src.type || src.category || "",
      strategicThemeId: src.strategicThemeId || src.category || "",
      ownerId: resolveUserId(src.ownerId || src.owner || ""),
      executiveSponsorId: resolveUserId(src.executiveSponsorId || src.executiveSponsor || ""),
      reviewOwnerId: resolveUserId(src.reviewOwnerId || src.reviewOwner || ""),
      priority: src.priority || "",
      planningCycleId,
      strategyPeriodId,
      strategyPeriodCode: planningContext?.strategyPeriodCode || "",
      strategyPeriodName: planningContext?.strategyPeriodName || "",
      strategyPeriodType: planningContext?.strategyPeriodType || planningContext?.periodType || planningContext?.planningCycleType || "",
      strategyPeriodOwnerId: planningContext?.strategyPeriodOwnerId || planningContext?.ownerId || "",
      strategyPeriodOwnerName: planningContext?.strategyPeriodOwnerName || planningContext?.ownerName || "",
      strategyPeriodOwnerDisplayName: planningContext?.strategyPeriodOwnerDisplayName || planningContext?.ownerDisplayName || "",
      strategyPeriodStatus: planningContext?.strategyPeriodStatus || "",
      planningCycleCode: planningContext?.planningCycleCode || "",
      planningCycleName: planningContext?.planningCycleName || "",
      startDate: goalPlanningStart,
      endDate: goalPlanningEnd,
      goalStartDate: goalPlanningStart,
      goalEndDate: goalPlanningEnd,
      strategyPeriodStartDate: strategyPeriodStart,
      strategyPeriodEndDate: strategyPeriodEnd,
      primaryCompanyId: src.primaryCompanyId || "",
      applicableCompanyIds: src.applicableCompanyIds || [],
      businessUnitId: src.businessUnitId || src.businessUnit || "",
      regionId: src.regionId || src.region || "",
      reviewCadenceId: src.reviewCadenceId || src.reviewCadence || "",
      approvalRouteType: src.approvalRouteType || "IndividualApprover",
      approverId: resolveUserId(src.approverId || ""),
      approvalGroupId: src.approvalGroupId || src.approvalGroup || "",
      metricFamily: src.metricFamily || src.primaryKpiMetric || src.primaryMetricId || "",
      thresholdModelId: src.thresholdModelId || src.thresholdModel || "",
      status: src.status || ""
    };
    parentGoalContextCache.set(key, context);
    return context;
  }

  function applyObjectiveTypeFilterByGoal(goalType) {
    const allTypes = workbook.goalObjectiveTypes || [];
    const filtered = compatibleObjectiveTypes(goalType, allTypes);
    const currentValue = document.getElementById("objective-type")?.value || "";
    workbook.fillSelect?.(document.getElementById("objective-type"), filtered, { placeholder: "Select type" });
    if (filtered.includes(currentValue)) document.getElementById("objective-type").value = currentValue;
  }

  async function refreshLinkageSelectors(goalId = "") {
    const initiatives = await window.initiativeStrategyApi?.list?.().catch(() => ({ items: [] }));
    const projects = await window.projectStrategyApi?.list?.().catch(() => ({ items: [] }));
    const sortByGoal = (items, key) => {
      if (!goalId) return items;
      return [...items].sort((a, b) => {
        const av = String(a[key] || "").toLowerCase() === String(goalId).toLowerCase() ? 0 : 1;
        const bv = String(b[key] || "").toLowerCase() === String(goalId).toLowerCase() ? 0 : 1;
        return av - bv;
      });
    };
    const initiativeOptions = sortByGoal((initiatives?.items || []), "parentGoalId")
      .map((x) => ({ value: x.initiativeId, label: `${x.initiativeId} — ${x.initiativeName || x.initiativeId}` }));
    const projectOptions = sortByGoal((projects?.items || []), "parentGoalId")
      .map((x) => ({ value: x.projectId, label: `${x.projectId} — ${x.projectName || x.projectId}` }));
    workbook.fillSelect?.(document.getElementById("objective-linked-initiatives"), initiativeOptions, { placeholder: "Search initiatives" });
    workbook.fillSelect?.(document.getElementById("objective-linked-projects"), projectOptions, { placeholder: "Search projects" });
  }

  async function applyParentGoalDefaults(goalId, options = {}) {
    const parent = await getParentGoalContext(goalId);
    if (!parent) return;
    const forceRefreshPrefill = options.forceRefreshPrefill === true;
    selectedParentGoalContext = parent;
    const allowedBounds = deriveAllowedHorizonBounds(parent, {
      startDate: parent.strategyPeriodStartDate || null,
      endDate: parent.strategyPeriodEndDate || null,
      strategyPeriodStartDate: parent.strategyPeriodStartDate || null,
      strategyPeriodEndDate: parent.strategyPeriodEndDate || null
    });
    selectedGoalPlanningContext = {
      strategyPeriodId: parent.strategyPeriodId || "",
      strategyPeriodCode: parent.strategyPeriodCode || "",
      strategyPeriodName: parent.strategyPeriodName || "",
      strategyPeriodStatus: parent.strategyPeriodStatus || "",
      planningCycleId: parent.planningCycleId || "",
      planningCycleCode: parent.planningCycleCode || "",
      planningCycleName: parent.planningCycleName || "",
      startDate: parent.strategyPeriodStartDate || null,
      endDate: parent.strategyPeriodEndDate || null,
      goalStartDate: parent.goalStartDate || parent.startDate || null,
      goalEndDate: parent.goalEndDate || parent.endDate || null,
      strategyPeriodStartDate: parent.strategyPeriodStartDate || null,
      strategyPeriodEndDate: parent.strategyPeriodEndDate || null,
      allowedStartDate: allowedBounds.allowedStart,
      allowedEndDate: allowedBounds.allowedEnd
    };
    if (selectedGoalPlanningContext.strategyPeriodId) {
      const periodLabel = strategyPeriodDisplayLabel(selectedGoalPlanningContext);
      ensureObjectivePlanningOption(selectedGoalPlanningContext.strategyPeriodId, periodLabel);
    }
    if (metricOptionsCache.length) {
      const needles = [parent.goalType, parent.strategicThemeId, parent.metricFamily].filter(Boolean).map((x) => String(x).toLowerCase());
      const preferred = metricOptionsCache.filter((m) => needles.some((n) => m.label.toLowerCase().includes(n)));
      const rest = metricOptionsCache.filter((m) => !preferred.includes(m));
      workbook.fillSelect?.(document.getElementById("objective-primary-kpi"), [...preferred, ...rest], { placeholder: "Select primary KPI / metric" });
    }

    withSuppressedOverrideTracking(() => {
      document.getElementById("objective-strategic-theme").value = parent.strategicThemeId || "";
      const inheritedPlanningId = selectedGoalPlanningContext.strategyPeriodId || "";
      if (inheritedPlanningId) document.getElementById("objective-planning-cycle").value = inheritedPlanningId;
      setInheritedFieldState("objective-strategic-theme", true);
      setInheritedFieldState("objective-planning-cycle", true);

      const inheritScopeEl = document.getElementById("objective-inherit-company-scope");
      if (inheritScopeEl) inheritScopeEl.checked = true;
      document.getElementById("objective-primary-company").value = parent.primaryCompanyId || "";
      setSelectedValues("objective-applicable-companies", parent.applicableCompanyIds || []);
      document.getElementById("objective-business-unit").value = parent.businessUnitId || "";
      document.getElementById("objective-region").value = parent.regionId || "";

      const applyPrefill = (fieldId, value) => {
        if (!value) return;
        if (isEditMode && !forceRefreshPrefill) return;
        if (forceRefreshPrefill || !userOverrides.has(fieldId)) {
          const el = document.getElementById(fieldId);
          if (el) el.value = value;
        }
      };
      applyPrefill("objective-owner", parent.ownerId);
      applyPrefill("objective-executive-sponsor", parent.executiveSponsorId);
      applyPrefill("objective-review-owner", parent.reviewOwnerId);
      applyPrefill("objective-priority", parent.priority);
      applyPrefill("objective-primary-kpi", parent.metricFamily);
      const goalStartYear = yearValueFromDate(parent.goalStartDate || parent.startDate);
      const goalEndYear = yearValueFromDate(parent.goalEndDate || parent.endDate);
      const allowedStartYear = parseYear(fromDateToYear(allowedBounds.allowedStart));
      const allowedEndYear = parseYear(fromDateToYear(allowedBounds.allowedEnd));
      const inheritedStartYear = clampYearWithin(goalStartYear, allowedStartYear, allowedEndYear);
      const inheritedEndYear = clampYearWithin(goalEndYear, allowedStartYear, allowedEndYear);
      const startEl = document.getElementById("objective-horizon-start-date");
      const endEl = document.getElementById("objective-horizon-end-date");
      // Parent Goal is the primary horizon authority; selecting parent auto-fills objective years.
      if (startEl && (!isEditMode || forceRefreshPrefill)) setObjectiveHorizonInputFromYear("objective-horizon-start-date", inheritedStartYear, false);
      if (endEl && (!isEditMode || forceRefreshPrefill)) setObjectiveHorizonInputFromYear("objective-horizon-end-date", inheritedEndYear, true);
      applyPrefill("objective-review-cadence", parent.reviewCadenceId);
      applyPrefill("objective-approval-route-type", parent.approvalRouteType || "IndividualApprover");
      if ((parent.approvalRouteType || "").toLowerCase() === "approvalgroup") {
        applyPrefill("objective-approval-group", parent.approvalGroupId);
      } else {
        applyPrefill("objective-approver", parent.approverId);
      }
      applyPrefill("objective-threshold-model", parent.thresholdModelId);
      if (!userOverrides.has("objective-reporting-frequency") && parent.reviewCadenceId) {
        const map = { Monthly: "Monthly", Quarterly: "Quarterly", Semiannual: "Biannual", Annual: "Annual" };
        applyPrefill("objective-reporting-frequency", map[parent.reviewCadenceId] || "");
      }
    });

    applyObjectiveTypeFilterByGoal(parent.goalType);
    syncCompanyOverrideUi();
    syncApprovalRouteUi();
    syncContributionWeightUi();
    syncTargetMetricOverrideUi();
    syncThresholdOverrideUi();
    resyncYearlyGrids();
    refreshParentBudgetReference();
    updateEntityScopeSummary();
    applyObjectivePlanningContextUi();

    await refreshLinkageSelectors(goalId);
  }

  function collectPayload() {
    const parentGoalId = selectedGoalIdFromForm();
    const startYearRaw = document.getElementById("objective-horizon-start-date").value.trim();
    const endYearRaw = document.getElementById("objective-horizon-end-date").value.trim();
    const weightRaw = document.getElementById("objective-contribution-weight").value.trim();
    const startYear = objectiveHorizonYearFromInput("objective-horizon-start-date");
    const endYear = objectiveHorizonYearFromInput("objective-horizon-end-date");

    const yearlyValues = Array.from(targetHost?.querySelectorAll(".target-row") || []).map((row) => {
      const numericOrNull = (selector) => {
        const raw = String(row.querySelector(selector)?.value || "").trim();
        if (raw === "") return null;
        return Number.isFinite(Number(raw)) ? Number(raw) : null;
      };
      const year = Number(row.querySelector(".target-year")?.value || 0);
      return {
        year,
        targetValue: numericOrNull(".target-value"),
        actualValue: numericOrNull(".target-actual"),
        forecastValue: numericOrNull(".target-forecast"),
        thresholdMin: numericOrNull(".target-threshold-min"),
        thresholdMax: numericOrNull(".target-threshold-max"),
        commentary: String(row.querySelector(".target-commentary")?.value || "").trim() || null,
        contributionWeight: numericOrNull(".target-contribution-weight")
      };
    }).filter((x) => x.year > 0);

    const yearlyBudgets = Array.from(budgetHost?.querySelectorAll(".budget-row") || []).map((row) => {
      const numericOrNull = (selector) => {
        const raw = String(row.querySelector(selector)?.value || "").trim();
        if (raw === "") return null;
        return Number.isFinite(Number(raw)) ? Number(raw) : null;
      };
      const year = Number(row.querySelector(".budget-year")?.value || 0);
      return {
        year,
        requestedBudget: numericOrNull(".budget-requested"),
        approvedBudget: numericOrNull(".budget-approved"),
        forecastBudget: numericOrNull(".budget-forecast"),
        actualBudget: numericOrNull(".budget-actual"),
        varianceAmount: numericOrNull(".budget-variance"),
        commentary: String(row.querySelector(".budget-commentary")?.value || "").trim() || null
      };
    }).filter((x) => x.year > 0);

    const metrics = [{
      id: "objective-primary-assignment",
      metricAssignmentId: "objective-primary-assignment",
      objectiveId: isEditMode ? document.getElementById("objective-id").value.trim() : "",
      parentMetricAssignmentId: document.getElementById("objective-primary-kpi").value.trim() || null,
      metricDefId: document.getElementById("objective-primary-kpi").value.trim(),
      metricId: document.getElementById("objective-primary-kpi").value.trim(),
      metricName: document.getElementById("objective-primary-kpi").value.trim(),
      metricClass: "Inherited",
      metricOriginCode: "Inherited",
      metricRole: "Contribution",
      metricRoleCode: "Contribution",
      unitOfMeasureId: document.getElementById("objective-kpi-uom").value,
      unitOfMeasure: document.getElementById("objective-kpi-uom").value,
      direction: document.getElementById("objective-direction").value,
      polarityCode: document.getElementById("objective-direction").value,
      aggregationMethodId: (workbook.objectiveTargetAggregation || ["Sum"])[0] || "Sum",
      aggregationMethod: (workbook.objectiveTargetAggregation || ["Sum"])[0] || "Sum",
      rollupEligibleFlag: true,
      thresholdModelCode: document.getElementById("objective-threshold-model").value || "",
      reportingFrequencyCode: document.getElementById("objective-reporting-frequency").value || "",
      contributionWeight: weightRaw === "" ? null : Number(weightRaw),
      yearlyValues
    }];
    const localMetricId = document.getElementById("objective-local-metric")?.value?.trim() || "";
    if (localMetricId) {
      metrics.push({
        id: "objective-local-assignment",
        metricAssignmentId: "objective-local-assignment",
        objectiveId: isEditMode ? document.getElementById("objective-id").value.trim() : "",
        parentMetricAssignmentId: null,
        metricDefId: localMetricId,
        metricId: localMetricId,
        metricName: localMetricId,
        metricClass: "Local",
        metricOriginCode: "Local",
        metricRole: document.getElementById("objective-local-metric-role")?.value || "Local",
        metricRoleCode: document.getElementById("objective-local-metric-role")?.value || "Local",
        unitOfMeasureId: document.getElementById("objective-kpi-uom").value,
        unitOfMeasure: document.getElementById("objective-kpi-uom").value,
        direction: document.getElementById("objective-direction").value,
        polarityCode: document.getElementById("objective-direction").value,
        aggregationMethodId: (workbook.objectiveTargetAggregation || ["Sum"])[0] || "Sum",
        aggregationMethod: (workbook.objectiveTargetAggregation || ["Sum"])[0] || "Sum",
        rollupEligibleFlag: false,
        thresholdModelCode: document.getElementById("objective-threshold-model").value || "",
        reportingFrequencyCode: document.getElementById("objective-reporting-frequency").value || "",
        contributionWeight: null,
        yearlyValues
      });
    }
    const dependencyLinks = (dependencyHost ? Array.from(dependencyHost.querySelectorAll(".dependency-row")) : []).map((row, idx) => ({
      id: row.dataset.id || `dep-${idx + 1}`,
      dependencyTypeId: row.querySelector(".dep-type").value.trim(),
      dependencyObjectType: row.querySelector(".dep-object-type").value.trim(),
      dependencyReferenceId: row.querySelector(".dep-reference-id").value.trim() || null,
      dependencyReferenceText: row.querySelector(".dep-reference-text").value.trim() || null,
      dependencyCriticality: row.querySelector(".dep-criticality").value.trim() || null
    })).filter((x) => x.dependencyTypeId || x.dependencyObjectType || x.dependencyReferenceId || x.dependencyReferenceText);

    const payload = {
      id: isEditMode ? document.getElementById("objective-id").value.trim() : "",
      name: document.getElementById("objective-name").value.trim(),
      parentGoalId,
      owner: resolveUserId(document.getElementById("objective-owner").value.trim()),
      executiveSponsor: resolveUserId(document.getElementById("objective-executive-sponsor").value.trim()),
      coOwnerIds: selectedValues("objective-co-owners"),
      approvalRouteType: document.getElementById("objective-approval-route-type")?.value || "IndividualApprover",
      approvalGroup: document.getElementById("objective-approval-group").value.trim() || null,
      reviewOwner: resolveUserId(document.getElementById("objective-review-owner").value.trim()) || null,
      approvalStatus: document.getElementById("objective-approval-status").value,
      statement: document.getElementById("objective-statement").value.trim(),
      strategicTheme: document.getElementById("objective-strategic-theme").value,
      status: document.getElementById("objective-status").value,
      priority: document.getElementById("objective-priority").value,
      type: document.getElementById("objective-type").value,
      contributionType: document.getElementById("objective-contribution-type").value,
      timeHorizonStart: yearToStartDateIso(startYear),
      timeHorizonEnd: yearToEndDateIso(endYear),
      planningCycle: (parentGoalId && selectedGoalPlanningContext?.strategyPeriodId)
        ? selectedGoalPlanningContext.strategyPeriodId
        : document.getElementById("objective-planning-cycle").value,
      dependencyType: document.getElementById("objective-dependency-type").value,
      businessUnit: document.getElementById("objective-business-unit").value || null,
      region: document.getElementById("objective-region").value || null,
      entityScope: document.getElementById("objective-entity-scope-summary").value.trim(),
      inheritCompanyScope: document.getElementById("objective-inherit-company-scope")?.checked ?? true,
      primaryCompanyId: document.getElementById("objective-primary-company")?.value?.trim() || null,
      applicableCompanyIds: selectedValues("objective-applicable-companies"),
      dependencyNotes: document.getElementById("objective-dependency-notes").value.trim(),
      primaryKpiMetric: document.getElementById("objective-primary-kpi").value.trim(),
      unitOfMeasure: document.getElementById("objective-kpi-uom").value,
      directionOfPerformance: document.getElementById("objective-direction").value,
      reportingFrequency: document.getElementById("objective-reporting-frequency").value,
      thresholdModel: document.getElementById("objective-threshold-model").value || null,
      linkedInitiativeIds: selectedValues("objective-linked-initiatives"),
      linkedProjectIds: selectedValues("objective-linked-projects"),
      linkedRiskIssueIds: selectedValues("objective-linked-risk-issues"),
      linkedDependencyIds: selectedValues("objective-linked-dependencies"),
      dependencyLinks,
      decisionReference: document.getElementById("objective-decision-reference").value.trim() || null,
      evidenceReference: document.getElementById("objective-evidence-reference").value.trim() || null,
      approvedBy: isEditMode ? (document.getElementById("objective-approved-by").value.trim() || null) : null,
      approvedOn: isEditMode ? parseDateIso(document.getElementById("objective-approved-on").value.trim()) : null,
      effectiveDate: parseDateIso(document.getElementById("objective-effective-date").value.trim()),
      reviewCadence: document.getElementById("objective-review-cadence").value || null,
      nextReviewDate: parseDateIso(document.getElementById("objective-next-review-date").value.trim()),
      changeReason: document.getElementById("objective-change-reason").value.trim() || null,
      metrics,
      yearlyBudgets,
      allowMultipleTargetMetrics: document.getElementById("objective-allow-multiple-target-metrics")?.checked ?? false,
      allowRowThresholdOverrides: document.getElementById("objective-allow-row-threshold-overrides")?.checked ?? false,
      version: currentVersion || 1,
      _startDateRaw: startYearRaw,
      _endDateRaw: endYearRaw,
      _weightRaw: weightRaw
    };

    // Canonical enterprise create contract (ID-based field names)
    payload.objectiveId = payload.id;
    payload.objectiveName = payload.name;
    payload.objectiveStatement = payload.statement;
    payload.strategicThemeId = payload.strategicTheme;
    payload.objectiveTypeId = payload.type;
    payload.lifecycleState = payload.status;
    payload.planningCycleId = payload.planningCycle;
    payload.strategyPeriodId = payload.planningCycle;
    payload.goal_id = payload.parentGoalId;
    payload.ownerId = payload.owner;
    payload.executiveSponsorId = payload.executiveSponsor;
    payload.approverId = resolveUserId(document.getElementById("objective-approver")?.value?.trim() || "");
    if (payload.approvalRouteType === "IndividualApprover") payload.approvalGroupId = null;
    if (payload.approvalRouteType === "ApprovalGroup") payload.approverId = null;
    payload.approvalGroupId = payload.approvalGroup;
    payload.reviewOwnerId = payload.reviewOwner;
    payload.contributionTypeId = payload.contributionType;
    payload.contributionWeightPct = payload.contributionWeight;
    payload.startDate = payload.timeHorizonStart;
    payload.endDate = payload.timeHorizonEnd;
    payload.start_year = startYear;
    payload.end_year = endYear;
    payload.dependencyTypeId = payload.dependencyType;
    payload.inheritScopeFromParentGoal = payload.inheritCompanyScope;
    payload.company_id = payload.primaryCompanyId;
    payload.businessUnitId = payload.businessUnit;
    payload.regionId = payload.region;
    payload.primaryMetricId = payload.primaryKpiMetric;
    payload.unitOfMeasureId = payload.unitOfMeasure;
    payload.performanceDirection = payload.directionOfPerformance;
    payload.reportingFrequencyId = payload.reportingFrequency;
    payload.thresholdModelId = payload.thresholdModel;
    payload.linkedRiskIds = payload.linkedRiskIssueIds;
    payload.reviewCadenceId = payload.reviewCadence;
    payload.approvedById = payload.approvedBy;
    payload.targets = metrics;
    payload.metricAssignments = payload.metrics;
    payload.budgetYearlyValues = payload.yearlyBudgets;

    if (weightRaw === "") {
      payload.contributionWeight = isEditMode ? currentContributionWeight : 0;
      payload.contributionWeightPct = payload.contributionWeight;
    } else {
      payload.contributionWeight = Number(weightRaw);
      payload.contributionWeightPct = payload.contributionWeight;
    }
    return payload;
  }

  function validate(payload) {
    const errors = [];
    if (isEditMode && !payload.id) errors.push("Objective ID is required.");
    if (!payload.name) errors.push("Objective Name is required.");
    if (!payload.statement) errors.push("Objective Statement is required.");
    if (!payload.parentGoalId) errors.push("Parent Goal is required.");
    if (!payload.owner) errors.push("Owner is required.");
    if (!payload.executiveSponsor) errors.push("Executive Sponsor is required.");
    if (!payload.approvalRouteType) errors.push("Approval Route Type is required.");
    if (payload.approvalRouteType === "IndividualApprover" && !payload.approverId) errors.push("Approver is required for Individual Approver route.");
    if (payload.approvalRouteType === "ApprovalGroup" && !payload.approvalGroupId) errors.push("Approval Group is required for Approval Group route.");
    if (!payload.strategicTheme) errors.push("Strategic Theme is required.");
    if (!payload.type) errors.push("Objective Type is required.");
    if (!payload.status) errors.push("Lifecycle State is required.");
    if (payload.status === "Active" && !isEditMode) errors.push("Create flow must start as Draft. Active is not allowed on create.");
    if (!payload.approvalStatus) errors.push("Approval Status is required.");
    if (!payload.priority) errors.push("Priority is required.");
    if (!payload.contributionType) errors.push("Contribution Type is required.");
    if (!payload.planningCycle) errors.push("Strategy Period is inherited from Parent Goal.");
    if (!payload.primaryKpiMetric) errors.push("Primary KPI / Metric is required.");
    if (!payload.unitOfMeasure) errors.push("Unit of Measure is required.");
    if (!payload.directionOfPerformance) errors.push("Direction is required.");
    if (!payload.reportingFrequency) errors.push("Reporting Frequency is required.");
    if (!payload.inheritCompanyScope && !payload.primaryCompanyId) errors.push("Primary Company is required when scope inheritance is off.");

    const startYear = parseYear(payload._startDateRaw || "");
    const endYear = parseYear(payload._endDateRaw || "");
    if (!startYear) errors.push("Start Year must be a valid date (dd/mm/yyyy).");
    if (!endYear) errors.push("End Year must be a valid date (dd/mm/yyyy).");
    if (startYear && endYear && endYear < startYear) errors.push("End Year must be after or equal to Start Year.");
    const parent = selectedParentGoalContext && selectedParentGoalContext.goalId === payload.parentGoalId
      ? selectedParentGoalContext
      : goalsCache.find((g) => g.id === payload.parentGoalId);
    const bounds = deriveAllowedHorizonBounds(parent, selectedGoalPlanningContext);
    const goalStart = bounds.goalStart;
    const goalEnd = bounds.goalEnd;
    const allowedStart = bounds.allowedStart;
    const allowedEnd = bounds.allowedEnd;
    const strategyPeriodStatus = String(parent?.strategyPeriodStatus || "").trim();
    if (payload.parentGoalId && !String(parent?.strategyPeriodId || "").trim()) {
      errors.push("Parent Goal must be linked to an Active Strategy Period.");
    }
    if (strategyPeriodStatus && strategyPeriodStatus.toLowerCase() !== "active") {
      errors.push("Parent Goal is linked to a non-active Strategy Period and cannot be used for Objective planning.");
    }
    if (payload.parentGoalId && (!allowedStart || !allowedEnd || allowedEnd < allowedStart)) {
      errors.push("Parent Goal horizon is required to set Objective Start Year and End Year.");
    }
    if (goalStart && payload.timeHorizonStart && payload.timeHorizonStart < goalStart) {
      errors.push("Start Year must be within Parent Goal horizon.");
    }
    if (goalEnd && payload.timeHorizonEnd && payload.timeHorizonEnd > goalEnd) {
      errors.push("End Year must be within Parent Goal horizon.");
    }

    const requiresWeight = contributionTypeRequiresWeight(payload.contributionTypeId || payload.contributionType);
    if (requiresWeight && payload._weightRaw === "") errors.push("Contribution Weight % is required for weighted contribution types.");
    if (payload._weightRaw !== "" && !Number.isFinite(Number(payload._weightRaw))) errors.push("Contribution Weight % must be numeric if entered.");
    if (payload._weightRaw !== "") {
      const numericWeight = Number(payload._weightRaw);
      if (numericWeight < 0 || numericWeight > 100) errors.push("Contribution Weight % must be between 0 and 100.");
    }
    if (payload.reviewCadenceId && !payload.reviewOwnerId) errors.push("Review Owner is required when Review Cadence is selected.");
    if (payload.reviewCadenceId && !payload.nextReviewDate) errors.push("Next Review Date is required when Review Cadence is selected.");
    if (payload.nextReviewDate) {
      const anchor = payload.effectiveDate || payload.startDate;
      if (anchor && payload.nextReviewDate < anchor) errors.push("Next Review Date must be on/after Effective/Start Date.");
    }
    const expectedYearCount = startYear && endYear ? (endYear - startYear + 1) : 0;
    if (!payload.metrics.length) errors.push("At least one inherited contribution metric assignment is required.");
    payload.metrics.forEach((metric) => {
      if ((metric.yearlyValues || []).length !== expectedYearCount) errors.push("Metric yearly rows must match objective horizon.");
      (metric.yearlyValues || []).forEach((yearRow) => {
        if (yearRow.targetValue === null || yearRow.targetValue === undefined) errors.push(`Target Value is required for year ${yearRow.year}.`);
      });
    });
    if ((payload.yearlyBudgets || []).length !== expectedYearCount) errors.push("Objective yearly budget rows must match objective horizon.");
    payload.dependencyLinks?.forEach((dep, index) => {
      if (!dep.dependencyTypeId) errors.push(`Dependency row ${index + 1}: Dependency Type is required.`);
      if (!dep.dependencyObjectType) errors.push(`Dependency row ${index + 1}: Object Type is required.`);
      if (!dep.dependencyReferenceId && !dep.dependencyReferenceText) errors.push(`Dependency row ${index + 1}: Reference ID or text is required.`);
    });
    if (payload.status === "Active" && parent?.status === "Archived") errors.push("Cannot activate objective under archived parent goal.");
    return errors;
  }

  function applyTargetRowInlineErrors(payload, showErrors) {
    const rows = Array.from(targetHost.querySelectorAll(".target-row"));
    rows.forEach((row, idx) => {
      const metric = payload.metrics[0];
      const yearly = metric?.yearlyValues?.[idx];
      const wrap = row.closest(".target-row-wrap");
      const errorHost = wrap?.querySelector(".target-row-errors");
      if (!yearly || !errorHost) return;
      const rowErrors = [];
      const mark = (selector, invalid) => row.querySelector(selector)?.classList.toggle("is-invalid", showErrors && Boolean(invalid));
      const missingTarget = yearly.targetValue === null || yearly.targetValue === undefined;
      mark(".target-value", missingTarget);
      if (missingTarget) rowErrors.push("Target Value");

      if (showErrors && rowErrors.length) {
        errorHost.classList.remove("d-none");
        errorHost.textContent = `Row ${idx + 1} missing: ${rowErrors.join(", ")}.`;
      } else {
        errorHost.classList.add("d-none");
        errorHost.textContent = "";
      }
    });
  }

  function fieldLabel(id) {
    const label = document.querySelector(`label[for="${id}"]`);
    return String(label?.textContent || id || "Field").replace(/\*/g, "").trim();
  }

  function buildErrorShortcuts(fieldMap) {
    if (!(fieldMap instanceof Map) || fieldMap.size === 0) return "";
    const links = [];
    fieldMap.forEach((_, id) => {
      if (!id) return;
      links.push(`<button type="button" class="objective-error-jump btn btn-sm btn-outline-danger" data-field-id="${id}">${fieldLabel(id)}</button>`);
    });
    if (!links.length) return "";
    return `<div class="objective-error-shortcuts mt-2"><span class="small me-2">Go to:</span>${links.join("")}</div>`;
  }

  function showErrors(errors, fieldMap) {
    if (!errors.length) {
      errorEl.classList.add("d-none");
      errorEl.textContent = "";
      return;
    }
    errorEl.classList.remove("d-none");
    errorEl.innerHTML = `<strong>Please fix the following:</strong><ul class="mb-0">${errors.map((e) => `<li>${e}</li>`).join("")}</ul>${buildErrorShortcuts(fieldMap)}`;
    errorEl.querySelectorAll(".objective-error-jump").forEach((btn) => {
      btn.addEventListener("click", () => {
        const fieldId = btn.dataset.fieldId || "";
        const target = document.getElementById(fieldId);
        if (!target) return;
        target.scrollIntoView?.({ behavior: "smooth", block: "center" });
        target.focus?.();
      });
    });
  }

  function fieldErrorMap(payload) {
    const out = new Map();
    if (isEditMode && !payload.id) out.set("objective-id", "Objective ID is required.");
    if (!payload.name) out.set("objective-name", "Objective Name is required.");
    if (!payload.statement) out.set("objective-statement", "Objective Statement is required.");
    if (!payload.parentGoalId) out.set("objective-parent-goal", "Parent Goal is required.");
    if (!payload.owner) out.set("objective-owner", "Owner is required.");
    if (!payload.executiveSponsor) out.set("objective-executive-sponsor", "Executive Sponsor is required.");
    if (!payload.approvalRouteType) out.set("objective-approval-route-type", "Approval Route Type is required.");
    if (payload.approvalRouteType === "IndividualApprover" && !payload.approverId) out.set("objective-approver", "Approver is required for this route.");
    if (payload.approvalRouteType === "ApprovalGroup" && !payload.approvalGroupId) out.set("objective-approval-group", "Approval Group is required for this route.");
    if (!payload.strategicTheme) out.set("objective-strategic-theme", "Strategic Theme is required.");
    if (!payload.type) out.set("objective-type", "Objective Type is required.");
    if (!payload.status) out.set("objective-status", "Lifecycle State is required.");
    if (payload.status === "Active" && !isEditMode) out.set("objective-status", "Create flow must start as Draft.");
    if (!payload.approvalStatus) out.set("objective-approval-status", "Approval Status is required.");
    if (!payload.priority) out.set("objective-priority", "Priority is required.");
    if (!payload.contributionType) out.set("objective-contribution-type", "Contribution Type is required.");
    if (!payload.planningCycle) out.set("objective-planning-cycle", "Strategy Period is inherited from Parent Goal.");
    if (!payload.primaryKpiMetric) out.set("objective-primary-kpi", "Primary KPI / Metric is required.");
    if (!payload.unitOfMeasure) out.set("objective-kpi-uom", "Unit of Measure is required.");
    if (!payload.directionOfPerformance) out.set("objective-direction", "Direction is required.");
    if (!payload.reportingFrequency) out.set("objective-reporting-frequency", "Reporting Frequency is required.");
    if (!payload.primaryCompanyId && !(payload.applicableCompanyIds || []).length) out.set("objective-primary-company", "Primary Company or Applicable Companies is required.");
    const startYear = parseYear(payload._startDateRaw || "");
    const endYear = parseYear(payload._endDateRaw || "");
    if (!startYear) out.set("objective-horizon-start-date", "Start Year must be a valid date (dd/mm/yyyy).");
    if (!endYear) out.set("objective-horizon-end-date", "End Year must be a valid date (dd/mm/yyyy).");
    if (startYear && endYear && endYear < startYear) out.set("objective-horizon-end-date", "End Year must be after or equal to Start Year.");
    const parent = selectedParentGoalContext && selectedParentGoalContext.goalId === payload.parentGoalId
      ? selectedParentGoalContext
      : goalsCache.find((g) => g.id === payload.parentGoalId);
    const bounds = deriveAllowedHorizonBounds(parent, selectedGoalPlanningContext);
    const goalStart = bounds.goalStart;
    const goalEnd = bounds.goalEnd;
    const allowedStart = bounds.allowedStart;
    const allowedEnd = bounds.allowedEnd;
    const strategyPeriodStatus = String(parent?.strategyPeriodStatus || "").trim();
    if (payload.parentGoalId && !String(parent?.strategyPeriodId || "").trim()) {
      out.set("objective-parent-goal", "Parent Goal must be linked to an Active Strategy Period.");
    }
    if (strategyPeriodStatus && strategyPeriodStatus.toLowerCase() !== "active") {
      out.set("objective-parent-goal", "Parent Goal Strategy Period must be Active.");
    }
    if (payload.parentGoalId && (!allowedStart || !allowedEnd || allowedEnd < allowedStart)) {
      out.set("objective-parent-goal", "Parent Goal horizon is required to set Objective Start Year and End Year.");
    }
    if (goalStart && payload.timeHorizonStart && payload.timeHorizonStart < goalStart) {
      out.set("objective-horizon-start-date", "Start Year must be within Parent Goal horizon.");
    }
    if (goalEnd && payload.timeHorizonEnd && payload.timeHorizonEnd > goalEnd) {
      out.set("objective-horizon-end-date", "End Year must be within Parent Goal horizon.");
    }
    const requiresWeight2 = contributionTypeRequiresWeight(payload.contributionTypeId || payload.contributionType);
    if (requiresWeight2 && payload._weightRaw === "") out.set("objective-contribution-weight", "Contribution Weight % is required for weighted contribution types.");
    if (payload._weightRaw !== "" && !Number.isFinite(Number(payload._weightRaw))) {
      out.set("objective-contribution-weight", "Contribution Weight % must be numeric if entered.");
    }
    if (payload._weightRaw !== "") {
      const numericWeight = Number(payload._weightRaw);
      if (numericWeight < 0 || numericWeight > 100) out.set("objective-contribution-weight", "Contribution Weight % must be between 0 and 100.");
    }
    if (payload.reviewCadenceId && !payload.nextReviewDate) out.set("objective-next-review-date", "Next Review Date is required when Review Cadence is selected.");
    if (payload.reviewCadenceId && !payload.reviewOwnerId) out.set("objective-review-owner", "Review Owner is required when Review Cadence is selected.");
    if (payload.nextReviewDate) {
      const anchor = payload.effectiveDate || payload.startDate;
      if (anchor && payload.nextReviewDate < anchor) out.set("objective-next-review-date", "Next Review Date must be on/after Effective/Start Date.");
    }
    return out;
  }

  function applyFieldErrors(payload, map = fieldErrorMap(payload)) {
    objectiveFieldIds.forEach((id) => window.enterpriseModalFormUtils?.clearFieldError?.(document.getElementById(id)));
    map.forEach((message, id) => window.enterpriseModalFormUtils?.setFieldError?.(document.getElementById(id), message));
  }

  function applyValidation() {
    const payload = collectPayload();
    if (!hasSubmitAttempt) {
      objectiveFieldIds.forEach((id) => window.enterpriseModalFormUtils?.clearFieldError?.(document.getElementById(id)));
      if (!isDirty) showErrors([], new Map());
      applyTargetRowInlineErrors(payload, false);
      saveBtn.disabled = false;
      return;
    }
    const map = fieldErrorMap(payload);
    applyFieldErrors(payload, map);
    applyTargetRowInlineErrors(payload, true);
    const errors = validate(payload);
    showErrors(errors.length ? errors : ["Please complete the required fields highlighted below."], map);
    saveBtn.disabled = false;
  }

  function getCell(item, key) {
    if (key === "id") return item.id || "";
    if (key === "name") return item.name || "";
    if (key === "parentGoalId") return `<a href="/management-governance/enterprise-strategy-business-performance/goals/${encodeURIComponent(item.parentGoalId)}">${item.parentGoalId || "-"}</a>`;
    if (key === "owner") return resolveUserName(item.owner) || "-";
    if (key === "status") return `<span class="badge bg-label-info">${item.status || "-"}</span>`;
    if (key === "type") return item.type || "-";
    if (key === "priority") return item.priority || "-";
    if (key === "inheritCompanyScope") return item.inheritCompanyScope === false ? "No" : "Yes";
    if (key === "primaryCompanyId") return companyLabelById(item.primaryCompanyId) || "-";
    if (key === "applicableCompanyIds") return (item.applicableCompanyIds || []).map(companyLabelById).join(", ") || "-";
    if (key === "contributionType") return item.contributionType || "-";
    if (key === "contributionWeight") return String(item.contributionWeight ?? "-");
    if (key === "startYear") return fromDateToYear(item.timeHorizonStart) || "-";
    if (key === "endYear") return fromDateToYear(item.timeHorizonEnd) || "-";
    if (key === "entityScope") return item.entityScope || "-";
    if (key === "targetCount") return String((item.metrics || []).length);
    if (key === "version") return String(item.version ?? 0);
    if (key === "actions") return window.enterpriseRowActionsMenu?.render?.(item.id, [
      { action: "view", label: "View", href: `/management-governance/enterprise-strategy-business-performance/objectives/${encodeURIComponent(item.id)}` },
      { action: "alignment", label: "Open alignment view" },
      { action: "edit", label: "Edit" },
      { action: "duplicate", label: "Duplicate" },
      { action: "archive", label: "Archive / Delete" },
      { divider: true },
      { action: "openParentGoal", label: "Open parent goal" },
      { action: "governance", label: "Open governance" },
      { action: "exportRow", label: "Export row" }
    ]) || "";
    return "";
  }

  function getSortValue(item, key) {
    if (key === "startYear") return Number(fromDateToYear(item.timeHorizonStart) || 0);
    if (key === "endYear") return Number(fromDateToYear(item.timeHorizonEnd) || 0);
    if (key === "targetCount") return (item.metrics || []).length;
    if (key === "applicableCompanyIds") return (item.applicableCompanyIds || []).join(", ");
    return item[key] ?? "";
  }

  function getExportValue(item, key) {
    if (key === "startYear") return fromDateToYear(item.timeHorizonStart) || "";
    if (key === "endYear") return fromDateToYear(item.timeHorizonEnd) || "";
    if (key === "targetCount") return (item.metrics || []).length;
    if (key === "status") return item.status || "";
    return item[key] ?? "";
  }

  function render(items) {
    tableBody.innerHTML = "";
    const cols = tableControls?.getVisibleColumns?.() || fallbackColumns;
    const hdr = headerRow || document.querySelector("#objectives-table thead tr");
    if (hdr) {
      hdr.innerHTML = cols.map((c) => {
      if (c.key === "actions") return `<th data-col-key="${c.key}" class="text-end es-row-actions-col"><span class="es-table-head-label">${c.label}</span></th>`;
      return `<th data-col-key="${c.key}"><span class="es-col-drag-handle me-1" title="Drag to reorder">⋮⋮</span><button type="button" class="btn btn-link btn-sm p-0 text-decoration-none es-table-head-label objective-sort" data-key="${c.key}">${c.label}${tableControls?.sortIndicator?.(c.key) || ""}</button></th>`;
    }).join("");
    }
    items.forEach((item) => {
      const tr = document.createElement("tr");
      tr.innerHTML = cols.map((c) => `<td class="${c.key === "actions" ? "text-end es-row-actions-col" : ""}">${getCell(item, c.key)}</td>`).join("");
      tr.querySelectorAll(".es-row-action-item").forEach((el) => {
        el.addEventListener("click", async (event) => {
          const action = String(el.dataset.action || "");
          if (!action || action === "view") return;
          event.preventDefault();
          if (action === "edit") return openEditor(item);
          if (action === "alignment") {
            window.location.href = `/management-governance/enterprise-strategy-business-performance/objectives/alignment?objectiveId=${encodeURIComponent(item.id)}`;
            return;
          }
          if (action === "duplicate") {
            const clone = structuredClone(item);
            clone.id = "";
            clone.name = `${item.name || ""} (Copy)`.trim();
            return openEditor(clone);
          }
          if (action === "archive") {
            try {
              await window.strategyObjectivesApi.archive(item.id, item.version || 0);
              await load();
            } catch (err) {
              showErrors([window.enterpriseStrategyUi.getErrorMessage(err, "Archive failed")]);
            }
            return;
          }
          if (action === "openParentGoal" && item.parentGoalId) {
            window.location.href = `/management-governance/enterprise-strategy-business-performance/goals/${encodeURIComponent(item.parentGoalId)}`;
            return;
          }
          if (action === "governance") {
            document.getElementById("objective-gov-id").value = item.id || "";
            document.getElementById("objective-gov-decision").value = item.decisionReference || "";
            document.getElementById("objective-gov-evidence").value = item.evidenceReference || "";
            document.getElementById("objective-gov-version").value = String(item.version ?? 0);
            governanceModal?.show();
            return;
          }
          if (action === "exportRow") {
            window.enterpriseWorkbookIo?.exportCsv?.("objective_row.csv", toObjectiveSheetRows([item]));
          }
        });
      });
      tableBody.appendChild(tr);
    });
    if (!items.length) {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td colspan="${cols.length}" class="text-center text-muted py-3">No objectives found for the current filters.</td>`;
      tableBody.appendChild(tr);
    }
    (hdr || document).querySelectorAll(".objective-sort").forEach((btn) => btn.addEventListener("click", () => tableControls?.cycleSort?.(btn.dataset.key)));
    window.enterpriseTablePageUtils?.bindHeaderColumnDrag?.(hdr, {
      onReorder: (fromKey, toKey) => tableControls?.moveColumnTo?.(fromKey, toKey)
    });
  }

  async function hydrateObjectiveFormLookups() {
    const statusOptions = nonEmpty(uniq(objectivesCache.map((x) => x.status)), nonEmpty(workbook.lifecycleStatus, ["Draft", "Active", "On Hold", "Archived"]));
    const ownerOptions = nonEmpty(workbook.userOptions?.() || [], []);
    const typeOptions = nonEmpty(workbook.goalObjectiveTypes, uniq(objectivesCache.map((x) => x.type)));
    const strategicThemes = nonEmpty(workbook.strategicThemes, nonEmpty(workbook.goalObjectiveTypes, []));
    const priorityOptions = nonEmpty(workbook.priorities, uniq(objectivesCache.map((x) => x.priority)));
    const contributionTypeOptions = nonEmpty(workbook.contributionTypes, uniq([...(objectivesCache.map((x) => x.contributionType).filter(Boolean)), "Supports"]));
    const approvalStatus = nonEmpty(workbook.approvalStatus, ["Draft", "Not Submitted", "Submitted", "Approved", "Rejected"]);
    const dependencyTypes = nonEmpty(workbook.dependencyTypes, ["None", "Predecessor", "Successor", "Mutual", "External"]);
    const directionOfPerformance = nonEmpty(workbook.directionOfPerformance, ["Increase", "Decrease", "Maintain", "Within Range"]);
    const reportingFrequencies = nonEmpty(workbook.reportingFrequencies, ["Monthly", "Quarterly", "Annual"]);
    const thresholdModels = nonEmpty(workbook.thresholdModels, ["None", "RAG"]);
    const reviewCadences = nonEmpty(workbook.reviewCadences, ["Monthly", "Quarterly", "Annual"]);
    const approvalGroups = nonEmpty(workbook.approvalGroups, ["esbp-gov-board", "esbp-investment-committee", "esbp-exec-council"]);
    const approvalRouteTypes = nonEmpty(workbook.approvalRouteTypes, ["IndividualApprover", "ApprovalGroup"]);
    let planningCycles = nonEmpty(workbook.planningCycles, nonEmpty(workbook.fiscalPeriods, []));
    try {
      const activePeriodsResponse = await window.strategyPlanningApi?.listActiveByScope?.();
      const activePeriods = Array.isArray(activePeriodsResponse) ? activePeriodsResponse : (activePeriodsResponse?.items || []);
      if (activePeriods.length) {
        planningCycles = activePeriods.map((period) => ({
          value: period.id,
          label: strategyPeriodDisplayLabel(period)
        }));
      }
    } catch (_) {
      // Keep workbook fallback options.
    }
    const parentGoalOptions = goalsCache.map((g) => ({ value: g.id, label: `${g.id} - ${g.name || g.id}` }));
    const companyOptions = (workbook.companies || []).map((c) => ({ value: c.companyId, label: workbook.companyLabel?.(c) || c.companyName || c.companyId }));

    workbook.fillSelect?.(document.getElementById("objective-parent-goal"), parentGoalOptions, { placeholder: "Search goal by ID or name" });
    workbook.fillSelect?.(document.getElementById("objective-owner"), ownerOptions, { placeholder: "Select owner" });
    workbook.fillSelect?.(document.getElementById("objective-executive-sponsor"), ownerOptions, { placeholder: "Select executive sponsor" });
    workbook.fillSelect?.(document.getElementById("objective-approval-route-type"), approvalRouteTypes, { placeholder: "Select approval route", defaultValue: "IndividualApprover" });
    workbook.fillSelect?.(document.getElementById("objective-approver"), ownerOptions, { placeholder: "Select approver" });
    workbook.fillSelect?.(document.getElementById("objective-review-owner"), ownerOptions, { placeholder: "Select review owner" });
    workbook.fillSelect?.(document.getElementById("objective-co-owners"), ownerOptions, { placeholder: "Select co-owners" });
    workbook.fillSelect?.(document.getElementById("objective-status"), statusOptions, { placeholder: "Select status", defaultValue: "Draft" });
    workbook.fillSelect?.(document.getElementById("objective-approval-status"), approvalStatus, { placeholder: "Select approval status", defaultValue: "Draft" });
    workbook.fillSelect?.(document.getElementById("objective-approval-group"), approvalGroups, { placeholder: "Select approval group" });
    workbook.fillSelect?.(document.getElementById("objective-type"), typeOptions, { placeholder: "Select type" });
    workbook.fillSelect?.(document.getElementById("objective-strategic-theme"), strategicThemes, { placeholder: "Select strategic theme" });
    workbook.fillSelect?.(document.getElementById("objective-priority"), priorityOptions, { placeholder: "Select priority", defaultValue: "Medium" });
    workbook.fillSelect?.(document.getElementById("objective-contribution-type"), contributionTypeOptions, { placeholder: "Select contribution type", defaultValue: "Supports" });
    workbook.fillSelect?.(document.getElementById("objective-planning-cycle"), planningCycles, { placeholder: "Inherited from Parent Goal" });
    workbook.fillSelect?.(document.getElementById("objective-dependency-type"), dependencyTypes, { placeholder: "Select dependency type", defaultValue: "None" });
    workbook.fillSelect?.(document.getElementById("objective-kpi-uom"), nonEmpty(workbook.unitOfMeasure, []), { placeholder: "Select unit" });
    workbook.fillSelect?.(document.getElementById("objective-direction"), directionOfPerformance, { placeholder: "Select direction" });
    workbook.fillSelect?.(document.getElementById("objective-reporting-frequency"), reportingFrequencies, { placeholder: "Select frequency" });
    workbook.fillSelect?.(document.getElementById("objective-threshold-model"), thresholdModels, { placeholder: "Select threshold model" });
    workbook.fillSelect?.(document.getElementById("objective-review-cadence"), reviewCadences, { placeholder: "Select cadence" });
    workbook.fillSelect?.(document.getElementById("objective-primary-company"), companyOptions, { placeholder: "Select primary company" });
    workbook.fillSelect?.(document.getElementById("objective-applicable-companies"), companyOptions, { placeholder: "Select applicable companies" });
    workbook.fillSelect?.(document.getElementById("objective-business-unit"), nonEmpty(workbook.businessUnits, []), { placeholder: "Select business unit" });
    workbook.fillSelect?.(document.getElementById("objective-region"), nonEmpty(workbook.regions, []), { placeholder: "Select region" });
  }

  async function load() {
    await workbook.ensureLookupsLoaded?.();
    await workbook.ensureUsersLoaded?.();
    await workbook.ensureCompaniesLoaded?.();
    const [dataResult, goalsResult] = await Promise.allSettled([window.strategyObjectivesApi.list(), window.strategyGoalsApi.list()]);
    objectivesCache = dataResult.status === "fulfilled" ? (dataResult.value?.items || []) : [];
    goalsCache = goalsResult.status === "fulfilled" ? (goalsResult.value?.items || []) : [];
    const statusOptions = nonEmpty(uniq(objectivesCache.map((x) => x.status)), nonEmpty(workbook.lifecycleStatus, ["Draft", "Active", "On Hold", "Archived"]));
    const ownerOptions = nonEmpty(workbook.userOptions?.() || [], []);
    const typeOptions = nonEmpty(workbook.goalObjectiveTypes, uniq(objectivesCache.map((x) => x.type)));
    const strategicThemes = nonEmpty(workbook.strategicThemes, nonEmpty(workbook.goalObjectiveTypes, []));
    const priorityOptions = nonEmpty(workbook.priorities, uniq(objectivesCache.map((x) => x.priority)));
    const contributionTypeOptions = nonEmpty(workbook.contributionTypes, uniq([...(objectivesCache.map((x) => x.contributionType).filter(Boolean)), "Supports"]));
    const approvalStatus = nonEmpty(workbook.approvalStatus, ["Draft", "Not Submitted", "Submitted", "Approved", "Rejected"]);
    const dependencyTypes = nonEmpty(workbook.dependencyTypes, ["None", "Predecessor", "Successor", "Mutual", "External"]);
    const directionOfPerformance = nonEmpty(workbook.directionOfPerformance, ["Increase", "Decrease", "Maintain", "Within Range"]);
    const reportingFrequencies = nonEmpty(workbook.reportingFrequencies, ["Monthly", "Quarterly", "Annual"]);
    const thresholdModels = nonEmpty(workbook.thresholdModels, ["None", "RAG"]);
    const reviewCadences = nonEmpty(workbook.reviewCadences, ["Monthly", "Quarterly", "Annual"]);
    const approvalGroups = nonEmpty(workbook.approvalGroups, ["esbp-gov-board", "esbp-investment-committee", "esbp-exec-council"]);
    const goalIds = goalsCache.map((g) => g.id);
    workbook.fillSelect?.(filters.parent, goalIds, { placeholder: "Parent Goal" });
    workbook.fillSelect?.(filters.owner, ownerOptions, { placeholder: "Owner" });
    workbook.fillSelect?.(filters.status, statusOptions, { placeholder: "Status" });
    workbook.fillSelect?.(filters.type, typeOptions, { placeholder: "Type" });
    workbook.fillSelect?.(filters.priority, priorityOptions, { placeholder: "Priority" });
    workbook.fillSelect?.(filters.contributionType, contributionTypeOptions, { placeholder: "Contribution Type" });
    workbook.fillSelect?.(filters.inheritCompanyScope, ["true", "false"], { placeholder: "Inherit Scope" });
    const companyOptions = (workbook.companies || []).map((c) => ({ value: c.companyId, label: workbook.companyLabel?.(c) || c.companyName || c.companyId }));
    workbook.fillDatalist?.(document.getElementById("objective-company-list"), companyOptions);
    workbook.fillDatalist?.(document.getElementById("objective-filter-company-list"), companyOptions);
    await hydrateObjectiveFormLookups();
    let kpiRows = [];
    try {
      const kpiData = await window.strategyKpisApi?.list?.();
      kpiRows = kpiData?.items || [];
    } catch (_) {
      kpiRows = [];
    }
    metricOptionsCache = (kpiRows.length ? kpiRows : objectivesCache.map((x) => ({ id: x.primaryKpiMetric, name: x.primaryKpiMetric })))
      .map((x) => ({ value: String(x.id || x.kpiId || x.metricId || x.name || "").trim(), label: String(x.name || x.label || x.id || "").trim() }))
      .filter((x) => x.value)
      .filter((x, i, a) => a.findIndex((y) => y.value === x.value) === i);
    workbook.fillSelect?.(document.getElementById("objective-primary-kpi"), metricOptionsCache, { placeholder: "Select primary KPI / metric" });
    workbook.fillSelect?.(document.getElementById("objective-local-metric"), metricOptionsCache, { placeholder: "Select local metric" });
    await refreshLinkageSelectors("");
    const riskOptions = (workbook.riskIds || []).map((x) => ({ value: x, label: x }));
    workbook.fillSelect?.(document.getElementById("objective-linked-risk-issues"), riskOptions, { placeholder: "Select linked risks" });
    const dependencyRefs = objectivesCache.map((x) => ({ value: x.id, label: `${x.id} — ${x.name || x.id}` }));
    workbook.fillSelect?.(document.getElementById("objective-linked-dependencies"), dependencyRefs, { placeholder: "Search dependencies" });
    if (filters.scope) {
      filters.scope.setAttribute("list", "objective-filter-scope-list");
      const dl = document.getElementById("objective-filter-scope-list") || (() => {
        const x = document.createElement("datalist");
        x.id = "objective-filter-scope-list";
        filters.scope.insertAdjacentElement("afterend", x);
        return x;
      })();
      workbook.fillDatalist?.(dl, workbook.entityScopes || []);
    }
    initObjectiveSelect2();
    syncApprovalRouteUi();
    syncContributionWeightUi();
    syncTargetMetricOverrideUi();
    syncThresholdOverrideUi();
    const saved = tableControls?.getFilters?.() || {};
    Object.entries(saved).forEach(([k, v]) => { if (filters[k]) filters[k].value = v; });
    filterDrawer = window.enterpriseFilterDrawer?.create?.({
      pageKey: "objectives",
      triggerId: "objective-open-filters",
      drawerId: "objectiveFilterDrawer",
      applyButtonId: "objective-apply-filters",
      cancelButtonId: "objective-cancel-filters",
      clearButtonId: "objective-clear-filters",
      chipHostId: "objective-active-filters",
      fields: {
        search: filters.search,
        parent: filters.parent,
        owner: filters.owner,
        status: filters.status,
        type: filters.type,
        priority: filters.priority,
        contributionType: filters.contributionType,
        inheritCompanyScope: filters.inheritCompanyScope,
        company: filters.company,
        startYear: filters.startYear,
        endYear: filters.endYear,
        scope: filters.scope
      },
      labels: filterLabels,
      defaults: {
        search: "",
        parent: "",
        owner: "",
        status: "",
        type: "",
        priority: "",
        contributionType: "",
        inheritCompanyScope: "",
        company: "",
        startYear: "",
        endYear: "",
        scope: ""
      },
      onApply: () => renderFiltered(true)
    }) || filterDrawer;
    filterDrawer?.setAppliedState(saved);
    renderFiltered();
  }

  function renderFiltered(resetPage = true) {
    const q = String(filters.search.value || "").trim().toLowerCase();
    let rows = objectivesCache.filter((x) => {
      const blob = [x.id, x.name, x.parentGoalId, x.owner, x.status, x.type, x.priority, x.inheritCompanyScope, x.primaryCompanyId, (x.applicableCompanyIds || []).join(","), x.contributionType, x.entityScope].join(" ").toLowerCase();
      if (q && !blob.includes(q)) return false;
      if (filters.parent.value && x.parentGoalId !== filters.parent.value) return false;
      if (filters.owner.value && resolveUserId(x.owner) !== filters.owner.value) return false;
      if (filters.status.value && x.status !== filters.status.value) return false;
      if (filters.type.value && x.type !== filters.type.value) return false;
      if (filters.priority.value && x.priority !== filters.priority.value) return false;
      if (filters.inheritCompanyScope.value && String(x.inheritCompanyScope) !== String(filters.inheritCompanyScope.value)) return false;
      if (filters.company.value) {
        const companyNeedle = String(filters.company.value).toLowerCase();
        const companies = [x.primaryCompanyId].concat(x.applicableCompanyIds || []).filter(Boolean).map((v) => String(v).toLowerCase());
        if (!companies.some((v) => v.includes(companyNeedle))) return false;
      }
      if (filters.contributionType.value && x.contributionType !== filters.contributionType.value) return false;
      if (filters.startYear.value && fromDateToYear(x.timeHorizonStart) !== filters.startYear.value) return false;
      if (filters.endYear.value && fromDateToYear(x.timeHorizonEnd) !== filters.endYear.value) return false;
      if (filters.scope.value && !String(x.entityScope || "").toLowerCase().includes(String(filters.scope.value).toLowerCase())) return false;
      return true;
    });
    tableControls?.setFilters?.({
      search: filters.search.value,
      parent: filters.parent.value,
      owner: filters.owner.value,
      status: filters.status.value,
      type: filters.type.value,
      priority: filters.priority.value,
      inheritCompanyScope: filters.inheritCompanyScope.value,
      company: filters.company.value,
      contributionType: filters.contributionType.value,
      startYear: filters.startYear.value,
      endYear: filters.endYear.value,
      scope: filters.scope.value
    });
    filterDrawer?.setAppliedState(tableControls?.getFilters?.() || {});
    rows = tableControls?.sortRows?.(rows, getSortValue) || rows;
    filteredRows = rows;
    if (resetPage) pager?.resetToFirstPage?.();
    const paged = pager?.paginate?.(rows) || rows;
    render(paged);
  }

  function toObjectiveSheetRows(items) {
    return (items || []).map((x) => ({
      "Objective ID": x.id || "",
      "Objective": x.name || "",
      "Parent Goal ID": x.parentGoalId || "",
      "Owner": resolveUserName(x.owner) || "",
      "Status": x.status || "",
      "Type": x.type || "",
      "Priority": x.priority || "",
      "Inherit Company Scope": x.inheritCompanyScope === false ? "false" : "true",
      "Primary Company": x.primaryCompanyId || "",
      "Applicable Companies": (x.applicableCompanyIds || []).join(", "),
      "Contribution Type": x.contributionType || "",
      "Contribution Weight": x.contributionWeight ?? "",
      "Start Year": fromDateToYear(x.timeHorizonStart),
      "End Year": fromDateToYear(x.timeHorizonEnd),
      "Decision Ref": x.decisionReference || "",
      "Evidence Ref": x.evidenceReference || "",
      "Version": x.version ?? 0
    }));
  }

  async function importObjectiveRows(rows) {
    const existing = await window.strategyObjectivesApi.list();
    const byId = new Map((existing?.items || []).map((x) => [x.id, x]));
    let created = 0;
    let updated = 0;
    let invalid = 0;
    for (const r of rows) {
      const id = String(r["Objective ID"] || "").trim();
      const name = String(r["Objective"] || "").trim();
      const parentGoalId = String(r["Parent Goal ID"] || "").trim();
      if (!name || !parentGoalId) {
        invalid++;
        continue;
      }
      const payload = {
        id,
        name,
        parentGoalId,
        owner: resolveUserId(String(r["Owner ID"] || r["Owner"] || "")),
        statement: String(r["Objective Statement"] || name),
        status: String(r["Status"] || "Active"),
        priority: String(r["Priority"] || "Medium"),
        inheritCompanyScope: String(r["Inherit Company Scope"] || "true").toLowerCase() !== "false",
        primaryCompanyId: String(r["Primary Company"] || "").trim() || null,
        applicableCompanyIds: parseDelimitedIds(r["Applicable Companies"] || ""),
        type: String(r["Type"] || ""),
        contributionType: String(r["Contribution Type"] || "Direct"),
        contributionWeight: Number(r["Contribution Weight"] || 0),
        timeHorizonStart: yearRegex.test(String(r["Start Year"] || "")) ? `${r["Start Year"]}-01-01` : null,
        timeHorizonEnd: yearRegex.test(String(r["End Year"] || "")) ? `${r["End Year"]}-12-31` : null,
        entityScope: String(r["Entity Scope"] || ""),
        dependencyNotes: String(r["Dependency Notes"] || ""),
        decisionReference: String(r["Decision Ref"] || "") || null,
        evidenceReference: String(r["Evidence Ref"] || "") || null,
        metrics: [],
        version: Number(r["Version"] || 0)
      };
      const current = id ? byId.get(id) : null;
      try {
        if (current) {
          if (!id) {
            invalid++;
            continue;
          }
          await window.strategyObjectivesApi.update(id, payload, current.version || 0);
          updated++;
        } else {
          await window.strategyObjectivesApi.create({ ...payload, id: id || "" });
          created++;
        }
      } catch {
        invalid++;
      }
    }
    return { created, updated, invalid };
  }

  function exportObjectivesCsvFallback(rows) {
    const headers = Object.keys(rows[0] || { "Objective ID": "", Objective: "" });
    const lines = [headers.join(",")].concat(rows.map((r) => headers.map((h) => `"${String(r[h] ?? "").replace(/"/g, '""')}"`).join(",")));
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "objectives_list.csv";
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

  createBtn?.addEventListener("click", async () => {
    try {
      await load();
      await openEditor(null);
    } catch (err) {
      const msg = window.enterpriseStrategyUi?.getErrorMessage?.(err, "Unable to open Create Objective modal.") || "Unable to open Create Objective modal.";
      showErrors([msg]);
      console.error("Failed to open objective editor modal", err);
    }
  });
  addDependencyBtn?.addEventListener("click", () => {
    if (!dependencyHost) return;
    dependencyHost.appendChild(dependencyRow(null, dependencyHost.querySelectorAll(".dependency-row").length + 1));
    syncDependenciesEmptyState();
    markDirty();
  });

  objectiveFieldIds.forEach((id) => {
    const el = document.getElementById(id);
    el?.addEventListener("input", () => { trackUserOverride(id); markDirty(); });
    el?.addEventListener("change", () => { trackUserOverride(id); markDirty(); });
    el?.addEventListener("blur", () => {
      const map = fieldErrorMap(collectPayload());
      window.enterpriseModalFormUtils?.setFieldError?.(el, map.get(id) || "");
    });
  });
  document.getElementById("objective-inherit-company-scope")?.addEventListener("change", () => {
    syncCompanyOverrideUi();
    const selectedGoalId = selectedGoalIdFromForm();
    if (selectedGoalId) void applyParentGoalDefaults(selectedGoalId);
    updateEntityScopeSummary();
    markDirty();
  });
  document.getElementById("objective-parent-goal")?.addEventListener("change", async () => {
    const selectedGoalId = selectedGoalIdFromForm();
    if (!selectedGoalId) {
      selectedParentGoalContext = null;
      lastParentGoalId = "";
      clearParentInheritedValues();
      applyObjectiveTypeFilterByGoal("");
      await refreshLinkageSelectors("");
      syncCompanyOverrideUi();
      updateEntityScopeSummary();
      markDirty();
      return;
    }
    const hasOverrides = userOverrides.size > 0 && lastParentGoalId && !isEditMode;
    if (hasOverrides) {
      const replace = await window.enterpriseStrategyUi?.confirm?.({
        title: "Apply parent goal defaults?",
        message: "Changing Parent Goal can refresh inherited/defaulted values. Keep your overrides?",
        confirmLabel: "Refresh from Goal",
        cancelLabel: "Keep my values",
        confirmKind: "primary"
      });
      await applyParentGoalDefaults(selectedGoalId, { forceRefreshPrefill: Boolean(replace) });
    } else {
      await applyParentGoalDefaults(selectedGoalId);
    }
    lastParentGoalId = selectedGoalId;
    markDirty();
  });
  document.getElementById("objective-approval-route-type")?.addEventListener("change", () => {
    syncApprovalRouteUi();
    markDirty();
  });
  document.getElementById("objective-contribution-type")?.addEventListener("change", () => {
    syncContributionWeightUi();
    markDirty();
  });
  document.getElementById("objective-allow-multiple-target-metrics")?.addEventListener("change", () => {
    syncTargetMetricOverrideUi();
    markDirty();
  });
  document.getElementById("objective-allow-row-threshold-overrides")?.addEventListener("change", () => {
    syncThresholdOverrideUi();
    markDirty();
  });
  document.getElementById("objective-threshold-model")?.addEventListener("change", () => {
    syncThresholdOverrideUi();
    markDirty();
  });
  ["objective-horizon-start-date", "objective-horizon-end-date"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", () => {
      const synced = resyncYearlyGrids();
      if (!synced) {
        applyObjectivePlanningContextUi();
        return;
      }
      markDirty();
    });
  });
  document.getElementById("objective-fill-targets-flat")?.addEventListener("click", () => {
    const first = targetHost?.querySelector(".target-row .target-value")?.value || "";
    Array.from(targetHost?.querySelectorAll(".target-row .target-value") || []).forEach((input) => { input.value = first; });
    markDirty();
  });
  document.getElementById("objective-copy-targets-down")?.addEventListener("click", () => {
    const rows = Array.from(targetHost?.querySelectorAll(".target-row") || []);
    for (let i = 1; i < rows.length; i += 1) {
      rows[i].querySelector(".target-value").value = rows[i - 1].querySelector(".target-value").value;
    }
    markDirty();
  });
  document.getElementById("objective-interpolate-targets")?.addEventListener("click", () => {
    const rows = Array.from(targetHost?.querySelectorAll(".target-row") || []);
    if (rows.length < 2) return;
    const first = Number(rows[0].querySelector(".target-value").value || 0);
    const last = Number(rows[rows.length - 1].querySelector(".target-value").value || first);
    const step = (last - first) / Math.max(1, rows.length - 1);
    rows.forEach((row, idx) => { row.querySelector(".target-value").value = String((first + step * idx).toFixed(2)); });
    markDirty();
  });
  document.getElementById("objective-clear-targets")?.addEventListener("click", () => {
    Array.from(targetHost?.querySelectorAll(".target-row input:not(.target-year)") || []).forEach((input) => { input.value = ""; });
    markDirty();
  });
  document.getElementById("objective-fill-budget-flat")?.addEventListener("click", () => {
    const first = budgetHost?.querySelector(".budget-row .budget-requested")?.value || "";
    Array.from(budgetHost?.querySelectorAll(".budget-row .budget-requested") || []).forEach((input) => { input.value = first; });
    markDirty();
  });
  document.getElementById("objective-copy-budget-down")?.addEventListener("click", () => {
    const rows = Array.from(budgetHost?.querySelectorAll(".budget-row") || []);
    for (let i = 1; i < rows.length; i += 1) {
      rows[i].querySelector(".budget-requested").value = rows[i - 1].querySelector(".budget-requested").value;
    }
    markDirty();
  });
  document.getElementById("objective-clear-budget")?.addEventListener("click", () => {
    Array.from(budgetHost?.querySelectorAll(".budget-row input:not(.budget-year)") || []).forEach((input) => { input.value = ""; });
    markDirty();
  });
  ["objective-primary-company", "objective-applicable-companies", "objective-business-unit", "objective-region"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", updateEntityScopeSummary);
  });
  ["objective-primary-kpi", "objective-kpi-uom", "objective-direction", "objective-reporting-frequency", "objective-threshold-model"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", () => {
      refreshParentMetricSummary();
      syncTargetMetricOverrideUi();
      resyncYearlyGrids({ confirmOnShrink: false });
      markDirty();
    });
  });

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

  saveBtn?.addEventListener("click", async () => {
    const payload = collectPayload();
    const errors = validate(payload);
    hasSubmitAttempt = true;
    const map = fieldErrorMap(payload);
    applyFieldErrors(payload, map);
    if (errors.length) {
      showErrors(errors, map);
      window.enterpriseModalFormUtils?.focusFirstInvalid?.(modalEl);
      return;
    }
    delete payload._startDateRaw;
    delete payload._endDateRaw;
    delete payload._weightRaw;
    payload.metrics = payload.metrics.map((m) => {
      const x = { ...m };
      delete x._filled;
      delete x._baselineRaw;
      delete x._targetRaw;
      delete x._targetDateRaw;
      delete x._fiscalPeriodRaw;
      return x;
    });
    try {
      window.enterpriseModalFormUtils?.setSubmitting?.(saveBtn, true, isEditMode ? "Save Changes" : "Create Objective", "Saving...");
      if (isEditMode) {
        await window.strategyObjectivesApi.update(payload.id, payload, currentVersion || 0);
      } else {
        await window.strategyObjectivesApi.create(payload);
      }
      isDirty = false;
      hasSubmitAttempt = false;
      modal?.hide();
      await load();
    } catch (err) {
      const backendErrors = window.enterpriseModalFormUtils?.backendErrors?.(err, "Save failed") || [window.enterpriseStrategyUi.getErrorMessage(err, "Save failed")];
      window.enterpriseModalFormUtils?.applyBackendFieldErrors?.(err, {
        id: document.getElementById("objective-id"),
        name: document.getElementById("objective-name"),
        statement: document.getElementById("objective-statement"),
        parentgoalid: document.getElementById("objective-parent-goal"),
        goal_id: document.getElementById("objective-parent-goal"),
        owner: document.getElementById("objective-owner"),
        executivesponsor: document.getElementById("objective-executive-sponsor"),
        approvalroutetype: document.getElementById("objective-approval-route-type"),
        approverid: document.getElementById("objective-approver"),
        approvalgroupid: document.getElementById("objective-approval-group"),
        reviewownerid: document.getElementById("objective-review-owner"),
        strategictheme: document.getElementById("objective-strategic-theme"),
        type: document.getElementById("objective-type"),
        planningcycleid: document.getElementById("objective-planning-cycle"),
        strategyperiodid: document.getElementById("objective-planning-cycle"),
        timehorizonstart: document.getElementById("objective-horizon-start-date"),
        start_year: document.getElementById("objective-horizon-start-date"),
        timehorizonend: document.getElementById("objective-horizon-end-date"),
        end_year: document.getElementById("objective-horizon-end-date"),
        primarykpimetric: document.getElementById("objective-primary-kpi"),
        unitofmeasure: document.getElementById("objective-kpi-uom"),
        directionofperformance: document.getElementById("objective-direction"),
        reportingfrequency: document.getElementById("objective-reporting-frequency"),
        contributionweight: document.getElementById("objective-contribution-weight"),
        company_id: document.getElementById("objective-primary-company"),
        "metricassignments[0].parentmetricassignmentid": document.getElementById("objective-primary-kpi"),
        "metricassignments[0].yearlyvalues": document.getElementById("objective-horizon-start-date"),
        budgetyearlyvalues: document.getElementById("objective-horizon-start-date")
      });
      showErrors(backendErrors, fieldErrorMap(collectPayload()));
      window.enterpriseModalFormUtils?.focusFirstInvalid?.(modalEl);
    } finally {
      window.enterpriseModalFormUtils?.setSubmitting?.(saveBtn, false, isEditMode ? "Save Changes" : "Create Objective");
      applyValidation();
    }
  });
  window.enterpriseModalFormUtils?.blockEnterSubmit?.(modalEl);

  exportCsvBtn?.addEventListener("click", () => {
    const sourceRows = filteredRows.length ? filteredRows : (tableControls?.sortRows?.(objectivesCache, getSortValue) || objectivesCache);
    const cols = window.enterpriseTablePageUtils?.visibleExportColumns?.(tableControls, fallbackColumns) || fallbackColumns.filter((c) => c.key !== "actions");
    if (window.enterpriseTablePageUtils?.exportVisibleCsv) {
      window.enterpriseTablePageUtils.exportVisibleCsv("objectives_list.csv", sourceRows, cols, getExportValue);
    } else {
      const rows = toObjectiveSheetRows(sourceRows);
      exportObjectivesCsvFallback(rows);
      notify("CSV exported with fallback mode.", "warning");
    }
  });

  exportXlsxBtn?.addEventListener("click", () => {
    const sourceRows = filteredRows.length ? filteredRows : (tableControls?.sortRows?.(objectivesCache, getSortValue) || objectivesCache);
    const cols = window.enterpriseTablePageUtils?.visibleExportColumns?.(tableControls, fallbackColumns) || fallbackColumns.filter((c) => c.key !== "actions");
    const rows = sourceRows.map((item) => {
      const out = {};
      cols.forEach((c) => { out[c.label] = getExportValue(item, c.key); });
      return out;
    });
    if (!window.enterpriseWorkbookIo?.exportWorkbook) return notify("Excel export engine not loaded. Please hard refresh and retry.", "error");
    window.enterpriseWorkbookIo.exportWorkbook("objectives_list.xlsx", { Objectives_List: rows });
  });

  exportWorkbookBtn?.addEventListener("click", async () => {
    try {
      if (!window.enterpriseWorkbookIo?.buildAllSheets || !window.enterpriseWorkbookIo?.exportWorkbook) {
        return notify("Workbook export engine not loaded. Please hard refresh and retry.", "error");
      }
      const sheets = await window.enterpriseWorkbookIo.buildAllSheets();
      window.enterpriseWorkbookIo.exportWorkbook("enterprise_strategy_workbook.xlsx", sheets || {});
    } catch (err) {
      notify(window.enterpriseStrategyUi.getErrorMessage(err, "Workbook export failed"), "error");
    }
  });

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
      const result = await importObjectiveRows(rows);
      notify(`Objectives import complete. Created ${result.created}, updated ${result.updated}, invalid ${result.invalid}.`);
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
      const rows = parsed?.sheets?.Objectives_List || [];
      const result = await importObjectiveRows(rows);
      notify(`Workbook objectives import complete. Created ${result.created}, updated ${result.updated}, invalid ${result.invalid}.`);
      await load();
    } catch (err) {
      notify(window.enterpriseStrategyUi.getErrorMessage(err, "Workbook import failed"), "error");
    } finally {
      importWorkbookInput.value = "";
    }
  });
  importPageActionBtn?.addEventListener("click", () => importFileInput?.click());
  importWorkbookActionBtn?.addEventListener("click", () => importWorkbookInput?.click());
  window.enterpriseTablePageUtils?.ensureResetButton?.("objectives", filters.apply, () => {
    Object.keys(filters).forEach((key) => {
      const el = filters[key];
      if (!el || key === "apply") return;
      el.value = "";
    });
    renderFiltered(true);
  });
  filters.apply?.addEventListener("click", () => renderFiltered(true));
  if (window.esbpHorizonDates?.initIn) {
    window.esbpHorizonDates.initIn(modalEl || document);
    modalEl?.addEventListener("shown.bs.modal", () => window.esbpHorizonDates.initIn(modalEl));
  }

  load().catch(() => { });
})(window, document);
