import { db } from "@graffiti/db";
import { getCertificateStatus } from "@graffiti/lib/server-only/cert/cert-status";
import { sql } from "drizzle-orm";
import { defineHandler } from "void";

type CheckStatus = "ok" | "warning" | "error";

export const GET = defineHandler(async (c) => {
  const checks: {
    database: { status: CheckStatus };
    certificate: { status: CheckStatus };
  } = {
    database: { status: "ok" },
    certificate: { status: "ok" },
  };

  let overallStatus: CheckStatus = "ok";

  try {
    await db.execute(sql`SELECT 1`);
  } catch {
    checks.database = { status: "error" };
    overallStatus = "error";
  }

  try {
    const certStatus = await getCertificateStatus();

    if (certStatus.isAvailable) {
      checks.certificate = { status: "ok" };
    } else {
      checks.certificate = { status: "warning" };

      if (overallStatus === "ok") {
        overallStatus = "warning";
      }
    }
  } catch {
    checks.certificate = { status: "error" };
    overallStatus = "error";
  }

  return c.json(
    {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      checks,
    },
    overallStatus === "error" ? 500 : 200,
  );
});
