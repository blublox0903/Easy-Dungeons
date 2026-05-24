const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
const restartButton = document.getElementById("restart");
let audioCtx = null;

const world = {
  width: 2200,
  height: 540,
  gravity: 0.78,
  groundY: 455,
  cameraX: 0
};

const keys = new Set();
const spawn = { x: 90, y: world.groundY - 28 };
const player = {
  x: spawn.x,
  y: spawn.y,
  size: 28,
  vx: 0,
  vy: 0,
  speed: 5.2,
  jumpPower: 14.4,
  jumpsLeft: 2,
  onGround: false,
  alive: true,
  won: false
};

const platforms = [
  { x: 0, y: world.groundY, w: world.width, h: 90, ground: true }
];

const spikeTrap = {
  homeX: 248,
  x: 248,
  y: world.groundY,
  count: 5,
  size: 30,
  gap: 7,
  moveToX: 430,
  moved: false,
  armed: true,
  fake: false,
  flash: 0,
  wallX: 0,
  wallFrames: 0
};

const portal = { x: 2000, y: world.groundY - 86, baseY: world.groundY - 86, raisedY: world.groundY - 226, w: 62, h: 86, pulse: 0 };
const holeTrap = {
  triggerX: 650,
  x: 690,
  y: world.groundY,
  w: 190,
  smallActive: false,
  giantActive: false,
  giantFrames: 0,
  used: false,
  flash: 0
};
const chaseWall = {
  active: false,
  done: false,
  x: 1900,
  y: world.groundY - 116,
  w: 22,
  h: 116,
  speed: 9,
  stopX: 194,
  fakeSpikeX: 142,
  crushFrames: 0,
  skySpikeFrames: 0
};
const lavaTrap = {
  state: "idle",
  triggerUsed: false,
  countdownFrames: 180,
  lavaHeight: 0,
  targetHeight: 145,
  drainFrames: 0,
  message: "",
  lowerTouched: false,
  upperTouched: false,
  platforms: [
    { x: 0, y: world.groundY - 74, w: 76, h: 14, oneWay: true },
    { x: 0, y: world.groundY - 164, w: 76, h: 14, oneWay: true }
  ]
};
const chainsawTrap = {
  active: false,
  sprung: false,
  done: false,
  x: 650,
  radius: 58,
  y: world.groundY + 68,
  hiddenY: world.groundY + 68,
  targetY: world.groundY - 50,
  spin: 0
};
const missileTrap = {
  state: "idle",
  timer: 0,
  missiles: [],
  used: false
};
const portalTrap = {
  state: "idle",
  anvils: [],
  arrows: [],
  arrowCooldown: 0,
  used: false
};
const particles = [];

function resetGame() {
  document.body.className = "";
  Object.assign(player, {
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    jumpsLeft: 2,
    onGround: false,
    alive: true,
    won: false
  });
  spikeTrap.x = spikeTrap.homeX;
  spikeTrap.moved = false;
  spikeTrap.armed = true;
  spikeTrap.fake = false;
  spikeTrap.flash = 0;
  spikeTrap.wallX = 0;
  spikeTrap.wallFrames = 0;
  holeTrap.smallActive = false;
  holeTrap.giantActive = false;
  holeTrap.giantFrames = 0;
  holeTrap.used = false;
  holeTrap.flash = 0;
  chaseWall.active = false;
  chaseWall.done = false;
  chaseWall.x = 1900;
  chaseWall.crushFrames = 0;
  chaseWall.skySpikeFrames = 0;
  lavaTrap.state = "idle";
  lavaTrap.triggerUsed = false;
  lavaTrap.countdownFrames = 180;
  lavaTrap.lavaHeight = 0;
  lavaTrap.drainFrames = 0;
  lavaTrap.message = "";
  lavaTrap.lowerTouched = false;
  lavaTrap.upperTouched = false;
  chainsawTrap.active = false;
  chainsawTrap.sprung = false;
  chainsawTrap.done = false;
  chainsawTrap.y = chainsawTrap.hiddenY;
  chainsawTrap.spin = 0;
  missileTrap.state = "idle";
  missileTrap.timer = 0;
  missileTrap.missiles.length = 0;
  missileTrap.used = false;
  portal.y = portal.baseY;
  portalTrap.state = "idle";
  portalTrap.anvils.length = 0;
  portalTrap.arrows.length = 0;
  portalTrap.arrowCooldown = 0;
  portalTrap.used = false;
  world.cameraX = 0;
  particles.length = 0;
  statusEl.textContent = "WASD / arrows to move. Double jump with W, Up, or Space.";
}

function ensureAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
}

