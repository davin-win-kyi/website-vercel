// Tests the build's search-engine step (seo-build.ts) on made-up pages in a temporary folder:
// the sitemap follows the pages by itself (pages and photos added or removed, pages that ask not
// to be indexed), escapes what XML needs escaped, and problems that would break the live site stop
// the build.
import { afterEach, beforeEach, test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { type RenderedPage, finishSeo } from "../seo-build.ts";
import { HOME_PORTRAIT_PATH, PERSON_ID, SITE_URL } from "../src/lib/site.ts";
import { sitemapEntries, xmlProblems } from "./html.ts";

let outDir: string;

// Writes a file into the made-up build.
function addFile(path: string, content: string | Buffer) {
  const file = join(outDir, decodeURIComponent(path));
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}

// The start of a PNG file of some size: all the build reads of an image.
function png(width: number, height: number) {
  const bytes = Buffer.alloc(33);
  bytes.writeUInt32BE(0x89504e47, 0);
  bytes.writeUInt32BE(0x0d0a1a0a, 4);
  bytes.writeUInt32BE(13, 8);
  bytes.write("IHDR", 12);
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  return bytes;
}

const ROBOTS = `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;

beforeEach(() => {
  outDir = mkdtempSync(join(tmpdir(), "seo-build-test-"));
  addFile("/robots.txt", ROBOTS);
  addFile(HOME_PORTRAIT_PATH, png(900, 900));
});
afterEach(() => rmSync(outDir, { recursive: true, force: true }));

type Image = { src: string; alt: string; width?: number; height?: number };
type PageOptions = {
  images?: Image[];
  robots?: string;
  canonical?: string | null;
  data?: Record<string, unknown>[];
};

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

// A page as the build renders it, with the tags every page needs.
function page(path: string, options: PageOptions = {}): RenderedPage {
  const url = path === "/" ? `${SITE_URL}/` : SITE_URL + path;
  const { images = [], robots = "max-image-preview:large", canonical = url, data = [] } = options;
  const title = `Page ${path} — Davin Win Kyi`;
  const preview = SITE_URL + HOME_PORTRAIT_PATH;
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Person", "@id": PERSON_ID, name: "Davin Win Kyi" },
      { "@type": "WebPage", "@id": `${url}#webpage`, url },
      ...data,
    ],
  };
  const head = [
    `<title>${title}</title>`,
    `<meta name="description" content="About ${path}"/>`,
    `<meta name="robots" content="${robots}"/>`,
    `<meta property="og:title" content="${title}"/>`,
    `<meta property="og:description" content="About ${path}"/>`,
    `<meta property="og:url" content="${url}"/>`,
    `<meta property="og:image" content="${preview}"/>`,
    `<meta property="og:image:alt" content="Portrait of Davin Win Kyi"/>`,
    `<meta name="twitter:card" content="summary"/>`,
    `<meta name="twitter:title" content="${title}"/>`,
    `<meta name="twitter:description" content="About ${path}"/>`,
    `<meta name="twitter:image" content="${preview}"/>`,
    ...(canonical ? [`<link rel="canonical" href="${canonical}"/>`] : []),
  ].join("");
  const imgs = images
    .map(({ src, alt, width = 900, height = 900 }) => {
      return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" width="${width}" height="${height}"/>`;
    })
    .join("");
  const body = `<div id="root"><h1>${title}</h1>${imgs}<script type="application/ld+json">${JSON.stringify(graph)}</script></div>`;
  return { path, html: `<!DOCTYPE html><html><head>${head}</head><body>${body}</body></html>` };
}

const PORTRAIT = { src: HOME_PORTRAIT_PATH, alt: "Portrait of Davin Win Kyi" };

// Keeps a test's output quiet, collecting the warnings the step prints (once per test).
const printed = new WeakMap<TestContext, string[]>();
function quiet(t: TestContext) {
  let warnings = printed.get(t);
  if (!warnings) {
    const collected: string[] = [];
    t.mock.method(console, "log", () => {});
    t.mock.method(console, "warn", (message: string) => {
      collected.push(message);
    });
    printed.set(t, (warnings = collected));
  }
  return warnings;
}

// Runs the step and returns the sitemap's pages, and the warnings it printed.
function build(t: TestContext, pages: RenderedPage[]) {
  const printedBefore = quiet(t).length;
  finishSeo(outDir, pages);
  const warnings = quiet(t).slice(printedBefore);
  const xml = readFileSync(join(outDir, "sitemap.xml"), "utf8");
  assert.deepEqual(xmlProblems(xml), []);
  const entries = sitemapEntries(xml);
  const imagesOf = (path: string) =>
    entries
      .find((entry) => entry.loc === (path === "/" ? `${SITE_URL}/` : SITE_URL + path))
      ?.images.map((image) => image.slice(SITE_URL.length));
  return { xml, entries, imagesOf, warnings };
}

// Runs the step expecting it to stop the build with a problem matching `problem`.
function buildFails(t: TestContext, pages: RenderedPage[], problem: RegExp) {
  quiet(t);
  assert.throws(() => finishSeo(outDir, pages), problem);
}

test("lists every page, with the images it shows", (t) => {
  addFile("/assets/photo-a.png", png(800, 600));
  const { entries, imagesOf } = build(t, [
    page("/", { images: [PORTRAIT] }),
    page("/gallery", {
      images: [{ src: "/assets/photo-a.png", alt: "Photo A", width: 800, height: 600 }],
    }),
  ]);
  assert.deepEqual(
    entries.map((entry) => entry.loc),
    [`${SITE_URL}/`, `${SITE_URL}/gallery`],
  );
  assert.deepEqual(imagesOf("/"), [HOME_PORTRAIT_PATH]);
  assert.deepEqual(imagesOf("/gallery"), ["/assets/photo-a.png"]);
});

