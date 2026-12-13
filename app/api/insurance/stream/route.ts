import { upgradeWebSocket, type WebSocketData } from "@vercel/functions";
import WebSocket from "ws";
import { AppError } from "../../../../lib/ai";
import { languageCode } from "../../../../lib/insurance";
import { checkOrigin, failure, identify, limitSharedProviderCalls, rateLimit, runtimeEnv } from "../../../../lib/server";

export const runtime = "nodejs";
export const maxDuration = 45;

export async function GET(request: Request) {
  try {
    checkOrigin(request);
    if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") throw new AppError("Open the live microphone connection.", 426);
    const user = await identify();
    await rateLimit(user.userId);
    const language = languageCode.safeParse(new URL(request.url).searchParams.get("language"));
    if (!language.success) throw new AppError("Choose a supported language.");
    const key = runtimeEnv().GNANI_API_KEY;
    if (!key) throw new AppError("Live transcription is unavailable.", 503);
    await limitSharedProviderCalls();

    return upgradeWebSocket(client => {
      const upstream = new WebSocket("wss://api.vachana.ai/stt/v3/stream", {
        headers: {
          "X-API-Key-ID": key, model: "prisma-v3.0", language_code: language.data,
          "x-sample-rate": "16000", "x-format": "transcribe",
        },
        handshakeTimeout: 7000,
        maxPayload: 32768,
      });
      const segments = new Map<string, string>();
      let finished = false;
      let ready = false;
      let frames = 0;
      let finalizeTimer: ReturnType<typeof setTimeout> | undefined;
      const send = (value: object) => { if (client.readyState === 1) client.send(JSON.stringify(value)); };

      function finish(error?: string) {
        if (finished) return;
        finished = true;
        clearTimeout(deadline);
        clearTimeout(finalizeTimer);
        const transcript = Array.from(segments.values()).join(" ").trim();
        send(error ? { type: "error", message: error } : { type: "done", transcript });
        upstream.close();
        client.close();
      }

      const deadline = setTimeout(() => finish("The microphone turn timed out. Please try again."), 37000);
      upstream.on("message", raw => {
        if (finished) return;
        try {
          const data = JSON.parse(raw.toString());
          if (data.type === "connected") {
            ready = true;
            send({ type: "ready" });
          }
          if (data.type === "transcript" && data.is_final !== false && typeof data.text === "string") {
            segments.set(String(data.segment_id ?? segments.size), data.text);
            send({ type: "transcript", transcript: Array.from(segments.values()).join(" ") });
          }
          if (data.type === "error") finish("Live transcription could not finish. Please try again.");
        } catch {
          finish("Live transcription returned an unreadable response.");
        }
      });
      upstream.on("error", () => finish("Could not connect to live transcription."));
      upstream.on("close", () => {
        if (!finished) finish("Live transcription disconnected. Please try again.");
      });
      client.on("message", (data: WebSocketData, isBinary: boolean) => {
        if (finished || !ready || finalizeTimer) return;
        if (!isBinary && data.toString() === "end") {
          upstream.send(JSON.stringify({ type: "commit" }));
          finalizeTimer = setTimeout(() => finish(), 2500);
        } else if (isBinary && data instanceof Uint8Array && data.byteLength === 1024 && frames < 900) {
          frames++;
          if (upstream.bufferedAmount > 32768) finish("The connection fell behind. Please repeat your response.");
          else upstream.send(Buffer.from(data));
        } else {
          finish("The audio stream could not be read.");
        }
      });
      client.on("close", () => finish());
      client.on("error", () => finish());
    });
  } catch (error) {
    return failure(error);
  }
}
