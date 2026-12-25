// ============================================================
// Константы
// ============================================================
export const TIME_SCALE = 1.5;

export const MAP_WIDTH = 3000;
export const MAP_HEIGHT = 3000;

export const PLAYER_MAX_LIVES = 5;
export const PLAYER_MAX_SPEED = 240;
export const PLAYER_MIN_SPEED = 70;
const PLAYER_ACCEL = 150;
const PLAYER_BRAKE = 220;
const PLAYER_DRAG = 60;
const PLAYER_ROTATION_SPEED = 3;
const PLAYER_MARGIN = 30;
const PLAYER_HIT_RADIUS = 15;
const BANK_MAX = 0.7;

export const PLAYER_BOOST_SPEED = 430;
const PLAYER_BOOST_ACCEL = 500;
const BOOST_MAX = 1;
const BOOST_DRAIN_RATE = 0.55;
const BOOST_RECHARGE_RATE = 0.18;

const ENEMY_MARGIN = 150;
const ENEMY_HIT_RADIUS = 15;
const BOUNDARY_MARGIN = 120;
const BANK_GAIN = 0.28;

const ENEMY_FIRE_RANGE = 650;
const ENEMY_ORBIT_NEAR = 320;
const ENEMY_ORBIT_FAR = 520;

const PLAYER_MISSILE_HOMING_TURN = 4.5;
const AIM_AHEAD = 300;
const AIM_RADIUS = 140;
const FIRE_COOLDOWN = 0.33;
const INVULNERABILITY_MS = 1500;

// ============================================================
// Очки и волны
// ============================================================
export const SCORE_PER_KILL = 100;
export const SCORE_PER_MISSILE = 25;
export const SCORE_PER_WAVE = 500;
export const WAVE_DELAY_SEC = 2.5;
export const MAX_ENEMIES_PER_WAVE = 14;

// ============================================================
// Сложность
// ============================================================
export type Difficulty = 'easy' | 'medium' | 'hard';

export interface DifficultyConfig {
  enemyCountMin: number;
  enemyCountMax: number;
  patrolSpeed: number;
  attackSpeed: number;
  enemyAccel: number;
  turnPatrol: number;
  turnAttack: number;
  fireCooldownMin: number;
  fireCooldownMax: number;
  missileSpeed: number;
  aggroRange: number;
}

export const DIFFICULTIES: Record<Difficulty, DifficultyConfig> = {
  easy: {
    enemyCountMin: 4,
    enemyCountMax: 5,
    patrolSpeed: 90,
    attackSpeed: 140,
    enemyAccel: 100,
    turnPatrol: 1.4,
    turnAttack: 2.0,
    fireCooldownMin: 2.5,
    fireCooldownMax: 4.0,
    missileSpeed: 90,
    aggroRange: 260,
  },
  medium: {
    enemyCountMin: 5,
    enemyCountMax: 7,
    patrolSpeed: 110,
    attackSpeed: 180,
    enemyAccel: 120,
    turnPatrol: 1.6,
    turnAttack: 2.4,
    fireCooldownMin: 1.8,
    fireCooldownMax: 3.3,
    missileSpeed: 115,
    aggroRange: 300,
  },
  hard: {
    enemyCountMin: 7,
    enemyCountMax: 9,
    patrolSpeed: 130,
    attackSpeed: 210,
    enemyAccel: 140,
    turnPatrol: 1.8,
    turnAttack: 2.8,
    fireCooldownMin: 1.1,
    fireCooldownMax: 2.0,
    missileSpeed: 150,
    aggroRange: 340,
  },
};

export const DEFAULT_DIFFICULTY: Difficulty = 'medium';

export const DIFFICULTY_SCORE_MULT: Record<Difficulty, number> = {
  easy: 1,
  medium: 1.5,
  hard: 2,
};

// ============================================================
// Типы
// ============================================================
export type GameStatus = 'playing' | 'lost';

export interface PlayerState {
  x: number;
  y: number;
  angle: number;
  speed: number;
  bank: number;
  boost: number;
  boosting: boolean;
}

export interface EnemyState {
  id: number;
  x: number;
  y: number;
  angle: number;
  prevAngle: number;
  speed: number;
  aggro: boolean;
  waypoint: { x: number; y: number } | null;
  bank: number;
  nextShot: number;
}

export interface MissileState {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ttl: number;
  kind: 'player' | 'enemy';
  targetId: number | null;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  t: number;
  ttl: number;
}

