import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as Notifications from "expo-notifications";
import {
  Bell,
  Camera,
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  FileText,
  HeartPulse,
  ImagePlus,
  LineChart,
  LogOut,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2
} from "lucide-react-native";
import { API_URL, apiFetch, getToken, setToken } from "./src/api/client";
import { colors, styles } from "./src/theme/styles";

type Tab = "today" | "photos" | "insights" | "routines" | "reports" | "settings";

interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  ageRange?: string | null;
  skinToneDescription?: string | null;
  eczemaHistorySummary?: string | null;
  clinicianDiagnosisStatus?: string | null;
}

interface SkinZone {
  id: string;
  name: string;
  bodyRegion: string | null;
}

interface TimelineItem {
  id: string;
  type: string;
  occurredAt: string;
  skinZoneId: string | null;
  title: string;
  summary: string;
  payload: any;
}

interface Insight {
  id: string;
  title: string;
  summary: string;
  confidence: string;
  evidenceType: string;
  medicalSourceIds: string[];
  promptKey?: string | null;
  promptVersion?: string | null;
  promptHash?: string | null;
  relatedPhotoIds: string[];
  relatedCheckInIds: string[];
  userFeedback: "useful" | "not_useful" | "inaccurate" | null;
}

interface Routine {
  id: string;
  name: string;
  routineType: string;
  reminderEnabled?: boolean;
  reminderTime?: string | null;
  steps: Array<{
    id: string;
    productId: string | null;
    actionLabel: string;
    skinZoneId: string | null;
    frequency: string | null;
    clinicianInstructionNote: string | null;
  }>;
}

interface RoutineDraftStep {
  clientId: string;
  productId: string | null;
  actionLabel: string;
  skinZoneId: string | null;
  frequency: string;
  clinicianInstructionNote: string;
}

interface Product {
  id: string;
  name: string;
  brand: string | null;
  productType: string;
  fragranceFree: boolean | null;
  prescription: boolean;
  activeIngredient: string | null;
  ingredientText: string | null;
  startedAt: string | null;
  stoppedAt: string | null;
  zoneIdsUsed: string[];
  patchTestResult: string | null;
  notes: string | null;
}

interface PhotoComparison {
  id: string;
  photoEntryId: string;
  comparisonPhotoEntryId: string | null;
  summary: string;
  visualChangeJson?: any;
  confidence: string;
  comparisonType: string;
}

type PhotoComparisonRequestType = "previous_photo" | "baseline_photo" | "manual_reference" | "similar_flare" | "product_change" | "routine_change";

interface Consent {
  id: string;
  consentType: string;
  granted: boolean;
  consentVersion: string;
}

interface ReminderPreference {
  id: string;
  reminderType: "check_in" | "routine";
  label: string;
  hour: number;
  minute: number;
  enabled: boolean;
  routineId: string | null;
  skinZoneId: string | null;
}

interface KnownTrigger {
  id: string;
  triggerType: (typeof KNOWN_TRIGGER_OPTIONS)[number][0];
  label: string;
  notes: string | null;
  active: boolean;
}

interface MedicalSource {
  id: string;
  sourceName: string;
  organization: string;
}

interface DermReport {
  id: string;
  startDate: string;
  endDate: string;
  includedZoneIds: string[];
  includedSections: string[];
  pdfUrl: string | null;
  promptKey?: string | null;
  promptVersion?: string | null;
  promptHash?: string | null;
  generatedAt: string;
}

const CHECK_IN_TYPE_OPTIONS = [
  ["daily", "Daily"],
  ["flare", "Flare"],
  ["itch_moment", "Itch"],
  ["product_reaction", "Reaction"]
] as const;

const SEVERITY_OPTIONS = ["none", "mild", "moderate", "severe"] as const;
const PHOTO_QUALITY_OPTIONS = ["good", "acceptable", "poor"] as const;
const SUN_EXPOSURE_OPTIONS = ["none", "light", "moderate", "heavy"] as const;
const SHOWER_TEMPERATURE_OPTIONS = ["cool", "warm", "hot"] as const;
const PRODUCT_TYPE_OPTIONS = [
  ["moisturizer", "Moisturizer"],
  ["cleanser", "Cleanser"],
  ["sunscreen", "Sunscreen"],
  ["shampoo", "Shampoo"],
  ["conditioner", "Conditioner"],
  ["detergent", "Detergent"],
  ["prescription_topical", "Prescription topical"],
  ["other", "Other"]
] as const;
const ROUTINE_TYPE_OPTIONS = [
  ["morning", "Morning"],
  ["night", "Night"],
  ["post_shower", "Post-shower"],
  ["post_workout", "Post-workout"],
  ["flare", "Flare"],
  ["custom", "Custom"]
] as const;
const ITCH_INTERVENTION_OPTIONS = [
  ["hands_off_timer", "Hands-off"],
  ["cold_compress", "Cold compress"],
  ["moisturizer", "Moisturizer"],
  ["breathing", "Breathing"]
] as const;
const REPORT_SECTION_OPTIONS = [
  ["photos", "Photos"],
  ["check_ins", "Symptoms"],
  ["products", "Products"],
  ["routines", "Routines"],
  ["insights", "Insights"],
  ["medical_sources", "Sources"]
] as const;
const KNOWN_TRIGGER_OPTIONS = [
  ["sweat", "Sweat"],
  ["heat", "Heat"],
  ["sun", "Sun"],
  ["stress", "Stress"],
  ["low_sleep", "Low sleep"],
  ["alcohol", "Alcohol"],
  ["diet", "Diet"],
  ["fragrance", "Fragrance"],
  ["detergent", "Detergent"],
  ["skincare", "Skincare"],
  ["hair_products", "Hair products"],
  ["weather", "Weather"],
  ["dust", "Dust"],
  ["pets", "Pets"],
  ["other", "Other"]
] as const;

function optionalDateIso(value: string, label: string) {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    Alert.alert("Invalid date", `${label} must use YYYY-MM-DD.`);
    return null;
  }

  return `${trimmed}T12:00:00.000Z`;
}

function toggleStringId(current: string[], id: string) {
  return current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
}

function photoQualityGuidance(lightingQuality: string, blurQuality: string, angleQuality: string) {
  const guidance: string[] = [];
  if (lightingQuality === "poor") guidance.push("Use brighter, even lighting before saving.");
  if (blurQuality === "poor") guidance.push("Hold still and retake if the skin area looks blurry.");
  if (angleQuality === "poor") guidance.push("Match your previous distance and angle for this zone.");
  if (guidance.length === 0) guidance.push("Keep the same distance, framing, and lighting each time.");
  return guidance;
}

function shouldWarnPhotoQuality(lightingQuality: string, blurQuality: string, angleQuality: string) {
  return [lightingQuality, blurQuality, angleQuality].includes("poor");
}

function photoComparisonLabel(comparisonType: string) {
  switch (comparisonType) {
    case "baseline_start":
      return "Baseline start";
    case "baseline_photo":
      return "Baseline";
    case "manual_reference":
      return "Selected reference";
    case "similar_flare":
      return "Similar flare";
    case "product_change":
      return "Product change";
    case "routine_change":
      return "Routine log";
    case "previous_photo":
    default:
      return "Previous photo";
  }
}

function averageSymptomScore(payload: any) {
  const values = [
    payload?.symptomItchScore,
    payload?.symptomDrynessScore,
    payload?.symptomInflammationScore,
    payload?.symptomPainBurningScore
  ].filter((value): value is number => typeof value === "number");

  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function photoSymptomMarker(current: TimelineItem, previous?: TimelineItem) {
  const currentAverage = averageSymptomScore(current.payload);
  const previousAverage = averageSymptomScore(previous?.payload);
  if (currentAverage == null || previousAverage == null) return null;

  const delta = Math.round((currentAverage - previousAverage) * 10) / 10;
  if (Math.abs(delta) < 1) return "Symptom marker: broadly stable compared with previous capture.";
  return delta > 0
    ? `Symptom marker: higher than previous capture by ${delta}.`
    : `Symptom marker: lower than previous capture by ${Math.abs(delta)}.`;
}

function photoComparisonMarker(comparisons: PhotoComparison[]) {
  const comparison = comparisons.find((item) => item.comparisonType === "previous_photo") ?? comparisons.find((item) => item.comparisonType === "baseline_photo") ?? comparisons[0];
  if (!comparison) return null;

  const changedFields = comparison.visualChangeJson?.changedFields;
  if (Array.isArray(changedFields)) {
    if (changedFields.length === 0) return `${photoComparisonLabel(comparison.comparisonType)} marker: tracked visual fields look broadly stable.`;
    return `${photoComparisonLabel(comparison.comparisonType)} marker: ${changedFields.length} tracked visual field${changedFields.length === 1 ? "" : "s"} changed.`;
  }

  if (comparison.comparisonType === "baseline_start") return "Baseline marker: first saved photo for this zone.";
  return `${photoComparisonLabel(comparison.comparisonType)} marker: comparison saved.`;
}

function timelineItemMatchesZone(item: TimelineItem, zoneId?: string) {
  if (!zoneId) return true;
  if (item.skinZoneId === zoneId) return true;

  if (item.type === "product_usage") {
    const zoneIdsUsed = item.payload?.product?.zoneIdsUsed;
    return Array.isArray(zoneIdsUsed) && (zoneIdsUsed.length === 0 || zoneIdsUsed.includes(zoneId));
  }

  if (item.type === "routine_completion") {
    const steps = item.payload?.routine?.steps ?? [];
    return Array.isArray(steps) && steps.some((step) => !step.skinZoneId || step.skinZoneId === zoneId);
  }

  return false;
}

function timelineEventLabel(item: TimelineItem) {
  switch (item.type) {
    case "photo":
      return "Photo";
    case "check_in":
      return "Check-in";
    case "itch_event":
      return "Itch";
    case "product_usage":
      return "Product";
    case "routine_completion":
      return "Routine";
    default:
      return item.title;
  }
}

function formatShortDate(value: string | Date | null | undefined) {
  if (!value) return "No date";
  return new Date(value).toLocaleDateString();
}

function reportPreviewIncludes(preview: any, sectionKey: string) {
  const sections = preview?.report?.includedSections ?? [];
  return sections.length === 0 || sections.includes(sectionKey);
}

function reportAnnotation(preview: any, sectionKey: string) {
  return (preview?.sections?.annotations ?? []).find((annotation: any) => annotation.sectionKey === sectionKey);
}

function readableTrendField(field: string) {
  return field
    .replace("Score", "")
    .replace(/([A-Z])/g, " $1")
    .trim()
    .toLowerCase();
}

function draftStepId() {
  return `step-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function ReportPreviewSection({
  title,
  sectionKey,
  preview,
  children
}: {
  title: string;
  sectionKey: string;
  preview: any;
  children: React.ReactNode;
}) {
  if (!reportPreviewIncludes(preview, sectionKey)) return null;
  const annotation = reportAnnotation(preview, sectionKey);
  return (
    <View style={styles.pill}>
      <Text style={styles.label}>
        {title}
        {annotation?.hidden ? " · hidden from PDF" : ""}
      </Text>
      {annotation?.replacementText ? <Text style={styles.subheading}>{annotation.replacementText}</Text> : null}
      {annotation?.note ? <Text style={styles.small}>Review note: {annotation.note}</Text> : null}
      {children}
    </View>
  );
}

function IconButton({
  label,
  icon,
  onPress,
  variant = "primary",
  disabled = false
}: {
  label: string;
  icon?: React.ReactNode;
  onPress: () => void;
  variant?: "primary" | "secondary";
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={[variant === "primary" ? styles.button : styles.secondaryButton, disabled ? { opacity: 0.55 } : null]}
    >
      {icon}
      <Text style={variant === "primary" ? styles.buttonText : styles.secondaryButtonText}>{label}</Text>
    </Pressable>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType = "default"
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: "default" | "numeric" | "email-address";
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize={keyboardType === "email-address" ? "none" : "sentences"}
      />
    </View>
  );
}

function AuthScreen({ onSession }: { onSession: (user: SessionUser) => void }) {
  const [mode, setMode] = useState<"register" | "login">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [safetyAcknowledgement, setSafetyAcknowledgement] = useState(false);
  const [photoStorageConsent, setPhotoStorageConsent] = useState(false);
  const [aiPhotoAnalysisConsent, setAiPhotoAnalysisConsent] = useState(false);
  const [aiInsightGenerationConsent, setAiInsightGenerationConsent] = useState(true);
  const [reportGenerationConsent, setReportGenerationConsent] = useState(true);
  const [loading, setLoading] = useState(false);

  async function submit() {
    try {
      if (mode === "register" && (!safetyAcknowledgement || !photoStorageConsent)) {
        Alert.alert("Consent needed", "Confirm the safety boundary and photo storage consent before creating your account.");
        return;
      }
      setLoading(true);
      const response = await apiFetch<{ token: string; user: SessionUser }>(
        mode === "register" ? "/auth/register" : "/auth/login",
        {
          method: "POST",
          body: JSON.stringify(
            mode === "register"
              ? {
                  name,
                  email,
                  password,
                  safetyAcknowledgement,
                  photoStorageConsent,
                  aiPhotoAnalysisConsent,
                  aiInsightGenerationConsent,
                  reportGenerationConsent
                }
              : { email, password }
          )
        }
      );
      await setToken(response.token);
      onSession(response.user);
    } catch (error) {
      Alert.alert("Sign in failed", error instanceof Error ? error.message : "Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.container, { paddingTop: 64 }]}>
      <View style={{ gap: 8 }}>
        <Text style={styles.title}>MySkin</Text>
        <Text style={styles.subheading}>
          Build a private photo-first skin timeline, pair it with check-ins, and let the app turn your history into careful tracking insights.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>{mode === "register" ? "Start tracking" : "Welcome back"}</Text>
        {mode === "register" ? <Field label="Name" value={name} onChangeText={setName} placeholder="Dhruv" /> : null}
        <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" placeholder="you@example.com" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry placeholder="At least 8 characters" />
        <Text style={styles.small}>
          MySkin is for personal tracking and clinician prep. It does not diagnose, prescribe, or replace medical care.
        </Text>
        {mode === "register" ? (
          <View style={{ gap: 10 }}>
            {[
              ["Safety acknowledgement", "I understand MySkin is not a diagnosis, treatment plan, or replacement for medical care.", safetyAcknowledgement, setSafetyAcknowledgement],
              ["Photo storage", "Store my skin photos so MySkin can build my private timeline.", photoStorageConsent, setPhotoStorageConsent],
              ["AI photo analysis", "Allow optional AI visual observations when I choose to analyze a photo.", aiPhotoAnalysisConsent, setAiPhotoAnalysisConsent],
              ["Insight generation", "Allow structured insight cards from my logged history.", aiInsightGenerationConsent, setAiInsightGenerationConsent],
              ["Report generation", "Allow dermatologist-prep report creation from my saved history.", reportGenerationConsent, setReportGenerationConsent]
            ].map(([label, description, value, setter]) => (
              <View key={label as string} style={[styles.row, { alignItems: "flex-start", justifyContent: "space-between" }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>{label as string}</Text>
                  <Text style={styles.small}>{description as string}</Text>
                </View>
                <Switch value={value as boolean} onValueChange={setter as (next: boolean) => void} />
              </View>
            ))}
          </View>
        ) : null}
        <IconButton
          label={loading ? "Working" : mode === "register" ? "Create account" : "Log in"}
          icon={loading ? <ActivityIndicator color="#fff" /> : <HeartPulse color="#fff" size={18} />}
          onPress={submit}
          disabled={loading}
        />
        <IconButton
          label={mode === "register" ? "I already have an account" : "Create a new account"}
          variant="secondary"
          onPress={() => setMode(mode === "register" ? "login" : "register")}
        />
      </View>
    </ScrollView>
  );
}

export default function App() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    apiFetch<{ user: SessionUser }>("/me")
      .then((response) => setUser(response.user))
      .catch(() => setUser(null))
      .finally(() => setBooting(false));
  }, []);

  if (booting) {
    return (
      <View style={[styles.screen, { alignItems: "center", justifyContent: "center" }]}>
        <ActivityIndicator color={colors.teal} />
      </View>
    );
  }

  if (!user) return <AuthScreen onSession={setUser} />;

  return <MainApp user={user} setUser={setUser} onLogout={() => setUser(null)} />;
}

function MainApp({
  user,
  setUser,
  onLogout
}: {
  user: SessionUser;
  setUser: (user: SessionUser | null) => void;
  onLogout: () => void;
}) {
  const [tab, setTab] = useState<Tab>("today");
  const [zones, setZones] = useState<SkinZone[]>([]);
  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [insights, setInsights] = useState<Insight[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [photoComparisons, setPhotoComparisons] = useState<PhotoComparison[]>([]);
  const [reminders, setReminders] = useState<ReminderPreference[]>([]);
  const [knownTriggers, setKnownTriggers] = useState<KnownTrigger[]>([]);
  const [medicalSources, setMedicalSources] = useState<MedicalSource[]>([]);
  const [consents, setConsents] = useState<Consent[]>([]);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const selectedZone = useMemo(() => zones.find((zone) => zone.id === selectedZoneId) ?? zones[0], [zones, selectedZoneId]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [
        nextMe,
        nextZones,
        nextTimeline,
        nextInsights,
        nextRoutines,
        nextProducts,
        nextPhotoComparisons,
        nextReminders,
        nextKnownTriggers,
        nextMedicalSources
      ] = await Promise.all([
        apiFetch<{ user: SessionUser; consents: Consent[] }>("/me"),
        apiFetch<SkinZone[]>("/skin-zones"),
        apiFetch<TimelineItem[]>("/timeline"),
        apiFetch<Insight[]>("/insights"),
        apiFetch<Routine[]>("/routines"),
        apiFetch<Product[]>("/products"),
        apiFetch<PhotoComparison[]>("/photo-comparisons"),
        apiFetch<ReminderPreference[]>("/reminder-preferences"),
        apiFetch<KnownTrigger[]>("/known-triggers"),
        apiFetch<MedicalSource[]>("/medical-sources")
      ]);
      setUser(nextMe.user);
      setConsents(nextMe.consents);
      setZones(nextZones);
      setTimeline(nextTimeline);
      setInsights(nextInsights);
      setRoutines(nextRoutines);
      setProducts(nextProducts);
      setPhotoComparisons(nextPhotoComparisons);
      setReminders(nextReminders);
      setKnownTriggers(nextKnownTriggers);
      setMedicalSources(nextMedicalSources);
      setSelectedZoneId((current) => current ?? nextZones[0]?.id ?? null);
    } catch (error) {
      Alert.alert("Could not refresh", error instanceof Error ? error.message : "Try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function logout() {
    await setToken(null);
    onLogout();
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.container, { paddingTop: 54, paddingBottom: 32 }]}>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>MySkin</Text>
            <Text style={styles.subheading}>{user.name ? `${user.name}'s` : "Your"} continuous skin timeline</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Log out" onPress={logout} style={styles.secondaryButton}>
            <LogOut color={colors.ink} size={18} />
          </Pressable>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.wrapRow}>
          {([
            ["today", "Today"],
            ["photos", "Photos"],
            ["insights", "Insights"],
            ["routines", "Routines"],
            ["reports", "Reports"],
            ["settings", "Settings"]
          ] as Array<[Tab, string]>).map(([key, label]) => (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === key }}
              style={[styles.tab, tab === key ? styles.activeTab : null]}
              onPress={() => setTab(key)}
            >
              <Text style={tab === key ? styles.activeTabText : styles.tabText}>{label}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {loading ? <ActivityIndicator color={colors.teal} /> : null}

        {tab === "today" ? (
          <TodayTab
            zones={zones}
            selectedZone={selectedZone}
            setSelectedZoneId={setSelectedZoneId}
            refresh={refresh}
            timeline={timeline}
            insights={insights}
            routines={routines}
            photoComparisons={photoComparisons}
            setTab={setTab}
            hasProfileContext={Boolean(user.ageRange || user.skinToneDescription || user.eczemaHistorySummary || user.clinicianDiagnosisStatus)}
            reminderCount={reminders.filter((reminder) => reminder.enabled).length}
            knownTriggers={knownTriggers}
          />
        ) : null}
        {tab === "photos" ? (
          <PhotosTab
            zones={zones}
            selectedZone={selectedZone}
            setSelectedZoneId={setSelectedZoneId}
            timeline={timeline}
            refresh={refresh}
            consents={consents}
            comparisons={photoComparisons}
          />
        ) : null}
        {tab === "insights" ? <InsightsTab insights={insights} medicalSources={medicalSources} refresh={refresh} /> : null}
        {tab === "routines" ? <RoutinesTab routines={routines} products={products} zones={zones} reminders={reminders} refresh={refresh} /> : null}
        {tab === "reports" ? <ReportsTab zones={zones} /> : null}
        {tab === "settings" ? (
          <SettingsTab
            user={user}
            consents={consents}
            zones={zones}
            knownTriggers={knownTriggers}
            refresh={refresh}
            onLogout={logout}
            setUser={setUser}
          />
        ) : null}
      </ScrollView>
    </View>
  );
}

