export const DEFAULT_SKIN_ZONES = [
  "Face",
  "Neck",
  "Inner elbows",
  "Outer elbows",
  "Hands",
  "Knee creases",
  "Legs",
  "Torso"
] as const;

export const CONSENT_TYPES = [
  "safety_acknowledgement",
  "photo_storage",
  "ai_photo_analysis",
  "ai_insight_generation",
  "report_generation",
  "optional_research_or_model_improvement"
] as const;

export const MEDICAL_EVIDENCE_TYPES = [
  "validated_measure",
  "clinical_guideline",
  "user_history",
  "general_education",
  "safety_escalation"
] as const;

export const CHECK_IN_TYPES = [
  "daily",
  "flare",
  "itch_moment",
  "product_reaction"
] as const;

export const REMINDER_TYPES = ["check_in", "routine"] as const;

export const KNOWN_TRIGGER_TYPES = [
  "sweat",
  "heat",
  "sun",
  "stress",
  "low_sleep",
  "alcohol",
  "diet",
  "fragrance",
  "detergent",
  "skincare",
  "hair_products",
  "weather",
  "dust",
  "pets",
  "other"
] as const;

export type DefaultSkinZone = (typeof DEFAULT_SKIN_ZONES)[number];
export type ConsentType = (typeof CONSENT_TYPES)[number];
export type MedicalEvidenceType = (typeof MEDICAL_EVIDENCE_TYPES)[number];
export type CheckInType = (typeof CHECK_IN_TYPES)[number];
export type ReminderType = (typeof REMINDER_TYPES)[number];
export type KnownTriggerType = (typeof KNOWN_TRIGGER_TYPES)[number];

export type SeverityLevel = "none" | "mild" | "moderate" | "severe" | "unknown";
export type ConfidenceLevel = "low" | "medium" | "high";
export type SafetyFlag = "none" | "needs_clinician_consideration" | "urgent_care_consideration";
export type ImageQuality = "good" | "acceptable" | "poor" | "unknown";

export interface AuthSession {
  token: string;
  user: UserDto;
}

export interface UserDto {
  id: string;
  email: string;
  name: string | null;
  ageRange: string | null;
  skinToneDescription: string | null;
  eczemaHistorySummary: string | null;
  clinicianDiagnosisStatus: string | null;
}

export interface ConsentDto {
  id: string;
  consentType: ConsentType;
  consentVersion: string;
  granted: boolean;
  grantedAt: string | null;
  revokedAt: string | null;
}

export interface SkinZoneDto {
  id: string;
  name: string;
  bodyRegion: string | null;
  isDefault: boolean;
  notes: string | null;
}

export interface PhotoEntryDto {
  id: string;
  skinZoneId: string;
  imageUrl: string;
  capturedAt: string;
  lightingQuality: ImageQuality;
  blurQuality: ImageQuality;
  angleQuality: ImageQuality;
  imageWidth: number | null;
  imageHeight: number | null;
  fileSizeBytes: number | null;
  imageMimeType: string | null;
  qualityWarnings: string[];
  userNote: string | null;
  symptomItchScore: number | null;
  symptomDrynessScore: number | null;
  symptomInflammationScore: number | null;
  symptomPainBurningScore: number | null;
  aiAnalysisAllowed: boolean;
  aiObservation?: AIPhotoObservationDto | null;
}

export interface AIPhotoObservationDto {
  id: string;
  photoEntryId: string;
  promptKey: string | null;
  promptVersion: string | null;
  promptHash: string | null;
  drynessLevel: SeverityLevel;
  textureLevel: SeverityLevel;
  discolorationLevel: SeverityLevel;
  inflammationColorChangeLevel: SeverityLevel;
  excoriationSignsLevel: SeverityLevel;
  lichenifiedTextureLevel: SeverityLevel;
  affectedAreaSize: "small" | "medium" | "large" | "unknown";
  imageQuality: ImageQuality;
  summary: string;
  evidenceBasis: string;
  medicalSourceIds: string[];
  confidence: ConfidenceLevel;
  safetyFlag: SafetyFlag;
}

