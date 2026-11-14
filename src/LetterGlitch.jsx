import React, { useEffect, useRef } from 'react';

const DEFAULT_COLORS = ['#c7ff00', '#a6d900', '#82b900', '#dfff62', '#4d7200', '#6f9200'];
const CHARACTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$&*()-_+=/[]{};:< >,'.replace(' ', '');
const MAX_CELLS = 10000;
const MAX_DPR = 2;
const FRAME_INTERVAL = 1000 / 24;
const HIDDEN_WORDS = ['TEUF', 'TCHIN !', 'TECHNO', 'BIERE'];
const MAX_ACTIVE_WORDS = 4;
const WORDS_PER_SPAWN = 2;
const WORD_SPAWN_INTERVAL_MIN = 8000;
const WORD_SPAWN_INTERVAL_MAX = 16000;
const WORD_DURATION = 3900;
const WORD_FADE_IN = 700;
const WORD_FADE_OUT = 800;

function parseColor(value) {
  const hex = String(value || '#c7ff00').replace('#', '');
  const normalized = hex.length === 3 ? hex.split('').map((char) => char + char).join('') : hex;
  const number = Number.parseInt(normalized.slice(0, 6), 16);
  return Number.isFinite(number)
    ? [(number >> 16) & 255, (number >> 8) & 255, number & 255]
    : [199, 255, 0];
}

function colorString(color) {
  return `rgb(${Math.round(color[0])}, ${Math.round(color[1])}, ${Math.round(color[2])})`;
}

function toHex(color) {
  return `#${color.map((channel) => Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, '0')).join('')}`;
}

function randomColor(palette) {
  return parseColor(palette[Math.floor(Math.random() * palette.length)]);
}

function randomCharacter() {
  return CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)];
}

