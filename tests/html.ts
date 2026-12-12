// Helpers the tests use to read the built site in dist/. React writes regular HTML, so a few
// regular expressions are enough to read it.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

export const DIST = "dist";

// The text of a file in the build ("sitemap.xml").
export const readBuilt = (path: string) => readFileSync(join(DIST, path), "utf8");

// Whether the build has a file at a path on the site ("/assets/x.jpg").
export function isBuilt(sitePath: string) {
  const file = join(DIST, decodeURIComponent(sitePath));
  return existsSync(file) && statSync(file).isFile();
}

// Every file in a folder, as paths from that folder ("assets/x.jpg").
export function filesIn(folder: string, root = folder): string[] {
  return readdirSync(folder).flatMap((name) => {
    const file = join(folder, name);
    return statSync(file).isDirectory()
      ? filesIn(file, root)
      : [relative(root, file).split("\\").join("/")];
  });
}

export type BuiltPage = { path: string; html: string; head: string; body: string };

// Every page the build rendered ("about.html" is /about), apart from the page for missing ones.
export function builtPages(): BuiltPage[] {
  return filesIn(DIST)
    .filter((file) => file.endsWith(".html") && file !== "404.html")
    .map((file) => {
      const path = file === "index.html" ? "/" : `/${file.replace(/(\/index)?\.html$/, "")}`;
      const html = readBuilt(file);
      const [head, body = ""] = html.split(/<body\b/i);
      return { path, html, head, body };
    })
    .sort((a, b) => a.path.localeCompare(b.path));
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

// HTML text with its character references (&amp;, &#x27;) turned back into characters.
export const decode = (text: string) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    const lower = code.toLowerCase();
    if (lower.startsWith("#x")) return String.fromCodePoint(parseInt(lower.slice(2), 16));
    if (lower.startsWith("#")) return String.fromCodePoint(parseInt(lower.slice(1), 10));
    return ENTITIES[lower] ?? whole;
  });

// The attributes of every <name> tag in some HTML.
export function tags(html: string, name: string): Record<string, string>[] {
  return [...html.matchAll(new RegExp(`<${name}\\b([^>]*)>`, "gi"))].map(([, attributes]) =>
    Object.fromEntries(
      [
        ...attributes.matchAll(/([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g),
      ].map(([, key, double, single, bare]) => [
        key.toLowerCase(),
        decode(double ?? single ?? bare ?? ""),
      ]),
    ),
  );
}

// The contents of a <meta> tag named `key` (by name or property), for every such tag.
export const metaValues = (head: string, key: string) =>
  tags(head, "meta")
    .filter((tag) => tag.name === key || tag.property === key)
    .map((tag) => tag.content ?? "");

// The text in some HTML, as a reader sees it: no tags or comments, spaces collapsed.
export const textOf = (html: string) =>
  decode(html.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]*>/g, ""))
    .replace(/\s+/g, " ")
    .trim();

export type Node = Record<string, unknown>;

// The structured data in a page: every JSON-LD script, parsed, and the nodes in them.
export function structuredData(html: string) {
  const scripts = [
    ...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
  ].map(([, text]) => JSON.parse(text) as Node);
  const nodes = scripts.flatMap((data) =>
    Array.isArray(data["@graph"]) ? (data["@graph"] as Node[]) : [data],
  );
  return { scripts, nodes };
}

// Every value under a key anywhere in some data, however deep.
export function valuesOf(data: unknown, key: string): unknown[] {
  if (Array.isArray(data)) return data.flatMap((item) => valuesOf(item, key));
  if (!data || typeof data !== "object") return [];
  return Object.entries(data).flatMap(([k, value]) => [
    ...(k === key ? [value] : []),
    ...valuesOf(value, key),
  ]);
}

// The sitemap's pages: each address, its last change if given, and its images.
export function sitemapEntries(xml: string) {
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, entry]) => ({
    loc: decode(/<loc>([^<]*)<\/loc>/.exec(entry)?.[1] ?? ""),
    lastmod: /<lastmod>([^<]*)<\/lastmod>/.exec(entry)?.[1],
    images: [...entry.matchAll(/<image:loc>([^<]*)<\/image:loc>/g)].map(([, loc]) => decode(loc)),
  }));
}

// Whether some XML is well-formed as far as a sitemap goes: one declaration first, every tag
// closed in order, and no stray "&" or "<" in text.
export function xmlProblems(xml: string) {
  const problems: string[] = [];
  if (!xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'))
    problems.push("no XML declaration");
  const open: string[] = [];
  const body = xml.replace(/^<\?xml[^>]*\?>/, "");
  for (const [whole, closing, name, selfClosing] of body.matchAll(
    /<(\/?)([\w:.-]+)[^>]*?(\/?)>/g,
  )) {
    if (selfClosing) continue;
    if (!closing) open.push(name);
    else if (open.pop() !== name) problems.push(`${whole} closes the wrong tag`);
  }
  if (open.length) problems.push(`unclosed: ${open.join(", ")}`);
  const text = body.replace(/<[^>]*>/g, "");
  if (/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/i.test(text)) problems.push("a bare & in text");
  if (/[<>]/.test(text)) problems.push("a bare < or > in text");
  return problems;
}
