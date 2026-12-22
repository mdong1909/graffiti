import { getSigningTimestampAuthority } from "@graffiti/shared/constants/app.ts";
import { HttpTimestampAuthority } from "@libpdf/core";
import { once } from "remeda";

const setupTimestampAuthorities = once(() => {
  const timestampAuthority = getSigningTimestampAuthority();

  if (!timestampAuthority) {
    return null;
  }

  const timestampAuthorities = timestampAuthority
    .trim()
    .split(",")
    .filter(Boolean)
    .map((url) => {
      return new HttpTimestampAuthority(url);
    });

  return timestampAuthorities;
});

export const getTimestampAuthority = () => {
  const authorities = setupTimestampAuthorities();

  if (!authorities) {
    return null;
  }

  // Pick a random authority
  return authorities[Math.floor(Math.random() * authorities.length)];
};
