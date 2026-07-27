# munimahmad.me

Personal portfolio of **Munim Ahmad**, Full-Stack AI Engineer.

A single-page, scroll-driven site: an editorial award-show layout wrapped around a
persistent WebGL scene, with the work presented as "site of the day" cards that open
each live project. The final card is **The Artist** — a background-removed cutout of
me rendered as a thick 3D badge that spins on its vertical axis under cursor
velocity, carries an iridescent extruded rim, reads `GOAT` on the reverse, and eases
back to face-front once the pointer leaves.

## Stack

- [Three.js](https://threejs.org/) — the persistent background scene
- [GSAP](https://gsap.com/) + ScrollTrigger — reveals, marquee, per-frame emblem physics
- [Lenis](https://lenis.darkroom.engineering/) — smooth scroll
- [Vite](https://vitejs.dev/) — no framework, plain JS

## Develop

```bash
npm install
npm run dev      # http://localhost:5174
npm run build    # production build to dist/
npm run preview
```

## Deploy

Continuously deployed to [Netlify](https://www.netlify.com/) from `main`
(`netlify.toml`: `npm run build` → `dist`).

`NETLIFY_NEXT_PLUGIN_SKIP = "true"` in `netlify.toml` is **required** — this Netlify
team has the Next.js Runtime enabled, and without the flag the plugin runs on every
build, finds no Next.js app, and fails the deploy with exit code 2.

## Contact form

The contact modal posts to [Netlify Forms](https://docs.netlify.com/forms/setup/)
(`<form name="contact" data-netlify="true">`, submitted over `fetch` so the modal
stays put). Submissions are stored in the Netlify UI and emailed on.

Gotcha worth keeping: the outgoing email notification hook must use the event
`submission_created` (**underscore**). The documented `submission-created` (hyphen)
is accepted by the API but silently never fires.

## Structure

```
index.html               the whole document — sections, cards, contact modal
src/
  main.js                GSAP choreography, emblem physics, contact modal, Lenis
  scene.js               the Three.js background scene
  style.css              theme, layout, 3D emblem + modal styles
public/                  project card art, résumé PDF, cutout, robots/sitemap
```

Accessibility: honors `prefers-reduced-motion` (animations resolve to their end
state rather than running), keeps content in the accessibility tree, and remains a
complete, readable document if WebGL is unavailable.
