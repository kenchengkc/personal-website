import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

export async function loadProfilePhoto(path: string) {
  try {
    const bytes = await readFile(path);
    // Zen can paint a truncated JPEG white over KC even when its header is valid.
    await sharp(bytes, { failOn: "warning" }).raw().toBuffer();
    return `data:image/jpeg;base64,${bytes.toString("base64")}`;
  } catch (error) {
    console.warn("Using KC because the profile photo could not be loaded.", error);
    return null;
  }
}

const portrait = loadProfilePhoto(join(process.cwd(), "public/images/profile-photo.jpg"));

export async function ProfileAvatar() {
  const photo = await portrait;
  return (
    <span className="profile-avatar" aria-hidden="true">
      KC
      {photo && <span style={{ backgroundImage: `url(${photo})` }} />}
    </span>
  );
}
