import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Animated,
  Platform,
  StatusBar,
  SafeAreaView,
  useWindowDimensions,
} from "react-native";
import {
  getOccasions,
  createOccasion,
  updateOccasion,
  deleteOccasion,
} from "../services/occasionServices";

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
  danger: "#DC2626",
  dangerBg: "#FEF2F2",
  dangerBorder: "#FECACA",
};

const OCCASION_TYPES = [
  { key: "Birthday Party", tag: "BDY" },
  { key: "Family Gathering", tag: "FAM" },
  { key: "Wedding", tag: "WED" },
  { key: "Engagement", tag: "ENG" },
  { key: "Family Trip", tag: "TRP" },
  { key: "Official Trip", tag: "WRK" },
  { key: "Picnic", tag: "PIC" },
  { key: "Festival", tag: "FST" },
  { key: "Other", tag: "OTH" },
];

// Each occasion type gets its own set of planning questions.
// type: "text" | "number" | "select"
const QUESTION_SETS = {
  "Birthday Party": [
    {
      key: "venueType",
      label: "Venue Type",
      type: "select",
      options: ["Home", "Banquet Hall", "Restaurant", "Outdoor"],
    },
    {
      key: "theme",
      label: "Theme",
      type: "text",
      placeholder: "e.g., Milestone, Minimal, None",
    },
    {
      key: "cateringStyle",
      label: "Catering Style",
      type: "select",
      options: ["Buffet", "Sit-down", "Snacks Only", "None"],
    },
  ],
  "Family Gathering": [
    {
      key: "occasionReason",
      label: "Reason for Gathering",
      type: "text",
      placeholder: "e.g., Reunion, Housewarming",
    },
    {
      key: "venueType",
      label: "Venue Type",
      type: "select",
      options: ["Home", "Hall", "Restaurant", "Outdoor"],
    },
    {
      key: "mealType",
      label: "Meal Type",
      type: "select",
      options: ["Full Meal", "Snacks & Tea", "Potluck"],
    },
  ],
  Wedding: [
    {
      key: "functionCount",
      label: "Number of Functions",
      type: "number",
      placeholder: "e.g., 4 (Mehendi, Sangeet, Reception)",
    },
    {
      key: "venueType",
      label: "Venue Type",
      type: "select",
      options: ["Banquet Hall", "Resort", "Home", "Community Hall"],
    },
    {
      key: "cateringStyle",
      label: "Catering Style",
      type: "select",
      options: ["Buffet", "Live Counters", "Sit-down"],
    },
    {
      key: "decorTheme",
      label: "Decor Theme",
      type: "text",
      placeholder: "e.g., Floral, Classic, Minimal",
    },
  ],
  Engagement: [
    {
      key: "venueType",
      label: "Venue Type",
      type: "select",
      options: ["Banquet Hall", "Home", "Resort", "Outdoor"],
    },
    {
      key: "cateringStyle",
      label: "Catering Style",
      type: "select",
      options: ["Buffet", "Sit-down", "Snacks Only"],
    },
    {
      key: "attireBudgetIncluded",
      label: "Attire Included in Budget?",
      type: "select",
      options: ["Yes", "No"],
    },
  ],
  "Family Trip": [
    {
      key: "destination",
      label: "Destination",
      type: "text",
      placeholder: "e.g., Jaipur, Udaipur, Himachal",
    },
    {
      key: "duration",
      label: "Duration (Days)",
      type: "number",
      placeholder: "e.g., 5",
    },
    {
      key: "travelMode",
      label: "Mode of Travel",
      type: "select",
      options: ["Flight", "Train", "Road Trip", "Mixed"],
    },
    {
      key: "accommodation",
      label: "Accommodation Type",
      type: "select",
      options: ["Hotel", "Resort", "Homestay", "Camping"],
    },
  ],
  "Official Trip": [
    {
      key: "destination",
      label: "Destination",
      type: "text",
      placeholder: "e.g., Bengaluru, Mumbai",
    },
    {
      key: "duration",
      label: "Duration (Days)",
      type: "number",
      placeholder: "e.g., 3",
    },
    {
      key: "travelMode",
      label: "Mode of Travel",
      type: "select",
      options: ["Flight", "Train", "Road", "Mixed"],
    },
    {
      key: "purpose",
      label: "Purpose",
      type: "text",
      placeholder: "e.g., Client visit, Conference",
    },
  ],
  Picnic: [
    {
      key: "destination",
      label: "Destination",
      type: "text",
      placeholder: "e.g., Botanical Garden, Lakefront",
    },
    {
      key: "tripType",
      label: "Trip Type",
      type: "select",
      options: ["Day Trip", "Overnight"],
    },
    {
      key: "travelMode",
      label: "Mode of Travel",
      type: "select",
      options: ["Car", "Bus", "Bike", "Walking"],
    },
  ],
  Festival: [
    {
      key: "festivalName",
      label: "Festival Name",
      type: "text",
      placeholder: "e.g., Diwali, Eid, Christmas",
    },
    {
      key: "celebrationType",
      label: "Celebration Type",
      type: "select",
      options: ["Home", "Community", "Both"],
    },
    {
      key: "ritualsIncluded",
      label: "Puja / Rituals Included?",
      type: "select",
      options: ["Yes", "No"],
    },
  ],
  Other: [],
};

