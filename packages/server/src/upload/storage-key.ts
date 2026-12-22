import { alphaid } from "@graffiti/shared/id.ts";
import slugify from "@sindresorhus/slugify";

/**
 * The server picks every object key. The random prefix keeps names unique and unguessable, and
 * the slug keeps whatever the client called the file out of the key.
 */
export const buildStorageKey = (fileName: string) => {
  const extensionStart = fileName.lastIndexOf(".");
  const hasExtension = extensionStart > 0;

  const name = hasExtension ? fileName.slice(0, extensionStart) : fileName;
  const extension = hasExtension
    ? fileName
        .slice(extensionStart)
        .toLowerCase()
        .replaceAll(/[^.a-z0-9]/g, "")
    : "";

  let slug = slugify(name);

  if (slug.length === 0 || slug.length > 100) {
    slug = alphaid(8);
  }

  return `${alphaid(12)}/${slug}${extension}`;
};
