# EduSync Interactive Element & Route Inventory (Baseline `f8431a3` + Redesign Map)

**Functional Baseline Commit:** `f8431a3` (`fix(assessments): guard null responses, skills, and questions to prevent crash`)  
**Audited Revision:** `eb9e62e` (`feat(dashboard,router): code-split routes, error boundaries, and redesigned lower dashboard`)

---

## 1. Routes & Guards Matrix

| Route | Guard / Access | Baseline Component (`f8431a3`) | Current Route Component | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `/` | Auth-gated (`isAuthenticated` in `__root.tsx`) | `DashboardScreen` | Lazy `/screens/DashboardScreen` | Unauthenticated users render `<AuthScreen />` in-place preserving intended URL. |
| `/assessments` | Auth-gated | `AssessmentsScreen` | Lazy `/screens/AssessmentsScreen` | Quiz hub, lobby, quiz flow, results, extensions, flashcards. |
| `/chat` (and nested `/chat/*`) | Auth-gated | `ChatScreen` | Lazy `/screens/ChatScreen` | 3-pane Study Together workspace (`Chats \| Connections \| Requests`). |
| `/evaluation` | Auth-gated (`?assessment=&attempt=`) | `EvaluationScreen` | Lazy `/screens/EvaluationScreen` | Analytics hub, score trends, attempts, rubric breakdown, export/share. |
| `/resources` | Auth-gated | `ResourcesScreen` | Lazy `/screens/ResourcesScreen` | Resource Hub grid/list/compact, filters, saved collections, upload stepper. |
| `/profile` | Auth-gated | `ProfileScreen` | Lazy `/screens/ProfileScreen` | Hero, strength checklist, skills, projects, badges, activity, settings. |
| `/course-learn` (`?course=...`) | Auth-gated | `CourseLearnScreen` | Lazy `/screens/CourseLearnScreen` | Video lesson player, section timeline, quizzes, resources, completion XP. |
| `/onboarding` (`?retake=1`) | Auth-gated (added post-baseline) | N/A (`SurveyModal` on Dashboard) | Lazy `/screens/OnboardingScreen` | Focused pathway builder replacing `SurveyModal` on web. |
| `/u/:username` | Public read-only (Portfolio) | Not present | **Missing in `src/routes/`** | Referenced by Share Profile & Public Portfolio preview; needs `src/routes/u.$username.tsx` so deep links never 404. |

---

## 2. Interactive Element Inventory (Expected Behaviour from Baseline + Extensions)

### A. Unauthenticated Authentication Flow (`/`, any route when logged out)
| Element | Type | Expected Behaviour (Baseline `f8431a3`) |
| :--- | :--- | :--- |
| Sign In form (`Email`, `Password`, `Sign in` submit) | Form + Submit | Validates email & non-empty password; calls `supabase.auth.signInWithPassword`; on success calls `store.setAuth(user, token)` and restores access while preserving URL. Unverified email reveals `Resend verification email`. |
| Forgot Password (`Forgot password?` -> `Send reset link` -> `Verify code` -> `Update password`) | Mode switch + Form | Calls `supabase.auth.resetPasswordForEmail`, `verifyOtp({ type: "recovery" })`, `updateUser({ password })`, restores session. |
| Resend Reset / Signup Verification Code | Button | Calls `supabase.auth.resend` / `resetPasswordForEmail` with cooldown protection. |
| Create Account (`Create account` -> 3 steps -> Verify OTP) | Multi-step Form | Calls `supabase.auth.signUp`, saves onboarding preferences, handles session or 6-digit OTP verify via `verifyOtp({ type: "signup" })`. |
| Magic Link (`Sign in with a magic link instead`) | Button | Calls `supabase.auth.signInWithOtp` with dynamic `window.location.origin` redirect URL. |
| Show / Hide Password toggle | Icon Button | Toggles `type="text"` / `"password"` with accessible `aria-label`. |
| Theme Switcher (`ThemeSwitcher`) | Dropdown Menu | Switches between `aurora`, `midnight`, `sunrise`, `forest`, `contrast` and persists in `localStorage`. |
| Terms / Privacy / Help links | Buttons / Dialog | Opens clean accessible modal dialog with platform info. |

### B. Global App Shell (`__root.tsx`, Sidebar, Top Bar)
| Element | Type | Expected Behaviour |
| :--- | :--- | :--- |
| Sidebar Nav Links (`Dashboard`, `Assessments`, `Messenger`, `Analytics`, `Resource Hub`, `Profile`) | `<Link>` | Navigates via TanStack Router; sets `aria-current="page"`; resets `<main>` scroll to top; shows live badges when count > 0. |
| Mobile Bottom Tabs | `<Link>` | Matches sidebar nav on viewports `< 768px`. |
| Sidebar Collapse Toggle (`Ctrl/Cmd+B`) | Button / Shortcut | Toggles desktop sidebar width (`256px <-> 76px`) and persists across reloads. |
| Command Palette Trigger (`Ctrl/Cmd+K`) | Dialog + Combobox | Jumps to pages, courses (`/course-learn?course=...`), assessments, saved resources, or switches themes. |
| Notification Bell Popover | Button + Popover | Marks unread notifications read when opened; groups `Today`/`Earlier`; deep-links cleanly to target routes. |
| XP Chip (`X XP`) | Button -> Drawer | Opens `XpHistoryDrawer` displaying ledger transactions & computed Career Fit score. |
| Streak Chip (`X days`) | Button | Navigates to `/profile`. |
| Offline / Profile Sync Retry Banner | Banner + Button | Appears offline (`navigator.onLine === false`) or on `profileSyncError`; clicking Retry calls `store.retrySyncProfile()`. |

