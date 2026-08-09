'use client';

import { useEffect, useRef, useState } from 'react';
import {
  createGame,
  fire,
  update,
  generateMathProblem,
  PLAYER_MAX_SPEED,
  PLAYER_MAX_LIVES,
  DEFAULT_DIFFICULTY,
  type Difficulty,
  type GameState,
  type GameStatus,
  type HudData,
  type MathProblem,
} from './lib/game';
import { GameRenderer } from './lib/renderer';
import { drawMinimap, MINIMAP_SIZE } from './lib/minimap';
import TouchControls from './components/TouchControls';

type Screen = 'start' | 'playing';

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Лёгкая',
  medium: 'Средняя',
  hard: 'Сложная',
};

const DEFAULT_PAUSE_INTERVAL_SEC = 25;
const MIN_PAUSE_INTERVAL_SEC = 10;
const MAX_PAUSE_INTERVAL_SEC = 120;
const PAUSE_INTERVAL_STEP_SEC = 5;

const getMinimapSize = (): number => {
  if (typeof window === 'undefined') return MINIMAP_SIZE;
  const vmin = Math.min(window.innerWidth, window.innerHeight);
  return Math.round(Math.min(Math.max(vmin * 0.16, 96), MINIMAP_SIZE));
};

export default function AerialGame() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<GameState | null>(null);
  const restartRef = useRef<(() => void) | null>(null);
  const startRef = useRef<((d: Difficulty) => void) | null>(null);
  const difficultyRef = useRef<Difficulty>(DEFAULT_DIFFICULTY);
  const resumePauseRef = useRef<(() => void) | null>(null);
  const digitPauseRef = useRef<((d: string) => void) | null>(null);
  const backspacePauseRef = useRef<(() => void) | null>(null);
  const submitPauseRef = useRef<(() => void) | null>(null);

  const [screen, setScreen] = useState<Screen>('start');
  const [difficulty, setDifficulty] = useState<Difficulty>(DEFAULT_DIFFICULTY);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pauseIntervalSec, setPauseIntervalSec] = useState(DEFAULT_PAUSE_INTERVAL_SEC);
  const pauseIntervalRef = useRef(DEFAULT_PAUSE_INTERVAL_SEC);
  const [paused, setPaused] = useState(false);
  const [problem, setProblem] = useState<MathProblem | null>(null);
  const [entered, setEntered] = useState('');
  const [wrong, setWrong] = useState(false);
  const [hud, setHud] = useState<HudData>({
    kills: 0,
    total: 0,
    speed: 0,
    lives: PLAYER_MAX_LIVES,
    boost: 1,
    boosting: false,
  });
  const [status, setStatus] = useState<GameStatus>('playing');
  const [isTouch, setIsTouch] = useState(false);
  const pausedStateRef = useRef(false);

  useEffect(() => {
    pausedStateRef.current = paused;
  }, [paused]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    setIsTouch(coarse || 'ontouchstart' in window || navigator.maxTouchPoints > 0);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new GameRenderer(container);
    const minimapCanvas = minimapRef.current;
    const minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
    let minimapSize = getMinimapSize();
    const applyMinimapSize = () => {
      if (!minimapCanvas || !minimapCtx) return;
      minimapSize = getMinimapSize();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      minimapCanvas.width = Math.round(minimapSize * dpr);
      minimapCanvas.height = Math.round(minimapSize * dpr);
      minimapCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    applyMinimapSize();
    let game: GameState | null = null;
    let rafId = 0;
    let lastTime = performance.now();
    let lastHud = 0;
    let statusRef: GameStatus = 'playing';
    let screenRefValue: Screen = 'start';
    let pausedRef = false;
    let pauseTimer = 0;

    renderer.resize();
    const handleResize = () => {
      renderer.resize();
      applyMinimapSize();
    };
    window.addEventListener('resize', handleResize);

    const startGame = (diff: Difficulty) => {
      difficultyRef.current = diff;
      game = createGame(diff);
      gameRef.current = game;
      statusRef = game.status;
      screenRefValue = 'playing';
      pausedRef = false;
      pauseTimer = 0;
      setPaused(false);
      setProblem(null);
      setEntered('');
      setWrong(false);
      setDifficulty(diff);
      setScreen('playing');
      setStatus('playing');
      setHud({ kills: 0, total: game.total, speed: PLAYER_MAX_SPEED / 2, lives: game.lives, boost: 1, boosting: false });
    };
    const restartGame = () => {
      startGame(difficultyRef.current);
    };
    restartRef.current = restartGame;
    startRef.current = startGame;

    const resumeGame = () => {
      pausedRef = false;
      pauseTimer = 0;
      setPaused(false);
      setProblem(null);
      setEntered('');
      setWrong(false);
    };
    resumePauseRef.current = resumeGame;

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
      if (pausedRef) {
        if (/^[0-9]$/.test(k)) digitPauseRef.current?.(k);
        else if (k === 'backspace') backspacePauseRef.current?.();
        else if (k === 'enter') {
          e.preventDefault();
          submitPauseRef.current?.();
        }
        return;
      }
      if (screenRefValue === 'playing') {
        if (k === 'r') restartGame();
      } else if (k === 'enter') {
        e.preventDefault();
        startGame(difficultyRef.current);
      }
      game?.keys.add(k);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (pausedRef) return;
      game?.keys.delete(e.key.toLowerCase());
    };
    const onMouseDown = (e: MouseEvent) => {
      if (pausedRef) return;
      if (game && game.status === 'playing') {
        const target = e.target as HTMLElement | null;
        if (target && target.closest('.touch-controls')) return;
        fire(game, performance.now());
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousedown', onMouseDown);

    const loop = (time: number) => {
      const dt = Math.min((time - lastTime) / 1000, 0.05);
      lastTime = time;

      if (game && screenRefValue === 'playing') {
        if (!pausedRef && game.status === 'playing') {
          pauseTimer += dt * 1000;
          if (pauseTimer >= pauseIntervalRef.current * 1000) {
            pausedRef = true;
            setPaused(true);
            setProblem(generateMathProblem());
            setEntered('');
            setWrong(false);
          }
        }

        if (!pausedRef) {
          update(game, dt, time);
        }
        renderer.render(game, dt, time);
        if (minimapCtx) drawMinimap(minimapCtx, game, minimapSize);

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
      window.removeEventListener('resize', handleResize);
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

  const handlePauseDigit = (d: string) => {
    if (paused && entered.length < 2) setEntered((prev) => prev + d);
  };
  const handlePauseBackspace = () => {
    if (paused) setEntered((prev) => prev.slice(0, -1));
  };
  const handlePauseSubmit = () => {
    if (!paused || !problem || entered === '') return;
    if (parseInt(entered, 10) === problem.answer) {
      resumePauseRef.current?.();
    } else {
      setWrong(true);
      setEntered('');
    }
  };
  digitPauseRef.current = handlePauseDigit;
  backspacePauseRef.current = handlePauseBackspace;
  submitPauseRef.current = handlePauseSubmit;

  const handleToggleSettings = () => {
    setSettingsOpen((v) => !v);
  };
  const handleIntervalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value);
    setPauseIntervalSec(v);
    pauseIntervalRef.current = v;
  };

  const handleTouchKey = (key: string, down: boolean) => {
    const g = gameRef.current;
    if (!g || pausedStateRef.current) return;
    if (down) g.keys.add(key);
    else g.keys.delete(key);
  };

  return (
    <div className={`game-root ${isTouch ? 'touch-mode' : ''}`}>
      <div ref={containerRef} className="game-canvas" />
      <canvas ref={minimapRef} className="minimap" />
      <div className="crosshair" />

      {isTouch && screen === 'playing' && status === 'playing' && (
        <TouchControls onKey={handleTouchKey} />
      )}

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

          <div className="start-section">
            <div className="settings-head">
              <h2 className="start-heading">Настройки</h2>
              <button className="settings-btn" onClick={handleToggleSettings}>
                {settingsOpen ? 'Скрыть' : 'Настройки'}
              </button>
            </div>
            {settingsOpen && (
              <div className="settings-panel">
                <div className="settings-row">
                  <span>Пауза с примером каждые:</span>
                  <span className="settings-value">{pauseIntervalSec} сек</span>
                </div>
                <input
                  type="range"
                  className="settings-slider"
                  min={MIN_PAUSE_INTERVAL_SEC}
                  max={MAX_PAUSE_INTERVAL_SEC}
                  step={PAUSE_INTERVAL_STEP_SEC}
                  value={pauseIntervalSec}
                  onChange={handleIntervalChange}
                />
                <div className="settings-range-labels">
                  <span>{MIN_PAUSE_INTERVAL_SEC} сек</span>
                  <span>{MAX_PAUSE_INTERVAL_SEC} сек</span>
                </div>
              </div>
            )}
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

          {paused && problem && (
            <div className="overlay overlay-pause">
              <h2 className="pause-title">Реши пример</h2>
              <div className="pause-example">{problem.text}</div>
              <div className={`pause-answer ${wrong ? 'wrong' : ''}`}>
                {entered || <span className="pause-answer-placeholder">?</span>}
              </div>
              {wrong && <div className="pause-error">Неверно, попробуй ещё раз</div>}
              <div className="keypad">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                  <button key={d} className="key-btn" onClick={() => handlePauseDigit(d)}>
                    {d}
                  </button>
                ))}
                <button className="key-btn key-btn-backspace" onClick={handlePauseBackspace}>
                  ⌫
                </button>
                <button className="key-btn" onClick={() => handlePauseDigit('0')}>
                  0
                </button>
                <button className="key-btn key-btn-check" onClick={handlePauseSubmit}>
                  ✓
                </button>
              </div>
              <p className="pause-hint">Реши пример, чтобы продолжить игру</p>
            </div>
          )}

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
