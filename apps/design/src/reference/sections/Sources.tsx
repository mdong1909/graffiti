import { GRAFFITI_VOID_APP } from "@graffiti/shared/connect/voidApps.js";
import { tintText } from "@graffiti/shared/theme/color.ts";
import { InlineReference } from "@graffiti/ui/InlineReference";
import { ListRow } from "@graffiti/ui/ListRow";
import { OpenInButton as OpenInSiteButton } from "@graffiti/ui/OpenInButton";
import { ReferenceCard } from "@graffiti/ui/ReferenceCard";
import { ReferenceEmbed } from "@graffiti/ui/ReferenceEmbed";
import { ReferenceHoverCard } from "@graffiti/ui/ReferenceHoverCard";
import { RowList } from "@graffiti/ui/RowList";
import { Box, Stack, Text } from "@mantine/core";
import {
  ArticleIcon,
  FileTextIcon,
  GitPullRequestIcon,
  SprayBottleIcon,
} from "@phosphor-icons/react";

import { ConnectPrompt } from "../../app/client/ConnectAccess.tsx";
import { HomeSection } from "../../app/client/home/HomeSection.tsx";
import { Section } from "../../app/client/Section.tsx";
import { HeaderServices } from "../../app/client/services/HeaderServices.tsx";
import { OpenInButton } from "../../app/client/services/OpenInButton.tsx";
import { SourceLink } from "../../app/client/services/SourceLink.tsx";
import { ORIGINS } from "../../app/shared/origins.ts";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

const JIRA_SEARCH = `${ORIGINS.jira}/issues/?jql=assignee%3DcurrentUser()`;

const DEMO_PULL_REQUEST = "https://example.com/example/widgets/pull/1234";

/** A made-up pull request's card, for `ReferenceCard`'s demos. */
function DemoPullRequestCard() {
  return (
    <ReferenceCard
      mark={<GitPullRequestIcon size={20} weight="bold" />}
      markColor="teal"
      title="Retry flaky tests before paging"
      subtitle="example/widgets#1234"
      summary="Retries an integration test that fails on a cold start before it pages anyone."
      facts={["by Namey McFakerson", "3 files changed"]}
    />
  );
}

