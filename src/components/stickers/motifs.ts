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
const BROWN = "#5a3520";
const STRAW = "#e2c48d";
const PINK = "#ee9c86";

export type Motif = { id: string; name: string; art: string };
/** The form shows one family at a time, under its name. */
export type Family = { id: string; name: string; motifs: Motif[] };

const BEAK = 4;

/** The logo's robin, fitted into the box. Without its pupil or its beak, a
    mood can draw its own. Resting, the white of the eye sits at 67 22, radius
    11, and the head at 64 26, radius 20. */
function robin(mood: BirdMoodKey, { pupil = true, beak = true } = {}): string {
    const { parts, transform, bbox } = BIRD_MOODS[mood];
    const scale = 90 / Math.max(bbox.w, bbox.h);
    const x = (100 - bbox.w * scale) / 2 - bbox.x * scale;
    const y = (100 - bbox.h * scale) / 2 - bbox.y * scale;
    const paths = parts
        .filter((p, i) => (pupil || p.class !== "bird-pupil") && (beak || i !== BEAK))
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

const dot = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;

/** n petals around a centre. */
const petals = (n: number, cx: number, cy: number, rx: number, ry: number, fill: string) =>
    Array.from(
        { length: n },
        (_, i) =>
            `<ellipse cx="${cx}" cy="${cy - ry}" rx="${rx}" ry="${ry}" fill="${fill}" transform="rotate(${(360 / n) * i} ${cx} ${cy})"/>`,
    ).join("");

const stem = (d: string, width = 3, colour = GREEN) =>
    `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round"/>`;

const leaf = (x: number, y: number, angle: number, size = 1) =>
    `<path d="M0 0C6-9 18-10 25-2C18 6 6 7 0 0Z" fill="${GREEN}" transform="translate(${x} ${y}) rotate(${angle}) scale(${size})"/>`;

/** Points on a circle, from the top. */
const around = (n: number, cx: number, cy: number, radius: (i: number) => number) =>
    Array.from({ length: n }, (_, i) => {
        const angle = (2 * Math.PI * i) / n - Math.PI / 2;
        return [cx + Math.cos(angle) * radius(i), cy + Math.sin(angle) * radius(i)].map((v) => Number(v.toFixed(1)));
    });

const star = (cx: number, cy: number, r: number, fill: string) =>
    `<path d="M${around(10, cx, cy, (i) => (i % 2 ? r * 0.48 : r)).map((p) => p.join(" ")).join("L")}Z" fill="${fill}" stroke="${fill}" stroke-width="${r * 0.14}" stroke-linejoin="round"/>`;

const cloud = (x: number, y: number, size: number) =>
    `<path d="M-30 14C-44 14-45-6-30-7C-30-24-6-28 0-14C10-23 28-15 25-3C40-4 41 14 28 14Z" fill="${SKY}" transform="translate(${x} ${y}) scale(${size})"/>`;

const drop = (x: number, y: number, size = 1) =>
    `<path d="M0-8C4-2 6 1 6 4.5A6 6 0 0 1-6 4.5C-6 1-4-2 0-8Z" fill="${BLUE}" transform="translate(${x} ${y}) rotate(14) scale(${size})"/>`;

const note = (x: number, y: number, colour: string, size = 1) =>
    `<g transform="translate(${x} ${y}) scale(${size})"><ellipse rx="4.6" ry="3.5" fill="${colour}" transform="rotate(-20)"/>${line("M3.8-1V-16C6-12 11-12 10-6", colour, 2.2)}</g>`;

export const word = (lines: string[], colour: string, size: number) =>
    lines
        .map(
            (line, i) =>
                `<text x="50" y="${50 + (i - (lines.length - 1) / 2) * size * 0.62}" text-anchor="middle" dominant-baseline="central" font-family="LiebeHeide, cursive" font-weight="bold" font-size="${size}" fill="${colour}">${line}</text>`,
        )
        .join("");

/** Sits on the back of the head, clear of the eye. */
const hat = `<g transform="rotate(-24 54 7)"><path d="M44 9L54-12L64 9Z" fill="${RED}"/><circle cx="54" cy="-12" r="4" fill="${YELLOW}"/></g>`;

/** Anything else on the head: drawn upwards from its centre, then tilted back. */
const worn = (art: string, tilt = -24) => `<g transform="translate(63.6 25.5) rotate(${tilt})">${art}</g>`;

/** Eye shut with joy. */
const shut = line("M61 25Q67 15 73 25");

/** Half asleep or annoyed: the lid, and what's left to see under it. */
const lid = `<circle cx="68" cy="25" r="4.5" fill="${INK}"/><path d="M55.8 20A11.4 11.4 0 1 1 78 25Z" fill="${INK}"/>`;

export const families: Family[] = [
    {
        id: "robin",
        name: "Robin",
        motifs: [
            { id: "robin-resting", name: "Calm", art: robin("resting") },
            { id: "robin-happy", name: "Happy", art: `${robin("resting", { pupil: false })}${shut}` },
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
                art: `${robin("resting", { pupil: false })}${lid}${line("M83 7L87-1M88 12L96 7M90 18H99", RED)}`,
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
            {
                id: "robin-flower",
                name: "With a flower",
                art: `${robin("resting", { pupil: false })}${shut}${stem("M80 33C90 31 96 25 100 14", 2.5)}${leaf(93, 27, 20, 0.5)}${petals(8, 101, 7, 3.6, 6.5, RED)}${dot(101, 7, 4, YELLOW)}`,
            },
            {
                id: "robin-singing",
                name: "Singing",
                art: `${robin("resting", { pupil: false, beak: false })}${shut}<path d="M79 17L96 13L83 26ZM82 26L93 34L77 34Z" fill="${INK}"/>${note(94, 4, BLUE)}${note(107, 20, RED, 0.8)}`,
            },
            {
                id: "robin-laughing",
                name: "Laughing",
                art: `${robin("resting", { pupil: false })}${line("M64 18.8L69.5 22L64 25.2", INK, 2.8)}<g transform="translate(43 -55) rotate(12 50 50)">${word(["ha ha"], RED, 25)}</g>`,
            },
            {
                id: "robin-shy",
                name: "Shy",
                art: `${robin("resting", { pupil: false })}${dot(71, 26, 5, INK)}<ellipse cx="57" cy="37" rx="6" ry="3.6" fill="${PINK}"/>`,
            },
            {
                id: "robin-dizzy",
                name: "Dizzy",
                art: `${robin("resting", { pupil: false })}${line("M67 22C68.5 20.5 70.5 22.5 69 24.3C67 26.5 62.8 24.5 63.3 20.8C64 16.8 70 15.5 73 19C76 23.5 73 29.5 67.5 30.3", INK, 2.2)}${star(43, 2, 5.5, YELLOW)}${star(62, -5, 6.5, YELLOW)}${star(82, 0, 5.5, YELLOW)}`,
            },
            {
                id: "robin-cosy",
                name: "Cosy",
                art: `${robin("resting")}${worn(`<path d="M-15-18C-15-38 15-38 15-18Z" fill="${BLUE}"/><rect x="-17.5" y="-21" width="35" height="7" rx="3.5" fill="${SKY}"/>${dot(0, -35, 4.5, SKY)}`, -30)}${line("M38 40Q58 56 80 40M66 49L69 66", RED, 9)}`,
            },
            {
                id: "robin-holiday",
                name: "On holiday",
                art: `${robin("resting")}${worn(`<path d="M-13-16C-13-35 13-35 13-16Z" fill="${YELLOW}"/><path d="M-13-16L-12.3-21.5H12.3L13-16Z" fill="${RED}"/><path d="M-27-14Q0-20 27-14Q0-10-27-14Z" fill="${YELLOW}" stroke="${YELLOW}" stroke-width="2.5" stroke-linejoin="round"/>`, -26)}`,
            },
            {
                id: "robin-proud",
                name: "Proud",
                art: `${robin("resting", { pupil: false })}${shut}${worn(`<path d="M-11-18L-14-33L-6-27L0-37L6-27L14-33L11-18Z" fill="${YELLOW}" stroke="${YELLOW}" stroke-width="2" stroke-linejoin="round"/>${dot(0, -23, 2.3, RED)}`)}`,
            },
            {
                id: "robin-rained-on",
                name: "Rained on",
                art: `<g transform="translate(9 35) scale(.68)">${robin("resting", { pupil: false })}${lid}</g>${cloud(55, 14, 0.87)}${drop(34, 38, 0.7)}${drop(81, 38, 0.7)}${drop(86, 57, 0.7)}`,
            },
        ],
    },
    {
        id: "garden",
        // Flowers in the spirit of robrob.art.
        name: "Garden",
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
                art: `${stem("M50 96V55", 4)}${leaf(50, 82, -25)}${leaf(50, 72, 205)}${petals(14, 50, 38, 6, 16, YELLOW)}<circle cx="50" cy="38" r="14" fill="${BROWN}"/>`,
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
            {
                id: "tulip",
                name: "Tulip",
                art: `${stem("M50 96C48 80 51 70 50 52", 3.5)}${leaf(50, 92, -62, 1.5)}${leaf(49, 92, 236, 1.3)}<path d="M29 16C26 44 36 56 50 56C64 56 74 44 71 16L60 28L50 10L40 28Z" fill="${RED}" stroke="${RED}" stroke-width="3" stroke-linejoin="round"/>`,
            },
            {
                id: "clover",
                name: "Lucky clover",
                art: `${stem("M52 52C54 70 60 82 72 94", 4)}${[12, 102, 192, 282]
                    .map(
                        (turn) =>
                            `<path d="M0 0C-25-12-20-39-8-39C-3-39 0-34 0-28C0-34 3-39 8-39C20-39 25-12 0 0Z" fill="${GREEN}" transform="translate(50 46) rotate(${turn}) translate(0 -3.5)"/>`,
                    )
                    .join("")}`,
            },
            {
                id: "toadstool",
                name: "Toadstool",
                art: `<path d="M41 48C43 66 38 80 34 92H66C62 80 57 66 59 48Z" fill="${STRAW}"/><path d="M8 52C8 4 92 4 92 52C92 58 8 58 8 52Z" fill="${RED}"/>${dot(33, 34, 6.5, WHITE)}${dot(56, 25, 7.5, WHITE)}${dot(74, 42, 5.5, WHITE)}${dot(49, 45, 4, WHITE)}`,
            },
            {
                id: "cactus",
                name: "Cactus",
                art: `${line("M50 92V30", GREEN, 21)}${line("M50 70H25V48M50 58H76V36", GREEN, 12)}${line("M46 44V50M54 56V62M46 70V76M55 82V86M25 52V56M76 42V46", WHITE, 1.8)}${petals(7, 50, 16, 3.6, 7, RED)}${dot(50, 16, 3.8, YELLOW)}`,
            },
            {
                id: "dandelion",
                name: "Dandelion",
                art: `${stem("M46 98C44 78 50 62 49 42")}${around(15, 49, 38, () => 27)
                    .map(([x, y]) => `${line(`M49 38L${x} ${y}`, INK, 1.6)}${dot(x, y, 3.6, SKY)}`)
                    .join("")}${dot(49, 38, 5, BROWN)}${line("M88 14L96 6", INK, 1.6)}${dot(97, 5, 3.4, SKY)}`,
            },
            {
                id: "berries",
                name: "Berries",
                art: `${stem("M22 14C40 22 54 36 60 58", 3.5, BROWN)}${stem("M44 27C42 40 38 50 34 58M52 38C62 42 72 46 80 56", 2.5, BROWN)}${leaf(26, 16, -30, 1.1)}${leaf(38, 23, -48, 1.2)}${leaf(30, 18, 100)}${dot(33, 66, 11, RED)}${dot(60, 68, 12, RED)}${dot(84, 64, 11, RED)}${dot(46, 84, 10, RED)}${dot(74, 86, 10, RED)}`,
            },
        ],
    },
    {
        // What a postcard is about: the weather, and where you are.
        id: "travel",
        name: "Travel",
        motifs: [
            {
                id: "sun",
                name: "Sun",
                art: `${Array.from({ length: 12 }, (_, i) => {
                    const colour = i % 2 ? RED : YELLOW;
                    return `<path d="M-5-29L0-45L5-29Z" fill="${colour}" stroke="${colour}" stroke-width="2" stroke-linejoin="round" transform="translate(50 50) rotate(${i * 30})"/>`;
                }).join("")}${dot(50, 50, 24, YELLOW)}`,
            },
            { id: "rain", name: "Rain", art: `${cloud(50, 36, 1.25)}${drop(28, 70)}${drop(50, 80)}${drop(70, 68)}` },
            {
                id: "rainbow",
                name: "Rainbow",
                art: [RED, YELLOW, GREEN, BLUE]
                    .map((colour, i) => {
                        const r = 44 - i * 11;
                        return `<path d="M${50 - r} 74A${r} ${r} 0 0 1 ${50 + r} 74" fill="none" stroke="${colour}" stroke-width="11.4"/>`;
                    })
                    .join(""),
            },
            {
                id: "snow",
                name: "Snow",
                art: [0, 60, 120, 180, 240, 300]
                    .map((turn) => `<g transform="translate(50 50) rotate(${turn})">${line("M0 0V-40M0-26L-10-35M0-26L10-35M0-13L-7-19M0-13L7-19", BLUE, 5)}</g>`)
                    .join(""),
            },
            {
                id: "moon",
                name: "Moon",
                // The disc behind keeps the sticker whole inside the crescent.
                art: `${dot(56, 50, 36, WHITE)}<path d="M62 12A40 40 0 1 0 88 66A34 34 0 1 1 62 12Z" fill="${YELLOW}"/>${star(78, 30, 9, BLUE)}${star(94, 48, 5, BLUE)}`,
            },
            {
                id: "sea",
                name: "Sea",
                art: `<path d="M22 50A28 28 0 0 1 78 50Z" fill="${RED}"/>${line("M8 60q7-8 14 0t14 0t14 0t14 0t14 0t14 0M14 74q7-8 14 0t14 0t14 0t14 0t14 0M20 88q7-8 14 0t14 0t14 0t14 0t14 0", BLUE, 5.5)}`,
            },
            {
                id: "mountains",
                name: "Mountains",
                art: `${dot(74, 24, 12, YELLOW)}<path d="M36 88L68 38L98 88Z" fill="${LILAC}" stroke="${LILAC}" stroke-width="3" stroke-linejoin="round"/><path d="M4 88L38 20L72 88Z" fill="${GREEN}" stroke="${GREEN}" stroke-width="3" stroke-linejoin="round"/><path d="M38 20L25.5 45L33 41L39 48L45 41L50.5 45Z" fill="${WHITE}"/>`,
            },
            {
                id: "sailing",
                name: "Sailing",
                art: `<path d="M54 10V64H88C84 40 72 22 54 10Z" fill="${RED}"/><path d="M47 22V64H18C24 48 34 34 47 22Z" fill="${LILAC}"/><path d="M10 70H92C88 84 80 88 72 88H30C20 88 14 82 10 70Z" fill="${INK}"/>`,
            },
            {
                id: "ice-cream",
                name: "Ice cream",
                art: `<path d="M30 52L50 98L70 52Z" fill="${STRAW}" stroke="${STRAW}" stroke-width="3" stroke-linejoin="round"/>${line("M38 60L56 82M62 60L45 82", "#c9a35f", 2)}${dot(37, 42, 16, LILAC)}${dot(63, 42, 16, YELLOW)}${dot(50, 22, 16.5, RED)}`,
            },
        ],
    },
    {
        id: "words",
        // In the pen the postcards are written with.
        name: "Words",
        motifs: [
            { id: "hi", name: "hi!", art: word(["hi!"], BLUE, 80) },
            { id: "was-here", name: "was here", art: word(["I was", "here"], INK, 44) },
            { id: "nice", name: "nice one", art: word(["nice", "one"], RED, 52) },
            { id: "thank-you", name: "thank you", art: word(["thank", "you"], BLUE, 50) },
            { id: "miss-you", name: "miss you", art: word(["miss", "you"], RED, 54) },
            { id: "wow", name: "wow!", art: word(["wow!"], INK, 56) },
            { id: "moin", name: "moin!", art: word(["moin!"], GREEN, 47) },
            { id: "ciao", name: "ciao!", art: word(["ciao!"], RED, 56) },
            { id: "see-you-soon", name: "see you soon", art: word(["see you", "soon"], INK, 38) },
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
    {
        id: "shapes",
        // The geometry from the postcard stamps.
        name: "Shapes",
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
            { id: "dot", name: "Dot", art: dot(50, 50, 30, RED) },
            { id: "star", name: "Star", art: star(50, 53, 42, YELLOW) },
            {
                id: "arches",
                name: "Arches",
                art: `<path d="M10 82V50A40 40 0 0 1 90 50V82H72V50A22 22 0 0 0 28 50V82Z" fill="${BLUE}"/><path d="M34 82V50A16 16 0 0 1 66 50V82Z" fill="${RED}"/>`,
            },
            { id: "squiggle", name: "Squiggle", art: line("M12 62C20 22 34 22 38 50S54 82 62 50S80 22 88 44", LILAC, 15) },
        ],
    },
];

const art = new Map(families.flatMap((f) => f.motifs).map((m) => [m.id, m.art]));

export const motifArt = (id: string) => art.get(id);
