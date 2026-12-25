import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Animated,
  Platform,
  StatusBar,
  SafeAreaView,
  useWindowDimensions,
} from "react-native";

import { getRecommendedInvestments } from "../services/investmentServices";
import PlanDetailModal from "../../components/PlanDetailModal";
import { useNavigation } from "@react-navigation/native";

const USE_NATIVE_DRIVER = Platform.OS !== "web";

// ── Design Tokens (Editorial Light) ───────────────────────────────
const C = {
  bg: "#F8F9FA",
  surface: "#FFFFFF",
  surfaceMuted: "#F1F5F9",
  border: "#E2E8F0",
  borderFocus: "#0F766E",
  primary: "#0F766E",
  primaryLight: "#F0FDFA",
  primaryBorder: "#99F6E4",
  text: "#0F172A",
  textSub: "#475569",
  textMuted: "#94A3B8",
  success: "#15803D",
  successBg: "#F0FDF4",
  successBorder: "#BBF7D0",
  warning: "#B45309",
  warningBg: "#FFFBEB",
  warningBorder: "#FDE68A",
  danger: "#DC2626",
  dangerBg: "#FEF2F2",
  dangerBorder: "#FECACA",
};

const RISK_LEVELS = ["Low", "Medium", "High"];

const getRiskStyle = (level) => {
  if (level === "Low") {
    return {
      color: C.success,
      bg: C.successBg,
      border: C.successBorder,
      label: "Low Risk",
    };
  }
  if (level === "Medium") {
    return {
      color: C.warning,
      bg: C.warningBg,
      border: C.warningBorder,
      label: "Medium Risk",
    };
  }
  return {
    color: C.danger,
    bg: C.dangerBg,
    border: C.dangerBorder,
    label: "High Risk",
  };
};

// ── Tactile Pressable Button ─────────────────────────────────────
function PressScaleButton({
  children,
  onPress,
  style,
  disabled = false,
  pressScale = 0.97,
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    if (disabled) return;
    Animated.spring(scale, {
      toValue: pressScale,
      useNativeDriver: USE_NATIVE_DRIVER,
      speed: 45,
      bounciness: 4,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: USE_NATIVE_DRIVER,
      speed: 35,
      bounciness: 6,
    }).start();
  };

  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled}
        activeOpacity={0.9}
        style={styles.pressableFill}
      >
        {children}
      </TouchableOpacity>
    </Animated.View>
  );
}

