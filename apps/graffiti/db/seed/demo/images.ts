import { toBuffer } from "@graffiti/server/buffer.ts";
import { setImagesBinding } from "@graffiti/server/images/images.ts";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import type { Canvas } from "@napi-rs/canvas";

type ImagesBinding = Parameters<typeof setImagesBinding>[0];
type Transformer = ReturnType<ImagesBinding["input"]>;
type Transform = Parameters<Transformer["transform"]>[0];
type Output = Parameters<Transformer["output"]>[0];

/** Stands in for the Images binding, which only a Worker has. */
export const drawImagesOnCanvas = () => {
  setImagesBinding({
    input: (stream) => createTransformer(stream, {}),
  });
};

const createTransformer = (
  stream: ReadableStream<Uint8Array>,
  transform: Transform,
): Transformer => ({
  transform: (next) => createTransformer(stream, { ...transform, ...next }),
  output: async (output) => {
    const source = toBuffer(await new Response(stream).arrayBuffer());
    const bytes = await encode(await draw(source, transform), output);

    return {
      image: () => new Blob([new Uint8Array(bytes)]).stream(),
    };
  },
});

const draw = async (source: Buffer, { width, height, fit, background, gravity }: Transform) => {
  const image = await loadImage(source);
  const across = (width ?? image.width) / image.width;
  const down = (height ?? image.height) / image.height;
  const fills = fit === "cover" || fit === "crop";
  const scale = fills
    ? Math.max(across, down)
    : Math.min(width ? across : down, height ? down : across, fit === "scale-down" ? 1 : Infinity);
  const drawn = { width: image.width * scale, height: image.height * scale };
  const isBoxed = fills || fit === "pad";
  const canvas = createCanvas(
    Math.round(isBoxed && width ? width : drawn.width),
    Math.round(isBoxed && height ? height : drawn.height),
  );
  const context = canvas.getContext("2d");

  if (background) {
    context.fillStyle = background;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }

  context.drawImage(
    image,
    (canvas.width - drawn.width) / 2,
    gravity === "top" ? 0 : (canvas.height - drawn.height) / 2,
    drawn.width,
    drawn.height,
  );

  return canvas;
};

const encode = async (canvas: Canvas, { format, quality }: Output) => {
  if (format === "image/png") {
    return await canvas.encode("png");
  }

  return await canvas.encode(format === "image/jpeg" ? "jpeg" : "webp", quality);
};
