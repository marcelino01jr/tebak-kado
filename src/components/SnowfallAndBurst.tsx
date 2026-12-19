import React, { useMemo } from 'react';

export interface BurstParticle {
  id: number;
  left: string;
  delay: string;
  size: string;
  drift: string;
  spin: string;
  symbol: string;
  color: string;
}

interface SnowfallAndBurstProps {
  snowEnabled: boolean;
  burstParticles: BurstParticle[];
}

export const SnowfallAndBurst: React.FC<SnowfallAndBurstProps> = ({
  snowEnabled,
  burstParticles,
}) => {
  const snowflakes = useMemo(() => {
    return Array.from({ length: 22 }, (_, i) => ({
      id: i,
      left: `${(i * 4.6 + (i % 3) * 1.3) % 98}%`,
      duration: `${10 + (i % 6) * 2.4}s`,
      delay: `${-(i * 1.3)}s`,
      size: `${10 + (i % 4) * 4}px`,
      drift: `${(i % 2 === 0 ? 1 : -1) * (14 + (i % 5) * 7)}px`,
      opacity: 0.22 + (i % 4) * 0.1,
    }));
  }, []);

  return (
    <>
      {snowEnabled && (
        <div
          className="fixed inset-0 pointer-events-none overflow-hidden z-0"
          aria-hidden="true"
        >
          {snowflakes.map((flake) => (
            <span
              key={flake.id}
              className="absolute top-0 animate-snowfall select-none"
              style={
                {
                  left: flake.left,
                  fontSize: flake.size,
                  color: 'var(--accent)',
                  '--snow-dur': flake.duration,
                  '--snow-drift': flake.drift,
                  '--snow-opacity': String(flake.opacity),
                  animationDelay: flake.delay,
                } as React.CSSProperties
              }
            >
              ❄
            </span>
          ))}
        </div>
      )}

      <div
        className="fixed inset-0 pointer-events-none overflow-hidden z-30"
        aria-hidden="true"
      >
        {burstParticles.map((p) => (
          <span
            key={p.id}
            className="absolute -bottom-8 animate-burst-rise select-none"
            style={
              {
                left: p.left,
                animationDelay: p.delay,
                fontSize: p.size,
                color: p.color,
                '--drift': p.drift,
                '--spin': p.spin,
              } as React.CSSProperties
            }
          >
            {p.symbol}
          </span>
        ))}
      </div>
    </>
  );
};
