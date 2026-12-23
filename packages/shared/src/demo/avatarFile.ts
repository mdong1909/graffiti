/** An avatar file's id, from its path in `people/`. */
export const avatarFileId = (path: string): string => /([^/]+)\.[a-z]+$/.exec(path)?.[1] ?? path;
