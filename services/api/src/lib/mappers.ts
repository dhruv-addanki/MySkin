import type {
  AIInsightDto,
  CheckInDto,
  ConsentDto,
  KnownTriggerDto,
  MedicalSourceDto,
  PhotoEntryDto,
  ProductDto,
  ReminderPreferenceDto,
  RoutineDto,
  SkinZoneDto,
  TimelineItemDto,
  UserDto
} from "@myskin/shared";

export function mapUser(user: any): UserDto {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    ageRange: user.ageRange,
    skinToneDescription: user.skinToneDescription,
    eczemaHistorySummary: user.eczemaHistorySummary,
    clinicianDiagnosisStatus: user.clinicianDiagnosisStatus
  };
}

export function mapConsent(consent: any): ConsentDto {
  return {
    id: consent.id,
    consentType: consent.consentType,
    consentVersion: consent.consentVersion,
    granted: consent.granted,
    grantedAt: consent.grantedAt?.toISOString() ?? null,
    revokedAt: consent.revokedAt?.toISOString() ?? null
  };
}

export function mapSkinZone(zone: any): SkinZoneDto {
  return {
    id: zone.id,
    name: zone.name,
    bodyRegion: zone.bodyRegion,
    isDefault: zone.isDefault,
    notes: zone.notes
  };
}

export function mapPhoto(photo: any): PhotoEntryDto {
  return {
    id: photo.id,
    skinZoneId: photo.skinZoneId,
    imageUrl: photo.imageUrl,
    capturedAt: photo.capturedAt.toISOString(),
    lightingQuality: photo.lightingQuality,
    blurQuality: photo.blurQuality,
    angleQuality: photo.angleQuality,
    imageWidth: photo.imageWidth,
    imageHeight: photo.imageHeight,
    fileSizeBytes: photo.fileSizeBytes,
    imageMimeType: photo.imageMimeType,
    qualityWarnings: photo.qualityWarnings ?? [],
    userNote: photo.userNote,
    symptomItchScore: photo.symptomItchScore,
    symptomDrynessScore: photo.symptomDrynessScore,
    symptomInflammationScore: photo.symptomInflammationScore,
    symptomPainBurningScore: photo.symptomPainBurningScore,
    aiAnalysisAllowed: photo.aiAnalysisAllowed,
    aiObservation: photo.aiObservation
      ? {
          id: photo.aiObservation.id,
          photoEntryId: photo.aiObservation.photoEntryId,
          promptKey: photo.aiObservation.promptKey,
          promptVersion: photo.aiObservation.promptVersion,
          promptHash: photo.aiObservation.promptHash,
          drynessLevel: photo.aiObservation.drynessLevel,
          textureLevel: photo.aiObservation.textureLevel,
          discolorationLevel: photo.aiObservation.discolorationLevel,
          inflammationColorChangeLevel: photo.aiObservation.inflammationColorChangeLevel,
          excoriationSignsLevel: photo.aiObservation.excoriationSignsLevel,
          lichenifiedTextureLevel: photo.aiObservation.lichenifiedTextureLevel,
          affectedAreaSize: photo.aiObservation.affectedAreaSize,
          imageQuality: photo.aiObservation.imageQuality,
          summary: photo.aiObservation.summary,
          evidenceBasis: photo.aiObservation.evidenceBasis,
          medicalSourceIds: photo.aiObservation.medicalSourceIds,
          confidence: photo.aiObservation.confidence,
          safetyFlag: photo.aiObservation.safetyFlag
        }
      : null
  };
}

