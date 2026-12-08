// Floodlight Five — boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between four screens: title, play, paused and full time.
//
// ?seed=N fixes the crowd, the bounces and the AI's choices. ?shot=cover|goal|play|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_PASS, EVENT_SAVE, EVENT_WHISTLE, startMatch, step } from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, ACTION_SWITCH, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and goals.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    startMatch(world);
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.whistle();
    announce('Kickoff. Azure versus Crimson, two minutes on the clock.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const line = `Azure ${world.score[0]} – ${world.score[1]} Crimson`;
    if (world.score[0] > world.score[1]) {
      best = line;
      saveBest(best);
    }
    announce(`Full time. ${line}.`);
  }

  function playSounds(events) {
    if (events & EVENT_KICK) audio.kick();
    if (events & EVENT_PASS) audio.pass();
    if (events & EVENT_SAVE) audio.pass();
    if (events & EVENT_GOAL) {
      audio.cheer();
      audio.whistle();
    }
    if (events & EVENT_FULLTIME) audio.whistle(true);
    else if (events & EVENT_WHISTLE) audio.whistle();
  }

  function handleActions(actions) {
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.click();
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function stepGame(actions, click) {
    if (screen === SCREEN_TITLE) {
      step(world, STEP, null); // the demo match plays behind the title
      return;
    }
    const dir = input.direction();
    const human = {
      dir,
      sprint: input.sprinting(),
      shoot: Boolean(actions & ACTION_SHOOT),
      pass: Boolean(actions & ACTION_PASS),
      click,
      switch: Boolean(actions & ACTION_SWITCH),
    };
    if (click && world.ball.owner === world.active) {
      // A click while carrying the ball passes toward that point.
      human.pass = true;
    }
    const events = step(world, STEP, human);
    playSounds(events);
    if (events & EVENT_FULLTIME) endGame();
    else if (events & EVENT_GOAL && world.goalBanner) {
      announce(`Goal! ${world.goalBanner.scorer} scores for ${world.goalBanner.team === 0 ? 'Azure' : 'Crimson'}. ${world.score[0]} – ${world.score[1]}.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // One-shot presses and clicks are taken once per frame and fed to the first fixed step
    // only, so a press is never lost and never counted twice.
    const actions = input.takeActions();
    const click = input.takeClick();
    handleActions(actions);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let first = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        stepGame(first ? actions : 0, first ? click : null);
        first = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A handle for play-testing: the world and the screen, read-only from the console.
  window.__game = {
    world,
    screen: () => screen,
    start: startGame,
  };

  announce('Floodlight Five. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
