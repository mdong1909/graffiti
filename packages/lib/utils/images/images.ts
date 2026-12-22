// The shapes below are the parts of the Cloudflare Images binding this app uses. They are declared
// here, not imported from `void/*`, so packages stay free of `@cloudflare/workers-types` (decisions.md).

export type ImagesInfo = {
  format: string;
  width?: number;
  height?: number;
  fileSize?: number;
};

type ImagesFit = "scale-down" | "contain" | "cover" | "crop" | "pad" | "squeeze";

export type ImagesTransform = {
  width?: number;
  height?: number;
  fit?: ImagesFit;
};

type ImagesOutputFormat = "image/png" | "image/jpeg" | "image/webp";

export type ImagesOutputOptions = {
  format: ImagesOutputFormat;
  quality?: number;
};

type ImagesResult = {
  image: () => ReadableStream<Uint8Array> | Promise<ReadableStream<Uint8Array>>;
};

type ImagesTransformer = {
  transform: (transform: ImagesTransform) => ImagesTransformer;
  output: (options: ImagesOutputOptions) => Promise<ImagesResult>;
};

export type ImagesBinding = {
  info: (stream: ReadableStream<Uint8Array>) => Promise<ImagesInfo>;
  input: (stream: ReadableStream<Uint8Array>) => ImagesTransformer;
};

let imagesBinding: ImagesBinding | undefined;

/**
 * The app's middleware hands over `c.env.IMAGES`, so packages never import `void/*`.
 */
export const setImagesBinding = (binding: ImagesBinding) => {
  imagesBinding = binding;
};

const getImagesBinding = (): ImagesBinding => {
  if (!imagesBinding) {
    throw new Error(
      "The Images binding is not set. Call setImagesBinding() from the app middleware.",
    );
  }

  return imagesBinding;
};

// A `Blob` makes a fresh stream every call; the binding consumes a stream, so one cannot be reused.
const toStream = (bytes: Uint8Array) => new Blob([new Uint8Array(bytes)]).stream();

export const readImageInfo = async (
  bytes: Uint8Array,
  images: ImagesBinding = getImagesBinding(),
) => {
  return await images.info(toStream(bytes));
};

export type TransformImageOptions = {
  transform?: ImagesTransform;
  output: ImagesOutputOptions;
  images?: ImagesBinding;
};

/**
 * Decodes and re-encodes, which drops metadata (EXIF, GPS) and applies the EXIF orientation.
 */
export const transformImage = async (
  bytes: Uint8Array,
  { transform, output, images = getImagesBinding() }: TransformImageOptions,
): Promise<Uint8Array> => {
  const transformer = images.input(toStream(bytes));
  const result = await (transform ? transformer.transform(transform) : transformer).output(output);

  return new Uint8Array(await new Response(await result.image()).arrayBuffer());
};
