import { MAP_WIDTH, type GameState } from './game';

export const MINIMAP_SIZE = 180;

const toMap = (v: number, size: number): number => (v / MAP_WIDTH) * size;

const drawPlane = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  color: string,
  scale: number,
): void => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(4.5, 0);
  ctx.lineTo(-2, 4.2);
  ctx.lineTo(-1.2, 0);
  ctx.lineTo(-2, -4.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};

const drawPlayerPlane = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  color: string,
  scale: number,
): void => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;

  ctx.beginPath();
  // фюзеляж
  ctx.moveTo(6, 0);
  ctx.lineTo(2.5, 0.9);
  ctx.lineTo(-2.5, 0.8);
  ctx.lineTo(-4.8, 0.5);
  ctx.lineTo(-5.6, 0);
  ctx.lineTo(-4.8, -0.5);
  ctx.lineTo(-2.5, -0.8);
  ctx.lineTo(2.5, -0.9);
  ctx.closePath();
  ctx.fill();

  // правое крыло
  ctx.beginPath();
  ctx.moveTo(0.8, 1.0);
  ctx.lineTo(-0.6, 3.8);
  ctx.lineTo(-2.2, 3.6);
  ctx.lineTo(-1.6, 0.9);
  ctx.closePath();
  ctx.fill();

  // левое крыло
  ctx.beginPath();
  ctx.moveTo(0.8, -1.0);
  ctx.lineTo(-0.6, -3.8);
  ctx.lineTo(-2.2, -3.6);
  ctx.lineTo(-1.6, -0.9);
  ctx.closePath();
  ctx.fill();

  // правый хвостовой стабилизатор
  ctx.beginPath();
  ctx.moveTo(-3.4, 0.5);
  ctx.lineTo(-4.0, 2.0);
  ctx.lineTo(-5.0, 1.9);
  ctx.lineTo(-4.6, 0.5);
  ctx.closePath();
  ctx.fill();

  // левый хвостовой стабилизатор
  ctx.beginPath();
  ctx.moveTo(-3.4, -0.5);
  ctx.lineTo(-4.0, -2.0);
  ctx.lineTo(-5.0, -1.9);
  ctx.lineTo(-4.6, -0.5);
  ctx.closePath();
  ctx.fill();

  // кабина
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(1.9, 0, 1.1, 0.75, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

export const drawMinimap = (
  ctx: CanvasRenderingContext2D,
  game: GameState,
  size: number,
): void => {
  ctx.clearRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(5, 7, 13, 0.72)';
  ctx.fillRect(0, 0, size, size);

  // граница карты
  ctx.strokeStyle = 'rgba(255, 60, 60, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(0, 0, size, size);

  // круг агро вокруг игрока
  const px = toMap(game.player.x, size);
  const py = toMap(game.player.y, size);
  const aggroRadius = (game.config.aggroRange / MAP_WIDTH) * size;
  ctx.beginPath();
  ctx.arc(px, py, aggroRadius, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(120, 200, 160, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // ракеты
  for (const m of game.missiles) {
    ctx.fillStyle = m.kind === 'player' ? '#ffd83d' : '#ff4b3b';
    ctx.beginPath();
    ctx.arc(toMap(m.x, size), toMap(m.y, size), 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // враги
  for (const e of game.enemies) {
    drawPlane(
      ctx,
      toMap(e.x, size),
      toMap(e.y, size),
      e.angle,
      e.aggro ? '#ff3b3b' : '#ff8c8c',
      0.8,
    );
  }

  // игрок с направлением
  drawPlayerPlane(ctx, px, py, game.player.angle, '#22c55e', 1.0);
};
