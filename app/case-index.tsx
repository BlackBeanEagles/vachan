"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, AudioLines, CalendarDays, FileText, LayoutGrid, List, Workflow } from "lucide-react";
import { categoryNames, type Case } from "../lib/domain";
import "./case-index.css";

const icons = { agreement: AudioLines, household: FileText, service: Workflow };

function describeCase(item: Case) {
  const conflict = item.conflicts.find(conflict => !conflict.resolved);
  const pending = item.tasks.filter(task => task.status === "todo");
  const deadline = pending.flatMap(task => task.due ? [task.due] : []).sort()[0];
  const status = conflict ? "Needs clarification"
    : item.tasks.length > 0 && pending.length === 0 ? "Completed"
    : item.ownConfirmed ? "Confirmed by you" : "Ready to review";
  const next = conflict?.title ?? pending[0]?.title ?? "Review the record";
  const source = item.sources[0];
  return { status, next, deadline, source, urgent: Boolean(conflict), complete: status === "Completed" };
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(value));
}

export function CaseIndex({ cases, openCase }: { cases: Case[]; openCase: (item: Case) => void }) {
  const [mode, setMode] = useState<"board" | "list">("board");
  useEffect(() => {
    try {
      if (localStorage.getItem("vachan.case-view") === "list") setMode("list");
    } catch { /* The controls still work when browser storage is disabled. */ }
  }, []);

  function changeMode(nextMode: typeof mode) {
    setMode(nextMode);
    try { localStorage.setItem("vachan.case-view", nextMode); } catch { /* Preference is session-only. */ }
  }

  if (!cases.length) return null;

  return <div className="case-index">
    <div className="case-index-toolbar">
      <span>{cases.length} {cases.length === 1 ? "case" : "cases"}</span>
      <div className="case-view-switch" aria-label="Case display" role="group">
        <button type="button" onClick={() => changeMode("board")} aria-pressed={mode === "board"}><LayoutGrid size={16} /> Board</button>
        <button type="button" onClick={() => changeMode("list")} aria-pressed={mode === "list"}><List size={18} /> List</button>
      </div>
    </div>
    {mode === "board" ? <div className="case-editorial-board">
      {cases.map(item => {
        const { status, next, deadline, source, urgent, complete } = describeCase(item);
        const Icon = icons[item.category];
        return <button key={item.id} type="button" className={`case-object case-object-${item.category}`} onClick={() => openCase(item)}>
          <span className="case-object-type"><Icon size={18} /> {categoryNames[item.category]} {item.sample && "· Sample"} <ArrowUpRight size={17} /></span>
          <span className="case-object-title">{item.title}</span>
          <span className="case-object-summary">{item.summary}</span>
          <span className="case-object-next"><strong>{urgent ? "Clarify" : complete ? "Recorded" : "Next"}</strong>{next}</span>
          <span className="case-object-meta"><span className={urgent ? "case-status urgent" : "case-status"}>{status}</span>{deadline && <span><CalendarDays size={13} /> {formatDate(deadline)}</span>}</span>
          {source && <span className="case-object-source"><FileText size={13} /> {source.name}</span>}
        </button>;
      })}
    </div> : <div className="case-editorial-list">
      <div className="case-list-labels" aria-hidden="true"><span>Case &amp; source</span><span>Next action</span><span>Due date</span><span>Status</span></div>
      {cases.map(item => {
        const { status, next, deadline, source, urgent } = describeCase(item);
        return <button key={item.id} type="button" className="case-list-row" onClick={() => openCase(item)}>
          <span><strong>{item.title}</strong><small>{source?.name ?? categoryNames[item.category]}{item.sample ? " · Sample" : ""}</small></span>
          <span><small className="case-mobile-label">Next action</small>{next}</span>
          <span><small className="case-mobile-label">Due date</small>{deadline ? formatDate(deadline) : "No date"}</span>
          <span className={urgent ? "case-status urgent" : "case-status"}>{status} <ArrowUpRight size={15} /></span>
        </button>;
      })}
    </div>}
  </div>;
}
