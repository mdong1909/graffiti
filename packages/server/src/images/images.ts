// The shapes below are the parts of the Cloudflare Images binding this app uses. They are declared
// here, not imported from `void/*`, so packages stay free of `@cloudflare/workers-types` (decisions.md).

type ImagesFit = "scale-down" | "contain" | "cover" | "crop" | "pad" | "squeeze";

type ImagesTransform = {
  width?: number;
  height?: number;
  fit?: ImagesFit;
  /** What's behind a picture that's see-through or doesn't fill its size, as a CSS color. */
  background?: string;
  /** Which edge is kept when `cover` or `crop` cuts some off. The middle when left out. */
  gravity?: "top";
};

type ImagesOutputFormat = "image/png" | "image/jpeg" | "image/webp";

type ImagesOutputOptions = {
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

type ImagesBinding = {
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

type TransformImageOptions = {
  transform?: ImagesTransform;
  output: ImagesOutputOptions;
};

/**
 * Decodes and re-encodes, which drops metadata (EXIF, GPS) and applies the EXIF orientation.
 */
export const transformImage = async (
  bytes: Uint8Array,
  { transform, output }: TransformImageOptions,
): Promise<Uint8Array> => {
  const transformer = getImagesBinding().input(toStream(bytes));
  const result = await (transform ? transformer.transform(transform) : transformer).output(output);

  return new Uint8Array(await new Response(await result.image()).arrayBuffer());
};
