import { AppError } from "../../../lib/ai";
import { checkOrigin, failure, hashToken, identify, json, limitedJson, loadWorkspace, runtimeEnv } from "../../../lib/server";
export async function POST(request: Request) {
  try {
    checkOrigin(request); const user = await identify(); const body = await limitedJson(request);
    const {state} = await loadWorkspace(user.userId); const item = state.cases.find(c => c.id === body.caseId);
    if (!item) throw new AppError("Case not found.",404);
    const token = crypto.randomUUID() + crypto.randomUUID(); const expiresAt = new Date(Date.now()+7*86400000).toISOString();
    await runtimeEnv().DB.prepare("INSERT INTO review_links(token_hash,owner_id,case_id,case_revision,expires_at) VALUES(?,?,?,?,?)").bind(await hashToken(token),user.userId,item.id,item.revision,expiresAt).run();
    return json({path:`/review/${token}`,expiresAt,note:"Recipients also need access to this Site. Private publication does not grant access through a link."});
  } catch(e) { return failure(e); }
}
