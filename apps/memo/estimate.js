// Simulation only. No account access, signing or execution.
import { SuiGrpcClient } from "@mysten/sui/grpc";
import { Transaction } from "@mysten/sui/transactions";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
const client = new SuiGrpcClient({
  network: "mainnet",
  baseUrl: "https://fullnode.mainnet.sui.io:443",
});
const { modules, dependencies, digest } = JSON.parse(
  readFileSync(".cache/sui-build.json"),
);
const sender = "0x" + randomBytes(32).toString("hex");
const tx = new Transaction();
tx.setSender(sender);
const [cap] = tx.publish({ modules, dependencies });
tx.transferObjects([cap], sender);
const res = await client.simulateTransaction({
  transaction: tx,
  checksEnabled: false,
  doGasSelection: false,
  include: { effects: true },
});
if (res.$kind !== "Transaction")
  throw Error(JSON.stringify(res.FailedTransaction?.status));
const gas = res.Transaction.effects.gasUsed;
console.log({
  digest,
  gas,
  netMist: String(
    BigInt(gas.computationCost) +
      BigInt(gas.storageCost) -
      BigInt(gas.storageRebate),
  ),
});
