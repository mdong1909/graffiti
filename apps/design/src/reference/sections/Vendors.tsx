import { findSameVendors, summarizeVendor } from "@graffiti/shared/vendors/vendor.ts";
import { FactGrid } from "@graffiti/ui/FactGrid";
import { VendorActionRows } from "@graffiti/ui/vendors/VendorActionRows";
import { VendorContacts } from "@graffiti/ui/vendors/VendorContacts";
import { VendorContactsField } from "@graffiti/ui/vendors/VendorContactsField";
import { VendorGrid } from "@graffiti/ui/vendors/VendorGrid";
import { VendorHistory } from "@graffiti/ui/vendors/VendorHistory";
import { VendorByline, VendorNames } from "@graffiti/ui/vendors/VendorNames";
import { VendorPeople } from "@graffiti/ui/vendors/VendorPeople";
import { VendorPeopleFact } from "@graffiti/ui/vendors/VendorPeopleFact";
import { VendorProjects } from "@graffiti/ui/vendors/VendorProjects";
import { VendorProjectsFact } from "@graffiti/ui/vendors/VendorProjectsFact";
import { Stack } from "@mantine/core";
import { useState } from "react";

import {
  ESTATE_VENDORS,
  findVendor,
  LIFTS_ID,
  LIFTS_PROJECTS,
  OTHER_PROJECTS,
  VENDOR_HREF,
} from "../../sketches/vendors/parts/estate-vendors";
import { VENDOR_LOGOS } from "../../sketches/vendors/parts/vendor-logos";
import {
  VENDOR_PEOPLE_ACTIONS,
  VENDOR_PROJECT_ACTIONS,
} from "../../sketches/vendors/parts/vendor-people-actions";
import { Entry, SectionHeader } from "../Reference.tsx";