function playDeathJingle() {
  if (!audioCtx) return;

  const now = audioCtx.currentTime;
  const notes = [
    [392, 0.00, 0.10],
    [466, 0.11, 0.10],
    [523, 0.22, 0.12],
    [622, 0.36, 0.12],
    [587, 0.52, 0.16],
    [392, 0.72, 0.22]
  ];

  for (const [freq, start, duration] of notes) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(freq, now + start);
    gain.gain.setValueAtTime(0, now + start);
    gain.gain.linearRampToValueAtTime(0.09, now + start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + start + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now + start);
    osc.stop(now + start + duration + 0.03);
  }
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function getSpikeRects() {
  const rects = [];
  const pitch = spikeTrap.size + spikeTrap.gap;
  for (let i = 0; i < spikeTrap.count; i += 1) {
    rects.push({
      x: spikeTrap.x + i * pitch + 3,
      y: spikeTrap.y - spikeTrap.size + 5,
      w: spikeTrap.size - 6,
      h: spikeTrap.size - 5
    });
  }
  return rects;
}

function jump() {
  if (!player.alive || player.won || player.jumpsLeft <= 0) return;
  player.vy = -player.jumpPower;
  player.jumpsLeft -= 1;
  player.onGround = false;
}

function keyIsLeft() {
  return keys.has("a") || keys.has("arrowleft");
}

function keyIsRight() {
  return keys.has("d") || keys.has("arrowright");
}

function moveTrapToPermanentSpot() {
  if (!spikeTrap.armed || spikeTrap.moved) return;
  const totalWidth = spikeTrap.count * spikeTrap.size + (spikeTrap.count - 1) * spikeTrap.gap;
  const triggerX = spikeTrap.homeX + totalWidth * (2 / 3);
  const hasCrossedTrigger = player.x + player.size > triggerX;
  const isAirborneAboveTrap = player.y + player.size < world.groundY - 4;

  if (!hasCrossedTrigger || !isAirborneAboveTrap) return;

  spikeTrap.x = spikeTrap.moveToX;
  spikeTrap.moved = true;
  spikeTrap.flash = 18;
  spikeTrap.wallX = spikeTrap.x - 18;
  spikeTrap.wallFrames = 120;
  statusEl.textContent = "The spikes moved to their permanent spot. Classic.";
}

function getActiveGroundHoles() {
  if (holeTrap.giantActive) {
    return [{ x: -200, w: world.width + 400 }];
  }
  if (holeTrap.smallActive) {
    return [{ x: holeTrap.x, w: holeTrap.w }];
  }
  return [];
}

function horizontalOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x;
}

function groundExistsUnder(body) {
  for (const hole of getActiveGroundHoles()) {
    if (horizontalOverlap(body, { x: hole.x, y: world.groundY, w: hole.w, h: 90 })) {
      return false;
    }
  }
  return true;
}

function updateHoleTrap() {
  if (holeTrap.used) return;

  if (!holeTrap.smallActive && !holeTrap.giantActive && player.x + player.size > holeTrap.triggerX) {
    holeTrap.smallActive = true;
    holeTrap.flash = 18;
    statusEl.textContent = "A hole appeared.";
  }

  const escapedSmallHole = holeTrap.smallActive && player.x > holeTrap.x + holeTrap.w + 10;
  if (escapedSmallHole) {
    holeTrap.smallActive = false;
    holeTrap.giantActive = true;
    holeTrap.giantFrames = 90;
    holeTrap.flash = 28;
    player.jumpsLeft = 2;
    player.onGround = false;
    statusEl.textContent = "The whole ground vanished. You have two jumps.";
  }
}

function updateGiantHoleTimer() {
  if (!holeTrap.giantActive) return;

  holeTrap.giantFrames -= 1;
  if (holeTrap.giantFrames <= 0) {
    holeTrap.giantActive = false;
    holeTrap.used = true;
    holeTrap.flash = 16;
    startChaseWall();
  }
}

function startChaseWall() {
  if (chaseWall.done || chaseWall.active) return;

  chaseWall.active = true;
  spikeTrap.fake = true;
  chaseWall.x = 1900;
  chaseWall.crushFrames = 0;
  chaseWall.skySpikeFrames = 0;
  statusEl.textContent = "The ground came back. Now run.";
}

function resolveSpikeWall() {
  if (spikeTrap.wallFrames <= 0) return;

  const wall = {
    x: spikeTrap.wallX,
    y: world.groundY - 168,
    w: 14,
    h: 168
  };
  const body = { x: player.x, y: player.y, w: player.size, h: player.size };
  if (!rectsOverlap(body, wall)) return;

  if (player.vx < 0) {
    player.x = wall.x + wall.w;
  } else if (player.vx > 0) {
    player.x = wall.x - player.size;
  }
  player.vx = 0;
}

