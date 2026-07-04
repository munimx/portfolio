/**
 * Canonical content for the portfolio, extracted from Munim Ahmad's résumé.
 * Single source of truth — the DOM is rendered from these values.
 */

export interface ProjectLink {
  label: string;
  href: string;
}

export interface Project {
  index: string;
  id: string;
  title: string;
  kicker: string;
  timeframe: string;
  summary: string;
  highlights: string[];
  stack: string[];
  links: ProjectLink[];
}

export interface ExperienceEntry {
  date: string;
  role: string;
  org: string;
  location: string;
  bullets: string[];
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

export const identity = {
  name: "Munim Ahmad",
  title: "Full-Stack AI Engineer",
  tagline: "AI Systems · Deployment Platforms · Analytics Workflows",
  location: "Lahore, Pakistan",
  email: "munimahmad2@gmail.com",
  phone: "+92 316 4086827",
  site: "munimahmad.me",
  resume: "/munim-ahmad-resume.pdf",
  profile:
    "Full-Stack AI Engineer building developer platforms, cloud infrastructure, AI systems, and analytics workflows. Reduced inference latency 65%, shipped production RAG/NL-to-SQL pipelines, built Power BI operations dashboards, and delivered TypeScript/Python cloud-native tools.",
};

export const stats = [
  { value: "65%", label: "inference latency cut" },
  { value: "500+", label: "daily queries served" },
  { value: "98%", label: "pipeline uptime" },
  { value: "80K+", label: "BI records modeled" },
];

export const experience: ExperienceEntry[] = [
  {
    date: "Jun 2026 — Present",
    role: "Backend AI Engineering Intern",
    org: "FlyRank AI",
    location: "Lahore, Pakistan · Remote",
    bullets: [
      "Build backend AI services that orchestrate LLM-powered extraction, classification, and content-analysis workflows behind typed APIs and asynchronous job handlers.",
      "Implement validation, retry, and structured-output layers for AI pipelines that transform URL, ranking, and content signals into reliable backend artifacts.",
    ],
  },
  {
    date: "Apr 2026 — May 2026",
    role: "AI/ML Engineering Intern",
    org: "Developers Hub Corporation",
    location: "Remote",
    bullets: [
      "Built a Telco customer-churn prediction pipeline with scikit-learn ColumnTransformer preprocessing, Logistic Regression, Random Forest, GridSearchCV, F1/ROC-AUC evaluation, and joblib model export.",
      "Developed an NLP support-ticket tagger comparing BART zero-shot, FLAN-T5 few-shot, and DistilBERT fine-tuning; few-shot classification reached 76.7% accuracy, 0.729 F1, and 90% top-3 accuracy.",
    ],
  },
  {
    date: "May 2025 — Jan 2026",
    role: "Full-Stack AI Engineer",
    org: "Endshift",
    location: "Lahore, Pakistan",
    bullets: [
      "Architected a production RAG and natural-language-to-SQL pipeline using local LLMs, ChromaDB, prompt evaluation, and semantic search — serving 500+ daily queries with 98% uptime.",
      "Built Power BI operations dashboards from PostgreSQL exports and 42K+ IPDR records, tracking query volume, SLA aging, model usage, support trends, DAX KPIs, and Power Query cleanup.",
      "Reduced Mistral-7B inference latency by 65% through batching, 4-bit quantization, caching, and model-serving optimization.",
    ],
  },
  {
    date: "Aug 2024 — Apr 2025",
    role: "Full-Stack MERN Developer",
    org: "Greyloops",
    location: "Lahore, Pakistan",
    bullets: [
      "Built React, Node.js, Express, and MongoDB portal features including authenticated CRUD flows, reusable forms, dashboard widgets, search, filters, and MongoDB aggregation-backed reports.",
      "Developed Power BI dashboards from MongoDB/PostgreSQL exports and 38K+ support/order records, tracking ticket aging, active users, fulfillment status, feature usage, and weekly QA trends.",
      "Integrated REST APIs with pagination, validation, role checks, and error handling while resolving 40+ staging bugs across weekly releases.",
    ],
  },
];

export const projects: Project[] = [
  {
    index: "01",
    id: "liftoff",
    title: "Liftoff",
    kicker: "Deploy-as-a-Service Platform",
    timeframe: "Feb 2025 — Present",
    summary:
      "A multi-tenant deployment platform that provisions infrastructure directly into user-owned DigitalOcean accounts via Pulumi — per-user credential isolation, cross-account Docker image builds, DOCR pushes, and App Platform provisioning.",
    highlights: [
      "Next.js + NestJS control plane: GitHub OAuth, project/environment/repository management, encrypted cloud credentials, Prisma deployment state, Redis/BullMQ queues, real-time Socket.io deployment logs.",
      "Canvas graph compiler that converts services, resources, and connection nodes into deployable infrastructure specs with automatic environment-variable injection.",
      "Platform deployment path on Azure Container Apps with ACR-backed images, GitHub OIDC, managed identity, and CI/CD for repeatable rollouts.",
    ],
    stack: [
      "TypeScript", "Next.js", "NestJS", "Prisma", "PostgreSQL", "Redis",
      "BullMQ", "Socket.io", "Docker", "Pulumi", "DigitalOcean", "Azure",
    ],
    links: [{ label: "tryliftoff.tech", href: "https://tryliftoff.tech" }],
  },
  {
    index: "02",
    id: "recallm",
    title: "Recallm",
    kicker: "Semantic Cache Library for LLM Apps",
    timeframe: "Mar 2026 — Present",
    summary:
      "An open-source Python package (pip install recallm) that wraps OpenAI-compatible chat completions with semantic caching, achieving sub-10ms cache lookups.",
    highlights: [
      "ONNX embeddings, cosine similarity search, context-hash safeguards, TTL, namespaces, and Redis/in-memory backends.",
      "Built-in observability — reducing LLM costs 40–70% on FAQ-style workloads.",
    ],
    stack: [
      "Python", "NumPy", "FastEmbed", "ONNX Runtime", "AsyncIO", "Redis",
      "Structlog", "Prometheus", "Grafana", "Pytest",
    ],
    links: [{ label: "recallm.dev", href: "https://recallm.dev" }],
  },
  {
    index: "03",
    id: "snag",
    title: "Snag",
    kicker: "Webhook Inspector, Tunnel & AI Agent Bridge",
    timeframe: "Jun 2026 — Present",
    summary:
      "An open-source webhook platform spanning a real-time Next.js console, Fastify capture server, CLI tunnel, Python MCP server, and TypeScript SDK — local webhook inspection and forwarding with no setup beyond the CLI.",
    highlights: [
      "WebSocket reverse-proxy tunneling, replay, JSON diffing, and BullMQ forwarding.",
      "An MCP bridge that lets local AI agents capture, inspect, and replay webhooks directly.",
    ],
    stack: [
      "Next.js 15", "Fastify", "TypeScript", "Python", "WebSockets",
      "Firebase Firestore", "BullMQ", "Upstash Redis", "Zod", "Tailwind CSS", "Fly.io",
    ],
    links: [{ label: "snag-web-five.vercel.app", href: "https://snag-web-five.vercel.app" }],
  },
];

export const skillGroups: SkillGroup[] = [
  {
    category: "Languages",
    skills: ["TypeScript", "Python", "C#", "SQL"],
  },
  {
    category: "AI / ML",
    skills: [
      "PyTorch", "TensorFlow", "Hugging Face", "LangChain", "LlamaIndex",
      "OpenAI/Anthropic APIs", "ChromaDB", "FAISS", "LoRA/QLoRA",
    ],
  },
  {
    category: "Full-Stack",
    skills: [
      "React", "Next.js", "NestJS", "Node.js", "Express", "MongoDB", ".NET", "FastAPI",
      "REST", "GraphQL", "WebSockets",
    ],
  },
  {
    category: "Data & Cloud",
    skills: [
      "Power BI", "DAX", "Power Query", "PostgreSQL", "Redis", "Docker",
      "Kubernetes", "GitHub Actions", "Pulumi", "AWS", "Azure", "DigitalOcean",
    ],
  },
];

export const education = {
  degree: "B.Sc. Computer Science",
  school: "University of Central Punjab, Lahore",
  date: "July 2026",
  coursework:
    "Machine Learning, Deep Learning, Parallel & Distributed Computing, Data Structures, Database Systems",
};

export const contact: ContactRow[] = [
  {
    id: "email",
    label: "Email",
    value: "munimahmad2@gmail.com",
    href: "mailto:munimahmad2@gmail.com",
    copy: true,
  },
  {
    id: "github",
    label: "GitHub",
    value: "github.com/munimx",
    href: "https://github.com/munimx",
  },
  {
    id: "linkedin",
    label: "LinkedIn",
    value: "linkedin.com/in/munimahmad",
    href: "https://linkedin.com/in/munimahmad",
  },
  {
    id: "site",
    label: "Website",
    value: "munimahmad.me",
    href: "https://munimahmad.me",
  },
];
