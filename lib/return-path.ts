export function safeReturnPath(value: string | undefined) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return "/workspace";
  try {
    const url = new URL(value, "https://local.invalid");
    if (url.origin === "https://local.invalid" &&
        (url.pathname === "/workspace" || url.pathname === "/insurance" || /^\/review\/[a-f0-9-]{72}$/.test(url.pathname))) {
      return url.pathname + url.search;
    }
  } catch {
    // Invalid URLs return to the workspace.
  }
  return "/workspace";
}
