import { createSeededRandom } from "./seededRandom";

const penColors = [
    "#000000", // Black
    "#0A3161", // Navy Blue
    "#00356B", // Dark Blue
    "#1F3A3D", // Dark Teal
    "#2E5090", // Royal Blue
    "#3B2F2F", // Dark Brown
];

const paperColors = [
    "#FCFAF7", // Off-white
    "#FAF9F6", // Eggshell
    "#F9F8F4", // Lighter Cream
    "#F8F7F2", // Pale Parchment
    "#F9F6F0", // Soft Ivory
    "#F8F6F2", // Pale Beige
    "#F7F4EF", // Lighter Antique
    "#F2F0E6", // Soft Ecru
];

/**
 * What's left to chance on a card: paper, pen, a hand that isn't quite steady,
 * and how it was postmarked. Drawn from the form's signed token, so the card
 * beside the form is the one that gets stored, without sending it along.
 */
export function drawLook(token: string) {
    const rand = createSeededRandom(token);
    /** A whole number, both ends included. */
    const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
    const pick = (list: string[]) => list[int(0, list.length - 1)];

    return {
        penColor: pick(penColors),
        paperColor: pick(paperColors),
        marginBottom: int(0, 7),
        marginRight: int(0, 7),
        rotation: int(-2, 1),
        fontSizeFactor: 0.9 + rand() * 0.2,
        lineHeight: 1.1 + rand() * 0.4,
        authorLeftOffset: int(-5, 4),
        authorTopOffset: int(-3, 2),
        authorRotation: int(-3, 2),
        dateLeftOffset: int(-5, 4),
        dateTopOffset: int(-3, 2),
        dateRotation: int(-3, 2),
        bodyLeftOffset: int(-4, 3),
        bodyTopOffset: int(-4, 3),
        bodyRotation: int(-2, 1),
        postOfficeStampTop: int(-12, 80), // px at the 672px design width
        postOfficeStampRight: int(-12, 120),
        postOfficeStampRotation: int(-15, 15), // degrees
        wavyStampTop: int(4, 72),
        wavyStampRight: int(-24, 72),
        wavyStampRotation: int(-10, 10),
    };
}
