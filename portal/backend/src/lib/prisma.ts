// Shared Prisma client — one instance per process (avoids connection exhaustion).
import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();