/** A subdued, fixed-width character field rendered into a single canvas. */
export default function LetterGlitch({
  glitchColors,
  glitchAmount = 0.08,
  speed = 630,
  fontSize = 13,
  baseColor = '#c7ff00',
  opacity = 0.3,
}) {
  const canvasRef = useRef(null);
  const settingsRef = useRef({ glitchColors, glitchAmount, speed, fontSize, baseColor });
  settingsRef.current = { glitchColors, glitchAmount, speed, fontSize, baseColor };

  useEffect(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    const context = canvas?.getContext('2d', { alpha: true });
    if (!canvas || !parent || !context) return undefined;

    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let reducedMotion = Boolean(motionQuery?.matches);
    let width = 0;
    let height = 0;
    let columns = 0;
    let rows = 0;
    let cellWidth = 0;
    let cellHeight = 0;
    let cells = [];
    let rafId = 0;
    let lastFrame = 0;
    let lastChange = 0;
    let activeWords = [];
    let nextWordAt = 0;
    let disposed = false;

    const palette = () => {
      const current = settingsRef.current;
      const colors = current.glitchColors?.length ? current.glitchColors : DEFAULT_COLORS;
      const base = parseColor(current.baseColor);
      const themeTints = [
        base,
        base.map((channel) => channel * 0.72),
        base.map((channel) => channel * 0.5),
        base.map((channel) => Math.min(255, channel + (255 - channel) * 0.34)),
        base.map((channel) => channel * 0.3),
      ].map(toHex);
      return [...new Set([...colors, ...themeTints])];
    };

    const render = (timestamp = 0, force = false) => {
      if (disposed || !width || !height) return;
      if (!force && timestamp - lastFrame < FRAME_INTERVAL) {
        rafId = window.requestAnimationFrame(render);
        return;
      }
      lastFrame = timestamp;
      const current = settingsRef.current;
      const choices = palette();
      context.clearRect(0, 0, width, height);
      context.font = `${Math.max(8, current.fontSize)}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      context.textBaseline = 'top';

      activeWords = activeWords.filter((word) => {
        if (timestamp < word.endsAt) return true;
        for (const index of word.indexes) {
          const cell = cells[index];
          if (!cell) continue;
          cell.wordLocked = false;
          cell.wordOpacity = 1;
          cell.char = randomCharacter();
          cell.from = cell.color.slice();
          cell.target = randomColor(choices);
          cell.started = timestamp;
        }
        return false;
      });

      if (!reducedMotion && timestamp >= nextWordAt && columns > 0 && rows > 0) {
        const availableWords = HIDDEN_WORDS.filter((word) => word.length <= columns);
        const spawnCount = Math.min(
          WORDS_PER_SPAWN,
          MAX_ACTIVE_WORDS - activeWords.length,
        );
        for (let spawn = 0; spawn < spawnCount && availableWords.length; spawn += 1) {
          // Build placements only from unlocked cells; locking each word immediately
          // prevents both existing and same-batch words from overlapping.
          const placements = [];
          for (let row = 0; row < rows; row += 1) {
            for (const word of availableWords) {
              for (let startColumn = 0; startColumn <= columns - word.length; startColumn += 1) {
                const indexes = [];
                let fits = true;
                for (let offset = 0; offset < word.length; offset += 1) {
                  const index = row * columns + startColumn + offset;
                  if (!cells[index] || cells[index].wordLocked) {
                    fits = false;
                    break;
                  }
                  indexes.push(index);
                }
                if (fits) placements.push({ word, indexes });
              }
            }
          }
          if (!placements.length) break;
          const placement = placements[Math.floor(Math.random() * placements.length)];
          for (let offset = 0; offset < placement.indexes.length; offset += 1) {
            const cell = cells[placement.indexes[offset]];
            cell.char = placement.word[offset];
            cell.wordLocked = true;
            cell.wordOpacity = 0;
          }
          activeWords.push({
            indexes: placement.indexes,
            startedAt: timestamp,
            endsAt: timestamp + WORD_DURATION,
          });
        }
        nextWordAt = timestamp + WORD_SPAWN_INTERVAL_MIN
          + Math.random() * (WORD_SPAWN_INTERVAL_MAX - WORD_SPAWN_INTERVAL_MIN);
      }

      for (const word of activeWords) {
        const elapsed = timestamp - word.startedAt;
        const remaining = word.endsAt - timestamp;
        const wordOpacity = Math.max(0, Math.min(1, elapsed / WORD_FADE_IN, remaining / WORD_FADE_OUT));
        for (const index of word.indexes) {
          const cell = cells[index];
          if (cell) cell.wordOpacity = wordOpacity;
        }
      }

      const shouldChange = !reducedMotion && (force || timestamp - lastChange >= Math.max(150, current.speed));
      if (shouldChange) {
        lastChange = timestamp;
        const amount = Math.max(0, Math.min(1, Number(current.glitchAmount) || 0));
        const changes = Math.floor(cells.length * amount);
        for (let index = 0; index < changes; index += 1) {
          const cell = cells[Math.floor(Math.random() * cells.length)];
          if (!cell || cell.wordLocked) continue;
          cell.char = randomCharacter();
          cell.from = cell.color.slice();
          cell.target = randomColor(choices);
          cell.started = timestamp;
        }
      }

      const transitionMs = Math.max(250, Math.min(1100, Number(current.speed) || 630));
      for (let index = 0; index < cells.length; index += 1) {
        const cell = cells[index];
        const progress = reducedMotion ? 1 : Math.min(1, (timestamp - cell.started) / transitionMs);
        const eased = progress * progress * (3 - 2 * progress);
        cell.color[0] = cell.from[0] + (cell.target[0] - cell.from[0]) * eased;
        cell.color[1] = cell.from[1] + (cell.target[1] - cell.from[1]) * eased;
        cell.color[2] = cell.from[2] + (cell.target[2] - cell.from[2]) * eased;
        context.fillStyle = colorString(cell.color);
        context.globalAlpha = cell.alpha * (cell.wordLocked ? cell.wordOpacity : 1);
        context.fillText(cell.char, cell.x, cell.y);
      }
      context.globalAlpha = 1;

      const radius = Math.max(width, height) * 0.77;
      const vignette = context.createRadialGradient(width * 0.5, height * 0.48, Math.min(width, height) * 0.08, width * 0.5, height * 0.48, radius);
      vignette.addColorStop(0, 'rgba(0,0,0,0.20)');
      vignette.addColorStop(0.34, 'rgba(0,0,0,0.04)');
      vignette.addColorStop(1, 'rgba(0,0,0,0.78)');
      context.fillStyle = vignette;
      context.fillRect(0, 0, width, height);

      if (!reducedMotion) rafId = window.requestAnimationFrame(render);
    };

    const resize = () => {
      const bounds = parent.getBoundingClientRect();
      width = Math.max(1, bounds.width);
      height = Math.max(1, bounds.height);
      const font = Math.max(8, settingsRef.current.fontSize || 13);
      cellWidth = font * 0.78;
      cellHeight = font * 1.38;
      columns = Math.max(1, Math.ceil(width / cellWidth));
      rows = Math.max(1, Math.ceil(height / cellHeight));
      if (columns * rows > MAX_CELLS) {
        const scale = Math.sqrt((columns * rows) / MAX_CELLS);
        cellWidth *= scale;
        cellHeight *= scale;
        columns = Math.max(1, Math.ceil(width / cellWidth));
        rows = Math.max(1, Math.ceil(height / cellHeight));
      }
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      const choices = palette();
      const timestamp = performance.now();
      cells = [];
      activeWords = [];
      nextWordAt = timestamp + WORD_SPAWN_INTERVAL_MIN
        + Math.random() * (WORD_SPAWN_INTERVAL_MAX - WORD_SPAWN_INTERVAL_MIN);
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          const initial = randomColor(choices);
          cells.push({
            x: column * cellWidth,
            y: row * cellHeight,
            row,
            column,
            char: randomCharacter(),
            wordLocked: false,
            wordOpacity: 1,
            color: initial.slice(),
            from: initial.slice(),
            target: randomColor(choices),
            alpha: 0.28 + Math.random() * 0.52,
            started: timestamp - Math.random() * 1000,
          });
        }
      }
      lastChange = 0;
      if (!document.hidden) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
        render(timestamp, true);
      }
    };

    const onVisibilityChange = () => {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
      if (document.hidden) return;
      lastFrame = 0;
      if (reducedMotion) render(performance.now(), true);
      else rafId = window.requestAnimationFrame(render);
    };

    const onMotionChange = (event) => {
      reducedMotion = event.matches;
      window.cancelAnimationFrame(rafId);
      rafId = 0;
      if (document.hidden) return;
      if (reducedMotion) render(performance.now(), true);
      else rafId = window.requestAnimationFrame(render);
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(parent);
    document.addEventListener('visibilitychange', onVisibilityChange);
    motionQuery?.addEventListener?.('change', onMotionChange);
    resize();

    return () => {
      disposed = true;
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      motionQuery?.removeEventListener?.('change', onMotionChange);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ display: 'block', position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', opacity }}
    />
  );
}
