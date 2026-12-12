export type Category = "agreement" | "household" | "service";
export type Source = { id: string; name: string; text: string; kind: "text" | "voice" | "document" | "clarification"; createdAt: string };
export type Fact = { id: string; label: string; value: string; quote: string; sourceId: string };
export type Task = { id: string; title: string; details: string; due: string | null; dueLabel: string; status: "todo" | "done"; sourceId: string; quote: string; completedAt?: string; receipt?: string };
export type Conflict = { id: string; title: string; detail: string; quotes: string[]; resolved: boolean; resolution?: string };
export type Activity = { id: string; at: string; title: string; detail: string; caseId?: string };
export type Case = {
  id: string; title: string; category: Category; summary: string; createdAt: string; revision: number;
  sources: Source[]; facts: Fact[]; tasks: Task[]; conflicts: Conflict[]; questions: string[];
  ownConfirmed: boolean; counterpart: { name: string; confirmedAt: string; userId: string; revision: number } | null;
  sample: boolean; engine: string; language?: string; usage?: { provider: string; tokens?: number; receipt?: string; latencyMs: number; succeededAt?: string };
};
export type Workspace = { cases: Case[]; activity: Activity[]; sample: boolean };
export const uid = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
export const categoryNames: Record<Category, string> = { agreement: "Agreements", household: "Life admin", service: "Digital services" };
export function activity(title: string, detail: string, caseId?: string): Activity { return { id: uid(), at: now(), title, detail, caseId }; }
export function dueDate(days: number, reference = new Date()) { return new Date(reference.getTime() + days * 86400000).toLocaleDateString("en-CA",{timeZone:"Asia/Kolkata"}); }
export function emptyWorkspace(): Workspace { return { cases: [], activity: [], sample: false }; }

export const scenarios = [
  { id: "repair", category: "agreement" as Category, title: "Get everyone on the same page", label: "A repair agreement", text: "Technician: Washing machine service is ₹800. Parts are extra. Ask for approval before replacing anything. The sample visit is on 14 December 2026 at 10 AM IST. Customer: I understood ₹800 including parts. Please share the service receipt after the repair.", sourceName: "Repair conversation" },
  { id: "school", category: "household" as Category, title: "Make sense of the paperwork", label: "A school notice", text: "School notice: Submit the excursion consent form by 15 December 2026. Attach a copy of the student's ID. The excursion fee is ₹500 and must be paid by 15 December 2026. A parent must review the details and sign the consent form before submission. Keep the payment receipt.", sourceName: "School excursion notice" },
  { id: "service", category: "service" as Category, title: "Get through the next form", label: "A service request", text: "Appliance service request: Prepare a service request for a washing machine that is not draining. Required details: customer name, contact number, address, model number, purchase date, and invoice. The customer must review all details before submitting. Keep the service request acknowledgment. The appliance model and purchase date have not been supplied.", sourceName: "Service request instructions" },
];

export function seedWorkspace(): Workspace {
  const repair = localAnalysis(scenarios[0].text, "agreement", scenarios[0].sourceName, true);
  const school = localAnalysis(scenarios[1].text, "household", scenarios[1].sourceName, true);
  const service = localAnalysis(scenarios[2].text, "service", scenarios[2].sourceName, true);
  return { cases: [repair, school, service], sample: true, activity: [activity("Your sample workspace is ready", "Three fictional examples. Try the full flow, or start a fresh workspace.")] };
}

