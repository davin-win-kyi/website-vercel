import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Expand, X } from "lucide-react";
import { StructuredData } from "@/components/StructuredData";
import { paperId, type Publication, publications } from "@/lib/publications";
import { type PageInfo, pageHead, pageUrl, scholarlyArticle } from "@/lib/seo";
import { FULL_NAME } from "@/lib/site";

// The page's title and description, for search results and link previews.
const PAGE: PageInfo = {
  title: `Research Publications — ${FULL_NAME}`,
  description: `Research publications by ${FULL_NAME} in augmented reality, accessibility, and machine learning, including PreviewAR, TranslateAR, SonoCraftAR, and TaskAudit.`,
};

export const Route = createFileRoute("/publications")({
  head: () => pageHead(PAGE),
  component: Publications,
});

// Structured data: every paper in the list (src/lib/publications.ts; see scholarlyArticle), so a
// paper added to it is described to search engines too, and the page as the collection of them.
const PAPERS = publications.map((p) =>
  scholarlyArticle(p, `${pageUrl("/publications")}#${paperId(p)}`),
);
const COLLECTION = { hasPart: PAPERS.map((paper) => ({ "@id": paper["@id"] })) };

// Starts downloading a full figure so it's ready by the time the viewer opens.
function preload(src: string) {
  new Image().src = src;
}

function Publications() {
  const [viewing, setViewing] = useState<Publication | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Open and close the figure viewer, and keep the page behind it from scrolling.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (viewing && !dialog.open) dialog.showModal();
    if (!viewing && dialog.open) dialog.close();
    document.documentElement.style.overflow = viewing ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [viewing]);

  return (
    <div className="mx-auto max-w-6xl px-5 py-16 md:py-20">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
        Publications
      </h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground">
        Research spanning augmented reality, accessibility, and machine learning.
      </p>

      <div className="mt-12 grid gap-10 md:grid-cols-2">
        {publications.map((p, i) => (
          <article key={p.title} id={paperId(p)} className="flex flex-col">
            {p.image && p.thumb ? (
              <button
                type="button"
                onClick={() => setViewing(p)}
                onPointerEnter={() => p.image && preload(p.image)}
                onFocus={() => p.image && preload(p.image)}
                className="group relative block aspect-4/3 w-full cursor-zoom-in overflow-hidden rounded-xl border border-border bg-white shadow-soft"
              >
                {/* The first two rows can be on screen when the page opens, so they aren't
                    lazy-loaded. The whole picture shows: one of another shape gets white space
                    around it, which blends in, since the figures are on white. The width and
                    height only give its shape. */}
                <img
                  src={p.thumb}
                  alt={p.thumbAlt ?? ""}
                  loading={i < 4 ? "eager" : "lazy"}
                  decoding="async"
                  width={p.imageSize?.[0]}
                  height={p.imageSize?.[1]}
                  className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                />
                {/* Shown on hover and keyboard focus, and always on touch screens. */}
                <span className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:opacity-100">
                  <Expand className="h-4 w-4" aria-hidden />
                </span>
                <span className="sr-only">View the full figure</span>
              </button>
            ) : (
              <div className="flex aspect-4/3 items-center justify-center rounded-xl border border-border bg-secondary/40 p-4 shadow-soft">
                <span
                  aria-hidden="true"
                  className="max-w-sm px-6 text-center text-2xl font-semibold tracking-tight text-muted-foreground"
                >
                  {p.imageLabel ?? p.title}
                </span>
              </div>
            )}

            <p className="mt-6 text-sm font-medium text-muted-foreground">
              {p.venue}
            </p>
            <div className="mt-3 border-t border-border" />

            <h2 className="mt-5 text-2xl font-bold leading-snug tracking-tight text-foreground">
              {p.title}
            </h2>

            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              {p.authors.map((a, i) => (
                <span key={a.name}>
                  <span
                    className={a.emphasis ? "font-semibold text-foreground" : ""}
                  >
                    {a.name}
                    {a.coFirst ? "*" : ""}
                  </span>
                  {i < p.authors.length - 1 ? ", " : ""}
                </span>
              ))}
            </p>

            {p.note && (
              <p className="mt-2 text-xs italic text-muted-foreground">
                {p.note}
              </p>
            )}

            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              {p.blurb}
            </p>

            {p.links.length > 0 && (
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
            )}
          </article>
        ))}
      </div>

      <dialog
        ref={dialogRef}
        aria-label="Figure viewer"
        onClose={() => setViewing(null)}
        className="m-0 h-dvh max-h-none w-dvw max-w-none bg-transparent p-0 text-white backdrop:bg-black/90"
      >
        {viewing && (
          <div
            className="relative flex h-full w-full flex-col items-center justify-center gap-4 px-3 py-16 sm:px-10"
            onClick={(e) => {
              if (e.target === e.currentTarget) dialogRef.current?.close();
            }}
          >
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close figure viewer"
              className="absolute right-4 top-4 inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/50 ring-1 ring-white/25 transition-colors hover:bg-black/70"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
            {/* Figures are made for white paper, so they sit on white here too. */}
            <img
              src={viewing.image}
              alt={`Figure from ${viewing.title}`}
              width={viewing.imageSize?.[0]}
              height={viewing.imageSize?.[1]}
              className="h-auto max-h-[calc(100dvh-11rem)] w-auto max-w-full rounded-lg bg-white object-contain p-2 sm:p-4"
            />
            <p className="max-w-3xl px-4 text-center text-sm text-white/80">{viewing.title}</p>
          </div>
        )}
      </dialog>
      <StructuredData type="CollectionPage" page={PAGE} properties={COLLECTION} items={PAPERS} />
    </div>
  );
}
