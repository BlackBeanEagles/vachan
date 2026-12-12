"use client";

import { useRef, useState, type PointerEvent } from "react";
import { ArrowDown, ArrowUpRight, AudioLines, CalendarDays, Check, FileText, ListChecks, Mic, Plus, ScanLine } from "lucide-react";

const artifacts = [
  { id: "voice", kind: "Voice note", title: "The ₹800 repair", graphic: "00:19", note: "Listen for a condition", excerpt: "Service is ₹800. Parts are extra. Ask for approval before replacing anything.", outcome: "Separate the labour quote from replacement parts and flag the approval requirement.", example: "repair" },
  { id: "notice", kind: "School notice", title: "The excursion form", graphic: "15 / 12", note: "Find the deadline", excerpt: "Submit the excursion consent form by 15 December 2026. Attach a copy of the student's ID.", outcome: "Put the due date and document requirements into a task plan.", example: "school" },
  { id: "message", kind: "Conversation", title: "Two versions of the same quote", graphic: "“Parts included?”", note: "Compare the wording", excerpt: "I understood ₹800 including parts.", outcome: "Bring the two interpretations together so a person can clarify the terms.", example: "repair" },
  { id: "form", kind: "Service request", title: "What does the form need?", graphic: "Name\nModel number\nPurchase date", note: "Prepare the draft", excerpt: "Required details: customer name, contact number, address, model number, purchase date, and invoice.", outcome: "Collect missing information and export a draft to review.", example: "service" },
  { id: "receipt", kind: "Receipt reference", title: "Keep the proof", graphic: "SR–1042", note: "Follow the record", excerpt: "Keep the service request acknowledgment.", outcome: "Attach the reference provided by the user to the relevant task.", example: "service" },
  { id: "warranty", kind: "Proof of purchase", title: "Find the paperwork", graphic: "Invoice copy", note: "See the requirement", excerpt: "Required details: customer name, contact number, address, model number, purchase date, and invoice.", outcome: "Keep the source requirement next to the task to gather the invoice.", example: "service" },
];

const stages = [
  { name: "Capture", title: "Start with what was said.", detail: "Paste the conversation, upload a text document, or record a voice note. The original wording stays with the case.", before: "Service is ", evidence: "₹800", after: ". Parts are extra.", source: "Technician’s quote", field: "Amount mentioned", value: "₹800" },
  { name: "Clarify", title: "Read both versions.", detail: "Vachan separates the price from the parts condition and puts the conflicting wording side by side.", before: "I understood ₹800 ", evidence: "including parts", after: ".", source: "Customer’s reply", field: "Open question", value: "What does ₹800 cover?" },
  { name: "Act", title: "Give the decision an owner.", detail: "Record the clarification, ask each party to review the current revision, and keep the next action in the case.", before: "", evidence: "Ask for approval", after: " before replacing anything.", source: "Technician’s quote", field: "Approval needed", value: "Customer reviews parts cost" },
  { name: "Keep proof", title: "Keep a record of what happened.", detail: "Record the completion reference alongside the original quote and later changes.", before: "Please share the ", evidence: "service receipt", after: " after the repair.", source: "Customer’s reply", field: "Proof to keep", value: "Service receipt reference" },
];

const waveform = [5, 12, 17, 8, 24, 31, 19, 37, 12, 27, 33, 17, 8, 23, 32, 29, 12, 24, 13, 7, 18, 11, 5];

function VoicePrint() {
  return <span className="ed-wave" aria-hidden="true">{waveform.map((height, index) => <i key={index} style={{ height }} />)}</span>;
}

function HeroReveal() {
  const [revealed, setRevealed] = useState(false);
  const surface = useRef<HTMLDivElement>(null);

  function followPointer(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch" || revealed) return;
    const element = event.currentTarget;
    element.style.setProperty("--reveal-x", `${event.nativeEvent.offsetX}px`);
    element.style.setProperty("--reveal-y", `${event.nativeEvent.offsetY}px`);
    element.dataset.hovering = "true";
  }

  function resetPointer() {
    if (surface.current) surface.current.dataset.hovering = "false";
  }

  return <figure className="ed-hero-figure">
    <div className="ed-hero-scene" ref={surface} onPointerMove={followPointer} onPointerLeave={resetPointer} data-revealed={revealed}>
      <div className="ed-scene-layer ed-raw" aria-hidden={revealed}>
        <picture className="ed-bench">
          <source media="(max-width: 700px)" srcSet="/editorial/repair-bench-small.webp" />
          <img src="/editorial/repair-bench.webp" alt="" width="1380" height="920" fetchPriority="high" />
        </picture>
        <span className="ed-sample-label">Fictional repair conversation</span>
        <div className="ed-voice-slip">
          <AudioLines size={18} /> <span>VOICE NOTE</span><VoicePrint />
          <strong>“Parts are extra.”</strong>
        </div>
        <div className="ed-quote-slip">
          <span>Customer’s reply</span>
          <strong>“I thought ₹800 <em>included parts.</em>”</strong>
        </div>
      </div>
      <div className="ed-scene-layer ed-processed" id="organized-example" aria-hidden={!revealed}>
        <div className="ed-document">
          <span className="ed-mono ed-red"><ScanLine size={15} /> Extracted from the conversation</span>
          <h2>Repair agreement</h2>
          <dl>
            <div><dt>Labour quote</dt><dd>₹800 <small>Technician’s quote</small></dd></div>
            <div><dt>Parts</dt><dd>Charged separately <small>“Parts are extra.”</small></dd></div>
            <div><dt>Next action</dt><dd>Clarify before approval <small>Customer’s reply</small></dd></div>
          </dl>
          <div className="ed-document-status">Needs clarification</div>
        </div>
      </div>
      <span className="ed-reveal-cursor" aria-hidden="true"><Plus size={15} /></span>
    </div>
    <figcaption>
      <span><span className="ed-caption-dot" /> <span className="ed-pointer-hint">Move across the image to preview</span><span className="ed-touch-hint">Switch between source and result</span></span>
      <button type="button" aria-pressed={revealed} aria-controls="organized-example" onClick={() => { resetPointer(); setRevealed(!revealed); }}><ScanLine size={16} />{revealed ? "Show original" : "Reveal agreement"}</button>
    </figcaption>
  </figure>;
}

