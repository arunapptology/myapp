const test = require("node:test");
const assert = require("node:assert/strict");
const { createToken, hashPassword, verifyPassword, verifyToken } = require("../src/security");

test("password hashes are salted and verify only the original password", async () => {
  const first = await hashPassword("correct horse battery");
  const second = await hashPassword("correct horse battery");
  assert.notEqual(first, second);
  assert.equal(await verifyPassword("correct horse battery", first), true);
  assert.equal(await verifyPassword("incorrect password", first), false);
  assert.equal(await verifyPassword("correct horse battery", "invalid"), false);
});

test("passwords shorter than 12 characters are rejected", async () => {
  await assert.rejects(hashPassword("too-short"), /12 and 128/);
});

test("tokens reject changed signatures, malformed claims, and expired tokens", () => {
  const secret = "a".repeat(48);
  const now = 1_800_000_000_000;
  const token = createToken(42, secret, now);
  assert.deepEqual(verifyToken(token, secret, now), { userId: 42 });
  assert.equal(verifyToken(`${token.slice(0, -1)}x`, secret, now), null);
  assert.equal(verifyToken(token, "b".repeat(48), now), null);
  assert.equal(verifyToken(token, secret, now + 13 * 60 * 60 * 1000), null);
  assert.equal(verifyToken("not.a.jwt", secret, now), null);
});