### C. Dashboard (`/`)
| Element | Type | Expected Behaviour |
| :--- | :--- | :--- |
| Stat Cards (`Level & XP`, `Weekly Goal`, `Courses Completed`, `Level Target`, `Career Fit Score`) | Clickable Cards + Tooltips | Navigate to `/course-learn`, `/evaluation`, `/assessments`, or `/profile` cleanly; display `useProgress` values with 0 hardcoding. |
| `Onboarding / Plan` Card (`DashboardPlanCard`) | Actions + Session toggles | Lets user resume `/onboarding`, toggle Week 1 study session checkboxes (`+toast`), download `.ics`, or switch to lighter schedule. |
| `Customize` Button & Modal | Dialog + Drag / Up-Down / Switches | Reorders and shows/hides lower dashboard sections; saves per user in `localStorage`. |
| `Up Next` Hero CTA | Button | Navigates to `/course-learn?course=...` or `/assessments` or `/onboarding`. |
| `Continue Learning` Carousel & `Resume` / `Start` | Horizontal Carousel + Arrows + Dots | Snap-scrolls between enrolled courses without native scrollbar; opens `/course-learn?course=...`. |
| `Recommended for you` Carousel & `Enroll` -> Confirm Dialog | Carousel + Dialog (`Add to my plan`) | Opens course syllabus preview; confirming calls `store.enrollInCourse(title)` and moves course to Continue Learning. |
| `Deadlines` Widget (`Start`/`Continue`/`Catch up`/`View all`) | Rows + Buttons + Tooltip | Opens `/assessments`; shows real assessment deadlines matching Assessments page. |
| `Career readiness` (`Next best step` / `Take skill check`) | Card + Tooltip + Button | Shows real overlap or honest `"Not enough data yet"` gate; opens `/onboarding`, `/course-learn`, or `/assessments`. |
| `This week` (`All badges`) | Card + Link | Displays weekly XP, 7-day consistency, next 3 badges with progress; links to `/profile`. |
| `From the Resource Hub` (`Open`, `Bookmark`, `Add to plan`, `Explore all`) | 3-card strip + Actions | Opens external resource, persists bookmark in `libraryState`, adds to Today plan, or navigates to `/resources`. |

### D. Onboarding (`/onboarding`)
| Element | Type | Expected Behaviour |
| :--- | :--- | :--- |
| Top Bar (`Remind me later`, `Save and exit`) | Buttons | Persists current step/answers to `localStorage` + `survey_responses`, sets snooze flag on Remind me later, navigates to `/`. |
| Question Cards (`1–9`, Search Roles, Chips, Sliders, Segmented Skill Grid) | Interactive Inputs + Keyboard | Autosaves after every change; `Enter` advances, `Backspace`/`Esc` returns, `Skip` advances optional steps. |
| Adaptive Placement Check (`Skip, test me instead`, `1-4` options, `I don't know`) | Quiz Flow | Adjusts difficulty dynamically, computes baseline `user_skills` overrides, summarizes gaps cleanly. |
| Plan Reveal (`Start my plan`, `Adjust weekly hours`, `Swap`, `Why this?`, Drag/Arrow Calendar, `.ics`, `Delete survey data`) | Controls + Actions | Recalculates timeline live, swaps catalog courses, moves weekly session blocks, activates plan into Dashboard & Profile, or deletes survey data cleanly. |

### E. Courses & Lessons (`/course-learn`)
| Element | Type | Expected Behaviour |
| :--- | :--- | :--- |
| Back to Dashboard / Video Player / Play-Pause Fallback | Navigation + Media | Plays course module video (`COURSE_VIDEO_CATALOG`), tracks `watchedTime` & progress cleanly via `store.updateCourseProgress`. |
| Section Timeline Tabs & Section Quizzes | Buttons + Quiz Form | Seeks video to `startSec`, awards `+50 XP` once per section quiz via `store.addXp` / ledger. |
| Completion Checkpoint Quiz | Quiz Submit | Awards completion (`100%`) and `+100 XP` via `store.completeCourse(courseTitle)`. |
| Peer Course Materials & Viewer Modal | Links + Modal | Displays and previews uploaded/local course files (`viewingResource`). |

