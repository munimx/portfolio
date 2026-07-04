/**
 * Canonical content for the portfolio — extracted from Munim Ahmad's résumé.
 * This is the single source of truth; the DOM is rendered from these values.
 *
 * The "cartographic" fields (coord / elevation / sector) are decorative
 * survey-instrument chrome for the topographic theme.
 */

export interface Stat {
  value: string;
  label: string;
  detail: string;
}

export interface ProjectLink {
  label: string;
  href: string;
}

export type SchematicKind = "deploy" | "cache" | "webhook";

export interface Project {
  index: string;
  id: string;
  title: string;
  kicker: string;
  timeframe: string;
  subtitle: string;
  context: string;
  method: string;
  outcomes: string[];
  stack: string[];
  links: ProjectLink[];
  coord: string;
  elevation: string;
  schematic: SchematicKind;
  flagship?: boolean;
}

export interface ExperienceEntry {
  date: string;
  role: string;
  org: string;
  orgUrl?: string;
  location?: string;
  description: string;
  bullets?: string[];
}

export interface SkillGroup {
  category: string;
  skills: string[];
}

export interface ContactRow {
  id: string;
  label: string;
  value: string;
  href: string;
  copy?: boolean;
}

export const profile = {
  name: "Munim Ahmad",
  initials: "MA",
  title: "Full-Stack AI Engineer",
  tagline: "Building systems that reason, remember, and respond.",
  lead: "I build developer platforms, cloud infrastructure, AI systems, and analytics workflows — with a track record of cutting inference latency, shipping RAG/NL-to-SQL pipelines, and delivering TypeScript/Python cloud-native tools.",
  location: "Lahore, Pakistan",
  shortLocation: "Lahore, PK",
  // Real coordinates of Lahore — the survey origin.
  coordinates: { lat: "31.5204° N", lon: "74.3587° E" },
  status: "Available for work",
  email: "munimahmad2@gmail.com",
  phone: "+92 316 4086827",
  github: "https://github.com/munimx",
  githubLabel: "github.com/munimx",
  linkedin: "https://linkedin.com/in/munimahmad",
  linkedinLabel: "linkedin.com/in/munimahmad",
  website: "https://munimahmad.me",
  resume: "https://munimahmad.me/munim-ahmad-resume.pdf",
};

export const stats: Stat[] = [
  { value: "65%", label: "Latency Cut", detail: "Mistral-7B inference — batching + 4-bit quantization." },
  { value: "500+", label: "Daily RAG Queries", detail: "Production text-to-SQL pipeline at 98% uptime." },
  { value: "80K+", label: "BI Records Modeled", detail: "Power BI dashboards across IPDR, support, and order datasets." },
  { value: "40–70%", label: "LLM Cost Reduced", detail: "Recallm semantic cache on FAQ-style workloads." },
];

