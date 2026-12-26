import * as THREE from 'three';
import {
  MAP_WIDTH,
  MAP_HEIGHT,
  type GameState,
  type PlayerState,
  type EnemyState,
  type MissileState,
} from './game';

const CAM_BACK = 90;
const CAM_UP = 55;
const CAM_LOOK_AHEAD = 55;
const HORIZONTAL_FOV = 90;
const FOV_MIN = 40;
const FOV_MAX = 80;
const FLIGHT_HEIGHT = 3;
const BANK_SMOOTH_SPEED = 8;

const computeVerticalFov = (aspect: number): number => {
  const a = Math.max(aspect, 0.1);
  const rad = Math.atan(Math.tan((HORIZONTAL_FOV * Math.PI) / 360) / a);
  return Math.min(FOV_MAX, Math.max(FOV_MIN, (rad * 180) / Math.PI));
};

const toWorldX = (gameX: number): number => gameX - MAP_WIDTH / 2;
const toWorldZ = (gameY: number): number => gameY - MAP_HEIGHT / 2;

const worldForward = (angle: number): { x: number; z: number } => ({
  x: Math.cos(angle),
  z: Math.sin(angle),
});

const SKY_TOP = '#3f7fd4';
const SKY_HORIZON = '#d4eaff';

const createSkyTexture = (): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, SKY_TOP);
  grad.addColorStop(0.65, '#9cc6ee');
  grad.addColorStop(1, SKY_HORIZON);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1, 512);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

const disposeObject = (obj: THREE.Object3D): void => {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
    else if (mat) mat.dispose();
  });
};

const buildPlane = (color: number, isPlayer: boolean): THREE.Group => {
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';

  const bodyMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.28,
    roughness: 0.55,
    metalness: 0.35,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xff9d2e,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // фюзеляж (вдоль +Z)
  const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(1.7, 7.5, 4, 10), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  group.add(fuselage);

  // нос
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.7, 4, 10), bodyMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = 6;
  group.add(nose);

  // крылья
  const wing = new THREE.Mesh(new THREE.BoxGeometry(12, 0.35, 2.8), bodyMat);
  wing.position.z = 0.6;
  group.add(wing);

  // хвостовой стабилизатор
  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.3, 1.5), bodyMat);
  tailWing.position.z = -4.5;
  group.add(tailWing);

  // киль
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3, 1.7), bodyMat);
  fin.position.set(0, 2.1, -5);
  group.add(fin);

  // кабина
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), darkMat);
  cockpit.scale.set(0.75, 0.75, 1.7);
  cockpit.position.set(0, 1.3, 1.2);
  group.add(cockpit);

  // форсаж (только у игрока)
  if (isPlayer) {
    const burner = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4, 8), glowMat);
    burner.rotation.x = -Math.PI / 2;
    burner.position.z = -6.5;
    burner.visible = false;
    burner.name = 'burner';
    group.add(burner);
  }

  return group;
};