export const Vendors = () => (
  <Stack gap={48}>
    <SectionHeader
      title="Vendors"
      description="Who to reach at a company the estate deals with, and what it was part of."
      entries={[
        "VendorGrid",
        "VendorContacts",
        "VendorContactsField",
        "VendorActionRows",
        "VendorPeople",
        "VendorProjects",
        "VendorPeopleFact",
        "VendorHistory",
        "VendorNames",
      ]}
    />
    <Entry
      name="VendorGrid"
      from="@graffiti/ui/vendors/VendorGrid"
      purpose="Vendors to open, each with its logo, or its initials without one, and a line about it. A possible duplicate says so."
      props={[
        ["vendors", "each with its name, link, logo, summary and whether it may be listed twice"],
      ]}
    >
      <VendorGrid
        vendors={ESTATE_VENDORS.map((vendor) => ({
          id: vendor.id,
          name: vendor.name,
          href: VENDOR_HREF,
          logoUrl: VENDOR_LOGOS[vendor.id],
          summary: summarizeVendor(vendor),
          isDuplicate: findSameVendors(vendor, ESTATE_VENDORS).length > 0,
        }))}
      />
    </Entry>
    <Entry
      name="VendorNames"
      from="@graffiti/ui/vendors/VendorNames"
      purpose="Vendors in little room, however many and however long their names. Press one for every whole name. VendorByline names the company someone writes for."
      props={[
        ["vendors", "each with its name in full, and a note about it"],
        ["getHref", "where each opens, for whoever can open one"],
        ["onRemove, removeLabel", "takes one off, from the list of all of them"],
      ]}
    >
      <Stack align="flex-start" fz="sm">
        <VendorNames vendors={NAMED} getHref={() => VENDOR_HREF} />
        <VendorNames vendors={NAMED.slice(0, 1)} />
        <VendorByline name={NAMED[0].name} />
      </Stack>
    </Entry>
    <Entry
      name="VendorContacts"
      from="@graffiti/ui/vendors/VendorContacts"
      purpose="Who to reach at a vendor, for the side column of its page, with links that call them and write to them."
      props={[
        ["contacts", "each with a name, role, email and phone, of which any but one can be empty"],
      ]}
    >
      <VendorContacts contacts={VENDOR.contacts} />
    </Entry>
    <Entry
      name="VendorContactsField"
      from="@graffiti/ui/vendors/VendorContactsField"
      purpose="A vendor’s contacts in a form: rows to read, each opening its own fields, one at a time. An empty one is dropped when it’s closed, and one that can’t be saved stays open and says why."
      props={[
        ["contacts, onChange", "the whole list, with each change"],
        ["max", "how many it can have"],
        ["showsProblems", "saving was tried, so each one that can’t be saved opens"],
      ]}
    >
      <ContactsFieldDemo />
    </Entry>
    <Entry
      name="VendorActionRows"
      from="@graffiti/ui/vendors/VendorActionRows"
      purpose="Everything that can be done to a vendor, a row each, for the end of the form that changes it. One that can’t be done yet stays and says why."
      props={[
        ["vendor", "what it’s called, who has access and whether anything links to it"],
        ["hasChanges", "true while something typed isn’t saved, which holds back a merge"],
        ["projects, merge", "left out for someone who may not"],
        ["onInvite, onEndAccess, onPutBack, onDelete", "each resolves to why it didn’t work"],
      ]}
    >
      <VendorActionRows
        vendor={{ ...VENDOR, access: ACCESS }}
        hasChanges={false}
        onInvite={VENDOR_PEOPLE_ACTIONS.onInvite}
        onEndAccess={async () => await Promise.resolve(undefined)}
        projects={{
          onCount: LIFTS_PROJECTS.length,
          choices: OTHER_PROJECTS,
          canAdd: true,
          maxName: 100,
          onAdd: VENDOR_PROJECT_ACTIONS.onAdd,
          onCreate: VENDOR_PROJECT_ACTIONS.onCreate,
        }}
        merge={{ hasOthers: true, onOpen: () => undefined }}
        onPutBack={async () => await Promise.resolve(undefined)}
        onDelete={async () => await Promise.resolve(undefined)}
      />
    </Entry>
    <Entry
      name="VendorPeople"
      from="@graffiti/ui/vendors/VendorPeople"
      purpose="Who can use the app for a vendor and who is invited to, for an admin to add to or end. Issues they saw before are listed to share again."
      props={[
        ["access", "the people, the invites not taken up yet, and the issues shared before"],
        ["contacts", "offered when inviting"],
        ["canInvite", "false for an archived vendor"],
        ["onInvite, onResend, onWithdraw", "each resolves to why it didn’t work"],
        ["onEndPerson, onShareAgain", "each resolves to why it didn’t work"],
      ]}
    >
      <VendorPeople
        vendorName={VENDOR.name}
        contacts={VENDOR.contacts}
        access={ACCESS}
        canInvite
        {...VENDOR_PEOPLE_ACTIONS}
      />
    </Entry>
    <Entry
      name="VendorProjects"
      from="@graffiti/ui/vendors/VendorProjects"
      purpose="The projects whose issues a vendor’s people see. It says what they will see before it’s put on another, and what they stop seeing before it’s removed."
      props={[
        ["projects", "the ones it’s on, each with its link and how many issues it has"],
        ["choices", "the open ones it isn’t on"],
        ["canAdd", "false while nobody from the vendor has access"],
        ["onAdd, onCreate, onTakeOff", "each resolves to why it didn’t work"],
      ]}
    >
      <VendorProjects
        vendorName={VENDOR.name}
        projects={LIFTS_PROJECTS.map((project) => ({ ...project, href: "/tools/issues" }))}
        choices={OTHER_PROJECTS}
        canAdd
        maxName={100}
        {...VENDOR_PROJECT_ACTIONS}
      />
    </Entry>
    <Entry
      name="VendorPeopleFact"
      from="@graffiti/ui/vendors/VendorPeopleFact"
      purpose="Who can use the app for a vendor and, with VendorProjectsFact, the projects it’s on, among its page’s facts. Each links to its section."
      props={[
        ["people", "who has access"],
        ["projects", "the ones it’s on; a single one is named"],
      ]}
    >
      <FactGrid
        groups={[
          [
            { label: "People", value: <VendorPeopleFact people={ACCESS.people} /> },
            { label: "Projects", value: <VendorProjectsFact projects={LIFTS_PROJECTS} /> },
          ],
        ]}
      />
    </Entry>
    <Entry
      name="VendorHistory"
      from="@graffiti/ui/vendors/VendorHistory"
      purpose="Everything a vendor was part of: what’s open now, then the rest by year. Its rows are VendorHistoryRow, for a list of only some of it."
      props={[["history", "each with its kind, title, day, link and status, the latest first"]]}
    >
      <VendorHistory history={VENDOR.history} />
    </Entry>
  </Stack>
);

const ContactsFieldDemo = () => {
  const [contacts, setContacts] = useState(VENDOR.contacts);

  return <VendorContactsField contacts={contacts} onChange={setContacts} max={500} />;
};

const VENDOR = findVendor(LIFTS_ID);

const ACCESS = {
  people: [{ id: "casey", name: "Casey Example", email: "casey@example.com" }],
  invites: [
    { id: "robin", email: "robin@example.com", isExpired: false },
    { id: "sam", email: "sam@example.com", isExpired: true },
  ],
  pastIssues: [
    { id: "tiles", number: 42, title: "Loose tiles by the lift", newCommentCount: 2 },
    { id: "updates", number: 31, title: "Weekly updates", newCommentCount: 0 },
  ],
};

const NAMED = [
  { id: "coat", name: "Second Coat Example Painters & Waterproofing Contractors Pte. Ltd." },
  { id: "edge", name: "Straight Edge Example Building Consultants (Singapore) Pte. Ltd." },
  { id: "tile", name: "Loose Tile Demo Co" },
];
