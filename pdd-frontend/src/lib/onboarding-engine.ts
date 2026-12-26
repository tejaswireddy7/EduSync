/**
 * Pure, Deterministic Onboarding & Pathway Personalisation Engine.
 * Zero React/DOM dependencies so it runs identically in browser, Vite build, and Node tests.
 */
import {
  COURSE_VIDEO_CATALOG,
  getCourseTotalDurationSeconds,
} from "./course-catalog.ts";

export type GoalReasonId =
  | "first_job"
  | "switch_careers"
  | "level_up"
  | "build_project"
  | "college_exams"
  | "curious";

export type TargetRoleName =
  | "Frontend Developer"
  | "Backend Developer"
  | "Full-Stack Developer"
  | "Data Analyst"
  | "ML/AI Engineer"
  | "Mobile Developer"
  | "UI/UX Designer"
  | "DevOps"
  | "Other"
  | "Not sure yet";

export type DeadlineId = "3_months" | "6_months" | "1_year" | "no_deadline";
export type LearningStyleId = "videos" | "docs" | "exercises" | "projects" | "buddy";
export type BlockerId =
  | "consistency"
  | "direction"
  | "overwhelm"
  | "getting_stuck"
  | "limited_time";
export type PreferredDay = "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
export type PreferredTime = "Morning" | "Afternoon" | "Evening" | "Late night";
export type SessionLengthOption = 15 | 30 | 60 | "flexible";
export type SkillLevelValue = 0 | 1 | 2 | 3;
export type SkillSource = "self" | "placement" | "assessment";
export type CatalogDomain = "Frontend" | "Backend" | "Mobile" | "AI";

export interface SkillDefinition {
  id: string;
  name: string;
  category:
    | "Frontend"
    | "Backend"
    | "Data & AI"
    | "Mobile"
    | "Design"
    | "DevOps"
    | "Fundamentals";
}

export interface RoleSkillRequirement {
  skillId: string;
  requiredLevel: SkillLevelValue;
  weight: number;
}

export interface UserSkillState {
  skillId: string;
  level: SkillLevelValue;
  source: SkillSource;
}

export interface PlacementQuestion {
  id: string;
  skillId: string;
  domain: CatalogDomain;
  difficulty: 1 | 2 | 3;
  question: string;
  options: string[];
  correctAnswer: number;
}

export interface PlacementAnswerRecord {
  questionId: string;
  skillId: string;
  difficulty: 1 | 2 | 3;
  selectedOption: number; // -1 for "I don't know"
  correct: boolean;
}

export interface OnboardingAnswers {
  version: number;
  currentStepIndex: number;
  goalReason: GoalReasonId | null;
  targetRole: TargetRoleName | null;
  otherRoleText?: string;
  undecidedInterestCue?: string;
  deadline: DeadlineId | null;
  interests: string[];
  learningStyles: LearningStyleId[];
  blockers: BlockerId[];
  builtBefore: string[];
  githubUrl?: string;
  portfolioUrl?: string;
  skillLevels: Record<string, UserSkillState>;
  placementResults?: PlacementAnswerRecord[];
  placementSummary?: string;
  hoursPerWeek: number;
  preferredDays: PreferredDay[];
  preferredTimes: PreferredTime[];
  sessionLength: SessionLengthOption;
  remindLater?: boolean;
  privacyAccepted?: boolean;
}

export const DEFAULT_ONBOARDING_ANSWERS: OnboardingAnswers = {
  version: 1,
  currentStepIndex: 0,
  goalReason: null,
  targetRole: null,
  otherRoleText: "",
  undecidedInterestCue: "",
  deadline: "6_months",
  interests: [],
  learningStyles: ["projects"],
  blockers: [],
  builtBefore: [],
  githubUrl: "",
  portfolioUrl: "",
  skillLevels: {},
  placementResults: [],
  hoursPerWeek: 5,
  preferredDays: ["Mon", "Wed", "Fri"],
  preferredTimes: ["Evening"],
  sessionLength: 30,
};

export const SKILLS_TAXONOMY: SkillDefinition[] = [
  { id: "html", name: "HTML & Semantic Markup", category: "Frontend" },
  { id: "css_layout", name: "CSS Layout (Flexbox & Grid)", category: "Frontend" },
  { id: "javascript", name: "JavaScript & DOM", category: "Frontend" },
  { id: "typescript", name: "TypeScript", category: "Frontend" },
  { id: "react", name: "React & Component State", category: "Frontend" },
  { id: "tailwind", name: "Tailwind CSS & Styling", category: "Frontend" },
  { id: "nextjs", name: "Next.js & Server Rendering", category: "Frontend" },
  { id: "testing_a11y", name: "Testing & Web Accessibility", category: "Frontend" },
  { id: "web_perf", name: "Web Performance & Vitals", category: "Frontend" },
  { id: "git", name: "Git & GitHub Workflows", category: "Fundamentals" },
  { id: "http_apis", name: "HTTP & REST APIs", category: "Backend" },
  { id: "nodejs", name: "Node.js & Express", category: "Backend" },
  { id: "sql", name: "SQL & Relational Modeling", category: "Backend" },
  { id: "postgres", name: "PostgreSQL & Indexing", category: "Backend" },
  { id: "caching_queues", name: "Redis Caching & Queues", category: "Backend" },
  { id: "distributed_sys", name: "Distributed Systems", category: "Backend" },
  { id: "docker_k8s", name: "Docker & Containers", category: "DevOps" },
  { id: "ci_cd", name: "CI/CD & Cloud Deployment", category: "DevOps" },
  { id: "linux_net", name: "Linux & Networking", category: "DevOps" },
  { id: "python", name: "Python Programming", category: "Data & AI" },
  { id: "pandas_numpy", name: "Pandas, NumPy & Wrangling", category: "Data & AI" },
  { id: "stats_prob", name: "Statistics & Probability", category: "Data & AI" },
  { id: "data_viz", name: "Data Visualization", category: "Data & AI" },
  { id: "pytorch_dl", name: "Neural Networks & PyTorch", category: "Data & AI" },
  { id: "nlp_llm", name: "NLP, Transformers & LLMs", category: "Data & AI" },
  { id: "mlops", name: "MLOps & Model Serving", category: "Data & AI" },
  { id: "react_native", name: "React Native & Expo", category: "Mobile" },
  { id: "mobile_nav", name: "Mobile Navigation & Gestures", category: "Mobile" },
  { id: "native_device", name: "Native APIs & Performance", category: "Mobile" },
  { id: "ui_visual", name: "Visual Hierarchy & Type", category: "Design" },
  { id: "ux_research", name: "User Flows & Wireframes", category: "Design" },
  { id: "design_systems", name: "Design Systems & Tokens", category: "Design" },
];

export const SKILL_NAME_BY_ID: Record<string, string> = Object.fromEntries(
  SKILLS_TAXONOMY.map((s) => [s.id, s.name]),
);