export interface Explosion {
  id: number;
  x: number;
  y: number;
  t: number;
  ttl: number;
  particles: Particle[];
}

export interface HudData {
  kills: number;
  total: number;
  speed: number;
  lives: number;
  boost: number;
  boosting: boolean;
  score: number;
  wave: number;
  waveDelay: number;
}

export interface MathProblem {
  text: string;
  answer: number;
}

export const generateMathProblem = (): MathProblem => {
  // Примеры для 1 класса: сложение и вычитание в пределах 20, без отрицательных ответов.
  if (Math.random() < 0.5) {
    const a = 1 + Math.floor(Math.random() * 9);
    const b = 1 + Math.floor(Math.random() * (20 - a));
    return { text: `${a} + ${b} = ?`, answer: a + b };
  }
  const a = 2 + Math.floor(Math.random() * 17);
  const b = 1 + Math.floor(Math.random() * (a - 1));
  return { text: `${a} − ${b} = ?`, answer: a - b };
};

export interface GameState {
  player: PlayerState;
  enemies: EnemyState[];
  missiles: MissileState[];
  explosions: Explosion[];
  kills: number;
  killsThisWave: number;
  total: number;
  lives: number;
  invulnerableUntil: number;
  difficulty: Difficulty;
  config: DifficultyConfig;
  status: GameStatus;
  keys: Set<string>;
  lastShot: number;
  idSeq: number;
  wave: number;
  score: number;
  waveDelay: number;
  baseEnemyCount: number;
}

// ============================================================
// Вспомогательные функции
// ============================================================
const clamp = (v: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, v));

const rand = (min: number, max: number): number => min + Math.random() * (max - min);

const dist = (x1: number, y1: number, x2: number, y2: number): number =>
  Math.hypot(x2 - x1, y2 - y1);

const normalizeAngle = (a: number): number => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

const angleDiff = (from: number, to: number): number => normalizeAngle(to - from);

const approach = (current: number, target: number, maxDelta: number): number => {
  if (current < target) return Math.min(target, current + maxDelta);
  return Math.max(target, current - maxDelta);
};

const nextId = (game: GameState): number => ++game.idSeq;

const steerToward = (
  angle: number,
  targetX: number,
  targetY: number,
  x: number,
  y: number,
  turnRate: number,
  dt: number,
): number => {
  const desired = Math.atan2(targetY - y, targetX - x);
  const diff = angleDiff(angle, desired);
  const maxTurn = turnRate * dt;
  return angle + clamp(diff, -maxTurn, maxTurn);
};

// ============================================================
// Волны: масштабирование сложности и спавн
// ============================================================
const waveSpeedMul = (wave: number): number => Math.min(1 + 0.05 * (wave - 1), 1.6);

const waveCooldownMul = (wave: number): number => Math.max(1 - 0.05 * (wave - 1), 0.55);

const waveAggroBonus = (wave: number): number => Math.min(10 * (wave - 1), 150);

const createEnemy = (game: GameState): EnemyState => {
  const { player } = game;
  let x = 0;
  let y = 0;
  let tries = 0;
  do {
    x = rand(ENEMY_MARGIN, MAP_WIDTH - ENEMY_MARGIN);
    y = rand(ENEMY_MARGIN, MAP_HEIGHT - ENEMY_MARGIN);
    tries++;
  } while (dist(x, y, player.x, player.y) < 500 && tries < 60);

  return {
    id: nextId(game),
    x,
    y,
    angle: rand(0, Math.PI * 2),
    prevAngle: 0,
    speed: 0,
    aggro: false,
    waypoint: null,
    bank: 0,
    nextShot: 0,
  };
};

const spawnWave = (game: GameState): void => {
  const count = Math.min(game.baseEnemyCount + (game.wave - 1), MAX_ENEMIES_PER_WAVE);
  for (let i = 0; i < count; i++) {
    game.enemies.push(createEnemy(game));
  }
  game.total = count;
  game.killsThisWave = 0;
};

