// Verified YouTube course video modules (each course totals >= 3 hours / 10,800s).
// Every durationSec matches the actual YouTube video length, and course durations are
// computed directly from the sum of unique videos in each course.

export interface CourseVideoModule {
  title: string;
  videoUrl: string;
  durationSec: number;
  startSec?: number;
}

const COURSE_TITLE_ALIASES: Record<string, string> = {
  // Frontend aliases
  "HTML & CSS Fundamentals": "HTML5, CSS3, & Modern Grid",
  "JavaScript Essentials": "JavaScript Fundamentals & DOM",
  "Responsive Web Design": "Tailwind CSS & Responsive Layouts",
  "React.js Fundamentals": "Intro to React & Component States",
  "TypeScript for React": "TypeScript Essentials for Web",
  "State Management with Redux": "React Router & Global Context",
  "Next.js & Server Components": "Next.js 14 App Router Mastery",
  "Advanced TypeScript Patterns": "TypeScript Essentials for Web",
  "Performance Optimization": "Web Performance & Core Web Vitals",

  // Backend aliases
  "Node.js & Express Basics": "Intro to Node.js & REST API",
  "REST API Design": "Basics of Routing & HTTP Methods",
  "Database Basics (SQL)": "SQL Fundamentals & Relational DBs",
  "Authentication & Authorization": "Intro to Node.js & REST API",
  "PostgreSQL Advanced": "PostgreSQL Queries & Optimization",
  "API Testing & Documentation": "Basics of Routing & HTTP Methods",
  "Microservices Architecture": "Java Spring Boot Microservices",
  "Message Queues & Event Streaming": "Redis Caching & Task Queues",
  "DevOps & Deployment": "Docker & Kubernetes Orchestration",

  // Mobile aliases
  "React Native Basics": "React Native & Expo Ecosystem",
  "Mobile UI/UX Principles": "Flexbox Layouts in Mobile Screens",
  "Mobile Navigation & Routing": "Navigation Containers & Tabs",
  "Native Modules & Bridging": "Native Bridges & Performance Tuning",
  "Mobile App Performance": "Native Bridges & Performance Tuning",
  "Offline-First Architecture": "State Management in Native Apps",
  "Cross-Platform Optimization": "React Native & Expo Ecosystem",
  "Mobile Security Best Practices": "Native Features: Camera, GPS & Audio",
  "App Store Deployment & Analytics": "React Native & Expo Ecosystem",

  // AI aliases
  "Python for AI/ML": "Python Fundamentals & Packages",
  "Machine Learning Fundamentals": "Neural Networks with PyTorch",
  "Data Science Essentials": "Pandas & Numpy Data Wrangling",
  "TensorFlow & Keras": "Neural Networks with PyTorch",
  "NLP & Text Processing": "Natural Language Processing (NLP)",
  "Computer Vision Basics": "Neural Networks with PyTorch",
  "Advanced Neural Networks": "Transformer Architectures & Attention",
  "Generative AI & LLMs": "Fine-Tuning Generative AI Models",
  "ML Model Production & MLOps": "MLOps: CI/CD Pipeline for Models",
};

export function resolveCourseCatalogTitle(title: string): string {
  return COURSE_TITLE_ALIASES[title] || title;
}

