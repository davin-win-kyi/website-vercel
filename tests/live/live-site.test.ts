// Checks the live site the way a search engine reaches it: robots.txt, the sitemap, every page in
// it (served, indexable, naming its own address), the portrait at its permanent address, and an
// old portrait address redirecting there. Run it after a deploy with `npm run test:live`; it makes
// about a dozen requests, few enough not to look like a flood to Vercel's firewall.
import { test } from "node:test";
import assert from "node:assert/strict";
import { decode, sitemapEntries, tags } from "../html.ts";

const SITE = "https://davinwinkyi-web.vercel.app";

// Fetches an address, failing clearly when Vercel's firewall challenged the request instead.
async function get(url: string, init: RequestInit = {}) {
  const response = await fetch(url, init);
  const mitigated = response.headers.get("x-vercel-mitigated");
  assert.ok(
    !mitigated,
    `Vercel's firewall answered ${url} with a ${mitigated} (check Firewall > Attack Challenge Mode; verified search-engine crawlers are normally let through)`,
  );
  return response;
}

test("robots.txt lets crawlers in and names the sitemap", async () => {
  const response = await get(`${SITE}/robots.txt`);
  assert.equal(response.status, 200);
  const lines = (await response.text()).split(/\r?\n/).map((line) => line.trim());
  assert.ok(lines.includes("User-agent: *"));
  assert.ok(lines.includes("Allow: /"));
  assert.ok(lines.includes(`Sitemap: ${SITE}/sitemap.xml`));
});

test("the sitemap is served as XML, and every page in it is indexable at its own address", async () => {
  const response = await get(`${SITE}/sitemap.xml`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /xml/);
  const entries = sitemapEntries(await response.text());
  assert.ok(entries.length >= 7, `${entries.length} pages`);
  for (const { loc } of entries) {
    const page = await get(loc);
    assert.equal(page.status, 200, loc);
    assert.doesNotMatch(page.headers.get("x-robots-tag") ?? "", /noindex|none/i, loc);
    const [head] = (await page.text()).split(/<body\b/i);
    const canonical = tags(head, "link").find((link) => link.rel === "canonical")?.href;
    assert.equal(canonical, loc, `${loc}: canonical`);
    const robots = tags(head, "meta")
      .filter((meta) => meta.name === "robots")
      .map((meta) => decode(meta.content ?? ""))
      .join(",");
    assert.doesNotMatch(robots, /noindex|none/i, `${loc}: robots`);
  }
});

test("the portrait is at its permanent address", async () => {
  const response = await get(`${SITE}/images/davin-win-kyi.jpg`, { method: "HEAD" });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/jpeg");
});

test("the portrait's old address redirects there, for good", async () => {
  const response = await get(`${SITE}/davin-win-kyi.jpg`, { redirect: "manual" });
  assert.equal(response.status, 308);
  assert.equal(
    new URL(response.headers.get("location") ?? "", SITE).href,
    `${SITE}/images/davin-win-kyi.jpg`,
  );
});