export const ROLE_SKILLS_REQUIREMENTS: Record<string, RoleSkillRequirement[]> = {
  "Frontend Developer": [
    { skillId: "html", requiredLevel: 3, weight: 1.3 },
    { skillId: "css_layout", requiredLevel: 3, weight: 1.4 },
    { skillId: "javascript", requiredLevel: 3, weight: 1.6 },
    { skillId: "git", requiredLevel: 2, weight: 1.1 },
    { skillId: "react", requiredLevel: 3, weight: 1.7 },
    { skillId: "tailwind", requiredLevel: 2, weight: 1.15 },
    { skillId: "typescript", requiredLevel: 2, weight: 1.4 },
    { skillId: "http_apis", requiredLevel: 2, weight: 1.1 },
    { skillId: "testing_a11y", requiredLevel: 2, weight: 1.05 },
    { skillId: "nextjs", requiredLevel: 2, weight: 1.0 },
  ],
  "Backend Developer": [
    { skillId: "http_apis", requiredLevel: 3, weight: 1.5 },
    { skillId: "nodejs", requiredLevel: 3, weight: 1.6 },
    { skillId: "sql", requiredLevel: 3, weight: 1.5 },
    { skillId: "postgres", requiredLevel: 2, weight: 1.35 },
    { skillId: "git", requiredLevel: 2, weight: 1.1 },
    { skillId: "caching_queues", requiredLevel: 2, weight: 1.2 },
    { skillId: "docker_k8s", requiredLevel: 2, weight: 1.25 },
    { skillId: "distributed_sys", requiredLevel: 2, weight: 1.15 },
  ],
  "Full-Stack Developer": [
    { skillId: "html", requiredLevel: 2, weight: 1.1 },
    { skillId: "css_layout", requiredLevel: 2, weight: 1.1 },
    { skillId: "javascript", requiredLevel: 3, weight: 1.5 },
    { skillId: "typescript", requiredLevel: 2, weight: 1.3 },
    { skillId: "react", requiredLevel: 3, weight: 1.5 },
    { skillId: "nodejs", requiredLevel: 3, weight: 1.5 },
    { skillId: "sql", requiredLevel: 2, weight: 1.35 },
    { skillId: "http_apis", requiredLevel: 3, weight: 1.4 },
    { skillId: "docker_k8s", requiredLevel: 2, weight: 1.0 },
    { skillId: "git", requiredLevel: 2, weight: 1.1 },
  ],
  "Data Analyst": [
    { skillId: "python", requiredLevel: 2, weight: 1.4 },
    { skillId: "sql", requiredLevel: 3, weight: 1.65 },
    { skillId: "pandas_numpy", requiredLevel: 3, weight: 1.6 },
    { skillId: "stats_prob", requiredLevel: 3, weight: 1.5 },
    { skillId: "data_viz", requiredLevel: 3, weight: 1.55 },
    { skillId: "git", requiredLevel: 1, weight: 0.9 },
  ],
  "ML/AI Engineer": [
    { skillId: "python", requiredLevel: 3, weight: 1.6 },
    { skillId: "pandas_numpy", requiredLevel: 3, weight: 1.4 },
    { skillId: "stats_prob", requiredLevel: 3, weight: 1.45 },
    { skillId: "pytorch_dl", requiredLevel: 3, weight: 1.7 },
    { skillId: "nlp_llm", requiredLevel: 2, weight: 1.4 },
    { skillId: "mlops", requiredLevel: 2, weight: 1.2 },
    { skillId: "git", requiredLevel: 2, weight: 1.0 },
  ],
  "Mobile Developer": [
    { skillId: "javascript", requiredLevel: 3, weight: 1.4 },
    { skillId: "react", requiredLevel: 2, weight: 1.35 },
    { skillId: "react_native", requiredLevel: 3, weight: 1.75 },
    { skillId: "mobile_nav", requiredLevel: 3, weight: 1.45 },
    { skillId: "native_device", requiredLevel: 2, weight: 1.3 },
    { skillId: "http_apis", requiredLevel: 2, weight: 1.15 },
    { skillId: "git", requiredLevel: 2, weight: 1.05 },
  ],
  "UI/UX Designer": [
    { skillId: "ui_visual", requiredLevel: 3, weight: 1.65 },
    { skillId: "ux_research", requiredLevel: 3, weight: 1.55 },
    { skillId: "design_systems", requiredLevel: 3, weight: 1.6 },
    { skillId: "css_layout", requiredLevel: 2, weight: 1.2 },
    { skillId: "tailwind", requiredLevel: 2, weight: 1.15 },
    { skillId: "testing_a11y", requiredLevel: 2, weight: 1.25 },
  ],
  DevOps: [
    { skillId: "linux_net", requiredLevel: 3, weight: 1.6 },
    { skillId: "docker_k8s", requiredLevel: 3, weight: 1.75 },
    { skillId: "ci_cd", requiredLevel: 3, weight: 1.65 },
    { skillId: "git", requiredLevel: 3, weight: 1.3 },
    { skillId: "http_apis", requiredLevel: 2, weight: 1.1 },
    { skillId: "distributed_sys", requiredLevel: 2, weight: 1.3 },
  ],
};

export interface CatalogCourseEntry {
  id: string;
  title: string;
  domain: CatalogDomain;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  durationHours: number;
  skillsCovered: string[];
  prerequisites: string[];
  interests: string[];
  formats: LearningStyleId[];
  milestoneGroup: "Foundations" | "Core Stack" | "Applied Systems" | "Interview & Production";
}

function realHoursFor(title: string, fallbackHours: number): number {
  const sec = getCourseTotalDurationSeconds(title);
  if (sec <= 0) return fallbackHours;
  return Math.max(1, Math.round((sec / 3600) * 10) / 10);
}

