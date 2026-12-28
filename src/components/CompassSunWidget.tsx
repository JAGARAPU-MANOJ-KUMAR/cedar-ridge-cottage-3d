import { computeSunPosition } from '../scene/dimensions';

interface CompassSunWidgetProps {
  hour: number;
  dayOfYear: number;
  elevationDeg: number;
  azimuthDeg: number;
  irradianceWm2: number;
}

/**
 * Interactive SVG Solar Heliodon Dial showing real-time solar azimuth,
 * seasonal trajectory arc, and live clear-sky irradiance telemetry.
 */
export function CompassSunWidget({
  hour,
  dayOfYear,
  elevationDeg,
  azimuthDeg,
  irradianceWm2,
}: CompassSunWidgetProps) {
  const size = 148;
  const c = size / 2;
  const r = 52;

  const pathPts: string[] = [];
  for (let i = 0; i <= 32; i++) {
    const h = 5.5 + (i / 32) * 14.0;
    const [sx, , sz] = computeSunPosition(h, dayOfYear, 1);
    const len = Math.max(0.001, Math.hypot(sx, sz));
    const elScale = Math.max(0.28, Math.min(1, len));
    const px = c + (sx / len) * elScale * r;
    const py = c + (sz / len) * elScale * r;
    pathPts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
  }

  const [curX, , curZ] = computeSunPosition(hour, dayOfYear, 1);
  const curLen = Math.max(0.001, Math.hypot(curX, curZ));
  const curScale = Math.max(0.28, Math.min(1, curLen));
  const sunX = c + (curX / curLen) * curScale * r;
  const sunY = c + (curZ / curLen) * curScale * r;
  const isDay = elevationDeg > 0;

  return (
    <div className="flex items-center gap-3 bg-[#15191d] border border-[#252b31] p-2.5" style={{ borderRadius: 4 }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="w-[106px] h-[106px] shrink-0"
        aria-label="Solar heliodon compass showing sun azimuth and seasonal path"
      >
        <circle cx={c} cy={c} r={r} fill="rgba(0,0,0,0.28)" stroke="#2c343c" strokeWidth="1" />
        <circle cx={c} cy={c} r={r * 0.66} fill="none" stroke="#22282f" strokeWidth="0.8" strokeDasharray="2 2" />
        <circle cx={c} cy={c} r={r * 0.33} fill="none" stroke="#22282f" strokeWidth="0.8" strokeDasharray="2 2" />

        <line x1={c - r} y1={c} x2={c + r} y2={c} stroke="#22282f" strokeWidth="0.8" />
        <line x1={c} y1={c - r} x2={c} y2={c + r} stroke="#22282f" strokeWidth="0.8" />

        <path
          d={`M ${c - 8} ${c - 6} L ${c + 8} ${c - 6} L ${c + 8} ${c + 3} L ${c - 2} ${c + 3} L ${c - 2} ${c + 6} L ${c - 8} ${c + 6} Z`}
          fill="rgba(238,241,244,0.28)"
        />

        <path d={pathPts.join(' ')} fill="none" stroke="#4fa39a" strokeWidth="1.6" strokeOpacity="0.9" />

        <line
          x1={c}
          y1={c}
          x2={sunX}
          y2={sunY}
          stroke={isDay ? '#88d0c7' : '#7b99cc'}
          strokeWidth="1"
          strokeDasharray="2 2"
        />

        <circle
          cx={sunX}
          cy={sunY}
          r={isDay ? 5.5 : 4.2}
          fill={isDay ? '#f0c869' : '#85a6dc'}
          stroke="#0f1215"
          strokeWidth="1.2"
        />

        <g fill="#a3aeb9" fontSize="11" fontWeight="600" textAnchor="middle">
          <text x={c} y={13}>N</text>
          <text x={c} y={size - 5}>S</text>
          <text x={9} y={c + 4}>E</text>
          <text x={size - 9} y={c + 4}>W</text>
        </g>
      </svg>

      <div className="flex-1 min-w-0 space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[11px] text-[#98a3ae]">Elevation</span>
          <span className="text-xs font-semibold tabular-nums text-[#eef1f4]">
            {elevationDeg.toFixed(1)}°
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[11px] text-[#98a3ae]">Azimuth</span>
          <span className="text-xs font-semibold tabular-nums text-[#eef1f4]">
            {azimuthDeg}°
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[11px] text-[#98a3ae]">Irradiance</span>
          <span className="text-xs font-semibold tabular-nums text-[#5cb8ae]">
            {irradianceWm2} W/m²
          </span>
        </div>
        <div className="pt-1 border-t border-[#252b31] text-[11px] text-[#8d98a4]">
          {isDay ? 'Direct solar exposure' : 'Twilight · lamps active'}
        </div>
      </div>
    </div>
  );
}
