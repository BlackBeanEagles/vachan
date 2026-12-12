import { z } from "zod";
import { AppError, analyze, connections } from "../../../lib/ai";
import { activity, emptyWorkspace, now, seedWorkspace, uid } from "../../../lib/domain";
import { checkOrigin, failure, identify, json, limitedJson, limitSharedProviderCalls, loadWorkspace, rateLimit, runtimeEnv, saveWorkspace } from "../../../lib/server";
export const dynamic = "force-dynamic";
export async function GET() {
  try { const user = await identify(); const workspace = await loadWorkspace(user.userId); return json({ ...workspace, user: { name: user.displayName }, connections: connections(runtimeEnv()) }); } catch (e) { return failure(e); }
}
const input = z.discriminatedUnion("op", [
  z.object({ op: z.literal("create"), text: z.string().min(15).max(18000), name: z.string().min(1).max(140), category: z.enum(["agreement","household","service"]), provider: z.enum(["auto","basic","featherless","prune","adaption"]).default("auto"), kind: z.enum(["text","voice","document"]).default("text"), sample: z.boolean().default(false), language:z.enum(["en-IN","hi-IN","bn-IN","gu-IN","kn-IN","ml-IN","mr-IN","pa-IN","ta-IN","te-IN"]).default("en-IN") }),
  z.object({ op: z.literal("task"), caseId: z.string(), taskId: z.string(), done: z.boolean(), receipt: z.string().max(1000).optional() }),
  z.object({ op: z.literal("resolve"), caseId: z.string(), conflictId: z.string(), resolution: z.string().min(5).max(1500) }),
  z.object({ op: z.literal("confirm"), caseId: z.string(), revision: z.number().int().positive().optional() }),
  z.object({ op: z.literal("amend"), caseId: z.string(), text: z.string().min(5).max(5000) }),
  z.object({ op: z.literal("answer"), caseId: z.string(), question: z.string().min(1).max(600), answer:z.string().min(2).max(1500) }),
  z.object({ op: z.literal("reset"), sample: z.boolean() }),
]);
export async function POST(request: Request) {
  try {
    checkOrigin(request); const user = await identify(); const parsed = input.safeParse(await limitedJson(request));
    if (!parsed.success) throw new AppError("Please check the required fields and try again.");
    const data = parsed.data;
    const loaded = await loadWorkspace(user.userId);
    let state = loaded.state;
    let createdId: string | undefined;
    if (data.op === "reset") { state = data.sample ? seedWorkspace() : emptyWorkspace(); state.activity.unshift(activity("Workspace started", data.sample ? "Fictional sample cases loaded." : "A fresh workspace for your own cases.")); }
    else if (data.op === "create") {
      await rateLimit(user.userId);
      const env = runtimeEnv();
      const usesProvider = data.provider !== "basic" && (data.provider !== "auto" || connections(env).some(c => c.id !== "gnani" && c.configured));
      if (usesProvider) await limitSharedProviderCalls();
      const item = await analyze(data.text, data.category, data.name, env, data.provider, data.language);
      item.sources[0].kind = data.kind;
      item.sample = data.sample;
      state.cases.unshift(item); createdId = item.id;
      state.activity.unshift(activity("A new case is ready", `${item.title} · ${item.engine}`, item.id));
    } else {
      const item = state.cases.find(c => c.id === data.caseId); if (!item) throw new AppError("This case was not found in your workspace.", 404);
      if (data.op === "task") {
        const task = item.tasks.find(t => t.id === data.taskId); if (!task) throw new AppError("This task was not found.", 404);
        task.status = data.done ? "done" : "todo"; task.completedAt = data.done ? now() : undefined; if(data.done)task.receipt = data.receipt;
        state.activity.unshift(activity(data.done ? "Task marked complete" : "Task reopened", `${task.title}${data.receipt ? ` · Reference: ${data.receipt}` : ""}. Self-reported by workspace owner.`, item.id));
      }
      if (data.op === "resolve") {
        const conflict = item.conflicts.find(c => c.id === data.conflictId); if (!conflict) throw new AppError("This clarification was not found.",404);
        conflict.resolved = true; conflict.resolution = data.resolution;
        const sourceId = uid(); item.sources.push({ id: sourceId, name: "Owner's proposed clarification", text: data.resolution, kind: "clarification", createdAt: now() });
        item.facts.push({ id: uid(), label: "Proposed clarification", value: data.resolution, quote: data.resolution, sourceId });
        item.revision++; item.ownConfirmed = false; item.counterpart = null;
        state.activity.unshift(activity("Clarification proposed", "The record changed. Both parties must confirm the current revision.", item.id));
      }
      if (data.op === "confirm") {
        if (data.revision !== undefined && data.revision !== item.revision) throw new AppError("This case has a newer revision. Refresh and review the updated terms.",409);
        if (item.conflicts.some(c => !c.resolved)) throw new AppError("Resolve the conflicting terms before confirming this revision.");
        item.ownConfirmed = true; state.activity.unshift(activity("You confirmed this revision", `${item.title} · Revision ${item.revision}. The other party has not been confirmed by this action.`, item.id));
      }
      if (data.op === "amend") {
        const sourceId = uid(); item.sources.push({ id: sourceId, name: `Proposed change · revision ${item.revision+1}`, text: data.text, kind: "clarification", createdAt: now() });
        item.facts.push({ id: uid(), label: "Proposed amendment", value: data.text, quote: data.text, sourceId });
        item.revision++; item.ownConfirmed = false; item.counterpart = null;
        state.activity.unshift(activity("A change is awaiting review", `Revision ${item.revision} preserves the previous sources and resets confirmations.`, item.id));
      }
      if (data.op === "answer") {
        if(!item.questions.includes(data.question))throw new AppError("This question has changed. Refresh the case and try again.",409);
        const sourceId=uid();item.sources.push({id:sourceId,name:"Owner's answer",text:`${data.question}\n${data.answer}`,kind:"clarification",createdAt:now()});
        item.facts.push({id:uid(),label:data.question,value:data.answer,quote:data.answer,sourceId});
        item.questions=item.questions.filter(q=>q!==data.question);item.revision++;item.ownConfirmed=false;item.counterpart=null;
        state.activity.unshift(activity("Missing information supplied",`An owner-provided answer was saved as revision ${item.revision}.`,item.id));
      }
    }
    state.activity = state.activity.slice(0, 150);
    return json({ ...await saveWorkspace(user.userId, state, loaded.version), createdId });
  } catch(e) { return failure(e); }
}