const RAW_CATALOG_ENTRIES: Array<Omit<CatalogCourseEntry, "durationHours"> & { fallbackHours: number }> = [
  // Frontend
  {
    id: "fe-html-css-grid",
    title: "HTML5, CSS3, & Modern Grid",
    domain: "Frontend",
    difficulty: "Beginner",
    fallbackHours: 5.4,
    skillsCovered: ["html", "css_layout", "testing_a11y"],
    prerequisites: [],
    interests: ["Websites", "Design systems"],
    formats: ["videos", "exercises", "projects"],
    milestoneGroup: "Foundations",
  },
  {
    id: "fe-js-dom",
    title: "JavaScript Fundamentals & DOM",
    domain: "Frontend",
    difficulty: "Beginner",
    fallbackHours: 3.4,
    skillsCovered: ["javascript", "git"],
    prerequisites: ["fe-html-css-grid"],
    interests: ["Websites", "Games", "Automation", "Open source"],
    formats: ["videos", "exercises", "docs"],
    milestoneGroup: "Foundations",
  },
  {
    id: "fe-react-intro",
    title: "Intro to React & Component States",
    domain: "Frontend",
    difficulty: "Beginner",
    fallbackHours: 5.1,
    skillsCovered: ["react", "javascript"],
    prerequisites: ["fe-js-dom"],
    interests: ["Websites", "Design systems", "AI tools"],
    formats: ["videos", "projects", "exercises"],
    milestoneGroup: "Core Stack",
  },
  {
    id: "fe-tailwind-layouts",
    title: "Tailwind CSS & Responsive Layouts",
    domain: "Frontend",
    difficulty: "Intermediate",
    fallbackHours: 4.2,
    skillsCovered: ["tailwind", "css_layout", "design_systems", "ui_visual"],
    prerequisites: ["fe-html-css-grid"],
    interests: ["Websites", "Design systems"],
    formats: ["videos", "projects", "docs"],
    milestoneGroup: "Core Stack",
  },
  {
    id: "fe-react-router-context",
    title: "React Router & Global Context",
    domain: "Frontend",
    difficulty: "Intermediate",
    fallbackHours: 9.7,
    skillsCovered: ["react", "http_apis", "testing_a11y"],
    prerequisites: ["fe-react-intro"],
    interests: ["Websites", "Open source"],
    formats: ["videos", "projects", "buddy"],
    milestoneGroup: "Applied Systems",
  },
  {
    id: "fe-typescript-web",
    title: "TypeScript Essentials for Web",
    domain: "Frontend",
    difficulty: "Intermediate",
    fallbackHours: 4.8,
    skillsCovered: ["typescript", "javascript"],
    prerequisites: ["fe-js-dom"],
    interests: ["Websites", "Open source", "APIs and backend services"],
    formats: ["docs", "exercises", "videos"],
    milestoneGroup: "Core Stack",
  },
  {
    id: "fe-nextjs-mastery",
    title: "Next.js 14 App Router Mastery",
    domain: "Frontend",
    difficulty: "Advanced",
    fallbackHours: 3.4,
    skillsCovered: ["nextjs", "react", "typescript", "http_apis"],
    prerequisites: ["fe-react-intro", "fe-typescript-web"],
    interests: ["Websites", "AI tools", "APIs and backend services"],
    formats: ["projects", "videos", "docs"],
    milestoneGroup: "Applied Systems",
  },
  {
    id: "fe-web-performance",
    title: "Web Performance & Core Web Vitals",
    domain: "Frontend",
    difficulty: "Advanced",
    fallbackHours: 4.1,
    skillsCovered: ["web_perf", "testing_a11y", "react"],
    prerequisites: ["fe-react-intro"],
    interests: ["Websites", "Design systems"],
    formats: ["docs", "videos"],
    milestoneGroup: "Interview & Production",
  },

  // Backend
  {
    id: "be-http-routing",
    title: "Basics of Routing & HTTP Methods",
    domain: "Backend",
    difficulty: "Beginner",
    fallbackHours: 5.1,
    skillsCovered: ["http_apis", "linux_net"],
    prerequisites: [],
    interests: ["APIs and backend services", "Automation"],
    formats: ["docs", "videos", "exercises"],
    milestoneGroup: "Foundations",
  },
  {
    id: "be-node-rest",
    title: "Intro to Node.js & REST API",
    domain: "Backend",
    difficulty: "Beginner",
    fallbackHours: 8.3,
    skillsCovered: ["nodejs", "http_apis", "git"],
    prerequisites: ["be-http-routing"],
    interests: ["APIs and backend services", "Websites", "Automation"],
    formats: ["videos", "projects", "exercises"],
    milestoneGroup: "Core Stack",
  },
  {
    id: "be-sql-fundamentals",
    title: "SQL Fundamentals & Relational DBs",
    domain: "Backend",
    difficulty: "Beginner",
    fallbackHours: 3.2,
    skillsCovered: ["sql"],
    prerequisites: [],
    interests: ["APIs and backend services", "Data dashboards"],
    formats: ["exercises", "docs", "videos"],
    milestoneGroup: "Foundations",
  },
  {
    id: "be-postgres-opt",
    title: "PostgreSQL Queries & Optimization",
    domain: "Backend",
    difficulty: "Intermediate",
    fallbackHours: 4.3,
    skillsCovered: ["postgres", "sql"],
    prerequisites: ["be-sql-fundamentals"],
    interests: ["APIs and backend services", "Data dashboards"],
    formats: ["docs", "projects", "exercises"],
    milestoneGroup: "Applied Systems",
  },
  {
    id: "be-redis-queues",
    title: "Redis Caching & Task Queues",
    domain: "Backend",
    difficulty: "Intermediate",
    fallbackHours: 4.4,
    skillsCovered: ["caching_queues", "nodejs", "distributed_sys"],
    prerequisites: ["be-node-rest"],
    interests: ["APIs and backend services", "Automation"],
    formats: ["videos", "projects"],
    milestoneGroup: "Applied Systems",
  },
  {
    id: "be-docker-k8s",
    title: "Docker & Kubernetes Orchestration",
    domain: "Backend",
    difficulty: "Advanced",
    fallbackHours: 7.5,
    skillsCovered: ["docker_k8s", "ci_cd", "linux_net"],
    prerequisites: ["be-node-rest"],
    interests: ["Automation", "APIs and backend services", "Open source"],
    formats: ["videos", "projects", "docs"],
    milestoneGroup: "Interview & Production",
  },
  {
    id: "be-distributed-sys",
    title: "Distributed Systems & Scalability",
    domain: "Backend",
    difficulty: "Advanced",
    fallbackHours: 4.2,
    skillsCovered: ["distributed_sys", "caching_queues"],
    prerequisites: ["be-redis-queues"],
    interests: ["APIs and backend services"],
    formats: ["docs", "videos", "buddy"],
    milestoneGroup: "Interview & Production",
  },

  // Mobile
  {
    id: "mob-flexbox-screens",
    title: "Flexbox Layouts in Mobile Screens",
    domain: "Mobile",
    difficulty: "Beginner",
    fallbackHours: 3.1,
    skillsCovered: ["css_layout", "react_native"],
    prerequisites: [],
    interests: ["Mobile apps", "Design systems"],
    formats: ["videos", "exercises"],
    milestoneGroup: "Foundations",
  },
  {
    id: "mob-rn-expo",
    title: "React Native & Expo Ecosystem",
    domain: "Mobile",
    difficulty: "Beginner",
    fallbackHours: 4.4,
    skillsCovered: ["react_native", "react", "javascript", "git"],
    prerequisites: ["mob-flexbox-screens"],
    interests: ["Mobile apps"],
    formats: ["videos", "projects", "exercises"],
    milestoneGroup: "Core Stack",
  },
  {
    id: "mob-nav-tabs",
    title: "Navigation Containers & Tabs",
    domain: "Mobile",
    difficulty: "Beginner",
    fallbackHours: 3.5,
    skillsCovered: ["mobile_nav", "react_native"],
    prerequisites: ["mob-rn-expo"],
    interests: ["Mobile apps"],
    formats: ["videos", "projects"],
    milestoneGroup: "Core Stack",
  },
  {
    id: "mob-hardware-apis",
    title: "Native Features: Camera, GPS & Audio",
    domain: "Mobile",
    difficulty: "Intermediate",
    fallbackHours: 4.1,
    skillsCovered: ["native_device", "http_apis", "react_native"],
    prerequisites: ["mob-nav-tabs"],
    interests: ["Mobile apps", "Automation"],
    formats: ["projects", "videos"],
    milestoneGroup: "Applied Systems",
  },
  {
    id: "mob-bridges-perf",
    title: "Native Bridges & Performance Tuning",
    domain: "Mobile",
    difficulty: "Advanced",
    fallbackHours: 7.3,
    skillsCovered: ["native_device", "react_native"],
    prerequisites: ["mob-hardware-apis"],
    interests: ["Mobile apps"],
    formats: ["docs", "projects", "videos"],
    milestoneGroup: "Interview & Production",
  },

  // AI & Data
  {
    id: "ai-python-basics",
    title: "Python Fundamentals & Packages",
    domain: "AI",
    difficulty: "Beginner",
    fallbackHours: 6.2,
    skillsCovered: ["python", "git"],
    prerequisites: [],
    interests: ["AI tools", "Data dashboards", "Automation"],
    formats: ["videos", "exercises"],
    milestoneGroup: "Foundations",
  },
  {
    id: "ai-pandas-numpy",
    title: "Pandas & Numpy Data Wrangling",
    domain: "AI",
    difficulty: "Beginner",
    fallbackHours: 4.4,
    skillsCovered: ["pandas_numpy", "python"],
    prerequisites: ["ai-python-basics"],
    interests: ["Data dashboards", "AI tools"],
    formats: ["exercises", "projects", "videos"],
    milestoneGroup: "Core Stack",
  },
  {
    id: "ai-stats-prob",
    title: "Basic Statistics & Probability",
    domain: "AI",
    difficulty: "Beginner",
    fallbackHours: 8.3,
    skillsCovered: ["stats_prob"],
    prerequisites: [],
    interests: ["Data dashboards", "AI tools"],
    formats: ["videos", "docs", "exercises"],
    milestoneGroup: "Foundations",
  },
  {
    id: "ai-recharts-viz",
    title: "Data Visualization with Recharts",
    domain: "AI",
    difficulty: "Intermediate",
    fallbackHours: 11.8,
    skillsCovered: ["data_viz", "javascript", "react"],
    prerequisites: [],
    interests: ["Data dashboards", "Websites"],
    formats: ["projects", "videos"],
    milestoneGroup: "Core Stack",
  },
  {
    id: "ai-pytorch-nn",
    title: "Neural Networks with PyTorch",
    domain: "AI",
    difficulty: "Intermediate",
    fallbackHours: 25.6,
    skillsCovered: ["pytorch_dl", "python", "stats_prob"],
    prerequisites: ["ai-pandas-numpy"],
    interests: ["AI tools"],
    formats: ["videos", "projects", "docs"],
    milestoneGroup: "Applied Systems",
  },
  {
    id: "ai-nlp-llm",
    title: "Natural Language Processing (NLP)",
    domain: "AI",
    difficulty: "Intermediate",
    fallbackHours: 3.0,
    skillsCovered: ["nlp_llm", "python"],
    prerequisites: ["ai-pytorch-nn"],
    interests: ["AI tools", "Automation"],
    formats: ["videos", "projects", "docs"],
    milestoneGroup: "Applied Systems",
  },
  {
    id: "ai-mlops",
    title: "MLOps: CI/CD Pipeline for Models",
    domain: "AI",
    difficulty: "Advanced",
    fallbackHours: 5.5,
    skillsCovered: ["mlops", "ci_cd", "docker_k8s"],
    prerequisites: ["ai-pytorch-nn"],
    interests: ["AI tools", "Automation"],
    formats: ["docs", "projects", "videos"],
    milestoneGroup: "Interview & Production",
  },
];

