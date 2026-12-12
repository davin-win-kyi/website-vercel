import { defineConfig, type Plugin, type ViteBuilder } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { TanStackRouterVite } from "@tanstack/router-plugin/vite";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  ABOUT_PORTRAIT_ALT,
  FULL_NAME,
  HOME_PORTRAIT_ALT,
  SITE_URL,
  siteStructuredData,
} from "./src/lib/site.ts";
import { photos } from "./src/lib/gallery-photos.ts";

// The two portraits: the homepage's, then the About page's.
const HOME_PORTRAIT = "src/assets/davin-win-kyi.jpg";
const ABOUT_PORTRAIT = "src/assets/davin-win-kyi-portrait.jpg";

// A source file's path from the project folder ("src/assets/…"), however the build gives it.
const sourcePath = (name: string) => (isAbsolute(name) ? relative(process.cwd(), name) : name);

// Both image files of a gallery photo: the preview size and the full size.
const galleryFiles = (id: string) => [
  `src/assets/gallery/thumb/${id}.jpg`,
  `src/assets/gallery/full/${id}.jpg`,
];

// What each photo shows (its alt text), written into its built file along with the credit.
const PHOTO_DESCRIPTIONS = new Map<string, string>([
  [HOME_PORTRAIT, HOME_PORTRAIT_ALT],
  [ABOUT_PORTRAIT, ABOUT_PORTRAIT_ALT],
  ...photos.flatMap((p) => galleryFiles(p.id).map((file): [string, string] => [file, p.alt])),
]);

// Every gallery photo is Davin Win Kyi's, so each gets the name at the front of its built file
// names ("davin-win-kyi-summit-selfie-….jpg"): Google reads a file name as a hint about the photo.
// Other files keep the usual name. (vercel.json redirects the photos' older, unnamed addresses.)
const NAME_IN_FILES = FULL_NAME.toLowerCase().replace(/\s+/g, "-");
const NAMED_FILES = new Set(photos.flatMap((p) => galleryFiles(p.id)));
// The homepage portrait, the main photo of Davin Win Kyi, keeps one address for good,
// /davin-win-kyi.jpg, whichever photo it is: Google ties what it knows about a photo to its
// address, and a new address with every new photo would start that over. It sits outside
// /assets/, whose files browsers keep for a year without checking back (vercel.json), so a new
// photo shows right away. vercel.json sends the portrait's older addresses here.
const HOME_PORTRAIT_FILE = `${NAME_IN_FILES}.jpg`;
const assetFileNames = (asset: { originalFileNames: string[] }) => {
  const sources = asset.originalFileNames.map(sourcePath);
  if (sources.includes(HOME_PORTRAIT)) return HOME_PORTRAIT_FILE;
  return sources.some((source) => NAMED_FILES.has(source))
    ? `assets/${NAME_IN_FILES}-[name]-[hash][extname]`
    : "assets/[name]-[hash][extname]";
};

const XMP_ID = "http://ns.adobe.com/xap/1.0/\0";

// An XMP block, the standard way photos carry details about themselves, naming Davin Win Kyi as
// the photo's creator (as confirmed) and in its credit line, with a description. Google Images can
// show the creator and credit from it, and all of it stays with the photo if it's copied elsewhere.
// (Built files keep their names when only this changes, so browsers that cached a file before keep
// their copy; the picture itself is the same.)
function xmpBlock(description: string) {
  const text = (value: string) =>
    value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const packet = [
    '<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>',
    '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
    '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
    '<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/">',
    `<dc:creator><rdf:Seq><rdf:li>${text(FULL_NAME)}</rdf:li></rdf:Seq></dc:creator>`,
    `<photoshop:Credit>${text(FULL_NAME)}</photoshop:Credit>`,
    `<dc:description><rdf:Alt><rdf:li xml:lang="x-default">${text(description)}</rdf:li></rdf:Alt></dc:description>`,
    "</rdf:Description>",
    "</rdf:RDF>",
    "</x:xmpmeta>",
    '<?xpacket end="w"?>',
  ].join("");
  const body = new TextEncoder().encode(XMP_ID + packet);
  // A JPEG block: its marker (FF E1), then its length, which counts the two length bytes too.
  const block = new Uint8Array(4 + body.length);
  block.set([0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 0xff]);
  block.set(body, 4);
  return block;
}

