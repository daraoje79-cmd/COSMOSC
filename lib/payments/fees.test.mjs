import assert from "node:assert/strict";
import test from "node:test";

// Pure mirror check of fee math invariants (gross = fee + net, 10% default)
function calculateFees(grossKobo, feeBps = 1000) {
  if (!Number.isInteger(grossKobo) || grossKobo < 10000) {
    throw new Error("Amount must be an integer of at least 10000 kobo (₦100)");
  }
  if (!Number.isInteger(feeBps) || feeBps < 0 || feeBps > 5000) {
    throw new Error("Fee basis points must be between 0 and 5000");
  }
  const platformFeeKobo = Math.round((grossKobo * feeBps) / 10000);
  const netKobo = grossKobo - platformFeeKobo;
  return { grossKobo, platformFeeKobo, netKobo, feeBps };
}

test("10% default fee on ₦1,000 (100000 kobo)", () => {
  const res = calculateFees(100000, 1000);
  assert.equal(res.platformFeeKobo, 10000);
  assert.equal(res.netKobo, 90000);
  assert.equal(res.platformFeeKobo + res.netKobo, res.grossKobo);
});

test("minimum amount ₦100 (10000 kobo) and rounding", () => {
  const res = calculateFees(10005, 1000);
  assert.equal(res.platformFeeKobo, 1001);
  assert.equal(res.netKobo, 9004);
  assert.equal(res.platformFeeKobo + res.netKobo, res.grossKobo);
});

test("rejects amounts below ₦100 or non-integers", () => {
  assert.throws(() => calculateFees(9999));
  assert.throws(() => calculateFees(10000.5));
  assert.throws(() => calculateFees(10000, -1));
  assert.throws(() => calculateFees(10000, 6000));
});
