// The soundtrack page and the dev-mode level picker. All are reached from the game in game.js.

// ---------------------------------------------------------------- soundtrack page

const soundtrackEl = document.getElementById("soundtrack");
const visualizer = document.getElementById("visualizer");
const jukebox = new Audio();
jukebox.onplay = hushOtherCopies;   // as with the game's music: one copy of the game plays at a time
let audioContext = null;
let analyser = null;

function stopTrack() {
  jukebox.pause();
}

function playTrack(path) {
  jukebox.pause();
  jukebox.src = asset(path);
  if (!analyser && window.AudioContext) {
    audioContext = new AudioContext();
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    audioContext.createMediaElementSource(jukebox).connect(analyser);
    analyser.connect(audioContext.destination);
  }
  if (audioContext && audioContext.state === "suspended") audioContext.resume();
  const pending = jukebox.play();
  if (pending) pending.catch(function () {});
}

function drawVisualizer() {
  if (soundtrackEl.classList.contains("hidden")) return;
  requestAnimationFrame(drawVisualizer);
  const vctx = visualizer.getContext("2d");
  const width = visualizer.width;
  const height = visualizer.height;
  vctx.fillStyle = "#000";
  vctx.fillRect(0, 0, width, height);
  if (!analyser) return;
  const levels = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(levels);
  const barWidth = (width / levels.length) * 2.5;
  const tallest = height - 10;
  let x = 0;
  for (let i = 0; i < levels.length; i += 1) {
    const bar = (levels[i] / 255) * tallest;
    const blue = Math.round((bar / tallest) * 255) - 155;
    const green = Math.round((bar / tallest) * 200) + 55;
    vctx.fillStyle = "rgb(0, " + green + ", " + blue + ")";
    vctx.fillRect(x, height - bar, barWidth, bar);
    x += barWidth + 1;
  }
}

function fillTrackList(listId, tracks) {
  const list = document.getElementById(listId);
  tracks.forEach(function (track) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = track[0];
    button.onclick = track[1] ? function () { playTrack(track[1]); } : stopTrack;
    item.appendChild(button);
    list.appendChild(item);
  });
}

function showSoundtrack() {
  music.pause();
  hideScreens();
  soundtrackEl.classList.remove("hidden");
  soundtrackEl.scrollTop = 0;
  drawVisualizer();
}

fillTrackList("track-list", SOUNDTRACK);
fillTrackList("fx-list", SOUND_FX.concat([["Silence", null]]));
document.getElementById("music-page").addEventListener("click", showSoundtrack);
document.getElementById("soundtrack-back").addEventListener("click", function () {
  stopTrack();
  showTitle();
});

// ---------------------------------------------------------------- level picker (dev mode)

// A third tile on the title screen that jumps straight to any level, and Esc to come back from one.
// It shows when the game runs from this computer, or anywhere with ?dev added to the address.
const DEV_MODE = ["localhost", "127.0.0.1"].includes(location.hostname) ||
  new URLSearchParams(location.search).has("dev");
const levelsEl = document.getElementById("levels");

function showLevels() {
  journey.clear();
  running = false;
  level = null;
  hideScreens();
  levelsEl.classList.remove("hidden");
  playMusic(TITLE_MUSIC);
}

if (DEV_MODE) {
  const levelList = document.getElementById("level-list");
  LEVEL_ORDER.forEach(function (id, index) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = (index + 1) + ". " + LEVELS[id].name;
    button.onclick = function () { startLevel(id); };
    item.appendChild(button);
    levelList.appendChild(item);
  });
  document.getElementById("level-page").classList.remove("hidden");
  document.getElementById("level-page").addEventListener("click", showLevels);
  document.getElementById("levels-back").addEventListener("click", showTitle);
  window.addEventListener("keydown", function (event) {
    if (event.code === "Escape" && level) showLevels();
  });
}

// The last frame stays up until the player chooses to leave.
document.getElementById("ending-replay").addEventListener("click", Home.replay);
document.getElementById("ending-back").addEventListener("click", showTitle);

showTitle();
