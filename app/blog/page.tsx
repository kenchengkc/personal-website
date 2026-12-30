import "./blog.css";
import Link from "next/link";
import { Nav } from "@/components/sections/Nav";
import { Footer } from "@/components/sections/Footer";
import { SectionHead } from "@/components/sections/SectionHead";
import { Arrow } from "@/components/icons/Icons";
import { studyLinks } from "@/data/portfolio";
import { formatPostDate, getAllPosts } from "@/lib/blog";

export const metadata = {
  title: "Writing - Ken Cheng",
};

const studies = [
  { project: "MLflow", title: "When does the faster query lose?", href: studyLinks.mlflow.href },
  { project: "Aster", title: "When does the GPU pay off?", href: studyLinks.aster.href },
  { project: "Quantiv", title: "How far will a stock move?", href: studyLinks.quantiv.href },
];

export default function BlogPage() {
  const posts = getAllPosts();

  return (
    <>
      <Nav />
      <main className="v2-main">
        <section className="v2-section" style={{ marginTop: 0 }}>
          <SectionHead
            eyebrow="Writing"
            title={posts.length ? "Notes and write-ups" : "Interactive studies"}
            sub={
              posts.length
                ? "Long-form engineering posts on ML systems, quant ideas, and infra lessons."
                : "No posts yet. These studies show how I test my own projects."
            }
          />

          {posts.length === 0 ? (
            <div className="v2-blog">
              {studies.map((study) => (
                <Link key={study.href} href={study.href} className="v2-blog-row">
                  <div>
                    <span className="v2-blog-tag">{study.project}</span>
                    <h3 className="v2-blog-title">{study.title}</h3>
                  </div>
                  <Arrow size={16} />
                </Link>
              ))}
            </div>
          ) : (
            <div className="v2-blog">
              {posts.map((post) => (
                <Link
                  key={post.slug}
                  href={`/blog/${post.slug}`}
                  className="v2-blog-row"
                >
                  <div>
                    <div className="v2-blog-meta">
                      <span className="v2-blog-tag">
                        {post.tags?.[0] ?? "Notes"}
                      </span>
                      <span className="v2-mono">
                        {formatPostDate(post.date)}
                      </span>
                    </div>
                    <h3 className="v2-blog-title">{post.title}</h3>
                    {post.summary && (
                      <p
                        style={{
                          marginTop: 8,
                          fontSize: 13.5,
                          color: "var(--color-text-dim)",
                          lineHeight: 1.55,
                        }}
                      >
                        {post.summary}
                      </p>
                    )}
                  </div>
                  <Arrow size={16} />
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
      <Footer />
    </>
  );
}
