/**
 * What a sheet's letterhead says about it (see Letterhead.astro): a post's
 * reading time, a case study's or a note's number, and a short date.
 */

/** About 220 words a minute, never under one. */
export function readingTime(text = ""): string {
    const words = text.split(/\s+/).filter(Boolean).length;
    return `${Math.max(1, Math.round(words / 220))} min read`;
}

/** Its place in a series, counted from the first one: "No. 07". */
export function seriesNumber(index: number): string {
    return `No. ${String(index + 1).padStart(2, "0")}`;
}

/** "18 Aug 2026", the way a letterhead prints a date. */
export function letterheadDate(date: Date | string): string {
    return new Date(date).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}
