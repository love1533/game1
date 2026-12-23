'use client';

import { useState, useCallback } from 'react';

// Module-level globals for joystick input (read by game loop)
export let joystickDx = 0;
export let joystickDy = 0;
export let joystickActive = false;

export default function MobileJoystick() {
  const [knobX, setKnobX] = useState(0);
  const [knobY, setKnobY] = useState(0);
  const [active, setActive] = useState(false);
  const [center, setCenter] = useState({ x: 0, y: 0 });

  const baseR = 50;
  const knobR = 22;
  const maxR = 35;

  const handleStart = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    const t = e.touches[0];
    setCenter({ x: t.clientX, y: t.clientY });
    setActive(true);
    joystickActive = true;
  }, []);

  const handleMove = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    if (!active) return;
    const t = e.touches[0];
    let dx = t.clientX - center.x;
    let dy = t.clientY - center.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobX(dx);
    setKnobY(dy);
    joystickDx = dx / maxR;
    joystickDy = dy / maxR;
  }, [active, center]);

  const handleEnd = useCallback(() => {
    setActive(false);
    setKnobX(0);
    setKnobY(0);
    joystickDx = 0;
    joystickDy = 0;
    joystickActive = false;
  }, []);

  return (
    <div
      onTouchStart={handleStart}
      onTouchMove={handleMove}
      onTouchEnd={handleEnd}
      onTouchCancel={handleEnd}
      style={{
        position: 'fixed',
        left: 20,
        bottom: 20,
        width: baseR * 2,
        height: baseR * 2,
        borderRadius: '50%',
        background: 'rgba(255,255,255,0.15)',
        border: '2px solid rgba(255,255,255,0.25)',
        backdropFilter: 'blur(4px)',
        touchAction: 'none',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          width: knobR * 2,
          height: knobR * 2,
          borderRadius: '50%',
          background: active ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.3)',
          border: '2px solid rgba(255,255,255,0.4)',
          transform: `translate(${knobX}px, ${knobY}px)`,
          transition: active ? 'none' : 'transform 0.15s ease-out',
        }}
      />
    </div>
  );
}