// Only expose courses whose exact titles exist in COURSE_VIDEO_CATALOG so every
// plan item maps cleanly to playable lessons in /course-learn.
export const CATALOG_COURSES: CatalogCourseEntry[] = RAW_CATALOG_ENTRIES.filter((entry) =>
  Boolean(COURSE_VIDEO_CATALOG[entry.title]),
).map(({ fallbackHours, ...rest }) => ({
  ...rest,
  durationHours: realHoursFor(rest.title, fallbackHours),
}));

export const CATALOG_COURSE_IDS = new Set(CATALOG_COURSES.map((c) => c.id));

export const CURATED_ROLE_RESOURCES: Record<
  string,
  Array<{ title: string; source: string; url: string; reason: string }>
> = {
  "UI/UX Designer": [
    {
      title: "MDN CSS Grid Layout Guide",
      source: "MDN Web Docs",
      url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout",
      reason: "Bridges visual layout craft with real browser grid constraints.",
    },
    {
      title: "W3C Web Accessibility Tutorials",
      source: "W3C WAI",
      url: "https://www.w3.org/WAI/tutorials/",
      reason: "Builds inclusive contrast, keyboard, and screen-reader design habits.",
    },
  ],
  "Data Analyst": [
    {
      title: "PostgreSQL Official Tutorial",
      source: "PostgreSQL.org",
      url: "https://www.postgresql.org/docs/current/tutorial.html",
      reason: "Covers analytical queries, joins, and grouping beyond introductory SQL.",
    },
  ],
  DevOps: [
    {
      title: "Docker Official Getting Started Guide",
      source: "Docker Docs",
      url: "https://docs.docker.com/get-started/",
      reason: "Supplements container workflows while dedicated Linux/CI/CD courses expand.",
    },
  ],
};

