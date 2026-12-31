import { writeReadPdfResult } from "./read-pdf-result";
import { readUpload } from "./read-upload";

// Nobody waits for it, so a long scan gets much longer than an upload does.
const TIME_LIMIT_MS = 60_000;

/** What an uploader's browser would have sent with the PDF at `url`, as text. */
export const readStoredPdf = async (url: string) => {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`The PDF answered ${response.status}`);
  }

  const { preview, sample, text } = await readUpload(
    new File([await response.blob()], "file.pdf", { type: "application/pdf" }),
    TIME_LIMIT_MS,
  );

  return writeReadPdfResult({
    preview: preview ? await readBase64(preview) : null,
    sample: sample ? await sample.text() : null,
    text: text ? await text.text() : null,
  });
};

const readBase64 = async (file: File) => {
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();

    reader.addEventListener("load", () => resolve(String(reader.result)));
    reader.addEventListener("error", () => reject(new Error("The picture couldn't be read")));
    reader.readAsDataURL(file);
  });

  return url.slice(url.indexOf(",") + 1);
};
