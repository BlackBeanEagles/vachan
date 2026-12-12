import { redirect } from "next/navigation";
import { authMode } from "#vachan-platform";
import { chatGPTSignInPath } from "../chatgpt-auth";
import { SignInForm } from "./sign-in-form";
import { safeReturnPath } from "../../lib/return-path";

export default async function SignIn({ searchParams }: { searchParams: Promise<{ return_to?: string }> }) {
  const { return_to: next } = await searchParams;
  const returnTo = safeReturnPath(next);
  if ((authMode as string) === "sites") redirect(chatGPTSignInPath(returnTo));
  return <SignInForm returnTo={returnTo} />;
}
