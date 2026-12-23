import { fbs } from "fbtee";

import type { Embeddability } from "./embed.ts";
import { describeConfusable, describeForeignLetter } from "./skeleton.ts";
import type { ChangedHands, FindingCode, StoredFinding, WordedFinding } from "./types.ts";

/** A check's name for people, by what it found: "Lookalike". */
function findingLabel(found: FindingCode): string {
  switch (found.code) {
    case "domain-company":
    case "domain-open":
    case "domain-outside":
      return fbs(
        "Domain",
        "Name of the review check that says whether a link is on a company domain",
      );
    case "embed":
      return fbs(
        "Frame",
        "Name of the review check that says whether a site can be shown in a frame",
      );
    case "duplicate-listed":
    case "duplicate-same-host":
    case "duplicate-none":
      return fbs(
        "Duplicate",
        "Name of the review check that looks for an entry with the same link",
      );
    case "lookalike-none":
    case "lookalike-hidden":
    case "lookalike-confusable":
    case "lookalike-foreign":
    case "lookalike-punycode":
    case "lookalike-claims":
    case "lookalike-host":
    case "lookalike-zone":
    case "lookalike-name":
      return fbs(
        "Lookalike",
        "Name of the review check that looks for a submission imitating something people trust",
      );
    case "reachable":
    case "unreachable":
      return fbs("Reachable", "Name of the review check that says whether a link responds");
    case "changed-hands":
      return fbs(
        "Changed hands",
        "Name of the review check that fails when a listed link now points somewhere else",
      );
  }
}

/** Why a site may now belong to someone else, as a sentence for admins. */
export function changedHandsText(changed: ChangedHands): string {
  switch (changed.why) {
    case "answers-again":
      return fbs(
        "This link was unreachable for days and is now responding again.",
        "Why a listed link went back to review: nothing answered for days, and now something does",
      );
    case "back-from-hidden":
      return fbs(
        "Link is responding again after being hidden.",
        "Why an entry hidden for a dead link goes back to review: the link answers again",
      );
    case "access-moved":
      return fbs(
        [
          "Its sign-in moved from the ",
          fbs.param("oldTeam", changed.from),
          " Access team to ",
          fbs.param("newTeam", changed.to),
          ".",
        ],
        "Why a listed link went back to review: it signs people in through another Cloudflare Access team",
      );
    case "access-dropped":
      return fbs(
        [
          "It no longer signs people in through the ",
          fbs.param("team", changed.from),
          " Access team.",
        ],
        "Why a listed link went back to review: it stopped signing people in through Cloudflare Access",
      );
    case "redirects":
      return changed.insecure
        ? fbs(
            ["It now sends people to ", fbs.param("host", changed.location), " without https."],
            "Why a listed link went back to review: it now redirects to another site over plain http",
          )
        : fbs(
            ["It now sends people to ", fbs.param("host", changed.location), "."],
            "Why a listed link went back to review: it now redirects to another site",
          );
  }
}

function embedText(result: Embeddability): string {
  switch (result) {
    case "names-graffiti":
      return fbs(
        "Allows being embedded.",
        "Review check result: the site lets Graffiti show it in a frame",
      );
    case "any-site":
      return fbs(
        "No headers block embedding.",
        "Review check result: the site sends nothing that stops it being shown in a frame",
      );
    case "refuses":
      return fbs(
        "Blocks embedding, so it opens in a new tab.",
        "Review check result: the site refuses to be shown in a frame",
      );
    case "hidden-by-access":
      return fbs(
        "Redirects to a Cloudflare Access login, which can’t be embedded, so it opens in a new tab.",
        "Review check result: the site sends people to a Cloudflare Access login, which can't be framed",
      );
    case "unreachable":
      return fbs(
        "Couldn’t tell, so it opens in a new tab.",
        "Review check result: the site couldn't be fetched to see whether it can be framed",
      );
  }
}

function unreachableText(error: string | null): string {
  switch (error) {
    case "timeout":
      return fbs("Timed out.", "Review check result: fetching the link took too long");
    case "invalid":
      return fbs(
        "This link can’t be checked.",
        "Review check result: the link isn't one Graffiti is allowed to fetch",
      );
    case "network":
    case null:
      return fbs("Unreachable.", "Review check result: nothing answered at the link");
    default:
      return fbs(
        ["Responded with HTTP ", fbs.param("status", error), "."],
        "Review check result: the link answered with an HTTP error status, like 404",
      );
  }
}

