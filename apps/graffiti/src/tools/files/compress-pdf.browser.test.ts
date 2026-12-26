import { PDF, PdfArray, PdfDict, PdfName, PdfNumber, PdfStream } from "@libpdf/core";
import type { PdfObject } from "@libpdf/core";
import { describe, expect, it } from "vite-plus/test";

import { compressPdf } from "./compress-pdf";

const A4 = { width: 595, height: 842 };

describe("compressPdf", () => {
  it("shrinks a scan to 200 dots an inch and keeps the words and the look", async () => {
    const file = await makePdf(await drawScan("image/jpeg"));
    const compressed = await compressPdf(file);
    const pdf = await load(compressed);
    const [picture] = getPictures(pdf);

    expect(compressed.name).toBe("scan.pdf");
    expect(compressed.type).toBe("application/pdf");
    expect(compressed.size).toBeLessThan(file.size * 0.5);
    expect(picture.getNumber("Width")?.value).toBe(1653);
    expect(pdf.getPage(0)?.extractText().text).toContain("Lift maintenance");

    // The corners of the drawing, and none of them turned or in other colors.
    expect(await readCorners(picture)).toEqual(["red", "green", "blue", "white"]);
  });

  it("shrinks a picture kept without loss", async () => {
    const file = await makePdf(await drawScan("image/png"));
    const compressed = await compressPdf(file);
    const [picture] = getPictures(await load(compressed));

    expect(compressed.size).toBeLessThan(file.size * 0.2);
    expect(await readCorners(picture)).toEqual(["red", "green", "blue", "white"]);
  });

  it("shrinks a gray picture", async () => {
    const file = await makeGrayPdf();
    const compressed = await compressPdf(file);
    const [picture] = getPictures(await load(compressed));

    expect(compressed.size).toBeLessThan(file.size * 0.5);
    expect(picture.getName("ColorSpace")?.value).toBe("DeviceRGB");
  });

  it("leaves a picture alone whose colors a browser would get wrong", async () => {
    const file = await makePdf(await drawScan("image/jpeg"), (picture) => {
      picture.set("Decode", new PdfArray([1, 0, 1, 0, 1, 0].map((value) => PdfNumber.of(value))));
    });

    expect(await compressPdf(file)).toBe(file);
  });

  it("leaves a gray picture with a color profile alone", async () => {
    const calibrated = new PdfArray([
      PdfName.of("CalGray"),
      PdfDict.of({ WhitePoint: new PdfArray([1, 1, 1].map((value) => PdfNumber.of(value))) }),
    ]);
    const file = await makeGrayPdf(calibrated);

    expect(await compressPdf(file)).toBe(file);
  });

  // The second is the same name to a PDF viewer.
  it.each(["ByteRange", "Byte#52ange"])(
    "gives back a PDF signed with /%s as it is",
    async (name) => {
      const pdf = await load(await makePdf(await drawScan("image/jpeg")));
      const signature = PdfDict.of({ [PLACEHOLDER]: new PdfArray([PdfNumber.of(0)]) });

      pdf.getCatalog().set("Perms", PdfDict.of({ DocMDP: pdf.register(signature) }));

      const signed = toFile(rename(await pdf.save(), PLACEHOLDER, name.padEnd(PLACEHOLDER.length)));

      expect(await compressPdf(signed)).toBe(signed);
    },
  );

  it("gives back a locked PDF as it is", async () => {
    const pdf = await load(await makePdf(await drawScan("image/jpeg")));

    pdf.setProtection({ userPassword: "", ownerPassword: "owner" });

    const locked = toFile(await pdf.save());

    expect(await compressPdf(locked)).toBe(locked);
  });

  it("gives back a PDF that can't be read, a small one, and a photo", async () => {
    const broken = new File(["%PDF-1.7", new Uint8Array(2_000_000)], "broken.pdf");
    const small = new File(["%PDF-1.7"], "small.pdf");
    const photo = new File([new Uint8Array(2_000_000)], "photo.jpg");

    expect(await compressPdf(broken)).toBe(broken);
    expect(await compressPdf(small)).toBe(small);
    expect(await compressPdf(photo)).toBe(photo);
  });

  it("keeps the pictures as they are once its time is up", async () => {
    const file = await makePdf(await drawScan("image/jpeg"));

    expect(await compressPdf(file, { timeLimitMs: -1 })).toBe(file);
  });

  it("stops when the upload is canceled", async () => {
    const file = await makePdf(await drawScan("image/jpeg"));

    await expect(compressPdf(file, { signal: AbortSignal.abort() })).rejects.toThrow(/abort/i);
  });
});

