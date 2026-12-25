import React, { useEffect, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { Header } from "../components/skillora/Header";
import { StatCards, StatCardsSkeleton } from "../components/skillora/StatCards";
import { ContinueLearning } from "../components/skillora/ContinueLearning";
import { CareerPanel } from "../components/skillora/CareerPanel";
import { SideRail } from "../components/skillora/SideRail";
import { ResourceHub } from "../components/skillora/ResourceHub";
import { SurveyModal } from "../components/skillora/SurveyModal";
import { useDashboardStore, themeColors, normalizeThemeId } from "../lib/store";

export default function DashboardScreen() {
  const store = useDashboardStore();
  const [refreshing, setRefreshing] = useState(false);

  const focusDomain = store.surveyAnswers?.focusDomain;
  const proficiency = store.surveyAnswers?.proficiency;
  const themeId = normalizeThemeId(store.appTheme);
  const currentColors = themeColors[themeId] || themeColors.aurora;

  useEffect(() => {
    if (store.token) {
      store.fetchRecommendations();
    }
    const onFocus = () => {
      if (store.token) store.fetchRecommendations();
    };
    if (typeof window !== "undefined") {
      window.addEventListener("focus", onFocus);
    }
    const interval = setInterval(() => {
      if (store.token) {
        store.fetchRecommendations();
      }
    }, 45000);
    return () => {
      clearInterval(interval);
      if (typeof window !== "undefined") {
        window.removeEventListener("focus", onFocus);
      }
    };
  }, [store.token, focusDomain, proficiency]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await store.fetchRecommendations();
    } catch (e) {
      console.warn("Dashboard refresh failed:", e);
    } finally {
      setRefreshing(false);
    }
  };

  const hasRecommendations =
    store.recommendations &&
    store.recommendations.courses &&
    store.recommendations.courses.length > 0;

  return (
    <View style={[styles.outerContainer, { backgroundColor: currentColors.background }]}>
      {!hasRecommendations && store.isLoadingRecommendations ? (
        Platform.OS === "web" ? (
          <div className="p-4 md:p-6">
            <Header />
            <StatCardsSkeleton />
          </div>
        ) : (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={currentColors.primary} />
            <Text style={[styles.loadingText, { color: currentColors.subtext }]}>
              Personalizing your learning path...
            </Text>
          </View>
        )
      ) : (
        <ScrollView
          style={[styles.container, { backgroundColor: currentColors.background }]}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#6366f1"]} />
          }
        >
          <Header />
          <StatCards />
          <ContinueLearning />
          <CareerPanel />
          <SideRail />
          <ResourceHub />
          <View style={styles.spacer} />
        </ScrollView>
      )}

      {/* ========================================================================= */}
      {/* DUAL SURVEILLANCE OVERLAYS                                                */}
      {/* ========================================================================= */}
      {/* Modal 1: Onboarding Survey (First login) */}
      <SurveyModal visible={!store.isLoadingProfile && !store.surveyCompleted} isResurvey={false} />
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  spacer: {
    height: 100,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: "#64748b",
    fontWeight: "500",
  },
});
