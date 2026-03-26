(function (window) {
  "use strict";

  const owners = [];
  const ownerReferences = [];

  const priorities = ["Critical", "High", "Medium", "Low"];
  const complexityRiskScale = ["Very High", "High", "Medium", "Low", "Critical", "Moderate"];
  const lifecycleStatus = ["Proposed", "Planned", "Approved", "In Progress", "Completed", "Cancelled"];
  const approvalStatus = ["Draft", "Not Submitted", "Submitted", "Approved", "Rejected"];
  const goalObjectiveTypes = [
    "Growth", "Financial", "Market", "Operations", "Innovation", "Capability",
    "Risk", "Transformation", "ESG", "People", "Customer", "Portfolio"
  ];
  const strategicThemes = goalObjectiveTypes.slice();
  const contributionTypes = ["Direct", "Supports", "Enabling", "Dependent"];
  const dependencyTypes = ["None", "Predecessor", "Successor", "Mutual", "External"];
  const directionOfPerformance = ["Increase", "Decrease", "Maintain", "Within Range"];
  const reportingFrequencies = ["Weekly", "Monthly", "Quarterly", "Biannual", "Annual"];
  const thresholdModels = ["None", "RAG", "Tolerance Band", "Percentile"];
  const reviewCadences = ["Monthly", "Quarterly", "Semiannual", "Annual"];
  const businessUnits = ["Corporate", "Operations", "Technology", "Shared Services", "Commercial"];
  const regions = ["Global", "EMEA", "APAC", "North America", "South America"];
  const approvalGroups = ["esbp-gov-board", "esbp-investment-committee", "esbp-exec-council"];
  const approvalRouteTypes = ["IndividualApprover", "ApprovalGroup"];
  const planningCycles = ["cycle-fy2026", "cycle-fy2027", "cycle-fy2028", "cycle-fy2029", "cycle-fy2030"];
  const planningCycleTypes = [
    "Annual Plan",
    "Multi-Year Strategy",
    "Rolling Plan",
    "Quarterly Replan",
    "Transformation Horizon"
  ];
  const planningLifecycleStatuses = ["Draft", "Active", "Archived"];
  const strategyPeriodLifecycleStatuses = ["Draft", "Active", "Archived"];
  const strategyPeriodScenarioTypes = ["Base", "Optimistic", "Conservative", "Stress"];
  const riskIds = ["risk-001", "risk-002", "risk-003", "risk-004"];
  const fiscalPeriods = ["FY2026", "FY2027", "FY2028", "FY2029", "FY2030"];
  const dependencyObjectTypes = ["Objective", "Initiative", "Project", "External", "Milestone", "Other"];
  const dependencyCriticalities = ["Critical", "High", "Medium", "Low"];
  const entityScopes = [
    "Enterprise / BU / Market",
    "Enterprise / BU / Product",
    "Market / Segment / Account",
    "Plant / Function / Process",
    "Innovation Portfolio / Venture / Product",
    "Enterprise / Function",
    "Enterprise / Control Environment",
    "Enterprise / Program",
    "Enterprise / Supply Chain",
    "Enterprise / Function / Workforce",
    "Customer Journey / Channel / Region",
    "Enterprise / Portfolio / Entity"
  ];
  const unitOfMeasure = [
    "Percentage", "Currency", "Count", "Days", "Hours", "Minutes", "Ratio",
    "Index", "Score", "FTE", "Kg", "Liters", "Units", "Batches"
  ];

  const goalMetricType = ["%", "Sum", "Index", "Count", "Score", "Ratio", "%/Score"];
  const objectiveMetricType = ["%", "Sum", "Count", "Ratio", "Days", "Index", "Rank", "Score", "Hours/Days", "Count/Ratio", "Rate", "Hours", "%/Score", "%/Rate"];
  const initiativeMetricType = ["%", "Sum", "Ratio", "Count", "Days"];
  const projectMetricType = ["%", "Sum", "Score", "Count", "Days", "Ratio"];

  const goalAggregation = ["Managed", "Sum"];
  const connectionAggregation = ["Managed/Recalculated", "Sum"];
  const objectiveTargetAggregation = objectiveMetricType.slice();

  const waveValues = ["Wave 1"];
  const maturityValues = ["Emerging"];
  const projectOwnerValues = [];
  const projectSponsorValues = [];
  const projectStageValues = ["Build"];
  const projectDeliveryValues = ["Implementation"];
  const readinessValues = ["Planned"];
  const companies = [];
  const organizationApiUrl = "https://ditenteknoloji.com:5003/services/PvOrganization/OrganizationControlller/GetOrganizationsByTenantId";
  const userApiUrl = "https://ditenteknoloji.com:5055/api/PvUser/User/GetUsersByTenantId";
  let usersCache = [];
  let usersPromise = null;
  let organizationsPromise = null;

  function uniq(values) {
    return [...new Set((values || []).filter(Boolean).map((x) => String(x).trim()))];
  }

  function toOptionRow(entry) {
    if (entry && typeof entry === "object" && !Array.isArray(entry)) {
      const value = String(entry.value ?? entry.id ?? "").trim();
      const label = String(entry.label ?? entry.text ?? entry.fullName ?? entry.displayName ?? value).trim();
      if (!value && !label) return null;
      return { value, label, meta: entry };
    }
    const text = String(entry ?? "").trim();
    if (!text) return null;
    return { value: text, label: text, meta: null };
  }

  function uniqueOptions(values) {
    const seen = new Set();
    return (values || [])
      .map(toOptionRow)
      .filter(Boolean)
      .filter((item) => {
        const key = `${item.value}::${item.label}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }

  function fillSelect(selectEl, values, options) {
    if (!selectEl) return;
    const opts = options || {};
    const placeholder = opts.placeholder ?? "";
    const keepCurrent = opts.keepCurrent !== false;
    const current = keepCurrent ? String(selectEl.value || "") : "";
    const list = uniqueOptions(values);
    const rows = [];
    if (placeholder !== null) rows.push(`<option value="">${placeholder}</option>`);
    list.forEach((item) => rows.push(`<option value="${escapeHtml(item.value)}">${escapeHtml(item.label)}</option>`));
    selectEl.innerHTML = rows.join("");
    if (current && list.some((item) => item.value === current)) selectEl.value = current;
    else if (opts.defaultValue && list.some((item) => item.value === opts.defaultValue)) selectEl.value = opts.defaultValue;
  }

  function fillDatalist(listEl, values) {
    if (!listEl) return;
    listEl.innerHTML = uniqueOptions(values).map((item) => {
      const value = escapeHtml(item.value || item.label);
      const label = escapeHtml(item.label || item.value);
      return `<option value="${value}" label="${label}"></option>`;
    }).join("");
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function normalizeUserRows(rows) {
    const seen = new Set();
    return (Array.isArray(rows) ? rows : [])
      .map((row) => {
        const id = String(row?.id || "").trim();
        const fullName = String(row?.fullName || "").trim();
        if (!id || !fullName) return null;
        return {
          id,
          value: id,
          label: fullName,
          fullName,
          userName: String(row?.userName || "").trim(),
          email: String(row?.email || "").trim(),
          phone: String(row?.phone || "").trim(),
          image: String(row?.image || row?.imageUrl || "").trim(),
          isActive: Boolean(row?.isActive),
          activeStr: String(row?.activeStr || "").trim(),
          userRoles: Array.isArray(row?.userRoles) ? row.userRoles : [],
          companyName: String(row?.companyName || "").trim()
        };
      })
      .filter(Boolean)
      .filter((user) => {
        if (seen.has(user.id)) return false;
        seen.add(user.id);
        return true;
      });
  }

  async function fetchUsers(forceRefresh) {
    if (forceRefresh) usersPromise = null;
    if (!usersPromise) {
      usersPromise = (async () => {
        try {
          const response = await fetch(userApiUrl);
          const body = await response.json().catch(() => null);
          const data = body && Object.prototype.hasOwnProperty.call(body, "data") ? body.data : [];
          usersCache = normalizeUserRows(data);
        } catch {
          usersCache = [];
        }
        if (window.enterpriseWorkbookOptions) {
          window.enterpriseWorkbookOptions.users = usersCache.slice();
          window.enterpriseWorkbookOptions.owners = usersCache.map((user) => user.fullName);
          window.enterpriseWorkbookOptions.ownerReferences = userReferenceList();
          window.enterpriseWorkbookOptions.projectOwnerValues = usersCache.map((user) => user.fullName);
          window.enterpriseWorkbookOptions.projectSponsorValues = usersCache.map((user) => user.fullName);
        }
        return usersCache.slice();
      })();
    }
    const users = await usersPromise;
    return Array.isArray(users) ? users.slice() : [];
  }

  function userOptions() {
    return usersCache.map((user) => ({
      value: user.id,
      label: user.fullName,
      userName: user.userName,
      email: user.email,
      phone: user.phone,
      image: user.image,
      isActive: user.isActive,
      activeStr: user.activeStr,
      userRoles: user.userRoles,
      companyName: user.companyName
    }));
  }

  function findUser(value) {
    const raw = String(value || "").trim();
    if (!raw) return null;
    const lowered = raw.toLowerCase();
    return usersCache.find((user) =>
      user.id.toLowerCase() === lowered ||
      user.fullName.toLowerCase() === lowered ||
      (user.userName && user.userName.toLowerCase() === lowered) ||
      (user.email && user.email.toLowerCase() === lowered)) || null;
  }

  function userId(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    return findUser(raw)?.id || raw;
  }

  function userDisplayName(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    return findUser(raw)?.fullName || raw;
  }

  function userReferenceList() {
    return usersCache.map((user) => ({
      ownerId: user.id,
      displayName: user.fullName,
      userName: user.userName,
      email: user.email,
      phone: user.phone,
      image: user.image,
      isActive: user.isActive,
      activeStr: user.activeStr,
      userRoles: user.userRoles,
      companyName: user.companyName
    }));
  }

  function fillUserSelect(selectEl, options) {
    fillSelect(selectEl, userOptions(), options);
  }

  function buildEntitySelectors(goals, objectives, initiatives, projects) {
    const goalOptions = (goals || []).map((g) => ({
      id: g.id || "",
      name: g.name || "",
      label: `${g.id || ""} — ${g.name || ""}`
    }));
    const objectiveOptions = (objectives || []).map((o) => ({
      id: o.id || "",
      name: o.name || "",
      parentGoalId: o.parentGoalId || "",
      label: `${o.id || ""} — ${o.name || ""}`
    }));
    const initiativeOptions = (initiatives || []).map((i) => ({
      id: i.initiativeId || "",
      name: i.initiativeName || "",
      parentObjectiveId: i.parentObjectiveId || "",
      parentGoalId: i.parentGoalId || "",
      label: `${i.initiativeId || ""} — ${i.initiativeName || ""}`
    }));
    const projectOptions = (projects || []).map((p) => ({
      id: p.projectId || "",
      name: p.projectName || "",
      parentInitiativeId: p.parentInitiativeId || "",
      parentObjectiveId: p.parentObjectiveId || "",
      parentGoalId: p.parentGoalId || "",
      label: `${p.projectId || ""} — ${p.projectName || ""}`
    }));
    return { goalOptions, objectiveOptions, initiativeOptions, projectOptions };
  }

  function companyLabel(company) {
    if (!company) return "";
    const name = String(company.companyName || "").trim();
    return name;
  }

  function normalizeCompanyId(value) {
    return String(value || "").trim();
  }

  function findCompanyById(value) {
    const id = normalizeCompanyId(value);
    if (!id) return null;
    return (window.enterpriseWorkbookOptions?.companies || companies).find((company) =>
      normalizeCompanyId(company?.id || company?.companyId).toLowerCase() === id.toLowerCase()) || null;
  }

  function companyDisplayName(value) {
    const company = findCompanyById(value);
    if (company) return companyLabel(company) || normalizeCompanyId(value);
    return normalizeCompanyId(value);
  }

  function companyOptions() {
    return (window.enterpriseWorkbookOptions?.companies || companies)
      .map((company) => {
        const id = normalizeCompanyId(company?.id || company?.companyId);
        const label = companyLabel(company);
        if (!id || !label) return null;
        return { value: id, label };
      })
      .filter(Boolean);
  }

  function normalizeCompanyRows(rows) {
    return (Array.isArray(rows) ? rows : [])
      .map((row) => {
        const id = String(row?.id || "").trim();
        const companyName = String(row?.companyName || "").trim();
        if (!id || !companyName) return null;
        return {
          id,
          companyId: id,
          companyName,
          companyCode: String(row?.abbrevation || "").trim(),
          countryName: String(row?.countryName || "").trim(),
          parentCompanyName: String(row?.parentCompanyName || "").trim(),
          isGroup: Boolean(row?.isGroup)
        };
      })
      .filter(Boolean);
  }

  async function fetchOrganizations(forceRefresh = false) {
    if (forceRefresh) organizationsPromise = null;
    if (!organizationsPromise) {
      organizationsPromise = (async () => {
        try {
          const response = await fetch(organizationApiUrl);
          const body = await response.json().catch(() => null);
          const data = body && Object.prototype.hasOwnProperty.call(body, "data") ? body.data : [];
          return normalizeCompanyRows(data);
        } catch {
          return [];
        }
      })();
    }
    const rows = await organizationsPromise;
    const normalized = Array.isArray(rows) ? rows.slice() : [];
    if (window.enterpriseWorkbookOptions) {
      window.enterpriseWorkbookOptions.companies = normalized;
    }
    return normalized;
  }

  window.enterpriseUsersApi = {
    list: (forceRefresh = false) => fetchUsers(forceRefresh),
    options: () => userOptions(),
    byId: (id) => findUser(id),
    getId: (value) => userId(value),
    getDisplayName: (value) => userDisplayName(value)
  };

  window.enterpriseWorkbookOptions = {
    users: usersCache,
    owners,
    ownerReferences,
    priorities,
    complexityRiskScale,
    lifecycleStatus,
    approvalStatus,
    goalObjectiveTypes,
    strategicThemes,
    contributionTypes,
    dependencyTypes,
    directionOfPerformance,
    reportingFrequencies,
    thresholdModels,
    reviewCadences,
    businessUnits,
    regions,
    approvalGroups,
    approvalRouteTypes,
    planningCycles,
    planningCycleTypes,
    planningLifecycleStatuses,
    strategyPeriodLifecycleStatuses,
    strategyPeriodScenarioTypes,
    riskIds,
    fiscalPeriods,
    dependencyObjectTypes,
    dependencyCriticalities,
    entityScopes,
    unitOfMeasure,
    goalMetricType,
    objectiveMetricType,
    initiativeMetricType,
    projectMetricType,
    goalAggregation,
    connectionAggregation,
    objectiveTargetAggregation,
    waveValues,
    maturityValues,
    projectOwnerValues,
    projectSponsorValues,
    projectStageValues,
    projectDeliveryValues,
    readinessValues,
    companies,
    companyLabel,
    companyDisplayName,
    findCompanyById,
    companyOptions,
    fillSelect,
    fillDatalist,
    fillUserSelect,
    buildEntitySelectors,
    ensureUsersLoaded: () => fetchUsers(false),
    refreshUsers: () => fetchUsers(true),
    ensureCompaniesLoaded: () => fetchOrganizations(false),
    refreshCompanies: () => fetchOrganizations(true),
    userOptions,
    userId,
    userDisplayName,
    findUser,
    async hydrateLookupsFromServer() {
      const apiBase = window.APP_CONFIG?.API_BASE_URL || "";
      const url = `${apiBase}/api/v1/enterprise-strategy/lookups`;
      const users = await fetchUsers(false);
      const normalizedOwnerReferences = userReferenceList();
      const normalizedOwners = users.map((user) => user.fullName);
      try {
        const response = await fetch(url);
        const body = await response.json().catch(() => null);
        const data = body && Object.prototype.hasOwnProperty.call(body, "data") ? body.data : body;
        if (!data || typeof data !== "object") {
          Object.assign(window.enterpriseWorkbookOptions, {
            users,
            owners: normalizedOwners,
            ownerReferences: normalizedOwnerReferences,
            projectOwnerValues: normalizedOwners,
            projectSponsorValues: normalizedOwners
          });
          return false;
        }
        const pick = (k, fallback) => (Array.isArray(data[k]) ? data[k] : fallback);
        Object.assign(window.enterpriseWorkbookOptions, {
          users,
          owners: normalizedOwners,
          ownerReferences: normalizedOwnerReferences,
          priorities: pick("priorities", priorities),
          complexityRiskScale: pick("complexityRiskScale", complexityRiskScale),
          lifecycleStatus: pick("lifecycleStatus", lifecycleStatus),
          approvalStatus: pick("approvalStatus", approvalStatus),
          goalObjectiveTypes: pick("goalObjectiveTypes", goalObjectiveTypes),
          strategicThemes: pick("strategicThemes", strategicThemes),
          contributionTypes: pick("contributionTypes", contributionTypes),
          dependencyTypes: pick("dependencyTypes", dependencyTypes),
          directionOfPerformance: pick("directionOfPerformance", directionOfPerformance),
          reportingFrequencies: pick("reportingFrequencies", reportingFrequencies),
          thresholdModels: pick("thresholdModels", thresholdModels),
          reviewCadences: pick("reviewCadences", reviewCadences),
          businessUnits: pick("businessUnits", businessUnits),
          regions: pick("regions", regions),
          approvalGroups: pick("approvalGroups", approvalGroups),
          approvalRouteTypes: pick("approvalRouteTypes", approvalRouteTypes),
          planningCycles: pick("planningCycles", planningCycles),
          planningCycleTypes: pick("planningCycleTypes", planningCycleTypes),
          planningLifecycleStatuses: pick("planningLifecycleStatuses", planningLifecycleStatuses),
          strategyPeriodLifecycleStatuses: pick("strategyPeriodLifecycleStatuses", strategyPeriodLifecycleStatuses),
          strategyPeriodScenarioTypes: pick("strategyPeriodScenarioTypes", strategyPeriodScenarioTypes),
          riskIds: pick("riskIds", riskIds),
          fiscalPeriods: pick("fiscalPeriods", fiscalPeriods),
          dependencyObjectTypes: pick("dependencyObjectTypes", dependencyObjectTypes),
          dependencyCriticalities: pick("dependencyCriticalities", dependencyCriticalities),
          entityScopes: pick("entityScopes", entityScopes),
          unitOfMeasure: pick("unitOfMeasure", unitOfMeasure),
          goalMetricType: pick("goalMetricType", goalMetricType),
          objectiveMetricType: pick("objectiveMetricType", objectiveMetricType),
          initiativeMetricType: pick("initiativeMetricType", initiativeMetricType),
          projectMetricType: pick("projectMetricType", projectMetricType),
          goalAggregation: pick("goalAggregation", goalAggregation),
          connectionAggregation: pick("connectionAggregation", connectionAggregation),
          objectiveTargetAggregation: pick("objectiveTargetAggregation", objectiveTargetAggregation),
          waveValues: pick("waveValues", waveValues),
          maturityValues: pick("maturityValues", maturityValues),
          projectOwnerValues: normalizedOwners,
          projectSponsorValues: normalizedOwners,
          projectStageValues: pick("projectStageValues", projectStageValues),
          projectDeliveryValues: pick("projectDeliveryValues", projectDeliveryValues),
          readinessValues: pick("readinessValues", readinessValues),
          companies: []
        });
        const orgCompanies = await fetchOrganizations(true);
        window.enterpriseWorkbookOptions.companies = orgCompanies;
        return true;
      } catch {
        Object.assign(window.enterpriseWorkbookOptions, {
          users,
          owners: normalizedOwners,
          ownerReferences: normalizedOwnerReferences,
          projectOwnerValues: normalizedOwners,
          projectSponsorValues: normalizedOwners
        });
        window.enterpriseWorkbookOptions.companies = await fetchOrganizations(true);
        return false;
      }
    }
  };

  window.enterpriseWorkbookOptions.hydrateLookupsFromServer().catch(() => {});
})(window);
