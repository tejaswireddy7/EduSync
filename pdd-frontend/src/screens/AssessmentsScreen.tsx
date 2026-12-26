import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Dimensions,
  Alert,
  ActivityIndicator,
  Platform,
  RefreshControl,
} from "react-native";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Header } from "../components/skillora/Header";
import { BootstrapIcon } from "../components/ui/BootstrapIcon";
import { useDashboardStore, themeColors } from "../lib/store";
import { useProgress } from "../lib/useProgress";
import { supabase } from "../lib/supabase";
import { fetchDBAssessments, saveAssessmentSubmission, updateDBAssessment } from "../lib/supabase-db";
import { buildQuizTopicBreakdown } from "../lib/analytics-helpers";
import { computeScaledAssessmentXp } from "../lib/xp-rules";
import { withTimeoutAndAbort } from "../lib/route-resilience";
import { notifyInfo } from "../lib/web-feedback";
import { useQuery } from "@tanstack/react-query";
import { getRefreshInterval, setBackgroundPauseFlag } from "../lib/query-client";
import { adaptiveApi } from "../lib/api";
import * as DocumentPicker from "expo-document-picker";
import { useNavigate } from "@tanstack/react-router";
import { useNavigation } from "@react-navigation/native";
import { AssessmentsHubWeb } from "../components/assessments/AssessmentsHubWeb";
import type { RawAssessment } from "../components/assessments/AssessmentTypes";

type Status = "open" | "in-progress" | "submitted";
type Assessment = {
  id: string;
  title: string;
  type: "Project" | "Coding" | "Lab" | "Essay";
  subject: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  deadline: string;
  skills: string[];
  progress: number;
  status: Status;
  questions?: Array<{ question: string; options: string[]; correctAnswer: number }> | null;
  responses?: any;
  start_date?: string;
  due_date?: string;
  last_penalized_at?: string;
};

const typeIcon = {
  Project: "file-earmark-text",
  Coding: "code-slash",
  Lab: "flask",
  Essay: "pencil-square",
};

const tintByStatus: Record<Status, string> = {
  open: "bgMuted",
  "in-progress": "bgPrimary",
  submitted: "bgMint",
};

const tintTextByStatus: Record<Status, string> = {
  open: "textGray",
  "in-progress": "textPrimary",
  submitted: "textMint",
};

function parseDeadline(deadline: string): Date | null {
  try {
    const cleaned = deadline.replace("·", "").replace(/\s+/g, " ").trim();
    const parts = cleaned.split(" ");
    const monthStr = parts[1];
    const dayStr = parts[2];

    if (monthStr && dayStr) {
      const monthNames = [
        "jan",
        "feb",
        "mar",
        "apr",
        "may",
        "jun",
        "jul",
        "aug",
        "sep",
        "oct",
        "nov",
        "dec",
      ];
      const cleanMonth = monthStr
        .replace(/[^a-zA-Z]/g, "")
        .toLowerCase()
        .substring(0, 3);
      const monthIdx = monthNames.indexOf(cleanMonth);
      const cleanDay = parseInt(dayStr.replace(/[^0-9]/g, ""));

      if (monthIdx !== -1 && !isNaN(cleanDay)) {
        const timePart = parts[3] || "12:00";
        const ampmPart = parts[4] || "AM";

        let hours = 12;
        let minutes = 0;
        const timeMatch = timePart.match(/(\d+):(\d+)/);
        if (timeMatch) {
          hours = parseInt(timeMatch[1]);
          minutes = parseInt(timeMatch[2]);
        }

        if (ampmPart.toLowerCase().includes("pm") && hours < 12) {
          hours += 12;
        } else if (ampmPart.toLowerCase().includes("am") && hours === 12) {
          hours = 0;
        }

        return new Date(2026, monthIdx, cleanDay, hours, minutes);
      }
    }
  } catch (e) { }
  return null;
}

const getDueDate = (a: { due_date?: string; deadline?: string }) => {
  if (a.due_date) return new Date(a.due_date);
  if (a.deadline) {
    const parsed = parseDeadline(a.deadline);
    if (parsed) return parsed;
  }
  return null;
};

const isLate = (a: { status: string; due_date?: string; deadline?: string }) => {
  if (a.status === "submitted") return false;
  const dueDate = getDueDate(a);
  if (!dueDate) return false;
  return new Date() > dueDate;
};

const getXpLost = (a: { status: string; due_date?: string; deadline?: string }) => {
  if (a.status === "submitted") return 0;
  const dueDate = getDueDate(a);
  if (!dueDate) return 0;
  const now = new Date();
  if (now <= dueDate) return 0;
  const msLate = now.getTime() - dueDate.getTime();
  const daysLate = Math.floor(msLate / (24 * 60 * 60 * 1000));
  return Math.max(50, daysLate * 50);
};

