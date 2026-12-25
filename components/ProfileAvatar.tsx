import { readFileSync } from "node:fs";
import { join } from "node:path";

// Ship the small portrait in the initial HTML so a separate image response
// can't cover the initials with a blank placeholder.
const portrait = readFileSync(join(process.cwd(), "public/images/profile-photo.jpg"), "base64");

export function ProfileAvatar() {
  return (
    <span className="profile-avatar" aria-hidden="true">
      KC
      <span style={{ backgroundImage: `url(data:image/jpeg;base64,${portrait})` }} />
    </span>
  );
}