export function SourcesSection() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Sources"
        description="Graffiti shows what other services hold, so every page says which services it reads, every section which one its content comes from, and every link out to a service looks the same."
      />

      <Entry
        name="HeaderServices"
        from="apps/design/src/app/client/services/HeaderServices.tsx"
        purpose="The header’s marks for the services a page reads: what it declares (FatePage’s services, or usePageServices) and what its connect prompts still need. Missing ones come first, dashed, with Connect N, and clicking lists every service with Connect for the missing ones. The shell draws it; a page only declares its services."
      >
        <Variant label="Jira, Backstage, and Confluence, as you’re connected">
          <HeaderServices services={["jira", "backstage", "confluence"]} />
        </Variant>
      </Entry>

      <Entry
        name="ConnectPrompt"
        from="apps/design/src/app/client/ConnectAccess.tsx"
        purpose="Where content needs a service the viewer hasn’t connected: one line with the service’s mark, its connect prompt, and Connect, shown only while it’s missing, so place it unconditionally. A prompt standing in for a whole page draws a panel instead."
      >
        <Variant label="for Sentry, shown while it’s missing">
          <ConnectPrompt service="sentry" />
        </Variant>
      </Entry>

      <Entry
        name="SourceLink"
        from="apps/design/src/app/client/services/SourceLink.tsx"
        purpose="The service’s mark and name at the end of a section’s heading, opening the original in a new tab: the Jira filter, the Confluence space, the team’s Backstage page. Sections take it as their source; don’t place it yourself. A source needs somewhere to open, so href is required: with nothing to link to, leave the source out, since a bare service name only says where the data was fetched. sourceAt(service, href) gives none when the href is missing. Lists that mix sources, like Activity, mark each line instead."
        props={[
          ["service", "the service it comes from"],
          ["href", "the original, required"],
        ]}
      >
        <Variant label="With the original">
          <SourceLink service="jira" href={JIRA_SEARCH} />
        </Variant>
      </Entry>

      <Entry
        name="OpenInButton"
        from="apps/design/src/app/client/services/OpenInButton.tsx"
        purpose="Opens what a page or row is about in the service it comes from: the service’s mark, Open in and its name, and an outbound arrow, in a new tab. Use it for every link out to a service, in a page’s actions, a sidebar’s facts, or a row; a section’s heading takes a source instead. Another app’s page or a public site passes its name or label and its mark to @graffiti/ui/OpenInButton, the service-free version. Both apps’ tests flag Open in, View in, or Reply in written anywhere else, and any wording for a new tab but “Open in new tab”."
      >
        <Variant label="in a page’s actions or facts">
          <OpenInButton service="karma" href={ORIGINS.karma} />
        </Variant>
        <Variant label="verb Reply, where a reply box would be, when only the service can add to it">
          <OpenInButton service="google-chat" verb="Reply" href={ORIGINS.googleChat} />
        </Variant>
        <Variant label="a label of its own, for a public site">
          <OpenInSiteButton
            href="https://example.com"
            label="Read on the blog"
            mark={<ArticleIcon size={14} />}
          />
        </Variant>
        <Variant label="iconOnly, in a row with no room for the words">
          <OpenInButton service="sourcebot" href={ORIGINS.sourcebot} iconOnly />
        </Variant>
        <Variant label="href undefined, while a page’s preview doesn’t know it yet">
          <OpenInButton service="backstage" href={undefined} />
        </Variant>
        <Variant label="another app opening a person’s page in Graffiti">
          <OpenInSiteButton
            href={`${GRAFFITI_VOID_APP.origin}/~leelorem`}
            name={GRAFFITI_VOID_APP.name}
            mark={<SprayBottleIcon size={14} color={tintText(GRAFFITI_VOID_APP.color)} />}
          />
        </Variant>
      </Entry>

      <Entry
        name="ReferenceCard"
        from="@graffiti/ui/ReferenceCard"
        purpose="A pull request, page, or anything else another service holds, as a card: its mark, title, ID and state, a line of summary, and a few facts. It draws what’s already known, with a note when it can’t say more. ReferenceHoverCard shows it on hover over an InlineReference in running text, and ReferenceEmbed draws it in a bordered panel for a reference on a line of its own."
        props={[
          ["mark, markColor", "the kind’s or state’s icon and color"],
          ["subtitle", "its ID and state, or the service"],
          ["note", "why it can’t say more"],
          ["state", "pending or missing before it’s ready"],
        ]}
        insteadOf="a card or tooltip of a service’s own"
      >
        <Variant label="ReferenceHoverCard over an InlineReference: hover the link">
          <Text size="sm">
            Fixed in{" "}
            <ReferenceHoverCard card={<DemoPullRequestCard />}>
              <InlineReference
                href={DEMO_PULL_REQUEST}
                mark={<GitPullRequestIcon weight="bold" />}
                markColor="var(--mantine-color-teal-filled)"
                label="Retry flaky tests before paging"
                qualifier="widgets#1234"
              />
            </ReferenceHoverCard>
            .
          </Text>
        </Variant>
        <Variant label="ReferenceEmbed, on a line of its own">
          <Box maw={400}>
            <ReferenceEmbed href={DEMO_PULL_REQUEST}>
              <DemoPullRequestCard />
            </ReferenceEmbed>
          </Box>
        </Variant>
        <Variant label="state missing, with a note">
          <Box maw={360}>
            <ReferenceCard
              state="missing"
              mark={<FileTextIcon size={20} weight="bold" />}
              title="Example wiki page"
              subtitle="Confluence"
              note="You don’t have access to this page."
            />
          </Box>
        </Variant>
      </Entry>

      <Entry
        name="Section source"
        from="apps/design/src/app/client/Section.tsx"
        purpose="A page section’s source, beside its action when it has one."
      >
        <Section title="Assigned to you" source={{ service: "jira", href: JIRA_SEARCH }}>
          <RowList>
            <ListRow href="#" title="EXAMPLE-4133 Flaky purge test" summary="In progress" />
            <ListRow href="#" title="EXAMPLE-4098 Drop the old cache key format" summary="To do" />
          </RowList>
        </Section>
      </Entry>

      <Entry
        name="HomeSection source"
        from="apps/design/src/app/client/home/HomeSection.tsx"
        purpose="A homepage panel’s source, after the heading’s link."
      >
        <HomeSection
          id="ui-sources-home"
          title="Watched pages"
          href="/wiki"
          source={{ service: "confluence", href: ORIGINS.confluence }}
        >
          <Text size="sm" c="dimmed">
            Edge Platform on-call handbook
          </Text>
        </HomeSection>
      </Entry>
    </Stack>
  );
}
