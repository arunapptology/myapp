const {
  createHmac,
  randomBytes,
  scrypt: scryptCallback,
  timingSafeEqual,
} = require("node:crypto");
const { promisify } = require("node:util");

const scrypt = promisify(scryptCallback);

function isRole(role) {
  return ["driver", "rider", "admin", "super_admin"].includes(role);
}

async function hashPassword(password) {
  if (typeof password !== "string" || password.length < 12 || password.length > 128) {
    throw new Error("Password must be between 12 and 128 characters");
  }
  const salt = randomBytes(16);
  const derivedKey = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${derivedKey.toString("hex")}`;
}

async function verifyPassword(password, storedHash) {
  if (
    typeof password !== "string" ||
    password.length > 128 ||
    typeof storedHash !== "string"
  ) return false;
  const [algorithm, saltHex, keyHex] = storedHash.split("$");
  if (
    algorithm !== "scrypt" ||
    !/^[a-f0-9]{32}$/i.test(saltHex || "") ||
    !/^[a-f0-9]{128}$/i.test(keyHex || "")
  ) {
    return false;
  }
  const expected = Buffer.from(keyHex, "hex");
  const actual = await scrypt(password, Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(actual, expected);
}

function createToken(userId, secret, now = Date.now()) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({
    sub: String(userId),
    iat: Math.floor(now / 1000),
    exp: Math.floor(now / 1000) + 60 * 60 * 12,
  })).toString("base64url");
  const content = `${header}.${payload}`;
  const signature = createHmac("sha256", secret).update(content).digest("base64url");
  return `${content}.${signature}`;
}

function verifyToken(token, secret, now = Date.now()) {
  if (typeof token !== "string" || token.length > 4096) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [headerPart, payloadPart, signature] = parts;
  const expectedSignature = createHmac("sha256", secret)
    .update(`${headerPart}.${payloadPart}`)
    .digest();
  let actualSignature;
  let header;
  let payload;
  try {
    actualSignature = Buffer.from(signature, "base64url");
    header = JSON.parse(Buffer.from(headerPart, "base64url").toString("utf8"));
    payload = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (
    !header ||
    typeof header !== "object" ||
    !payload ||
    typeof payload !== "object" ||
    header.alg !== "HS256" ||
    actualSignature.length !== expectedSignature.length ||
    !timingSafeEqual(actualSignature, expectedSignature) ||
    !/^\d+$/.test(payload.sub || "") ||
    !Number.isSafeInteger(Number(payload.sub)) ||
    !Number.isInteger(payload.exp) ||
    payload.exp <= Math.floor(now / 1000)
  ) {
    return null;
  }
  return { userId: Number(payload.sub) };
}

module.exports = { createToken, hashPassword, isRole, verifyPassword, verifyToken };
