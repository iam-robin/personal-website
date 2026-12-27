/*
 * How large a message is written on a card. Shared by the cards and by the
 * form, where the card fills up while you type.
 *
 * From sm the card is a fixed 3:2 and ~32em wide, so the message half has
 * about 13em × 18em to write in: 2em in from the left, 1em short of the
 * divider (set in %, since the text's own em grows with it). Short messages
 * would use a fifth of it, so they're written larger, the way you'd fill a
 * real card: the largest scale whose estimated wrap still fits the target
 * height. The wrap is a rough greedy estimate with LiebeHeide's average
 * glyph width (~0.34em, rounded up); CJK and emoji count as a full em.
 */
const BODY_WIDTH = 13;
export const BODY_HEIGHT = 18;
const BODY_TARGET_HEIGHT = BODY_HEIGHT * 0.7;
const MAX_BODY_FIT = 1.45;

const wideChar = /[\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF\p{Extended_Pictographic}]/u;
const textWidth = (text: string) =>
    [...text].reduce((sum, ch) => sum + (wideChar.test(ch) ? 1 : 0.37), 0);

export function fitMessage(body: string, fontSizeFactor: number, lineHeight: number) {
    const lineBreaks = body.split("\n").length - 1;

    let factor = fontSizeFactor;
    if (body.length > 180) factor *= 0.95;
    if (lineBreaks > 2) factor *= 0.8;
    if (body.length > 180 && lineBreaks > 2) factor *= 0.9;
    const size = factor * 1.2; // 20% larger

    // Words, with CJK split per character since it wraps anywhere.
    const words = body
        .split("\n")
        .map((paragraph) =>
            paragraph
                .split(/\s+/)
                .filter(Boolean)
                .flatMap((word) => (wideChar.test(word) ? [...word] : [word]))
                .map(textWidth),
        );

    // Estimated height of the wrapped message in card em; Infinity if a word
    // alone is wider than the line.
    const heightAt = (sizeEm: number) => {
        let lines = 0;
        for (const paragraph of words) {
            let line = 0;
            lines += 1;
            for (const width of paragraph) {
                const w = width * sizeEm;
                if (w > BODY_WIDTH) return Infinity; // words don't break
                const next = line === 0 ? w : line + 0.2 * sizeEm + w;
                if (next > BODY_WIDTH) {
                    lines += 1;
                    line = w;
                } else {
                    line = next;
                }
            }
        }
        return lines * sizeEm * lineHeight;
    };

    let fit = MAX_BODY_FIT;
    while (fit > 1 && heightAt(size * fit) > BODY_TARGET_HEIGHT) fit -= 0.05;
    fit = Math.max(1, fit);

    return { size, fit, height: heightAt(size * fit) };
}