// A copy of a JPEG with the XMP block added after its opening blocks (JFIF, EXIF), where photo
// software puts it. The image itself is untouched. Null if the file isn't a JPEG or already has XMP.
function withXmp(jpeg: Uint8Array, description: string) {
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) return null;
  const id = new TextEncoder().encode(XMP_ID);
  let at = 2;
  while (at + 4 <= jpeg.length && jpeg[at] === 0xff && [0xe0, 0xe1].includes(jpeg[at + 1])) {
    if (jpeg[at + 1] === 0xe1 && id.every((byte, k) => jpeg[at + 4 + k] === byte)) return null;
    at += 2 + ((jpeg[at + 2] << 8) | jpeg[at + 3]);
  }
  const block = xmpBlock(description);
  const result = new Uint8Array(jpeg.length + block.length);
  result.set(jpeg.subarray(0, at));
  result.set(block, at);
  result.set(jpeg.subarray(at), at + block.length);
  return result;
}

// Writes the credit and description into the portraits and gallery photos as they're built. The
// photos in src/assets stay as they are.
function photoDetails(): Plugin {
  return {
    name: "photo-details",
    apply: "build",
    applyToEnvironment: (environment) => environment.name === "client",
    generateBundle(_, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type !== "asset" || typeof file.source === "string") continue;
        const description = file.originalFileNames
          .map((name) => PHOTO_DESCRIPTIONS.get(sourcePath(name)))
          .find((found) => found !== undefined);
        if (description === undefined) continue;
        const updated = withXmp(file.source, description);
        if (updated) file.source = updated;
        else this.warn(`photo-details: ${file.fileName} isn't a JPEG or already has details`);
      }
    },
  };
}

// Every page: the files its content comes from, and the images it shows. Both date the page's
// last change. A path ending in "/" stands for every image in that folder (the gallery shows each
// one: the preview size on the page, the full size in the viewer). Files in public/ are served as
// they are; the rest are built. Organization logos are left out: they aren't this site's images.
type SitemapPage = { page: string; sources: string[]; images: string[] };
const SITEMAP_PAGES: SitemapPage[] = [
  { page: "/", sources: ["src/routes/index.tsx"], images: [HOME_PORTRAIT] },
  { page: "/about", sources: ["src/routes/about.tsx"], images: [ABOUT_PORTRAIT] },
  {
    page: "/publications",
    sources: ["src/routes/publications.tsx"],
    // Each paper's card picture, and the full figure it opens.
    images: [
      "src/assets/pub-thumbs/",
      "src/assets/pageassist.png",
      "src/assets/intera11y.png",
      "src/assets/eyeq.jpg",
      "src/assets/previewar.png",
      "src/assets/translatear.png",
      "src/assets/targeted_interaction_agents.png",
      "src/assets/pub-sonocraftar-fig.png",
      "src/assets/pub-taskaudit-fig.jpg",
      "src/assets/pub-romans-fig.png",
    ],
  },
  {
    page: "/teaching",
    sources: [
      "src/routes/teaching.tsx",
      "public/media/teaching-cse473.mp4",
      "public/media/teaching-cse340.mp4",
      "public/media/teaching-cse414.mp4",
    ],
    // The videos' poster frames.
    images: [
      "public/media/teaching-cse473-poster.jpg",
      "public/media/teaching-cse340-poster.jpg",
      "public/media/teaching-cse414-poster.jpg",
    ],
  },
  {
    page: "/hobbies",
    sources: [
      "src/routes/hobbies.tsx",
      "public/media/food.mp4",
      "public/media/snowboarding.mp4",
      "public/media/boxing.mp4",
      "public/media/lifting.mp4",
    ],
    // The videos' poster frames.
    images: [
      "public/media/food-poster.jpg",
      "public/media/snowboarding-poster.jpg",
      "public/media/boxing-poster.jpg",
      "public/media/lifting.jpg",
    ],
  },
  {
    page: "/gallery",
    sources: ["src/routes/gallery.tsx", "src/lib/gallery-photos.ts"],
    images: ["src/assets/gallery/thumb/", "src/assets/gallery/full/"],
  },
  { page: "/contact", sources: ["src/routes/contact.tsx"], images: [] },
];

