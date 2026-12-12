import { cookies } from "next/headers";
import { createHash } from "node:crypto";
import { postgres } from "./postgres";
import type { RuntimeEnv } from "./ai";

export const authMode = "native";
export const sessionCookie = "vachan_session";
export const runtimeEnv = () => ({ ...(process.env as RuntimeEnv), DB: postgres });
export const digestSession = (token: string) => createHash("sha256").update(token).digest("hex");

export async function getPlatformUser() {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token || !/^[a-f\d]{64}$/.test(token)) return null;
  const account = await postgres.prepare(
    "SELECT a.id,a.username FROM vachan_accounts a JOIN vachan_sessions s ON s.account_id=a.id WHERE s.token_hash=? AND s.expires_at>CURRENT_TIMESTAMP",
  ).bind(digestSession(token)).first<{ id: string; username: string }>();
  return account ? { userId: account.id, displayName: account.username } : null;
}
