/** Quick manual check from the terminal: pnpm tsx scripts/chat.ts "hi" "a gift for my wife under 25". Use --phone=+968... to act as a known customer. */
import { closeDb } from "@vyro/db";
import { syncCatalog, allProducts } from "@vyro/bot";
import { Harness } from "./eval/harness.js";

const args = process.argv.slice(2);
const phone = args.find((a) => a.startsWith("--phone="))?.split("=")[1];
const lines = args.filter((a) => !a.startsWith("--"));
const h = new Harness();
if ((await allProducts(h.app)).length === 0) await syncCatalog(h.app);
const session = h.newSession();
for (const line of lines) {
  console.log(`\n> ${line}`);
  const replies = await h.say(session, line, phone ? { customerKey: phone } : {});
  for (const r of replies) console.log(r.type === "image" ? `  [photo ${r.productId}] ${r.text.replace(/\n/g, " | ")}` : r.text.split("\n").map((l) => `  ${l}`).join("\n"));
}
await closeDb();
process.exit(0);
