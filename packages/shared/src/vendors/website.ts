import { registrableDomain } from "../review/checks/link.ts";
import type { VendorContact } from "./vendor.ts";

/** The site of the first contact whose email is at the company's own domain. Null when none is. */
export const getVendorWebsite = (contacts: ReadonlyArray<Pick<VendorContact, "email">>) => {
  for (const { email } of contacts) {
    const host = email.slice(email.lastIndexOf("@") + 1).toLowerCase();

    if (email.includes("@") && isPublicHost(host)) {
      const domain = registrableDomain(host);

      if (!SHARED_MAIL.has(domain) && !SHARED_MAIL_NAMES.has(domain.split(".")[0])) {
        return domain;
      }
    }
  }

  return null;
};

/** Whether a host is a name on the public internet: never an IP address, or a name kept for tests or private networks. */
export const isPublicHost = (host: string) => {
  const labels = host.toLowerCase().split(".");
  const last = labels.at(-1) ?? "";

  return (
    labels.length >= 2 &&
    host.length <= 253 &&
    labels.every((label) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) &&
    /^([a-z]{2,}|xn--[a-z0-9-]+)$/.test(last) &&
    !RESERVED_ENDINGS.has(last) &&
    !(labels.at(-2) === "example" && ["com", "net", "org"].includes(last))
  );
};

const RESERVED_ENDINGS = new Set([
  "example",
  "test",
  "invalid",
  "localhost",
  "local",
  "internal",
  "lan",
  "home",
  "corp",
  "arpa",
  "onion",
]);

// Anyone can have an address there, so their site says nothing of the vendor.
const SHARED_MAIL_NAMES = new Set(["gmail", "googlemail", "hotmail", "outlook", "live", "yahoo"]);

const SHARED_MAIL = new Set([
  "ymail.com",
  "rocketmail.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "pm.me",
  "gmx.com",
  "gmx.net",
  "mail.com",
  "zoho.com",
  "zohomail.com",
  "fastmail.com",
  "qq.com",
  "163.com",
  "126.com",
  "singnet.com.sg",
  "starhub.net.sg",
  "pacific.net.sg",
]);
