"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

export type Mood =
  | "idle"
  | "greeting"
  | "listening"
  | "thinking"
  | "searching"
  | "happy"
  | "celebrating"
  | "confused"
  | "error"
  | "playful";
export function GenieAvatar({
  size = 44,
  state = "idle",
}: {
  size?: number;
  state?: Mood;
}) {
  return (
    <Image
      className={"avatar " + state}
      width={size}
      height={size}
      src="/images/genie-chef.webp"
      alt=""
    />
  );
}
export function GenieMascot({
  size = "large",
  state = "idle",
  interactive = true,
  firstName = "",
}: {
  size?: "large" | "small";
  state?: Mood;
  interactive?: boolean;
  firstName?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [intro, setIntro] = useState(false),
    [play, setPlay] = useState(0);

  useEffect(() => {
    if (!play) return;
    const timer = setTimeout(() => setPlay(0), 2200);
    return () => clearTimeout(timer);
  }, [play]);
  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let disposed = false,
      cleanup: (() => void) | undefined,
      timer: number | undefined;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let onScreen = false;
    let job: number | undefined;
    function sync() {
      if (media.matches) {
        cleanup?.();
        cleanup = undefined;
        return;
      }
      if (!onScreen || cleanup || !node) return;
      if (job !== undefined) return;
      const mountWhenReady = () => {
        job = undefined;
        if (disposed || media.matches) return;
        void import("./scene")
          .then(({ mount }) => {
            if (!disposed && !media.matches && !cleanup) cleanup = mount(node);
          })
          .catch(() => node.classList.remove("ready"));
      };
      job =
        typeof window.requestIdleCallback === "function"
          ? window.requestIdleCallback(mountWhenReady, { timeout: 500 })
          : window.setTimeout(mountWhenReady, 0);
    }
    media.addEventListener("change", sync);
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (size === "large" && interactive) {
        try {
          if (!sessionStorage.getItem("genie-welcomed")) {
            sessionStorage.setItem("genie-welcomed", "yes");
            setIntro(true);
            timer = window.setTimeout(() => setIntro(false), 5200);
          }
        } catch {
          /* Storage may be disabled. The wave button remains available. */
        }
      }
      onScreen = true;
      sync();
    });
    observer.observe(node);
    return () => {
      disposed = true;
      if (job !== undefined) {
        if (typeof window.cancelIdleCallback === "function")
          window.cancelIdleCallback(job);
        else window.clearTimeout(job);
      }
      media.removeEventListener("change", sync);
      observer.disconnect();
      window.clearTimeout(timer);
      cleanup?.();
    };
  }, [size, interactive]);
  const mood = play
    ? "playful"
    : intro && state === "idle"
      ? "greeting"
      : state;
  return (
    <div
      ref={host}
      className={"mascot " + size}
      data-mood={mood}
      data-action={play}
    >
      <GenieAvatar size={size === "large" ? 440 : 72} state={state} />
      {interactive && (
        <button
          type="button"
          aria-label="Wave to Genie"
          className="absolute inset-0 z-10 rounded-full"
          onClick={() => {
            setIntro(false);
            setPlay((n) => n + 1);
          }}
        />
      )}
      {(mood === "greeting" || play > 0) && (
        <span className="genie-speech" role="status">
          <strong>
            {firstName
              ? "Hi " + firstName.slice(0, 20) + ", I'm Genie!"
              : "Hi, I'm Genie!"}
          </strong>
          <br />
          How can I help you today?
        </span>
      )}
    </div>
  );
}
