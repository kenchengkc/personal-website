import { preload } from "react-dom";

const portrait = "/images/profile-photo.jpg";

export function ProfileAvatar() {
  preload(portrait, { as: "image", fetchPriority: "high" });
  return (
    <span className="profile-avatar" aria-hidden="true">
      KC
      <span style={{ backgroundImage: `url(${portrait})` }} />
    </span>
  );
}
