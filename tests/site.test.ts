// Checks the built site (dist/, from `vite build`; `npm test` builds it first) against what it
// promises search engines and link previews:
//   - every page: its title, description, canonical address, Open Graph and X tags, robots tag,
//     content in the HTML itself, and images from real files, with alt text and sizes;
//   - structured data: Davin Win Kyi described once on every page, the same way everywhere, and
//     what each page is (profile, about, gallery, publications, contact);
//   - the sitemap: every page and every image it shows, nothing else, as valid XML;
//   - robots.txt, the portrait's permanent address, the profile links (the LinkedIn address stays
//     in/davin-kyi), and the redirects and headers in vercel.json.
// The expected values are written out here, so a change that breaks one of them fails a test.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { photos } from "../src/lib/gallery-photos.ts";
import { PROFILES } from "../src/lib/links.ts";
import {
  DIST,
  type Node,
  builtPages,
  decode,
  filesIn,
  isBuilt,
  metaValues,
  readBuilt,
  sitemapEntries,
  structuredData,
  tags,
  textOf,
  valuesOf,
  xmlProblems,
} from "./html.ts";

const SITE = "https://davinwinkyi-web.vercel.app";
const PERSON_ID = `${SITE}/#person`;
const WEBSITE_ID = `${SITE}/#website`;
const PORTRAIT_PATH = "/images/davin-win-kyi.jpg";
const PORTRAIT = SITE + PORTRAIT_PATH;
const LINKEDIN = "https://www.linkedin.com/in/davin-kyi/";
const GITHUB = "https://github.com/davin-win-kyi";
const SCHOLAR = "https://scholar.google.com/citations?user=oS2UUosAAAAJ&hl=en";
const PROFILE_URLS = [
  LINKEDIN,
  GITHUB,
  SCHOLAR,
  "https://orcid.org/0009-0006-8030-5024",
  "https://makeabilitylab.cs.washington.edu/member/davinkyi/",
];
const TOPICS = [
  "Human-Computer Interaction",
  "Human-AI Interaction",
  "Artificial Intelligence",
  "Machine Learning",
  "Augmented Reality",
  "Accessibility",
  "Cognitive Accessibility",
  "Personalized User Interfaces",
];
// The site's pages, each one's title, and what its structured data says it is. A page added later
// needs no entry here: it's checked like the others, just without an exact title.
const PAGES: Record<string, { title: string; type: string }> = {
  "/": {
    title: "Davin Win Kyi — CS Researcher at the University of Washington",
    type: "ProfilePage",
  },
  "/about": { title: "About — Davin Win Kyi", type: "AboutPage" },
  "/publications": { title: "Research Publications — Davin Win Kyi", type: "CollectionPage" },
  "/projects": { title: "Projects — Davin Win Kyi", type: "CollectionPage" },
  "/teaching": { title: "Teaching — Davin Win Kyi", type: "WebPage" },
  "/hobbies": { title: "Hobbies — Davin Win Kyi", type: "WebPage" },
  "/gallery": { title: "Gallery — Davin Win Kyi", type: "ImageGallery" },
  "/contact": { title: "Contact — Davin Win Kyi", type: "ContactPage" },
};
const PAGE_TYPES = [
  "WebPage",
  "ProfilePage",
  "AboutPage",
  "CollectionPage",
  "ImageGallery",
  "ContactPage",
];
// What every photo's entry says about its rights, which Google Images can show with it.
const LICENSE = {
  creditText: "Davin Win Kyi",
  copyrightNotice: "© Davin Win Kyi",
  license: `${SITE}/contact#photos`,
  acquireLicensePage: `${SITE}/contact`,
};
const CREATOR = { "@type": "Person", "@id": PERSON_ID, name: "Davin Win Kyi" };
// The papers the homepage shows under "Selected research", in order, by how their titles start.
const SELECTED_RESEARCH = ["PreviewAR", "SonoCraftAR"];

