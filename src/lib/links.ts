export const RESUME_URL = "/resume.pdf";
export const CV_URL = "/CV.pdf";

export const EMAIL = "davin123@cs.washington.edu";

// Davin Win Kyi's profiles on other sites, kept in one place. The links on the pages and the
// structured data telling search engines these profiles belong to the same person (its `sameAs`)
// all come from here. The LinkedIn address must stay in/davin-kyi: it's on resumes already sent.
export const PROFILES = {
  scholar: {
    label: "Google Scholar",
    handle: "Davin Win Kyi",
    href: "https://scholar.google.com/citations?user=oS2UUosAAAAJ&hl=en",
  },
  linkedin: {
    label: "LinkedIn",
    handle: "in/davin-kyi",
    href: "https://www.linkedin.com/in/davin-kyi/",
  },
  github: { label: "GitHub", handle: "davin-win-kyi", href: "https://github.com/davin-win-kyi" },
  orcid: {
    label: "ORCID",
    handle: "0009-0006-8030-5024",
    href: "https://orcid.org/0009-0006-8030-5024",
  },
  makeabilityLab: {
    label: "Makeability Lab",
    handle: "davinkyi",
    href: "https://makeabilitylab.cs.washington.edu/member/davinkyi/",
  },
} as const;

// The profiles linked from the footer, in order.
export const SOCIAL_LINKS = [PROFILES.scholar, PROFILES.linkedin, PROFILES.github];

// Every profile's address, for structured data.
export const PROFILE_URLS: string[] = Object.values(PROFILES).map((profile) => profile.href);
