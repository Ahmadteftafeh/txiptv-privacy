// Reference crypto for the activation portal (WebCrypto, runs in browsers and in Node for the tests).
// The TV app (Kotlin, JCA) must produce and read exactly the same format:
//   shared = ECDH(P-256) x-coordinate (32 bytes) of the portal's one-time key pair and the TV public key
//   key    = HKDF-SHA256(ikm = shared, salt = epkRaw(65) || tvPubRaw(65), info = "txiptv-activation-v1") -> AES-256
//   ct     = AES-256-GCM(key, iv = 12 random bytes, aad = "txiptv|" + deviceId, plaintext = UTF-8 JSON), tag appended
//   msg    = {"v":1, "epk": base64url(epkRaw), "iv": base64url(iv), "ct": base64url(ct)}
// Plaintext JSON: {"type":"xtream","name":..,"server":..,"username":..,"password":..,"epg":..?}
//              or {"type":"m3u","name":..,"url":..,"epg":..?}

export const INFO = "txiptv-activation-v1";
const enc = new TextEncoder();

export async function encryptForDevice(tvPubB64, deviceId, plain) {
  const tvPubRaw = b64ToBytes(tvPubB64);
  const tvPub = await crypto.subtle.importKey("raw", tvPubRaw, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const epkRaw = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: tvPub }, eph.privateKey, 256));
  const key = await aesKey(shared, epkRaw, tvPubRaw, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: enc.encode("txiptv|" + deviceId) }, key, enc.encode(JSON.stringify(plain))));
  return { v: 1, epk: bytesToB64(epkRaw), iv: bytesToB64(iv), ct: bytesToB64(ct) };
}

/** What the TV does (here for the tests; the app does the same in Kotlin). */
export async function decryptOnDevice(tvPrivateKey, tvPubB64, deviceId, msg) {
  const epkRaw = b64ToBytes(msg.epk);
  const epk = await crypto.subtle.importKey("raw", epkRaw, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: epk }, tvPrivateKey, 256));
  const key = await aesKey(shared, epkRaw, b64ToBytes(tvPubB64), ["decrypt"]);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: b64ToBytes(msg.iv), additionalData: enc.encode("txiptv|" + deviceId) }, key, b64ToBytes(msg.ct));
  return JSON.parse(new TextDecoder().decode(plain));
}

async function aesKey(shared, epkRaw, tvPubRaw, usages) {
  const salt = new Uint8Array(epkRaw.length + tvPubRaw.length);
  salt.set(epkRaw, 0);
  salt.set(tvPubRaw, epkRaw.length);
  const ikm = await crypto.subtle.importKey("raw", shared, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt, info: enc.encode(INFO) }, ikm,
    { name: "AES-GCM", length: 256 }, false, usages);
}

export function bytesToB64(bytes) {
  let s = "";
  for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function b64ToBytes(s) {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
