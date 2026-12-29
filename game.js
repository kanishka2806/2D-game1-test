(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const scoreValue = document.getElementById("scoreValue");
  const bestValue = document.getElementById("bestValue");
  const speedValue = document.getElementById("speedValue");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayText = document.getElementById("overlayText");
  const finalStats = document.getElementById("finalStats");
  const finalScore = document.getElementById("finalScore");
  const finalDistance = document.getElementById("finalDistance");
  const startBtn = document.getElementById("startBtn");

  const WIDTH = 480;
  const HEIGHT = 720;
  const BRIDGE_X = 92;
  const BRIDGE_W = 296;
  const LANE_COUNT = 3;
  const LANE_W = BRIDGE_W / LANE_COUNT;
  const BEST_KEY = "g0069_bridge_racer_best";

  const keys = new Set();
  const state = {
    mode: "menu",
    score: 0,
    best: Number(localStorage.getItem(BEST_KEY)) || 0,
    distance: 0,
    scroll: 0,
    baseSpeed: 290,
    speed: 290,
    spawnTimer: 0.8,
    coinTimer: 1.1,
    time: 0,
    shake: 0,
    car: {
      x: WIDTH / 2,
      y: HEIGHT - 128,
      w: 44,
      h: 76,
      vx: 0,
      jumpZ: 0,
      jumpVz: 0,
      onGround: true,
    },
    obstacles: [],
    coins: [],
    particles: [],
  };

  bestValue.textContent = String(state.best);

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = WIDTH * dpr;
    canvas.height = HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function resetGame() {
    state.mode = "playing";
    state.score = 0;
    state.distance = 0;
    state.scroll = 0;
    state.baseSpeed = 290;
    state.speed = 290;
    state.spawnTimer = 0.75;
    state.coinTimer = 0.9;
    state.shake = 0;
    state.car.x = WIDTH / 2;
    state.car.y = HEIGHT - 128;
    state.car.vx = 0;
    state.car.jumpZ = 0;
    state.car.jumpVz = 0;
    state.car.onGround = true;
    state.obstacles = [];
    state.coins = [];
    state.particles = [];
    overlay.classList.add("hidden");
    finalStats.classList.add("hidden");
    updateHud();
  }

  function endGame(reason) {
    state.mode = "gameover";
    state.shake = 14;
    spawnBurst(state.car.x, state.car.y, "#fb7185", 22);
    if (state.score > state.best) {
      state.best = state.score;
      localStorage.setItem(BEST_KEY, String(state.best));
    }
    overlayTitle.textContent = "Run Ended";
    overlayText.textContent = reason;
    finalScore.textContent = String(state.score);
    finalDistance.textContent = `${Math.floor(state.distance)}m`;
    finalStats.classList.remove("hidden");
    startBtn.textContent = "Race Again";
    overlay.classList.remove("hidden");
    updateHud();
  }

  function updateHud() {
    scoreValue.textContent = String(state.score);
    bestValue.textContent = String(state.best);
    speedValue.textContent = `${Math.round(state.speed * 0.42)} km/h`;
  }

  function laneCenter(lane) {
    return BRIDGE_X + LANE_W * lane + LANE_W / 2;
  }

  function spawnObstacle() {
    const lane = Math.floor(Math.random() * LANE_COUNT);
    const isGap = Math.random() < 0.32;
    state.obstacles.push({
      type: isGap ? "gap" : "barrier",
      lane,
      x: isGap ? BRIDGE_X + LANE_W * lane + 8 : laneCenter(lane),
      y: -90,
      w: isGap ? LANE_W - 16 : 62,
      h: isGap ? 96 : 30,
    });
  }

  function spawnCoin() {
    const lane = Math.floor(Math.random() * LANE_COUNT);
    state.coins.push({
      x: laneCenter(lane),
      y: -40,
      r: 13,
      spin: Math.random() * Math.PI * 2,
    });
  }

  function spawnBurst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 200;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65,
        r: 2 + Math.random() * 3.5,
        color,
      });
    }
  }

  function tryJump() {
    if (state.mode === "playing" && state.car.onGround) {
      state.car.jumpVz = 460;
      state.car.onGround = false;
      spawnBurst(state.car.x, state.car.y + 34, "#7dd3fc", 8);
    }
  }

  function update(dt) {
    state.time += dt;
    if (state.shake > 0) {
      state.shake = Math.max(0, state.shake - dt * 32);
    }

    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    if (state.mode !== "playing") {
      state.scroll = (state.scroll + 140 * dt) % 64;
      return;
    }

    const left = keys.has("ArrowLeft") || keys.has("KeyA");
    const right = keys.has("ArrowRight") || keys.has("KeyD");
    const up = keys.has("ArrowUp") || keys.has("KeyW");
    const down = keys.has("ArrowDown") || keys.has("KeyS");

    state.baseSpeed = Math.min(540, 290 + state.distance * 0.18);
    const targetSpeed = up ? state.baseSpeed * 1.25 : down ? state.baseSpeed * 0.72 : state.baseSpeed;
    state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 6);

    const move = (right ? 1 : 0) - (left ? 1 : 0);
    state.car.vx += (move * 310 - state.car.vx) * Math.min(1, dt * 12);
    state.car.x += state.car.vx * dt;

    const minX = BRIDGE_X + state.car.w / 2 + 6;
    const maxX = BRIDGE_X + BRIDGE_W - state.car.w / 2 - 6;
    if (state.car.x < minX) {
      state.car.x = minX;
      state.car.vx = 0;
    } else if (state.car.x > maxX) {
      state.car.x = maxX;
      state.car.vx = 0;
    }

    if (!state.car.onGround) {
      state.car.jumpZ += state.car.jumpVz * dt;
      state.car.jumpVz -= 1300 * dt;
      if (state.car.jumpZ <= 0) {
        state.car.jumpZ = 0;
        state.car.jumpVz = 0;
        state.car.onGround = true;
      }
    }

    const dy = state.speed * dt;
    state.scroll = (state.scroll + dy) % 64;
    state.distance += dy * 0.12;
    state.score = Math.floor(state.distance) + state.bonusScore;

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnObstacle();
      state.spawnTimer = Math.max(0.55, 1.35 - state.distance * 0.0008);
    }

    state.coinTimer -= dt;
    if (state.coinTimer <= 0) {
      spawnCoin();
      state.coinTimer = 0.8 + Math.random() * 0.9;
    }

    const carLeft = state.car.x - state.car.w * 0.42;
    const carRight = state.car.x + state.car.w * 0.42;
    const carTop = state.car.y - state.car.h * 0.4;
    const carBottom = state.car.y + state.car.h * 0.4;

    for (let i = state.obstacles.length - 1; i >= 0; i -= 1) {
      const o = state.obstacles[i];
      o.y += dy;

      if (o.y > HEIGHT + 120) {
        state.obstacles.splice(i, 1);
        continue;
      }

      if (state.car.jumpZ < 24) {
        const oLeft = o.type === "gap" ? o.x : o.x - o.w / 2;
        const oRight = o.type === "gap" ? o.x + o.w : o.x + o.w / 2;
        const oTop = o.type === "gap" ? o.y : o.y - o.h / 2;
        const oBottom = o.type === "gap" ? o.y + o.h : o.y + o.h / 2;

        if (carRight > oLeft && carLeft < oRight && carBottom > oTop && carTop < oBottom) {
          endGame(
            o.type === "gap"
              ? "You dropped into a missing bridge section. Press Space to jump!"
              : "You crashed into a bridge barrier!"
          );
          return;
        }
      }
    }

    for (let i = state.coins.length - 1; i >= 0; i -= 1) {
      const c = state.coins[i];
      c.y += dy;
      c.spin += dt * 5;
      if (c.y > HEIGHT + 40) {
        state.coins.splice(i, 1);
        continue;
      }
      const dx = c.x - state.car.x;
      const dyy = c.y - state.car.y;
      if (dx * dx + dyy * dyy < (c.r + 26) * (c.r + 26)) {
        state.bonusScore = (state.bonusScore || 0) + 50;
        spawnBurst(c.x, c.y, "#facc15", 10);
        state.coins.splice(i, 1);
      }
    }

    state.score = Math.floor(state.distance) + (state.bonusScore || 0);
    updateHud();
  }

  function drawWater() {
    const grad = ctx.createLinearGradient(0, 0, WIDTH, 0);
    grad.addColorStop(0, "#082f49");
    grad.addColorStop(0.5, "#0369a1");
    grad.addColorStop(1, "#082f49");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.strokeStyle = "rgba(186, 230, 253, 0.16)";
    ctx.lineWidth = 2;
    for (let y = -64 + (state.scroll % 64); y < HEIGHT + 64; y += 64) {
      for (let side = 0; side < 2; side += 1) {
        const baseX = side === 0 ? 20 : BRIDGE_X + BRIDGE_W + 18;
        ctx.beginPath();
        ctx.moveTo(baseX, y);
        ctx.quadraticCurveTo(baseX + 26, y - 8, baseX + 52, y);
        ctx.stroke();
      }
    }
  }

  function drawBridge() {
    // Bridge shadow on water
    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.fillRect(BRIDGE_X - 8, 0, BRIDGE_W + 24, HEIGHT);

    // Asphalt deck
    ctx.fillStyle = "#334155";
    ctx.fillRect(BRIDGE_X, 0, BRIDGE_W, HEIGHT);

    // Subtle deck planks
    ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
    for (let y = -64 + state.scroll; y < HEIGHT + 64; y += 64) {
      ctx.fillRect(BRIDGE_X, y, BRIDGE_W, 4);
    }

    // Lane dashes
    ctx.fillStyle = "rgba(241, 245, 249, 0.65)";
    for (let lane = 1; lane < LANE_COUNT; lane += 1) {
      const lx = BRIDGE_X + LANE_W * lane - 2;
      for (let y = -64 + state.scroll; y < HEIGHT + 64; y += 64) {
        ctx.fillRect(lx, y + 10, 4, 34);
      }
    }

    // Guardrails
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(BRIDGE_X - 10, 0, 10, HEIGHT);
    ctx.fillRect(BRIDGE_X + BRIDGE_W, 0, 10, HEIGHT);

    ctx.fillStyle = "#f97316";
    for (let y = -64 + state.scroll; y < HEIGHT + 64; y += 64) {
      ctx.fillRect(BRIDGE_X - 10, y + 6, 10, 14);
      ctx.fillRect(BRIDGE_X + BRIDGE_W, y + 6, 10, 14);
    }
  }

  function drawObstacles() {
    for (const o of state.obstacles) {
      if (o.type === "gap") {
        ctx.fillStyle = "#082f49";
        ctx.fillRect(o.x, o.y, o.w, o.h);
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 3;
        ctx.strokeRect(o.x + 1.5, o.y + 1.5, o.w - 3, o.h - 3);
      } else {
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
        ctx.fillRect(-o.w / 2 + 4, -o.h / 2 + 6, o.w, o.h);
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(-o.w / 2, -o.h / 2, o.w, o.h);
        ctx.fillStyle = "#fef2f2";
        for (let sx = -o.w / 2 + 6; sx < o.w / 2; sx += 18) {
          ctx.fillRect(sx, -o.h / 2, 8, o.h);
        }
        ctx.restore();
      }
    }
  }

  function drawCoins() {
    for (const c of state.coins) {
      const rx = Math.max(4, Math.abs(Math.cos(c.spin)) * c.r);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.fillStyle = "#facc15";
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, c.r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawCar() {
    const { x, y, w, h, jumpZ, vx } = state.car;
    const scale = 1 + jumpZ * 0.004;

    // Ground shadow
    ctx.save();
    ctx.translate(x + jumpZ * 0.15, y + 10);
    ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.55, h * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(x, y - jumpZ * 0.5);
    ctx.scale(scale, scale);
    ctx.rotate(vx * 0.0005);

    // Exhaust glow
    if (state.mode === "playing") {
      const flame = 8 + Math.sin(state.time * 40) * 4;
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.moveTo(-10, h / 2 - 2);
      ctx.lineTo(10, h / 2 - 2);
      ctx.lineTo(0, h / 2 + flame);
      ctx.closePath();
      ctx.fill();
    }

    // Car body
    ctx.fillStyle = "#38bdf8";
    roundRect(-w / 2, -h / 2, w, h, 10);
    ctx.fill();

    // Windshield
    ctx.fillStyle = "#0f172a";
    roundRect(-w / 2 + 6, -h / 2 + 16, w - 12, 20, 5);
    ctx.fill();

    // Racing stripe
    ctx.fillStyle = "#e0f2fe";
    ctx.fillRect(-4, -h / 2, 8, h);

    // Headlights
    ctx.fillStyle = "#fef08a";
    ctx.fillRect(-w / 2 + 5, -h / 2 + 2, 8, 5);
    ctx.fillRect(w / 2 - 13, -h / 2 + 2, 8, 5);

    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawParticles() {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function render() {
    ctx.save();
    if (state.shake > 0) {
      const sx = (Math.random() - 0.5) * state.shake;
      const sy = (Math.random() - 0.5) * state.shake;
      ctx.translate(sx, sy);
    }
    drawWater();
    drawBridge();
    drawObstacles();
    drawCoins();
    drawCar();
    drawParticles();
    ctx.restore();
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  window.addEventListener("keydown", (event) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(event.code)) {
      event.preventDefault();
    }
    keys.add(event.code);
    if (event.code === "Space") {
      tryJump();
    }
  });

  window.addEventListener("keyup", (event) => {
    keys.delete(event.code);
  });

  window.addEventListener("resize", resizeCanvas);
  startBtn.addEventListener("click", () => {
    state.bonusScore = 0;
    resetGame();
  });

  resizeCanvas();
  render();
  requestAnimationFrame(loop);
})();
