const { loadScript } = require("./load-script");

function setupDom() {
  document.body.innerHTML = `
    <table id="initiatives-table"><tbody></tbody></table>
    <div id="initiative-link-warning"></div>
    <input id="initiative-link-objective" />
    <input id="initiative-link-goal" />
    <input id="initiative-link-weight" />
    <textarea id="initiative-link-notes"></textarea>
    <button id="initiative-apply-filters"></button>
    <button id="initiative-sync"></button>
    <button id="initiative-link-save"></button>
    <button id="initiative-link-unlink"></button>
  `;
}

describe("initiatives page", () => {
  beforeEach(() => {
    setupDom();
    window.enterpriseStrategyUi = { getErrorMessage: (e, f) => f || String(e) };
    window.enterpriseStrategyPermissions = { can: () => true };
    window.initiativeStrategyApi = {
      list: vi.fn().mockResolvedValue({
        items: [
          {
            initiativeId: "init-001",
            initiativeName: "Initiative 1",
            sourceSystem: "PPM",
            strategyLinkStatus: "Linked",
            syncFreshness: "Fresh",
            warnings: [],
          },
        ],
      }),
      sync: vi.fn().mockResolvedValue({}),
      upsertLink: vi.fn().mockResolvedValue({}),
      unlink: vi.fn().mockResolvedValue({}),
    };
  });

  it("renders deep link row to detail page", async () => {
    loadScript("wwwroot/assets/js/pages/enterprise-strategy/initiatives.js");
    await new Promise((resolve) => setTimeout(resolve, 0));
    const link = document.querySelector("#initiatives-table tbody a");
    expect(link).toBeTruthy();
    expect(link.getAttribute("href")).toContain("/management-governance/enterprise-strategy-business-performance/initiatives/init-001");
  });

  it("shows degraded mode warning when list fails", async () => {
    window.initiativeStrategyApi.list = vi.fn().mockRejectedValue(new Error("down"));
    loadScript("wwwroot/assets/js/pages/enterprise-strategy/initiatives.js");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(document.getElementById("initiative-link-warning").textContent).toContain("Degraded mode");
  });

  it("disables actions when permission is missing", async () => {
    window.enterpriseStrategyPermissions = { can: () => false };
    loadScript("wwwroot/assets/js/pages/enterprise-strategy/initiatives.js");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(document.getElementById("initiative-sync").hasAttribute("disabled")).toBe(true);
    expect(document.getElementById("initiative-link-save").hasAttribute("disabled")).toBe(true);
  });
});
