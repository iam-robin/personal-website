export const labSections = [
    { id: "overview", href: "/lab", name: "Overview", purpose: "Start here", description: "A guide to my website's reference pages and experiments." },
    { id: "tokens", href: "/lab/tokens", name: "Design tokens", purpose: "Reference", description: "Inspect the colours, type, spacing and motion I use across the site." },
    { id: "components", href: "/lab/components", name: "Components", purpose: "Reference", description: "Find a component, try its preview and see where I use it." },
    { id: "analog", href: "/lab/analog", name: "Analog ink", purpose: "Experiment", description: "Every ink and paper effect on my site, on the real component, switchable on and off." },
    { id: "featured", href: "/lab/featured-projects", name: "Featured projects", purpose: "Experiment", description: "Two experiments: a flat collage with a photo, a colour plate and a data card; and one image in five print processes." },
    { id: "transitions", href: "/lab/page-transitions", name: "Page transitions", purpose: "Experiment", description: "Every section has its own paper. Drafts that lay the next page over the current one like a new sheet, played on the real pages." },
    { id: "spines", href: "/lab/book-spines", name: "Book spines", purpose: "Reference", description: "How every book on my shelf gets a spine that looks like a real one: the recipes and the rules." },
] as const;

export type LabSection = (typeof labSections)[number]["id"];
