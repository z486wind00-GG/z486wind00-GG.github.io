"use strict";

document.documentElement.dataset.js = "ready";

const year = document.querySelector("#year");
if (year) year.textContent = new Date().getFullYear();

const board = document.querySelector("#game-board");
const ctx = board ? board.getContext("2d") : null;
const BOARD_SIZE = 100;
const TICK_MS = 70;
const ENEMY_TURN_CHANCE = 0.45;
const ENEMY_COUNT = 4;
const ENEMY_BLAST_MS = 6000;
const RESPAWN_DELAY_MS = 2000;
const directions = {
  up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 }
};
const directionNames = Object.keys(directions);
let snake = [];
let food = { x: 70, y: 50 };
let enemies = [];
let direction = directions.right;
let queuedDirection = direction;
let score = 0;
let bestScore = 0;
let gameState = "idle";
let timer = null;
let enemyBlastTimer = null;
let respawnTimer = null;
let explosionTimer = null;

try { bestScore = Number.parseInt(localStorage.getItem("worm-best-score") || "0", 10); } catch (error) { bestScore = 0; }

const status = document.querySelector("#game-status");
const scoreElement = document.querySelector("#score");
const bestElement = document.querySelector("#best-score");

function setStatus(message) { if (status) status.textContent = message; }
function updateScore() {
  if (scoreElement) scoreElement.textContent = String(score);
  if (bestElement) bestElement.textContent = String(bestScore);
}
function clearGameTimers() {
  clearInterval(timer); clearTimeout(enemyBlastTimer); clearTimeout(respawnTimer); clearTimeout(explosionTimer);
  timer = null; enemyBlastTimer = null; respawnTimer = null; explosionTimer = null;
}
function resetSnake() {
  snake = [{ x: 50, y: 50 }, { x: 49, y: 50 }, { x: 48, y: 50 }];
  direction = directions.right; queuedDirection = direction; score = 0; food = randomCell(); updateScore(); draw();
}
function randomCell() {
  let cell;
  do { cell = { x: Math.floor(Math.random() * BOARD_SIZE), y: Math.floor(Math.random() * BOARD_SIZE) }; }
  while (snake.some((part) => part.x === cell.x && part.y === cell.y));
  return cell;
}
function randomEnemyCell() {
  let cell;
  do { cell = randomCell(); }
  while (enemies.some((enemy) => enemy.x === cell.x && enemy.y === cell.y) || (cell.x === food.x && cell.y === food.y));
  return cell;
}
function draw() {
  if (!ctx) return;
  ctx.clearRect(0, 0, BOARD_SIZE, BOARD_SIZE); ctx.fillStyle = "#0b1d3a"; ctx.fillRect(0, 0, BOARD_SIZE, BOARD_SIZE);
  enemies.forEach((enemy) => {
    ctx.fillStyle = enemy.exploding ? "#ff8b5c" : "#ff647c";
    const size = enemy.exploding ? 5 : 3;
    ctx.fillRect(enemy.x - Math.floor(size / 2), enemy.y - Math.floor(size / 2), size, size);
  });
  ctx.fillStyle = "#ffcf5c"; ctx.fillRect(food.x, food.y, 2, 2);
  snake.forEach((part, index) => { ctx.fillStyle = index === 0 ? "#7da7ff" : "#155eef"; ctx.fillRect(part.x, part.y, 2, 2); });
}
function isOpposite(next) { return next.x + direction.x === 0 && next.y + direction.y === 0; }
function setDirection(name) { const next = directions[name]; if (next && !isOpposite(next)) queuedDirection = next; }
function spawnEnemies() {
  enemies = [];
  for (let index = 0; index < ENEMY_COUNT; index += 1) {
    const cell = randomEnemyCell();
    enemies.push({ ...cell, direction: directions[directionNames[Math.floor(Math.random() * directionNames.length)]], exploding: false });
  }
  draw();
  clearTimeout(enemyBlastTimer);
  enemyBlastTimer = setTimeout(explodeEnemies, ENEMY_BLAST_MS);
}
function moveEnemies() {
  enemies.forEach((enemy) => {
    if (Math.random() < ENEMY_TURN_CHANCE) enemy.direction = directions[directionNames[Math.floor(Math.random() * directionNames.length)]];
    const next = { x: enemy.x + enemy.direction.x, y: enemy.y + enemy.direction.y };
    if (next.x < 1 || next.x >= BOARD_SIZE - 1 || next.y < 1 || next.y >= BOARD_SIZE - 1) {
      enemy.direction = directions[directionNames[Math.floor(Math.random() * directionNames.length)]];
    } else { enemy.x = next.x; enemy.y = next.y; }
  });
}
function enemiesHit(head) { return enemies.some((enemy) => Math.abs(enemy.x - head.x) <= 1 && Math.abs(enemy.y - head.y) <= 1); }
function step() {
  direction = queuedDirection;
  const head = snake[0];
  const next = { x: head.x + direction.x, y: head.y + direction.y };
  const wallHit = next.x < 0 || next.x >= BOARD_SIZE || next.y < 0 || next.y >= BOARD_SIZE;
  const bodyHit = snake.some((part) => part.x === next.x && part.y === next.y);
  if (wallHit || bodyHit) return endGame("Game over · you hit a wall or yourself.");
  snake.unshift(next);
  if (next.x === food.x && next.y === food.y) {
    score += 1;
    if (score > bestScore) { bestScore = score; try { localStorage.setItem("worm-best-score", String(bestScore)); } catch (error) { /* storage unavailable */ } }
    food = randomCell(); updateScore();
  } else { snake.pop(); }
  moveEnemies();
  if (enemiesHit(next)) return endGame("Game over · you hit an enemy.");
  draw();
}
function startGame() {
  if (gameState === "running" || gameState === "waiting") return;
  clearGameTimers(); resetSnake(); gameState = "running"; spawnEnemies();
  setStatus("Playing · avoid the enemies and collect food."); timer = setInterval(step, TICK_MS);
}
function togglePause() {
  if (gameState === "running") { gameState = "paused"; clearInterval(timer); timer = null; setStatus("Paused"); }
  else if (gameState === "paused") { gameState = "running"; timer = setInterval(step, TICK_MS); setStatus("Playing"); }
}
function restartGame() {
  clearGameTimers(); gameState = "waiting"; resetSnake(); enemies = []; draw();
  setStatus("Restarting · enemies spawn in 2 seconds.");
  respawnTimer = setTimeout(() => {
    if (gameState !== "waiting") return;
    gameState = "running"; spawnEnemies(); setStatus("Playing · avoid the enemies and collect food."); timer = setInterval(step, TICK_MS);
  }, RESPAWN_DELAY_MS);
}
function explodeEnemies() {
  if (gameState !== "running") return;
  clearInterval(timer); timer = null; enemies.forEach((enemy) => { enemy.exploding = true; }); draw();
  gameState = "gameover"; setStatus("All four enemies exploded at once · Game over");
  explosionTimer = setTimeout(() => { enemies = []; draw(); }, 450);
}
function endGame(message) { clearGameTimers(); gameState = "gameover"; setStatus(message); draw(); }

document.querySelector("#start-game")?.addEventListener("click", startGame);
document.querySelector("#pause-game")?.addEventListener("click", togglePause);
document.querySelector("#restart-game")?.addEventListener("click", restartGame);
document.querySelectorAll("[data-direction]").forEach((button) => button.addEventListener("click", () => setDirection(button.dataset.direction)));
document.addEventListener("keydown", (event) => {
  const keys = { ArrowUp: "up", w: "up", W: "up", ArrowDown: "down", s: "down", S: "down", ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right" };
  if (keys[event.key]) { event.preventDefault(); setDirection(keys[event.key]); }
  if (event.key === " ") togglePause();
});

resetSnake();
window.__wormGame = { getState: () => ({ state: gameState, snake: snake.length, score, bestScore, enemies: enemies.length, food }), start: startGame, pause: togglePause, restart: restartGame, step };
