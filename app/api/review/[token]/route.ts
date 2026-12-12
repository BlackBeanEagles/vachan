import { AppError } from "../../../../lib/ai";
import { activity, now } from "../../../../lib/domain";
import { checkOrigin, failure, hashToken, identify, json, loadWorkspace, runtimeEnv, saveWorkspace } from "../../../../lib/server";
async function lookup(token: string) {
  if (!/^[a-f0-9-]{72}$/.test(token)) throw new AppError("This review link is invalid.",404);
  const row = await runtimeEnv().DB.prepare("SELECT owner_id,case_id,case_revision,expires_at FROM review_links WHERE token_hash=?").bind(await hashToken(token)).first<{owner_id:string;case_id:string;case_revision:number;expires_at:string}>();
  if (!row || row.expires_at < now()) throw new AppError("This review link has expired or is unavailable.",404);
  const workspace = await loadWorkspace(row.owner_id); const item = workspace.state.cases.find(c=>c.id===row.case_id);
  if (!item || item.revision!==row.case_revision) throw new AppError("The terms changed. Ask the owner for a new review link.",409);
  return {row,workspace,item};
}
export async function GET(_request: Request, context: {params:Promise<{token:string}>}) {
  try { const user=await identify(); const {token}=await context.params; const {row,item}=await lookup(token); return json({id:item.id,title:item.title,summary:item.summary,revision:item.revision,facts:item.facts.map(f=>({label:f.label,value:f.value,quote:f.quote})),conflicts:item.conflicts,ownConfirmed:item.ownConfirmed,counterpart:item.counterpart?{name:item.counterpart.name,confirmedAt:item.counterpart.confirmedAt}:null,sample:item.sample,isOwner:row.owner_id===user.userId}); } catch(e) { return failure(e); }
}
export async function POST(request: Request, context: {params:Promise<{token:string}>}) {
  try { checkOrigin(request);const user=await identify();const {token}=await context.params;const {row,workspace,item}=await lookup(token);
    if (user.userId===row.owner_id) throw new AppError("You cannot confirm on behalf of the other party. A different signed-in reviewer must confirm.",403);
    if (item.counterpart && item.counterpart.userId!==user.userId) throw new AppError("This revision already has an other-party confirmation. Ask the owner to issue a new revision if the participants changed.",409);
    if (item.conflicts.some(c=>!c.resolved)) throw new AppError("Ask the owner to resolve the conflicting terms before confirming.");
    item.counterpart={name:user.displayName,userId:user.userId,confirmedAt:now(),revision:item.revision};
    workspace.state.activity.unshift(activity("The other party confirmed",`${user.displayName} confirmed revision ${item.revision}.`,item.id));
    await saveWorkspace(row.owner_id,workspace.state,workspace.version);return json({confirmed:true});
  } catch(e) {return failure(e);}
}
