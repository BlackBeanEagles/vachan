import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../app/chatgpt-auth";

export const authMode = "sites";
export const runtimeEnv = () => env;
export const getPlatformUser = getChatGPTUser;