export function mapCheckIn(checkIn: any): CheckInDto {
  return {
    id: checkIn.id,
    photoEntryId: checkIn.photoEntryId,
    checkInType: checkIn.checkInType,
    loggedAt: checkIn.loggedAt.toISOString(),
    itchScore: checkIn.itchScore,
    drynessScore: checkIn.drynessScore,
    inflammationScore: checkIn.inflammationScore,
    painBurningScore: checkIn.painBurningScore,
    sleepImpact: checkIn.sleepImpact,
    scratchingTouchingScore: checkIn.scratchingTouchingScore,
    bleedingLevel: checkIn.bleedingLevel,
    weepingOozingLevel: checkIn.weepingOozingLevel,
    crackingLevel: checkIn.crackingLevel,
    flakingLevel: checkIn.flakingLevel,
    eyeAreaInvolved: checkIn.eyeAreaInvolved,
    rapidSpreading: checkIn.rapidSpreading,
    feverOrSystemicSymptoms: checkIn.feverOrSystemicSymptoms,
    crustingLevel: checkIn.crustingLevel,
    infectionLikeDescription: checkIn.infectionLikeDescription,
    stressScore: checkIn.stressScore,
    sleepQualityScore: checkIn.sleepQualityScore,
    workoutSweat: checkIn.workoutSweat,
    sunExposure: checkIn.sunExposure,
    showerTemperature: checkIn.showerTemperature,
    alcohol: checkIn.alcohol,
    dietNote: checkIn.dietNote,
    weatherNote: checkIn.weatherNote,
    newProductUsed: checkIn.newProductUsed,
    fragranceOrDetergentExposure: checkIn.fragranceOrDetergentExposure,
    freeformNote: checkIn.freeformNote,
    knownTriggerIds: (checkIn.triggerLogs ?? []).map((trigger: any) => trigger.knownTriggerId),
    zones: (checkIn.zones ?? []).map((zone: any) => ({
      id: zone.id,
      skinZoneId: zone.skinZoneId,
      itchScore: zone.itchScore,
      drynessScore: zone.drynessScore,
      inflammationScore: zone.inflammationScore,
      note: zone.note
    }))
  };
}

export function mapKnownTrigger(trigger: any): KnownTriggerDto {
  return {
    id: trigger.id,
    triggerType: trigger.triggerType,
    label: trigger.label,
    notes: trigger.notes,
    active: trigger.active,
    createdAt: trigger.createdAt.toISOString(),
    updatedAt: trigger.updatedAt.toISOString()
  };
}

export function mapProduct(product: any): ProductDto {
  return {
    id: product.id,
    name: product.name,
    brand: product.brand,
    productType: product.productType,
    fragranceFree: product.fragranceFree,
    prescription: product.prescription,
    activeIngredient: product.activeIngredient,
    ingredientText: product.ingredientText,
    startedAt: product.startedAt?.toISOString() ?? null,
    stoppedAt: product.stoppedAt?.toISOString() ?? null,
    zoneIdsUsed: product.zoneIdsUsed ?? [],
    patchTestResult: product.patchTestResult,
    notes: product.notes
  };
}

export function mapRoutine(routine: any): RoutineDto {
  return {
    id: routine.id,
    name: routine.name,
    routineType: routine.routineType,
    reminderEnabled: routine.reminderEnabled,
    reminderTime: routine.reminderTime,
    steps: (routine.steps ?? []).map((step: any) => ({
      id: step.id,
      productId: step.productId,
      actionLabel: step.actionLabel,
      skinZoneId: step.skinZoneId,
      frequency: step.frequency,
      clinicianInstructionNote: step.clinicianInstructionNote,
      sortOrder: step.sortOrder
    }))
  };
}

export function mapReminderPreference(reminder: any): ReminderPreferenceDto {
  return {
    id: reminder.id,
    reminderType: reminder.reminderType,
    label: reminder.label,
    hour: reminder.hour,
    minute: reminder.minute,
    enabled: reminder.enabled,
    routineId: reminder.routineId,
    skinZoneId: reminder.skinZoneId,
    createdAt: reminder.createdAt.toISOString(),
    updatedAt: reminder.updatedAt.toISOString()
  };
}

