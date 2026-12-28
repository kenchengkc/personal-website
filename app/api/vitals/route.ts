const fields = ["TTFB", "FCP", "LCP", "INP", "CLS", "hero-ready", "wall-ready"];

export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length"));
  // Next may construct request.url using an internal server hostname.
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  if (!host || (origin !== `https://${host}` && origin !== `http://${host}`)) return new Response(null, { status: 403 });
  if (!(length > 0 && length <= 512) || request.headers.get("content-type") !== "application/json") {
    return new Response(null, { status: 400 });
  }
  const data = await request.json().catch(() => null);
  if (!["phone", "tablet", "desktop"].includes(data?.device) || typeof data.TTFB !== "number" || data.TTFB < 0 || data.TTFB > 300_000) {
    return new Response(null, { status: 400 });
  }
  const metrics: Record<string, number> = {};
  for (const key of fields) {
    const value = data[key];
    if (typeof value === "number" && value >= 0 && value <= 300_000) metrics[key] = value;
  }
  console.info("homepage-vitals", { device: data.device, ...metrics });
  return new Response(null, { status: 204 });
}
