import { z } from "zod";
import { AppError, speak, transcribe } from "../../../lib/ai";
import { checkOrigin, failure, identify, json, limitedJson, limitSharedProviderCalls, rateLimit, runtimeEnv } from "../../../lib/server";
const language = z.enum(["indic-auto","en-IN","hi-IN","bn-IN","gu-IN","kn-IN","ml-IN","mr-IN","pa-IN","ta-IN","te-IN"]);
export async function POST(request: Request) {
  try {
    checkOrigin(request); const user = await identify(); await rateLimit(user.userId);
    if (request.headers.get("content-type")?.includes("multipart/form-data")) {
      if (Number(request.headers.get("content-length") || 0) > 9*1024*1024) throw new AppError("Use an audio file smaller than 8 MB.",413);
      const form = await request.formData(); const file = form.get("audio"); const lang = language.safeParse(form.get("language") || "indic-auto");
      if (!(file instanceof File) || !lang.success) throw new AppError("Choose a supported audio file and language.");
      const env = runtimeEnv();
      if (env.GNANI_API_KEY) await limitSharedProviderCalls();
      return json(await transcribe(file, env, lang.data));
    }
    const body = z.object({text:z.string().min(1).max(2000),language:language.default("en-IN")}).safeParse(await limitedJson(request));
    if (!body.success) throw new AppError("Choose text and a supported language for readback.");
    const env = runtimeEnv();
    if (env.GNANI_API_KEY) await limitSharedProviderCalls();
    return await speak(body.data.text, body.data.language === "indic-auto" ? "en-IN" : body.data.language, env);
  } catch(e) { return failure(e); }
}
