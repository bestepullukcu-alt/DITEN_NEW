(function (window) {
  "use strict";

  const owners = [
    "Chief Executive Officer",
    "Chief Financial Officer",
    "Chief Commercial Officer",
    "Chief Operating Officer",
    "Chief Innovation Officer",
    "Chief Strategy Officer",
    "Chief Risk Officer",
    "Chief Transformation Officer",
    "Chief Sustainability Officer",
    "Chief Human Resources Officer",
    "Chief Customer Officer"
  ];

  const priorities = ["Critical", "High", "Medium", "Low"];
  const complexityRiskScale = ["Very High", "High", "Medium", "Low", "Critical", "Moderate"];
  const lifecycleStatus = ["Proposed", "Planned", "Approved", "In Progress", "Completed", "Cancelled"];
  const goalObjectiveTypes = [
    "Growth", "Financial", "Market", "Operations", "Innovation", "Capability",
    "Risk", "Transformation", "ESG", "People", "Customer", "Portfolio"
  ];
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
  const projectOwnerValues = ["Program Manager"];
  const projectSponsorValues = ["Executive Sponsor"];
  const projectStageValues = ["Build"];
  const projectDeliveryValues = ["Implementation"];
  const readinessValues = ["Planned"];
  const companies = [
    { companyId: "cmp-001", companyCode: "ALPHA", companyName: "Alpha Holdings", status: "Active", region: "Global", businessUnit: "Corporate" },
    { companyId: "cmp-002", companyCode: "BETA", companyName: "Beta Manufacturing", status: "Active", region: "EMEA", businessUnit: "Operations" },
    { companyId: "cmp-003", companyCode: "GAMMA", companyName: "Gamma Digital", status: "Active", region: "APAC", businessUnit: "Technology" },
    { companyId: "cmp-004", companyCode: "DELTA", companyName: "Delta Services", status: "Active", region: "North America", businessUnit: "Shared Services" },
    { companyId: "cmp-005", companyCode: "EPS", companyName: "Epsilon Markets", status: "Active", region: "South America", businessUnit: "Commercial" }
  ];

  function uniq(values) {
    return [...new Set((values || []).filter(Boolean).map((x) => String(x).trim()))];
  }

  function fillSelect(selectEl, values, options) {
    if (!selectEl) return;
    const opts = options || {};
    const placeholder = opts.placeholder ?? "";
    const keepCurrent = opts.keepCurrent !== false;
    const current = keepCurrent ? String(selectEl.value || "") : "";
    const list = uniq(values);
    const rows = [];
    if (placeholder !== null) rows.push(`<option value="">${placeholder}</option>`);
    list.forEach((value) => rows.push(`<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`));
    selectEl.innerHTML = rows.join("");
    if (current && list.includes(current)) selectEl.value = current;
    else if (opts.defaultValue && list.includes(opts.defaultValue)) selectEl.value = opts.defaultValue;
  }

  function fillDatalist(listEl, values) {
    if (!listEl) return;
    listEl.innerHTML = uniq(values).map((value) => `<option value="${escapeHtml(value)}"></option>`).join("");
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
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
    const code = String(company.companyCode || "").trim();
    const name = String(company.companyName || "").trim();
    if (code && name) return `${code} — ${name}`;
    return code || name;
  }

  window.enterpriseWorkbookOptions = {
    owners,
    priorities,
    complexityRiskScale,
    lifecycleStatus,
    goalObjectiveTypes,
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
    fillSelect,
    fillDatalist,
    buildEntitySelectors,
    async hydrateLookupsFromServer() {
      const apiBase = window.APP_CONFIG?.API_BASE_URL || "";
      const url = `${apiBase}/api/v1/enterprise-strategy/lookups`;
      try {
        const response = await fetch(url);
        const body = await response.json().catch(() => null);
        const data = body && Object.prototype.hasOwnProperty.call(body, "data") ? body.data : body;
        if (!data || typeof data !== "object") return false;
        const pick = (k, fallback) => (Array.isArray(data[k]) ? data[k] : fallback);
        Object.assign(window.enterpriseWorkbookOptions, {
          owners: pick("owners", owners),
          priorities: pick("priorities", priorities),
          complexityRiskScale: pick("complexityRiskScale", complexityRiskScale),
          lifecycleStatus: pick("lifecycleStatus", lifecycleStatus),
          goalObjectiveTypes: pick("goalObjectiveTypes", goalObjectiveTypes),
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
          projectOwnerValues: pick("projectOwnerValues", projectOwnerValues),
          projectSponsorValues: pick("projectSponsorValues", projectSponsorValues),
          projectStageValues: pick("projectStageValues", projectStageValues),
          projectDeliveryValues: pick("projectDeliveryValues", projectDeliveryValues),
          readinessValues: pick("readinessValues", readinessValues),
          companies: Array.isArray(data.companies) && data.companies.length ? data.companies : companies
        });
        return true;
      } catch {
        return false;
      }
    }
  };

  window.enterpriseWorkbookOptions.hydrateLookupsFromServer().catch(() => {});
})(window);