// Adaptive placement check items drawn cleanly from verified EduSync MCQs
export const ADAPTIVE_PLACEMENT_BANK: PlacementQuestion[] = [
  {
    id: "plc-html-sem",
    skillId: "html",
    domain: "Frontend",
    difficulty: 1,
    question: "What does semantic HTML primarily improve?",
    options: [
      "SEO and Accessibility",
      "Page load speed",
      "JavaScript execution time",
      "Database security",
    ],
    correctAnswer: 0,
  },
  {
    id: "plc-css-flex",
    skillId: "css_layout",
    domain: "Frontend",
    difficulty: 1,
    question: "What is the default layout direction of Flexbox in CSS?",
    options: ["row", "column", "grid", "inline"],
    correctAnswer: 0,
  },
  {
    id: "plc-css-grid",
    skillId: "css_layout",
    domain: "Frontend",
    difficulty: 2,
    question: "How do you define a 3-column grid with equal-width columns in CSS Grid?",
    options: [
      "grid-template-columns: repeat(3, 1fr)",
      "grid-template-columns: 33% 33% 33%",
      "grid-columns: 3",
      "grid-template-columns: 1fr 2fr 1fr",
    ],
    correctAnswer: 0,
  },
  {
    id: "plc-js-scope",
    skillId: "javascript",
    domain: "Frontend",
    difficulty: 2,
    question: "What is the difference between let and var in JavaScript?",
    options: [
      "let is block-scoped, while var is function-scoped",
      "let is function-scoped, while var is block-scoped",
      "let cannot be reassigned",
      "var is block-scoped",
    ],
    correctAnswer: 0,
  },
  {
    id: "plc-react-vdom",
    skillId: "react",
    domain: "Frontend",
    difficulty: 2,
    question: "What is the main purpose of the Virtual DOM in React?",
    options: [
      "To directly modify the browser DOM for speed",
      "To synchronize local state with cloud databases",
      "To compute UI updates in memory before updating the real DOM",
      "To style web pages using CSS variables",
    ],
    correctAnswer: 2,
  },
  {
    id: "plc-js-bubble",
    skillId: "javascript",
    domain: "Frontend",
    difficulty: 3,
    question: "What is event bubbling in JavaScript?",
    options: [
      "The event starts at the root document and goes down",
      "The event starts at the target element and propagates upwards to its ancestors",
      "The event runs twice automatically",
      "The event is cancelled before reaching listeners",
    ],
    correctAnswer: 1,
  },
  {
    id: "plc-http-status",
    skillId: "http_apis",
    domain: "Backend",
    difficulty: 1,
    question: "Which HTTP status code represents a successful resource creation?",
    options: ["200 OK", "201 Created", "400 Bad Request", "500 Server Error"],
    correctAnswer: 1,
  },
  {
    id: "plc-express-params",
    skillId: "nodejs",
    domain: "Backend",
    difficulty: 2,
    question: "In Express, how do you retrieve route parameters (e.g. /users/:id)?",
    options: ["req.body.id", "req.params.id", "req.query.id", "req.headers.id"],
    correctAnswer: 1,
  },
  {
    id: "plc-docker-build",
    skillId: "docker_k8s",
    domain: "Backend",
    difficulty: 2,
    question: "Which Docker command builds an image from a Dockerfile?",
    options: ["docker run", "docker build", "docker create", "docker compose"],
    correctAnswer: 1,
  },
  {
    id: "plc-rn-align",
    skillId: "react_native",
    domain: "Mobile",
    difficulty: 2,
    question: "In React Native Flexbox, what is the default flexDirection?",
    options: ["row", "column", "row-reverse", "wrap"],
    correctAnswer: 1,
  },
  {
    id: "plc-python-ds",
    skillId: "python",
    domain: "AI",
    difficulty: 1,
    question: "Which Python structure stores unique, unordered elements?",
    options: ["list", "tuple", "set", "string"],
    correctAnswer: 2,
  },
  {
    id: "plc-pandas-df",
    skillId: "pandas_numpy",
    domain: "AI",
    difficulty: 2,
    question: "In Pandas, which method selects rows and columns by explicit labels?",
    options: ["df.iloc[]", "df.loc[]", "df.filter()", "df.find()"],
    correctAnswer: 1,
  },
];

export function pickNextAdaptiveQuestion(
  askedIds: string[],
  targetDifficulty: 1 | 2 | 3,
  preferredDomain: CatalogDomain,
): PlacementQuestion | null {
  const remaining = ADAPTIVE_PLACEMENT_BANK.filter((q) => !askedIds.includes(q.id));
  if (remaining.length === 0) return null;

  const domainPool = remaining.filter((q) => q.domain === preferredDomain);
  const pool = domainPool.length > 0 ? domainPool : remaining;

  const exact = pool.find((q) => q.difficulty === targetDifficulty);
  if (exact) return exact;

  // Pick closest difficulty
  return [...pool].sort(
    (a, b) =>
      Math.abs(a.difficulty - targetDifficulty) - Math.abs(b.difficulty - targetDifficulty),
  )[0];
}

export function scorePlacementAnswers(
  records: PlacementAnswerRecord[],
): {
  skillOverrides: Record<string, UserSkillState>;
  summary: string;
} {
  const bySkill = new Map<string, PlacementAnswerRecord[]>();
  for (const r of records) {
    const arr = bySkill.get(r.skillId) || [];
    arr.push(r);
    bySkill.set(r.skillId, arr);
  }

  const skillOverrides: Record<string, UserSkillState> = {};
  const solidSkills: string[] = [];
  const startingSkills: string[] = [];

  for (const [skillId, items] of bySkill.entries()) {
    const highestCorrect = items
      .filter((i) => i.correct)
      .reduce<number>((max, i) => Math.max(max, i.difficulty), 0);
    const anyDontKnow = items.some((i) => i.selectedOption === -1);
    let level: SkillLevelValue = 0;
    if (highestCorrect >= 3) level = 3;
    else if (highestCorrect === 2) level = 2;
    else if (highestCorrect === 1) level = 1;
    else level = anyDontKnow ? 0 : 0;

    skillOverrides[skillId] = { skillId, level, source: "placement" };
    const readable = SKILL_NAME_BY_ID[skillId] || skillId;
    if (level >= 2) solidSkills.push(readable);
    else startingSkills.push(readable);
  }

  let summary = "Placement check saved to your starting skill profile.";
  if (solidSkills.length > 0 && startingSkills.length > 0) {
    summary = `You're solid on ${solidSkills[0]} and just starting on ${startingSkills[0]}.`;
  } else if (solidSkills.length > 0) {
    summary = `Strong baseline shown across ${solidSkills.slice(0, 2).join(" and ")}.`;
  } else if (startingSkills.length > 0) {
    summary = `Starting fresh with guided foundations in ${startingSkills[0]}.`;
  }

  return { skillOverrides, summary };
}

export function resolveConcreteRole(
  targetRole: TargetRoleName | null,
  undecidedInterestCue?: string,
  otherRoleText?: string,
): {
  resolvedRole: string;
  mappedDomain: CatalogDomain;
  isCustomOther: boolean;
} {
  if (targetRole === "Not sure yet") {
    const cue = (undecidedInterestCue || "").toLowerCase();
    if (cue.includes("data") || cue.includes("chart")) {
      return { resolvedRole: "Data Analyst", mappedDomain: "AI", isCustomOther: false };
    }
    if (cue.includes("ai") || cue.includes("model") || cue.includes("python")) {
      return { resolvedRole: "ML/AI Engineer", mappedDomain: "AI", isCustomOther: false };
    }
    if (cue.includes("mobile") || cue.includes("phone")) {
      return { resolvedRole: "Mobile Developer", mappedDomain: "Mobile", isCustomOther: false };
    }
    if (cue.includes("api") || cue.includes("server") || cue.includes("database")) {
      return { resolvedRole: "Backend Developer", mappedDomain: "Backend", isCustomOther: false };
    }
    return { resolvedRole: "Frontend Developer", mappedDomain: "Frontend", isCustomOther: false };
  }

  if (targetRole === "Other") {
    const customLabel = (otherRoleText || "").trim() || "Custom Tech Pathway";
    const lower = customLabel.toLowerCase();
    let domain: CatalogDomain = "Frontend";
    if (lower.includes("data") || lower.includes("ml") || lower.includes("ai")) domain = "AI";
    else if (lower.includes("back") || lower.includes("cloud") || lower.includes("ops"))
      domain = "Backend";
    else if (lower.includes("mobile") || lower.includes("ios") || lower.includes("android"))
      domain = "Mobile";
    return { resolvedRole: customLabel, mappedDomain: domain, isCustomOther: true };
  }

  const role = targetRole || "Frontend Developer";
  const mappedDomain: CatalogDomain =
    role === "Backend Developer" || role === "DevOps"
      ? "Backend"
      : role === "Mobile Developer"
        ? "Mobile"
        : role === "Data Analyst" || role === "ML/AI Engineer"
          ? "AI"
          : "Frontend";

  return { resolvedRole: role, mappedDomain, isCustomOther: false };
}