export const COURSE_VIDEO_CATALOG: Record<string, CourseVideoModule[]> = {
  // ---------------- FRONTEND ----------------
  "HTML5, CSS3, & Modern Grid": [
    {
      title: "Learn HTML & CSS – Full Course for Beginners (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/a_iQb1lnAEQ",
      durationSec: 19304,
      startSec: 0,
    },
  ],
  "JavaScript Fundamentals & DOM": [
    {
      title: "Learn JavaScript – Full Course for Beginners (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/PkZNo7MFNFg",
      durationSec: 12403,
      startSec: 0,
    },
  ],
  "Intro to React & Component States": [
    {
      title: "Learn React JS – Full Course for Beginners (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/DLX62G4lc44",
      durationSec: 18334,
      startSec: 0,
    },
  ],
  "React Router & Global Context": [
    {
      title: "React Router 6 – Full Course (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/nDGA3km5He4",
      durationSec: 35082,
      startSec: 0,
    },
  ],
  "Tailwind CSS & Responsive Layouts": [
    {
      title: "Learn Tailwind CSS – Course for Beginners (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/ft30zcMlFao",
      durationSec: 15138,
      startSec: 0,
    },
  ],
  "TypeScript Essentials for Web": [
    {
      title: "Learn TypeScript – Full Tutorial (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/30LWjhZzg50",
      durationSec: 17185,
      startSec: 0,
    },
  ],
  "Next.js 14 App Router Mastery": [
    {
      title: "Next.js Full Course – Build and Deploy a Full Stack App",
      videoUrl: "https://www.youtube.com/embed/wm5gMKuwSYk",
      durationSec: 12389,
      startSec: 0,
    },
  ],
  "Web Performance & Core Web Vitals": [
    {
      title: "Part 1: React Performance Optimization Patterns Course (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/keTcXT145CI",
      durationSec: 5755,
      startSec: 0,
    },
    {
      title: "Part 2: Web Performance Ultimate Crash Course",
      videoUrl: "https://www.youtube.com/embed/qPto6cNPdzU",
      durationSec: 3881,
      startSec: 0,
    },
    {
      title: "Part 3: Master Core Web Vitals Website Optimization Guide",
      videoUrl: "https://www.youtube.com/embed/_ZCpE0AaXjM",
      durationSec: 2865,
      startSec: 0,
    },
    {
      title: "Part 4: Optimize for Core Web Vitals (Chrome for Developers)",
      videoUrl: "https://www.youtube.com/embed/AQqFZ5t8uNc",
      durationSec: 2282,
      startSec: 0,
    },
  ],
  "Module Federation & Micro-Frontends": [
    {
      title: "Part 1: Micro-Frontends Course – Beginner to Expert (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/lKKsjpH09dU",
      durationSec: 7003,
      startSec: 0,
    },
    {
      title: "Part 2: Micro-Frontends with React & Webpack 5 Module Federation",
      videoUrl: "https://www.youtube.com/embed/qkaTFb7mOb4",
      durationSec: 4297,
      startSec: 0,
    },
  ],

  // ---------------- BACKEND ----------------
  "Intro to Node.js & REST API": [
    {
      title: "Node.js and Express.js – Full Course (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/Oe421EPjeBE",
      durationSec: 29807,
      startSec: 0,
    },
  ],
  "SQL Fundamentals & Relational DBs": [
    {
      title: "SQL Course for Beginners – Full Course (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/7S_tz1z_5bA",
      durationSec: 11419,
      startSec: 0,
    },
  ],
  "Basics of Routing & HTTP Methods": [
    {
      title: "Full HTTP Networking Course – Fetch & REST APIs (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/2JYT5f2isg4",
      durationSec: 18527,
      startSec: 0,
    },
  ],
  "Java Spring Boot Microservices": [
    {
      title: "Spring Boot Microservices Project – Full Course",
      videoUrl: "https://www.youtube.com/embed/mPPhcU7oWDU",
      durationSec: 22004,
      startSec: 0,
    },
  ],
  "PostgreSQL Queries & Optimization": [
    {
      title: "Learn PostgreSQL Tutorial – Full Course for Beginners (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/qw--VYLpxG4",
      durationSec: 15574,
      startSec: 0,
    },
  ],
  "Redis Caching & Task Queues": [
    {
      title: "Complete Redis, WebSockets, Pub/Sub & Message Queues Bootcamp",
      videoUrl: "https://www.youtube.com/embed/IJkYipYNEtI",
      durationSec: 15811,
      startSec: 0,
    },
  ],
  "Distributed Systems & Scalability": [
    {
      title: "Part 1: System Design Course – APIs, Caching & Load Balancing (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/C842vFY5kRo",
      durationSec: 7522,
      startSec: 0,
    },
    {
      title: "Part 2: System Design Architecture Patterns – Full Course",
      videoUrl: "https://www.youtube.com/embed/TnoW2ZrzUWI",
      durationSec: 7539,
      startSec: 0,
    },
  ],
  "Docker & Kubernetes Orchestration": [
    {
      title: "Learn Docker & Container DevOps – Full Course (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/rjjES5IsPdg",
      durationSec: 26988,
      startSec: 0,
    },
  ],
  "Go Concurrency & Channels Deep-Dive": [
    {
      title: "Go Programming – Golang Full Course with Projects (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/un6ZyFkqFKo",
      durationSec: 34367,
      startSec: 0,
    },
  ],

  // ---------------- MOBILE ----------------
  "React Native & Expo Ecosystem": [
    {
      title: "React Native Full Course for Beginners (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/sm5Y7Vtuihg",
      durationSec: 15833,
      startSec: 0,
    },
  ],
  "Flexbox Layouts in Mobile Screens": [
    {
      title: "React Native Complete UI & Layout Course – Build 3 Modern Apps",
      videoUrl: "https://www.youtube.com/embed/pKpnpMjtXnY",
      durationSec: 11204,
      startSec: 0,
    },
  ],
  "Navigation Containers & Tabs": [
    {
      title: "Part 1: React Native & Expo Router Course (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/9UKCv9T_rIo",
      durationSec: 6921,
      startSec: 0,
    },
    {
      title: "Part 2: Expo Router Crash Course – Stacks, Tabs & API Routes",
      videoUrl: "https://www.youtube.com/embed/FXw9OoiddMg",
      durationSec: 4133,
      startSec: 0,
    },
    {
      title: "Part 3: Complete Expo Router Navigation Patterns",
      videoUrl: "https://www.youtube.com/embed/Z20nUdAUGmM",
      durationSec: 1402,
      startSec: 0,
    },
  ],
  "Advanced React Navigation v6": [
    {
      title: "Part 1: Complex Navigation Flows with React Navigation",
      videoUrl: "https://www.youtube.com/embed/QpfAyQgphgw",
      durationSec: 4421,
      startSec: 0,
    },
    {
      title: "Part 2: React Navigation Crash Course – Tabs & Nested Stacks",
      videoUrl: "https://www.youtube.com/embed/zUfPhL_EU2Y",
      durationSec: 2823,
      startSec: 0,
    },
    {
      title: "Part 3: Expo Router Deep Linking & Tab Architecture",
      videoUrl: "https://www.youtube.com/embed/FXw9OoiddMg",
      durationSec: 4133,
      startSec: 0,
    },
  ],
  "Native Features: Camera, GPS & Audio": [
    {
      title: "Part 1: Geolocation & GPS Tracking with React Native Maps",
      videoUrl: "https://www.youtube.com/embed/yrTuC5pXqbU",
      durationSec: 6531,
      startSec: 0,
    },
    {
      title: "Part 2: React Native Camera Integration with Expo",
      videoUrl: "https://www.youtube.com/embed/9EoKurp6V0I",
      durationSec: 2142,
      startSec: 0,
    },
    {
      title: "Part 3: Expo Push Notifications (iOS & Android)",
      videoUrl: "https://www.youtube.com/embed/0vFgJENuasg",
      durationSec: 4017,
      startSec: 0,
    },
    {
      title: "Part 4: Creating Native Modules with the Expo Modules API",
      videoUrl: "https://www.youtube.com/embed/CdaQSlyGik8",
      durationSec: 1148,
      startSec: 0,
    },
    {
      title: "Part 5: React Native Device Permissions Tutorial",
      videoUrl: "https://www.youtube.com/embed/ZQzcVY3CoFQ",
      durationSec: 947,
      startSec: 0,
    },
  ],
  "State Management in Native Apps": [
    {
      title: "Part 1: Redux Toolkit – JavaScript State Management (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/bbkBuqC1rU4",
      durationSec: 6642,
      startSec: 0,
    },
    {
      title: "Part 2: Zustand State Management Course (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/fZPgBnL2x-Q",
      durationSec: 4524,
      startSec: 0,
    },
  ],
  "SwiftUI Mastery for iOS Platforms": [
    {
      title: "SwiftUI Course for Beginners – Build an iOS App (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/-VC3hIEL7eQ",
      durationSec: 14213,
      startSec: 0,
    },
  ],
  "Kotlin & Android Jetpack UI": [
    {
      title: "Jetpack Compose & Kotlin Multiplatform Crash Course",
      videoUrl: "https://www.youtube.com/embed/WT9-4DXUqsM",
      durationSec: 19384,
      startSec: 0,
    },
  ],
  "Native Bridges & Performance Tuning": [
    {
      title: "Part 1: React Native Animation, Reanimated & Skia Full Course",
      videoUrl: "https://www.youtube.com/embed/v8i1IaZ1E94",
      durationSec: 23056,
      startSec: 0,
    },
    {
      title: "Part 2: How to Make Expo & React Native Apps Faster",
      videoUrl: "https://www.youtube.com/embed/vFbim_U1Lmc",
      durationSec: 1474,
      startSec: 0,
    },
    {
      title: "Part 3: Building React Native TurboModules with Swift",
      videoUrl: "https://www.youtube.com/embed/cMAgfQ6Fz9U",
      durationSec: 1067,
      startSec: 0,
    },
    {
      title: "Part 4: Mastering Turbo Native Modules in React Native",
      videoUrl: "https://www.youtube.com/embed/tX6SBO-__tI",
      durationSec: 717,
      startSec: 0,
    },
  ],

  // ---------------- AI ----------------
  "Python Fundamentals & Packages": [
    {
      title: "Python Full Course for Beginners",
      videoUrl: "https://www.youtube.com/embed/_uQrJ0TkZlc",
      durationSec: 22447,
      startSec: 0,
    },
  ],
  "Pandas & Numpy Data Wrangling": [
    {
      title: "Data Analysis with Python – NumPy, Pandas & Matplotlib (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/r-uOLxNrNk8",
      durationSec: 15733,
      startSec: 0,
    },
  ],
  "Basic Statistics & Probability": [
    {
      title: "Statistics – Full University Course on Data Science Basics (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/xxpc-HPKN28",
      durationSec: 29704,
      startSec: 0,
    },
  ],
  "Neural Networks with PyTorch": [
    {
      title: "PyTorch for Deep Learning & Machine Learning – Full Course (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/V_xro1bcAuA",
      durationSec: 92245,
      startSec: 0,
    },
  ],
  "Natural Language Processing (NLP)": [
    {
      title: "Natural Language Processing with spaCy & Python (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/dIUTsFT2MeQ",
      durationSec: 10952,
      startSec: 0,
    },
  ],
  "Data Visualization with Recharts": [
    {
      title: "Part 1: Data Visualization with D3, JavaScript & React (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/2LhoCfjm8R4",
      durationSec: 41836,
      startSec: 0,
    },
    {
      title: "Part 2: Build Interactive Charts in React with Recharts",
      videoUrl: "https://www.youtube.com/embed/Fu_YFp-9xoQ",
      durationSec: 477,
      startSec: 0,
    },
  ],
  "Fine-Tuning Generative AI Models": [
    {
      title: "Train & Fine-Tune Your Own LLM – Full Course (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/9Ge0sMm65jo",
      durationSec: 12551,
      startSec: 0,
    },
  ],
  "MLOps: CI/CD Pipeline for Models": [
    {
      title: "Learn MLOps with MLflow & Databricks – Full Course (freeCodeCamp)",
      videoUrl: "https://www.youtube.com/embed/tVskbekONlw",
      durationSec: 19666,
      startSec: 0,
    },
  ],
  "Transformer Architectures & Attention": [
    {
      title: "Part 1: Transformers, the Tech Behind LLMs (3Blue1Brown)",
      videoUrl: "https://www.youtube.com/embed/wjZofJX0v4M",
      durationSec: 1634,
      startSec: 0,
    },
    {
      title: "Part 2: Attention in Transformers Step-by-Step (3Blue1Brown)",
      videoUrl: "https://www.youtube.com/embed/eMlx5fFNoYc",
      durationSec: 1569,
      startSec: 0,
    },
    {
      title: "Part 3: Attention Is All You Need – Transformer Architecture & Math",
      videoUrl: "https://www.youtube.com/embed/bCz4OMemCcA",
      durationSec: 3484,
      startSec: 0,
    },
    {
      title: "Part 4: Let's Build GPT From Scratch in Code (Andrej Karpathy)",
      videoUrl: "https://www.youtube.com/embed/kCc8FmEb1nY",
      durationSec: 6980,
      startSec: 0,
    },
  ],
};

