// The build's search-engine step, run once every page is rendered (vite.config.ts): it writes
// sitemap.xml from the pages as built, then checks what search engines will read. Problems that
// would break something (an image address with no file behind it, a page without its canonical
// address or title, invalid structured data, robots.txt shutting crawlers out) stop the build, so
// they never go live; smaller ones are printed as warnings.
//
// Nothing here lists pages or images by hand. Every page the router can render is in the sitemap
// (unless it asks not to be indexed), with the images it shows: <img>s with alt text, video
// posters, and the images its structured data lists (the gallery's full-size photos, the papers'
// figures). New pages, photos and papers are picked up by themselves, and removed ones drop out.
// The build config loads this file directly, so its imports spell out their file extensions.
import type { Plugin } from "vite";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";
import { HOME_PORTRAIT_PATH, PERSON_ID, SITE_URL } from "./src/lib/site.ts";

export type RenderedPage = { path: string; html: string };

// A source file's path from the project folder ("src/assets/…"), however the build gives it.
export const sourcePath = (name: string) =>
  isAbsolute(name) ? relative(process.cwd(), name) : name;

// What the app's build made, for dating pages: each built file's source files, and the modules
// in each code chunk.
const built = {
  sources: new Map<string, string[]>(),
  chunks: [] as { isEntry: boolean; modules: string[] }[],
};

// Notes down what the app's build made (see `built`).
export function recordBuild(): Plugin {
  return {
    name: "seo-record-build",
    apply: "build",
    applyToEnvironment: (environment) => environment.name === "client",
    buildStart() {
      built.sources.clear();
      built.chunks.length = 0;
    },
    generateBundle(_, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type === "asset") {
          built.sources.set(`/${file.fileName}`, (file.originalFileNames ?? []).map(sourcePath));
        } else {
          built.chunks.push({ isEntry: file.isEntry, modules: file.moduleIds });
        }
      }
    },
  };
}

const git = (...args: string[]) =>
  execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();

// When any of these files last changed: the date of the latest commit that touched them. Undefined
// when that can't be known for sure: no git history, or a shallow clone (as hosts often make)
// whose oldest commit stands in for everything before it, so its date would be wrong.
function lastChanged(paths: string[]) {
  if (!paths.length) return undefined;
  try {
    const [commit, date] = git("log", "-1", "--format=%H %cI", "--", ...paths).split(" ");
    if (!date) return undefined;
    if (git("rev-parse", "--is-shallow-repository") === "true") {
      const shallowEnds = readFileSync(git("rev-parse", "--git-path", "shallow"), "utf8");
      if (shallowEnds.includes(commit)) return undefined;
    }
    return date;
  } catch {
    return undefined;
  }
}

