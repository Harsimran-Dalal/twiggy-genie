import * as T from "three";
import { createGenie } from "./model";
const clamp = (t: number) => Math.max(0, Math.min(1, t));
const ease = (t: number) => 1 - (1 - clamp(t)) ** 3;

export function mount(host: HTMLDivElement) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  if (!context) return;
  const renderer = new T.WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: true,
  });
  canvas.setAttribute("aria-hidden", "true");
  const compact = host.classList.contains("small");
  renderer.setPixelRatio(
    Math.min(
      devicePixelRatio,
      compact ? 1 : matchMedia("(pointer: coarse)").matches ? 1.2 : 1.6,
    ),
  );
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-2.16, 2.16, 2.16, -2.16, 0.1, 24);
  camera.position.set(0, 1.05, 9);
  camera.lookAt(0, 0, 0);
  const rig = createGenie(scene);
  const { root, head, eyes, arms, hat, smile, glow, sparks } = rig;
  function light(x: number, y: number, z: number, tint: number, power: number) {
    const lamp = new T.DirectionalLight(tint, power);
    lamp.position.set(x, y, z);
    scene.add(lamp);
  }
  scene.add(new T.HemisphereLight(0xfffaff, 0xffcead, 1.52));
  light(-3, 5, 4, 0xfff2dc, 1.87);
  light(4, 1, 3, 0xe0eeff, 0.78);
  light(2, 3, -3, 0xffd89e, 3.8);
  const bounce = new T.PointLight(0xffaa49, 0.59, 2.35);
  bounce.position.set(0, -1.28, 0.49);
  scene.add(bounce);
  let tx = 0,
    ty = 0,
    px = 0,
    py = 0,
    hover = 0,
    focus = 0,
    last = 0,
    elapsed = 0,
    visible = false,
    lost = false;
  let mood = "",
    action = "",
    since = 0,
    nextBlink = 2.45,
    blinkIndex = 0;
  function move(e: PointerEvent) {
    if (e.pointerType !== "mouse") return;
    const r = host.getBoundingClientRect();
    tx = clamp((e.clientX - r.left) / r.width) * 2 - 1;
    ty = 1 - clamp((e.clientY - r.top) / r.height) * 2;
  }
  function leave() {
    tx = ty = 0;
  }
  function paint(now: number) {
    const d = now - last;
    if (d < (host.classList.contains("small") && elapsed - since > 3 ? 80 : 39))
      return;
    const dt = Math.min(0.12, d / 1000);
    elapsed += dt;
    last = now;
    const target = host.dataset.mood ?? "idle";
    if (mood !== target || action !== host.dataset.action) {
      mood = target;
      action = host.dataset.action ?? "";
      since = elapsed;
    }
    const t = elapsed - since,
      active = mood === "greeting",
      waiting = mood === "thinking" || mood === "searching",
      listening = mood === "listening",
      present = mood === "happy",
      sad = mood === "error" || mood === "confused";
    const party = (mood === "celebrating" || mood === "playful") && t < 2;
    const blend = 1 - Math.exp(-dt * 9);
    px += (tx - px) * blend;
    py += (ty - py) * blend;
    hover += (Number(host.matches(":hover")) - hover) * blend;
    focus += (Number(listening) - focus) * blend;
    const rise = active ? ease(t / 0.87) : 1;
    const wave = active ? clamp((t - 0.4) * 5) * clamp((2.9 - t) * 3) : 0;
    const lift = party ? Math.sin(clamp(t / 1.3) * Math.PI) : 0;
    const breathe = Math.sin(elapsed * 2.29);
    root.scale.setScalar(0.055 + 0.945 * rise);
    head.position.y = 1.79 + 0.052 * breathe + 0.104 * lift + 0.034 * focus;
    head.rotation.z =
      -0.032 +
      0.023 * Math.sin(elapsed * 1.6) +
      hover * 0.09 +
      focus * 0.129 +
      (waiting ? -0.12 : sad ? 0.15 : 0) +
      lift * 0.21 * Math.sin(t * 6);
    head.rotation.y = px * 0.22 + 0.032 * Math.sin(elapsed * 1.38);
    head.rotation.x = -py * 0.098 + (waiting ? -0.076 : present ? 0.086 : 0);
    head.scale.y = 1 + 0.014 * breathe + lift * 0.045 * Math.sin(t * 10);
    hat.position.y =
      0.688 + 0.012 * Math.sin(elapsed * 2.29 - 0.64) + lift * 0.099;
    hat.rotation.z = 0.147 + 0.026 * breathe + lift * 0.21;
    const blinkTime = elapsed - nextBlink;
    const closure =
      blinkTime < 0
        ? 0
        : blinkTime < 0.091
          ? clamp(blinkTime / 0.091) ** 1.5
          : 1 - ease((blinkTime - 0.134) / 0.159);
    rig.blink.value = closure;
    if (blinkTime > 0.25)
      nextBlink = elapsed + [3.12, 4.7, 2.8, 3.94][blinkIndex++ % 4];
    for (const { eye, brow, side, lid } of eyes) {
      const gaze = waiting ? 0.023 * Math.sin(t * 3) : px * 0.036;
      eye.position.x = side * 0.402 + gaze;
      eye.position.y =
        0.037 +
        py * 0.026 +
        (waiting ? 0.049 : present ? -0.038 : 0) -
        0.009 * closure;
      eye.scale.y = 1 + focus * 0.049;
      eye.visible = closure < 0.995;
      lid.visible = closure > 0.87;
      lid.position.x = eye.position.x;
      lid.position.y = eye.position.y;
      brow.position.y =
        0.313 +
        focus * 0.04 +
        lift * 0.03 -
        closure * 0.025 +
        (waiting || sad ? side * 0.055 : 0);
      brow.rotation.z = side * (sad ? -0.33 : waiting ? 0.24 : -0.06);
    }
    smile.scale.y = sad ? -0.44 : waiting ? 0.4 : rise * (1 + lift * 0.38);
    smile.scale.x = waiting ? 0.65 : 1 + 0.11 * wave;
    for (const { side, joint, hand } of arms) {
      const waving = side < 0 ? wave : 0;
      const point = present && side > 0;
      const angle =
        0.045 +
        0.121 * Math.sin(elapsed * 2.3 + side) +
        waving * (0.73 + 0.23 * Math.sin(t * 11)) +
        lift * 0.84 +
        (waiting && side < 0 ? 0.97 : 0) +
        (point
          ? -0.65 - 0.24 * Math.sin(Math.min(1, t / 1.8) * Math.PI * 3)
          : 0);
      // Lift the shoulder with the wrist so a high wave clears the cheek.
      const reach = Math.max(waving, lift);
      joint.position.x = side * (0.822 + 0.134 * reach);
      joint.position.y = -0.525 + 0.106 * reach;
      joint.position.z = 0.206 + 0.092 * reach;
      joint.rotation.z = side * angle;
      joint.rotation.y = side * (waiting && side < 0 ? -1.69 : -0.34);
      hand.rotation.z =
        side *
        (0.23 + waving * 0.53 * Math.sin(t * 11 - 0.7) + (point ? 0.17 : 0));
      hand.rotation.y = 0.41 * side;
    }
    glow.scale.x = 0.49 + 0.035 * breathe + 0.084 * lift;
    sparks.forEach((spark, i) => {
      const a = i * 2.4 + (waiting ? t * 1.43 : 0);
      const burst = party || active;
      const p = clamp(((active ? t - 0.42 : t) - i * 0.037) / 1.12);
      const radius = burst && p < 1 ? 1.23 + p * 0.73 : 1.64;
      spark.position.set(
        radius * Math.cos(a),
        0.16 + radius * Math.sin(a),
        -0.6,
      );
      spark.rotation.z = 0.26 * Math.sin(elapsed * 2 + i);
      spark.scale.setScalar(
        (burst && p < 1
          ? 0.14 * Math.sin(p * Math.PI)
          : i < 4
            ? 0.067 + 0.024 * Math.sin(elapsed * 3 + i)
            : 0) * rise,
      );
      spark.visible = spark.scale.x > 0.006;
    });
    renderer.render(scene, camera);
    if (!host.classList.contains("ready")) host.classList.add("ready");
  }
  let frame = 0;

  function tick(now: number) {
    try {
      paint(now);
    } catch {
      fail();
      return;
    }
    // A resting chat icon can hold its pose without keeping a GPU loop alive.
    if (
      compact &&
      host.dataset.mood === mood &&
      elapsed - since > 3.5 &&
      !["thinking", "searching"].includes(mood)
    )
      return;
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden && !lost)
      frame = requestAnimationFrame(tick);
  }
  const changes = new MutationObserver(sync);
  changes.observe(host, {
    attributes: true,
    attributeFilter: ["data-mood", "data-action"],
  });
  function fail() {
    lost = true;
    host.classList.remove("ready");
    sync();
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(host);
  const resize = new ResizeObserver(() => {
    if (host.clientWidth > 0) {
      renderer.setSize(host.clientWidth, host.clientWidth, false);
      last = 0;
      sync();
    }
  });
  resize.observe(host);
  host.append(canvas);
  canvas.addEventListener("webglcontextlost", fail);
  document.addEventListener("visibilitychange", sync);
  host.addEventListener("pointermove", move);
  host.addEventListener("pointerleave", leave);
  return () => {
    observer.disconnect();
    changes.disconnect();
    resize.disconnect();
    fail();
    host.removeEventListener("pointermove", move);
    host.removeEventListener("pointerleave", leave);
    document.removeEventListener("visibilitychange", sync);
    canvas.remove();
    rig.dispose();
    renderer.dispose();
  };
}
