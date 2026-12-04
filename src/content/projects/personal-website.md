---
title: "iamrob.in"
description: "This website. My digital living room, and the system that keeps it tidy."
tags: ["Website", "Design System"]
year: "ongoing"
order: 3
featured: 1
role: "Design and build"
stack: ["Astro", "Tailwind CSS", "Obsidian"]
cover: ../../assets/projects/personal-website/cover.png
coverAlt: "The homepage: a small black robin above the headline Hey I am Robin Spielmann."
draft: true
---

<!-- DRAFT. Written by Claude from the repo, the colophon and the changelog, as a
     pilot for the case study format. Robin: rewrite freely, it has to sound like
     you. The images are screenshots of the running site and are placeholders. -->

Version four of my website is a rebuild from scratch. Version three worked, but every idea I'd had since 2022 was still in it, and it had grown busy. So I started over with one rule: when in doubt, leave it out.

### One paper per section

Each section sits on its own paper stock. Sand for work, clay for projects, periwinkle for the blog, lilac for the shelf. The tinted stocks share one lightness and one chroma. Only the hue moves, so no section shouts louder than another.

Cards and wells aren't separate colours either. They're mixed from whatever paper they land on, so a new section costs me exactly one hex value.

![Six paper stocks as swatches: Blank, Sand, Clay, Periwinkle, Lilac and Slate.](../../assets/projects/personal-website/paper-stocks.png)

### Details that behave like the real thing

The books on my shelf get spines that look like real ones. Each spine is designed at build time from data I already have: title, author, page count and a colour read from the cover. There are eight layouts, modelled on spines you'd find on an actual shelf, and a book keeps its layout from one build to the next. German titles read bottom to top and English ones top to bottom, the way they're printed.

![A shelf of seven book spines in different layouts, next to a stack of books I'm currently reading.](../../assets/projects/personal-website/shelf.png)

The robin is the logo and the favicon, and it has moods. Hover and it startles. Click and it gets angry. Feed it a crumb and it falls in love.

![The robin in five moods: resting, startled, angry, smitten and dazed.](../../assets/projects/personal-website/robin.png)

### Almost no JavaScript

The site is static wherever it can be. I removed React in version 3.5 and only reach for client-side JavaScript where there's no other way. A visit comes to about 0.03 g of CO₂, which [Website Carbon](https://www.websitecarbon.com/website/iamrob-in/) rates A+.

### One source for everything I collect

Books, series, notes and blog posts come straight from the Obsidian vault I use every day. A script exports them once a day, and the site reads the result through Astro's content collections. If I finish a book on Sunday, it's on the shelf by Monday, and I never opened the website.

Bookmarks come from a linkding I host myself. If it's down during a deploy, the site ships the last good copy instead of an empty page. Nobody will ever notice that, which is the point.

### A lab for the system

To keep all of this from drifting, the site documents itself. A lab lists every design token and every component, about 60 of them, with live previews. It reads the real theme files and the real components, so it can't go out of date.

![The lab's component catalogue, with a search field and the Button component opened.](../../assets/projects/personal-website/lab.png)

### What I'd still change

*Robin, this one is yours: one honest paragraph on what's unfinished, what annoys you, or what comes next.*
