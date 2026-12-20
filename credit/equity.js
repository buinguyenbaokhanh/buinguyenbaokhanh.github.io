// Historical dividend discount model. FY2025 USD millions except per-share data.
// Cash flows are discounted directly at the cost of equity. Debt is not deducted again.
export const companies = [
  { name: 'Coca-Cola', sales: 47941, earnings: 13107, eps: 3.04, dividend: 2.04, close: 76.05 },
  { name: 'PepsiCo', sales: 93925, earnings: 8240, eps: 6.00, dividend: 5.6225, close: 155.29 }
];

export const cases = [
  { name: 'Bear', growth: .01, marginChange: -.01 },
  { name: 'Base', growth: .04, marginChange: 0 },
  { name: 'Bull', growth: .06, marginChange: .01 }
];

export function discount(c, scenario, rate, equalPayout, terminalGrowth = .025) {
  if (rate <= terminalGrowth) throw new RangeError('Discount rate must exceed terminal growth');
  const margin = c.earnings / c.sales;
  const payout = equalPayout ? .70 : c.dividend / c.eps;
  let pv = 0;
  const years = [];
  for (let year = 1; year <= 5; ++year) {
    const sales = c.sales * (1 + scenario.growth) ** year;
    const netMargin = margin + scenario.marginChange * year / 5;
    const eps = c.eps * sales * netMargin / c.earnings;
    const dividend = eps * payout;
    pv += dividend / (1 + rate) ** year;
    years.push({ sales, netMargin, eps, dividend });
  }
  const terminalPV = years[4].dividend * (1 + terminalGrowth) / (rate - terminalGrowth) / (1 + rate) ** 5;
  const value = pv + terminalPV;
  return { years, value, gap: value / c.close - 1, terminalWeight: terminalPV / value };
}

function start(root) {
  const control = root.querySelector('#equity-rate');
  const same = root.querySelector('#equal-payout');
  const out = root.querySelector('output');
  function updateEquity() {
    const rate = Number(control.value) / 100;
    out.value = (rate * 100).toFixed(2) + '%';
    control.style.setProperty('--fill', (control.value - control.min) / (control.max - control.min) * 100 + '%');
    let base;
    cases.forEach((scenario, row) => {
      const values = companies.map(c => discount(c, scenario, rate, same.checked));
      const cells = root.querySelectorAll('#equity-values tr')[row].querySelectorAll('td');
      values.forEach((v, i) => { cells[i].textContent = '$' + v.value.toFixed(2); });
      if (scenario.name === 'Base') base = values;
    });
    const comparison = base.map((v, i) => companies[i].name + ' ' + (100 * Math.abs(v.gap)).toFixed(1) + '% ' +
      (v.gap < 0 ? 'below' : 'above')).join(' and ');
    root.querySelector('#equity-result').textContent = 'The base case puts ' + comparison +
      ' their respective closing prices. Dividends after year five account for ' +
      (100 * base[0].terminalWeight).toFixed(0) + '% of both estimates.';
  }
  control.addEventListener('input', updateEquity);
  same.addEventListener('change', updateEquity);
  root.querySelector('#equity-reset').addEventListener('click', () => {
    same.checked = false;
    control.value = control.defaultValue;
    updateEquity();
  });
  root.querySelector('#equity-controls').hidden = false;
  updateEquity();
}
if (typeof document !== 'undefined') start(document.getElementById('equity'));