export default function AssessmentsScreen() {
  const store = useDashboardStore();
  const progress = useProgress();
  const focusDomain = store.surveyAnswers?.focusDomain || "Mobile";
  const userProficiency = store.surveyAnswers?.proficiency || "Beginner";
  const appTheme = store.appTheme || "light";
  const currentColors = themeColors[appTheme as "light" | "dark"] || themeColors.light;
  const isDark = appTheme === "dark";

  const [items, setItems] = useState<Assessment[]>(() => {
    if (typeof window !== "undefined" && window.localStorage && store.user?.id) {
      const cached = window.localStorage.getItem(`assessments_${store.user.id}_${focusDomain}`);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) return parsed;
        } catch (e) { }
      }
    }
    return [];
  });
  const [active, setActive] = useState<Assessment | null>(() => (Array.isArray(items) && items[0]) || null);
  const [loading, setLoading] = useState(() => !Array.isArray(items) || items.length === 0);
  const [refreshing, setRefreshing] = useState(false);
  const [loadTimedOut, setLoadTimedOut] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);

  const loadData = async (showLoadingIndicator = false) => {
    if (showLoadingIndicator && items.length === 0) setLoading(true);
    setLoadTimedOut(false);
    try {
      const dbAssessments = await withTimeoutAndAbort(
        async () => {
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (!user) return null;
          const fetched = await fetchDBAssessments(user.id, focusDomain, userProficiency);
          if (fetched && fetched.length > 0 && typeof window !== "undefined" && window.localStorage) {
            window.localStorage.setItem(
              `assessments_${user.id}_${focusDomain}`,
              JSON.stringify(fetched),
            );
          }
          return fetched;
        },
        10_000,
        "Assessments",
      );
      if (dbAssessments && dbAssessments.length > 0) {
        setItems(dbAssessments as any);
        setActive((prev) => dbAssessments.find((a) => a.id === prev?.id) || dbAssessments[0]);
      }
    } catch (err: any) {
      if (err?.name === "RequestTimeoutError") setLoadTimedOut(true);
      console.warn("Failed to load assessments from Supabase:", err);
    } finally {
      setLoading(false);
    }
  };

  const enrolledCoursesKey = (Array.isArray(store.enrolledCourses) ? store.enrolledCourses : [])
    .filter(Boolean)
    .map((c: any) => c.id || c.course_id || c.title || "")
    .join(",");

  const isFlowOpenRef = useRef(false);

  useQuery({
    queryKey: ["assessments-list", store.user?.id || "anon", focusDomain, userProficiency, enrolledCoursesKey],
    queryFn: async () => {
      await loadData(items.length === 0);
      return true;
    },
    staleTime: 30_000,
    refetchInterval: () =>
      isFlowOpenRef.current ? false : getRefreshInterval(60_000, { extraPaused: true }),
    refetchOnWindowFocus: () => !isFlowOpenRef.current,
    enabled: Boolean(store.user?.id),
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData(false);
    setRefreshing(false);
  };

  useEffect(() => {
    if (active) {
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    }
  }, [active]);

  const current = items.find((i) => i.id === active?.id) ?? items[0] ?? null;

  const handleUpdate = async (patch: Partial<Assessment>) => {
    if (!current) return;
    await handleUpdateById(current.id, patch as Partial<RawAssessment>);
  };

  const handleUpdateById = async (id: string, patch: Partial<RawAssessment>) => {
    setItems((prev) => {
      const next = prev.map((i) => (i.id === id ? ({ ...i, ...patch } as Assessment) : i));
      try {
        const uid = store.user?.id;
        if (uid && typeof localStorage !== "undefined") {
          localStorage.setItem(`assessments_${uid}_${focusDomain}`, JSON.stringify(next));
          window.dispatchEvent(new CustomEvent("edusync:assessments-updated"));
        }
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        await updateDBAssessment(user.id, id, patch as any);
      }
    } catch (err) {
      console.warn("Failed to update assessment in Supabase:", err);
    }
    if (patch.status === "submitted") {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        const assObj = items.find((i) => i.id === id);
        if (user && assObj) {
          const qs = Array.isArray(assObj.questions) ? assObj.questions : [];
          const ansMap =
            patch.responses?.selectedAnswers && typeof patch.responses.selectedAnswers === "object"
              ? patch.responses.selectedAnswers
              : patch.responses || {};
          const breakdown = buildQuizTopicBreakdown(qs, ansMap, assObj.subject || focusDomain);
          const correctTotal = breakdown.reduce((s, b) => s + b.correct, 0);
          const maxTotal = breakdown.reduce((s, b) => s + b.total, 0);
          const pctScore =
            typeof patch.score === "number"
              ? patch.score
              : maxTotal > 0
                ? Math.round((correctTotal / maxTotal) * 100)
                : 100;
          await saveAssessmentSubmission(user.id, {
            assessment_id: id,
            score: maxTotal > 0 ? correctTotal : pctScore,
            max_score: maxTotal > 0 ? maxTotal : 100,
            xp_awarded: computeScaledAssessmentXp(800, pctScore),
            responses: patch.responses,
            rubric: breakdown.map((b) => ({
              criterion: b.topic,
              score: b.correct,
              max: b.total,
              note: `${b.correct} of ${b.total} correct (${b.pct}%).`,
            })),
            review_type: "automatic",
          });
        }
      } catch (e) {
        console.warn("Failed to record assessment submission attempt:", e);
      }
      store.submitAssessment(id, typeof patch.score === "number" ? patch.score : null);
    }
  };

  if ((Platform.OS as string) === "web") {
    const userXp = progress.xp;
    const computedLevel = progress.level;
    if (loadTimedOut && items.length === 0) {
      return (
        <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center p-6 text-center space-y-3">
          <h1 className="font-display text-xl font-bold text-text">Assessments timed out</h1>
          <p className="text-xs text-text-muted">The request took more than 10 seconds to respond.</p>
          <button
            type="button"
            onClick={() => void loadData(true)}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground cursor-pointer"
          >
            Retry
          </button>
        </div>
      );
    }
    return (
      <AssessmentsHubWeb
        rawItems={items as RawAssessment[]}
        loading={loading}
        userId={progress.userId}
        userName={progress.userName}
        userXp={userXp}
        userLevel={computedLevel}
        userStreak={progress.streak}
        focusDomain={focusDomain}
        onUpdateAssessment={handleUpdateById}
        onRefresh={loadData}
        onFlowOpenChange={(open) => {
          isFlowOpenRef.current = open;
          setBackgroundPauseFlag("active-quiz", open);
        }}
      />
    );
  }

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: currentColors.background,
        }}
      >
        <ActivityIndicator size="large" color="#6366f1" />
      </View>
    );
  }

  if (items.length === 0) {
    return (
      <ScrollView
        ref={scrollViewRef}
        style={[styles.container, { backgroundColor: currentColors.background }]}
        contentContainerStyle={[
          styles.contentContainer,
          { justifyContent: "center", alignItems: "center", minHeight: 500, flexGrow: 1 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#6366f1"]} />
        }
      >
        <Header />
        <View
          style={{
            padding: 40,
            alignItems: "center",
            backgroundColor: currentColors.card,
            borderRadius: 16,
            borderStyle: "dashed",
            borderWidth: 2,
            borderColor: currentColors.border,
            marginTop: 40,
            width: "90%",
            maxWidth: 500,
          }}
        >
          <Text
            style={{
              fontSize: 20,
              fontWeight: "bold",
              color: currentColors.text,
              marginBottom: 12,
            }}
          >
            No Assessments Available
          </Text>
          <Text
            style={{
              fontSize: 15,
              color: currentColors.subtext,
              textAlign: "center",
              lineHeight: 22,
            }}
          >
            You are not currently enrolled in any courses. Please go to the Dashboard and enroll in
            a course to view and start your assessments!
          </Text>
        </View>
      </ScrollView>
    );
  }

  if (!current) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: currentColors.background,
        }}
      >
        <ActivityIndicator size="large" color="#6366f1" />
      </View>
    );
  }

  return (
    <ScrollView
      ref={scrollViewRef}
      style={[styles.container, { backgroundColor: currentColors.background }]}
      contentContainerStyle={[styles.contentContainer, { flexGrow: 1 }]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#6366f1"]} />
      }
    >
      <Header />

      {/* 1. Filterable Assessments List */}
      <AssessmentList items={items} activeId={current.id} onPick={setActive} />

      {/* 2. Submission & Upload Panel */}
      <SubmissionPanel assessment={current} onUpdate={handleUpdate} />

      <View style={styles.spacer} />
    </ScrollView>
  );
}

