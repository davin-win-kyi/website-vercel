// Page metadata and structured data, built the same way for every page from the facts in site.ts.
// A page names its title, description and (if it has one) its main image; the rest follows:
//
//   const PAGE = { title: "Projects — Davin Win Kyi", description: "…" };
//   export const Route = createFileRoute("/projects")({ head: () => pageHead(PAGE), … });
//   …and in the page's markup: <StructuredData type="CollectionPage" page={PAGE} />
//
// The root route adds the canonical address and og:url to every page by itself, and default tags
// for any page that leaves some out. The build adds every page and its images to the sitemap and
// checks it all (seo-build.ts).
import {
  AFFILIATION,
  FULL_NAME,
  HOME_PORTRAIT_ALT,
  HOME_PORTRAIT_PATH,
  PERSON_DESCRIPTION,
  PERSON_ID,
  RESEARCH_TOPICS,
  SAME_AS,
  SHORT_NAME,
  SITE_URL,
  WEBSITE_ID,
  creditedPhoto,
} from "./site.ts";

export type PageImage = { src: string; alt: string };
export type PageInfo = { title: string; description: string; image?: PageImage };

// The image link previews show for a page without a main image of its own: the homepage portrait.
const DEFAULT_IMAGE: PageImage = { src: HOME_PORTRAIT_PATH, alt: HOME_PORTRAIT_ALT };

// What a page that sets nothing itself is called and described as.
const DEFAULT_PAGE: PageInfo = {
  title: FULL_NAME,
  description: `${FULL_NAME} is a graduate Computer Science student at the University of Washington working on AR, accessibility, and machine learning.`,
};

// A full address on the site, from a path ("/about") or an address that's already full.
export const absoluteUrl = (path: string) => (/^https?:\/\//.test(path) ? path : SITE_URL + path);

// The address search engines should use for a page: the homepage with its slash, others without.
export const pageUrl = (path: string) =>
  path === "/" ? `${SITE_URL}/` : SITE_URL + path.replace(/\/+$/, "");

// A page's title and description, for search results and for link previews (Open Graph, which
// most sites read, and X's cards), with the image previews show and what it shows.
function pageTags({ title, description, image = DEFAULT_IMAGE }: PageInfo) {
  const imageUrl = absoluteUrl(image.src);
  return [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:image", content: imageUrl },
    { property: "og:image:alt", content: image.alt },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: imageUrl },
    { name: "twitter:image:alt", content: image.alt },
  ];
}

// A page's <head> tags. They replace the root route's defaults of the same name.
export function pageHead(page: PageInfo) {
  return { meta: pageTags(page) };
}

// The root route's tags, which every page gets: defaults for the tags pageHead sets, the tags that
// are the same everywhere, and, for a page that exists (`path`), its canonical address. Pages never
// set the canonical address themselves, so there is only ever one.
export function rootHead(path: string | undefined) {
  const url = path === undefined ? undefined : pageUrl(path);
  return {
    meta: [
      ...pageTags(DEFAULT_PAGE),
      { name: "author", content: FULL_NAME },
      { property: "og:site_name", content: FULL_NAME },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      ...(url ? [{ property: "og:url", content: url }] : []),
    ],
    links: url ? [{ rel: "canonical", href: url }] : [],
  };
}

// The site, as structured data.
function websiteNode() {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    url: `${SITE_URL}/`,
    name: FULL_NAME,
    alternateName: SHORT_NAME,
    about: { "@id": PERSON_ID },
    inLanguage: "en",
  };
}

// Davin Win Kyi, as structured data: both names, the homepage portrait, what they do and where,
// what they research, and their profiles elsewhere. Every page lists this once, and everything
// else on the page that means them points to it by its @id.
function personNode() {
  return {
    "@type": "Person",
    "@id": PERSON_ID,
    name: FULL_NAME,
    alternateName: SHORT_NAME,
    url: `${SITE_URL}/`,
    image: absoluteUrl(HOME_PORTRAIT_PATH),
    description: PERSON_DESCRIPTION,
    affiliation: AFFILIATION,
    knowsAbout: RESEARCH_TOPICS,
    sameAs: SAME_AS,
  };
}

export type PageType =
  "WebPage" | "ProfilePage" | "AboutPage" | "CollectionPage" | "ImageGallery" | "ContactPage";

export type PageGraphOptions = {
  // The kind of page, from schema.org.
  type: PageType;
  page: PageInfo;
  // The photo the page is mainly about, credited to Davin Win Kyi (see creditedPhoto).
  mainImage?: PageImage;
  // More details of the page itself, such as the gallery's photos.
  properties?: Record<string, unknown>;
  // Other things the page lists, such as papers, each with its own @id.
  items?: Record<string, unknown>[];
};

