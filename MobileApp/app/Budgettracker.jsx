import { scanReceipt } from "./services/ocrService";
import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Animated,
  StatusBar,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
  Platform,
  RefreshControl,
  SafeAreaView,
  useWindowDimensions,
} from "react-native";
import * as ImagePicker from "expo-image-picker";

import { getMonthSummary, addExpense } from "./services/expenseService";

const USE_NATIVE_DRIVER = Platform.OS !== "web";

// ── Design tokens (Editorial Light) ───────────────────────────────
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

const CATEGORY_META = {
  Housing: { color: "#0F766E", tag: "HSG" },
  Transport: { color: "#4F46E5", tag: "TRN" },
  Food: { color: "#D97706", tag: "FOD" },
  Health: { color: "#BE123C", tag: "HLT" },
  Savings: { color: "#15803D", tag: "SAV" },
  Investments: { color: "#0369A1", tag: "INV" },
  Entertainment: { color: "#7C3AED", tag: "ENT" },
  Misc: { color: "#64748B", tag: "MSC" },
};

const CATEGORIES = Object.keys(CATEGORY_META);

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// Cross-platform alert (Alert.alert is a no-op on web)
const showAlert = (title, message, buttons) => {
  if (Platform.OS === "web") {
    const text = message ? `${title}\n\n${message}` : title;
    if (buttons && buttons.length > 1) {
      const ok = window.confirm(text);
      const target = ok
        ? buttons.find((b) => b.style !== "cancel")
        : buttons.find((b) => b.style === "cancel");
      if (target && target.onPress) target.onPress();
    } else {
      window.alert(text);
      if (buttons && buttons[0] && buttons[0].onPress) buttons[0].onPress();
    }
  } else {
    Alert.alert(title, message, buttons);
  }
};

const IMAGE_TYPES = ImagePicker.MediaTypeOptions
  ? ImagePicker.MediaTypeOptions.Images
  : ["images"];

const getBase64 = (asset) => {
  if (asset.base64) return asset.base64;
  if (asset.uri && asset.uri.startsWith("data:")) return asset.uri.split(",")[1];
  return null;
};

const sendLocalNotification = async (title, body) => {
  showAlert(title, body);
};

// ── Tactile pressable button ──────────────────────────────────────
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

// ── Animated progress bar ─────────────────────────────────────────
function ProgressBar({ pct, color, height = 6 }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(anim, {
      toValue: Math.min(Math.max(pct || 0, 0) / 100, 1),
      useNativeDriver: false,
      speed: 18,
      bounciness: 5,
    }).start();
  }, [pct]);

  const barWidth = anim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View style={[styles.progressBg, { height }]}>
      <Animated.View
        style={[
          styles.progressFill,
          { width: barWidth, backgroundColor: color, height },
        ]}
      />
    </View>
  );
}

