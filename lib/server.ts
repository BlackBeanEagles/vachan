import { authMode, getPlatformUser, runtimeEnv } from "#vachan-platform";
import { AppError } from "./ai";
import { emptyWorkspace, type Workspace } from "./domain";

export { runtimeEnv };
export async function identify() { const user = await getPlatformUser(); if (!user) throw new AppError("Please sign in to your workspace.", 401); return user; }
export function checkOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const expected = new URL(request.url).origin;
  if ((origin && origin !== expected) || request.headers.get("sec-fetch-site") === "cross-site") throw new AppError("This action must come from your Vachan workspace.", 403);
}
export function json(data: unknown, status = 200) { return Response.json(data, { status, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Vary": "Cookie" } }); }
export function failure(error: unknown) { if (!(error instanceof AppError)) console.error("Vachan request failure:", error instanceof Error ? error.message : "Unknown error"); return json({ error: error instanceof AppError ? error.message : "We could not complete that action. Your saved work is unchanged.", provider: error instanceof AppError ? error.provider : undefined }, error instanceof AppError ? error.status : 500); }
export async function limitedJson(request: Request, limit = 100000) {
  if (!request.headers.get("content-type")?.includes("application/json")) throw new AppError("JSON input is required.", 415);
  if (Number(request.headers.get("content-length") || 0) > limit) throw new AppError("This request is too large.", 413);
  const text = await request.text(); if (text.length > limit) throw new AppError("This request is too large.", 413);
  try { return JSON.parse(text); } catch { throw new AppError("The request could not be read."); }
}
export async function loadWorkspace(ownerId: string) {
  const db = runtimeEnv().DB;
  let row = await db.prepare("SELECT state_json, version FROM workspaces WHERE owner_id = ?").bind(ownerId).first<{ state_json: string; version: number }>();
  if (!row) {
    const state = emptyWorkspace();
    await db.prepare("INSERT INTO workspaces (owner_id,state_json,version,updated_at) VALUES (?,?,1,?) ON CONFLICT(owner_id) DO NOTHING").bind(ownerId, JSON.stringify(state), new Date().toISOString()).run();
    row = await db.prepare("SELECT state_json, version FROM workspaces WHERE owner_id = ?").bind(ownerId).first<{ state_json: string; version: number }>();
  }
  if (!row) throw new AppError("The workspace is temporarily unavailable.", 503);
  return { state: JSON.parse(row.state_json) as Workspace, version: row.version };
}
export async function saveWorkspace(ownerId: string, state: Workspace, version: number) {
  if (JSON.stringify(state).length > 1500000) throw new AppError("This workspace has reached its storage limit. Export older cases before adding more.", 413);
  const result = await runtimeEnv().DB.prepare("UPDATE workspaces SET state_json = ?, version = version + 1, updated_at = ? WHERE owner_id = ? AND version = ?").bind(JSON.stringify(state), new Date().toISOString(), ownerId, version).run();
  if (!result.meta.changes) throw new AppError("Your workspace changed in another tab. Refresh and try again.", 409);
  return { state, version: version + 1 };
}
export async function rateLimit(ownerId: string, limit = 60) {
  const period = new Date().toISOString().slice(0, 13);
  const result = await runtimeEnv().DB.prepare("INSERT INTO usage_limits (owner_id,period,requests) VALUES (?,?,1) ON CONFLICT(owner_id,period) DO UPDATE SET requests=usage_limits.requests+1 RETURNING requests").bind(ownerId,period).first<{ requests: number }>();
  if (result && result.requests > limit) throw new AppError("You have reached the hourly limit. Please try again later.", 429);
}
export async function limitSharedProviderCalls() {
  if ((authMode as string) !== "native") return;
  const limit = Number(process.env.VACHAN_PROVIDER_HOURLY_LIMIT ?? 120);
  await rateLimit("provider:shared", Number.isSafeInteger(limit) && limit > 0 ? limit : 120);
}
export async function hashToken(token: string) { const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)); return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2,"0")).join(""); }