function Discovery({ workspacePath }: { workspacePath: string }) {
  const [active, setActive] = useState(artifacts[0]);
  const preview = useRef<HTMLDivElement>(null);
  const selectArtifact = (artifact: typeof active) => {
    setActive(artifact);
    if (window.matchMedia("(max-width: 880px)").matches) {
      preview.current?.focus({ preventScroll: true });
      preview.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
    }
  };

  return <section id="explore" className="ed-section ed-discovery" aria-labelledby="discovery-title">
    <div className="ed-section-head">
      <span className="ed-kicker">The source collection</span>
      <h2 id="discovery-title">Life has <em>loose ends.</em></h2>
      <p>Pick an everyday fragment and see what Vachan can turn it into.</p>
    </div>
    <div className="ed-discovery-layout">
      <div className="ed-artifacts" aria-label="Fictional sample sources">
        {artifacts.map(artifact => <button key={artifact.id} type="button" className={`ed-artifact ed-artifact-${artifact.id}`} aria-pressed={active.id === artifact.id} aria-controls="artifact-preview" onClick={() => selectArtifact(artifact)}>
          <span className="ed-artifact-type"><span>{artifact.kind}</span><ArrowUpRight size={17} /></span>
          {artifact.id === "voice" ? <span className="ed-voice-graphic"><VoicePrint /><span>{artifact.graphic}</span></span> : <span className="ed-artifact-graphic">{artifact.graphic}</span>}
          <span className="ed-artifact-title">{artifact.title}</span>
          <span className="ed-artifact-note">{artifact.note}</span>
        </button>)}
      </div>
      <div id="artifact-preview" className="ed-artifact-preview" ref={preview} tabIndex={-1} aria-live="polite">
        <span className="ed-kicker"><FileText size={16} /> {active.kind} · Fictional sample</span>
        <h3>{active.title}</h3>
        <blockquote>“{active.excerpt}”</blockquote>
        <span className="ed-mono ed-red">What Vachan can do</span>
        <p>{active.outcome}</p>
        <a className="ed-link" href={`${workspacePath}?example=${active.example}`}>Open sample in workspace <ArrowUpRight size={16} /></a>
      </div>
    </div>
  </section>;
}

function CaseStory({ workspacePath }: { workspacePath: string }) {
  const [stageIndex, setStageIndex] = useState(0);
  const [resolution, setResolution] = useState<null | "labour" | "confirm">(null);
  const stage = stages[stageIndex];

  return <>
    <section className="ed-story" id="how-it-works" aria-labelledby="story-title">
      <div className="ed-section">
        <div className="ed-section-head">
          <span className="ed-kicker">How it works</span>
          <h2 id="story-title">Follow the <em>red thread.</em></h2>
          <p>Trace a single repair quote from its first mention to the record you keep.</p>
        </div>
        <div className="ed-thread" aria-label="Repair example stages">
          {stages.map((step, index) => <button key={step.name} type="button" aria-pressed={index === stageIndex} aria-controls="thread-panel" data-passed={index < stageIndex} onClick={() => setStageIndex(index)}>{step.name}</button>)}
        </div>
        <div className="ed-thread-panel" id="thread-panel" aria-live="polite">
          <div className="ed-thread-copy" key={`copy-${stage.name}`}>
            <h3>{stage.title}</h3>
            <p>{stage.detail}</p>
          </div>
          <figure className="ed-thread-source" key={stage.name}>
            <blockquote>“{stage.before}<mark>{stage.evidence}</mark>{stage.after}”</blockquote>
            <figcaption>{stage.source} · Fictional sample</figcaption>
            <dl className="ed-thread-field"><div><dt>{stage.field}</dt><dd>{stage.value}</dd></div></dl>
          </figure>
        </div>
      </div>
    </section>
    <section className="ed-section ed-clarify" aria-labelledby="clarify-title">
      <div className="ed-section-head">
        <span className="ed-kicker">Try the clarification</span>
        <h2 id="clarify-title">Same quote. <em>Different meaning.</em></h2>
        <p>The disagreement is about what ₹800 covers. Choose the next step in this fictional repair.</p>
      </div>
      <div className="ed-comparison">
        <blockquote><span className="ed-mono">Customer</span><p>“I understood ₹800 <mark>including parts.</mark>”</p></blockquote>
        <blockquote><span className="ed-mono">Technician</span><p>“Service is ₹800. <mark>Parts are extra.</mark>”</p></blockquote>
      </div>
      <div className="ed-responses" aria-label="Sample clarification responses">
        <button type="button" aria-pressed={resolution === "labour"} onClick={() => setResolution("labour")}>Propose labour only</button>
        <button type="button" aria-pressed={resolution === "confirm"} onClick={() => setResolution("confirm")}>Ask for an itemized quote</button>
      </div>
      {resolution && <div key={resolution} className="ed-clarification-result" role="status">
        <span className="ed-mono">{resolution === "labour" ? "Draft revision · Awaiting confirmation" : "Open question · Awaiting a reply"}</span>
        <strong>{resolution === "labour" ? "₹800 covers labour. Confirm the parts price before proceeding." : "Which parts may need replacement, and what will each cost?"}</strong>
        <a className="ed-link" href={`${workspacePath}?example=repair`}>Try the full repair workflow <ArrowUpRight size={16} /></a>
      </div>}
    </section>
  </>;
}

