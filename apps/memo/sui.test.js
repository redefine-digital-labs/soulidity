import test from "node:test";
import assert from "node:assert/strict";
import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import { Bookmark, parseBookmark, extractMessages } from "./sui-service.js";
import { bookmarkTx } from "./sui-wallet.js";
const address = "0x" + "1".repeat(64),
  other = "0x" + "2".repeat(64);
const encode = (t) => new TextEncoder().encode(t);
test("Bookmark BCS preserves transaction, source and owner", () => {
  const bytes = Bookmark.serialize({
    id: other,
    source: {
      owner: address,
      chain: encode("Ethereum"),
      tx_hash: encode("0x123"),
      post_id: encode("Ethereum0x123:0"),
    },
    saved_ms: 1234,
  }).toBytes();
  assert.deepEqual(parseBookmark(bytes, address), {
    objectId: other,
    chain: "Ethereum",
    hash: "0x123",
    id: "Ethereum0x123:0",
    savedAt: 1234,
  });
  assert.throws(() => parseBookmark(bytes, other));
});
test("Save/remove PTBs target only bookmark functions", () => {
  for (const remove of [true, false]) {
    const tx = bookmarkTx(
      { registry: other, packageId: address },
      address,
      { chain: "Tezos", hash: "abc", id: "art-123" },
      remove ? "0x3" : null,
    ).getData();
    assert.equal(tx.sender, address);
    assert.equal(tx.commands.length, 1);
    const call = tx.commands[0].MoveCall;
    assert.equal(call.module, "bookmarks");
    assert.equal(call.function, remove ? "remove" : "save");
    assert.equal(call.arguments.length, remove ? 2 : 5);
  }
});
test("Sui inbox extracts public event messages", () => {
  const rows = extractMessages(
    [
      {
        digest: "test",
        sender: { address: other },
        effects: {
          events: {
            nodes: [
              {
                sequenceNumber: 0,
                timestamp: "2026-01-01",
                contents: {
                  json: { message: "hello world", recipient: address },
                },
              },
            ],
          },
        },
      },
    ],
    address,
  );
  assert.equal(rows[0].received, true);
  assert.equal(rows[0].sent, false);
});
test(
  "Sui auth rejects wrong accounts and nonce replay, gates saved items",
  { skip: !process.env.TEST_SERVER },
  async () => {
    const origin = "http://127.0.0.1:5173";
    let cookie = "";
    const api = (path, data) =>
      fetch(origin + "/api/" + path, {
        method: data ? "POST" : "GET",
        headers: { origin, cookie },
        body: JSON.stringify(data),
      });
    const signer = Ed25519Keypair.generate();
    const address = signer.toSuiAddress();
    assert.equal((await api("saved")).status, 401);
    for (const key of [Ed25519Keypair.generate(), signer]) {
      const { nonce, message } = await (
        await api("sui-login", { address })
      ).json();
      const { signature } = await key.signPersonalMessage(encode(message));
      const r = await api("verify", { nonce, signature });
      assert.equal(r.status, key === signer ? 200 : 401);
      if (r.ok) cookie = r.headers.get("set-cookie").split(";")[0];
      assert.equal((await api("verify", { nonce, signature })).status, 401);
    }
    assert.equal((await (await api("saved")).json()).address, address);
    await api("logout", {});
    assert.equal((await api("saved")).status, 401);
  },
);
