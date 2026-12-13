"use client";

import { useRef, useState, type PointerEvent } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  AudioLines,
  Mic,
  Plus,
  ScanLine,
} from "lucide-react";
import RepairDemo from "./repair-demo";
const waveform = [
  5, 12, 17, 8, 24, 31, 19, 37, 12, 27, 33, 17, 8, 23, 32, 29, 12, 24, 13, 7,
  18, 11, 5,
];

function VoicePrint() {
  return (
    <span className="ed-wave" aria-hidden="true">
      {waveform.map((height, index) => (
        <i key={index} style={{ height }} />
      ))}
    </span>
  );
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

  return (
    <figure className="ed-hero-figure">
      <div
        className="ed-hero-scene"
        ref={surface}
        onPointerMove={followPointer}
        onPointerLeave={resetPointer}
        data-revealed={revealed}
      >
        <div className="ed-scene-layer ed-raw" aria-hidden={revealed}>
          <div className="ed-voice-slip">
            <AudioLines size={18} /> <span>VOICE NOTE</span>
            <VoicePrint />
            <strong>“Parts are extra.”</strong>
          </div>
          <div className="ed-quote-slip">
            <span>Customer’s reply</span>
            <strong>
              “I thought ₹800 <em>included parts.</em>”
            </strong>
          </div>
        </div>
        <div
          className="ed-scene-layer ed-processed"
          id="organized-example"
          aria-hidden={!revealed}
        >
          <div className="ed-document">
            <span className="ed-mono ed-red">
              <ScanLine size={15} /> Extracted from the conversation
            </span>
            <h2>Repair agreement</h2>
            <dl>
              <div>
                <dt>Labour quote</dt>
                <dd>
                  ₹800 <small>Technician’s quote</small>
                </dd>
              </div>
              <div>
                <dt>Parts</dt>
                <dd>
                  Charged separately <small>“Parts are extra.”</small>
                </dd>
              </div>
              <div>
                <dt>Next action</dt>
                <dd>
                  Clarify before approval <small>Customer’s reply</small>
                </dd>
              </div>
            </dl>
            <div className="ed-document-status">Needs clarification</div>
          </div>
        </div>
        <span className="ed-reveal-cursor" aria-hidden="true">
          <Plus size={15} />
        </span>
      </div>
      <figcaption>
        <span>
          <span className="ed-caption-dot" />{" "}
          <span className="ed-pointer-hint">
            Move across the notes to preview
          </span>
          <span className="ed-touch-hint">
            Switch between source and result
          </span>
        </span>
        <button
          type="button"
          aria-pressed={revealed}
          aria-controls="organized-example"
          onClick={() => {
            resetPointer();
            setRevealed(!revealed);
          }}
        >
          <ScanLine size={16} />
          {revealed ? "Show original" : "Reveal agreement"}
        </button>
      </figcaption>
    </figure>
  );
}

export default function Editorial({
  workspacePath = "/workspace",
}: {
  workspacePath?: string;
}) {
  return (
    <div className="ed-site ed-cinematic" id="top">
      <div className="ed-panorama" aria-hidden="true">
        <img
          className="ed-panorama-image"
          src="/editorial/red-thread-panorama.webp"
          width="2172"
          height="724"
          fetchPriority="high"
          decoding="async"
          alt=""
        />
      </div>
      <a className="ed-skip" href="#main">
        Skip to main content
      </a>
      <header className="ed-header">
        <a href="#top" className="ed-wordmark" aria-label="Vachan home">
          <AudioLines size={25} strokeWidth={2.1} /> vachan<span>.</span>
        </a>
        <nav aria-label="Explore Vachan">
          <a href="#repair-demo">How it works</a>
          <a href={workspacePath} className="ed-header-cta">
            Workspace <ArrowUpRight size={17} />
          </a>
        </nav>
      </header>
      <main id="main">
        <section className="ed-hero" aria-labelledby="hero-title">
          <div className="ed-hero-copy">
            <span className="ed-kicker">
              <Mic size={16} /> Voice, documents & decisions
            </span>
            <h1 id="hero-title">
              Words become <em>actions.</em>
            </h1>
            <p>
              Turn a voice note, notice, or agreement into clear terms you can
              check and next steps you can follow.
            </p>
            <div className="ed-hero-links">
              <a className="ed-button" href="#repair-demo">
                See how it works <ArrowDown size={18} />
              </a>
              <a className="ed-link" href={workspacePath}>
                Open workspace <ArrowUpRight size={17} />
              </a>
            </div>
          </div>
          <HeroReveal />
        </section>
        <RepairDemo workspacePath={workspacePath} />
        <section className="ed-section ed-final">
          <h2>
            Bring something <em>you need to do.</em>
          </h2>
          <a className="ed-button" href={workspacePath}>
            Enter Vachan <ArrowUpRight size={18} />
          </a>
        </section>
      </main>
      <footer className="ed-footer">
        <a href="#top" className="ed-wordmark" aria-label="Vachan home">
          <AudioLines size={21} /> vachan<span>.</span>
        </a>
        <a href={workspacePath}>
          Open workspace <ArrowUpRight size={15} />
        </a>
      </footer>
    </div>
  );
}
