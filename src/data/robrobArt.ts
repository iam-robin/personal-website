import { art, type Slide } from "./homeCarousels";

/**
 * The generative art strip on the homepage, fetched from robrob.art when the site builds (it rebuilds daily).
 * robrob.art/works.json lists every work, newest first, with one picture each. The pictures are downloaded and
 * optimized here like any remote image, so the strip never hotlinks. If robrob.art can't be reached, the strip
 * falls back to the hand-picked works in homeCarousels.
 *
 * Variety: robrob.art also holds small iterations (two seeds of one flow garden, three blocks from one day), so
 * the newest N would look alike. Each algorithm gets one place, its newest work. An algorithm I worked on in the
 * last year of posts gets a second place, for a work in another medium (a plot next to a render), so new work
 * shows more without two seeds of one piece side by side. Works without an algorithm are grouped by the first
 * word of their slug (block-l, block-t, block-z → block).
 */

export const ROBROB_ART = "https://robrob.art";
// ROBROB_ART_FEED points the build at another copy of the feed, e.g. a local robrob.art build.
const FEED = process.env.ROBROB_ART_FEED ?? `${ROBROB_ART}/works.json`;
const COUNT = 10;
/** An algorithm with a work this close to the newest post counts as recent. */
const RECENT_DAYS = 365;
const DAY = 24 * 60 * 60 * 1000;
/** Fewer than this many good works and the fallback looks better. */
const MIN = 4;
const TIMEOUT = 10_000;

interface Work {
    slug: string;
    title: string;
    date: string;
    algorithm: string | null;
    medium: string;
    url: string;
    image: { src: string; width: number; height: number; alt: string };
}

/** Newest first: one work per series, two for a recent series if they differ in medium. `works` newest first,
    as works.json lists them. */
export function pickVaried(works: Work[], count = COUNT): Work[] {
    const seriesOf = (work: Work) => work.algorithm ?? work.slug.split("-")[0];
    const newest = Date.parse(works[0]?.date ?? "");
    const recent = new Set(
        works.filter((work) => newest - Date.parse(work.date) <= RECENT_DAYS * DAY).map(seriesOf),
    );
    const media = new Map<string, Set<string>>();
    const picked: Work[] = [];
    for (const work of works) {
        const series = seriesOf(work);
        const shown = media.get(series) ?? new Set<string>();
        const room = recent.has(series) ? 2 : 1;
        if (shown.size >= room || shown.has(work.medium)) continue;
        shown.add(work.medium);
        media.set(series, shown);
        picked.push(work);
        if (picked.length === count) break;
    }
    return picked;
}

const isWork = (value: unknown): value is Work => {
    const work = value as Work;
    return (
        typeof work?.slug === "string" &&
        typeof work.title === "string" &&
        typeof work.date === "string" &&
        typeof work.medium === "string" &&
        typeof work.url === "string" &&
        typeof work.image?.src === "string" &&
        Number.isFinite(work.image.width) &&
        Number.isFinite(work.image.height)
    );
};

/** With ROBROB_ART_FEED set, the pictures come from the same place as the feed: works.json names them on
    robrob.art, where a local build's pictures don't exist yet. */
function picture(src: string) {
    if (!process.env.ROBROB_ART_FEED) return src;
    const url = new URL(src);
    return new URL(url.pathname, FEED).href;
}

/** The picture answers: checked up front, because a remote image that fails later breaks the build. */
async function reachable(url: string) {
    try {
        const response = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(TIMEOUT) });
        return response.ok && (response.headers.get("content-type") ?? "").startsWith("image/");
    } catch {
        return false;
    }
}

async function load(): Promise<Slide[]> {
    try {
        const response = await fetch(FEED, { signal: AbortSignal.timeout(TIMEOUT) });
        if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
        const { works } = (await response.json()) as { works: unknown[] };
        const picked = pickVaried(works.filter(isWork));
        const checked = await Promise.all(picked.map((work) => reachable(picture(work.image.src))));
        const slides: Slide[] = picked
            .filter((_, index) => checked[index])
            .map((work) => ({
                src: picture(work.image.src),
                width: work.image.width,
                height: work.image.height,
                alt: work.image.alt || work.title,
                title: work.title,
                href: work.url,
            }));
        if (slides.length < MIN) throw new Error(`only ${slides.length} works with a picture`);
        return slides;
    } catch (error) {
        console.warn(`[robrob.art] ${FEED} unavailable, using the hand-picked works: ${(error as Error).message}`);
        return art;
    }
}

let cached: Promise<Slide[]> | undefined;
/** Fetched once per build (or dev server start). */
export const getArtSlides = () => (cached ??= load());
