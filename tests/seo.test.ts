// Tests the helpers every page uses for its metadata and structured data (src/lib/seo.ts): the
// canonical address and link-preview tags, the page's graph (Davin Win Kyi once, and the page as
// about them), and a paper or project described from its own details, with nothing made up.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  type Paper,
  type Project,
  jsonLd,
  pageGraph,
  pageHead,
  pageUrl,
  projectWork,
  rootHead,
  scholarlyArticle,
} from "../src/lib/seo.ts";
import { PROFILES } from "../src/lib/links.ts";
import { PERSON_ID, SITE_URL, WEBSITE_ID } from "../src/lib/site.ts";

type Tag = Record<string, string | undefined>;
type Node = Record<string, unknown>;
// A page's graph, and a paper's entry, as plain records to read in the tests.
const graphOf = (options: Parameters<typeof pageGraph>[0]) =>
  pageGraph(options)["@graph"] as Node[];
const articleOf = (paper: Paper, id: string) => scholarlyArticle(paper, id) as Node;
const content = (tags: Tag[], key: string) =>
  tags.filter((tag) => tag.name === key || tag.property === key).map((tag) => tag.content);

describe("page metadata", () => {
  test("every page's address is in full, without a trailing slash (but the homepage's)", () => {
    assert.equal(pageUrl("/"), `${SITE_URL}/`);
    assert.equal(pageUrl("/about"), `${SITE_URL}/about`);
    assert.equal(pageUrl("/about/"), `${SITE_URL}/about`);
  });

  test("the root route gives a page its canonical address and og:url, and none when no page matched", () => {
    const page = rootHead("/gallery");
    assert.deepEqual(page.links, [{ rel: "canonical", href: `${SITE_URL}/gallery` }]);
    assert.deepEqual(content(page.meta, "og:url"), [`${SITE_URL}/gallery`]);
    const missing = rootHead(undefined);
    assert.deepEqual(missing.links, []);
    assert.deepEqual(content(missing.meta, "og:url"), []);
  });

  test("the root route sets the tags that are the same on every page", () => {
    const meta = rootHead("/").meta;
    assert.deepEqual(content(meta, "author"), ["Davin Win Kyi"]);
    assert.deepEqual(content(meta, "og:site_name"), ["Davin Win Kyi"]);
    assert.deepEqual(content(meta, "og:type"), ["website"]);
    assert.deepEqual(content(meta, "twitter:card"), ["summary"]);
    assert.deepEqual(content(meta, "og:image"), [`${SITE_URL}/images/davin-win-kyi.jpg`]);
  });

  test("a page's title, description and preview image reach search results and link previews", () => {
    const { meta } = pageHead({
      title: "Projects — Davin Win Kyi",
      description: "Projects by Davin Win Kyi.",
      image: { src: "/assets/project.png", alt: "A project" },
    });
    const tags = meta;
    assert.deepEqual(
      tags.filter((tag) => "title" in tag),
      [{ title: "Projects — Davin Win Kyi" }],
    );
    for (const key of ["og:title", "twitter:title"]) {
      assert.deepEqual(content(tags, key), ["Projects — Davin Win Kyi"], key);
    }
    for (const key of ["description", "og:description", "twitter:description"]) {
      assert.deepEqual(content(tags, key), ["Projects by Davin Win Kyi."], key);
    }
    for (const key of ["og:image", "twitter:image"]) {
      assert.deepEqual(content(tags, key), [`${SITE_URL}/assets/project.png`], key);
    }
    for (const key of ["og:image:alt", "twitter:image:alt"]) {
      assert.deepEqual(content(tags, key), ["A project"], key);
    }
  });
});

