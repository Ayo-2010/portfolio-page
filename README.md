# Abdullah Abdulwahab Portfolio

A single page portfolio for front-end developer Abdullah Abdulwahab.

## Features

- Sticky header with the name, section nav and a dark or light theme toggle
- Editorial hero with a big headline, two buttons and a CSS-only orbital visual
- About section with five paragraphs of keyword-rich copy — the first shown by default, the rest behind a Read more toggle
- Seventeen skill bars — thirteen scored (React, Vue, Nuxt, Tailwind, Firebase, Supabase, SEO …) that fill to their percentage when scrolled into view, plus four marked "learning"
- Selected work: seven project cards with tag chips, live demo and source links, with private repositories labelled instead of linked
- "From GitHub" section showing seven repositories up front with a "Show 37 more" toggle for the remaining thirty-seven, each with live demo and source links
- Compact list of further repositories and a link to the full GitHub profile
- Timeline with three detailed experience entries and a marked rail
- SEO and social metadata: description, canonical, Open Graph and Twitter card backed by a 1200×630 preview image
- Printable resume at `/resume`, assembled live from this page's own markup so it can never fall out of date
- `/tailor` rewrites the resume's summary, experience wording and skill order to fit a pasted job description via any OpenAI-compatible API — the key is stored in the browser only, and the model may reorder or rephrase but never invent facts
- Contact form that validates on submit and confirms without leaving the page
- Sections fade in on scroll, and prefers-reduced-motion disables every animation

## Running it

Open `index.html` in a browser. There is no build step and no dependencies to install.

## Files

```
index.html
styles.css
script.js
favicon.svg
og-image.png
resume/
  index.html
  resume.css
  resume.js
  resume-data.js
tailor/
  index.html
  tailor.css
  tailor.js
```

## Tech

Plain HTML, CSS and JavaScript.
