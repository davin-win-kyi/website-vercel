import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Mail, Github, Linkedin, GraduationCap, Send } from "lucide-react";
import { z } from "zod";
import { EMAIL } from "@/lib/links";
import { PHOTO_TERMS_ID, SITE_URL } from "@/lib/site";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — Davin Win Kyi" },
      {
        name: "description",
        content: "Get in touch with Davin Win Kyi by email or on LinkedIn, GitHub, and Google Scholar.",
      },
      { property: "og:title", content: "Contact — Davin Win Kyi" },
      { property: "og:description", content: "Get in touch with Davin Win Kyi." },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/contact` }],
  }),
  component: Contact,
});

const channels = [
  { label: "Email", value: EMAIL, href: `mailto:${EMAIL}`, icon: Mail },
  {
    label: "LinkedIn",
    value: "in/davin-kyi",
    href: "https://www.linkedin.com/in/davin-kyi/",
    icon: Linkedin,
  },
  {
    label: "GitHub",
    value: "davin-win-kyi",
    href: "https://github.com/davin-win-kyi",
    icon: Github,
  },
  {
    label: "Google Scholar",
    value: "Davin Win Kyi",
    href: "https://scholar.google.com/citations?user=oS2UUosAAAAJ&hl=en",
    icon: GraduationCap,
  },
];

const contactSchema = z.object({
  name: z.string().trim().min(1, "Please enter your name").max(100),
  email: z.string().trim().email("Please enter a valid email").max(255),
  message: z.string().trim().min(1, "Please enter a message").max(1000),
});

function Contact() {
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const result = contactSchema.safeParse(form);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of result.error.issues) {
        fieldErrors[issue.path[0] as string] = issue.message;
      }
      setErrors(fieldErrors);
      const firstInvalid = ["name", "email", "message"].find((k) => fieldErrors[k]);
      if (firstInvalid) document.getElementById(firstInvalid)?.focus();
      return;
    }
    setErrors({});
    const subject = encodeURIComponent(`Website message from ${result.data.name}`);
    const body = encodeURIComponent(
      `${result.data.message}\n\n— ${result.data.name} (${result.data.email})`,
    );
    window.location.href = `mailto:${EMAIL}?subject=${subject}&body=${body}`;
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-16 md:py-20">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
        Get in Touch
      </h1>

      {/* Form */}
      <form onSubmit={handleSubmit} className="mt-12 space-y-5" noValidate>
        <div>
          <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-foreground">
            Name
          </label>
          <input
            id="name"
            type="text"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            className="w-full rounded-lg border border-input bg-background px-5 py-4 text-base text-foreground outline-none transition-colors focus:border-ring focus:ring-2 focus:ring-ring"
            autoComplete="name"
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? "name-error" : undefined}
          />
          {errors.name && (
            <p id="name-error" className="mt-1.5 text-sm text-destructive">
              {errors.name}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-foreground">
            Email
          </label>
          <input
            id="email"
            type="email"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            className="w-full rounded-lg border border-input bg-background px-5 py-4 text-base text-foreground outline-none transition-colors focus:border-ring focus:ring-2 focus:ring-ring"
            autoComplete="email"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? "email-error" : undefined}
          />
          {errors.email && (
            <p id="email-error" className="mt-1.5 text-sm text-destructive">
              {errors.email}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="message" className="mb-1.5 block text-sm font-medium text-foreground">
            Message
          </label>
          <textarea
            id="message"
            rows={6}
            value={form.message}
            onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
            className="w-full resize-y rounded-lg border border-input bg-background px-5 py-4 text-base text-foreground outline-none transition-colors focus:border-ring focus:ring-2 focus:ring-ring"
            aria-invalid={!!errors.message}
            aria-describedby={errors.message ? "message-error" : undefined}
          />
          {errors.message && (
            <p id="message-error" className="mt-1.5 text-sm text-destructive">
              {errors.message}
            </p>
          )}
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-8 py-4 text-base font-semibold text-primary-foreground shadow-soft transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <Send className="h-4 w-4" aria-hidden />
          Send Message
        </button>
      </form>

      {/* Contact info — fallback channels */}
      <div className="mt-16 border-t border-border pt-10">
        <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
          Or reach me directly
        </h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {channels.map((c) => {
            const Icon = c.icon;
            return (
              <a
                key={c.label}
                href={c.href}
                target={c.href.startsWith("mailto") ? undefined : "_blank"}
                rel="noopener noreferrer"
                className="group flex items-center gap-4 rounded-xl border border-border bg-card p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex h-11 w-11 flex-none items-center justify-center rounded-lg bg-secondary text-foreground">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-foreground">{c.label}</span>
                  <span className="block truncate text-sm text-muted-foreground">{c.value}</span>
                </span>
              </a>
            );
          })}
        </div>
      </div>

      {/* The terms for using the site's photos. Every photo's structured data links here as its
          license, and to this page as the place to ask to use it (creditedPhoto in site.ts). */}
      <div id={PHOTO_TERMS_ID} className="mt-16 border-t border-border pt-10">
        <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
          Using my photos
        </h2>
        <p className="mt-5 text-base leading-relaxed text-muted-foreground">
          The photos on this site are © Davin Win Kyi, all rights reserved. To use one, please ask
          first: send me a message above, saying which photo and how you'd like to use it.
        </p>
      </div>
    </div>
  );
}
