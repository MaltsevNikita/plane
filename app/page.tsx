'use client';

import { useEffect, useRef, useState } from 'react';
import {
  createGame,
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
import {
  addScore,
  isTopScore,
  LEADERBOARD_SIZE,
  loadLastName,
  loadScores,
  pointsToTop,
  saveLastName,
  sanitizeName,
  type ScoreEntry,
} from './lib/leaderboard';
import TouchControls from './components/TouchControls';

type Screen = 'start' | 'playing';

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Лёгкая',
  medium: 'Средняя',
  hard: 'Сложная',
};

const DIFFICULTY_MULT: Record<Difficulty, string> = {
  easy: '×1',
  medium: '×1.5',
  hard: '×2',
};

const pluralWord = (n: number): string => {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'очка';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'очка';
  return 'очков';
};

const HUD_INITIAL: HudData = {
  kills: 0,
  total: 0,
  speed: 0,
  lives: PLAYER_MAX_LIVES,
  boost: 1,
  boosting: false,
  score: 0,
  wave: 1,
  waveDelay: 0,
};

const DIFFICULTY_ORDER: Difficulty[] = ['easy', 'medium', 'hard'];

type StartFocus = 'difficulty' | 'settings' | 'play';
const START_FOCUS_ORDER: StartFocus[] = ['difficulty', 'settings', 'play'];