// ============================================================
// Создание игры
// ============================================================
export const createGame = (difficulty: Difficulty = DEFAULT_DIFFICULTY): GameState => {
  const config = DIFFICULTIES[difficulty];
  const game: GameState = {
    player: {
      x: MAP_WIDTH / 2,
      y: MAP_HEIGHT / 2,
      angle: 0,
      speed: PLAYER_MAX_SPEED / 2,
      bank: 0,
      boost: BOOST_MAX,
      boosting: false,
    },
    enemies: [],
    missiles: [],
    explosions: [],
    kills: 0,
    killsThisWave: 0,
    total: 0,
    lives: PLAYER_MAX_LIVES,
    invulnerableUntil: 0,
    difficulty,
    config,
    status: 'playing',
    keys: new Set<string>(),
    lastShot: 0,
    idSeq: 0,
    wave: 1,
    score: 0,
    waveDelay: 0,
    baseEnemyCount: Math.round(rand(config.enemyCountMin, config.enemyCountMax)),
  };

  spawnWave(game);
  return game;
};

// ============================================================
// Стрельба
// ============================================================
export const fire = (game: GameState, timeMs: number): void => {
  if (timeMs - game.lastShot < FIRE_COOLDOWN * 1000) return;

  game.lastShot = timeMs;

  const { x, y, angle, speed } = game.player;
  const nx = x + Math.cos(angle) * 24;
  const ny = y + Math.sin(angle) * 24;
  const missileSpeed = Math.max(speed * 2, 320);

  const aimX = x + Math.cos(angle) * AIM_AHEAD;
  const aimY = y + Math.sin(angle) * AIM_AHEAD;
  let target: EnemyState | null = null;
  let best = AIM_RADIUS;
  for (const e of game.enemies) {
    const d = dist(e.x, e.y, aimX, aimY);
    if (d < best) {
      best = d;
      target = e;
    }
  }

  game.missiles.push({
    id: nextId(game),
    x: nx,
    y: ny,
    vx: Math.cos(angle) * missileSpeed,
    vy: Math.sin(angle) * missileSpeed,
    ttl: 2.5,
    kind: 'player',
    targetId: target ? target.id : null,
  });
};

const fireEnemyMissile = (game: GameState, e: EnemyState): void => {
  const angle = Math.atan2(game.player.y - e.y, game.player.x - e.x);
  const nx = e.x + Math.cos(angle) * 20;
  const ny = e.y + Math.sin(angle) * 20;
  game.missiles.push({
    id: nextId(game),
    x: nx,
    y: ny,
    vx: Math.cos(angle) * game.config.missileSpeed,
    vy: Math.sin(angle) * game.config.missileSpeed,
    ttl: 3,
    kind: 'enemy',
    targetId: null,
  });
};

// ============================================================
// Обновление игровой логики
// ============================================================
const spawnExplosion = (game: GameState, x: number, y: number): void => {
  const particles: Particle[] = [];
  for (let i = 0; i < 26; i++) {
    const a = rand(0, Math.PI * 2);
    const sp = rand(20, 160);
    particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      size: rand(1.5, 3.5),
      t: 0,
      ttl: rand(0.5, 1.1),
    });
  }
  game.explosions.push({ id: nextId(game), x, y, t: 0, ttl: 0.8, particles });
};

