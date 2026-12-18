import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  FileText,
  GraduationCap,
  Github,
  Linkedin,
} from "lucide-react";
// The portrait's file is built to its permanent address, /images/davin-win-kyi.jpg (vite.config.ts).
import profilePhoto from "@/assets/davin-win-kyi.jpg";
import { StructuredData } from "@/components/StructuredData";
import { CV_URL, PROFILES, RESUME_URL } from "@/lib/links";
import { type PageInfo, pageHead } from "@/lib/seo";
import { FULL_NAME, HOME_PORTRAIT_ALT } from "@/lib/site";
import { useTypewriter } from "@/hooks/useTypewriter";

// The page's title and description, for search results and link previews, and its main image,
// the portrait.
const PAGE: PageInfo = {
  title: `${FULL_NAME} — CS Researcher at the University of Washington`,
  description: `${FULL_NAME} is a graduate Computer Science student at the University of Washington working on AR, accessibility, and machine learning.`,
  image: { src: profilePhoto, alt: HOME_PORTRAIT_ALT },
};

// In structured data this is the profile page of Davin Win Kyi, named for them.
const PROFILE = { name: FULL_NAME };

export const Route = createFileRoute("/")({
  head: () => pageHead(PAGE),
  component: Index,
});

// The full name sits right beside the portrait, which helps Google connect the photo to it.
const GREETING = "Hi there! I'm Davin Win Kyi";

function Index() {
  const { displayed, done } = useTypewriter(GREETING, 80);

  return (
    <section className="flex min-h-[calc(100vh-57px)] items-center md:min-h-screen">
      {/* From lg the photo and the text sit side by side, centred as a pair. The text column is
          capped at about the greeting's width (27rem), so no empty space at its end pulls the
          pair off-centre. (If the greeting gets bigger, this cap needs to grow with it.) */}
      <div className="mx-auto grid w-full max-w-5xl items-center gap-y-8 px-5 py-12 md:py-24 lg:grid-cols-[auto_minmax(0,27rem)] lg:justify-center lg:gap-x-15 xl:gap-x-24">
        {/* Portrait. On phones it's 17.5rem wide, or narrower if the screen is too narrow for
            that beside the page's side padding. */}
        <div className="blob-bubbly relative aspect-square w-[min(17.5rem,100vw-2.5rem)] justify-self-center overflow-hidden border-[6px] border-secondary shadow-soft md:w-78 lg:w-80 lg:border-8 xl:w-96">
          {/* The photo file holds both framings. Phones show it at 121%, moved left 10.5% and
              up 12.3%, which is an 1818 px square of the original photo, zoomed in on the face;
              from md it's shown at 110%, moved left 5% and up 10%, which is the 2000 px square
              chosen for larger screens. The file is the 2200 px square that holds both. If the
              photo is replaced, work these out again from its framing, or drop the sizes to
              show the whole file everywhere. */}
          <img
            src={profilePhoto}
            alt={HOME_PORTRAIT_ALT}
            width={1000}
            height={1000}
            // The page's main image: fetched before anything else.
            fetchPriority="high"
            className="absolute -top-[12.3%] -left-[10.5%] size-[121%] max-w-none object-cover md:-top-[10%] md:-left-[5%] md:size-[110%]"
          />
        </div>

        <div>
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-border/70 bg-card px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
            <GraduationCap className="h-3.5 w-3.5 text-primary" />
            University of Washington · CSE
          </p>

          {/* On phones the two lines are balanced, so the name isn't split with "Kyi" alone. */}
          <h1 className="grid text-[2rem] font-bold leading-tight tracking-tight text-foreground max-sm:text-balance sm:text-[2.75rem] md:text-[3.375rem]">
            {/* Screen readers get the whole greeting at once, not each typed letter. */}
            <span className="sr-only">{GREETING}</span>
            {/* An invisible copy of the whole greeting holds the space it will take up, so the
                page doesn't move when the typing reaches a new line. */}
            <span aria-hidden="true" className="invisible col-start-1 row-start-1">
              {GREETING}
            </span>
            <span aria-hidden="true" className="col-start-1 row-start-1">
              {displayed}
              {!done && (
                <span className="cursor-blink ml-0.5 inline-block h-[1em] w-[3px] bg-current align-middle" />
              )}
            </span>
          </h1>

          <p className="mt-5 max-w-sm text-base leading-relaxed text-muted-foreground">
            I'm a Graduate student at the University of Washington where my
            research lies in the application of machine learning and artificial
            intelligence into the space of augmented reality, accessibility,
            and other fields.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href={RESUME_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-soft transition-transform hover:-translate-y-0.5"
            >
              <FileText className="h-4 w-4" />
              Resume
            </a>

            <a
              href={CV_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-soft transition-transform hover:-translate-y-0.5"
            >
              <FileText className="h-4 w-4" />
              CV
            </a>

            <Link
              to="/publications"
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
            >
              Publications
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <a
              href={PROFILES.scholar.href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-muted-foreground transition-colors hover:text-primary"
            >
              Google Scholar
            </a>

            <a
              href={PROFILES.linkedin.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-muted-foreground transition-colors hover:text-primary"
            >
              <Linkedin className="h-4 w-4" />
              LinkedIn
            </a>

            <a
              href={PROFILES.github.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-muted-foreground transition-colors hover:text-primary"
            >
              <Github className="h-4 w-4" />
              GitHub
            </a>
          </div>
        </div>
      </div>
      <StructuredData type="ProfilePage" page={PAGE} mainImage={PAGE.image} properties={PROFILE} />
    </section>
  );
}
