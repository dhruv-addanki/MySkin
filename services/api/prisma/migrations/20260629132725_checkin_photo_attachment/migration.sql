-- AlterTable
ALTER TABLE "CheckIn" ADD COLUMN     "photoEntryId" TEXT;

-- CreateIndex
CREATE INDEX "CheckIn_photoEntryId_idx" ON "CheckIn"("photoEntryId");

-- AddForeignKey
ALTER TABLE "CheckIn" ADD CONSTRAINT "CheckIn_photoEntryId_fkey" FOREIGN KEY ("photoEntryId") REFERENCES "PhotoEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE;
