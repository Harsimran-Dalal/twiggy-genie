"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import {
  MapPin,
  ArrowUpRight,
  Sparkles,
  MessageCircle,
  Leaf,
  ShoppingBag,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Brand } from "./brand";
import { Button } from "@/components/ui/button";
import { saveWish } from "@/lib/genie-wish";
import { FoodImage } from "@/components/food/FoodImage";
import { GenieMascot } from "@/components/genie/mascot";
import type { Recommendation } from "@/types/genie";
import { catalogueCities } from "@/lib/validators/catalogue";
const examples = [
  "Something spicy under ₹300…",
  "Find me a Jain dinner…",
  "Paneer within 30 minutes…",
  "Kuch tasty aur budget mein…",
  "A dessert without nuts…",
];
const shortcuts = [
  ["Under ₹300", "Find a meal under ₹300"],
  ["Pure veg", "Show me vegetarian dishes"],
  ["Spicy food", "Find something spicy"],
  ["Quick delivery", "Food within 30 minutes"],
  ["Jain friendly", "Find me a Jain lunch"],
  ["Something sweet", "Show me desserts"],
];
export function Hero({
  city,
  name,
  dishes,
}: {
  city: string;
  name: string;
  dishes: Recommendation[];
}) {
  const router = useRouter();
  const [wish, setWish] = useState(""),
    [example, setExample] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce || wish) return;
    const timer = setInterval(
      () => setExample((i) => (i + 1) % examples.length),
      3900,
    );
    return () => clearInterval(timer);
  }, [reduce, wish]);
  function go(message: string) {
    saveWish(message);
    router.push("/genie?new=1");
  }
  return (
    <>
      <header className="topbar">
        <nav className="wrap">
          <Brand />
          <Link className="hidden md:block" href="/discover">
            Discover
          </Link>
          <a className="hidden lg:block" href="#guide">
            How it works
          </a>
          {name && (
            <Link className="hidden lg:block" href="/orders">
              My orders
            </Link>
          )}
          <div className="location">
            <MapPin size={16} className="text-primary" />
            {name ? (
              <Link href="/profile">{city}</Link>
            ) : (
              <select
                aria-label="Browse city"
                value={city}
                onChange={(e) => router.push("/?city=" + e.target.value)}
              >
                {catalogueCities.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            )}
          </div>
          <Link className="truncate" href={name ? "/profile" : "/login"}>
            {name || "Sign in"}
          </Link>
          <Button asChild>
            <Link href="/genie">
              <Sparkles size={16} />
              Chat with Genie
            </Link>
          </Button>
        </nav>
      </header>
      <div className="wrap hero">
        <div>
          <p className="eyebrow">
            <Sparkles size={17} fill="currentColor" />
            Your personal AI food companion
          </p>
          <h1>
            Your cravings.
            <br />
            <em>Genie’s magic.</em>
          </h1>
          <p className="intro">
            Tell Genie what you’re craving, your budget and what to avoid. We’ll
            find food that fits you.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              go(wish.trim() || examples[example].replace("…", ""));
            }}
          >
            <Sparkles className="text-primary" size={23} />
            <input
              value={wish}
              maxLength={1600}
              aria-label="Tell Genie your craving"
              placeholder={examples[example]}
              onChange={(e) => setWish(e.target.value)}
            />
            <Button className="size-12 px-0" aria-label="Take request to Genie">
              <ArrowUpRight />
            </Button>
          </form>
          <div className="chips">
            {shortcuts.map(([label, message]) => (
              <button key={label} onClick={() => go(message)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div
          className="stage"
          onPointerMove={(e) => {
            if (!reduce && e.pointerType === "mouse") {
              const el = e.currentTarget;
              el.style.setProperty(
                "--shift",
                ((e.clientX - el.getBoundingClientRect().left) /
                  el.offsetWidth -
                  0.5) *
                  19 +
                  "px",
              );
            }
          }}
        >
          <GenieMascot
            firstName={name === "Profile" ? "" : name}
            state={wish ? "listening" : "idle"}
          />
          {dishes.slice(0, 3).map((d) => (
            <button
              key={d.dish_id}
              className="orbit"
              onClick={() => go("Show dish " + d.dish_id)}
            >
              <span className="relative block aspect-square overflow-hidden rounded-full">
                <FoodImage
                  name={d.name}
                  sizes="(max-width:760px) 90px, 130px"
                />
              </span>
              <b>
                {d.name.replace(/ \(.+\)$/, "")} · ₹{d.price_inr}
              </b>
            </button>
          ))}
          <span aria-hidden className="star">
            ✦
          </span>
          <span aria-hidden className="star two">
            ✦
          </span>
        </div>
      </div>
    </>
  );
}
const steps = [
  [
    "Tell Genie what you want",
    "Try “Spicy vegetarian food under ₹300”.",
    MessageCircle,
  ],
  [
    "Find food that fits",
    "Compare real menu prices, ingredients to avoid and estimated delivery times.",
    Leaf,
  ],
  [
    "Review, confirm and track",
    "Check the preview and approve your simulated order before tracking its progress.",
    ShoppingBag,
  ],
] as const;
export function Walkthrough() {
  const [step, set] = useState(0);
  const reduce = useReducedMotion();
  return (
    <section id="guide" className="guide">
      <div>
        <h2 className="section-title">How Genie works</h2>
        {steps.map(([title, body, Icon], i) => (
          <button key={title} aria-expanded={i === step} onClick={() => set(i)}>
            <Icon size={22} />
            <span>
              {title}
              {step === i && (
                <motion.span
                  initial={reduce ? false : { y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  {body}
                </motion.span>
              )}
            </span>
          </button>
        ))}
      </div>
      <div className="relative min-h-60 overflow-hidden rounded-3xl">
        <Image
          fill
          src="/food/tandoori-table.webp"
          sizes="(min-width:800px) 50vw,100vw"
          alt="Tandoori paneer and Indian sides"
          className="object-cover"
        />
      </div>
    </section>
  );
}
