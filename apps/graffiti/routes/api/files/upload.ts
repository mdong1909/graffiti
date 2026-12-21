import { getDocumentUploadSizeLimit } from '@graffiti/lib/constants/app';
import { createFileDownloadToken } from '@graffiti/lib/server-only/storage/file-download-token';
import { putFileServerSide } from '@graffiti/lib/universal/upload/put-file.server';
import { defineHandler } from 'void';
import { requireAuth } from 'void/auth';

const PDF_MAGIC = '%PDF-';

export const POST = defineHandler(async (c) => {
  requireAuth(c);

  const maxBytes = getDocumentUploadSizeLimit() * 1024 * 1024;

  const contentLength = Number(c.req.header('content-length') ?? 0);

  if (contentLength > maxBytes + 1024 * 1024) {
    return c.json({ error: 'File too large' }, 413);
  }

  const body = await c.req.parseBody().catch(() => null);
  const file = body?.file;

  if (!(file instanceof File)) {
    return c.json({ error: 'Expected a "file" field' }, 400);
  }

  if (file.size > maxBytes) {
    return c.json({ error: 'File too large' }, 413);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());

  if (new TextDecoder().decode(bytes.subarray(0, PDF_MAGIC.length)) !== PDF_MAGIC) {
    return c.json({ error: 'Only PDF files can be uploaded' }, 415);
  }

  const { data: key } = await putFileServerSide(
    new File([bytes], file.name, {
      type: 'application/pdf',
    }),
  );

  const token = createFileDownloadToken({
    key,
    isInline: true,
    now: Date.now(),
  });

  return c.json({
    key,
    url: `/api/files/${token}`,
  });
});