function updateChaseWall() {
  if (!chaseWall.active) return;

  if (chaseWall.x > chaseWall.stopX) {
    chaseWall.x = Math.max(chaseWall.stopX, chaseWall.x - chaseWall.speed);
  } else {
    chaseWall.crushFrames += 1;
    if (chaseWall.crushFrames >= 180) {
      chaseWall.active = false;
      chaseWall.done = true;
      spikeTrap.fake = false;
      statusEl.textContent = "The wall vanished.";
    }
  }

  const tryingToJumpOver =
    chaseWall.x < 1700 &&
    player.y + player.size < chaseWall.y + 22 &&
    player.x + player.size > chaseWall.x - 52 &&
    player.x < chaseWall.x + chaseWall.w + 92;

  if (tryingToJumpOver && chaseWall.skySpikeFrames <= 0) {
    chaseWall.skySpikeFrames = 160;
    statusEl.textContent = "The sky has spikes now.";
  }

  chaseWall.skySpikeFrames = Math.max(0, chaseWall.skySpikeFrames - 1);
}

function updateLavaTrap() {
  if (lavaTrap.state === "idle" && chaseWall.done && !lavaTrap.triggerUsed) {
    const totalWidth = spikeTrap.count * spikeTrap.size + (spikeTrap.count - 1) * spikeTrap.gap;
    const spikeRight = spikeTrap.x + totalWidth;
    const clearedSpikesAgain = player.x > spikeRight + 8 && player.y + player.size < world.groundY - 4;
    if (clearedSpikesAgain) {
      lavaTrap.state = "countdown";
      lavaTrap.triggerUsed = true;
      lavaTrap.countdownFrames = 180;
      lavaTrap.message = "Lava Incoming In: 3";
      statusEl.textContent = "Lava incoming.";
    }
  }

  if (lavaTrap.state === "countdown") {
    lavaTrap.countdownFrames -= 1;
    const secondsLeft = Math.max(0, Math.ceil(lavaTrap.countdownFrames / 60));
    lavaTrap.message = `Lava Incoming In: ${secondsLeft}`;
    if (lavaTrap.countdownFrames <= 0) {
      lavaTrap.state = "rising";
      lavaTrap.message = "Lava Incoming In: 0";
    }
  } else if (lavaTrap.state === "rising") {
    lavaTrap.lavaHeight = Math.min(lavaTrap.targetHeight, lavaTrap.lavaHeight + 1.35);
    if (lavaTrap.lavaHeight >= lavaTrap.targetHeight) {
      lavaTrap.state = "draining";
      lavaTrap.drainFrames = 180;
      lavaTrap.message = "";
    }
  } else if (lavaTrap.state === "draining") {
    lavaTrap.drainFrames -= 1;
    lavaTrap.lavaHeight = Math.max(0, lavaTrap.lavaHeight - lavaTrap.targetHeight / 180);
    if (lavaTrap.drainFrames <= 0) {
      lavaTrap.state = "done";
      lavaTrap.lavaHeight = 0;
      lavaTrap.message = "";
      statusEl.textContent = "The lava drained away.";
    }
  }

  if (lavaTrap.lavaHeight > 0) {
    const lavaTop = world.groundY - lavaTrap.lavaHeight;
    const body = { x: player.x + 3, y: player.y + 3, w: player.size - 6, h: player.size - 6 };
    if (body.y + body.h > lavaTop) {
      killPlayer();
    }
  }

  if (lavaTrap.upperTouched) {
    const body = { x: player.x + 3, y: player.y + 3, w: player.size - 6, h: player.size - 6 };
    const leftWallSpikes = { x: 0, y: world.groundY - 210, w: 32, h: 130 };
    if (rectsOverlap(body, leftWallSpikes)) {
      killPlayer();
    }
  }
}

function updateChainsawTrap() {
  if (chainsawTrap.done) return;

  const totalWidth = spikeTrap.count * spikeTrap.size + (spikeTrap.count - 1) * spikeTrap.gap;
  const spikeRight = spikeTrap.x + totalWidth;
  if (!chainsawTrap.active && lavaTrap.state === "done" && player.x > spikeRight + 16) {
    chainsawTrap.active = true;
  }

  if (chainsawTrap.active && !chainsawTrap.sprung && player.x + player.size > chainsawTrap.x - chainsawTrap.radius + 10) {
    chainsawTrap.sprung = true;
    statusEl.textContent = "Surprise chainsaw.";
  }

  if (chainsawTrap.sprung) {
    chainsawTrap.y = Math.max(chainsawTrap.targetY, chainsawTrap.y - 14);
    chainsawTrap.spin += 0.35;

    const dx = player.x + player.size / 2 - chainsawTrap.x;
    const dy = player.y + player.size / 2 - chainsawTrap.y;
    const hitDistance = chainsawTrap.radius + player.size * 0.36;
    if (dx * dx + dy * dy < hitDistance * hitDistance) {
      killPlayer();
    }

    if (player.x > chainsawTrap.x + chainsawTrap.radius + 80) {
      chainsawTrap.done = true;
    }
  }
}

