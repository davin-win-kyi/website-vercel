import { useMemo } from "react";
import { useMatch } from "@tanstack/react-router";
import { type PageGraphOptions, jsonLd, pageGraph } from "@/lib/seo";

// A page's structured data (JSON-LD; see pageGraph), for the page's own address. It goes in the
// page's markup, where search engines read it just as they do in <head>, so that big lists (the
// gallery's photos, the papers) stay in the page's own code instead of the code every page loads.
// Pass values that don't change between renders (module constants), so it's built only once.
export function StructuredData({ type, page, mainImage, properties, items }: PageGraphOptions) {
  const path = useMatch({ strict: false, select: (match) => match.pathname });
  const json = useMemo(
    () => jsonLd(pageGraph({ path, type, page, mainImage, properties, items })),
    [path, type, page, mainImage, properties, items],
  );
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
