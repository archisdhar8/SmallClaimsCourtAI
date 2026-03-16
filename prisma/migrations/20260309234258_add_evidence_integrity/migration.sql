-- AlterTable
ALTER TABLE "Evidence" ADD COLUMN "attestedAt" DATETIME;
ALTER TABLE "Evidence" ADD COLUMN "authenticityFlags" TEXT;
ALTER TABLE "Evidence" ADD COLUMN "authenticityScore" REAL;
ALTER TABLE "Evidence" ADD COLUMN "metadataFlags" TEXT;

-- CreateTable
CREATE TABLE "EvidenceChallenge" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "evidenceId" TEXT NOT NULL,
    "challengerId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EvidenceChallenge_evidenceId_fkey" FOREIGN KEY ("evidenceId") REFERENCES "Evidence" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EvidenceChallenge_challengerId_fkey" FOREIGN KEY ("challengerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "EvidenceChallenge_evidenceId_challengerId_key" ON "EvidenceChallenge"("evidenceId", "challengerId");
