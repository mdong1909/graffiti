/** Several screens of tiles. A tile's picture is about 10 KB, and a post's about 80 KB. */
const MAX_KEPT = 200;

const kept = new Map<string, HTMLImageElement>();

/**
 * Loads a file's picture, or holds on to one that's on the page, so the next page that shows it has it at once. The
 * server lets no cache keep one (`PRIVATE_FILE_HEADERS`), and a browser forgets it soon after its page is left, unless
 * an image still has it. These are only in the open page's memory, and go with it or with `forgetPictures`.
 */
export const keepPicture = (path: string) => {
  const known = kept.get(path);

  if (known) {
    kept.delete(path);
    kept.set(path, known);

    return;
  }

  const picture = new Image();

  picture.fetchPriority = "low";
  picture.onerror = () => {
    kept.delete(path);
  };
  picture.src = path;
  kept.set(path, picture);

  const [oldest] = kept.keys();

  if (kept.size > MAX_KEPT && oldest !== undefined) {
    kept.delete(oldest);
  }
};

export const isPictureKept = (path: string) => {
  const picture = kept.get(path);

  return picture !== undefined && picture.complete && picture.naturalWidth > 0;
};

/** For when the person who could see them is no longer signed in. */
export const forgetPictures = () => {
  kept.clear();
};
