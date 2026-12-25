/**
 * ship-agent-vapi — a standalone Base AI agent that pays for x402 APIs
 * in USDC through vAPI Network (vapinetwork.ai).
 *
 * Flow: wallet status -> search the x402 catalogue -> inspect the best
 * offer -> (live mode only) pay it under a hard price ceiling -> print
 * the result, receipt and Base transaction hash.
 *
 * Safety: dry-run is the default and never pays. Paying requires the
 * explicit --live flag, and the vault spend caps ($0.10/call, $1/day on
 * the reference wallet) still apply on top of MAX_PRICE_USD.
 */
import { execFileSync } from "node:child_process";
import { createVapiClient } from "vapi-network";

const args = new Set(process.argv.slice(2));
const LIVE = args.has("--live");
const QUERY = process.env.QUERY ?? "weather forecast";
const MAX_PRICE_USD = Number(process.env.MAX_PRICE_USD ?? "0.01");
const ACCOUNT = process.env.VAPI_WALLET ?? "main";
const PINNED_REF = process.env.API_REF;

function log(step: string, msg: string) {
  console.log(`[${step}] ${msg}`);
}

function priceOf(hit: any): number {
  const fact = (hit?.card?.facts ?? []).find(
    (f: any) => String(f?.label).toLowerCase() === "price",
  );
  const raw =
    fact?.value ??
    hit?.card?.priceUsd ??
    hit?.priceUsd ??
    hit?.card?.price ??
    hit?.price;
  const n = Number(String(raw).replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : Number.POSITIVE_INFINITY;
}

async function main() {
  log("mode", LIVE ? "LIVE (will pay)" : "DRY-RUN (no payment)");
  log("query", `"${QUERY}"  ceiling $${MAX_PRICE_USD} USDC`);

  const vapi = await createVapiClient({ account: ACCOUNT });

  // 1. Wallet status — who is paying, on Base, linked to which owner.
  const status: any = await vapi.wallet.status();
  log("wallet", `${status.name} ${status.address}`);
  log("wallet", `linked=${status.linked} owner=${status.owner ?? "-"}`);

  // 2. Discover x402 APIs that can answer the query.
  const hits: any[] = await vapi.call.search(QUERY);
  log("search", `${hits.length} offers found`);
  for (const h of hits.slice(0, 5)) {
    log("search", `  $${priceOf(h)}  ${h.card?.title ?? h.ref}`);
  }
  if (hits.length === 0) throw new Error("no offers for query");

  // 3. Pick the cheapest offer under the ceiling (or the pinned ref).
  const sorted = [...hits].sort((a, b) => priceOf(a) - priceOf(b));
  const chosen = PINNED_REF
    ? { ref: PINNED_REF, card: { title: PINNED_REF } }
    : sorted.find((h) => priceOf(h) <= MAX_PRICE_USD) ?? sorted[0];
  log("pick", `${chosen.card?.title ?? chosen.ref}`);
  log("pick", `ref=${chosen.ref}`);

  // 4. Inspect the live x402 terms before any money moves.
  const inspected: any = await vapi.call.inspect(chosen.ref);
  log("inspect", JSON.stringify(inspected).slice(0, 600));

  if (!LIVE) {
    log("dry-run", "stopping before payment — rerun with --live to pay");
    // Show the receipts ledger: past real Base payments by this wallet.
    try {
      const out = execFileSync("vapi", ["receipts", "--limit", "5"], {
        encoding: "utf8",
      });
      log("receipts", "past paid calls by this wallet:");
      console.log(out.trim());
    } catch {
      log("receipts", "vapi CLI not on PATH; skipping ledger print");
    }
    return;
  }

  // 5. Live: pay under the ceiling. The vault caps still apply.
  log("pay", `paying up to $${MAX_PRICE_USD} USDC on Base via x402...`);
  const result: any = await vapi.call.pay({
    ref: chosen.ref,
    maxPriceUsd: MAX_PRICE_USD,
  } as any);
  log("result", JSON.stringify(result).slice(0, 1200));
  const tx =
    result?.txHash ?? result?.transactionHash ?? result?.receipt?.txHash;
  if (tx) log("tx", `https://basescan.org/tx/${tx}`);
}

main().catch((err) => {
  console.error("[error]", err?.message ?? err);
  process.exit(1);
});
