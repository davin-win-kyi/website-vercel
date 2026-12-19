// Who the site is about and where it lives: the facts that page metadata, structured data, the
// sitemap and the build's checks all use (see seo.ts and seo-build.ts). The build config loads
// this file directly, which is why the import below spells out its file extension.
import { PROFILE_URLS } from "./links.ts";

// Where the site is served from, for the places that need full addresses (canonical links, the
// sitemap, link previews, structured data). The build checks that public/robots.txt names it too.
export const SITE_URL = "https://davinwinkyi-web.vercel.app";

// Both names people search for. Titles and descriptions use the full name.
export const FULL_NAME = "Davin Win Kyi";
export const SHORT_NAME = "Davin Kyi";

// Davin Win Kyi in a sentence, where they work, and what they research, for structured data.
export const PERSON_DESCRIPTION =
  "Graduate Computer Science student at the University of Washington working on AR, accessibility, and machine learning.";
export const AFFILIATION = {
  "@type": "CollegeOrUniversity",
  name: "University of Washington",
  url: "https://www.washington.edu/",
};
export const RESEARCH_TOPICS = [
  "Human-Computer Interaction",
  "Human-AI Interaction",
  "Artificial Intelligence",
  "Machine Learning",
  "Augmented Reality",
  "Accessibility",
  "Cognitive Accessibility",
  "Personalized User Interfaces",
];

// Davin Win Kyi's profiles elsewhere, which structured data names as the same person.
export const SAME_AS = PROFILE_URLS;

// Stand for the person and the site in structured data, so every mention points to the same one.
export const PERSON_ID = `${SITE_URL}/#person`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

// The homepage portrait's permanent address. The build saves src/assets/davin-win-kyi.jpg here
// whichever photo it is (vite.config.ts), so replacing that file updates the photo everywhere
// without the address changing, and the build checks the file is there.
export const HOME_PORTRAIT_PATH = "/images/davin-win-kyi.jpg";

// What the two portraits show: their alt text, and the description built into the files. Rewrite
// one whenever its photo is replaced.
export const HOME_PORTRAIT_ALT = `Portrait of ${FULL_NAME} smiling, wearing a headlamp and a navy T-shirt, in front of trees at night`;
export const ABOUT_PORTRAIT_ALT = `${FULL_NAME} wearing a mixed-reality headset in front of a graffiti wall`;

// The section of the contact page with the terms for using the site's photos.
export const PHOTO_TERMS_ID = "photos";

// A photo's entry in structured data: Davin Win Kyi took or made it (as confirmed), is credited
// for it and holds its copyright, which Google Images can show with the photo. Its license is the
// terms on the contact page (all rights reserved), and the contact page is where to ask to use
// it. `path` is the photo's address on the site, as an image import gives it; Google matches the
// entry to the photo by it, and only on a page that shows the photo. `caption` is the photo's
// visible caption, if it has one.
export function creditedPhoto(path: string, description: string, caption?: string) {
  return {
    "@type": "ImageObject",
    contentUrl: SITE_URL + path,
    creator: { "@type": "Person", "@id": PERSON_ID, name: FULL_NAME },
    creditText: FULL_NAME,
    copyrightNotice: `© ${FULL_NAME}`,
    license: `${SITE_URL}/contact#${PHOTO_TERMS_ID}`,
    acquireLicensePage: `${SITE_URL}/contact`,
    description,
    ...(caption ? { caption } : {}),
  };
}
