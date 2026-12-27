import { AccessAuth2FAEmailTemplate } from "@graffiti/email/templates/access-auth-2fa";
import { BidReceiptEmailTemplate } from "@graffiti/email/templates/bid-receipt";
import { ConfirmEmailTemplate } from "@graffiti/email/templates/confirm-email";
import { ConfirmTeamEmailTemplate } from "@graffiti/email/templates/confirm-team-email";
import { DocumentCancelTemplate } from "@graffiti/email/templates/document-cancel";
import { DocumentCompletedEmailTemplate } from "@graffiti/email/templates/document-completed";
import { DocumentInviteEmailTemplate } from "@graffiti/email/templates/document-invite";
import { DocumentPendingEmailTemplate } from "@graffiti/email/templates/document-pending";
import { DocumentRecipientSignedEmailTemplate } from "@graffiti/email/templates/document-recipient-signed";
import { DocumentRejectedEmail } from "@graffiti/email/templates/document-rejected";
import { DocumentRejectionConfirmedEmail } from "@graffiti/email/templates/document-rejection-confirmed";
import { DocumentReminderEmailTemplate } from "@graffiti/email/templates/document-reminder";
import { DocumentSuperDeleteEmailTemplate } from "@graffiti/email/templates/document-super-delete";
import { EmailChangeTemplate } from "@graffiti/email/templates/email-change";
import { FeedbackEmailTemplate } from "@graffiti/email/templates/feedback";
import { ForgotPasswordTemplate } from "@graffiti/email/templates/forgot-password";
import { PasskeyCodeTemplate } from "@graffiti/email/templates/passkey-code";
import { RecipientExpiredTemplate } from "@graffiti/email/templates/recipient-expired";
import { RecipientRemovedByAdminEmailTemplate } from "@graffiti/email/templates/recipient-removed-by-admin";
import { ResetPasswordTemplate } from "@graffiti/email/templates/reset-password";
import { TeamEmailRemovedTemplate } from "@graffiti/email/templates/team-email-removed";
import { TeamInviteEmailTemplate } from "@graffiti/email/templates/team-invite";
import { TeamJoinEmailTemplate } from "@graffiti/email/templates/team-join";
import { TeamLeaveEmailTemplate } from "@graffiti/email/templates/team-leave";
import { TenderInviteEmailTemplate } from "@graffiti/email/templates/tender-invite";
import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import type { ReactElement } from "react";

export type EmailSample = {
  /** Its address, `/emails/<slug>`. */
  slug: string;
  group: "Signing" | "Tenders" | "Account" | "Estate" | "Feedback";
  title: string;
  subject: string;
  to: string;
  /** What makes the app send it. */
  when: string;
  /** Its file in `packages/email/templates`. */
  template: string;
  /** The file that sends it. The subject above is a copy of the one there. */
  sentFrom: string;
  react: ReactElement;
};

/** Stands in for the app's address in image links, until `render-email.server.ts` puts the images in. */
export const ASSETS = "https://assets.invalid";

const APP = "https://graffiti.example";
const TEAM = "Placeholder Estate";
const DOCUMENT = "Lot 14 purchase agreement";
const OWNER = "Namey McFakerson";
const OWNER_EMAIL = "namey@example.com";
const SIGNER = "Testy Sampleton";
const SIGNER_EMAIL = "testy@example.com";
const REJECTION = "The settlement date is wrong.";
const SIGN_LINK = `${APP}/sign/sample`;
const DOCUMENT_LINK = `${APP}/documents/sample`;

