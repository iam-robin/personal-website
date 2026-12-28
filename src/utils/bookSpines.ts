/**
 * Designs each book's spine like a real one, from what the books export
 * already has: title, authors, page count, spine and text colour, and the
 * cover image, which is read here at build time for a second colour.
 *
 * Every book gets one of a few spine recipes, seeded from its id so it never
 * changes between builds. Type is sized to fit the spine; volumes of a series
 * share a recipe, a size and the room at the foot (and in books.ts a height
 * and a spine colour). Sizes are fractions of --shelf-h, like the shelf's
 * other ratios (see books.ts). The look itself is SpineFace.astro.
 */
import sharp from "sharp";
import { hexToOklab, normaliseHex } from "./paper";
import { createSeededRandom } from "./seededRandom";
import type { BookFormat } from "./books";

/** Spine layouts, each after a kind of spine you find on a real shelf. */
export type Recipe =
    | "condensed" // author in spaced caps at one end, title in tall narrow caps at the other
    | "serif" // literary: author in italic, then the title, as one phrase
    | "spaced" // a light, wide, tracked title, like a design book
    | "grotesk" // title first, author after, both in a plain sans
    | "twotone" // a block of a second colour from the cover holds the author
    | "italic" // loud heavy italic caps
    | "mono" // my typewriter mono, with the author
    | "stack"; // a fat book with its title set across, word under word

export interface SpineDesign {
    recipe: Recipe;
    /** Reads bottom to top, the German way. English spines read down. */
    up: boolean;
    /** The spine title without its volume number. */
    lineTitle: string;
    volume: string | null;
    /** Surnames, as a spine prints them. */
    authorShort: string;
    showAuthor: boolean;
    titleSize: number;
    authorSize: number;
    titleLines: 1 | 2;
    headSize: number;
    /** How many marks the foot has room for. A series leaves the same room on every volume. */
    footMarks: number;
    stackWords: string[];
    stackSize: number;
    hardcover: boolean;
    /** A second colour from the cover, readable on the spine. */
    accent: string | null;
    /** A large second colour from the cover, for two-tone spines. */
    block: string | null;
    blockText: string | null;
    /** How much light and shade show, 0.3 to 1: on a light spine, shade reads as dirt. */
    shade: number;
    /** Books of one series share a recipe and a type size. */
    series: string | null;
}

/** What a spine is designed from: a ShelfBook, plus its cover file. */
export interface SpineSource {
    id: string;
    title: string;
    spineTitle: string;
    authors: string;
    pages: number | null;
    thicknessRatio: number;
    heightRatio: number;
    spineColor: string;
    textColor: string;
    favourite: boolean;
    note: string | null;
    format: BookFormat;
    coverFile: string | null;
    /** A recipe I picked by hand, `spine_recipe` in the vault. */
    recipe: string | null;
}

/* ---------- Language, volumes, authors ---------- */

/* A guess from the title: umlauts and a few small words. Misses read down. */
const GERMAN =
    /[äöüßë]|\b(der|die|das|den|dem|des|und|ein|eine|kein|nicht|mehr|ist|im|vom|zum|zur|über|aller|wie|geht|es|dir|am|auf|aus|bei|mit|roman)\b|(kunst|kunft|schuh)\b/i;

const VOLUME = /[,:]?\s*(?:vol\.?|volume|part|band|bd\.)\s*(\d+)\s*$/i;

type Titled = Pick<SpineSource, "title" | "spineTitle">;

function splitVolume(source: Titled): { lineTitle: string; volume: string | null } {
    const full = source.title.match(/(?:vol\.?|volume|part|band|bd\.)\s*(\d+)/i);
    const lineTitle = source.spineTitle.replace(VOLUME, "").trim();
    return { lineTitle: lineTitle || source.spineTitle, volume: full?.[1] ?? null };
}

/** Surnames, the way a spine prints them; the first one alone if that's long. */
function surnames(authors: string): string {
    if (/^the\s/i.test(authors)) return authors;
    const names = authors
        .split(" & ")
        .map((name) => name.trim().split(/\s+/).pop() ?? "")
        .filter(Boolean);
    const all = names.join(" & ");
    return all.length > 14 && names.length > 1 ? names[0] : all;
}

