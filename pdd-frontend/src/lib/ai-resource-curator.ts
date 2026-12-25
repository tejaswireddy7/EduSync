export interface CuratedResource {
  id: string;
  title: string;
  subject: string;
  level: string;
  type: "Notes" | "PDF" | "Slides" | "Project";
  author: string;
  rating: number;
  downloads: number;
  trending: boolean;
  url?: string;
  video_url?: string;
  description?: string;
  tags?: string[];
  ai_match_percentage: number;
  is_ai_curated: boolean;
  fileName?: string;
  fileType?: string;
  fileContent?: string;
  userId?: string;
}

export const AI_WEB_REPOSITORIES: Omit<CuratedResource, "id" | "ai_match_percentage" | "is_ai_curated">[] = [
  // Frontend Web Development
  {
    title: "React Official Learn Guide",
    subject: "Frontend",
    level: "Beginner",
    type: "Notes",
    author: "React (react.dev)",
    rating: 4.95,
    downloads: 0,
    trending: true,
    url: "https://react.dev/learn",
    video_url: "https://www.youtube.com/embed/59IXY5IDYbA",
    description:
      "Official interactive documentation covering components, state, effects, and thinking in React.",
    tags: ["react", "javascript", "frontend", "hooks", "components"],
  },
  {
    title: "MDN CSS Grid Layout Guide",
    subject: "Frontend",
    level: "Beginner",
    type: "Notes",
    author: "MDN Web Docs",
    rating: 4.95,
    downloads: 0,
    trending: true,
    url: "https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout",
    video_url: "https://www.youtube.com/embed/Dp3c7G1Qhgo",
    description:
      "Comprehensive CSS Grid specification, track sizing, subgrid, and responsive layout patterns.",
    tags: ["css", "grid", "frontend", "responsive", "layout"],
  },
  {
    title: "Flexbox Froggy Interactive Game",
    subject: "Frontend",
    level: "Beginner",
    type: "Project",
    author: "Codepip",
    rating: 4.92,
    downloads: 0,
    trending: true,
    url: "https://flexboxfroggy.com/",
    description:
      "Interactive 24-level puzzle game for mastering CSS Flexbox alignment, wrapping, and ordering.",
    tags: ["css", "flexbox", "interactive", "frontend", "layout"],
  },
  {
    title: "TypeScript Handbook",
    subject: "Frontend",
    level: "Intermediate",
    type: "PDF",
    author: "TypeScript (typescriptlang.org)",
    rating: 4.9,
    downloads: 0,
    trending: false,
    url: "https://www.typescriptlang.org/docs/handbook/intro.html",
    video_url: "https://www.youtube.com/embed/zQnOB4tV3MC",
    description:
      "Official guide to everyday types, narrowing, generics, utility types, and strict compiler checks.",
    tags: ["typescript", "javascript", "frontend", "typing"],
  },
  {
    title: "Web.dev CSS & UI Animations Guide",
    subject: "Frontend",
    level: "Intermediate",
    type: "Slides",
    author: "web.dev",
    rating: 4.88,
    downloads: 0,
    trending: true,
    url: "https://web.dev/articles/animations-guide",
    video_url: "https://www.youtube.com/embed/m7OWXtbiXX8",
    description:
      "Practical guide to high-frame-rate composited animations, transforms, and reduced-motion support.",
    tags: ["css", "animations", "ui", "frontend", "performance"],
  },

  // Mobile Development
  {
    title: "Expo Router Introduction",
    subject: "Mobile",
    level: "Intermediate",
    type: "Notes",
    author: "Expo",
    rating: 4.96,
    downloads: 0,
    trending: true,
    url: "https://docs.expo.dev/router/introduction/",
    video_url: "https://www.youtube.com/embed/gvkqT_qiVxM",
    description:
      "File-based routing for iOS, Android, and Web with dynamic segments and universal deep linking.",
    tags: ["expo", "react-native", "mobile", "ios", "android", "navigation"],
  },
  {
    title: "React Native Hermes Performance Guide",
    subject: "Mobile",
    level: "Advanced",
    type: "Notes",
    author: "React Native",
    rating: 4.91,
    downloads: 0,
    trending: false,
    url: "https://reactnative.dev/docs/profile-hermes",
    video_url: "https://www.youtube.com/embed/Ke90Tje7VS0",
    description:
      "Profiling JavaScript threads, sampling traces, and optimizing startup with the Hermes engine.",
    tags: ["react-native", "hermes", "performance", "mobile"],
  },
  {
    title: "SwiftUI Documentation & Tutorials",
    subject: "Mobile",
    level: "Beginner",
    type: "Slides",
    author: "Apple Developer",
    rating: 4.89,
    downloads: 0,
    trending: true,
    url: "https://developer.apple.com/documentation/swiftui",
    video_url: "https://www.youtube.com/embed/F2CznepmCg4",
    description:
      "Declarative iOS interfaces, state management, navigation stacks, and adaptive views.",
    tags: ["swift", "swiftui", "ios", "mobile", "apple"],
  },
  {
    title: "Jetpack Compose Tutorial",
    subject: "Mobile",
    level: "Intermediate",
    type: "Notes",
    author: "Android Developers",
    rating: 4.87,
    downloads: 0,
    trending: false,
    url: "https://developer.android.com/develop/ui/compose/tutorial",
    video_url: "https://www.youtube.com/embed/Ch5QqJmOzCQ",
    description:
      "Build declarative Android UIs with composable functions, state hoisting, and Material 3.",
    tags: ["android", "kotlin", "compose", "mobile"],
  },

  // Backend Engineering
  {
    title: "FastAPI Tutorial & User Guide",
    subject: "Backend",
    level: "Beginner",
    type: "Notes",
    author: "FastAPI",
    rating: 4.97,
    downloads: 0,
    trending: true,
    url: "https://fastapi.tiangolo.com/tutorial/",
    video_url: "https://www.youtube.com/embed/Oe421EPjeBE",
    description:
      "Step-by-step guide to typed Python APIs, Pydantic validation, dependency injection, and async routes.",
    tags: ["python", "fastapi", "backend", "api", "async"],
  },
  {
    title: "PostgreSQL Indexes Documentation",
    subject: "Backend",
    level: "Advanced",
    type: "PDF",
    author: "PostgreSQL",
    rating: 4.94,
    downloads: 0,
    trending: true,
    url: "https://www.postgresql.org/docs/current/indexes.html",
    video_url: "https://www.youtube.com/embed/7VfZYMXZmeI",
    description:
      "Official reference for B-Tree, GIN, GiST, and BRIN indexes plus query plan tuning.",
    tags: ["sql", "postgresql", "backend", "database", "performance"],
  },
  {
    title: "Kubernetes Basics Interactive Tutorial",
    subject: "Backend",
    level: "Intermediate",
    type: "Slides",
    author: "Kubernetes",
    rating: 4.9,
    downloads: 0,
    trending: true,
    url: "https://kubernetes.io/docs/tutorials/kubernetes-basics/",
    video_url: "https://www.youtube.com/embed/Oe421EPjeBE",
    description:
      "Learn clusters, deployments, pods, services, and scaling workloads step by step.",
    tags: ["docker", "kubernetes", "backend", "devops", "microservices"],
  },

  // AI & Machine Learning
  {
    title: "PyTorch Learn the Basics",
    subject: "AI",
    level: "Intermediate",
    type: "Project",
    author: "PyTorch",
    rating: 4.98,
    downloads: 0,
    trending: true,
    url: "https://pytorch.org/tutorials/beginner/basics/intro.html",
    video_url: "https://www.youtube.com/embed/V_xro1bcAuA",
    description:
      "Official hands-on modules covering tensors, datasets, autograd, and training neural networks.",
    tags: ["pytorch", "ai", "machine-learning", "python"],
  },
  {
    title: "Hugging Face Transformers Documentation",
    subject: "AI",
    level: "Advanced",
    type: "PDF",
    author: "Hugging Face",
    rating: 4.95,
    downloads: 0,
    trending: true,
    url: "https://huggingface.co/docs/transformers/index",
    video_url: "https://www.youtube.com/embed/_uQrJ0TkZlc",
    description:
      "Guides and API docs for pipelines, fine-tuning pretrained models, and efficient inference.",
    tags: ["llm", "ai", "transformers", "huggingface", "python"],
  },
  {
    title: "pandas User Guide",
    subject: "AI",
    level: "Beginner",
    type: "Notes",
    author: "pandas",
    rating: 4.88,
    downloads: 0,
    trending: false,
    url: "https://pandas.pydata.org/docs/user_guide/index.html",
    video_url: "https://www.youtube.com/embed/F6kmIpWWEdU",
    description:
      "Data structures, indexing, GroupBy aggregations, merging, and time-series analysis in Python.",
    tags: ["pandas", "python", "data-science", "ai"],
  },
];

