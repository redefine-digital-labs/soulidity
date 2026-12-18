import test from "node:test";
import assert from "node:assert/strict";
import { clean, decode } from "./scan.js";
import { Wallet } from "ethers";
test("Extract multilingual UTF-8", () => {
  for (const text of ["你好，世界", "Hello MEMO!", "🌏"])
    assert.equal(clean(decode("0x" + Buffer.from(text).toString("hex"))), text);
});
test("Filter machine messages", () => {
  for (const t of [
    "123456",
    "0xabcdef",
    "100 Telegram Stars",
    '{"p":"abc"}',
    "a\0b",
    "my private key is 4",
    "https://example.com",
  ])
    assert.equal(clean(t), "");
  assert.equal(decode("0xffff"), "");
});
test(
  "SIWE verification and logout",
  { skip: !process.env.TEST_SERVER },
  async () => {
    const origin = "http://127.0.0.1:5173",
      w = Wallet.createRandom();
    let cookie = "";
    const api = (path, data) =>
      fetch(origin + "/api/" + path, {
        method: data ? "POST" : "GET",
        headers: { origin, cookie },
        body: JSON.stringify(data),
      });
    const challenge = async () =>
      await (await api("login", { address: w.address, chain: 1 })).json();
    assert.equal((await api("mine")).status, 401);
    const invalid = await challenge();
    assert.ok(
      !(
        await api("verify", {
          nonce: invalid.nonce,
          signature: await Wallet.createRandom().signMessage(invalid.message),
        })
      ).ok,
    );
    const { message, nonce } = await challenge();
    const proof = { nonce, signature: await w.signMessage(message) };
    const res = await api("verify", proof);
    assert.equal((await res.json()).address, w.address);
    cookie = res.headers.get("set-cookie").split(";")[0];
    assert.equal((await api("verify", proof)).status, 401);
    assert.equal((await (await api("feed")).json()).address, w.address);
    assert.equal((await (await api("mine")).json()).address, w.address);
    await api("logout", {});
    assert.equal((await api("mine")).status, 401);
    assert.equal((await (await api("feed")).json()).address, null);
  },
);

import { language, human } from "./editor.js";
test("Only offer English translations for foreign posts", () => {
  assert.equal(language("光年之外，心意相通。"), "zh");
  assert.equal(
    language(
      "Hola, soy Sara de Venezuela y estoy aprendiendo a enviar mensajes.",
    ),
    "es",
  );
  assert.equal(language("Happy birthday to you!"), "en");
  assert.equal(language("Hello"), "en");
});
test("Hide structured and marketplace messages", () => {
  for (const t of [
    "Offer for an NFT on getgems.io",
    "BONKbot MEV-Protect transaction priority tip",
    "JDMC Fucupcakes rewards",
    "WITHDRAW NOW: example.com",
  ])
    assert.equal(human(t), false);
  assert.equal(human("Who else is still here?"), true);
});
import { mailbox } from "./mailbox.js";
test("Mailbox keeps sent, received and self messages, including duplicate text", () => {
  const records = [
    ["a", "b"],
    ["b", "A"],
    ["a", "a"],
    ["b", "c"],
  ].map(([from, to]) => ({ from, to, text: "Hello" }));
  assert.deepEqual(
    mailbox(records, "A").map((t) => [t.sent, t.received]),
    [
      [true, false],
      [false, true],
      [true, true],
    ],
  );
});
import { similar, mix, diverse } from "./variety.js";
import { classify } from "./art.js";
test("Visual similarity and spacing", () => {
  assert.ok(similar([13, 28, 39], [12, 30, 42]));
  assert.ok(!similar([12, 4, 9], [240, 190, 201]));
  const image = (i) => ({ kind: "minted", contract: i, creator: i, from: i });
  const a = image(1),
    b = image(2);
  assert.deepEqual(diverse([a, a, b]), [a, b]);
  assert.deepEqual(
    mix([{}, {}, {}, {}, a, b]).map((t) => !!t.kind),
    [false, true, false, false, false, true],
  );
});
test("Mint attribution requires an applied transaction and checks initiator", () => {
  const address = "tz1YbJAyfmSwqLbLwCrUTfEMeLgCncM9jj3z";
  const row = {
    token: { metadata: { creators: [address], decimals: 0 } },
    to: { address },
  };
  const tx = {
    parameter: { entrypoint: "mint" },
    sender: { address },
    status: "applied",
  };
  assert.equal(classify(row, tx), "published");
  assert.equal(
    classify(row, { ...tx, initiator: { address: "someone else" } }),
    "issued",
  );
  assert.equal(
    classify(row, { ...tx, parameter: { entrypoint: "claim" } }),
    "minted",
  );
  assert.equal(classify(row, { ...tx, status: "failed" }), undefined);
});
