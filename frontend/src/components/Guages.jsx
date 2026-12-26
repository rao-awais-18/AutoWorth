import React from "react";

// Reusable Animated SVG Car Meter Dial (Pure SVG, Zero Lag)
export function MeterDial({
  value = 50,
  min = 0,
  max = 100,
  size = 180,
  label = "",
  sublabel = "",
  displayValue = "",
  accent = "#38BDF8",
  zones = null, // optional: [{ from: 0, to: 0.35, color: "#10B981" }, ...]
}) {
  const pct = Math.max(0, Math.min(1, (value - min) / Math.max(1e-6, max - min)));
  const startAngle = -135;
  const endAngle = 135;
  const needleAngle = startAngle + pct * (endAngle - startAngle);

  const cx = 100;
  const cy = 100;
  const r = 74;

  const polar = (angleDeg, radius) => {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
  };

  const arcPath = (a1, a2, radius = r) => {
    const s = polar(a1, radius);
    const e = polar(a2, radius);
    const large = Math.abs(a2 - a1) > 180 ? 1 : 0;
    return `M ${s.x} ${s.y} A ${radius} ${radius} 0 ${large} 1 ${e.x} ${e.y}`;
  };

  const ticks = Array.from({ length: 19 }, (_, i) => {
    const a = startAngle + (i / 18) * (endAngle - startAngle);
    const major = i % 3 === 0;
    const p1 = polar(a, major ? r - 11 : r - 6);
    const p2 = polar(a, r - 1);
    return { p1, p2, major, i };
  });

  const activeEnd = startAngle + pct * (endAngle - startAngle);

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size} viewBox="0 0 200 200" className="overflow-visible">
        {/* Outer Subtle Ring */}
        <circle cx={cx} cy={cy} r="90" fill="none" stroke="#1E293B" strokeWidth="1.5" />

        {/* Track Background */}
        <path
          d={arcPath(startAngle, endAngle)}
          fill="none"
          stroke="#1E293B"
          strokeWidth="10"
          strokeLinecap="round"
        />

        {/* Optional Multi-Color Zones (for Main Speedometer) */}
        {zones ? (
          zones.map((z, idx) => (
            <path
              key={idx}
              d={arcPath(
                startAngle + z.from * (endAngle - startAngle),
                startAngle + z.to * (endAngle - startAngle)
              )}
              fill="none"
              stroke={z.color}
              strokeWidth="10"
              strokeLinecap="butt"
              opacity="0.85"
            />
          ))
        ) : (
          <path
            d={arcPath(startAngle, activeEnd)}
            fill="none"
            stroke={accent}
            strokeWidth="10"
            strokeLinecap="round"
            style={{ transition: "all 0.55s cubic-bezier(0.22, 1, 0.36, 1)" }}
          />
        )}

        {/* Tick Marks */}
        {ticks.map((t) => (
          <line
            key={t.i}
            x1={t.p1.x}
            y1={t.p1.y}
            x2={t.p2.x}
            y2={t.p2.y}
            stroke={t.major ? "#94A3B8" : "#475569"}
            strokeWidth={t.major ? "2" : "1"}
            strokeLinecap="round"
          />
        ))}

        {/* Live Animated Needle */}
        <g
          transform={`rotate(${needleAngle} ${cx} ${cy})`}
          style={{ transition: "transform 0.65s cubic-bezier(0.22, 1, 0.36, 1)" }}
        >
          <polygon points={`${cx - 3.5},${cy + 8} ${cx + 3.5},${cy + 8} ${cx},${cy - 62}`} fill={accent} />
          <circle cx={cx} cy={cy} r="7" fill="#0F172A" stroke={accent} strokeWidth="2.5" />
        </g>

{/* Center Readout */}
        <text
          x={cx}
          y={cy + 34}
          textAnchor="middle"
          fill="#F8FAFC"
          className="font-mono text-[21px] font-bold"
        >
          {displayValue}
        </text>
        {label && (
          <text
            x={cx}
            y={cy + 50}
            textAnchor="middle"
            fill="#CBD5E1"
            className="text-[10px] font-medium uppercase tracking-widest"
          >
            {label}
          </text>
        )}
      </svg>
      {sublabel && (
        <p className="-mt-3 font-mono text-[11px] text-slate-400">{sublabel}</p>
      )}
    </div>
  );
}

// Compact Circular Radial Ring (for Models Leaderboard)
export function RadialScoreRing({
  score = 0.85,
  size = 136,
  stroke = 10,
  color = "#38BDF8",
  centerText = "",
  subText = "",
}) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, score));
  const offset = circ * (1 - clamped);

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#1E293B" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.7s ease" }}
        />
      </svg>
      <div className="absolute flex flex-col items-center text-center">
        <span className="font-mono text-xl font-bold text-white">{centerText}</span>
        {subText && <span className="text-[10px] uppercase tracking-wider text-slate-400">{subText}</span>}
      </div>
    </div>
  );
}