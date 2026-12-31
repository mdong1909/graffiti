import { newCommentId } from "@graffiti/shared/conversations/conversations.ts";
import { nanoid } from "@graffiti/shared/id.ts";
import { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq } from "drizzle-orm";

import { reactToComment, reactToPost } from "../../../src/tools/feed/respond.server";
import { setFileCategories } from "../../../src/tools/files/categories.server";
import { updateFile } from "../../../src/tools/files/change-file.server";
import { trashFile } from "../../../src/tools/files/trash.server";
import {
  createIssue,
  followIssue,
  updateIssue,
} from "../../../src/tools/issues/change-issue.server";
import { createProject, setIssueProject } from "../../../src/tools/issues/change-project.server";
import { deleteComment, editComment } from "../../../src/tools/issues/comments.server";
import { linkTender } from "../../../src/tools/issues/link-things.server";
import { shareIssue, stopSharingIssue } from "../../../src/tools/issues/share.server";
import { declineToBid, submitBid } from "../../../src/tools/tenders/bids.server";
import {
  createTender,
  inviteVendors,
  resendInvite,
} from "../../../src/tools/tenders/invite-vendors.server";
import { createVendor } from "../../../src/tools/vendors/change-vendor.server";
import {
  commentOnVendor,
  editVendorComment,
  reactToVendorComment,
} from "../../../src/tools/vendors/comments.server";
import { inviteContractors } from "../../../src/tools/vendors/vendor-access.server";
import { db } from "../../client";
import { vendors } from "../../schema/index";
import { connectAiApps } from "./ai-apps";
import {
  cancelContract,
  draftContract,
  refuseContract,
  sendContract,
  signContract,
} from "./contracts";
import { catchUp, sendSomeFeedback, talkInFeed } from "./everyday";
import { findTagIds, replacePaper, uploadPaper, uploadPhoto } from "./files";
import { dayFromToday, letDaysPass, timeFromNow } from "./history";
import { comment, findNumber, findPostId, openIssue } from "./issues";
import { printPaper } from "./paper";
import type { Paper } from "./paper";
import { PAPERS, writeBid } from "./papers";
import {
  addConsultants,
  addContractor,
  endMembership,
  fillInEstate,
  invite,
  signInAndOut,
} from "./people";
import type { People } from "./people";
import { addMoreEquipment, changeEquipment, markMap } from "./things";
import { addTags, addVendors, search, tagRecords } from "./vendors-and-tags";

type Story = {
  estateId: number;
  people: People;
  /** The secret in the last link a vendor was emailed. */
  takeBidToken: (email: string) => string;
};

/** Each chapter happens on one day, and `letDaysPass` leads to the next. The last one ends today. */
export const tellStory = async (story: Story) => {
  await setUpTools(story);
  await letDaysPass(16);

  await runTheEstate(story);
  await letDaysPass(12);

  const repainting = await openRepaintingTender(story);
  await letDaysPass(14);

  const danielsContract = await awardRepainting(story, repainting);
  await letDaysPass(7);

  await loseDaniel(story, danielsContract);
  await letDaysPass(5);

  await openCleaningTender(story);
  await letDaysPass(4);

  await workOnIssues(story);
  await workWithConsultants(story);
  await talkAboutLifts(story);
  await catchUp(story.people.agent);
  await letDaysPass(1);

  await askForSignatures(story);
  await letDaysPass(1);

  await endWithToday(story);
};

const SPOTLESS = { name: "Sam Example", email: "sam@spotless.example.com" };
const FRESH_COAT = { name: "Coral Example", email: "coral@freshcoat.example.com" };

