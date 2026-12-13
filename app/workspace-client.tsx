"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Activity,
  AudioLines,
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  Clock3,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  Handshake,
  Home,
  Inbox,
  Layers3,
  Link2,
  LoaderCircle,
  Menu,
  Mic,
  Paperclip,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
  X,
} from "lucide-react";
import {
  categoryNames,
  exportCase,
  type Case,
  type Category,
  type Source,
  type Workspace,
} from "../lib/domain";
import { encodeWav, exportCalendar, readDocument } from "../lib/browser";
import { CaseIndex } from "./case-index";
import { CaseThread, EvidencePreview, factOrigin } from "./case-thread";

type View = "overview" | "inbox" | "agreements" | "sources" | "activity";
type Connection = { id: string; configured: boolean };
type Payload = {
  state: Workspace;
  version: number;
  user: { name: string };
  connections: Connection[];
  createdId?: string;
};
const nav = [
  { id: "overview", label: "Overview", icon: Home },
  { id: "inbox", label: "Action inbox", icon: Inbox },
  { id: "agreements", label: "Agreements", icon: Handshake },
  { id: "sources", label: "Source library", icon: FolderOpen },
  { id: "activity", label: "Activity", icon: Activity },
] as const;
const labels: Record<View, string> = {
  overview: "Your workspace",
  inbox: "Action inbox",
  agreements: "Agreements",
  sources: "Source library",
  activity: "Activity",
};
const languages = [
  { code: "en-IN", name: "English" },
  { code: "hi-IN", name: "हिन्दी" },
  { code: "bn-IN", name: "বাংলা" },
  { code: "ta-IN", name: "தமிழ்" },
  { code: "te-IN", name: "తెలుగు" },
  { code: "kn-IN", name: "ಕನ್ನಡ" },
  { code: "ml-IN", name: "മലയാളം" },
  { code: "mr-IN", name: "मराठी" },
  { code: "gu-IN", name: "ગુજરાતી" },
  { code: "pa-IN", name: "ਪੰਜਾਬੀ" },
];
function Brand({ small = false }: { small?: boolean }) {
  return (
    <div className={`brand ${small ? "small" : ""}`}>
      <span className="brand-mark">
        <AudioLines size={22} />
      </span>
      <span>
        vachan<span className="brand-dot">.</span>
      </span>
    </div>
  );
}
function Chip({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={`chip ${tone}`}>{children}</span>;
}
function dateLabel(date: string) {
  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
}
function today() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}
function dueLabel(date: string | null, fallback: string) {
  return !date
    ? fallback
    : date < today()
      ? `Overdue · ${dateLabel(date)}`
      : date === today()
        ? "Today"
        : dateLabel(date);
}
function download(
  name: string,
  content: string,
  type = "text/plain;charset=utf-8",
) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
async function api<T = Payload>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(
    path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : undefined,
  );
  const data = (await response.json()) as T & {
    error?: string;
    provider?: string;
  };
  if (!response.ok)
    throw Object.assign(new Error(data.error ?? "Something went wrong."), {
      provider: data.provider,
      status: response.status,
    });
  return data;
}

