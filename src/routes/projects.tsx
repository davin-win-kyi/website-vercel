import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import boulderingThumb from "@/assets/project-thumbs/bouldering-grades.jpg";
import { StructuredData } from "@/components/StructuredData";
import { type PageInfo, pageHead, pageUrl, projectWork } from "@/lib/seo";
import { FULL_NAME } from "@/lib/site";

// The page's title and description, for search results and link previews.
const PAGE: PageInfo = {
  title: `Projects — ${FULL_NAME}`,
  description: `Projects by ${FULL_NAME}, including a deep learning model that predicts a bouldering problem's grade from an image of it.`,
};

export const Route = createFileRoute("/projects")({
  head: () => pageHead(PAGE),
  component: Projects,
});

type Link = { label: string; href: string };

type Project = {
  title: string;
  // A 2:1 picture from the project, sized to fill the card, and what it shows, for people who
  // can't see it (and for search engines).
  thumb: string;
  thumbAlt: string;
  // What it's about, shown above the title.
  topics: string;
  authors: { name: string; emphasis?: boolean }[];
  blurb: string;
  // The card's picture opens the first link too.
  links: Link[];
};

const projects: Project[] = [
  {
    title: "Predicting Bouldering Problem Difficulty from Images",
    thumb: boulderingThumb,
    thumbAlt:
      "The poster's Grad-CAM figure: heatmaps over two MoonBoard problems, one graded correctly as V5 and one graded V6 that is actually a V4, with the model's attention on the route's holds in both",
    topics: "Deep learning · Ordinal regression",
    authors: [
      { name: "Ann Baturytski" },
      { name: "Adil Nadeem" },
      { name: "Davin Win Kyi", emphasis: true },
    ],
    blurb:
      "A deep learning model that predicts a MoonBoard boulder problem's grade (V0–V10+) from an image, comparing a standard classifier with two ordinal regression heads on a ResNet-50 backbone. The CORAL head did best, missing by about 1.4 grades on average.",
    links: [
      {
        label: "Poster",
        href: "/posters/Predicting-Bouldering-Problem-Difficulty-Poster.pdf",
      },
    ],
  },
];

// Each project's anchor on the page (from its title), which also names it in structured data.
const projectId = (p: Project) =>
  p.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

// Structured data: every project above (see projectWork), so a project added to the list is
// described to search engines too, and the page as the collection of them.
const WORKS = projects.map((p) => projectWork(p, `${pageUrl("/projects")}#${projectId(p)}`));
const COLLECTION = { hasPart: WORKS.map((work) => ({ "@id": work["@id"] })) };

function Projects() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 md:py-20">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
        Projects
      </h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground">
        Work outside of my research papers.
      </p>

      <div className="mt-12 grid gap-10 md:grid-cols-2">
        {projects.map((p) => (
          <article key={p.title} id={projectId(p)} className="flex flex-col">
            <a
              href={p.links[0].href}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative block aspect-2/1 w-full overflow-hidden rounded-xl border border-border bg-white shadow-soft"
            >
              <img
                src={p.thumb}
                alt={p.thumbAlt}
                decoding="async"
                width={1100}
                height={550}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              />
              {/* Shown on hover and keyboard focus, and always on touch screens. */}
              <span className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:opacity-100">
                <ExternalLink className="h-4 w-4" aria-hidden />
              </span>
              <span className="sr-only">
                {" "}
                (opens the {p.links[0].label.toLowerCase()} for {p.title})
              </span>
            </a>

            <p className="mt-6 text-sm font-medium text-muted-foreground">{p.topics}</p>
            <div className="mt-3 border-t border-border" />

            <h2 className="mt-5 text-2xl font-bold leading-snug tracking-tight text-foreground">
              {p.title}
            </h2>

            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              {p.authors.map((a, i) => (
                <span key={a.name}>
                  <span className={a.emphasis ? "font-semibold text-foreground" : ""}>
                    {a.name}
                  </span>
                  {i < p.authors.length - 1 ? ", " : ""}
                </span>
              ))}
            </p>

            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{p.blurb}</p>

            <div className="mt-5 flex flex-wrap gap-5">
              {p.links.map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-bold uppercase tracking-wide text-foreground underline-offset-4 transition-colors hover:text-muted-foreground hover:underline"
                >
                  {l.label}
                  <span className="sr-only"> for {p.title}</span>
                </a>
              ))}
            </div>
          </article>
        ))}
      </div>
      <StructuredData type="CollectionPage" page={PAGE} properties={COLLECTION} items={WORKS} />
    </div>
  );
}