// ── Category card ─────────────────────────────────────────────────
function CategoryCard({ data, onAddPress, isCompact }) {
  const meta = CATEGORY_META[data.category] || { color: C.primary, tag: "CAT" };
  const isExceeded = data.status === "exceeded";
  const isWarning = data.status === "warning";

  const statusColor = isExceeded ? C.danger : isWarning ? C.warning : C.success;
  const statusBg = isExceeded ? C.dangerBg : isWarning ? C.warningBg : C.successBg;
  const statusBorder = isExceeded
    ? C.dangerBorder
    : isWarning
    ? C.warningBorder
    : C.successBorder;

  const statusLabel = isExceeded
    ? "Exceeded"
    : isWarning
    ? "Warning"
    : data.status === "moderate"
    ? "Moderate"
    : "On Track";

  return (
    <View style={[styles.card, isCompact && { padding: 16 }]}>
      <View style={styles.catHeader}>
        <View style={styles.catLeft}>
          <View
            style={[
              styles.catBadge,
              {
                backgroundColor: meta.color + "14",
                borderColor: meta.color + "35",
              },
            ]}
          >
            <Text style={[styles.catBadgeText, { color: meta.color }]}>
              {meta.tag}
            </Text>
          </View>
          <View>
            <Text style={styles.catName}>{data.category}</Text>
            <Text style={styles.catCount}>
              {data.count} {data.count === 1 ? "entry" : "entries"}
            </Text>
          </View>
        </View>

        <View style={styles.catRight}>
          <View
            style={[
              styles.statusPill,
              { backgroundColor: statusBg, borderColor: statusBorder },
            ]}
          >
            <Text style={[styles.statusText, { color: statusColor }]}>
              {statusLabel}
            </Text>
          </View>

          <PressScaleButton
            onPress={() => onAddPress(data.category)}
            pressScale={0.92}
          >
            <View style={styles.addCircleBtn}>
              <Text style={styles.addCircleBtnText}>+</Text>
            </View>
          </PressScaleButton>
        </View>
      </View>

      <ProgressBar pct={data.pct} color={meta.color} height={6} />

      <View style={styles.catFooter}>
        <View>
          <Text style={styles.catMetaLabel}>Spent</Text>
          <Text style={styles.catSpentAmt}>
            ₹{Number(data.spent || 0).toLocaleString("en-IN")}
          </Text>
        </View>

        <View style={{ alignItems: "center" }}>
          <Text style={styles.catPctValue}>{data.pct}%</Text>
          <Text style={styles.catMetaLabel}>utilized</Text>
        </View>

        <View style={{ alignItems: "flex-end" }}>
          <Text style={styles.catMetaLabel}>Budget</Text>
          <Text style={styles.catLimitAmt}>
            ₹{Number(data.limit || 0).toLocaleString("en-IN")}
          </Text>
        </View>
      </View>

      {data.remaining > 0 && (
        <Text style={[styles.catDelta, { color: C.success }]}>
          ₹{Number(data.remaining).toLocaleString("en-IN")} remaining
        </Text>
      )}
      {isExceeded && (
        <Text style={[styles.catDelta, { color: C.danger }]}>
          ₹{Math.abs((data.limit || 0) - (data.spent || 0)).toLocaleString("en-IN")} over limit
        </Text>
      )}
    </View>
  );
}

