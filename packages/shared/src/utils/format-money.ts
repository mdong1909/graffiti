const DOLLARS = new Intl.NumberFormat("en-SG", {
  style: "currency",
  currency: "SGD",
  maximumFractionDigits: 0,
});

const CENTS = new Intl.NumberFormat("en-SG", {
  style: "currency",
  currency: "SGD",
});

/** An amount in dollars, "$184,800", with its cents when they matter: "$1,240.50". */
export const formatMoney = (amount: number, hasCents = false) =>
  (hasCents ? CENTS : DOLLARS).format(amount);
