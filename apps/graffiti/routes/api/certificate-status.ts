import { getCertificateStatus } from '@graffiti/lib/server-only/cert/cert-status';
import { defineHandler } from 'void';

export const GET = defineHandler(async (c) => {
  try {
    const certStatus = await getCertificateStatus();

    return c.json({
      isAvailable: certStatus.isAvailable,
      timestamp: new Date().toISOString(),
    });
  } catch {
    return c.json(
      {
        isAvailable: false,
        timestamp: new Date().toISOString(),
      },
      500,
    );
  }
});
