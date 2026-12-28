import type { Paper } from "./paper";

/** The papers of the made-up estate. Every company and number in them is made up too. */
export const PAPERS = {
  cleaning: {
    title: "Cleaning contract",
    vendor: "Spotless Example Cleaners",
    paragraphs: [
      "This agreement is between Harbour View and Spotless Example Cleaners, for cleaning the lobbies, lifts, corridors, car park and bin centre.",
      "The contractor cleans every lobby and lift daily, washes the car park once a month and clears the bin centre twice a day.",
      "The fee is $4,200 a month before GST. Either side can end the agreement with two months' notice in writing.",
      "The contractor insures its own workers and gives the estate a copy of the certificate each year.",
      "Signed for both sides:",
    ],
  },
  repainting: {
    title: "Car park repainting agreement",
    vendor: "Fresh Coat Example Painters",
    paragraphs: [
      "This agreement is between Harbour View and Fresh Coat Example Painters, who won the tender to repaint the car park.",
      "The work covers the walls, columns, floor markings and lot numbers of the whole basement. Half of the car park stays open at any time.",
      "The price is $86,400 before GST, paid in three parts: 30% to start, 40% at half way and 30% once the council accepts the work.",
      "Signed for both sides:",
    ],
  },
  gym: {
    title: "Gym servicing agreement",
    vendor: "Runwell Example Fitness",
    paragraphs: [
      "Runwell Example Fitness services the three treadmills every quarter and answers a breakdown within two working days.",
      "The fee is $360 a quarter before GST. Parts are charged at cost, after the estate agrees to them.",
      "Signed for both sides:",
    ],
  },
  landscaping: {
    title: "Landscaping agreement",
    vendor: "Green Thumb Example Gardens",
    paragraphs: [
      "Green Thumb Example Gardens trims the hedges weekly, mows the great lawn every two weeks and replaces plants that die.",
      "The fee is $2,100 a month before GST, for one year.",
      "Signed for both sides:",
    ],
  },
  pest: {
    title: "Pest control agreement",
    vendor: "Shoo Example Pest Control",
    paragraphs: [
      "Shoo Example Pest Control treats the bin centre and drains every month, and checks the playground for ants and wasps.",
      "The fee is $480 a month before GST, for two years, with no way to end it early.",
      "Signed for both sides:",
    ],
  },
  security: {
    title: "Security services renewal",
    vendor: "Night Owl Example Security",
    paragraphs: [
      "Night Owl Example Security keeps two guards on duty at the guard house at all times and patrols the estate every three hours.",
      "The renewal is for one year at $15,800 a month before GST.",
      "Signed for both sides:",
    ],
  },
  poolRepair: {
    title: "Pool pump repair approval",
    vendor: "Clearly Example Pools",
    paragraphs: [
      "The council approves the replacement of the main pool's pump at $3,250 before GST, from the sinking fund.",
      "Clearly Example Pools does the work on a weekday and the pool stays closed for that day.",
      "Approved by:",
    ],
  },
  waterproofing: {
    title: "Roof waterproofing proposal",
    vendor: "Dry Example Roofing",
    paragraphs: [
      "Dry Example Roofing proposes to seal the roofs of all the towers with two coats of membrane, with a warranty of ten years.",
      "The proposal is open for sixty days. It isn't ready to sign until the council has chosen the colour.",
    ],
  },
  insurance: {
    title: "Fire insurance policy",
    paragraphs: [
      "Policy schedule. Insured: the management corporation of Harbour View. Insurer: Safe Harbour Example Insurance. Broker: Middle Example Brokers.",
      "The policy covers fire, lightning, explosion and burst pipes for the buildings and common property, up to $120,000,000.",
      "The excess is $2,000 for each claim for water damage and nothing for fire.",
    ],
  },
  bylaws: {
    title: "House rules",
    paragraphs: [
      "The pools are open from 7am to 10pm. Children under 12 need an adult with them. No glass by the water.",
      "Renovation work is allowed from 9am to 5pm on weekdays, and needs a permit from the management office a week ahead.",
      "Book the barbecue pavilion and the function room at least three days ahead. The deposit comes back within a week.",
    ],
  },
  bylawsRevised: {
    title: "House rules, revised",
    paragraphs: [
      "The pools are open from 6am to 10pm. Children under 12 need an adult with them. No glass by the water.",
      "Renovation work is allowed from 9am to 5pm on weekdays, and needs a permit from the management office a week ahead.",
      "Book the barbecue pavilion and the function room at least three days ahead. The deposit comes back within a week.",
      "Electric bicycles charge only at the points by the bicycle racks, never in a corridor.",
    ],
  },
  minutes: {
    title: "Council meeting minutes",
    paragraphs: [
      "Present: the chairperson, the secretary, the treasurer and the managing agent.",
      "The council agreed to call a tender to repaint the car park, and to look at the noise from the pool filter.",
      "The treasurer reported that arrears fell to $18,300. Two reminders go out this month.",
      "The secretary asked for the lift contractor's service records before the next meeting.",
    ],
  },
  statement: {
    title: "Monthly financial statement",
    paragraphs: [
      "Income for the month was $148,200, from maintenance contributions, car park labels and function room bookings.",
      "Spending was $121,750. The largest parts were security, cleaning, electricity and the lift contract.",
      "The management fund stands at $612,400 and the sinking fund at $2,384,900.",
    ],
  },
  invoice: {
    title: "Invoice for lift door sensor",
    vendor: "Up and Down Lifts Example",
    paragraphs: [
      "From Up and Down Lifts Example. For replacing the door sensor of lift 2 in block B, parts and labour.",
      "$640.00 before GST. Payable within 30 days.",
    ],
  },
  quote: {
    title: "Quotation for clubhouse flooring",
    paragraphs: [
      "New vinyl flooring for the function room, 84 square metres, with the old floor taken away.",
      "$7,900 before GST. The quotation is open for 30 days.",
    ],
  },
  flyer: {
    title: "Old notice about the lift upgrade",
    paragraphs: ["The lift in block A is closed on Monday from 9am to 1pm for its yearly test."],
  },
} satisfies Record<string, Paper>;

export const writeBid = (company: string, price: string): Paper => ({
  title: `Quotation from ${company}`,
  paragraphs: [
    `${company} offers to do the work described in the tender for ${price} before GST.`,
    "The price includes materials, labour, protection of parked cars and taking the waste away.",
    "Work can start within three weeks of the award and takes about six weeks.",
  ],
});
