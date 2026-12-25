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
import { getCatalogue } from "../services/investmentServices";
import PlanDetailModal from "../../components/PlanDetailModal";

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

const SECTIONS = [
  { key: "assured", label: "Assured Returns" },
  { key: "mutual", label: "Mutual Funds" },
  { key: "stocks", label: "Stocks" },
];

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

// ── Risk Badge ────────────────────────────────────────────────────
function RiskBadge({ level }) {
  const normalized = (level || "").toLowerCase();
  const isLow = normalized.includes("low") || normalized.includes("assured");
  const isHigh = normalized.includes("high");

  const color = isLow ? C.success : isHigh ? C.danger : C.warning;
  const bg = isLow ? C.successBg : isHigh ? C.dangerBg : C.warningBg;
  const borderColor = isLow
    ? C.successBorder
    : isHigh
    ? C.dangerBorder
    : C.warningBorder;

  return (
    <View style={[styles.badge, { backgroundColor: bg, borderColor }]}>
      <Text style={[styles.badgeText, { color }]}>{level || "Moderate"}</Text>
    </View>
  );
}

// ── Main AllInvestmentPlans ───────────────────────────────────────
export default function AllInvestmentPlans() {
  const { width } = useWindowDimensions();
  const isCompact = width < 380;
  const isWide = width >= 768;

  const [activeSection, setActiveSection] = useState("assured");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selectedPlan, setSelectedPlan] = useState(null);

  const sectionAnim = useRef(new Animated.Value(1)).current;

  const fetchCatalogue = useCallback(async () => {
    try {
      setError("");
      const res = await getCatalogue();
      setData(res.data);
    } catch (err) {
      setError(err.message || "Failed to load investment catalogue.");
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchCatalogue().finally(() => setLoading(false));
  }, [fetchCatalogue]);

  const handleSelectSection = (key) => {
    if (key === activeSection) return;
    Animated.timing(sectionAnim, {
      toValue: 0,
      duration: 120,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start(() => {
      setActiveSection(key);
      sectionAnim.setValue(0);
      Animated.spring(sectionAnim, {
        toValue: 1,
        useNativeDriver: USE_NATIVE_DRIVER,
        speed: 26,
        bounciness: 4,
      }).start();
    });
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchCatalogue();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={C.surface} />

      {/* Top Navigation & Section Selector */}
      <View style={styles.topBar}>
        <View style={[styles.container, isWide && styles.containerWide]}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.headerTitle}>Investment Catalogue</Text>
              <Text style={styles.headerMeta}>
                Compare fixed income, mutual funds, and equities
              </Text>
            </View>
          </View>

          <View style={styles.segmentRow}>
            {SECTIONS.map((s) => {
              const active = activeSection === s.key;
              return (
                <TouchableOpacity
                  key={s.key}
                  activeOpacity={0.75}
                  style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  onPress={() => handleSelectSection(s.key)}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.segmentText,
                      isCompact && { fontSize: 11 },
                      active && styles.segmentTextActive,
                    ]}
                  >
                    {s.label}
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
              <Text style={styles.stateText}>Loading investment plans...</Text>
            </View>
          ) : error ? (
            <View style={styles.card}>
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
              <PressScaleButton onPress={fetchCatalogue}>
                <View style={styles.btnPrimary}>
                  <Text style={styles.btnPrimaryText}>Retry Loading</Text>
                </View>
              </PressScaleButton>
            </View>
          ) : data ? (
            <Animated.View
              style={{
                opacity: sectionAnim,
                transform: [
                  {
                    translateY: sectionAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [10, 0],
                    }),
                  },
                ],
              }}
            >
              {data.lastUpdated && (
                <Text style={styles.updatedText}>
                  Updated{" "}
                  {new Date(data.lastUpdated).toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </Text>
              )}

              {activeSection === "assured" && (
                <AssuredSection
                  plans={data.assuredReturns}
                  onViewDetails={setSelectedPlan}
                  isCompact={isCompact}
                />
              )}

              {activeSection === "mutual" && (
                <MutualFundSection
                  curated={data.mutualFunds?.curated}
                  live={data.mutualFunds?.live}
                  onViewDetails={setSelectedPlan}
                  isCompact={isCompact}
                />
              )}

              {activeSection === "stocks" && (
                <StockSection
                  stocks={data.stocks?.live}
                  stale={data.stocks?.stale}
                  onViewDetails={setSelectedPlan}
                  isCompact={isCompact}
                />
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

// ── Assured Returns Section ───────────────────────────────────────
function AssuredSection({ plans, onViewDetails, isCompact }) {
  if (!plans?.length) {
    return (
      <View style={styles.card}>
        <Text style={styles.emptyText}>No assured-return plans available.</Text>
      </View>
    );
  }

  return (
    <>
      <Text style={styles.sectionIntro}>
        Government-backed schemes and bank deposits offering predictable fixed
        returns and capital protection.
      </Text>

      {plans.map((p) => (
        <View
          key={p._id}
          style={[styles.card, isCompact && { padding: 16 }]}
        >
          <View style={styles.planHeaderRow}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={styles.planName}>{p.schemeName}</Text>
              <Text style={styles.planOrg}>{p.organization}</Text>
            </View>
            <RiskBadge level={p.riskLevel} />
          </View>

          <View style={styles.divider} />

          <View style={styles.planStatsRow}>
            <Stat
              label="Interest Rate"
              value={`${p.interestRate}%`}
              highlight
            />
            <Stat
              label="Min. Investment"
              value={
                p.minInvestment != null
                  ? `₹${Number(p.minInvestment).toLocaleString("en-IN")}`
                  : "—"
              }
            />
            <Stat
              label="Lock-in"
              value={p.lockInYears ? `${p.lockInYears} yr` : "None"}
              align="right"
            />
          </View>

          {p.liquidity ? (
            <Text style={styles.planLiquidity}>{p.liquidity}</Text>
          ) : null}

          <PressScaleButton
            onPress={() => onViewDetails(p)}
            style={styles.detailActionWrap}
          >
            <View style={styles.btnSecondary}>
              <Text style={styles.btnSecondaryText}>View Plan Details</Text>
            </View>
          </PressScaleButton>
        </View>
      ))}
    </>
  );
}

// ── Mutual Funds Section ──────────────────────────────────────────
function MutualFundSection({ curated, live, onViewDetails, isCompact }) {
  return (
    <>
      <Text style={styles.sectionIntro}>
        Diversified funds managed by AMCs with live NAV tracking and moderate
        market exposure.
      </Text>

      <Text style={styles.subHeading}>Live Net Asset Values (NAV)</Text>
      {live?.length ? (
        live.map((f) => (
          <View
            key={f.code}
            style={[styles.card, isCompact && { padding: 16 }]}
          >
            <View style={styles.planHeaderRow}>
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={styles.planName}>{f.name}</Text>
                <Text style={styles.planOrg}>Scheme Code: {f.code}</Text>
              </View>
              <RiskBadge level={f.riskLevel || "Moderate"} />
            </View>

            <View style={styles.divider} />

            <View style={styles.planStatsRow}>
              <Stat
                label="Current NAV"
                value={f.nav != null ? `₹${Number(f.nav).toFixed(2)}` : "N/A"}
                highlight
              />
              <Stat label="NAV Date" value={f.navDate || "—"} align="right" />
            </View>

            <PressScaleButton
              onPress={() => onViewDetails(f)}
              style={styles.detailActionWrap}
            >
              <View style={styles.btnSecondary}>
                <Text style={styles.btnSecondaryText}>View Fund Details</Text>
              </View>
            </PressScaleButton>
          </View>
        ))
      ) : (
        <View style={styles.card}>
          <Text style={styles.emptyText}>
            Live NAV data is temporarily unavailable.
          </Text>
        </View>
      )}

      {curated?.length > 0 && (
        <>
          <Text style={styles.subHeading}>Curated Fund Profiles</Text>
          {curated.map((p) => (
            <View
              key={p._id}
              style={[styles.card, isCompact && { padding: 16 }]}
            >
              <View style={styles.planHeaderRow}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={styles.planName}>{p.schemeName}</Text>
                  <Text style={styles.planOrg}>{p.organization}</Text>
                </View>
                <RiskBadge level={p.riskLevel || "Moderate"} />
              </View>

              <View style={styles.divider} />

              <View style={styles.planStatsRow}>
                <Stat
                  label="Est. Return"
                  value={`${p.interestRate}%`}
                  highlight
                />
                <Stat
                  label="Min. Investment"
                  value={
                    p.minInvestment != null
                      ? `₹${Number(p.minInvestment).toLocaleString("en-IN")}`
                      : "—"
                  }
                />
                <Stat
                  label="Lock-in"
                  value={p.lockInYears ? `${p.lockInYears} yr` : "None"}
                  align="right"
                />
              </View>

              {p.liquidity ? (
                <Text style={styles.planLiquidity}>{p.liquidity}</Text>
              ) : null}

              <PressScaleButton
                onPress={() => onViewDetails(p)}
                style={styles.detailActionWrap}
              >
                <View style={styles.btnSecondary}>
                  <Text style={styles.btnSecondaryText}>View Fund Details</Text>
                </View>
              </PressScaleButton>
            </View>
          ))}
        </>
      )}
    </>
  );
}

// ── Stocks Section ────────────────────────────────────────────────
function StockSection({ stocks, stale, onViewDetails, isCompact }) {
  return (
    <>
      <Text style={styles.sectionIntro}>
        Direct equity positions with higher volatility and long-term growth
        potential.
      </Text>

      {stale && (
        <View style={styles.staleWarning}>
          <Text style={styles.staleWarningText}>
            Showing cached market prices — live quote refresh is temporarily
            throttled.
          </Text>
        </View>
      )}

      {stocks?.length ? (
        stocks.map((s) => {
          const isUp = (s.change ?? 0) >= 0;
          const changeColor = isUp ? C.success : C.danger;
          return (
            <View
              key={s.symbol}
              style={[styles.card, isCompact && { padding: 16 }]}
            >
              <View style={styles.planHeaderRow}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={styles.planName}>{s.name}</Text>
                  <Text style={styles.planOrg}>{s.symbol}</Text>
                </View>
                <RiskBadge level="High Risk" />
              </View>

              <View style={styles.divider} />

              <View style={styles.planStatsRow}>
                <Stat
                  label="Last Price"
                  value={
                    s.price != null ? `₹${Number(s.price).toFixed(2)}` : "—"
                  }
                  highlight
                />
                <Stat
                  label="Day Change"
                  value={`${isUp ? "+" : ""}${Number(s.change || 0).toFixed(
                    2
                  )} (${s.changePercent || "0%"})`}
                  color={changeColor}
                  align="right"
                />
              </View>

              <PressScaleButton
                onPress={() => onViewDetails(s)}
                style={styles.detailActionWrap}
              >
                <View style={styles.btnSecondary}>
                  <Text style={styles.btnSecondaryText}>View Stock Details</Text>
                </View>
              </PressScaleButton>
            </View>
          );
        })
      ) : (
        <View style={styles.card}>
          <Text style={styles.emptyText}>
            Live stock quotes are unavailable right now.
          </Text>
        </View>
      )}
    </>
  );
}

// ── Metric Stat Cell ──────────────────────────────────────────────
function Stat({ label, value, highlight, color, align = "left" }) {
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
      <Text
        style={[
          styles.statValue,
          highlight && { color: C.primary },
          color && { color },
        ]}
      >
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

  // Top Header & Segmented Bar
  topBar: {
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    paddingTop: Platform.OS === "android" ? 16 : 8,
  },
  headerRow: {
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
  updatedText: {
    color: C.textMuted,
    fontSize: 12,
    fontWeight: "500",
    marginBottom: 8,
    textAlign: "right",
    fontVariant: ["tabular-nums"],
  },
  sectionIntro: {
    color: C.textSub,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 16,
  },
  subHeading: {
    color: C.text,
    fontSize: 14,
    fontWeight: "700",
    marginTop: 6,
    marginBottom: 10,
  },
  emptyText: {
    color: C.textSub,
    fontSize: 13,
    lineHeight: 19,
  },

  // Error & Stale Banners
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
  staleWarning: {
    backgroundColor: C.warningBg,
    borderWidth: 1,
    borderColor: C.warningBorder,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  staleWarningText: {
    color: C.warning,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
  },

  // Plan Cards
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