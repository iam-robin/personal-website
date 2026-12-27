/** Where a card has room: beside the stamp, above and below the message. */
export type StickerArea = "right" | "top" | "bottom";

/** As stored with the card. `x` and `y` run from 0 to 1 within the area. */
export type PostcardSticker = {
    motif: string;
    area: StickerArea;
    x: number;
    y: number;
    size: number;
    /** Degrees. */
    turn: number;
};

export const MAX_STICKERS = 3;
export const MIN_SIZE = 0.7;
export const MAX_SIZE = 1.4;

export const clamp = (value: number, min: number, max: number) =>
    Math.min(max, Math.max(min, value));

const AREAS: unknown[] = ["right", "top", "bottom"] satisfies StickerArea[];

/** Reads the form's field. Whatever isn't a sticker is left out: a card is
    never turned away over one. */
export function parseStickers(raw: unknown, isMotif: (id: string) => boolean): PostcardSticker[] {
    if (typeof raw !== "string" || raw.length > 2000) return [];
    let list: unknown;
    try {
        list = JSON.parse(raw);
    } catch {
        return [];
    }
    if (!Array.isArray(list)) return [];

    return list
        .filter(
            (s) =>
                typeof s?.motif === "string" &&
                isMotif(s.motif) &&
                AREAS.includes(s.area) &&
                [s.x, s.y, s.size, s.turn].every(Number.isFinite),
        )
        .slice(0, MAX_STICKERS)
        .map((s) => ({
            motif: s.motif,
            area: s.area,
            x: clamp(s.x, 0, 1),
            y: clamp(s.y, 0, 1),
            size: clamp(s.size, MIN_SIZE, MAX_SIZE),
            turn: Math.round(s.turn) % 360,
        }));
}