if (!existsSync(join(DIST, "index.html"))) {
  throw new Error("There's no build to check: run `npm test`, which builds the site first.");
}

const pages = builtPages();
const urlOf = (path: string) => (path === "/" ? `${SITE}/` : SITE + path);
const localPath = (url: string) =>
  url.startsWith(`${SITE}/`) ? url.slice(SITE.length) : url.startsWith("/") ? url : undefined;
function pageAt(path: string) {
  const page = pages.find((p) => p.path === path);
  assert.ok(page, `${path} wasn't built`);
  return page;
}
const graphOf = (path: string) => structuredData(pageAt(path).html).nodes;
const nodesOfType = (path: string, type: string) =>
  graphOf(path).filter((node) => node["@type"] === type);
function personOn(path: string) {
  const person = graphOf(path).find((n) => n["@type"] === "Person" && n["@id"] === PERSON_ID);
  assert.ok(person, `${path} doesn't describe Davin Win Kyi`);
  return person;
}
const titleOf = (head: string) =>
  [...head.matchAll(/<title[^>]*>([^<]*)<\/title>/g)].map(([, title]) => decode(title));
function oneMeta(head: string, key: string) {
  const values = metaValues(head, key);
  assert.equal(values.length, 1, `${key}: expected one tag, found ${values.length}`);
  assert.ok(values[0].trim(), `${key} is empty`);
  return values[0];
}
const sitemapXml = readBuilt("sitemap.xml");
const sitemap = sitemapEntries(sitemapXml);
const sitemapImages = (path: string) =>
  sitemap.find((entry) => entry.loc === urlOf(path))?.images ?? [];
const assertLicensed = (photo: Node) => {
  for (const [key, value] of Object.entries(LICENSE)) assert.equal(photo[key], value, key);
  assert.deepEqual(photo.creator, CREATOR);
};

