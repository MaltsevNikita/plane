'use client';

import { useEffect, useRef, useState } from 'react';
import {
  createGame,
  fire,
  update,
  PLAYER_MAX_SPEED,
  PLAYER_MAX_LIVES,
  DEFAULT_DIFFICULTY,
  type Difficulty,
  type GameState,
  type GameStatus,
  type HudData,
} from './lib/game';
import { GameRenderer } from './lib/renderer';
import { drawMinimap, MINIMAP_SIZE } from './lib/minimap';

type Screen = 'start' | 'playing';

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Лёгкая',
  medium: 'Средняя',
  hard: 'Сложная',
};

export default function AerialGame() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<GameState | null>(null);
  const restartRef = useRef<(() => void) | null>(null);
  const startRef = useRef<((d: Difficulty) => void) | null>(null);
  const difficultyRef = useRef<Difficulty>(DEFAULT_DIFFICULTY);

  const [screen, setScreen] = useState<Screen>('start');
  const [difficulty, setDifficulty] = useState<Difficulty>(DEFAULT_DIFFICULTY);
  const [hud, setHud] = useState<HudData>({
    kills: 0,
    total: 0,
    speed: 0,
    lives: PLAYER_MAX_LIVES,
    boost: 1,
    boosting: false,
  });
  const [status, setStatus] = useState<GameStatus>('playing');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new GameRenderer(container);
    const minimapCanvas = minimapRef.current;
    const minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
    if (minimapCanvas && minimapCtx) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      minimapCanvas.width = Math.round(MINIMAP_SIZE * dpr);
      minimapCanvas.height = Math.round(MINIMAP_SIZE * dpr);
      minimapCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    let game: GameState | null = null;
    let rafId = 0;
    let lastTime = performance.now();
    let lastHud = 0;
    let statusRef: GameStatus = 'playing';
    let screenRefValue: Screen = 'start';

    renderer.resize();
    window.addEventListener('resize', renderer.resize);

    const startGame = (diff: Difficulty) => {
      difficultyRef.current = diff;
      game = createGame(diff);
      gameRef.current = game;
      statusRef = game.status;
      screenRefValue = 'playing';
      setDifficulty(diff);
      setScreen('playing');
      setStatus('playing');
      setHud({ kills: 0, total: game.total, speed: 0, lives: game.lives, boost: 1, boosting: false });
    };
    const restartGame = () => {
      startGame(difficultyRef.current);
    };
    restartRef.current = restartGame;
    startRef.current = startGame;

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
      if (screenRefValue === 'playing') {
        if (k === 'r') restartGame();
      } else if (k === 'enter') {
        e.preventDefault();
        startGame(difficultyRef.current);
      }
      game?.keys.add(k);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      game?.keys.delete(e.key.toLowerCase());
    };
    const onMouseDown = () => {
      if (game && game.status === 'playing') fire(game, performance.now());
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousedown', onMouseDown);

    const loop = (time: number) => {
      const dt = Math.min((time - lastTime) / 1000, 0.05);
      lastTime = time;

      if (game && screenRefValue === 'playing') {
        update(game, dt, time);
        renderer.render(game, dt, time);
        if (minimapCtx) drawMinimap(minimapCtx, game, MINIMAP_SIZE);

        if (time - lastHud > 100) {
          lastHud = time;
          setHud({
            kills: game.kills,
            total: game.total,
            speed: Math.round(game.player.speed),
            lives: game.lives,
            boost: game.player.boost,
            boosting: game.player.boosting,
          });
        }
        if (game.status !== statusRef) {
          statusRef = game.status;
          setStatus(game.status);
        }
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', renderer.resize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousedown', onMouseDown);
      renderer.dispose();
    };
  }, []);

  const handleStart = () => {
    startRef.current?.(difficulty);
  };
  const handleRestart = () => {
    restartRef.current?.();
  };
  const handleSelectDifficulty = (d: Difficulty) => {
    difficultyRef.current = d;
    setDifficulty(d);
  };

  return (
    <div className="game-root">
      <div ref={containerRef} className="game-canvas" />
      <canvas ref={minimapRef} className="minimap" />
      <div className="crosshair" />

      {screen === 'start' && (
        <div className="overlay overlay-start">
          <h1 className="start-title">World of Samolёtiks</h1>
          <p className="start-desc">
            Уничтожь все вражеские истребители на карте, прежде чем они собьют тебя.
            У тебя 5 жизней. Вражеские ракеты можно сбивать своими.
          </p>

          <div className="start-section">
            <h2 className="start-heading">Управление</h2>
            <ul className="start-controls">
              <li><b>W</b> / <b>↑</b> — газ</li>
              <li><b>S</b> / <b>↓</b> — тормоз</li>
              <li><b>A</b> / <b>D</b> / <b>←</b> / <b>→</b> — поворот</li>
              <li><b>Пробел</b> / <b>ЛКМ</b> — ракеты (самонаведение по прицелу)</li>
              <li><b>F</b> — форсаж (уйти от ракет)</li>
              <li><b>R</b> — перезапуск</li>
            </ul>
          </div>

          <div className="start-section">
            <h2 className="start-heading">Сложность</h2>
            <div className="difficulty-row">
              {(Object.keys(DIFFICULTY_LABELS) as Difficulty[]).map((d) => (
                <button
                  key={d}
                  className={`difficulty-btn ${difficulty === d ? 'active' : ''}`}
                  onClick={() => handleSelectDifficulty(d)}
                >
                  {DIFFICULTY_LABELS[d]}
                </button>
              ))}
            </div>
          </div>

          <button className="start-btn" onClick={handleStart}>
            Играть
          </button>
          <p className="start-hint">или нажми Enter</p>
        </div>
      )}

      {screen === 'playing' && (
        <>
          <div className="hud hud-lives">Жизни: {'❤'.repeat(hud.lives)}</div>
          <div className="hud hud-kills">
            Сбито: {hud.kills}/{hud.total}
          </div>
          <div className="hud hud-speed">
            <div>Скорость: {hud.speed}</div>
            <div className="hud-speed-bar">
              <div
                className="hud-speed-fill"
                style={{ width: `${Math.min((hud.speed / PLAYER_MAX_SPEED) * 100, 100)}%` }}
              />
            </div>
          </div>
          <div className={`hud hud-boost ${hud.boosting ? 'boosting' : ''}`}>
            <div>Форсаж: {Math.round(hud.boost * 100)}%</div>
            <div className="hud-boost-bar">
              <div className="hud-boost-fill" style={{ width: `${hud.boost * 100}%` }} />
            </div>
          </div>

          {status === 'won' && (
            <div className="overlay overlay-win">
              <h1 className="overlay-title">ПОБЕДА!</h1>
              <p className="overlay-sub">Все вражеские самолеты уничтожены</p>
              <button className="restart-btn" onClick={handleRestart}>
                Играть заново
              </button>
            </div>
          )}

          {status === 'lost' && (
            <div className="overlay overlay-lose">
              <h1 className="overlay-title">ПОРАЖЕНИЕ</h1>
              <p className="overlay-sub">Ваш самолет был сбит</p>
              <button className="restart-btn" onClick={handleRestart}>
                Играть заново
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
