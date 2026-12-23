import {
  ConnectAboveLine,
  ConnectLine,
  ConnectPanel,
} from "@graffiti/ui/cloudflare-access/connect";
import type { ConnectPanelItem } from "@graffiti/ui/cloudflare-access/connect";
import { Stack } from "@mantine/core";

import { SERVICE_LOOKS } from "../../app/client/services/serviceLook.ts";
import { ACCESS_SERVICES } from "../../app/shared/access-services.ts";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

/** A click the demo doesn't act on. */
const doNothing = () => {};

function item(id: "jira" | "confluence" | "people" | "backstage"): ConnectPanelItem {
  return { key: id, label: ACCESS_SERVICES[id].label, ...SERVICE_LOOKS[id] };
}

const TWO = [item("jira"), item("confluence")];
const SIX = [
  item("people"),
  item("backstage"),
  item("jira"),
  item("confluence"),
  { key: "gitlab", label: SERVICE_LOOKS.gitlab.name, ...SERVICE_LOOKS.gitlab },
  { key: "mcp-portal", label: SERVICE_LOOKS["mcp-portal"].name, ...SERVICE_LOOKS["mcp-portal"] },
];

export function Connect() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Connect prompts"
        description="Asking someone to connect the services a page reads, from @graffiti/ui/cloudflare-access/connect: one panel per page with every service its prompts need, behind one button."
        entries={["createConnectUI", "ConnectPanel", "ConnectLine", "ConnectAboveLine"]}
      />

      <Entry
        name="createConnectUI"
        from="@graffiti/ui/cloudflare-access/connect"
        purpose="Makes an app’s connect prompts from its Access services, called once at module scope. Mount ConnectPromptsRoot around the frame and ConnectPromptScope around a page’s content, then put ConnectPrompt wherever content needs a service: the first on the page draws the panel, later ones point up at it, and each hides once its service is connected. Graffiti’s is apps/design/src/app/client/ConnectAccess.tsx; the homepage section shows its ConnectPrompt."
        props={[
          ["services", "the app’s Access registry, each with connectPrompt"],
          ["flow", "createAccessConnect’s popup flow for those services"],
          ["look", "each service’s icon and color"],
          ["useConnectState", "a hook: signed in, connections, unavailable here"],
          ["useRefresh", "a hook: refetches the page’s data when only some services connected"],
          ["accounts", "OAuth accounts that sign in on their own site, connected last"],
        ]}
        insteadOf="a page-by-page Connect button, or a prompt per service"
      />

      <Entry
        name="ConnectPanel"
        from="@graffiti/ui/cloudflare-access/connect"
        wide
        purpose="The one panel a page shows for what’s left to connect: the services’ marks, a title, why it’s asking, one button, and Access’s 12-hour note. ConnectPrompt and Connect all draw it; draw it yourself only for a panel of your own, like the homepage’s notice."
        props={[
          ["items", "the services’ marks, four shown and +N for the rest"],
          ["action", "the button: label, loading, onClick"],
          ["error", "the detail says something went wrong"],
          ["children", "lines under the head, like services that didn’t connect"],
        ]}
      >
        <Variant label="Two services, part of a page">
          <ConnectPanel
            items={TWO}
            title="Connect Jira and Confluence"
            detail="Parts of this page need them."
            action={{ label: "Connect all", loading: false, onClick: doNothing }}
          />
        </Variant>
        <Variant label="Six, while Connect all runs">
          <ConnectPanel
            items={SIX}
            title="Connect 6 services"
            detail="Connecting Jira… 3 of 6"
            action={{ label: "Connect all", loading: true, onClick: doNothing }}
          />
        </Variant>
        <Variant label="After a run where two didn’t connect, each with Try again">
          <ConnectPanel
            items={TWO}
            title="Connect Jira and Confluence"
            detail="Connected People. 2 didn’t connect:"
            action={{ label: "Try again", loading: false, onClick: doNothing }}
          >
            <ConnectLine
              look={SERVICE_LOOKS.jira}
              sentence="Jira sign-in window was closed."
              label="Try connecting Jira again"
              pending={false}
              error="Jira sign-in window was closed."
              onConnect={doNothing}
            />
            <ConnectLine
              look={SERVICE_LOOKS.confluence}
              sentence="Confluence didn’t finish signing in within a minute."
              label="Try connecting Confluence again"
              pending={false}
              error="Confluence didn’t finish signing in within a minute."
              onConnect={doNothing}
            />
          </ConnectPanel>
        </Variant>
      </Entry>

      <Entry
        name="ConnectLine"
        from="@graffiti/ui/cloudflare-access/connect"
        purpose="A prompt where content that needs a service would be, on a page whose header already lists what’s missing: the service’s mark, what connecting shows, and Connect."
      >
        <Variant label="At rest">
          <ConnectLine
            look={SERVICE_LOOKS.jira}
            sentence={ACCESS_SERVICES.jira.connectPrompt}
            label="Connect Jira"
            pending={false}
            error={null}
            onConnect={doNothing}
          />
        </Variant>
        <Variant label="Connecting">
          <ConnectLine
            look={SERVICE_LOOKS.people}
            sentence={ACCESS_SERVICES.people.connectPrompt}
            label="Connect People"
            pending
            error={null}
            onConnect={doNothing}
          />
        </Variant>
      </Entry>

      <Entry
        name="ConnectAboveLine"
        from="@graffiti/ui/cloudflare-access/connect"
        purpose="A later prompt where the page’s first prompt draws the panel: what it needs, and a link that scrolls up to the panel and makes it flash."
      >
        <Variant label="Under a panel further up">
          <ConnectAboveLine names="Jira and Confluence" onShow={doNothing} />
        </Variant>
      </Entry>
    </Stack>
  );
}