describe("every page", () => {
  test("the site's pages are all built", () => {
    for (const path of Object.keys(PAGES)) pageAt(path);
  });

  for (const page of pages) {
    describe(page.path, () => {
      const url = urlOf(page.path);
      const expected = PAGES[page.path];

      test("has its title", () => {
        const titles = titleOf(page.head);
        assert.equal(titles.length, 1, "one <title>");
        if (expected) assert.equal(titles[0], expected.title);
        else assert.match(titles[0], / — Davin Win Kyi$/);
      });

      test("has a description", () => {
        oneMeta(page.head, "description");
      });

      test("names its canonical address, in full", () => {
        const canonicals = tags(page.head, "link")
          .filter((link) => link.rel === "canonical")
          .map((link) => link.href);
        assert.deepEqual(canonicals, [url]);
      });

      test("has link-preview tags (Open Graph and X)", () => {
        const [title] = titleOf(page.head);
        assert.equal(oneMeta(page.head, "og:title"), title);
        oneMeta(page.head, "og:description");
        assert.equal(oneMeta(page.head, "og:url"), url);
        assert.equal(oneMeta(page.head, "og:type"), "website");
        assert.equal(oneMeta(page.head, "og:site_name"), "Davin Win Kyi");
        const image = oneMeta(page.head, "og:image");
        assert.ok(image.startsWith(`${SITE}/`), `og:image ${image} isn't a full address`);
        assert.ok(isBuilt(localPath(image) ?? ""), `og:image ${image} isn't in the build`);
        oneMeta(page.head, "og:image:alt");
        assert.match(oneMeta(page.head, "twitter:card"), /^summary(_large_image)?$/);
        assert.equal(oneMeta(page.head, "twitter:title"), title);
        oneMeta(page.head, "twitter:description");
        assert.equal(oneMeta(page.head, "twitter:image"), image);
        oneMeta(page.head, "twitter:image:alt");
      });

      test("lets search engines index it and show its images large", () => {
        const robots = [
          ...metaValues(page.head, "robots"),
          ...metaValues(page.head, "googlebot"),
        ].join(",");
        assert.match(robots, /max-image-preview:large/);
        assert.doesNotMatch(robots, /noindex|noimageindex|\bnone\b/);
      });

      test("has its content in the HTML, without needing JavaScript", () => {
        const root = /<div id="root">([\s\S]*)<\/div>/.exec(page.body)?.[1] ?? "";
        assert.match(root, /<h1\b/, "an <h1>");
        assert.ok(textOf(root).length > 200, "the page's text");
      });

      test("shows images from files in the build, each with alt text and a size", () => {
        for (const img of tags(page.body, "img")) {
          assert.ok(img.src, "an <img> has no src");
          const path = localPath(img.src);
          if (path) assert.ok(isBuilt(path), `${img.src} isn't in the build`);
          assert.ok("alt" in img, `${img.src} has no alt (alt="" if it's decorative)`);
          assert.ok(img.width && img.height, `${img.src} has no width and height`);
        }
      });

      test("describes Davin Win Kyi once in structured data, and what the page is", () => {
        const { scripts, nodes } = structuredData(page.html);
        assert.equal(scripts.length, 1, "one structured-data script");
        assert.equal(scripts[0]["@context"], "https://schema.org");
        const people = nodes.filter((node) => node["@type"] === "Person");
        assert.equal(people.length, 1, "one Person");
        assert.deepEqual(people[0], personOn("/"), "the same Person as on the homepage");
        const sites = nodes.filter((node) => node["@type"] === "WebSite");
        assert.equal(sites.length, 1, "one WebSite");
        assert.equal(sites[0]["@id"], WEBSITE_ID);
        const pageNodes = nodes.filter((node) => PAGE_TYPES.includes(node["@type"] as string));
        assert.equal(pageNodes.length, 1, "one node for the page");
        const [node] = pageNodes;
        if (expected) assert.equal(node["@type"], expected.type);
        assert.equal(node.url, url);
        assert.ok(String(node["@id"]).startsWith(url), `@id ${node["@id"]}`);
        assert.equal(
          node.name,
          node["@type"] === "ProfilePage" ? "Davin Win Kyi" : titleOf(page.head)[0],
        );
        assert.deepEqual(node.isPartOf, { "@id": WEBSITE_ID });
        assert.deepEqual(node.about, { "@id": PERSON_ID });
      });

      test("keeps private details out of structured data", () => {
        const { nodes } = structuredData(page.html);
        for (const key of ["email", "telephone", "address", "birthDate", "homeLocation"]) {
          assert.deepEqual(valuesOf(nodes, key), [], key);
        }
      });
    });
  }
});