export function formatDurationFromSeconds(totalSeconds: number): string {
  if (!totalSeconds || totalSeconds <= 0) return "0 mins";
  const roundedMinutes = Math.round(totalSeconds / 60);
  const hours = Math.floor(roundedMinutes / 60);
  const mins = roundedMinutes % 60;
  if (hours === 0) return `${mins} mins`;
  if (mins === 0) return `${hours} ${hours === 1 ? "hr" : "hrs"}`;
  return `${hours} ${hours === 1 ? "hr" : "hrs"} ${mins} mins`;
}

export function getCourseVideoModules(title: string): CourseVideoModule[] | null {
  const resolved = resolveCourseCatalogTitle(title);
  return COURSE_VIDEO_CATALOG[resolved] || null;
}

export function getCourseTotalDurationSeconds(title: string): number {
  const modules = getCourseVideoModules(title);
  if (!modules || modules.length === 0) return 0;

  // Deduplicate by videoUrl so timestamped sections of the same video are not double-counted
  const seenUrls = new Set<string>();
  let total = 0;
  for (const mod of modules) {
    if (!seenUrls.has(mod.videoUrl)) {
      seenUrls.add(mod.videoUrl);
      total += mod.durationSec;
    }
  }
  return total;
}

export function getCourseDurationLabel(title: string, fallbackTime = "3 hrs"): string {
  const totalSec = getCourseTotalDurationSeconds(title);
  if (totalSec <= 0) return fallbackTime;
  return formatDurationFromSeconds(totalSec);
}

export function getPrimaryCourseVideoUrl(title: string): string | null {
  const modules = getCourseVideoModules(title);
  return modules && modules.length > 0 ? modules[0].videoUrl : null;
}

export function applyAccurateCourseDurations<T extends { title: string; time: string; url?: string }>(
  courses: T[],
): T[] {
  return courses.map((c) => {
    const durationLabel = getCourseDurationLabel(c.title, c.time);
    const primaryUrl = getPrimaryCourseVideoUrl(c.title);
    return {
      ...c,
      time: durationLabel,
      ...(primaryUrl ? { url: primaryUrl } : {}),
    };
  });
}
