import { AudienceNote } from "../markdown/AudienceNote.tsx";

/**
 * Who reads a conversation open to everyone who sees its subject, beside its composer: everyone
 * signed in, or the people `label` names where its subject has an audience of its own.
 */
export function SubjectAudience({ label }: { label: string | undefined }) {
  return label === undefined ? (
    <AudienceNote audience="everyone" />
  ) : (
    <AudienceNote audience="group" label={label} />
  );
}