// The route file a page comes from, by the router's file naming: "/" is routes/index.tsx, "/a" is
// routes/a.tsx or routes/a/index.tsx, and "/a/b" can also be routes/a.b.tsx.
function routeFile(path: string) {
  const name = path === "/" ? "index" : path.slice(1);
  return [name, `${name}/index`, name.replace(/\//g, ".")]
    .flatMap((base) => [".tsx", ".ts", ".jsx", ".js"].map((ext) => `src/routes/${base}${ext}`))
    .find((file) => existsSync(file));
}

// The files a page is made from: its route file, the modules in the code chunks its page code went
// into (data only that page uses, like the photo list), and the files of its images and videos.
function pageSources(path: string, media: string[]) {
  const route = routeFile(path);
  const modules = route
    ? built.chunks
        .filter((chunk) => !chunk.isEntry)
        .filter((chunk) => chunk.modules.some((id) => sourcePath(id.split("?")[0]) === route))
        .flatMap((chunk) => chunk.modules.map((id) => sourcePath(id.split("?")[0])))
        .filter((file) => file.startsWith("src/") && existsSync(file))
    : [];
  const files = media.flatMap((sitePath) => {
    const sources = built.sources.get(sitePath);
    if (sources?.length) return sources;
    const file = join("public", decodeURIComponent(sitePath));
    return existsSync(file) ? [file] : [];
  });
  return [...new Set([...(route ? [route] : []), ...modules, ...files])];
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (text: string) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    const lower = code.toLowerCase();
    if (lower.startsWith("#x")) return String.fromCodePoint(parseInt(lower.slice(2), 16));
    if (lower.startsWith("#")) return String.fromCodePoint(parseInt(lower.slice(1), 10));
    return ENTITIES[lower] ?? whole;
  });

// The attributes of every <name> tag in some HTML (React's own output, so it's regular).
function tagsIn(html: string, name: string) {
  return [...html.matchAll(new RegExp(`<${name}\\b([^>]*)>`, "gi"))].map(
    ([, attributes]) =>
      Object.fromEntries(
        [
          ...attributes.matchAll(
            /([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g,
          ),
        ].map(([, key, double, single, bare]) => [
          key.toLowerCase(),
          decode(double ?? single ?? bare ?? ""),
        ]),
      ) as Record<string, string>,
  );
}

// The path of an address on this site ("/assets/x.jpg"), or undefined for other sites.
function localPath(url: string) {
  const path = url.startsWith(`${SITE_URL}/`)
    ? url.slice(SITE_URL.length)
    : url.startsWith("/") && !url.startsWith("//")
      ? url
      : undefined;
  return path?.split(/[?#]/)[0];
}

const isImage = (path: string) => /\.(jpe?g|png|webp|gif|avif|svg)$/i.test(path);

// The built file at a path on the site, if there is one.
function builtFile(outDir: string, path: string) {
  const file = join(outDir, decodeURIComponent(path));
  return existsSync(file) && statSync(file).isFile() ? file : undefined;
}

// An image's width and height from its file's header (PNG or JPEG), or undefined.
function imageSize(file: string): [number, number] | undefined {
  const bytes = readFileSync(file);
  if (bytes.length > 24 && bytes.readUInt32BE(0) === 0x89504e47) {
    return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  }
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined;
  let at = 2;
  while (at + 9 < bytes.length) {
    if (bytes[at] !== 0xff) return undefined;
    const marker = bytes[at + 1];
    // The frame header (SOF0–SOF15, except the markers that share its range) holds the size.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return [bytes.readUInt16BE(at + 7), bytes.readUInt16BE(at + 5)];
    }
    at += 2 + bytes.readUInt16BE(at + 2);
  }
  return undefined;
}

// The images structured data lists, apart from the site's and the person's own (the portrait,
// which isn't on every page).
function structuredImages(value: unknown, into: string[]) {
  if (Array.isArray(value)) {
    for (const item of value) structuredImages(item, into);
    return;
  }
  if (!value || typeof value !== "object") return;
  const node = value as Record<string, unknown>;
  if (node["@type"] === "Person" || node["@type"] === "WebSite") return;
  for (const [key, item] of Object.entries(node)) {
    const isImageKey = key === "contentUrl" || key === "image" || key === "thumbnailUrl";
    if (isImageKey && typeof item === "string") into.push(item);
    else if (key === "image" && Array.isArray(item)) {
      for (const one of item) {
        if (typeof one === "string") into.push(one);
        else structuredImages(one, into);
      }
    } else structuredImages(item, into);
  }
}

// Vercel's address patterns (path-to-regexp), as far as vercel.json uses them: plain text,
// ":name(regex)" and ":name" parameters, and "(regex)" groups.
function vercelPattern(source: string) {
  let pattern = "";
  for (let at = 0; at < source.length;) {
    const rest = source.slice(at);
    const parameter = /^:(\w+)(\((?:[^()\\]|\\.)*\))?/.exec(rest);
    const group = /^\((?:[^()\\]|\\.)*\)/.exec(rest);
    if (parameter) {
      pattern += parameter[2] ?? "([^/]+?)";
      at += parameter[0].length;
    } else if (group) {
      pattern += group[0];
      at += group[0].length;
    } else {
      pattern += source[at].replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
      at += 1;
    }
  }
  return new RegExp(`^${pattern}/?$`, "i");
}

// Every file in a folder, as paths on the site ("/assets/x.js").
function sitePaths(outDir: string, folder = outDir): string[] {
  return readdirSync(folder).flatMap((name) => {
    const file = join(folder, name);
    return statSync(file).isDirectory()
      ? sitePaths(outDir, file)
      : [`/${relative(outDir, file).split("\\").join("/")}`];
  });
}

const escapeXml = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

// The paths robots.txt keeps Google out of: the Disallow rules for every crawler ("*") or for
// Google's own (Googlebot, Googlebot-Image).
function blockedForGoogle(robots: string) {
  const blocked: string[] = [];
  let agents: string[] = [];
  let inRules = false;
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key === "user-agent") {
      if (inRules) agents = [];
      inRules = false;
      agents.push(value.toLowerCase());
    } else if (key === "allow" || key === "disallow") {
      inRules = true;
      const forGoogle = agents.some((agent) => agent === "*" || agent.startsWith("googlebot"));
      if (key === "disallow" && value && forGoogle) blocked.push(value);
    }
  }
  return blocked;
}

// Writes sitemap.xml for the rendered pages and checks them (see the top of this file).
export function finishSeo(outDir: string, pages: RenderedPage[]) {
  const errors: string[] = [];
  const warnings: string[] = [];
  const titles = new Map<string, string[]>();
  const descriptions = new Map<string, string[]>();
  const entries: { url: string; lastmod?: string; images: string[] }[] = [];
  // Every image and video a page shows or names (for the redirect check below).
  const usedMedia = new Set<string>();

  const sorted = [...pages].sort((a, b) => a.path.localeCompare(b.path));
  for (const { path, html } of sorted) {
    const where = `${path}:`;
    const url = path === "/" ? `${SITE_URL}/` : SITE_URL + path;
    const [head, body = ""] = html.split(/<body\b/i);
    const meta = tagsIn(head, "meta");
    const values = (key: string) =>
      meta
        .filter((tag) => tag.name === key || tag.property === key)
        .map((tag) => tag.content ?? "");
    const one = (key: string) => {
      const found = values(key);
      if (found.length !== 1 || !found[0].trim()) {
        errors.push(`${where} needs exactly one non-empty ${key} tag (found ${found.length})`);
      }
      return found[0] ?? "";
    };

    // The page's address, title and description, for search results and link previews.
    const canonicals = tagsIn(head, "link")
      .filter((link) => link.rel === "canonical")
      .map((link) => link.href);
    if (canonicals.length !== 1 || canonicals[0] !== url) {
      errors.push(
        `${where} canonical link should be ${url} (found ${canonicals.join(", ") || "none"})`,
      );
    }
    const title = decode(/<title[^>]*>([^<]*)<\/title>/i.exec(head)?.[1] ?? "").trim();
    if (!title) errors.push(`${where} has no <title>`);
    titles.set(title, [...(titles.get(title) ?? []), path]);
    const description = one("description");
    descriptions.set(description, [...(descriptions.get(description) ?? []), path]);
    for (const key of ["og:title", "og:description", "og:image:alt", "twitter:card"]) one(key);
    for (const key of ["twitter:title", "twitter:description", "twitter:image"]) one(key);
    if (one("og:url") !== url) errors.push(`${where} og:url should be ${url}`);
    const previewImage = one("og:image");

    // Whether search engines may index it (and its images), and show its photos large in results.
    const robots = [...values("robots"), ...values("googlebot")].join(",").toLowerCase();
    const indexable = !/\b(noindex|none)\b/.test(robots);
    if (!indexable)
      warnings.push(`${where} asks not to be indexed, so it's left out of the sitemap`);
    if (/\bnoimageindex\b/.test(robots))
      warnings.push(`${where} asks for its images not to be indexed`);
    if (indexable && !robots.includes("max-image-preview:large")) {
      warnings.push(`${where} has no "max-image-preview:large" robots tag (index.html has it)`);
    }

    // Structured data: valid JSON-LD, describing Davin Win Kyi once.
    const nodes: unknown[] = [];
    const scripts = html.matchAll(
      /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
    );
    for (const [, text] of scripts) {
      try {
        const data = JSON.parse(text);
        if (data["@context"] !== "https://schema.org") {
          errors.push(`${where} structured data without "@context": "https://schema.org"`);
        }
        nodes.push(...(Array.isArray(data["@graph"]) ? data["@graph"] : [data]));
      } catch (error) {
        errors.push(`${where} structured data isn't valid JSON: ${(error as Error).message}`);
      }
    }
    const people = nodes.filter(
      (node) =>
        (node as Record<string, unknown>)["@type"] === "Person" &&
        (node as Record<string, unknown>)["@id"] === PERSON_ID,
    ).length;
    if (people > 1)
      errors.push(`${where} describes Davin Win Kyi ${people} times in structured data`);
    if (people === 0) warnings.push(`${where} has no structured data (add <StructuredData>)`);

    // Images: every address must have a file behind it; informative ones go in the sitemap.
    const images: string[] = [];
    const media: string[] = [];
    for (const img of tagsIn(body, "img")) {
      const imgPath = img.src ? localPath(img.src) : undefined;
      if (!img.src) errors.push(`${where} an <img> has no src (alt "${img.alt ?? ""}")`);
      if (!("alt" in img))
        warnings.push(`${where} <img src="${img.src}"> has no alt (alt="" if decorative)`);
      if (!img.width || !img.height)
        warnings.push(`${where} <img src="${img.src}"> has no width and height`);
      if (!imgPath) continue;
      const file = builtFile(outDir, imgPath);
      if (!file) {
        errors.push(`${where} <img src="${img.src}"> has no file in the build`);
        continue;
      }
      media.push(imgPath);
      if (!(img.alt ?? "").trim() || img["aria-hidden"] === "true") continue;
      images.push(imgPath);
      // An informative image's width and height should have the photo's shape (decorative ones,
      // like the logos in fixed boxes, can differ).
      const size = imageSize(file);
      const [width, height] = [Number(img.width), Number(img.height)];
      if (size && width && height && Math.abs(width / height / (size[0] / size[1]) - 1) > 0.02) {
        warnings.push(
          `${where} <img src="${img.src}"> says ${width}x${height}, but the image is ${size[0]}x${size[1]}`,
        );
      }
    }
    for (const video of tagsIn(body, "video")) {
      if (video.poster) images.push(video.poster);
      if (video.src) media.push(video.src);
    }
    for (const source of tagsIn(body, "source")) if (source.src) media.push(source.src);
    const listed: string[] = [];
    structuredImages(nodes, listed);
    images.push(...listed);
    const previewPath = localPath(previewImage);
    if (previewPath && !builtFile(outDir, previewPath)) {
      errors.push(`${where} og:image ${previewImage} has no file in the build`);
    }

    const pagePaths = [
      ...new Set(images.flatMap((image) => localPath(image) ?? []).filter(isImage)),
    ];
    for (const image of pagePaths) {
      if (!builtFile(outDir, image))
        errors.push(`${where} image ${image} has no file in the build`);
    }
    const mediaPaths = [...new Set([...media, ...pagePaths].flatMap((m) => localPath(m) ?? []))];
    for (const used of [...mediaPaths, ...(previewPath ? [previewPath] : [])]) usedMedia.add(used);
    if (indexable) {
      entries.push({
        url,
        lastmod: lastChanged(pageSources(path, mediaPaths)),
        images: pagePaths.map((image) => SITE_URL + image),
      });
    }
  }

  // Titles and descriptions should tell pages apart.
  for (const [kind, seen] of [
    ["title", titles],
    ["description", descriptions],
  ] as const) {
    for (const [text, paths] of seen) {
      if (paths.length > 1) warnings.push(`${paths.join(", ")} share the ${kind} "${text}"`);
    }
  }

  // The homepage portrait must be at its permanent address.
  if (!builtFile(outDir, HOME_PORTRAIT_PATH)) {
    errors.push(`the homepage portrait isn't at ${HOME_PORTRAIT_PATH} (vite.config.ts)`);
  }

  // robots.txt must point crawlers to the sitemap and let Google reach every page and image in it.
  const robotsFile = builtFile(outDir, "/robots.txt");
  const sitemapUrl = `${SITE_URL}/sitemap.xml`;
  if (!robotsFile) errors.push("robots.txt is missing (public/robots.txt)");
  else {
    const robots = readFileSync(robotsFile, "utf8");
    const sitemapLines = robots.split(/\r?\n/).map((line) => line.trim().toLowerCase());
    if (!sitemapLines.includes(`sitemap: ${sitemapUrl}`.toLowerCase())) {
      errors.push(`robots.txt should have the line "Sitemap: ${sitemapUrl}"`);
    }
    const listed = entries.flatMap((entry) => [entry.url, ...entry.images]);
    for (const rule of blockedForGoogle(robots)) {
      const kept = listed.filter((address) => (localPath(address) ?? "").startsWith(rule));
      if (kept.length) {
        const some = kept.slice(0, 3).join(", ");
        errors.push(
          `robots.txt "Disallow: ${rule}" keeps Google from ${kept.length} pages and images in the sitemap (${some}…)`,
        );
      }
    }
  }

  // vercel.json must not tell search engines to stay away, or redirect away a page or a file the
  // site uses. Images no page uses don't count, like a photo taken out of the gallery whose files
  // are still in its folder (built under their old names, which vercel.json may redirect).
  const vercel = (
    existsSync("vercel.json") ? JSON.parse(readFileSync("vercel.json", "utf8")) : {}
  ) as {
    redirects?: { source: string }[];
    headers?: { source: string; headers: { key: string; value: string }[] }[];
  };
  for (const rule of vercel.headers ?? []) {
    for (const header of rule.headers) {
      const robotsHeader = header.key.toLowerCase() === "x-robots-tag";
      if (robotsHeader && /\b(noindex|noimageindex|none)\b/i.test(header.value)) {
        errors.push(`vercel.json sends "X-Robots-Tag: ${header.value}" for ${rule.source}`);
      }
    }
  }
  const served = [
    ...pages.map((page) => page.path),
    ...sitePaths(outDir).filter((path) => !isImage(path) || usedMedia.has(path)),
  ];
  for (const redirect of vercel.redirects ?? []) {
    const pattern = vercelPattern(redirect.source);
    const caught = served.filter((path) => pattern.test(path));
    if (caught.length) {
      errors.push(
        `vercel.json redirect ${redirect.source} catches ${caught.slice(0, 3).join(", ")}`,
      );
    }
  }

  if (!entries.length) errors.push("no pages to put in the sitemap");
  const imageCount = entries.reduce((total, entry) => total + entry.images.length, 0);
  writeFileSync(
    join(outDir, "sitemap.xml"),
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
      ...entries.flatMap(({ url, lastmod, images }) => [
        "  <url>",
        `    <loc>${escapeXml(url)}</loc>`,
        ...(lastmod ? [`    <lastmod>${lastmod}</lastmod>`] : []),
        ...images.map(
          (image) => `    <image:image><image:loc>${escapeXml(image)}</image:loc></image:image>`,
        ),
        "  </url>",
      ]),
      "</urlset>",
      "",
    ].join("\n"),
  );

  console.log(`seo: sitemap.xml lists ${entries.length} pages and ${imageCount} images`);
  for (const warning of warnings) console.warn(`seo warning: ${warning}`);
  if (errors.length) {
    throw new Error(`seo: ${errors.length} problem(s) found:\n- ${errors.join("\n- ")}`);
  }
}
