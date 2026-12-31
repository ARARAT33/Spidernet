const enc = new TextEncoder();

async function sha256(value) {
  const bytes = typeof value === "string" ? enc.encode(value) : value;
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}
async function hmac(key, value) {
  const imported = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", imported, enc.encode(value)));
}
const hex = bytes => [...bytes].map(x => x.toString(16).padStart(2, "0")).join("");
const iso = () => new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
function awsEncode(path) {
  return path.split("/").map(part => encodeURIComponent(part).replace(/[!'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase())).join("/");
}
export function b2Ready(env) {
  return !!(env.B2_ENDPOINT && env.B2_REGION && env.B2_BUCKET && env.B2_KEY_ID && env.B2_APP_KEY);
}
export async function b2Request(env, method, key, body) {
  if (!b2Ready(env)) throw new Error("B2 storage is not configured");
  const endpoint = new URL(env.B2_ENDPOINT);
  const path = "/" + env.B2_BUCKET + "/" + key.split("/").map(encodeURIComponent).join("/");
  const url = new URL(endpoint.origin + path);
  const payload = body == null ? new Uint8Array() : (typeof body === "string" ? enc.encode(body) : body);
  const payloadHash = await sha256(payload);
  const now = new Date();
  const amzDate = iso();
  const dateStamp = amzDate.slice(0, 8);
  const host = url.host;
  const headers = {
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate
  };
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonicalHeaders = "host:" + host + "\n" +
    "x-amz-content-sha256:" + payloadHash + "\n" +
    "x-amz-date:" + amzDate + "\n";
  const canonicalRequest = [method, awsEncode(url.pathname), "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const scope = dateStamp + "/" + env.B2_REGION + "/s3/aws4_request";
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, await sha256(canonicalRequest)].join("\n");
  const kDate = await hmac(enc.encode("AWS4" + env.B2_APP_KEY), dateStamp);
  const kRegion = await hmac(kDate, env.B2_REGION);
  const kService = await hmac(kRegion, "s3");
  const kSigning = await hmac(kService, "aws4_request");
  const signature = hex(await hmac(kSigning, stringToSign));
  headers.Authorization = "AWS4-HMAC-SHA256 Credential=" + env.B2_KEY_ID + "/" + scope +
    ", SignedHeaders=" + signedHeaders + ", Signature=" + signature;
  if (method === "PUT") headers["content-type"] = "application/json";
  const response = await fetch(url.toString(), { method, headers, body: method === "PUT" ? payload : undefined });
  if (!response.ok) throw new Error("B2 " + method + " failed: " + response.status + " " + (await response.text()).slice(0, 300));
  return response;
}
export async function b2PutJson(env, key, value) {
  await b2Request(env, "PUT", key, JSON.stringify(value));
}
export async function b2GetJson(env, key) {
  const response = await b2Request(env, "GET", key);
  return response.json();
}
export { sha256 };
