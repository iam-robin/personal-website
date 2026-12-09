/**
 * Frames for /lab/featured-hover: the live dither thumbnail, redrawn the way
 * each hover candidate needs. Same Atkinson dither and box grid as
 * utils/printTreatments.ts, so `base` is pixel for pixel the live print.
 *
 * - boil: the same mark dithered again, twice, with a little seeded noise in
 *   its tones and, for the wobble, its edges pushed about by a smooth noise
 *   field, like the line boil of a hand-drawn cartoon. Solid marks (the
 *   robin, the computer) have no grey to re-roll, so only the wobble moves them
 * - denser: only the dots that make the box one step darker
 * - dissolve: the mark turning into the site's screenshot, bit by bit
 */
import { createSeededRandom } from "../../utils/seededRandom";
import { encode, H, loadTones, W, type PrintSource, type Tones } from "../../utils/printTreatments";

/* The dither runs at half resolution: one bit is 2 × 2 pixels. */
const w = W / 2;
const h = Math.floor(H / 2);

type Dots = (bx: number, by: number) => boolean;
/** The live box: one bit in every 4 × 4, staggered. */
const grid: Dots = (bx, by) => by % 4 === 0 && (bx + (by % 8 === 0 ? 0 : 2)) % 4 === 0;
/** As many again, halfway between: together twice as dense. */
const between: Dots = (bx, by) => by % 4 === 2 && (bx + (by % 8 === 2 ? 1 : 3)) % 4 === 0;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** The bit nearest to (x, y); outside the field is blank paper. Nearest, not
    bilinear: blending would grey thin paper lines, and they'd fill in. */
function read(field: Float32Array, x: number, y: number): number {
    const cx = Math.round(x);
    const cy = Math.round(y);
    return cx < 0 || cy < 0 || cx >= w || cy >= h ? 0 : field[cy * w + cx];
}

/** The field pushed about by smooth seeded noise: up to `amplitude` bits,
    changing direction every `cell` bits. */
function warp(field: Float32Array, seed: string, amplitude: number, cell = 9): Float32Array {
    const random = createSeededRandom(seed);
    const gw = Math.ceil(w / cell) + 2;
    const gh = Math.ceil(h / cell) + 2;
    const offsets = [0, 1].map(() => Float32Array.from({ length: gw * gh }, () => (random() * 2 - 1) * amplitude));
    const noise = (grid: Float32Array, x: number, y: number) => {
        const gx = x / cell;
        const gy = y / cell;
        const x0 = Math.floor(gx);
        const y0 = Math.floor(gy);
        const fx = smooth(gx - x0);
        const fy = smooth(gy - y0);
        const top = grid[y0 * gw + x0] * (1 - fx) + grid[y0 * gw + x0 + 1] * fx;
        const bottom = grid[(y0 + 1) * gw + x0] * (1 - fx) + grid[(y0 + 1) * gw + x0 + 1] * fx;
        return top * (1 - fy) + bottom * fy;
    };
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) out[y * w + x] = read(field, x + noise(offsets[0], x, y), y + noise(offsets[1], x, y));
    }
    return out;
}

interface Jitter {
    seed: string;
    /** How far every inked tone is nudged, up or down. */
    amount: number;
    /** How far the edges wander, in bits (2px each). 0 leaves them put. */
    wobble: number;
}

/** Atkinson, as in printTreatments; `jitter` shakes the tones first. */
function ditherBits({ dark }: Tones, jitter?: Jitter) {
    const random = jitter ? createSeededRandom(jitter.seed) : undefined;
    let tone = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const i = y * 2 * W + x * 2;
            tone[y * w + x] = (dark[i] + dark[i + 1] + dark[i + W] + dark[i + W + 1]) / 4;
        }
    }
    if (jitter?.wobble) tone = warp(tone, `${jitter.seed}-wobble`, jitter.wobble);
    const work = Float32Array.from(tone);
    // Blank paper stays blank: noise there would print stray dots.
    if (random) for (let i = 0; i < work.length; i++) if (tone[i] > 0.02) work[i] += (random() - 0.5) * 2 * jitter!.amount;
    const bits = new Uint8Array(w * h);
    const spread = [[1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [0, 2]];
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const i = y * w + x;
            const on = work[i] > 0.5 ? 1 : 0;
            bits[i] = on;
            const error = (work[i] - on) / 8;
            for (const [dx, dy] of spread) {
                const nx = x + dx;
                const ny = y + dy;
                if (nx >= 0 && nx < w && ny < h) work[ny * w + nx] += error;
            }
        }
    }
    return { bits, tone };
}

/** Bits to a full-size alpha mask, with the given dots added. */
function toMask(bits: Uint8Array, dots: Dots): Uint8Array {
    const out = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) {
        const by = Math.min(h - 1, y >> 1);
        for (let x = 0; x < W; x++) {
            const bx = x >> 1;
            out[y * W + x] = bits[by * w + bx] || dots(bx, by) ? 255 : 0;
        }
    }
    return out;
}

export interface HoverFrames {
    base: string;
    /** Two more takes of the base for the boil, per wobble. */
    boil: Record<Wobble, string[]>;
    /** The extra box dots alone, on blank paper only. */
    denser: string;
    /** From the first step after the mark to the full screenshot. */
    dissolve: string[];
}

export const DISSOLVE_STEPS = 6;

/** How far the boil's edges wander, in bits. */
export const WOBBLES = { none: 0, subtle: 1.2, strong: 2.4 } as const;
export type Wobble = keyof typeof WOBBLES;

const cache = new Map<string, Promise<HoverFrames>>();

export function getHoverFrames(id: string, mark: PrintSource, screenshot: PrintSource): Promise<HoverFrames> {
    if (!cache.has(id)) {
        cache.set(
            id,
            (async () => {
                const markTones = await loadTones(mark);
                const { bits, tone } = ditherBits(markTones);
                const boil = Object.fromEntries(
                    await Promise.all(
                        (Object.entries(WOBBLES) as [Wobble, number][]).map(async ([name, wobble]) => [
                            name,
                            await Promise.all(
                                [1, 2].map((take) => encode(toMask(ditherBits(markTones, { seed: `${id}-boil-${take}`, amount: 0.14, wobble }).bits, grid))),
                            ),
                        ]),
                    ),
                ) as Record<Wobble, string[]>;

                const extra = new Uint8Array(w * h);
                for (let by = 0; by < h; by++) {
                    for (let bx = 0; bx < w; bx++) {
                        const i = by * w + bx;
                        extra[i] = between(bx, by) && !bits[i] && tone[i] < 0.02 ? 1 : 0;
                    }
                }

                const target = ditherBits(await loadTones(screenshot)).bits;
                const random = createSeededRandom(`${id}-dissolve`);
                const order = Float32Array.from({ length: w * h }, () => random());
                const dissolve = Array.from({ length: DISSOLVE_STEPS }, (_, step) => {
                    const share = (step + 1) / DISSOLVE_STEPS;
                    return bits.map((bit, i) => (order[i] < share ? target[i] : bit));
                });

                return {
                    base: await encode(toMask(bits, grid)),
                    boil,
                    denser: await encode(toMask(extra, () => false)),
                    dissolve: await Promise.all(dissolve.map((frame) => encode(toMask(frame, grid)))),
                };
            })(),
        );
    }
    return cache.get(id)!;
}
