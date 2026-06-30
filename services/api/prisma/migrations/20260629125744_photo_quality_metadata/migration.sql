-- AlterTable
ALTER TABLE "PhotoEntry" ADD COLUMN     "fileSizeBytes" INTEGER,
ADD COLUMN     "imageHeight" INTEGER,
ADD COLUMN     "imageMimeType" TEXT,
ADD COLUMN     "imageWidth" INTEGER,
ADD COLUMN     "qualityWarnings" TEXT[];
