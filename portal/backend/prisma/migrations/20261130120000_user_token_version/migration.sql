-- F-20: JWT revocation. Existing sessions keep working because every issued
-- token from now on carries ver=0 and old tokens without `ver` are read as 0.
ALTER TABLE "User" ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0;
