# Abdullah Abdulwahab — Portfolio

A dependency-free personal site for a front-end developer: a single-page
portfolio, a printable résumé rebuilt from the page itself, and a
job-description tailor that rephrases the résumé without inventing facts.

[![Portfolio homepage](docs/preview.jpg)](https://ayo-2010.github.io/portfolio-page/)

**Live:** https://ayo-2010.github.io/portfolio-page/

> Static site with no build step. The `/tailor` page calls an optional
> OpenAI-compatible API through `api/chat.js`; the key is entered in the browser
> and never stored on the server.

## The problem

A developer's portfolio usually has to do three jobs at once — show the work,
survive being printed as a CV, and answer "do you fit this role?" — but most
templates do only the first. This site keeps one source of truth (the page
markup) and derives the résumé from it, so the CV cannot fall out of date.
A separate tailor page adapts the résumé wording to a pasted job description
while forbidding the model from adding facts.

## Screenshots

### Homepage
![Homepage](./assets/screenshots/homepage.png)

### Mobile view
![Mobile view](./assets/screenshots/mobile.png)

## Features

- Sticky header with section nav and a dark/light theme toggle.
- Editorial hero with a large headline, two buttons and a CSS-only orbital visual.
- About section with expandable copy.
- Seventeen skill bars — thirteen scored, four marked "learning" — that fill on scroll.
- Selected work: seven project cards with tag chips, live demo and source links,
  with private repositories labelled instead of linked.
- "From GitHub" section showing seven repositories up front with a "Show 37 more"
  toggle for the rest.
- Timeline with three experience entries.
- SEO and social metadata: description, canonical, Open Graph and Twitter cards.
- Printable résumé at `/resume`, assembled live from the page's own markup.
- `/tailor` rewrites the résumé summary, experience wording and skill order to fit
  a pasted job description via any OpenAI-compatible API — the key stays in the
  browser, and the model may reorder or rephrase but never invent facts.
- Contact form that validates and confirms without leaving the page.
- Scroll-reveal animations that respect `prefers-reduced-motion`.

## Tech

Plain HTML, CSS and JavaScript — no framework, no build step, no runtime
dependencies. A single serverless function (`api/chat.js`) proxies the optional
tailor feature on Vercel. Fonts and icons are inline or system-provided.

## Setup

Open `index.html` in a browser. There is no build step and nothing to install.

To run it the way it is deployed (including `/resume`, `/tailor` and
`api/chat.js`), use the Vercel CLI:

```bash
npm i -g vercel
vercel dev
```

To enable the tailor locally, serve the site and provide an OpenAI-compatible
endpoint and key on the `/tailor` page; the request goes through
`api/chat.js`.

## Files

```text
index.html
styles.css
script.js
favicon.svg
og-image.png
api/
  chat.js            # proxy for the optional résumé tailor
resume/
  index.html
  resume.css
  resume.js
  resume-data.js
tailor/
  index.html
  tailor.css
  tailor.js
vercel.json          # routes and static/build config
```

## Deploy

The site is static and is published to GitHub Pages at the live URL above. A
`vercel.json` is included for a Vercel deployment that also serves the résumé,
the tailor and the chat proxy.
