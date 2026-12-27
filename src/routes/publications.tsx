import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Expand, X } from "lucide-react";
import sonoImg from "@/assets/pub-sonocraftar-fig.jpg";
import taskImg from "@/assets/pub-taskaudit-fig.jpg";
import romansImg from "@/assets/pub-romans-fig.jpg";
import previewImg from "@/assets/pub-previewar-fig.jpg";
import translateImg from "@/assets/pub-translatear-fig.jpg";
import targetedImg from "@/assets/pub-targeted-agents-fig.jpg";
import interImg from "@/assets/pub-intera11y-fig.jpg";
import eyeqImg from "@/assets/pub-eyeq-fig.jpg";
import pageAssistImg from "@/assets/pub-pageassist-fig.jpg";
import sonoThumb from "@/assets/pub-thumbs/sonocraftar.jpg";
import taskThumb from "@/assets/pub-thumbs/taskaudit.jpg";
import romansThumb from "@/assets/pub-thumbs/romans.jpg";
import previewThumb from "@/assets/pub-thumbs/previewar.jpg";
import translateThumb from "@/assets/pub-thumbs/translatear.jpg";
import targetedThumb from "@/assets/pub-thumbs/targeted-agents.jpg";
import interThumb from "@/assets/pub-thumbs/intera11y.jpg";
import eyeqThumb from "@/assets/pub-thumbs/eyeq.jpg";
import pageAssistThumb from "@/assets/pub-thumbs/pageassist.jpg";
import { StructuredData } from "@/components/StructuredData";
import { PROFILES } from "@/lib/links";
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

type Link = { label: string; href: string };

type Publication = {
  title: string;
  // `image` is the full figure, shown large when it's clicked. `thumb` is the card's picture: the
  // whole figure at card size, shown uncropped in the card's 4:3 box.
  image?: string;
  // The full figure's width and height in pixels.
  imageSize?: [number, number];
  thumb?: string;
  // What the card picture shows, for people who can't see it (and for search engines).
  thumbAlt?: string;
  imageLabel?: string;
  venue: string;
  authors: { name: string; emphasis?: boolean; coFirst?: boolean }[];
  note?: string;
  blurb: string;
  links: Link[];
};

