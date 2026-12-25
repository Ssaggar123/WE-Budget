import React, { useState, useRef, useCallback, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Animated,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  Alert,
  ActivityIndicator,
  SafeAreaView,
  useWindowDimensions,
} from "react-native";
import { saveBudgetPlan } from "./services/budgetMakerService";

const USE_NATIVE_DRIVER = Platform.OS !== "web";

// ─── Design Tokens (Editorial Light) ──────────────────────────────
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
  danger: "#DC2626",
  dangerBg: "#FEF2F2",
  dangerBorder: "#FECACA",
};

const STEPS = [
  { id: 0, label: "Income" },
  { id: 1, label: "Housing" },
  { id: 2, label: "Transport" },
  { id: 3, label: "Food" },
  { id: 4, label: "Health" },
  { id: 5, label: "Savings" },
  { id: 6, label: "Review" },
];

const INITIAL_FORM = {
  salary: "",
  otherIncome: "",
  rent: "",
  utilities: "",
  emi: "",
  fuelTransport: "",
  vehicleEmi: "",
  groceries: "",
  diningOut: "",
  healthInsurance: "",
  medicalExpenses: "",
  savingsPct: "20",
  investmentPct: "10",
  entertainmentBudget: "",
  miscBudget: "",
};

// ─── Cross-platform alert ─────────────────────────────────────────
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

// ─── Tactile Pressable Button ─────────────────────────────────────
function PressScaleButton({
  children,
  onPress,
  style,
  disabled = false,
  testID,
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
        testID={testID}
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

// ─── Animated Subtotal Callout ────────────────────────────────────
function AnimatedCallout({ label, amount, variant = "neutral" }) {
  const popAnim = useRef(new Animated.Value(0.95)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 220,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.spring(popAnim, {
        toValue: 1,
        useNativeDriver: USE_NATIVE_DRIVER,
        speed: 28,
        bounciness: 8,
      }),
    ]).start();
  }, [amount]);

  const isPrimary = variant === "primary";

  return (
    <Animated.View
      style={[
        isPrimary ? styles.calloutPrimary : styles.calloutNeutral,
        {
          opacity: opacityAnim,
          transform: [{ scale: popAnim }],
        },
      ]}
    >
      <Text style={styles.calloutLabel}>{label}</Text>
      <Text
        style={
          isPrimary ? styles.calloutValuePrimary : styles.calloutValueNeutral
        }
      >
        ₹{Number(amount).toLocaleString("en-IN")}
      </Text>
    </Animated.View>
  );
}