// ── Main InvestmentRecommendation ─────────────────────────────────
export default function InvestmentRecommendation() {
  const { width } = useWindowDimensions();
  const isCompact = width < 380;
  const isWide = width >= 768;

  const [riskProfile, setRiskProfile] = useState("Low");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const navigation = useNavigation();
  const [selectedPlan, setSelectedPlan] = useState(null);

  const listAnim = useRef(new Animated.Value(1)).current;

  const fetchRecommendations = useCallback(async (profile) => {
    try {
      setError("");
      const res = await getRecommendedInvestments(profile);
      setData(res.data);
    } catch (err) {
      setError(err.message || "Failed to load recommendations.");
      setData(null);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchRecommendations(riskProfile).finally(() => setLoading(false));
  }, [riskProfile, fetchRecommendations]);

  const handleSelectRisk = (level) => {
    if (level === riskProfile) return;
    Animated.timing(listAnim, {
      toValue: 0,
      duration: 120,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start(() => {
      setRiskProfile(level);
      listAnim.setValue(0);
      Animated.spring(listAnim, {
        toValue: 1,
        useNativeDriver: USE_NATIVE_DRIVER,
        speed: 26,
        bounciness: 4,
      }).start();
    });
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchRecommendations(riskProfile);
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={C.surface} />

      {/* Top Navigation & Risk Selector */}
      <View style={styles.topBar}>
        <View style={[styles.container, isWide && styles.containerWide]}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.headerTitle}>Investment Picks</Text>
              <Text style={styles.headerMeta}>
                Matched to your monthly surplus and risk comfort
              </Text>
            </View>

            <PressScaleButton
              onPress={() => navigation.navigate("AllInvestmentPlans")}
              pressScale={0.95}
            >
              <View style={styles.headerActionBtn}>
                <Text style={styles.headerActionText}>All Plans</Text>
              </View>
            </PressScaleButton>
          </View>

          <View style={styles.segmentRow}>
            {RISK_LEVELS.map((level) => {
              const active = riskProfile === level;
              return (
                <TouchableOpacity
                  key={level}
                  activeOpacity={0.75}
                  style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  onPress={() => handleSelectRisk(level)}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      active && styles.segmentTextActive,
                    ]}
                  >
                    {level} Risk
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.flex1}
        contentContainerStyle={[
          styles.scrollContent,
          isWide && styles.scrollContentWide,
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={C.primary}
          />
        }
      >
        <View style={[styles.container, isWide && styles.containerWide]}>
          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={C.primary} />
              <Text style={styles.stateText}>
                Finding plans for {riskProfile.toLowerCase()} risk...
              </Text>
            </View>
          ) : error ? (
            <View style={styles.card}>
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
              <PressScaleButton
                onPress={() => fetchRecommendations(riskProfile)}
              >
                <View style={styles.btnPrimary}>
                  <Text style={styles.btnPrimaryText}>Retry</Text>
                </View>
              </PressScaleButton>
            </View>
          ) : data ? (
            <Animated.View
              style={{
                opacity: listAnim,
                transform: [
                  {
                    translateY: listAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [10, 0],
                    }),
                  },
                ],
              }}
            >
              {/* Investable Capacity Summary */}
              <View style={[styles.card, isCompact && { padding: 16 }]}>
                <Text style={styles.cardEyebrow}>Investable Capacity</Text>
                <View
                  style={[
                    styles.metricsGrid,
                    isCompact && { flexDirection: "column" },
                  ]}
                >
                  <View style={styles.metricBox}>
                    <Text style={styles.metricLabel}>Monthly Investable</Text>
                    <Text style={styles.metricValuePrimary}>
                      ₹
                      {Number(data.monthlyInvestable || 0).toLocaleString(
                        "en-IN"
                      )}
                    </Text>
                  </View>

                  <View style={styles.metricBox}>
                    <Text style={styles.metricLabel}>Annual Investable</Text>
                    <Text style={styles.metricValue}>
                      ₹
                      {Number(data.annualInvestable || 0).toLocaleString(
                        "en-IN"
                      )}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Recommended Plans */}
              <Text style={styles.sectionHeader}>Recommended for You</Text>
              {data.recommended?.length ? (
                data.recommended.map((plan) => (
                  <PlanCard
                    key={plan._id}
                    plan={plan}
                    onViewDetails={setSelectedPlan}
                    isCompact={isCompact}
                  />
                ))
              ) : (
                <View style={styles.card}>
                  <Text style={styles.emptyText}>
                    No plans match your current investable amount yet. Try
                    adjusting your savings allocation or risk level.
                  </Text>
                </View>
              )}

              {/* Aspirational Plans */}
              {data.aspirational?.length > 0 && (
                <>
                  <Text style={styles.sectionHeader}>Worth Growing Toward</Text>
                  <Text style={styles.sectionSub}>
                    Higher minimum thresholds — build your lump sum to unlock
                    these options.
                  </Text>
                  {data.aspirational.map((plan) => (
                    <PlanCard
                      key={plan._id}
                      plan={plan}
                      locked
                      onViewDetails={setSelectedPlan}
                      isCompact={isCompact}
                    />
                  ))}
                </>
              )}
            </Animated.View>
          ) : null}
        </View>
      </ScrollView>

      <PlanDetailModal
        visible={!!selectedPlan}
        plan={selectedPlan}
        onClose={() => setSelectedPlan(null)}
      />
    </SafeAreaView>
  );
}

// ── Plan Card ─────────────────────────────────────────────────────
function PlanCard({ plan, locked = false, onViewDetails, isCompact }) {
  const badgeStyle = getRiskStyle(plan.riskLevel);

  return (
    <View
      style={[
        styles.card,
        isCompact && { padding: 16 },
        locked && styles.cardLocked,
      ]}
    >
      <View style={styles.planHeaderRow}>
        <View style={{ flex: 1, marginRight: 10 }}>
          <Text style={styles.planName} numberOfLines={2}>
            {plan.schemeName}
          </Text>
          <Text style={styles.planOrg}>{plan.organization}</Text>
        </View>

        <View
          style={[
            styles.badge,
            { backgroundColor: badgeStyle.bg, borderColor: badgeStyle.border },
          ]}
        >
          <Text style={[styles.badgeText, { color: badgeStyle.color }]}>
            {plan.riskLevel || "Moderate"}
          </Text>
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.planStatsRow}>
        <Stat label="Return Rate" value={`${plan.interestRate}%`} highlight />
        <Stat
          label="Min. Investment"
          value={
            plan.minInvestment != null
              ? `₹${Number(plan.minInvestment).toLocaleString("en-IN")}`
              : "—"
          }
        />
        <Stat
          label="Lock-in"
          value={plan.lockInYears ? `${plan.lockInYears} yr` : "None"}
          align="right"
        />
      </View>

      {plan.liquidity ? (
        <Text style={styles.planLiquidity}>{plan.liquidity}</Text>
      ) : null}

      {locked && (
        <View style={styles.lockedTag}>
          <Text style={styles.lockedTagText}>Requires Higher Minimum</Text>
        </View>
      )}

      <PressScaleButton
        onPress={() => onViewDetails(plan)}
        style={styles.detailActionWrap}
      >
        <View style={styles.btnSecondary}>
          <Text style={styles.btnSecondaryText}>View Plan Details</Text>
        </View>
      </PressScaleButton>
    </View>
  );
}