test("a photo added to a page is listed, and a removed one drops out", (t) => {
  for (const name of ["a", "b", "c"]) addFile(`/assets/photo-${name}.png`, png(900, 900));
  const photo = (name: string) => ({ src: `/assets/photo-${name}.png`, alt: `Photo ${name}` });
  const before = build(t, [
    page("/", { images: [PORTRAIT] }),
    page("/gallery", { images: [photo("a"), photo("b")] }),
  ]);
  assert.deepEqual(before.imagesOf("/gallery"), ["/assets/photo-a.png", "/assets/photo-b.png"]);
  const after = build(t, [
    page("/", { images: [PORTRAIT] }),
    page("/gallery", { images: [photo("b"), photo("c")] }),
  ]);
  assert.deepEqual(after.imagesOf("/gallery"), ["/assets/photo-b.png", "/assets/photo-c.png"]);
});

test("a new page is listed by itself, and a removed one drops out", (t) => {
  const withPage = build(t, [page("/", { images: [PORTRAIT] }), page("/projects")]);
  assert.ok(withPage.entries.some((entry) => entry.loc === `${SITE_URL}/projects`));
  const without = build(t, [page("/", { images: [PORTRAIT] })]);
  assert.ok(!without.entries.some((entry) => entry.loc === `${SITE_URL}/projects`));
});

test("lists the images a page's structured data names, like a paper's figure", (t) => {
  addFile("/assets/figure.png", png(1200, 600));
  const paper = {
    "@type": "ScholarlyArticle",
    name: "A paper",
    image: [`${SITE_URL}/assets/figure.png`],
  };
  const { imagesOf } = build(t, [
    page("/", { images: [PORTRAIT] }),
    page("/publications", { data: [paper] }),
  ]);
  assert.deepEqual(imagesOf("/publications"), ["/assets/figure.png"]);
});

test("leaves out decorative images, and pages that ask not to be indexed", (t) => {
  addFile("/assets/logo.png", png(300, 100));
  const { entries, imagesOf, warnings } = build(t, [
    page("/", { images: [PORTRAIT] }),
    page("/about", { images: [{ src: "/assets/logo.png", alt: "", width: 36, height: 36 }] }),
    page("/drafts", { robots: "noindex" }),
  ]);
  assert.deepEqual(imagesOf("/about"), []);
  assert.ok(!entries.some((entry) => entry.loc === `${SITE_URL}/drafts`));
  assert.ok(warnings.some((warning) => warning.includes("/drafts: asks not to be indexed")));
});

test("escapes characters XML needs escaped", (t) => {
  addFile("/media/a&b.png", png(900, 900));
  const { xml, imagesOf } = build(t, [
    page("/", { images: [PORTRAIT, { src: "/media/a&b.png", alt: "A and B" }] }),
  ]);
  assert.ok(xml.includes("/media/a&amp;b.png"));
  assert.ok(!xml.includes("/media/a&b.png"));
  assert.ok(imagesOf("/")?.includes("/media/a&b.png"));
});

test("warns about an image without alt text, or with the wrong shape", (t) => {
  addFile("/assets/wide.png", png(1600, 900));
  const img = `<img src="/assets/wide.png" width="900" height="900"/>`;
  const noAlt = page("/", { images: [PORTRAIT] });
  noAlt.html = noAlt.html.replace("<h1>", `${img}<h1>`);
  const wrongShape = page("/photos", { images: [{ src: "/assets/wide.png", alt: "Wide" }] });
  const { warnings } = build(t, [noAlt, wrongShape]);
  assert.ok(warnings.some((warning) => warning.includes("has no alt")));
  assert.ok(
    warnings.some((warning) => warning.includes("says 900x900, but the image is 1600x900")),
  );
});

test("stops the build when an image has no file", (t) => {
  const broken = { src: "/assets/missing.jpg", alt: "A missing photo" };
  buildFails(t, [page("/", { images: [PORTRAIT, broken] })], /has no file in the build/);
});

test("stops the build when a page's canonical address is missing or wrong", (t) => {
  buildFails(t, [page("/", { images: [PORTRAIT], canonical: null })], /canonical link should be/);
  buildFails(
    t,
    [page("/", { images: [PORTRAIT] }), page("/about", { canonical: `${SITE_URL}/` })],
    /canonical link should be/,
  );
});

test("stops the build when robots.txt keeps Google out", (t) => {
  addFile("/robots.txt", `User-agent: *\nDisallow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
  buildFails(t, [page("/", { images: [PORTRAIT] })], /keeps Google from/);
});

test("stops the build when robots.txt doesn't name the sitemap", (t) => {
  addFile("/robots.txt", "User-agent: *\nAllow: /\n");
  buildFails(t, [page("/", { images: [PORTRAIT] })], /should have the line "Sitemap:/);
});

test("stops the build when the portrait isn't at its permanent address", (t) => {
  rmSync(join(outDir, HOME_PORTRAIT_PATH));
  buildFails(t, [page("/")], /homepage portrait isn't at/);
});

test("stops the build when a page describes Davin Win Kyi twice", (t) => {
  const twice = page("/", {
    images: [PORTRAIT],
    data: [{ "@type": "Person", "@id": PERSON_ID, name: "Davin Win Kyi" }],
  });
  buildFails(t, [twice], /describes Davin Win Kyi 2 times/);
});

test("stops the build when a page is missing a link-preview tag", (t) => {
  const noPreview = page("/", { images: [PORTRAIT] });
  noPreview.html = noPreview.html.replace(/<meta property="og:image" [^>]*\/>/, "");
  buildFails(t, [noPreview], /needs exactly one non-empty og:image tag/);
});