export function inferInitialProficiency(
  answers: OnboardingAnswers,
  resolvedRole: string,
): "Beginner" | "Intermediate" | "Advanced" {
  const reqs =
    ROLE_SKILLS_REQUIREMENTS[resolvedRole] ||
    ROLE_SKILLS_REQUIREMENTS["Frontend Developer"];
  const vals: number[] = reqs.map((r) => answers.skillLevels[r.skillId]?.level ?? 0);
  if (vals.length === 0) return "Beginner";
  const avg = vals.reduce((s, v) => s + v, 0) / vals.length;
  if (avg >= 2.1) return "Advanced";
  if (avg >= 1.1) return "Intermediate";
  return "Beginner";
}

export interface PlanCourseItem {
  order: number;
  courseId: string;
  courseTitle: string;
  domain: CatalogDomain;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  milestone: "Foundations" | "Core Stack" | "Applied Systems" | "Interview & Production";
  durationHours: number;
  skillsGained: string[];
  reason: string;
  score: number;
  startDateIso: string;
  endDateIso: string;
  weekStart: number;
  weekEnd: number;
  status: "pending" | "in_progress" | "completed";
}

export interface PlanMilestoneGroup {
  title: PlanCourseItem["milestone"];
  totalHours: number;
  skillsGained: string[];
  items: PlanCourseItem[];
}

export interface ScheduledStudySession {
  id: string;
  weekNumber: number;
  day: PreferredDay;
  timeOfDay: PreferredTime;
  durationMinutes: number;
  courseId: string;
  courseTitle: string;
  completed?: boolean;
}

export interface GeneratedLearningPlan {
  id: string;
  version: number;
  status: "draft" | "active" | "paused" | "completed";
  createdAtIso: string;
  targetRole: string;
  mappedDomain: CatalogDomain;
  projectedProficiency: "Beginner" | "Intermediate" | "Advanced";
  hoursPerWeek: number;
  sessionMinutes: number;
  totalHours: number;
  projectedWeeks: number;
  projectedCompletionIso: string;
  deadlineId: DeadlineId;
  deadlineFits: boolean;
  deadlineMessage: string;
  recommendedHoursToFit: number | null;
  catalogGapNotice: string | null;
  loggedGapRole: string | null;
  curatedGapResources: Array<{ title: string; source: string; url: string; reason: string }>;
  summaryHeadline: string;
  summaryReason: string;
  blockerTuningNotes: string[];
  radarData: Array<{ skill: string; current: number; target: number }>;
  testOutCandidates: Array<{ skillId: string; skillName: string; courseTitle: string }>;
  milestones: PlanMilestoneGroup[];
  items: PlanCourseItem[];
  weeklySchedule: ScheduledStudySession[];
}

const DEADLINE_WEEKS: Record<DeadlineId, number | null> = {
  "3_months": 13,
  "6_months": 26,
  "1_year": 52,
  no_deadline: null,
};

function difficultyNumeric(d: "Beginner" | "Intermediate" | "Advanced"): number {
  return d === "Beginner" ? 0 : d === "Intermediate" ? 1 : 2;
}

/**
 * Deterministic personalisation algorithm:
 * 1. Computes weighted skill gaps for the target role.
 * 2. Matches catalog courses, respects prerequisites, filters out already-mastered skills ("test out").
 * 3. Scores by gap coverage * weight + interest match + format match + level fit.
 * 4. Fits real course durations into weekly hours & compares honestly against the deadline.
 */