export const projects: Project[] = [
  {
    index: "01",
    id: "liftoff",
    title: "Liftoff",
    kicker: "Deploy-as-a-Service",
    timeframe: "Feb 2025 — Present",
    subtitle: "Push-to-deploy into the user's own DigitalOcean account — no lock-in, no black boxes.",
    context:
      "Developers want a Heroku/Railway-style push-to-deploy workflow without surrendering infrastructure ownership or scattering deployment state across scripts and cloud dashboards.",
    method:
      "GitHub OAuth connects a repo; a NestJS control plane builds cross-account Docker images, pushes to the user's DOCR, then runs Pulumi to provision App Platform apps — with per-user credential isolation, encrypted cloud credentials, Prisma-tracked deployment state, Redis/BullMQ queues, and real-time Socket.io logs. A canvas graph compiler turns service, resource, and connection nodes into deployable infrastructure specs.",
    outcomes: [
      "A git push provisions infrastructure directly into the user's own DigitalOcean account.",
      "Per-user credential isolation with encrypted cloud credentials and cross-account Docker image builds.",
      "Canvas graph compiler converts services, resources & connections into infra specs with automatic env-var injection.",
      "Self-hosted on Azure Container Apps with ACR images, GitHub OIDC & managed identity for repeatable rollouts.",
    ],
    stack: [
      "TypeScript", "Next.js", "NestJS", "Pulumi", "Docker", "DigitalOcean", "DOCR",
      "BullMQ", "Prisma", "Socket.io", "PostgreSQL", "Redis", "Azure Container Apps", "ACR",
      "Key Vault", "GitHub Actions",
    ],
    links: [
      { label: "tryliftoff.tech", href: "https://tryliftoff.tech" },
      { label: "GitHub", href: "https://github.com/Liftoff-Launchpad/liftoff" },
    ],
    coord: "31.61° N / 74.39° E",
    elevation: "2,140m",
    schematic: "deploy",
    flagship: true,
  },
  {
    index: "02",
    id: "recallm",
    title: "Recallm",
    kicker: "Semantic Caching",
    timeframe: "Mar 2026 — Present",
    subtitle: "Semantic cache for OpenAI-compatible clients — paraphrases hit the cache, not the bill.",
    context:
      "Exact-match caches miss paraphrased prompts, so repetitive intent still triggers full-price LLM calls even when the user's meaning is identical.",
    method:
      "Wrap OpenAI-compatible chat completions once, compute local prompt embeddings with ONNX, then run a cosine-similarity lookup before forwarding misses to the provider. Context-hash safeguards, TTL, namespace invalidation, and Redis / thread-safe in-memory backends.",
    outcomes: [
      "Published open-source — pip install recallm.",
      "Sub-10ms cache lookups on CPU with in-process architecture — no external orchestration.",
      "40–70% LLM cost reduction on repetitive support / FAQ workloads.",
      "ONNX embeddings, Redis & in-memory backends, structured logging, and Prometheus/Grafana observability.",
    ],
    stack: [
      "Python", "ONNX Runtime", "FastEmbed", "SentenceTransformers", "NumPy",
      "AsyncIO", "Redis", "Structlog", "Prometheus", "Grafana", "Pytest", "Ruff", "MyPy",
    ],
    links: [
      { label: "recallm.dev", href: "https://recallm.dev" },
      { label: "GitHub", href: "https://github.com/munimx/recallm" },
    ],
    coord: "31.48° N / 74.32° E",
    elevation: "1,680m",
    schematic: "cache",
  },
  {
    index: "03",
    id: "snag",
    title: "Snag",
    kicker: "Webhook Inspector",
    timeframe: "Jun 2026 — Present",
    subtitle: "Open-source webhook inspector with a CLI tunnel, replay, an SDK, and a native MCP bridge for AI agents.",
    context:
      "Debugging webhooks is slow when provider payloads, local handlers, request history, replay steps, and AI-agent context are split across separate tools.",
    method:
      "A Fastify capture server persists incoming webhooks and broadcasts them over WebSockets to a real-time Next.js console; a CLI tunnel reverse-proxies traffic to localhost, and a Python MCP server plus TypeScript SDK let AI agents capture, inspect, and replay directly.",
    outcomes: [
      "Real-time web console + searchable request history for captured traffic.",
      "WebSocket reverse-proxy tunnel forwards captured requests to localhost handlers.",
      "Replay, JSON diffing, BullMQ forwarding, retries & delivery logs for reproducible debugging.",
      "Native MCP bridge — local AI agents create endpoints, wait, inspect, replay & clean up.",
    ],
    stack: [
      "TypeScript", "Next.js 15", "Fastify", "WebSockets", "Python", "MCP",
      "Firestore", "BullMQ", "Upstash Redis", "Ink", "Zod", "Tailwind CSS", "shadcn/ui",
      "Fly.io", "Vercel",
    ],
    links: [
      { label: "Live console", href: "https://snag-web-five.vercel.app" },
      { label: "GitHub", href: "https://github.com/munimx/Snag" },
    ],
    coord: "31.55° N / 74.36° E",
    elevation: "1,420m",
    schematic: "webhook",
  },
];

export const about = {
  paragraphs: [
    "I build AI systems that are genuinely useful — not demos. My work sits across developer platforms, cloud infrastructure, analytics workflows, and full-stack engineering, with a particular focus on making LLM systems faster, cheaper, and more reliable in production.",
    "At Endshift I shipped a production RAG and natural-language-to-SQL pipeline on local LLMs — cutting Mistral-7B inference latency 65% while serving 500+ queries a day at 98% uptime. I also built Power BI operations dashboards over 42K+ IPDR records with DAX KPIs and Power Query cleanup.",
    "At Greyloops I built MERN portal features and Power BI dashboards over 38K+ support/order records. I'm now building backend AI services at FlyRank and publishing open-source tools like Recallm and Snag for LLM caching, webhook debugging, and AI-agent workflows.",
  ],
  facts: [
    { label: "Location", value: "Lahore, PK" },
    { label: "Status", value: "Available" },
    { label: "Focus", value: "AI Systems · Dev Platforms · BI" },
    { label: "Email", value: profile.email },
  ],
};

