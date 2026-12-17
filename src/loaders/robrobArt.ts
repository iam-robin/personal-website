import { cp, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Loader } from "astro/loaders";

/**
 * The works for the robin + robot strip on the homepage, from robrob.art/works.json, fetched when the site
 * builds (it rebuilds daily). Each picked work's picture, and its preview loop if it moves, is downloaded and
 * mirrored into src/generated/robrob-art, so Astro optimizes the pictures like any local image and nothing is
 * hotlinked. The last good pick is kept under node_modules/.cache (which survives deploys): if robrob.art can't
 * be reached, the strip shows that; with no pick at all, utils/robrobArt.ts falls back to the hand-picked works.
 *
 * Variety: robrob.art also holds small iterations (two seeds of one flow garden, three blocks from one day), so
 * the newest N would look alike. Each algorithm gets one place, its newest work. An algorithm with a work in the
 * last year of posts gets a second place, for a work in another medium (a plot next to a render), so new work
 * shows more without two seeds of one piece side by side. Works without an algorithm are grouped by the first
 * word of their slug (block-l, block-t, block-z → block).
 */

export const ROBROB_ART = "https://robrob.art";
// ROBROB_ART_FEED points the build at another copy of the feed, e.g. a local robrob.art build; its files
// are then fetched from there too.
const FEED = process.env.ROBROB_ART_FEED ?? `${ROBROB_ART}/works.json`;
const COUNT = 10;
/** An algorithm with a work this close to the newest post counts as recent. */
const RECENT_DAYS = 365;
const DAY = 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 15_000;

const CACHE_DIR = path.join("node_modules", ".cache", "robrob-art");
const PICK_FILE = path.join(CACHE_DIR, "pick.json");
/** The last good pick's files, and the next one's while it downloads. */
const FILES_DIR = path.join(CACHE_DIR, "files");
const NEXT_DIR = path.join(CACHE_DIR, "next");
const OUT_DIR = path.join("src", "generated", "robrob-art");

interface Work {
    slug: string;
    title: string;
    date: string;
    algorithm: string | null;
    medium: string;
    image: { src: string; alt: string };
    video?: string | null;
}

/** One entry of the strip. A type alias: only an alias gets the index signature `parseData` needs. */
export type ArtEntry = {
    id: string;
    title: string;
    alt: string;
    order: number;
    /** File names in src/generated/robrob-art. */
    image: string;
    video: string | null;
};

/** Newest first: one work per series, two for a recent series if they differ in medium. `works` newest
    first, as works.json lists them. */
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
        /^[a-z0-9-]+$/.test(work.slug) &&
        typeof work.title === "string" &&
        typeof work.date === "string" &&
        typeof work.medium === "string" &&
        typeof work.image?.src === "string"
    );
};

/** works.json names its files on robrob.art; with ROBROB_ART_FEED set they come from the feed's host. */
function fileUrl(src: string) {
    return process.env.ROBROB_ART_FEED ? new URL(new URL(src).pathname, FEED).href : src;
}

async function download(url: string, file: string, type: string) {
    const response = await fetch(fileUrl(url), { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const contentType = response.headers.get("content-type") ?? "";
    if (!response.ok) throw new Error(`${url}: ${response.status} ${response.statusText}`);
    if (!contentType.startsWith(type)) throw new Error(`${url}: ${contentType}, not ${type}`);
    await writeFile(path.join(NEXT_DIR, file), Buffer.from(await response.arrayBuffer()));
}

const extension = (url: string, fallback: string) => path.extname(new URL(url).pathname) || fallback;

async function fetchPick(logger: { warn: (message: string) => void }): Promise<ArtEntry[]> {
    const response = await fetch(FEED, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    const { works } = (await response.json()) as { works: unknown[] };

    // Fresh every time: the files are small and few. The last good ones stay until this pick is complete.
    await rm(NEXT_DIR, { recursive: true, force: true });
    await mkdir(NEXT_DIR, { recursive: true });

    const entries: ArtEntry[] = [];
    for (const work of pickVaried(works.filter(isWork))) {
        const image = `${work.slug}${extension(work.image.src, ".webp")}`;
        try {
            await download(work.image.src, image, "image/");
        } catch (error) {
            logger.warn(`Skipping ${work.slug}: ${(error as Error).message}`);
            continue;
        }
        // A loop that fails to download leaves the still.
        let video: string | null = null;
        if (work.video) {
            try {
                video = `${work.slug}${extension(work.video, ".mp4")}`;
                await download(work.video, video, "video/");
            } catch (error) {
                logger.warn(`No loop for ${work.slug}: ${(error as Error).message}`);
                video = null;
            }
        }
        entries.push({ id: work.slug, title: work.title, alt: work.image.alt || work.title, order: entries.length, image, video });
    }

    await rm(FILES_DIR, { recursive: true, force: true });
    await rename(NEXT_DIR, FILES_DIR);
    await writeFile(PICK_FILE, JSON.stringify(entries, null, 2));
    return entries;
}

/** The last good pick, with the entries whose files are still there. */
async function lastPick(): Promise<ArtEntry[]> {
    try {
        const entries = JSON.parse(await readFile(PICK_FILE, "utf-8")) as ArtEntry[];
        const files = new Set(await readdir(FILES_DIR));
        return entries
            .filter((entry) => files.has(entry.image))
            .map((entry) => (entry.video && !files.has(entry.video) ? { ...entry, video: null } : entry));
    } catch {
        return [];
    }
}

/** src/generated is gitignored and starts empty on the build host: mirror the cache into it, and nothing else,
    so stale files aren't re-encoded each build. */
async function mirror() {
    await rm(OUT_DIR, { recursive: true, force: true });
    await mkdir(OUT_DIR, { recursive: true });
    await cp(FILES_DIR, OUT_DIR, { recursive: true }).catch(() => {});
}

export function robrobArtLoader(): Loader {
    return {
        name: "robrob-art",

        async load({ store, logger, parseData }) {
            let entries: ArtEntry[];
            try {
                entries = await fetchPick(logger);
                logger.info(`Picked ${entries.length} works from ${FEED}`);
            } catch (error) {
                entries = await lastPick();
                logger.warn(
                    `${FEED} unreachable (${(error as Error).message}), using ${entries.length ? `the last pick of ${entries.length}` : "the hand-picked works"}.`,
                );
            }
            await mirror();

            store.clear();
            for (const entry of entries) {
                store.set({ id: entry.id, data: await parseData({ id: entry.id, data: entry }) });
            }
        },
    };
}