describe("a page's structured data", () => {
  const page = { title: "About — Davin Win Kyi", description: "About Davin Win Kyi." };

  test("describes the site, Davin Win Kyi once, and the page as about them", () => {
    const graph = graphOf({ path: "/about", type: "AboutPage", page });
    assert.equal(graph.filter((node) => node["@type"] === "Person").length, 1);
    assert.equal(graph.filter((node) => node["@type"] === "WebSite").length, 1);
    const about = graph.find((node) => node["@type"] === "AboutPage")!;
    assert.equal(about["@id"], `${SITE_URL}/about#aboutpage`);
    assert.equal(about.url, `${SITE_URL}/about`);
    assert.equal(about.name, page.title);
    assert.deepEqual(about.isPartOf, { "@id": WEBSITE_ID });
    assert.deepEqual(about.about, { "@id": PERSON_ID });
    assert.deepEqual(about.mainEntity, { "@id": PERSON_ID });
  });

  test("the homepage is the profile page at /#profilepage", () => {
    const graph = graphOf({ path: "/", type: "ProfilePage", page });
    const profile = graph.find((node) => node["@type"] === "ProfilePage")!;
    assert.equal(profile["@id"], `${SITE_URL}/#profilepage`);
    assert.deepEqual(profile.mainEntity, { "@id": PERSON_ID });
  });

  test("only profile pages have Davin Win Kyi as their main subject", () => {
    const graph = graphOf({ path: "/teaching", type: "WebPage", page });
    const node = graph.find((n) => n["@type"] === "WebPage")!;
    assert.equal(node.mainEntity, undefined);
  });

  test("a page's main photo is credited to Davin Win Kyi, with its license", () => {
    const mainImage = { src: "/assets/portrait.jpg", alt: "Davin Win Kyi smiling" };
    const graph = graphOf({ path: "/about", type: "AboutPage", page, mainImage });
    const about = graph.find((node) => node["@type"] === "AboutPage")!;
    const photo = graph.find((node) => node["@type"] === "ImageObject")!;
    assert.deepEqual(about.primaryImageOfPage, { "@id": `${SITE_URL}/about#primaryimage` });
    assert.equal(photo["@id"], `${SITE_URL}/about#primaryimage`);
    assert.equal(photo.contentUrl, `${SITE_URL}/assets/portrait.jpg`);
    assert.equal(photo.description, "Davin Win Kyi smiling");
    assert.deepEqual(photo.creator, { "@type": "Person", "@id": PERSON_ID, name: "Davin Win Kyi" });
    assert.equal(photo.creditText, "Davin Win Kyi");
    assert.equal(photo.copyrightNotice, "© Davin Win Kyi");
    assert.equal(photo.license, `${SITE_URL}/contact#photos`);
    assert.equal(photo.acquireLicensePage, `${SITE_URL}/contact`);
  });

  test("can't end its script tag early", () => {
    const text = jsonLd({ name: "</script><script>alert(1)</script>" });
    assert.ok(!text.includes("<"));
    assert.deepEqual(JSON.parse(text), { name: "</script><script>alert(1)</script>" });
  });
});

