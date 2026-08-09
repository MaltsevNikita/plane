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

export default function TouchControls({ onKey }: TouchControlsProps) {
  const onKeyRef = useRef(onKey);
  onKeyRef.current = onKey;

  const releaseKeys = useCallback(() => {
    const keys = ['a', 'd', 'f', ' '];
    for (const k of keys) onKeyRef.current(k, false);
  }, []);

  useEffect(() => {
    releaseKeys();
    return releaseKeys;
  }, [releaseKeys]);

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
      <div className="tc-turn-row">
        <button className="tc-btn tc-turn" {...holdButton('a')}>
          ◀
        </button>
        <button className="tc-btn tc-turn" {...holdButton('d')}>
          ▶
        </button>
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
