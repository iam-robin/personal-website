import { defineCollection } from "astro:content";
import { file, glob } from "astro/loaders";
import { z } from "astro/zod";
import { linkdingLoader } from "./loaders/linkding";
import { robrobArtLoader } from "./loaders/robrobArt";

/**
 * Exported dates mix ISO dates, plain years, empty strings and negative years,
 * so they stay strings. Parse at the point of use.
 */

const slugify = (value: string) =>
    value
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

const uniqueIdFactory = () => {
    const seen = new Map<string, number>();
    return (value: string) => {
        const base = slugify(value) || "entry";
        const count = seen.get(base) ?? 0;
        seen.set(base, count + 1);
        return count === 0 ? base : `${base}-${count + 1}`;
    };
};

type Group = "aktiv" | "merkliste" | "pausiert" | "abgeschlossen";
const GROUPS: Group[] = ["aktiv", "merkliste", "pausiert"];

/** books.json / series.json: flat arrays per group, `abgeschlossen` keyed by year. */
const parseGroupedMedia = (text: string) => {
    const data = JSON.parse(text);
    const uniqueId = uniqueIdFactory();
    const entries: Record<string, unknown>[] = [];

    for (const group of GROUPS) {
        for (const item of data[group] ?? []) {
            entries.push({ ...item, id: uniqueId(item.title), group });
        }
    }
    for (const [year, items] of Object.entries(data.abgeschlossen ?? {})) {
        for (const item of items as Record<string, unknown>[]) {
            entries.push({
                ...item,
                id: uniqueId(String(item.title)),
                group: "abgeschlossen",
                finishedYear: year,
            });
        }
    }
    return entries;
};

const groupSchema = z.enum(["aktiv", "merkliste", "pausiert", "abgeschlossen"]);

/** The exports send null, bare strings and null entries for arrays. */
const books = defineCollection({
    loader: file("data/books.json", { parser: parseGroupedMedia }),
    schema: z.object({
        title: z.string(),
        author: z.array(z.string()).default([]),
        pages: z.union([z.number(), z.string()]).optional(),
        cover: z.string().nullable().optional(),
        finished: z.string().nullable().optional(),
        rating: z.union([z.number(), z.string()]).nullable().optional(),
        added: z.string().optional(),
        spineColor: z.string().optional(),
        textColor: z.string().optional(),
        /* Checked in bookSpines.ts, which warns rather than failing the daily build. */
        spineRecipe: z.string().nullable().optional(),
        /* As in the vault: "Comic" or "Hörbuch", missing for a regular book. */
        format: z.string().optional(),
        status: z.array(z.string()).default([]),
        group: groupSchema,
        finishedYear: z.string().optional(),
    }),
});

const series = defineCollection({
    loader: file("data/series.json", { parser: parseGroupedMedia }),
    schema: z.object({
        title: z.string(),
        season: z.union([z.number(), z.string()]).optional(),
        rating: z.union([z.number(), z.string()]).nullable().optional(),
        cover: z.string().nullable().optional(),
        finished: z.string().nullable().optional(),
        added: z.string().nullable().optional(),
        favorite: z.boolean().optional(),
        status: z.array(z.string()).default([]),
        group: groupSchema,
        finishedYear: z.string().optional(),
    }),
});

/** Bare filename in src/generated/bookmark-covers, resolved in utils/bookmarks.ts. */
const bookmarks = defineCollection({
    loader: linkdingLoader(),
    schema: z.object({
        title: z.string(),
        url: z.string(),
        added: z.string(),
        cover: z.string().nullable().optional(),
        description: z.string().optional(),
        tags: z.array(z.string()).default([]),
    }),
});

/** The robin + robot strip on the homepage, picked from robrob.art (loaders/robrobArt.ts). */
const robrobArt = defineCollection({
    loader: robrobArtLoader(),
    schema: z.object({
        title: z.string(),
        alt: z.string(),
        order: z.number(),
        image: z.string(),
        video: z.string().nullable(),
    }),
});

const garden = defineCollection({
    loader: file("data/digital-garden.json", {
        parser: (text) => {
            const data = JSON.parse(text);
            const uniqueId = uniqueIdFactory();
            return Object.entries(data)
                .filter(([, value]) => Array.isArray(value))
                .flatMap(([category, notes]) =>
                    (notes as { slug: string }[]).map((note) => ({
                        ...note,
                        id: uniqueId(note.slug),
                        category,
                    })),
                );
        },
    }),
    schema: z.object({
        title: z.string(),
        slug: z.string(),
        category: z.string(),
        thema: z.string(),
        description: z.string().optional(),
        created: z.string(),
        edited: z.string().nullable().optional(),
        content: z.string(),
    }),
});

const projects = defineCollection({
    /* MDX for a write-up that shows the site's own components in place. */
    loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/projects" }),
    schema: ({ image }) =>
        z.object({
            title: z.string(),
            description: z.string(),
            year: z.string(),
            order: z.number().optional().default(0),
            tags: z.array(z.string()).optional(),
            /** The live thing. With a write-up it's a link on the page; without one,
                the list links straight out. */
            externalUrl: z.string().optional(),
            /** Leads the case study, and any teaser elsewhere. */
            cover: image().optional(),
            coverAlt: z.string().optional(),
            /** What I did: "Design and build", "Build, design by …". */
            role: z.string().optional(),
            stack: z.array(z.string()).optional(),
            /** Shown big, above the list: 1 comes first. Leave it out for a row. */
            featured: z.number().int().positive().optional(),
            /** Listed as "Soon". Only `astro dev` builds its page. */
            draft: z.boolean().optional().default(false),
        }),
});

const blog = defineCollection({
    /* Exported from the vault. Drafts (data/blog-drafts/, gitignored) are only
       read by `astro dev`. The id is the file name, so a draft keeps its URL
       once it's published. */
    loader: glob({
        pattern: import.meta.env.DEV ? ["blog/*.md", "blog-drafts/*.md"] : "blog/*.md",
        base: "./data",
        generateId: ({ entry }) => entry.split("/").pop()!.replace(/\.md$/, ""),
    }),
    schema: ({ image }) =>
        z.object({
            title: z.string(),
            subtitle: z.string().optional(),
            image: image().optional(),
            description: z.string().optional(),
            date: z.date(),
            category: z.string().optional(),
            /** Status id or toot URL. Its replies are mirrored under the post. */
            mastodonId: z.string().optional(),
            /** Path under public/. Unset, the card is generated from the title. */
            ogImage: z.string().optional(),
            /** Opt-in authorship note for posts written with AI assistance. */
            aiDisclosure: z.boolean().optional(),
        }),
});

export const collections = {
    books,
    series,
    bookmarks,
    robrobArt,
    garden,
    projects,
    blog,
};