describe("the homepage", () => {
  test("is Davin Win Kyi's profile page", () => {
    const [profile] = nodesOfType("/", "ProfilePage");
    assert.equal(profile["@id"], `${SITE}/#profilepage`);
    assert.equal(profile.name, "Davin Win Kyi");
    assert.deepEqual(profile.mainEntity, { "@id": PERSON_ID });
  });

  test("describes Davin Win Kyi in full", () => {
    const person = personOn("/");
    assert.equal(person.name, "Davin Win Kyi");
    assert.equal(person.alternateName, "Davin Kyi");
    assert.equal(person.url, `${SITE}/`);
    assert.equal(person.image, PORTRAIT);
    assert.deepEqual(person.affiliation, {
      "@type": "CollegeOrUniversity",
      name: "University of Washington",
      url: "https://www.washington.edu/",
    });
    assert.deepEqual(person.knowsAbout, TOPICS);
    for (const profile of PROFILE_URLS) {
      assert.ok((person.sameAs as string[]).includes(profile), `sameAs is missing ${profile}`);
    }
  });

  test("shows the portrait from its permanent address, credited", () => {
    const page = pageAt("/");
    const img = tags(page.body, "img").find((tag) => tag.src === PORTRAIT_PATH);
    assert.ok(img, `no <img src="${PORTRAIT_PATH}">`);
    assert.match(img.alt, /Davin Win Kyi/);
    assert.ok(img.width && img.height);
    const bytes = readFileSync(join(DIST, PORTRAIT_PATH));
    assert.equal(bytes.readUInt16BE(0), 0xffd8, "the portrait is a JPEG");
    assert.deepEqual(metaValues(page.head, "og:image"), [PORTRAIT]);
    assert.deepEqual(metaValues(page.head, "twitter:image"), [PORTRAIT]);
    assert.ok(sitemapImages("/").includes(PORTRAIT), "the sitemap lists the portrait");
    const [profile] = nodesOfType("/", "ProfilePage");
    const [photo] = nodesOfType("/", "ImageObject");
    assert.equal(photo.contentUrl, PORTRAIT);
    assert.deepEqual(profile.primaryImageOfPage, { "@id": photo["@id"] });
    assertLicensed(photo);
  });

  test("links to the profiles with ordinary links", () => {
    const links = tags(pageAt("/").body, "a").map((a) => a.href);
    for (const profile of [LINKEDIN, GITHUB, SCHOLAR]) assert.ok(links.includes(profile), profile);
  });

  test("shows the selected research as cards: the papers' figures, opening the papers", () => {
    const section =
      /<section[^>]*aria-labelledby="selected-research"[^>]*>([\s\S]*?)<\/section>/.exec(
        pageAt("/").body,
      )?.[1];
    assert.ok(section, "no Selected research section");
    // The same figures as the publications page shows for these papers, in order.
    const figures = tags(section, "img");
    const onPublications = tags(pageAt("/publications").body, "img");
    assert.deepEqual(
      figures.map((img) => img.alt.split(" ")[0]),
      SELECTED_RESEARCH,
    );
    for (const img of figures) {
      assert.ok(
        onPublications.some((figure) => figure.src === img.src && figure.alt === img.alt),
        `${img.src}: not a figure on the publications page`,
      );
      assert.ok(img.width && img.height, `${img.src} has no width and height`);
      assert.ok(isBuilt(img.src), `${img.src} isn't in the build`);
      assert.ok(sitemapImages("/").includes(SITE + img.src), `${img.src} isn't in the sitemap`);
    }
    // Each card opens its paper's PDF, from this site.
    const papers = tags(section, "a")
      .map((a) => a.href)
      .filter((href) => href.endsWith(".pdf"));
    assert.equal(papers.length, SELECTED_RESEARCH.length);
    for (const href of papers) assert.ok(isBuilt(href), `${href} isn't in the build`);
  });
});

describe("the about page", () => {
  test("is about Davin Win Kyi, with the portrait as its credited main photo", () => {
    const [about] = nodesOfType("/about", "AboutPage");
    assert.deepEqual(about.mainEntity, { "@id": PERSON_ID });
    const [photo] = nodesOfType("/about", "ImageObject");
    assert.deepEqual(about.primaryImageOfPage, { "@id": photo["@id"] });
    assertLicensed(photo);
    const img = tags(pageAt("/about").body, "img").find(
      (tag) => SITE + tag.src === photo.contentUrl,
    );
    assert.ok(img, "the photo is on the page");
    assert.match(img.alt, /Davin Win Kyi/);
    assert.ok(sitemapImages("/about").includes(photo.contentUrl as string));
  });
});

