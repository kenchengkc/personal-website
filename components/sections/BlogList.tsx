import { join } from "node:path";
import sharp from "sharp";
import { PublicationPicture } from "@/components/PublicationPicture";
import { mediaUrl } from "@/lib/media";
import Image from "next/image";
import { ArrowUpRight } from "@/components/icons/Icons";
import { publications } from "@/data/portfolio";

async function Figure({ figure }: { figure: typeof publications[number]["figure"] }) {
  const thumbnail = await sharp(join(process.cwd(), "public", figure.src)).resize(96).webp({ quality: 38 }).toBuffer();
  return <PublicationPicture preview={`data:image/webp;base64,${thumbnail.toString("base64")}`}>
    <Image src={mediaUrl(figure.src)} alt={figure.alt} width={figure.width} height={figure.height}
      style={{ aspectRatio: `${figure.width} / ${figure.height}` }} unoptimized />
  </PublicationPicture>;
}

export function BlogList() {
  return (
    <section
      className="narrative-section writing-section"
      id="writing"
      data-scroll-section
      data-scroll-label="PAPERS"
    >
      <div className="reading-column">
        <h2 className="section-kicker">Publications</h2>

        <div className="publication-list">
          {publications.map((publication) => (
            <article
              className="publication-row"
              key={publication.href}
            >
              <a
                className="publication-figure"
                href={publication.figure.src}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open original ${publication.figure.label} figure`}
              >
                <Figure figure={publication.figure} />
                <span>{publication.figure.caption}<ArrowUpRight /></span>
              </a>
              <div className="publication-copy">
                <div className="publication-meta">
                  <span>{publication.venue}, {publication.date}</span>
                  {publication.authorship && <span>{publication.authorship}</span>}
                  <span className="citation-tag">
                    {publication.citations} citation{publication.citations === 1 ? "" : "s"}
                  </span>
                </div>
                <h3>
                  <a href={publication.href} target="_blank" rel="noopener noreferrer">
                    <span>{publication.title}</span><ArrowUpRight className="publication-arrow" />
                  </a>
                </h3>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
