import { setEmailSender } from "@graffiti/email/mailer";
import { setClefFlash } from "@graffiti/server/ai/clef-flash.ts";
import { setPdfFontSource } from "@graffiti/server/pdf/fonts.ts";
import { testFontSource } from "@graffiti/server/pdf/test-font-source.ts";
import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { setConfigSource } from "@graffiti/shared/utils/config.ts";
import { setLogSink } from "@graffiti/shared/utils/logger.ts";
import { loadDevCertificate } from "@graffiti/signing/transports/dev-certificate";
import { setDevCertificateLoader } from "@graffiti/signing/transports/local";
import * as React from "react";
import { z } from "zod";

import { runJobsInProcess } from "../../../src/server/jobs/run-jobs-in-process";
import { readSeedStorageObject, writeSeedStorageObject } from "../storage-objects";
import { REGISTERED_COMPANIES } from "./companies";
import { drawImagesOnCanvas } from "./images";

/** Where the files go. A test keeps them in memory. */
export type SeedFileStore = {
  write: (name: string, bytes: Uint8Array) => string;
  read: (key: string) => Uint8Array<ArrayBuffer> | null;
};

const DEV_SERVER_STORE: SeedFileStore = {
  write: writeSeedStorageObject,
  read: readSeedStorageObject,
};

type SeedEmail = {
  to: Array<string>;
  html: string;
};

/**
 * What the app's functions need outside the Worker: storage, pictures, fonts, a signing certificate and jobs. Emails go
 * nowhere, except that `takeBidToken` finds the link in a vendor's last one, since only its hash is stored.
 */
export const setUpDemoEnvironment = (store = DEV_SERVER_STORE) => {
  // `void db seed` compiles the emails' JSX to calls on a global `React`, which nothing imports.
  Object.assign(globalThis, { React });

  const putFetchBack = answerAsCompanyRegister();
  const emails: Array<SeedEmail> = [];

  setConfigSource(() => ({
    APP_URL: process.env.APP_URL ?? "http://localhost:5173",
    ENCRYPTION_KEY: process.env.ENCRYPTION_KEY,
    ENCRYPTION_SECONDARY_KEY: process.env.ENCRYPTION_SECONDARY_KEY,
    SIGNING_TRANSPORT: "local",
    ACRA_REGISTER_URL: REGISTER_URL,
  }));

  // Every job would say what it did.
  setLogSink((level, message, fields) => {
    if (level === "error") {
      console.error(message, fields);
    }
  });

  setStorageProvider({
    uploadFile: async ({ name, body, key }) => {
      if (key) {
        throw new Error("The demo seed can't store a file under a key of its own");
      }

      return await Promise.resolve({ key: store.write(name, new Uint8Array(body)) });
    },
    getFile: async (key) => await Promise.resolve(store.read(key)),
    // Its key comes from its bytes, so another row can have the same one.
    deleteFile: async () => {},
  });

  drawImagesOnCanvas();
  setPdfFontSource(testFontSource);
  setDevCertificateLoader(loadDevCertificate);

  // The files say themselves which tags the AI gave them.
  setClefFlash({
    isOn: () => false,
    run: async () => await Promise.resolve(JSON.stringify({ answers: {} })),
  });

  // It would look for a logo on the vendor's own site.
  runJobsInProcess({ hold: ["internal.find-vendor-logo"] });

  setEmailSender(async ({ to, html }) => {
    emails.push({
      to: to.map(({ email }) => email),
      html,
    });

    return await Promise.resolve({ ok: true });
  });

  return {
    takeBidToken: (email: string) => {
      const token = emails
        .filter(({ to }) => to.includes(email))
        .flatMap(({ html }) => /\/bid\/([\w-]+)/.exec(html)?.[1] ?? [])
        .at(-1);

      if (!token) {
        throw new Error(`${email} wasn't invited to bid`);
      }

      return token;
    },
    dispose: putFetchBack,
  };
};

const REGISTER_URL = "http://register.test/";

const ZFilters = z.object({
  uen: z.string(),
});

/**
 * Answers as ACRA's register does, about the demo's own companies, and refuses every other request, so a seed never
 * reaches the network. Returns what puts the real `fetch` back.
 */
const answerAsCompanyRegister = () => {
  const realFetch = globalThis.fetch;

  globalThis.fetch = async (input, init) => {
    const { url } = new Request(input, init);

    if (!url.startsWith(REGISTER_URL)) {
      throw new Error(`The demo seed doesn't reach the network (fetch ${url})`);
    }

    const { uen } = ZFilters.parse(JSON.parse(new URL(url).searchParams.get("filters") ?? "{}"));
    const company = REGISTERED_COMPANIES.find((each) => each.uen === uen);

    return await Promise.resolve(
      Response.json({
        success: true,
        result: {
          records: company
            ? [{ entity_name: company.registeredName, uen_status_desc: company.status }]
            : [],
        },
      }),
    );
  };

  return () => {
    globalThis.fetch = realFetch;
  };
};
