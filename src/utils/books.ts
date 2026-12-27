import { getCollection, type CollectionEntry } from "astro:content";
import { resolve as resolvePath } from "node:path";
import { hexToOklab, normaliseHex } from "./paper";
import { createSeededRandom } from "./seededRandom";
import { getMediaNoteLookup, type MediaNoteLookup } from "./garden";
import { designSpines, groupSeries, type SpineDesign, type SpineSource } from "./bookSpines";

type Book = CollectionEntry<"books">;

const coverModules = import.meta.glob<{ default: ImageMetadata }>(
    "../../data/book-covers/*.{jpg,jpeg,png,webp}",
    { eager: true },
);
const coversByFile: Record<string, ImageMetadata> = {};
for (const [path, mod] of Object.entries(coverModules)) {
    const file = path.split("/").pop();
    if (file) coversByFile[file] = mod.default;
}

/** Remote URLs miss the map, so they fall back like a missing cover. */
export function getBookCover(
    cover: string | null | undefined,
): ImageMetadata | null {
    if (!cover) return null;
    const file = cover.split("/").pop();
    return (file && coversByFile[file]) || null;
}

export type BookFormat = "book" | "comic" | "audiobook";

interface FormatInfo {
    format: BookFormat;
    /** Names the filter page, /books/<slug>. */
    slug: string;
    label: string;
    singular: string;
    plural: string;
}

/** In the order the filter shows them. */
export const BOOK_FORMATS: FormatInfo[] = [
    { format: "book", slug: "books", label: "Books", singular: "book", plural: "books" },
    { format: "comic", slug: "comics", label: "Comics", singular: "comic", plural: "comics" },
    {
        format: "audiobook",
        slug: "audiobooks",
        label: "Audiobooks",
        singular: "audiobook",
        plural: "audiobooks",
    },
];

/** `format` in the vault. Anything else is a regular book. */
const VAULT_FORMATS: Record<string, BookFormat> = {
    Comic: "comic",
    Hörbuch: "audiobook",
};

/** What a book's details say about its format. Nothing for a regular book. */
export const FORMAT_DETAIL: Record<BookFormat, string | null> = {
    book: null,
    comic: "Comic",
    audiobook: "Audiobook",
};

export interface ShelfBook {
    id: string;
    title: string;
    /** Title without the subtitle after ":". */
    spineTitle: string;
    authors: string;
    pages: number | null;
    rating: number | null;
    finished: string;
    cover: ImageMetadata | null;
    /* Fractions, so the whole shelf scales from `--shelf-h`. */
    /** Of the row height. Also the closed width. */
    thicknessRatio: number;
    /** Of the row height, at most 1. */
    heightRatio: number;
    /** Of the book's height. Also the open width. */
    coverRatio: number;
    spineColor: string;
    textColor: string;
    favourite: boolean;
    note: string | null;
    format: BookFormat;
    /** How its spine is designed (see bookSpines.ts). */
    spine: SpineDesign;
}

/** A ShelfBook before its spine is designed, which needs every book at once. */
type Unbound = Omit<ShelfBook, "spine"> & Pick<SpineSource, "coverFile" | "recipe">;

export interface ShelfYear {
    year: number;
    /** Finished, in the order they were read. */
    books: ShelfBook[];
    /** Still being read. Only ever populated on the current year. */
    reading: ShelfBook[];
}

/** Reference height the ratios are cut against. The rendered one is `--shelf-h`. */
const SHELF_HEIGHT = 216;

/** Median of the books that report pages. Some export `pages: 0`. */
const PAGES_FALLBACK = 250;

/** Minimum lightness gap between spine and title. */
const TEXT_DELTA_L = 0.14;

function deltaL(a: string, b: string): number {
    return Math.abs(
        hexToOklab(normaliseHex(a))[0] - hexToOklab(normaliseHex(b))[0],
    );
}

/** The title colour, or a plain one if it would vanish into the spine. */
function readableOn(spineColor: string, textColor: string): string {
    if (deltaL(textColor, spineColor) >= TEXT_DELTA_L) return textColor;
    return hexToOklab(normaliseHex(spineColor))[0] > 0.6
        ? "#1a1919"
        : "#eae8e3";
}