function Completion() {
  const [filed, setFiled] = useState(false);
  return <section className="ed-proof" id="proof" aria-labelledby="proof-title">
    <div className="ed-section ed-proof-inner">
      <div className="ed-section-head">
        <span className="ed-kicker">Completion record</span>
        <h2 id="proof-title">Done means <em>documented.</em></h2>
        <p>Keep the source, the decision, and the completion reference attached to the same case.</p>
        <button className="ed-button ed-button-inverse" type="button" aria-pressed={filed} onClick={() => setFiled(!filed)}>{filed ? "Reset sample receipt" : "File sample receipt"} {filed ? <Check size={17} /> : <Plus size={17} />}</button>
      </div>
      <div className="ed-proof-sheet" aria-live="polite">
        <span className="ed-mono">Fictional example</span>
        <h3>Washing machine repair</h3>
        <dl><div><dt>Source</dt><dd>Technician’s quote</dd></div><div><dt>Term</dt><dd>₹800 for labour</dd></div><div><dt>Completion ref.</dt><dd>{filed ? "SR–1042" : "Awaiting reference"}</dd></div></dl>
        {filed && <span className="ed-stamp"><Check size={22} /> Sample filed</span>}
      </div>
    </div>
  </section>;
}

export default function Editorial({ workspacePath = "/workspace" }: { workspacePath?: string }) {
  return <div className="ed-site" id="top">
    <a className="ed-skip" href="#main">Skip to main content</a>
    <header className="ed-header">
      <a href="#top" className="ed-wordmark" aria-label="Vachan home"><AudioLines size={25} strokeWidth={2.1} /> vachan<span>.</span></a>
      <nav aria-label="Explore Vachan"><a href="#explore">Explore</a><a href="#how-it-works">How it works</a><a href={workspacePath} className="ed-header-cta">Workspace <ArrowUpRight size={17} /></a></nav>
    </header>
    <main id="main">
      <section className="ed-hero" aria-labelledby="hero-title">
        <div className="ed-hero-copy">
          <span className="ed-kicker"><Mic size={16} /> Voice, documents & decisions</span>
          <h1 id="hero-title">Words become <em>actions.</em></h1>
          <p>Turn conversations and documents into clear agreements, next steps, and proof of what happened.</p>
          <div className="ed-hero-links"><a className="ed-button" href={workspacePath}>Enter Vachan <ArrowUpRight size={18} /></a><a className="ed-link" href="#how-it-works">See how it works <ArrowDown size={17} /></a></div>
        </div>
        <HeroReveal />
      </section>
      <div className="ed-index" aria-label="Use cases">
        <a href={`${workspacePath}?example=repair`}><AudioLines size={17} /> Agreements <ArrowUpRight size={15} /></a>
        <a href={`${workspacePath}?example=school`}><CalendarDays size={17} /> Life admin <ArrowUpRight size={15} /></a>
        <a href={`${workspacePath}?example=service`}><ListChecks size={17} /> Digital services <ArrowUpRight size={15} /></a>
      </div>
      <Discovery workspacePath={workspacePath} />
      <CaseStory workspacePath={workspacePath} />
      <Completion />
      <section className="ed-section ed-final">
        <h2>Bring something <em>you need to do.</em></h2>
        <a className="ed-button" href={workspacePath}>Enter Vachan <ArrowUpRight size={18} /></a>
      </section>
    </main>
    <footer className="ed-footer"><a href="#top" className="ed-wordmark" aria-label="Vachan home"><AudioLines size={21} /> vachan<span>.</span></a><a href={workspacePath}>Open workspace <ArrowUpRight size={15} /></a></footer>
  </div>;
}
