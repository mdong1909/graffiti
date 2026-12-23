import { Mark } from "@graffiti/ui/Mark";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import type { SearchResult } from "../../shared/search.ts";
import { ServiceIcon } from "../catalog/ServiceIcon.tsx";
import { personWithoutRecord } from "../identity/person.ts";
import { PersonAvatar } from "../identity/PersonAvatar.tsx";
import { TeamMark } from "../identity/TeamMark.tsx";

/**
 * A result's mark: the shared avatar for a person or team, a service's own icon, or else its
 * source's icon, on a gray `Mark`.
 */
export function resultIcon({
  icon: RowIcon,
  entity,
  title,
}: {
  icon: Icon;
  entity?: SearchResult["entity"];
  title: string;
}): ReactNode {
  if (entity?.type === "user") {
    return (
      <PersonAvatar
        person={personWithoutRecord({ name: title, email: entity.email })}
        linked={false}
      />
    );
  }
  if (entity?.type === "team") {
    return <TeamMark team={{ name: title, slug: entity.slug, iconVersion: entity.iconVersion }} />;
  }
  return (
    <Mark color="gray">
      {entity?.type === "service" ? (
        <ServiceIcon service={{ ...entity, type: entity.serviceType }} size={16} />
      ) : (
        <RowIcon size={16} />
      )}
    </Mark>
  );
}