export function buildPersonalizedLearningPlan(
  answers: OnboardingAnswers,
  catalog: CatalogCourseEntry[] = CATALOG_COURSES,
  anchorNowMs: number = Date.now(),
): GeneratedLearningPlan {
  const { resolvedRole, mappedDomain, isCustomOther } = resolveConcreteRole(
    answers.targetRole,
    answers.undecidedInterestCue,
    answers.otherRoleText,
  );

  const reqs =
    ROLE_SKILLS_REQUIREMENTS[resolvedRole] ||
    (mappedDomain === "Backend"
      ? ROLE_SKILLS_REQUIREMENTS["Backend Developer"]
      : mappedDomain === "Mobile"
        ? ROLE_SKILLS_REQUIREMENTS["Mobile Developer"]
        : mappedDomain === "AI"
          ? ROLE_SKILLS_REQUIREMENTS["ML/AI Engineer"]
          : ROLE_SKILLS_REQUIREMENTS["Frontend Developer"]);

  const skillGapMap = new Map<string, { gap: number; weight: number; current: number; required: number }>();
  for (const r of reqs) {
    const current = answers.skillLevels[r.skillId]?.level ?? 0;
    const gap = Math.max(0, r.requiredLevel - current);
    skillGapMap.set(r.skillId, {
      gap,
      weight: r.weight,
      current,
      required: r.requiredLevel,
    });
  }

  const radarData = reqs.slice(0, 7).map((r) => {
    const current = answers.skillLevels[r.skillId]?.level ?? 0;
    return {
      skill: SKILL_NAME_BY_ID[r.skillId] || r.skillId,
      current: Math.round((current / 3) * 100),
      target: Math.round((r.requiredLevel / 3) * 100),
    };
  });

  const projectedProficiency = inferInitialProficiency(answers, resolvedRole);
  const targetDiffNum =
    projectedProficiency === "Beginner" ? 0 : projectedProficiency === "Intermediate" ? 1 : 2;

  const catalogById = new Map(catalog.map((c) => [c.id, c]));
  const testOutCandidates: Array<{ skillId: string; skillName: string; courseTitle: string }> = [];

  // Score every course in catalog
  const scored: Array<{
    course: CatalogCourseEntry;
    score: number;
    coveredGaps: string[];
    highestGapSkill: string | null;
  }> = [];

  for (const course of catalog) {
    let weightedGapSum = 0;
    const coveredGaps: string[] = [];
    let bestSkill: string | null = null;
    let bestSkillWeight = -1;
    let hasRoleRelevance = course.domain === mappedDomain;
    let allRelevantMastered = true;
    let touchedRoleSkillCount = 0;

    for (const sk of course.skillsCovered) {
      const gapInfo = skillGapMap.get(sk);
      if (gapInfo) {
        hasRoleRelevance = true;
        touchedRoleSkillCount += 1;
        if (gapInfo.gap > 0) {
          allRelevantMastered = false;
          const contribution = gapInfo.gap * gapInfo.weight;
          weightedGapSum += contribution;
          coveredGaps.push(sk);
          if (contribution > bestSkillWeight) {
            bestSkillWeight = contribution;
            bestSkill = sk;
          }
        }
      }
    }

    if (touchedRoleSkillCount > 0 && allRelevantMastered) {
      const firstSk = course.skillsCovered.find((sk) => skillGapMap.has(sk));
      if (firstSk) {
        testOutCandidates.push({
          skillId: firstSk,
          skillName: SKILL_NAME_BY_ID[firstSk] || firstSk,
          courseTitle: course.title,
        });
      }
      continue;
    }

    if (!hasRoleRelevance && weightedGapSum === 0) continue;
    if (touchedRoleSkillCount === 0 && course.domain !== mappedDomain) continue;

    // Interest match
    const interestMatches = course.interests.filter((i) =>
      answers.interests.includes(i),
    ).length;

    // Format / learning style match
    const styleMatches = course.formats.filter((f) =>
      answers.learningStyles.includes(f),
    ).length;

    // Level fit
    const diffDist = Math.abs(difficultyNumeric(course.difficulty) - targetDiffNum);
    const levelFit = diffDist === 0 ? 1.5 : diffDist === 1 ? 0.75 : 0.1;

    const domainBonus = course.domain === mappedDomain ? 1.2 : 0.3;
    const score =
      weightedGapSum * 2.5 +
      interestMatches * 0.9 +
      styleMatches * 0.65 +
      levelFit +
      domainBonus;

    scored.push({
      course,
      score,
      coveredGaps,
      highestGapSkill: bestSkill || course.skillsCovered[0] || null,
    });
  }

  // Sort candidate courses by score descending
  scored.sort((a, b) => b.score - a.score);
  const maxCourses = Math.min(6, Math.max(4, scored.length));
  const initialSelected = scored.slice(0, maxCourses).map((s) => s.course);
  const selectedIds = new Set(initialSelected.map((c) => c.id));

  // Pull in unmastered prerequisites if present in catalog
  for (const c of [...initialSelected]) {
    for (const preId of c.prerequisites) {
      const pre = catalogById.get(preId);
      if (!pre || selectedIds.has(preId)) continue;
      const preFullyMastered = pre.skillsCovered.every((sk) => {
        const g = skillGapMap.get(sk);
        return g ? g.gap === 0 : false;
      });
      if (!preFullyMastered) {
        selectedIds.add(preId);
      }
    }
  }

  // Topological sort by prerequisites then score
  const scoreMap = new Map(scored.map((s) => [s.course.id, s]));
  const orderedCourses: CatalogCourseEntry[] = [];
  const visited = new Set<string>();

  function visit(courseId: string) {
    if (visited.has(courseId) || !selectedIds.has(courseId)) return;
    visited.add(courseId);
    const course = catalogById.get(courseId);
    if (!course) return;
    for (const preId of course.prerequisites) {
      visit(preId);
    }
    orderedCourses.push(course);
  }

  const sortedIdsByScore = Array.from(selectedIds).sort(
    (a, b) => (scoreMap.get(b)?.score ?? 0) - (scoreMap.get(a)?.score ?? 0),
  );
  for (const id of sortedIdsByScore) {
    visit(id);
  }

  // Compute week-by-week schedule & dates
  const hoursPerWeek = Math.max(1, Number(answers.hoursPerWeek) || 5);
  const msPerWeek = 7 * 24 * 60 * 60 * 1000;
  let cumulativeHours = 0;

  const items: PlanCourseItem[] = orderedCourses.map((course, idx) => {
    const startHours = cumulativeHours;
    cumulativeHours += course.durationHours;
    const weekStart = Math.floor(startHours / hoursPerWeek) + 1;
    const weekEnd = Math.max(weekStart, Math.ceil(cumulativeHours / hoursPerWeek));
    const startDateIso = new Date(
      anchorNowMs + (startHours / hoursPerWeek) * msPerWeek,
    ).toISOString();
    const endDateIso = new Date(
      anchorNowMs + (cumulativeHours / hoursPerWeek) * msPerWeek,
    ).toISOString();

    const meta = scoreMap.get(course.id);
    const focusSkillId = meta?.highestGapSkill || course.skillsCovered[0];
    const focusSkillName = focusSkillId
      ? SKILL_NAME_BY_ID[focusSkillId] || focusSkillId
      : course.domain;
    const userSkillRating = focusSkillId ? answers.skillLevels[focusSkillId]?.level : undefined;
    const ratingLabel =
      userSkillRating === 0
        ? "New to me"
        : userSkillRating === 1
          ? "Learning"
          : userSkillRating === 2
            ? "Comfortable"
            : null;

    const reason = ratingLabel
      ? `Because you want to be a ${resolvedRole} and rated ${focusSkillName} as '${ratingLabel}'.`
      : `Builds core ${focusSkillName} depth required for ${resolvedRole}.`;

    return {
      order: idx + 1,
      courseId: course.id,
      courseTitle: course.title,
      domain: course.domain,
      difficulty: course.difficulty,
      milestone: course.milestoneGroup,
      durationHours: course.durationHours,
      skillsGained: course.skillsCovered.map((sk) => SKILL_NAME_BY_ID[sk] || sk),
      reason,
      score: Math.round((meta?.score ?? 1) * 10) / 10,
      startDateIso,
      endDateIso,
      weekStart,
      weekEnd,
      status: "pending",
    };
  });

  const totalHours = Math.round(cumulativeHours * 10) / 10;
  const projectedWeeks = totalHours > 0 ? Math.max(1, Math.ceil(totalHours / hoursPerWeek)) : 0;
  const projectedCompletionIso = new Date(
    anchorNowMs + projectedWeeks * msPerWeek,
  ).toISOString();

  // Honest deadline fit check
  const deadlineId = answers.deadline || "no_deadline";
  const maxDeadlineWeeks = DEADLINE_WEEKS[deadlineId];
  let deadlineFits = true;
  let recommendedHoursToFit: number | null = null;
  let deadlineMessage =
    totalHours > 0
      ? `At ${hoursPerWeek} hrs/week, your ${items.length}-course plan takes about ${projectedWeeks} weeks.`
      : "No matching catalog courses found yet for this track.";

  if (totalHours > 0 && maxDeadlineWeeks !== null) {
    if (projectedWeeks <= maxDeadlineWeeks) {
      deadlineFits = true;
      deadlineMessage = `At ${hoursPerWeek} hrs/week this takes about ${projectedWeeks} weeks, which fits comfortably inside your ${deadlineId.replace("_", "-")} target.`;
    } else {
      deadlineFits = false;
      recommendedHoursToFit = Math.min(25, Math.ceil(totalHours / maxDeadlineWeeks));
      deadlineMessage = `At ${hoursPerWeek} hrs/week this takes about ${projectedWeeks} weeks; at ${recommendedHoursToFit} hrs/week you would reach your ${deadlineId.replace("_", " ")} goal.`;
    }
  }

  // Catalog gap honesty check
  let catalogGapNotice: string | null = null;
  let loggedGapRole: string | null = null;
  if (items.length === 0) {
    loggedGapRole = resolvedRole;
    catalogGapNotice = `Our video course catalog doesn't yet have dedicated courses for ${resolvedRole}. Below are verified external Resource Hub materials to start immediately.`;
  } else if (
    isCustomOther ||
    resolvedRole === "UI/UX Designer" ||
    resolvedRole === "Data Analyst" ||
    resolvedRole === "DevOps"
  ) {
    loggedGapRole = resolvedRole;
    catalogGapNotice = `Our catalog covers ${mappedDomain} foundations for ${resolvedRole}, with specialized design/analytics gaps supplemented via curated Resource Hub guides below.`;
  }

  const curatedGapResources = CURATED_ROLE_RESOURCES[resolvedRole] || [];

  // Group into ordered milestones (3-5 clean milestones)
  const milestoneOrder: PlanCourseItem["milestone"][] = [
    "Foundations",
    "Core Stack",
    "Applied Systems",
    "Interview & Production",
  ];
  const milestones: PlanMilestoneGroup[] = milestoneOrder
    .map((mTitle) => {
      const mItems = items.filter((i) => i.milestone === mTitle);
      if (mItems.length === 0) return null;
      const mHours =
        Math.round(mItems.reduce((s, it) => s + it.durationHours, 0) * 10) / 10;
      const mSkills = Array.from(new Set(mItems.flatMap((it) => it.skillsGained)));
      return {
        title: mTitle,
        totalHours: mHours,
        skillsGained: mSkills,
        items: mItems,
      };
    })
    .filter((m): m is PlanMilestoneGroup => Boolean(m));

  // Blocker tuning notes
  const blockerTuningNotes: string[] = [];
  if (answers.blockers.includes("consistency")) {
    blockerTuningNotes.push("Scheduled predictable weekly days with gentle reminders enabled.");
  }
  if (answers.blockers.includes("limited_time")) {
    blockerTuningNotes.push("Sessions kept compact so progress counts even on busy days.");
  }
  if (answers.blockers.includes("getting_stuck")) {
    blockerTuningNotes.push("Paired with Study Space peer matching when questions come up.");
  }
  if (answers.blockers.includes("direction") || answers.blockers.includes("overwhelm")) {
    blockerTuningNotes.push("Ordered step by step with one clear 'Start here' lesson at a time.");
  }

  const sessionMinutes =
    answers.sessionLength === "flexible" ? 45 : Number(answers.sessionLength) || 30;

  const weeklySchedule = generateWeeklySchedule(
    items,
    answers.preferredDays.length > 0 ? answers.preferredDays : ["Mon", "Wed", "Fri"],
    answers.preferredTimes.length > 0 ? answers.preferredTimes : ["Evening"],
    sessionMinutes,
  );

  const summaryHeadline = `${resolvedRole} Pathway (${projectedProficiency} start)`;
  const summaryReason =
    answers.placementSummary ||
    `Built around your ${resolvedRole} goal, ${hoursPerWeek} hrs/week pace, and self-rated skill baseline.`;

  return {
    id: `plan_${anchorNowMs}`,
    version: answers.version || 1,
    status: "draft",
    createdAtIso: new Date(anchorNowMs).toISOString(),
    targetRole: resolvedRole,
    mappedDomain,
    projectedProficiency,
    hoursPerWeek,
    sessionMinutes,
    totalHours,
    projectedWeeks,
    projectedCompletionIso,
    deadlineId,
    deadlineFits,
    deadlineMessage,
    recommendedHoursToFit,
    catalogGapNotice,
    loggedGapRole,
    curatedGapResources,
    summaryHeadline,
    summaryReason,
    blockerTuningNotes,
    radarData,
    testOutCandidates: testOutCandidates.slice(0, 3),
    milestones,
    items,
    weeklySchedule,
  };
}