const buildAggroRing = (): THREE.Mesh => {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(17, 21, 40),
    new THREE.MeshBasicMaterial({
      color: 0xff3b3b,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  ring.name = 'aggroRing';
  return ring;
};

interface MissileVisual {
  head: THREE.Mesh;
  tail: THREE.Line;
  tailGeo: THREE.BufferGeometry;
}

const buildMissile = (color: number): MissileVisual => {
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(1.3, 10, 10),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const positions = new Float32Array(6);
  const tailGeo = new THREE.BufferGeometry();
  tailGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const tail = new THREE.Line(
    tailGeo,
    new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  return { head, tail, tailGeo };
};

const updateMissileVisual = (v: MissileVisual, m: MissileState): void => {
  const x = toWorldX(m.x);
  const z = toWorldZ(m.y);
  const dirLen = Math.max(Math.hypot(m.vx, m.vy), 1e-3);
  const dx = (m.vx / dirLen) * 14;
  const dz = (m.vy / dirLen) * 14;

  v.head.position.set(x, FLIGHT_HEIGHT, z);

  const attr = v.tailGeo.getAttribute('position') as THREE.BufferAttribute;
  attr.setXYZ(0, x - dx, FLIGHT_HEIGHT, z - dz);
  attr.setXYZ(1, x, FLIGHT_HEIGHT, z);
  attr.needsUpdate = true;
};

interface ExplosionVisual {
  points: THREE.Points;
  mat: THREE.PointsMaterial;
  geo: THREE.BufferGeometry;
  count: number;
}

const buildExplosion = (count: number): ExplosionVisual => {
  const positions = new Float32Array(count * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffd166,
    size: 5,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  return { points, mat, geo, count };
};

const updateExplosionVisual = (v: ExplosionVisual, particles: Array<{ x: number; y: number }>): void => {
  const attr = v.geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < v.count; i++) {
    const p = particles[i];
    if (p) {
      attr.setXYZ(i, toWorldX(p.x), FLIGHT_HEIGHT, toWorldZ(p.y));
    }
  }
  attr.needsUpdate = true;
};

export class GameRenderer {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private container: HTMLDivElement;

  private playerGroup: THREE.Group;
  private enemyMeshes = new Map<number, THREE.Group>();
  private missileMeshes = new Map<number, MissileVisual>();
  private explosionMap = new Map<number, ExplosionVisual>();
  private bankMap = new WeakMap<THREE.Group, number>();

  constructor(container: HTMLDivElement) {
    this.container = container;

    this.renderer = new THREE.WebGLRenderer({ antialias: false });
    this.renderer.setClearColor(0xd4eaff);

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xd9e9f7, 600, 3200);

    const initialAspect = container.clientWidth / Math.max(container.clientHeight, 1);
    this.camera = new THREE.PerspectiveCamera(computeVerticalFov(initialAspect), initialAspect, 1, 4500);

    // небо (упрощённая геометрия)
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(2000, 16, 10),
      new THREE.MeshBasicMaterial({
        map: createSkyTexture(),
        side: THREE.BackSide,
        fog: false,
      }),
    );
    this.scene.add(sky);

    // свет (ясный день)
    const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x8a9a6b, 1.0);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffffe8, 1.5);
    sun.position.set(800, 1400, 600);
    this.scene.add(sun);

    const ambient = new THREE.AmbientLight(0xffffff, 0.35);
    this.scene.add(ambient);

    // земля — трава (упрощённый материал)
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(MAP_WIDTH, MAP_HEIGHT),
      new THREE.MeshLambertMaterial({ color: 0x6f9f45 }),
    );
    ground.rotation.x = -Math.PI / 2;
    this.scene.add(ground);

    // красная граница карты
    const borderEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(MAP_WIDTH, 1, MAP_HEIGHT));
    const border = new THREE.LineSegments(
      borderEdges,
      new THREE.LineBasicMaterial({ color: 0xff3b3b }),
    );
    border.position.y = 0.1;
    this.scene.add(border);

    // самолёт игрока
    this.playerGroup = buildPlane(0x22c55e, true);
    this.playerGroup.position.y = FLIGHT_HEIGHT;
    this.scene.add(this.playerGroup);
  }

  resize = (): void => {
    const w = this.container.clientWidth;
    const h = Math.max(this.container.clientHeight, 1);
    // Оптимизация для слабых устройств: уменьшаем разрешение
    const dpr = Math.min(window.devicePixelRatio || 1, 0.8);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
    const aspect = w / h;
    this.camera.fov = computeVerticalFov(aspect);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  };

  private syncEnemies(game: GameState): void {
    const wanted = new Set(game.enemies.map((e) => e.id));
    for (const id of [...this.enemyMeshes.keys()]) {
      if (!wanted.has(id)) {
        const mesh = this.enemyMeshes.get(id);
        if (mesh) {
          this.scene.remove(mesh);
          disposeObject(mesh);
        }
        this.enemyMeshes.delete(id);
      }
    }
    for (const e of game.enemies) {
      if (!this.enemyMeshes.has(e.id)) {
        const group = buildPlane(0xef4444, false);
        group.add(buildAggroRing());
        group.position.y = FLIGHT_HEIGHT;
        this.scene.add(group);
        this.enemyMeshes.set(e.id, group);
      }
    }
  }

  private syncMissiles(game: GameState): void {
    const wanted = new Set(game.missiles.map((m) => m.id));
    for (const id of [...this.missileMeshes.keys()]) {
      if (!wanted.has(id)) {
        const vis = this.missileMeshes.get(id);
        if (vis) {
          this.scene.remove(vis.head);
          this.scene.remove(vis.tail);
          vis.head.geometry.dispose();
          (vis.head.material as THREE.Material).dispose();
          vis.tailGeo.dispose();
          (vis.tail.material as THREE.Material).dispose();
        }
        this.missileMeshes.delete(id);
      }
    }
    for (const m of game.missiles) {
      if (!this.missileMeshes.has(m.id)) {
        const color = m.kind === 'player' ? 0xfbbf24 : 0xef4444;
        const vis = buildMissile(color);
        this.scene.add(vis.head);
        this.scene.add(vis.tail);
        this.missileMeshes.set(m.id, vis);
      }
    }
  }

  private syncExplosions(game: GameState): void {
    const wanted = new Set(game.explosions.map((e) => e.id));
    for (const id of [...this.explosionMap.keys()]) {
      if (!wanted.has(id)) {
        const vis = this.explosionMap.get(id);
        if (vis) {
          this.scene.remove(vis.points);
          vis.geo.dispose();
          vis.mat.dispose();
        }
        this.explosionMap.delete(id);
      }
    }
    for (const ex of game.explosions) {
      if (!this.explosionMap.has(ex.id)) {
        const vis = buildExplosion(ex.particles.length);
        this.scene.add(vis.points);
        this.explosionMap.set(ex.id, vis);
      }
    }
  }

  private updatePlaneMesh(
    mesh: THREE.Group,
    p: Pick<PlayerState | EnemyState, 'x' | 'y' | 'angle' | 'bank'>,
    dt: number,
  ): void {
    mesh.position.set(toWorldX(p.x), FLIGHT_HEIGHT, toWorldZ(p.y));
    mesh.rotation.y = Math.PI / 2 - p.angle;
    const cur = this.bankMap.get(mesh) ?? p.bank;
    const f = 1 - Math.exp(-dt * BANK_SMOOTH_SPEED);
    const next = cur + (p.bank - cur) * f;
    this.bankMap.set(mesh, next);
    mesh.rotation.z = -next;
  }

  render(game: GameState, dt: number, timeMs: number): void {
    // игрок
    this.updatePlaneMesh(this.playerGroup, game.player, dt);
    const invulnerable = timeMs < game.invulnerableUntil;
    this.playerGroup.visible = !invulnerable || Math.floor(timeMs / 110) % 2 === 0;
    const thrusting = game.keys.has('w') || game.keys.has('arrowup');
    const boosting = game.player.boosting;
    const burner = this.playerGroup.getObjectByName('burner') as THREE.Mesh | undefined;
    if (burner) {
      burner.visible = thrusting || boosting;
      const mat = burner.material as THREE.MeshBasicMaterial;
      if (boosting) {
        mat.color.set(0xbfe8ff);
        mat.opacity = 1;
        const flicker = 1.8 + Math.sin(timeMs * 0.05) * 0.5;
        burner.scale.z = flicker;
      } else if (thrusting) {
        mat.color.set(0xff9d2e);
        mat.opacity = 0.9;
        const flicker = 0.7 + Math.sin(timeMs * 0.03) * 0.3;
        burner.scale.z = flicker;
      }
    }

    // враги
    this.syncEnemies(game);
    for (const e of game.enemies) {
      const mesh = this.enemyMeshes.get(e.id);
      if (!mesh) continue;
      this.updatePlaneMesh(mesh, e, dt);
      const ring = mesh.getObjectByName('aggroRing') as THREE.Mesh | undefined;
      if (ring) ring.visible = e.aggro;
    }

    // ракеты
    this.syncMissiles(game);
    for (const m of game.missiles) {
      const vis = this.missileMeshes.get(m.id);
      if (vis) updateMissileVisual(vis, m);
    }

    // взрывы
    this.syncExplosions(game);
    for (const ex of game.explosions) {
      const vis = this.explosionMap.get(ex.id);
      if (!vis) continue;
      updateExplosionVisual(vis, ex.particles);
      vis.mat.opacity = clamp01(1 - ex.t / ex.ttl);
    }

    // жёстко привязанная камера сзади-сверху
    const f = worldForward(game.player.angle);
    const px = toWorldX(game.player.x);
    const pz = toWorldZ(game.player.y);
    this.camera.position.set(
      px - f.x * CAM_BACK,
      CAM_UP,
      pz - f.z * CAM_BACK,
    );
    this.camera.lookAt(px + f.x * CAM_LOOK_AHEAD, 6, pz + f.z * CAM_LOOK_AHEAD);

    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.container.removeChild(this.renderer.domElement);
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) mat.dispose();
    });
    this.renderer.dispose();
  }
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
