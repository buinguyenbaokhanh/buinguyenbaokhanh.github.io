// USD millions. Source rows and page references are in index.html.
// Keep the companies' accounting figures separate from the scenario assumptions.
export const borrowers = [
  {
    name: 'Coca-Cola', sales: 47941, usSales: 19127, profit: 13762, interest: 1654,
    currentAssets: 31044, currentLiabilities: 21281, cash: 10270, investments: 3602,
    currentDebt: 1551 + 1822, longDebt: 42119, operations: 7408, capex: 2112,
  },
  {
    name: 'PepsiCo', sales: 93925, usSales: 52228, profit: 11498, interest: 1840,
    currentAssets: 27949, currentLiabilities: 32764, cash: 9159, investments: 371,
    currentDebt: 6861, longDebt: 42321, operations: 12087, capex: 4415,
  },
];

export const scenarios = {
  reported: { spread: 0, fx: 0 },
  stress: { spread: 200, fx: 10 },
  severe: { spread: 400, fx: 20 },
};

export function analyse(company, { spread, fx, floor }) {
  const b = company;
  const overseasShare = (b.sales - b.usSales) / b.sales;
  const netDebt = b.currentDebt + b.longDebt - b.cash - b.investments;
  // Reprice only the debt due within one year. No credit for higher cash yields.
  const extraInterest = b.currentDebt * spread / 10000;
  const interest = b.interest + extraInterest;
  // Revenue mix is a proxy for profit exposure, before any hedging offsets.
  const profit = b.profit * (1 - overseasShare * fx / 100);
  const coverage = profit / interest;
  return {
    overseasShare, netDebt, extraInterest, interest, profit, coverage,
    reportedCoverage: b.profit / b.interest,
    liquidity: b.currentAssets / b.currentLiabilities,
    leverage: netDebt / b.profit,
    cashAfterCapex: b.operations - b.capex,
    headroom: profit / floor - interest,
    clears: coverage >= floor,
  };
}
