import { getCollection } from "astro:content";
import { art, type Slide } from "../data/homeCarousels";

export { ROBROB_ART } from "../loaders/robrobArt";

// Pictures and loops are downloaded by loaders/robrobArt.ts and looked up by file name.
const images = import.meta.glob<{ default: ImageMetadata }>("../generated/robrob-art/*.{webp,jpg,jpeg,png,avif}", {
    eager: true,
});
const videos = import.meta.glob<string>("../generated/robrob-art/*.{mp4,webm}", {
    eager: true,
    query: "?url",
    import: "default",
});
const byFile = <T>(modules: Record<string, T>) =>
    Object.fromEntries(Object.entries(modules).map(([file, value]) => [file.split("/").pop(), value]));
const imageByFile = byFile(images);
const videoByFile = byFile(videos);

/** Fewer than this many works and the hand-picked ones look better. */
const MIN = 4;

/** The robin + robot strip: the works picked from robrob.art, or the hand-picked ones. */
export async function getArtSlides(): Promise<Slide[]> {
    const slides = (await getCollection("robrobArt"))
        .sort((a, b) => a.data.order - b.data.order)
        .flatMap(({ data }): Slide[] => {
            const image = imageByFile[data.image]?.default;
            if (!image) return [];
            const video = data.video ? videoByFile[data.video] : undefined;
            return [{ src: image, alt: data.alt, ...(video && { video }) }];
        });
    return slides.length >= MIN ? slides : art;
}
