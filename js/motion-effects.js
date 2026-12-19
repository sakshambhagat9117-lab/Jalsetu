// Motion.dev Integration (https://motion.dev/examples) with Graceful Fallback

let motionLib = null;

async function ensureMotion() {
  if (motionLib) return motionLib;
  try {
    motionLib = await import("https://cdn.jsdelivr.net/npm/motion@11.11.17/+esm");
    return motionLib;
  } catch (e) {
    return null;
  }
}

window.NV_MOTION = {
  async animatePageEnter(container) {
    if (!container) return;
    const cards = container.querySelectorAll(".nv-animate-card");
    const dials = container.querySelectorAll(".nv-dial");
    const m = await ensureMotion();

    if (m && m.animate && m.stagger) {
      if (cards.length) {
        m.animate(
          cards,
          { opacity: [0, 1], transform: ["translateY(14px)", "translateY(0px)"] },
          { delay: m.stagger(0.055), duration: 0.42, easing: [0.22, 1, 0.36, 1] }
        );
      }
      if (dials.length) {
        m.animate(
          dials,
          { opacity: [0, 1], transform: ["scale(0.9)", "scale(1)"] },
          { delay: m.stagger(0.04, { start: 0.12 }), duration: 0.36, easing: "ease-out" }
        );
      }
      if (m.inView) {
        container.querySelectorAll(".nv-inview-bar").forEach((bar) => {
          m.inView(bar, () => {
            const targetW = bar.getAttribute("data-width") || "60%";
            m.animate(bar, { width: ["0%", targetW] }, { duration: 0.7, easing: "ease-out" });
          });
        });
      }
    } else {
      cards.forEach((c) => {
        c.style.opacity = "1";
        c.style.transform = "translateY(0px)";
      });
    }
  },

  async pulseElement(el) {
    if (!el) return;
    const m = await ensureMotion();
    if (m && m.animate) {
      m.animate(el, { transform: ["scale(1)", "scale(1.04)", "scale(1)"] }, { duration: 0.35 });
    }
  },
};