// 2. Submission Panel Component
type Uploaded = { name: string; size: number };

function SubmissionPanel({
  assessment,
  onUpdate,
}: {
  assessment: Assessment;
  onUpdate: (patch: Partial<Assessment>) => void;
}) {
  const store = useDashboardStore();
  const appTheme = store.appTheme || "light";
  const currentColors = themeColors[appTheme as "light" | "dark"] || themeColors.light;
  const isDark = appTheme === "dark";

  const navigate = useNavigate();
  let nativeNavigation: any;
  try {
    nativeNavigation = useNavigation();
  } catch (e) {
    // Fail-safe
  }
  const [files, setFiles] = useState<Uploaded[]>([]);
  const [note, setNote] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [customFileText, setCustomFileText] = useState("");

  // Quiz specific states
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [quizScore, setQuizScore] = useState<number | null>(null);
  const [aiEvaluation, setAiEvaluation] = useState<{
    grade?: string;
    mastery_percentile?: number;
    theta_score?: number;
  } | null>(null);

  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [validationError, setValidationError] = useState("");

  const isAdvanced = assessment.difficulty === "Advanced" || assessment.type === "Project" || assessment.type === "Coding" || assessment.type === "Lab";
  const questions = Array.isArray(assessment.questions)
    ? assessment.questions
    : typeof assessment.questions === "string"
      ? (() => {
        try {
          const parsed = JSON.parse(assessment.questions);
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      })()
      : [];
  const skills = Array.isArray(assessment.skills) ? assessment.skills : [];

  // Reset inputs when changing active assessment
  useEffect(() => {
    const resp = assessment.responses;
    setFiles(Array.isArray(resp?.files) ? resp.files.filter(Boolean) : []);
    setNote(typeof resp?.note === "string" ? resp.note : "");
    setGithubUrl(typeof resp?.githubUrl === "string" ? resp.githubUrl : "");
    setCustomFileText("");
    setSelectedAnswers(
      resp?.selectedAnswers && typeof resp.selectedAnswers === "object"
        ? resp.selectedAnswers
        : resp && typeof resp === "object" && !Array.isArray(resp) && !resp.files
          ? resp
          : {},
    );
    setQuizScore(null);
    setAiEvaluation(null);
    setProgress(0);
    setUploading(false);
    setValidationError("");
  }, [assessment.id]);

  // Pick files using Device Document Picker
  const handlePickFiles = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        multiple: true,
        type: "*/*",
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const newFiles: Uploaded[] = result.assets.map((asset) => ({
          name: asset.name,
          size: asset.size || 1024,
        }));
        setFiles((prev) => [...prev, ...newFiles]);
        setValidationError("");
      }
    } catch (e) {
      console.warn("Document picker error:", e);
    }
  };

  // Add custom file name manually
  const handleAddCustomFile = () => {
    if (!customFileText.trim()) return;
    const name = customFileText.trim();
    if (files.some((f) => f.name === name)) {
      notifyInfo("Duplicate File", "This file is already attached.");
      return;
    }
    const size = 1024;
    setFiles((prev) => [...prev, { name, size }]);
    setCustomFileText("");
    setValidationError("");
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSelectQuizAnswer = (qIdx: number, oIdx: number) => {
    const updated = {
      ...(selectedAnswers || {}),
      [qIdx]: oIdx,
    };
    setSelectedAnswers(updated);
    setValidationError("");
    onUpdate({ responses: { selectedAnswers: updated } });
  };

  const submitProject = () => {
    if (!githubUrl.trim() && files.length === 0 && !note.trim()) {
      setValidationError("Please enter a GitHub repository URL, attach project files, or write submission notes.");
      return;
    }
    if (githubUrl.trim() && !githubUrl.toLowerCase().includes("github.com")) {
      setValidationError("Please enter a valid GitHub repository URL (e.g. https://github.com/username/project).");
      return;
    }

    setUploading(true);
    setProgress(0);
    const interval = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          clearInterval(interval);
          setUploading(false);
          onUpdate({
            status: "submitted",
            progress: 100,
            responses: {
              githubUrl,
              files,
              note,
            },
          });
          return 100;
        }
        return p + 10;
      });
    }, 150);
  };

  const submitQuiz = async () => {
    const safeAnswers = selectedAnswers || {};
    // Validate that all questions are answered
    if (Object.keys(safeAnswers).length < questions.length) {
      setValidationError(`Please answer all ${questions.length} quiz questions before submitting.`);
      return;
    }

    // Compute score
    let scoreCount = 0;
    const formattedResponses = questions.map((q, idx) => {
      const isCorrect = safeAnswers[idx] === q.correctAnswer;
      if (isCorrect) scoreCount++;
      return {
        question_id: `q-${idx + 1}`,
        is_correct: isCorrect,
      };
    });

    setUploading(true);
    setProgress(0);

    // Call ML Adaptive Ability Evaluation & Telemetry Ingestion
    try {
      const { data: session } = await supabase.auth.getSession();
      const token = session?.session?.access_token || "";
      const evalRes = await adaptiveApi.evaluateAbility(
        token,
        assessment.subject || "Frontend",
        formattedResponses
      );
      if (evalRes?.data) {
        setAiEvaluation(evalRes.data as any);
      }
    } catch (err) {
      console.warn("AI Ability evaluation:", err);
    }

    const interval = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          clearInterval(interval);
          setUploading(false);
          setQuizScore(scoreCount);
          onUpdate({ status: "submitted", progress: 100 });
          return 100;
        }
        return p + 20;
      });
    }, 150);
  };

  const isLateAssessment = isLate(assessment);
  const statusBg = isLateAssessment ? "bgRed" : tintByStatus[assessment.status] || "bgMuted";
  const statusText = isLateAssessment ? "textRed" : tintTextByStatus[assessment.status] || "textGray";
  const statusLabel = isLateAssessment
    ? "LATE"
    : assessment.status === "in-progress"
      ? "in progress"
      : assessment.status || "open";

  // SUBMITTED STATE VIEW
  if (assessment.status === "submitted") {
    return (
      <View
        style={[
          styles.panelCard,
          { backgroundColor: currentColors.card, borderColor: currentColors.border },
        ]}
      >
        <View style={styles.successCard}>
          <View style={styles.successIconBox}>
            <BootstrapIcon name="check-circle" size={24} color="#0d9488" />
          </View>
          <Text style={[styles.successTitle, { color: currentColors.text }]}>
            Assessment Submitted!
          </Text>

          {/* AI IRT Ability & Mastery Badge */}
          {aiEvaluation && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: isDark ? "#1e1b4b" : "#e0e7ff",
                paddingVertical: 6,
                paddingHorizontal: 12,
                borderRadius: 20,
                marginBottom: 12,
                gap: 6,
              }}
            >
              <MaterialCommunityIcons name="robot" size={16} color="#6366f1" />
              <Text style={{ fontSize: 13, fontWeight: "700", color: "#6366f1" }}>
                AI Diagnostic Mastery: {aiEvaluation.mastery_percentile}% ({aiEvaluation.grade})
              </Text>
            </View>
          )}

          {isAdvanced ? (
            <Text style={[styles.successDesc, { color: currentColors.subtext }]}>
              Your project "{assessment.title || "Source Code Submission"}" has been submitted for
              AI feedback. Detailed rubric mapping is ready in the Gradebook.
            </Text>
          ) : (
            <Text style={[styles.successDesc, { color: currentColors.subtext }]}>
              Interactive quiz completed successfully! Earned +800 XP and streak bonus. The self-improving AI model has updated your mastery curve.
            </Text>
          )}

          <TouchableOpacity
            onPress={() => {
              if (Platform.OS === "web") {
                navigate({ to: "/evaluation" });
              } else if (nativeNavigation) {
                nativeNavigation.navigate("Evaluation");
              }
            }}
            style={styles.successButton}
          >
            <MaterialCommunityIcons name="creation" size={16} color="#ffffff" />
            <Text style={styles.successButtonText}>View AI Gradebook</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.panelCard,
        { backgroundColor: currentColors.card, borderColor: currentColors.border },
      ]}
    >
      <View style={styles.panelHeader}>
        <View style={styles.panelHeaderLeft}>
          <Text style={[styles.panelCategory, { color: currentColors.subtext }]}>
            {assessment.type} · {assessment.subject}
          </Text>
          <Text style={[styles.panelTitle, { color: currentColors.text }]}>{assessment.title}</Text>
        </View>
        <View style={[styles.statusBadge, styles[statusBg as keyof typeof styles]]}>
          <Text style={[styles.statusBadgeText, styles[statusText as keyof typeof styles]]}>
            {statusLabel}
          </Text>
        </View>
      </View>

      <View style={styles.badgeRow}>
        {skills.map((s) => (
          <View key={s} style={[styles.statusBadge, styles.bgMint]}>
            <Text style={[styles.statusBadgeText, styles.textMint]}>{s}</Text>
          </View>
        ))}
        <View style={[styles.statusBadge, styles.bgMuted]}>
          <Text style={[styles.statusBadgeText, styles.textGray]}>{assessment.difficulty}</Text>
        </View>
      </View>

      <View
        style={[
          styles.deadlineBox,
          { backgroundColor: isDark ? currentColors.divider : "#f8fafc" },
          isLateAssessment && {
            backgroundColor: isDark ? "rgba(239, 68, 68, 0.08)" : "#fef2f2",
            borderColor: "#fee2e2",
            borderWidth: 1,
          },
        ]}
      >
        <BootstrapIcon name="clock" size={14} color={isLateAssessment ? "#ef4444" : "#6366f1"} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.deadlineLabel, { color: currentColors.subtext }]}>Deadline</Text>
          <Text
            style={[
              styles.deadlineValue,
              { color: currentColors.text },
              isLateAssessment && { color: "#ef4444", fontWeight: "bold" },
            ]}
          >
            {assessment.deadline}
          </Text>
          {isLateAssessment && (
            <Text style={{ color: "#ef4444", fontSize: 11, fontWeight: "bold", marginTop: 2 }}>
              Late Penalty: -{getXpLost(assessment)} XP
            </Text>
          )}
        </View>
      </View>

      {/* RENDER INTERACTIVE QUIZ FOR BEGINNER / INTERMEDIATE */}
      {!isAdvanced && (
        <View style={{ marginBottom: 12 }}>
          <Text style={[styles.quizTitle, { color: currentColors.text }]}>
            Interactive Knowledge Check
          </Text>
          {questions.map((q, qIdx) => (
            <View
              key={qIdx}
              style={[
                styles.quizCard,
                {
                  backgroundColor: isDark ? currentColors.divider : "#ffffff",
                  borderColor: currentColors.border,
                },
              ]}
            >
              <Text style={[styles.quizQuestionText, { color: currentColors.text }]}>
                {qIdx + 1}. {q.question}
              </Text>
              {(Array.isArray(q?.options) ? q.options : []).map((opt: string, oIdx: number) => {
                const isSel = (selectedAnswers || {})[qIdx] === oIdx;
                return (
                  <TouchableOpacity
                    key={oIdx}
                    onPress={() => handleSelectQuizAnswer(qIdx, oIdx)}
                    style={[
                      styles.optionButton,
                      { backgroundColor: currentColors.card, borderColor: currentColors.border },
                      isSel && styles.selectedOptionButton,
                      isSel && isDark && { backgroundColor: "rgba(99, 102, 241, 0.1)" },
                    ]}
                  >
                    <View
                      style={[
                        styles.optionCircle,
                        { borderColor: currentColors.border },
                        isSel && styles.selectedOptionCircle,
                      ]}
                    >
                      {isSel && <View style={styles.selectedOptionInnerCircle} />}
                    </View>
                    <Text
                      style={[
                        styles.optionText,
                        { color: currentColors.subtext },
                        isSel && styles.selectedOptionText,
                        isSel && { color: currentColors.text },
                      ]}
                    >
                      {opt}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>
      )}

      {/* RENDER PROJECT / CODE SUBMISSION */}
      {isAdvanced && (
        <View style={{ marginBottom: 12 }}>
          {/* GitHub Repository URL */}
          <Text style={[styles.inputLabel, { color: currentColors.text }]}>
            GitHub Repository URL
          </Text>
          <TextInput
            style={[
              styles.notesInput,
              {
                height: 44,
                marginBottom: 16,
                paddingVertical: 10,
                backgroundColor: currentColors.inputBg,
                borderColor: currentColors.border,
                color: currentColors.text,
              },
            ]}
            value={githubUrl}
            onChangeText={(text) => {
              setGithubUrl(text);
              setValidationError("");
            }}
            placeholder="https://github.com/username/project"
            placeholderTextColor="#94a3b8"
          />

          {/* Attached Files Section */}
          <Text style={[styles.fileTogglesTitle, { color: currentColors.text }]}>
            Attached Project Files
          </Text>

          <View
            style={[
              styles.fileTogglesContainer,
              {
                backgroundColor: isDark ? currentColors.divider : "#f8fafc",
                borderColor: currentColors.border,
                marginBottom: 16,
              },
            ]}
          >
            {/* Action Buttons: Pick Files from Device */}
            <View style={{ flexDirection: "row", gap: 10, marginBottom: 12 }}>
              <TouchableOpacity
                onPress={handlePickFiles}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: "#6366f1",
                  paddingVertical: 10,
                  paddingHorizontal: 16,
                  borderRadius: 10,
                  gap: 8,
                }}
              >
                <BootstrapIcon name="folder-plus" size={16} color="#ffffff" />
                <Text style={{ color: "#ffffff", fontWeight: "600", fontSize: 13 }}>
                  Browse & Attach Files
                </Text>
              </TouchableOpacity>
            </View>

            {/* Custom File Adder Row */}
            <View style={styles.fileAddRow}>
              <TextInput
                value={customFileText}
                onChangeText={setCustomFileText}
                placeholder="Or type filename to attach (e.g. App.tsx, server.js)"
                placeholderTextColor="#94a3b8"
                style={[
                  styles.fileAddInput,
                  {
                    backgroundColor: currentColors.inputBg,
                    borderColor: currentColors.border,
                    color: currentColors.text,
                  },
                ]}
              />
              <TouchableOpacity onPress={handleAddCustomFile} style={styles.fileAddBtn}>
                <Text style={styles.fileAddBtnText}>Add</Text>
              </TouchableOpacity>
            </View>

            {/* Attached files list */}
            {files.length > 0 ? (
              <View style={[styles.filesList, { marginTop: 12 }]}>
                {files.map((f, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.fileItem,
                      { backgroundColor: isDark ? currentColors.card : "#ffffff" },
                    ]}
                  >
                    <BootstrapIcon name="file-earmark-code" size={16} color="#6366f1" />
                    <View style={styles.fileDetails}>
                      <Text
                        style={[styles.fileName, { color: currentColors.text }]}
                        numberOfLines={1}
                      >
                        {f.name}
                      </Text>
                      <Text style={[styles.fileSize, { color: currentColors.subtext }]}>
                        {((f?.size || 0) / 1024).toFixed(1)} KB
                      </Text>
                    </View>
                    <TouchableOpacity onPress={() => removeFile(idx)}>
                      <BootstrapIcon name="x-lg" size={14} color="#ef4444" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ) : (
              <View style={{ paddingVertical: 12, alignItems: "center" }}>
                <Text style={{ color: currentColors.subtext, fontSize: 13 }}>
                  No files attached yet. You can attach source files or paste your GitHub link above.
                </Text>
              </View>
            )}
          </View>

          {/* Note for Evaluator */}
          <Text style={[styles.inputLabel, { color: currentColors.text }]}>
            Additional Notes (optional)
          </Text>
          <TextInput
            style={[
              styles.notesInput,
              {
                backgroundColor: currentColors.inputBg,
                borderColor: currentColors.border,
                color: currentColors.text,
              },
            ]}
            multiline
            numberOfLines={3}
            value={note}
            onChangeText={setNote}
            placeholder="Write any comments, instructions or deployment URLs for the evaluator…"
            placeholderTextColor="#94a3b8"
          />
        </View>
      )}

      {/* Validation Error Message */}
      {validationError !== "" && <Text style={styles.errorText}>{validationError}</Text>}

      {/* Uploading progress bar */}
      {(uploading || progress === 100) && (
        <View style={styles.progressContainer}>
          <View style={styles.progressHeader}>
            <Text style={[styles.progressTitle, { color: currentColors.text }]}>
              {progress === 100
                ? "Submitted"
                : isAdvanced
                  ? "Uploading files..."
                  : "Evaluating answers..."}
            </Text>
            <Text style={[styles.progressPercent, { color: currentColors.subtext }]}>
              {progress}%
            </Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressBar, { width: `${progress}%` }]} />
          </View>
        </View>
      )}

      {/* Submit Button */}
      <TouchableOpacity
        onPress={isAdvanced ? submitProject : submitQuiz}
        disabled={uploading}
        style={[styles.submitButton, uploading && styles.disabledBtn]}
      >
        <MaterialCommunityIcons name="creation" size={16} color="#ffffff" />
        <Text style={styles.submitBtnText}>
          {isAdvanced ? "Submit project for AI evaluation" : "Submit answers for scoring"}
        </Text>
      </TouchableOpacity>
      <Text style={[styles.evaluationTime, { color: currentColors.subtext }]}>
        AI feedback within 60s · Transparent rubric scoring
      </Text>
    </View>
  );
}

function AssessmentList({
  items,
  activeId,
  onPick,
}: {
  items: Assessment[];
  activeId: string;
  onPick: (a: Assessment) => void;
}) {
  const store = useDashboardStore();
  const appTheme = store.appTheme || "light";
  const currentColors = themeColors[appTheme as "light" | "dark"] || themeColors.light;
  const isDark = appTheme === "dark";

  const [filter, setFilter] = useState<"all" | Status | "late">("all");
  const filtered =
    filter === "all"
      ? items
      : filter === "late"
        ? items.filter((i) => i.status !== "submitted" && isLate(i))
        : filter === "open"
          ? items.filter((i) => i.status !== "submitted")
          : items.filter((i) => i.status === filter);
  const tabs: Array<{ k: "all" | Status | "late"; label: string }> = [
    { k: "all", label: "All" },
    { k: "open", label: "Open" },
    { k: "late", label: "Late" },
    { k: "submitted", label: "Submitted" },
  ];

  return (
    <View
      style={[
        styles.listCard,
        { backgroundColor: currentColors.card, borderColor: currentColors.border },
      ]}
    >
      <View style={styles.listHeader}>
        <Text style={[styles.listTitle, { color: currentColors.text }]}>All Assessments</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[
            styles.filterTabs,
            { backgroundColor: isDark ? currentColors.divider : "#f1f5f9" },
          ]}
        >
          {tabs.map((t) => {
            const isActive = filter === t.k;
            return (
              <TouchableOpacity
                key={t.k}
                onPress={() => setFilter(t.k)}
                style={[
                  styles.tabButton,
                  isActive && [styles.activeTabButton, { backgroundColor: currentColors.card }],
                ]}
              >
                <Text
                  style={[
                    styles.tabText,
                    { color: currentColors.subtext },
                    isActive && [styles.activeTabText, { color: currentColors.text }],
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.itemsWrapper}>
        {filtered.map((a) => {
          const icon = typeIcon[a.type] || "file";
          const isActive = a.id === activeId;
          const isLateAssessment = isLate(a);
          const statusBg = isLateAssessment ? "bgRed" : tintByStatus[a.status] || "bgMuted";
          const statusText = isLateAssessment ? "textRed" : tintTextByStatus[a.status] || "textGray";
          const statusLabel = isLateAssessment
            ? "LATE"
            : a.status === "in-progress"
              ? "in progress"
              : a.status || "open";
          return (
            <TouchableOpacity
              key={a.id}
              onPress={() => onPick(a)}
              style={[
                styles.listItem,
                isActive
                  ? [
                    styles.activeListItem,
                    {
                      backgroundColor: isDark
                        ? currentColors.divider
                        : "rgba(99, 102, 241, 0.03)",
                      borderColor: "#6366f1",
                    },
                  ]
                  : [
                    styles.inactiveListItem,
                    { backgroundColor: currentColors.card, borderColor: currentColors.border },
                  ],
                isLateAssessment && {
                  backgroundColor: isDark ? "rgba(239, 68, 68, 0.08)" : "#fff5f5",
                },
                isLateAssessment && isActive && { borderColor: "#ef4444" },
                isLateAssessment && !isActive && { borderColor: isDark ? "#b91c1c" : "#fca5a5" },
              ]}
            >
              <View style={styles.listItemIconBox}>
                <BootstrapIcon name={icon} size={16} color="#6366f1" />
              </View>
              <View style={styles.listItemDetails}>
                <View style={styles.listItemRow}>
                  <Text
                    style={[styles.listItemTitle, { color: currentColors.text }]}
                    numberOfLines={1}
                  >
                    {a.title}
                  </Text>
                  <View style={[styles.statusBadge, styles[statusBg as keyof typeof styles]]}>
                    <Text
                      style={[styles.statusBadgeText, styles[statusText as keyof typeof styles]]}
                    >
                      {statusLabel}
                    </Text>
                  </View>
                </View>
                <View style={styles.listItemSubRow}>
                  <Text
                    style={[
                      styles.listItemMetaText,
                      { color: currentColors.subtext, flexShrink: 1 },
                    ]}
                    numberOfLines={1}
                  >
                    {a.subject}
                  </Text>
                  <View style={[styles.dot, { backgroundColor: currentColors.border }]} />
                  <Text style={[styles.listItemMetaText, { color: currentColors.subtext }]}>
                    {a.difficulty}
                  </Text>
                  <View style={[styles.dot, { backgroundColor: currentColors.border }]} />
                  <BootstrapIcon
                    name="clock"
                    size={10}
                    color={isLateAssessment ? "#ef4444" : "#94a3b8"}
                  />
                  <Text
                    style={[
                      styles.listItemMetaText,
                      { color: currentColors.subtext },
                      isLateAssessment && { color: "#ef4444", fontWeight: "bold" },
                    ]}
                    numberOfLines={1}
                  >
                    {a.deadline}
                  </Text>
                </View>

                {isLateAssessment && (
                  <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4 }}>
                    <BootstrapIcon
                      name="exclamation-triangle"
                      size={12}
                      color="#ef4444"
                      style={{ marginRight: 4 }}
                    />
                    <Text style={{ color: "#ef4444", fontSize: 11, fontWeight: "bold" }}>
                      Overdue Penalty: -{getXpLost(a)} XP
                    </Text>
                  </View>
                )}

                {/* Mobile progress display */}
                <View style={styles.listItemProgressRow}>
                  <Text style={[styles.listItemProgressText, { color: currentColors.subtext }]}>
                    {a.progress}% complete
                  </Text>
                  <View
                    style={[
                      styles.listItemProgressTrack,
                      { backgroundColor: currentColors.divider },
                    ]}
                  >
                    <View style={[styles.listItemProgressBar, { width: `${a.progress}%` }]} />
                  </View>
                </View>
              </View>
              <BootstrapIcon
                name="chevron-right"
                size={16}
                color="#94a3b8"
                style={styles.chevron}
              />
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const screenWidth = Dimensions.get("window").width;
const upcomingCardWidth = screenWidth * 0.58;

const styles: any = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  contentContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  section: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
  },
  sectionSubtitle: {
    fontSize: 11,
    color: "#64748b",
  },
  horizontalScroll: {
    gap: 12,
  },
  upcomingCard: {
    width: upcomingCardWidth,
    backgroundColor: "#ffffff",
    borderRadius: 20,
    borderWidth: 1,
    padding: 12,
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  activeBorder: {
    borderColor: "#6366f1",
    backgroundColor: "rgba(99, 102, 241, 0.03)",
  },
  inactiveBorder: {
    borderColor: "#e2e8f0",
  },
  upcomingTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  upcomingIconContainer: {
    height: 28,
    width: 28,
    borderRadius: 8,
    backgroundColor: "rgba(99, 102, 241, 0.08)",
    justifyContent: "center",
    alignItems: "center",
  },
  upcomingTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0f172a",
    lineHeight: 16,
    height: 32,
    marginBottom: 8,
  },
  upcomingDeadline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  upcomingDeadlineText: {
    fontSize: 10,
    color: "#64748b",
    flex: 1,
  },
  statusBadge: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  statusBadgeText: {
    fontSize: 9,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.2,
  },
  bgPrimary: {
    backgroundColor: "rgba(99, 102, 241, 0.08)",
  },
  textPrimary: {
    color: "#6366f1",
  },
  bgMint: {
    backgroundColor: "rgba(13, 148, 136, 0.1)",
  },
  textMint: {
    color: "#0d9488",
  },
  bgMuted: {
    backgroundColor: "#f1f5f9",
  },
  textGray: {
    color: "#64748b",
  },
  bgRed: {
    backgroundColor: "rgba(239, 68, 68, 0.1)",
  },
  textRed: {
    color: "#ef4444",
  },
  panelCard: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 16,
    marginBottom: 20,
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  panelHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  panelHeaderLeft: {
    flex: 1,
    paddingRight: 8,
  },
  panelCategory: {
    fontSize: 10,
    fontWeight: "700",
    color: "#64748b",
    textTransform: "uppercase",
  },
  panelTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    marginBottom: 14,
  },
  deadlineBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8fafc",
    padding: 10,
    borderRadius: 16,
    gap: 10,
    marginBottom: 14,
  },
  deadlineLabel: {
    fontSize: 9,
    fontWeight: "700",
    color: "#64748b",
    textTransform: "uppercase",
  },
  deadlineValue: {
    fontSize: 11,
    fontWeight: "700",
    color: "#0f172a",
  },
  uploadArea: {
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "#cbd5e1",
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
    backgroundColor: "#f8fafc",
    marginBottom: 12,
  },
  uploadIconContainer: {
    height: 40,
    width: 40,
    borderRadius: 12,
    backgroundColor: "rgba(99, 102, 241, 0.08)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  uploadTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0f172a",
  },
  uploadDesc: {
    fontSize: 10,
    color: "#64748b",
    marginTop: 2,
    textAlign: "center",
  },
  filesList: {
    gap: 8,
    marginBottom: 12,
  },
  fileItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f1f5f9",
    borderRadius: 12,
    padding: 10,
    gap: 10,
  },
  fileDetails: {
    flex: 1,
  },
  fileName: {
    fontSize: 11,
    fontWeight: "700",
    color: "#0f172a",
  },
  fileSize: {
    fontSize: 9,
    color: "#64748b",
    marginTop: 1,
  },
  notesInput: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 12,
    color: "#0f172a",
    textAlignVertical: "top",
    marginBottom: 14,
    height: 72,
  },
  progressContainer: {
    marginBottom: 14,
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  progressTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: "#0f172a",
  },
  progressPercent: {
    fontSize: 11,
    color: "#64748b",
  },
  progressTrack: {
    height: 6,
    backgroundColor: "#f1f5f9",
    borderRadius: 3,
    overflow: "hidden",
  },
  progressBar: {
    height: "100%",
    backgroundColor: "#0d9488", // Mint progress bar
  },
  submitButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#6366f1",
    borderRadius: 18,
    paddingVertical: 12,
    gap: 6,
    shadowColor: "#6366f1",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  disabledBtn: {
    opacity: 0.5,
  },
  submitBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
  evaluationTime: {
    fontSize: 9,
    color: "#64748b",
    textAlign: "center",
    marginTop: 8,
  },
  listCard: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 16,
    marginBottom: 20,
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  listHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
  },
  listTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
  },
  filterTabs: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    borderRadius: 16,
    padding: 3,
  },
  tabButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  activeTabButton: {
    backgroundColor: "#ffffff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  tabText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#64748b",
  },
  activeTabText: {
    color: "#0f172a",
  },
  itemsWrapper: {
    gap: 10,
  },
  listItem: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 18,
    padding: 10,
    borderWidth: 1,
  },
  activeListItem: {
    borderColor: "#6366f1",
    backgroundColor: "rgba(99, 102, 241, 0.03)",
  },
  inactiveListItem: {
    borderColor: "transparent",
  },
  listItemIconBox: {
    height: 38,
    width: 38,
    borderRadius: 12,
    backgroundColor: "rgba(99, 102, 241, 0.08)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  listItemDetails: {
    flex: 1,
    minWidth: 0,
  },
  listItemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  listItemTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0f172a",
    flex: 1,
  },
  listItemSubRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  listItemMetaText: {
    fontSize: 10,
    color: "#64748b",
  },
  dot: {
    height: 3,
    width: 3,
    borderRadius: 1.5,
    backgroundColor: "#94a3b8",
  },
  listItemProgressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 6,
  },
  listItemProgressText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#64748b",
  },
  listItemProgressTrack: {
    flex: 1,
    height: 4,
    backgroundColor: "#f1f5f9",
    borderRadius: 2,
    overflow: "hidden",
  },
  listItemProgressBar: {
    height: "100%",
    backgroundColor: "#6366f1",
  },
  chevron: {
    marginLeft: 6,
  },
  quizTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0f172a",
    marginBottom: 8,
    marginTop: 12,
  },
  quizCard: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  },
  quizQuestionText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1e293b",
    marginBottom: 10,
  },
  optionButton: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 8,
    backgroundColor: "#ffffff",
  },
  selectedOptionButton: {
    borderColor: "#6366f1",
    backgroundColor: "rgba(99, 102, 241, 0.04)",
  },
  optionCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#94a3b8",
    marginRight: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  selectedOptionCircle: {
    borderColor: "#6366f1",
  },
  selectedOptionInnerCircle: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#6366f1",
  },
  optionText: {
    fontSize: 11,
    color: "#475569",
    fontWeight: "500",
  },
  selectedOptionText: {
    color: "#0f172a",
    fontWeight: "600",
  },
  templateSectionTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: "#64748b",
    textTransform: "uppercase",
    marginBottom: 8,
    marginTop: 10,
  },
  templateList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  templateCard: {
    flex: 1,
    minWidth: 100,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    padding: 10,
  },
  selectedTemplateCard: {
    borderColor: "#6366f1",
    backgroundColor: "rgba(99, 102, 241, 0.03)",
  },
  templateTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: "#0f172a",
  },
  templateDesc: {
    fontSize: 9,
    color: "#64748b",
    marginTop: 2,
  },
  fileTogglesTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: "#64748b",
    textTransform: "uppercase",
    marginBottom: 6,
  },
  fileTogglesContainer: {
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 16,
    backgroundColor: "#f8fafc",
    padding: 10,
    marginBottom: 12,
  },
  fileToggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  fileToggleLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  fileToggleText: {
    fontSize: 11,
    color: "#334155",
  },
  fileAddRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  fileAddInput: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 11,
    color: "#0f172a",
  },
  fileAddBtn: {
    backgroundColor: "#6366f1",
    borderRadius: 10,
    paddingHorizontal: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  fileAddBtnText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
  },
  successCard: {
    alignItems: "center",
    paddingVertical: 10,
  },
  successIconBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(13, 148, 136, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  successTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 4,
  },
  successDesc: {
    fontSize: 11,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 16,
    marginBottom: 16,
    paddingHorizontal: 12,
  },
  successButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0d9488",
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 16,
    gap: 6,
  },
  successButtonText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#64748b",
    textTransform: "uppercase",
    marginBottom: 6,
    marginTop: 6,
  },
  errorText: {
    color: "#ef4444",
    fontSize: 10,
    fontWeight: "600",
    marginBottom: 10,
  },
  spacer: {
    height: 40,
  },
});
