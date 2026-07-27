import './style.css'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { createScene } from './scene.js'

gsap.registerPlugin(ScrollTrigger)

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
if (reducedMotion) document.documentElement.classList.add('reduced')

// ---------------------------------------------------------------------------
// Smooth scroll
// ---------------------------------------------------------------------------
let lenis = null
if (!reducedMotion) {
  lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1 })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((time) => lenis.raf(time * 1000))
  gsap.ticker.lagSmoothing(0)
  lenis.stop() // locked until the preloader finishes
}

// Anchor links go through Lenis so pinned sections are handled correctly
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const target = document.querySelector(a.getAttribute('href'))
    if (!target) return
    e.preventDefault()
    if (lenis) lenis.scrollTo(target, { offset: 0, duration: 1.6 })
    else target.scrollIntoView()
  })
})

// ---------------------------------------------------------------------------
// WebGL scene
// ---------------------------------------------------------------------------
const canvas = document.getElementById('webgl')
let sceneApi = null
try {
  sceneApi = createScene(canvas, { reducedMotion })
  if (!reducedMotion) gsap.ticker.add((_, delta) => sceneApi.tick(delta / 1000))
} catch (err) {
  // No WebGL — the site still works as a flat page
  canvas.remove()
  console.warn('WebGL unavailable:', err)
}

// Scroll choreography: the blob travels through the page as one continuous shot
if (sceneApi && !reducedMotion) {
  const { group, uniforms } = sceneApi
  gsap
    .timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: 'main',
        start: 'top top',
        end: 'bottom bottom',
        scrub: 1.2,
        invalidateOnRefresh: true,
      },
    })
    // hero -> manifesto: drift left, get agitated
    .to(group.position, { x: -2.3, y: 0.4, duration: 1 }, 0)
    .to(uniforms.uAmp, { value: 0.52, duration: 1 }, 0)
    // manifesto -> showcase: recede behind the cards, shift hue
    .to(group.position, { x: 0.4, y: -0.1, z: -2.2, duration: 1 }, 1)
    .to(uniforms.uHue, { value: 0.38, duration: 1 }, 1)
    // showcase -> criteria/stats: calm down, hue keeps drifting
    .to(uniforms.uAmp, { value: 0.22, duration: 1 }, 2)
    .to(uniforms.uHue, { value: 0.62, duration: 1 }, 2)
    // -> footer: come back huge and centered for the CTA
    .to(group.position, { x: 0, y: 0, z: 0.6, duration: 1 }, 3)
    .to(group.scale, { x: 1.25, y: 1.25, z: 1.25, duration: 1 }, 3)
    .to(uniforms.uAmp, { value: 0.45, duration: 1 }, 3)
}

// ---------------------------------------------------------------------------
// Preloader -> hero intro
// ---------------------------------------------------------------------------
const preloader = document.getElementById('preloader')
const loadNum = document.getElementById('load-num')

function heroIntro() {
  canvas?.classList.add('is-on')
  if (reducedMotion) {
    preloader.remove()
    return
  }
  const tl = gsap.timeline({
    defaults: { ease: 'power4.out' },
    onComplete: () => ScrollTrigger.refresh(),
  })
  tl.to(preloader, {
    yPercent: -100,
    duration: 0.9,
    ease: 'power4.inOut',
    onComplete: () => {
      preloader.remove()
      lenis?.start()
    },
  })
    .from('.hero .line-inner', { yPercent: 110, duration: 1.1, stagger: 0.12 }, '-=0.35')
    .to('.hero .reveal-fade', { opacity: 1, duration: 1, stagger: 0.1 }, '-=0.7')
}

async function preload() {
  const fontsReady = Promise.race([
    document.fonts.ready,
    new Promise((r) => setTimeout(r, 1800)),
  ])

  if (reducedMotion) {
    await fontsReady
    loadNum.textContent = '100'
    heroIntro()
    return
  }

  const counter = { value: 0 }
  const count = gsap.to(counter, {
    value: 100,
    duration: 1.5,
    ease: 'power2.inOut',
    onUpdate: () => {
      loadNum.textContent = String(Math.round(counter.value)).padStart(3, '0')
    },
  })
  await Promise.all([fontsReady, count.then()])
  heroIntro()
}
preload()

