ALTER TABLE "Product"
ADD COLUMN "zoneIdsUsed" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "patchTestResult" TEXT;

ALTER TABLE "ProductUsageLog"
ADD COLUMN "amount" TEXT,
ADD COLUMN "usedAsPartOfRoutine" BOOLEAN;

ALTER TABLE "RoutineStep"
ADD COLUMN "frequency" TEXT;