/* ---------- Colours from the cover ---------- */

type Lab3 = [number, number, number];

const distance = (a: Lab3, b: Lab3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const chroma = (c: Lab3) => Math.hypot(c[1], c[2]);
const lab = (hex: string) => hexToOklab(normaliseHex(hex)) as Lab3;
const toHex = (rgb: number[]) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

type Palette = { hex: string; lab: Lab3; share: number }[];

/** The cover's main colours, coarsely binned in Oklab, biggest first. */
async function coverPalette(file: string): Promise<Palette | null> {
    try {
        const { data } = await sharp(file)
            .resize(24, 36, { fit: "fill" })
            .removeAlpha()
            .raw()
            .toBuffer({ resolveWithObject: true });
        const bins = new Map<string, { sum: number[]; count: number }>();
        for (let i = 0; i < data.length; i += 3) {
            const rgb = [data[i], data[i + 1], data[i + 2]];
            const [L, a, b] = hexToOklab(toHex(rgb));
            const key = `${Math.round(L / 0.09)}:${Math.round(a / 0.045)}:${Math.round(b / 0.045)}`;
            const bin = bins.get(key) ?? { sum: [0, 0, 0], count: 0 };
            bin.sum = bin.sum.map((v, j) => v + rgb[j]);
            bin.count++;
            bins.set(key, bin);
        }
        const pixels = data.length / 3;
        return [...bins.values()]
            .map((bin) => {
                const hex = toHex(bin.sum.map((v) => v / bin.count));
                return { hex, lab: lab(hex), share: bin.count / pixels };
            })
            .sort((a, b) => b.share - a.share);
    } catch {
        // A cover that can't be read just means no second colour.
        return null;
    }
}

type Colours = Pick<SpineDesign, "accent" | "block" | "blockText">;

function pickColours(palette: Palette | null, spine: string, text: string): Colours {
    if (!palette) return { accent: null, block: null, blockText: null };
    const spineLab = lab(spine);
    const textLab = lab(text);

    // Vivid, not the spine, not the title colour, and readable on the spine.
    // Light spines need more: a mid tone on yellow or cream reads as a smudge.
    const contrast = spineLab[0] > 0.75 ? 0.5 : 0.38;
    const accent = palette
        .filter(
            (c) =>
                c.share >= 0.02 &&
                chroma(c.lab) >= 0.06 &&
                distance(c.lab, spineLab) >= 0.16 &&
                distance(c.lab, textLab) >= 0.1 &&
                Math.abs(c.lab[0] - spineLab[0]) >= contrast,
        )
        .sort((a, b) => chroma(b.lab) * Math.sqrt(b.share) - chroma(a.lab) * Math.sqrt(a.share))[0];

    // Big enough to be a cover colour, different enough to be a second one,
    // and either the spine or the title colour reads on it.
    const block = palette.find((c) => c.share >= 0.1 && distance(c.lab, spineLab) >= 0.18 && chroma(c.lab) >= 0.03);
    const blockText = block
        ? [text, spine]
              .map((hex) => ({ hex, gap: Math.abs(lab(hex)[0] - block.lab[0]) }))
              .sort((a, b) => b.gap - a.gap)
              .find((option) => option.gap >= 0.3)?.hex ?? null
        : null;

    return { accent: accent?.hex ?? null, block: blockText ? block!.hex : null, blockText };
}

/* ---------- Fitting type to a spine ---------- */

const MIN_TITLE = 10.5 / 352;
const MIN_AUTHOR = 8.5 / 352;
/* Quiet on purpose: a real shelf has a few loud spines among many calm
   ones, not a wall of them. About 17px on a desktop shelf. */
const MAX_TITLE = 0.05;

/** The share of the spine the two-tone block takes, from the head. Keep in sync with SpineFace. */
const TWOTONE_ZONE = 0.36;

type LineRecipe = Exclude<Recipe, "stack">;

interface Spec {
    /** Average advance per character in em, tracking included. */
    title: number;
    /** Largest title size as a share of the thickness. */
    thick: number;
    author: number;
    /** Author size relative to the title; otherwise a fixed small size. */
    rel?: number;
    upper?: boolean;
    /** How often it comes up. 0: only when I pick it by hand. */
    weight: number;
}

/* Advances measured in the browser on the real titles (median to 90th
   percentile), rounded up. Change a face in SpineFace, measure again. */
const SPECS: Record<LineRecipe, Spec> = {
    condensed: { title: 0.49, thick: 0.56, author: 0.87, upper: true, weight: 3 },
    serif: { title: 0.52, thick: 0.48, author: 0.52, rel: 0.62, weight: 3 },
    spaced: { title: 1.02, thick: 0.4, author: 0.84, upper: true, weight: 2 },
    grotesk: { title: 0.5, thick: 0.48, author: 0.6, rel: 0.58, weight: 2 },
    twotone: { title: 0.48, thick: 0.46, author: 0.87, weight: 2 },
    italic: { title: 0.58, thick: 0.54, author: 0.86, upper: true, weight: 0 },
    mono: { title: 0.61, thick: 0.44, author: 0.61, rel: 0.72, weight: 1 },
};

const LINE_RECIPES = Object.keys(SPECS) as LineRecipe[];

interface Fit {
    titleSize: number;
    authorSize: number;
    titleLines: 1 | 2;
    showAuthor: boolean;
}

const FALLBACK: Fit = { titleSize: MIN_TITLE, authorSize: MIN_AUTHOR, titleLines: 1, showAuthor: false };

function fitLine(recipe: LineRecipe, title: string, author: string, t: number, available: number): Fit | null {
    const spec = SPECS[recipe];
    // Advances are averages; wide letters (MOONBOUND) need a little air.
    const length = available * 0.96;
    const nT = title.length;

    const tryFit = (withAuthor: boolean): Fit | null => {
        const nA = withAuthor ? author.length : 0;
        let titleSize: number;
        let authorSize: number;
        if (recipe === "twotone") {
            // The author sits in the block, the title in the rest.
            authorSize = Math.max(MIN_AUTHOR, Math.min(t * 0.24, 0.03));
            if (withAuthor && nA * spec.author * authorSize > length * TWOTONE_ZONE * 0.9) return null;
            const room = length * (withAuthor ? 1 - TWOTONE_ZONE - 0.06 : 0.9);
            titleSize = Math.min(t * spec.thick, room / (nT * spec.title), MAX_TITLE);
        } else if (spec.rel) {
            const per = nT * spec.title + (nA ? nA * spec.author * spec.rel + 0.9 : 0);
            titleSize = Math.min(t * spec.thick, length / per, MAX_TITLE);
            authorSize = Math.max(MIN_AUTHOR, titleSize * spec.rel);
        } else {
            authorSize = Math.max(MIN_AUTHOR, Math.min(t * 0.24, 0.03));
            const authorLength = nA ? nA * spec.author * authorSize + 0.05 : 0;
            titleSize = Math.min(t * spec.thick, (length - authorLength) / (nT * spec.title), MAX_TITLE);
        }
        if (titleSize >= MIN_TITLE) return { titleSize, authorSize, titleLines: 1, showAuthor: withAuthor };

        // Two lines across a thick spine before giving up on the author.
        const two = Math.min(t * spec.thick * 0.46, titleSize * 2 * 0.86, MAX_TITLE);
        if (two >= MIN_TITLE && nT > 12) {
            const twoAuthor = spec.rel ? Math.max(MIN_AUTHOR, two * spec.rel) : authorSize;
            return { titleSize: two, authorSize: twoAuthor, titleLines: 2, showAuthor: withAuthor };
        }
        return null;
    };
    return (author ? tryFit(true) : null) ?? tryFit(false);
}

function fitStack(title: string, t: number): { words: string[]; size: number } | null {
    const words = title.split(/\s+/).filter(Boolean);
    // Word under word only reads as a title with at least two of them, set big.
    if (t < 0.19 || words.length < 2 || words.length > 4) return null;
    const longest = Math.max(...words.map((word) => word.length));
    const size = Math.min((t * 0.78) / (longest * 0.56), 0.048);
    return size >= 0.045 ? { words, size } : null;
}

function weighted<T extends string>(options: [T, number][], rand: () => number): T {
    const total = options.reduce((sum, [, weight]) => sum + weight, 0);
    let roll = rand() * total;
    for (const [option, weight] of options) {
        roll -= weight;
        if (roll <= 0) return option;
    }
    return options[options.length - 1][0];
}

/* ---------- One spine ---------- */

interface Measured {
    source: SpineSource;
    colours: Colours;
    lineTitle: string;
    volume: string | null;
    authorShort: string;
    headSize: number;
    footMarks: number;
    /** What's left along the spine for author and title. */
    length: number;
    stack: { words: string[]; size: number } | null;
}

const countMarks = (source: SpineSource) =>
    Number(source.format === "audiobook") + Number(source.favourite) + Number(Boolean(source.note));

function measure(source: SpineSource, colours: Colours, marks: number): Measured {
    const t = source.thicknessRatio;
    const { lineTitle, volume } = splitVolume(source);
    const markSize = Math.min(14, Math.max(10, t * 352 * 0.3)) / 352;
    const headSize = volume ? Math.min(t * 0.4, 0.045) : 0;
    const length =
        source.heightRatio * (1 - 0.055 - 0.045) -
        (marks ? marks * markSize + (marks - 1) * 0.011 + 0.03 : 0) -
        (volume ? headSize * 1.15 + 0.03 : 0);

    return {
        source,
        colours,
        lineTitle,
        volume,
        authorShort: surnames(source.authors),
        headSize,
        footMarks: marks,
        length,
        stack: volume ? null : fitStack(lineTitle, t),
    };
}

function fitRecipe(spine: Measured, recipe: LineRecipe): Fit | null {
    if (recipe === "twotone" && !spine.colours.block) return null;
    // Caps would change a one- or two-letter title, like "ë", into another word.
    if (SPECS[recipe].upper && spine.lineTitle.length < 3) return null;
    const title = SPECS[recipe].upper ? spine.lineTitle.toUpperCase() : spine.lineTitle;
    return fitLine(recipe, title, spine.authorShort, spine.source.thicknessRatio, spine.length);
}

/** Prefer spines where the title gets to be big, as on a real shelf. */
function presence(fit: Fit): number {
    return Math.min(1, fit.titleSize / 0.05) * (fit.showAuthor ? 1 : 0.6) * (fit.titleLines === 2 ? 0.7 : 1);
}

interface Choice {
    recipe: Recipe;
    fit: Fit;
}

/**
 * Every recipe that fits, in the book's own order of preference: drawn by
 * weight, seeded from its id. Nothing about the neighbours goes in, so a
 * new book on the shelf never changes what another one would like.
 */
function preferences(spine: Measured): Choice[] {
    const candidates: (Choice & { weight: number })[] = [];
    for (const recipe of LINE_RECIPES) {
        const fit = fitRecipe(spine, recipe);
        if (fit && SPECS[recipe].weight > 0) {
            candidates.push({ recipe, fit, weight: SPECS[recipe].weight * presence(fit) });
        }
    }
    if (spine.stack) candidates.push({ recipe: "stack", fit: FALLBACK, weight: 1.5 });
    if (!candidates.length) return [{ recipe: "mono", fit: FALLBACK }];

    const rand = createSeededRandom(`${spine.source.id}:spine-v2`);
    const ranked: Choice[] = [];
    while (candidates.length) {
        const recipe = weighted(
            candidates.map((c) => [c.recipe, c.weight]),
            rand,
        );
        const index = candidates.findIndex((c) => c.recipe === recipe);
        ranked.push(candidates.splice(index, 1)[0]);
    }
    return ranked;
}

/* ---------- Series ---------- */

const normalise = (name: string) =>
    name
        .trim()
        .toLowerCase()
        .replace(/^the\s+/, "")
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();

/**
 * "Color of the End, Vol. 2": the title is the series. "The Two Towers: Lord
 * of the Rings Part 2": the subtitle is. Only numbered volumes count.
 */
function seriesName(source: Titled): string | null {
    const { lineTitle, volume } = splitVolume(source);
    if (!volume) return null;
    if (VOLUME.test(source.spineTitle)) return normalise(lineTitle);
    const subtitle = source.title.split(":").slice(1).join(":");
    const name = subtitle.replace(/[,:]?\s*(?:vol\.?|volume|part|band|bd\.)\s*\d+.*$/i, "");
    return name.trim() ? normalise(name) : null;
}

/** Every series with at least two volumes here, by name, lowest volume first. */
export function groupSeries<T extends Titled>(books: T[]): Map<string, T[]> {
    const groups = new Map<string, T[]>();
    for (const book of books) {
        const name = seriesName(book);
        if (name) groups.set(name, [...(groups.get(name) ?? []), book]);
    }
    const volume = (book: T) => Number(splitVolume(book).volume);
    return new Map(
        [...groups]
            .filter(([, volumes]) => volumes.length > 1)
            .map(([name, volumes]) => [name, volumes.sort((a, b) => volume(a) - volume(b))]),
    );
}

/**
 * One recipe that fits every volume, at the size the tightest one allows.
 * Never two-tone: its block comes from each cover, so the volumes wouldn't match.
 */
function chooseSeries(name: string, spines: Measured[]): Map<string, Choice> {
    const recipes = LINE_RECIPES.filter((recipe) => SPECS[recipe].weight > 0 && recipe !== "twotone");
    const options = recipes.flatMap((recipe) => {
        const fits = spines.map((spine) => fitRecipe(spine, recipe));
        if (fits.some((fit) => !fit)) return [];
        const all = fits as Fit[];
        return [{ recipe, fits: all, weight: SPECS[recipe].weight * Math.min(...all.map(presence)) }];
    });
    const picked = options.length
        ? weighted(
              options.map((o) => [o.recipe, o.weight]),
              createSeededRandom(`series:${name}`),
          )
        : null;
    const chosen = options.find((o) => o.recipe === picked) ?? {
        recipe: "mono" as const,
        fits: spines.map(() => FALLBACK),
    };

    const shared = {
        titleSize: Math.min(...chosen.fits.map((fit) => fit.titleSize)),
        authorSize: Math.min(...chosen.fits.map((fit) => fit.authorSize)),
        showAuthor: chosen.fits.every((fit) => fit.showAuthor),
    };
    return new Map(
        spines.map((spine, i) => [
            spine.source.id,
            { recipe: chosen.recipe, fit: { ...shared, titleLines: chosen.fits[i].titleLines } },
        ]),
    );
}

/* ---------- By hand ---------- */

const isLineRecipe = (name: string): name is LineRecipe => Object.hasOwn(SPECS, name);

/**
 * The algorithm can't tell a 1977 classic from last year's novel; I can.
 * A recipe set in the vault wins, as long as the title fits it.
 */
function handPicked(spine: Measured): Choice | null {
    const wanted = spine.source.recipe?.trim().toLowerCase();
    if (!wanted) return null;
    if (wanted === "stack" && spine.stack) return { recipe: "stack", fit: FALLBACK };
    const fit = isLineRecipe(wanted) ? fitRecipe(spine, wanted) : null;
    if (fit) return { recipe: wanted as LineRecipe, fit };

    const known = wanted === "stack" || isLineRecipe(wanted);
    console.warn(
        `[spines] spine_recipe "${wanted}" on "${spine.source.title}" ${
            known ? "doesn't fit its title" : `isn't one of ${[...LINE_RECIPES, "stack"].join(", ")}`
        }. Picking one instead.`,
    );
    return null;
}

/* ---------- Neighbours ---------- */

/**
 * Each book gets its favourite, unless the book to its left already shows
 * that recipe, or a series volume to its right does. Then it takes its next
 * choice that's neither. A book that steps aside never matches the one after
 * it, so nothing cascades: a new or changed book can only move its
 * neighbours, and only when they share a favourite.
 */
function arrangeShelf(
    shelf: Measured[],
    ranked: Map<string, Choice[]>,
    fixed: Map<string, Choice>,
): Map<string, Choice> {
    const favourite = (spine: Measured | undefined) =>
        spine && (fixed.get(spine.source.id) ?? ranked.get(spine.source.id)![0]).recipe;

    const chosen = new Map<string, Choice>();
    let left: Recipe | undefined;
    shelf.forEach((spine, i) => {
        const id = spine.source.id;
        let choice = fixed.get(id);
        if (!choice) {
            const options = ranked.get(id)!;
            const right = shelf[i + 1];
            const rightFixed = right && fixed.has(right.source.id) ? favourite(right) : undefined;
            const clash = options[0].recipe === left || options[0].recipe === rightFixed;
            choice = clash
                ? (options.find((o) => o.recipe !== left && o.recipe !== favourite(right)) ?? options[0])
                : options[0];
        }
        chosen.set(id, choice);
        left = choice.recipe;
    });
    return chosen;
}

/* ---------- All spines ---------- */

/**
 * Designs every spine. Pass each shelf's books in the order they stand, left
 * to right; books on different shelves aren't neighbours. A series is
 * recognised across shelves.
 */
export async function designSpines(shelves: SpineSource[][]): Promise<Map<string, SpineDesign>> {
    const series = groupSeries(shelves.flat());

    /* A volume with fewer marks keeps the room for them, or its title would
       sit lower than its neighbour's. */
    const seriesMarks = new Map<string, number>();
    for (const volumes of series.values()) {
        const most = Math.max(...volumes.map(countMarks));
        for (const { id } of volumes) seriesMarks.set(id, most);
    }

    const rows = await Promise.all(
        shelves.map((shelf) =>
            Promise.all(
                shelf.map(async (source) => {
                    const palette = source.coverFile ? await coverPalette(source.coverFile) : null;
                    const colours = pickColours(palette, source.spineColor, source.textColor);
                    return measure(source, colours, seriesMarks.get(source.id) ?? countMarks(source));
                }),
            ),
        ),
    );
    const measured = rows.flat();
    const byId = new Map(measured.map((spine) => [spine.source.id, spine]));

    /* Series and hand-picked recipes are fixed; the neighbours make room. */
    const seriesOf = new Map<string, string>();
    const fixed = new Map<string, Choice>();
    for (const [name, volumes] of series) {
        for (const [id, choice] of chooseSeries(name, volumes.map(({ id }) => byId.get(id)!))) {
            fixed.set(id, choice);
            seriesOf.set(id, name);
        }
    }
    for (const spine of measured) {
        const choice = handPicked(spine);
        if (choice) fixed.set(spine.source.id, choice);
    }

    const ranked = new Map(measured.map((spine) => [spine.source.id, preferences(spine)]));
    const choices = new Map(rows.flatMap((shelf) => [...arrangeShelf(shelf, ranked, fixed)]));

    const designs = new Map<string, SpineDesign>();
    for (const spine of measured) {
        const { source, colours } = spine;
        const choice = choices.get(source.id)!;
        const lightness = lab(source.spineColor)[0];
        designs.set(source.id, {
            recipe: choice.recipe,
            up: GERMAN.test(source.title),
            lineTitle: spine.lineTitle,
            volume: spine.volume,
            authorShort: spine.authorShort,
            showAuthor: choice.fit.showAuthor,
            titleSize: choice.fit.titleSize,
            authorSize: choice.fit.authorSize,
            titleLines: choice.fit.titleLines,
            headSize: spine.headSize,
            footMarks: spine.footMarks,
            stackWords: choice.recipe === "stack" ? (spine.stack?.words ?? []) : [],
            stackSize: choice.recipe === "stack" ? (spine.stack?.size ?? 0) : 0,
            hardcover: (source.pages ?? 0) >= 380,
            ...colours,
            shade: Math.min(1, Math.max(0.3, 1 - (lightness - 0.5) * 1.75)),
            series: seriesOf.get(source.id) ?? null,
        });
    }
    return designs;
}