// ─── Clean Animated Input Field ───────────────────────────────────
function CleanField({
  label,
  value,
  onChangeText,
  placeholder,
  prefix = "₹",
  keyboardType = "numeric",
  hint,
  isCompact,
}) {
  const [isFocused, setIsFocused] = useState(false);
  const focusAnim = useRef(new Animated.Value(0)).current;

  const handleFocus = () => {
    setIsFocused(true);
    Animated.timing(focusAnim, {
      toValue: 1,
      duration: 180,
      useNativeDriver: false,
    }).start();
  };

  const handleBlur = () => {
    setIsFocused(false);
    Animated.timing(focusAnim, {
      toValue: 0,
      duration: 180,
      useNativeDriver: false,
    }).start();
  };

  const borderColor = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [C.border, C.borderFocus],
  });

  return (
    <View style={styles.fieldWrap}>
      <Text style={[styles.fieldLabel, isFocused && { color: C.primary }]}>
        {label}
      </Text>
      <Animated.View
        style={[
          styles.inputWrap,
          isCompact && { height: 46 },
          { borderColor },
          isFocused && styles.inputWrapFocused,
        ]}
      >
        {prefix ? (
          <Text style={[styles.prefix, isFocused && { color: C.primary }]}>
            {prefix}
          </Text>
        ) : null}
        <TextInput
          style={[styles.input, isCompact && { fontSize: 16 }]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={C.textMuted}
          keyboardType={keyboardType}
          onFocus={handleFocus}
          onBlur={handleBlur}
        />
      </Animated.View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

// ─── Percentage Field with Smooth Bar ─────────────────────────────
function PercentField({ label, value, onChangeText, hint, isCompact }) {
  const [isFocused, setIsFocused] = useState(false);
  const pct = Math.max(0, parseFloat(value) || 0);
  const barAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(barAnim, {
      toValue: Math.min(pct / 100, 1),
      useNativeDriver: false,
      speed: 18,
      bounciness: 5,
    }).start();
  }, [pct]);

  const barColor = pct > 60 ? C.danger : pct > 35 ? C.warning : C.primary;
  const barWidth = barAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View style={styles.fieldWrap}>
      <View style={styles.rowBetween}>
        <Text style={[styles.fieldLabel, isFocused && { color: C.primary }]}>
          {label}
        </Text>
        <Text style={[styles.pctBadge, { color: barColor }]}>{pct}%</Text>
      </View>

      <View style={styles.pctBarBg}>
        <Animated.View
          style={[
            styles.pctBarFill,
            { width: barWidth, backgroundColor: barColor },
          ]}
        />
      </View>

      <View
        style={[
          styles.inputWrap,
          isCompact && { height: 46 },
          { marginTop: 10 },
          isFocused && styles.inputWrapFocused,
        ]}
      >
        <TextInput
          style={[styles.input, isCompact && { fontSize: 16 }]}
          value={value}
          onChangeText={onChangeText}
          placeholder="0"
          placeholderTextColor={C.textMuted}
          keyboardType="numeric"
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
        />
        <Text style={styles.suffix}>%</Text>
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

// ─── Step Card Container with Directional Slide ───────────────────
function StepCard({
  children,
  title,
  subtitle,
  enterAnim,
  direction = 1,
  isCompact,
}) {
  const translateX = enterAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [direction * 18, 0],
  });

  return (
    <Animated.View
      style={[
        styles.card,
        isCompact && { padding: 18 },
        {
          opacity: enterAnim,
          transform: [{ translateX }],
        },
      ]}
    >
      <Text style={[styles.stepTitle, isCompact && { fontSize: 20 }]}>
        {title}
      </Text>
      {subtitle ? <Text style={styles.stepSub}>{subtitle}</Text> : null}
      <View style={styles.divider} />
      {children}
    </Animated.View>
  );
}

// ─── Summary Row with Animated Bar ───────────────────────────────
function SummaryRow({ label, amount, total, color }) {
  const pct = total > 0 ? (amount / total) * 100 : 0;
  const barAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(barAnim, {
      toValue: Math.min(pct, 100),
      duration: 500,
      useNativeDriver: false,
    }).start();
  }, [pct]);

  const animatedWidth = barAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ["0%", "100%"],
  });

  return (
    <View style={styles.summaryRow}>
      <View style={styles.rowBetween}>
        <View style={styles.rowCenter}>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text style={styles.summaryLabel}>{label}</Text>
        </View>
        <View style={styles.rowCenter}>
          <Text style={styles.summaryAmount}>
            ₹{Number(amount).toLocaleString("en-IN")}
          </Text>
          <Text style={styles.summaryPct}>{pct.toFixed(0)}%</Text>
        </View>
      </View>
      <View style={styles.summaryBarBg}>
        <Animated.View
          style={[
            styles.summaryBarFill,
            {
              width: animatedWidth,
              backgroundColor: color,
            },
          ]}
        />
      </View>
    </View>
  );
}

