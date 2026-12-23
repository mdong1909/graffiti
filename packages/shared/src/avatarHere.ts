/* What an avatar's presence ring takes, as plain data presence code builds on either side. */

/** What `AccountAvatar`'s `here` takes: someone's color, and whether they're idle. */
export interface AvatarHere {
  color: string;
  idle?: boolean | undefined;
}
