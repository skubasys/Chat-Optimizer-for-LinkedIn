// A small surprise. When the popup's Konami code (see popup.js) unlocks the advanced
// "Hide side panel completely" switch for the first time, a short firework show plays
// once on the LinkedIn page. Nothing else here: no network, nothing stored but one flag.
(() => {
  if (window !== window.top) return; // only the main page, not frames

  const alive = () => Boolean(chrome.runtime?.id);

  function play() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const width = innerWidth;
    const height = innerHeight;
    const scale = window.devicePixelRatio || 1;
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = `position:fixed;left:0;top:0;width:${width}px;height:${height}px;z-index:2147483647;pointer-events:none`;
    document.documentElement.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    const sparks = [];
    const BURSTS = 9;
    let bursts = 0;
    let last = performance.now();
    let nextBurst = last;

    function burst() {
      const x = width * (0.15 + 0.7 * Math.random());
      const y = height * (0.12 + 0.4 * Math.random());
      const hue = Math.random() * 360;
      for (let i = 0; i < 80; i++) {
        const angle = (Math.PI * 2 * i) / 80 + Math.random() * 0.1;
        const speed = (1.5 + Math.random() * 4.5) * 60;
        sparks.push({
          x, y, age: 0, life: 1.1 + Math.random() * 0.8, hue: hue + Math.random() * 40,
          vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        });
      }
    }

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      // Fade what is already drawn, so every spark leaves a short trail.
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";
      if (bursts < BURSTS && now >= nextBurst) {
        burst();
        bursts++;
        nextBurst = now + 300 + Math.random() * 250;
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.age += dt;
        if (s.age > s.life) {
          sparks.splice(i, 1);
          continue;
        }
        s.vy += 90 * dt; // gravity
        s.vx *= 0.985;
        s.vy *= 0.985;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        ctx.globalAlpha = 1 - s.age / s.life;
        ctx.fillStyle = `hsl(${s.hue} 100% 60%)`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      if (bursts < BURSTS || sparks.length) requestAnimationFrame(frame);
      else canvas.remove();
    }

    requestAnimationFrame(frame);
    setTimeout(() => canvas.remove(), 9000); // never leave it behind
  }

  // The popup sets "eggPending" once, the first time the code is entered. The first
  // visible LinkedIn page takes it and plays the show, so it is only ever seen once.
  function claim() {
    if (!alive()) return;
    if (document.visibilityState !== "visible") {
      document.addEventListener("visibilitychange", claim, { once: true });
      return;
    }
    chrome.storage.local.get({ eggPending: false }, ({ eggPending }) => {
      if (!eggPending) return;
      chrome.storage.local.set({ eggPending: false });
      play();
    });
  }

  claim();
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.eggPending?.newValue) claim();
  });
})();
