import { site } from "@/lib/site";

export function Footer() {
  return (
    <footer className="site-footer">
      <span>© {new Date().getFullYear()} {site.name}</span>
      <span>{site.location}</span>
    </footer>
  );
}