describe("the gallery", () => {
  const page = pageAt("/gallery");
  const items = [...page.body.matchAll(/<li[^>]*\bdata-id="([^"]+)"[^>]*>([\s\S]*?)<\/li>/g)];

  test("shows every photo in the photo list in its HTML, with its alt text and size", () => {
    assert.deepEqual(items.map(([, id]) => id).sort(), photos.map((p) => p.id).sort());
    for (const [, id, item] of items) {
      const photo = photos.find((p) => p.id === id)!;
      const [img] = tags(item, "img");
      assert.equal(img.alt, photo.alt, id);
      assert.equal(Number(img.width), photo.width, id);
      assert.equal(Number(img.height), photo.height, id);
      assert.ok(isBuilt(img.src), `${img.src} isn't in the build`);
      assert.match(img.src, new RegExp(`^/assets/davin-win-kyi-${id}-`), "named for Davin Win Kyi");
    }
  });

  test("lists every photo in both sizes, credited, in structured data and the sitemap", () => {
    const [gallery] = nodesOfType("/gallery", "ImageGallery");
    const images = gallery.image as Node[];
    assert.equal(images.length, photos.length * 2);
    const listed = sitemapImages("/gallery");
    for (const image of images) {
      assert.equal(image["@type"], "ImageObject");
      assertLicensed(image);
      assert.ok(isBuilt(localPath(image.contentUrl as string) ?? ""), `${image.contentUrl}`);
      assert.ok(
        listed.includes(image.contentUrl as string),
        `${image.contentUrl} isn't in the sitemap`,
      );
    }
    for (const photo of photos) {
      const own = images.filter((image) =>
        (image.contentUrl as string).includes(`/davin-win-kyi-${photo.id}-`),
      );
      assert.equal(own.length, 2, `${photo.id} in both sizes`);
      for (const image of own) {
        assert.equal(image.description, photo.alt);
        assert.equal(image.caption, photo.caption);
      }
    }
  });
});