/** A finding's sentence: what its check found, or that nothing was. */
export function findingDetail(found: FindingCode): string {
  switch (found.code) {
    case "domain-company":
      return fbs(
        [fbs.param("domain", found.zone), " is a company domain."],
        "Review check result: the link is on a domain the company owns",
      );
    case "domain-open":
      return fbs(
        [
          "Anyone can publish on ",
          fbs.param("domain", found.zone),
          ". Check it belongs to the owners.",
        ],
        "Review check result: the link is on hosting where anyone can publish, like pages.dev",
      );
    case "domain-outside":
      return fbs(
        "Not a company domain.",
        "Review check result: the link isn't on a company domain",
      );
    case "embed":
      return embedText(found.result);
    case "duplicate-listed":
      return fbs(
        [
          "Already listed as ",
          fbs.param("entry", found.title),
          ". Suggest an edit to its owners instead.",
        ],
        "Review check result: another listed entry has the same link",
      );
    case "duplicate-same-host":
      return fbs(
        [fbs.param("entry", found.title), " is on the same host. Check this is a different app."],
        "Review check result: another listed entry is on the same host",
      );
    case "duplicate-none":
      return fbs(
        "No other entry has this link.",
        "Review check result: no listed entry has the same link",
      );
    case "lookalike-none":
      return fbs(
        "Not close to another app’s name or a trusted host.",
        "Review check result: the submission doesn't imitate anything people trust",
      );
    case "lookalike-hidden":
      return fbs(
        [
          "The name has invisible characters (",
          fbs.param("characters", found.characters.join(", ")),
          ").",
        ],
        "Review check result: the name hides invisible characters, listed by code point like U+200B",
      );
    case "lookalike-confusable": {
      const letters = found.letters.map(describeConfusable).join("; ");
      return found.target === null
        ? fbs(
            [
              "The name uses letters from another script that look Latin: ",
              fbs.param("letters", letters),
              ".",
            ],
            "Review check result: the name has letters from another script that pass for Latin ones, each described",
          )
        : fbs(
            [
              "The name uses letters from another script to look like ",
              fbs.param("imitated", found.target),
              ": ",
              fbs.param("letters", letters),
              ".",
            ],
            "Review check result: the name passes for a trusted name using letters from another script, each described",
          );
    }
    case "lookalike-foreign": {
      const letters = found.letters.map(describeForeignLetter).join(", ");
      return found.target === null
        ? fbs(
            ["The name has letters that aren’t plain Latin: ", fbs.param("letters", letters), "."],
            "Review check result: the name mixes in letters that aren't plain Latin, each described",
          )
        : fbs(
            [
              "The name has letters that aren’t plain Latin and looks like ",
              fbs.param("imitated", found.target),
              ": ",
              fbs.param("letters", letters),
              ".",
            ],
            "Review check result: the name passes for a trusted name using letters that aren't plain Latin",
          );
    }
    case "lookalike-punycode":
      return fbs(
        "The host is written in another script, which can imitate a familiar site.",
        "Review check result: the link's host is punycode, written in another script",
      );
    case "lookalike-claims":
      return found.host === null
        ? fbs(
            ["The name says ", fbs.param("trusted", found.name), "."],
            "Review check result: the name claims to be something people trust",
          )
        : fbs(
            [
              "The name says ",
              fbs.param("trusted", found.name),
              ", but the link isn’t ",
              fbs.param("host", found.host),
              ".",
            ],
            "Review check result: the name claims to be something people trust, but links elsewhere",
          );
    case "lookalike-host":
      return fbs(
        [
          "The host looks like ",
          fbs.param("host", found.host),
          " (used by ",
          fbs.param("trusted", found.name),
          ").",
        ],
        "Review check result: the link's host is a letter or so away from a trusted one",
      );
    case "lookalike-zone":
      return fbs(
        ["The host uses the name of ", fbs.param("domain", found.zone), " without being on it."],
        "Review check result: the link's host borrows a company domain's name while on another domain",
      );
    case "lookalike-name":
      return fbs(
        ["The name is nearly the same as ", fbs.param("entry", found.name), "."],
        "Review check result: the name is nearly the same as a listed entry's",
      );
    case "reachable":
      return found.accessTeam !== null
        ? fbs(
            ["Reachable behind Cloudflare Access (", fbs.param("team", found.accessTeam), ")."],
            "Review check result: the link answers behind a Cloudflare Access team's login",
          )
        : found.signIn
          ? fbs(
              "Reachable (requires sign-in).",
              "Review check result: the link answers but asks people to sign in",
            )
          : fbs("Reachable.", "Review check result: the link answers");
    case "unreachable":
      return unreachableText(found.error);
    case "changed-hands":
      return changedHandsText(found);
  }
}

/** A finding in words, whether stored as a code or, before codes, as words. */
export function wordFinding(finding: StoredFinding): WordedFinding {
  if (!("found" in finding)) {
    return finding;
  }
  const { found, ...rest } = finding;
  return { ...rest, label: findingLabel(found), detail: findingDetail(found) };
}
