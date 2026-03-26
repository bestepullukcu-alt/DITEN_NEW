(function (window, document) {
  "use strict";
  const id = window.initiativeDetailId;
  const workbook = window.enterpriseWorkbookOptions || {};
  if (!id) return;

  async function load() {
    try {
      const [detail, projects, traceability] = await Promise.all([
        window.initiativeStrategyApi.get(id),
        window.initiativeStrategyApi.projects(id),
        window.initiativeStrategyApi.traceability(id),
      ]);
      const init = detail?.initiative || {};
      const link = detail?.strategyLink || {};
      document.getElementById("initiative-detail-strategy").innerHTML =
        `<div><strong>${init.initiativeName || id}</strong> <span class="badge bg-label-dark ms-1">PPM</span></div>` +
        `<div class="small text-muted">${init.description || ""}</div>` +
        `<div class="mt-2">Objective: ${link.parentObjectiveId || "-"} | Goal: ${link.parentGoalId || "-"}</div>`;
      document.getElementById("initiative-detail-execution").innerHTML = `<div>Owner: ${workbook.userDisplayName?.(init.owner) || init.owner || "-"}</div><div>Status: ${init.status || "-"}</div><div>Wave/Phase: ${init.waveOrPhase || "-"}</div>`;
      document.getElementById("initiative-detail-kpi").innerHTML = `<div>Primary KPI: ${init.primaryKpi || "-"}</div><div>Maturity: ${init.maturity || "-"}</div>`;
      document.getElementById("initiative-detail-projects").innerHTML = (projects || []).map((p) => `<div><a href="/management-governance/enterprise-strategy-business-performance/projects/${encodeURIComponent(p.projectId)}">${p.projectId}</a> (${p.strategyLinkStatus || "Unlinked"})</div>`).join("") || "No linked projects";
      document.getElementById("initiative-detail-dependencies").innerHTML = traceability || "No traceability data.";
      document.getElementById("initiative-detail-evidence").innerHTML = `<div>Decision: ${link.decisionReference || "-"}</div><div>Evidence: ${link.evidenceReference || "-"}</div>`;
      document.getElementById("initiative-detail-audit").innerHTML = `<div>Sync: ${link.syncedAt || "-"}</div><div>Freshness: ${link.syncFreshness || "-"}</div>${(link.warnings || []).map((w) => `<div class="text-warning small">${w}</div>`).join("")}`;
    } catch (err) {
      document.getElementById("initiative-detail-strategy").innerHTML = `<div class="alert alert-warning">Degraded mode: ${err?.payload?.error?.code || "Unable to load initiative"}</div>`;
    }
  }

  load().catch(() => {});
})(window, document);
