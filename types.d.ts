declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    GNANI_API_KEY?: string;
    FEATHERLESS_API_KEY?: string;
    FEATHERLESS_MODEL?: string;
    PRUNE_API_KEY?: string;
    PRUNE_MODEL?: string;
    ADAPTION_API_KEY?: string;
    ADAPTION_MODEL?: string;
    ADAPTION_BASE_URL?: string;
  }
}
declare module "*?url" { const url:string; export default url; }