// Trips/picnics are about travelers, not invitees — swap the label accordingly.
const GUEST_LABEL_OVERRIDES = {
  "Family Trip": "Member Count",
  "Official Trip": "Member Count",
  Picnic: "Member Count",
};

const guestFieldLabel = (type) => GUEST_LABEL_OVERRIDES[type] || "Guest Count";
const tagFor = (type) =>
  OCCASION_TYPES.find((t) => t.key === type)?.tag || "PLN";

const formatCurrency = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN")}`;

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

// ── Main OccasionPlanner ──────────────────────────────────────────
export default function OccasionPlanner() {
  const { width } = useWindowDimensions();
  const isCompact = width < 380;
  const isWide = width >= 768;

  const [view, setView] = useState("list"); // "list" | "form"
  const [editingId, setEditingId] = useState(null);
  const [occasions, setOccasions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const viewAnim = useRef(new Animated.Value(1)).current;

  const switchToView = (nextView, nextEditingId = editingId) => {
    viewAnim.stopAnimation();
    viewAnim.setValue(1);
    setEditingId(nextEditingId);
    setView(nextView);
  };

  const fetchOccasions = useCallback(async () => {
    try {
      setError("");
      const res = await getOccasions();
      setOccasions(res.data || []);
    } catch (err) {
      setError(err.message || "We couldn't load your occasion plans right now.");
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchOccasions().finally(() => setLoading(false));
  }, [fetchOccasions]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchOccasions();
    setRefreshing(false);
  };

  const openNewForm = () => switchToView("form", null);
  const openEditForm = (id) => switchToView("form", id);

  const handleDelete = (id, title) => {
    showAlert(
      "Delete Plan",
      `Remove "${title}"? This action cannot be undone.`,
      [
        { text: "Keep Plan", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteOccasion(id);
              fetchOccasions();
            } catch (err) {
              showAlert("Couldn't Delete", err.message || "Please try again.");
            }
          },
        },
      ]
    );
  };

  const handleSaved = () => {
    switchToView("list", null);
    fetchOccasions();
  };

  const handleCancelForm = () => {
    switchToView("list", null);
  };

  if (view === "form") {
    return (
      <Animated.View style={[styles.flex1, { opacity: viewAnim }]}>
        <OccasionForm
          occasion={
            editingId ? occasions.find((o) => o._id === editingId) : null
          }
          onSaved={handleSaved}
          onCancel={handleCancelForm}
          isCompact={isCompact}
          isWide={isWide}
        />
      </Animated.View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={C.surface} />

      {/* Top Header */}
      <View style={styles.topBar}>
        <View style={[styles.container, isWide && styles.containerWide]}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.headerTitle}>Occasion Planner</Text>
              <Text style={styles.headerMeta}>
                Event budgets, trips & meaningful moments
              </Text>
            </View>

            <PressScaleButton onPress={openNewForm} pressScale={0.95}>
              <View style={styles.btnPrimaryCompact}>
                <Text style={styles.btnPrimaryCompactText}>+ New Plan</Text>
              </View>
            </PressScaleButton>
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
        <Animated.View
          style={[
            styles.container,
            isWide && styles.containerWide,
            { opacity: viewAnim },
          ]}
        >
          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={C.primary} />
              <Text style={styles.stateText}>Loading your plans...</Text>
            </View>
          ) : error ? (
            <View style={styles.card}>
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
              <PressScaleButton onPress={fetchOccasions}>
                <View style={styles.btnPrimary}>
                  <Text style={styles.btnPrimaryText}>Try Again</Text>
                </View>
              </PressScaleButton>
            </View>
          ) : occasions.length === 0 ? (
            <View style={[styles.card, styles.emptyCard]}>
              <View style={styles.emptyBadge}>
                <Text style={styles.emptyBadgeText}>PLN</Text>
              </View>
              <Text style={styles.emptyTitle}>No Occasion Plans Yet</Text>
              <Text style={styles.emptyText}>
                Start a budget for a birthday, wedding, family trip, or festival
                so you know the total and per-person share upfront.
              </Text>
              <PressScaleButton
                onPress={openNewForm}
                style={{ width: "100%", maxWidth: 260, marginTop: 18 }}
              >
                <View style={styles.btnPrimary}>
                  <Text style={styles.btnPrimaryText}>Create First Plan</Text>
                </View>
              </PressScaleButton>
            </View>
          ) : (
            occasions.map((o) => {
              const activeDetails = o.details
                ? Object.entries(o.details)
                    .filter(
                      ([, v]) =>
                        v !== undefined && v !== null && String(v).trim() !== ""
                    )
                    .slice(0, 3)
                : [];

              return (
                <View
                  key={o._id}
                  style={[styles.card, isCompact && { padding: 16 }]}
                >
                  <View style={styles.planHeaderRow}>
                    <View style={styles.typeBadge}>
                      <Text style={styles.typeBadgeText}>
                        {tagFor(o.occasionType)}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.planName}>{o.title}</Text>
                      <Text style={styles.planType}>{o.occasionType}</Text>
                    </View>
                  </View>

                  {o.date ? (
                    <Text style={styles.planDate}>
                      Target Date:{" "}
                      <Text style={styles.planDateStrong}>
                        {new Date(o.date).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </Text>
                    </Text>
                  ) : null}

                  {activeDetails.length > 0 && (
                    <View style={styles.detailsBox}>
                      {activeDetails.map(([key, value]) => (
                        <Text key={key} style={styles.detailLine}>
                          {key
                            .replace(/([A-Z])/g, " $1")
                            .replace(/^./, (c) => c.toUpperCase())}
                          : <Text style={styles.detailVal}>{value}</Text>
                        </Text>
                      ))}
                    </View>
                  )}

                  {o.notes ? (
                    <Text style={styles.planNotePreview} numberOfLines={2}>
                      “{o.notes}”
                    </Text>
                  ) : null}

                  <View style={styles.divider} />

                  <View style={styles.planStatsRow}>
                    <Stat
                      label="Total Budget"
                      value={formatCurrency(o.totalBudget)}
                      highlight
                    />
                    <Stat
                      label={guestFieldLabel(o.occasionType)}
                      value={String(o.guestCount || 0)}
                      align="center"
                    />
                    <Stat
                      label={
                        GUEST_LABEL_OVERRIDES[o.occasionType]
                          ? "Per Member"
                          : "Per Head"
                      }
                      value={formatCurrency(Math.round(o.perHeadCost || 0))}
                      align="right"
                    />
                  </View>

                  <View style={styles.cardActions}>
                    <PressScaleButton
                      onPress={() => openEditForm(o._id)}
                      style={styles.flex1}
                    >
                      <View style={styles.btnSecondary}>
                        <Text style={styles.btnSecondaryText}>Edit</Text>
                      </View>
                    </PressScaleButton>

                    <PressScaleButton
                      onPress={() => handleDelete(o._id, o.title)}
                      style={styles.flex1}
                    >
                      <View style={styles.btnDangerOutline}>
                        <Text style={styles.btnDangerText}>Delete</Text>
                      </View>
                    </PressScaleButton>
                  </View>
                </View>
              );
            })
          )}
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ── Create / Edit Occasion Form ───────────────────────────────────
function OccasionForm({ occasion, onSaved, onCancel, isCompact, isWide }) {
  const isEdit = !!occasion;
  const [title, setTitle] = useState(occasion?.title || "");
  const [titleError, setTitleError] = useState("");
  const [occasionType, setOccasionType] = useState(
    occasion?.occasionType || "Birthday Party"
  );
  const [date, setDate] = useState(
    occasion?.date ? new Date(occasion.date).toISOString().split("T")[0] : ""
  );
  const [guestCount, setGuestCount] = useState(
    occasion?.guestCount?.toString() || ""
  );
  const [categories, setCategories] = useState(
    occasion?.categories?.length
      ? occasion.categories
      : [{ name: "", amount: "" }]
  );
  const [notes, setNotes] = useState(occasion?.notes || "");
  const [details, setDetails] = useState(occasion?.details || {});
  const [saving, setSaving] = useState(false);

  const totalBudget = categories.reduce(
    (sum, c) => sum + (parseFloat(c.amount) || 0),
    0
  );
  const guests = parseInt(guestCount, 10) || 0;
  const perHead = guests > 0 ? totalBudget / guests : 0;

  const updateDetail = (key, value) => {
    setDetails((prev) => ({ ...prev, [key]: value }));
  };

  const updateCategory = (index, field, value) => {
    const updated = [...categories];
    updated[index] = { ...updated[index], [field]: value };
    setCategories(updated);
  };

  const addCategory = () =>
    setCategories([...categories, { name: "", amount: "" }]);

  const removeCategory = (index) => {
    if (categories.length === 1) return;
    setCategories(categories.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (!title.trim()) {
      setTitleError("Give your plan a quick name so it's easy to spot.");
      return;
    }
    setTitleError("");

    const validCategories = categories
      .filter((c) => c.name.trim())
      .map((c) => ({
        name: c.name.trim(),
        amount: parseFloat(c.amount) || 0,
      }));

    const payload = {
      title: title.trim(),
      occasionType,
      date: date || undefined,
      guestCount: guests,
      categories: validCategories,
      notes: notes.trim(),
      details,
    };

    setSaving(true);
    try {
      if (isEdit) {
        await updateOccasion(occasion._id, payload);
      } else {
        await createOccasion(payload);
      }
      onSaved();
    } catch (err) {
      showAlert(
        "Couldn't Save Plan",
        err.message || "Something went wrong while saving. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={C.surface} />

      <View style={styles.topBar}>
        <View style={[styles.container, isWide && styles.containerWide]}>
          <View style={styles.headerRow}>
            <Text style={styles.headerTitle}>
              {isEdit ? "Edit Occasion Plan" : "New Occasion Plan"}
            </Text>
            <TouchableOpacity onPress={onCancel} activeOpacity={0.7}>
              <Text style={styles.cancelLink}>Cancel</Text>
            </TouchableOpacity>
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
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.container, isWide && styles.containerWide]}>
          {/* Basics Card */}
          <View style={[styles.card, isCompact && { padding: 16 }]}>
            <Text style={styles.sectionHeader}>Basics</Text>

            <Text style={styles.fieldLabel}>Plan Title</Text>
            <View
              style={[
                styles.inputWrap,
                titleError ? styles.inputWrapError : null,
              ]}
            >
              <TextInput
                style={styles.input}
                placeholder="e.g., Family Reunion, Goa Trip"
                placeholderTextColor={C.textMuted}
                value={title}
                onChangeText={(v) => {
                  setTitle(v);
                  if (titleError && v.trim()) setTitleError("");
                }}
              />
            </View>
            {titleError ? (
              <Text style={styles.inlineError}>{titleError}</Text>
            ) : null}

            <Text style={[styles.fieldLabel, { marginTop: 14 }]}>
              Occasion Type
            </Text>
            <View style={styles.typeGrid}>
              {OCCASION_TYPES.map((t) => {
                const selected = occasionType === t.key;
                return (
                  <TouchableOpacity
                    key={t.key}
                    activeOpacity={0.75}
                    style={[
                      styles.typeChip,
                      selected && styles.typeChipActive,
                    ]}
                    onPress={() => {
                      setOccasionType(t.key);
                      setDetails({});
                    }}
                  >
                    <Text
                      style={[
                        styles.typeChipText,
                        selected && styles.typeChipTextActive,
                      ]}
                    >
                      {t.key}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View
              style={[
                styles.twoColRow,
                isCompact && { flexDirection: "column" },
              ]}
            >
              <View style={styles.flex1}>
                <Text style={[styles.fieldLabel, { marginTop: 16 }]}>
                  Target Date
                </Text>
                <View style={styles.inputWrap}>
                  <TextInput
                    style={styles.input}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={C.textMuted}
                    value={date}
                    onChangeText={setDate}
                  />
                </View>
              </View>

              <View style={styles.flex1}>
                <Text style={[styles.fieldLabel, { marginTop: 16 }]}>
                  {guestFieldLabel(occasionType)}
                </Text>
                <View style={styles.inputWrap}>
                  <TextInput
                    style={styles.input}
                    placeholder={
                      GUEST_LABEL_OVERRIDES[occasionType] ? "e.g., 4" : "e.g., 50"
                    }
                    placeholderTextColor={C.textMuted}
                    keyboardType="numeric"
                    value={guestCount}
                    onChangeText={setGuestCount}
                  />
                </View>
              </View>
            </View>
          </View>

          {/* Type-Specific Details Card */}
          {QUESTION_SETS[occasionType]?.length > 0 && (
            <View style={[styles.card, isCompact && { padding: 16 }]}>
              <Text style={styles.sectionHeader}>{occasionType} Details</Text>
              {QUESTION_SETS[occasionType].map((q) => (
                <View key={q.key} style={{ marginBottom: 14 }}>
                  <Text style={styles.fieldLabel}>{q.label}</Text>
                  {q.type === "select" ? (
                    <View style={styles.optionRow}>
                      {q.options.map((opt) => {
                        const active = details[q.key] === opt;
                        return (
                          <TouchableOpacity
                            key={opt}
                            activeOpacity={0.75}
                            style={[
                              styles.optionChip,
                              active && styles.optionChipActive,
                            ]}
                            onPress={() => updateDetail(q.key, opt)}
                          >
                            <Text
                              style={[
                                styles.optionChipText,
                                active && styles.optionChipTextActive,
                              ]}
                            >
                              {opt}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ) : (
                    <View style={styles.inputWrap}>
                      <TextInput
                        style={styles.input}
                        placeholder={q.placeholder || ""}
                        placeholderTextColor={C.textMuted}
                        keyboardType={q.type === "number" ? "numeric" : "default"}
                        value={details[q.key]?.toString() || ""}
                        onChangeText={(v) => updateDetail(q.key, v)}
                      />
                    </View>
                  )}
                </View>
              ))}
            </View>
          )}

          {/* Budget Categories Card */}
          <View style={[styles.card, isCompact && { padding: 16 }]}>
            <Text style={styles.sectionHeader}>Budget Breakdown</Text>

            {categories.map((c, i) => (
              <View key={i} style={styles.categoryRow}>
                <View style={[styles.inputWrap, { flex: 1.6 }]}>
                  <TextInput
                    style={styles.input}
                    placeholder="Category (e.g., Venue, Food)"
                    placeholderTextColor={C.textMuted}
                    value={c.name}
                    onChangeText={(v) => updateCategory(i, "name", v)}
                  />
                </View>

                <View style={[styles.inputWrap, { flex: 1 }]}>
                  <Text style={styles.prefix}>₹</Text>
                  <TextInput
                    style={[styles.input, styles.numInput]}
                    placeholder="0"
                    placeholderTextColor={C.textMuted}
                    keyboardType="numeric"
                    value={c.amount?.toString() ?? ""}
                    onChangeText={(v) => updateCategory(i, "amount", v)}
                  />
                </View>

                {categories.length > 1 && (
                  <TouchableOpacity
                    onPress={() => removeCategory(i)}
                    style={styles.removeBtn}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.removeBtnText}>✕</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}

            <TouchableOpacity
              style={styles.addLineBtn}
              onPress={addCategory}
              activeOpacity={0.75}
            >
              <Text style={styles.addLineBtnText}>+ Add Category</Text>
            </TouchableOpacity>

            <View style={styles.divider} />

            <View style={styles.metricsGrid}>
              <View style={styles.metricBox}>
                <Text style={styles.metricLabel}>Estimated Total</Text>
                <Text style={styles.metricValuePrimary}>
                  {formatCurrency(totalBudget)}
                </Text>
              </View>

              <View style={styles.metricBox}>
                <Text style={styles.metricLabel}>
                  {GUEST_LABEL_OVERRIDES[occasionType]
                    ? "Cost / Member"
                    : "Cost / Guest"}
                </Text>
                <Text style={styles.metricValue}>
                  {guests > 0 ? formatCurrency(Math.round(perHead)) : "—"}
                </Text>
              </View>
            </View>
          </View>

          {/* Notes Card */}
          <View style={[styles.card, isCompact && { padding: 16 }]}>
            <Text style={styles.fieldLabel}>Notes (Optional)</Text>
            <View style={[styles.inputWrap, styles.notesWrap]}>
              <TextInput
                style={[styles.input, styles.notesInput]}
                placeholder="Vendors, booking reminders, or how you're splitting costs..."
                placeholderTextColor={C.textMuted}
                multiline
                value={notes}
                onChangeText={setNotes}
              />
            </View>
          </View>

          <PressScaleButton
            onPress={handleSave}
            disabled={saving}
            style={{ marginTop: 4 }}
          >
            <View style={[styles.btnPrimary, saving && { opacity: 0.65 }]}>
              {saving ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.btnPrimaryText}>
                  {isEdit ? "Update Occasion Plan" : "Save Occasion Plan"}
                </Text>
              )}
            </View>
          </PressScaleButton>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ── Metric Stat Cell ──────────────────────────────────────────────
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
    paddingVertical: 12,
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
  cancelLink: {
    fontSize: 14,
    fontWeight: "600",
    color: C.textSub,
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

  // Empty & Error
  emptyCard: {
    alignItems: "center",
    paddingVertical: 32,
  },
  emptyBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: C.primaryLight,
    borderWidth: 1,
    borderColor: C.primaryBorder,
    marginBottom: 12,
  },
  emptyBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: C.primary,
    letterSpacing: 0.6,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: C.text,
    marginBottom: 6,
  },
  emptyText: {
    fontSize: 13,
    color: C.textSub,
    textAlign: "center",
    lineHeight: 19,
    maxWidth: 360,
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
    textAlign: "center",
  },
  inlineError: {
    color: C.danger,
    fontSize: 12,
    fontWeight: "500",
    marginTop: 6,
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
  sectionHeader: {
    fontSize: 15,
    fontWeight: "700",
    color: C.text,
    marginBottom: 14,
  },

  // Occasion Card
  planHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 10,
  },
  typeBadge: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: C.primaryLight,
    borderWidth: 1,
    borderColor: C.primaryBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: C.primary,
    letterSpacing: 0.4,
  },
  planName: {
    fontSize: 16,
    fontWeight: "700",
    color: C.text,
    letterSpacing: -0.2,
  },
  planType: {
    fontSize: 12,
    color: C.textSub,
    marginTop: 2,
    fontWeight: "500",
  },
  planDate: {
    fontSize: 12,
    color: C.textSub,
    fontWeight: "500",
    marginBottom: 10,
  },
  planDateStrong: {
    color: C.text,
    fontWeight: "600",
  },
  detailsBox: {
    backgroundColor: C.surfaceMuted,
    borderRadius: 10,
    padding: 10,
    gap: 3,
    marginBottom: 4,
  },
  detailLine: {
    fontSize: 12,
    color: C.textSub,
  },
  detailVal: {
    color: C.text,
    fontWeight: "600",
  },
  planNotePreview: {
    fontSize: 13,
    color: C.textSub,
    fontStyle: "italic",
    marginTop: 8,
    lineHeight: 18,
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
    fontSize: 11,
    fontWeight: "600",
    color: C.textMuted,
    marginBottom: 3,
  },
  statValue: {
    fontSize: 15,
    fontWeight: "700",
    color: C.text,
    fontVariant: ["tabular-nums"],
  },
  cardActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
  },

  // Form Controls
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
    paddingHorizontal: 12,
    height: 46,
  },
  inputWrapError: {
    borderColor: C.danger,
    backgroundColor: C.dangerBg,
  },
  prefix: {
    fontSize: 15,
    fontWeight: "600",
    color: C.textSub,
    marginRight: 6,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontWeight: "500",
    color: C.text,
    ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
  },
  numInput: {
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  notesWrap: {
    height: 88,
    alignItems: "flex-start",
    paddingVertical: 10,
  },
  notesInput: {
    height: "100%",
    textAlignVertical: "top",
  },
  twoColRow: {
    flexDirection: "row",
    gap: 12,
  },

  typeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  typeChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  typeChipActive: {
    backgroundColor: C.primaryLight,
    borderColor: C.primary,
  },
  typeChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: C.textSub,
  },
  typeChipTextActive: {
    color: C.primary,
    fontWeight: "700",
  },

  optionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  optionChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  optionChipActive: {
    backgroundColor: C.primaryLight,
    borderColor: C.primary,
  },
  optionChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: C.textSub,
  },
  optionChipTextActive: {
    color: C.primary,
    fontWeight: "700",
  },

  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  removeBtn: {
    width: 36,
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.dangerBorder,
    backgroundColor: C.dangerBg,
    alignItems: "center",
    justifyContent: "center",
  },
  removeBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: C.danger,
  },
  addLineBtn: {
    alignSelf: "flex-start",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: C.primaryLight,
    borderWidth: 1,
    borderColor: C.primaryBorder,
    marginTop: 2,
  },
  addLineBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: C.primary,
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

  // Buttons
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
  btnPrimaryCompact: {
    backgroundColor: C.primary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  btnPrimaryCompactText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#FFFFFF",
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
  btnDangerOutline: {
    height: 42,
    borderRadius: 10,
    backgroundColor: C.dangerBg,
    borderWidth: 1,
    borderColor: C.dangerBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  btnDangerText: {
    fontSize: 13,
    fontWeight: "600",
    color: C.danger,
  },
});