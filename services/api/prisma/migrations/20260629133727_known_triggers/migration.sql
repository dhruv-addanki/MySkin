-- CreateTable
CREATE TABLE "KnownTrigger" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "triggerType" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "notes" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KnownTrigger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CheckInTrigger" (
    "id" TEXT NOT NULL,
    "checkInId" TEXT NOT NULL,
    "knownTriggerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CheckInTrigger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "KnownTrigger_userId_active_idx" ON "KnownTrigger"("userId", "active");

-- CreateIndex
CREATE UNIQUE INDEX "KnownTrigger_userId_triggerType_label_key" ON "KnownTrigger"("userId", "triggerType", "label");

-- CreateIndex
CREATE INDEX "CheckInTrigger_knownTriggerId_idx" ON "CheckInTrigger"("knownTriggerId");

-- CreateIndex
CREATE UNIQUE INDEX "CheckInTrigger_checkInId_knownTriggerId_key" ON "CheckInTrigger"("checkInId", "knownTriggerId");

-- AddForeignKey
ALTER TABLE "KnownTrigger" ADD CONSTRAINT "KnownTrigger_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckInTrigger" ADD CONSTRAINT "CheckInTrigger_checkInId_fkey" FOREIGN KEY ("checkInId") REFERENCES "CheckIn"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckInTrigger" ADD CONSTRAINT "CheckInTrigger_knownTriggerId_fkey" FOREIGN KEY ("knownTriggerId") REFERENCES "KnownTrigger"("id") ON DELETE CASCADE ON UPDATE CASCADE;
