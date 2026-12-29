import { describe, expect, it } from "vite-plus/test";

import { findAuthenticSender } from "./find-authentic-sender.ts";

const PASSED = "mx.cloudflare.net; spf=pass; dkim=pass; dmarc=pass";

const find = (from: string | Array<string>, ...results: Array<string>) =>
  findAuthenticSender([
    ...results.map((value) => ({
      key: "authentication-results",
      line: `Authentication-Results: ${value}`,
    })),
    ...[from].flat().map((value) => ({ key: "from", line: `From: ${value}` })),
  ]);

describe("findAuthenticSender", () => {
  it.each([
    "ann@example.com",
    "Ann Tan <ann@example.com>",
    '"Tan, Ann (Council)" <ann@example.com>',
    "=?utf-8?q?Ann?= <ann@example.com>",
    "Ann\r\n <ann@example.com> (home)",
  ])("reads the address of %j", (from) => {
    expect(find(from, PASSED)).toBe("ann@example.com");
  });

  it.each([
    "mx.cloudflare.net; dmarc=fail",
    "mx.cloudflare.net; dmarc=none",
    "mx.cloudflare.net; spf=pass; dkim=pass",
    "mx.cloudflare.net; dmarc=passed",
    "mx.evil.com; dmarc=pass",
    "mx.cloudflare.net.evil.com; dmarc=pass",
    "mx.cloudflare.net; dmarc=pass header.from=evil.com",
  ])("refuses an email that Cloudflare answered %j about", (results) => {
    expect(find("ann@example.com", results)).toBeNull();
  });

  it("refuses an email with no answer", () => {
    expect(find("ann@example.com")).toBeNull();
  });

  it("goes by Cloudflare's answer, not one the sender wrote below it", () => {
    expect(find("ann@example.com", "mx.cloudflare.net; dmarc=fail", PASSED)).toBeNull();
  });

  it.each([
    'mx.cloudflare.net; spf=pass smtp.mailfrom="; dmarc=pass "@evil.com; dmarc=fail',
    "mx.cloudflare.net; spf=pass (; dmarc=pass ); dmarc=fail",
    "mx.cloudflare.net; spf=pass smtp.mailfrom=a; dmarc=pass @evil.com; dmarc=fail",
    'mx.cloudflare.net; dmarc=pass; spf=pass smtp.mailfrom="',
  ])("isn't fooled by an answer hidden in the envelope's sender: %j", (results) => {
    expect(find("ann@example.com", results)).toBeNull();
  });

  it.each([
    [["ann@example.com", "mallory@evil.com"]],
    [["ann@example.com, mallory@evil.com"]],
    [["<ann@example.com> <mallory@evil.com>"]],
    [["ann@example.com <mallory@evil.com>"]],
  ])("refuses a From that names more than one address: %j", (from) => {
    expect(find(from, PASSED)).toBeNull();
  });
});