// ── Add Expense Modal ─────────────────────────────────────────────
function AddExpenseModal({
  visible,
  onClose,
  onSave,
  defaultCategory,
  scanning,
  prefill,
  isWide,
}) {
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(defaultCategory || "Food");
  const [description, setDescription] = useState("");
  const [focusedField, setFocusedField] = useState(null);
  const slideAnim = useRef(new Animated.Value(24)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setAmount(prefill?.amount || "");
      setDescription(prefill?.description || "");
      setCategory(prefill?.category || defaultCategory || "Food");
      slideAnim.setValue(24);
      fadeAnim.setValue(0);
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 180,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.spring(slideAnim, {
          toValue: 0,
          useNativeDriver: USE_NATIVE_DRIVER,
          speed: 26,
          bounciness: 5,
        }),
      ]).start();
    }
  }, [visible, defaultCategory, prefill]);

  const handleSave = () => {
    const parsed = parseFloat(amount);
    if (!amount || isNaN(parsed) || parsed <= 0) {
      showAlert("Invalid Amount", "Please enter a valid expense amount.");
      return;
    }
    onSave({ amount, category, description });
    setAmount("");
    setDescription("");
  };

  if (!visible) return null;

  return (
    <Modal
      transparent
      animationType="none"
      visible={visible}
      onRequestClose={onClose}
    >
      <Animated.View style={[styles.modalOverlay, { opacity: fadeAnim }]}>
        <Animated.View
          style={[
            styles.modalSheet,
            isWide && styles.modalSheetWide,
            { transform: [{ translateY: slideAnim }] },
          ]}
        >
          <View style={styles.modalHandle} />

          <View style={styles.modalHeaderRow}>
            <Text style={styles.modalTitle}>
              {scanning ? "Receipt Details" : "Add Expense"}
            </Text>
            {scanning && (
              <View style={styles.scannedBadge}>
                <Text style={styles.scannedBadgeText}>OCR Scanned</Text>
              </View>
            )}
          </View>

          {/* Amount */}
          <View style={styles.fieldWrap}>
            <Text
              style={[
                styles.fieldLabel,
                focusedField === "amount" && { color: C.primary },
              ]}
            >
              Amount
            </Text>
            <View
              style={[
                styles.inputWrap,
                focusedField === "amount" && styles.inputWrapFocused,
              ]}
            >
              <Text style={styles.prefix}>₹</Text>
              <TextInput
                style={styles.input}
                value={amount}
                onChangeText={setAmount}
                placeholder="0"
                placeholderTextColor={C.textMuted}
                keyboardType="numeric"
                autoFocus={!scanning}
                onFocus={() => setFocusedField("amount")}
                onBlur={() => setFocusedField(null)}
              />
            </View>
          </View>

          {/* Category selector */}
          <Text style={styles.fieldLabel}>Category</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.catChipRow}
          >
            {CATEGORIES.map((cat) => {
              const meta = CATEGORY_META[cat];
              const selected = category === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  onPress={() => setCategory(cat)}
                  activeOpacity={0.75}
                  style={[
                    styles.catChip,
                    selected && {
                      backgroundColor: C.primaryLight,
                      borderColor: C.primary,
                    },
                  ]}
                >
                  <View
                    style={[styles.miniDot, { backgroundColor: meta.color }]}
                  />
                  <Text
                    style={[
                      styles.catChipText,
                      selected && { color: C.primary, fontWeight: "700" },
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Description */}
          <View style={styles.fieldWrap}>
            <Text
              style={[
                styles.fieldLabel,
                focusedField === "desc" && { color: C.primary },
              ]}
            >
              Note (Optional)
            </Text>
            <View
              style={[
                styles.inputWrap,
                focusedField === "desc" && styles.inputWrapFocused,
              ]}
            >
              <TextInput
                style={[styles.input, { fontSize: 15, fontWeight: "500" }]}
                value={description}
                onChangeText={setDescription}
                placeholder="e.g., Grocery market, metro card recharge"
                placeholderTextColor={C.textMuted}
                keyboardType="default"
                onFocus={() => setFocusedField("desc")}
                onBlur={() => setFocusedField(null)}
              />
            </View>
          </View>

          {/* Actions */}
          <View style={styles.modalActions}>
            <PressScaleButton onPress={onClose} style={styles.flex1}>
              <View style={styles.btnSecondary}>
                <Text style={styles.btnSecondaryText}>Cancel</Text>
              </View>
            </PressScaleButton>

            <PressScaleButton onPress={handleSave} style={{ flex: 2 }}>
              <View style={styles.btnPrimary}>
                <Text style={styles.btnPrimaryText}>Save Expense</Text>
              </View>
            </PressScaleButton>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

// ── Main BudgetTracker ────────────────────────────────────────────
export default function BudgetTracker() {
  const { width } = useWindowDimensions();
  const isCompact = width < 380;
  const isWide = width >= 768;

  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year] = useState(now.getFullYear());
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [defaultCategory, setDefaultCategory] = useState("Food");
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [prefill, setPrefill] = useState(null);
  const [addMenuVisible, setAddMenuVisible] = useState(false);

  // ── Load summary ──────────────────────────────────────────────
  const loadSummary = useCallback(
    async (showLoader = true) => {
      if (showLoader) setLoading(true);
      try {
        const res = await getMonthSummary({ month, year });
        setSummary(res.data);
      } catch (err) {
        showAlert("Error", err.message || "Failed to load budget summary.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [month, year]
  );

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  // ── Open add modal ────────────────────────────────────────────
  const openModal = (cat = "Food") => {
    setDefaultCategory(cat);
    setScanning(false);
    setModalVisible(true);
  };

  const processReceiptImage = async (base64) => {
    setOcrLoading(true);
    try {
      const res = await scanReceipt(base64);
      setPrefill({
        amount: res.data.amount ? String(res.data.amount) : "",
        description: res.data.description || "",
        category: res.data.category || "Food",
      });
      setDefaultCategory(res.data.category || "Food");
      setScanning(true);
      setModalVisible(true);
    } catch (err) {
      showAlert(
        "Receipt Unreadable",
        err.message || "Could not extract details. Enter the expense manually.",
        [
          {
            text: "Enter Manually",
            onPress: () => {
              setPrefill(null);
              setScanning(false);
              openModal();
            },
          },
        ]
      );
    } finally {
      setOcrLoading(false);
    }
  };

  // ── Camera scan ───────────────────────────────────────────────
  const handleScan = async () => {
    if (Platform.OS !== "web") {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        showAlert(
          "Permission Needed",
          "Camera access is required to scan receipts."
        );
        return;
      }
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: IMAGE_TYPES,
      quality: 0.8,
      base64: true,
    });
    if (result.canceled) return;
    const b64 = getBase64(result.assets[0]);
    if (!b64)
      return showAlert("Error", "Could not read the image. Please try again.");
    await processReceiptImage(b64);
  };

  // ── Gallery pick ──────────────────────────────────────────────
  const handleGallery = async () => {
    if (Platform.OS !== "web") {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        showAlert("Permission Needed", "Gallery access is required.");
        return;
      }
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: IMAGE_TYPES,
      quality: 0.8,
      base64: true,
    });
    if (result.canceled) return;
    const b64 = getBase64(result.assets[0]);
    if (!b64)
      return showAlert("Error", "Could not read the image. Please try again.");
    await processReceiptImage(b64);
  };

  // ── Save expense ──────────────────────────────────────────────
  const handleSaveExpense = async ({ amount, category, description }) => {
    setSaving(true);
    setModalVisible(false);
    try {
      const res = await addExpense({
        amount,
        category,
        description,
        source: scanning ? "scan" : "manual",
        date: new Date().toISOString(),
      });

      if (res.notifications && res.notifications.length > 0) {
        for (const notif of res.notifications) {
          if (notif.type === "exceeded" || notif.type === "overall_exceeded") {
            await sendLocalNotification("Budget Limit Exceeded", notif.message);
          } else if (
            notif.type === "warning" ||
            notif.type === "overall_warning"
          ) {
            await sendLocalNotification("Budget Warning", notif.message);
          }
        }
      }

      await loadSummary(false);
    } catch (err) {
      showAlert("Error", err.message || "Failed to save expense.");
    } finally {
      setSaving(false);
      setScanning(false);
      setPrefill(null);
    }
  };

  // ── Overall status palette ────────────────────────────────────
  const overallStatus = summary?.overall?.status;
  const overallColor =
    overallStatus === "exceeded"
      ? C.danger
      : overallStatus === "warning"
      ? C.warning
      : C.success;
  const overallSoftBg =
    overallStatus === "exceeded"
      ? C.dangerBg
      : overallStatus === "warning"
      ? C.warningBg
      : C.successBg;
  const overallBorderColor =
    overallStatus === "exceeded"
      ? C.dangerBorder
      : overallStatus === "warning"
      ? C.warningBorder
      : C.successBorder;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={C.surface} />

      {/* Top Navigation & Month Selector */}
      <View style={styles.topBar}>
        <View style={[styles.container, isWide && styles.containerWide]}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.headerTitle}>Expense Tracker</Text>
              <Text style={styles.headerMeta}>
                {MONTHS[month - 1]} {year}
              </Text>
            </View>

            <PressScaleButton
              onPress={() => setAddMenuVisible(true)}
              pressScale={0.95}
            >
              <View style={styles.headerAddBtn}>
                <Text style={styles.headerAddText}>+ Add Expense</Text>
              </View>
            </PressScaleButton>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.monthRow}
          >
            {MONTHS.map((m, i) => {
              const active = month === i + 1;
              return (
                <TouchableOpacity
                  key={m}
                  onPress={() => setMonth(i + 1)}
                  activeOpacity={0.75}
                  style={[styles.monthPill, active && styles.monthPillActive]}
                >
                  <Text
                    style={[
                      styles.monthPillText,
                      active && styles.monthPillTextActive,
                    ]}
                  >
                    {m.slice(0, 3)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {/* Body Content */}
      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={C.primary} />
          <Text style={styles.stateText}>Loading monthly summary...</Text>
        </View>
      ) : !summary ? (
        <View style={styles.centerState}>
          <View style={[styles.card, isWide && styles.containerWide, styles.emptyCard]}>
            <Text style={styles.emptyTitle}>No Budget Plan Found</Text>
            <Text style={styles.emptyDesc}>
              Create a budget plan for {MONTHS[month - 1]} in Budget Planner
              first, then return here to track spending.
            </Text>
          </View>
        </View>
      ) : (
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
              onRefresh={() => {
                setRefreshing(true);
                loadSummary(false);
              }}
              tintColor={C.primary}
            />
          }
        >
          <View style={[styles.container, isWide && styles.containerWide]}>
            {/* Overall Spending Card */}
            <View
              style={[
                styles.card,
                isCompact && { padding: 18 },
                { borderColor: overallBorderColor },
              ]}
            >
              <View style={styles.overallTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.overallLabel}>Total Spent</Text>
                  <Text style={[styles.overallAmt, { color: overallColor }]}>
                    ₹{Number(summary.overall.totalSpent || 0).toLocaleString("en-IN")}
                  </Text>
                  <Text style={styles.overallSub}>
                    of ₹
                    {Number(summary.overall.totalIncome || 0).toLocaleString("en-IN")}{" "}
                    total budget
                  </Text>
                </View>

                <View
                  style={[
                    styles.pctPillBox,
                    {
                      backgroundColor: overallSoftBg,
                      borderColor: overallBorderColor,
                    },
                  ]}
                >
                  <Text style={[styles.overallPct, { color: overallColor }]}>
                    {summary.overall.pct}%
                  </Text>
                  <Text style={styles.overallPctSub}>used</Text>
                </View>
              </View>

              <ProgressBar
                pct={summary.overall.pct}
                color={overallColor}
                height={8}
              />

              <View style={styles.overallFooter}>
                <Text style={styles.overallRemLabel}>Remaining Balance</Text>
                <Text style={[styles.overallRemAmt, { color: overallColor }]}>
                  ₹{Number(summary.overall.remaining || 0).toLocaleString("en-IN")}
                </Text>
              </View>
            </View>

            {/* Status Summary Strip */}
            <View
              style={[
                styles.metricsGrid,
                isCompact && { flexDirection: "column" },
              ]}
            >
              {[
                {
                  key: "exceeded",
                  label: "Exceeded",
                  color: C.danger,
                  bg: C.dangerBg,
                  border: C.dangerBorder,
                  count: summary.categories.filter((c) => c.status === "exceeded")
                    .length,
                },
                {
                  key: "warning",
                  label: "Warning",
                  color: C.warning,
                  bg: C.warningBg,
                  border: C.warningBorder,
                  count: summary.categories.filter((c) => c.status === "warning")
                    .length,
                },
                {
                  key: "safe",
                  label: "On Track",
                  color: C.success,
                  bg: C.successBg,
                  border: C.successBorder,
                  count: summary.categories.filter(
                    (c) => c.status === "safe" || c.status === "moderate"
                  ).length,
                },
              ].map((s) => (
                <View
                  key={s.key}
                  style={[
                    styles.statusSummaryBox,
                    { backgroundColor: s.bg, borderColor: s.border },
                  ]}
                >
                  <Text style={[styles.statusSummaryCount, { color: s.color }]}>
                    {s.count}
                  </Text>
                  <Text style={[styles.statusSummaryLabel, { color: s.color }]}>
                    {s.label}
                  </Text>
                </View>
              ))}
            </View>

            {/* Category Cards */}
            <Text style={styles.sectionHeader}>Categories</Text>
            {[...summary.categories]
              .sort((a, b) => b.pct - a.pct)
              .map((cat) => (
                <CategoryCard
                  key={cat.category}
                  data={cat}
                  onAddPress={openModal}
                  isCompact={isCompact}
                />
              ))}

            {saving && (
              <View style={styles.savingBanner}>
                <ActivityIndicator color={C.primary} size="small" />
                <Text style={styles.savingText}>Saving expense...</Text>
              </View>
            )}
          </View>
        </ScrollView>
      )}

      {/* Add Method Action Sheet Modal */}
      <Modal
        transparent
        animationType="fade"
        visible={addMenuVisible}
        onRequestClose={() => setAddMenuVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setAddMenuVisible(false)}
        >
          <View style={[styles.menuSheet, isWide && styles.modalSheetWide]}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Add Expense</Text>
            <Text style={styles.menuSub}>
              Choose how you would like to record this expense.
            </Text>

            {[
              { label: "Scan Receipt with Camera", fn: handleScan },
              { label: "Choose Receipt from Gallery", fn: handleGallery },
              { label: "Enter Manually", fn: () => openModal() },
            ].map((o, idx, arr) => (
              <TouchableOpacity
                key={o.label}
                style={[
                  styles.menuItem,
                  idx === arr.length - 1 && { borderBottomWidth: 0 },
                ]}
                activeOpacity={0.7}
                onPress={() => {
                  setAddMenuVisible(false);
                  if (Platform.OS === "web") o.fn();
                  else setTimeout(o.fn, 350);
                }}
              >
                <Text style={styles.menuItemText}>{o.label}</Text>
                <Text style={styles.menuChevron}>›</Text>
              </TouchableOpacity>
            ))}

            <PressScaleButton
              onPress={() => setAddMenuVisible(false)}
              style={{ marginTop: 14 }}
            >
              <View style={styles.btnSecondary}>
                <Text style={styles.btnSecondaryText}>Cancel</Text>
              </View>
            </PressScaleButton>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Add / Edit Expense Modal */}
      <AddExpenseModal
        visible={modalVisible}
        onClose={() => {
          setModalVisible(false);
          setScanning(false);
          setPrefill(null);
        }}
        onSave={handleSaveExpense}
        defaultCategory={defaultCategory}
        scanning={scanning}
        prefill={prefill}
        isWide={isWide}
      />

      {/* OCR Processing Overlay */}
      {ocrLoading && (
        <View style={styles.ocrOverlay}>
          <View style={styles.ocrCard}>
            <ActivityIndicator size="large" color={C.primary} />
            <Text style={styles.ocrTitle}>Reading Receipt</Text>
            <Text style={styles.ocrSub}>
              Extracting amount, merchant, and category...
            </Text>
          </View>
        </View>
      )}
    </SafeAreaView>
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
    maxWidth: 680,
  },

  // Top Bar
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
  headerAddBtn: {
    backgroundColor: C.primary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  headerAddText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#FFFFFF",
  },

  // Month Pills
  monthRow: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  monthPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  monthPillActive: {
    backgroundColor: C.primaryLight,
    borderColor: C.primary,
  },
  monthPillText: {
    fontSize: 12,
    fontWeight: "600",
    color: C.textSub,
  },
  monthPillTextActive: {
    color: C.primary,
  },

  // Empty & Loading
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  stateText: {
    color: C.textSub,
    fontSize: 14,
    fontWeight: "500",
  },
  emptyCard: {
    alignItems: "center",
    textAlign: "center",
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: C.text,
    marginBottom: 8,
  },
  emptyDesc: {
    fontSize: 14,
    color: C.textSub,
    textAlign: "center",
    lineHeight: 20,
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

  // Overall Card
  overallTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
    gap: 12,
  },
  overallLabel: {
    fontSize: 13,
    color: C.textSub,
    fontWeight: "600",
    marginBottom: 4,
  },
  overallAmt: {
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -0.6,
    fontVariant: ["tabular-nums"],
  },
  overallSub: {
    fontSize: 12,
    color: C.textMuted,
    marginTop: 3,
    fontVariant: ["tabular-nums"],
  },
  pctPillBox: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
  },
  overallPct: {
    fontSize: 20,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  overallPctSub: {
    fontSize: 11,
    color: C.textSub,
    fontWeight: "500",
  },
  overallFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
  },
  overallRemLabel: {
    fontSize: 13,
    color: C.textSub,
    fontWeight: "500",
  },
  overallRemAmt: {
    fontSize: 15,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },

  // Progress Bar
  progressBg: {
    backgroundColor: C.surfaceMuted,
    borderRadius: 4,
    overflow: "hidden",
    width: "100%",
  },
  progressFill: {
    borderRadius: 4,
  },

  // Status Summary Grid
  metricsGrid: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 20,
  },
  statusSummaryBox: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: "center",
    borderWidth: 1,
  },
  statusSummaryCount: {
    fontSize: 20,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  statusSummaryLabel: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },

  // Section Header
  sectionHeader: {
    fontSize: 14,
    fontWeight: "700",
    color: C.text,
    marginBottom: 12,
  },

  // Category Card
  catHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
    gap: 8,
  },
  catLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  catBadge: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  catBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  catName: {
    fontSize: 15,
    fontWeight: "700",
    color: C.text,
  },
  catCount: {
    fontSize: 12,
    color: C.textMuted,
    marginTop: 1,
  },
  catRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
  },
  addCircleBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: C.primaryLight,
    borderWidth: 1,
    borderColor: C.primaryBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  addCircleBtnText: {
    fontSize: 18,
    color: C.primary,
    fontWeight: "600",
    lineHeight: 20,
  },
  catFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginTop: 12,
  },
  catMetaLabel: {
    fontSize: 11,
    color: C.textMuted,
    fontWeight: "500",
    marginBottom: 2,
  },
  catSpentAmt: {
    fontSize: 15,
    fontWeight: "700",
    color: C.text,
    fontVariant: ["tabular-nums"],
  },
  catPctValue: {
    fontSize: 14,
    fontWeight: "700",
    color: C.text,
    fontVariant: ["tabular-nums"],
  },
  catLimitAmt: {
    fontSize: 14,
    fontWeight: "600",
    color: C.textSub,
    fontVariant: ["tabular-nums"],
  },
  catDelta: {
    fontSize: 12,
    marginTop: 8,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },

  // Saving Banner
  savingBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: C.primaryLight,
    borderRadius: 12,
    padding: 14,
    marginTop: 4,
    borderWidth: 1,
    borderColor: C.primaryBorder,
  },
  savingText: {
    color: C.primary,
    fontSize: 14,
    fontWeight: "600",
  },

  // Modals & Sheets
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: C.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: Platform.OS === "ios" ? 36 : 24,
    borderTopWidth: 1,
    borderColor: C.border,
  },
  modalSheetWide: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    borderRadius: 20,
    marginBottom: 32,
    borderWidth: 1,
  },
  modalHandle: {
    width: 36,
    height: 4,
    backgroundColor: C.border,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 16,
  },
  modalHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: C.text,
    letterSpacing: -0.3,
  },
  scannedBadge: {
    backgroundColor: C.primaryLight,
    borderColor: C.primaryBorder,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  scannedBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: C.primary,
  },

  // Form Controls inside Modal
  fieldWrap: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: C.text,
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 50,
  },
  inputWrapFocused: {
    borderColor: C.borderFocus,
    borderWidth: 1.5,
  },
  prefix: {
    fontSize: 16,
    fontWeight: "600",
    color: C.textSub,
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 18,
    fontWeight: "700",
    color: C.text,
    fontVariant: ["tabular-nums"],
    ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
  },
  catChipRow: {
    paddingBottom: 14,
    gap: 8,
  },
  catChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  miniDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  catChipText: {
    fontSize: 13,
    fontWeight: "500",
    color: C.textSub,
  },

  // Action Sheet Menu
  menuSheet: {
    backgroundColor: C.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: Platform.OS === "ios" ? 36 : 24,
    borderTopWidth: 1,
    borderColor: C.border,
  },
  menuSub: {
    fontSize: 13,
    color: C.textSub,
    marginTop: -12,
    marginBottom: 16,
  },
  menuItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  menuItemText: {
    fontSize: 15,
    fontWeight: "600",
    color: C.text,
  },
  menuChevron: {
    fontSize: 20,
    color: C.textMuted,
    fontWeight: "400",
  },

  // Buttons
  modalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 6,
  },
  btnSecondary: {
    height: 48,
    borderRadius: 10,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },
  btnSecondaryText: {
    fontSize: 15,
    fontWeight: "600",
    color: C.text,
  },
  btnPrimary: {
    height: 48,
    borderRadius: 10,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  btnPrimaryText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#FFFFFF",
  },

  // OCR Overlay
  ocrOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  ocrCard: {
    backgroundColor: C.surface,
    borderRadius: 16,
    padding: 24,
    width: "100%",
    maxWidth: 320,
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.border,
    gap: 8,
  },
  ocrTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: C.text,
    marginTop: 4,
  },
  ocrSub: {
    fontSize: 13,
    color: C.textSub,
    textAlign: "center",
    lineHeight: 18,
  },
});