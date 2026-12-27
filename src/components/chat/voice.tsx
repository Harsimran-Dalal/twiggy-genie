"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Square, Volume2 } from "lucide-react";

type Recognition = {
  lang: string;
  onresult:
    | ((event: {
        results: ArrayLike<ArrayLike<{ transcript: string }>>;
      }) => void)
    | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  start: () => void;
  abort: () => void;
};
type BrowserSpeech = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
export function VoiceButton({
  onText,
  onListen,
  disabled,
  reply,
}: {
  onText: (text: string) => void;
  onListen: (active: boolean) => void;
  disabled: boolean;
  reply?: string;
}) {
  const active = useRef<Recognition>(null),
    utterance = useRef<SpeechSynthesisUtterance>(null);
  const [language, setLanguage] = useState("en-IN"),
    [listening, setListening] = useState(false),
    [speaking, setSpeaking] = useState(false),
    [notice, setNotice] = useState("");
  useEffect(
    () => () => {
      const mic = active.current;
      if (mic) {
        mic.onend = null;
        mic.onerror = null;
        mic.onresult = null;
        mic.abort();
      }
      if (utterance.current) {
        utterance.current.onend = null;
        utterance.current.onerror = null;
        window.speechSynthesis?.cancel();
      }
    },
    [],
  );
  function stopSpeaking() {
    if (utterance.current) {
      utterance.current.onend = null;
      utterance.current.onerror = null;
      utterance.current = null;
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }
  function speak() {
    if (!reply || listening) return;
    if (
      !("speechSynthesis" in window) ||
      typeof SpeechSynthesisUtterance === "undefined"
    ) {
      setNotice("Read aloud is unavailable in this browser.");
      return;
    }
    stopSpeaking();
    const item = new SpeechSynthesisUtterance(reply.slice(0, 800));
    item.lang = language;
    const finished = () => {
      if (utterance.current === item) {
        utterance.current = null;
        setSpeaking(false);
      }
    };
    item.onend = finished;
    item.onerror = () => {
      finished();
      setNotice("Speech could not play. The reply is still available in chat.");
    };
    utterance.current = item;
    setNotice("");
    setSpeaking(true);
    window.speechSynthesis.speak(item);
  }
  function toggle() {
    if (active.current) {
      active.current.abort();
      return;
    }
    const browser = window as BrowserSpeech;
    const Engine = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Engine) {
      setNotice(
        "Voice input is unavailable in this browser. You can type your message.",
      );
      return;
    }
    stopSpeaking();
    const engine = new Engine();
    active.current = engine;
    engine.lang = language;
    setNotice("");
    const finish = () => {
      if (active.current === engine) {
        active.current = null;
        setListening(false);
        onListen(false);
      }
    };
    engine.onresult = (event) => {
      if (active.current === engine) {
        const transcript = event.results[0]?.[0]?.transcript;
        if (transcript) onText(transcript);
      }
    };
    engine.onend = finish;
    engine.onerror = (event) => {
      finish();
      if (event.error === "aborted") return;
      setNotice(
        event.error === "not-allowed" || event.error === "service-not-allowed"
          ? "Microphone permission was denied. Allow microphone access in your browser or type your message."
          : event.error === "no-speech"
            ? "I didn't hear speech. Try again or type your message."
            : "Voice input is unavailable right now. You can type your message.",
      );
    };
    try {
      setListening(true);
      onListen(true);
      engine.start();
    } catch {
      finish();
      setNotice("Voice input could not start. You can type your message.");
    }
  }
  return (
    <>
      <label className="order-1 text-xs text-muted-foreground">
        <span className="sr-only">Voice language</span>
        <select
          value={language}
          disabled={listening || speaking}
          onChange={(event) => setLanguage(event.target.value)}
          className="min-h-10 rounded-lg border border-border px-1"
        >
          <option value="en-IN">English</option>
          <option value="hi-IN">Hindi</option>
        </select>
      </label>
      <button
        type="button"
        onClick={toggle}
        disabled={disabled && !listening}
        aria-label={listening ? "Stop voice input" : "Voice input"}
        aria-pressed={listening}
        className="order-1 grid size-11 shrink-0 place-content-center rounded-full text-primary hover:bg-accent"
      >
        {listening ? (
          <MicOff size={19} aria-hidden />
        ) : (
          <Mic size={19} aria-hidden />
        )}
      </button>
      {(reply || speaking) && (
        <button
          type="button"
          onClick={speaking ? stopSpeaking : speak}
          disabled={listening}
          aria-label={speaking ? "Stop speaking" : "Read Genie reply aloud"}
          className="order-1 grid size-10 shrink-0 place-content-center rounded-full text-primary hover:bg-accent"
        >
          {speaking ? (
            <Square size={17} aria-hidden />
          ) : (
            <Volume2 size={17} aria-hidden />
          )}
        </button>
      )}
      {(notice || listening) && (
        <span
          role="status"
          className="order-last basis-full px-2 text-xs text-muted-foreground"
        >
          {listening
            ? "Recording. Review and edit the transcript before sending."
            : notice}
        </span>
      )}
    </>
  );
}
