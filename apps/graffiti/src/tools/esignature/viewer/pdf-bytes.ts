type PdfBytesOptions = {
  download: (url: string) => Promise<Uint8Array>;
  /** How long a PDF fetched early waits for someone to open it. */
  holdMs: number;
  /** How many wait at once. */
  maxHeld: number;
};

/** PDFs fetched before their viewer is there to ask for them. */
export const createPdfBytes = ({ download, holdMs, maxHeld }: PdfBytesOptions) => {
  // In memory and only for a moment: a reader who signed out must not be able to open one again.
  const held = new Map<
    string,
    { bytes: Promise<Uint8Array>; timer: ReturnType<typeof setTimeout> }
  >();

  const drop = (url: string) => {
    clearTimeout(held.get(url)?.timer);
    held.delete(url);
  };

  return {
    /** Starts fetching a PDF that is about to be opened. */
    prepare: (url: string) => {
      if (held.has(url)) {
        return;
      }

      const [oldest] = held.keys();

      if (oldest !== undefined && held.size >= maxHeld) {
        drop(oldest);
      }

      const bytes = download(url);

      held.set(url, {
        bytes,
        timer: setTimeout(() => drop(url), holdMs),
      });

      // Opening it asks again, and says what went wrong then.
      bytes.catch(() => drop(url));
    },

    /** The PDF, from the fetch already under way when there is one. Given out once, as pdf.js empties the bytes. */
    take: async (url: string) => {
      const early = held.get(url);

      drop(url);

      return await (early ? early.bytes.catch(async () => await download(url)) : download(url));
    },
  };
};

const downloadPdf = async (url: string) => {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Failed to fetch PDF data: ${response.status}`);
  }

  return new Uint8Array(await response.arrayBuffer());
};

const pdfBytes = createPdfBytes({
  download: downloadPdf,
  holdMs: 30_000,
  maxHeld: 3,
});

export const preparePdf = pdfBytes.prepare;
export const takePdf = pdfBytes.take;
