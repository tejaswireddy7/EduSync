import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from "react-native";
import { BootstrapIcon } from "../components/ui/BootstrapIcon";
import { Header } from "../components/skillora/Header";
import { LinearGradient } from "expo-linear-gradient";
import { useDashboardStore, themeColors } from "../lib/store";
import { useQuery } from "@tanstack/react-query";
import { getRefreshInterval } from "../lib/query-client";
import { supabase } from "../lib/supabase";
import { fetchDBEvaluation, DBEvaluation } from "../lib/supabase-db";
import { EvaluationHubWeb } from "../components/evaluation/EvaluationHubWeb";

export default function EvaluationScreen() {
  const store = useDashboardStore();
  const focusDomain = store.surveyAnswers?.focusDomain || "Mobile";
  const userProficiency = store.surveyAnswers?.proficiency || "Beginner";
  const assessmentTitle = store.recommendations?.nextAssessment || `Introduction to ${focusDomain}`;
  const appTheme = store.appTheme || "light";
  const currentColors = themeColors[appTheme as "light" | "dark"] || themeColors.light;
  const isDark = appTheme === "dark";

  const [evaluation, setEvaluation] = useState<DBEvaluation | null>(() => {
    if (typeof window !== "undefined" && window.localStorage && store.user?.id) {
      const cached = window.localStorage.getItem(`evaluation_${store.user.id}`);
      if (cached) {
        try {
          return JSON.parse(cached);
        } catch (e) {}
      }
    }
    return null;
  });
  const [loading, setLoading] = useState(false);

  const [submittedId, setSubmittedId] = useState<string | null>(store.submittedAssessmentId);
  const [submittedTitle, setSubmittedTitle] = useState<string>(assessmentTitle);
  const [submissionNumber, setSubmissionNumber] = useState<number>(1);
  const [submittedAssessments, setSubmittedAssessments] = useState<any[]>([]);

  const checkSubmissions = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { fetchDBAssessments } = await import("../lib/supabase-db");
        const dbAssessments = await fetchDBAssessments(user.id, focusDomain, userProficiency);

        const submitted = dbAssessments.filter((a) => a.status === "submitted");
        setSubmittedAssessments(submitted);

        const sorted = [...submitted].sort((a, b) => a.id.localeCompare(b.id));

        if (store.submittedAssessmentId) {
          setSubmittedId(store.submittedAssessmentId);
          const currentAsset = dbAssessments.find((a) => a.id === store.submittedAssessmentId);
          if (currentAsset) {
            setSubmittedTitle(currentAsset.title);
          }
          const idx = sorted.findIndex((a) => a.id === store.submittedAssessmentId);
          setSubmissionNumber(idx !== -1 ? idx + 1 : 1);
        } else {
          const firstSubmitted = submitted[0];
          if (firstSubmitted) {
            setSubmittedId(firstSubmitted.id);
            setSubmittedTitle(firstSubmitted.title);
            setSubmissionNumber(1);
          }
        }
      }
    } catch (err) {
      console.warn("Failed to check submissions from Supabase:", err);
    }
  };

  useQuery({
    queryKey: ["evaluation-submissions-poll", store.submittedAssessmentId, focusDomain, userProficiency],
    enabled: (Platform.OS as string) !== "web",
    queryFn: async () => {
      await checkSubmissions();
      return true;
    },
    staleTime: 60_000,
    refetchInterval: () => getRefreshInterval(2 * 60_000),
  });

  const loadEvaluation = async (showLoadingIndicator = false) => {
    if (!submittedId) return;
    if (showLoadingIndicator && !evaluation) setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const dbEval = await fetchDBEvaluation(
          user.id,
          submittedId!,
          submittedTitle,
          focusDomain,
          userProficiency,
        );
        if (dbEval) {
          setEvaluation(dbEval);
          if (typeof window !== "undefined" && window.localStorage) {
            window.localStorage.setItem(`evaluation_${user.id}`, JSON.stringify(dbEval));
          }
        }
      }
    } catch (err) {
      console.warn("Failed to load evaluation from Supabase:", err);
    } finally {
      setLoading(false);
    }
  };

  useQuery({
    queryKey: ["evaluation-detail-poll", submittedId, focusDomain, userProficiency, submittedTitle],
    enabled: (Platform.OS as string) !== "web" && Boolean(submittedId),
    queryFn: async () => {
      await loadEvaluation(!evaluation);
      return true;
    },
    staleTime: 60_000,
    refetchInterval: () => getRefreshInterval(2 * 60_000),
  });

  if ((Platform.OS as string) === "web") {
    return (
      <EvaluationHubWeb
        focusDomain={focusDomain}
        proficiency={userProficiency}
      />
    );
  }

  if (!submittedId) {
    return (
      <ScrollView
        style={[styles.container, { backgroundColor: currentColors.background }]}
        contentContainerStyle={[styles.contentContainer, { flexGrow: 1 }]}
        showsVerticalScrollIndicator={false}
      >
        <Header hideSurvey={true} />
        <View
          style={[
            styles.emptyStateCard,
            { backgroundColor: currentColors.card, borderColor: currentColors.border },
          ]}
        >
          <LinearGradient
            colors={
              isDark
                ? ["rgba(129, 140, 248, 0.05)", "rgba(20, 184, 166, 0.05)"]
                : ["rgba(99, 102, 241, 0.05)", "rgba(13, 148, 136, 0.05)"]
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.emptyStateGradient}
          >
            <View
              style={[styles.emptyIconCircle, isDark && { backgroundColor: currentColors.divider }]}
            >
              <BootstrapIcon name="award" size={32} color="#6366f1" />
            </View>
            <Text style={[styles.emptyTitle, { color: currentColors.text }]}>
              AI Gradebook Ready
            </Text>
            <Text style={[styles.emptyDescription, { color: currentColors.subtext }]}>
              You haven't submitted any projects or coding challenges for evaluation yet! Once you
              upload your first task under the{" "}
              <Text style={{ fontWeight: "700", color: "#6366f1" }}>Assessments</Text> tab, your
              dynamically calculated scores, verified mentor feedback, transparent rubrics, and
              response metrics will display right here.
            </Text>
          </LinearGradient>
        </View>
      </ScrollView>
    );
  }

  if (loading || !evaluation) {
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

  const rubric = evaluation.rubric;
  const dynamicAnswers = evaluation.answers;
  const dynamicSubjects = evaluation.subjects;
  const total = rubric.reduce((s, r) => s + r.score, 0);
  const max = rubric.reduce((s, r) => s + r.max, 0);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: currentColors.background }]}
      contentContainerStyle={[styles.contentContainer, { flexGrow: 1 }]}
      showsVerticalScrollIndicator={false}
    >
      <Header hideSurvey={true} />

      {/* Selector Row */}
      {submittedAssessments.length > 1 && (
        <View
          style={[
            styles.selectorCard,
            { backgroundColor: currentColors.card, borderColor: currentColors.border },
          ]}
        >
          <Text style={[styles.selectorLabel, { color: currentColors.subtext }]}>
            Select Assessment Analytics:
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.selectorScroll}
          >
            {submittedAssessments.map((a, idx) => {
              const isSel = a.id === submittedId;
              return (
                <TouchableOpacity
                  key={a.id}
                  onPress={() => {
                    setSubmittedId(a.id);
                    setSubmittedTitle(a.title);
                    setSubmissionNumber(idx + 1);
                  }}
                  style={[
                    styles.selectorPill,
                    {
                      borderColor: currentColors.border,
                      backgroundColor: isDark ? currentColors.divider : "#f1f5f9",
                    },
                    isSel && styles.activeSelectorPill,
                  ]}
                >
                  <Text
                    style={[
                      styles.selectorPillText,
                      { color: currentColors.subtext },
                      isSel && styles.activeSelectorPillText,
                    ]}
                  >
                    {a.title}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Main Score Overview Card */}
      <View
        style={[
          styles.scoreCard,
          { backgroundColor: currentColors.card, borderColor: currentColors.border },
        ]}
      >
        <View style={styles.scoreHeader}>
          <View style={styles.scoreMeta}>
            <Text style={[styles.scoreMetaText, { color: currentColors.subtext }]}>
              Evaluated · Submission #{submissionNumber}
            </Text>
            <Text style={[styles.scoreTitle, { color: currentColors.text }]}>{submittedTitle}</Text>
            <Text style={[styles.scoreMentor, { color: currentColors.subtext }]}>
              Reviewed by AI · {evaluation.mentor}
            </Text>
          </View>
          <View style={styles.scoreContainer}>
            <View style={styles.scoreIconWrapper}>
              <BootstrapIcon name="award" size={18} color="#0d9488" />
            </View>
            <View style={styles.scoreTextWrapper}>
              <Text style={styles.scoreNumberText}>
                {total}
                <Text style={[styles.scoreMaxText, { color: currentColors.subtext }]}>/{max}</Text>
              </Text>
              <Text style={styles.scoreLabelText}>Score</Text>
            </View>
          </View>
        </View>

        {/* AI generated feedback banner */}
        <View style={styles.feedbackBanner}>
          <BootstrapIcon name="sparkles" size={16} color="#6366f1" style={styles.feedbackIcon} />
          <View style={styles.feedbackDetails}>
            <Text style={[styles.feedbackTitle, { color: currentColors.text }]}>
              AI-generated feedback
            </Text>
            <Text style={[styles.feedbackText, { color: currentColors.subtext }]}>
              {evaluation.ai_feedback}
            </Text>
          </View>
        </View>

        {/* Rubric list */}
        <Text style={[styles.rubricTitle, { color: currentColors.text }]}>
          Transparent rubric breakdown
        </Text>
        <View style={styles.rubricList}>
          {rubric.map((r) => {
            const ratio = r.score / r.max;
            const barColors: [string, string] =
              ratio >= 0.8 ? ["#0d9488", "#2dd4bf"] : ["#6366f1", "#818cf8"];
            return (
              <View key={r.criterion} style={styles.rubricRow}>
                <View style={styles.rubricLabelRow}>
                  <Text style={[styles.rubricLabel, { color: currentColors.text }]}>
                    {r.criterion}
                  </Text>
                  <Text style={[styles.rubricScore, { color: currentColors.text }]}>
                    {r.score}/{r.max}
                  </Text>
                </View>
                <View style={[styles.rubricBarTrack, { backgroundColor: currentColors.divider }]}>
                  <LinearGradient
                    colors={barColors}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.rubricBar, { width: `${ratio * 100}%` }]}
                  />
                </View>
                <Text style={[styles.rubricNote, { color: currentColors.subtext }]}>{r.note}</Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* Answer Sheet Card */}
      <View
        style={[
          styles.rubricBreakdownCard,
          { backgroundColor: currentColors.card, borderColor: currentColors.border },
        ]}
      >
        <View style={styles.cardHeader}>
          <BootstrapIcon name="file-earmark-text" size={16} color="#6366f1" />
          <Text style={[styles.cardTitle, { color: currentColors.text }]}>
            Evaluated Answer Sheet
          </Text>
        </View>

        <View style={styles.answersList}>
          {dynamicAnswers.map((a, i) => {
            const isCorrect = a.verdict === "correct";
            const isPartial = a.verdict === "partial";
            const icon = isCorrect ? "check-circle" : isPartial ? "exclamation-circle" : "x-circle";
            const tintColor = isCorrect ? "#0d9488" : isPartial ? "#6366f1" : "#ef4444";
            const bgClass = isCorrect
              ? styles.bgMint
              : isPartial
                ? styles.bgPrimary
                : styles.bgDestructive;

            return (
              <View key={i} style={[styles.answerItem, { borderColor: currentColors.border }]}>
                <View style={styles.answerHeader}>
                  <View style={[styles.answerIconBox, bgClass]}>
                    <BootstrapIcon name={icon} size={14} color={tintColor} />
                  </View>
                  <Text style={[styles.answerQuestion, { color: currentColors.text }]}>{a.q}</Text>
                  <Text style={[styles.answerMarks, { color: currentColors.text }]}>{a.marks}</Text>
                </View>
                <Text style={[styles.answerText, { color: currentColors.subtext }]}>
                  {a.student}
                </Text>
                {"feedback" in a && a.feedback && (
                  <View
                    style={[
                      styles.answerFeedbackBox,
                      { backgroundColor: isDark ? currentColors.divider : "#f8fafc" },
                    ]}
                  >
                    <Text style={[styles.feedbackLabel, { color: currentColors.text }]}>
                      Feedback:{" "}
                    </Text>
                    <Text style={[styles.feedbackVal, { color: currentColors.subtext }]}>
                      {a.feedback}
                    </Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.spacer} />
    </ScrollView>
  );
}

const styles: any = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  contentContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  scoreCard: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 16,
    marginBottom: 16,
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  scoreHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  scoreMeta: {
    flex: 1,
    paddingRight: 8,
  },
  scoreMetaText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#64748b",
    textTransform: "uppercase",
  },
  scoreTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
    marginTop: 2,
  },
  scoreMentor: {
    fontSize: 11,
    color: "#64748b",
    marginTop: 2,
  },
  scoreContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(13, 148, 136, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(13, 148, 136, 0.15)",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  scoreIconWrapper: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(13, 148, 136, 0.12)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
  },
  scoreTextWrapper: {
    justifyContent: "center",
  },
  scoreNumberText: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0d9488",
    lineHeight: 18,
  },
  scoreMaxText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#64748b",
  },
  scoreLabelText: {
    fontSize: 8,
    fontWeight: "700",
    color: "#0d9488",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: 0,
  },
  feedbackBanner: {
    flexDirection: "row",
    backgroundColor: "rgba(99, 102, 241, 0.05)",
    borderWidth: 1,
    borderColor: "rgba(99, 102, 241, 0.12)",
    borderRadius: 16,
    padding: 12,
    marginBottom: 16,
  },
  feedbackIcon: {
    marginTop: 2,
    marginRight: 8,
  },
  feedbackDetails: {
    flex: 1,
  },
  feedbackTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0f172a",
  },
  feedbackText: {
    fontSize: 11,
    color: "#64748b",
    lineHeight: 15,
    marginTop: 4,
  },
  rubricTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0f172a",
    marginBottom: 12,
  },
  rubricList: {
    gap: 12,
  },
  rubricRow: {
    gap: 4,
  },
  rubricLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  rubricLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#0f172a",
  },
  rubricScore: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0f172a",
  },
  rubricBarTrack: {
    height: 6,
    backgroundColor: "#f1f5f9",
    borderRadius: 3,
    overflow: "hidden",
  },
  rubricBar: {
    height: "100%",
  },
  rubricNote: {
    fontSize: 10,
    color: "#64748b",
    marginTop: 2,
  },
  rubricBreakdownCard: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 16,
    marginBottom: 16,
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0f172a",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  answersList: {
    gap: 10,
  },
  answerItem: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 12,
  },
  answerHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  answerIconBox: {
    height: 28,
    width: 28,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  bgMint: {
    backgroundColor: "rgba(13, 148, 136, 0.1)",
  },
  bgPrimary: {
    backgroundColor: "rgba(99, 102, 241, 0.08)",
  },
  bgDestructive: {
    backgroundColor: "rgba(239, 68, 68, 0.08)",
  },
  answerQuestion: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0f172a",
    flex: 1,
  },
  answerMarks: {
    fontSize: 11,
    fontWeight: "700",
    color: "#0f172a",
  },
  answerText: {
    fontSize: 11,
    color: "#64748b",
    lineHeight: 15,
  },
  answerFeedbackBox: {
    flexDirection: "row",
    backgroundColor: "#f8fafc",
    padding: 8,
    borderRadius: 10,
    marginTop: 8,
    flexWrap: "wrap",
  },
  feedbackLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#0f172a",
  },
  feedbackVal: {
    fontSize: 10,
    color: "#64748b",
  },
  subjectsList: {
    gap: 12,
  },
  subjectRow: {
    gap: 4,
  },
  subjectMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  subjectName: {
    fontSize: 12,
    fontWeight: "600",
    color: "#0f172a",
  },
  subjectRight: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  trendText: {
    fontSize: 10,
    fontWeight: "700",
  },
  trendUp: {
    color: "#0d9488",
  },
  trendDown: {
    color: "#ef4444",
  },
  subjectScore: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0f172a",
  },
  subjectTrack: {
    height: 5,
    backgroundColor: "#f1f5f9",
    borderRadius: 2.5,
    overflow: "hidden",
  },
  subjectBar: {
    height: "100%",
  },
  heroPanel: {
    borderRadius: 24,
    padding: 20,
    alignItems: "center",
    marginBottom: 16,
  },
  heroIcon: {
    marginBottom: 8,
  },
  heroRankLabel: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  heroRankValue: {
    color: "#ffffff",
    fontSize: 26,
    fontWeight: "800",
    marginTop: 2,
  },
  heroRankDesc: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 12,
    textAlign: "center",
    marginTop: 4,
  },
  grievanceDesc: {
    fontSize: 11,
    color: "#64748b",
    marginBottom: 12,
  },
  successAlert: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(13, 148, 136, 0.1)",
    borderRadius: 16,
    padding: 12,
    gap: 8,
  },
  successAlertText: {
    fontSize: 12,
    color: "#0d9488",
    fontWeight: "600",
  },
  formContainer: {
    gap: 10,
  },
  formInput: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
    color: "#0f172a",
    textAlignVertical: "top",
    height: 72,
  },
  submitBtn: {
    width: "100%",
    backgroundColor: "#6366f1",
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: "center",
  },
  submitBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
  spacer: {
    height: 40,
  },
  emptyStateCard: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    overflow: "hidden",
    marginTop: 10,
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 12,
    elevation: 3,
  },
  emptyStateGradient: {
    padding: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "rgba(99, 102, 241, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 10,
  },
  emptyDescription: {
    fontSize: 12,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 18,
    maxWidth: 290,
  },
  selectorCard: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 16,
    marginBottom: 16,
  },
  selectorLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#64748b",
    marginBottom: 10,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  selectorScroll: {
    flexDirection: "row",
    gap: 8,
  },
  selectorPill: {
    backgroundColor: "#f1f5f9",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  activeSelectorPill: {
    backgroundColor: "rgba(99, 102, 241, 0.08)",
    borderColor: "#6366f1",
  },
  selectorPillText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748b",
  },
  activeSelectorPillText: {
    color: "#6366f1",
    fontWeight: "700",
  },
});