const updateEnemies = (game: GameState, dt: number, timeMs: number): void => {
  const cfg = game.config;
  const safeDt = Math.max(dt, 1e-4);
  const speedMul = waveSpeedMul(game.wave);
  const aggroRange = cfg.aggroRange + waveAggroBonus(game.wave);
  const cooldownMul = waveCooldownMul(game.wave);
  for (const e of game.enemies) {
    e.prevAngle = e.angle;
    const d = dist(e.x, e.y, game.player.x, game.player.y);
    if (d < aggroRange) e.aggro = true;

    if (e.aggro) {
      e.speed = approach(e.speed, cfg.attackSpeed * speedMul, cfg.enemyAccel * dt);

      if (d > ENEMY_ORBIT_FAR) {
        // далеко — летим к игроку
        e.angle = steerToward(
          e.angle,
          game.player.x,
          game.player.y,
          e.x,
          e.y,
          cfg.turnAttack,
          dt,
        );
      } else if (d < ENEMY_ORBIT_NEAR) {
        // слишком близко — отворачиваем
        e.angle = steerToward(
          e.angle,
          game.player.x * 2 - e.x,
          game.player.y * 2 - e.y,
          e.x,
          e.y,
          cfg.turnAttack,
          dt,
        );
      } else {
        // орбита вокруг игрока (перпендикуляр к направлению)
        const toPlayer = Math.atan2(game.player.y - e.y, game.player.x - e.x);
        const side = e.id % 2 === 0 ? 1 : -1;
        const orbitX = game.player.x + Math.cos(toPlayer + Math.PI / 2 * side) * 150;
        const orbitY = game.player.y + Math.sin(toPlayer + Math.PI / 2 * side) * 150;
        e.angle = steerToward(
          e.angle,
          orbitX,
          orbitY,
          e.x,
          e.y,
          cfg.turnAttack,
          dt,
        );
      }

      // стрельба
      if (d < ENEMY_FIRE_RANGE && timeMs >= e.nextShot) {
        fireEnemyMissile(game, e);
        e.nextShot = timeMs + rand(cfg.fireCooldownMin, cfg.fireCooldownMax) * cooldownMul * 1000;
      }
    } else {
      e.speed = approach(e.speed, cfg.patrolSpeed * speedMul, cfg.enemyAccel * dt);
      if (!e.waypoint || dist(e.x, e.y, e.waypoint.x, e.waypoint.y) < 50) {
        e.waypoint = {
          x: rand(ENEMY_MARGIN, MAP_WIDTH - ENEMY_MARGIN),
          y: rand(ENEMY_MARGIN, MAP_HEIGHT - ENEMY_MARGIN),
        };
      }
      e.angle = steerToward(
        e.angle,
        e.waypoint.x,
        e.waypoint.y,
        e.x,
        e.y,
        cfg.turnPatrol,
        dt,
      );
    }

    const nearBorder =
      e.x < BOUNDARY_MARGIN ||
      e.x > MAP_WIDTH - BOUNDARY_MARGIN ||
      e.y < BOUNDARY_MARGIN ||
      e.y > MAP_HEIGHT - BOUNDARY_MARGIN;
    if (nearBorder) {
      e.angle = steerToward(
        e.angle,
        MAP_WIDTH / 2,
        MAP_HEIGHT / 2,
        e.x,
        e.y,
        cfg.turnAttack,
        dt,
      );
    }

    e.bank = clamp(
      -((e.angle - e.prevAngle) / safeDt) * BANK_GAIN,
      -BANK_MAX,
      BANK_MAX,
    );

    e.x = clamp(e.x + Math.cos(e.angle) * e.speed * dt, 0, MAP_WIDTH);
    e.y = clamp(e.y + Math.sin(e.angle) * e.speed * dt, 0, MAP_HEIGHT);
  }
};

const updateMissiles = (game: GameState, dt: number): void => {
  for (const m of game.missiles) {
    if (m.kind === 'player' && m.targetId !== null) {
      const target = game.enemies.find((e) => e.id === m.targetId);
      if (target) {
        const desired = Math.atan2(target.y - m.y, target.x - m.x);
        const current = Math.atan2(m.vy, m.vx);
        const diff = angleDiff(current, desired);
        const maxTurn = PLAYER_MISSILE_HOMING_TURN * dt;
        const next = current + clamp(diff, -maxTurn, maxTurn);
        const speed = Math.hypot(m.vx, m.vy);
        m.vx = Math.cos(next) * speed;
        m.vy = Math.sin(next) * speed;
      } else {
        m.targetId = null;
      }
    }

    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.ttl -= dt;
  }
  game.missiles = game.missiles.filter(
    (m) =>
      m.ttl > 0 &&
      m.x > -60 &&
      m.x < MAP_WIDTH + 60 &&
      m.y > -60 &&
      m.y < MAP_HEIGHT + 60,
  );
};

const handleCollisions = (game: GameState, timeMs: number): void => {
  const destroyed = new Set<number>();

  for (const m of game.missiles) {
    if (m.kind !== 'player' || m.ttl <= 0) continue;

    // ракета игрока сбивает вражескую ракету
    for (const em of game.missiles) {
      if (em.kind !== 'enemy' || em.ttl <= 0) continue;
      if (dist(m.x, m.y, em.x, em.y) < 6) {
        const hx = (m.x + em.x) / 2;
        const hy = (m.y + em.y) / 2;
        spawnExplosion(game, hx, hy);
        m.ttl = 0;
        em.ttl = 0;
        if (game.status === 'playing') {
          game.score += Math.round(SCORE_PER_MISSILE * DIFFICULTY_SCORE_MULT[game.difficulty]);
        }
        break;
      }
    }
    if (m.ttl <= 0) continue;

    // ракета игрока по самолёту врага
    for (const e of game.enemies) {
      if (!destroyed.has(e.id) && dist(m.x, m.y, e.x, e.y) < ENEMY_HIT_RADIUS + 5) {
        destroyed.add(e.id);
        m.ttl = 0;
        break;
      }
    }
  }

  if (destroyed.size > 0) {
    for (const e of game.enemies) {
      if (destroyed.has(e.id)) {
        spawnExplosion(game, e.x, e.y);
      }
    }
    game.enemies = game.enemies.filter((e) => !destroyed.has(e.id));
    game.kills += destroyed.size;
    game.killsThisWave += destroyed.size;
    if (game.status === 'playing') {
      game.score += Math.round(destroyed.size * SCORE_PER_KILL * DIFFICULTY_SCORE_MULT[game.difficulty]);
    }
  }

  // вражеские ракеты по игроку
  if (game.status === 'playing') {
    for (const m of game.missiles) {
      if (m.kind !== 'enemy' || m.ttl <= 0) continue;
      if (dist(m.x, m.y, game.player.x, game.player.y) < PLAYER_HIT_RADIUS + 5) {
        if (timeMs < game.invulnerableUntil) continue;
        spawnExplosion(game, game.player.x, game.player.y);
        m.ttl = 0;
        game.lives -= 1;
        game.invulnerableUntil = timeMs + INVULNERABILITY_MS;
        if (game.lives <= 0) {
          game.status = 'lost';
        }
        break;
      }
    }
  }

  game.missiles = game.missiles.filter((m) => m.ttl > 0);
};