export function mapInsight(insight: any): AIInsightDto {
  return {
    id: insight.id,
    insightType: insight.insightType,
    title: insight.title,
    summary: insight.summary,
    evidenceJson: insight.evidenceJson,
    evidenceType: insight.evidenceType,
    medicalSourceIds: insight.medicalSourceIds,
    promptKey: insight.promptKey,
    promptVersion: insight.promptVersion,
    promptHash: insight.promptHash,
    confidence: insight.confidence,
    safetyCategory: insight.safetyCategory,
    relatedPhotoIds: insight.relatedPhotoIds,
    relatedCheckInIds: insight.relatedCheckInIds,
    userFeedback: insight.userFeedback,
    generatedAt: insight.generatedAt.toISOString()
  };
}

export function mapMedicalSource(source: any): MedicalSourceDto {
  return {
    id: source.id,
    sourceName: source.sourceName,
    organization: source.organization,
    url: source.url,
    sourceType: source.sourceType,
    dateAccessed: source.dateAccessed.toISOString(),
    lastReviewedAt: source.lastReviewedAt?.toISOString() ?? null,
    relevantAppAreas: source.relevantAppAreas,
    implementationNote: source.implementationNote,
    active: source.active
  };
}

export function buildTimeline(photos: any[], checkIns: any[], itchEvents: any[], productUsageLogs: any[], routineCompletions: any[]): TimelineItemDto[] {
  const items: TimelineItemDto[] = [
    ...photos.map((photo) => ({
      id: photo.id,
      type: "photo" as const,
      occurredAt: photo.capturedAt.toISOString(),
      skinZoneId: photo.skinZoneId,
      title: "Skin photo",
      summary: photo.aiObservation?.summary ?? photo.userNote ?? "Photo added to timeline.",
      payload: mapPhoto(photo)
    })),
    ...checkIns.map((checkIn) => ({
      id: checkIn.id,
      type: "check_in" as const,
      occurredAt: checkIn.loggedAt.toISOString(),
      skinZoneId: checkIn.zones?.[0]?.skinZoneId ?? null,
      title: `${checkIn.checkInType.replace("_", " ")} check-in`,
      summary: checkIn.freeformNote ?? `Itch ${checkIn.itchScore ?? "-"}, dryness ${checkIn.drynessScore ?? "-"}`,
      payload: mapCheckIn(checkIn)
    })),
    ...itchEvents.map((event) => ({
      id: event.id,
      type: "itch_event" as const,
      occurredAt: event.startedAt.toISOString(),
      skinZoneId: event.skinZoneId,
      title: "Itch event",
      summary: `Itch ${event.itchBefore}${event.itchAfter == null ? "" : ` to ${event.itchAfter}`}`,
      payload: event
    })),
    ...productUsageLogs.map((log) => ({
      id: log.id,
      type: "product_usage" as const,
      occurredAt: log.usedAt.toISOString(),
      skinZoneId: log.skinZoneId,
      title: log.product?.name ?? "Product used",
      summary: log.reactionNote ?? "Product usage logged.",
      payload: log
    })),
    ...routineCompletions.map((completion) => {
      const routineSteps = completion.routine?.steps ?? [];
      const stepCompletions = completion.stepCompletions ?? [];
      const zoneIds: string[] = Array.from(
        new Set<string>(routineSteps.map((step: any) => step.skinZoneId).filter((value: unknown): value is string => typeof value === "string"))
      );
      const completedSteps = stepCompletions.filter((step: any) => step.completed !== false).length;
      const skippedSteps = stepCompletions.filter((step: any) => step.completed === false).length;
      const stepSummary =
        completedSteps || skippedSteps
          ? `${completedSteps} completed step${completedSteps === 1 ? "" : "s"}${skippedSteps ? `, ${skippedSteps} skipped` : ""}.`
          : "Routine completion logged.";

      return {
        id: completion.id,
        type: "routine_completion" as const,
        occurredAt: completion.completedAt.toISOString(),
        skinZoneId: zoneIds.length === 1 ? zoneIds[0] : null,
        title: completion.routine?.name ?? "Routine completed",
        summary: completion.note ?? stepSummary,
        payload: completion
      };
    })
  ];

  return items.sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
}