function sentenceList(text: string): string[] { return text.split(/(?<=[.!?\n])\s+/u).map(s => s.trim()).filter(Boolean); }
function evidenceFor(text: string, expression: RegExp): string { return sentenceList(text).find(s => expression.test(s))?.slice(0, 600) ?? ""; }
export function localAnalysis(text: string, category: Category, sourceName: string, sample = false, capturedAt = new Date()): Case {
  const source: Source = { id: uid(), name: sourceName, text, kind: "text", createdAt: capturedAt.toISOString() };
  const facts: Fact[] = [];
  const tasks: Task[] = [];
  const conflicts: Conflict[] = [];
  const questions: string[] = [];
  const addFact = (label: string, value: string, quote: string) => facts.push({ id: uid(), label, value, quote, sourceId: source.id });
  const addTask = (title: string, details: string, quote: string, due: string | null = null, dueLabel = "Set a date") => tasks.push({ id: uid(), title, details, quote, sourceId: source.id, due, dueLabel, status: "todo" });
  const amounts = [...new Set(text.match(/(?:₹\s*|Rs\.?\s*|INR\s*)[\d,]+(?:\.\d{1,2})?/gi) ?? [])];
  for (const amount of amounts.slice(0, 4)) addFact("Amount mentioned", amount, sentenceList(text).find(s => s.includes(amount)) ?? amount);
  const extra = evidenceFor(text, /parts (?:are )?(?:extra|not included|excluded)|excluding parts|not including parts/i);
  const included = evidenceFor(text, /(?<!not )\bincluding parts\b|\bparts (?:are )?included\b/i);
  if (extra) addFact("Parts", "Charged separately", extra);
  if (extra && included) conflicts.push({ id: uid(), title: "Are parts included in the price?", detail: "The conversation contains two different understandings. Clarify this before confirming the agreement.", quotes: [extra, included], resolved: false });
  const approval = evidenceFor(text, /approval before|before replacing|must review|parent must/i);
  if (approval) addFact("Approval required", "Review before proceeding", approval);
  const dates = [...new Set(text.match(/\b\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}\b/gi) ?? [])];
  let due: string | null = null;
  let dueLabel = "Set a date";
  if (dates[0]) { const parsed = new Date(`${dates[0]} 12:00:00 GMT+0530`); if (!isNaN(parsed.getTime())) { due = parsed.toISOString().slice(0,10); dueLabel = dates[0]; addFact("Date mentioned", dates[0], sentenceList(text).find(s => s.includes(dates[0])) ?? dates[0]); } }
  if (/\btomorrow\b/i.test(text) && !due) {
    due = dueDate(1, capturedAt);
    dueLabel = "Tomorrow · verify the time";
    addFact("Relative date", `${new Date(due).toLocaleDateString("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" })} IST · relative to capture`, evidenceFor(text, /tomorrow/i));
  }
  const required = evidenceFor(text, /required details|attach|bring|documents required/i);
  if (required) addFact("What to prepare", required.replace(/^.*?(?:Required details:|Attach)\s*/i, ""), required);
  if (category === "agreement") {
    addTask("Clarify and confirm the terms", "Check the price, exclusions, responsibilities, and timing. Each party confirms their own understanding.", text.slice(0, 600), due, dueLabel);
    const receiptQuote = evidenceFor(text, /receipt|acknowledgment/i);
    if (receiptQuote) addTask("Keep the completion receipt", "Add the receipt reference when the work has been completed.", receiptQuote);
    if (!amounts.length) questions.push("What price and payment terms should both parties confirm?");
    if (!due) questions.push("What deadline or appointment time has been agreed?");
  } else if (category === "household") {
    if (required) addTask("Prepare the required documents", "Gather only the documents named in the source.", required, due, dueLabel);
    if (/consent|sign/i.test(text)) addTask("Review and sign the consent form", "The person giving consent should read and confirm the details.", evidenceFor(text, /sign|consent/i), due, dueLabel);
    if (amounts.length) addTask("Review the payment instructions", "Confirm the payee and amount in the original notice. Payment is completed outside Vachan.", evidenceFor(text, /fee|paid|pay/i), due, dueLabel);
    addTask("Complete the requested follow-up", "Review the original instructions and record the outcome here.", evidenceFor(text, /submit|keep|deadline/i) || text.slice(0, 500), due, dueLabel);
  } else {
    if (required) addTask("Gather the application details", "Use the source checklist. Leave unknown information blank.", required);
    addTask("Prepare the service request", "Create a draft and review it before opening the destination service.", evidenceFor(text, /service request|application|form/i) || text.slice(0, 500));
    addTask("Save the submission acknowledgment", "Submitting on an external service is a separate step. Add its actual reference after submission.", evidenceFor(text, /acknowledgment|receipt/i) || text.slice(0, 500));
    if (/not (?:been )?supplied|not provided|unknown/i.test(text)) questions.push("Which required details are still missing? Check the original instructions before submission.");
  }
  if (!facts.length) questions.push("The basic extractor could not identify reliable structured details. Review the source or connect an AI provider for broader language understanding.");
  const title = sample ? ({agreement: "Washing machine repair", household: "School excursion paperwork", service: "Appliance service request"}[category]) : text.split(/[.!?\n]/)[0].replace(/^(?:Technician|Customer|School notice|Notice):\s*/i, "").slice(0, 72) || "New case";
  return { id: uid(), title, category, summary: category === "agreement" ? "Keep the scope, cost, and responsibilities clear for everyone." : category === "household" ? "Turn the original instructions into a clear next step." : "Prepare the details, review the draft, and keep the acknowledgment.", createdAt: now(), revision: 1, sources: [source], facts, tasks, conflicts, questions, ownConfirmed: false, counterpart: null, sample, engine: "Basic extraction · English patterns" };
}

export function exportCase(item: Case): string {
  const safe=(text:string)=>text.replace(/\\/g,"\\\\").replace(/([`*_[\]<>#])/g,"\\$1");
  const sourceBlock=(text:string)=>{const fence="`".repeat(Math.max(3,...(text.match(/`+/g)??[]).map(s=>s.length+1)));return `${fence}text\n${text}\n${fence}`;};
  return [
    `# ${safe(item.title)}`, item.sample ? "FICTIONAL SAMPLE — demonstration only" : "", safe(item.summary),
    `Revision: ${item.revision}`, `Analysis: ${item.engine}`,
    "\n## Terms and facts", ...item.facts.map(f => `- ${safe(f.label)}: ${safe(f.value)}\n  Source: ${safe(f.quote)}`),
    "\n## Clarifications", ...item.conflicts.map(c => `- ${safe(c.title)}: ${safe(c.resolved ? c.resolution??"" : "UNRESOLVED")}`), ...item.questions.map(q => `- ${safe(q)}`),
    "\n## Actions", ...item.tasks.map(t => `- [${t.status === "done" ? "x" : " "}] ${safe(t.title)}${t.due ? ` · ${t.due}` : ""}${t.receipt ? ` · Receipt: ${safe(t.receipt)}` : ""}`),
    "\n## Confirmations", `Workspace owner: ${item.ownConfirmed ? "Confirmed current revision" : "Not confirmed"}`, `Other party: ${item.counterpart?.revision === item.revision ? item.counterpart.name + " · " + item.counterpart.confirmedAt : "Not confirmed"}`,
    "\n## Original sources", ...item.sources.map(s => `### ${safe(s.name)}\n${sourceBlock(s.text)}`),
  ].filter(Boolean).join("\n\n");
}
