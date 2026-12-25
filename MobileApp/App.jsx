import React, { useRef, useState } from "react";
import {
  View,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  Text,
  Animated,
  Platform,
  StatusBar,
  SafeAreaView,
  useWindowDimensions,
} from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { AuthProvider, useAuth } from "./app/context/AuthContext";
import AppHeader from "./components/AppHeader";
import AuthScreen from "./app/AuthScreen";
import BudgetMaker from "./app/budgetMaker";
import BudgetTracker from "./app/Budgettracker";
import InvestmentRecommendation from "./app/tabs/InvestmentRecommendation";
import AllInvestmentPlans from "./app/tabs/AllInvestmentPlans";
import OccasionPlanner from "./app/tabs/OccasionPlanner";

const USE_NATIVE_DRIVER = Platform.OS !== "web";

// ── Design Tokens (Editorial Light) ───────────────────────────────
const C = {
  bg: "#F8F9FA",
  surface: "#FFFFFF",
  surfaceMuted: "#F1F5F9",
  border: "#E2E8F0",
  primary: "#0F766E",
  primaryLight: "#F0FDFA",
  primaryBorder: "#99F6E4",
  text: "#0F172A",
  textSub: "#475569",
  textMuted: "#94A3B8",
};

const Stack = createNativeStackNavigator();

// Single source of truth for navigation items
const TABS = [
  { key: "tracker", icon: "📊", label: "Tracker", subtitle: "Daily spending & cashflow" },
  { key: "maker", icon: "💼", label: "Budget Maker", subtitle: "Plan monthly limits" },
  { key: "invest", icon: "📈", label: "Invest", subtitle: "Goals & smart allocations" },
  { key: "occasion", icon: "🎉", label: "Occasions", subtitle: "Events, trips & celebrations" },
];

function PressScaleButton({ children, onPress, style, pressScale = 0.97 }) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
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
        activeOpacity={0.9}
        style={styles.pressableFill}
      >
        {children}
      </TouchableOpacity>
    </Animated.View>
  );
}

