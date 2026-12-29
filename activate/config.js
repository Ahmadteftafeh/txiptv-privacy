// The activation Worker. Fill in after `wrangler deploy` (server/activation/README.md).
// On localhost (server/activation/test/dev-server.mjs) the page talks to its own origin.
const DEPLOYED = "https://txiptv-activation.txiptv.workers.dev";
const local = location.hostname === "localhost" || location.hostname === "127.0.0.1";
export const API = local ? location.origin : DEPLOYED;
export const CONFIGURED = local || !DEPLOYED.includes("REPLACE");
