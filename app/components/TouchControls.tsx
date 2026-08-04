'use client';

import {
  useCallback,
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from 'react';

interface TouchControlsProps {
  onKey: (key: string, down: boolean) => void;
}

const DEAD_ZONE = 0.22;

export default function TouchControls({ onKey }: TouchControlsProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const onKeyRef = useRef(onKey);
  onKeyRef.current = onKey;

  const releaseKeys = useCallback(() => {
    const keys = ['w', 's', 'a', 'd', 'f', ' '];
    for (const k of keys) onKeyRef.current(k, false);
  }, []);

  useEffect(() => {
    releaseKeys();
    return releaseKeys;
  }, [releaseKeys]);

  const applyJoystick = (e: ReactPointerEvent<HTMLDivElement>) => {
    const base = baseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const radius = rect.width / 2;
    let dx = (e.clientX - (rect.left + radius)) / radius;
    let dy = (e.clientY - (rect.top + radius)) / radius;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    const move = radius * 0.55;
    if (thumbRef.current) {
      thumbRef.current.style.transform = `translate(${dx * move}px, ${dy * move}px)`;
    }
    onKeyRef.current('w', dy < -DEAD_ZONE);
    onKeyRef.current('s', dy > DEAD_ZONE);
    onKeyRef.current('a', dx < -DEAD_ZONE);
    onKeyRef.current('d', dx > DEAD_ZONE);
  };

  const onJoystickDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== null) return;
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    applyJoystick(e);
  };

  const onJoystickMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerIdRef.current) return;
    applyJoystick(e);
  };

  const onJoystickEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerIdRef.current) return;
    pointerIdRef.current = null;
    if (thumbRef.current) thumbRef.current.style.transform = 'translate(0, 0)';
    onKeyRef.current('w', false);
    onKeyRef.current('s', false);
    onKeyRef.current('a', false);
    onKeyRef.current('d', false);
  };

  const holdButton = (key: string) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      onKeyRef.current(key, true);
    },
    onPointerUp: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      onKeyRef.current(key, false);
    },
    onPointerCancel: () => onKeyRef.current(key, false),
    onContextMenu: (e: React.MouseEvent<HTMLButtonElement>) => e.preventDefault(),
  });

  return (
    <div className="touch-controls">
      <div
        ref={baseRef}
        className="tc-joystick"
        onPointerDown={onJoystickDown}
        onPointerMove={onJoystickMove}
        onPointerUp={onJoystickEnd}
        onPointerCancel={onJoystickEnd}
      >
        <div ref={thumbRef} className="tc-joystick-thumb" />
      </div>
      <button className="tc-btn tc-fire" {...holdButton(' ')}>
        ОГОНЬ
      </button>
      <button className="tc-btn tc-boost" {...holdButton('f')}>
        ФОРСАЖ
      </button>
    </div>
  );
}