function ZonePicker({
  zones,
  selectedZone,
  setSelectedZoneId
}: {
  zones: SkinZone[];
  selectedZone?: SkinZone;
  setSelectedZoneId: (id: string) => void;
}) {
  return (
    <View style={styles.wrapRow}>
      {zones.map((zone) => (
        <Pressable
          key={zone.id}
          accessibilityRole="button"
          accessibilityLabel={`Select ${zone.name}`}
          onPress={() => setSelectedZoneId(zone.id)}
          style={[styles.tab, selectedZone?.id === zone.id ? styles.activeTab : null]}
        >
          <Text style={selectedZone?.id === zone.id ? styles.activeTabText : styles.tabText}>{zone.name}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function ChecklistRow({ done, label }: { done: boolean; label: string }) {
  return (
    <View style={styles.row}>
      <CheckCircle2 color={done ? colors.teal : colors.muted} size={18} />
      <Text style={done ? styles.subheading : styles.small}>{label}</Text>
    </View>
  );
}

function TodayTab({
  zones,
  selectedZone,
  setSelectedZoneId,
  refresh,
  timeline,
  insights,
  routines,
  photoComparisons,
  setTab,
  hasProfileContext,
  reminderCount,
  knownTriggers
}: {
  zones: SkinZone[];
  selectedZone?: SkinZone;
  setSelectedZoneId: (id: string) => void;
  refresh: () => Promise<void>;
  timeline: TimelineItem[];
  insights: Insight[];
  routines: Routine[];
  photoComparisons: PhotoComparison[];
  setTab: (tab: Tab) => void;
  hasProfileContext: boolean;
  reminderCount: number;
  knownTriggers: KnownTrigger[];
}) {
  const [checkInType, setCheckInType] = useState<(typeof CHECK_IN_TYPE_OPTIONS)[number][0]>("daily");
  const [itch, setItch] = useState("4");
  const [dryness, setDryness] = useState("4");
  const [inflammation, setInflammation] = useState("3");
  const [note, setNote] = useState("");
  const [loggedAtDate, setLoggedAtDate] = useState("");
  const [showDetails, setShowDetails] = useState(false);
  const [attachLatestPhoto, setAttachLatestPhoto] = useState(false);
  const [painBurning, setPainBurning] = useState("");
  const [scratchingTouching, setScratchingTouching] = useState("");
  const [stress, setStress] = useState("");
  const [sleepQuality, setSleepQuality] = useState("");
  const [sleepImpact, setSleepImpact] = useState(false);
  const [workoutSweat, setWorkoutSweat] = useState(false);
  const [alcohol, setAlcohol] = useState(false);
  const [newProductUsed, setNewProductUsed] = useState(false);
  const [fragranceExposure, setFragranceExposure] = useState(false);
  const [bleedingLevel, setBleedingLevel] = useState("none");
  const [weepingOozingLevel, setWeepingOozingLevel] = useState("none");
  const [crackingLevel, setCrackingLevel] = useState("none");
  const [flakingLevel, setFlakingLevel] = useState("none");
  const [eyeAreaInvolved, setEyeAreaInvolved] = useState(false);
  const [rapidSpreading, setRapidSpreading] = useState(false);
  const [feverOrSystemicSymptoms, setFeverOrSystemicSymptoms] = useState(false);
  const [crustingLevel, setCrustingLevel] = useState("none");
  const [infectionLikeDescription, setInfectionLikeDescription] = useState("");
  const [sunExposure, setSunExposure] = useState("none");
  const [showerTemperature, setShowerTemperature] = useState("warm");
  const [dietNote, setDietNote] = useState("");
  const [weatherNote, setWeatherNote] = useState("");
  const [zoneNote, setZoneNote] = useState("");
  const [selectedKnownTriggerIds, setSelectedKnownTriggerIds] = useState<string[]>([]);
  const [itchEmergencyStartedAt, setItchEmergencyStartedAt] = useState<Date | null>(null);
  const [itchEmergencyBefore, setItchEmergencyBefore] = useState<number | null>(null);
  const [itchTimerSecondsLeft, setItchTimerSecondsLeft] = useState(120);
  const [itchAfter, setItchAfter] = useState("");
  const [itchScratched, setItchScratched] = useState(false);
  const [itchIntervention, setItchIntervention] = useState<(typeof ITCH_INTERVENTION_OPTIONS)[number][0]>("hands_off_timer");
  const [itchContextNote, setItchContextNote] = useState("");
  const hasPhoto = timeline.some((item) => item.type === "photo");
  const hasCheckIn = timeline.some((item) => item.type === "check_in");
  const showGuide = !hasPhoto || !hasCheckIn || !hasProfileContext || reminderCount === 0;
  const activeKnownTriggers = useMemo(() => knownTriggers.filter((trigger) => trigger.active), [knownTriggers]);
  const activeFlareZones = useMemo(() => {
    const zoneNames = new Map(zones.map((zone) => [zone.id, zone.name]));
    const recentWindowStart = Date.now() - 14 * 24 * 60 * 60 * 1000;
    const byZone = new Map<string, { zoneId: string; zoneName: string; maxScore: number; occurredAt: string }>();

    timeline.forEach((item) => {
      if (item.type !== "check_in") return;
      const occurredAtMs = Date.parse(item.occurredAt);
      if (Number.isNaN(occurredAtMs) || occurredAtMs < recentWindowStart) return;

      const payload = item.payload ?? {};
      const zoneEntries =
        Array.isArray(payload.zones) && payload.zones.length
          ? payload.zones
          : item.skinZoneId
            ? [{ skinZoneId: item.skinZoneId, itchScore: payload.itchScore, drynessScore: payload.drynessScore, inflammationScore: payload.inflammationScore }]
            : [];

      zoneEntries.forEach((zoneEntry: any) => {
        const zoneId = zoneEntry.skinZoneId ?? item.skinZoneId;
        if (!zoneId) return;
        const scores = [zoneEntry.itchScore, zoneEntry.inflammationScore, zoneEntry.drynessScore, payload.itchScore, payload.inflammationScore]
          .filter((score) => typeof score === "number") as number[];
        if (scores.length === 0) return;
        const maxScore = Math.max(...scores);
        if (maxScore < 6) return;

        const existing = byZone.get(zoneId);
        if (!existing || maxScore > existing.maxScore || Date.parse(existing.occurredAt) < occurredAtMs) {
          byZone.set(zoneId, {
            zoneId,
            zoneName: zoneNames.get(zoneId) ?? "Tracked zone",
            maxScore,
            occurredAt: item.occurredAt
          });
        }
      });
    });

    return Array.from(byZone.values())
      .sort((a, b) => b.maxScore - a.maxScore || Date.parse(b.occurredAt) - Date.parse(a.occurredAt))
      .slice(0, 3);
  }, [timeline, zones]);
  const recentInsightCards = useMemo(() => insights.slice(0, 2), [insights]);
  const routineCompletionsLast7Days = useMemo(() => {
    const recentWindowStart = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return timeline.filter((item) => item.type === "routine_completion" && Date.parse(item.occurredAt) >= recentWindowStart).length;
  }, [timeline]);
  const lastPhotoComparison = photoComparisons[0] ?? null;
  const latestZonePhoto = useMemo(
    () => timeline.find((item) => item.type === "photo" && item.skinZoneId === selectedZone?.id) ?? null,
    [timeline, selectedZone?.id]
  );
  const itchTimerLabel = `${Math.floor(itchTimerSecondsLeft / 60)}:${String(itchTimerSecondsLeft % 60).padStart(2, "0")}`;

  useEffect(() => {
    if (!itchEmergencyStartedAt) return;
    const interval = setInterval(() => {
      const elapsedSeconds = Math.floor((Date.now() - itchEmergencyStartedAt.getTime()) / 1000);
      setItchTimerSecondsLeft(Math.max(0, 120 - elapsedSeconds));
    }, 1000);

    return () => clearInterval(interval);
  }, [itchEmergencyStartedAt]);

  function parseScoreValue(value: string, label: string, required = false) {
    const trimmed = value.trim();
    if (!trimmed) return required ? null : undefined;
    const parsed = Number(trimmed);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 10) {
      Alert.alert("Invalid score", `${label} must be a whole number from 0 to 10.`);
      return null;
    }

    return parsed;
  }

  function loggedAtIso() {
    const trimmed = loggedAtDate.trim();
    if (!trimmed) return undefined;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      Alert.alert("Invalid date", "Use YYYY-MM-DD to backfill a missed day.");
      return null;
    }

    return `${trimmed}T12:00:00.000Z`;
  }

  async function saveCheckIn() {
    if (!selectedZone) return;
    const itchScore = parseScoreValue(itch, "Itch", true);
    const drynessScore = parseScoreValue(dryness, "Dryness", true);
    const inflammationScore = parseScoreValue(inflammation, "Inflammation", true);
    if (itchScore === null || drynessScore === null || inflammationScore === null) return;

    const loggedAt = loggedAtIso();
    if (loggedAt === null) return;

    const detailScores = showDetails
      ? {
          painBurningScore: parseScoreValue(painBurning, "Pain or burning"),
          scratchingTouchingScore: parseScoreValue(scratchingTouching, "Scratching or touching"),
          stressScore: parseScoreValue(stress, "Stress"),
          sleepQualityScore: parseScoreValue(sleepQuality, "Sleep quality")
        }
      : {};

    if (Object.values(detailScores).some((value) => value === null)) return;

    await apiFetch("/check-ins", {
      method: "POST",
      body: JSON.stringify({
        checkInType,
        loggedAt,
        photoEntryId: attachLatestPhoto ? latestZonePhoto?.id ?? null : null,
        knownTriggerIds: showDetails ? selectedKnownTriggerIds : [],
        itchScore,
        drynessScore,
        inflammationScore,
        ...detailScores,
        sleepImpact: showDetails ? sleepImpact : null,
        workoutSweat: showDetails ? workoutSweat : null,
        sunExposure: showDetails ? sunExposure : null,
        showerTemperature: showDetails ? showerTemperature : null,
        alcohol: showDetails ? alcohol : null,
        newProductUsed: showDetails ? newProductUsed : null,
        fragranceOrDetergentExposure: showDetails ? fragranceExposure : null,
        bleedingLevel: showDetails ? bleedingLevel : null,
        weepingOozingLevel: showDetails ? weepingOozingLevel : null,
        crackingLevel: showDetails ? crackingLevel : null,
        flakingLevel: showDetails ? flakingLevel : null,
        eyeAreaInvolved: showDetails ? eyeAreaInvolved : null,
        rapidSpreading: showDetails ? rapidSpreading : null,
        feverOrSystemicSymptoms: showDetails ? feverOrSystemicSymptoms : null,
        crustingLevel: showDetails ? crustingLevel : null,
        infectionLikeDescription: showDetails ? infectionLikeDescription || null : null,
        dietNote: showDetails ? dietNote || null : null,
        weatherNote: showDetails ? weatherNote || null : null,
        freeformNote: note || null,
        zones: [
          {
            skinZoneId: selectedZone.id,
            itchScore,
            drynessScore,
            inflammationScore,
            note: zoneNote || null
          }
        ]
      })
    });
    setNote("");
    setZoneNote("");
    setEyeAreaInvolved(false);
    setRapidSpreading(false);
    setFeverOrSystemicSymptoms(false);
    setCrustingLevel("none");
    setInfectionLikeDescription("");
    setSelectedKnownTriggerIds([]);
    await refresh();
  }

  function toggleKnownTrigger(triggerId: string) {
    setSelectedKnownTriggerIds((current) => (current.includes(triggerId) ? current.filter((id) => id !== triggerId) : [...current, triggerId]));
  }

  function startItchEmergency() {
    if (!selectedZone) return;
    const itchBefore = parseScoreValue(itch, "Itch", true);
    if (itchBefore == null) return;
    setItchEmergencyBefore(itchBefore);
    setItchAfter(String(itchBefore));
    setItchTimerSecondsLeft(120);
    setItchEmergencyStartedAt(new Date());
    setItchContextNote(note);
  }

  function resetItchEmergency() {
    setItchEmergencyStartedAt(null);
    setItchEmergencyBefore(null);
    setItchTimerSecondsLeft(120);
    setItchAfter("");
    setItchScratched(false);
    setItchIntervention("hands_off_timer");
    setItchContextNote("");
  }

  async function finishItchEmergency() {
    if (!selectedZone || !itchEmergencyStartedAt || itchEmergencyBefore === null) return;
    const itchAfterScore = parseScoreValue(itchAfter, "Itch after", true);
    if (itchAfterScore == null) return;

    await apiFetch("/itch-events", {
      method: "POST",
      body: JSON.stringify({
        skinZoneId: selectedZone.id,
        startedAt: itchEmergencyStartedAt.toISOString(),
        endedAt: new Date().toISOString(),
        itchBefore: itchEmergencyBefore,
        itchAfter: itchAfterScore,
        scratched: itchScratched,
        interventionUsed: itchIntervention,
        contextNote: itchContextNote.trim() || undefined
      })
    });
    resetItchEmergency();
    await refresh();
  }

  return (
    <>
      {showGuide ? (
        <View style={styles.card}>
          <Text style={styles.heading}>Build your baseline</Text>
          <Text style={styles.subheading}>MySkin gets more useful after a comparable photo, a symptom check-in, profile context, and a reminder rhythm.</Text>
          <ChecklistRow done={Boolean(selectedZone)} label={selectedZone ? `Tracking ${selectedZone.name}` : "Choose a skin zone"} />
          <ChecklistRow done={hasPhoto} label="Add a baseline photo" />
          <ChecklistRow done={hasCheckIn} label="Save a symptom check-in" />
          <ChecklistRow done={hasProfileContext} label="Add optional profile context" />
          <ChecklistRow done={reminderCount > 0} label="Set a check-in or routine reminder" />
          <View style={styles.wrapRow}>
            <IconButton label="Add first photo" variant="secondary" icon={<Camera color={colors.ink} size={18} />} onPress={() => setTab("photos")} />
            <IconButton label="Set reminder" variant="secondary" icon={<Bell color={colors.ink} size={18} />} onPress={() => setTab("routines")} />
            {!hasProfileContext ? <IconButton label="Complete profile" variant="secondary" onPress={() => setTab("settings")} /> : null}
          </View>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.heading}>Current state</Text>
        <Text style={styles.subheading}>A quick read on zones, routines, comparisons, and recent insight cards.</Text>
        <ZonePicker zones={zones} selectedZone={selectedZone} setSelectedZoneId={setSelectedZoneId} />
        <View style={styles.wrapRow}>
          <IconButton label="Capture photo" variant="secondary" icon={<Camera color={colors.ink} size={18} />} onPress={() => setTab("photos")} />
          <IconButton label="Itching now" variant="secondary" icon={<HeartPulse color={colors.ink} size={18} />} onPress={startItchEmergency} />
        </View>

        <View style={{ gap: 6 }}>
          <View style={styles.row}>
            <CircleAlert color={activeFlareZones.length ? colors.coral : colors.teal} size={16} />
            <Text style={styles.label}>Active flare zones</Text>
          </View>
          {activeFlareZones.length ? (
            <View style={styles.wrapRow}>
              {activeFlareZones.map((zone) => (
                <View key={zone.zoneId} style={styles.pill}>
                  <Text style={styles.label}>{zone.zoneName}</Text>
                  <Text style={styles.small}>
                    score {zone.maxScore}/10 · {formatShortDate(zone.occurredAt)}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.small}>No zone has a recent 6+/10 symptom score in the last 14 days.</Text>
          )}
        </View>

        <View style={{ gap: 6 }}>
          <View style={styles.row}>
            <CheckCircle2 color={colors.teal} size={16} />
            <Text style={styles.label}>Routine status</Text>
          </View>
          <Text style={styles.small}>
            {routines.length
              ? `${routineCompletionsLast7Days} completion${routineCompletionsLast7Days === 1 ? "" : "s"} in the last 7 days across ${
                  routines.length
                } routine${routines.length === 1 ? "" : "s"}.`
              : "No routine set up yet."}
          </Text>
        </View>

        <View style={{ gap: 6 }}>
          <View style={styles.row}>
            <LineChart color={colors.teal} size={16} />
            <Text style={styles.label}>Last photo comparison</Text>
          </View>
          {lastPhotoComparison ? (
            <>
              <Text style={styles.subheading}>{photoComparisonLabel(lastPhotoComparison.comparisonType)}</Text>
              <Text style={styles.small}>
                {lastPhotoComparison.summary} · {lastPhotoComparison.confidence} confidence
              </Text>
            </>
          ) : (
            <Text style={styles.small}>Add at least two same-zone photos to create a comparison.</Text>
          )}
        </View>

        <View style={{ gap: 6 }}>
          <View style={styles.row}>
            <Sparkles color={colors.teal} size={16} />
            <Text style={styles.label}>Recent insights</Text>
          </View>
          {recentInsightCards.length ? (
            recentInsightCards.map((insight) => (
              <View key={insight.id} style={styles.pill}>
                <Text style={styles.label}>{insight.title}</Text>
                <Text style={styles.small}>{insight.summary}</Text>
                <Text style={styles.small}>
                  {insight.evidenceType} · {insight.confidence} confidence
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.small}>No insight cards yet. Add photos and check-ins, then generate one from Insights.</Text>
          )}
        </View>
      </View>

      {itchEmergencyStartedAt ? (
        <View style={styles.card}>
          <Text style={styles.heading}>Itch timer</Text>
          <Text style={styles.subheading}>
            {itchTimerSecondsLeft > 0 ? `${itchTimerLabel} hands-off timer` : "Timer complete"} · before {itchEmergencyBefore ?? "-"}
          </Text>
          <Text style={styles.label}>Action used</Text>
          <View style={styles.wrapRow}>
            {ITCH_INTERVENTION_OPTIONS.map(([value, label]) => (
              <Pressable key={value} style={[styles.tab, itchIntervention === value ? styles.activeTab : null]} onPress={() => setItchIntervention(value)}>
                <Text style={itchIntervention === value ? styles.activeTabText : styles.tabText}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <Field label="Itch after" value={itchAfter} onChangeText={setItchAfter} keyboardType="numeric" />
          <View style={[styles.row, { justifyContent: "space-between" }]}>
            <Text style={styles.subheading}>I scratched during this urge</Text>
            <Switch value={itchScratched} onValueChange={setItchScratched} />
          </View>
          <Field label="What was happening" value={itchContextNote} onChangeText={setItchContextNote} placeholder="Optional context" />
          <View style={styles.wrapRow}>
            <IconButton label="Save itch event" icon={<HeartPulse color="#fff" size={18} />} onPress={finishItchEmergency} />
            <IconButton label="Cancel" variant="secondary" onPress={resetItchEmergency} />
          </View>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.heading}>Quick check-in</Text>
        <View style={styles.wrapRow}>
          {CHECK_IN_TYPE_OPTIONS.map(([type, label]) => (
            <Pressable key={type} style={[styles.tab, checkInType === type ? styles.activeTab : null]} onPress={() => setCheckInType(type)}>
              <Text style={checkInType === type ? styles.activeTabText : styles.tabText}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <Field label="Backfill date" value={loggedAtDate} onChangeText={setLoggedAtDate} placeholder="YYYY-MM-DD, optional" />
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label="Itch 0-10" value={itch} onChangeText={setItch} keyboardType="numeric" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Dryness" value={dryness} onChangeText={setDryness} keyboardType="numeric" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Inflammation" value={inflammation} onChangeText={setInflammation} keyboardType="numeric" />
          </View>
        </View>
        <Field label="Note" value={note} onChangeText={setNote} placeholder="Sweat, product, food, stress, or routine context" />
        {latestZonePhoto ? (
          <View style={[styles.row, { justifyContent: "space-between" }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.subheading}>Attach latest {selectedZone?.name} photo</Text>
              <Text style={styles.small}>{new Date(latestZonePhoto.occurredAt).toLocaleString()}</Text>
            </View>
            <Switch value={attachLatestPhoto} onValueChange={setAttachLatestPhoto} />
          </View>
        ) : (
          <IconButton label="Add photo context" variant="secondary" icon={<ImagePlus color={colors.ink} size={18} />} onPress={() => setTab("photos")} />
        )}
        <View style={[styles.row, { justifyContent: "space-between" }]}>
          <Text style={styles.subheading}>Add symptom and trigger details</Text>
          <Switch value={showDetails} onValueChange={setShowDetails} />
        </View>
        {showDetails ? (
          <View style={{ gap: 10 }}>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Field label="Pain/burning" value={painBurning} onChangeText={setPainBurning} keyboardType="numeric" />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Scratching" value={scratchingTouching} onChangeText={setScratchingTouching} keyboardType="numeric" />
              </View>
            </View>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Field label="Stress" value={stress} onChangeText={setStress} keyboardType="numeric" />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Sleep quality" value={sleepQuality} onChangeText={setSleepQuality} keyboardType="numeric" />
              </View>
            </View>
            <Text style={styles.label}>POEM-inspired symptoms</Text>
            {[
              ["Bleeding", bleedingLevel, setBleedingLevel],
              ["Weeping", weepingOozingLevel, setWeepingOozingLevel],
              ["Cracking", crackingLevel, setCrackingLevel],
              ["Flaking", flakingLevel, setFlakingLevel],
              ["Crusting", crustingLevel, setCrustingLevel]
            ].map(([label, value, setter]) => (
              <View key={label as string} style={{ gap: 6 }}>
                <Text style={styles.small}>{label as string}</Text>
                <View style={styles.wrapRow}>
                  {SEVERITY_OPTIONS.map((level) => (
                    <Pressable
                      key={`${label}-${level}`}
                      style={[styles.tab, value === level ? styles.activeTab : null]}
                      onPress={() => (setter as (next: string) => void)(level)}
                    >
                      <Text style={value === level ? styles.activeTabText : styles.tabText}>{level}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}
            <Text style={styles.label}>Clinician discussion context</Text>
            <View style={styles.wrapRow}>
              {[
                ["Eye area", eyeAreaInvolved, setEyeAreaInvolved],
                ["Rapid spreading", rapidSpreading, setRapidSpreading],
                ["Fever/systemic", feverOrSystemicSymptoms, setFeverOrSystemicSymptoms]
              ].map(([label, value, setter]) => (
                <Pressable
                  key={label as string}
                  accessibilityRole="button"
                  style={[styles.tab, value ? styles.activeTab : null]}
                  onPress={() => (setter as (next: boolean) => void)(!(value as boolean))}
                >
                  <Text style={value ? styles.activeTabText : styles.tabText}>{label as string}</Text>
                </Pressable>
              ))}
            </View>
            <Field
              label="Infection-like description"
              value={infectionLikeDescription}
              onChangeText={setInfectionLikeDescription}
              placeholder="Optional user-observed concern"
            />
            <Text style={styles.label}>Context</Text>
            {activeKnownTriggers.length ? (
              <View style={{ gap: 6 }}>
                <Text style={styles.small}>Known triggers present today</Text>
                <View style={styles.wrapRow}>
                  {activeKnownTriggers.map((trigger) => (
                    <Pressable
                      key={trigger.id}
                      accessibilityRole="button"
                      style={[styles.tab, selectedKnownTriggerIds.includes(trigger.id) ? styles.activeTab : null]}
                      onPress={() => toggleKnownTrigger(trigger.id)}
                    >
                      <Text style={selectedKnownTriggerIds.includes(trigger.id) ? styles.activeTabText : styles.tabText}>{trigger.label}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
            <View style={styles.wrapRow}>
              {[
                ["Sleep impact", sleepImpact, setSleepImpact],
                ["Sweat", workoutSweat, setWorkoutSweat],
                ["Alcohol", alcohol, setAlcohol],
                ["New product", newProductUsed, setNewProductUsed],
                ["Fragrance/detergent", fragranceExposure, setFragranceExposure]
              ].map(([label, value, setter]) => (
                <Pressable
                  key={label as string}
                  accessibilityRole="button"
                  style={[styles.tab, value ? styles.activeTab : null]}
                  onPress={() => (setter as (next: boolean) => void)(!(value as boolean))}
                >
                  <Text style={value ? styles.activeTabText : styles.tabText}>{label as string}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.small}>Sun exposure</Text>
            <View style={styles.wrapRow}>
              {SUN_EXPOSURE_OPTIONS.map((option) => (
                <Pressable key={option} style={[styles.tab, sunExposure === option ? styles.activeTab : null]} onPress={() => setSunExposure(option)}>
                  <Text style={sunExposure === option ? styles.activeTabText : styles.tabText}>{option}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.small}>Shower temperature</Text>
            <View style={styles.wrapRow}>
              {SHOWER_TEMPERATURE_OPTIONS.map((option) => (
                <Pressable
                  key={option}
                  style={[styles.tab, showerTemperature === option ? styles.activeTab : null]}
                  onPress={() => setShowerTemperature(option)}
                >
                  <Text style={showerTemperature === option ? styles.activeTabText : styles.tabText}>{option}</Text>
                </Pressable>
              ))}
            </View>
            <Field label="Diet notes" value={dietNote} onChangeText={setDietNote} placeholder="Optional food or drink context" />
            <Field label="Weather sensitivity" value={weatherNote} onChangeText={setWeatherNote} placeholder="Optional weather context" />
            <Field label="Zone note" value={zoneNote} onChangeText={setZoneNote} placeholder="Optional note for selected zone" />
          </View>
        ) : null}
        <IconButton label="Save check-in" icon={<ClipboardList color="#fff" size={18} />} onPress={saveCheckIn} />
      </View>

      <TimelineList items={timeline.slice(0, 5)} />
    </>
  );
}

function PhotosTab({
  zones,
  selectedZone,
  setSelectedZoneId,
  timeline,
  refresh,
  consents,
  comparisons
}: {
  zones: SkinZone[];
  selectedZone?: SkinZone;
  setSelectedZoneId: (id: string) => void;
  timeline: TimelineItem[];
  refresh: () => Promise<void>;
  consents: Consent[];
  comparisons: PhotoComparison[];
}) {
  const photos = timeline.filter((item) => item.type === "photo" && (!selectedZone?.id || item.skinZoneId === selectedZone.id));
  const [lightingQuality, setLightingQuality] = useState("acceptable");
  const [blurQuality, setBlurQuality] = useState("acceptable");
  const [angleQuality, setAngleQuality] = useState("acceptable");
  const [photoNote, setPhotoNote] = useState("");
  const [photoItchScore, setPhotoItchScore] = useState("");
  const [photoDrynessScore, setPhotoDrynessScore] = useState("");
  const [photoInflammationScore, setPhotoInflammationScore] = useState("");
  const [photoPainBurningScore, setPhotoPainBurningScore] = useState("");
  const [allowAnalysis, setAllowAnalysis] = useState(false);
  const [referencePhotoId, setReferencePhotoId] = useState<string | null>(null);
  const aiConsent = consents.find((consent) => consent.consentType === "ai_photo_analysis")?.granted ?? false;
  const guidance = photoQualityGuidance(lightingQuality, blurQuality, angleQuality);
  const referencePhoto = photos.find((item) => item.id === referencePhotoId);
  const comparisonByPhotoId = useMemo(() => {
    const map = new Map<string, PhotoComparison[]>();
    for (const comparison of comparisons) {
      const existing = map.get(comparison.photoEntryId) ?? [];
      map.set(comparison.photoEntryId, [...existing, comparison]);
    }
    return map;
  }, [comparisons]);
  const photoMarkerById = useMemo(() => {
    const map = new Map<string, string[]>();
    photos.forEach((photo, index) => {
      const markers = [
        photoSymptomMarker(photo, photos[index + 1]),
        photoComparisonMarker(comparisonByPhotoId.get(photo.id) ?? [])
      ].filter((marker): marker is string => Boolean(marker));
      if (markers.length) map.set(photo.id, markers);
    });
    return map;
  }, [comparisonByPhotoId, photos]);
  const selectedZoneTimeline = useMemo(
    () => timeline.filter((item) => timelineItemMatchesZone(item, selectedZone?.id)).slice(0, 15),
    [selectedZone?.id, timeline]
  );

  function parseOptionalPhotoScore(value: string, label: string) {
    const trimmed = value.trim();
    if (!trimmed) return undefined;
    const parsed = Number(trimmed);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 10) {
      Alert.alert("Invalid score", `${label} must be a whole number from 0 to 10.`);
      return null;
    }
    return parsed;
  }

  function photoSymptomScores() {
    const scores = {
      symptomItchScore: parseOptionalPhotoScore(photoItchScore, "Photo itch"),
      symptomDrynessScore: parseOptionalPhotoScore(photoDrynessScore, "Photo dryness"),
      symptomInflammationScore: parseOptionalPhotoScore(photoInflammationScore, "Photo inflammation"),
      symptomPainBurningScore: parseOptionalPhotoScore(photoPainBurningScore, "Photo pain or burning")
    };

    if (Object.values(scores).some((value) => value === null)) return null;
    return scores;
  }

  function resetPhotoSymptomScores() {
    setPhotoItchScore("");
    setPhotoDrynessScore("");
    setPhotoInflammationScore("");
    setPhotoPainBurningScore("");
  }

  async function uploadAsset(asset: ImagePicker.ImagePickerAsset) {
    if (!selectedZone) return;
    const scores = photoSymptomScores();
    if (!scores) return;
    if (shouldWarnPhotoQuality(lightingQuality, blurQuality, angleQuality)) {
      const shouldSave = await new Promise<boolean>((resolve) => {
        Alert.alert(
          "Photo quality marked poor",
          "Poor lighting, blur, or angle can weaken future comparisons. Retake if you can capture a clearer, more comparable photo.",
          [
            { text: "Retake", style: "cancel", onPress: () => resolve(false) },
            { text: "Save anyway", onPress: () => resolve(true) }
          ]
        );
      });
      if (!shouldSave) return;
    }

    const form = new FormData();
    form.append("skinZoneId", selectedZone.id);
    form.append("aiAnalysisAllowed", allowAnalysis && aiConsent ? "true" : "false");
    form.append("lightingQuality", lightingQuality);
    form.append("blurQuality", blurQuality);
    form.append("angleQuality", angleQuality);
    form.append("userNote", photoNote);
    for (const [key, value] of Object.entries(scores)) {
      if (typeof value === "number") form.append(key, String(value));
    }
    form.append("file", {
      uri: asset.uri,
      name: asset.fileName ?? "skin-photo.jpg",
      type: asset.mimeType ?? "image/jpeg"
    } as any);

    await apiFetch("/photos", { method: "POST", body: form });
    setPhotoNote("");
    resetPhotoSymptomScores();
    await refresh();
  }

  async function updatePhotoMetadata(photoId: string) {
    const scores = photoSymptomScores();
    if (!scores) return;
    await apiFetch(`/photos/${photoId}`, {
      method: "PATCH",
      body: JSON.stringify({
        lightingQuality,
        blurQuality,
        angleQuality,
        userNote: photoNote || null,
        symptomItchScore: scores.symptomItchScore ?? null,
        symptomDrynessScore: scores.symptomDrynessScore ?? null,
        symptomInflammationScore: scores.symptomInflammationScore ?? null,
        symptomPainBurningScore: scores.symptomPainBurningScore ?? null
      })
    });
    setPhotoNote("");
    resetPhotoSymptomScores();
    await refresh();
  }

  async function analyzePhoto(photoId: string) {
    await apiFetch(`/photos/${photoId}/analyze`, {
      method: "POST",
      body: JSON.stringify({ aiAnalysisAllowed: true })
    });
    await refresh();
  }

  async function createComparison(photoId: string, comparisonType: PhotoComparisonRequestType, comparisonPhotoEntryId?: string) {
    try {
      await apiFetch(`/photos/${photoId}/compare`, {
        method: "POST",
        body: JSON.stringify({ comparisonType, comparisonPhotoEntryId })
      });
      await refresh();
    } catch (error) {
      Alert.alert("Comparison unavailable", error instanceof Error ? error.message : "Add another same-zone photo, then try again.");
    }
  }

  async function deletePhoto(photoId: string) {
    Alert.alert("Delete photo?", "This removes the photo from your timeline and local API storage.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await apiFetch(`/photos/${photoId}`, { method: "DELETE" });
          await refresh();
        }
      }
    ]);
  }

  async function addPhotoFromLibrary() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85
    });

    if (result.canceled || !result.assets[0]) return;
    await uploadAsset(result.assets[0]);
  }

  async function capturePhoto() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Camera permission needed", "Enable camera access to capture skin-zone photos.");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85
    });

    if (result.canceled || !result.assets[0]) return;
    await uploadAsset(result.assets[0]);
  }

  return (
    <>
      <View style={styles.card}>
        <Text style={styles.heading}>Photos</Text>
        <Text style={styles.subheading}>Photos are the primary source of truth. Capture similar angles and lighting for better comparisons.</Text>
        <ZonePicker zones={zones} selectedZone={selectedZone} setSelectedZoneId={setSelectedZoneId} />
        <View style={styles.pill}>
          <Text style={styles.label}>{selectedZone ? `${selectedZone.name} framing` : "Framing"}</Text>
          {guidance.map((item) => (
            <Text key={item} style={styles.small}>
              {item}
            </Text>
          ))}
        </View>
        <Text style={styles.label}>Capture quality</Text>
        <View style={styles.wrapRow}>
          {PHOTO_QUALITY_OPTIONS.map((quality) => (
            <Pressable
              key={`lighting-${quality}`}
              style={[styles.tab, lightingQuality === quality ? styles.activeTab : null]}
              onPress={() => setLightingQuality(quality)}
            >
              <Text style={lightingQuality === quality ? styles.activeTabText : styles.tabText}>Light {quality}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.wrapRow}>
          {PHOTO_QUALITY_OPTIONS.map((quality) => (
            <Pressable
              key={`blur-${quality}`}
              style={[styles.tab, blurQuality === quality ? styles.activeTab : null]}
              onPress={() => setBlurQuality(quality)}
            >
              <Text style={blurQuality === quality ? styles.activeTabText : styles.tabText}>Blur {quality}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.wrapRow}>
          {PHOTO_QUALITY_OPTIONS.map((quality) => (
            <Pressable
              key={`angle-${quality}`}
              style={[styles.tab, angleQuality === quality ? styles.activeTab : null]}
              onPress={() => setAngleQuality(quality)}
            >
              <Text style={angleQuality === quality ? styles.activeTabText : styles.tabText}>Angle {quality}</Text>
            </Pressable>
          ))}
        </View>
        <Field label="Photo note" value={photoNote} onChangeText={setPhotoNote} placeholder="Lighting, flare state, routine context" />
        <Text style={styles.label}>Optional symptom scores at capture</Text>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label="Itch" value={photoItchScore} onChangeText={setPhotoItchScore} keyboardType="numeric" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Dryness" value={photoDrynessScore} onChangeText={setPhotoDrynessScore} keyboardType="numeric" />
          </View>
        </View>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label="Inflammation" value={photoInflammationScore} onChangeText={setPhotoInflammationScore} keyboardType="numeric" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Pain/burning" value={photoPainBurningScore} onChangeText={setPhotoPainBurningScore} keyboardType="numeric" />
          </View>
        </View>
        <View style={[styles.row, { justifyContent: "space-between" }]}>
          <Text style={styles.subheading}>Run AI observation on upload</Text>
          <Switch value={allowAnalysis && aiConsent} disabled={!aiConsent} onValueChange={setAllowAnalysis} />
        </View>
        {!aiConsent ? <Text style={styles.small}>Enable AI photo analysis in Settings before analyzing photos.</Text> : null}
        {referencePhoto ? <Text style={styles.small}>Selected reference: {new Date(referencePhoto.occurredAt).toLocaleString()}</Text> : null}
        <IconButton label={`Capture${selectedZone ? ` ${selectedZone.name}` : ""}`} icon={<Camera color="#fff" size={18} />} onPress={capturePhoto} />
        <IconButton
          label="Upload from library"
          variant="secondary"
          icon={<ImagePlus color={colors.ink} size={18} />}
          onPress={addPhotoFromLibrary}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>{selectedZone ? `${selectedZone.name} timeline` : "Zone timeline"}</Text>
        <Text style={styles.subheading}>Photos, symptom logs, product usage, routine events, and change markers for the selected zone.</Text>
        {selectedZoneTimeline.length === 0 ? <Text style={styles.small}>No timeline entries for this zone yet.</Text> : null}
        {selectedZoneTimeline.map((event) => {
          const markers = event.type === "photo" ? photoMarkerById.get(event.id) ?? [] : [];
          const zoneSteps =
            event.type === "routine_completion"
              ? (event.payload?.routine?.steps ?? []).filter((step: any) => !selectedZone?.id || !step.skinZoneId || step.skinZoneId === selectedZone.id).slice(0, 3)
              : [];

          return (
            <View key={`zone-${event.type}-${event.id}`} style={styles.pill}>
              <View style={styles.row}>
                <Text style={styles.label}>{timelineEventLabel(event)}</Text>
                <Text style={styles.small}>{new Date(event.occurredAt).toLocaleString()}</Text>
              </View>
              <Text style={styles.subheading}>{event.title}</Text>
              <Text style={styles.small}>{event.summary}</Text>
              {event.type === "photo" && event.payload?.aiObservation ? (
                <Text style={styles.small}>AI observation: {event.payload.aiObservation.summary}</Text>
              ) : null}
              {event.type === "photo" && averageSymptomScore(event.payload) != null ? (
                <Text style={styles.small}>Capture symptom average: {averageSymptomScore(event.payload)?.toFixed(1)}/10</Text>
              ) : null}
              {event.type === "check_in" ? (
                <Text style={styles.small}>
                  Symptoms: itch {event.payload?.itchScore ?? "-"} · dryness {event.payload?.drynessScore ?? "-"} · inflammation{" "}
                  {event.payload?.inflammationScore ?? "-"}
                </Text>
              ) : null}
              {event.type === "product_usage" ? (
                <Text style={styles.small}>
                  Product context: {event.payload?.product?.productType ?? "product"}{event.payload?.amount ? ` · ${event.payload.amount}` : ""}
                </Text>
              ) : null}
              {event.type === "routine_completion" && zoneSteps.length ? (
                <Text style={styles.small}>Routine steps: {zoneSteps.map((step: any) => step.actionLabel).join("; ")}</Text>
              ) : null}
              {markers.map((marker) => (
                <Text key={marker} style={[styles.small, { color: marker.includes("higher") || marker.includes("changed") ? colors.amber : colors.teal }]}>
                  {marker}
                </Text>
              ))}
            </View>
          );
        })}
      </View>

      {photos.map((item) => {
        const itemComparisons = comparisonByPhotoId.get(item.id) ?? [];
        const itemMarkers = photoMarkerById.get(item.id) ?? [];
        return (
          <View key={item.id} style={styles.card}>
            {item.payload?.imageUrl ? <Image source={{ uri: item.payload.imageUrl }} style={styles.image} resizeMode="cover" /> : null}
            <Text style={styles.label}>{new Date(item.occurredAt).toLocaleString()}</Text>
            <Text style={styles.subheading}>{item.summary}</Text>
            <Text style={styles.small}>
              Light {item.payload?.lightingQuality ?? "unknown"} · Blur {item.payload?.blurQuality ?? "unknown"} · Angle {item.payload?.angleQuality ?? "unknown"}
            </Text>
            {item.payload?.imageWidth && item.payload?.imageHeight ? (
              <Text style={styles.small}>
                {item.payload.imageWidth}x{item.payload.imageHeight} · {Math.round((item.payload.fileSizeBytes ?? 0) / 1024)} KB · {item.payload.imageMimeType}
              </Text>
            ) : (
              <Text style={styles.small}>Image dimensions unavailable · {item.payload?.imageMimeType ?? "unknown type"}</Text>
            )}
            {item.payload?.qualityWarnings?.length ? (
              <Text style={[styles.small, { color: colors.amber }]}>Quality warnings: {item.payload.qualityWarnings.join(", ")}</Text>
            ) : null}
            {[
              item.payload?.symptomItchScore,
              item.payload?.symptomDrynessScore,
              item.payload?.symptomInflammationScore,
              item.payload?.symptomPainBurningScore
            ].some((value) => typeof value === "number") ? (
              <Text style={styles.small}>
                Capture symptoms: itch {item.payload?.symptomItchScore ?? "-"} · dryness {item.payload?.symptomDrynessScore ?? "-"} · inflammation{" "}
                {item.payload?.symptomInflammationScore ?? "-"} · pain {item.payload?.symptomPainBurningScore ?? "-"}
              </Text>
            ) : null}
            {itemMarkers.length ? (
              <View style={{ gap: 4 }}>
                <Text style={styles.label}>Change markers</Text>
                {itemMarkers.map((marker) => (
                  <Text key={marker} style={[styles.small, { color: marker.includes("higher") || marker.includes("changed") ? colors.amber : colors.teal }]}>
                    {marker}
                  </Text>
                ))}
              </View>
            ) : null}
            {itemComparisons.length ? (
              <View style={{ gap: 6 }}>
                <Text style={styles.label}>Comparisons</Text>
                {itemComparisons.map((comparison) => (
                  <View key={comparison.id} style={styles.pill}>
                    <Text style={styles.label}>{photoComparisonLabel(comparison.comparisonType)}</Text>
                    <Text style={styles.subheading}>{comparison.summary}</Text>
                    <Text style={styles.small}>{comparison.confidence} confidence</Text>
                  </View>
                ))}
              </View>
            ) : null}
            <View style={styles.wrapRow}>
              <IconButton label="Compare previous" variant="secondary" onPress={() => createComparison(item.id, "previous_photo")} />
              <IconButton label="Compare baseline" variant="secondary" onPress={() => createComparison(item.id, "baseline_photo")} />
              <IconButton label="Compare similar flare" variant="secondary" onPress={() => createComparison(item.id, "similar_flare")} />
              <IconButton label="Compare product change" variant="secondary" onPress={() => createComparison(item.id, "product_change")} />
              <IconButton label="Compare routine log" variant="secondary" onPress={() => createComparison(item.id, "routine_change")} />
              <IconButton
                label={referencePhotoId === item.id ? "Reference selected" : "Use as reference"}
                variant="secondary"
                disabled={referencePhotoId === item.id}
                onPress={() => setReferencePhotoId(item.id)}
              />
              {referencePhotoId && referencePhotoId !== item.id ? (
                <IconButton label="Compare selected reference" variant="secondary" onPress={() => createComparison(item.id, "manual_reference", referencePhotoId)} />
              ) : null}
            </View>
            {aiConsent && !item.payload?.aiObservation ? (
              <IconButton label="Analyze photo" variant="secondary" onPress={() => analyzePhoto(item.id)} />
            ) : null}
            <IconButton label="Update quality note" variant="secondary" onPress={() => updatePhotoMetadata(item.id)} />
            <IconButton label="Delete photo" variant="secondary" onPress={() => deletePhoto(item.id)} />
          </View>
        );
      })}
    </>
  );
}

function InsightsTab({
  insights,
  medicalSources,
  refresh
}: {
  insights: Insight[];
  medicalSources: MedicalSource[];
  refresh: () => Promise<void>;
}) {
  const sourceById = useMemo(() => new Map(medicalSources.map((source) => [source.id, `${source.organization}: ${source.sourceName}`])), [medicalSources]);

  async function generate() {
    try {
      await apiFetch("/insights/generate", { method: "POST", body: JSON.stringify({}) });
      await refresh();
    } catch (error) {
      Alert.alert("No insight ready", error instanceof Error ? error.message : "Add more photos and check-ins, then try again.");
    }
  }

  async function sendFeedback(insightId: string, userFeedback: Insight["userFeedback"]) {
    if (!userFeedback) return;
    await apiFetch(`/insights/${insightId}/feedback`, {
      method: "PATCH",
      body: JSON.stringify({ userFeedback })
    });
    await refresh();
  }

  return (
    <>
      <View style={styles.card}>
        <Text style={styles.heading}>Insights</Text>
        <Text style={styles.subheading}>Insight cards stay conservative: they use your history, cite evidence type, and avoid diagnosis or treatment instructions.</Text>
        <IconButton label="Generate next insight" icon={<Sparkles color="#fff" size={18} />} onPress={generate} />
      </View>
      {insights.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.label}>No insights yet</Text>
          <Text style={styles.subheading}>Add a photo or check-in, then generate a baseline-building insight.</Text>
        </View>
      ) : null}
      {insights.map((insight) => (
        <View key={insight.id} style={styles.card}>
          <View style={styles.row}>
            <LineChart color={colors.teal} size={18} />
            <Text style={styles.heading}>{insight.title}</Text>
          </View>
          <Text style={styles.subheading}>{insight.summary}</Text>
          <Text style={styles.small}>
            {insight.evidenceType} · {insight.confidence} confidence
          </Text>
          <Text style={styles.small}>
            Evidence: {insight.relatedPhotoIds.length} photos · {insight.relatedCheckInIds.length} check-ins
          </Text>
          {insight.medicalSourceIds.length ? (
            <Text style={styles.small}>
              Sources:{" "}
              {insight.medicalSourceIds
                .map((sourceId) => sourceById.get(sourceId))
                .filter(Boolean)
                .slice(0, 3)
                .join("; ") || `${insight.medicalSourceIds.length} linked source${insight.medicalSourceIds.length === 1 ? "" : "s"}`}
            </Text>
          ) : null}
          {insight.userFeedback ? <Text style={styles.small}>Feedback saved: {insight.userFeedback.replace("_", " ")}</Text> : null}
          <View style={styles.wrapRow}>
            <IconButton
              label="Useful"
              variant="secondary"
              icon={<ThumbsUp color={colors.ink} size={18} />}
              onPress={() => sendFeedback(insight.id, "useful")}
            />
            <IconButton
              label="Not useful"
              variant="secondary"
              icon={<ThumbsDown color={colors.ink} size={18} />}
              onPress={() => sendFeedback(insight.id, "not_useful")}
            />
            <IconButton
              label="Inaccurate"
              variant="secondary"
              icon={<CircleAlert color={colors.ink} size={18} />}
              onPress={() => sendFeedback(insight.id, "inaccurate")}
            />
          </View>
        </View>
      ))}
    </>
  );
}

function RoutinesTab({
  routines,
  products,
  zones,
  reminders,
  refresh
}: {
  routines: Routine[];
  products: Product[];
  zones: SkinZone[];
  reminders: ReminderPreference[];
  refresh: () => Promise<void>;
}) {
  const [productName, setProductName] = useState("");
  const [productBrand, setProductBrand] = useState("");
  const [productType, setProductType] = useState<(typeof PRODUCT_TYPE_OPTIONS)[number][0]>("moisturizer");
  const [fragranceFree, setFragranceFree] = useState<"unknown" | "yes" | "no">("unknown");
  const [productPrescription, setProductPrescription] = useState(false);
  const [activeIngredient, setActiveIngredient] = useState("");
  const [ingredientText, setIngredientText] = useState("");
  const [productStartedDate, setProductStartedDate] = useState("");
  const [productStoppedDate, setProductStoppedDate] = useState("");
  const [patchTestResult, setPatchTestResult] = useState("");
  const [productNotes, setProductNotes] = useState("");
  const [productZoneIds, setProductZoneIds] = useState<string[]>([]);
  const [usageZoneId, setUsageZoneId] = useState<string | null>(null);
  const [usageAmount, setUsageAmount] = useState("");
  const [usageReactionNote, setUsageReactionNote] = useState("");
  const [usedAsPartOfRoutine, setUsedAsPartOfRoutine] = useState(false);
  const [routineName, setRoutineName] = useState("");
  const [routineType, setRoutineType] = useState<(typeof ROUTINE_TYPE_OPTIONS)[number][0]>("night");
  const [routineReminderEnabled, setRoutineReminderEnabled] = useState(true);
  const [routineDraftSteps, setRoutineDraftSteps] = useState<RoutineDraftStep[]>([]);
  const [routineStepAction, setRoutineStepAction] = useState("");
  const [routineStepProductId, setRoutineStepProductId] = useState<string | null>(null);
  const [routineStepZoneId, setRoutineStepZoneId] = useState<string | null>(null);
  const [routineStepFrequency, setRoutineStepFrequency] = useState("");
  const [routineStepClinicianNote, setRoutineStepClinicianNote] = useState("");
  const [reminderHour, setReminderHour] = useState("20");
  const [reminderMinute, setReminderMinute] = useState("00");
  const [completionRoutineId, setCompletionRoutineId] = useState<string | null>(null);
  const [completionDate, setCompletionDate] = useState("");
  const [completionNote, setCompletionNote] = useState("");
  const [completionStepState, setCompletionStepState] = useState<Record<string, { completed: boolean; skippedReason: string }>>({});
  const completionRoutine = useMemo(() => routines.find((routine) => routine.id === completionRoutineId) ?? null, [completionRoutineId, routines]);

  function productNameFor(productId: string | null) {
    if (!productId) return null;
    return products.find((product) => product.id === productId)?.name ?? "Selected product";
  }

  function zoneNameFor(skinZoneId: string | null) {
    if (!skinZoneId) return null;
    return zones.find((zone) => zone.id === skinZoneId)?.name ?? "Selected zone";
  }

  async function addProduct() {
    if (!productName.trim()) return;
    const startedAt = optionalDateIso(productStartedDate, "Started date");
    const stoppedAt = optionalDateIso(productStoppedDate, "Stopped date");
    if (startedAt === null || stoppedAt === null) return;

    await apiFetch("/products", {
      method: "POST",
      body: JSON.stringify({
        name: productName.trim(),
        brand: productBrand.trim() || undefined,
        productType,
        fragranceFree: fragranceFree === "unknown" ? undefined : fragranceFree === "yes",
        prescription: productPrescription,
        activeIngredient: activeIngredient.trim() || undefined,
        ingredientText: ingredientText.trim() || undefined,
        startedAt,
        stoppedAt,
        zoneIdsUsed: productZoneIds,
        patchTestResult: patchTestResult.trim() || undefined,
        notes: productNotes.trim() || undefined
      })
    });
    setProductName("");
    setProductBrand("");
    setProductType("moisturizer");
    setFragranceFree("unknown");
    setProductPrescription(false);
    setActiveIngredient("");
    setIngredientText("");
    setProductStartedDate("");
    setProductStoppedDate("");
    setPatchTestResult("");
    setProductNotes("");
    setProductZoneIds([]);
    await refresh();
  }

  function currentRoutineStepDraft(): RoutineDraftStep | null {
    const actionLabel = routineStepAction.trim();
    if (!actionLabel) return null;
    return {
      clientId: draftStepId(),
      productId: routineStepProductId,
      actionLabel,
      skinZoneId: routineStepZoneId,
      frequency: routineStepFrequency.trim(),
      clinicianInstructionNote: routineStepClinicianNote.trim()
    };
  }

  function resetRoutineStepInputs() {
    setRoutineStepAction("");
    setRoutineStepProductId(null);
    setRoutineStepZoneId(null);
    setRoutineStepFrequency("");
    setRoutineStepClinicianNote("");
  }

  function addRoutineStep() {
    const step = currentRoutineStepDraft();
    if (!step) {
      Alert.alert("Step action needed", "Add the product or action for this routine step.");
      return;
    }
    setRoutineDraftSteps((current) => [...current, step]);
    resetRoutineStepInputs();
  }

  function removeRoutineStep(clientId: string) {
    setRoutineDraftSteps((current) => current.filter((step) => step.clientId !== clientId));
  }

  async function addRoutine() {
    if (!routineName.trim()) return;
    const currentStep = currentRoutineStepDraft();
    const stepsToCreate = currentStep ? [...routineDraftSteps, currentStep] : routineDraftSteps;
    if (stepsToCreate.length === 0) {
      Alert.alert("Routine step needed", "Add at least one step or action for this routine.");
      return;
    }

    await apiFetch("/routines", {
      method: "POST",
      body: JSON.stringify({
        name: routineName.trim(),
        routineType,
        reminderEnabled: routineReminderEnabled,
        reminderTime: routineReminderEnabled ? `${reminderHour.padStart(2, "0")}:${reminderMinute.padStart(2, "0")}` : undefined,
        steps: stepsToCreate.map((step, index) => ({
          productId: step.productId ?? undefined,
          actionLabel: step.actionLabel,
          skinZoneId: step.skinZoneId ?? undefined,
          frequency: step.frequency || undefined,
          clinicianInstructionNote: step.clinicianInstructionNote || undefined,
          sortOrder: index
        }))
      })
    });
    setRoutineName("");
    setRoutineType("night");
    setRoutineReminderEnabled(true);
    setRoutineDraftSteps([]);
    resetRoutineStepInputs();
    await refresh();
  }

  async function logProductUsage(productId: string) {
    await apiFetch("/product-usage", {
      method: "POST",
      body: JSON.stringify({
        productId,
        skinZoneId: usageZoneId ?? zones[0]?.id,
        amount: usageAmount.trim() || undefined,
        usedAsPartOfRoutine,
        reactionNote: usageReactionNote.trim() || undefined
      })
    });
    setUsageAmount("");
    setUsageReactionNote("");
    setUsedAsPartOfRoutine(false);
    await refresh();
  }

  function startRoutineCompletion(routine: Routine) {
    setCompletionRoutineId(routine.id);
    setCompletionDate("");
    setCompletionNote("");
    setCompletionStepState(
      Object.fromEntries(
        routine.steps.map((step) => [
          step.id,
          {
            completed: true,
            skippedReason: ""
          }
        ])
      )
    );
  }

  function toggleRoutineStepCompletion(stepId: string) {
    setCompletionStepState((current) => {
      const existing = current[stepId] ?? { completed: true, skippedReason: "" };
      return {
        ...current,
        [stepId]: {
          ...existing,
          completed: !existing.completed
        }
      };
    });
  }

  function setRoutineStepSkippedReason(stepId: string, skippedReason: string) {
    setCompletionStepState((current) => ({
      ...current,
      [stepId]: {
        ...(current[stepId] ?? { completed: false, skippedReason: "" }),
        skippedReason
      }
    }));
  }

  function resetRoutineCompletion() {
    setCompletionRoutineId(null);
    setCompletionDate("");
    setCompletionNote("");
    setCompletionStepState({});
  }

  async function completeRoutine() {
    if (!completionRoutine) return;
    const completedAt = optionalDateIso(completionDate, "Routine completion date");
    if (completedAt === null) return;
    await apiFetch("/routine-completions", {
      method: "POST",
      body: JSON.stringify({
        routineId: completionRoutine.id,
        completedAt,
        note: completionNote.trim() || undefined,
        stepCompletions: completionRoutine.steps.map((step) => {
          const state = completionStepState[step.id] ?? { completed: true, skippedReason: "" };
          return {
            routineStepId: step.id,
            completed: state.completed,
            skippedReason: state.completed ? undefined : state.skippedReason.trim() || undefined
          };
        })
      })
    });
    resetRoutineCompletion();
    await refresh();
  }

  function parseReminderTime() {
    const hour = Number(reminderHour);
    const minute = Number(reminderMinute);
    if (Number.isNaN(hour) || Number.isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      Alert.alert("Invalid time", "Use a 24-hour time like 20:30.");
      return null;
    }

    return { hour, minute };
  }

  async function ensureNotificationPermission(kind: string) {
    const permission = await Notifications.requestPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Notifications disabled", `Enable notifications to schedule ${kind} reminders.`);
      return false;
    }

    return true;
  }

  async function saveReminderPreference(existing: ReminderPreference | undefined, payload: Omit<ReminderPreference, "id">) {
    const saved = await apiFetch<ReminderPreference>(existing ? `/reminder-preferences/${existing.id}` : "/reminder-preferences", {
      method: existing ? "PATCH" : "POST",
      body: JSON.stringify(payload)
    });
    await refresh();
    return saved;
  }

  async function scheduleRoutineReminder(routine: Routine) {
    const time = parseReminderTime();
    if (!time) return;
    const permitted = await ensureNotificationPermission("routine");
    if (!permitted) return;

    const existing = reminders.find((reminder) => reminder.reminderType === "routine" && reminder.routineId === routine.id);
    await saveReminderPreference(existing, {
      reminderType: "routine",
      label: routine.name,
      hour: time.hour,
      minute: time.minute,
      enabled: true,
      routineId: routine.id,
      skinZoneId: null
    });
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "MySkin routine",
        body: `${routine.name} is ready to log.`
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: time.hour, minute: time.minute }
    });

    Alert.alert(
      "Daily reminder scheduled",
      `${routine.name} will remind you daily at ${String(time.hour).padStart(2, "0")}:${String(time.minute).padStart(2, "0")}.`
    );
  }

  async function scheduleDailyCheckInReminder() {
    const time = parseReminderTime();
    if (!time) return;
    const permitted = await ensureNotificationPermission("check-in");
    if (!permitted) return;

    const existing = reminders.find((reminder) => reminder.reminderType === "check_in");
    await saveReminderPreference(existing, {
      reminderType: "check_in",
      label: "Daily skin check-in",
      hour: time.hour,
      minute: time.minute,
      enabled: true,
      routineId: null,
      skinZoneId: zones[0]?.id ?? null
    });
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "MySkin check-in",
        body: "Log a quick skin check-in and keep your timeline current."
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: time.hour, minute: time.minute }
    });

    Alert.alert(
      "Daily check-in reminder scheduled",
      `MySkin will remind you daily at ${String(time.hour).padStart(2, "0")}:${String(time.minute).padStart(2, "0")}.`
    );
  }

  return (
    <>
      <View style={styles.card}>
        <Text style={styles.heading}>Routines and products</Text>
        <Text style={styles.subheading}>Track what you already use. MySkin logs context and does not create prescription instructions.</Text>
        <Field label="Product name" value={productName} onChangeText={setProductName} placeholder="Moisturizer, cleanser, sunscreen" />
        <Field label="Brand" value={productBrand} onChangeText={setProductBrand} placeholder="Optional" />
        <Text style={styles.label}>Product type</Text>
        <View style={styles.wrapRow}>
          {PRODUCT_TYPE_OPTIONS.map(([type, label]) => (
            <Pressable key={type} style={[styles.tab, productType === type ? styles.activeTab : null]} onPress={() => setProductType(type)}>
              <Text style={productType === type ? styles.activeTabText : styles.tabText}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.label}>Fragrance-free</Text>
        <View style={styles.wrapRow}>
          {[
            ["unknown", "Unknown"],
            ["yes", "Yes"],
            ["no", "No"]
          ].map(([value, label]) => (
            <Pressable
              key={value}
              style={[styles.tab, fragranceFree === value ? styles.activeTab : null]}
              onPress={() => setFragranceFree(value as "unknown" | "yes" | "no")}
            >
              <Text style={fragranceFree === value ? styles.activeTabText : styles.tabText}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={[styles.row, { justifyContent: "space-between" }]}>
          <Text style={styles.subheading}>Prescription or clinician-directed product</Text>
          <Switch value={productPrescription} onValueChange={setProductPrescription} />
        </View>
        <Field label="Active ingredient" value={activeIngredient} onChangeText={setActiveIngredient} placeholder="Optional" />
        <Field label="Ingredient text" value={ingredientText} onChangeText={setIngredientText} placeholder="Optional paste or note" />
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label="Started date" value={productStartedDate} onChangeText={setProductStartedDate} placeholder="YYYY-MM-DD" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Stopped date" value={productStoppedDate} onChangeText={setProductStoppedDate} placeholder="YYYY-MM-DD" />
          </View>
        </View>
        <Text style={styles.label}>Zones used</Text>
        <View style={styles.wrapRow}>
          {zones.map((zone) => (
            <Pressable
              key={zone.id}
              style={[styles.tab, productZoneIds.includes(zone.id) ? styles.activeTab : null]}
              onPress={() => setProductZoneIds((current) => toggleStringId(current, zone.id))}
            >
              <Text style={productZoneIds.includes(zone.id) ? styles.activeTabText : styles.tabText}>{zone.name}</Text>
            </Pressable>
          ))}
        </View>
        <Field label="Patch test result" value={patchTestResult} onChangeText={setPatchTestResult} placeholder="Optional" />
        <Field label="Product notes" value={productNotes} onChangeText={setProductNotes} placeholder="Reaction notes or clinician context" />
        <IconButton label="Add product" icon={<Plus color="#fff" size={18} />} onPress={addProduct} />

        <Text style={styles.label}>Routine setup</Text>
        <Field label="Routine name" value={routineName} onChangeText={setRoutineName} placeholder="Night routine" />
        <Text style={styles.label}>Routine type</Text>
        <View style={styles.wrapRow}>
          {ROUTINE_TYPE_OPTIONS.map(([type, label]) => (
            <Pressable key={type} style={[styles.tab, routineType === type ? styles.activeTab : null]} onPress={() => setRoutineType(type)}>
              <Text style={routineType === type ? styles.activeTabText : styles.tabText}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <Field label="Routine step" value={routineStepAction} onChangeText={setRoutineStepAction} placeholder="Apply moisturizer, use cleanser, avoid fragrance" />
        <Text style={styles.small}>Step product</Text>
        <View style={styles.wrapRow}>
          <Pressable style={[styles.tab, !routineStepProductId ? styles.activeTab : null]} onPress={() => setRoutineStepProductId(null)}>
            <Text style={!routineStepProductId ? styles.activeTabText : styles.tabText}>No product</Text>
          </Pressable>
          {products.map((product) => (
            <Pressable
              key={product.id}
              style={[styles.tab, routineStepProductId === product.id ? styles.activeTab : null]}
              onPress={() => setRoutineStepProductId(product.id)}
            >
              <Text style={routineStepProductId === product.id ? styles.activeTabText : styles.tabText}>{product.name}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.small}>Step zone</Text>
        <View style={styles.wrapRow}>
          <Pressable style={[styles.tab, !routineStepZoneId ? styles.activeTab : null]} onPress={() => setRoutineStepZoneId(null)}>
            <Text style={!routineStepZoneId ? styles.activeTabText : styles.tabText}>All/none</Text>
          </Pressable>
          {zones.map((zone) => (
            <Pressable
              key={zone.id}
              style={[styles.tab, routineStepZoneId === zone.id ? styles.activeTab : null]}
              onPress={() => setRoutineStepZoneId(zone.id)}
            >
              <Text style={routineStepZoneId === zone.id ? styles.activeTabText : styles.tabText}>{zone.name}</Text>
            </Pressable>
          ))}
        </View>
        <Field label="Frequency" value={routineStepFrequency} onChangeText={setRoutineStepFrequency} placeholder="Daily, after shower, as clinician directed" />
        <Field label="Clinician instruction note" value={routineStepClinicianNote} onChangeText={setRoutineStepClinicianNote} placeholder="Optional user-entered instruction" />
        <IconButton label="Add step to routine" variant="secondary" icon={<Plus color={colors.ink} size={18} />} onPress={addRoutineStep} />
        {routineDraftSteps.length ? (
          <View style={{ gap: 8 }}>
            <Text style={styles.small}>Queued steps</Text>
            {routineDraftSteps.map((step, index) => (
              <View key={step.clientId} style={styles.pill}>
                <View style={[styles.row, { justifyContent: "space-between" }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>
                      {index + 1}. {step.actionLabel}
                    </Text>
                    <Text style={styles.small}>
                      {[productNameFor(step.productId), zoneNameFor(step.skinZoneId), step.frequency, step.clinicianInstructionNote ? "clinician note saved" : null]
                        .filter(Boolean)
                        .join(" · ") || "Routine step"}
                    </Text>
                  </View>
                  <IconButton label="Remove" variant="secondary" icon={<Trash2 color={colors.ink} size={16} />} onPress={() => removeRoutineStep(step.clientId)} />
                </View>
              </View>
            ))}
          </View>
        ) : null}
        <View style={[styles.row, { justifyContent: "space-between" }]}>
          <Text style={styles.subheading}>Reminder enabled</Text>
          <Switch value={routineReminderEnabled} onValueChange={setRoutineReminderEnabled} />
        </View>
        {routineReminderEnabled ? (
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Field label="Reminder hour" value={reminderHour} onChangeText={setReminderHour} keyboardType="numeric" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Minute" value={reminderMinute} onChangeText={setReminderMinute} keyboardType="numeric" />
            </View>
          </View>
        ) : null}
        <IconButton label="Add routine" icon={<Plus color="#fff" size={18} />} onPress={addRoutine} />
        <IconButton label="Schedule daily check-in reminder" variant="secondary" onPress={scheduleDailyCheckInReminder} />
      </View>
      <View style={styles.card}>
        <Text style={styles.label}>Products</Text>
        <Text style={styles.small}>Use logs can include amount, zone, and whether the use was part of a routine.</Text>
        <Text style={styles.small}>Usage zone</Text>
        <View style={styles.wrapRow}>
          {zones.map((zone) => (
            <Pressable key={zone.id} style={[styles.tab, usageZoneId === zone.id ? styles.activeTab : null]} onPress={() => setUsageZoneId(zone.id)}>
              <Text style={usageZoneId === zone.id ? styles.activeTabText : styles.tabText}>{zone.name}</Text>
            </Pressable>
          ))}
        </View>
        <Field label="Amount" value={usageAmount} onChangeText={setUsageAmount} placeholder="Thin layer, pea-sized, 2 pumps" />
        <Field label="Reaction note" value={usageReactionNote} onChangeText={setUsageReactionNote} placeholder="Optional" />
        <View style={[styles.row, { justifyContent: "space-between" }]}>
          <Text style={styles.subheading}>Used as part of routine</Text>
          <Switch value={usedAsPartOfRoutine} onValueChange={setUsedAsPartOfRoutine} />
        </View>
        {products.map((product) => (
          <View key={product.id} style={{ gap: 8 }}>
            <Text style={styles.subheading}>
              {product.name} · {product.productType}
            </Text>
            <Text style={styles.small}>
              {[product.brand, product.fragranceFree === null ? null : product.fragranceFree ? "fragrance-free" : "not fragrance-free", product.prescription ? "prescription" : null]
                .filter(Boolean)
                .join(" · ") || "No extra details"}
            </Text>
            {product.zoneIdsUsed?.length ? <Text style={styles.small}>Tracked zones: {product.zoneIdsUsed.length}</Text> : null}
            {product.patchTestResult ? <Text style={styles.small}>Patch test: {product.patchTestResult}</Text> : null}
            <IconButton label="Log use" variant="secondary" onPress={() => logProductUsage(product.id)} />
          </View>
        ))}
      </View>
      <View style={styles.card}>
        <Text style={styles.label}>Saved reminders</Text>
        {reminders.length === 0 ? <Text style={styles.subheading}>No reminders saved yet.</Text> : null}
        {reminders.map((reminder) => (
          <View key={reminder.id} style={styles.row}>
            <Bell color={reminder.enabled ? colors.teal : colors.muted} size={18} />
            <Text style={styles.subheading}>
              {reminder.label} · {String(reminder.hour).padStart(2, "0")}:{String(reminder.minute).padStart(2, "0")}
            </Text>
          </View>
        ))}
      </View>
      <View style={styles.card}>
        <Text style={styles.label}>Routines</Text>
        {completionRoutine ? (
          <View style={{ gap: 10 }}>
            <Text style={styles.heading}>Log {completionRoutine.name}</Text>
            <Field label="Completion date" value={completionDate} onChangeText={setCompletionDate} placeholder="YYYY-MM-DD, optional" />
            <Field label="Completion note" value={completionNote} onChangeText={setCompletionNote} placeholder="Optional routine context" />
            {completionRoutine.steps.map((step) => {
              const state = completionStepState[step.id] ?? { completed: true, skippedReason: "" };
              return (
                <View key={step.id} style={styles.pill}>
                  <View style={[styles.row, { justifyContent: "space-between" }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.label}>{step.actionLabel}</Text>
                      <Text style={styles.small}>
                        {[step.frequency, step.clinicianInstructionNote ? "clinician note saved" : null].filter(Boolean).join(" · ") || "Routine step"}
                      </Text>
                    </View>
                    <Switch value={state.completed} onValueChange={() => toggleRoutineStepCompletion(step.id)} />
                  </View>
                  {!state.completed ? (
                    <Field
                      label="Skipped reason"
                      value={state.skippedReason}
                      onChangeText={(value) => setRoutineStepSkippedReason(step.id, value)}
                      placeholder="Optional reason"
                    />
                  ) : null}
                </View>
              );
            })}
            <View style={styles.wrapRow}>
              <IconButton label="Save routine log" icon={<CheckCircle2 color="#fff" size={18} />} onPress={completeRoutine} />
              <IconButton label="Cancel" variant="secondary" onPress={resetRoutineCompletion} />
            </View>
          </View>
        ) : null}
        {routines.map((routine) => (
          <View key={routine.id} style={{ gap: 8 }}>
            <Text style={styles.subheading}>
              {routine.name} · {routine.steps.length} steps
            </Text>
            {routine.steps.map((step) => (
              <Text key={step.id} style={styles.small}>
                {step.actionLabel}
                {step.frequency ? ` · ${step.frequency}` : ""}
                {step.clinicianInstructionNote ? ` · clinician note saved` : ""}
              </Text>
            ))}
            <IconButton label="Log completion" variant="secondary" onPress={() => startRoutineCompletion(routine)} />
            <IconButton label="Schedule daily reminder" variant="secondary" onPress={() => scheduleRoutineReminder(routine)} />
          </View>
        ))}
      </View>
    </>
  );
}

function ReportsTab({ zones }: { zones: SkinZone[] }) {
  const [reports, setReports] = useState<DermReport[]>([]);
  const [preview, setPreview] = useState<any | null>(null);
  const [startDate, setStartDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 30);
    return date.toISOString().slice(0, 10);
  });
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [includedZoneIds, setIncludedZoneIds] = useState<string[]>([]);
  const [includedSections, setIncludedSections] = useState<string[]>(REPORT_SECTION_OPTIONS.map(([section]) => section));
  const [annotationSection, setAnnotationSection] = useState("insights");
  const [annotationNote, setAnnotationNote] = useState("");
  const [replacementText, setReplacementText] = useState("");
  const [hideSection, setHideSection] = useState(false);

  useEffect(() => {
    apiFetch<DermReport[]>("/reports")
      .then(setReports)
      .catch(() => setReports([]));
  }, []);

  async function createReport() {
    const start = optionalDateIso(startDate, "Report start date");
    const end = optionalDateIso(endDate, "Report end date");
    if (start === null || end === null) return;
    if (includedSections.length === 0) {
      Alert.alert("Choose sections", "Select at least one report section.");
      return;
    }
    try {
      const report = await apiFetch<DermReport>("/reports", {
        method: "POST",
        body: JSON.stringify({
          startDate: start,
          endDate: end,
          includedZoneIds,
          includedSections
        })
      });
      setReports((current) => [report, ...current]);
    } catch (error) {
      Alert.alert("Could not create report", error instanceof Error ? error.message : "Try again.");
    }
  }

  async function previewReport(id: string) {
    const nextPreview = await apiFetch<any>(`/reports/${id}/preview`);
    setPreview(nextPreview);
  }

  async function openReportPdf(id: string) {
    const token = await getToken();
    if (!token) {
      Alert.alert("Sign in required", "Log in again before exporting a report PDF.");
      return;
    }
    await Linking.openURL(`${API_URL}/reports/${id}/pdf?token=${encodeURIComponent(token)}`);
  }

  async function saveAnnotation(reportId: string) {
    await apiFetch(`/reports/${reportId}/annotations`, {
      method: "POST",
      body: JSON.stringify({
        sectionKey: annotationSection,
        note: annotationNote || null,
        replacementText: replacementText || null,
        hidden: hideSection
      })
    });
    setAnnotationNote("");
    setReplacementText("");
    setHideSection(false);
    await previewReport(reportId);
  }

  const derived = preview?.sections?.derived;
  const photoTimeline = preview?.sections?.photos ?? [];
  const medicalSources = preview?.sections?.medicalSources ?? [];

  return (
    <>
      <View style={styles.card}>
        <Text style={styles.heading}>Derm reports</Text>
        <Text style={styles.subheading}>Reports are separate from daily tracking and distinguish user-entered data, AI observations, and source-backed education.</Text>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label="Start date" value={startDate} onChangeText={setStartDate} placeholder="YYYY-MM-DD" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="End date" value={endDate} onChangeText={setEndDate} placeholder="YYYY-MM-DD" />
          </View>
        </View>
        <Text style={styles.label}>Zones</Text>
        <Text style={styles.small}>Leave all zones unselected to include the full timeline.</Text>
        <View style={styles.wrapRow}>
          {zones.map((zone) => (
            <Pressable
              key={zone.id}
              style={[styles.tab, includedZoneIds.includes(zone.id) ? styles.activeTab : null]}
              onPress={() => setIncludedZoneIds((current) => toggleStringId(current, zone.id))}
            >
              <Text style={includedZoneIds.includes(zone.id) ? styles.activeTabText : styles.tabText}>{zone.name}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.label}>Included data</Text>
        <View style={styles.wrapRow}>
          {REPORT_SECTION_OPTIONS.map(([section, label]) => (
            <Pressable
              key={section}
              style={[styles.tab, includedSections.includes(section) ? styles.activeTab : null]}
              onPress={() => setIncludedSections((current) => toggleStringId(current, section))}
            >
              <Text style={includedSections.includes(section) ? styles.activeTabText : styles.tabText}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <IconButton label="Create report" icon={<FileText color="#fff" size={18} />} onPress={createReport} />
      </View>
      {reports.map((report) => (
        <View key={report.id} style={styles.card}>
          <Text style={styles.label}>Report created</Text>
          <Text style={styles.subheading}>
            {new Date(report.startDate).toLocaleDateString()} to {new Date(report.endDate).toLocaleDateString()}
          </Text>
          {report.promptKey && report.promptVersion ? (
            <Text style={styles.small}>
              Summary rules: {report.promptKey} {report.promptVersion}
            </Text>
          ) : null}
          <IconButton label="Preview report" variant="secondary" onPress={() => previewReport(report.id)} />
          <IconButton label="Open PDF export" variant="secondary" onPress={() => openReportPdf(report.id)} />
          <View style={{ gap: 8 }}>
            <Text style={styles.label}>Review section</Text>
            <View style={styles.wrapRow}>
              {REPORT_SECTION_OPTIONS.map(([section, label]) => (
                <Pressable
                  key={section}
                  style={[styles.tab, annotationSection === section ? styles.activeTab : null]}
                  onPress={() => setAnnotationSection(section)}
                >
                  <Text style={annotationSection === section ? styles.activeTabText : styles.tabText}>{label}</Text>
                </Pressable>
              ))}
            </View>
            <Field label="Review note" value={annotationNote} onChangeText={setAnnotationNote} placeholder="Clarify what your clinician should know" />
            <Field label="Replacement summary" value={replacementText} onChangeText={setReplacementText} placeholder="Optional text to show before this section" />
            <View style={[styles.row, { justifyContent: "space-between" }]}>
              <Text style={styles.subheading}>Hide this section from PDF</Text>
              <Switch value={hideSection} onValueChange={setHideSection} />
            </View>
            <IconButton label="Save report review" variant="secondary" onPress={() => saveAnnotation(report.id)} />
          </View>
        </View>
      ))}
      {preview && derived ? (
        <View style={styles.card}>
          <Text style={styles.heading}>Preview</Text>
          <Text style={styles.subheading}>
            {preview.sections.summary.photos} photos · {preview.sections.summary.checkIns} check-ins · {preview.sections.summary.productUsageLogs ?? 0} product uses ·{" "}
            {preview.sections.summary.routineCompletions ?? 0} routine completions · {preview.sections.summary.insights} insights
          </Text>
          <Text style={styles.small}>{preview.sections.annotations.length} review notes or section edits saved.</Text>
          {preview.report.promptKey && preview.report.promptVersion ? (
            <Text style={styles.small}>
              Summary rules: {preview.report.promptKey} {preview.report.promptVersion}
            </Text>
          ) : null}
          <Text style={styles.small}>Review AI summaries before exporting or sharing with a clinician.</Text>

          <View style={styles.pill}>
            <Text style={styles.label}>User summary</Text>
            <Text style={styles.subheading}>
              {[derived.userSummary.name, derived.userSummary.ageRange, derived.userSummary.clinicianDiagnosisStatus].filter(Boolean).join(" · ") ||
                "No profile summary fields provided."}
            </Text>
            {derived.userSummary.eczemaHistorySummary ? <Text style={styles.small}>{derived.userSummary.eczemaHistorySummary}</Text> : null}
            {derived.activeZones.length ? <Text style={styles.small}>Active zones: {derived.activeZones.map((zone: any) => zone.name).join(", ")}</Text> : null}
          </View>

          <ReportPreviewSection title="Photo timeline" sectionKey="photos" preview={preview}>
            {photoTimeline.length === 0 ? <Text style={styles.small}>No photos in this report range.</Text> : null}
            {photoTimeline.slice(0, 5).map((photo: any) => (
              <View key={photo.id} style={{ gap: 6, marginTop: 8 }}>
                {photo.imageUrl ? <Image source={{ uri: photo.imageUrl }} style={{ width: 72, height: 72, borderRadius: 8, backgroundColor: colors.soft }} /> : null}
                <Text style={styles.subheading}>
                  {formatShortDate(photo.capturedAt)} · {photo.skinZone?.name ?? "Skin zone"}
                </Text>
                <Text style={styles.small}>
                  {photo.aiObservation?.summary ?? photo.userNote ?? "Photo entry"}
                  {photo.aiObservation ? ` · ${photo.aiObservation.confidence} confidence` : ""}
                </Text>
              </View>
            ))}
          </ReportPreviewSection>

          <ReportPreviewSection title="Worst flare days" sectionKey="check_ins" preview={preview}>
            {derived.worstFlareDays.length === 0 ? <Text style={styles.small}>No higher-symptom check-ins in this range.</Text> : null}
            {derived.worstFlareDays.slice(0, 5).map((day: any) => (
              <Text key={day.id} style={styles.small}>
                {formatShortDate(day.loggedAt)} · {day.zoneNames.join(", ") || "No zone"} · tracked symptom total {day.totalTrackedSymptomScore}
                {day.note ? ` · ${day.note}` : ""}
              </Text>
            ))}
          </ReportPreviewSection>

          <ReportPreviewSection title="Symptom trends" sectionKey="check_ins" preview={preview}>
            {derived.symptomTrends.length === 0 ? <Text style={styles.small}>Not enough check-ins for directional trends.</Text> : null}
            {derived.symptomTrends.slice(0, 5).map((trend: any) => (
              <Text key={trend.field} style={styles.small}>
                {readableTrendField(trend.field)}: {trend.direction} ({trend.firstAverage} to {trend.secondAverage})
              </Text>
            ))}
          </ReportPreviewSection>

          <ReportPreviewSection title="POEM-inspired symptom summary" sectionKey="check_ins" preview={preview}>
            {derived.poemInspiredWeeklySummary ? (
              <>
                <Text style={styles.small}>{derived.poemInspiredWeeklySummary.label}</Text>
                <Text style={styles.small}>
                  Check-ins {derived.poemInspiredWeeklySummary.checkInCount} · average itch {derived.poemInspiredWeeklySummary.averageItch ?? "-"} · average dryness{" "}
                  {derived.poemInspiredWeeklySummary.averageDryness ?? "-"} · sleep impact logs {derived.poemInspiredWeeklySummary.sleepImpactLogs}
                </Text>
              </>
            ) : (
              <Text style={styles.small}>Not enough detailed symptom check-ins yet.</Text>
            )}
          </ReportPreviewSection>

          <ReportPreviewSection title="Non-clinical visual observation summary" sectionKey="photos" preview={preview}>
            {derived.visualObservationSummary ? (
              <>
                <Text style={styles.small}>{derived.visualObservationSummary.label}</Text>
                <Text style={styles.small}>
                  Observed photos {derived.visualObservationSummary.observationCount} · poor quality {derived.visualObservationSummary.poorQualityCount}
                </Text>
                {derived.visualObservationSummary.commonDrynessLevel ? (
                  <Text style={styles.small}>Common dryness: {derived.visualObservationSummary.commonDrynessLevel.level}</Text>
                ) : null}
                {derived.visualObservationSummary.commonInflammationColorChangeLevel ? (
                  <Text style={styles.small}>Common color change: {derived.visualObservationSummary.commonInflammationColorChangeLevel.level}</Text>
                ) : null}
              </>
            ) : (
              <Text style={styles.small}>No AI photo observations in this range.</Text>
            )}
          </ReportPreviewSection>

          <ReportPreviewSection title="Clinician discussion context" sectionKey="check_ins" preview={preview}>
            {derived.clinicianDiscussionContext.length === 0 ? <Text style={styles.small}>No specific clinician-discussion context was logged.</Text> : null}
            {derived.clinicianDiscussionContext.slice(0, 5).map((entry: any) => (
              <Text key={entry.id} style={styles.small}>
                {formatShortDate(entry.loggedAt)} · {entry.zoneNames.join(", ") || "No zone"} · {entry.reasons.join(", ")}
                {entry.userDescription ? ` · ${entry.userDescription}` : ""}
              </Text>
            ))}
          </ReportPreviewSection>

          <ReportPreviewSection title="Potential trigger associations" sectionKey="insights" preview={preview}>
            {derived.triggerAssociations.length === 0 ? <Text style={styles.small}>No trigger-association insight cards in this range.</Text> : null}
            {derived.triggerAssociations.slice(0, 5).map((association: any) => (
              <Text key={association.title} style={styles.small}>
                {association.title} · {association.confidence} confidence · {association.summary}
              </Text>
            ))}
          </ReportPreviewSection>

          <ReportPreviewSection title="Prescribed topical usage" sectionKey="products" preview={preview}>
            {derived.prescribedTopicalUsage.length === 0 ? <Text style={styles.small}>No prescribed topical usage logs in this range.</Text> : null}
            {derived.prescribedTopicalUsage.slice(0, 8).map((usage: any) => (
              <Text key={`${usage.usedAt}-${usage.productName}-${usage.zoneName ?? ""}`} style={styles.small}>
                {formatShortDate(usage.usedAt)} · {usage.productName}
                {usage.zoneName ? ` · ${usage.zoneName}` : ""}
                {usage.amount ? ` · ${usage.amount}` : ""}
              </Text>
            ))}
          </ReportPreviewSection>

          <ReportPreviewSection title="Routine completion" sectionKey="routines" preview={preview}>
            {derived.routineCompletionSummaries.length === 0 ? <Text style={styles.small}>No routine completion logs in this range.</Text> : null}
            {derived.routineCompletionSummaries.slice(0, 8).map((completion: any) => (
              <View key={completion.id} style={{ gap: 4, marginTop: 8 }}>
                <Text style={styles.small}>
                  {formatShortDate(completion.completedAt)} · {completion.routineName} · completed {completion.completedStepCount}
                  {completion.totalStepCount ? `/${completion.totalStepCount}` : ""} steps
                  {completion.skippedStepCount ? ` · skipped ${completion.skippedStepCount}` : ""}
                </Text>
                {completion.skippedSteps.slice(0, 3).map((step: any) => (
                  <Text key={`${completion.id}-${step.actionLabel}`} style={styles.small}>
                    Skipped: {step.actionLabel}
                    {step.skippedReason ? ` · ${step.skippedReason}` : ""}
                  </Text>
                ))}
                {completion.note ? <Text style={styles.small}>Note: {completion.note}</Text> : null}
              </View>
            ))}
          </ReportPreviewSection>

          <View style={styles.pill}>
            <Text style={styles.label}>Questions for dermatologist</Text>
            {derived.questionsForDermatologist.map((question: string) => (
              <Text key={question} style={styles.small}>
                {question}
              </Text>
            ))}
          </View>

          <ReportPreviewSection title="Medical source appendix" sectionKey="medical_sources" preview={preview}>
            {medicalSources.length === 0 ? <Text style={styles.small}>No source appendix included.</Text> : null}
            {medicalSources.slice(0, 6).map((source: any) => (
              <Text key={source.id} style={styles.small}>
                {source.organization}: {source.sourceName}
              </Text>
            ))}
          </ReportPreviewSection>
        </View>
      ) : null}
    </>
  );
}

function SettingsTab({
  user,
  consents,
  zones,
  knownTriggers,
  refresh,
  onLogout,
  setUser
}: {
  user: SessionUser;
  consents: Consent[];
  zones: SkinZone[];
  knownTriggers: KnownTrigger[];
  refresh: () => Promise<void>;
  onLogout: () => void;
  setUser: (user: SessionUser | null) => void;
}) {
  const [name, setName] = useState(user.name ?? "");
  const [ageRange, setAgeRange] = useState(user.ageRange ?? "");
  const [skinToneDescription, setSkinToneDescription] = useState(user.skinToneDescription ?? "");
  const [eczemaHistorySummary, setEczemaHistorySummary] = useState(user.eczemaHistorySummary ?? "");
  const [clinicianDiagnosisStatus, setClinicianDiagnosisStatus] = useState(user.clinicianDiagnosisStatus ?? "");
  const [zoneName, setZoneName] = useState("");
  const [zoneRegion, setZoneRegion] = useState("");
  const [zoneNotes, setZoneNotes] = useState("");
  const [customTriggerLabel, setCustomTriggerLabel] = useState("");
  const [customTriggerNotes, setCustomTriggerNotes] = useState("");

  function consentGranted(type: string) {
    return consents.find((consent) => consent.consentType === type)?.granted ?? false;
  }

  async function updateConsent(consentType: string, granted: boolean) {
    await apiFetch("/consents", {
      method: "POST",
      body: JSON.stringify({ consentType, granted })
    });
    await refresh();
  }

  async function saveProfile() {
    const updated = await apiFetch<SessionUser>("/me", {
      method: "PATCH",
      body: JSON.stringify({
        name: name || null,
        ageRange: ageRange || null,
        skinToneDescription: skinToneDescription || null,
        eczemaHistorySummary: eczemaHistorySummary || null,
        clinicianDiagnosisStatus: clinicianDiagnosisStatus || null
      })
    });
    setUser(updated);
    await refresh();
  }

  async function addSkinZone() {
    if (!zoneName.trim()) return;
    await apiFetch("/skin-zones", {
      method: "POST",
      body: JSON.stringify({
        name: zoneName.trim(),
        bodyRegion: zoneRegion.trim() || null,
        notes: zoneNotes.trim() || null
      })
    });
    setZoneName("");
    setZoneRegion("");
    setZoneNotes("");
    await refresh();
  }

  async function saveKnownTrigger(triggerType: KnownTrigger["triggerType"], label: string, notes?: string | null) {
    await apiFetch("/known-triggers", {
      method: "POST",
      body: JSON.stringify({
        triggerType,
        label,
        notes: notes || null,
        active: true
      })
    });
    await refresh();
  }

  async function addCustomTrigger() {
    if (!customTriggerLabel.trim()) return;
    await saveKnownTrigger("other", customTriggerLabel.trim(), customTriggerNotes.trim() || null);
    setCustomTriggerLabel("");
    setCustomTriggerNotes("");
  }

  async function setTriggerActive(triggerId: string, active: boolean) {
    await apiFetch(`/known-triggers/${triggerId}`, {
      method: "PATCH",
      body: JSON.stringify({ active })
    });
    await refresh();
  }

  async function exportData() {
    const data = await apiFetch<any>("/me/export");
    Alert.alert(
      "Export ready",
      `${data.photos.length} photos, ${data.checkIns.length} check-ins, ${data.products.length} products, and ${data.insights.length} insights are available from the export endpoint.`
    );
  }

  async function deleteAccount() {
    Alert.alert("Delete account?", "This removes your account records and local uploaded files for this API environment.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await apiFetch("/me", { method: "DELETE" });
          await setToken(null);
          onLogout();
        }
      }
    ]);
  }

  return (
    <>
      <View style={styles.card}>
        <View style={styles.row}>
          <Settings color={colors.teal} size={18} />
          <Text style={styles.heading}>Profile and privacy</Text>
        </View>
        <Field label="Name" value={name} onChangeText={setName} />
        <Field label="Age range" value={ageRange} onChangeText={setAgeRange} placeholder="18-24" />
        <Field label="Skin tone description" value={skinToneDescription} onChangeText={setSkinToneDescription} placeholder="Optional self-description" />
        <Field label="Skin history summary" value={eczemaHistorySummary} onChangeText={setEczemaHistorySummary} placeholder="Optional context for reports" />
        <Field label="Clinician diagnosis status" value={clinicianDiagnosisStatus} onChangeText={setClinicianDiagnosisStatus} placeholder="Optional" />
        <IconButton label="Save profile" icon={<Settings color="#fff" size={18} />} onPress={saveProfile} />
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>Skin zones</Text>
        <Text style={styles.subheading}>Add a custom area when the defaults do not match how you track photos and symptoms.</Text>
        <View style={styles.wrapRow}>
          {zones.map((zone) => (
            <View key={zone.id} style={styles.pill}>
              <Text style={styles.small}>{zone.name}</Text>
            </View>
          ))}
        </View>
        <Field label="Custom zone name" value={zoneName} onChangeText={setZoneName} placeholder="Left wrist, jawline, right ankle" />
        <Field label="Body region" value={zoneRegion} onChangeText={setZoneRegion} placeholder="Optional" />
        <Field label="Zone note" value={zoneNotes} onChangeText={setZoneNotes} placeholder="Optional tracking context" />
        <IconButton label="Add skin zone" icon={<Plus color="#fff" size={18} />} onPress={addSkinZone} />
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>Known triggers</Text>
        <Text style={styles.subheading}>Save sensitivities you want to track repeatedly. These are tracking labels, not allergy or diagnosis claims.</Text>
        <View style={styles.wrapRow}>
          {KNOWN_TRIGGER_OPTIONS.map(([triggerType, label]) => {
            const saved = knownTriggers.find((trigger) => trigger.triggerType === triggerType && trigger.label === label && trigger.active);
            return (
              <Pressable
                key={triggerType}
                accessibilityRole="button"
                style={[styles.tab, saved ? styles.activeTab : null]}
                onPress={() => (saved ? setTriggerActive(saved.id, false) : saveKnownTrigger(triggerType, label))}
              >
                <Text style={saved ? styles.activeTabText : styles.tabText}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        {knownTriggers.filter((trigger) => trigger.active).length ? (
          <View style={{ gap: 6 }}>
            <Text style={styles.label}>Currently tracked</Text>
            {knownTriggers
              .filter((trigger) => trigger.active)
              .map((trigger) => (
                <View key={trigger.id} style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.subheading}>{trigger.label}</Text>
                    {trigger.notes ? <Text style={styles.small}>{trigger.notes}</Text> : null}
                  </View>
                  <IconButton label="Stop" variant="secondary" onPress={() => setTriggerActive(trigger.id, false)} />
                </View>
              ))}
          </View>
        ) : null}
        <Field label="Custom trigger" value={customTriggerLabel} onChangeText={setCustomTriggerLabel} placeholder="Nickel, wool, house dust, pet dander" />
        <Field label="Trigger note" value={customTriggerNotes} onChangeText={setCustomTriggerNotes} placeholder="Optional context" />
        <IconButton label="Add custom trigger" icon={<Plus color="#fff" size={18} />} onPress={addCustomTrigger} />
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>Consent controls</Text>
        {[
          ["ai_photo_analysis", "AI photo analysis"],
          ["ai_insight_generation", "AI insight generation"],
          ["report_generation", "Report generation"],
          ["optional_research_or_model_improvement", "Optional research/model improvement"]
        ].map(([type, label]) => (
          <View key={type} style={[styles.row, { justifyContent: "space-between" }]}>
            <Text style={styles.subheading}>{label}</Text>
            <Switch value={consentGranted(type)} onValueChange={(value) => updateConsent(type, value)} />
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>Data controls</Text>
        <IconButton label="Export my data" variant="secondary" onPress={exportData} />
        <IconButton label="Delete account" variant="secondary" onPress={deleteAccount} />
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>Chatbot (V2)</Text>
        <Text style={styles.subheading}>Not available in V1. MySkin uses structured, evidence-backed insight cards for now.</Text>
        <IconButton label="Chatbot placeholder" variant="secondary" icon={<Sparkles color={colors.muted} size={18} />} disabled onPress={() => undefined} />
      </View>
    </>
  );
}

function TimelineList({ items }: { items: TimelineItem[] }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.row}>
        <Text style={styles.heading}>Recent timeline</Text>
        <RefreshCw color={colors.muted} size={16} />
      </View>
      {items.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.label}>No entries yet</Text>
          <Text style={styles.subheading}>Your first photo or check-in will appear here.</Text>
        </View>
      ) : null}
      {items.map((item) => (
        <View key={`${item.type}-${item.id}`} style={styles.card}>
          <View style={styles.row}>
            {item.type === "photo" ? <Camera color={colors.teal} size={18} /> : <ClipboardList color={colors.teal} size={18} />}
            <Text style={styles.label}>{item.title}</Text>
          </View>
          <Text style={styles.subheading}>{item.summary}</Text>
          <Text style={styles.small}>{new Date(item.occurredAt).toLocaleString()}</Text>
        </View>
      ))}
    </View>
  );
}
