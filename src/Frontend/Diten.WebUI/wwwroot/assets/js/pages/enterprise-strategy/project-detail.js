(function (window, document) {
  "use strict";
  const id = window.projectDetailId;
  const workbook = window.enterpriseWorkbookOptions || {};
  if (!id) return;

  async function load() {
    try {
      const [detail, traceability, lineage] = await Promise.all([
        window.projectStrategyApi.get(id),
        window.projectStrategyApi.traceability(id),
        window.projectStrategyApi.upstreamLineage(id),
      ]);
      const project = detail?.project || {};
      const link = detail?.strategyLink || {};
      document.getElementById("project-detail-traceability").innerHTML =
        `<div><strong>${project.projectName || id}</strong> <span class="badge bg-label-dark ms-1">PPM</span></div>` +
        `<div class="small text-muted">${traceability || "-"}</div>` +
        `<div class="small text-muted mt-2">${lineage || "-"}</div>`;
      document.getElementById("project-detail-delivery").innerHTML = `<div>PM: ${workbook.userDisplayName?.(project.ownerPm) || project.ownerPm || "-"}</div><div>Sponsor: ${project.sponsor || "-"}</div><div>Status: ${project.status || "-"}</div><div>Phase: ${project.phase || "-"}</div>`;
      document.getElementById("project-detail-success").innerHTML = `<div>Success metric: ${project.successMetric || "-"}</div><div>Readiness: ${project.readinessStatus || "-"}</div><div>Risk: ${project.riskRating || "-"}</div>`;
      document.getElementById("project-detail-dependencies").innerHTML = `<div>Parent initiative: ${link.parentInitiativeId || "-"}</div><div>Parent objective: ${link.parentObjectiveId || "-"}</div><div>Parent goal: ${link.parentGoalId || "-"}</div>`;
      document.getElementById("project-detail-evidence").innerHTML = `<div>Decision: ${link.decisionReference || "-"}</div><div>Evidence: ${link.evidenceReference || "-"}</div>`;
      document.getElementById("project-detail-audit").innerHTML = `<div>Sync: ${link.syncedAt || "-"}</div><div>Freshness: ${link.syncFreshness || "-"}</div>${(link.warnings || []).map((w) => `<div class="text-warning small">${w}</div>`).join("")}`;
    } catch (err) {
      document.getElementById("project-detail-traceability").innerHTML = `<div class="alert alert-warning">Degraded mode: ${err?.payload?.error?.code || "Unable to load project"}</div>`;
    }
  }

  load().catch(() => {});
})(window, document);
