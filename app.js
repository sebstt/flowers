(() => {
  const canvas = document.getElementById("scene");
  const ctx = canvas.getContext("2d");

  const msgEl = document.getElementById("card-message");
  const subEl = document.getElementById("card-sub");
  const recipientEl = document.getElementById("recipient-badge");
  const timerEl = document.getElementById("timer-badge");

  const btnToggle = document.getElementById("btn-toggle");
  const btnReplay = document.getElementById("btn-replay");
  const btnSave = document.getElementById("btn-save");
  const btnCustom = document.getElementById("btn-custom");

  const dialog = document.getElementById("custom-dialog");
  const form = document.getElementById("custom-form");
  const inputTo = document.getElementById("input-to");
  const inputMsg = document.getElementById("input-msg");
  const inputSub = document.getElementById("input-sub");
  const btnCopyLink = document.getElementById("btn-copy-link");
  const btnCancel = document.getElementById("btn-cancel");
  const copyFeedback = document.getElementById("copy-feedback");

  const CYCLE_SECONDS = 18;
  const PETAL_GLYPHS = [".", ":", "*", "+", "o", "@", "#"];
  const STAR_GLYPHS = [".", "+", "*"];

  const PALETTE = [
    { core: "#ff1e56", mid: "#ff477e", rim: "#ffb3c6" },
    { core: "#e63973", mid: "#ff6b9d", rim: "#ffd0e0" },
    { core: "#d91656", mid: "#ff3d6e", rim: "#ff9eb5" },
    { core: "#f4538a", mid: "#ff85b3", rim: "#ffe0ec" },
  ];

  const state = {
    to: "",
    msg: "PARA TI ♥",
    sub: "",
    t: 0,
    paused: false,
    lastTs: 0,
    pointerX: 0,
    pointerY: 0,
    width: 0,
    height: 0,
    dpr: 1,
    stars: [],
    falling: [],
    flowers: [],
    leaves: [],
  };

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function smoothstep(edge0, edge1, x) {
    const u = clamp01((x - edge0) / (edge1 - edge0));
    return u * u * (3 - 2 * u);
  }

  function seededRandom(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function loadQueryParams() {
    const params = new URLSearchParams(window.location.search);
    state.to = (params.get("to") || "").trim();
    state.msg = (params.get("msg") || "PARA TI ♥").trim() || "PARA TI ♥";
    state.sub = (params.get("sub") || "").trim();
    syncHeaderAndInputs();
  }

  function syncHeaderAndInputs() {
    if (state.to) {
      recipientEl.textContent = `Para: ${state.to}`;
      recipientEl.hidden = false;
      document.title = `Para ${state.to} ♥`;
    } else {
      recipientEl.hidden = true;
      document.title = "Para ti ♥";
    }
    inputTo.value = state.to;
    inputMsg.value = state.msg;
    inputSub.value = state.sub;
  }

  function buildSceneEntities() {
    const rand = seededRandom(20261208);

    state.stars = Array.from({ length: 135 }, () => ({
      nx: rand(),
      ny: rand() * 0.85,
      phase: rand() * Math.PI * 2,
      speed: 1.2 + rand() * 2.4,
      glyph: STAR_GLYPHS[Math.floor(rand() * STAR_GLYPHS.length)],
      color: rand() > 0.72 ? "#ffd6e7" : rand() > 0.4 ? "#b8d0ff" : "#fff4d6",
      size: 10 + Math.floor(rand() * 6),
    }));

    // Arreglo en abanico / domo balanceado de 11 rosas
    const specs = [
      { ox: 0.0, oy: -0.26, scale: 1.12, delay: 2.3, pal: 0, curve: 0.0 },
      { ox: -0.11, oy: -0.21, scale: 1.0, delay: 2.65, pal: 1, curve: -0.05 },
      { ox: 0.11, oy: -0.21, scale: 1.0, delay: 2.85, pal: 2, curve: 0.05 },
      { ox: -0.21, oy: -0.14, scale: 0.94, delay: 3.1, pal: 3, curve: -0.09 },
      { ox: 0.21, oy: -0.14, scale: 0.94, delay: 3.3, pal: 1, curve: 0.09 },
      { ox: -0.06, oy: -0.13, scale: 1.04, delay: 3.5, pal: 2, curve: -0.02 },
      { ox: 0.06, oy: -0.13, scale: 1.04, delay: 3.7, pal: 0, curve: 0.02 },
      { ox: -0.16, oy: -0.05, scale: 0.92, delay: 3.9, pal: 0, curve: -0.07 },
      { ox: 0.16, oy: -0.05, scale: 0.92, delay: 4.1, pal: 3, curve: 0.07 },
      { ox: -0.07, oy: -0.03, scale: 0.96, delay: 4.3, pal: 1, curve: -0.03 },
      { ox: 0.07, oy: -0.03, scale: 0.96, delay: 4.5, pal: 2, curve: 0.03 },
    ];

    state.flowers = specs.map((sp, idx) => ({
      ...sp,
      id: idx,
      spin: rand() * Math.PI * 2,
      sparkOffset: rand() * Math.PI * 2,
    }));

    state.leaves = [
      { ox: -0.24, oy: -0.04, angle: -2.45, len: 0.11, delay: 1.3 },
      { ox: 0.24, oy: -0.04, angle: -0.69, len: 0.11, delay: 1.45 },
      { ox: -0.20, oy: 0.04, angle: -2.65, len: 0.10, delay: 1.6 },
      { ox: 0.20, oy: 0.04, angle: -0.49, len: 0.10, delay: 1.75 },
      { ox: -0.12, oy: 0.09, angle: -2.85, len: 0.085, delay: 1.9 },
      { ox: 0.12, oy: 0.09, angle: -0.29, len: 0.085, delay: 2.05 },
    ];

    state.falling = Array.from({ length: 18 }, (_, i) => ({
      seed: i,
      xOff: (rand() - 0.5) * 0.42,
      yStart: -0.22 + rand() * 0.2,
      speed: 0.055 + rand() * 0.04,
      swayAmp: 0.02 + rand() * 0.03,
      swayFreq: 1.5 + rand() * 1.8,
      phase: rand() * Math.PI * 2,
      delay: 7.5 + i * 0.55,
      color: PALETTE[i % PALETTE.length].mid,
      glyph: ["(", ")", "~", "*", "❀"][i % 5],
    }));
  }

  function resize() {
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    canvas.width = Math.floor(state.width * state.dpr);
    canvas.height = Math.floor(state.height * state.dpr);
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  }

  function drawStars(t) {
    const { width, height, stars } = state;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const s of stars) {
      const pulse = 0.28 + 0.72 * Math.pow(0.5 + 0.5 * Math.sin(t * s.speed + s.phase), 2);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = s.color;
      ctx.font = `${s.size}px ui-monospace, Consolas, monospace`;
      ctx.fillText(s.glyph, s.nx * width, s.ny * height);
    }
    ctx.globalAlpha = 1;
  }

  function drawStems(baseX, baseY, unit, swayX, t) {
    const grow = smoothstep(0.3, 2.2, t);
    if (grow <= 0) return;

    ctx.lineCap = "round";
    for (const f of state.flowers) {
      const targetX = baseX + f.ox * unit + swayX * (0.4 + Math.abs(f.oy));
      const targetY = baseY + f.oy * unit;
      const ctrlX = baseX + f.curve * unit * 0.9 + swayX * 0.3;
      const ctrlY = baseY - 0.05 * unit;

      const steps = 18;
      const maxSteps = Math.max(1, Math.floor(steps * grow));
      ctx.font = `${Math.max(10, Math.round(unit * 0.025))}px ui-monospace, Consolas, monospace`;

      for (let i = 0; i <= maxSteps; i++) {
        const u = i / steps;
        const inv = 1 - u;
        const x = inv * inv * baseX + 2 * inv * u * ctrlX + u * u * targetX;
        const y = inv * inv * (baseY + 0.22 * unit) + 2 * inv * u * ctrlY + u * u * targetY;
        const isTip = i === maxSteps && grow < 0.99;
        ctx.fillStyle = isTip ? "#ffffff" : u > 0.5 ? "#4ade80" : "#22a05a";
        ctx.fillText(isTip ? "*" : "|", x, y);
      }
    }
  }

  function drawLeaves(baseX, baseY, unit, swayX, t) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const fontSize = Math.max(9, Math.round(unit * 0.022));
    ctx.font = `${fontSize}px ui-monospace, Consolas, monospace`;

    for (const lf of state.leaves) {
      const p = smoothstep(lf.delay, lf.delay + 0.9, t);
      if (p <= 0) continue;

      const ox = baseX + lf.ox * unit * 0.65 + swayX * 0.35;
      const oy = baseY + lf.oy * unit;
      const length = lf.len * unit * p;
      const cos = Math.cos(lf.angle);
      const sin = Math.sin(lf.angle);

      const rows = 8;
      for (let i = 1; i <= rows; i++) {
        const u = i / rows;
        const dist = u * length;
        const halfW = Math.sin(u * Math.PI) * length * 0.28;
        const cols = Math.max(1, Math.round(halfW / (fontSize * 0.55)));
        for (let c = -cols; c <= cols; c++) {
          const offset = c * fontSize * 0.55;
          const x = ox + cos * dist - sin * offset;
          const y = oy + sin * dist + cos * offset;
          const edge = Math.abs(c) === cols;
          ctx.fillStyle = edge ? "#6ee7b7" : "#22c55e";
          ctx.fillText(edge ? "~" : c % 2 === 0 ? "v" : ":", x, y);
        }
      }
    }
  }

  function drawWrapAndRibbon(baseX, baseY, unit, swayX, t) {
    const wrapP = smoothstep(1.8, 3.0, t);
    if (wrapP > 0) {
      const topY = baseY - 0.02 * unit;
      const waistY = baseY + 0.14 * unit;
      const cutY = baseY + 0.26 * unit;
      const topW = 0.26 * unit * wrapP;
      const waistW = 0.045 * unit;

      const rows = 14;
      const fontSize = Math.max(10, Math.round(unit * 0.022));
      ctx.font = `${fontSize}px ui-monospace, Consolas, monospace`;

      for (let r = 0; r <= rows; r++) {
        const v = r / rows;
        const y = topY + (waistY - topY) * v;
        const half = topW * (1 - v) + waistW * v;
        const shift = swayX * (1 - v) * 0.35;
        const count = Math.max(3, Math.floor((half * 2) / (fontSize * 0.65)));
        for (let i = 0; i <= count; i++) {
          const u = i / count;
          const x = baseX + shift - half + u * half * 2;
          const edge = i === 0 || i === count || r === 0;
          const pleat = Math.sin(u * Math.PI * 5);
          ctx.fillStyle = edge ? "#e2e8f0" : pleat > 0.2 ? "#cbd5e1" : "#64748b";
          ctx.fillText(edge ? "/" : pleat > 0 ? ":" : ".", x, y);
        }
      }

      // Tallos asomando debajo del lazo
      for (let r = 1; r <= 5; r++) {
        const v = r / 5;
        const y = waistY + (cutY - waistY) * v;
        for (let k = -2; k <= 2; k++) {
          ctx.fillStyle = "#22a05a";
          ctx.fillText("|", baseX + k * fontSize * 0.55 * (1 + v * 0.3), y);
        }
      }
    }

    const ribbonP = smoothstep(2.9, 3.45, t);
    if (ribbonP > 0) {
      const waistY = baseY + 0.14 * unit;
      const glow = smoothstep(3.45, 2.9, t);
      ctx.save();
      ctx.shadowColor = "rgba(255, 200, 90, 0.85)";
      ctx.shadowBlur = 10 + 10 * glow;
      ctx.fillStyle = glow > 0.4 ? "#fff4c2" : "#fbbf24";
      const fontSize = Math.max(11, Math.round(unit * 0.025));
      ctx.font = `bold ${fontSize}px ui-monospace, Consolas, monospace`;

      const bow = ["(o)", "<*>", "(o)"];
      const spread = fontSize * 1.45 * ribbonP;
      ctx.fillText(bow[0], baseX - spread, waistY);
      ctx.fillText(bow[1], baseX, waistY);
      ctx.fillText(bow[2], baseX + spread, waistY);

      for (let i = 1; i <= 4; i++) {
        const dy = i * fontSize * 0.72 * ribbonP;
        const dx = i * fontSize * 0.42 * ribbonP;
        ctx.fillText("/", baseX - dx, waistY + dy);
        ctx.fillText("\\", baseX + dx, waistY + dy);
      }
      ctx.restore();
    }
  }

  function drawRose(x, y, radius, openP, palIndex, spin, t) {
    const pal = PALETTE[palIndex];
    const bloom = 0.25 + 0.75 * openP;
    const rings = 5;
    const glyphSize = Math.max(9, Math.round(radius * 0.27));

    ctx.save();
    ctx.font = `${glyphSize}px ui-monospace, Consolas, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (let r = rings; r >= 1; r--) {
      const rn = r / rings;
      const ringRadius = radius * rn * bloom;
      const count = Math.max(6, Math.round(7 + r * 6 * bloom));
      const twist = spin + r * 0.55 + Math.sin(t * 0.9 + r) * 0.08;

      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + twist;
        const petalWave = 0.86 + 0.16 * Math.sin(a * 5 + r);
        const px = x + Math.cos(a) * ringRadius * petalWave;
        const py = y + Math.sin(a) * ringRadius * 0.86 * petalWave;

        let color = pal.core;
        if (rn > 0.72) color = pal.rim;
        else if (rn > 0.4) color = pal.mid;

        const gIdx = Math.min(
          PETAL_GLYPHS.length - 1,
          Math.floor((1 - rn * 0.65) * PETAL_GLYPHS.length)
        );
        const shimmer = Math.sin(t * 4 + i * 1.3 + r) > 0.94;
        ctx.fillStyle = shimmer ? "#ffffff" : color;
        ctx.fillText(shimmer ? "*" : PETAL_GLYPHS[gIdx], px, py);
      }
    }

    // Centro luminoso
    ctx.shadowColor = pal.mid;
    ctx.shadowBlur = 12 * openP;
    ctx.fillStyle = openP < 0.2 ? "#ffffff" : pal.core;
    ctx.fillText("@", x, y);
    ctx.restore();
  }

  function drawBouquet(baseX, baseY, unit, swayX, t) {
    const sorted = [...state.flowers].sort((a, b) => a.oy - b.oy);
    for (const f of sorted) {
      const budP = smoothstep(f.delay - 0.55, f.delay, t);
      if (budP <= 0) continue;

      const openP = smoothstep(f.delay + 0.4, f.delay + 2.6, t);
      const fx = baseX + f.ox * unit + swayX * (0.4 + Math.abs(f.oy));
      const fy = baseY + f.oy * unit;
      const radius = 0.072 * unit * f.scale * budP;

      drawRose(fx, fy, radius, openP, f.pal, f.spin, t);

      // Destello suave al abrir
      const flashAge = t - (f.delay + 0.4);
      if (flashAge > 0 && flashAge < 0.8) {
        const alpha = 1 - flashAge / 0.8;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#ffffff";
        ctx.font = `14px ui-monospace, Consolas, monospace`;
        const spread = flashAge * unit * 0.08;
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2 + f.sparkOffset;
          ctx.fillText("*", fx + Math.cos(ang) * spread, fy + Math.sin(ang) * spread);
        }
        ctx.restore();
      }
    }
  }

  function drawFallingPetals(baseX, baseY, unit, t) {
    ctx.font = `${Math.max(11, Math.round(unit * 0.024))}px ui-monospace, Consolas, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (const p of state.falling) {
      if (t < p.delay) continue;
      const age = (t - p.delay) % 6.0;
      const fade = smoothstep(0, 0.5, age) * (1 - smoothstep(4.8, 6.0, age));
      const x = baseX + p.xOff * unit + Math.sin(age * p.swayFreq + p.phase) * p.swayAmp * unit;
      const y = baseY + p.yStart * unit + age * p.speed * unit;

      ctx.save();
      ctx.globalAlpha = fade * 0.9;
      ctx.fillStyle = p.color;
      ctx.fillText(p.glyph, x, y);
      ctx.restore();
    }
  }

  function updateMessages(t) {
    const msgStart = 5.4;
    if (t < msgStart) {
      msgEl.textContent = "";
      subEl.classList.remove("visible");
      subEl.textContent = "";
      return;
    }

    const charsPerSec = 10;
    const count = Math.min(state.msg.length, Math.floor((t - msgStart) * charsPerSec));
    const visible = state.msg.slice(0, count);

    if (visible.includes("♥")) {
      const parts = visible.split("♥");
      msgEl.innerHTML = "";
      parts.forEach((part, idx) => {
        msgEl.appendChild(document.createTextNode(part));
        if (idx < parts.length - 1) {
          const span = document.createElement("span");
          span.className = "heart";
          span.textContent = "♥";
          msgEl.appendChild(span);
        }
      });
    } else {
      msgEl.textContent = visible;
    }

    if (state.sub && t > msgStart + state.msg.length / charsPerSec + 0.5) {
      subEl.textContent = state.sub;
      subEl.classList.add("visible");
    } else {
      subEl.classList.remove("visible");
    }
  }

  function renderFrame(t) {
    const { width, height } = state;
    const bg = ctx.createRadialGradient(
      width * 0.5,
      height * 0.42,
      0,
      width * 0.5,
      height * 0.42,
      Math.max(width, height) * 0.72
    );
    bg.addColorStop(0, "#180c1c");
    bg.addColorStop(1, "#07060c");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    drawStars(t);

    const unit = Math.min(width, height * 0.92);
    const baseX = width * 0.5;
    const baseY = height * 0.54;
    const swayX =
      (Math.sin((t / CYCLE_SECONDS) * Math.PI * 2) * 0.032 + state.pointerX * 0.04) * unit;

    drawStems(baseX, baseY, unit, swayX, t);
    drawWrapAndRibbon(baseX, baseY, unit, swayX, t);
    drawLeaves(baseX, baseY, unit, swayX, t);
    drawBouquet(baseX, baseY, unit, swayX, t);
    drawFallingPetals(baseX, baseY, unit, t);

    updateMessages(t);
    timerEl.textContent = `${t.toFixed(1).padStart(4, "0")}s`;
  }

  function loop(ts) {
    if (!state.lastTs) state.lastTs = ts;
    const dt = Math.min((ts - state.lastTs) / 1000, 0.05);
    state.lastTs = ts;

    if (!state.paused) {
      state.t += dt;
      if (state.t > CYCLE_SECONDS) {
        state.t = 0;
      }
    }

    renderFrame(state.t);
    requestAnimationFrame(loop);
  }

  // Interacción con mouse / touch para inclinar suavemente el ramo
  canvas.addEventListener("pointermove", (e) => {
    const nx = (e.clientX / Math.max(1, state.width)) * 2 - 1;
    const ny = (e.clientY / Math.max(1, state.height)) * 2 - 1;
    state.pointerX = nx;
    state.pointerY = ny;
  });

  canvas.addEventListener("pointerleave", () => {
    state.pointerX = 0;
    state.pointerY = 0;
  });

  btnToggle.addEventListener("click", () => {
    state.paused = !state.paused;
    btnToggle.textContent = state.paused ? "Reanudar" : "Pausar";
  });

  btnReplay.addEventListener("click", () => {
    state.t = 0;
    if (state.paused) {
      state.paused = false;
      btnToggle.textContent = "Pausar";
    }
  });

  btnSave.addEventListener("click", () => {
    const link = document.createElement("a");
    link.download = `tarjeta_${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  });

  btnCustom.addEventListener("click", () => {
    copyFeedback.textContent = "";
    syncHeaderAndInputs();
    dialog.showModal();
  });

  btnCancel.addEventListener("click", () => dialog.close());

  function buildShareUrl() {
    const url = new URL(window.location.href);
    url.search = "";
    const to = inputTo.value.trim();
    const msg = inputMsg.value.trim() || "PARA TI ♥";
    const sub = inputSub.value.trim();
    if (to) url.searchParams.set("to", to);
    if (msg !== "PARA TI ♥") url.searchParams.set("msg", msg);
    if (sub) url.searchParams.set("sub", sub);
    return url.toString();
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    state.to = inputTo.value.trim();
    state.msg = inputMsg.value.trim() || "PARA TI ♥";
    state.sub = inputSub.value.trim();
    syncHeaderAndInputs();
    window.history.replaceState(null, "", buildShareUrl());
    state.t = 0;
    dialog.close();
  });

  btnCopyLink.addEventListener("click", async () => {
    const shareUrl = buildShareUrl();
    try {
      await navigator.clipboard.writeText(shareUrl);
      copyFeedback.textContent = "Enlace copiado al portapapeles.";
    } catch {
      copyFeedback.textContent = shareUrl;
    }
  });

  window.addEventListener("keydown", (e) => {
    if (dialog.open) return;
    if (e.code === "Space") {
      e.preventDefault();
      btnToggle.click();
    } else if (e.key === "r" || e.key === "R") {
      btnReplay.click();
    }
  });

  window.addEventListener("resize", resize);

  loadQueryParams();
  buildSceneEntities();
  resize();
  requestAnimationFrame(loop);
})();
