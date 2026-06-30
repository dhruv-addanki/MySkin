-- CreateTable
CREATE TABLE "DermReportAnnotation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dermReportId" TEXT NOT NULL,
    "sectionKey" TEXT NOT NULL,
    "note" TEXT,
    "replacementText" TEXT,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DermReportAnnotation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DermReportAnnotation_userId_dermReportId_idx" ON "DermReportAnnotation"("userId", "dermReportId");

-- CreateIndex
CREATE INDEX "DermReportAnnotation_dermReportId_sectionKey_idx" ON "DermReportAnnotation"("dermReportId", "sectionKey");

-- AddForeignKey
ALTER TABLE "DermReportAnnotation" ADD CONSTRAINT "DermReportAnnotation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DermReportAnnotation" ADD CONSTRAINT "DermReportAnnotation_dermReportId_fkey" FOREIGN KEY ("dermReportId") REFERENCES "DermReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;