const git = (...args: string[]) =>
  execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();

// When any of these files last changed: the date of the latest commit that touched them. Undefined
// when that can't be known for sure: no git history, or a shallow clone (as hosts often make)
// whose oldest commit stands in for everything before it, so its date would be wrong.
function lastChanged(paths: string[]) {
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

const escapeXml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

type BuiltFiles = Record<string, { type: string; fileName: string; originalFileNames?: string[] }>;

// The full address of every file this build made from a source file. A built photo's file name
// changes whenever the photo does, so its address can only come from the build's own files.
function builtFiles(bundle: BuiltFiles) {
  return Object.values(bundle).flatMap((file) =>
    file.type === "asset"
      ? (file.originalFileNames ?? []).map((name) => ({
          source: sourcePath(name),
          url: `${SITE_URL}/${file.fileName}`,
        }))
      : [],
  );
}

// Adds to index.html the tags that need a built photo's address: the homepage portrait as the
// preview image, and the structured data saying who the site is about. In the HTML itself, they
// reach search engines and link previews without the site's JavaScript having to run.
function searchTags(): Plugin {
  return {
    name: "search-tags",
    apply: "build",
    applyToEnvironment: (environment) => environment.name === "client",
    transformIndexHtml: {
      order: "post",
      handler(_html, { bundle }) {
        const built = builtFiles(bundle ?? {});
        const portraits = [HOME_PORTRAIT, ABOUT_PORTRAIT].flatMap((source) =>
          built.filter((b) => b.source === source).map((b) => b.url),
        );
        if (portraits.length < 2) {
          console.warn("search-tags: a portrait is missing from the build; tags left out");
          return [];
        }
        const previewImage = { content: portraits[0] };
        return [
          { tag: "meta", attrs: { property: "og:image", ...previewImage }, injectTo: "head" },
          { tag: "meta", attrs: { name: "twitter:image", ...previewImage }, injectTo: "head" },
          {
            tag: "script",
            attrs: { type: "application/ld+json" },
            // "<" is written as an escape so nothing in the data can end the script tag early.
            children: JSON.stringify(siteStructuredData(portraits)).replace(/</g, "\\u003c"),
            injectTo: "head",
          },
        ];
      },
    },
  };
}

// Writes sitemap.xml: every page, when it last changed, and the images on it so Google Images can
// find them (the pages show their images with JavaScript).
function sitemap(): Plugin {
  return {
    name: "sitemap",
    apply: "build",
    applyToEnvironment: (environment) => environment.name === "client",
    generateBundle(_, bundle) {
      const built = builtFiles(bundle);
      const entries = SITEMAP_PAGES.map(({ page, sources, images }) => {
        const urls = images.flatMap((source) => {
          if (source.startsWith("public/")) {
            if (existsSync(source)) return [`${SITE_URL}/${source.slice("public/".length)}`];
            this.warn(`sitemap: ${source} doesn't exist`);
            return [];
          }
          const found = built
            .filter((b) =>
              source.endsWith("/") ? b.source.startsWith(source) : b.source === source,
            )
            .sort((a, b) => a.source.localeCompare(b.source));
          if (!found.length) this.warn(`sitemap: no image built from ${source}`);
          return found.map((b) => b.url);
        });
        const updated = lastChanged([...sources, ...images]);
        return [
          "  <url>",
          `    <loc>${escapeXml(SITE_URL + page)}</loc>`,
          ...(updated ? [`    <lastmod>${updated}</lastmod>`] : []),
          ...urls.map(
            (url) => `    <image:image><image:loc>${escapeXml(url)}</image:loc></image:image>`,
          ),
          "  </url>",
        ];
      });
      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source: [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
          ...entries.flat(),
          "</urlset>",
          "",
        ].join("\n"),
      });
    },
  };
}