/** Every email the app sends, drawn by its real template with made-up data. */
export const EMAIL_SAMPLES: ReadonlyArray<EmailSample> = [
  {
    slug: "signing-request",
    group: "Signing",
    title: "Signing request",
    subject: `${TEAM} invited you to sign a document`,
    to: "Signer",
    when: "A document is sent, the next signer’s turn comes up, or a signer is replaced.",
    template: "document-invite",
    sentFrom: "apps/graffiti/src/tools/esignature/emails/send-signing-email.handler.server.ts",
    react: (
      <DocumentInviteEmailTemplate
        documentName={DOCUMENT}
        inviterName={OWNER}
        inviterEmail={OWNER_EMAIL}
        signDocumentLink={SIGN_LINK}
        assetBaseUrl={ASSETS}
        role={RecipientRole.SIGNER}
        teamName={TEAM}
        customBody={`${TEAM} has invited you to sign the document "${DOCUMENT}".`}
      />
    ),
  },
  {
    slug: "signing-request-sender",
    group: "Signing",
    title: "Signing request, with sender details",
    subject: `${TEAM} invited you to sign a document`,
    to: "Signer",
    when: "The same, when the estate’s setting to include sender details is on.",
    template: "document-invite",
    sentFrom: "apps/graffiti/src/tools/esignature/emails/send-signing-email.handler.server.ts",
    react: (
      <DocumentInviteEmailTemplate
        documentName={DOCUMENT}
        inviterName={OWNER}
        inviterEmail={OWNER_EMAIL}
        signDocumentLink={SIGN_LINK}
        assetBaseUrl={ASSETS}
        role={RecipientRole.SIGNER}
        teamName={TEAM}
        includeSenderDetails
        customBody={`${OWNER} on behalf of "${TEAM}" has invited you to sign the document "${DOCUMENT}".`}
      />
    ),
  },
  {
    slug: "manual-resend",
    group: "Signing",
    title: "Manual resend",
    subject: `Reminder: ${TEAM} invited you to sign a document`,
    to: "Signer",
    when: "Someone resends the document.",
    template: "document-invite",
    sentFrom: "apps/graffiti/src/tools/esignature/documents/resend-document.server.ts",
    react: (
      <DocumentInviteEmailTemplate
        documentName={DOCUMENT}
        inviterName={OWNER}
        inviterEmail={OWNER_EMAIL}
        signDocumentLink={SIGN_LINK}
        assetBaseUrl={ASSETS}
        role={RecipientRole.SIGNER}
        teamName={TEAM}
        customBody={`${TEAM} has invited you to sign the document "${DOCUMENT}".`}
      />
    ),
  },
  {
    slug: "automatic-reminder",
    group: "Signing",
    title: "Automatic reminder",
    subject: `Reminder: ${TEAM} invited you to sign a document`,
    to: "Signer",
    when: "The scheduled sweep finds an unsigned document.",
    template: "document-reminder",
    sentFrom:
      "apps/graffiti/src/tools/esignature/emails/process-signing-reminder.handler.server.ts",
    react: (
      <DocumentReminderEmailTemplate
        documentName={DOCUMENT}
        assetBaseUrl={ASSETS}
        recipientName={SIGNER}
        signDocumentLink={SIGN_LINK}
        role={RecipientRole.SIGNER}
      />
    ),
  },
  {
    slug: "verification-code",
    group: "Signing",
    title: "Document verification code",
    subject: "Your two-factor authentication code",
    to: "Signer",
    when: "A signer asks for the emailed code a document requires.",
    template: "access-auth-2fa",
    sentFrom: "apps/graffiti/src/server/2fa/email/send-2fa-token-email.ts",
    react: (
      <AccessAuth2FAEmailTemplate
        documentTitle={DOCUMENT}
        userName={SIGNER}
        userEmail={SIGNER_EMAIL}
        code="482913"
        expiresInMinutes={5}
        assetBaseUrl={ASSETS}
      />
    ),
  },
  {
    slug: "waiting-for-others",
    group: "Signing",
    title: "Waiting for others",
    subject: "Waiting for others to complete signing",
    to: "Signer who just signed",
    when: "They sign while others still have to.",
    template: "document-pending",
    sentFrom:
      "apps/graffiti/src/tools/esignature/emails/send-document-pending-email.handler.server.ts",
    react: <DocumentPendingEmailTemplate documentName={DOCUMENT} assetBaseUrl={ASSETS} />,
  },
  {
    slug: "someone-signed",
    group: "Signing",
    title: "Someone signed",
    subject: `${SIGNER} has signed "${DOCUMENT}"`,
    to: "Document owner",
    when: "A signer other than the owner signs.",
    template: "document-recipient-signed",
    sentFrom:
      "apps/graffiti/src/tools/esignature/emails/send-recipient-signed-email.handler.server.ts",
    react: (
      <DocumentRecipientSignedEmailTemplate
        documentName={DOCUMENT}
        assetBaseUrl={ASSETS}
        recipientName={SIGNER}
        recipientEmail={SIGNER_EMAIL}
      />
    ),
  },
  {
    slug: "signing-complete",
    group: "Signing",
    title: "Signing complete",
    subject: `Signed · ${DOCUMENT}`,
    to: "Owner and recipients invited by email, including CC",
    when: "The finished document is sealed. Its PDFs are attached if they fit in 5 MiB.",
    template: "document-completed",
    sentFrom:
      "apps/graffiti/src/tools/esignature/emails/send-document-completed-emails.handler.server.ts",
    react: (
      <DocumentCompletedEmailTemplate
        owner
        documentName={DOCUMENT}
        assetBaseUrl={ASSETS}
        signedPdfLink={DOCUMENT_LINK}
        downloadLink={DOCUMENT_LINK}
      />
    ),
  },
  {
    slug: "rejected-owner",
    group: "Signing",
    title: "Rejected, to the owner",
    subject: `Document "${DOCUMENT}" - Rejected by ${SIGNER}`,
    to: "Document owner",
    when: "A signer rejects.",
    template: "document-rejected",
    sentFrom: "apps/graffiti/src/tools/esignature/emails/send-rejection-emails.handler.server.ts",
    react: (
      <DocumentRejectedEmail
        documentName={DOCUMENT}
        assetBaseUrl={ASSETS}
        recipientName={SIGNER}
        documentUrl={DOCUMENT_LINK}
        rejectionReason={REJECTION}
      />
    ),
  },
  {
    slug: "rejected-signer",
    group: "Signing",
    title: "Rejected, to the signer",
    subject: `Document "${DOCUMENT}" - Rejection Confirmed`,
    to: "Signer who rejected",
    when: "A signer rejects.",
    template: "document-rejection-confirmed",
    sentFrom: "apps/graffiti/src/tools/esignature/emails/send-rejection-emails.handler.server.ts",
    react: (
      <DocumentRejectionConfirmedEmail
        documentName={DOCUMENT}
        assetBaseUrl={ASSETS}
        recipientName={SIGNER}
        documentOwnerName={OWNER}
        reason={REJECTION}
      />
    ),
  },
  {
    slug: "cancelled",
    group: "Signing",
    title: "Document cancelled",
    subject: `Document "${DOCUMENT}" Cancelled`,
    to: "Signers already contacted",
    when: "The document is cancelled, or another signer rejects it.",
    template: "document-cancel",
    sentFrom:
      "apps/graffiti/src/tools/esignature/emails/send-document-cancelled-emails.handler.server.ts",
    react: (
      <DocumentCancelTemplate
        documentName={DOCUMENT}
        assetBaseUrl={ASSETS}
        inviterName={OWNER}
        inviterEmail={OWNER_EMAIL}
        cancellationReason="The document has been cancelled."
      />
    ),
  },
  {
    slug: "window-expired",
    group: "Signing",
    title: "Signing window expired",
    subject: `Signing window expired for "${SIGNER}" on "${DOCUMENT}"`,
    to: "Document owner",
    when: "A signer’s deadline passes.",
    template: "recipient-expired",
    sentFrom:
      "apps/graffiti/src/tools/esignature/emails/send-owner-recipient-expired-email.handler.server.ts",
    react: (
      <RecipientExpiredTemplate
        documentName={DOCUMENT}
        assetBaseUrl={ASSETS}
        recipientName={SIGNER}
        recipientEmail={SIGNER_EMAIL}
        documentLink={DOCUMENT_LINK}
      />
    ),
  },
  {
    slug: "recipient-removed",
    group: "Signing",
    title: "Recipient removed by an admin",
    subject: "A recipient has been removed from your document",
    to: "Document owner",
    when: "A site admin removes a recipient.",
    template: "recipient-removed-by-admin",
    sentFrom:
      "apps/graffiti/src/tools/esignature/emails/send-admin-recipient-removed-emails.handler.server.ts",
    react: (
      <RecipientRemovedByAdminEmailTemplate
        documentName={DOCUMENT}
        assetBaseUrl={ASSETS}
        recipientName={SIGNER}
        recipientEmail={SIGNER_EMAIL}
      />
    ),
  },
  {
    slug: "document-deleted",
    group: "Signing",
    title: "Document deleted by an admin",
    subject: "Document Deleted!",
    to: "Document owner",
    when: "A site admin deletes a document.",
    template: "document-super-delete",
    sentFrom: "apps/graffiti/src/tools/esignature/documents/send-delete-email.server.ts",
    react: (
      <DocumentSuperDeleteEmailTemplate
        documentName={DOCUMENT}
        assetBaseUrl={ASSETS}
        reason="Uploaded to the wrong estate."
      />
    ),
  },
  {
    slug: "tender-invite",
    group: "Tenders",
    title: "Invited to bid",
    subject: "Riverside Estate invited you to bid: Lift maintenance",
    to: "Vendor",
    when: "An estate member opens a tender, invites another vendor or sends a new link.",
    template: "tender-invite",
    sentFrom: "apps/graffiti/src/tools/tenders/invite-vendors.server.ts",
    react: (
      <TenderInviteEmailTemplate
        assetBaseUrl={ASSETS}
        teamName="Riverside Estate"
        vendorName="Up Example"
        title="Lift maintenance"
        closesAt="31 January 2027 at 17:00 GMT+8"
        bidLink={`${APP}/bid/sample`}
        declineLink={`${APP}/bid/sample?decline=1`}
      />
    ),
  },
  {
    slug: "bid-receipt",
    group: "Tenders",
    title: "Bid received",
    subject: "Riverside Estate received your bid: Lift maintenance",
    to: "Vendor",
    when: "A vendor sends a bid, or replaces the one they sent.",
    template: "bid-receipt",
    sentFrom: "apps/graffiti/src/tools/tenders/send-bid-receipt.server.ts",
    react: (
      <BidReceiptEmailTemplate
        assetBaseUrl={ASSETS}
        teamName="Riverside Estate"
        vendorName="Up Example"
        company="UP EXAMPLE PTE. LTD. (UEN 201912345K)"
        title="Lift maintenance"
        fileName="price.pdf"
        receivedAt="Fri, Jan 22, 2027 at 5:00 PM (Asia/Singapore)"
        receivedAtUtc="2027-01-22 09:00:05 UTC"
        sha256="9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08"
        isReplacement={false}
      />
    ),
  },
  {
    slug: "confirm-email",
    group: "Account",
    title: "Confirm your email",
    subject: "Please confirm your email",
    to: "Account holder",
    when: "An account’s address isn’t confirmed yet.",
    template: "confirm-email",
    sentFrom: "packages/server/src/auth/send-verification-email.ts",
    react: (
      <ConfirmEmailTemplate confirmationLink={`${APP}/verify-email/sample`} assetBaseUrl={ASSETS} />
    ),
  },
  {
    slug: "forgot-password",
    group: "Account",
    title: "Forgot password",
    subject: "Forgot Password?",
    to: "Account holder",
    when: "They ask for a reset link.",
    template: "forgot-password",
    sentFrom: "packages/server/src/auth/send-reset-password-email.ts",
    react: (
      <ForgotPasswordTemplate
        resetPasswordLink={`${APP}/reset-password/sample`}
        assetBaseUrl={ASSETS}
      />
    ),
  },
  {
    slug: "password-reset",
    group: "Account",
    title: "Password reset",
    subject: "Password Reset Success!",
    to: "Account holder",
    when: "They finish a reset from the emailed link.",
    template: "reset-password",
    sentFrom: "apps/graffiti/src/server/auth/send-password-changed-email.ts",
    react: (
      <ResetPasswordTemplate
        userName={OWNER}
        userEmail={OWNER_EMAIL}
        source="RESET"
        assetBaseUrl={ASSETS}
      />
    ),
  },
  {
    slug: "password-changed",
    group: "Account",
    title: "Password changed in settings",
    subject: "Your password was changed",
    to: "Account holder",
    when: "They change it while signed in.",
    template: "reset-password",
    sentFrom: "apps/graffiti/src/server/auth/send-password-changed-email.ts",
    react: (
      <ResetPasswordTemplate
        userName={OWNER}
        userEmail={OWNER_EMAIL}
        source="UPDATE"
        assetBaseUrl={ASSETS}
      />
    ),
  },
  {
    slug: "email-change",
    group: "Account",
    title: "Approve an email change",
    subject: "Approve your Graffiti email change",
    to: "Account holder",
    when: "An admin asks to change their sign-in address.",
    template: "email-change",
    sentFrom: "apps/graffiti/src/server/auth/email-change.ts",
    react: (
      <EmailChangeTemplate
        code="48291307"
        newEmail="new@example.com"
        expiresInMinutes={15}
        settingsUrl={APP + "/settings#profile"}
      />
    ),
  },
  {
    slug: "email-change-new",
    group: "Account",
    title: "Verify the new email",
    subject: "Verify your new Graffiti email",
    to: "New address",
    when: "The member must verify the proposed address as well.",
    template: "email-change",
    sentFrom: "apps/graffiti/src/server/auth/email-change.ts",
    react: (
      <EmailChangeTemplate
        code="14352081"
        newEmail={null}
        expiresInMinutes={15}
        settingsUrl={APP + "/settings#profile"}
      />
    ),
  },
  {
    slug: "passkey-code",
    group: "Account",
    title: "Passkey code",
    subject: "Your code to add a passkey",
    to: "Account holder",
    when: "They confirm it’s them before adding a passkey.",
    template: "passkey-code",
    sentFrom: "apps/graffiti/src/server/auth/send-passkey-code-email.ts",
    react: (
      <PasskeyCodeTemplate
        userName={OWNER}
        code="482913"
        expiresInMinutes={10}
        assetBaseUrl={ASSETS}
      />
    ),
  },
  {
    slug: "team-invite",
    group: "Estate",
    title: "Estate invite",
    subject: `You have been invited to join ${TEAM} on Graffiti`,
    to: "Invited person",
    when: "A member is invited, or the invite is resent.",
    template: "team-invite",
    sentFrom: "apps/graffiti/src/server/team/create-team-member-invites.ts",
    react: (
      <TeamInviteEmailTemplate
        assetBaseUrl={ASSETS}
        baseUrl={APP}
        senderName={OWNER}
        teamName={TEAM}
        token="sample"
      />
    ),
  },
  {
    slug: "member-joined",
    group: "Estate",
    title: "Member joined",
    subject: "A new member has joined your estate",
    to: "Estate admins",
    when: "Someone joins the estate.",
    template: "team-join",
    sentFrom:
      "apps/graffiti/src/server/jobs/definitions/emails/send-team-member-joined-email.handler.ts",
    react: (
      <TeamJoinEmailTemplate
        assetBaseUrl={ASSETS}
        baseUrl={APP}
        memberName={SIGNER}
        memberEmail={SIGNER_EMAIL}
        teamName={TEAM}
      />
    ),
  },
  {
    slug: "member-left",
    group: "Estate",
    title: "Member left",
    subject: "A member has left your estate",
    to: "Estate admins",
    when: "A membership ends.",
    template: "team-leave",
    sentFrom:
      "apps/graffiti/src/server/jobs/definitions/emails/send-team-member-left-email.handler.ts",
    react: (
      <TeamLeaveEmailTemplate
        assetBaseUrl={ASSETS}
        baseUrl={APP}
        memberName={SIGNER}
        memberEmail={SIGNER_EMAIL}
        teamName={TEAM}
      />
    ),
  },
  {
    slug: "confirm-team-email",
    group: "Estate",
    title: "Confirm an estate email",
    subject: `A request to use your email has been initiated by ${TEAM} on Graffiti`,
    to: "The address being added",
    when: "Someone adds an estate email address.",
    template: "confirm-team-email",
    sentFrom: "apps/graffiti/src/server/team/create-team-email-verification.ts",
    react: (
      <ConfirmTeamEmailTemplate
        assetBaseUrl={ASSETS}
        baseUrl={APP}
        teamName={TEAM}
        token="sample"
      />
    ),
  },
  {
    slug: "team-email-removed",
    group: "Estate",
    title: "Estate email removed",
    subject: `Estate email has been revoked for ${TEAM}`,
    to: "Estate owner",
    when: "The estate email address is removed.",
    template: "team-email-removed",
    sentFrom: "apps/graffiti/src/server/team/delete-team-email.ts",
    react: (
      <TeamEmailRemovedTemplate
        assetBaseUrl={ASSETS}
        teamEmail="office@example.com"
        teamName={TEAM}
      />
    ),
  },
  {
    slug: "feedback",
    group: "Feedback",
    title: "Feedback sent",
    subject: `Bug from ${SIGNER}`,
    to: "Whoever runs Graffiti, at a fixed address",
    when: "Someone sends feedback and its files are in. Files past 5 MB go in further emails.",
    template: "feedback",
    sentFrom: "apps/graffiti/src/tools/feedback/send-feedback-email.handler.server.ts",
    react: (
      <FeedbackEmailTemplate
        assetBaseUrl={ASSETS}
        kind="Bug"
        message={
          "The preview of a contract stays blank after I upload it. I expected to see its first page.\n\nIt shows up if I reload, so the file itself is fine."
        }
        senderName={SIGNER}
        senderEmail={SIGNER_EMAIL}
        page={{ title: "Files", url: `${APP}/files` }}
        section={DOCUMENT}
        trail={["Home", "Files"]}
        device={["Chrome 142.0.7444.59", "macOS 15.6", "1440×900 @2x", "Light"]}
        errors={["Failed to load the preview: the request timed out."]}
        version="0a1b2c3"
        missingFileCount={0}
        tooLargeFiles={["screen-recording.mp4 (18.2 MB)"]}
      />
    ),
  },
];
