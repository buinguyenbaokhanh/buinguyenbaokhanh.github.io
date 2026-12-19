import { borrowers, scenarios, analyse } from './model.js';

const el = id => document.getElementById(id);
const put = (id, value) => { el(id).textContent = value; };
const amount = n => n.toLocaleString('en-US', { maximumFractionDigits: 1 });
const multiple = n => n.toFixed(2) + '×';
// Show extra precision if two decimal places would hide a pass or fail.
const showCover = n => Math.abs(n - el('floor').valueAsNumber) < .005 ? n.toFixed(4) + '×' : multiple(n);
const percent = n => (n * 100).toFixed(1) + '%';
const controls = ['spread', 'fx', 'floor'].map(el);
const presets = [...document.querySelectorAll('[data-preset]')];
const settings = () => Object.fromEntries(controls.map(c => [c.id, c.valueAsNumber]));
const inputs = [
  ['Revenue', 'sales'], ['US revenue', 'usSales'], ['Operating profit', 'profit'],
  ['Gross interest expense', 'interest'], ['Current assets', 'currentAssets'],
  ['Current liabilities', 'currentLiabilities'], ['Cash and equivalents', 'cash'],
  ['Short-term investments', 'investments'], ['Debt due within a year', 'currentDebt'],
  ['Long-term debt', 'longDebt'], ['Operating cash flow', 'operations'], ['Capital spending', 'capex'],
];
const baseline = [
  ['Current ratio', 'liquidity', multiple], ['Net debt', 'netDebt'],
  ['Net debt / operating profit', 'leverage', multiple], ['Cash after capex', 'cashAfterCapex'],
  ['Non-US revenue share', 'overseasShare', percent], ['Interest coverage', 'reportedCoverage', showCover],
];
const adjusted = [
  ['Operating profit', 'profit'], ['Extra interest', 'extraInterest'],
  ['Gross interest expense', 'interest'], ['Interest coverage', 'coverage', showCover],
  ['Interest headroom', 'headroom'],
];

function table(id, fields, values) {
  el(id).replaceChildren(...fields.map(([label, key, format = amount]) => {
    const row = document.createElement('tr');
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = label;
    row.append(heading);
    for (const item of values) row.insertCell().textContent = format(item[key]);
    return row;
  }));
}

function describeRoom(company, result) {
  const room = Math.abs(result.headroom);
  const value = room < 1 ? '$' + Math.round(room * 1000).toLocaleString('en-US') + 'k' :
    '$' + Math.round(room).toLocaleString('en-US') + 'm';
  if (room < 0.0005) return company.name + ' is exactly at the minimum.';
  return company.name + (result.clears
    ? ' could absorb another ' + value + ' in annual interest.'
    : ' would need to reduce annual interest by ' + value + ' to meet the minimum.');
}

function update() {
  const params = settings();
  const { spread, fx, floor } = params;
  const results = borrowers.map(company => analyse(company, params));
  for (const button of presets) {
    const preset = scenarios[button.dataset.preset];
    button.setAttribute('aria-pressed', String(spread === preset.spread && fx === preset.fx));
  }
  put('spread-value', (spread ? '+' : '') + spread + ' bp');
  put('fx-value', fx + '%');
  put('floor-value', multiple(floor));
  controls.forEach(input => {
    input.setAttribute('aria-valuetext', el(input.id + '-value').textContent.replace('bp', 'basis points').replace('×', ' times'));
    input.style.setProperty('--fill', (input.valueAsNumber - input.min) * 100 / (input.max - input.min) + '%');
  });
  put('floor-key', multiple(floor) + ' minimum');
  put('terms', 'Refinancing ' + el('spread-value').textContent + ' · FX loss ' + fx + '%');
  document.querySelector('.chart').style.setProperty('--limit', floor * 10 + '%');
  results.forEach((result, index) => {
    const id = index === 0 ? 'ko' : 'pep';
    const gap = Math.abs(result.coverage - floor);
    put(id + '-cover', showCover(result.coverage));
    put(id + '-reported', 'Reported ' + showCover(result.reportedCoverage));
    const margin = gap < .005 ? '<0.01×' : multiple(gap);
    put(id + '-gap', gap < 1e-10 ? 'At minimum' : margin + (result.clears ? ' above' : ' below') + ' minimum');
    el(id + '-bar').style.width = result.coverage * 10 + '%';
    el(id + '-cover').closest('.bar-row').classList.toggle('below', !result.clears);
  });

  const pass = results.map(r => r.clears);
  let action;
  if (pass.every(Boolean)) action = 'Advance both borrowers for review. Coca-Cola has more room.';
  else if (!pass.some(Boolean)) action = 'Request a refinancing plan from both borrowers before proceeding.';
  else action = 'Advance ' + borrowers[pass.indexOf(true)].name + ' for review. Request a refinancing plan from ' + borrowers[pass.indexOf(false)].name + '.';
  put('decision', action);
  put('reason', 'At a ' + multiple(floor) + ' minimum, ' + describeRoom(borrowers[0], results[0]) + ' ' + describeRoom(borrowers[1], results[1]));
  table('scenario-rows', adjusted, results);
  table('base-rows', baseline, results);
}

function setScenario(scenario) {
  el('spread').value = scenario.spread;
  el('fx').value = scenario.fx;
  update();
}

function exportScenario() {
  const params = settings();
  const results = borrowers.map(b => analyse(b, params));
  const rows = [
    ['FY2025 credit case', 'Value'],
    ['Refinancing increase (basis points)', params.spread],
    ['Overseas profit loss (%)', params.fx],
    ['Minimum coverage (x)', params.floor],
  ];
  for (const [section, fields, values] of [
    ['Inputs', inputs, borrowers], ['Baseline', baseline, results], ['Scenario', adjusted, results],
  ]) {
    rows.push([], [section, 'Unit', ...borrowers.map(b => b.name)]);
    fields.forEach(([label, key, format]) => {
      const unit = format === multiple || format === showCover ? 'x' : format === percent ? '%' : 'USD millions';
      rows.push([label, unit, ...values.map(v => Number((v[key] * (format === percent ? 100 : 1)).toFixed(6)))]);
    });
  }
  rows.push(['Clears minimum', '', ...results.map(r => r.clears ? 'Yes' : 'No')]);
  const csv = rows.map(row => row.join(',')).join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  link.download = 'credit-fy2025-' + params.spread + 'bp-' + params.fx + 'pct-' + params.floor + 'x.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

table('input-rows', inputs, borrowers);
controls.forEach(input => input.addEventListener('input', update));
presets.forEach(button => button.addEventListener('click', () => setScenario(scenarios[button.dataset.preset])));
el('reset').addEventListener('click', () => {
  el('floor').value = el('floor').defaultValue;
  setScenario(scenarios.stress);
});
el('download').addEventListener('click', exportScenario);
update();
