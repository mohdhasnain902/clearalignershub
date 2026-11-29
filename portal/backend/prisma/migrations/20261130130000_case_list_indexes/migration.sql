-- F-25: list/dashboard queries filter on deletedAt, the case-scope columns and
-- sort by createdAt. Without these every page load scanned PatientCase.
CREATE INDEX "PatientCase_deletedAt_createdAt_idx" ON "PatientCase"("deletedAt", "createdAt");
CREATE INDEX "PatientCase_clientId_idx" ON "PatientCase"("clientId");
CREATE INDEX "PatientCase_plannerId_idx" ON "PatientCase"("plannerId");
CREATE INDEX "PatientCase_qaId_idx" ON "PatientCase"("qaId");
CREATE INDEX "PatientCase_postProcessingId_idx" ON "PatientCase"("postProcessingId");
