"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  FileCheck2,
  RotateCcw,
  ScanLine,
} from "lucide-react";

const evidence = [
  {
    id: "amount",
    term: "Labour quote",
    value: "₹800",
    lead: "Washing machine service is ",
    quote: "₹800",
    tail: ".",
  },
  {
    id: "parts",
    term: "Parts",
    value: "Charged separately",
    lead: "",
    quote: "Parts are extra.",
    tail: "",
  },
  {
    id: "approval",
    term: "Approval required",
    value: "Before replacing parts",
    lead: "",
    quote: "Ask for approval before replacing anything.",
    tail: "",
  },
] as const;

const stages = [
  { id: "capture", name: "Capture" },
  { id: "extract", name: "Extract" },
  { id: "detect", name: "Detect" },
  { id: "clarify", name: "Clarify" },
  { id: "confirm", name: "Confirm" },
  { id: "preserve", name: "Preserve" },
] as const;
type Phase = (typeof stages)[number]["id"] | "done";
type EvidenceId = (typeof evidence)[number]["id"];

export default function RepairDemo({
  workspacePath,
}: {
  workspacePath: string;
}) {
  const [phase, setPhase] = useState<Phase>("capture");
  const [asked, setAsked] = useState(false);
  const [source, setSource] = useState<EvidenceId | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const replyButton = useRef<HTMLButtonElement>(null);
  const original = useRef<HTMLDivElement>(null);
  const previousPhase = useRef<Phase>("capture");
  const step =
    phase === "done"
      ? stages.length - 1
      : stages.findIndex((stage) => stage.id === phase);

  useEffect(() => {
    if (previousPhase.current !== phase) {
      heading.current?.focus();
      previousPhase.current = phase;
    }
  }, [phase]);

  useEffect(() => {
    if (asked) replyButton.current?.focus();
  }, [asked]);

  function showSource(id: EvidenceId) {
    setSource(id);
    const line = original.current?.querySelector<HTMLLIElement>(
      `[data-source="${id}"]`,
    );
    line?.focus({ preventScroll: true });
    line?.scrollIntoView({ block: "nearest" });
  }

  function reset() {
    setAsked(false);
    setSource(null);
    setPhase("capture");
  }

  return (
    <section
      className="ed-section ed-demo"
      id="repair-demo"
      aria-labelledby="repair-demo-title"
    >
      <div className="ed-section-head">
        <h2 id="repair-demo-title">
          From quote <em>to receipt.</em>
        </h2>
        <p>
          Follow a ₹800 repair example and see how each decision stays connected
          to the original conversation.
        </p>
      </div>

      <div className="ed-demo-record">
        <header className="ed-demo-header">
          <ol aria-label="Demo progress">
            {stages.map((stage, index) => (
              <li
                key={stage.id}
                aria-current={
                  phase !== "done" && index === step ? "step" : undefined
                }
                data-complete={index < step || phase === "done"}
              >
                <span aria-hidden="true">
                  {index < step || phase === "done" ? (
                    <Check size={13} />
                  ) : (
                    index + 1
                  )}
                </span>
                {stage.name}
              </li>
            ))}
          </ol>
          {phase !== "capture" && (
            <button type="button" className="ed-link" onClick={reset}>
              <RotateCcw size={14} aria-hidden="true" /> Reset demo
            </button>
          )}
        </header>

        <div className="ed-demo-body">
          {phase === "capture" && (
            <>
              <h3 tabIndex={-1} ref={heading}>
                Start with the technician’s quote
              </h3>
              <blockquote className="ed-demo-original">
                “Washing machine service is ₹800. Parts are extra. Ask for
                approval before replacing anything.”
              </blockquote>
              <p className="ed-demo-intro">
                Listen to the example conversation in Hindi and English.
              </p>
              <audio
                src="/editorial/voice-repair.wav"
                controls
                preload="none"
                aria-label="Hindi-English repair example"
              />
              <div className="ed-demo-actions">
                <button
                  type="button"
                  className="ed-button"
                  onClick={() => setPhase("extract")}
                >
                  Extract the terms <ArrowRight size={18} aria-hidden="true" />
                </button>
              </div>
            </>
          )}

          {(phase === "detect" || phase === "clarify") && (
            <>
              <h3 tabIndex={-1} ref={heading}>
                {phase === "detect"
                  ? "Are parts included?"
                  : "Clarify what ₹800 covers"}
              </h3>
              {phase === "detect" && (
                <div
                  className="ed-comparison ed-demo-conflict"
                  key="comparison"
                >
                  <blockquote>
                    <span className="ed-mono">Customer</span>
                    <p>
                      “I understood ₹800 <mark>including parts.</mark>”
                    </p>
                  </blockquote>
                  <blockquote>
                    <span className="ed-mono">Technician</span>
                    <p>
                      “Service is ₹800. <mark>Parts are extra.</mark>”
                    </p>
                  </blockquote>
                </div>
              )}
              {phase === "clarify" && (
                <p className="ed-demo-intro">
                  The customer and technician disagree about what’s included.
                  Choose how to check the price before approving the work.
                </p>
              )}
              {asked && (
                <div className="ed-demo-reply" role="status">
                  <span className="ed-mono">Question drafted</span>
                  <p>
                    Which parts might need replacing, and how much will each
                    cost?
                  </p>
                </div>
              )}
              <div className="ed-demo-actions">
                {phase === "detect" ? (
                  <button
                    type="button"
                    className="ed-button"
                    onClick={() => setPhase("clarify")}
                  >
                    Clarify the disagreement{" "}
                    <ArrowRight size={18} aria-hidden="true" />
                  </button>
                ) : asked ? (
                  <button
                    ref={replyButton}
                    type="button"
                    className="ed-button"
                    onClick={() => setPhase("confirm")}
                  >
                    Read the reply <ArrowRight size={18} aria-hidden="true" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="ed-button"
                      onClick={() => setPhase("confirm")}
                    >
                      Propose labour only{" "}
                      <ArrowRight size={18} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="ed-button ed-demo-secondary"
                      onClick={() => setAsked(true)}
                    >
                      Ask for an itemized quote
                    </button>
                  </>
                )}
              </div>
            </>
          )}

          {phase === "extract" && (
            <>
              <h3 tabIndex={-1} ref={heading}>
                Check where each term came from
              </h3>
              <div className="ed-demo-evidence">
                <div>
                  <p className="ed-mono">Select a term to find its source</p>
                  <dl>
                    {evidence.map((item) => (
                      <div key={item.id}>
                        <dt>{item.term}</dt>
                        <dd>
                          <button
                            type="button"
                            aria-pressed={source === item.id}
                            aria-controls={`repair-source-${item.id}`}
                            onClick={() => showSource(item.id)}
                          >
                            {item.value}
                            <ScanLine size={17} aria-hidden="true" />
                          </button>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div ref={original} className="ed-demo-transcript">
                  <span className="ed-mono">Original technician’s quote</span>
                  <ul>
                    {evidence.map(({ id, lead, quote, tail }) => (
                      <li
                        key={id}
                        data-source={id}
                        tabIndex={-1}
                        id={`repair-source-${id}`}
                      >
                        “{lead}
                        {source === id ? <mark>{quote}</mark> : quote}
                        {tail}”
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="ed-demo-actions">
                <button
                  type="button"
                  className="ed-button"
                  onClick={() => setPhase("detect")}
                >
                  Compare what each person heard{" "}
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
              </div>
            </>
          )}

          {phase === "confirm" && (
            <>
              <h3 tabIndex={-1} ref={heading}>
                Review the proposed revision
              </h3>
              <p className="ed-demo-intro">
                <strong>Technician’s reply.</strong> ₹800 covers labour. I’ll
                quote any parts separately and wait for your approval before
                fitting them.
              </p>
              <dl className="ed-demo-confirmations">
                <div>
                  <dt>Customer · Revision 2</dt>
                  <dd>Ready for your review</dd>
                </div>
                <div>
                  <dt>Technician · Revision 2</dt>
                  <dd>Confirmation pending</dd>
                </div>
              </dl>
              <div className="ed-demo-actions">
                <button
                  type="button"
                  className="ed-button"
                  onClick={() => setPhase("preserve")}
                >
                  Confirm as the customer in this example{" "}
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
              </div>
            </>
          )}

          {(phase === "preserve" || phase === "done") && (
            <>
              <h3 tabIndex={-1} ref={heading}>
                {phase === "done"
                  ? "Receipt recorded"
                  : "Record the completion reference"}
              </h3>
              <p className="ed-demo-intro">
                {phase === "done"
                  ? "This example now connects the original quote, the revised terms, and the receipt."
                  : "You confirmed revision 2 as the customer in this example. The technician’s confirmation is still pending. The technician has provided a repair receipt for this example."}
              </p>
              <div className="ed-demo-receipt">
                <FileCheck2 size={23} aria-hidden="true" />
                <div>
                  <strong>Washing machine repair</strong>
                  <span>₹800 for labour · Parts subject to approval</span>
                </div>
                <span className="ed-mono">
                  {phase === "done" ? "SR–1042 · Filed" : "SR–1042"}
                </span>
              </div>
              {phase === "done" && (
                <blockquote className="ed-demo-original">
                  “Washing machine service is ₹800. Parts are extra. Ask for
                  approval before replacing anything.”
                </blockquote>
              )}
              <div className="ed-demo-actions">
                {phase === "preserve" ? (
                  <button
                    type="button"
                    className="ed-button"
                    onClick={() => setPhase("done")}
                  >
                    Record receipt reference{" "}
                    <Check size={18} aria-hidden="true" />
                  </button>
                ) : (
                  <a className="ed-link" href={workspacePath}>
                    Open your workspace{" "}
                    <ArrowUpRight size={17} aria-hidden="true" />
                  </a>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
