import { getWallets } from "@mysten/wallet-standard";
import { Transaction } from "@mysten/sui/transactions";
import { SuiGrpcClient } from "@mysten/sui/grpc";
const client = new SuiGrpcClient({
  network: "mainnet",
  baseUrl: "https://fullnode.mainnet.sui.io:443",
});
const mainnet = "sui:mainnet";
const encode = (s) => new TextEncoder().encode(s);
let wallet, account, stop;
export const wallets = () =>
  getWallets()
    .get()
    .filter(
      (w) =>
        w.chains.includes(mainnet) &&
        w.features["sui:signPersonalMessage"] &&
        w.features["standard:connect"],
    );
export function clearSui() {
  stop?.();
  stop = wallet = account = undefined;
}
export async function signInSui(w, api, disconnect) {
  const { accounts } = await w.features["standard:connect"].connect();
  const user = accounts.find((a) => a.chains.includes(mainnet));
  if (!user) throw Error("Select a Sui mainnet account in your wallet.");
  const { nonce, message } = await api("sui-login", { address: user.address });
  const { signature } = await w.features[
    "sui:signPersonalMessage"
  ].signPersonalMessage({
    message: encode(message),
    account: user,
    chain: mainnet,
  });
  await api("verify", { nonce, signature });
  clearSui();
  wallet = w;
  account = user;
  stop = w.features["standard:events"]?.on("change", ({ accounts }) => {
    if (accounts && accounts[0]?.address !== user.address) disconnect();
  });
}
export function bookmarkTx(config, owner, post, objectId) {
  const tx = new Transaction();
  tx.setSender(owner);
  const args = [tx.object(config.registry)];
  if (objectId) args.push(tx.object(objectId));
  else
    args.push(
      ...[post.chain, post.hash, post.id].map((s) =>
        tx.pure.vector("u8", encode(s)),
      ),
      tx.object("0x6"),
    );
  tx.moveCall({
    target: config.packageId + "::bookmarks::" + (objectId ? "remove" : "save"),
    arguments: args,
  });
  return tx;
}
export async function writeBookmark(config, owner, post, objectId) {
  if (
    !config ||
    account?.address !== owner ||
    !wallet?.accounts.some((a) => a.address === owner)
  )
    throw Error("Reconnect the same Sui account first.");
  const execute = wallet.features["sui:signAndExecuteTransaction"];
  if (!execute)
    throw Error("This wallet does not support transaction execution.");
  const transaction = bookmarkTx(config, owner, post, objectId);
  const { digest } = await execute.signAndExecuteTransaction({
    transaction,
    account,
    chain: mainnet,
  });
  try {
    const result = await client.waitForTransaction({ digest });
    if (result.$kind !== "Transaction") throw Error();
  } catch {
    throw Error("Check transaction " + digest + " before retrying.");
  }
  return digest;
}
export function connected(owner) {
  return account?.address === owner;
}
