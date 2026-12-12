"use client";

import { useEffect, useRef } from "react";
import { ArrowDownRight, Check } from "lucide-react";
import type { Case, Source } from "../lib/domain";

const sourceKinds: Record<Source["kind"], string> = {
  text: "Text source", voice: "Voice transcript", document: "Document", clarification: "Owner-supplied clarification",
};

export function sourceTimestamp(value: string) {
  return new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) + " IST";
}

export function factOrigin(source: Source) {
  if (source.kind !== "clarification") return "Extracted fact";
  return source.name === "Owner's answer" ? "Owner-supplied answer" : "Proposed revision";
}

export function EvidencePreview({ source, quote, sample }: { source: Source; quote?: string; sample?: boolean }) {
  const mark = useRef<HTMLElement>(null);
  const start = quote ? source.text.indexOf(quote) : -1;

  useEffect(() => {
    mark.current?.scrollIntoView({ block: "nearest" });
  }, [start]);

  return <>
    <p className="source-metadata">{sourceKinds[source.kind]} · <time dateTime={source.createdAt}>{sourceTimestamp(source.createdAt)}</time>{sample && " · Fictional sample"}</p>
    {quote && <p className="source-metadata"><strong>{factOrigin(source)}</strong>{start < 0 && " · Quoted text could not be matched exactly"}</p>}
    {quote && start < 0 && <blockquote className="evidence-highlight">“{quote}”</blockquote>}
    <div className="original-text case-source-text">
      {quote && start >= 0 ? <>{source.text.slice(0, start)}<mark ref={mark}>{source.text.slice(start, start + quote.length)}</mark>{source.text.slice(start + quote.length)}</> : source.text}
    </div>
  </>;
}

export function CaseThread({ item }: { item: Case }) {
  const conflictCount = item.conflicts.filter(conflict => !conflict.resolved).length;
  const proposals = item.sources.filter(source => source.kind === "clarification");
  const counterpartConfirmed = item.counterpart?.revision === item.revision;
  const confirmations = Number(item.ownConfirmed) + Number(counterpartConfirmed);
  const receipts = item.tasks.filter(task => task.status === "done" && task.receipt).length;
  const stages = [
    { id: "case-original", label: "Original source", status: item.sources.length ? `${sourceKinds[item.sources[0].kind]} saved` : "No source", state: item.sources.length ? "done" : "pending" },
    { id: "case-facts", label: "Extracted details", status: item.facts.some(fact => item.sources.some(source => source.id === fact.sourceId && source.kind !== "clarification")) ? "Source-linked" : "Read the source", state: item.facts.length ? "done" : "pending" },
    { id: "case-conflicts", label: "Conflicts", status: conflictCount ? `${conflictCount} unresolved` : item.conflicts.length ? "Clarified" : "None detected", state: conflictCount ? "attention" : "done" },
    { id: "case-proposals", label: "Clarification proposals", status: proposals.length ? `${proposals.length} saved` : "None filed", state: proposals.length ? "done" : "pending" },
    { id: "case-confirmations", label: `Revision ${item.revision}`, status: `${confirmations} of 2 confirmed`, state: confirmations === 2 ? "done" : "pending" },
    { id: "case-completion", label: "Completion evidence", status: receipts ? `${receipts} recorded` : "No receipt recorded", state: receipts ? "done" : "pending" },
  ];

  function navigate(id: string) {
    const target = document.getElementById(id);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  return <nav className="case-thread" aria-label="Case evidence timeline">
    <ol>{stages.map(stage => <li key={stage.id} data-state={stage.state}>
      <button type="button" onClick={() => navigate(stage.id)} aria-controls={stage.id}>
        <span className="case-thread-dot" aria-hidden="true">{stage.state === "done" && <Check size={12} />}</span>
        <span><strong>{stage.label}</strong><small>{stage.status}</small></span>
        <ArrowDownRight size={15} aria-hidden="true" />
      </button>
    </li>)}</ol>
  </nav>;
}
