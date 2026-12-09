/**
 * Turns a project image into a print at build time: halftone, line screen,
 * photocopy, dither or mezzotint. Each print is one alpha mask, so the page
 * decides the ink: the mask goes into CSS `mask-image` over a fill of
 * --color-ink, and the paper shows through.
 *
 * Used by the featured projects' thumbnails (utils/projectMarks.ts), which
 * also take the dither's boil frames (makeBoil), and by
 * src/pages/_lab/featured-projects.astro. Results are kept in memory, so
 * `astro dev` renders each print once per server start.
 */
import sharp from "sharp";
import { createSeededRandom } from "./seededRandom";

export type Treatment = "halftone" | "lines" | "copy" | "dither" | "mezzotint";

export interface PrintSource {
    /** Path from the project root. */
    path: string;
    fit?: "cover" | "contain";
    position?: "top" | "centre";
    /** An isolated object instead of a full image: fitted into this share of
        the frame and centred on blank paper. */
    scale?: number;
}

export interface Print {
    /** A PNG data URI whose alpha is the ink. */
    mask: string;
}

/* 2x the width a featured item shows at, so dots stay crisp on retina. */
const W = 880;
const H = 587;

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

interface Tones {
    /** 0 white, 1 full ink, contrast-stretched. */
    dark: Float32Array;
}

/* The line screen draws a hairline even on blank paper, so every print sits
   in a visible box. The other processes get the same: a floor of tone, set
   per process so the empty paper reads as the lightest step of its texture. */
const BOX_FLOOR: Record<Treatment, number> = {
    halftone: 0.04,
    lines: 0,
    // Sparse random grain reads as noise, so the grain processes get a grid instead.
    copy: 0,
    // Error diffusion swallows light tones; dither draws its box as a grid below.
    dither: 0,
    mezzotint: 0,
};

/** Lift every tone to at least the floor, without flattening the rest. */
const withFloor = (tones: Tones, floor: number): Tones => {
    if (!floor) return tones;
    const dark = new Float32Array(tones.dark.length);
    for (let i = 0; i < dark.length; i++) dark[i] = floor + tones.dark[i] * (1 - floor);
    return { dark };
};

const toneCache = new Map<string, Promise<Tones>>();
const printCache = new Map<string, Promise<Print>>();
const boilCache = new Map<string, Promise<Print[]>>();

/** The source on a W × H sheet; for an isolated object, also where it lies. */
async function frame({ path, fit = "cover", position = "centre", scale }: PrintSource): Promise<{ data: Buffer; object?: { x: number; y: number; w: number; h: number } }> {
    if (!scale) {
        const data = await sharp(path).resize(W, H, { fit, position, background: "#ffffff" }).flatten({ background: "#ffffff" }).removeAlpha().raw().toBuffer();
        return { data };
    }
    const { data: object, info } = await sharp(path)
        .resize(Math.round(W * scale), Math.round(H * scale), { fit: "inside" })
        .flatten({ background: "#ffffff" })
        .png()
        .toBuffer({ resolveWithObject: true });
    const data = await sharp({ create: { width: W, height: H, channels: 3, background: "#ffffff" } })
        .composite([{ input: object, gravity: "centre" }])
        .removeAlpha()
        .raw()
        .toBuffer();
    const x = Math.floor((W - info.width) / 2);
    const y = Math.floor((H - info.height) / 2);
    return { data, object: { x, y, w: info.width, h: info.height } };
}

function loadTones(source: PrintSource): Promise<Tones> {
    const key = JSON.stringify(source);
    if (!toneCache.has(key)) {
        toneCache.set(
            key,
            (async () => {
                const { data, object } = await frame(source);
                const dark = new Float32Array(W * H);
                for (let i = 0; i < W * H; i++) {
                    const r = data[i * 3] / 255;
                    const g = data[i * 3 + 1] / 255;
                    const b = data[i * 3 + 2] / 255;
                    const max = Math.max(r, g, b);
                    const sat = max === 0 ? 0 : (max - Math.min(r, g, b)) / max;
                    // Strong colours print lighter than their luminance: a red poster
                    // should read as a mid-tone in black ink, not as a black block.
                    const luminanceDark = 1 - (0.2126 * r + 0.7152 * g + 0.0722 * b);
                    dark[i] = luminanceDark * (1 - 0.35 * sat);
                }
                // Stretch the 2nd to 98th percentile, so pale screenshots still print.
                // For an isolated object, measured on the object alone: on a sheet
                // that is mostly blank paper, the 98th percentile would be paper,
                // and every tone of a small mark would stretch to full ink.
                const measured = object ? new Float32Array(object.w * object.h) : dark;
                if (object) {
                    for (let row = 0; row < object.h; row++) {
                        const from = (object.y + row) * W + object.x;
                        measured.set(dark.subarray(from, from + object.w), row * object.w);
                    }
                }
                const sorted = Float32Array.from(measured).sort();
                const low = sorted[Math.floor(sorted.length * 0.02)];
                const high = sorted[Math.floor(sorted.length * 0.98)];
                const span = Math.max(0.05, high - low);
                // Then a floor, so the near-white of a screenshot stays clean paper.
                for (let i = 0; i < dark.length; i++) dark[i] = clamp(((dark[i] - low) / span - 0.12) / 0.88);
                return { dark };
            })(),
        );
    }
    return toneCache.get(key)!;
}