function MainTabs() {
  const [activeTab, setActiveTab] = useState("tracker");
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const isCompact = width < 380;

  const contentAnim = useRef(new Animated.Value(1)).current;

  const selectTab = (key) => {
    if (key === activeTab) return;
    Animated.timing(contentAnim, {
      toValue: 0,
      duration: 100,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start(() => {
      setActiveTab(key);
      contentAnim.setValue(0);
      Animated.spring(contentAnim, {
        toValue: 1,
        useNativeDriver: USE_NATIVE_DRIVER,
        speed: 28,
        bounciness: 4,
      }).start();
    });
  };

  const renderScreen = () => {
    switch (activeTab) {
      case "maker":
        return <BudgetMaker onSaved={() => selectTab("tracker")} />;
      case "invest":
        return <InvestmentRecommendation />;
      case "occasion":
        return <OccasionPlanner />;
      default:
        return <BudgetTracker />;
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={C.surface} />
      <View style={styles.shell}>
        <AppHeader />

        <View style={styles.bodyRow}>
          {/* Sidebar: tablets & wide screens */}
          {isDesktop && (
            <View style={styles.sidebar}>
              <Text style={styles.sidebarEyebrow}>YOUR WORKSPACE</Text>
              {TABS.map((t) => {
                const active = activeTab === t.key;
                return (
                  <PressScaleButton
                    key={t.key}
                    onPress={() => selectTab(t.key)}
                    style={styles.sideBtnWrap}
                  >
                    <View style={[styles.sideItem, active && styles.sideItemActive]}>
                      <View style={[styles.iconBadge, active && styles.iconBadgeActive]}>
                        <Text style={styles.sideIcon}>{t.icon}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.sideLabel, active && styles.sideLabelActive]}>
                          {t.label}
                        </Text>
                        <Text style={styles.sideSub} numberOfLines={1}>
                          {t.subtitle}
                        </Text>
                      </View>
                    </View>
                  </PressScaleButton>
                );
              })}
            </View>
          )}

          {/* Active Screen */}
          <Animated.View
            style={[
              styles.contentArea,
              {
                opacity: contentAnim,
                transform: [
                  {
                    translateY: contentAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [6, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            {renderScreen()}
          </Animated.View>
        </View>

        {/* Bottom Tab Bar: mobile & narrow windows */}
        {!isDesktop && (
          <View style={[styles.tabBar, isCompact && styles.tabBarCompact]}>
            {TABS.map((t) => {
              const active = activeTab === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  testID={`tab-${t.key}`}
                  style={styles.tabBtn}
                  onPress={() => selectTab(t.key)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.tabPill, active && styles.tabPillActive]}>
                    <Text style={styles.tabIcon}>{t.icon}</Text>
                  </View>
                  <Text
                    style={[
                      styles.tabLabel,
                      isCompact && styles.tabLabelCompact,
                      active && styles.tabLabelActive,
                    ]}
                    numberOfLines={1}
                  >
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

function RootNavigator() {
  const { isLoggedIn, checking, refreshAuth } = useAuth();

  if (checking) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={C.primary} />
        <Text style={styles.loaderText}>Getting your space ready...</Text>
      </View>
    );
  }

  if (!isLoggedIn) {
    return <AuthScreen onAuthSuccess={refreshAuth} />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="MainTabs" component={MainTabs} />
        <Stack.Screen
          name="AllInvestmentPlans"
          component={AllInvestmentPlans}
          options={{
            headerShown: true,
            headerTitle: "All Investment Plans",
            headerStyle: { backgroundColor: C.surface },
            headerTintColor: C.text,
            headerTitleStyle: { fontWeight: "700" },
            headerShadowVisible: false,
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: C.surface,
  },
  shell: {
    flex: 1,
    backgroundColor: C.bg,
  },
  bodyRow: {
    flex: 1,
    flexDirection: "row",
  },
  contentArea: {
    flex: 1,
  },
  pressableFill: {
    width: "100%",
  },
  loader: {
    flex: 1,
    backgroundColor: C.bg,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  loaderText: {
    fontSize: 13,
    color: C.textSub,
    fontWeight: "500",
  },

  // Bottom tab bar (mobile)
  tabBar: {
    flexDirection: "row",
    backgroundColor: C.surface,
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: 8,
    paddingBottom: Platform.OS === "ios" ? 18 : 10,
    paddingHorizontal: 8,
  },
  tabBarCompact: {
    paddingHorizontal: 4,
  },
  tabBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tabPillActive: {
    backgroundColor: C.primaryLight,
  },
  tabIcon: {
    fontSize: 18,
  },
  tabLabel: {
    fontSize: 11,
    color: C.textSub,
    fontWeight: "600",
  },
  tabLabelCompact: {
    fontSize: 10,
  },
  tabLabelActive: {
    color: C.primary,
    fontWeight: "700",
  },

  // Sidebar (laptop / wide screens)
  sidebar: {
    width: 248,
    backgroundColor: C.surface,
    borderRightWidth: 1,
    borderRightColor: C.border,
    paddingTop: 18,
    paddingHorizontal: 12,
  },
  sidebarEyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    color: C.textMuted,
    paddingHorizontal: 10,
    marginBottom: 10,
  },
  sideBtnWrap: {
    marginBottom: 6,
  },
  sideItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "transparent",
  },
  sideItemActive: {
    backgroundColor: C.primaryLight,
    borderColor: C.primaryBorder,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: C.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBadgeActive: {
    backgroundColor: C.surface,
  },
  sideIcon: {
    fontSize: 17,
  },
  sideLabel: {
    fontSize: 14,
    color: C.text,
    fontWeight: "600",
  },
  sideLabelActive: {
    color: C.primary,
    fontWeight: "700",
  },
  sideSub: {
    fontSize: 11,
    color: C.textSub,
    marginTop: 1,
  },
});