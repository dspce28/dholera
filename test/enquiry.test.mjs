import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { POST } from "../api/enquiry.mjs";

const realFetch = globalThis.fetch, realError = console.error;
const good = { name: "Ada Test", email: "ada@example.com", budget: "$250,000 to $500,000" };
let sent, logs, answer;

const post = (body, headers = {}) => POST(new Request("https://savarra.test/api/enquiry", {
  method: "POST",
  headers: { host: "savarra.test", origin: "https://savarra.test", "content-type": "application/json", ...headers },
  body: typeof body === "string" ? body : JSON.stringify(body)
}));

beforeEach(() => {
  sent = []; logs = [];
  answer = () => Response.json({ id: "1" });
  Object.assign(process.env, { RESEND_API_KEY: "test-key", ENQUIRY_TO: "owner@savarra.test", ENQUIRY_FROM: "Savarra <hello@savarra.test>" });
  globalThis.fetch = async (url, init) => { sent.push({ url, ...init, json: JSON.parse(init.body) }); return answer(); };
  console.error = (...a) => logs.push(a.join(" "));
});
afterEach(() => { globalThis.fetch = realFetch; console.error = realError; });

test("sends a valid enquiry and replies go to the visitor", async () => {
  assert.equal((await post(good)).status, 200);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, "https://api.resend.com/emails");
  assert.deepEqual(sent[0].json.to, ["owner@savarra.test"]);
  assert.equal(sent[0].json.reply_to, good.email);
  assert.match(sent[0].json.text, /\$250,000 to \$500,000/);
});

test("a retry reuses the idempotency key, a changed enquiry does not", async () => {
  await post(good); await post(good); await post({ ...good, budget: "Not sure yet" });
  const keys = sent.map(s => s.headers["Idempotency-Key"]);
  assert.equal(keys[0], keys[1]);
  assert.notEqual(keys[0], keys[2]);
});

test("rejects bad fields without sending", async () => {
  for (const [patch, field] of [[{ name: "  " }, "name"], [{ name: "x".repeat(121) }, "name"], [{ email: "nope" }, "email"],
    [{ email: "a@b.co, c@d.co" }, "email"], [{ email: ["a@b.co"] }, "email"], [{ budget: "" }, "budget"]]) {
    const res = await post({ ...good, ...patch });
    assert.equal(res.status, 400);
    assert.deepEqual((await res.json()).fields, [field]);
  }
  assert.equal((await post("null")).status, 400);
  assert.equal((await post("{")).status, 400);
  assert.equal(sent.length, 0);
});

test("line breaks cannot reach the subject", async () => {
  await post({ ...good, name: "Ada\r\nBcc: x@y.co" });
  assert.doesNotMatch(sent[0].json.subject, /[\r\n]/);
});

test("rejects other origins, other content types and large bodies", async () => {
  assert.equal((await post(good, { origin: "https://evil.test" })).status, 403);
  assert.equal((await post(good, { origin: "null" })).status, 403);
  assert.equal((await post(good, { "content-type": "text/plain" })).status, 415);
  assert.equal((await post({ ...good, name: "x".repeat(5000) })).status, 413);
  assert.equal(sent.length, 0);
});

test("says so when it is not configured", async () => {
  delete process.env.ENQUIRY_TO;
  assert.equal((await post(good)).status, 503);
  assert.equal(sent.length, 0);
});

test("never reports success when Resend fails, and logs no personal details", async () => {
  answer = () => Response.json({ name: "validation_error", message: "bad ada@example.com" }, { status: 403 });
  assert.equal((await post(good)).status, 502);
  answer = () => { throw new DOMException("slow", "TimeoutError"); };
  assert.equal((await post(good)).status, 502);
  assert.equal(logs.length, 2);
  assert.doesNotMatch(logs.join(), /ada|test-key/i);
});