function launchMissiles() {
  const startX = world.cameraX + canvas.width + 95;
  const gapTop = world.groundY - 210;
  const gapBottom = world.groundY - 118;
  missileTrap.missiles = [];

  for (let y = 38; y < world.groundY - 24; y += 34) {
    const inGap = y > gapTop && y < gapBottom;
    if (!inGap) {
      missileTrap.missiles.push({
        x: startX + (y % 68 === 0 ? 46 : 0),
        y,
        w: 92,
        h: 20,
        speed: 8.7
      });
    }
  }
}

function updateMissileTrap() {
  if (missileTrap.used) return;

  if (missileTrap.state === "idle" && chainsawTrap.done) {
    missileTrap.state = "delay";
    missileTrap.timer = 30;
  }

  if (missileTrap.state === "delay") {
    missileTrap.timer -= 1;
    if (missileTrap.timer <= 0) {
      missileTrap.state = "warning";
      missileTrap.timer = 30;
      statusEl.textContent = "!";
    }
  } else if (missileTrap.state === "warning") {
    missileTrap.timer -= 1;
    if (missileTrap.timer <= 0) {
      missileTrap.state = "firing";
      launchMissiles();
      statusEl.textContent = "Missiles incoming.";
    }
  } else if (missileTrap.state === "firing") {
    const body = { x: player.x + 3, y: player.y + 3, w: player.size - 6, h: player.size - 6 };
    for (const missile of missileTrap.missiles) {
      missile.x -= missile.speed;
      if (rectsOverlap(body, missile)) {
        killPlayer();
      }
    }
    missileTrap.missiles = missileTrap.missiles.filter((missile) => missile.x + missile.w > world.cameraX - 140);
    if (missileTrap.missiles.length === 0) {
      missileTrap.state = "done";
      missileTrap.used = true;
      statusEl.textContent = "Missiles dodged.";
    }
  }
}

function dropAnvils() {
  portalTrap.anvils = [
    { x: portal.x - 210, y: -120, w: 52, h: 42, vy: 0, landed: false },
    { x: portal.x - 132, y: -190, w: 52, h: 42, vy: 0, landed: false },
    { x: portal.x - 54, y: -150, w: 52, h: 42, vy: 0, landed: false }
  ];
}

function shootPortalArrows() {
  portalTrap.arrows.push(
    { x: portal.x + 6, y: world.groundY + 8, w: 12, h: 42, vx: 0, vy: -4.3, fromGround: true },
    { x: world.cameraX + canvas.width + 30, y: portal.y + 66, w: 48, h: 12, vx: -5.1, vy: 0, fromGround: false }
  );
}

function updatePortalTrap() {
  if (portalTrap.used) return;

  const body = { x: player.x + 3, y: player.y + 3, w: player.size - 6, h: player.size - 6 };

  if (portalTrap.state === "idle" && missileTrap.used && player.x > portal.x - 330) {
    portalTrap.state = "anvils";
    dropAnvils();
    statusEl.textContent = "Look up.";
  }

  if (portalTrap.state === "anvils") {
    let allLanded = true;
    for (const anvil of portalTrap.anvils) {
      anvil.vy += 0.55;
      anvil.y += anvil.vy;
      if (anvil.y + anvil.h < world.groundY) {
        allLanded = false;
      } else {
        anvil.y = world.groundY - anvil.h;
        anvil.vy = 0;
        anvil.landed = true;
      }
      if (!anvil.landed && anvil.vy > 1 && rectsOverlap(body, anvil)) {
        killPlayer();
      }
    }

    if (allLanded && player.x > portal.x - 110) {
      portalTrap.state = "raised";
      portal.y = portal.raisedY;
      statusEl.textContent = "The portal moved.";
    }
  }

  if (portalTrap.state === "raised") {
    const underPortal =
      player.x + player.size > portal.x - 18 &&
      player.x < portal.x + portal.w + 18 &&
      player.y > portal.y + portal.h - 8;

    if (underPortal) {
      portalTrap.state = "arrows";
      portalTrap.arrowCooldown = 1;
      statusEl.textContent = "Arrows!";
    }
  }

  if (portalTrap.state === "arrows") {
    portalTrap.arrowCooldown -= 1;
    if (portalTrap.arrowCooldown <= 0) {
      shootPortalArrows();
      portalTrap.arrowCooldown = 70;
    }

    for (const arrow of portalTrap.arrows) {
      arrow.x += arrow.vx;
      arrow.y += arrow.vy;
      if (rectsOverlap(body, arrow)) {
        killPlayer();
      }
    }
    portalTrap.arrows = portalTrap.arrows.filter((arrow) => arrow.y + arrow.h > -30 && arrow.x + arrow.w > world.cameraX - 60);
  }
}

