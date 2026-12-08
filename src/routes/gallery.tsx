import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Music, Pause, Play, Shuffle, X } from "lucide-react";
import { PERSON_ID, SITE_URL, creditedPhoto } from "@/lib/site";
import { type Photo, photos } from "@/lib/gallery-photos";
// The page's preview image: graduation day with parents, the photo that leads the gallery.
import previewPhoto from "@/assets/gallery/full/graduation-roses.jpg";

export const Route = createFileRoute("/gallery")({
  head: () => ({
    meta: [
      { title: "Gallery — Davin Win Kyi" },
      {
        name: "description",
        content:
          "Photos of Davin Win Kyi with friends, on trips, and everything in between.",
      },
      { property: "og:title", content: "Gallery — Davin Win Kyi" },
      { property: "og:description", content: "Photos of Davin Win Kyi with friends, on trips, and everything in between." },
      { property: "og:image", content: SITE_URL + previewPhoto },
      { name: "twitter:image", content: SITE_URL + previewPhoto },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/gallery` }],
  }),
  component: Gallery,
});

const thumbs = import.meta.glob<string>("/src/assets/gallery/thumb/*.jpg", {
  eager: true,
  query: "?url",
  import: "default",
});
const fulls = import.meta.glob<string>("/src/assets/gallery/full/*.jpg", {
  eager: true,
  query: "?url",
  import: "default",
});

// A photo as the ordering code sees it: its part of the gallery, its set if it has one, and its
// shape (width over height), which decides how wide it is on its row.
type Entry = { id: string; part: string; set?: string; ratio: number };
type RowSizes = { width: number; row: number; gap: number };

// SHUFFLE_SCRIPT runs the source text of the next three functions, so they use nothing from
// outside themselves.

// Each part's photos in a random order (in list order when `random` is false). Photos that share
// a `set` stay together, in list order, and move as one.
function shuffleParts(entries: Entry[], parts: string[], random: boolean): Entry[] {
  return parts.flatMap((part) => {
    const blocks: Entry[][] = [];
    const sets = new Map<string, Entry[]>();
    for (const entry of entries) {
      if (entry.part !== part) continue;
      const set = entry.set ? sets.get(entry.set) : undefined;
      if (set) {
        set.push(entry);
      } else {
        blocks.push([entry]);
        if (entry.set) sets.set(entry.set, blocks[blocks.length - 1]);
      }
    }
    // Fisher–Yates shuffle, so every order is equally likely.
    for (let i = random ? blocks.length - 1 : 0; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [blocks[i], blocks[j]] = [blocks[j], blocks[i]];
    }
    return blocks.flat();
  });
}

// The photo list's width, row height and gap between photos, in pixels.
function rowSizes(list: HTMLElement): RowSizes {
  const style = getComputedStyle(list);
  const row = style.getPropertyValue("--row").trim();
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  return {
    width: list.getBoundingClientRect().width,
    row: parseFloat(row) * (row.endsWith("rem") ? rem : 1),
    gap: parseFloat(style.columnGap) || 0,
  };
}

// Moves each set to a spot in its part where its photos take up as few rows as they can (one,
// when they fit), so they sit side by side. It wraps photos the way the list does: a photo joins
// the current row if it (the row height times its shape) and the gap before it still fit, and
// starts a new row if not. A set that already takes up that few rows stays where it is.
function placeSets(entries: Entry[], { width, row, gap }: RowSizes): Entry[] {
  // A set's photos in different parts are placed as separate sets, each in its own part.
  const sets = new Map<string, Entry>();
  for (const e of entries) {
    if (e.set) sets.set(`${e.part} ${e.set}`, e);
  }
  let order = entries;
  for (const { part, set } of sets.values()) {
    const inSet = (e: Entry) => e.part === part && e.set === set;
    const members = order.filter(inSet);
    const others = order.filter((e) => !inSet(e));
    // How full the current row is before each of the other photos, and after the last one.
    const fill = [0];
    for (const e of others) {
      const used = fill[fill.length - 1];
      const w = row * e.ratio;
      fill.push(used > 0 && used + gap + w <= width ? used + gap + w : w);
    }
    // How many rows the set takes up if it starts on a row that's `used` pixels full. It keeps a
    // pixel to spare, so the browser's rounding can't split the set.
    const rowsTaken = (used: number) => {
      let rows = 1;
      members.forEach((e, i) => {
        const w = row * e.ratio;
        if (used > 0 && used + gap + w > width - 1) {
          if (i > 0) rows++;
          used = w;
        } else {
          used = used > 0 ? used + gap + w : w;
        }
      });
      return rows;
    };
    // The set can go anywhere among the other photos of its part.
    const first = others.findIndex((e) => e.part === part);
    if (first < 0) continue;
    let last = first;
    while (last < others.length && others[last].part === part) last++;
    const spots = Array.from({ length: last - first + 1 }, (_, i) => first + i);
    const fewest = Math.min(...spots.map((k) => rowsTaken(fill[k])));
    const now = order.indexOf(members[0]);
    const together = members.every((e, i) => order[now + i] === e);
    if (together && now >= first && now <= last && rowsTaken(fill[now]) === fewest) continue;
    const best = spots.filter((k) => rowsTaken(fill[k]) === fewest);
    const k = best[Math.floor(Math.random() * best.length)];
    order = [...others.slice(0, k), ...members, ...others.slice(k)];
  }
  return order;
}

// The parts of the gallery, in page order: the `top` photos by number, then the other group
// photos, then the rest. Photos only move around within their part.
const PARTS = ["top1", "top2", "top3", "group", "rest"];
const partOf = (p: Photo) => (p.top ? `top${p.top}` : p.group ? "group" : "rest");

// How many photos load right away: the ones on screen as soon as the page opens (up to about
// eight on a large monitor), the first one first. The rest load as they're scrolled to.
const LOAD_FIRST = 8;

declare global {
  interface Window {
    // The order SHUFFLE_SCRIPT put the photos in, for the app to keep.
    __galleryOrder?: string[];
  }
}

const entryOf = (p: Photo): Entry => ({
  id: p.id,
  part: partOf(p),
  set: p.set,
  ratio: p.width / p.height,
});
const photoById = new Map(photos.map((p) => [p.id, p]));
const photosIn = (ids: string[]) => ids.flatMap((id) => photoById.get(id) ?? []);

// This visit's order: each part shuffled, with sets kept together. On a page rendered ahead of
// time, SHUFFLE_SCRIPT has already shuffled the photos in place and placed the sets, and the app
// keeps that order so nothing moves when it starts. Rendering ahead of time itself keeps the
// list's order.
function pickOrder(): Photo[] {
  const chosen = typeof window === "undefined" ? undefined : window.__galleryOrder;
  if (chosen) {
    const order = photosIn(chosen);
    if (order.length === photos.length) return order;
  }
  const order = shuffleParts(photos.map(entryOf), PARTS, !import.meta.env.SSR);
  return photosIn(order.map((e) => e.id));
}

// Runs on a page rendered ahead of time as soon as the browser has read the photo list, before
// the photos are shown: shuffles each part of the list in place and places the sets for the
// list's width (as the app does), updates which photos load first, and leaves the order for the
// app.
const SHUFFLE_SCRIPT = `(() => {
  const shuffleParts = ${shuffleParts.toString()};
  const rowSizes = ${rowSizes.toString()};
  const placeSets = ${placeSets.toString()};
  const list = document.currentScript.previousElementSibling;
  const items = new Map([...list.children].map((item) => [item.dataset.id, item]));
  const entries = [...items.values()].map((item) => {
    const img = item.querySelector("img");
    return {
      id: item.dataset.id,
      part: item.dataset.part,
      set: item.dataset.set,
      ratio: img.getAttribute("width") / img.getAttribute("height"),
    };
  });
  const order = placeSets(shuffleParts(entries, ${JSON.stringify(PARTS)}, true), rowSizes(list));
  order.forEach(({ id }, i) => {
    const item = items.get(id);
    list.append(item);
    const img = item.querySelector("img");
    img.loading = i < ${LOAD_FIRST} ? "eager" : "lazy";
    img.fetchPriority = i === 0 ? "high" : "auto";
  });
  window.__galleryOrder = order.map(({ id }) => id);
})();`;

const thumbSrc = (p: Photo) => thumbs[`/src/assets/gallery/thumb/${p.id}.jpg`];
const fullSrc = (p: Photo) => fulls[`/src/assets/gallery/full/${p.id}.jpg`];

// Structured data: this page is a gallery of photos of Davin Win Kyi, listing every photo in both
// of its sizes (the preview on the page, the full size in the viewer), each with its description,
// its caption, and who made and is credited for it. "<" is written as an escape so
// nothing in the text can end the script tag early.
const galleryData = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "ImageGallery",
  url: `${SITE_URL}/gallery`,
  name: "Gallery — Davin Win Kyi",
  about: { "@id": PERSON_ID },
  image: photos.flatMap((p) => [
    creditedPhoto(thumbSrc(p), p.alt, p.caption),
    creditedPhoto(fullSrc(p), p.alt, p.caption),
  ]),
}).replace(/</g, "\\u003c");

// "Tokyo Night Story", a 1980s city pop mix from the Vintage J-Pop Station YouTube channel.
const MUSIC_VIDEO_ID = "794-o1fb8no";
const MUSIC_TITLE = "Tokyo Night Story";
const PLAYER_ORIGIN = "https://www.youtube-nocookie.com";

// Player states that YouTube reports.
const YT_PLAYING = 1;
const YT_PAUSED = 2;

// Sends the player a message in the format YouTube's own IFrame API script uses.
function tellPlayer(frame: HTMLIFrameElement | null, message: Record<string, unknown>) {
  frame?.contentWindow?.postMessage(
    JSON.stringify({ ...message, id: 1, channel: "widget" }),
    PLAYER_ORIGIN,
  );
}

const command = (frame: HTMLIFrameElement | null, func: string, args: unknown[] = []) =>
  tellPlayer(frame, { event: "command", func, args });

// Little bars that bounce while the music plays (they hold still for reduced motion).
function SoundBars() {
  return (
    <span aria-hidden className="flex h-3 items-end gap-0.5">
      {[0, 0.3, 0.6].map((delay) => (
        <span
          key={delay}
          className="sound-bar h-full w-[3px] rounded-full bg-foreground/60"
          style={{ animationDelay: `-${delay}s` }}
        />
      ))}
    </span>
  );
}

type MusicState = "off" | "starting" | "playing" | "paused";

// Plays the song from a hidden YouTube player, loaded only once a visitor asks for music and
// controlled by our own play/pause button. Some browsers (Safari, and every browser on iPhone)
// only start sound from a tap on the player itself; there the player shows until the song
// starts, then hides again.
function GalleryMusic() {
  const [state, setState] = useState<MusicState>("off");
  const [needsTap, setNeedsTap] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const wantsMusic = useRef(false);

  // Follow what the player reports, so the button and note always match what you hear.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const frame = frameRef.current;
      if (!frame || event.source !== frame.contentWindow) return;
      let data: { event?: unknown; info?: unknown } | null;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }
      if (!data || typeof data !== "object") return;

      if (data.event === "onReady" && !ready.current) {
        ready.current = true;
        command(frame, "addEventListener", ["onStateChange"]);
        command(frame, "addEventListener", ["onAutoplayBlocked"]);
        if (wantsMusic.current) command(frame, "playVideo");
        return;
      }
      if (data.event === "onAutoplayBlocked") {
        setNeedsTap(true);
        setState("paused");
        return;
      }
      const reported =
        data.event === "onStateChange"
          ? data.info
          : (data.info as { playerState?: unknown } | null | undefined)?.playerState;
      if (reported === YT_PLAYING) {
        wantsMusic.current = true;
        setNeedsTap(false);
        setState("playing");
      } else if (reported === YT_PAUSED) {
        wantsMusic.current = false;
        setState("paused");
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // Once the player's page loads, say hello until it answers, as YouTube's own script does.
  useEffect(() => {
    if (!loaded) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      if (ready.current || ++tries > 40) window.clearInterval(timer);
      else tellPlayer(frameRef.current, { event: "listening" });
    }, 250);
    return () => window.clearInterval(timer);
  }, [loaded]);

  // If the song still hasn't started after a while, show the player so the visitor can start it.
  useEffect(() => {
    if (state !== "starting" || needsTap) return;
    const timer = window.setTimeout(() => {
      setNeedsTap(true);
      setState("paused");
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [state, needsTap]);

  const toggle = () => {
    const play = state === "off" || state === "paused";
    wantsMusic.current = play;
    // The first press loads the player, which starts the song as soon as it's ready.
    if (state !== "off") command(frameRef.current, play ? "playVideo" : "pauseVideo");
    setState(play ? "starting" : "paused");
  };

  const on = state === "starting" || state === "playing";

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          onClick={toggle}
          className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground shadow-soft transition-colors hover:bg-secondary"
        >
          {state === "off" ? (
            <Music className="h-4 w-4" aria-hidden />
          ) : on ? (
            <Pause className="h-4 w-4" aria-hidden />
          ) : (
            <Play className="h-4 w-4" aria-hidden />
          )}
          {state === "off" ? "Play music while you browse" : on ? "Pause music" : "Play music"}
          {state === "off" && (
            <span className="hidden font-normal text-muted-foreground sm:inline">
              · {MUSIC_TITLE}
            </span>
          )}
        </button>

        {/* Says what's playing, since the player itself stays out of sight. */}
        <p className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
          {needsTap ? (
            "Tap play on the video below to start the music."
          ) : state === "starting" ? (
            `Loading ${MUSIC_TITLE}…`
          ) : state === "playing" ? (
            <>
              <SoundBars />
              <span>
                Now playing: <span className="font-medium text-foreground">{MUSIC_TITLE}</span>
                <span className="hidden sm:inline"> · Vintage J-Pop Station</span>
              </span>
            </>
          ) : state === "paused" ? (
            `Paused: ${MUSIC_TITLE}`
          ) : null}
        </p>
      </div>

      {state !== "off" && (
        <div
          inert={!needsTap}
          className={
            needsTap
              ? "mt-3 aspect-video w-full max-w-sm overflow-hidden rounded-xl border border-border bg-black shadow-soft"
              : "pointer-events-none fixed bottom-0 left-0 h-[200px] w-[200px] opacity-0"
          }
        >
          <iframe
            ref={frameRef}
            className="block h-full w-full"
            src={`${PLAYER_ORIGIN}/embed/${MUSIC_VIDEO_ID}?loop=1&playlist=${MUSIC_VIDEO_ID}&playsinline=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`}
            title={`YouTube player for ${MUSIC_TITLE}`}
            tabIndex={needsTap ? undefined : -1}
            allow="autoplay; encrypted-media"
            referrerPolicy="strict-origin-when-cross-origin"
            onLoad={() => setLoaded(true)}
          />
        </div>
      )}
    </div>
  );
}

function Gallery() {
  const [order, setOrder] = useState(pickOrder);
  const [current, setCurrent] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const touchX = useRef<number | null>(null);

  // Before the photos are first shown, move each set to where its photos fit on one row at this
  // width (or on as few rows as they can). On a page rendered ahead of time, SHUFFLE_SCRIPT has
  // done this already, so nothing moves.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const sizes = rowSizes(list);
    setOrder((order) => {
      const placed = placeSets(order.map(entryOf), sizes);
      const moved = placed.some((e, i) => e.id !== order[i].id);
      return moved ? photosIn(placed.map((e) => e.id)) : order;
    });
  }, []);

  // The shuffled order from a page rendered ahead of time is used once; coming back to the
  // gallery later in the same visit shuffles again.
  useEffect(() => {
    delete window.__galleryOrder;
  }, []);

  const step = (delta: number) =>
    setCurrent((i) => (i === null ? i : (i + delta + order.length) % order.length));

  // Open and close the viewer, and keep the page behind it from scrolling.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (current !== null && !dialog.open) dialog.showModal();
    if (current === null && dialog.open) dialog.close();
    document.documentElement.style.overflow = current !== null ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [current]);

  // Load the neighboring photos ahead of time so moving between them feels instant.
  useEffect(() => {
    if (current === null) return;
    for (const d of [-1, 1]) {
      new Image().src = fullSrc(order[(current + d + order.length) % order.length]);
    }
  }, [current, order]);

  const photo = current === null ? null : order[current];

  return (
    <div className="mx-auto max-w-5xl px-5 py-16 md:py-20">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
        Gallery
      </h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground">
        Davin Win Kyi's moments with friends, trips, and everything in between.
      </p>
      <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
        <Shuffle className="h-4 w-4" aria-hidden />
        Refresh the browser to shuffle images!
      </p>
      <GalleryMusic />

      {/* Rows of photos at their natural shapes, each with its caption underneath: each grows in
          proportion to its width. */}
      <ul
        ref={listRef}
        className="mt-10 flex list-none flex-wrap gap-x-2 gap-y-4 p-0 [--row:11rem] after:grow-[999] after:content-[''] sm:[--row:14rem] lg:[--row:17rem]"
      >
        {order.map((p, i) => {
          const ratio = p.width / p.height;
          return (
            <li
              key={p.id}
              data-id={p.id}
              data-part={partOf(p)}
              data-set={p.set}
              className="min-w-0"
              style={{ flexGrow: ratio, flexBasis: `calc(var(--row) * ${ratio})` }}
            >
              {/* The caption sits right under its photo, where Google also reads it as text
                  about the photo. */}
              <figure className="m-0">
                <button
                  type="button"
                  onClick={() => setCurrent(i)}
                  className="group block w-full overflow-hidden rounded-lg bg-secondary"
                  style={{ aspectRatio: `${p.width} / ${p.height}` }}
                >
                  <img
                    src={thumbSrc(p)}
                    alt={p.alt}
                    width={p.width}
                    height={p.height}
                    loading={i < LOAD_FIRST ? "eager" : "lazy"}
                    fetchPriority={i === 0 ? "high" : undefined}
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                </button>
                <figcaption className="mt-1.5 px-0.5 text-xs leading-snug text-muted-foreground sm:text-sm">
                  {p.caption}
                </figcaption>
              </figure>
            </li>
          );
        })}
      </ul>
      {import.meta.env.SSR && <script dangerouslySetInnerHTML={{ __html: SHUFFLE_SCRIPT }} />}

      <dialog
        ref={dialogRef}
        aria-label="Photo viewer"
        onClose={() => setCurrent(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") step(1);
          if (e.key === "ArrowLeft") step(-1);
        }}
        className="m-0 h-dvh max-h-none w-dvw max-w-none bg-transparent p-0 text-white backdrop:bg-black/90"
      >
        {photo && (
          <div
            className="relative flex h-full w-full flex-col items-center justify-center gap-4 px-0 py-16 sm:px-20"
            onClick={(e) => {
              if (e.target === e.currentTarget) dialogRef.current?.close();
            }}
            onTouchStart={(e) => {
              touchX.current = e.touches[0].clientX;
            }}
            onTouchEnd={(e) => {
              if (touchX.current === null) return;
              const dx = e.changedTouches[0].clientX - touchX.current;
              if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
              touchX.current = null;
            }}
          >
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close photo viewer"
              className="absolute right-4 top-4 inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/50 ring-1 ring-white/25 transition-colors hover:bg-black/70"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>

            {/* Fill the space left around the caption and controls, keeping the photo's shape. */}
            <img
              src={fullSrc(photo)}
              alt={photo.alt}
              width={photo.width}
              height={photo.height}
              className="h-auto object-contain sm:rounded-lg"
              style={{
                width: `min(100%, calc((100dvh - 11rem) * ${photo.width / photo.height}))`,
                aspectRatio: `${photo.width} / ${photo.height}`,
              }}
            />
            <p className="px-4 text-center text-sm text-white/80" aria-live="polite">
              {photo.caption} · {current! + 1} of {order.length}
            </p>

            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Previous photo"
              className="absolute left-2 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 ring-1 ring-white/25 transition-colors hover:bg-black/70 sm:left-6"
            >
              <ChevronLeft className="h-6 w-6" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Next photo"
              className="absolute right-2 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 ring-1 ring-white/25 transition-colors hover:bg-black/70 sm:right-6"
            >
              <ChevronRight className="h-6 w-6" aria-hidden />
            </button>
          </div>
        )}
      </dialog>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: galleryData }} />
    </div>
  );
}