/** An A4 page at 300 dots an inch, grainy as a scan is, with a color in each corner. */
const drawScan = async (type: "image/jpeg" | "image/png") => {
  const canvas = new OffscreenCanvas(2480, 3508);
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(canvas.width, canvas.height);

  const next = makeNoise();

  for (let index = 0; index < image.data.length; index += 4) {
    const grain = 225 + (next() % 31);

    image.data.set([grain, grain, grain, 255], index);
  }

  context.putImageData(image, 0, 0);

  for (const [index, color] of ["#f00", "#0f0", "#00f", "#fff"].entries()) {
    context.fillStyle = color;
    context.fillRect((index % 2) * 1980, Math.floor(index / 2) * 3008, 500, 500);
  }

  const blob = await canvas.convertToBlob({ type, quality: 0.97 });

  return new Uint8Array(await blob.arrayBuffer());
};

const makePdf = async (scan: Uint8Array, change?: (picture: PdfStream) => void) => {
  const pdf = PDF.create();
  const page = pdf.addPage(A4);

  page.drawImage(pdf.embedImage(scan), { x: 0, y: 0, ...A4 });
  page.drawText("Lift maintenance", { x: 40, y: 400, size: 12 });

  const [picture] = getPictures(pdf);

  change?.(picture);

  return toFile(await pdf.save());
};

const makeGrayPdf = async (colorSpace: PdfObject = PdfName.of("DeviceGray")) => {
  const pdf = PDF.create();
  const page = pdf.addPage(A4);
  const [width, height] = [2480, 3508];
  const next = makeNoise();
  const data = Uint8Array.from({ length: width * height }, () => 225 + (next() % 31));
  const picture = PdfStream.fromDict(
    {
      Type: PdfName.of("XObject"),
      Subtype: PdfName.of("Image"),
      Width: PdfNumber.of(width),
      Height: PdfNumber.of(height),
      BitsPerComponent: PdfNumber.of(8),
      ColorSpace: colorSpace,
    },
    data,
  );

  page.drawImage(pdf.embedImage(await drawScan("image/jpeg")), { x: 0, y: 0, ...A4 });

  const drawn = page.getResources().getDict("XObject", (ref) => pdf.getObject(ref))!;

  for (const name of drawn.keys()) {
    drawn.set(name, pdf.register(picture));
  }

  return toFile(await pdf.save({ compressStreams: false }));
};

/** As long as the longest name put in its place, so nothing after it moves. */
const PLACEHOLDER = "SignedBytes";

const rename = (bytes: Uint8Array, from: string, to: string) => {
  const at = new TextDecoder("latin1").decode(bytes).indexOf(from);

  expect(at).toBeGreaterThan(0);

  const renamed = new Uint8Array(bytes);

  renamed.set(new TextEncoder().encode(to), at);

  return renamed;
};

const toFile = (bytes: Uint8Array) => {
  // A smaller one is never compressed, so a test of one that stays the same would show nothing.
  expect(bytes.length).toBeGreaterThan(1_000_000);

  return new File([new Uint8Array(bytes)], "scan.pdf", { type: "application/pdf" });
};

/** The same numbers every time, without a pattern a file could be made smaller by. */
const makeNoise = () => {
  let state = 1;

  return () => {
    state = Math.imul(state ^ (state >>> 15), 0x2c_1b_3c_6d) + 0x6d_2b_79_f5;

    return (state ^ (state >>> 13)) >>> 0;
  };
};

const load = async (file: File) => await PDF.load(new Uint8Array(await file.arrayBuffer()));

const getPictures = (pdf: PDF) => {
  const drawn = pdf
    .getPage(0)!
    .getResources()
    .getDict("XObject", (ref) => pdf.getObject(ref))!;

  return [...drawn].map(([, ref]) => {
    const picture = ref.type === "ref" ? pdf.getObject(ref) : ref;

    if (!(picture instanceof PdfStream)) {
      throw new Error("Expected a picture");
    }

    return picture;
  });
};

const readCorners = async (picture: PdfStream) => {
  const bitmap = await createImageBitmap(new Blob([new Uint8Array(picture.data)]));
  const { width, height } = bitmap;
  const context = new OffscreenCanvas(width, height).getContext("2d")!;

  context.drawImage(bitmap, 0, 0);

  return [
    [50, 50],
    [width - 50, 50],
    [50, height - 50],
    [width - 50, height - 50],
  ].map(([x, y]) => {
    const [red, green, blue] = context.getImageData(x, y, 1, 1).data;
    const strong = [red, green, blue].map((value) => value > 200).join();

    return (
      { "true,false,false": "red", "false,true,false": "green", "false,false,true": "blue" }[
        strong
      ] ?? (strong === "true,true,true" ? "white" : strong)
    );
  });
};