function resolveChaseWall() {
  if (!chaseWall.active) return;

  const wall = { x: chaseWall.x, y: chaseWall.y, w: chaseWall.w, h: chaseWall.h };
  const body = { x: player.x, y: player.y, w: player.size, h: player.size };

  if (rectsOverlap(body, wall)) {
    if (player.x < chaseWall.x) {
      player.x = chaseWall.x - player.size;
    } else {
      player.x = chaseWall.x + chaseWall.w;
    }
    player.vx = Math.min(player.vx, 0);
  }

  if (chaseWall.skySpikeFrames > 0) {
    const topSpikes = { x: 0, y: 0, w: world.width, h: chaseWall.y - 20 };
    const updatedBody = { x: player.x, y: player.y, w: player.size, h: player.size };
    if (rectsOverlap(updatedBody, topSpikes)) {
      killPlayer();
    }
  }
}

function resolvePlatforms(prevY) {
  player.onGround = false;
  const body = { x: player.x, y: player.y, w: player.size, h: player.size };
  const activePlatforms = platforms.slice();
  if (lavaTrap.state !== "idle" && lavaTrap.state !== "done") {
    activePlatforms.push(lavaTrap.platforms[0]);
    if (lavaTrap.lowerTouched) {
      activePlatforms.push(lavaTrap.platforms[1]);
    }
  }
  for (const anvil of portalTrap.anvils) {
    if (anvil.landed) {
      activePlatforms.push(anvil);
    }
  }

  for (const platform of activePlatforms) {
    if (platform.ground && !groundExistsUnder(body)) continue;
    if (!platform.ground && holeTrap.giantActive) continue;
    if (!rectsOverlap(body, platform)) continue;

    const wasAbove = prevY + player.size <= platform.y;
    if (player.vy >= 0 && wasAbove) {
      player.y = platform.y - player.size;
      player.vy = 0;
      player.onGround = true;
      player.jumpsLeft = 2;
      if (platform === lavaTrap.platforms[0]) {
        lavaTrap.lowerTouched = true;
      }
      if (platform === lavaTrap.platforms[1]) {
        lavaTrap.upperTouched = true;
      }
    }
  }
}

function killPlayer() {
  if (!player.alive) return;
  player.alive = false;
  document.body.className = "is-dead";
  player.vx = 0;
  player.vy = -8;
  statusEl.textContent = "Oof. Press Restart or R.";
  playDeathJingle();
  for (let i = 0; i < 28; i += 1) {
    particles.push({
      x: player.x + player.size / 2,
      y: player.y + player.size / 2,
      vx: Math.cos(i) * (2 + Math.random() * 4),
      vy: Math.sin(i) * (2 + Math.random() * 4),
      life: 28 + Math.random() * 18
    });
  }
}