/** Separable box blur, for sampling a cell's average tone. */
function blur(source: Float32Array, radius: number): Float32Array {
    const pass = (input: Float32Array, horizontal: boolean) => {
        const output = new Float32Array(input.length);
        const size = radius * 2 + 1;
        for (let line = 0; line < (horizontal ? H : W); line++) {
            const length = horizontal ? W : H;
            const at = (i: number) => (horizontal ? line * W + i : i * W + line);
            let sum = 0;
            for (let i = -radius; i <= radius; i++) sum += input[at(clamp(i, 0, length - 1))];
            for (let i = 0; i < length; i++) {
                output[at(i)] = sum / size;
                sum += input[at(Math.min(length - 1, i + radius + 1))] - input[at(Math.max(0, i - radius))];
            }
        }
        return output;
    };
    return pass(pass(source, true), false);
}

const sample = (field: Float32Array, x: number, y: number) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return 0;
    return field[Math.floor(y) * W + Math.floor(x)];
};

async function encode(alpha: Uint8Array): Promise<string> {
    const rgba = Buffer.alloc(W * H * 4);
    for (let i = 0; i < alpha.length; i++) rgba[i * 4 + 3] = alpha[i];
    const png = await sharp(rgba, { raw: { width: W, height: H, channels: 4 } })
        .png({ palette: true, colours: 16, compressionLevel: 9 })
        .toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
}

/** Amplitude-modulated dots on a 45° screen, like a newspaper photo. */
function halftone({ dark }: Tones, cell = 9, angle = Math.PI / 4): Uint8Array {
    const field = blur(dark, Math.round(cell / 2));
    const out = new Uint8Array(W * H);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
            const u = (x * cos + y * sin) / cell;
            const v = (-x * sin + y * cos) / cell;
            const cu = Math.floor(u) + 0.5;
            const cv = Math.floor(v) + 0.5;
            const tone = sample(field, (cu * cos - cv * sin) * cell, (cu * sin + cv * cos) * cell);
            const radius = Math.sqrt(tone) * 0.74;
            const distance = Math.hypot(u - cu, v - cv);
            out[y * W + x] = Math.round(clamp((radius - distance) * cell + 0.5) * 255);
        }
    }
    return out;
}

/** Engraving-style line screen: one line per row, thicker where it's darker. */
function lines({ dark }: Tones, period = 7): Uint8Array {
    const field = blur(dark, 2);
    const out = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
            const v = (y + x * 0.18 + 1.6 * Math.sin(x / 41)) / period;
            const offset = Math.abs(v - Math.floor(v) - 0.5) * period;
            const half = field[y * W + x] * period * 0.55;
            out[y * W + x] = Math.round(clamp(half - offset + 0.5) * 255);
        }
    }
    return out;
}

/** A tired photocopier: hard contrast, ragged edges, toner specks. Its box
    is the shared grid (see makePrint). */
function copy({ dark }: Tones, seed: string): Uint8Array {
    const random = createSeededRandom(seed);
    const field = blur(dark, 1);
    const out = new Uint8Array(W * H);
    for (let i = 0; i < out.length; i++) {
        const tone = clamp((field[i] - 0.5) * 2.4 + 0.5);
        const threshold = 0.5 + (random() - 0.5) * 0.35;
        const speck = random() < 0.0012;
        out[i] = tone > threshold || speck ? 255 : 0;
    }
    return out;
}

/* The boil: FeaturedProject's hover redraws the dither a few times a second,
   like the line boil of a hand-drawn cartoon. Each take is the same print
   dithered again, its tones nudged and its edges pushed about by a smooth
   noise field. Solid marks (the robin, the computer) have no grey to
   re-roll, so the wobble is what moves them. Picked in the lab: "subtle". */
const TAKE_TONE = 0.14;
/** How far the edges wander, in dither bits (2px each). */
const TAKE_WOBBLE = 1.2;
/** How often the wobble changes direction, in bits. */
const TAKE_CELL = 9;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** `field` (w × h) pushed about by smooth seeded noise. Reads the nearest bit,
    not a blend: blending would grey thin paper lines, and they'd fill in. */
