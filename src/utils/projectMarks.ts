/**
 * Each featured project's mark, printed in ink for its thumbnail
 * (FeaturedProject). The mark is the project's logo where it has one: the
 * robin, robrob's computer with its eyes. Matchprint has none, so one of its
 * flags; one canvas has none yet, so its favicon's brush stroke for now.
 *
 * The process is dither for now, picked in /lab/featured-projects, where the
 * other four and the collage are still being tried.
 */
import type { CollectionEntry } from "astro:content";
import { makePrint, type Print, type PrintSource, type Treatment } from "./printTreatments";

const TREATMENT: Treatment = "dither";

/** By project id. `scale` is the share of the frame the mark fills. */
export const marks: Record<string, PrintSource> = {
    "one-canvas-many-hands": { path: "src/assets/projects/one-canvas-many-hands/marks/stroke.png", scale: 0.4 },
    geeenerated: { path: "src/assets/projects/robrob-art/logo.png", scale: 0.4 },
    matchprint: { path: "src/assets/projects/matchprint/object-flag.png", scale: 0.42 },
    "personal-website": { path: "src/assets/projects/personal-website/object.png", scale: 0.34 },
};

/** The printed mark, or undefined for a project without one. */
export const getProjectPrint = async (project: CollectionEntry<"projects">): Promise<Print | undefined> => {
    const source = marks[project.id];
    return source ? makePrint(source, TREATMENT) : undefined;
};
