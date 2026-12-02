import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../src/lib/prisma.js";

// Only meaningful on a DB created by `migrate deploy && db seed`; set CHECK_SEED_DEFAULTS=1 for that run.
const run = process.env.CHECK_SEED_DEFAULTS === "1";

test("seed: non-super roles are view-only, super_admin holds every permission", { skip: !run }, async () => {
  const all = await prisma.permission.count({ where: { deletedAt: null } });
  const sa = await prisma.rolePermission.count({ where: { role: { name: "super_admin" } } });
  assert.equal(sa, all);
  for (const name of ["case_submission", "quality_check", "treatment_planner", "post_processing", "client", "sub_client"]) {
    const rows = await prisma.rolePermission.findMany({ where: { role: { name } }, include: { permission: true } });
    assert.deepEqual(rows.map((r) => r.permission.name).sort(), ["patient-cases-detail", "patient-cases-list"], name);
  }
  await prisma.$disconnect();
});