const setUpTools = async (story: Story) => {
  const { estateId, people } = story;
  const { admin, marcus, council, priya, agent } = people;

  await fillInEstate(estateId, people);
  await invite(estateId, people, "never.answered@example.com");
  await addTags(admin);
  await addVendors(estateId, people);
  await addMoreEquipment(estateId, admin);

  const cleaning = await uploadPaper(marcus, PAPERS.cleaning, {
    description: "Contract for cleaning the common areas",
    tags: { Cleaning: 0.97, Contract: 0.95 },
  });
  const envelopeId = await sendContract({
    estateId,
    sender: marcus,
    fileId: cleaning,
    signers: [SPOTLESS, council],
  });

  await signContract(envelopeId, SPOTLESS);
  await signContract(envelopeId, council);

  const bylaws = await uploadPaper(admin, PAPERS.bylaws, {
    description: "Rules for residents of the estate",
    tags: { Bylaws: 0.96 },
  });

  await replacePaper(priya, bylaws, PAPERS.bylawsRevised);
  // A new version is filed afresh, and this time a person does it.
  await setFileCategories(priya.id, {
    id: bylaws,
    add: await findTagIds(estateId, ["Bylaws"]),
    remove: [],
  });
  await updateFile(priya.id, {
    id: bylaws,
    description: "The rules everyone gets with their keys. The council revised them this year.",
  });

  const done = await openIssue(agent, {
    title: "Replace the broken letterbox locks",
    description: "Six letterboxes in block B don’t lock.",
    owner: agent,
    dueOn: dayFromToday(6),
  });

  await updateIssue(agent.id, { id: done, status: IssueStatus.DOING });
  await comment(
    agent,
    done,
    "The locksmith has replaced all six. New keys are at the guard house.",
  );
  await updateIssue(agent.id, { id: done, status: IssueStatus.DONE });
};

const runTheEstate = async ({ estateId, people }: Story) => {
  const { admin, marcus, daniel, priya, agent } = people;

  await uploadPaper(priya, PAPERS.insurance, {
    description: "Fire insurance for the buildings and common property",
    tags: { Insurance: 0.98, Policy: 0.94, "Fire safety": 0.62 },
    policy: {
      issuer: { name: "Safe Harbour Example Insurance", uen: null },
      broker: { name: "Middle Example Brokers", uen: null },
      starts: dayFromToday(-20),
      ends: dayFromToday(344),
      premium: "SGD 18450.00",
    },
  });

  const minutes = await uploadPaper(admin, PAPERS.minutes, {
    description: "Minutes of a monthly council meeting",
    tags: { Meeting: 0.96, Finance: 0.88 },
  });
  const [finance] = await findTagIds(estateId, ["Finance"]);

  // The AI got it wrong, so a person took the tag off.
  await setFileCategories(admin.id, { id: minutes, add: [], remove: [finance] });

  const pest = await uploadPaper(daniel, PAPERS.pest);
  const envelopeId = await sendContract({
    estateId,
    sender: daniel,
    fileId: pest,
    signers: [admin],
  });

  await refuseContract(envelopeId, admin, "Two years with no way out is too long. Ask for one.");

  const filter = await openIssue(admin, {
    title: "Pool filter is noisy at night",
    description: "Residents of the first four levels hear it from their bedrooms.",
    owner: daniel,
    dueOn: dayFromToday(20),
    tagIds: await findTagIds(estateId, ["Swimming pool"]),
    vendor: "Clearly Example Pools",
    fileIds: [minutes],
  });

  await followIssue(agent.id, { id: filter, isFollowing: true });
  await updateIssue(daniel.id, { id: filter, status: IssueStatus.DOING });
  await comment(
    daniel,
    filter,
    "They’ll look at the bearings next week. @Marcus Example has the key.",
  );
  await comment(marcus, filter, "It’s with the guards now.");
};

const PAINTERS = [
  { name: "Fresh Coat Example Painters", email: FRESH_COAT.email },
  { name: "Steady Scaffold Example", email: "bids@steadyscaffold.example.com" },
  { name: "Slow Drying Example Paints", email: "hello@slowdrying.example.com" },
];

const openRepaintingTender = async ({ estateId, people, takeBidToken }: Story) => {
  const { marcus, agent } = people;
  const tenderId = await createTender(marcus.id, {
    title: "Repaint the car park",
    description:
      "Repaint the walls, columns, floor markings and lot numbers of the basement car park. Keep half of it open at any time.",
    closesAt: timeFromNow(13.5).toISOString(),
    vendors: PAINTERS.slice(0, 2),
  });

  await inviteVendors(marcus.id, { id: tenderId, vendors: PAINTERS.slice(2) });

  const [freshCoat, steady, slow] = PAINTERS;

  await submitBid(takeBidToken(freshCoat.email), {
    ...(await toBid(writeBid(freshCoat.name, "$86,400"))),
    uen: "201155667D",
  });
  await submitBid(takeBidToken(steady.email), {
    ...(await toBid(writeBid(steady.name, "$92,750"))),
    uen: "200988776C",
  });
  await declineToBid(takeBidToken(slow.email));

  // Its link lasts 30 days, so nobody can sign it any more.
  await sendContract({
    estateId,
    sender: agent,
    fileId: await uploadPaper(agent, PAPERS.gym, {
      description: "Agreement to service the gym’s treadmills",
      tags: { Contract: 0.93, Maintenance: 0.9 },
    }),
    signers: [{ name: "Rory Example", email: "rory@runwell.example.com" }],
  });

  return tenderId;
};

