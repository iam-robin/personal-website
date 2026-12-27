/**
 * The stickers, drawn in a 0 0 100 100 box. Postcards store the ids, so they
 * stay as they are: a card loses a sticker whose id is gone.
 */
import { BIRD_MOODS, type BirdMoodKey } from "../../data/birdShape";

const INK = "#1a1919";
const WHITE = "#fbfaf6";
const RED = "#d9482b";
const BLUE = "#2f45c5";
const GREEN = "#1f5c4a";
const YELLOW = "#f0b429";
const LILAC = "#b79fcb";
const SKY = "#97aad6";

export type Motif = { id: string; name: string; art: string };
export type Family = { id: string; name: string; note: string; motifs: Motif[] };

/** The logo's robin, fitted into the box. Without its pupil, a mood can
    draw its own eye: the white of it sits at 67 22, radius 11. */
function robin(mood: BirdMoodKey, { pupil = true } = {}): string {
    const { parts, transform, bbox } = BIRD_MOODS[mood];
    const scale = 90 / Math.max(bbox.w, bbox.h);
    const x = (100 - bbox.w * scale) / 2 - bbox.x * scale;
    const y = (100 - bbox.h * scale) / 2 - bbox.y * scale;
    const paths = parts
        .filter((p) => pupil || p.class !== "bird-pupil")
        .map((p) =>
            p.strokeWidth
                ? `<path d="${p.d}" fill="none" stroke="${INK}" stroke-width="${p.strokeWidth}" stroke-linecap="round"/>`
                : `<path d="${p.d}" fill="${p.role === "void" ? WHITE : INK}"/>`,
        )
        .join("");
    const inner = transform ? `<g transform="${transform}">${paths}</g>` : paths;
    return `<g transform="translate(${x} ${y}) scale(${scale})">${inner}</g>`;
}

const line = (d: string, colour = INK, width = 3) =>
    `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** n petals around a centre. */
const petals = (n: number, cx: number, cy: number, rx: number, ry: number, fill: string) =>
    Array.from(
        { length: n },
        (_, i) =>
            `<ellipse cx="${cx}" cy="${cy - ry}" rx="${rx}" ry="${ry}" fill="${fill}" transform="rotate(${(360 / n) * i} ${cx} ${cy})"/>`,
    ).join("");

const stem = (d: string, width = 3, colour = GREEN) =>
    `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round"/>`;

const leaf = (x: number, y: number, angle: number, fill = GREEN) =>
    `<path d="M0 0C6-9 18-10 25-2C18 6 6 7 0 0Z" fill="${fill}" transform="translate(${x} ${y}) rotate(${angle})"/>`;

export const word = (lines: string[], colour: string, size: number) =>
    lines
        .map(
            (line, i) =>
                `<text x="50" y="${50 + (i - (lines.length - 1) / 2) * size * 0.62}" text-anchor="middle" dominant-baseline="central" font-family="LiebeHeide, cursive" font-weight="bold" font-size="${size}" fill="${colour}">${line}</text>`,
        )
        .join("");

/** Sits on the back of the head, clear of the eye. */
const hat = `<g transform="rotate(-24 54 7)"><path d="M44 9L54-12L64 9Z" fill="${RED}"/><circle cx="54" cy="-12" r="4" fill="${YELLOW}"/></g>`;

const happy = () => `${robin("resting", { pupil: false })}${line("M61 25Q67 15 73 25")}`;