function Stat({ label, value, highlight, align = "left" }) {
  return (
    <View
      style={{
        alignItems:
          align === "right"
            ? "flex-end"
            : align === "center"
            ? "center"
            : "flex-start",
      }}
    >
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, highlight && { color: C.primary }]}>
        {value}
      </Text>
    </View>
  );
}

// ── Responsive Editorial Light Styles ─────────────────────────────
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: C.bg,
  },
  flex1: {
    flex: 1,
  },
  pressableFill: {
    width: "100%",
  },
  container: {
    width: "100%",
    alignSelf: "center",
  },
  containerWide: {
    maxWidth: 720,
  },

  // Top Header & Risk Segmented Control
  topBar: {
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    paddingTop: Platform.OS === "android" ? 16 : 8,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: C.text,
    letterSpacing: -0.4,
  },
  headerMeta: {
    fontSize: 13,
    color: C.textSub,
    marginTop: 2,
    fontWeight: "500",
  },
  headerActionBtn: {
    backgroundColor: C.primaryLight,
    borderWidth: 1,
    borderColor: C.primaryBorder,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  headerActionText: {
    fontSize: 12,
    fontWeight: "700",
    color: C.primary,
  },

  segmentRow: {
    flexDirection: "row",
    backgroundColor: C.surfaceMuted,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentBtnActive: {
    backgroundColor: C.surface,
    ...Platform.select({
      ios: {
        shadowColor: "#0F172A",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 3,
      },
      android: {
        elevation: 1,
      },
      web: {
        boxShadow: "0 1px 2px rgba(15, 23, 42, 0.06)",
      },
    }),
  },
  segmentText: {
    fontSize: 12,
    fontWeight: "600",
    color: C.textSub,
  },
  segmentTextActive: {
    color: C.primary,
    fontWeight: "700",
  },

  // Scroll Area
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  scrollContentWide: {
    paddingVertical: 28,
    paddingHorizontal: 20,
  },

  centerBox: {
    paddingVertical: 64,
    alignItems: "center",
    gap: 12,
  },
  stateText: {
    color: C.textSub,
    fontSize: 14,
    fontWeight: "500",
  },

  // Error Box
  errorBox: {
    backgroundColor: C.dangerBg,
    borderWidth: 1,
    borderColor: C.dangerBorder,
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  errorText: {
    color: C.danger,
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
  },

  // Card Surface
  card: {
    backgroundColor: C.surface,
    borderRadius: 16,
    padding: 20,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: C.border,
    ...Platform.select({
      ios: {
        shadowColor: "#0F172A",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 8,
      },
      android: {
        elevation: 1,
      },
      web: {
        boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
      },
    }),
  },
  cardLocked: {
    backgroundColor: "#FAFBFD",
  },
  cardEyebrow: {
    fontSize: 12,
    fontWeight: "700",
    color: C.textSub,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  metricsGrid: {
    flexDirection: "row",
    gap: 12,
  },
  metricBox: {
    flex: 1,
    backgroundColor: C.surfaceMuted,
    borderRadius: 12,
    padding: 14,
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: C.textSub,
    marginBottom: 4,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: "700",
    color: C.text,
    fontVariant: ["tabular-nums"],
  },
  metricValuePrimary: {
    fontSize: 18,
    fontWeight: "700",
    color: C.primary,
    fontVariant: ["tabular-nums"],
  },

  sectionHeader: {
    fontSize: 15,
    fontWeight: "700",
    color: C.text,
    marginTop: 6,
    marginBottom: 4,
  },
  sectionSub: {
    fontSize: 12,
    color: C.textSub,
    marginBottom: 12,
    lineHeight: 17,
  },
  emptyText: {
    color: C.textSub,
    fontSize: 13,
    lineHeight: 19,
  },

  // Plan Details
  planHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  planName: {
    color: C.text,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  planOrg: {
    color: C.textSub,
    fontSize: 12,
    marginTop: 3,
    fontWeight: "500",
  },
  badge: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  divider: {
    height: 1,
    backgroundColor: C.border,
    marginVertical: 14,
  },
  planStatsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  statLabel: {
    color: C.textMuted,
    fontSize: 11,
    fontWeight: "600",
    marginBottom: 3,
  },
  statValue: {
    color: C.text,
    fontSize: 15,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  planLiquidity: {
    color: C.textSub,
    fontSize: 12,
    marginTop: 12,
    lineHeight: 17,
  },
  lockedTag: {
    marginTop: 12,
    alignSelf: "flex-start",
    backgroundColor: C.warningBg,
    borderWidth: 1,
    borderColor: C.warningBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  lockedTagText: {
    color: C.warning,
    fontSize: 11,
    fontWeight: "700",
  },

  // Buttons
  detailActionWrap: {
    marginTop: 16,
  },
  btnSecondary: {
    height: 42,
    borderRadius: 10,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },
  btnSecondaryText: {
    fontSize: 13,
    fontWeight: "600",
    color: C.text,
  },
  btnPrimary: {
    height: 44,
    borderRadius: 10,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  btnPrimaryText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFFFFF",
  },
});