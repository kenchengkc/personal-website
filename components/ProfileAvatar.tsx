import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

export async function loadProfilePhoto(path: string) {
  try {
    const bytes = await readFile(path);
    // Zen can paint a truncated JPEG white over KC even when its header is valid.
    // Decode at build time and keep just a 2x mobile preview in the HTML.
    const preview = await sharp(bytes, { failOn: "warning" })
      .resize(76)
      .webp({ quality: 75, effort: 6 })
      .toBuffer();
    return `data:image/webp;base64,${preview.toString("base64")}`;
  } catch (error) {
    console.warn("Using KC because the profile photo could not be loaded.", error);
    return null;
  }
}

const portrait = loadProfilePhoto(join(process.cwd(), "public/images/profile-photo.jpg"));

export async function ProfileAvatar() {
  const preview = await portrait;
  const photo = preview ? (await import("@/public/images/profile-photo.jpg")).default.src : null;
  return (
    <span className="profile-avatar" aria-hidden="true">
      {photo && <link rel="preload" as="image" href={photo} fetchPriority="high" />}
      KC
      {/* The cached original paints over the preview as soon as it decodes. */}
      {photo && <span style={{ backgroundImage: `url(${photo}), url(${preview})` }} />}
    </span>
  );
}