const updateExplosions = (game: GameState, dt: number): void => {
  for (const ex of game.explosions) {
    ex.t += dt;
    for (const pt of ex.particles) {
      pt.t += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 1 - 1.5 * dt;
      pt.vy *= 1 - 1.5 * dt;
    }
  }
  game.explosions = game.explosions.filter((ex) => ex.t < ex.ttl);
};

export const update = (game: GameState, dt: number, timeMs: number): void => {
  const sdt = dt / TIME_SCALE;
  const p = game.player;
  const keys = game.keys;

  const left = keys.has('a') || keys.has('arrowleft');
  const right = keys.has('d') || keys.has('arrowright');
  const thrust = keys.has('w') || keys.has('arrowup');
  const brake = keys.has('s') || keys.has('arrowdown');
  const boostHeld = keys.has('f');

  const turnDir = (right ? 1 : 0) - (left ? 1 : 0);
  if (left) p.angle -= PLAYER_ROTATION_SPEED * sdt;
  if (right) p.angle += PLAYER_ROTATION_SPEED * sdt;
  p.angle = normalizeAngle(p.angle);
  p.bank = clamp(-turnDir * BANK_MAX, -BANK_MAX, BANK_MAX);

  if (boostHeld && p.boost > 0) {
    p.boosting = true;
    p.speed = Math.min(PLAYER_BOOST_SPEED, p.speed + PLAYER_BOOST_ACCEL * sdt);
    p.boost = Math.max(0, p.boost - BOOST_DRAIN_RATE * sdt);
  } else {
    p.boosting = false;
    p.boost = Math.min(BOOST_MAX, p.boost + BOOST_RECHARGE_RATE * sdt);
    if (thrust) p.speed = Math.min(PLAYER_MAX_SPEED, p.speed + PLAYER_ACCEL * sdt);
  }
  if (brake) p.speed = Math.max(PLAYER_MIN_SPEED, p.speed - PLAYER_BRAKE * sdt);
  if (!p.boosting && !thrust && !brake) p.speed = Math.max(PLAYER_MIN_SPEED, p.speed - PLAYER_DRAG * sdt);

  p.x = clamp(p.x + Math.cos(p.angle) * p.speed * sdt, PLAYER_MARGIN, MAP_WIDTH - PLAYER_MARGIN);
  p.y = clamp(p.y + Math.sin(p.angle) * p.speed * sdt, PLAYER_MARGIN, MAP_HEIGHT - PLAYER_MARGIN);

  if (keys.has(' ')) fire(game, timeMs);

  updateEnemies(game, sdt, timeMs);
  updateMissiles(game, sdt);
  handleCollisions(game, timeMs);
  updateExplosions(game, sdt);

  if (game.status !== 'playing') return;

  if (game.enemies.length === 0) {
    if (game.waveDelay > 0) {
      game.waveDelay -= sdt;
      if (game.waveDelay <= 0) {
        game.waveDelay = 0;
        game.wave += 1;
        spawnWave(game);
      }
    } else {
      // волна зачищена — бонус и короткая передышка
      game.score += Math.round(
        SCORE_PER_WAVE * game.wave * DIFFICULTY_SCORE_MULT[game.difficulty],
      );
      game.waveDelay = WAVE_DELAY_SEC;
    }
  }
};