// ---------------------------------------------------------------------------
// Scroll-driven content animations
// ---------------------------------------------------------------------------
if (!reducedMotion) {
  // Manifesto: word-by-word focus as you scroll through it
  const manifesto = document.querySelector('[data-split]')
  manifesto.innerHTML = manifesto.textContent
    .trim()
    .split(/\s+/)
    .map((w) => `<span class="word">${w}</span>`)
    .join(' ')
  gsap.to('.manifesto-text .word', {
    opacity: 1,
    stagger: 0.06,
    ease: 'none',
    scrollTrigger: {
      trigger: '.manifesto',
      start: 'top 75%',
      end: 'bottom 55%',
      scrub: true,
    },
  })

  // Showcase: pinned horizontal timeline
  const track = document.getElementById('showcase-track')
  const getDistance = () => track.scrollWidth - window.innerWidth
  const scrollTween = gsap.to(track, {
    x: () => -getDistance(),
    ease: 'none',
    scrollTrigger: {
      trigger: '.showcase',
      start: 'top top',
      end: () => `+=${getDistance()}`,
      pin: true,
      scrub: 1,
      invalidateOnRefresh: true,
      anticipatePin: 1,
    },
  })

  // Cards drift in and their art parallaxes inside the horizontal timeline
  document.querySelectorAll('.showcase .card').forEach((card) => {
    gsap.from(card, {
      yPercent: 6,
      opacity: 0.4,
      ease: 'power2.out',
      scrollTrigger: {
        trigger: card,
        containerAnimation: scrollTween,
        start: 'left 95%',
        end: 'left 55%',
        scrub: true,
      },
    })
  })

  // Criteria bars + percentages (the languages row has no bar to animate)
  document.querySelectorAll('.criteria-row[data-value]').forEach((row) => {
    const value = Number(row.dataset.value)
    const num = row.querySelector('.criteria-num')
    const counter = { value: 0 }
    gsap.timeline({
      scrollTrigger: { trigger: row, start: 'top 80%' },
    })
      .to(row.querySelector('.criteria-fill'), {
        scaleX: value / 100,
        duration: 1.4,
        ease: 'power3.inOut',
      })
      .to(counter, {
        value,
        duration: 1.4,
        ease: 'power3.inOut',
        onUpdate: () => (num.textContent = `${Math.round(counter.value)}%`),
      }, 0)
  })

  // Stats counters
  document.querySelectorAll('.stat-num').forEach((el) => {
    const target = Number(el.dataset.count)
    const suffix = el.dataset.suffix || ''
    const counter = { value: 0 }
    gsap.to(counter, {
      value: target,
      duration: 2,
      ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 85%' },
      onUpdate: () => {
        el.textContent = Math.round(counter.value).toLocaleString('en-US') + suffix
      },
    })
  })

  // Footer title reveal
  gsap.from('.footer .line-inner', {
    yPercent: 110,
    duration: 1.1,
    ease: 'power4.out',
    scrollTrigger: { trigger: '.footer', start: 'top 65%' },
  })
} else {
  // Reduced motion: show final states immediately
  document.querySelectorAll('.criteria-row[data-value]').forEach((row) => {
    row.querySelector('.criteria-fill').style.transform = `scaleX(${row.dataset.value / 100})`
    row.querySelector('.criteria-num').textContent = `${row.dataset.value}%`
  })
  document.querySelectorAll('.stat-num').forEach((el) => {
    el.textContent = Number(el.dataset.count).toLocaleString('en-US') + (el.dataset.suffix || '')
  })
}

// ---------------------------------------------------------------------------
// The Artist emblem: stacked silhouette slices between the two faces give the
// badge physical thickness when it turns (runs on every device)
// ---------------------------------------------------------------------------
{
  const emblem = document.getElementById('artist-emblem')
  if (emblem) {
    for (let i = 0; i < 15; i++) {
      const layer = document.createElement('div')
      layer.className = 'emblem-layer'
      layer.style.transform = `translateZ(${((i - 7) * 1.5).toFixed(2)}px)`
      emblem.appendChild(layer)
    }
  }
}