const DEFAULT_PAUSE_INTERVAL_SEC = 30;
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
  const startFocusRef = useRef<StartFocus>('play');
  const settingsOpenRef = useRef(false);

  const [screen, setScreen] = useState<Screen>('start');
  const [difficulty, setDifficulty] = useState<Difficulty>(DEFAULT_DIFFICULTY);
  const [startFocus, setStartFocus] = useState<StartFocus>('play');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pauseIntervalSec, setPauseIntervalSec] = useState(DEFAULT_PAUSE_INTERVAL_SEC);
  const pauseIntervalRef = useRef(DEFAULT_PAUSE_INTERVAL_SEC);
  const [paused, setPaused] = useState(false);
  const [problem, setProblem] = useState<MathProblem | null>(null);
  const [entered, setEntered] = useState('');
  const [wrong, setWrong] = useState(false);
  const [hud, setHud] = useState<HudData>(HUD_INITIAL);
  const [status, setStatus] = useState<GameStatus>('playing');
  const [isTouch, setIsTouch] = useState(false);
  const pausedStateRef = useRef(false);

  const [scores, setScores] = useState<ScoreEntry[]>([]);
  const [nameInput, setNameInput] = useState('');
  const [scoreSaved, setScoreSaved] = useState(false);
  const [savedPlace, setSavedPlace] = useState<number | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [formSkipped, setFormSkipped] = useState(false);
  const [finalStats, setFinalStats] = useState<{
    score: number;
    kills: number;
    wave: number;
  } | null>(null);

  useEffect(() => {
    setScores(loadScores());
    setNameInput(loadLastName());
  }, []);

  useEffect(() => {
    pausedStateRef.current = paused;
  }, [paused]);

  useEffect(() => {
    startFocusRef.current = startFocus;
  }, [startFocus]);

  useEffect(() => {
    settingsOpenRef.current = settingsOpen;
  }, [settingsOpen]);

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
      setFinalStats(null);
      setScoreSaved(false);
      setSavedPlace(null);
      setSavedId(null);
      setFormSkipped(false);
      setHud({ ...HUD_INITIAL, total: game.total, speed: PLAYER_MAX_SPEED / 2, lives: game.lives });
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
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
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
        const over = !!game && game.status !== 'playing';
        if (over) {
          if (k === 'r' || k === 'enter') {
            e.preventDefault();
            restartGame();
          }
          return;
        }
        if (k === 'r') {
          restartGame();
          return;
        }
        game?.keys.add(k);
        return;
      }

      // Start screen: keyboard-only navigation.
      const focus = startFocusRef.current;
      const setFocus = (next: StartFocus) => {
        startFocusRef.current = next;
        setStartFocus(next);
      };
      const cycleDifficulty = (dir: number) => {
        const idx = Math.max(0, DIFFICULTY_ORDER.indexOf(difficultyRef.current));
        const next =
          DIFFICULTY_ORDER[(idx + dir + DIFFICULTY_ORDER.length) % DIFFICULTY_ORDER.length];
        difficultyRef.current = next;
        setDifficulty(next);
      };
      const changePauseInterval = (dir: number) => {
        const next = Math.min(
          MAX_PAUSE_INTERVAL_SEC,
          Math.max(
            MIN_PAUSE_INTERVAL_SEC,
            pauseIntervalRef.current + dir * PAUSE_INTERVAL_STEP_SEC,
          ),
        );
        pauseIntervalRef.current = next;
        setPauseIntervalSec(next);
      };

      if (k === 'arrowup' || k === 'arrowdown') {
        const i = START_FOCUS_ORDER.indexOf(focus);
        const delta = k === 'arrowup' ? -1 : 1;
        setFocus(
          START_FOCUS_ORDER[
            (i + delta + START_FOCUS_ORDER.length) % START_FOCUS_ORDER.length
          ],
        );
        return;
      }

      if (k === 'arrowleft' || k === 'arrowright') {
        const dir = k === 'arrowleft' ? -1 : 1;
        if (focus === 'difficulty') {
          cycleDifficulty(dir);
        } else if (focus === 'settings') {
          if (!settingsOpenRef.current) {
            settingsOpenRef.current = true;
            setSettingsOpen(true);
          }
          changePauseInterval(dir);
        }
        return;
      }

      if (k === 'enter') {
        e.preventDefault();
        if (focus === 'play') {
          startGame(difficultyRef.current);
        } else if (focus === 'difficulty') {
          cycleDifficulty(1);
        } else if (focus === 'settings') {
          const next = !settingsOpenRef.current;
          settingsOpenRef.current = next;
          setSettingsOpen(next);
        }
        return;
      }

      if (k === 's') {
        const next = !settingsOpenRef.current;
        settingsOpenRef.current = next;
        setSettingsOpen(next);
        setFocus('settings');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (pausedRef) return;
      game?.keys.delete(e.key.toLowerCase());
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const loop = (time: number) => {
      const dt = Math.min((time - lastTime) / 1000, 0.05);
      lastTime = time;

      // Ограничение FPS для слабых устройств
      if (dt < 1/30) {
        rafId = requestAnimationFrame(loop);
        return;
      }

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

        if (time - lastHud > 100 && game.status === 'playing') {
          lastHud = time;
          setHud({
            kills: game.kills,
            total: game.total,
            speed: Math.round(game.player.speed),
            lives: game.lives,
            boost: game.player.boost,
            boosting: game.player.boosting,
            score: game.score,
            wave: game.wave,
            waveDelay: game.waveDelay,
          });
        }
        if (game.status !== statusRef) {
          const g = game;
          statusRef = g.status;
          setStatus(g.status);
          if (g.status === 'lost') {
            setHud((prev) => ({ ...prev, score: g.score, wave: g.wave, lives: 0, waveDelay: 0 }));
            setFinalStats({ score: g.score, kills: g.kills, wave: g.wave });
          }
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

  const handleSaveScore = () => {
    if (!finalStats || scoreSaved) return;
    const result = addScore({
      name: sanitizeName(nameInput) || 'Игрок',
      score: finalStats.score,
      kills: finalStats.kills,
      wave: finalStats.wave,
      difficulty: difficultyRef.current,
    });
    setScores(result.entries);
    setSavedPlace(result.place);
    setSavedId(result.entry.id);
    setScoreSaved(true);
    setNameInput(result.entry.name);
    saveLastName(result.entry.name);
    const active = document.activeElement as HTMLElement | null;
    active?.blur();
  };

  const handleSkipSave = () => {
    setFormSkipped(true);
    const active = document.activeElement as HTMLElement | null;
    active?.blur();
  };

  const handleNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSaveScore();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handleSkipSave();
    }
  };

  const handleTouchKey = (key: string, down: boolean) => {
    const g = gameRef.current;
    if (!g || pausedStateRef.current) return;
    if (down) g.keys.add(key);
    else g.keys.delete(key);
  };

  const qualifies = !!finalStats && isTopScore(finalStats.score, scores);

  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (qualifies && !formSkipped && !scoreSaved) {
      nameInputRef.current?.focus();
    }
  }, [qualifies, formSkipped, scoreSaved]);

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
            Враги прилетают волнами — с каждой волной их больше и они злее. Сбивай самолёты и
            копи очки, пока не кончатся 5 жизней. Вражеские ракеты можно сбивать своими.
            Каждые 30 секунд игра встаёт на паузу — реши пример, чтобы продолжить.
          </p>
          <p className="start-desc start-score-desc">
            Очки: 100 за самолёт, 25 за ракету, 500 × номер волны за зачистку волны.
            Множитель сложности ×1 / ×1.5 / ×2.
          </p>

          <div className="start-section">
            <h2 className="start-heading">Управление</h2>
            <ul className="start-controls">
              <li><b>W</b> / <b>↑</b> — газ</li>
              <li><b>S</b> / <b>↓</b> — тормоз</li>
              <li><b>A</b> / <b>D</b> / <b>←</b> / <b>→</b> — поворот</li>
              <li><b>Пробел</b> — ракеты (самонаведение по прицелу)</li>
              <li><b>F</b> — форсаж (уйти от ракет)</li>
              <li><b>R</b> — перезапуск</li>
            </ul>
          </div>

          <div className="start-section">
            <h2 className="start-heading">Сложность</h2>
            <div className={`difficulty-row ${startFocus === 'difficulty' ? 'focused' : ''}`}>
              {(Object.keys(DIFFICULTY_LABELS) as Difficulty[]).map((d) => (
                <button
                  key={d}
                  className={`difficulty-btn ${difficulty === d ? 'active' : ''}`}
                  onClick={() => handleSelectDifficulty(d)}
                >
                  {DIFFICULTY_LABELS[d]}
                  <span className="difficulty-mult">{DIFFICULTY_MULT[d]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="start-section">
            <div className="settings-head">
              <h2 className="start-heading">Настройки</h2>
              <button className={`settings-btn ${startFocus === 'settings' ? 'focused' : ''}`} onClick={handleToggleSettings}>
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
                <p className="start-hint">← → меняют интервал паузы</p>
              </div>
            )}
          </div>

          <div className="start-section">
            <h2 className="start-heading">Турнирная таблица</h2>
            {scores.length === 0 ? (
              <p className="lb-empty">Рекордов пока нет — стань первым</p>
            ) : (
              <table className="lb-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Игрок</th>
                    <th>Очки</th>
                    <th>Волна</th>
                    <th>Сложн.</th>
                  </tr>
                </thead>
                <tbody>
                  {scores.slice(0, LEADERBOARD_SIZE).map((e, i) => (
                    <tr
                      key={e.id}
                      className={[i < 3 ? 'lb-top' : '', e.id === savedId ? 'lb-new' : '']
                        .filter(Boolean)
                        .join(' ')}
                    >
                      <td className="lb-place">{i + 1}</td>
                      <td className="lb-name">{e.name}</td>
                      <td className="lb-score">{e.score}</td>
                      <td className="lb-wave">{e.wave}</td>
                      <td className="lb-diff">{DIFFICULTY_LABELS[e.difficulty]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="start-hint">Рекорды хранятся на этом устройстве</p>
          </div>

          <button className={`start-btn ${startFocus === 'play' ? 'focused' : ''}`} onClick={handleStart}>
            Играть
          </button>
          <p className="start-hint">↑ ↓ — выбор пункта · ← → — изменить · Enter — подтвердить</p>
        </div>
      )}

      {screen === 'playing' && (
        <>
          <div className="hud hud-lives">Жизни: {'❤'.repeat(hud.lives)}</div>
          <div className="hud hud-kills">
            <div className="hud-stats-row">Сбито: {hud.kills}/{hud.total}</div>
            <div className="hud-score">Очки: {hud.score}</div>
            <div className="hud-wave">Волна {hud.wave}</div>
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

          {hud.waveDelay > 0 && status === 'playing' && (
            <div className="wave-notice">
              <div className="wave-notice-title">Волна {hud.wave} зачищена!</div>
              <div className="wave-notice-sub">
                Следующая через {hud.waveDelay.toFixed(1)} с
              </div>
            </div>
          )}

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

          {status === 'lost' && (
            <div className="overlay overlay-lose">
              <h1 className="overlay-title">ПОРАЖЕНИЕ</h1>
              <p className="overlay-sub">Ваш самолет был сбит</p>

              {finalStats && (
                <div className="final-stats">
                  <div className="final-stat">
                    <span>Очки</span>
                    <b>{finalStats.score}</b>
                  </div>
                  <div className="final-stat">
                    <span>Волна</span>
                    <b>{finalStats.wave}</b>
                  </div>
                  <div className="final-stat">
                    <span>Сбито</span>
                    <b>{finalStats.kills}</b>
                  </div>
                </div>
              )}

              {qualifies && !formSkipped && !scoreSaved && (
                <div className="lb-form">
                  <p className="lb-form-hint">
                    Результат попадает в топ-{LEADERBOARD_SIZE}! Как тебя записать?
                  </p>
                  <div className="lb-form-row">
                    <input
                      className="lb-name-input"
                      ref={nameInputRef}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      onKeyDown={handleNameKeyDown}
                      maxLength={16}
                      placeholder="Имя"
                      spellCheck={false}
                    />
                    <button className="lb-save-btn" onClick={handleSaveScore}>
                      Сохранить
                    </button>
                  </div>
                  <button className="lb-skip-btn" onClick={handleSkipSave}>
                    Пропустить
                  </button>
                  <p className="lb-form-hint">Enter — сохранить · Esc — пропустить</p>
                </div>
              )}

              {scoreSaved && savedPlace !== null && (
                <p className="lb-form-done">Сохранено — место #{savedPlace}</p>
              )}

              {finalStats && !scoreSaved && (formSkipped || !qualifies) && (
                <p className="overlay-sub">
                  {formSkipped
                    ? 'Результат не сохранён'
                    : finalStats.score <= 0
                      ? 'Очков нет — записывать нечего'
                      : `До топ-${LEADERBOARD_SIZE} не хватило ${pointsToTop(
                          finalStats.score,
                          scores,
                        )} ${pluralWord(pointsToTop(finalStats.score, scores))}`}
                </p>
              )}

              <button className="restart-btn" onClick={handleRestart}>
                Играть заново
              </button>
              <p className="start-hint">Enter или R — играть заново</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
