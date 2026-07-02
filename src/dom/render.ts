import {
  identity,
  stats,
  experience,
  projects,
  skillGroups,
  education,
  contact,
} from "../data/content";

/**
 * Renders the entire document from the content module.
 * Sections carry data-section={layout index} — the scene morphs to match.
 */
export function renderApp(root: HTMLElement, sceneStats: { nodes: number; edges: number }): void {
  const nameSpans = identity.name
    .split(" ")
    .map(
      (word) =>
        `<span class="hero__word">${word
          .split("")
          .map((ch) => `<span class="hero__letter">${ch}</span>`)
          .join("")}</span>`,
    )
    .join(`<span class="hero__letter hero__letter--space">&nbsp;</span>`);

  root.innerHTML = `
    <header class="nav" data-nav>
      <a class="nav__brand" href="#hero">munim<span class="nav__brand-accent">@</span>ctl</a>
      <nav class="nav__links" aria-label="Sections">
        <a href="#about" data-nav-link="1">about</a>
        <a href="#experience" data-nav-link="2">experience</a>
        <a href="#projects" data-nav-link="3">projects</a>
        <a href="#skills" data-nav-link="6">skills</a>
        <a href="${identity.resume}" download class="nav__resume">résumé <span aria-hidden="true">↓</span></a>
        <a href="#contact" data-nav-link="7" class="nav__cta">contact</a>
      </nav>
    </header>

    <main id="content">
      <!-- ========================= HERO ========================= -->
      <section class="section hero" id="hero" data-section="0">
        <div class="hero__inner">
          <p class="hero__kicker mono" data-boot-fade>$ whoami</p>
          <h1 class="hero__name" aria-label="${identity.name}">${nameSpans}</h1>
          <p class="hero__role" data-boot-fade>
            <em>${identity.title}</em> — I build the systems other systems run on.
          </p>
          <p class="hero__meta mono" data-boot-fade>${identity.tagline} · ${identity.location}</p>
          <p class="hero__hint mono" data-boot-fade>click, tap, or press P to ping the mesh · scroll to schedule</p>
        </div>
        <p class="hero__scrollcue mono" data-boot-fade>$ kubectl get sections<span class="cursor-blink">▍</span></p>
      </section>

      <!-- ========================= ABOUT ========================= -->
      <section class="section about" id="about" data-section="1">
        <div class="section__col section__col--wide">
          <p class="section__index mono" data-reveal>01 / service mesh</p>
          <h2 class="section__title" data-reveal>Profile</h2>
          <div class="about__layout" data-reveal>
            <figure class="portrait">
              <span class="portrait__frame">
                <img src="/headshot.jpg" alt="Portrait of ${identity.name}" width="640" height="995" loading="lazy" />
              </span>
              <figcaption class="mono">fig. 01 — the operator · ${identity.location.toLowerCase()}</figcaption>
            </figure>
            <div class="about__text">
              <p class="about__bio">${identity.profile}</p>
              <div class="about__edu">
                <p class="mono about__edu-label">education</p>
                <p><strong>${education.degree}</strong> — ${education.school}<br />
                <span class="dim">${education.date} · ${education.coursework}</span></p>
              </div>
            </div>
          </div>
          <ul class="stats" data-reveal>
            ${stats
              .map(
                (s) => `<li class="stat"><span class="stat__value">${s.value}</span><span class="stat__label mono">${s.label}</span></li>`,
              )
              .join("")}
          </ul>
        </div>
      </section>

      <!-- ====================== EXPERIENCE ====================== -->
      <section class="section experience" id="experience" data-section="2">
        <div class="section__col section__col--wide">
          <p class="section__index mono" data-reveal>02 / the pipeline</p>
          <h2 class="section__title" data-reveal>Experience</h2>
          <ol class="timeline">
            ${experience
              .map(
                (job) => `
              <li class="timeline__entry" data-reveal>
                <p class="timeline__date mono">${job.date}</p>
                <h3 class="timeline__role">${job.role}</h3>
                <p class="timeline__org mono">${job.org} · <span class="dim">${job.location}</span></p>
                <ul class="timeline__bullets">
                  ${job.bullets.map((b) => `<li>${b}</li>`).join("")}
                </ul>
              </li>`,
              )
              .join("")}
          </ol>
        </div>
      </section>

      <!-- ======================= PROJECTS ======================= -->
      ${projects
        .map(
          (p, i) => `
      <section class="section project" id="${i === 0 ? "projects" : `project-${p.id}`}" data-section="${3 + i}" data-project="${p.id}">
        <div class="section__col section__col--wide">
          <p class="section__index mono" data-reveal>${p.index} / ${p.kicker.toLowerCase()}</p>
          <h2 class="project__title" data-reveal>${p.title}</h2>
          <p class="project__timeframe mono" data-reveal>${p.timeframe}</p>
          <p class="project__summary" data-reveal>${p.summary}</p>
          <ul class="project__highlights" data-reveal>
            ${p.highlights.map((h) => `<li>${h}</li>`).join("")}
          </ul>
          <p class="project__stack mono" data-reveal>${p.stack.join(" · ")}</p>
          <p class="project__links" data-reveal>
            ${p.links
              .map(
                (l) => `<a class="project__link mono" href="${l.href}" target="_blank" rel="noopener noreferrer">→ ${l.label}</a>`,
              )
              .join("")}
          </p>
        </div>
      </section>`,
        )
        .join("")}

      <!-- ======================== SKILLS ======================== -->
      <section class="section skills" id="skills" data-section="6">
        <div class="section__col section__col--wide">
          <p class="section__index mono" data-reveal>05 / the registry</p>
          <h2 class="section__title" data-reveal>Skills</h2>
          <div class="skills__groups">
            ${skillGroups
              .map(
                (g) => `
              <div class="skills__group" data-reveal>
                <h3 class="skills__category mono">${g.category}</h3>
                <ul class="skills__chips">
                  ${g.skills.map((s) => `<li class="chip mono">${s}</li>`).join("")}
                </ul>
              </div>`,
              )
              .join("")}
          </div>
        </div>
      </section>

      <!-- ======================== CONTACT ======================= -->
      <section class="section contact" id="contact" data-section="7">
        <div class="section__col">
          <p class="section__index mono" data-reveal>06 / single endpoint</p>
          <h2 class="section__title" data-reveal>Contact</h2>
          <p class="contact__pitch" data-reveal>
            The system is reduced to its simplest stable state — quiet, alive, reachable.
            If you're building AI systems or developer platforms, route a request through.
          </p>
          <ul class="contact__rows" data-reveal>
            ${contact
              .map(
                (row) => `
              <li class="contact__row">
                <span class="contact__label mono">${row.label.toLowerCase()}</span>
                <a class="contact__value mono" href="${row.href}" ${row.href.startsWith("http") ? 'target="_blank" rel="noopener noreferrer"' : ""} ${row.copy ? `data-copy="${row.value}"` : ""}>${row.value}</a>
              </li>`,
              )
              .join("")}
          </ul>
          <a class="contact__resume" href="${identity.resume}" download data-reveal>
            <span class="contact__resume-arrow mono" aria-hidden="true">↓</span>
            <span>Download résumé</span>
            <span class="contact__resume-meta mono">PDF</span>
          </a>
        </div>
      </section>
    </main>

    <footer class="colophon mono">
      <p>
        ${
          sceneStats.nodes
            ? `${sceneStats.nodes} nodes · ${sceneStats.edges} edges · 5 draw calls · 0 postprocessing passes · `
            : ""
        }Three.js + GSAP · designed &amp; built by ${identity.name}
      </p>
    </footer>
  `;
}