const publications: Publication[] = [
  {
    title:
      "PageAssist: End-User Authoring of Generative Interfaces for Progress Tracking on Webpages",
    image: pageAssistImg,
    imageSize: [2400, 1800],
    thumb: pageAssistThumb,
    thumbAlt:
      "PageAssist summary figure: a person finds a cluttered Canva tutorial hard to follow and, in chat, creates a clean reading view, then refines it into a step-by-step guide that reads like a book; PageAssist saves these preferences apart from each page's steps, so the guide's layout is reused with new steps for a Kargo job application, and a new form question is added to a progress tracker while unrelated changes like ads are ignored",
    imageLabel: "PageAssist",
    venue: "IUI '27 · In submission",
    authors: [
      { name: "Davin Win Kyi", emphasis: true },
      { name: "Mingyuan Zhong" },
      { name: "James Fogarty" },
      { name: "Jacob O. Wobbrock" },
    ],
    blurb:
      "A conversational tool that lets web users, including people with cognitive accessibility needs, build their own interfaces for tracking progress through tasks like tutorials and job applications, then reuse them across webpages and keep them in sync as pages change.",
    links: [],
  },
  {
    title: "InterA11y: Interactive Web Accessibility Error Detection with LLM Agents",
    image: interImg,
    imageSize: [2400, 1800],
    thumb: interThumb,
    thumbAlt:
      "InterA11y summary figure: in one run on 682 test cases, 42 aren't selected, 93 get a deterministic result, 207 an LLM result and 340 (49.9%) an agentic result using interactive tools; below, an example of each outcome, such as a page that uses color alone to show which tests passed",
    imageLabel: "InterA11y",
    venue: "TheWebConf '27 · In submission",
    authors: [
      { name: "Mingyuan Zhong" },
      { name: "Mengqi Shi" },
      { name: "Davin Win Kyi", emphasis: true },
      { name: "Ajit Mallavarapu" },
      { name: "Xia Chen" },
      { name: "James Fogarty" },
      { name: "Jacob O. Wobbrock" },
    ],
    blurb:
      "An agentic accessibility evaluation system that pairs WCAG-derived rubrics with interactive tools, letting LLM agents find nearly twice as many web accessibility errors as the strongest LLM-driven baseline while matching the precision of rule-based checkers.",
    links: [
      {
        label: "arXiv",
        href: "https://arxiv.org/abs/2610.39488",
      },
    ],
  },
  {
    title: "EyeQ: Exploring Corneal Reflection for Mobile Context Sensing",
    image: eyeqImg,
    imageSize: [2400, 1800],
    thumb: eyeqThumb,
    thumbAlt:
      "EyeQ summary figure: a phone photo of a person's face, an AI-enhanced crop of one iris, and its corneal reflection, in which a vision-language model finds a wall, two monitors, a desk, a keyboard and a picture of a cat on one screen; below, the pipeline from capture on the phone through server-side image enhancement to the model's JSON output",
    imageLabel: "EyeQ",
    venue: "CHI '27 · In submission",
    authors: [
      { name: "Jaewook Lee" },
      { name: "Judith Amores" },
      { name: "Donghoon Shin" },
      { name: "Bo-Eun Choi" },
      { name: "Jason Kim" },
      { name: "Davin Win Kyi", emphasis: true },
      { name: "Seok-Young Kim" },
      { name: "Jon E. Froehlich" },
      { name: "Andrew D. Wilson" },
    ],
    blurb:
      "Explores how reflections in a user's cornea can be used to sense their surrounding context on mobile devices.",
    links: [
      {
        label: "arXiv",
        href: "https://arxiv.org/abs/2611.13640",
      },
    ],
  },
  {
    title:
      "Do as the Romans Do: Learning Universal Behaviors from Heterogeneous Agents",
    image: romansImg,
    imageSize: [2400, 1800],
    thumb: romansThumb,
    thumbAlt:
      "Do as the Romans Do summary figure: GRID (General Reward Inference and Disentanglement) takes the rewards of people pursuing different goals, separates a general reward from task-specific ones, trains a generalist agent with shared skills, and fine-tunes it into a specialist for a new task; below, a diagram of how its networks separate the two rewards",
    venue: "ICML '27 · In submission",
    authors: [
      { name: "Caleb Chang" },
      { name: "Davin Win Kyi", emphasis: true },
      { name: "Natasha Jaques" },
      { name: "Karen Leung" },
    ],
    blurb:
      "A framework for learning generalizable behaviors across diverse agent types by distilling shared patterns from heterogeneous populations.",
    links: [
      {
        label: "arXiv",
        href: "https://arxiv.org/abs/2606.18537",
      },
    ],
  },
  {
    title: "PreviewAR: Sketching Spaces for Scale-Aware Product Discovery in AR",
    image: previewImg,
    imageSize: [2400, 1800],
    thumb: previewThumb,
    thumbAlt:
      "PreviewAR summary figure: a user scans the floor and sketches a space, chooses a bed and sets size limits (up to 80 in long, 70 in wide and 50 in high), then compares matching beds in AR; below, six steps that turn a product photo into a 3D model scaled to its listed dimensions",
    imageLabel: "PreviewAR",
    venue: "UIST '26 Adjunct",
    authors: [
      { name: "Davin Win Kyi", emphasis: true },
      { name: "Jason Kim" },
      { name: "Caleb Hu" },
      { name: "Jewoo Park" },
      { name: "Jaewook Lee" },
      { name: "Jon E. Froehlich" },
    ],
    blurb:
      "An AR system that lets users sketch a space, discover products that fit, and preview generated 3D models at real-world scale.",
    links: [
      {
        label: "PDF",
        href: "/papers/PreviewAR.pdf",
      },
      {
        label: "DOI",
        href: "https://doi.org/10.1145/3830397.3841872",
      },
      {
        label: "Poster",
        href: "/posters/PreviewAR-UIST-2026-Poster.pdf",
      },
    ],
  },
  {
    title:
      "TranslateAR: Towards Style-Preserving In-Situ Text Translation in Augmented Reality",
    image: translateImg,
    imageSize: [2400, 1800],
    thumb: translateThumb,
    thumbAlt:
      "TranslateAR summary figure: a handwritten note, a cereal box, a stop sign, a neon storefront sign and an event poster, each above its translation (the note into Spanish, the rest into Korean), which keeps details like the handwriting and the neon glow; below, the steps from selecting the text on a mint tin to a translated label that stays aligned with it in AR",
    imageLabel: "TranslateAR",
    venue: "UIST '26 Adjunct",
    authors: [
      { name: "Minbeom Kim" },
      { name: "Jason Kim" },
      { name: "Davin Win Kyi", emphasis: true },
      { name: "Seok-Young Kim" },
      { name: "Jaewook Lee" },
      { name: "Jon E. Froehlich" },
    ],
    blurb:
      "A mobile AR prototype that translates text on physical surfaces while retaining its typography, color, layout, and placement in the scene.",
    links: [
      {
        label: "PDF",
        href: "https://makeabilitylab.cs.washington.edu/media/publications/Kim_TranslatearTowardsStylePreservingInSituTextTranslationInAugmentedReality_UIST2026.pdf",
      },
      {
        label: "DOI",
        href: "https://doi.org/10.1145/3830397.3842478",
      },
      {
        label: "Poster",
        href: "/posters/TranslateAR-UIST-2026-Poster.pdf",
      },
    ],
  },
  {
    title: "Targeted Interaction Agents for Web Accessibility Evaluation",
    image: targetedImg,
    imageSize: [2400, 1800],
    thumb: targetedThumb,
    thumbAlt:
      "Targeted Interaction Agents summary figure: two links named “details” pass an automated name check, then an LLM agent follows them to /pricing and /careers, and a rubric marks a WCAG 2.4.4 failure; on 770 ACT test cases, the system detected 96 of 98 failures that needed human judgment, with 99.1% recall, 91.2% precision and the highest F1 score (0.950) of eight systems",
    imageLabel: "Web Accessibility Agents",
    venue: "UIST '26 Adjunct",
    authors: [
      { name: "Mingyuan Zhong" },
      { name: "Ajit Mallavarapu" },
      { name: "Mengqi Shi" },
      { name: "Davin Win Kyi", emphasis: true },
      { name: "James Fogarty" },
      { name: "Jacob O. Wobbrock" },
    ],
    blurb:
      "An accessibility evaluation system that combines automated checkers with LLM agents, interactive tools, and focused rubrics to assess webpages using evidence from their behavior and appearance.",
    links: [
      {
        label: "PDF",
        href: "https://faculty.washington.edu/wobbrock/pubs/uist-26.01.pdf",
      },
      {
        label: "DOI",
        href: "https://doi.org/10.1145/3830397.3841898",
      },
      {
        label: "Poster",
        href: "/posters/Targeted-Interaction-Agents-UIST-2026-Poster.pdf",
      },
    ],
  },
  {
    title:
      "SonoCraftAR: Towards Supporting Personalized Authoring of Sound-Reactive AR Interfaces by Deaf and Hard of Hearing Users",
    image: sonoImg,
    imageSize: [1800, 1800],
    thumb: sonoThumb,
    thumbAlt:
      "SonoCraftAR summary figure: a Deaf or hard of hearing user describes a sound-reactive AR interface, LLM agents generate its code while signal processing extracts sound features, and the interface reacts to sound; below, the agent pipeline from the prompt “wave” to a generated visualization, and eight AR visualizations beside a speaker, made from prompts such as “A cute arrow that changes in size” and “A purple music disc”",
    venue: "ISMAR '25 Workshop",
    authors: [
      { name: "Davin Win Kyi", emphasis: true, coFirst: true },
      { name: "Jaewook Lee", emphasis: true, coFirst: true },
      { name: "Leejun Kim" },
      { name: "Jenny Peng" },
      { name: "Gagyeom Lim" },
      { name: "Jeremy Zhengqi Huang" },
      { name: "Dhruv Jain" },
      { name: "Jon E. Froehlich" },
    ],
    note: "* Equal contribution (co-first authors).",
    blurb:
      "A system letting Deaf and hard of hearing users personalize how everyday sounds are visualized in augmented reality.",
    links: [
      {
        label: "PDF",
        href: "/papers/SonoCraftAR.pdf",
      },
      {
        label: "arXiv",
        href: "https://arxiv.org/abs/2508.17597",
      },
      {
        label: "IEEE",
        href: "https://ieeexplore.ieee.org/document/11236143",
      },
      {
        label: "Scholar",
        href: PROFILES.scholar.href,
      },
    ],
  },
  {
    title:
      "TaskAudit: Detecting Functiona11ity Errors in Mobile Apps via Agentic Task Execution",
    image: taskImg,
    imageSize: [2880, 1620],
    thumb: taskThumb,
    thumbAlt:
      "TaskAudit summary figure: a task generator turns a screenshot into tasks, which a task executor carries out through a screen reader on an Android emulator before an accessibility analyzer reviews them; beside it, five errors found this way, such as a button that never receives focus and a search button announced as “Explore”; across 54 screens in 14 mobile apps, TaskAudit detected 48 of 78 known accessibility errors",
    venue: "CHI '26",
    authors: [
      { name: "Mingyuan Zhong" },
      { name: "Xia Chen" },
      { name: "Davin Win Kyi", emphasis: true },
      { name: "Chen Li" },
      { name: "James Fogarty" },
      { name: "Jacob O. Wobbrock" },
    ],
    blurb:
      "An agentic pipeline that uncovers \"functiona11ity\" errors — accessibility barriers that only surface through real interaction with mobile apps.",
    links: [
      {
        label: "arXiv",
        href: "https://arxiv.org/abs/2510.12972",
      },
      {
        label: "DOI",
        href: "https://dl.acm.org/doi/10.1145/3772318.3791415",
      },
      {
        label: "Scholar",
        href: PROFILES.scholar.href,
      },
    ],
  },
];

// Each paper's anchor on the page (from its card label, or its title), which also names it in
// structured data.
const paperId = (p: Publication) =>
  (p.imageLabel ?? p.title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

// Structured data: every paper above (see scholarlyArticle), so a paper added to the list is
// described to search engines too, and the page as the collection of them.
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
