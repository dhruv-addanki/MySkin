-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT,
    "ageRange" TEXT,
    "skinToneDescription" TEXT,
    "eczemaHistorySummary" TEXT,
    "clinicianDiagnosisStatus" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserConsent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "consentType" TEXT NOT NULL,
    "consentVersion" TEXT NOT NULL,
    "granted" BOOLEAN NOT NULL,
    "grantedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserConsent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MedicalSource" (
    "id" TEXT NOT NULL,
    "sourceName" TEXT NOT NULL,
    "organization" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "dateAccessed" TIMESTAMP(3) NOT NULL,
    "lastReviewedAt" TIMESTAMP(3),
    "relevantAppAreas" TEXT[],
    "implementationNote" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MedicalSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MedicalSourceUsage" (
    "id" TEXT NOT NULL,
    "medicalSourceId" TEXT NOT NULL,
    "usageType" TEXT NOT NULL,
    "usageKey" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MedicalSourceUsage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SkinZone" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "bodyRegion" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SkinZone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PhotoEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "skinZoneId" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lightingQuality" TEXT NOT NULL DEFAULT 'unknown',
    "blurQuality" TEXT NOT NULL DEFAULT 'unknown',
    "angleQuality" TEXT NOT NULL DEFAULT 'unknown',
    "userNote" TEXT,
    "aiAnalysisAllowed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PhotoEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PhotoComparison" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "skinZoneId" TEXT NOT NULL,
    "photoEntryId" TEXT NOT NULL,
    "comparisonPhotoEntryId" TEXT,
    "comparisonType" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "visualChangeJson" JSONB NOT NULL,
    "confidence" TEXT NOT NULL DEFAULT 'low',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PhotoComparison_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIPhotoObservation" (
    "id" TEXT NOT NULL,
    "photoEntryId" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "drynessLevel" TEXT NOT NULL DEFAULT 'unknown',
    "textureLevel" TEXT NOT NULL DEFAULT 'unknown',
    "discolorationLevel" TEXT NOT NULL DEFAULT 'unknown',
    "inflammationColorChangeLevel" TEXT NOT NULL DEFAULT 'unknown',
    "excoriationSignsLevel" TEXT NOT NULL DEFAULT 'unknown',
    "lichenifiedTextureLevel" TEXT NOT NULL DEFAULT 'unknown',
    "affectedAreaSize" TEXT NOT NULL DEFAULT 'unknown',
    "imageQuality" TEXT NOT NULL DEFAULT 'unknown',
    "summary" TEXT NOT NULL,
    "evidenceBasis" TEXT NOT NULL,
    "medicalSourceIds" TEXT[],
    "confidence" TEXT NOT NULL DEFAULT 'low',
    "safetyFlag" TEXT NOT NULL DEFAULT 'none',
    "rawJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AIPhotoObservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CheckIn" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "checkInType" TEXT NOT NULL,
    "loggedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "itchScore" INTEGER,
    "drynessScore" INTEGER,
    "inflammationScore" INTEGER,
    "painBurningScore" INTEGER,
    "sleepImpact" BOOLEAN,
    "scratchingTouchingScore" INTEGER,
    "bleedingLevel" TEXT,
    "weepingOozingLevel" TEXT,
    "crackingLevel" TEXT,
    "flakingLevel" TEXT,
    "stressScore" INTEGER,
    "sleepQualityScore" INTEGER,
    "workoutSweat" BOOLEAN,
    "sunExposure" TEXT,
    "showerTemperature" TEXT,
    "alcohol" BOOLEAN,
    "dietNote" TEXT,
    "weatherNote" TEXT,
    "newProductUsed" BOOLEAN,
    "fragranceOrDetergentExposure" BOOLEAN,
    "freeformNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CheckIn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CheckInZone" (
    "id" TEXT NOT NULL,
    "checkInId" TEXT NOT NULL,
    "skinZoneId" TEXT NOT NULL,
    "itchScore" INTEGER,
    "drynessScore" INTEGER,
    "inflammationScore" INTEGER,
    "note" TEXT,

    CONSTRAINT "CheckInZone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "brand" TEXT,
    "productType" TEXT NOT NULL,
    "fragranceFree" BOOLEAN,
    "prescription" BOOLEAN NOT NULL DEFAULT false,
    "activeIngredient" TEXT,
    "ingredientText" TEXT,
    "startedAt" TIMESTAMP(3),
    "stoppedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductUsageLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "skinZoneId" TEXT,
    "usedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "routineCompletionId" TEXT,
    "reactionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductUsageLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Routine" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "routineType" TEXT NOT NULL,
    "reminderEnabled" BOOLEAN NOT NULL DEFAULT false,
    "reminderTime" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Routine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoutineStep" (
    "id" TEXT NOT NULL,
    "routineId" TEXT NOT NULL,
    "productId" TEXT,
    "actionLabel" TEXT NOT NULL,
    "skinZoneId" TEXT,
    "clinicianInstructionNote" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoutineStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoutineCompletion" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "routineId" TEXT NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RoutineCompletion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoutineStepCompletion" (
    "id" TEXT NOT NULL,
    "routineCompletionId" TEXT NOT NULL,
    "routineStepId" TEXT NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT true,
    "skippedReason" TEXT,

    CONSTRAINT "RoutineStepCompletion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ItchEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "skinZoneId" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "itchBefore" INTEGER NOT NULL,
    "itchAfter" INTEGER,
    "scratched" BOOLEAN,
    "interventionUsed" TEXT,
    "contextNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ItchEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIInsight" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "insightType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "evidenceJson" JSONB NOT NULL,
    "evidenceType" TEXT NOT NULL,
    "medicalSourceIds" TEXT[],
    "confidence" TEXT NOT NULL DEFAULT 'low',
    "safetyCategory" TEXT NOT NULL,
    "relatedPhotoIds" TEXT[],
    "relatedCheckInIds" TEXT[],
    "userFeedback" TEXT,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AIInsight_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIPromptVersion" (
    "id" TEXT NOT NULL,
    "promptKey" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "medicalSourceIds" TEXT[],
    "promptHash" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "retiredAt" TIMESTAMP(3),

    CONSTRAINT "AIPromptVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DermReport" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "includedZoneIds" TEXT[],
    "includedSections" TEXT[],
    "pdfUrl" TEXT,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DermReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "UserConsent_userId_consentType_idx" ON "UserConsent"("userId", "consentType");

-- CreateIndex
CREATE UNIQUE INDEX "UserConsent_userId_consentType_consentVersion_key" ON "UserConsent"("userId", "consentType", "consentVersion");

-- CreateIndex
CREATE INDEX "MedicalSourceUsage_usageType_usageKey_idx" ON "MedicalSourceUsage"("usageType", "usageKey");

-- CreateIndex
CREATE UNIQUE INDEX "MedicalSourceUsage_medicalSourceId_usageType_usageKey_key" ON "MedicalSourceUsage"("medicalSourceId", "usageType", "usageKey");

-- CreateIndex
CREATE INDEX "SkinZone_userId_idx" ON "SkinZone"("userId");

-- CreateIndex
CREATE INDEX "PhotoEntry_userId_skinZoneId_capturedAt_idx" ON "PhotoEntry"("userId", "skinZoneId", "capturedAt");

-- CreateIndex
CREATE UNIQUE INDEX "AIPhotoObservation_photoEntryId_key" ON "AIPhotoObservation"("photoEntryId");

-- CreateIndex
CREATE INDEX "CheckIn_userId_loggedAt_idx" ON "CheckIn"("userId", "loggedAt");

-- CreateIndex
CREATE INDEX "Product_userId_idx" ON "Product"("userId");

-- CreateIndex
CREATE INDEX "ProductUsageLog_userId_usedAt_idx" ON "ProductUsageLog"("userId", "usedAt");

-- CreateIndex
CREATE INDEX "Routine_userId_idx" ON "Routine"("userId");

-- CreateIndex
CREATE INDEX "RoutineCompletion_userId_completedAt_idx" ON "RoutineCompletion"("userId", "completedAt");

-- CreateIndex
CREATE INDEX "ItchEvent_userId_startedAt_idx" ON "ItchEvent"("userId", "startedAt");

-- CreateIndex
CREATE INDEX "AIInsight_userId_generatedAt_idx" ON "AIInsight"("userId", "generatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "AIPromptVersion_promptKey_version_key" ON "AIPromptVersion"("promptKey", "version");

-- CreateIndex
CREATE INDEX "DermReport_userId_generatedAt_idx" ON "DermReport"("userId", "generatedAt");

-- AddForeignKey
ALTER TABLE "UserConsent" ADD CONSTRAINT "UserConsent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedicalSourceUsage" ADD CONSTRAINT "MedicalSourceUsage_medicalSourceId_fkey" FOREIGN KEY ("medicalSourceId") REFERENCES "MedicalSource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkinZone" ADD CONSTRAINT "SkinZone_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhotoEntry" ADD CONSTRAINT "PhotoEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhotoEntry" ADD CONSTRAINT "PhotoEntry_skinZoneId_fkey" FOREIGN KEY ("skinZoneId") REFERENCES "SkinZone"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhotoComparison" ADD CONSTRAINT "PhotoComparison_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhotoComparison" ADD CONSTRAINT "PhotoComparison_skinZoneId_fkey" FOREIGN KEY ("skinZoneId") REFERENCES "SkinZone"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhotoComparison" ADD CONSTRAINT "PhotoComparison_photoEntryId_fkey" FOREIGN KEY ("photoEntryId") REFERENCES "PhotoEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhotoComparison" ADD CONSTRAINT "PhotoComparison_comparisonPhotoEntryId_fkey" FOREIGN KEY ("comparisonPhotoEntryId") REFERENCES "PhotoEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIPhotoObservation" ADD CONSTRAINT "AIPhotoObservation_photoEntryId_fkey" FOREIGN KEY ("photoEntryId") REFERENCES "PhotoEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckIn" ADD CONSTRAINT "CheckIn_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckInZone" ADD CONSTRAINT "CheckInZone_checkInId_fkey" FOREIGN KEY ("checkInId") REFERENCES "CheckIn"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckInZone" ADD CONSTRAINT "CheckInZone_skinZoneId_fkey" FOREIGN KEY ("skinZoneId") REFERENCES "SkinZone"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductUsageLog" ADD CONSTRAINT "ProductUsageLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductUsageLog" ADD CONSTRAINT "ProductUsageLog_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductUsageLog" ADD CONSTRAINT "ProductUsageLog_skinZoneId_fkey" FOREIGN KEY ("skinZoneId") REFERENCES "SkinZone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductUsageLog" ADD CONSTRAINT "ProductUsageLog_routineCompletionId_fkey" FOREIGN KEY ("routineCompletionId") REFERENCES "RoutineCompletion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Routine" ADD CONSTRAINT "Routine_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoutineStep" ADD CONSTRAINT "RoutineStep_routineId_fkey" FOREIGN KEY ("routineId") REFERENCES "Routine"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoutineStep" ADD CONSTRAINT "RoutineStep_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoutineStep" ADD CONSTRAINT "RoutineStep_skinZoneId_fkey" FOREIGN KEY ("skinZoneId") REFERENCES "SkinZone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoutineCompletion" ADD CONSTRAINT "RoutineCompletion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoutineCompletion" ADD CONSTRAINT "RoutineCompletion_routineId_fkey" FOREIGN KEY ("routineId") REFERENCES "Routine"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoutineStepCompletion" ADD CONSTRAINT "RoutineStepCompletion_routineCompletionId_fkey" FOREIGN KEY ("routineCompletionId") REFERENCES "RoutineCompletion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoutineStepCompletion" ADD CONSTRAINT "RoutineStepCompletion_routineStepId_fkey" FOREIGN KEY ("routineStepId") REFERENCES "RoutineStep"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItchEvent" ADD CONSTRAINT "ItchEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItchEvent" ADD CONSTRAINT "ItchEvent_skinZoneId_fkey" FOREIGN KEY ("skinZoneId") REFERENCES "SkinZone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIInsight" ADD CONSTRAINT "AIInsight_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DermReport" ADD CONSTRAINT "DermReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
