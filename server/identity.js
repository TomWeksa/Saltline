'use strict';
const { randomBytes, createHash, scryptSync, timingSafeEqual } = require('node:crypto');
const uid = () => randomBytes(18).toString('base64url');
const randomSeed = () => randomBytes(4).readUInt32LE(0) >>> 1;
const lock = (code, salt) => scryptSync(code, salt, 32).toString('hex');
function matches(code, meta) {
  return timingSafeEqual(Buffer.from(lock(code, meta.id), 'hex'), Buffer.from(meta.invite, 'hex'));
}
const digest = (value) => createHash('sha256').update(value).digest('hex');
function credentials(secret) {
  const key = uid() + uid();
  return { hash: digest(secret), key, keyHash: digest(key) };
}
module.exports = { uid, randomSeed, lock, matches, credentials };
