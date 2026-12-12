import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError } from "./ai";
import { digestSession, sessionCookie } from "./platform-native";
import { postgres } from "./postgres";
import { limitedJson, rateLimit } from "./server";

const credentials = z.object({
  mode: z.enum(["register", "login"]),
  username: z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_-]{2,29}$/),
  password: z.string().min(12).max(128),
});
const sessionLifetime = 30 * 24 * 60 * 60;
const cookieOptions = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };
const dummyHash = `${"0".repeat(32)}:${"0".repeat(128)}`;

function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, key) => error ? reject(error) : resolve(key));
  });
}

export async function startSession(request: Request) {
  const input = credentials.safeParse(await limitedJson(request, 2048));
  if (!input.success) throw new AppError("Use a username of 3–30 letters, numbers, hyphens or underscores and a passphrase of at least 12 characters.");
  const { mode, username, password } = input.data;
  // This header is populated by Vercel at the edge. Local development shares one bucket.
  const address = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "local";
  await rateLimit(`auth:ip:${digestSession(address)}`, 20);
  await rateLimit(`auth:name:${username}`, 8);

  let accountId: string;
  if (mode === "register") {
    const salt = randomBytes(16).toString("hex");
    const key = await derive(password, salt);
    accountId = crypto.randomUUID();
    const saved = await postgres.prepare(
      "INSERT INTO vachan_accounts (id,username,password_hash) VALUES (?,?,?) ON CONFLICT(username) DO NOTHING",
    ).bind(accountId, username, `${salt}:${key.toString("hex")}`).run();
    if (!saved.meta.changes) throw new AppError("That username is taken. Sign in or choose another.", 409);
  } else {
    const account = await postgres.prepare("SELECT id,password_hash FROM vachan_accounts WHERE username=?")
      .bind(username).first<{ id: string; password_hash: string }>();
    const [salt, hash] = (account?.password_hash ?? dummyHash).split(":");
    const valid = timingSafeEqual(await derive(password, salt), Buffer.from(hash, "hex"));
    if (!account || !valid) throw new AppError("The username or passphrase is incorrect.", 401);
    accountId = account.id;
  }

  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + sessionLifetime * 1000).toISOString();
  await postgres.prepare("INSERT INTO vachan_sessions (token_hash,account_id,expires_at) VALUES (?,?,?)")
    .bind(digestSession(token), accountId, expiresAt).run();
  const response = NextResponse.json({ signedIn: true }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(sessionCookie, token, { ...cookieOptions, maxAge: sessionLifetime });
  return response;
}

export async function endSession(request: Request) {
  const raw = request.headers.get("cookie")?.match(/(?:^|;\s*)vachan_session=([a-f\d]{64})(?:;|$)/);
  if (raw) await postgres.prepare("DELETE FROM vachan_sessions WHERE token_hash=?").bind(digestSession(raw[1])).run();
  const response = NextResponse.json({ signedIn: false }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(sessionCookie, "", { ...cookieOptions, maxAge: 0 });
  return response;
}
