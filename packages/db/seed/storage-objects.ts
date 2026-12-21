import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ASSETS_DIR = path.join(__dirname, '../../../assets');
const LOGO_PATH = path.join(__dirname, '../../assets/logo.png');
const CONTENT_LOGO_PATH = path.join(__dirname, '../../assets/content-alignment-logo.png');

export const SEED_LOGO_KEY = 'seed/logo.png';
export const SEED_BRANDING_LOGO_KEY = 'seed/branding-logo.png';

// VOID-WORKAROUND(seed-storage): a Node seed cannot write to the dev server's R2. Rows point at a key
// derived from the PDF's contents, and E2E global setup uploads every object listed below.
export const seedStorageKey = (base64Pdf: string) =>
  `seed/${createHash('sha256').update(base64Pdf).digest('hex').slice(0, 16)}.pdf`;

type SeedStorageObject = {
  key: string;
  body: Buffer;
  contentType: string;
};

export const listSeedStorageObjects = (): Array<SeedStorageObject> => {
  const pdfs = fs
    .readdirSync(ASSETS_DIR)
    .filter((name) => name.endsWith('.pdf'))
    .map((name) => {
      const body = fs.readFileSync(path.join(ASSETS_DIR, name));

      return {
        key: seedStorageKey(body.toString('base64')),
        body,
        contentType: 'application/pdf',
      };
    });

  const logo = fs.readFileSync(LOGO_PATH);
  const contentLogo = fs.readFileSync(CONTENT_LOGO_PATH);

  return [
    ...pdfs,
    {
      key: SEED_LOGO_KEY,
      body: contentLogo,
      contentType: 'image/png',
    },
    {
      key: SEED_BRANDING_LOGO_KEY,
      body: logo,
      contentType: 'image/png',
    },
  ];
};
