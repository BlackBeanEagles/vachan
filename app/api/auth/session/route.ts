import { authMode } from "#vachan-platform";
import { AppError } from "../../../../lib/ai";
import { checkOrigin, failure } from "../../../../lib/server";

async function handle(request: Request, action: "startSession" | "endSession") {
  try {
    if ((authMode as string) !== "native") throw new AppError("Use the sign-in for this host.", 404);
    checkOrigin(request);
    const session = await import("../../../../lib/native-session");
    return await session[action](request);
  } catch (error) {
    return failure(error);
  }
}

export const POST = (request: Request) => handle(request, "startSession");
export const DELETE = (request: Request) => handle(request, "endSession");
