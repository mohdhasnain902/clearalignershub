-- F-05/F-06: per-role case visibility scope (all | own | stage).
-- Replaces role-name checks in the case list / detail / file routes.
ALTER TABLE "Role" ADD COLUMN "caseScope" TEXT NOT NULL DEFAULT 'stage';

UPDATE "Role" SET "caseScope" = 'all' WHERE "name" = 'super_admin';
UPDATE "Role" SET "caseScope" = 'own' WHERE "name" IN ('client', 'sub_client');