// Where the page renderer (src/entry-server.tsx) is built: inside node_modules, so it's never
// deployed or committed.
const RENDERER_DIR = "node_modules/.page-renderer";

// index.html's default title, description and preview tags, which a rendered page replaces with
// its own.
const DEFAULT_HEAD_TAGS =
  /\s*<title>[^<]*<\/title>|\s*<meta\s+(?:name|property)="(?:description|author|og:[^"]+|twitter:[^"]+)"[^>]*>/g;

// Renders every page into its own HTML file (about.html for /about, index.html for /), with the
// page's content and <head> tags, so the HTML the server sends already holds its text and images.
// The browser then runs the app as before, which takes over the page. The plain app is kept as
// 404.html for addresses with no page. Vercel serves /about from about.html (cleanUrls in
// vercel.json), and 404.html with a 404 status.
async function prerenderPages(outDir: string) {
  const shell = readFileSync(join(outDir, "index.html"), "utf8");
  writeFileSync(join(outDir, "404.html"), shell);
  const template = shell.replace(DEFAULT_HEAD_TAGS, "");
  if (!template.includes('<div id="root"></div>')) throw new Error("prerender: no empty #root");
  const entry = readdirSync(RENDERER_DIR).find((file) => /^entry-server\.m?js$/.test(file));
  if (!entry) throw new Error(`prerender: the page renderer wasn't built in ${RENDERER_DIR}`);
  const renderer = await import(pathToFileURL(resolve(RENDERER_DIR, entry)).href);
  for (const path of renderer.pagePaths() as string[]) {
    const { head, body, status } = await renderer.renderPage(path);
    if (status !== 200) throw new Error(`prerender: ${path} rendered with status ${status}`);
    // Replacer functions, so "$" in the page's text is never read as a replacement pattern.
    const html = template
      .replace("</head>", () => `  ${head}\n  </head>`)
      .replace('<div id="root"></div>', () => `<div id="root">${body}</div>`);
    writeFileSync(join(outDir, path === "/" ? "index.html" : `${path.slice(1)}.html`), html);
  }
}

// Standard static Vite + React SPA.
// `bun run build` emits a real dist/index.html plus dist/assets — deployable
// to Netlify, Vercel, GitHub Pages, etc. (no SSR / server runtime required).
export default defineConfig(async ({ command }) => {
  const plugins = [
    TanStackRouterVite({ target: "react", autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    tsConfigPaths(),
    searchTags(),
    sitemap(),
    photoDetails(),
  ];

  // Lovable in-editor preview helpers — loaded ONLY while running the dev
  // server inside the Lovable sandbox. They are never imported during a
  // production build (e.g. on Netlify), so external deploys don't need them.
  if (command === "serve" && process.env.LOVABLE_SANDBOX) {
    try {
      const { hmrGatePlugin } = await import("@lovable.dev/vite-plugin-hmr-gate");
      const { devServerBridgePlugin } = await import(
        "@lovable.dev/vite-plugin-dev-server-bridge"
      );
      plugins.push(hmrGatePlugin(), devServerBridgePlugin());
    } catch {
      // Plugins unavailable outside the Lovable sandbox — safe to ignore.
    }
  }

  return {
    plugins,
    build: { rolldownOptions: { output: { assetFileNames } } },
    // `vite build` builds the app, then the page renderer, then renders every page.
    environments: {
      ssr: {
        build: {
          outDir: RENDERER_DIR,
          emptyOutDir: true,
          copyPublicDir: false,
          rolldownOptions: { input: "src/entry-server.tsx", output: { assetFileNames } },
        },
      },
    },
    builder: {
      async buildApp(builder: ViteBuilder) {
        await builder.build(builder.environments.client);
        await builder.build(builder.environments.ssr);
        const { root, build } = builder.environments.client.config;
        await prerenderPages(resolve(root, build.outDir));
      },
    },
    server: { host: "::", port: 8080, strictPort: true },
  };
});
