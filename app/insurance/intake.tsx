"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Mic, RotateCcw, Square, Volume2 } from "lucide-react";
import { claimLanguages, emptyClaim, fieldLabels, type Claim } from "../../lib/insurance";

type ClaimPhase = "collect" | "review" | "complete" | "paused";
type VoicePhase = "idle" | "connecting" | "recording" | "processing";
type Reply = { claim: Claim; phase: ClaimPhase; reply: string };

const initialPrompt = "First, is anyone hurt? Then tell me what happened.";
const initialHindi = "पहले बताइए, क्या किसी को चोट लगी है? फिर बताइए क्या हुआ।";

export default function InsuranceIntake() {
  const [language, setLanguage] = useState("hi-IN");
  const [claim, setClaim] = useState<Claim>(emptyClaim);
  const [phase, setPhase] = useState<ClaimPhase>("collect");
  const [voice, setVoice] = useState<VoicePhase>("idle");
  const [prompt, setPrompt] = useState(initialHindi);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState("");
  const socket = useRef<WebSocket | null>(null);
  const mic = useRef<MediaStream | null>(null);
  const context = useRef<AudioContext | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const audioUrl = useRef<string | null>(null);
  const playbackRequest = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function releaseMic() {
    mic.current?.getTracks().forEach(track => track.stop());
    mic.current = null;
    if (context.current) void context.current.close().catch(() => {});
    context.current = null;
    if (timer.current) clearTimeout(timer.current);
  }

  function clearAudio() {
    playbackRequest.current?.abort();
    audio.current?.pause();
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
    audioUrl.current = null;
  }

  useEffect(() => () => {
    socket.current?.close();
    releaseMic();
    clearAudio();
  }, []);

  async function play(text: string) {
    clearAudio();
    const request = new AbortController();
    playbackRequest.current = request;
    try {
      const response = await fetch("/api/voice", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, language }), signal: request.signal,
      });
      if (!response.ok) throw Error("Readback is unavailable. Try Listen again.");
      const blob = await response.blob();
      if (request.signal.aborted || !audio.current) return;
      audioUrl.current = URL.createObjectURL(blob);
      audio.current.src = audioUrl.current;
      await audio.current.play();
    } catch (error) {
      if (!request.signal.aborted) setError((error as Error).name === "NotAllowedError" ? "Tap Listen to play the readback." : (error as Error).message);
    }
  }

  async function processTurn(text: string) {
    setVoice("processing");
    try {
      if (!text.trim()) throw Error("No speech was captured. Try speaking again.");
      setTranscript(text);
      const response = await fetch("/api/insurance/turn", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ previous: claim, transcript: text, language, reviewing: phase === "review" }),
      });
      const result: Reply & { error?: string } = await response.json();
      if (!response.ok) throw Error(result.error || "That turn could not be saved.");
      setClaim(result.claim);
      setPhase(result.phase);
      setPrompt(result.reply);
      void play(result.reply);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setVoice("idle");
    }
  }

  function stop() {
    releaseMic();
    if (socket.current?.readyState === WebSocket.OPEN) {
      setVoice("processing");
      socket.current.send("end");
    }
  }

  async function start() {
    if (voice !== "idle" || phase === "paused" || phase === "complete") return;
    clearAudio();
    setError("");
    setTranscript("");
    setVoice("connecting");
    try {
      const device = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
      mic.current = device;
      const ac = new AudioContext();
      context.current = ac;
      await ac.resume();
      await ac.audioWorklet.addModule("/insurance-pcm.js");
      const address = new URL("/api/insurance/stream", location.href);
      address.protocol = location.protocol === "https:" ? "wss:" : "ws:";
      address.searchParams.set("language", language);
      const ws = new WebSocket(address);
      socket.current = ws;
      let done = false;
      function fail(message: string) {
        if (done) return;
        done = true;
        releaseMic();
        setVoice("idle");
        setError(message);
        ws.close();
      }
      ws.onmessage = event => {
        const message = JSON.parse(event.data);
        if (message.type === "ready") {
          const processor = new AudioWorkletNode(ac, "prisma-pcm");
          const mute = ac.createGain();
          mute.gain.value = 0;
          processor.port.onmessage = frame => {
            if (ws.readyState !== WebSocket.OPEN || mic.current === null) return;
            if (ws.bufferedAmount > 32768) fail("The audio connection is too slow. Please try again.");
            else ws.send(frame.data);
          };
          ac.createMediaStreamSource(device).connect(processor).connect(mute).connect(ac.destination);
          setVoice("recording");
          timer.current = setTimeout(stop, 27000);
        } else if (message.type === "transcript") setTranscript(message.transcript);
        else if (message.type === "error") fail(message.message);
        else if (message.type === "done") {
          if (done) return;
          done = true;
          releaseMic();
          void processTurn(message.transcript);
        }
      };
      ws.onclose = () => fail("Live voice disconnected. Start speaking again to retry.");
      ws.onerror = () => fail("Could not open live voice. Check the connection and try again.");
    } catch (error) {
      releaseMic();
      setVoice("idle");
      setError((error as Error).message || "Allow microphone access to continue.");
    }
  }

  function reset() {
    clearAudio();
    setClaim(emptyClaim);
    setPhase("collect");
    setPrompt(language === "hi-IN" ? initialHindi : initialPrompt);
    setTranscript("");
    setError("");
  }

  function download() {
    const lines = (Object.keys(fieldLabels) as (keyof Claim)[]).map(key => fieldLabels[key] + ": " + displayValue(claim[key]));
    const data = new Blob(["SYNTHETIC CLAIM DRAFT\n\n" + lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(data);
    const link = document.createElement("a");
    link.href = url;
    link.download = "vachan-synthetic-claim.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const locked = phase === "paused" || phase === "complete";
  const busy = voice === "connecting" || voice === "processing";
  const recording = voice === "recording";

  return <div className="insurance-layout">
    <section className="insurance-card insurance-voice">
      <div className="insurance-tools">
        <label>Speaking language <select value={language} disabled={voice !== "idle" || phase !== "collect" || transcript !== ""} onChange={event => {
          clearAudio();
          setLanguage(event.target.value);
          setPrompt(event.target.value === "hi-IN" ? initialHindi : initialPrompt);
        }}>{claimLanguages.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label>
        <button className="insurance-secondary" disabled={voice !== "idle"} onClick={reset}><RotateCcw size={15} /> Start over</button>
      </div>
      <p className="insurance-note">Demo only. Use fictional policy and vehicle details.</p>
      <p className="insurance-prompt" role={phase === "paused" ? "alert" : "status"}>{prompt}</p>
      {phase === "paused" && <a href="tel:112" className="insurance-primary">Call 112</a>}
      {phase === "complete" && <button className="insurance-primary" onClick={download}><Download size={18} /> Download claim draft</button>}
      {!locked && <button className="insurance-primary" disabled={busy} onClick={recording ? stop : start}>
        {recording ? <Square size={17} /> : <Mic size={18} />}
        {recording ? "Finish speaking" : busy ? voice === "connecting" ? "Connecting microphone…" : "Checking your response…" : "Start speaking"}
      </button>}
      <button className="insurance-secondary" disabled={voice !== "idle"} onClick={() => void play(prompt)}><Volume2 size={17} /> Listen</button>
      <audio ref={audio} preload="none" />
      {transcript && phase !== "paused" && <p className="insurance-transcript"><strong>Heard</strong> {transcript}</p>}
      {error && <p className="insurance-error" role="alert">{error}</p>}
    </section>
    <section className="insurance-card">
      <h2>Claim draft</h2>
      <dl className="insurance-fields">{(Object.keys(fieldLabels) as (keyof Claim)[]).map(key => <div key={key}><dt>{fieldLabels[key]}</dt><dd>{displayValue(claim[key])}</dd></div>)}</dl>
    </section>
  </div>;
}

function displayValue(value: string | boolean | null) {
  return value === null ? "Pending" : typeof value === "boolean" ? value ? "Injury reported" : "No injury reported" : value;
}