export const families: Family[] = [
    {
        id: "robin",
        name: "The robin",
        note: "One bird, a handful of moods.",
        motifs: [
            { id: "robin-resting", name: "Calm", art: robin("resting") },
            {
                id: "robin-happy",
                name: "Happy",
                art: happy(),
            },
            { id: "robin-smitten", name: "Smitten", art: robin("smitten") },
            {
                id: "robin-party",
                name: "Party",
                art: `${robin("resting")}${hat}`,
            },
            {
                id: "robin-cool",
                name: "Cool",
                art: `${robin("resting", { pupil: false })}${line("M58 18L43 16", RED)}<path d="M56 16H81V20C81 27 76 31 69 31C61 31 56 26 56 20Z" fill="${INK}" stroke="${RED}" stroke-width="3" stroke-linejoin="round"/>${line("M61 24L66 19", WHITE, 2)}`,
            },
            { id: "robin-startled", name: "Startled", art: robin("startled") },
            {
                id: "robin-grumpy",
                name: "Grumpy",
                // A heavy lid, slanting down towards the beak.
                art: `${robin("resting", { pupil: false })}<circle cx="68" cy="25" r="4.5" fill="${INK}"/><path d="M55.8 20A11.4 11.4 0 1 1 78 25Z" fill="${INK}"/>${line("M83 7L87-1M88 12L96 7M90 18H99", RED)}`,
            },
            {
                id: "robin-sad",
                name: "Sad",
                art: `${robin("resting", { pupil: false })}<circle cx="66" cy="26" r="5" fill="${INK}"/><path d="M56 25A11.4 11.4 0 1 1 78.2 20Z" fill="${INK}"/><path d="M76 33C80 39 83 43 80 46C77 49 72 47 72 43C72 40 74 37 76 33Z" fill="${SKY}"/>`,
            },
            {
                id: "robin-sleepy",
                name: "Sleepy",
                art: `${robin("resting", { pupil: false })}${line("M60 23Q67 28 74 23")}${line("M80 4H88L80 13H88", BLUE, 2.5)}${line("M91-7H102L91 5H102", BLUE, 3)}`,
            },
        ],
    },
    {
        id: "garden",
        name: "Garden",
        note: "Flowers in the spirit of robrob.art.",
        motifs: [
            {
                id: "poppy",
                name: "Poppy",
                art: `${stem("M48 96C54 74 44 62 50 44", 2.5, INK)}${stem("M49 76C38 68 34 60 30 52", 2, INK)}<path d="M26 54C20 44 28 38 33 45C38 41 40 52 30 55Z" fill="${RED}"/><path d="M22 30C20 10 42 8 50 20C60 6 82 14 78 32C76 48 58 50 50 46C38 52 24 46 22 30Z" fill="${RED}"/><circle cx="50" cy="31" r="7" fill="${INK}"/>`,
            },
            {
                id: "daisy",
                name: "Daisy",
                art: `${stem("M50 96C47 80 53 66 50 50")}${leaf(49, 80, -35)}${petals(11, 50, 36, 5.5, 14, LILAC)}<circle cx="50" cy="36" r="10" fill="${YELLOW}"/>`,
            },
            {
                id: "sunflower",
                name: "Sunflower",
                art: `${stem("M50 96V55", 4)}${leaf(50, 82, -25)}${leaf(50, 72, 205)}${petals(14, 50, 38, 6, 16, YELLOW)}<circle cx="50" cy="38" r="14" fill="#5a3520"/>`,
            },
            {
                id: "bluebell",
                name: "Bluebells",
                art: `${stem("M44 96C46 60 40 30 66 14")}${[
                    [62, 18],
                    [46, 32],
                    [58, 46],
                    [36, 56],
                ]
                    .map(
                        ([x, y]) =>
                            `<path d="M${x - 10} ${y + 17}C${x - 10} ${y - 4} ${x + 10} ${y - 4} ${x + 10} ${y + 17}L${x + 5} ${y + 13}L${x} ${y + 18}L${x - 5} ${y + 13}Z" fill="${BLUE}"/>`,
                    )
                    .join("")}${leaf(44, 92, -65)}${leaf(44, 90, 245)}`,
            },
            {
                id: "sprig",
                name: "Sprig",
                art: `${stem("M22 90C44 72 56 48 72 14")}${leaf(33, 79, -5)}${leaf(34, 78, -100)}${leaf(47, 62, -5)}${leaf(48, 61, -100)}${leaf(60, 42, -8)}${leaf(60, 41, -105)}${leaf(71, 18, -65)}`,
            },
        ],
    },
    {
        id: "shapes",
        name: "Shapes",
        note: "The geometry from the postcard stamps.",
        motifs: [
            {
                id: "quarters",
                name: "Quarters",
                art: `<path d="M12 50V12A38 38 0 0 1 50 50Z" fill="${BLUE}"/><path d="M50 12H88V50H50Z" fill="${SKY}"/><path d="M12 50H50V88H12Z" fill="${RED}"/><path d="M50 50H88A38 38 0 0 1 50 88Z" fill="${GREEN}"/>`,
            },
            {
                id: "sunrise",
                name: "Sunrise",
                art: `<path d="M10 62A40 40 0 0 1 90 62Z" fill="${YELLOW}"/><path d="M10 66H90V76H10ZM22 80H78V88H22Z" fill="${RED}"/>`,
            },
            {
                id: "half-moons",
                name: "Halves",
                art: `<path d="M14 14A36 36 0 0 1 14 86Z" fill="${LILAC}"/><path d="M86 14A36 36 0 0 0 86 86Z" fill="${GREEN}"/>`,
            },
            {
                id: "asterisk",
                name: "Asterisk",
                art: `<g stroke="${RED}" stroke-width="15" stroke-linecap="round"><path d="M50 14V86M19 32L81 68M19 68L81 32"/></g>`,
            },
            { id: "dot", name: "Dot", art: `<circle cx="50" cy="50" r="30" fill="${RED}"/>` },
        ],
    },
    {
        id: "words",
        name: "Handwritten",
        note: "In the pen the postcards are written with.",
        motifs: [
            { id: "hi", name: "hi!", art: word(["hi!"], BLUE, 80) },
            { id: "was-here", name: "was here", art: word(["I was", "here"], INK, 44) },
            { id: "nice", name: "nice one", art: word(["nice", "one"], RED, 52) },
            {
                id: "heart",
                name: "Heart",
                art: `<path d="M50 84C22 66 10 50 14 35C19 17 43 17 50 35C58 16 84 18 87 37C89 54 70 70 50 84Z" fill="${RED}"/>`,
            },
            {
                id: "scribble",
                name: "Look here",
                art: `${stem("M14 20C62 8 88 36 68 70", 6, INK)}${stem("M54 58L67 73L82 60", 6, INK)}`,
            },
        ],
    },
];

const art = new Map(families.flatMap((f) => f.motifs).map((m) => [m.id, m.art]));

export const motifArt = (id: string) => art.get(id);