export const experience: ExperienceEntry[] = [
  {
    date: "Jun 2026 — Present",
    role: "Backend AI Engineering Intern",
    org: "FlyRank AI",
    location: "Lahore, Pakistan (Remote)",
    description:
      "Building backend AI services behind typed APIs and asynchronous job handlers.",
    bullets: [
      "Build backend AI services that orchestrate LLM-powered extraction, classification, and content-analysis workflows behind typed APIs and async job handlers.",
      "Implement validation, retry, and structured-output layers that turn URL, ranking, and content signals into reliable backend artifacts.",
    ],
  },
  {
    date: "Apr 2026 — May 2026",
    role: "AI/ML Engineering Intern",
    org: "Developers Hub Corporation",
    location: "Lahore, Pakistan",
    description:
      "Classical ML and NLP — from churn modelling to transformer-based text tagging.",
    bullets: [
      "Built a Telco customer-churn pipeline: scikit-learn ColumnTransformer preprocessing, Logistic Regression & Random Forest, GridSearchCV tuning, F1/ROC-AUC evaluation, and joblib export.",
      "Developed an NLP support-ticket tagger comparing BART zero-shot, FLAN-T5 few-shot & DistilBERT fine-tuning — few-shot reached 76.7% accuracy, 0.729 F1, and 90% top-3 accuracy.",
    ],
  },
  {
    date: "May 2025 — Jan 2026",
    role: "Full-Stack AI Engineer",
    org: "Endshift",
    location: "Lahore, Pakistan",
    description:
      "Full-stack AI development across local LLM systems, analytics dashboards, and model-serving optimization.",
    bullets: [
      "Architected a production RAG and natural-language-to-SQL pipeline on local LLMs with ChromaDB, prompt evaluation & semantic search — 500+ daily queries at 98% uptime.",
      "Built Power BI operations dashboards from PostgreSQL exports and 42K+ IPDR records, tracking query volume, SLA aging, model usage, support trends, DAX KPIs, and Power Query cleanup.",
      "Reduced Mistral-7B inference latency 65% via batching, 4-bit quantization, caching, and model-serving optimization.",
    ],
  },
  {
    date: "Aug 2024 — Apr 2025",
    role: "Full-Stack MERN Developer",
    org: "Greyloops",
    location: "Lahore, Pakistan",
    description:
      "MERN product development across authenticated portals, reporting workflows, and release-quality fixes.",
    bullets: [
      "Built React, Node.js, Express, and MongoDB portal features including authenticated CRUD flows, reusable forms, dashboard widgets, search, filters, and aggregation-backed reports.",
      "Developed Power BI dashboards from MongoDB/PostgreSQL exports and 38K+ support/order records, tracking ticket aging, active users, fulfillment status, feature usage, and weekly QA trends.",
      "Integrated REST APIs with pagination, validation, role checks, and error handling while resolving 40+ staging bugs across weekly releases.",
    ],
  },
];

export interface Education {
  degree: string;
  org: string;
  location: string;
  date: string;
  note: string;
  coursework: string[];
}

export const education: Education = {
  degree: "BSc Computer Science",
  org: "University of Central Punjab",
  location: "Lahore, Pakistan",
  date: "2022 — Jul 2026",
  note: "Computer Science program with coursework spanning machine learning, deep learning, distributed systems, data structures, and databases.",
  coursework: [
    "Machine Learning",
    "Deep Learning",
    "Parallel & Distributed Computing",
    "Data Structures",
    "Database Systems",
  ],
};

/* =============================================================================
   SURVEY STATIONS — the map is the portfolio.
   Each station is a plotted point on the terrain (x,z ground coords) that the
   camera flies to; its content is rendered into the docked console. Content is
   referenced from the arrays above — nothing is duplicated here.
   ========================================================================== */

export type StationKind =
  | "origin"
  | "operator"
  | "traverse"
  | "build"
  | "capabilities"
  | "education"
  | "transmit";

export interface StationRef {
  type: "project" | "experience";
  index: number;
}