// A page's structured data in one graph: the site, Davin Win Kyi (in full, once), the page (what
// kind of page, its title and description, and that it's about Davin Win Kyi), its main photo,
// and whatever else it lists.
export function pageGraph({
  path,
  type,
  page,
  mainImage,
  properties = {},
  items = [],
}: PageGraphOptions & { path: string }) {
  const url = pageUrl(path);
  const photo = mainImage && {
    "@id": `${url}#primaryimage`,
    ...creditedPhoto(mainImage.src, mainImage.alt),
  };
  const isProfile = type === "ProfilePage" || type === "AboutPage";
  return {
    "@context": "https://schema.org",
    "@graph": [
      websiteNode(),
      personNode(),
      {
        "@type": type,
        "@id": `${url}#${type.toLowerCase()}`,
        url,
        name: page.title,
        description: page.description,
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": PERSON_ID },
        ...(isProfile ? { mainEntity: { "@id": PERSON_ID } } : {}),
        ...(photo ? { primaryImageOfPage: { "@id": photo["@id"] } } : {}),
        inLanguage: "en",
        ...properties,
      },
      ...(photo ? [photo] : []),
      ...items,
    ],
  };
}

export type Paper = {
  title: string;
  authors: { name: string }[];
  blurb?: string;
  // Where it appears, then after " · " its status if it's not out yet ("CHI '27 · In submission").
  venue?: string;
  links?: { label: string; href: string }[];
  // The paper's figure, and the card picture cropped from it.
  image?: string;
  thumb?: string;
};

// Most telling first: a DOI, then arXiv, then a PDF, then anything else.
const linkRank = (href: string) =>
  /doi\.org\/|\/doi\//.test(href) ? 0 : /arxiv\.org/.test(href) ? 1 : /\.pdf$/i.test(href) ? 2 : 3;

type WorkLink = { label: string; href: string };

// A link labelled "Poster" is a poster presenting the work, not another copy of it.
const isPoster = (link: WorkLink) => link.label === "Poster";

// A work's own addresses, in full (a file on this site too). Links to Davin Win Kyi's profiles
// aren't the work's, so they're left out, and so are its posters.
const ownLinks = (links: WorkLink[] = []) =>
  links
    .filter((link) => !isPoster(link))
    .map((link) => absoluteUrl(link.href))
    .filter((href) => !SAME_AS.includes(href));

// A work's posters, as documents about it, at their full addresses.
const posterDocuments = (title: string, links: WorkLink[] = []) =>
  links.filter(isPoster).map(({ href }) => ({
    "@type": "PresentationDigitalDocument",
    name: `${title} (poster)`,
    url: absoluteUrl(href),
    ...(/\.pdf$/i.test(href) ? { encodingFormat: "application/pdf" } : {}),
  }));

// The people who made a work, in order: Davin Win Kyi pointing to their entry, the others by name.
const authorNodes = (authors: { name: string }[]) =>
  authors.map(({ name }) =>
    name === FULL_NAME || name === SHORT_NAME
      ? { "@type": "Person", "@id": PERSON_ID, name: FULL_NAME }
      : { "@type": "Person", name },
  );

// A paper as structured data, from exactly what the publications page shows: its title, authors,
// summary, figure, and links (its own addresses, then its posters as documents about it). Where it
// appeared is given only once it's out; until then, its status ("In submission", "To appear") is.
export function scholarlyArticle(paper: Paper, id: string) {
  const [venue, status] = (paper.venue ?? "").split(" · ").map((part) => part.trim());
  const links = ownLinks(paper.links).sort((a, b) => linkRank(a) - linkRank(b));
  const posters = posterDocuments(paper.title, paper.links);
  const images = [paper.image, paper.thumb].flatMap((src) => (src ? [absoluteUrl(src)] : []));
  return {
    "@type": "ScholarlyArticle",
    "@id": id,
    name: paper.title,
    author: authorNodes(paper.authors),
    ...(paper.blurb ? { description: paper.blurb } : {}),
    ...(images.length ? { image: images } : {}),
    ...(status
      ? { creativeWorkStatus: status }
      : venue
        ? { isPartOf: { "@type": "CreativeWork", name: venue } }
        : {}),
    ...(links.length ? { url: links[0] } : {}),
    ...(links.length > 1 ? { sameAs: links.slice(1) } : {}),
    ...(posters.length ? { subjectOf: posters } : {}),
  };
}

export type Project = {
  title: string;
  authors: { name: string }[];
  blurb?: string;
  // What it's about, as the card shows it above the title ("Deep learning · Ordinal regression").
  topics?: string;
  links?: WorkLink[];
  // The card picture.
  thumb?: string;
};

// A project as structured data, from exactly what the projects page shows: its title, authors,
// summary, picture, topics, and links (its own addresses, then its posters as documents about it),
// the same way as a paper's. Nothing the page doesn't say, like a date or a venue, is added.
export function projectWork(project: Project, id: string) {
  const links = ownLinks(project.links);
  const posters = posterDocuments(project.title, project.links);
  const topics = (project.topics ?? "")
    .split(" · ")
    .map((topic) => topic.trim())
    .filter(Boolean);
  return {
    "@type": "CreativeWork",
    "@id": id,
    name: project.title,
    author: authorNodes(project.authors),
    ...(project.blurb ? { description: project.blurb } : {}),
    ...(project.thumb ? { image: [absoluteUrl(project.thumb)] } : {}),
    ...(topics.length ? { keywords: topics } : {}),
    ...(links.length ? { url: links[0] } : {}),
    ...(links.length > 1 ? { sameAs: links.slice(1) } : {}),
    ...(posters.length ? { subjectOf: posters } : {}),
  };
}

// Structured data as text for a <script> tag. "<" is written as an escape so nothing in the data
// can end the tag early.
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
