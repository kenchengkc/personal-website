import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

export async function loadProfilePhoto(path: string) {
  try {
    const bytes = await readFile(path);
    // Zen can paint a truncated JPEG white over KC even when its header is valid.
    await sharp(bytes, { failOn: "warning" }).raw().toBuffer();
    return true;
  } catch (error) {
    console.warn("Using KC because the profile photo could not be loaded.", error);
    return null;
  }
}

// Let Next serve the verified original from a content-hashed URL. Inlining
// the JPEG put it ahead of the heading and repeated it in the React payload.
const portrait = loadProfilePhoto(join(process.cwd(), "public/images/profile-photo.jpg"));

export async function ProfileAvatar() {
  const photo = await portrait ? (await import("@/public/images/profile-photo.jpg")).default.src : null;
  return (
    <span className="profile-avatar" aria-hidden="true">
      {photo && <link rel="preload" as="image" href={photo} fetchPriority="high" />}
      KC
      {photo && <span style={{ backgroundImage: `url(${photo})` }} />}
    </span>
  );
}
