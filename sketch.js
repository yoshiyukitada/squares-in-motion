
const COLS = 5;
const ROWS = 6;

let cells = [];
let activeGroup = [];
let phase = "idle";
let phaseStart = 0;

const morphDuration = 1100;
const pauseDuration = 300;

let audioStarted = false;
let osc1, osc2, env, filter;

const notes = [
  130.81, 146.83, 164.81, 174.61,
  196.00, 220.00, 261.63, 293.66
];

function setup() {
  createCanvas(600, 720);
  noStroke();
  initialize();
}

function initialize() {
  cells = [];

  for (let i = 0; i < COLS * ROWS; i++) {
    cells.push({
      round: 0,
      visible: 1
    });
  }

  phase = "idle";
  activeGroup = [];
  phaseStart = millis();
}

function draw() {
  background(255);

  if (phase === "idle") chooseGroup();
  if (phase === "morph") updateMorph();

  if (phase === "pause" &&
      millis() - phaseStart > pauseDuration) {
    phase = "idle";
  }

  const cw = width / COLS;
  const ch = height / ROWS;

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {

      let i = r * COLS + c;
      let cell = cells[i];

      let shape = cell.round;
      let visibility = cell.visible;

      if (phase === "morph" && activeGroup.includes(i)) {
        let t = constrain(
          (millis() - phaseStart) / morphDuration,
          0, 1
        );

        let e = ease(t);

        shape = lerp(cell.from, cell.to, e);
        visibility = lerp(
          cell.visibleFrom,
          cell.visibleTo,
          e
        );
      }

      if (visibility > 0.01) {
        fill(0, 255 * visibility);

        const inset = 7;
        const size = min(cw, ch) - inset * 2;

        const cx = c * cw + cw / 2;
        const cy = r * ch + ch / 2;

        // 正方形から正円へ
        // 中間の変形形状は作らない
        if (shape < 0.5) {
          rectMode(CENTER);
          rect(cx, cy, size, size);
        } else {
          ellipseMode(CENTER);
          ellipse(cx, cy, size, size);
        }
      }
    }
  }
}

function chooseGroup() {

  let seed = floor(random(cells.length));
  let sr = floor(seed / COLS);
  let sc = seed % COLS;

  const shapes = [
    [[0,0]],
    [[0,0],[1,0]],
    [[0,0],[0,1]],
    [[0,0],[1,0],[2,0]],
    [[0,0],[0,1],[0,2]],
    [[0,0],[1,0],[0,1]],
    [[0,0],[1,0],[1,1]],
    [[0,0],[0,1],[1,1]],
    [[0,0],[1,0],[0,1],[1,1]],
    [[0,0],[1,0],[2,0],[3,0]],
    [[0,0],[0,1],[0,2],[0,3]]
  ];

  let selected = null;

  for (let shape of shuffle(shapes, true)) {
    let indices = [];
    let valid = true;
    let direction = floor(random(4));

    for (let [dx0, dy0] of shape) {
      let dx = dx0;
      let dy = dy0;

      if (direction === 1) [dx,dy] = [-dy,dx];
      if (direction === 2) [dx,dy] = [-dx,-dy];
      if (direction === 3) [dx,dy] = [dy,-dx];

      let x = sc + dx;
      let y = sr + dy;

      if (x < 0 || x >= COLS ||
          y < 0 || y >= ROWS) {
        valid = false;
        break;
      }

      let index = y * COLS + x;

      if (indices.includes(index)) {
        valid = false;
        break;
      }

      indices.push(index);
    }

    if (valid && indices.includes(seed)) {
      selected = indices;
      break;
    }
  }

  if (!selected) selected = [seed];

  activeGroup = selected;

  let action = random();

  for (let i of activeGroup) {
    let cell = cells[i];

    cell.from = cell.round;
    cell.to = 1 - cell.round;

    cell.visibleFrom = cell.visible;
    cell.visibleTo = cell.visible;

    if (action < 0.16) {
      cell.visibleTo = 0;
    }
    else if (action < 0.29) {
      cell.visibleTo = 1;
    }
  }

  playSound(activeGroup.length, action);

  phase = "morph";
  phaseStart = millis();
}

function updateMorph() {

  let t = constrain(
    (millis() - phaseStart) / morphDuration,
    0, 1
  );

  if (t >= 1) {
    for (let i of activeGroup) {
      let cell = cells[i];

      cell.round = cell.to;
      cell.visible = cell.visibleTo;
    }

    phase = "pause";
    phaseStart = millis();
  }
}

function ease(t) {
  return t < 0.5
    ? 4 * t * t * t
    : 1 - pow(-2 * t + 2, 3) / 2;
}

// SOUND

function startAudio() {
  if (audioStarted) return;

  userStartAudio();

  osc1 = new p5.Oscillator("sine");
  osc2 = new p5.Oscillator("triangle");
  env = new p5.Envelope();
  filter = new p5.LowPass();

  osc1.disconnect();
  osc2.disconnect();

  osc1.connect(filter);
  osc2.connect(filter);
  filter.connect();

  osc1.start();
  osc2.start();

  osc1.amp(0);
  osc2.amp(0);

  audioStarted = true;
}

function playSound(size, action) {
  if (!audioStarted) return;

  let base = random(notes);

  if (action < 0.16) base *= 0.5;

  osc1.freq(base / (size >= 4 ? 2 : 1));
  osc2.freq(base * 1.5);

  filter.freq(action < 0.16 ? 450 : 1100);

  env.setADSR(0.02, 0.2, 0, 0.6);
  env.setRange(action < 0.16 ? 0.07 : 0.12, 0);

  env.triggerAttack(osc1);
  env.triggerAttack(osc2);
}

function mousePressed() {
  startAudio();
}

function touchStarted() {
  startAudio();
  return false;
}

function keyPressed() {
  if (key === ' ') initialize();
}