describe("a paper's structured data", () => {
  const paper: Paper = {
    title: "A New Paper",
    authors: [{ name: "Ada Example" }, { name: "Davin Win Kyi" }, { name: "Grace Example" }],
    blurb: "What the paper is about.",
    venue: "CHI '27 · In submission",
    image: "/assets/figure.png",
    thumb: "/assets/figure-thumb.png",
    links: [
      { label: "PDF", href: "https://example.org/paper.pdf" },
      { label: "arXiv", href: "https://arxiv.org/abs/0000.00000" },
      { label: "DOI", href: "https://doi.org/10.0000/example" },
      { label: "Scholar", href: PROFILES.scholar.href },
    ],
  };
  const article = articleOf(paper, `${SITE_URL}/publications#a-new-paper`);

  test("comes from the paper's own title, summary and figure", () => {
    assert.equal(article["@type"], "ScholarlyArticle");
    assert.equal(article["@id"], `${SITE_URL}/publications#a-new-paper`);
    assert.equal(article.name, "A New Paper");
    assert.equal(article.description, "What the paper is about.");
    assert.deepEqual(article.image, [
      `${SITE_URL}/assets/figure.png`,
      `${SITE_URL}/assets/figure-thumb.png`,
    ]);
  });

  test("lists the authors in order, with Davin Win Kyi pointing to their entry", () => {
    assert.deepEqual(article.author, [
      { "@type": "Person", name: "Ada Example" },
      { "@type": "Person", "@id": PERSON_ID, name: "Davin Win Kyi" },
      { "@type": "Person", name: "Grace Example" },
    ]);
  });

  test("gives a paper that isn't out yet its status, not a venue it hasn't appeared in", () => {
    assert.equal(article.creativeWorkStatus, "In submission");
    assert.equal(article.isPartOf, undefined);
  });

  test("gives a published paper's venue", () => {
    const published = articleOf({ ...paper, venue: "CHI '26" }, "#p");
    assert.deepEqual(published.isPartOf, { "@type": "CreativeWork", name: "CHI '26" });
    assert.equal(published.creativeWorkStatus, undefined);
  });

  test("links the paper by its DOI first, and leaves out Davin Win Kyi's profile links", () => {
    assert.equal(article.url, "https://doi.org/10.0000/example");
    assert.deepEqual(article.sameAs, [
      "https://arxiv.org/abs/0000.00000",
      "https://example.org/paper.pdf",
    ]);
  });

  test("gives a PDF on this site by its full address", () => {
    const hosted = articleOf(
      { ...paper, links: [{ label: "PDF", href: "/papers/A-New-Paper.pdf" }] },
      "#p",
    );
    assert.equal(hosted.url, `${SITE_URL}/papers/A-New-Paper.pdf`);
    assert.equal(hosted.sameAs, undefined);
  });

  test("lists a poster as a document about the paper, not as the paper's own address", () => {
    const poster = { label: "Poster", href: "/posters/A-New-Paper-Poster.pdf" };
    const withPoster = articleOf({ ...paper, links: [...(paper.links ?? []), poster] }, "#p");
    assert.equal(withPoster.url, article.url);
    assert.deepEqual(withPoster.sameAs, article.sameAs);
    assert.deepEqual(withPoster.subjectOf, [
      {
        "@type": "PresentationDigitalDocument",
        name: "A New Paper (poster)",
        url: `${SITE_URL}/posters/A-New-Paper-Poster.pdf`,
        encodingFormat: "application/pdf",
      },
    ]);
    assert.equal(article.subjectOf, undefined);
  });

  test("makes up nothing the page doesn't say: no dates, no venue without one", () => {
    for (const key of ["datePublished", "dateCreated", "dateModified", "publisher"]) {
      assert.equal(article[key], undefined, key);
    }
    const bare = articleOf({ title: "Bare", authors: [{ name: "Davin Win Kyi" }] }, "#b");
    assert.deepEqual(Object.keys(bare).sort(), ["@id", "@type", "author", "name"]);
  });
});

describe("a project's structured data", () => {
  const project: Project = {
    title: "A New Project",
    authors: [{ name: "Ada Example" }, { name: "Davin Win Kyi" }],
    blurb: "What the project is about.",
    topics: "Deep learning · Ordinal regression",
    thumb: "/assets/project-thumb.jpg",
    links: [{ label: "Poster", href: "/posters/A-New-Project-Poster.pdf" }],
  };
  const work = projectWork(project, `${SITE_URL}/projects#a-new-project`) as Node;

  test("comes from what its card shows, with Davin Win Kyi pointing to their entry", () => {
    assert.equal(work["@type"], "CreativeWork");
    assert.equal(work["@id"], `${SITE_URL}/projects#a-new-project`);
    assert.equal(work.name, "A New Project");
    assert.equal(work.description, "What the project is about.");
    assert.deepEqual(work.image, [`${SITE_URL}/assets/project-thumb.jpg`]);
    assert.deepEqual(work.keywords, ["Deep learning", "Ordinal regression"]);
    assert.deepEqual(work.author, [
      { "@type": "Person", name: "Ada Example" },
      { "@type": "Person", "@id": PERSON_ID, name: "Davin Win Kyi" },
    ]);
  });

  test("lists its poster as a document about it, and any other link as its address", () => {
    assert.deepEqual(work.subjectOf, [
      {
        "@type": "PresentationDigitalDocument",
        name: "A New Project (poster)",
        url: `${SITE_URL}/posters/A-New-Project-Poster.pdf`,
        encodingFormat: "application/pdf",
      },
    ]);
    assert.equal(work.url, undefined);
    const code = { label: "Code", href: "https://github.com/example/project" };
    const withCode = projectWork({ ...project, links: [code, ...(project.links ?? [])] }, "#p");
    assert.equal((withCode as Node).url, code.href);
  });

  test("makes up nothing the page doesn't say: no dates, no venue", () => {
    for (const key of ["datePublished", "dateCreated", "dateModified", "publisher", "isPartOf"]) {
      assert.equal(work[key], undefined, key);
    }
    const bare = projectWork({ title: "Bare", authors: [{ name: "Davin Win Kyi" }] }, "#b");
    assert.deepEqual(Object.keys(bare).sort(), ["@id", "@type", "author", "name"]);
  });
});