export function generateWeeklySchedule(
  items: PlanCourseItem[],
  days: PreferredDay[],
  times: PreferredTime[],
  sessionMinutes: number,
  weeksToGenerate: number = 3,
): ScheduledStudySession[] {
  if (items.length === 0) return [];
  const activeDays = days.length > 0 ? days : (["Mon", "Wed", "Fri"] as PreferredDay[]);
  const primaryTime: PreferredTime = times[0] || "Evening";
  const sessions: ScheduledStudySession[] = [];

  for (let w = 1; w <= weeksToGenerate; w++) {
    const activeCourse =
      items.find((it) => w >= it.weekStart && w <= it.weekEnd) || items[items.length - 1];
    activeDays.forEach((day, idx) => {
      sessions.push({
        id: `sess_w${w}_${day}_${idx}`,
        weekNumber: w,
        day,
        timeOfDay: times[idx % times.length] || primaryTime,
        durationMinutes: sessionMinutes,
        courseId: activeCourse.courseId,
        courseTitle: activeCourse.courseTitle,
        completed: false,
      });
    });
  }

  return sessions;
}

export function validatePlanCoursesInCatalog(
  plan: GeneratedLearningPlan,
  catalog: CatalogCourseEntry[] = CATALOG_COURSES,
): boolean {
  const validIds = new Set(catalog.map((c) => c.id));
  return plan.items.every((item) => validIds.has(item.courseId));
}

export function exportPlanToIcs(plan: GeneratedLearningPlan, anchorDate: Date = new Date()): string {
  const dayOffsetMap: Record<PreferredDay, number> = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
    Sun: 0,
  };
  const timeHourMap: Record<PreferredTime, number> = {
    Morning: 8,
    Afternoon: 14,
    Evening: 19,
    "Late night": 22,
  };

  const formatIcsDate = (d: Date) =>
    d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

  const events = plan.weeklySchedule.map((sess) => {
    const start = new Date(anchorDate);
    const currentDay = start.getDay();
    const targetDay = dayOffsetMap[sess.day];
    const deltaDays = (targetDay - currentDay + 7) % 7 + (sess.weekNumber - 1) * 7;
    start.setDate(start.getDate() + deltaDays);
    start.setHours(timeHourMap[sess.timeOfDay] ?? 19, 0, 0, 0);
    const end = new Date(start.getTime() + sess.durationMinutes * 60000);

    return [
      "BEGIN:VEVENT",
      `UID:${sess.id}@edusync.app`,
      `DTSTAMP:${formatIcsDate(anchorDate)}`,
      `DTSTART:${formatIcsDate(start)}`,
      `DTEND:${formatIcsDate(end)}`,
      `SUMMARY:EduSync Study: ${sess.courseTitle}`,
      `DESCRIPTION:Target Role: ${plan.targetRole} (${sess.durationMinutes} min session)`,
      "END:VEVENT",
    ].join("\r\n");
  });

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//EduSync//Learning Plan//EN",
    ...events,
    "END:VCALENDAR",
  ].join("\r\n");
}
