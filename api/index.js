// Vercel serverless function entry point. Every request (the static front
// end included) is routed here via vercel.json's catch-all rewrite, and
// handled by the exact same requestHandler the local node:http server uses
// in server/server.js - there is no separate deployed-only code path.
import { requestHandler } from "../server/server.js";

export default function handler(req, res) {
  return requestHandler(req, res);
}
