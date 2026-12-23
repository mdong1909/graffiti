import { ShellExtra } from "@graffiti/shell/ShellExtra.tsx";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import { OverlapStack } from "@graffiti/ui/OverlapStack";
import { PopoverPanel } from "@graffiti/ui/PopoverPanel";
import { RowList } from "@graffiti/ui/RowList";
import { useRouter } from "@void/react";
import { useState } from "react";

import { isConnectableService } from "../../shared/access-services.ts";
import { isConnectionId } from "../../shared/connections.ts";
import type { ServiceDefinition } from "../../shared/services/define.ts";
import type { ServiceId } from "../../shared/services/index.generated.ts";
import { IntegrationStatus } from "../../tools/integrations/IntegrationStatus.tsx";
import { integrationHref } from "../../tools/integrations/links.ts";
import integrations from "../../tools/integrations/tool.ts";
import { ConnectAllPanel, useUnconnectedServices, usePagePromptNeeds } from "../ConnectAccess.tsx";
import { useConnectionStatuses } from "../ConnectedAccounts.tsx";
import { ResultLink } from "../search/ResultLink.tsx";
import { useCurrentUser } from "../useCurrentUser.ts";
import { serviceLook } from "./serviceLook.ts";
import { connectTargetOf, serviceRows } from "./serviceRows.ts";
import type { AccountStatus, ServiceRow } from "./serviceRows.ts";
import { serviceSiteActions } from "./serviceSiteActions.ts";
import { useServiceDefinition } from "./useServiceDefinition.ts";
import { useUnavailableServices } from "./useUnavailableServices.ts";

import classes from "./HeaderServices.module.css";

/** How many marks the header shows before "+N". */
const SHOWN = 4;

/**
 * The header's marks for the services a page reads: its tool's, the ones it declares, and any
 * its connect prompts still need. Missing ones come first, dashed, with "Connect N" beside them;
 * clicking lists the missing ones behind one Connect, then the rest, each linking to its
 * Integrations page. Signed out, or
 * on a page that reads only Graffiti's own data, it shows nothing.
 */
export function HeaderServices({ services }: { services: ReadonlyArray<ServiceId> }) {
  const { user } = useCurrentUser();
  const needs = usePagePromptNeeds();
  const ids = [...needs.services, ...needs.connections, ...services];
  if (!user || ids.length === 0) {
    return null;
  }
  if (!ids.some((id) => isConnectionId(connectTargetOf(id)))) {
    return <Marks ids={ids} accounts={null} />;
  }
  // Accounts' states come from a request; until it's read, or when it can't be, they're drawn as
  // known.
  return (
    <ShellExtra name="Service marks" fallback={<Marks ids={ids} accounts={null} />}>
      <MarksWithAccounts ids={ids} />
    </ShellExtra>
  );
}

function MarksWithAccounts({ ids }: { ids: ReadonlyArray<ServiceId> }) {
  return <Marks ids={ids} accounts={useConnectionStatuses()} />;
}

function Marks({
  ids,
  accounts,
}: {
  ids: ReadonlyArray<ServiceId>;
  accounts: ReadonlyArray<AccountStatus> | null;
}) {
  const rows = serviceRows(ids, useUnconnectedServices(), useUnavailableServices(), accounts);
  const missing = rows.filter((row) => row.state === "connect").length;
  const names = rows.map((row) => serviceLook(row.id).name).join(", ");
  // Its rows are links, so it closes when one of them opens a page.
  const [opened, setOpened] = useState(false);
  const path = useRouter().path;
  const [openedOn, setOpenedOn] = useState(path);
  if (openedOn !== path) {
    setOpenedOn(path);
    setOpened(false);
  }
  // Every service the page reads is one Graffiti can't use here, which only Integrations mentions.
  if (rows.length === 0) {
    return null;
  }
  return (
    <PopoverPanel
      label="Services on this page"
      opened={opened}
      onChange={setOpened}
      position="bottom-end"
      // As wide as its rows, up to the bell's and status pill's width.
      width="max-content"
      classNames={{ dropdown: classes.panel }}
      title="On this page"
      footer={{ label: "All integrations", href: "/integrations", icon: integrations.icon }}
      target={
        <button
          type="button"
          className={classes.target}
          aria-expanded={opened}
          onClick={() => setOpened((open) => !open)}
          aria-label={
            missing > 0
              ? `Services on this page: ${names}. ${missing} to connect`
              : `Services on this page: ${names}`
          }
        >
          <OverlapStack
            of="marks"
            size={20}
            max={SHOWN}
            className={classes.marks}
            items={rows.map((row) => {
              const { name, color, icon } = serviceLook(row.id);
              return {
                key: row.id,
                name,
                mark: (
                  <span className={classes.mark} data-state={row.state}>
                    <Mark color={color} icon={icon} size="xs" />
                  </span>
                ),
              };
            })}
            aria-hidden
          />
          {missing > 0 && <span className={classes.connect}>Connect {missing}</span>}
        </button>
      }
    >
      <ServicesList rows={rows} />
    </PopoverPanel>
  );
}

/** The services the page is missing, in the order given, split into Access services and accounts. */
function missingTargets(rows: ReadonlyArray<ServiceRow>) {
  const targets = [
    ...new Set(rows.flatMap((row) => (row.state === "connect" ? [row.connect] : []))),
  ];
  return {
    services: targets.filter(isConnectableService),
    accounts: targets.filter(isConnectionId),
  };
}

/**
 * What the page is missing, behind one Connect (the panel every prompt draws), then every service
 * it reads, missing ones first, each linking to its Integrations page, as a `RowList` in its menu
 * form. The panel's footer is the way on to all of them.
 */
function ServicesList({ rows }: { rows: ReadonlyArray<ServiceRow> }) {
  const { services, accounts } = missingTargets(rows);
  const missing = services.length + accounts.length;
  return (
    <>
      {missing > 0 && (
        <ConnectAllPanel
          services={services}
          accounts={accounts}
          detail={missing > 1 ? "Parts of this page need them." : "Parts of this page need it."}
          onConnected={reload}
        />
      )}
      <RowList variant="menu">
        {rows.map((row) => (
          <ServiceListRow key={row.id} row={row} />
        ))}
      </RowList>
    </>
  );
}

/** What a service gives, from its definition. */
function serviceDetail(row: ServiceRow, definition: ServiceDefinition): string {
  const { reach } = definition;
  if (reach.kind === "access" || reach.kind === "connection") {
    return reach.unlocks;
  }
  if (row.connect !== row.id) {
    return `Through ${serviceLook(row.connect).name}`;
  }
  return definition.description;
}

/**
 * One service, linking to its Integrations page, with where it stands at its end as an icon, the
 * same as the badge on that page. Open in its site is on right-click.
 */
function ServiceListRow({ row }: { row: ServiceRow }) {
  const { name, color, icon } = serviceLook(row.id);
  const definition = useServiceDefinition(row.id);
  return (
    <ListRow
      href={integrationHref(row.id)}
      component={ResultLink}
      mark={<Mark color={color} icon={icon} />}
      title={name}
      summary={serviceDetail(row, definition)}
      hint={`${name}: ${serviceDetail(row, definition)}`}
      end={row.state === "known" ? undefined : <IntegrationStatus state={row.state} iconOnly />}
      actions={() => serviceSiteActions(row.id, definition.origin)}
      label={name}
    />
  );
}

const reload = () => window.location.reload();
