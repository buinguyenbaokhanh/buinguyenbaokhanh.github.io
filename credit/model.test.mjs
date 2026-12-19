// Run with node --test credit/model.test.mjs from the repository root.
import assert from 'node:assert/strict';
import test from 'node:test';
import { borrowers, scenarios, analyse } from './model.js';

function run(preset, floor = 6) {
  return borrowers.map(b => analyse(b, { ...scenarios[preset], floor }));
}

test('FY2025 baseline reconciles to the two statements', () => {
  const [ko, pep] = run('reported');
  assert.equal(ko.coverage, 13762 / 1654);
  assert.equal(pep.coverage, 11498 / 1840);
  assert.deepEqual([ko.netDebt, pep.netDebt], [31620, 39652]);
  assert.deepEqual([ko.cashAfterCapex, pep.cashAfterCapex], [5296, 7672]);
  assert.deepEqual([ko.liquidity, pep.liquidity], [31044 / 21281, 27949 / 32764]);
  assert.deepEqual([ko.overseasShare, pep.overseasShare], [28814 / 47941, 41697 / 93925]);
});

test('200 bp affects current debt and the 10% FX shock affects foreign profit only', () => {
  const [ko, pep] = run('stress');
  assert.deepEqual([ko.interest, pep.interest], [1721.46, 1977.22]);
  assert.equal(ko.profit.toFixed(2), '12934.86');
  assert.equal(pep.profit.toFixed(2), '10987.56');
  assert.deepEqual([ko.coverage.toFixed(2), pep.coverage.toFixed(2)], ['7.51', '5.56']);
  assert.deepEqual([Math.round(ko.headroom), Math.round(pep.headroom)], [434, -146]);
  assert.deepEqual([ko.clears, pep.clears], [true, false]);
});

test('the minimum is inclusive and tested before rounding', () => {
  const [ko, pep] = run('reported', 6.25);
  assert.equal(pep.coverage.toFixed(2), '6.25');
  assert.equal(pep.clears, false);
  assert.equal(run('reported', ko.coverage)[0].clears, true);
});

test('coverage and interest headroom agree across every slider setting', () => {
  for (let spread = 0; spread <= 500; spread += 25) {
    for (let fx = 0; fx <= 25; fx++) {
      for (let floor = 4; floor <= 9; floor += 0.25) {
        const [ko, pep] = borrowers.map(b => analyse(b, {spread, fx, floor}));
        assert.ok(ko.coverage > pep.coverage);
        for (const result of [ko, pep]) {
          assert.equal(result.clears, result.headroom >= 0);
          assert.ok(result.coverage > 0 && result.coverage <= result.reportedCoverage);
          assert.ok(Math.abs(result.profit / (result.interest + result.headroom) - floor) < 1e-10);
        }
      }
    }
  }
});