function wobble(field: Float32Array, w: number, h: number, seed: string): Float32Array {
    const random = createSeededRandom(seed);
    const gw = Math.ceil(w / TAKE_CELL) + 2;
    const gh = Math.ceil(h / TAKE_CELL) + 2;
    const offsets = [0, 1].map(() => Float32Array.from({ length: gw * gh }, () => (random() * 2 - 1) * TAKE_WOBBLE));
    const noise = (grid: Float32Array, x: number, y: number) => {
        const gx = x / TAKE_CELL;
        const gy = y / TAKE_CELL;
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
        for (let x = 0; x < w; x++) {
            const nx = Math.round(x + noise(offsets[0], x, y));
            const ny = Math.round(y + noise(offsets[1], x, y));
            out[y * w + x] = nx < 0 || ny < 0 || nx >= w || ny >= h ? 0 : field[ny * w + nx];
        }
    }
    return out;
}

/** 1-bit Atkinson dither at half resolution, like an early Mac. With a
    `take` seed, one of the boil's takes instead of the print itself. */
function dither({ dark }: Tones, take?: string): Uint8Array {
    const w = W / 2;
    const h = Math.floor(H / 2);
    let work: Float32Array = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const i = y * 2 * W + x * 2;
            work[y * w + x] = (dark[i] + dark[i + 1] + dark[i + W] + dark[i + W + 1]) / 4;
        }
    }
    if (take) {
        work = wobble(work, w, h, `${take}-wobble`);
        const random = createSeededRandom(take);
        // Blank paper stays blank: noise there would print stray dots.
        for (let i = 0; i < work.length; i++) if (work[i] > 0.02) work[i] += (random() - 0.5) * 2 * TAKE_TONE;
    }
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
    const out = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
            const bx = x >> 1;
            const by = Math.min(h - 1, y >> 1);
            // The box: one bit in every 4×4, staggered, like a screen's lightest grey.
            const grid = by % 4 === 0 && (bx + (by % 8 === 0 ? 0 : 2)) % 4 === 0;
            out[y * W + x] = bits[by * w + bx] || grid ? 255 : 0;
        }
    }
    return out;
}

/** The box for grain processes: a 2px dot every 8px, staggered, OR'd in. */
function withGrid(mask: Uint8Array): Uint8Array {
    for (let y = 0; y < H; y++) {
        if (y % 8 > 1) continue;
        const shift = y % 16 < 8 ? 0 : 4;
        for (let x = shift; x < W; x += 8) {
            mask[y * W + x] = 255;
            if (x + 1 < W) mask[y * W + x + 1] = 255;
        }
    }
    return mask;
}

/** Stochastic grain in 2px clumps, for the mezzotint. */
function grain(tone: (i: number) => number, seed: string): Uint8Array {
    const random = createSeededRandom(seed);
    const out = new Uint8Array(W * H);
    for (let y = 0; y < H; y += 2) {
        for (let x = 0; x < W; x += 2) {
            const i = y * W + x;
            const on = random() < tone(i) ? 255 : 0;
            out[i] = on;
            if (x + 1 < W) out[i + 1] = on;
            if (y + 1 < H) {
                out[i + W] = on;
                if (x + 1 < W) out[i + W + 1] = on;
            }
        }
    }
    return out;
}

export function makePrint(source: PrintSource, treatment: Treatment): Promise<Print> {
    const key = `${JSON.stringify(source)}|${treatment}`;
    if (!printCache.has(key)) {
        printCache.set(
            key,
            (async () => {
                const tones = withFloor(await loadTones(source), BOX_FLOOR[treatment]);
                const mask =
                    treatment === "halftone" ? halftone(tones)
                    : treatment === "lines" ? lines(tones)
                    : treatment === "copy" ? withGrid(copy(tones, key))
                    : treatment === "dither" ? dither(tones)
                    : withGrid(grain((i) => tones.dark[i] ** 1.15, key));
                return { mask: await encode(mask) };
            })(),
        );
    }
    return printCache.get(key)!;
}

/** The dither's two boil takes (see TAKE_WOBBLE), to show after the print
    itself. `seed` keeps them the same from build to build. */
export function makeBoil(source: PrintSource, seed: string): Promise<Print[]> {
    const key = `${JSON.stringify(source)}|boil|${seed}`;
    if (!boilCache.has(key)) {
        boilCache.set(
            key,
            (async () => {
                const tones = await loadTones(source);
                return Promise.all([1, 2].map(async (take) => ({ mask: await encode(dither(tones, `${seed}-boil-${take}`)) })));
            })(),
        );
    }
    return boilCache.get(key)!;
}
