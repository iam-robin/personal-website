export const labSections = [
    { id: "overview", href: "/lab", name: "Overview", purpose: "Start here", description: "A guide to my website's reference pages and experiments." },
    { id: "tokens", href: "/lab/tokens", name: "Design tokens", purpose: "Reference", description: "Inspect the colours, type, spacing and motion I use across the site." },
    { id: "components", href: "/lab/components", name: "Components", purpose: "Reference", description: "Find a component, try its preview and see where I use it." },
    { id: "analog", href: "/lab/analog", name: "Analog ink", purpose: "Experiment", description: "Every ink and paper effect on my site, on the real component, switchable on and off." },
    { id: "featured", href: "/lab/featured-projects", name: "Featured projects", purpose: "Experiment", description: "Two experiments: a flat collage with a photo, a colour plate and a data card; and one image in five print processes." },
    { id: "transitions", href: "/lab/page-transitions", name: "Page transitions", purpose: "Experiment", description: "Every section has its own paper. Drafts that lay the next page over the current one like a new sheet, played on the real pages." },
    { id: "sheets", href: "/lab/detail-sheets", name: "Detail sheets", purpose: "Experiment", description: "Posts, notes and projects lie on another page. They lie there the same way, but each is its own object: an index card, a writing sheet, a fact sheet." },
    { id: "robin", href: "/lab/robin", name: "Robin", purpose: "Experiment", description: "The robin in my hero, made to move: it blinks, watches the pointer and changes moods behind a blink. Still open: how it eats." },
    { id: "spines", href: "/lab/book-spines", name: "Book spines", purpose: "Reference", description: "How every book on my shelf gets a spine that looks like a real one: the recipes and the rules." },
] as const;

export type LabSection = (typeof labSections)[number]["id"];