const awardRepainting = async ({ estateId, people }: Story, tenderId: string) => {
  const { admin, marcus, daniel, priya, council } = people;
  const agreement = await uploadPaper(marcus, PAPERS.repainting, {
    description: "Agreement to repaint the basement car park",
    tags: { Contract: 0.96, "Building repairs": 0.9 },
  });
  const work = await openIssue(marcus, {
    title: "Get the car park repainted",
    description: "Fresh Coat won the tender. The council has to sign before they can start.",
    owner: marcus,
    dueOn: dayFromToday(75),
    status: IssueStatus.DOING,
    vendor: "Fresh Coat Example Painters",
    fileIds: [agreement],
  });

  await linkTender(marcus.id, { id: work, tenderId });

  // The vendor signs first, then the council one after the other. It is the last one's turn.
  const envelopeId = await sendContract({
    estateId,
    sender: marcus,
    fileId: agreement,
    signers: [FRESH_COAT, priya, council],
    isInOrder: true,
  });

  await signContract(envelopeId, FRESH_COAT);
  await signContract(envelopeId, priya);

  const security = await sendContract({
    estateId,
    sender: marcus,
    fileId: await uploadPaper(marcus, PAPERS.security, {
      description: "Renewal of the guards’ contract",
      tags: { Security: 0.97, Contract: 0.92 },
    }),
    signers: [{ name: "Nico Example", email: "nico@nightowl.example.com" }],
  });

  await cancelContract(security, {
    estateId,
    sender: marcus,
    reason: "The price changed. A new one follows.",
  });

  return await sendContract({
    estateId,
    sender: admin,
    fileId: await uploadPaper(admin, PAPERS.landscaping, {
      description: "Contract for gardening and mowing",
      tags: { Landscaping: 0.98, Contract: 0.95 },
    }),
    signers: [daniel, council],
  });
};

/** Daniel leaves with a contract to sign, so someone has to take that over. His open issues go to Marcus. */
const loseDaniel = async ({ people }: Story, contractId: string) => {
  const { admin, council, daniel } = people;

  await signContract(contractId, council);
  await endMembership(people, daniel);
  await changeEquipment(admin);
};

const openCleaningTender = async ({ estateId, people, takeBidToken }: Story) => {
  const { agent, marcus } = people;
  const bidders = [
    { name: "Spotless Example Cleaners", email: SPOTLESS.email },
    { name: "Bright Broom Example Services", email: "bids@brightbroom.example.com" },
    { name: "Mop and Example", email: "hello@mopand.example.com" },
    { name: "Dusty Corner Example", email: "office@dustycorner.example.com" },
  ];
  const tenderId = await createTender(agent.id, {
    title: "Cleaning services for next year",
    description: "Daily cleaning of the lobbies, lifts and corridors of every block, for one year.",
    closesAt: timeFromNow(18.5).toISOString(),
    vendors: bidders,
  });

  await submitBid(takeBidToken(bidders[0].email), {
    ...(await toBid(writeBid(bidders[0].name, "$49,900 a year"))),
    uen: "53312345X",
  });
  await submitBid(takeBidToken(bidders[1].email), {
    ...(await toBid(writeBid(bidders[1].name, "$46,200 a year"))),
    uen: "201677889G",
  });
  await declineToBid(takeBidToken(bidders[2].email));

  const waiting = await db.query.tenderInvites.findFirst({
    where: (invites, { and, eq }) =>
      and(eq(invites.tenderId, tenderId), eq(invites.email, bidders[3].email)),
  });

  if (waiting) {
    await resendInvite(agent.id, { id: tenderId, inviteId: waiting.id });
  }

  await tagRecords(estateId, marcus, tenderId);
  await markMap(marcus);
};