describe("the publications page", () => {
  const page = pageAt("/publications");
  const articles = [
    ...page.body.matchAll(/<article[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g),
  ];
  const papers = nodesOfType("/publications", "ScholarlyArticle");

  test("describes every paper it shows, from what it shows", () => {
    assert.ok(articles.length > 0, "papers on the page");
    assert.equal(papers.length, articles.length);
    for (const [, id, article] of articles) {
      const paper = papers.find((p) => p["@id"] === `${SITE}/publications#${id}`);
      assert.ok(paper, `no structured data for #${id}`);
      const title = textOf(/<h2[^>]*>([\s\S]*?)<\/h2>/.exec(article)?.[1] ?? "");
      assert.equal(paper.name, title);
      // The authors as the page lists them: names between commas, "*" marking co-first authors.
      const shown = textOf(/<\/h2>\s*<p[^>]*>([\s\S]*?)<\/p>/.exec(article)?.[1] ?? "")
        .split(", ")
        .map((name) => name.replace(/\*$/, ""));
      const authors = paper.author as Node[];
      assert.deepEqual(
        authors.map((author) => author.name),
        shown,
        `${id}: authors`,
      );
      for (const author of authors) {
        if (author.name === "Davin Win Kyi") assert.equal(author["@id"], PERSON_ID);
        else assert.equal(author["@id"], undefined);
      }
    }
  });

  test("makes up no dates, and doesn't pass profile links off as papers", () => {
    for (const paper of papers) {
      for (const key of ["datePublished", "dateCreated", "dateModified"]) {
        assert.equal(paper[key], undefined, `${paper.name}: ${key}`);
      }
      for (const link of [paper.url, ...((paper.sameAs as string[]) ?? [])]) {
        assert.ok(!PROFILE_URLS.includes(link as string), `${paper.name}: ${link}`);
      }
    }
  });

  test("links each paper by full addresses, and the files it links on this site are built", () => {
    for (const paper of papers) {
      const documents = ((paper.subjectOf as Node[]) ?? []).map((doc) => doc.url as string);
      for (const link of [
        paper.url as string,
        ...((paper.sameAs as string[]) ?? []),
        ...documents,
      ]) {
        if (link === undefined) continue;
        assert.match(link, /^https:\/\//, `${paper.name}: ${link}`);
        const path = localPath(link);
        if (path) assert.ok(isBuilt(path), `${paper.name}: ${link} isn't in the build`);
      }
    }
  });

  test("lists the papers as its parts, and their figures in the sitemap", () => {
    const [collection] = nodesOfType("/publications", "CollectionPage");
    assert.deepEqual(
      (collection.hasPart as Node[]).map((part) => part["@id"]),
      papers.map((paper) => paper["@id"]),
    );
    const listed = sitemapImages("/publications");
    for (const image of papers.flatMap((paper) => (paper.image as string[]) ?? [])) {
      assert.ok(isBuilt(localPath(image) ?? ""), `${image} isn't in the build`);
      assert.ok(listed.includes(image), `${image} isn't in the sitemap`);
    }
  });
});

describe("the projects page", () => {
  const page = pageAt("/projects");
  const cards = [...page.body.matchAll(/<article[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)];
  const works = nodesOfType("/projects", "CreativeWork");

  test("describes every project it shows, from what it shows", () => {
    assert.ok(cards.length > 0, "projects on the page");
    assert.equal(works.length, cards.length);
    for (const [, id, card] of cards) {
      const work = works.find((w) => w["@id"] === `${SITE}/projects#${id}`);
      assert.ok(work, `no structured data for #${id}`);
      assert.equal(work.name, textOf(/<h2[^>]*>([\s\S]*?)<\/h2>/.exec(card)?.[1] ?? ""));
      const shown = textOf(/<\/h2>\s*<p[^>]*>([\s\S]*?)<\/p>/.exec(card)?.[1] ?? "").split(", ");
      assert.deepEqual(
        (work.author as Node[]).map((author) => author.name),
        shown,
        `${id}: authors`,
      );
    }
  });

  test("lists the projects as its parts, with their posters and pictures built", () => {
    const [collection] = nodesOfType("/projects", "CollectionPage");
    assert.deepEqual(
      (collection.hasPart as Node[]).map((part) => part["@id"]),
      works.map((work) => work["@id"]),
    );
    const listed = sitemapImages("/projects");
    for (const work of works) {
      for (const poster of (work.subjectOf as Node[]) ?? []) {
        const url = poster.url as string;
        assert.ok(isBuilt(localPath(url) ?? ""), `${url} isn't in the build`);
      }
      for (const image of (work.image as string[]) ?? []) {
        assert.ok(isBuilt(localPath(image) ?? ""), `${image} isn't in the build`);
        assert.ok(listed.includes(image), `${image} isn't in the sitemap`);
      }
    }
  });

  test("is in the site's menu", () => {
    assert.match(page.body, /aria-label="Main navigation"[\s\S]*?href="\/projects"/);
  });
});

describe("the contact page", () => {
  test("has the photo terms the photos' license points to, and the profile links", () => {
    const { body } = pageAt("/contact");
    assert.match(body, /\bid="photos"/);
    const links = tags(body, "a").map((a) => a.href);
    for (const profile of [LINKEDIN, GITHUB, SCHOLAR]) assert.ok(links.includes(profile), profile);
  });
});

describe("the sitemap", () => {
  test("is valid XML, with the sitemap and image namespaces", () => {
    assert.deepEqual(xmlProblems(sitemapXml), []);
    assert.ok(
      sitemapXml.includes(
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
      ),
    );
  });

  test("lists every page once, by its full address, and nothing else", () => {
    assert.deepEqual(
      sitemap.map((entry) => entry.loc).sort(),
      pages.map((page) => urlOf(page.path)).sort(),
    );
  });

  test("dates pages only with real dates", () => {
    for (const { loc, lastmod } of sitemap) {
      if (!lastmod) continue;
      assert.match(lastmod, /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(Z|[+-]\d{2}:\d{2}))?$/, loc);
      assert.ok(Date.parse(lastmod) <= Date.now(), `${loc}: ${lastmod} is in the future`);
    }
  });

  test("lists each page's images once each, by full address, from files in the build", () => {
    for (const { loc, images } of sitemap) {
      assert.equal(new Set(images).size, images.length, `${loc} lists an image twice`);
      for (const image of images) {
        assert.ok(image.startsWith(`${SITE}/`), image);
        assert.match(image, /\.(jpe?g|png|webp|gif|avif)$/i, image);
        assert.ok(isBuilt(localPath(image) ?? ""), `${image} isn't in the build`);
      }
    }
  });

  test("lists every image a page shows or names, but not decorative ones", () => {
    for (const page of pages) {
      const listed = sitemapImages(page.path);
      for (const img of tags(page.body, "img")) {
        const path = localPath(img.src);
        if (!path) continue;
        const informative = (img.alt ?? "").trim() !== "" && img["aria-hidden"] !== "true";
        if (informative) assert.ok(listed.includes(SITE + path), `${page.path}: ${path} missing`);
      }
      for (const video of tags(page.body, "video")) {
        if (video.poster) assert.ok(listed.includes(SITE + video.poster), video.poster);
      }
      const named = structuredData(page.html).nodes.filter(
        (node) => node["@type"] !== "Person" && node["@type"] !== "WebSite",
      );
      const images = ["contentUrl", "image", "thumbnailUrl"]
        .flatMap((key) => valuesOf(named, key))
        .flat()
        .filter((value): value is string => typeof value === "string");
      for (const image of images) assert.ok(listed.includes(image), `${page.path}: ${image}`);
    }
    const decorative = tags(pageAt("/about").body, "img").filter((img) => img.alt === "");
    assert.ok(decorative.length > 0, "the about page's logos are decorative");
    for (const img of decorative) {
      assert.ok(!sitemapImages("/about").includes(SITE + img.src), `${img.src} is listed`);
    }
  });
});

describe("robots.txt", () => {
  test("lets every crawler in and points to the sitemap", () => {
    const lines = readBuilt("robots.txt")
      .split(/\r?\n/)
      .map((line) => line.trim());
    assert.ok(lines.includes("User-agent: *"));
    assert.ok(lines.includes("Allow: /"));
    assert.ok(lines.includes(`Sitemap: ${SITE}/sitemap.xml`));
    assert.ok(!lines.includes("Disallow: /"));
  });
});

describe("profile links", () => {
  test("the LinkedIn address stays in/davin-kyi", () => {
    assert.equal(PROFILES.linkedin.href, LINKEDIN);
  });

  test("no page or source file links to any other LinkedIn profile", () => {
    const textFiles = (folder: string) =>
      filesIn(folder)
        .filter((file) => /\.(tsx?|jsx?|html|json|css|md|xml|txt)$/.test(file))
        .map((file) => join(folder, file));
    for (const file of [...textFiles("src"), ...textFiles(DIST)]) {
      for (const link of readFileSync(file, "utf8").match(/linkedin\.com\/in\/[\w-]+/g) ?? []) {
        assert.equal(link, "linkedin.com/in/davin-kyi", `${file} links to ${link}`);
      }
    }
  });
});

describe("vercel.json", () => {
  const vercel = JSON.parse(readFileSync("vercel.json", "utf8")) as {
    redirects: { source: string; destination: string; permanent?: boolean }[];
    headers?: { source: string; headers: { key: string; value: string }[] }[];
  };

  test("never tells search engines to stay away", () => {
    for (const rule of vercel.headers ?? []) {
      for (const header of rule.headers) {
        if (header.key.toLowerCase() !== "x-robots-tag") continue;
        assert.doesNotMatch(header.value, /noindex|noimageindex|\bnone\b/i, rule.source);
      }
    }
  });

  test("sends the portrait's old addresses to its permanent one, for good", () => {
    const toPortrait = vercel.redirects.filter((r) => r.destination === PORTRAIT_PATH);
    assert.ok(toPortrait.some((r) => r.source === "/davin-win-kyi.jpg"));
    assert.ok(toPortrait.every((r) => r.permanent === true));
  });

  test("redirects no page, and nothing search engines read", () => {
    const sources = vercel.redirects.map((r) => r.source);
    const read = [...pages.map((p) => p.path), PORTRAIT_PATH, "/sitemap.xml", "/robots.txt"];
    for (const path of read) assert.ok(!sources.includes(path), `${path} is redirected`);
  });
});

describe("the page for missing addresses", () => {
  test("claims no page's address", () => {
    const [head] = readBuilt("404.html").split(/<body\b/i);
    assert.equal(tags(head, "link").filter((link) => link.rel === "canonical").length, 0);
  });
});
