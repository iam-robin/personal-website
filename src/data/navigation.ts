/**
 * Shared by <Nav> (md and up) and <MobileMenu>. Kept small on purpose,
 * see AGENTS.md "Site Structure".
 */
export interface NavLink {
    label: string;
    href: string;
    external?: boolean;
    children?: never;
}

export type NavItem = NavLink | {
    label: string;
    href?: never;
    external?: never;
    children: NavLink[];
};

export const navItems: NavItem[] = [
    { label: "About", href: "/about" },
    { label: "Projects", href: "/projects" },
    { label: "Blog", href: "/blog" },
    { label: "Notes", href: "/notes" },
    {
        label: "Shelf",
        children: [
            { label: "Books", href: "/books" },
            { label: "Series", href: "/series" },
            { label: "Movies", href: "/movies" },
            { label: "Bookmarks", href: "/bookmarks" },
        ],
    },
    { label: "Postcards", href: "/postcards" },
];
