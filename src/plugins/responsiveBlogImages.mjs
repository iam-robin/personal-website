// @ts-check
/* Images in blog posts were optimised to one WebP at the source's full width:
   a 3220px chart for a 672px column. This gives them the hero's treatment:
   1x and 2x of the reading column, AVIF with a WebP fallback.

   It runs before Astro's own image step, which hands every property on the
   <img> to getImage(), so the widths and sizes below make the srcset. AVIF
   needs a <source> in a <picture>: the <source> carries the same marker
   Astro puts on the <img> (__ASTRO_IMAGE_), and Astro swaps a marker for the
   optimised attributes wherever it is in the post's HTML. The <picture> is
   inline, so the <img> keeps its block layout from markdown.css.

   Only posts under data/blog: case studies and everything else keep their
   images as they are. */

const WIDTHS = [672, 1344];
const SIZES = "(min-width: 672px) 672px, 100vw";

/** @type {import("satteri").HastPluginEntry} */
export const responsiveBlogImages = ({ fileURL }) => {
    if (!fileURL || !/\/data\/blog(-drafts)?\//.test(fileURL.pathname)) return null;
    let count = 0;

    /** @type {import("satteri").HastPluginDefinition} */
    const plugin = {
        name: "responsive-blog-images",
        element: {
            filter: ["img"],
            visit(node, ctx) {
                const src = node.properties?.src;
                // Local images only; remote ones and public/ paths stay plain.
                if (typeof src !== "string" || URL.canParse(src) || src.startsWith("/")) return;

                const { src: _src, ...attributes } = node.properties;
                const image = { src: decodeURI(src), widths: WIDTHS, sizes: SIZES };
                const n = count++;
                /** @param {Record<string, unknown>} props */
                const marker = (props) => JSON.stringify({ ...image, ...props });

                ctx.replaceNode(node, {
                    type: "element",
                    tagName: "picture",
                    properties: {},
                    children: [
                        {
                            type: "element",
                            tagName: "source",
                            properties: {
                                type: "image/avif",
                                __ASTRO_IMAGE_: marker({ index: `avif-${n}`, format: "avif" }),
                            },
                            children: [],
                        },
                        {
                            type: "element",
                            tagName: "img",
                            properties: { __ASTRO_IMAGE_: marker({ ...attributes, index: `webp-${n}` }) },
                            children: [],
                        },
                    ],
                });
            },
        },
    };
    return plugin;
};
