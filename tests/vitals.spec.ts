import { expect, test } from "@playwright/test";

test("timing endpoint accepts small same-origin reports only", async ({ request, baseURL }) => {
  const headers = { origin: new URL(baseURL!).origin };
  const data = { device: "tablet", TTFB: 100, FCP: 240, "hero-ready": 350, "wall-ready": 340 };
  expect((await request.post("/api/vitals", { headers, data })).status()).toBe(204);
  expect((await request.post("/api/vitals", { headers: { origin: "https://example.org" }, data })).status()).toBe(403);
  for (const invalid of [null, { device: "tablet", TTFB: "invalid" }, { ...data, extra: "x".repeat(513) }]) {
    expect((await request.post("/api/vitals", { headers, data: invalid })).status()).toBe(400);
  }
});