const workOnIssues = async ({ estateId, people }: Story) => {
  const { admin, agent, council, marcus, priya } = people;
  const [stain, stainLater] = [
    await uploadPhoto(council, "Stain on the lobby ceiling", "leak"),
    await uploadPhoto(agent, "Lift 2 out of order", "lift"),
  ];
  const leak = await openIssue(council, {
    title: "Water stain on the block C lobby ceiling",
    description: "It’s bigger each time it rains.",
    owner: agent,
    dueOn: dayFromToday(3),
    tagIds: await findTagIds(estateId, ["Plumbing and electrical", "Building repairs"]),
    fileIds: [stain],
  });

  await updateIssue(agent.id, { id: leak, status: IssueStatus.DOING });
  await followIssue(admin.id, { id: leak, isFollowing: true });

  const found = await comment(
    agent,
    leak,
    "The plumber opened the ceiling. A joint in the pipe above it has cracked.",
  );
  const typo = await comment(priya, leak, "Is it under waranty?");
  const wrong = await comment(marcus, leak, "Wrong issue, sorry.");

  await editComment(priya.id, { commentId: typo, text: "Is it under warranty?" });
  await deleteComment(marcus.id, wrong);
  await reactToComment(council.id, {
    id: await findPostId(leak),
    commentId: found,
    emoji: "🙏",
    isOn: true,
  });

  await openIssue(agent, {
    title: "Lift 2 door sensor",
    owner: marcus,
    tagIds: await findTagIds(estateId, ["Lifts"]),
    vendor: "Up and Down Lifts Example",
    fileIds: [
      stainLater,
      await uploadPaper(agent, PAPERS.invoice, {
        description: "Invoice for a new lift door sensor",
        tags: { Lifts: 0.97, Invoice: 0.98 },
      }),
    ],
  });
  await openIssue(priya, { title: "More seats by the playground?" });

  const flyer = await uploadPaper(agent, PAPERS.flyer);

  await trashFile(agent.id, flyer);
};

/** One issue they opened, one shared with them and given to one of them, and one that no longer is. */
const workWithConsultants = async ({ estateId, people }: Story) => {
  const { admin, council, marcus } = people;
  const vendorId = await createVendor(admin.id, {
    name: "Straight Edge Example Building Consultants (Singapore) Pte. Ltd.",
    uen: null,
    categoryIds: [],
    contacts: [],
  });
  const [casey, robin] = await addConsultants(estateId, vendorId);
  const updates = await createIssue(casey.id, {
    title: "Weekly updates on the repainting",
    description: "What was done each week, and what comes next.",
  });

  await comment(casey, updates, "Week 1: the ramp is washed. Painting starts on Monday.", [
    await uploadPhoto(casey, "Ramp after washing", "ramp"),
  ]);
  await comment(council, updates, "Thanks. Will the ramp stay open?");

  const tiles = await openIssue(marcus, { title: "Loose tiles by the block A lift" });

  await comment(marcus, tiles, "Three are loose, and one is cracked.");
  await shareIssue(marcus.id, { id: tiles, vendorId });
  await updateIssue(marcus.id, { id: tiles, ownerId: robin.id });
  await comment(robin, tiles, "We’ll look at it during Thursday’s inspection.");

  await comment(
    casey,
    updates,
    `Week 2: two coats are on. We also looked at #${await findNumber(tiles)}, and will fix the tiles next week.`,
  );

  const colour = await openIssue(council, { title: "Pick a colour for the lobby" });

  await shareIssue(council.id, { id: colour, vendorId });
  await stopSharingIssue(council.id, { id: colour, vendorId });
  await inviteContractors(admin, { id: vendorId, emails: ["sam@graffiti.test"] });

  const painters = await createVendor(admin.id, {
    name: "Second Coat Example Painters & Waterproofing Contractors Pte. Ltd.",
    uen: null,
    categoryIds: [],
    contacts: [],
  });
  const painter = await addContractor(estateId, painters, {
    name: "Dana Example",
    email: "dana@graffiti.test",
  });
  const scaffolders = await createVendor(admin.id, {
    name: "Steady Example Scaffolding and Access Specialists LLP",
    uen: null,
    categoryIds: [],
    contacts: [],
  });
  const tilers = await createVendor(admin.id, {
    name: "Loose Tile Example Pte. Ltd.",
    uen: null,
    categoryIds: [],
    contacts: [],
  });

  await addContractor(estateId, scaffolders, {
    name: "Alex Example",
    email: "alex@graffiti.test",
  });
  await addContractor(estateId, tilers, {
    name: "Jamie Example",
    email: "jamie@graffiti.test",
  });

  const projectId = await createProject(council.id, {
    name: "Repainting",
    vendorIds: [vendorId, painters, scaffolders, tilers],
  });

  await setIssueProject(council.id, { id: updates, projectId });
  await shareIssue(council.id, { id: updates, vendorId: painters });
  await createIssue(painter.id, { title: "Damp patch behind the ramp", projectId });
  await createIssue(painter.id, { title: "Paint deliveries are being held at the gate" });
  await comment(painter, updates, "", [
    await uploadPhoto(painter, "First coat on the wall", "wall"),
    await uploadPhoto(painter, "Ramp with two coats", "ramp"),
  ]);
  await comment(painter, updates, "The third coat goes on this week, if it stays dry.");
};

