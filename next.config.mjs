import createMDX from "@next/mdx";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";

const withMDX = createMDX({
  extension: /\.mdx?$/,
});

// Keep original media links valid. Only the version emitted by this build
// gets the long browser cache lifetime, including for video range requests.
const media = ["media", "images/awards"];
const files = media.flatMap(dir => readdirSync(`public/${dir}`, { recursive: true, withFileTypes: true })
  .filter(file => file.isFile()).map(file => `${file.parentPath}/${file.name}`));
const digest = createHash("sha256");
for (const file of [...files, "public/images/skills.svg"].sort()) {
  digest.update(file).update(readFileSync(file));
}
const mediaVersion = digest.digest("hex").slice(0, 12);

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: { NEXT_PUBLIC_MEDIA_VERSION: mediaVersion },
  pageExtensions: ["ts", "tsx", "md", "mdx"],
  reactStrictMode: true,
  // Deliver styles with the first document so a fresh tab needs no CSS round trip.
  // Keep study-only rules out of the home page's inline CSS.
  experimental: { inlineCss: true, cssChunking: false },
  webpack(config, { dev, config: resolvedConfig }) {
    if (!dev && config.cache && typeof config.cache === "object") {
      // Font CSS embeds the deployment ID. Include it in webpack's cache key so
      // restored CSS and the new document's font preloads use identical URLs.
      const deploymentId = resolvedConfig.deploymentId ?? "";
      config.cache.version = `${config.cache.version ?? ""}|deployment:${deploymentId}`;
    }
    return config;
  },
  async headers() {
    // Only versioned directories are immutable; change their version when the
    // generated artwork changes. Mutable public assets keep normal revalidation.
    const headers = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];
    const artwork = ["/images/brain/v:version(2|3|4|5|6)/:path*", "/images/icons/v1/:path*"];
    const versioned = [...media.map(dir => `/${dir}/:path*`), "/images/skills.svg"];
    return [
      ...artwork.map(source => ({ source, headers })),
      ...versioned.map(source => ({
        source, headers, has: [{ type: "query", key: "v", value: mediaVersion }],
      })),
    ];
  },
};

export default withMDX(nextConfig);