export interface Station {
  id: string;
  kind: StationKind;
  group: string;
  label: string;
  x: number; // terrain ground x  (plane spans x ∈ [-70, 70])
  z: number; // terrain ground z  (plane spans z ∈ [-120, 120]; route runs into -z)
  code: string;
  coord: string;
  elev: string;
  ref?: StationRef;
}

const BASE_LAT = 31.5204;
const BASE_LON = 74.3587;
const mkCoord = (x: number, z: number) =>
  `${(BASE_LAT + -z * 0.0016).toFixed(4)}° N / ${(BASE_LON + x * 0.0016).toFixed(4)}° E`;
const mkElev = (z: number) => `${420 + Math.round(-z * 14)} m`;

interface StationSeed {
  id: string;
  kind: StationKind;
  group: string;
  label: string;
  x: number;
  z: number;
  ref?: StationRef;
}

// Ordered as a zig-zag traverse running deeper into the terrain — a survey route.
const stationSeeds: StationSeed[] = [
  { id: "origin", kind: "origin", group: "Origin", label: "Base Camp", x: 0, z: -8 },
  { id: "operator", kind: "operator", group: "Survey", label: "Operator", x: -26, z: -24 },
  { id: "role-0", kind: "traverse", group: "Traverse", label: experience[0].org, x: 26, z: -40, ref: { type: "experience", index: 0 } },
  { id: "role-1", kind: "traverse", group: "Traverse", label: experience[1].org, x: -24, z: -54, ref: { type: "experience", index: 1 } },
  { id: "role-2", kind: "traverse", group: "Traverse", label: experience[2].org, x: 27, z: -68, ref: { type: "experience", index: 2 } },
  { id: "role-3", kind: "traverse", group: "Traverse", label: experience[3].org, x: -24, z: -82, ref: { type: "experience", index: 3 } },
  { id: "build-0", kind: "build", group: "Builds", label: projects[0].title, x: 27, z: -94, ref: { type: "project", index: 0 } },
  { id: "build-1", kind: "build", group: "Builds", label: projects[1].title, x: -25, z: -106, ref: { type: "project", index: 1 } },
  { id: "build-2", kind: "build", group: "Builds", label: projects[2].title, x: 24, z: -118, ref: { type: "project", index: 2 } },
  { id: "capabilities", kind: "capabilities", group: "Legend", label: "Capabilities", x: -18, z: -128 },
  { id: "education", kind: "education", group: "Origin", label: "Education", x: 18, z: -138 },
  { id: "transmit", kind: "transmit", group: "Transmit", label: "Contact", x: 0, z: -148 },
];

export const stations: Station[] = stationSeeds.map((s, i) => ({
  ...s,
  code: `S${String(i + 1).padStart(2, "0")}`,
  coord: mkCoord(s.x, s.z),
  elev: mkElev(s.z),
}));

export const skills: SkillGroup[] = [
  {
    category: "Languages",
    skills: ["TypeScript", "Python", "C#", "SQL"],
  },
  {
    category: "AI / ML",
    skills: ["PyTorch", "TensorFlow", "Hugging Face", "LangChain", "LlamaIndex", "OpenAI / Anthropic APIs", "ChromaDB / FAISS", "LoRA / QLoRA"],
  },
  {
    category: "Full-Stack",
    skills: ["React", "Next.js", "NestJS", "Node.js", "Express", "MongoDB", ".NET", "FastAPI", "REST / GraphQL", "WebSockets"],
  },
  {
    category: "Data & Cloud",
    skills: ["Power BI", "DAX", "Power Query", "PostgreSQL", "Redis", "Docker", "Kubernetes", "Pulumi", "GitHub Actions", "AWS", "Azure", "DigitalOcean"],
  },
];

export const contactRows: ContactRow[] = [
  { id: "01", label: "Email", value: profile.email, href: `mailto:${profile.email}`, copy: true },
  { id: "02", label: "GitHub", value: profile.githubLabel, href: profile.github },
  { id: "03", label: "LinkedIn", value: profile.linkedinLabel, href: profile.linkedin },
  { id: "04", label: "Phone", value: profile.phone, href: `tel:${profile.phone.replace(/\s+/g, "")}`, copy: true },
  { id: "05", label: "Location", value: profile.location, href: "https://www.google.com/maps/search/?api=1&query=Lahore%2C+Pakistan" },
];