/** What the estate's own people say about a vendor, which its contractors never see. */
const talkAboutLifts = async ({ estateId, people }: Story) => {
  const { admin, council, marcus, priya } = people;
  const vendor = await db.query.vendors.findFirst({
    where: and(eq(vendors.estateId, estateId), eq(vendors.name, "Up and Down Lifts Example")),
  });

  if (!vendor) {
    return;
  }

  const say = async (person: { id: number }, text: string, parentId: string | null = null) => {
    const id = newCommentId();

    await commentOnVendor(person.id, { id, vendorId: vendor.id, parentId, text });

    return id;
  };

  const fast = await say(
    marcus,
    "They came within two hours when lift 2 stopped, and the sensor they replaced has held since.",
  );

  await say(council, "Good to know. Did they charge for the evening call?", fast);
  await say(marcus, "No, the contract covers it.", fast);
  await reactToVendorComment(priya.id, { id: fast, emoji: "👍", isOn: true });
  await reactToVendorComment(admin.id, { id: fast, emoji: "👍", isOn: true });

  const prices = await say(priya, `@${council.name} their price goes up in March.`);

  await editVendorComment(priya.id, {
    id: prices,
    markdown: `@${council.name} their price goes up in March, so ask for quotes from two others before we renew.`,
  });
};

const askForSignatures = async ({ estateId, people }: Story) => {
  const { admin, agent, council, marcus, priya } = people;

  await sendContract({
    estateId,
    sender: marcus,
    fileId: await uploadPaper(marcus, PAPERS.poolRepair, {
      description: "Approval to replace the main pool’s pump",
      tags: { "Swimming pool": 0.95, Repairs: 0.7 },
    }),
    signers: [admin, agent, council],
  });
  await draftContract({
    estateId,
    sender: admin,
    fileId: await uploadPaper(admin, PAPERS.waterproofing, {
      description: "Proposal to waterproof the roofs",
      tags: { Waterproofing: 0.96, Quotation: 0.58 },
    }),
    signers: [priya, council],
  });
  await uploadPaper(agent, PAPERS.quote, {
    description: "Quotation for new clubhouse flooring",
    tags: { Flooring: 0.94, Quotation: 0.97, "Building repairs": 0.6 },
  });
  await sendSomeFeedback(people);
  await search(marcus);
};

const endWithToday = async ({ estateId, people }: Story) => {
  const { admin, council, marcus, priya } = people;
  const statement = await uploadPaper(priya, PAPERS.statement, {
    description: "Income and spending for the month",
    tags: { Finance: 0.98, Report: 0.87 },
  });
  const together = nanoid();
  const pool = await uploadPhoto(council, "Main pool after cleaning", "pool", together);

  await uploadPhoto(council, "Lobby ceiling after the repair", "leak", together);
  await uploadPhoto(council, "Treadmill 2", "treadmill");
  await reactToPost(marcus.id, { id: await findPostId(statement), emoji: "👍", isOn: true });
  await talkInFeed(people, { statement, pool });
  await invite(estateId, people, "new.council.member@example.com");
  await signInAndOut(admin);
  await connectAiApps({ estateId, people, fileId: statement });
};

const toBid = async (paper: Paper) => ({
  name: `${paper.title}.pdf`,
  bytes: (await printPaper(paper)).bytes,
});