// ---------------------------------------------------------------------------
// Contact modal: expands out of the clicked button, copy-to-clipboard rows,
// and an AJAX submit into Netlify Forms
// ---------------------------------------------------------------------------
{
  const modal = document.getElementById('contact-modal')
  const panel = modal.querySelector('.contact-panel')
  const backdrop = modal.querySelector('.contact-backdrop')
  const form = document.getElementById('contact-form')
  const status = document.getElementById('contact-status')
  let lastTrigger = null

  function openContact(trigger) {
    lastTrigger = trigger
    modal.classList.add('is-open')
    modal.setAttribute('aria-hidden', 'false')
    lenis?.stop()
    if (!reducedMotion && trigger) {
      // FLIP: start as the button's rect, expand into the centered panel
      const b = trigger.getBoundingClientRect()
      const p = panel.getBoundingClientRect()
      const dx = b.left + b.width / 2 - (p.left + p.width / 2)
      const dy = b.top + b.height / 2 - (p.top + p.height / 2)
      gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.45, ease: 'power2.out' })
      gsap.fromTo(panel,
        { x: dx, y: dy, scaleX: b.width / p.width, scaleY: b.height / p.height, opacity: 0.4, borderRadius: 99 },
        { x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1, borderRadius: 8, duration: 0.65, ease: 'power4.out' })
      gsap.fromTo(panel.children,
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: 0.5, stagger: 0.05, delay: 0.25, ease: 'power3.out', clearProps: 'all' })
    }
    panel.querySelector('input[name="name"]')?.focus({ preventScroll: true })
  }

  function closeContact() {
    const done = () => {
      modal.classList.remove('is-open')
      modal.setAttribute('aria-hidden', 'true')
      lenis?.start()
      lastTrigger?.focus({ preventScroll: true })
    }
    if (reducedMotion) return done()
    gsap.to(backdrop, { opacity: 0, duration: 0.3, ease: 'power2.in' })
    gsap.to(panel, {
      scale: 0.92,
      opacity: 0,
      duration: 0.3,
      ease: 'power2.in',
      onComplete: () => {
        gsap.set([panel, backdrop], { clearProps: 'all' })
        done()
      },
    })
  }

  document.querySelectorAll('[data-contact-open]').forEach((btn) =>
    btn.addEventListener('click', () => openContact(btn)))
  modal.querySelectorAll('[data-contact-close]').forEach((el) =>
    el.addEventListener('click', closeContact))
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('is-open')) closeContact()
  })

  // Copy rows
  modal.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy)
        const label = btn.textContent
        btn.textContent = 'COPIED ✓'
        setTimeout(() => { btn.textContent = label }, 1600)
      } catch {
        btn.textContent = 'CTRL+C :('
      }
    })
  })

  // AJAX submit into Netlify Forms (stays on the page)
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    status.className = 'contact-status mono'
    status.textContent = 'SENDING…'
    try {
      const res = await fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form)).toString(),
      })
      if (!res.ok) throw new Error(String(res.status))
      status.classList.add('is-ok')
      status.textContent = 'SENT — TALK SOON ✓'
      form.reset()
    } catch {
      status.classList.add('is-err')
      status.textContent = 'FAILED — EMAIL ME DIRECTLY ↑'
    }
  })
}

// ---------------------------------------------------------------------------
// Cursor + magnetic elements (pointer devices only)
// ---------------------------------------------------------------------------
if (window.matchMedia('(pointer: fine)').matches && !reducedMotion) {
  const dot = document.querySelector('.cursor-dot')
  const ring = document.querySelector('.cursor-ring')
  const dotX = gsap.quickTo(dot, 'x', { duration: 0.08, ease: 'power2' })
  const dotY = gsap.quickTo(dot, 'y', { duration: 0.08, ease: 'power2' })
  const ringX = gsap.quickTo(ring, 'x', { duration: 0.35, ease: 'power2' })
  const ringY = gsap.quickTo(ring, 'y', { duration: 0.35, ease: 'power2' })
  gsap.set([dot, ring], { xPercent: -50, yPercent: -50 })

  window.addEventListener('pointermove', (e) => {
    dotX(e.clientX); dotY(e.clientY)
    ringX(e.clientX); ringY(e.clientY)
  })
  document.querySelectorAll('[data-hover]').forEach((el) => {
    el.addEventListener('pointerenter', () => ring.classList.add('is-hover'))
    el.addEventListener('pointerleave', () => ring.classList.remove('is-hover'))
  })

  // The Artist emblem: horizontal mouse speed over the card spins the badge,
  // momentum carries it and friction brings it back to rest
  const emblem = document.getElementById('artist-emblem')
  if (emblem) {
    const artistCard = emblem.closest('.card-artist')
    let rotation = 0
    let velocity = 0
    // inside the card it may rest on either face; once the cursor leaves it
    // always eases back to the front
    let faceStep = 360
    artistCard.addEventListener('pointerenter', () => { faceStep = 180 })
    artistCard.addEventListener('pointerleave', () => { faceStep = 360 })
    artistCard.addEventListener('pointermove', (e) => {
      velocity += e.movementX * 0.12
      velocity = Math.max(-24, Math.min(24, velocity))
    })
    gsap.ticker.add(() => {
      velocity *= 0.94
      rotation += velocity
      // once momentum dies, ease onto the nearest resting face
      if (Math.abs(velocity) < 0.4) {
        rotation += (Math.round(rotation / faceStep) * faceStep - rotation) * 0.09
      }
      emblem.style.transform = `rotateY(${rotation}deg)`
    })
  }

  // Magnetic pull on buttons / logo
  document.querySelectorAll('.magnetic').forEach((el) => {
    const xTo = gsap.quickTo(el, 'x', { duration: 0.4, ease: 'power3' })
    const yTo = gsap.quickTo(el, 'y', { duration: 0.4, ease: 'power3' })
    el.addEventListener('pointermove', (e) => {
      const rect = el.getBoundingClientRect()
      xTo((e.clientX - rect.left - rect.width / 2) * 0.3)
      yTo((e.clientY - rect.top - rect.height / 2) * 0.3)
    })
    el.addEventListener('pointerleave', () => { xTo(0); yTo(0) })
  })
}