export interface CheckInDto {
  id: string;
  photoEntryId: string | null;
  checkInType: CheckInType;
  loggedAt: string;
  itchScore: number | null;
  drynessScore: number | null;
  inflammationScore: number | null;
  painBurningScore: number | null;
  sleepImpact: boolean | null;
  scratchingTouchingScore: number | null;
  bleedingLevel: SeverityLevel | null;
  weepingOozingLevel: SeverityLevel | null;
  crackingLevel: SeverityLevel | null;
  flakingLevel: SeverityLevel | null;
  eyeAreaInvolved: boolean | null;
  rapidSpreading: boolean | null;
  feverOrSystemicSymptoms: boolean | null;
  crustingLevel: SeverityLevel | null;
  infectionLikeDescription: string | null;
  stressScore: number | null;
  sleepQualityScore: number | null;
  workoutSweat: boolean | null;
  sunExposure: string | null;
  showerTemperature: string | null;
  alcohol: boolean | null;
  dietNote: string | null;
  weatherNote: string | null;
  newProductUsed: boolean | null;
  fragranceOrDetergentExposure: boolean | null;
  freeformNote: string | null;
  knownTriggerIds: string[];
  zones: CheckInZoneDto[];
}

export interface CheckInZoneDto {
  id: string;
  skinZoneId: string;
  itchScore: number | null;
  drynessScore: number | null;
  inflammationScore: number | null;
  note: string | null;
}

export interface ProductDto {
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

export interface RoutineDto {
  id: string;
  name: string;
  routineType: string;
  reminderEnabled: boolean;
  reminderTime: string | null;
  steps: RoutineStepDto[];
}

export interface RoutineStepDto {
  id: string;
  productId: string | null;
  actionLabel: string;
  skinZoneId: string | null;
  frequency: string | null;
  clinicianInstructionNote: string | null;
  sortOrder: number;
}

export interface ReminderPreferenceDto {
  id: string;
  reminderType: ReminderType;
  label: string;
  hour: number;
  minute: number;
  enabled: boolean;
  routineId: string | null;
  skinZoneId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface KnownTriggerDto {
  id: string;
  triggerType: KnownTriggerType;
  label: string;
  notes: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AIInsightDto {
  id: string;
  insightType: string;
  title: string;
  summary: string;
  evidenceJson: unknown;
  evidenceType: MedicalEvidenceType;
  medicalSourceIds: string[];
  promptKey: string | null;
  promptVersion: string | null;
  promptHash: string | null;
  confidence: ConfidenceLevel;
  safetyCategory: string;
  relatedPhotoIds: string[];
  relatedCheckInIds: string[];
  userFeedback: string | null;
  generatedAt: string;
}

export interface TimelineItemDto {
  id: string;
  type: "photo" | "check_in" | "itch_event" | "routine_completion" | "product_usage";
  occurredAt: string;
  skinZoneId: string | null;
  title: string;
  summary: string;
  payload: unknown;
}

export interface MedicalSourceDto {
  id: string;
  sourceName: string;
  organization: string;
  url: string;
  sourceType: string;
  dateAccessed: string;
  lastReviewedAt: string | null;
  relevantAppAreas: string[];
  implementationNote: string;
  active: boolean;
}

export interface CreateCheckInPayload {
  checkInType: CheckInType;
  loggedAt?: string;
  photoEntryId?: string | null;
  knownTriggerIds?: string[];
  itchScore?: number | null;
  drynessScore?: number | null;
  inflammationScore?: number | null;
  painBurningScore?: number | null;
  sleepImpact?: boolean | null;
  scratchingTouchingScore?: number | null;
  bleedingLevel?: SeverityLevel | null;
  weepingOozingLevel?: SeverityLevel | null;
  crackingLevel?: SeverityLevel | null;
  flakingLevel?: SeverityLevel | null;
  eyeAreaInvolved?: boolean | null;
  rapidSpreading?: boolean | null;
  feverOrSystemicSymptoms?: boolean | null;
  crustingLevel?: SeverityLevel | null;
  infectionLikeDescription?: string | null;
  stressScore?: number | null;
  sleepQualityScore?: number | null;
  workoutSweat?: boolean | null;
  sunExposure?: string | null;
  showerTemperature?: string | null;
  alcohol?: boolean | null;
  dietNote?: string | null;
  weatherNote?: string | null;
  newProductUsed?: boolean | null;
  fragranceOrDetergentExposure?: boolean | null;
  freeformNote?: string | null;
  zones?: Array<{
    skinZoneId: string;
    itchScore?: number | null;
    drynessScore?: number | null;
    inflammationScore?: number | null;
    note?: string | null;
  }>;
}