function update() {
  if (player.alive && !player.won) {
    const left = keyIsLeft();
    const right = keyIsRight();
    player.vx = (right ? player.speed : 0) - (left ? player.speed : 0);

    const prevY = player.y;
    player.x += player.vx;
    player.x = Math.max(0, Math.min(world.width - player.size, player.x));
    player.y += player.vy;
    player.vy += world.gravity;

    moveTrapToPermanentSpot();
    updateHoleTrap();
    resolveSpikeWall();
    updateChaseWall();
    resolveChaseWall();
    updateLavaTrap();
    updateChainsawTrap();
    updateMissileTrap();
    updatePortalTrap();
    resolvePlatforms(prevY);
    updateGiantHoleTimer();

    if (player.y > world.height + 80) {
      killPlayer();
    }

    const body = { x: player.x + 3, y: player.y + 3, w: player.size - 6, h: player.size - 6 };
    if (!spikeTrap.fake) {
      for (const spike of getSpikeRects()) {
        if (rectsOverlap(body, spike)) {
          killPlayer();
        }
      }
    }

    if (rectsOverlap(body, portal)) {
      player.won = true;
      statusEl.textContent = "U Won!";
    }
  } else if (!player.alive) {
    player.y += player.vy;
    player.vy += world.gravity;
  }

  spikeTrap.flash = Math.max(0, spikeTrap.flash - 1);
  spikeTrap.wallFrames = Math.max(0, spikeTrap.wallFrames - 1);
  holeTrap.flash = Math.max(0, holeTrap.flash - 1);
  portal.pulse += 0.05;
  world.cameraX += (player.x - canvas.width * 0.38 - world.cameraX) * 0.08;
  world.cameraX = Math.max(0, Math.min(world.width - canvas.width, world.cameraX));

  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.24;
    p.life -= 1;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function drawGroundPattern(x, y, w, h) {
  ctx.fillStyle = "#5b351c";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#2d180c";
  ctx.lineWidth = 2;
  for (let row = y; row < y + h; row += 24) {
    const offset = ((row - y) / 24) % 2 === 0 ? 0 : 32;
    for (let col = x - offset; col < x + w; col += 64) {
      ctx.strokeRect(col, row, 64, 24);
    }
  }
}

function drawPlatform(platform) {
  if (!platform.ground) {
    drawGroundPattern(platform.x, platform.y, platform.w, platform.h);
    return;
  }

  const holes = getActiveGroundHoles();
  if (holes.length === 0) {
    drawGroundPattern(platform.x, platform.y, platform.w, platform.h);
    return;
  }

  let cursor = platform.x;
  for (const hole of holes) {
    const holeStart = Math.max(platform.x, hole.x);
    const holeEnd = Math.min(platform.x + platform.w, hole.x + hole.w);
    if (holeStart > cursor) {
      drawGroundPattern(cursor, platform.y, holeStart - cursor, platform.h);
    }
    cursor = Math.max(cursor, holeEnd);
  }
  if (cursor < platform.x + platform.w) {
    drawGroundPattern(cursor, platform.y, platform.x + platform.w - cursor, platform.h);
  }
}

function drawHoleTrap() {
  if (!holeTrap.smallActive && !holeTrap.giantActive && holeTrap.flash <= 0) return;

  const holes = getActiveGroundHoles();
  ctx.save();
  ctx.lineWidth = holeTrap.giantActive ? 5 : 3;
  ctx.strokeStyle = holeTrap.flash > 0 ? "#fff" : "#555";
  ctx.fillStyle = "#000";

  for (const hole of holes) {
    const x = hole.x;
    const w = hole.w;
    ctx.fillRect(x, world.groundY - 2, w, world.height - world.groundY + 10);
    ctx.beginPath();
    ctx.moveTo(x, world.groundY);
    ctx.lineTo(x + w, world.groundY);
    ctx.stroke();
    if (!holeTrap.giantActive) {
      ctx.beginPath();
      ctx.moveTo(x, world.groundY);
      ctx.lineTo(x - 12, world.groundY + 18);
      ctx.moveTo(x + w, world.groundY);
      ctx.lineTo(x + w + 12, world.groundY + 18);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSpikes() {
  const pitch = spikeTrap.size + spikeTrap.gap;
  ctx.lineWidth = 2;
  for (let i = 0; i < spikeTrap.count; i += 1) {
    const x = spikeTrap.x + i * pitch;
    ctx.beginPath();
    ctx.moveTo(x, spikeTrap.y);
    ctx.lineTo(x + spikeTrap.size / 2, spikeTrap.y - spikeTrap.size);
    ctx.lineTo(x + spikeTrap.size, spikeTrap.y);
    ctx.closePath();
    ctx.fillStyle = spikeTrap.flash > 0 ? "#fff" : "#242424";
    ctx.strokeStyle = "#dcdcdc";
    ctx.fill();
    ctx.stroke();
  }
}

function drawSpikeWall() {
  if (spikeTrap.wallFrames <= 0) return;

  const alpha = Math.min(1, spikeTrap.wallFrames / 30);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#8b5a2b";
  ctx.fillRect(spikeTrap.wallX, world.groundY - 168, 14, 168);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2;
  ctx.strokeRect(spikeTrap.wallX, world.groundY - 168, 14, 168);
  ctx.restore();
}

function drawTriangleSpike(x, y, size, pointsDown = false) {
  ctx.beginPath();
  if (pointsDown) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + size, y);
    ctx.lineTo(x + size / 2, y + size);
  } else {
    ctx.moveTo(x, y + size);
    ctx.lineTo(x + size / 2, y);
    ctx.lineTo(x + size, y + size);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawChaseWall() {
  if (!chaseWall.active) return;

  ctx.save();
  ctx.fillStyle = "#6a4023";
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 3;
  ctx.fillRect(chaseWall.x, chaseWall.y, chaseWall.w, chaseWall.h);
  ctx.strokeRect(chaseWall.x, chaseWall.y, chaseWall.w, chaseWall.h);

  ctx.strokeStyle = "#dcdcdc";
  ctx.fillStyle = "#232323";
  for (let y = chaseWall.y + 8; y < world.groundY - 10; y += 26) {
    drawTriangleSpike(chaseWall.fakeSpikeX, y, 24, false);
  }

  if (chaseWall.skySpikeFrames > 0) {
    ctx.fillStyle = "#242424";
    ctx.strokeStyle = "#fff";
    for (let y = 0; y < chaseWall.y - 20; y += 26) {
      for (let x = world.cameraX - 40; x < world.cameraX + canvas.width + 40; x += 28) {
        drawTriangleSpike(x, y, 26, true);
      }
    }
  }

  if (chaseWall.crushFrames > 0) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    ctx.fillRect(chaseWall.fakeSpikeX, world.groundY - 3, chaseWall.x - chaseWall.fakeSpikeX, 3);
  }
  ctx.restore();
}

function drawLavaPlatforms() {
  if (lavaTrap.state === "idle" || lavaTrap.state === "done") return;

  ctx.save();
  ctx.fillStyle = "#5b351c";
  ctx.strokeStyle = "#f0f0f0";
  ctx.lineWidth = 2;

  const visiblePlatforms = [lavaTrap.platforms[0]];
  if (lavaTrap.lowerTouched) {
    visiblePlatforms.push(lavaTrap.platforms[1]);
  }

  for (const platform of visiblePlatforms) {
    ctx.fillRect(platform.x, platform.y, platform.w, platform.h);
    ctx.strokeRect(platform.x, platform.y, platform.w, platform.h);
    ctx.strokeStyle = "#2d180c";
    for (let x = platform.x + 12; x < platform.x + platform.w; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, platform.y);
      ctx.lineTo(x - 8, platform.y + platform.h);
      ctx.stroke();
    }
    ctx.strokeStyle = "#f0f0f0";
  }

  if (lavaTrap.upperTouched) {
    ctx.fillStyle = "#242424";
    ctx.strokeStyle = "#fff";
    for (let y = world.groundY - 210; y < world.groundY - 86; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(28, y + 11);
      ctx.lineTo(0, y + 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawLava() {
  if (lavaTrap.lavaHeight <= 0) return;

  const lavaTop = world.groundY - lavaTrap.lavaHeight;
  ctx.save();
  ctx.fillStyle = "#c21f0a";
  ctx.fillRect(world.cameraX, lavaTop, canvas.width, world.height - lavaTop);
  ctx.fillStyle = "#ff7b22";
  for (let x = world.cameraX - 20; x < world.cameraX + canvas.width + 40; x += 46) {
    const wave = Math.sin((x + lavaTrap.lavaHeight * 6) * 0.035) * 5;
    ctx.fillRect(x, lavaTop + wave, 30, 6);
  }
  ctx.restore();
}

function drawChainsawTrap() {
  if (!chainsawTrap.sprung) return;

  ctx.save();
  ctx.translate(chainsawTrap.x, chainsawTrap.y);
  ctx.rotate(chainsawTrap.spin);
  ctx.fillStyle = "#c9c9c9";
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 3;

  const teeth = 18;
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i += 1) {
    const angle = (Math.PI * 2 * i) / (teeth * 2);
    const radius = i % 2 === 0 ? chainsawTrap.radius : chainsawTrap.radius - 13;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#1d1d1d";
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawMissileTrap() {
  ctx.save();

  if (missileTrap.state === "warning") {
    ctx.fillStyle = "#ff1c1c";
    ctx.textAlign = "center";
    ctx.font = "900 58px Arial";
    ctx.fillText("!", world.cameraX + canvas.width - 78, 118);
    ctx.textAlign = "start";
  }

  for (const missile of missileTrap.missiles) {
    ctx.fillStyle = "#cfcfcf";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(missile.x, missile.y);
    ctx.lineTo(missile.x + missile.w - 18, missile.y);
    ctx.lineTo(missile.x + missile.w, missile.y + missile.h / 2);
    ctx.lineTo(missile.x + missile.w - 18, missile.y + missile.h);
    ctx.lineTo(missile.x, missile.y + missile.h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ff3a16";
    ctx.beginPath();
    ctx.moveTo(missile.x, missile.y + 2);
    ctx.lineTo(missile.x - 30, missile.y + missile.h / 2);
    ctx.lineTo(missile.x, missile.y + missile.h - 2);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawPortalTrap() {
  ctx.save();

  for (const anvil of portalTrap.anvils) {
    ctx.fillStyle = "#555";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.fillRect(anvil.x, anvil.y + 12, anvil.w, anvil.h - 12);
    ctx.strokeRect(anvil.x, anvil.y + 12, anvil.w, anvil.h - 12);
    ctx.fillRect(anvil.x + 10, anvil.y, anvil.w - 20, 16);
    ctx.strokeRect(anvil.x + 10, anvil.y, anvil.w - 20, 16);
    ctx.fillRect(anvil.x - 6, anvil.y + anvil.h - 10, anvil.w + 12, 10);
    ctx.strokeRect(anvil.x - 6, anvil.y + anvil.h - 10, anvil.w + 12, 10);
  }

  for (const arrow of portalTrap.arrows) {
    ctx.fillStyle = "#d8d8d8";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (arrow.fromGround) {
      ctx.moveTo(arrow.x + arrow.w / 2, arrow.y);
      ctx.lineTo(arrow.x + arrow.w, arrow.y + 18);
      ctx.lineTo(arrow.x + arrow.w * 0.66, arrow.y + 18);
      ctx.lineTo(arrow.x + arrow.w * 0.66, arrow.y + arrow.h);
      ctx.lineTo(arrow.x + arrow.w * 0.34, arrow.y + arrow.h);
      ctx.lineTo(arrow.x + arrow.w * 0.34, arrow.y + 18);
      ctx.lineTo(arrow.x, arrow.y + 18);
    } else {
      ctx.moveTo(arrow.x, arrow.y + arrow.h / 2);
      ctx.lineTo(arrow.x + 18, arrow.y);
      ctx.lineTo(arrow.x + 18, arrow.y + arrow.h * 0.32);
      ctx.lineTo(arrow.x + arrow.w, arrow.y + arrow.h * 0.32);
      ctx.lineTo(arrow.x + arrow.w, arrow.y + arrow.h * 0.68);
      ctx.lineTo(arrow.x + 18, arrow.y + arrow.h * 0.68);
      ctx.lineTo(arrow.x + 18, arrow.y + arrow.h);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!player.alive) {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#000";
    ctx.textAlign = "center";
    ctx.font = "700 34px Arial";
    ctx.fillText("YOU DIED", canvas.width / 2, 210);
    ctx.font = "18px Arial";
    ctx.fillText("Press R to restart", canvas.width / 2, 270);
    ctx.textAlign = "start";
    return;
  }

  ctx.save();
  ctx.translate(-world.cameraX, 0);

  ctx.fillStyle = "#030303";
  for (const platform of platforms) {
    drawPlatform(platform);
  }

  ctx.fillStyle = "#181818";
  ctx.fillRect(spawn.x - 12, world.groundY - 3, 52, 3);

  drawHoleTrap();
  drawSpikeWall();
  drawSpikes();
  drawChaseWall();
  drawLavaPlatforms();
  drawChainsawTrap();
  drawMissileTrap();
  drawPortalTrap();

  const portalGlow = 0.5 + Math.sin(portal.pulse) * 0.25;
  ctx.save();
  ctx.translate(portal.x + portal.w / 2, portal.y + portal.h / 2);
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.72 + portalGlow * 0.28})`;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 0, portal.w / 2, portal.h / 2, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(120, 210, 255, ${0.35 + portalGlow * 0.35})`;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.ellipse(0, 0, portal.w / 2 + 7, portal.h / 2 + 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(20, 20, 20, 0.7)";
  ctx.beginPath();
  ctx.ellipse(0, 0, portal.w / 2 - 8, portal.h / 2 - 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = player.alive ? "#fff" : "#777";
  ctx.fillRect(player.x, player.y, player.size, player.size);
  ctx.strokeStyle = "#111";
  ctx.strokeRect(player.x + 4, player.y + 4, player.size - 8, player.size - 8);

  ctx.fillStyle = "#fff";
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / 42);
    ctx.fillRect(p.x, p.y, 4, 4);
  }
  ctx.globalAlpha = 1;

  drawLava();

  ctx.restore();

  ctx.fillStyle = "#bfbfbf";
  ctx.font = "13px Arial";
  ctx.fillText(`Jumps: ${player.jumpsLeft}`, 16, canvas.height - 18);

  if (lavaTrap.message) {
    ctx.fillStyle = "#ff2020";
    ctx.textAlign = "center";
    ctx.font = "700 30px Arial";
    ctx.fillText(lavaTrap.message, canvas.width / 2, 76);
    ctx.textAlign = "start";
  }

  if (player.won) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.font = "700 36px Arial";
    ctx.fillText("U Won!", canvas.width / 2, canvas.height / 2);
    ctx.textAlign = "start";
  }
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  ensureAudio();
  if (["arrowleft", "arrowright", "arrowup", "arrowdown", " ", "w", "a", "s", "d", "r"].includes(key)) {
    event.preventDefault();
  }
  if ((key === "w" || key === "arrowup" || key === " ") && !keys.has(key)) {
    jump();
  }
  if (key === "r") {
    resetGame();
  }
  keys.add(key);
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

restartButton.addEventListener("click", resetGame);
restartButton.addEventListener("pointerdown", ensureAudio);

resetGame();
loop();
