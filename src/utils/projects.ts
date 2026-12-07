import { getCollection, type CollectionEntry } from "astro:content";

// Last year of a range; ongoing projects sort first.
export const getLastYear = (year: string | undefined): number => {
    if (!year) return 0;
    if (year.toLowerCase().includes("ongoing")) return Infinity;
    const parts = year.split("-");
    return parseInt(parts[parts.length - 1], 10) || 0;
};

type Project = CollectionEntry<"projects">;

/** A project with body text has its own page. Without, it only links out. */
export const hasCaseStudy = (project: Project): boolean =>
    Boolean(project.body?.trim());

/** Drafts are written in `astro dev` and stay off the built site. */
export const hasPage = (project: Project): boolean =>
    hasCaseStudy(project) && (import.meta.env.DEV || !project.data.draft);

/** Where a teaser points: the case study if there is one, else the live thing. */
export const getProjectLink = (
    project: Project,
): { href: string; external: boolean } | undefined => {
    if (hasPage(project)) return { href: `/projects/${project.id}`, external: false };
    if (project.data.draft || !project.data.externalUrl) return undefined;
    return { href: project.data.externalUrl, external: true };
};

export async function getAllProjects(): Promise<
    CollectionEntry<"projects">[]
> {
    return (await getCollection("projects")).sort(
        (a, b) =>
            getLastYear(b.data.year) - getLastYear(a.data.year) ||
            b.data.order - a.data.order,
    );
}

/**
 * The projects I show big, in their `featured` order. Only ones that lead
 * somewhere: a featured draft waits in the list as "Soon" until it's out.
 *
 * Only in `astro dev` for now: FeaturedProject's thumbnail is still a
 * placeholder. Without them, /projects and /work show the plain list and
 * the homepage its newest projects. Drop the DEV check once it's picked.
 */
export const getFeaturedProjects = (projects: Project[]): Project[] =>
    import.meta.env.DEV
        ? projects
              .filter((project) => project.data.featured && getProjectLink(project))
              .sort((a, b) => a.data.featured! - b.data.featured!)
        : [];
