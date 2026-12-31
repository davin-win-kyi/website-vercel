import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowRight,
  ExternalLink,
  FileText,
  GraduationCap,
  Github,
  Linkedin,
} from "lucide-react";
// The portrait's file is built to its permanent address, /images/davin-win-kyi.jpg (vite.config.ts).
import profilePhoto from "@/assets/davin-win-kyi.jpg";
import { StructuredData } from "@/components/StructuredData";
import { CV_URL, PROFILES, RESUME_URL } from "@/lib/links";
import { type Publication, publications } from "@/lib/publications";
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

// The papers under "Selected research", in this order: each is the paper in the publications list
// whose title starts with this name, so its card shows the same figure and opens the same paper.
const SELECTED_RESEARCH = ["PreviewAR", "SonoCraftAR"].flatMap((name) =>
  publications.filter((p) => p.title.startsWith(`${name}:`)),
);

function Index() {
  return (
    <>
      <Introduction />
      <SelectedResearch />
      <ScrollHint />
    </>
  );
}

// The greeting, portrait and introduction, filling the first screen. From md it's 8rem shorter
// than the screen, so on laptops and desktops the Selected research heading and the top of its
// cards show below it without scrolling. Its 3rem top padding (from md) sets the introduction, and
// everything below it, a little lower down the page. (Where the introduction is taller than the
// screen, as on phones and tablets, ScrollHint points to Selected research instead.)
function Introduction() {
  const { displayed, done } = useTypewriter(GREETING, 80);

  return (
    <section className="flex min-h-[calc(100vh-57px)] items-center md:min-h-[calc(100vh-8rem)] md:pt-12">
      {/* From lg the photo and the text sit side by side, centred as a pair. The text column is
          capped at about the greeting's width (27rem), so no empty space at its end pulls the
          pair off-centre. (If the greeting gets bigger, this cap needs to grow with it.) */}
      <div className="mx-auto grid w-full max-w-5xl items-center gap-y-8 px-5 py-12 md:py-24 lg:grid-cols-[auto_minmax(0,27rem)] lg:justify-center lg:gap-x-15 xl:gap-x-24">
        {/* Portrait. On phones it's 17.5rem wide, or narrower if the screen is too narrow for
            that beside the page's side padding. */}
        <div className="blob-bubbly w-[min(17.5rem,100vw-2.5rem)] justify-self-center overflow-hidden border-[6px] border-secondary shadow-soft md:w-78 lg:w-80 lg:border-8 xl:w-96">
          <img
            src={profilePhoto}
            alt={HOME_PORTRAIT_ALT}
            width={900}
            height={900}
            // The page's main image: fetched before anything else.
            fetchPriority="high"
            className="aspect-square h-full w-full object-cover"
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
            I'm an applied AI and HCI researcher with a M.S. in Computer Science
            from the University of Washington. I do research involving the
            hyperpersonalization of modern interfaces such as wearable interfaces
            (e.g., AR), web interfaces and robotics.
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

// Below the introduction: a few papers, each as a card with its summary figure, and a link to the
// rest.
function SelectedResearch() {
  return (
    <section
      aria-labelledby="selected-research"
      className="mx-auto w-full max-w-5xl px-5 pb-20 md:pb-28"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        {/* tabIndex lets ScrollHint move keyboard focus here. */}
        <h2
          id="selected-research"
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
        >
          Selected research
        </h2>
        <Link
          to="/publications"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-primary"
        >
          All publications
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <ul className="mt-8 grid gap-8 md:grid-cols-2">
        {SELECTED_RESEARCH.map((p) => (
          <li key={p.title}>
            <ResearchCard paper={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}

// A paper's summary figure, whole, on white like the paper's own pages. It opens the paper's first
// link (its PDF), as the cards on the projects page do. Its title is there for screen readers.
function ResearchCard({ paper: p }: { paper: Publication }) {
  const first = p.links[0];
  const box =
    "group relative block aspect-4/3 w-full overflow-hidden rounded-xl border border-border bg-white shadow-soft";
  const figure = (
    // The width and height only give its shape.
    <img
      src={p.thumb}
      alt={p.thumbAlt ?? ""}
      loading="lazy"
      decoding="async"
      width={p.imageSize?.[0]}
      height={p.imageSize?.[1]}
      className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
    />
  );
  if (!first) return <div className={box}>{figure}</div>;

  return (
    <a href={first.href} target="_blank" rel="noopener noreferrer" className={box}>
      {figure}
      {/* Shown on hover and keyboard focus, and always on touch screens. */}
      <span className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:opacity-100">
        <ExternalLink className="h-4 w-4" aria-hidden />
      </span>
      <span className="sr-only">
        {" "}
        (opens the {first.label} for {p.title})
      </span>
    </a>
  );
}

// A round arrow button to Selected research at the bottom right of the screen, shown only at the
// top of the page while the section's heading is out of sight (on phones and tablets, where the
// introduction fills the screen). It fades out as soon as the page is scrolled. It's small and in
// the corner so it stays clear of the introduction's buttons and links, which line up on the left.
function ScrollHint() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const heading = document.getElementById("selected-research");
    if (!heading) return;
    const update = () =>
      setShow(window.scrollY < 40 && heading.getBoundingClientRect().bottom > window.innerHeight);
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <a
      href="#selected-research"
      aria-label="Scroll to Selected research"
      title="Selected research"
      // While hidden it can't be reached or clicked.
      inert={!show}
      onClick={(e) => {
        const heading = document.getElementById("selected-research");
        if (!heading) return;
        e.preventDefault();
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        heading.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
        heading.focus({ preventScroll: true });
      }}
      className={`fixed right-4 bottom-4 z-30 inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card/95 text-foreground shadow-soft backdrop-blur transition-opacity duration-300 ${show ? "opacity-100" : "pointer-events-none opacity-0"}`}
    >
      <ArrowDown className="h-4 w-4 animate-bounce motion-reduce:animate-none" aria-hidden />
    </a>
  );
}
