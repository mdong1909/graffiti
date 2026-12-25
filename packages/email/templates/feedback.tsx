import { Body, Container, Head, Html, Link, Preview, Section, Text } from "../components";
import { TemplateBrandingLogo } from "../template-components/template-branding-logo";

export type FeedbackEmailProps = {
  assetBaseUrl: string;
  /** "Bug", "Idea". */
  kind: string;
  message: string;
  senderName: string;
  senderEmail: string;
  /** Null when the sender took it off. Its `url` is null when it can't be linked to. */
  page: { title: string; url: string | null } | null;
  /** The part of the page it points at. */
  section: string | null;
  /** The pages before that one, oldest first. */
  trail: ReadonlyArray<string>;
  device: ReadonlyArray<string>;
  errors: ReadonlyArray<string>;
  version: string | null;
  /** How many files never finished uploading. */
  missingFileCount: number;
  /** Files over what an email can hold, each with its size. */
  tooLargeFiles: ReadonlyArray<string>;
};

export const FeedbackEmailTemplate = ({
  assetBaseUrl = "http://localhost:3002",
  kind = "Bug",
  message = "",
  senderName = "John Doe",
  senderEmail = "johndoe@example.com",
  page = null,
  section = null,
  trail = [],
  device = [],
  errors = [],
  version = null,
  missingFileCount = 0,
  tooLargeFiles = [],
}: FeedbackEmailProps) => (
  <Html>
    <Head />
    <Body className="mx-auto my-auto font-sans">
      <Preview>{message.slice(0, 140)}</Preview>

      <Section className="bg-background">
        <Container className="mx-auto mt-8 mb-2 max-w-xl rounded-lg border border-border border-solid p-4">
          <TemplateBrandingLogo assetBaseUrl={assetBaseUrl} className="mb-4 h-6" />

          <Text className="my-0 font-semibold text-foreground text-lg">
            {kind} from {senderName}
          </Text>
          <Text className="my-0 text-muted-foreground text-sm">
            {senderEmail}. Reply to this email to answer them.
          </Text>

          <Section className="my-4 rounded-lg bg-muted px-4 py-3">
            <Text className="my-0 whitespace-pre-line break-words text-base text-foreground">
              {message}
            </Text>
          </Section>

          {missingFileCount > 0 && (
            <Text className="my-2 text-foreground text-sm">
              {missingFileCount === 1
                ? "1 file didn’t finish uploading, so it isn’t attached."
                : `${missingFileCount} files didn’t finish uploading, so they aren’t attached.`}
            </Text>
          )}
          {tooLargeFiles.length > 0 && (
            <Text className="my-2 break-words text-foreground text-sm">
              Too large to email: {tooLargeFiles.join(", ")}. Kept in the app’s storage for 90 days.
            </Text>
          )}

          {page && (
            <Detail label="Page">
              {page.url ? (
                <Link href={page.url} className="text-foreground underline">
                  {page.title || page.url}
                </Link>
              ) : (
                page.title
              )}
            </Detail>
          )}
          {section && <Detail label="About">{section}</Detail>}
          {trail.length > 0 && <Detail label="Pages before">{trail.join(" → ")}</Detail>}
          {errors.length > 0 && (
            <Detail label="Errors">
              {errors.map((error, index) => (
                <span key={index} className="block">
                  {error}
                </span>
              ))}
            </Detail>
          )}
          {device.length > 0 && <Detail label="Device">{device.join(", ")}</Detail>}
          {version && <Detail label="Version">{version}</Detail>}
        </Container>
      </Section>
    </Body>
  </Html>
);

const Detail = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <Text className="my-2 break-words text-foreground text-sm">
    <span className="block text-muted-foreground text-xs">{label}</span>
    {children}
  </Text>
);
