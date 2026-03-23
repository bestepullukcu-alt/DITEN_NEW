const { loadScript } = require("./load-script");

describe("strategy-apis", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    delete window.strategyGoalsApi;
    delete window.strategyObjectivesApi;
    delete window.strategyConnectionsApi;
    delete window.initiativeStrategyApi;
    delete window.projectStrategyApi;
    window.APP_CONFIG = { API_BASE_URL: "" };
  });

  it("caches GET list calls", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: { items: [{ id: "g1" }] } }),
    });
    global.fetch = fetchMock;
    loadScript("wwwroot/assets/js/pages/enterprise-strategy/strategy-apis.js");

    const a = await window.strategyGoalsApi.list();
    const b = await window.strategyGoalsApi.list();

    expect(a.items.length).toBe(1);
    expect(b.items.length).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("invalidates cache on mutation", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: { items: [{ id: "g1" }] } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: { id: "g2" } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: { items: [{ id: "g1" }, { id: "g2" }] } }) });
    global.fetch = fetchMock;
    loadScript("wwwroot/assets/js/pages/enterprise-strategy/strategy-apis.js");

    await window.strategyGoalsApi.list();
    await window.strategyGoalsApi.create({ id: "g2", name: "new" });
    const refreshed = await window.strategyGoalsApi.list();

    expect(refreshed.items.length).toBe(2);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