/** The export has authors like "Alan             Moore". */
export function formatAuthors(authors: string[]): string {
    return authors
        .map((a) => a.replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .join(" & ");
}

function toNumber(value: unknown): number | null {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : null;
}

function resolve(book: Book, noteFor: MediaNoteLookup): Unbound {
    const pages = toNumber(book.data.pages);
    const cover = getBookCover(book.data.cover);

    // Seeded from the id so heights survive rebuilds. Keep this the first draw.
    const rand = createSeededRandom(book.id);
    const heightRatio = 0.94 + rand() * 0.06;

    // In reference units (see SHELF_HEIGHT), so these read as millimetres.
    const thickness = Math.min(
        70,
        Math.max(22, 18 + (pages ?? PAGES_FALLBACK) / 10),
    );

    const ratio = cover ? cover.width / cover.height : 0.66;

    const spineColor = book.data.spineColor ?? "#d2d1ca";
    const textColor = readableOn(
        spineColor,
        book.data.textColor ?? "#1a1919",
    );

    const spineTitle = book.data.title.split(":")[0].trim();
    const rating = toNumber(book.data.rating);
    const favourite = (rating ?? 0) >= 4;

    return {
        id: book.id,
        title: book.data.title,
        spineTitle,
        authors: formatAuthors(book.data.author),
        pages,
        rating,
        finished: book.data.finished ?? "",
        cover,
        thicknessRatio: thickness / SHELF_HEIGHT,
        heightRatio,
        coverRatio: Math.min(0.78, Math.max(0.58, ratio)),
        spineColor,
        textColor,
        favourite,
        note: noteFor(book.data.title),
        format: VAULT_FORMATS[(book.data.format ?? "").normalize("NFC")] ?? "book",
        coverFile: book.data.cover ? resolvePath("data", book.data.cover) : null,
        recipe: book.data.spineRecipe ?? null,
    };
}

/**
 * A series stands on the shelf as a set: every volume takes the height and
 * spine colour of its lowest one. Title colours stay their own.
 */
function matchSeries(books: Unbound[]): void {
    for (const [first, ...rest] of groupSeries(books).values()) {
        for (const book of rest) {
            book.heightRatio = first.heightRatio;
            book.spineColor = first.spineColor;
            book.textColor = readableOn(first.spineColor, book.textColor);
        }
    }
}

/** Newest year first, books in reading order. Books in progress come back separately. */
export async function getShelfYears(): Promise<ShelfYear[]> {
    const [finished, reading, noteFor] = await Promise.all([
        getCollection("books", ({ data }) => data.group === "abgeschlossen"),
        getCollection("books", ({ data }) => data.group === "aktiv"),
        getMediaNoteLookup("books"),
    ]);
    const toShelf = (book: Book) => resolve(book, noteFor);

    const byYear = new Map<number, Book[]>();
    for (const book of finished) {
        const year = Number(book.data.finishedYear);
        if (!Number.isFinite(year)) continue;
        if (!byYear.has(year)) byYear.set(year, []);
        byYear.get(year)!.push(book);
    }

    const currentYear = new Date().getFullYear();
    if (reading.length > 0 && !byYear.has(currentYear)) {
        byYear.set(currentYear, []);
    }

    const years = [...byYear.keys()]
        .sort((a, b) => b - a)
        .map((year) => ({
            year,
            books: byYear
                .get(year)!
                .sort(
                    (a, b) =>
                        new Date(a.data.finished ?? 0).getTime() -
                        new Date(b.data.finished ?? 0).getTime(),
                )
                .map(toShelf),
            reading: year === currentYear ? reading.map(toShelf) : [],
        }));

    matchSeries(years.flatMap((year) => [...year.books, ...year.reading]));

    // One row per shelf, and the reading stack is a row of its own.
    const spines = await designSpines(
        years.flatMap((year) => [year.books, year.reading]),
    );
    const bind = ({ coverFile: _, recipe: __, ...book }: Unbound): ShelfBook => ({
        ...book,
        spine: spines.get(book.id)!,
    });

    return years.map((year) => ({
        year: year.year,
        books: year.books.map(bind),
        reading: year.reading.map(bind),
    }));
}

/**
 * One format's books, without the years that have none. Filters finished
 * shelves on purpose: a spine depends on its neighbours, so designing the
 * filtered ones would make a book look different on every page.
 */
export function filterShelfYears(
    years: ShelfYear[],
    format: BookFormat | null,
): ShelfYear[] {
    if (!format) return years;
    const matches = (book: ShelfBook) => book.format === format;
    return years
        .map((year) => ({
            ...year,
            books: year.books.filter(matches),
            reading: year.reading.filter(matches),
        }))
        .filter((year) => year.books.length > 0 || year.reading.length > 0);
}

export function countBooks(years: ShelfYear[]): number {
    return years.reduce((sum, year) => sum + year.books.length, 0);
}

/** The formats with at least one finished book, and how many. */
export function getShelfFormats(
    years: ShelfYear[],
): (FormatInfo & { count: number })[] {
    return BOOK_FORMATS.map((info) => ({
        ...info,
        count: countBooks(filterShelfYears(years, info.format)),
    })).filter(({ count }) => count > 0);
}

/* Links an open book to its line under the row. Not a scoped style: the
   selector crosses ShelfRow and BookSpine, and scoping would stamp one hash on
   both. One rule per index, derived from the data. `visibility` carries the
   delay, or the outgoing line would still catch the pointer. */
export function getShelfDetailCss(years: ShelfYear[]): string {
    const maxBooks = Math.max(...years.map((year) => year.books.length));
    return `
.shelf-detail > span {
    opacity: 0;
    visibility: hidden;
}

@media (prefers-reduced-motion: no-preference) {
    .shelf-detail > span {
        transition: opacity 160ms ease-out, visibility 0s 160ms;
    }
${Array.from(
    { length: maxBooks },
    (_, i) => `
    .shelf-row:has(.shelf > li:nth-child(${i + 1}) details[open]) .shelf-detail > span:nth-child(${i + 1}) {
        transition: opacity 220ms ease-out 380ms, visibility 0s 380ms;
    }`,
).join("")}
}
${Array.from(
    { length: maxBooks },
    (_, i) => `
.shelf-row:has(.shelf > li:nth-child(${i + 1}) details[open]) .shelf-detail > span:nth-child(${i + 1}) {
    opacity: 1;
    visibility: visible;
}`,
).join("")}`;
}

const PILE_LABELS: Record<string, string> = {
    pausiert: "Paused",
    merkliste: "Want to read",
};
const PILE_ORDER = ["pausiert", "merkliste"];

/** Books not on the shelf yet. `aktiv` already stands on the current year's shelf. */
export async function getPile(): Promise<
    { id: string; label: string; title: string; authors: string }[]
> {
    const books = await getCollection("books", ({ data }) =>
        PILE_ORDER.includes(data.group),
    );

    return books
        .sort(
            (a, b) =>
                PILE_ORDER.indexOf(a.data.group) -
                PILE_ORDER.indexOf(b.data.group),
        )
        .map((book) => ({
            id: book.id,
            label: PILE_LABELS[book.data.group] ?? "",
            title: book.data.title,
            authors: formatAuthors(book.data.author),
        }));
}