/**
 * AI Web Resource Curation Engine.
 * Filters, ranks, and matches open-access educational web materials dynamically.
 */
export function discoverAIWebResources(options: {
  domain?: string;
  level?: string;
  resourceType?: string;
  query?: string;
  sortBy?: "Trending" | "Top rated" | "Most downloaded";
}): CuratedResource[] {
  const {
    domain = "All",
    level = "All levels",
    resourceType = "All types",
    query = "",
    sortBy = "Trending",
  } = options;
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);

  const matched: CuratedResource[] = [];

  for (const item of AI_WEB_REPOSITORIES) {
    if (domain !== "All" && item.subject.toLowerCase() !== domain.toLowerCase()) {
      continue;
    }
    if (level !== "All levels" && item.level.toLowerCase() !== level.toLowerCase()) {
      continue;
    }
    if (resourceType !== "All types" && item.type.toLowerCase() !== resourceType.toLowerCase()) {
      continue;
    }

    let matchFactor = 1.0;
    if (tokens.length > 0) {
      const corpus = `${item.title} ${item.description || ""} ${(item.tags || []).join(" ")} ${item.author}`.toLowerCase();
      const hits = tokens.filter((t) => corpus.includes(t)).length;
      if (hits === 0) continue;
      matchFactor = (hits / tokens.length) * 1.5;
    }

    const baseScore = (item.rating / 5.0) * 0.7 + (item.trending ? 0.3 : 0.1);
    const aiMatch = Math.min(99, Math.max(85, Math.round(baseScore * matchFactor * 100)));

    const id = `ai_web_${item.title.toLowerCase().replace(/[^a-z0-9]/g, "_").slice(0, 30)}`;

    matched.push({
      ...item,
      id,
      ai_match_percentage: aiMatch,
      is_ai_curated: true,
    });
  }

  if (sortBy === "Top rated") {
    matched.sort((a, b) => b.rating - a.rating);
  } else if (sortBy === "Most downloaded") {
    matched.sort((a, b) => b.downloads - a.downloads);
  } else {
    matched.sort((a, b) => {
      if (a.trending === b.trending) {
        return b.ai_match_percentage - a.ai_match_percentage;
      }
      return a.trending ? -1 : 1;
    });
  }

  return matched;
}
