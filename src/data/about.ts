/**
 * Copy and lists for /about, apart from the markup. Skills are synced by
 * hand with cv.iamrob.in (main variant).
 */
import { contactLinks } from "./links";

export const about = {
    kicker: "Robin Spielmann — Munich, and remote",
    headline: "A designer who codes, or a developer who designs, depending on who's asking.",
    // Picks up the headline's "or", then the title and the breadth, no list
    // of tasks: the sections below say the rest. Agencies stay in atWork.
    intro: [
        "Or in other words: I'm a design engineer. For eight years I've worked across design, code and product, mostly for large clients. What I enjoy most is the moment something starts to feel right.",
    ],
    metaDescription:
        "I'm a design engineer in Munich. For eight years I've worked across design, code and product, mostly for large clients.",
    mission: {
        claim: "Fast is easy now. Good still isn't.",
        paragraphs: [
            "Writing code stopped being the bottleneck. A feature goes from a sentence to something running in an afternoon, and each one makes sense on its own. The product still drifts: four kinds of button, or a panel that slides in on one page and fades in on the next.",
            "I think that makes the people who hold a product together more important. Someone has to care how it feels in the hand and decide which of ten acceptable versions ships.",
            "That's the work I want to do. On products that help people, built with accessibility and performance in mind from the start, in a team that cares how things feel as much as whether they work.",
        ],
    },
    // Values, so each title answers "what matters to me?". Short on purpose:
    // the mission above already says why.
    principles: [
        {
            icon: "ph:users-bold",
            title: "People",
            body: "What I build should help someone get something done. That means it has to work for everyone: on a slow phone, with a screen reader, on a bad day.",
        },
        {
            icon: "ph:eye-bold",
            title: "Details",
            body: "A transition, an empty state, the moment a product tells you something worked. People rarely notice these details, but they feel it when they're missing.",
        },
        {
            icon: "ph:squares-four-bold",
            title: "Consistency",
            body: "With AI, every feature can be built in an afternoon, each one a little differently. Consistency is what makes them feel like one product.",
        },
        {
            icon: "ph:arrows-clockwise-bold",
            title: "Iteration",
            body: "The first version is never the best one. AI has made trying things almost free, so I put something real in front of people early and improve it with every round.",
        },
    ],
    readMore: [
        { href: "/blog/2026_08_18-role-of-a-design-engineer", label: "My View on Design Engineering" },
        { href: "/notes/design/taste", label: "Notes on taste" },
        { href: "/projects/personal-website", label: "How I built this website" },
    ],
    atWork:
        "Most of my career happened in agencies and consultancies: products with a history, codebases nobody has read all of. Since 2023 I've led design engineering on Scout24's application for energy performance certificates, from the design system and the user flows down to the architecture.",
    clients: [
        { name: "Union Investment", logo: "ui" },
        { name: "Scout24", logo: "scout24" },
        { name: "Caritas", logo: "caritas" },
        { name: "Sto", logo: "sto" },
        { name: "shareDnC", logo: "sharednc" },
    ],
    sideProjects:
        "Client work comes with a brief. My side projects don't. They're where you can see what I do when every decision is mine, from the idea to the code.",
    // Same order as the CV (sortOrder in cv/src/content/proficiency). The CV
    // has neither Next.js nor Claude Design.
    details: [
        { label: "Design", value: "Figma, design tokens, Storybook, interactive prototypes" },
        { label: "Engineering", value: "HTML, CSS (Tailwind), TypeScript, React, Astro" },
        { label: "Testing", value: "Jest, Playwright, GitHub Actions, Sentry" },
        {
            label: "AI workflow",
            value: "Claude Code, Codex, Pi, skills, subagents, MCP and more. I keep testing models, harnesses and approaches to tighten the loop from design to code and to polish the results.",
        },
        { label: "Languages", value: "German (native), English (fluent)" },
    ],
    closing: "Want to talk about a product or anything on this page? Write me.",
    links: {
        email: contactLinks.email.href,
        caseStudies: `${contactLinks.email.href}?subject=${encodeURIComponent("Case studies")}`,
        cv: "https://cv.iamrob.in",
    },
};
