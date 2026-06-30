ALTER TABLE "AIPhotoObservation"
ADD COLUMN "promptKey" TEXT,
ADD COLUMN "promptVersion" TEXT,
ADD COLUMN "promptHash" TEXT;

ALTER TABLE "AIInsight"
ADD COLUMN "promptKey" TEXT,
ADD COLUMN "promptVersion" TEXT,
ADD COLUMN "promptHash" TEXT;