// ─── Main BudgetMaker Component ───────────────────────────────────
export default function BudgetMaker({ onSaved }) {
  const { width } = useWindowDimensions();
  const isCompact = width < 380;
  const isWide = width >= 768;

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const enterAnim = useRef(new Animated.Value(1)).current;
  const progressAnim = useRef(new Animated.Value(1 / STEPS.length)).current;
  const scrollRef = useRef(null);

  // Save state
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [planName, setPlanName] = useState("Monthly Budget Plan");

  // Form state
  const [form, setForm] = useState(INITIAL_FORM);

  const set = useCallback(
    (key) => (val) => setForm((f) => ({ ...f, [key]: val })),
    []
  );

  // ── Computed values ─────────────────────────────────────────────
  const totalIncome =
    (parseFloat(form.salary) || 0) + (parseFloat(form.otherIncome) || 0);

  const expenses = {
    Housing:
      (parseFloat(form.rent) || 0) +
      (parseFloat(form.utilities) || 0) +
      (parseFloat(form.emi) || 0),
    Transport:
      (parseFloat(form.fuelTransport) || 0) +
      (parseFloat(form.vehicleEmi) || 0),
    Food:
      (parseFloat(form.groceries) || 0) + (parseFloat(form.diningOut) || 0),
    Health:
      (parseFloat(form.healthInsurance) || 0) +
      (parseFloat(form.medicalExpenses) || 0),
    Savings: Math.round(
      totalIncome * ((parseFloat(form.savingsPct) || 0) / 100)
    ),
    Investments: Math.round(
      totalIncome * ((parseFloat(form.investmentPct) || 0) / 100)
    ),
    Entertainment: parseFloat(form.entertainmentBudget) || 0,
    Misc: parseFloat(form.miscBudget) || 0,
  };

  const totalExpenses = Object.values(expenses).reduce((a, b) => a + b, 0);
  const remaining = totalIncome - totalExpenses;
  const remainingPct =
    totalIncome > 0 ? ((remaining / totalIncome) * 100).toFixed(1) : "0.0";

  // ── Step transition ─────────────────────────────────────────────
  const animateTo = (nextStep) => {
    const dir = nextStep >= step ? 1 : -1;
    setDirection(dir);

    Animated.timing(progressAnim, {
      toValue: (nextStep + 1) / STEPS.length,
      duration: 280,
      useNativeDriver: false,
    }).start();

    Animated.timing(enterAnim, {
      toValue: 0,
      duration: 130,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start(() => {
      setStep(nextStep);
      if (scrollRef.current?.scrollTo) {
        scrollRef.current.scrollTo({ y: 0, animated: false });
      }
      enterAnim.setValue(0);
      Animated.spring(enterAnim, {
        toValue: 1,
        useNativeDriver: USE_NATIVE_DRIVER,
        speed: 26,
        bounciness: 4,
      }).start();
    });
  };

  const hasValidSalary = (parseFloat(form.salary) || 0) > 0;

  const next = () => {
    if (step === 0 && !hasValidSalary) {
      showAlert(
        "Salary Required",
        "Please enter a valid monthly salary to continue."
      );
      return;
    }
    if (step < STEPS.length - 1) animateTo(step + 1);
  };

  const prev = () => {
    if (step > 0) animateTo(step - 1);
  };

  const handlePillPress = (targetId) => {
    if (targetId > 0 && !hasValidSalary) {
      showAlert("Salary Required", "Please enter your monthly salary first.");
      return;
    }
    if (targetId !== step) animateTo(targetId);
  };

  // ── Save handler ────────────────────────────────────────────────
  const handleSave = async () => {
    if (saving) return;
    if (totalIncome <= 0) {
      showAlert("Invalid Income", "Please enter your income before saving.");
      return;
    }
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(false);
    try {
      await saveBudgetPlan({
        name: planName.trim() || "Monthly Budget Plan",
        month: new Date().getMonth() + 1,
        year: new Date().getFullYear(),
        salary: form.salary,
        otherIncome: form.otherIncome,
        rent: form.rent,
        utilities: form.utilities,
        emi: form.emi,
        fuelTransport: form.fuelTransport,
        vehicleEmi: form.vehicleEmi,
        groceries: form.groceries,
        diningOut: form.diningOut,
        healthInsurance: form.healthInsurance,
        medicalExpenses: form.medicalExpenses,
        savingsPct: form.savingsPct,
        investmentPct: form.investmentPct,
        entertainmentBudget: form.entertainmentBudget,
        miscBudget: form.miscBudget,
      });
      setSaveSuccess(true);
      showAlert("Plan Saved", "Your budget plan has been saved successfully.", [
        { text: "View Tracker", onPress: () => onSaved && onSaved() },
      ]);
    } catch (err) {
      setSaveError(err.message || "Unable to save plan. Please try again.");
      showAlert("Save Failed", err.message || "Unable to save budget plan.");
    } finally {
      setSaving(false);
    }
  };

  // ── Reset handler ───────────────────────────────────────────────
  const handleReset = () => {
    showAlert("Reset Budget", "Clear all entered values and start over?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Reset",
        style: "destructive",
        onPress: () => {
          setForm(INITIAL_FORM);
          setPlanName("Monthly Budget Plan");
          setSaveSuccess(false);
          setSaveError(null);
          animateTo(0);
        },
      },
    ]);
  };

  // ── Step Content ────────────────────────────────────────────────
  const renderStep = () => {
    switch (step) {
      case 0:
        return (
          <StepCard
            title="Monthly Income"
            subtitle="Start with your net take-home pay to establish your baseline."
            enterAnim={enterAnim}
            direction={direction}
            isCompact={isCompact}
          >
            <CleanField
              label="Monthly Salary (Take-Home)"
              value={form.salary}
              onChangeText={set("salary")}
              placeholder="50,000"
              hint="Net amount credited after tax and PF deductions"
              isCompact={isCompact}
            />
            <CleanField
              label="Additional Monthly Income"
              value={form.otherIncome}
              onChangeText={set("otherIncome")}
              placeholder="0"
              hint="Freelance work, rental income, dividends, or side projects"
              isCompact={isCompact}
            />
            {totalIncome > 0 && (
              <AnimatedCallout
                label="Total Monthly Income"
                amount={totalIncome}
                variant="primary"
              />
            )}
          </StepCard>
        );

      case 1:
        return (
          <StepCard
            title="Housing & Fixed Bills"
            subtitle="Your core monthly shelter and utility commitments."
            enterAnim={enterAnim}
            direction={direction}
            isCompact={isCompact}
          >
            <CleanField
              label="Rent or Home Loan EMI"
              value={form.rent}
              onChangeText={set("rent")}
              placeholder="15,000"
              isCompact={isCompact}
            />
            <CleanField
              label="Utilities (Electricity, Water, Broadband)"
              value={form.utilities}
              onChangeText={set("utilities")}
              placeholder="3,000"
              isCompact={isCompact}
            />
            <CleanField
              label="Society Maintenance / Other Home EMIs"
              value={form.emi}
              onChangeText={set("emi")}
              placeholder="0"
              isCompact={isCompact}
            />
            {expenses.Housing > 0 && (
              <AnimatedCallout
                label="Housing Subtotal"
                amount={expenses.Housing}
                variant="neutral"
              />
            )}
          </StepCard>
        );

      case 2:
        return (
          <StepCard
            title="Transport & Commute"
            subtitle="Daily travel, fuel, and vehicle ownership expenses."
            enterAnim={enterAnim}
            direction={direction}
            isCompact={isCompact}
          >
            <CleanField
              label="Fuel, Metro, Cab & Public Transit"
              value={form.fuelTransport}
              onChangeText={set("fuelTransport")}
              placeholder="3,000"
              isCompact={isCompact}
            />
            <CleanField
              label="Vehicle Loan EMI & Insurance"
              value={form.vehicleEmi}
              onChangeText={set("vehicleEmi")}
              placeholder="0"
              isCompact={isCompact}
            />
            {expenses.Transport > 0 && (
              <AnimatedCallout
                label="Transport Subtotal"
                amount={expenses.Transport}
                variant="neutral"
              />
            )}
          </StepCard>
        );

      case 3:
        return (
          <StepCard
            title="Food & Dining"
            subtitle="Groceries, household staples, and eating out."
            enterAnim={enterAnim}
            direction={direction}
            isCompact={isCompact}
          >
            <CleanField
              label="Groceries & Home Essentials"
              value={form.groceries}
              onChangeText={set("groceries")}
              placeholder="6,000"
              isCompact={isCompact}
            />
            <CleanField
              label="Dining Out, Cafes & Delivery"
              value={form.diningOut}
              onChangeText={set("diningOut")}
              placeholder="2,000"
              isCompact={isCompact}
            />
            {expenses.Food > 0 && (
              <AnimatedCallout
                label="Food Subtotal"
                amount={expenses.Food}
                variant="neutral"
              />
            )}
          </StepCard>
        );

      case 4:
        return (
          <StepCard
            title="Health & Wellness"
            subtitle="Preventive coverage and recurring medical costs."
            enterAnim={enterAnim}
            direction={direction}
            isCompact={isCompact}
          >
            <CleanField
              label="Health Insurance (Monthly Equivalent)"
              value={form.healthInsurance}
              onChangeText={set("healthInsurance")}
              placeholder="1,500"
              isCompact={isCompact}
            />
            <CleanField
              label="Pharmacy, Doctor Visits & Fitness"
              value={form.medicalExpenses}
              onChangeText={set("medicalExpenses")}
              placeholder="500"
              isCompact={isCompact}
            />
            {expenses.Health > 0 && (
              <AnimatedCallout
                label="Health Subtotal"
                amount={expenses.Health}
                variant="neutral"
              />
            )}
          </StepCard>
        );

      case 5:
        return (
          <StepCard
            title="Savings & Lifestyle"
            subtitle="Allocate percentages for future goals and discretionary spending."
            enterAnim={enterAnim}
            direction={direction}
            isCompact={isCompact}
          >
            <PercentField
              label="Emergency Fund & Liquid Savings"
              value={form.savingsPct}
              onChangeText={set("savingsPct")}
              hint={`Allocates ₹${expenses.Savings.toLocaleString("en-IN")} per month`}
              isCompact={isCompact}
            />
            <PercentField
              label="Long-Term Investments (SIP, Mutual Funds, Stocks)"
              value={form.investmentPct}
              onChangeText={set("investmentPct")}
              hint={`Allocates ₹${expenses.Investments.toLocaleString("en-IN")} per month`}
              isCompact={isCompact}
            />
            <CleanField
              label="Entertainment & Subscriptions"
              value={form.entertainmentBudget}
              onChangeText={set("entertainmentBudget")}
              placeholder="2,000"
              hint="Streaming, movies, books, weekend outings"
              isCompact={isCompact}
            />
            <CleanField
              label="Personal Care & Miscellaneous"
              value={form.miscBudget}
              onChangeText={set("miscBudget")}
              placeholder="1,500"
              hint="Clothing, grooming, gifts, and uncategorized items"
              isCompact={isCompact}
            />
          </StepCard>
        );

      case 6: {
        const activeCategories = [
          { label: "Housing", amount: expenses.Housing, color: "#0F766E" },
          { label: "Savings", amount: expenses.Savings, color: "#15803D" },
          {
            label: "Investments",
            amount: expenses.Investments,
            color: "#0369A1",
          },
          { label: "Food", amount: expenses.Food, color: "#D97706" },
          { label: "Transport", amount: expenses.Transport, color: "#4F46E5" },
          { label: "Health", amount: expenses.Health, color: "#BE123C" },
          {
            label: "Entertainment",
            amount: expenses.Entertainment,
            color: "#7C3AED",
          },
          { label: "Miscellaneous", amount: expenses.Misc, color: "#64748B" },
        ].filter((r) => r.amount > 0);

        return (
          <Animated.View
            style={{
              opacity: enterAnim,
              transform: [
                {
                  translateX: enterAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [direction * 18, 0],
                  }),
                },
              ],
            }}
          >
            <View style={[styles.card, isCompact && { padding: 18 }]}>
              <Text style={styles.stepTitle}>Budget Review</Text>
              <Text style={styles.stepSub}>
                Verify your monthly allocation before saving.
              </Text>
              <View style={styles.divider} />

              <CleanField
                label="Plan Title"
                value={planName}
                onChangeText={setPlanName}
                placeholder="e.g., November 2026 Budget"
                prefix=""
                keyboardType="default"
                isCompact={isCompact}
              />

              <View
                style={[
                  styles.metricsGrid,
                  isCompact && { flexDirection: "column" },
                ]}
              >
                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>Monthly Income</Text>
                  <Text style={styles.metricValue}>
                    ₹{totalIncome.toLocaleString("en-IN")}
                  </Text>
                </View>

                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>Total Allocated</Text>
                  <Text style={styles.metricValue}>
                    ₹{totalExpenses.toLocaleString("en-IN")}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.statusBanner,
                  {
                    backgroundColor: remaining >= 0 ? C.successBg : C.dangerBg,
                    borderColor:
                      remaining >= 0 ? C.successBorder : C.dangerBorder,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.statusTitle,
                      { color: remaining >= 0 ? C.success : C.danger },
                    ]}
                  >
                    {remaining >= 0
                      ? "Unallocated Buffer"
                      : "Over Monthly Income"}
                  </Text>
                  <Text style={styles.statusHint}>
                    {remaining >= 0
                      ? "Available for extra savings or unexpected costs"
                      : "Expenses exceed income — consider trimming a category"}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end", marginLeft: 12 }}>
                  <Text
                    style={[
                      styles.statusAmount,
                      { color: remaining >= 0 ? C.success : C.danger },
                    ]}
                  >
                    {remaining < 0 ? "-" : ""}₹
                    {Math.abs(remaining).toLocaleString("en-IN")}
                  </Text>
                  <Text
                    style={[
                      styles.statusPct,
                      { color: remaining >= 0 ? C.success : C.danger },
                    ]}
                  >
                    {remainingPct}%
                  </Text>
                </View>
              </View>
            </View>

            {activeCategories.length > 0 && (
              <View style={[styles.card, isCompact && { padding: 18 }]}>
                <Text style={styles.sectionHeader}>Category Breakdown</Text>
                <View style={styles.breakdownList}>
                  {activeCategories.map((item) => (
                    <SummaryRow
                      key={item.label}
                      label={item.label}
                      amount={item.amount}
                      total={totalIncome}
                      color={item.color}
                    />
                  ))}
                </View>
              </View>
            )}

            {saveError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{saveError}</Text>
              </View>
            ) : null}

            <PressScaleButton onPress={handleReset} style={styles.resetOutlineWrap}>
              <View style={styles.resetOutlineBtn}>
                <Text style={styles.resetOutlineText}>Reset All Fields</Text>
              </View>
            </PressScaleButton>
          </Animated.View>
        );
      }

      default:
        return null;
    }
  };

  const isLastStep = step === STEPS.length - 1;
  const animatedProgressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={C.surface} />

      {/* Top Navigation & Stepper Header */}
      <View style={styles.topBar}>
        <View style={[styles.container, isWide && styles.containerWide]}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.headerTitle}>Budget Planner</Text>
              <Text style={styles.headerMeta}>
                Step {step + 1} of {STEPS.length} · {STEPS[step].label}
              </Text>
            </View>

            {step > 0 && (
              <PressScaleButton onPress={handleReset} pressScale={0.94}>
                <View style={styles.headerResetBtn}>
                  <Text style={styles.headerResetText}>Reset</Text>
                </View>
              </PressScaleButton>
            )}
          </View>

          {/* Smooth Animated Progress Bar */}
          <View style={styles.progressTrack}>
            <Animated.View
              style={[styles.progressFill, { width: animatedProgressWidth }]}
            />
          </View>

          {/* Horizontal Step Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabRow}
          >
            {STEPS.map((s) => {
              const isActive = step === s.id;
              const isDone = s.id < step;
              return (
                <TouchableOpacity
                  key={s.id}
                  onPress={() => handlePillPress(s.id)}
                  activeOpacity={0.75}
                  style={[
                    styles.tab,
                    isActive && styles.tabActive,
                    isDone && styles.tabDone,
                  ]}
                >
                  <Text
                    style={[
                      styles.tabText,
                      isActive && styles.tabTextActive,
                      isDone && styles.tabTextDone,
                    ]}
                  >
                    {isDone ? `✓ ${s.label}` : `${s.id + 1}. ${s.label}`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {/* Main Scrollable Content + Sticky Footer */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex1}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.flex1}
          contentContainerStyle={[
            styles.scrollContent,
            isWide && styles.scrollContentWide,
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.container, isWide && styles.containerWide]}>
            {renderStep()}
          </View>
        </ScrollView>

        {/* Bottom Action Bar */}
        <View style={styles.footerBar}>
          <View
            style={[
              styles.container,
              isWide && styles.containerWide,
              styles.footerInner,
            ]}
          >
            {step > 0 && (
              <PressScaleButton
                testID="btn-back"
                onPress={prev}
                style={styles.flex1}
              >
                <View style={styles.btnSecondary}>
                  <Text style={styles.btnSecondaryText}>Back</Text>
                </View>
              </PressScaleButton>
            )}

            {!isLastStep ? (
              <PressScaleButton
                testID="btn-next"
                onPress={next}
                style={{ flex: step === 0 ? 1 : 2 }}
              >
                <View style={styles.btnPrimary}>
                  <Text style={styles.btnPrimaryText}>
                    {step === STEPS.length - 2 ? "Review Plan" : "Continue"}
                  </Text>
                </View>
              </PressScaleButton>
            ) : (
              <PressScaleButton
                testID="btn-save"
                onPress={handleSave}
                disabled={saving}
                style={{ flex: 2 }}
              >
                <View
                  style={[
                    styles.btnPrimary,
                    saving && { opacity: 0.65 },
                    saveSuccess && { backgroundColor: C.success },
                  ]}
                >
                  {saving ? (
                    <View style={styles.rowCenter}>
                      <ActivityIndicator color="#FFFFFF" size="small" />
                      <Text style={[styles.btnPrimaryText, { marginLeft: 8 }]}>
                        Saving...
                      </Text>
                    </View>
                  ) : (
                    <Text style={styles.btnPrimaryText}>
                      {saveSuccess ? "Saved Successfully" : "Save Budget Plan"}
                    </Text>
                  )}
                </View>
              </PressScaleButton>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── Responsive Styles ────────────────────────────────────────────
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

  // Top Header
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
  headerResetBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: C.surfaceMuted,
  },
  headerResetText: {
    fontSize: 13,
    fontWeight: "600",
    color: C.textSub,
  },

  // Progress Track
  progressTrack: {
    height: 3,
    backgroundColor: C.surfaceMuted,
    width: "100%",
  },
  progressFill: {
    height: 3,
    backgroundColor: C.primary,
  },

  // Step Tabs
  tabRow: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  tab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  tabActive: {
    backgroundColor: C.primaryLight,
    borderColor: C.primary,
  },
  tabDone: {
    backgroundColor: C.surfaceMuted,
    borderColor: C.border,
  },
  tabText: {
    fontSize: 12,
    fontWeight: "600",
    color: C.textSub,
  },
  tabTextActive: {
    color: C.primary,
  },
  tabTextDone: {
    color: C.text,
  },

  // Scroll Area
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  scrollContentWide: {
    paddingVertical: 28,
    paddingHorizontal: 20,
  },

  // Card Surface
  card: {
    backgroundColor: C.surface,
    borderRadius: 16,
    padding: 24,
    marginBottom: 16,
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
  stepTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: C.text,
    letterSpacing: -0.4,
  },
  stepSub: {
    fontSize: 14,
    color: C.textSub,
    marginTop: 4,
    lineHeight: 20,
  },
  divider: {
    height: 1,
    backgroundColor: C.border,
    marginVertical: 20,
  },

  // Form Fields
  fieldWrap: {
    marginBottom: 18,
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
    backgroundColor: "#FFFFFF",
  },
  prefix: {
    fontSize: 16,
    fontWeight: "600",
    color: C.textSub,
    marginRight: 8,
  },
  suffix: {
    fontSize: 15,
    fontWeight: "600",
    color: C.textSub,
    marginLeft: 8,
  },
  input: {
    flex: 1,
    fontSize: 17,
    fontWeight: "600",
    color: C.text,
    fontVariant: ["tabular-nums"],
    ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
  },
  hint: {
    fontSize: 12,
    color: C.textMuted,
    marginTop: 5,
    lineHeight: 16,
  },

  // Helpers
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  rowCenter: {
    flexDirection: "row",
    alignItems: "center",
  },

  // Percentage Controls
  pctBadge: {
    fontSize: 13,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  pctBarBg: {
    height: 6,
    backgroundColor: C.surfaceMuted,
    borderRadius: 3,
    overflow: "hidden",
  },
  pctBarFill: {
    height: 6,
    borderRadius: 3,
  },

  // Subtotals & Callouts
  calloutPrimary: {
    marginTop: 4,
    padding: 16,
    borderRadius: 12,
    backgroundColor: C.primaryLight,
    borderWidth: 1,
    borderColor: C.primaryBorder,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  calloutNeutral: {
    marginTop: 4,
    padding: 14,
    borderRadius: 12,
    backgroundColor: C.surfaceMuted,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  calloutLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: C.textSub,
  },
  calloutValuePrimary: {
    fontSize: 18,
    fontWeight: "700",
    color: C.primary,
    fontVariant: ["tabular-nums"],
  },
  calloutValueNeutral: {
    fontSize: 16,
    fontWeight: "700",
    color: C.text,
    fontVariant: ["tabular-nums"],
  },

  // Review Summary
  metricsGrid: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 14,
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
  statusBanner: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  statusTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  statusHint: {
    fontSize: 12,
    color: C.textSub,
    marginTop: 2,
    lineHeight: 16,
  },
  statusAmount: {
    fontSize: 18,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  statusPct: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
    fontVariant: ["tabular-nums"],
  },
  sectionHeader: {
    fontSize: 15,
    fontWeight: "700",
    color: C.text,
    marginBottom: 16,
  },
  breakdownList: {
    gap: 14,
  },
  summaryRow: {
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  summaryLabel: {
    fontSize: 14,
    fontWeight: "500",
    color: C.text,
  },
  summaryAmount: {
    fontSize: 14,
    fontWeight: "700",
    color: C.text,
    fontVariant: ["tabular-nums"],
  },
  summaryPct: {
    fontSize: 12,
    fontWeight: "600",
    color: C.textMuted,
    marginLeft: 8,
    minWidth: 32,
    textAlign: "right",
    fontVariant: ["tabular-nums"],
  },
  summaryBarBg: {
    height: 6,
    backgroundColor: C.surfaceMuted,
    borderRadius: 3,
    overflow: "hidden",
  },
  summaryBarFill: {
    height: 6,
    borderRadius: 3,
  },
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
  },
  resetOutlineWrap: {
    marginTop: 4,
  },
  resetOutlineBtn: {
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surface,
  },
  resetOutlineText: {
    fontSize: 14,
    fontWeight: "600",
    color: C.textSub,
  },

  // Sticky Footer
  footerBar: {
    backgroundColor: C.surface,
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  footerInner: {
    flexDirection: "row",
    gap: 12,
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
});