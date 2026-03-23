(function (window, document) {
  "use strict";

  const tableBody = document.querySelector("#objectives-table tbody");
  const createBtn = document.getElementById("objective-create");
  const saveBtn = document.getElementById("objective-save");
  const addTargetBtn = document.getElementById("objective-add-target");
  const targetHost = document.getElementById("objective-targets-editor");
  const errorEl = document.getElementById("objective-form-error");
  const modalTitle = document.getElementById("objective-modal-title");
  const goalDatalist = document.getElementById("objective-parent-goal-list");
  const ownerDatalist = document.getElementById("objective-owner-list");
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
  let filteredRows = [];
  let filterSummaryHost = null;
  let pager = null;

  const yearRegex = /^\d{4}$/;
  const workbook = window.enterpriseWorkbookOptions || {};
  const uniq = (values) => [...new Set((values || []).filter(Boolean).map((v) => String(v).trim()))];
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
  const toolbarEl = filters.apply?.parentElement || null;
  filterSummaryHost = window.enterpriseTablePageUtils?.ensureFilterSummaryHost?.(toolbarEl, "objectives");
  pager = window.enterpriseTablePageUtils?.createPager?.({
    pageKey: "objectivesTable",
    tableEl: document.getElementById("objectives-table"),
    tableControls,
    defaultPageSize: 25,
    onChange: () => renderFiltered(false)
  });
  const parseYear = (v) => {
    const s = String(v || "").trim();
    return yearRegex.test(s) ? Number(s) : null;
  };
  const toStartDateIso = (year) => (year ? `${year}-01-01` : null);
  const toEndDateIso = (year) => (year ? `${year}-12-31` : null);
  const fromDateToYear = (value) => {
    if (!value) return "";
    const year = String(value).slice(0, 4);
    return yearRegex.test(year) ? year : "";
  };
  const objectiveFieldIds = [
    "objective-id", "objective-name", "objective-parent-goal", "objective-owner", "objective-status", "objective-type",
    "objective-priority", "objective-statement", "objective-contribution-type", "objective-contribution-weight",
    "objective-horizon-start-year", "objective-horizon-end-year", "objective-entity-scope", "objective-dependency-notes",
    "objective-inherit-company-scope", "objective-primary-company", "objective-applicable-companies",
    "objective-decision-reference", "objective-evidence-reference"
  ];
  const parseCompanyIds = (value) => String(value || "").split(",").map((x) => x.trim()).filter(Boolean);
  function companyLabelById(id) {
    const company = (workbook.companies || []).find((c) => String(c.companyId || "").toLowerCase() === String(id || "").toLowerCase());
    return company ? (workbook.companyLabel?.(company) || company.companyName || company.companyId) : String(id || "");
  }

  function goalLabel(goalId) {
    const goal = goalsCache.find((g) => g.id === goalId);
    return goal ? `${goal.id} - ${goal.name}` : goalId || "";
  }

  function targetRow(metric, idx = 1) {
    const aggOpts = (workbook.objectiveTargetAggregation || ["%"]).map((v) => `<option value="${v}">${v}</option>`).join("");
    const row = document.createElement("div");
    row.className = "es-compact-table-row target-row";
    row.innerHTML =
      '<div><input type="number" class="form-control form-control-sm target-baseline" aria-label="Baseline Value" /></div>' +
      '<div><input type="number" class="form-control form-control-sm target-value" aria-label="Target Value" /></div>' +
      `<div><select class="form-select form-select-sm target-aggregation" aria-label="Aggregation Method"><option value="">Select</option>${aggOpts}</select></div>` +
      '<div><button type="button" class="btn btn-sm btn-outline-danger target-remove">Remove</button></div>';
    row.querySelector(".target-remove").addEventListener("click", () => {
      row.remove();
      markDirty();
    });
    row.querySelectorAll("input, select").forEach((el) => {
      el.addEventListener("input", markDirty);
      el.addEventListener("change", markDirty);
    });
    row.dataset.metricName = metric?.metricName || `Target Row ${idx}`;
    if (metric) {
      row.querySelector(".target-baseline").value = metric.baselineValue ?? "";
      row.querySelector(".target-value").value = metric.targetValue ?? "";
      row.querySelector(".target-aggregation").value = metric.aggregationMethod || "";
    }
    return row;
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

  function openEditor(item) {
    isEditMode = Boolean(item?.id);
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
    document.getElementById("objective-parent-goal").value = goalLabel(item?.parentGoalId || "");
    document.getElementById("objective-owner").value = item?.owner || "";
    document.getElementById("objective-status").value = item?.status || "Active";
    document.getElementById("objective-type").value = item?.type || "";
    document.getElementById("objective-priority").value = item?.priority || "Medium";
    document.getElementById("objective-statement").value = item?.statement || "";
    document.getElementById("objective-contribution-type").value = item?.contributionType || "Direct";
    document.getElementById("objective-contribution-weight").value = item?.contributionWeight ?? "";
    currentContributionWeight = item?.contributionWeight ?? 0;
    document.getElementById("objective-horizon-start-year").value = fromDateToYear(item?.timeHorizonStart);
    document.getElementById("objective-horizon-end-year").value = fromDateToYear(item?.timeHorizonEnd);
    document.getElementById("objective-entity-scope").value = item?.entityScope || "";
    document.getElementById("objective-dependency-notes").value = item?.dependencyNotes || "";
    if (document.getElementById("objective-inherit-company-scope")) document.getElementById("objective-inherit-company-scope").checked = item?.inheritCompanyScope !== false;
    if (document.getElementById("objective-primary-company")) document.getElementById("objective-primary-company").value = item?.primaryCompanyId || "";
    if (document.getElementById("objective-applicable-companies")) document.getElementById("objective-applicable-companies").value = (item?.applicableCompanyIds || []).join(", ");
    document.getElementById("objective-decision-reference").value = item?.decisionReference || "";
    document.getElementById("objective-evidence-reference").value = item?.evidenceReference || "";
    document.getElementById("objective-version").value = item?.version || 0;
    currentVersion = item?.version || 0;

    targetHost.innerHTML = "";
    (item?.metrics || []).forEach((m, idx) => targetHost.appendChild(targetRow(m, idx + 1)));
    if (!targetHost.children.length) targetHost.appendChild(targetRow(null, 1));
    errorEl.classList.add("d-none");
    errorEl.textContent = "";
    coverageWarn.classList.toggle("d-none", isEditMode ? true : false);
    isDirty = false;
    hasSubmitAttempt = false;
    syncCompanyOverrideUi();
    applyValidation();
    modal?.show();
  }

  function markDirty() {
    isDirty = true;
    applyValidation();
  }

  function syncCompanyOverrideUi() {
    const readOnly = document.getElementById("objective-inherit-company-scope")?.checked ?? true;
    const primaryEl = document.getElementById("objective-primary-company");
    const applicableEl = document.getElementById("objective-applicable-companies");
    if (primaryEl) primaryEl.disabled = readOnly;
    if (applicableEl) applicableEl.disabled = readOnly;
  }

  function collectPayload() {
    const selectedGoal = goalsCache.find((g) => `${g.id} - ${g.name}` === document.getElementById("objective-parent-goal").value)
      || goalsCache.find((g) => `${g.id} — ${g.name}` === document.getElementById("objective-parent-goal").value)
      || goalsCache.find((g) => g.id === document.getElementById("objective-parent-goal").value);
    const parentGoalId = selectedGoal?.id || document.getElementById("objective-parent-goal").value.trim();
    const startYearRaw = document.getElementById("objective-horizon-start-year").value.trim();
    const endYearRaw = document.getElementById("objective-horizon-end-year").value.trim();
    const startYear = parseYear(startYearRaw);
    const endYear = parseYear(endYearRaw);
    const weightRaw = document.getElementById("objective-contribution-weight").value.trim();

    const metrics = Array.from(targetHost.querySelectorAll(".target-row")).map((row, idx) => {
      const baselineRaw = row.querySelector(".target-baseline").value.trim();
      const targetRaw = row.querySelector(".target-value").value.trim();
      const agg = row.querySelector(".target-aggregation").value.trim();
      return {
        id: `om-${idx + 1}`,
        metricName: row.dataset.metricName || `Target Row ${idx + 1}`,
        baselineValue: Number(baselineRaw || 0),
        targetValue: Number(targetRaw || 0),
        aggregationMethod: agg || "",
        unitOfMeasure: "",
        metricBindingStatus: "Bound",
        _filled: baselineRaw !== "" || targetRaw !== "" || agg !== ""
      };
    }).filter((m) => m._filled);

    const payload = {
      id: isEditMode ? document.getElementById("objective-id").value.trim() : "",
      name: document.getElementById("objective-name").value.trim(),
      parentGoalId,
      owner: document.getElementById("objective-owner").value.trim(),
      statement: document.getElementById("objective-statement").value.trim(),
      status: document.getElementById("objective-status").value,
      priority: document.getElementById("objective-priority").value,
      type: document.getElementById("objective-type").value,
      contributionType: document.getElementById("objective-contribution-type").value,
      timeHorizonStart: toStartDateIso(startYear),
      timeHorizonEnd: toEndDateIso(endYear),
      entityScope: document.getElementById("objective-entity-scope").value.trim(),
      inheritCompanyScope: document.getElementById("objective-inherit-company-scope")?.checked ?? true,
      primaryCompanyId: document.getElementById("objective-primary-company")?.value?.trim() || null,
      applicableCompanyIds: parseCompanyIds(document.getElementById("objective-applicable-companies")?.value),
      dependencyNotes: document.getElementById("objective-dependency-notes").value.trim(),
      decisionReference: document.getElementById("objective-decision-reference").value.trim() || null,
      evidenceReference: document.getElementById("objective-evidence-reference").value.trim() || null,
      metrics,
      version: currentVersion || 1,
      _startYearRaw: startYearRaw,
      _endYearRaw: endYearRaw,
      _weightRaw: weightRaw
    };

    if (weightRaw === "") {
      payload.contributionWeight = isEditMode ? currentContributionWeight : 0;
    } else {
      payload.contributionWeight = Number(weightRaw);
    }
    return payload;
  }

  function validate(payload) {
    const errors = [];
    if (isEditMode && !payload.id) errors.push("Objective ID is required.");
    if (!payload.name) errors.push("Objective is required.");
    if (!payload.parentGoalId) errors.push("Parent Goal is required.");
    if (!payload.owner) errors.push("Owner is required.");
    if (!payload.type) errors.push("Objective Type is required.");
    if (!payload.priority) errors.push("Priority is required.");
    if (!payload.contributionType) errors.push("Contribution Type is required.");
    if (!String(payload.statement || "").trim()) errors.push("Objective Statement is required.");
    if (!payload.inheritCompanyScope && !payload.primaryCompanyId && !(payload.applicableCompanyIds || []).length) errors.push("Company override requires primary or applicable companies.");

    if (!yearRegex.test(payload._startYearRaw || "")) errors.push("Start Year must be a valid 4-digit year.");
    if (!yearRegex.test(payload._endYearRaw || "")) errors.push("End Year must be a valid 4-digit year.");
    const start = parseYear(payload._startYearRaw);
    const end = parseYear(payload._endYearRaw);
    if (start && end && end < start) errors.push("End Year must be after or equal to Start Year.");

    if (payload._weightRaw !== "" && !Number.isFinite(Number(payload._weightRaw))) errors.push("Contribution Weight % must be numeric if entered.");
    const parent = goalsCache.find((g) => g.id === payload.parentGoalId);
    if (payload.status === "Active" && parent?.status === "Archived") errors.push("Cannot activate objective under archived parent goal.");
    return errors;
  }

  function showErrors(errors) {
    if (!errors.length) {
      errorEl.classList.add("d-none");
      errorEl.textContent = "";
      return;
    }
    errorEl.classList.remove("d-none");
    errorEl.innerHTML = `<strong>Please fix the following:</strong><ul class="mb-0">${errors.map((e) => `<li>${e}</li>`).join("")}</ul>`;
  }

  function fieldErrorMap(payload) {
    const out = new Map();
    if (isEditMode && !payload.id) out.set("objective-id", "Objective ID is required.");
    if (!payload.name) out.set("objective-name", "Objective is required.");
    if (!payload.parentGoalId) out.set("objective-parent-goal", "Parent Goal is required.");
    if (!payload.owner) out.set("objective-owner", "Owner is required.");
    if (!payload.type) out.set("objective-type", "Objective Type is required.");
    if (!payload.priority) out.set("objective-priority", "Priority is required.");
    if (!payload.contributionType) out.set("objective-contribution-type", "Contribution Type is required.");
    if (!String(payload.statement || "").trim()) out.set("objective-statement", "Objective Statement is required.");
    if (!payload.inheritCompanyScope && !payload.primaryCompanyId && !(payload.applicableCompanyIds || []).length) out.set("objective-primary-company", "Select at least one company override.");
    if (!yearRegex.test(payload._startYearRaw || "")) out.set("objective-horizon-start-year", "Start Year must be a valid 4-digit year.");
    if (!yearRegex.test(payload._endYearRaw || "")) out.set("objective-horizon-end-year", "End Year must be a valid 4-digit year.");
    const start = parseYear(payload._startYearRaw);
    const end = parseYear(payload._endYearRaw);
    if (start && end && end < start) out.set("objective-horizon-end-year", "End Year must be after or equal to Start Year.");
    if (payload._weightRaw !== "" && !Number.isFinite(Number(payload._weightRaw))) {
      out.set("objective-contribution-weight", "Contribution Weight % must be numeric if entered.");
    }
    return out;
  }

  function applyFieldErrors(payload) {
    const map = fieldErrorMap(payload);
    objectiveFieldIds.forEach((id) => window.enterpriseModalFormUtils?.clearFieldError?.(document.getElementById(id)));
    map.forEach((message, id) => window.enterpriseModalFormUtils?.setFieldError?.(document.getElementById(id), message));
  }

  function applyValidation() {
    const payload = collectPayload();
    if (!hasSubmitAttempt) {
      objectiveFieldIds.forEach((id) => window.enterpriseModalFormUtils?.clearFieldError?.(document.getElementById(id)));
      if (!isDirty) showErrors([]);
      saveBtn.disabled = false;
      return;
    }
    applyFieldErrors(payload);
    const errors = validate(payload);
    showErrors(errors.length ? errors : ["Please complete the required fields highlighted below."]);
    saveBtn.disabled = false;
  }

  function getCell(item, key) {
    if (key === "id") return item.id || "";
    if (key === "name") return item.name || "";
    if (key === "parentGoalId") return `<a href="/management-governance/enterprise-strategy-business-performance/goals/${encodeURIComponent(item.parentGoalId)}">${item.parentGoalId || "-"}</a>`;
    if (key === "owner") return item.owner || "-";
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
      if (c.key === "actions") return `<th data-col-key="${c.key}" class="text-end es-row-actions-col">${c.label}</th>`;
      return `<th data-col-key="${c.key}"><span class="es-col-drag-handle me-1" title="Drag to reorder">⋮⋮</span><button type="button" class="btn btn-link btn-sm p-0 text-decoration-none objective-sort" data-key="${c.key}">${c.label}${tableControls?.sortIndicator?.(c.key) || ""}</button></th>`;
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

  async function load() {
    const [data, goals] = await Promise.all([window.strategyObjectivesApi.list(), window.strategyGoalsApi.list()]);
    objectivesCache = data?.items || [];
    goalsCache = goals?.items || [];
    const statusOptions = uniq(objectivesCache.map((x) => x.status)).length
      ? uniq(objectivesCache.map((x) => x.status))
      : ["Draft", "Active", "On Hold", "Archived"];
    const ownerOptions = workbook.owners || uniq([...goalsCache.map((g) => g.owner), ...objectivesCache.map((o) => o.owner)]);
    const typeOptions = workbook.goalObjectiveTypes || uniq(objectivesCache.map((x) => x.type));
    const priorityOptions = workbook.priorities || uniq(objectivesCache.map((x) => x.priority));
    const contributionTypeOptions = uniq([...(objectivesCache.map((x) => x.contributionType).filter(Boolean)), "Direct"]);
    goalDatalist.innerHTML = goalsCache.map((g) => `<option value="${g.id} — ${g.name}"></option><option value="${g.id} - ${g.name}"></option>`).join("");
    workbook.fillDatalist?.(ownerDatalist, ownerOptions);
    const goalIds = goalsCache.map((g) => g.id);
    workbook.fillSelect?.(filters.parent, goalIds, { placeholder: "Parent Goal" });
    workbook.fillSelect?.(filters.owner, ownerOptions, { placeholder: "Owner" });
    workbook.fillSelect?.(filters.status, statusOptions, { placeholder: "Status" });
    workbook.fillSelect?.(filters.type, typeOptions, { placeholder: "Type" });
    workbook.fillSelect?.(filters.priority, priorityOptions, { placeholder: "Priority" });
    workbook.fillSelect?.(filters.contributionType, contributionTypeOptions, { placeholder: "Contribution Type" });
    workbook.fillSelect?.(filters.inheritCompanyScope, ["true", "false"], { placeholder: "Inherit Scope" });
    workbook.fillDatalist?.(document.getElementById("objective-company-list"), (workbook.companies || []).map((c) => c.companyId));
    workbook.fillDatalist?.(document.getElementById("objective-filter-company-list"), (workbook.companies || []).map((c) => c.companyId));
    workbook.fillSelect?.(document.getElementById("objective-status"), statusOptions, { placeholder: "Select status", defaultValue: "Active" });
    workbook.fillSelect?.(document.getElementById("objective-type"), typeOptions, { placeholder: "Select type" });
    workbook.fillSelect?.(document.getElementById("objective-priority"), priorityOptions, { placeholder: "Select priority", defaultValue: "Medium" });
    workbook.fillSelect?.(document.getElementById("objective-contribution-type"), contributionTypeOptions, { placeholder: "Select contribution type", defaultValue: "Direct" });
    const scopeEl = document.getElementById("objective-entity-scope");
    if (scopeEl && scopeEl.tagName === "INPUT") {
      scopeEl.setAttribute("list", "objective-entity-scope-list");
      const dl = document.getElementById("objective-entity-scope-list") || (() => {
        const x = document.createElement("datalist");
        x.id = "objective-entity-scope-list";
        scopeEl.insertAdjacentElement("afterend", x);
        return x;
      })();
      workbook.fillDatalist?.(dl, workbook.entityScopes || []);
    } else {
      workbook.fillSelect?.(scopeEl, workbook.entityScopes || [], { placeholder: "Select scope" });
    }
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
    const saved = tableControls?.getFilters?.() || {};
    Object.entries(saved).forEach(([k, v]) => { if (filters[k]) filters[k].value = v; });
    renderFiltered();
  }

  function renderFiltered(resetPage = true) {
    const q = String(filters.search.value || "").trim().toLowerCase();
    let rows = objectivesCache.filter((x) => {
      const blob = [x.id, x.name, x.parentGoalId, x.owner, x.status, x.type, x.priority, x.inheritCompanyScope, x.primaryCompanyId, (x.applicableCompanyIds || []).join(","), x.contributionType, x.entityScope].join(" ").toLowerCase();
      if (q && !blob.includes(q)) return false;
      if (filters.parent.value && x.parentGoalId !== filters.parent.value) return false;
      if (filters.owner.value && x.owner !== filters.owner.value) return false;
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
    window.enterpriseTablePageUtils?.renderFilterSummary?.(filterSummaryHost, tableControls?.getFilters?.() || {});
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
      "Owner": x.owner || "",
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
        owner: String(r["Owner"] || ""),
        statement: String(r["Objective Statement"] || name),
        status: String(r["Status"] || "Active"),
        priority: String(r["Priority"] || "Medium"),
        inheritCompanyScope: String(r["Inherit Company Scope"] || "true").toLowerCase() !== "false",
        primaryCompanyId: String(r["Primary Company"] || "").trim() || null,
        applicableCompanyIds: parseCompanyIds(r["Applicable Companies"] || ""),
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

  createBtn?.addEventListener("click", () => openEditor(null));
  addTargetBtn?.addEventListener("click", () => {
    targetHost.appendChild(targetRow(null, targetHost.querySelectorAll(".target-row").length + 1));
    markDirty();
  });

  objectiveFieldIds.forEach((id) => {
    const el = document.getElementById(id);
    el?.addEventListener("input", markDirty);
    el?.addEventListener("change", markDirty);
    el?.addEventListener("blur", () => {
      const map = fieldErrorMap(collectPayload());
      window.enterpriseModalFormUtils?.setFieldError?.(el, map.get(id) || "");
    });
  });
  document.getElementById("objective-inherit-company-scope")?.addEventListener("change", () => {
    syncCompanyOverrideUi();
    markDirty();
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
    applyFieldErrors(payload);
    if (errors.length) {
      showErrors(errors);
      window.enterpriseModalFormUtils?.focusFirstInvalid?.(modalEl);
      return;
    }
    delete payload._startYearRaw;
    delete payload._endYearRaw;
    delete payload._weightRaw;
    payload.metrics = payload.metrics.map((m) => {
      const x = { ...m };
      delete x._filled;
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
      showErrors(window.enterpriseModalFormUtils?.backendErrors?.(err, "Save failed") || [window.enterpriseStrategyUi.getErrorMessage(err, "Save failed")]);
      window.enterpriseModalFormUtils?.applyBackendFieldErrors?.(err, {
        id: document.getElementById("objective-id"),
        name: document.getElementById("objective-name"),
        parentgoalid: document.getElementById("objective-parent-goal"),
        owner: document.getElementById("objective-owner"),
        type: document.getElementById("objective-type"),
        timehorizonstart: document.getElementById("objective-horizon-start-year"),
        timehorizonend: document.getElementById("objective-horizon-end-year"),
        contributionweight: document.getElementById("objective-contribution-weight")
      });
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

  load().catch(() => { });
})(window, document);
