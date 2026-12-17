/**
 * Prerendered preview card per project page, at /og/projects/<id>.png. The
 * same card as a post's: the project's own title and description, nothing
 * written for the card.
 */
import type { APIRoute, GetStaticPaths } from "astro";
import type { CollectionEntry } from "astro:content";
import { getAllProjects, hasPage } from "../../../utils/projects";
import { renderOgCard } from "../../../utils/og";

export const getStaticPaths: GetStaticPaths = async () => {
    const projects = (await getAllProjects()).filter(hasPage);
    return projects.map((project) => ({
        params: { slug: project.id },
        props: { project },
    }));
};

export const GET: APIRoute = async ({ props }) => {
    const { project } = props as { project: CollectionEntry<"projects"> };
    const { title, description, year } = project.data;

    const png = await renderOgCard({
        title,
        // A line break in the description is for the page; the card wraps by itself.
        subtitle: description?.replace(/\s*\n\s*/g, " "),
        meta: ["Project", year].filter(Boolean).join(" · "),
        pathname: `/projects/${project.id}`,
    });

    // No Cache-Control: prerendered, so the static host sets the headers.
    return new Response(new Uint8Array(png), {
        headers: { "Content-Type": "image/png" },
    });
};
