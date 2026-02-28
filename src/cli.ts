import { parseArgs } from "node:util";
import { startServer } from "./server/index.js";

const { values } = parseArgs({
  options: {
    port: { type: "string", short: "p", default: "4200" },
    tunnel: { type: "boolean", short: "t", default: false },
    open: { type: "boolean", short: "o", default: true },
  },
  allowNegative: true,
});

const port = parseInt(values.port!, 10);

console.log(`
  ╔═══════════════════════════════╗
  ║         CrewDeck v0.1         ║
  ╚═══════════════════════════════╝
`);

await startServer({ port, tunnel: values.tunnel!, open: values.open! });