### F. Assessments (`/assessments`)
| Element | Type | Expected Behaviour |
| :--- | :--- | :--- |
| Filter Tabs (`All`, `To do`, `Catch up`, `Submitted`), Topic Chips, Search, Sort | Filters + SegmentedControl | Filters & sorts assessment list accurately; synced badge counts with sidebar. |
| View Switcher (`List`, `Board`, `Calendar`) | Toggle + Drag/Click | Switches views cleanly; day selection opens day sheet. |
| Assessment Card (`Start`/`Continue`/`Retake`/`Review results`, Swipe, `Remind me`, `Ask for extension`) | Card + Actions | Opens Assessment Lobby, Results, Reminder dialog, or Extension Request dialog. |
| Lobby & Quiz Workspace (`Start Assessment`, Practice toggle, Timer mode, `1-4` options, Flag `F`, Stepper dots, Autosave, Review Screen, Submit, `Review mistakes`, `Add to flashcards`, `Share result`) | Full Modal Workspace | Saves progress (`updateDBAssessment`), submits score & multi-attempt submission (`saveAssessmentSubmission`, `store.submitAssessment`), awards scaled XP cleanly. |

### G. Analytics (`/evaluation`)
| Element | Type | Expected Behaviour |
| :--- | :--- | :--- |
| Searchable Assessment Combobox | Combobox + URL `?assessment=` | Searches evaluated assessments, updates URL params cleanly, cancels stale requests. |
| Date Range Filter (`7d`, `30d`, `All`) & Attempt Switcher (`?attempt=`) | Select/Buttons | Filters summary stats + Recharts visuals consistently; switches submission attempts cleanly. |
| Answer Sheet (`All`/`Correct`/`Incorrect`, Accordion, `Add to flashcards`) | Filter + Accordion | Expands questions, saves missed items to flashcards (`saveFlashcardList`). |
| Export Report / Share Result | Buttons | Opens print/PDF dialog or copies summary link cleanly. |

### H. Resource Hub (`/resources`)
| Element | Type | Expected Behaviour |
| :--- | :--- | :--- |
| Browse Tabs (`All`, `Curated`, `Community`, `Saved`, `Recently opened`) | Tabs + Swipe | Filters resource view cleanly with animated indicator. |
| Sticky Search (`/` focus, Esc clear) + Topic Quick Chips + Filter Sidebar / Mobile Vaul Sheet | Filters | Narrows grid/list/compact resources cleanly; clears all active filters. |
| `ResourceCard` (`Open`, `Bookmark`, `Add to plan`, `More` menu, `Delete` own upload) | Card + Menu + Context Menu | Opens URL/viewer, persists bookmark, removes uploaded item from DB & local cache. |
| Resource Detail Drawer (`Notes`, `Mark as completed`, `Add to collection`, `Open`) | Drawer / Bottom Sheet | Saves private per-resource notes, marks completion, awards +10 XP via `store.addXp`. |
| `Share a resource` Upload Stepper (`1-4`) | Dialog Form | Validates title/description (>=20 chars)/URL or file/topic/level, publishes to Supabase `resources` + local cache. |

### I. Messenger (`/chat`)
| Element | Type | Expected Behaviour |
| :--- | :--- | :--- |
| List Segmented Control (`Chats`, `Connections`, `Requests`), Search, Filters | Controls | Switches between active conversations, accepted peers (`Discover` deck), and pending requests. |
| Conversation Row (`Pin`, `Archive`, `Mute`, Select) | Row + Swipe + Context Menu | Opens active thread in center pane and Study Space in right pane; marks incoming messages read (`markMessagesAsRead`). |
| Composer (Text input, Emoji picker, `+` Study Cards: Resource/Quiz/Flashcard/Code/Session, File Upload, Slash commands, Send) | Form + Modals | Sends real message via `sendDBMessage` / Realtime; uploads attachments (`handleUploadFile`); triggers study card dialogs. |
| Thread Interactions (`Reply`, `React`, `Copy`, `Pin`, `Edit`, `Delete`, `Jump to latest`, `Load older`) | Actions | Renders quoted replies, emoji pops, lightbox, upward pagination (`fetchDBMessagesPaged`). |
| Study Space Panel & Shared Focus Timer (`Nudge`, `Cheer`, `25m Focus`, `Block`, `Report`, `View Peer Analytics`) | Buttons + Modals | Launches shared Pomodoro modal, opens peer analytics dialog, blocks/disconnects via Supabase. |

### J. Profile & Settings (`/profile`)
| Element | Type | Expected Behaviour |
| :--- | :--- | :--- |
| Hero Actions (`Edit profile`, `Share profile` / QR, `Download resume`, `Preview as recruiter`, Cover presets, Avatar cropper, `Open to opportunities`) | Buttons + Drawers/Modals | Edits profile extension state, toggles read-only recruiter mode, crops avatar image, prints/downloads resume. |
| Tabs (`Overview`, `Skills`, `Projects`, `Achievements`, `Activity`, `Settings`) | Tabs + Swipe | Displays stats, skill radar, project showcase, earned/locked badges, GitHub heatmap, and settings. |
| Settings Controls (`Retake Learning Pathway Survey`, `Delete survey data`, `Data & offline` Low-data toggle & `Clear cache`, Theme/Motion/Density switches, Update Password, Unblock Peer, Export JSON, Log out, Delete account) | Controls + Forms | Navigates to `/onboarding?retake=1`, toggles offline caching, updates Supabase auth password, unblocks connections, clears store + storage on logout. |