export default function App({
  nativeAuth = false,
}: { nativeAuth?: boolean } = {}) {
  const [payload, setPayload] = useState<Payload | null>(null),
    [view, setView] = useState<View>("overview"),
    [selected, setSelected] = useState<string | null>(null),
    [error, setError] = useState(""),
    [toast, setToast] = useState(""),
    [busy, setBusy] = useState(false),
    [mobile, setMobile] = useState(false),
    [query, setQuery] = useState("");
  const [text, setText] = useState(""),
    [category, setCategory] = useState<Category>("agreement"),
    [language, setLanguage] = useState("en-IN"),
    [sourceName, setSourceName] = useState("My conversation"),
    [sourceKind, setSourceKind] = useState("text"),
    [recording, setRecording] = useState(false),
    [seconds, setSeconds] = useState(0);
  const [modal, setModal] = useState<null | "capture">(null),
    [evidence, setEvidence] = useState<{
      source: Source;
      quote?: string;
      sample?: boolean;
    } | null>(null),
    [resolution, setResolution] = useState(""),
    [resolving, setResolving] = useState<string | null>(null),
    [amending, setAmending] = useState(false),
    [amendText, setAmendText] = useState(""),
    [completing, setCompleting] = useState<{
      caseId: string;
      taskId: string;
    } | null>(null),
    [receipt, setReceipt] = useState(""),
    [share, setShare] = useState(""),
    [formCase, setFormCase] = useState<Case | null>(null),
    [requestForm, setRequestForm] = useState({
      name: "",
      contact: "",
      address: "",
      model: "",
      description: "",
    }),
    [formApproved, setFormApproved] = useState(false);
  const [savedConfirmation, setSavedConfirmation] = useState<{
    caseId: string;
    revision: number;
  } | null>(null);

  const [answering, setAnswering] = useState<{
      caseId: string;
      question: string;
    } | null>(null),
    [answer, setAnswer] = useState("");
  const [authRequired, setAuthRequired] = useState(false);

  const uploadRef = useRef<HTMLInputElement>(null),
    recorderRef = useRef<MediaRecorder | null>(null),
    streamRef = useRef<MediaStream | null>(null),
    timerRef = useRef<ReturnType<typeof setInterval> | null>(null),
    audioRef = useRef<HTMLAudioElement | null>(null);
  const notify = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(""), 4500);
  };
  const load = async () => {
    try {
      setPayload(await api("/api/workspace"));
      setAuthRequired(false);
      setError("");
    } catch (e) {
      const failure = e as Error & { status?: number };
      setAuthRequired(failure.status === 401);
      setError(failure.message);
    }
  };
  async function signOut() {
    try {
      const result = await fetch("/api/auth/session", { method: "DELETE" });
      if (!result.ok) throw new Error("Sign-out failed. Try again.");
      window.location.assign("/");
    } catch (err) {
      setError((err as Error).message);
    }
  }
  useEffect(() => {
    load();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModal(null);
        setEvidence(null);
        setShare("");
        setFormCase(null);
        setAnswering(null);
        setCompleting(null);
        setMobile(false);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
  async function mutate(body: unknown) {
    setBusy(true);
    setError("");
    try {
      const next = await api<
        Pick<Payload, "state" | "version"> & { createdId?: string }
      >("/api/workspace", body);
      setPayload((p) => (p ? { ...p, ...next } : null));
      return next;
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  }
  const cases = payload?.state.cases ?? [],
    active = cases.find((c) => c.id === selected),
    tasks = cases.flatMap((c) => c.tasks.map((t) => ({ ...t, case: c }))),
    pending = tasks.filter((t) => t.status === "todo"),
    conflicts = cases.flatMap((c) =>
      c.conflicts.filter((f) => !f.resolved).map((f) => ({ ...f, case: c })),
    ),
    filtered = cases.filter((c) =>
      `${c.title} ${c.summary} ${c.sources.map((s) => s.text).join(" ")}`
        .toLowerCase()
        .includes(query.toLowerCase()),
    ),
    gnani = payload?.connections.find((c) => c.id === "gnani")?.configured;
  function go(next: View) {
    setView(next);
    setSelected(null);
    setMobile(false);
    setQuery("");
  }
  function openCase(item: Case) {
    setSavedConfirmation(null);
    setSelected(item.id);
    setShare("");
    setResolution("");
    setResolving(null);
    setAmending(false);
    setAmendText("");
    setError("");
  }
  async function create() {
    const result = await mutate({
      op: "create",
      text,
      name: sourceName,
      category,
      language,
      kind: sourceKind,
    });
    if (result) {
      setModal(null);
      setSelected(result.createdId ?? null);
      setText("");
      notify("Your source-backed plan is ready.");
    }
  }
  async function uploadAudio(file: File) {
    setBusy(true);
    try {
      const form = new FormData();
      const upload =
        file.size > 4 * 1024 * 1024
          ? new File([await encodeWav(file)], "Voice import.wav", {
              type: "audio/wav",
            })
          : file;
      form.set("audio", upload);
      form.set("language", language);
      const response = await fetch("/api/voice", {
        method: "POST",
        body: form,
      });
      const result = (await response.json()) as {
        error?: string;
        transcript: string;
      };
      if (!response.ok) {
        throw new Error(result.error);
      }
      setText(result.transcript);
      setSourceKind("voice");
      notify("Transcript ready. Review the words before making a plan.");
    } finally {
      setBusy(false);
    }
  }
  async function upload(file: File) {
    setBusy(true);
    try {
      if (file.size > 8 * 1024 * 1024)
        throw new Error("Please choose a file smaller than 8 MB.");
      setSourceName(file.name);
      if (/\.(wav|mp3|ogg|flac|aac|m4a)$/i.test(file.name)) {
        await uploadAudio(file);
      } else {
        setText(await readDocument(file));
        setSourceKind("document");
      }
      setModal("capture");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (uploadRef.current) uploadRef.current.value = "";
    }
  }
  async function toggleRecord() {
    if (recording) {
      recorderRef.current?.stop();
      return;
    }
    if (!gnani) {
      notify(
        "Voice transcription is unavailable. You can still paste or import text.",
      );
      return;
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error(
          "Microphone unavailable. Import a supported audio file instead.",
        );
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      recorderRef.current = recorder;
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = async () => {
        setRecording(false);
        if (timerRef.current) clearInterval(timerRef.current);
        stream.getTracks().forEach((t) => t.stop());
        try {
          const wav = await encodeWav(
            new Blob(chunks, { type: recorder.mimeType }),
          );
          await uploadAudio(
            new File([wav], "Voice note.wav", { type: "audio/wav" }),
          );
          setSourceName("My voice note");
          setModal("capture");
        } catch (e) {
          setError((e as Error).message);
        }
      };
      recorder.start();
      setRecording(true);
      setSeconds(0);
      let elapsed = 0;
      timerRef.current = setInterval(() => {
        elapsed++;
        setSeconds(elapsed);
        if (elapsed >= 25 && recorder.state === "recording") recorder.stop();
      }, 1000);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function readCase(item: Case) {
    const words = [
      item.title,
      item.summary,
      ...item.facts.map((f) => `${f.label}: ${f.value}`),
      ...item.conflicts
        .filter((c) => !c.resolved)
        .map((c) => `Needs clarification: ${c.title}`),
    ].join(". ");
    try {
      if (gnani) {
        setBusy(true);
        const response = await fetch("/api/voice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: words.slice(0, 2000),
            language: item.language ?? language,
          }),
        });
        if (!response.ok) {
          const data = (await response.json()) as { error: string };
          throw new Error(data.error);
        }
        const url = URL.createObjectURL(await response.blob());
        audioRef.current?.pause();
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => URL.revokeObjectURL(url);
        await audio.play();
        notify("Reading the case aloud.");
      } else {
        if (!("speechSynthesis" in window))
          throw new Error("Device readback is unavailable.");
        speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(words);
        utterance.lang = item.language ?? "en-IN";
        speechSynthesis.speak(utterance);
        notify("Device readback. Voice availability depends on your browser.");
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function shareCase(item: Case) {
    setBusy(true);
    try {
      const result = await api<{ path: string }>("/api/share", {
        caseId: item.id,
      });
      setShare(`${location.origin}${result.path}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function clipboard(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      notify("Copied to clipboard.");
    } catch {
      notify("Clipboard unavailable. Select and copy the text instead.");
    }
  }
  function taskRow(t: (typeof tasks)[number]) {
    return (
      <div
        className={`task-row ${t.status === "done" ? "completed" : ""}`}
        key={t.id}
      >
        <button
          className={`check-button ${t.status === "done" ? "checked" : ""}`}
          aria-label={`${t.status === "done" ? "Reopen" : "Complete"} ${t.title}`}
          disabled={busy}
          onClick={() => {
            if (t.status === "done")
              mutate({
                op: "task",
                caseId: t.case.id,
                taskId: t.id,
                done: false,
              });
            else {
              setCompleting({ caseId: t.case.id, taskId: t.id });
              setReceipt("");
            }
          }}
        >
          {t.status === "done" && <Check size={14} />}
        </button>
        <button className="task-copy" onClick={() => openCase(t.case)}>
          <strong>{t.title}</strong>
          <span>{t.case.title}</span>
          {t.status === "done" && t.receipt && (
            <span className="record-stamp">
              <Check size={12} />
              Reference · {t.receipt}
            </span>
          )}
        </button>
        <span
          className={`task-date ${t.due && t.due < today() ? "overdue" : ""}`}
        >
          <CalendarDays size={13} />
          {dueLabel(t.due, t.dueLabel)}
        </span>
        <button
          className="icon-button muted"
          aria-label={`Open ${t.title}`}
          onClick={() => openCase(t.case)}
        >
          <ChevronRight size={16} />
        </button>
      </div>
    );
  }
  function openDraft(item: Case) {
    setFormCase(item);
    setFormApproved(false);
    setRequestForm({
      name: "",
      contact: "",
      address: "",
      model: "",
      description: item.title,
    });
  }

  return (
    <div className="app-shell vachan-workspace">
      <aside className={`sidebar ${mobile ? "mobile-open" : ""}`}>
        <Brand />
        <div className="workspace-switch">
          <span className="workspace-avatar">P</span>
          <span>
            Personal workspace<small>Your everyday, organized</small>
          </span>
          <ChevronDown size={14} />
        </div>
        <span className="nav-heading">WORKSPACE</span>
        <nav>
          {nav.map((n) => (
            <button
              key={n.id}
              className={view === n.id && !selected ? "active" : ""}
              onClick={() => go(n.id)}
            >
              <n.icon size={18} />
              {n.label}
              {n.id === "inbox" && pending.length > 0 && (
                <span className="nav-count">{pending.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          {nativeAuth && (
            <a href="/insurance" className="utility-nav">
              <Mic size={17} aria-hidden="true" />
              Motor claim intake
            </a>
          )}
          <a href="/" className="utility-nav landing-link">
            <BookOpen size={17} />
            Explore Vachan
          </a>
          <div className="profile">
            <span className="avatar">
              {(payload?.user.name ?? "Y")[0].toUpperCase()}
            </span>
            <span>
              {payload?.user.name?.split(" ")[0] ?? "Your workspace"}
              <small>Personal account</small>
            </span>
            {nativeAuth ? (
              <button
                type="button"
                className="icon-button muted"
                onClick={signOut}
                title="Sign out"
                aria-label="Sign out"
              >
                <ChevronRight size={18} />
              </button>
            ) : (
              <a
                className="icon-button muted"
                href="/signout-with-chatgpt?return_to=/"
                title="Sign out"
              >
                <ChevronRight size={18} />
              </a>
            )}
          </div>
        </div>
      </aside>
      {mobile && (
        <div className="sidebar-scrim" onClick={() => setMobile(false)} />
      )}
      <div className="main-shell">
        <header className="topbar">
          <div>
            <button
              className="icon-button mobile-menu"
              aria-label="Open menu"
              onClick={() => setMobile(!mobile)}
            >
              <Menu size={20} />
            </button>
            <span className="breadcrumb">
              Workspace <ChevronRight size={13} />
              <strong>{active ? active.title : labels[view]}</strong>
            </span>
          </div>
          <div className="topbar-actions">
            <span className="private-label">
              <ShieldCheck size={14} />
              Private
            </span>
            {payload && (
              <button
                className="button secondary workspace-capture"
                onClick={() => setModal("capture")}
              >
                <Plus size={15} />
                Capture
              </button>
            )}
            <button
              className="icon-button"
              aria-label="See upcoming actions"
              onClick={() => go("inbox")}
            >
              <Bell size={18} />
              {pending.length > 0 && <span className="notification-dot" />}
            </button>
            <span className="avatar small">
              {(payload?.user.name ?? "Y")[0].toUpperCase()}
            </span>
          </div>
        </header>
        <main>
          {error && (
            <div className="error-banner" role="alert">
              <CircleHelp size={18} />
              <span>{error}</span>
              <button
                onClick={() => setError("")}
                className="icon-button"
                aria-label="Dismiss error"
              >
                <X size={16} />
              </button>
            </div>
          )}
          {!payload ? (
            <div className="loading-state">
              <Brand />
              <h2>
                {authRequired
                  ? "Open your workspace"
                  : error
                    ? "Workspace unavailable"
                    : "Getting things ready"}
              </h2>
              {authRequired ? (
                <a
                  className="button primary"
                  href={`${nativeAuth ? "/login" : "/signin-with-chatgpt"}?return_to=${encodeURIComponent("/workspace")}`}
                  target="_top"
                >
                  Sign in to continue
                </a>
              ) : error ? (
                <button className="button primary" onClick={load}>
                  Try again
                </button>
              ) : (
                <LoaderCircle className="spin" />
              )}
            </div>
          ) : (
            <>
              {active ? (
                <>
                  <button
                    className="back-link"
                    onClick={() => setSelected(null)}
                  >
                    Workspace / {categoryNames[active.category]}
                  </button>
                  <div className="page-heading case-heading">
                    <div>
                      <div className="eyebrow">
                        {categoryNames[active.category]}{" "}
                        <span>REVISION {active.revision}</span>
                        {active.sample && <Chip>Sample</Chip>}
                      </div>
                      <h1>{active.title}</h1>
                      <p>{active.summary}</p>
                    </div>
                    <div className="heading-actions">
                      <button
                        className="button secondary"
                        disabled={busy}
                        onClick={() => readCase(active)}
                      >
                        <Volume2 size={16} />
                        Read aloud
                      </button>
                      <button
                        className="button secondary"
                        onClick={() =>
                          download(
                            `${active.title.replace(/[^a-z0-9]/gi, "-")}.md`,
                            exportCase(active),
                          )
                        }
                      >
                        <Download size={16} />
                        Export record
                      </button>
                    </div>
                  </div>
                  <div className="case-layout">
                    <section className="case-main">
                      <CaseThread item={active} />
                      <section
                        id="case-conflicts"
                        tabIndex={-1}
                        aria-label="Conflicts"
                      >
                        {!active.conflicts.some((c) => !c.resolved) && (
                          <p className="case-stage-note">
                            {active.conflicts.length
                              ? "All recorded conflicts have a proposed clarification."
                              : "No conflicts were detected in the saved sources."}
                          </p>
                        )}
                        {active.conflicts
                          .filter((c) => !c.resolved)
                          .map((c) => (
                            <div className="conflict-panel" key={c.id}>
                              <div className="section-label">
                                <CircleHelp size={18} />
                                <strong>Let's clear something up</strong>
                              </div>
                              <h3>{c.title}</h3>
                              <p>{c.detail}</p>
                              <div className="quote-pair">
                                {c.quotes.map((q, i) => (
                                  <blockquote key={i}>
                                    <span>STATEMENT {i + 1}</span>“{q}”
                                  </blockquote>
                                ))}
                              </div>
                              {resolving === c.id ? (
                                <div className="clarify-form">
                                  <label htmlFor="clarification">
                                    What should the shared understanding be?
                                  </label>
                                  <textarea
                                    id="clarification"
                                    value={resolution}
                                    onChange={(e) =>
                                      setResolution(e.target.value)
                                    }
                                    placeholder="For example: ₹800 covers labour only. Parts need a separate approved quote."
                                  />
                                  <small>
                                    This records your proposal. The other party
                                    still needs to confirm it.
                                  </small>
                                  <button
                                    className="button primary"
                                    disabled={
                                      busy || resolution.trim().length < 5
                                    }
                                    onClick={async () => {
                                      if (
                                        await mutate({
                                          op: "resolve",
                                          caseId: active.id,
                                          conflictId: c.id,
                                          resolution,
                                        })
                                      ) {
                                        setResolving(null);
                                        setResolution("");
                                        notify(
                                          "Clarification saved as a new revision.",
                                        );
                                      }
                                    }}
                                  >
                                    Save clarification
                                  </button>
                                </div>
                              ) : (
                                <button
                                  className="button warning-button"
                                  onClick={() => setResolving(c.id)}
                                >
                                  Clarify the terms <Plus size={15} />
                                </button>
                              )}
                            </div>
                          ))}
                      </section>
                      <section className="panel" id="case-facts" tabIndex={-1}>
                        <div className="panel-heading">
                          <h2>The important details</h2>
                          <Chip>
                            <Link2 size={12} />
                            Source linked
                          </Chip>
                        </div>
                        <div className="fact-grid">
                          {active.facts.map((f) => {
                            const source = active.sources.find(
                              (s) => s.id === f.sourceId,
                            );
                            return (
                              <div className="fact" key={f.id}>
                                <span>{f.label}</span>
                                <strong>{f.value}</strong>
                                {source ? (
                                  <>
                                    <small className="source-metadata">
                                      {factOrigin(source)}
                                    </small>
                                    <button
                                      className="source-link"
                                      aria-label={`View source for ${f.label}`}
                                      onClick={() =>
                                        setEvidence({
                                          source,
                                          quote: f.quote,
                                          sample: active.sample,
                                        })
                                      }
                                    >
                                      <FileText size={12} />
                                      View source <ChevronRight size={12} />
                                    </button>
                                  </>
                                ) : (
                                  <small className="source-metadata">
                                    Source unavailable
                                  </small>
                                )}
                              </div>
                            );
                          })}
                        </div>
                        {!active.facts.length && (
                          <div className="inline-note">
                            No structured facts were extracted. Read the source
                            and add a clarification before proceeding.
                          </div>
                        )}
                      </section>
                      {active.questions.length > 0 && (
                        <div className="panel">
                          <div className="panel-heading">
                            <h2>Before you move forward</h2>
                            <CircleHelp size={17} />
                          </div>
                          {active.questions.map((q, i) => (
                            <div className="question-row" key={i}>
                              <span>{i + 1}</span>
                              <p>{q}</p>
                              <button
                                className="source-link"
                                onClick={() => {
                                  setAnswering({
                                    caseId: active.id,
                                    question: q,
                                  });
                                  setAnswer("");
                                }}
                              >
                                Add answer
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="panel" id="case-completion" tabIndex={-1}>
                        <div className="panel-heading">
                          <h2>Your next steps</h2>
                          <span className="subtle">
                            {
                              active.tasks.filter((t) => t.status === "done")
                                .length
                            }
                            /{active.tasks.length} complete
                          </span>
                        </div>
                        {tasks
                          .filter((t) => t.case.id === active.id)
                          .map(taskRow)}
                        <div className="panel-footer">
                          <button
                            className="text-button"
                            disabled={!active.tasks.some((t) => t.due)}
                            onClick={() => {
                              download(
                                "vachan-plan.ics",
                                exportCalendar(active),
                                "text/calendar;charset=utf-8",
                              );
                              notify(
                                "Calendar file downloaded. Import it into your calendar to add the events.",
                              );
                            }}
                          >
                            <CalendarDays size={15} />
                            Download calendar file
                          </button>
                          {active.category === "service" && (
                            <button
                              className="button secondary small-button"
                              onClick={() => openDraft(active)}
                            >
                              Prepare request draft
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="panel" id="case-original" tabIndex={-1}>
                        <div className="panel-heading">
                          <h2>Original sources</h2>
                          <span className="subtle">
                            {active.sources.length} saved
                          </span>
                        </div>
                        {active.sources.map((s) => (
                          <button
                            key={s.id}
                            className="source-row"
                            onClick={() =>
                              setEvidence({ source: s, sample: active.sample })
                            }
                          >
                            <span className="file-icon">
                              {s.kind === "voice" ? (
                                <AudioLines size={20} />
                              ) : (
                                <FileText size={20} />
                              )}
                            </span>
                            <span>
                              <strong>{s.name}</strong>
                              <small>
                                {s.kind} · {dateLabel(s.createdAt)}
                              </small>
                            </span>
                            <ChevronRight size={17} />
                          </button>
                        ))}
                      </div>
                    </section>
                    <aside className="case-aside">
                      <div
                        className="panel confirmation-panel"
                        id="case-confirmations"
                        tabIndex={-1}
                      >
                        <span className="large-icon">
                          <Handshake size={24} />
                        </span>
                        <h2>A shared understanding</h2>
                        <p>
                          Each person confirms the same revision. Changes ask
                          for a fresh confirmation.
                        </p>
                        <div className="confirmation-person">
                          <span className="avatar small">Y</span>
                          <span>
                            You
                            <small>
                              {active.ownConfirmed
                                ? `Confirmed revision ${active.revision}`
                                : "Review and confirm"}
                            </small>
                          </span>
                          {active.ownConfirmed ? (
                            <CircleCheck size={20} className="success-text" />
                          ) : (
                            <Clock3 size={19} />
                          )}
                        </div>
                        <div className="confirmation-person">
                          <span className="avatar small neutral-avatar">P</span>
                          <span>
                            {active.counterpart?.name ?? "Other party"}
                            <small>
                              {active.counterpart
                                ? `Confirmed revision ${active.counterpart.revision}`
                                : "Awaiting their confirmation"}
                            </small>
                          </span>
                          {active.counterpart ? (
                            <CircleCheck size={20} className="success-text" />
                          ) : (
                            <Clock3 size={19} />
                          )}
                        </div>
                        <button
                          className="button primary full-width"
                          disabled={
                            busy ||
                            active.ownConfirmed ||
                            active.conflicts.some((c) => !c.resolved)
                          }
                          onClick={async () => {
                            if (
                              await mutate({
                                op: "confirm",
                                caseId: active.id,
                                revision: active.revision,
                              })
                            ) {
                              setSavedConfirmation({
                                caseId: active.id,
                                revision: active.revision,
                              });
                              notify("Your confirmation was saved.");
                            }
                          }}
                        >
                          <CheckCheck size={16} />
                          {active.ownConfirmed
                            ? "You've confirmed"
                            : "Confirm my understanding"}
                        </button>
                        <button
                          className="button secondary full-width"
                          disabled={busy}
                          onClick={() => shareCase(active)}
                        >
                          <Link2 size={16} />
                          Create review link
                        </button>
                        <small className="helper">
                          {nativeAuth
                            ? "The reviewer needs their own Vachan account."
                            : "A review link does not grant access to a private Site."}
                        </small>
                        {active.ownConfirmed && (
                          <span
                            key={active.revision}
                            className="record-stamp"
                            data-new={
                              savedConfirmation?.caseId === active.id &&
                              savedConfirmation.revision === active.revision
                            }
                          >
                            <Check size={14} />
                            {active.sample
                              ? "Sample confirmation"
                              : "Your confirmation"}{" "}
                            · Revision {active.revision}
                          </span>
                        )}
                      </div>
                      <div
                        className="panel compact-panel"
                        id="case-proposals"
                        tabIndex={-1}
                      >
                        <div className="panel-heading">
                          <h2>Clarification proposals</h2>
                          <Layers3 size={17} />
                        </div>
                        <p>
                          Keep the history. Propose a new revision for everyone
                          to review.
                        </p>
                        {active.sources
                          .filter((s) => s.kind === "clarification")
                          .map((s) => (
                            <button
                              key={s.id}
                              className="source-link case-proposal-link"
                              onClick={() =>
                                setEvidence({
                                  source: s,
                                  quote: s.text,
                                  sample: active.sample,
                                })
                              }
                            >
                              <FileText size={13} />
                              {s.name}
                            </button>
                          ))}
                        {amending ? (
                          <>
                            <textarea
                              className="compact-textarea"
                              value={amendText}
                              onChange={(e) => setAmendText(e.target.value)}
                              placeholder="Describe the proposed change…"
                              aria-label="Proposed change"
                            />
                            <button
                              className="button secondary full-width"
                              disabled={busy || amendText.trim().length < 5}
                              onClick={async () => {
                                if (
                                  await mutate({
                                    op: "amend",
                                    caseId: active.id,
                                    text: amendText,
                                  })
                                ) {
                                  setAmending(false);
                                  setAmendText("");
                                  notify(
                                    "Revision created. Previous confirmations were reset.",
                                  );
                                }
                              }}
                            >
                              Save proposed change
                            </button>
                          </>
                        ) : (
                          <button
                            className="text-button"
                            onClick={() => setAmending(true)}
                          >
                            <Plus size={15} />
                            Propose a change
                          </button>
                        )}
                      </div>
                      <div className="analysis-note">
                        <ShieldCheck size={17} />
                        <div>
                          <strong>Traceable by design</strong>
                          <p>{active.engine}</p>
                          {active.usage && (
                            <small>
                              {active.usage.latencyMs} ms
                              {active.usage.tokens
                                ? ` · ${active.usage.tokens} tokens`
                                : ""}
                              {active.usage.receipt
                                ? " · Provider receipt saved"
                                : ""}
                            </small>
                          )}
                          <small>
                            Source matches show where a claim came from. Review
                            its meaning before acting.
                          </small>
                        </div>
                      </div>
                    </aside>
                  </div>
                </>
              ) : view === "overview" ? (
                <>
                  <div className="page-heading">
                    <div>
                      <h1>Your world, in order.</h1>
                      <p>Capture a new source or pick up an existing case.</p>
                    </div>
                  </div>
                  <div className="overview-grid">
                    <section className="capture-card">
                      <div className="capture-title">
                        <span className="spark-icon">
                          <Sparkles size={20} />
                        </span>
                        <h2>What's on your mind?</h2>
                      </div>
                      <textarea
                        aria-label="Describe what you need help with"
                        value={text}
                        onChange={(e) => {
                          setText(e.target.value);
                          setSourceKind("text");
                          setSourceName("My conversation");
                        }}
                        placeholder={
                          "A notice to understand, a promise to keep,\nor something you need to get done…"
                        }
                      />
                      <div className="capture-bottom">
                        <div className="capture-tools">
                          <button
                            className="icon-button"
                            title="Import a document or audio file"
                            aria-label="Import a document or audio file"
                            disabled={busy}
                            onClick={() => uploadRef.current?.click()}
                          >
                            <Paperclip size={19} />
                          </button>
                          <button
                            className={`voice-button ${recording ? "recording" : ""}`}
                            onClick={toggleRecord}
                            disabled={busy}
                          >
                            {recording ? (
                              <Square size={14} />
                            ) : (
                              <Mic size={16} />
                            )}
                            <span>
                              {recording
                                ? `Stop · ${seconds}s`
                                : "Speak instead"}
                            </span>
                          </button>
                        </div>
                        <button
                          className="button primary"
                          onClick={() => setModal("capture")}
                          disabled={busy}
                        >
                          <Sparkles size={15} />
                          Make a plan
                        </button>
                      </div>
                      <div className="capture-footnote">
                        <ShieldCheck size={12} />
                        You review the details before anything moves forward.
                      </div>
                    </section>
                    <section className="how-card">
                      <div className="eyebrow">FROM WORDS TO DONE</div>
                      {[
                        {
                          Icon: AudioLines,
                          title: "Tell it your way",
                          text: "Speak, type, or bring a document.",
                        },
                        {
                          Icon: Handshake,
                          title: "Find the clarity",
                          text: "Understand, clarify, and agree.",
                        },
                        {
                          Icon: CheckCheck,
                          title: "Follow it through",
                          text: "Take action. Keep the proof.",
                        },
                      ].map((s, i) => (
                        <div className="how-step" key={s.title}>
                          <span>
                            <s.Icon size={18} />
                          </span>
                          <div>
                            <strong>{s.title}</strong>
                            <p>{s.text}</p>
                          </div>
                        </div>
                      ))}
                    </section>
                  </div>
                  <div className="stat-strip">
                    {[
                      {
                        Icon: Inbox,
                        n: pending.length,
                        label: "Open tasks",
                        view: "inbox",
                      },
                      {
                        Icon: Handshake,
                        n: cases.filter((c) => !c.ownConfirmed).length,
                        label: "Cases to review",
                        view: "agreements",
                      },
                      {
                        Icon: FileText,
                        n: cases.reduce((n, c) => n + c.sources.length, 0),
                        label: "Sources",
                        view: "sources",
                      },
                    ].map((s) => (
                      <button key={s.view} onClick={() => go(s.view as View)}>
                        <span className="stat-icon">
                          <s.Icon size={19} />
                        </span>
                        <span>
                          <strong>{s.n}</strong>
                          <small>{s.label}</small>
                        </span>
                        <ChevronRight size={15} />
                      </button>
                    ))}
                  </div>
                  <div className="work-grid">
                    <section className="panel">
                      <div className="panel-heading">
                        <div>
                          <h2>Next steps</h2>
                        </div>
                        <button
                          className="text-button"
                          onClick={() => go("inbox")}
                        >
                          View all <ChevronRight size={14} />
                        </button>
                      </div>
                      {pending.length ? (
                        pending.slice(0, 3).map(taskRow)
                      ) : (
                        <div className="quiet-state">
                          <CircleCheck size={27} />
                          <strong>You're all caught up.</strong>
                          <p>
                            Start a new case whenever something needs your
                            attention.
                          </p>
                        </div>
                      )}
                    </section>
                    <section className="attention-card">
                      <div className="panel-heading">
                        <h2>Needs clarification</h2>
                        <span className="attention-count">
                          {conflicts.length}
                        </span>
                      </div>
                      {conflicts[0] ? (
                        <>
                          <span className="mini-label">LET'S CLARIFY</span>
                          <h3>{conflicts[0].title}</h3>
                          <p>
                            Two different understandings in{" "}
                            {conflicts[0].case.title.toLowerCase()}.
                          </p>
                          <button
                            className="text-button"
                            onClick={() => openCase(conflicts[0].case)}
                          >
                            Bring everyone onto the same page{" "}
                            <ChevronRight size={14} />
                          </button>
                        </>
                      ) : (
                        <>
                          <CircleCheck size={25} />
                          <h3>No unresolved disagreements.</h3>
                          <p>
                            Conflicting terms will appear here for your review.
                          </p>
                        </>
                      )}
                    </section>
                  </div>
                  <div className="section-heading">
                    <div>
                      <h2>Saved cases</h2>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => {
                        setModal("capture");
                        setText("");
                      }}
                    >
                      <Plus size={16} />
                      New case
                    </button>
                  </div>
                  {cases.length ? (
                    <CaseIndex cases={cases} openCase={openCase} />
                  ) : (
                    <Empty
                      icon={<FolderOpen size={27} />}
                      title="No saved cases yet."
                      text="Capture a conversation, notice, or document to start a case."
                    />
                  )}
                </>
              ) : view === "inbox" ? (
                <>
                  <PageHeading
                    eyebrow="ONE STEP AT A TIME"
                    title="Your action inbox"
                    text="Small steps that keep the important things moving."
                  />
                  <div className="panel">
                    <div className="panel-heading">
                      <h2>
                        To do{" "}
                        <span className="inline-count">{pending.length}</span>
                      </h2>
                      <Chip>Completion is recorded by you</Chip>
                    </div>
                    {pending.length ? (
                      pending.map(taskRow)
                    ) : (
                      <Empty
                        icon={<CheckCheck size={30} />}
                        title="Nothing pending."
                        text="Your next steps appear here when you add a case."
                      />
                    )}
                  </div>
                  {tasks.some((t) => t.status === "done") && (
                    <div className="panel">
                      <div className="panel-heading">
                        <h2>Completed</h2>
                      </div>
                      {tasks.filter((t) => t.status === "done").map(taskRow)}
                    </div>
                  )}
                </>
              ) : view === "agreements" ? (
                <>
                  <PageHeading
                    eyebrow="CLEAR TERMS. SHARED UNDERSTANDING."
                    title="Keep everyone in agreement."
                    text="Review terms, resolve differences, and preserve every revision."
                  />
                  <SearchBox value={query} onChange={setQuery} />
                  <CaseIndex cases={filtered} openCase={openCase} />
                  {!filtered.length && (
                    <Empty
                      icon={<Handshake size={30} />}
                      title="No matching records."
                      text="Try another search or add a conversation."
                    />
                  )}
                </>
              ) : view === "sources" ? (
                <>
                  <PageHeading
                    eyebrow="THE ORIGINAL WORDS MATTER"
                    title="Everything has a source."
                    text="Your documents, conversations, and clarifications, kept in context."
                  />
                  <SearchBox value={query} onChange={setQuery} />
                  <div className="panel">
                    {filtered.flatMap((c) =>
                      c.sources.map((s) => (
                        <button
                          key={s.id}
                          className="source-row"
                          onClick={() =>
                            setEvidence({ source: s, sample: c.sample })
                          }
                        >
                          <span className="file-icon">
                            {s.kind === "voice" ? (
                              <AudioLines size={21} />
                            ) : (
                              <FileText size={21} />
                            )}
                          </span>
                          <span>
                            <strong>
                              {s.name}
                              {c.sample && (
                                <span className="sample-tag">Sample</span>
                              )}
                            </strong>
                            <small>
                              {c.title} · {dateLabel(s.createdAt)}
                            </small>
                          </span>
                          <Chip>{s.kind}</Chip>
                          <ChevronRight size={17} />
                        </button>
                      )),
                    )}
                    {!filtered.length && (
                      <Empty
                        icon={<FileText size={28} />}
                        title="Your sources will live here."
                        text="Import a document or add a conversation to begin."
                      />
                    )}
                  </div>
                </>
              ) : view === "activity" ? (
                <>
                  <PageHeading
                    eyebrow="A RECORD OF WHAT HAPPENED"
                    title="Nothing lost along the way."
                    text="See which details changed, who confirmed, and what you recorded."
                  />
                  <div className="panel timeline">
                    {payload.state.activity.map((a) => (
                      <div className="timeline-row" key={a.id}>
                        <span className="timeline-dot">
                          <Check size={13} />
                        </span>
                        <div>
                          <strong>{a.title}</strong>
                          {cases.some((c) => c.id === a.caseId && c.sample) && (
                            <small className="source-metadata">
                              Fictional sample
                            </small>
                          )}
                          <p>{a.detail}</p>
                          {a.caseId && (
                            <button
                              className="source-link"
                              onClick={() => setSelected(a.caseId!)}
                            >
                              Open case <ChevronRight size={12} />
                            </button>
                          )}
                        </div>
                        <time>
                          {new Date(a.at).toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                            timeZone: "Asia/Kolkata",
                          })}
                          <small>{dateLabel(a.at)}</small>
                        </time>
                      </div>
                    ))}
                    {!payload.state.activity.length && (
                      <Empty
                        icon={<Activity size={28} />}
                        title="Your story starts here."
                        text="Actions and changes are recorded as you use Vachan."
                      />
                    )}
                  </div>
                </>
              ) : null}
              <footer className="workspace-footer">
                <Brand small />
                <span>Less to keep in your head. More room for life.</span>
                <span>
                  <ShieldCheck size={12} />
                  You stay in control
                </span>
              </footer>
            </>
          )}
        </main>
      </div>
      <input
        ref={uploadRef}
        type="file"
        hidden
        accept=".pdf,.txt,.md,.wav,.mp3,.ogg,.flac,.aac,.m4a"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) upload(file);
        }}
      />
      {modal === "capture" && (
        <Modal
          title="Let's make it clearer."
          subtitle="Bring the original words. We'll help you find the next step."
          close={() => setModal(null)}
          wide
        >
          <div className="capture-modal">
            <div className="segmented">
              {(["agreement", "household", "service"] as Category[]).map(
                (c) => (
                  <button
                    key={c}
                    aria-pressed={category === c}
                    className={category === c ? "selected" : ""}
                    onClick={() => setCategory(c)}
                  >
                    {categoryNames[c]}
                  </button>
                ),
              )}
            </div>
            <label htmlFor="source-name">Source name</label>
            <input
              id="source-name"
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
            />
            <div className="label-row">
              <label htmlFor="source-text">Conversation or document text</label>
              <button
                className="text-button"
                onClick={() => uploadRef.current?.click()}
              >
                <Paperclip size={14} />
                Import
              </button>
            </div>
            <textarea
              id="source-text"
              className="source-input"
              maxLength={18000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste a conversation, notice, instructions, or a document excerpt…"
            />
            <div className="input-meta">
              <span>{text.length.toLocaleString()} / 18,000 characters</span>
              <button className="text-button" onClick={toggleRecord}>
                {recording ? <Square size={14} /> : <Mic size={14} />}{" "}
                {recording ? `Stop recording · ${seconds}s` : "Use voice"}
              </button>
            </div>
            <div className="form-grid">
              <label>
                Explanation & voice language
                <select
                  aria-label="Explanation & voice language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                >
                  {languages.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="privacy-note">
              <ShieldCheck size={16} />
              <p>
                Review extracted terms before acting. AI routes send this text
                to the chosen provider. Source instructions cannot authorize
                actions.
              </p>
            </div>
            <button
              className="button primary full-width"
              disabled={busy || text.trim().length < 15 || !sourceName.trim()}
              onClick={create}
            >
              {busy ? (
                <LoaderCircle size={17} className="spin" />
              ) : (
                <Sparkles size={17} />
              )}{" "}
              {busy ? "Reading the source…" : "Find the clarity & make a plan"}
            </button>
          </div>
        </Modal>
      )}
      {evidence && (
        <Modal
          title={evidence.source.name}
          subtitle="The original words, kept in context."
          close={() => setEvidence(null)}
          wide
          paper
        >
          <EvidencePreview {...evidence} />
          <button
            className="button secondary"
            onClick={() => clipboard(evidence.source.text)}
          >
            <Copy size={15} />
            Copy source text
          </button>
        </Modal>
      )}
      {completing && (
        <Modal
          title="One step further."
          subtitle="Record the outcome. External submissions and payments are not verified by this action."
          close={() => setCompleting(null)}
        >
          {cases.some((c) => c.id === completing.caseId && c.sample) && (
            <p className="source-metadata">
              Fictional sample · Completion record
            </p>
          )}
          <label htmlFor="receipt">
            Receipt, reference, or note (optional)
          </label>
          <textarea
            id="receipt"
            value={receipt}
            maxLength={1000}
            onChange={(e) => setReceipt(e.target.value)}
            placeholder="For example: acknowledgment SR-1042, received by email."
          />
          <button
            className="button primary full-width"
            disabled={busy}
            onClick={async () => {
              if (
                await mutate({ op: "task", ...completing, done: true, receipt })
              ) {
                setCompleting(null);
                notify("Completion recorded. A little less on your list.");
              }
            }}
          >
            <Check size={16} />
            Record completion
          </button>
        </Modal>
      )}
      {share && (
        <Modal
          title="Ready for another pair of eyes."
          subtitle="This link expires in seven days and becomes invalid when the terms change."
          close={() => setShare("")}
        >
          <label htmlFor="share-link">Review link</label>
          <input id="share-link" value={share} readOnly />
          <div className="inline-note">
            <ShieldCheck size={18} />
            <p>
              The recipient needs to sign in with their own account to confirm
              this revision.
            </p>
          </div>
          <button
            className="button primary full-width"
            onClick={() => clipboard(share)}
          >
            <Copy size={16} />
            Copy review link
          </button>
          <a
            className="button secondary full-width"
            href={share}
            target="_blank"
            rel="noreferrer"
          >
            Preview review page <ExternalLink size={15} />
          </a>
        </Modal>
      )}
      {formCase && (
        <Modal
          title="Prepare your service request."
          subtitle="A reviewable draft. Nothing is submitted to an external provider."
          close={() => setFormCase(null)}
          wide
        >
          <div className="form-grid">
            {(
              [
                { key: "name", label: "Customer name" },
                { key: "contact", label: "Contact number or email" },
                { key: "address", label: "Service address" },
                { key: "model", label: "Appliance model" },
              ] as const
            ).map((f) => (
              <label key={f.key}>
                {f.label}
                <input
                  value={requestForm[f.key]}
                  onChange={(e) => {
                    setRequestForm({ ...requestForm, [f.key]: e.target.value });
                    setFormApproved(false);
                  }}
                />
              </label>
            ))}
          </div>
          <label htmlFor="request-description">What needs attention?</label>
          <textarea
            id="request-description"
            value={requestForm.description}
            onChange={(e) => {
              setRequestForm({ ...requestForm, description: e.target.value });
              setFormApproved(false);
            }}
          />
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={formApproved}
              onChange={(e) => setFormApproved(e.target.checked)}
            />
            I reviewed these details and want to export this draft.
          </label>
          <button
            className="button primary full-width"
            disabled={
              !formApproved ||
              !requestForm.name.trim() ||
              !requestForm.contact.trim()
            }
            onClick={() => {
              download(
                "vachan-service-request.txt",
                `SERVICE REQUEST DRAFT — NOT SUBMITTED\n\n${Object.entries(
                  requestForm,
                )
                  .map(([k, v]) => `${k}: ${v || "Not supplied"}`)
                  .join(
                    "\n",
                  )}\n\nRelated case: ${formCase.title}\nPrepared ${new Date().toISOString()}`,
              );
              notify(
                "Draft downloaded. Submit through your provider's official channel.",
              );
            }}
          >
            <Download size={16} />
            Download reviewed draft
          </button>
        </Modal>
      )}
      {answering && (
        <Modal
          title="Fill in the missing detail."
          subtitle={answering.question}
          close={() => setAnswering(null)}
        >
          <label htmlFor="question-answer">Your answer</label>
          <textarea
            id="question-answer"
            maxLength={1500}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
          />
          <p className="helper">
            This is recorded as information supplied by you. Confirmations reset
            when the record changes.
          </p>
          <button
            className="button primary full-width"
            disabled={busy || answer.trim().length < 2}
            onClick={async () => {
              if (await mutate({ op: "answer", ...answering, answer })) {
                setAnswering(null);
                setAnswer("");
                notify("Answer saved with its source and revision.");
              }
            }}
          >
            Save answer
          </button>
        </Modal>
      )}
      {error && (modal || completing || share || formCase || answering) && (
        <div className="floating-error" role="alert">
          <CircleHelp size={17} />
          <span>{error}</span>
          <button
            className="icon-button"
            aria-label="Dismiss error"
            onClick={() => setError("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <CircleCheck size={17} />
          {toast}
        </div>
      )}
      {busy && (
        <div className="processing-indicator" role="status">
          <LoaderCircle className="spin" size={14} />
          Working on it
        </div>
      )}
    </div>
  );
}

function PageHeading({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text: string;
}) {
  return (
    <div className="page-heading compact-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
    </div>
  );
}
function Empty({
  icon,
  title,
  text,
}: {
  icon: ReactNode;
  title: string;
  text: string;
}) {
  return (
    <div className="quiet-state">
      {icon}
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}
function SearchBox({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="search-box">
      <Search size={17} />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search your cases and sources…"
        aria-label="Search cases and sources"
      />
      {value && (
        <button
          className="icon-button"
          onClick={() => onChange("")}
          aria-label="Clear search"
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
}
function Modal({
  title,
  subtitle,
  children,
  close,
  wide = false,
  paper = false,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
  paper?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null,
      overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const items = ref.current?.querySelectorAll<HTMLElement>(
        "button:not([disabled]),input:not([disabled]),textarea,select,a[href]",
      );
      if (!items?.length) return;
      const first = items[0],
        last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", trap);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", trap);
      previous?.focus();
    };
  }, []);
  return (
    <div
      className="modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        className={`modal ${wide ? "wide" : ""} ${paper ? "case-evidence-modal" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        tabIndex={-1}
        ref={ref}
      >
        <button
          className="modal-close icon-button"
          aria-label="Close dialog"
          onClick={close}
        >
          <X size={20} />
        </button>
        <span className="modal-brand">
          <AudioLines size={23} />
        </span>
        <h2 id="modal-title">{title}</h2>
        <p className="modal-subtitle">{subtitle}</p>
        {children}
      </div>
    </div>
  );
}
