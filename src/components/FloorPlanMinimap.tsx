import { Minimize2, Maximize2 } from 'lucide-react';
import { HOUSE, type CameraPresetId } from '../scene/dimensions';
import type { CameraPose } from '../scene/HouseSceneEngine';

interface FloorPlanMinimapProps {
  pose: CameraPose;
  activeView: CameraPresetId;
  doorsOpen: boolean;
  open: boolean;
  onToggleOpen: () => void;
  onSelectRoom: (id: CameraPresetId) => void;
}

const VB_W = 240;
const VB_H = 196;
const SCALE = 17.5;
const CX = VB_W / 2;
const CZ = VB_H / 2 + 4;

function wx(x: number) {
  return CX + x * SCALE;
}
function wz(z: number) {
  return CZ + z * SCALE;
}

export function FloorPlanMinimap({
  pose,
  activeView,
  doorsOpen,
  open,
  onToggleOpen,
  onSelectRoom,
}: FloorPlanMinimapProps) {
  if (!open) {
    return (
      <button
        type="button"
        onClick={onToggleOpen}
        aria-label="Show floor plan minimap"
        className="pointer-events-auto flex items-center gap-2 border border-[#252b31] bg-[#0f1215]/92 px-3 py-2 text-xs font-medium text-[#eef1f4] hover:bg-[#191e23] transition-colors cursor-pointer"
        style={{ borderRadius: 4 }}
      >
        <Maximize2 className="h-3.5 w-3.5 text-[#4fa39a]" />
        <span>Floor Plan</span>
      </button>
    );
  }

  const rawPx = wx(pose.x);
  const rawPz = wz(pose.z);
  const clampedX = Math.max(12, Math.min(VB_W - 12, rawPx));
  const clampedZ = Math.max(12, Math.min(VB_H - 12, rawPz));
  const coneLen = 36;
  const halfFov = ((Math.min(62, Math.max(24, pose.fovDeg)) * Math.PI) / 180) * 0.5;
  const dirX = Math.sin(pose.yawRad);
  const dirZ = -Math.cos(pose.yawRad);
  const leftX = clampedX + Math.sin(pose.yawRad - halfFov) * coneLen;
  const leftZ = clampedZ - Math.cos(pose.yawRad - halfFov) * coneLen;
  const rightX = clampedX + Math.sin(pose.yawRad + halfFov) * coneLen;
  const rightZ = clampedZ - Math.cos(pose.yawRad + halfFov) * coneLen;

  const isRoomActive = (id: CameraPresetId) => activeView === id;

  return (
    <div
      className="pointer-events-auto w-[262px] border border-[#252b31] bg-[#0f1215]/94 text-[#eef1f4]"
      style={{ borderRadius: 4 }}
    >
      <div className="flex items-center justify-between border-b border-[#22272e] px-2.5 py-2">
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 bg-[#4fa39a]" style={{ borderRadius: 1 }} />
          <span className="text-xs font-semibold tracking-tight text-[#eef1f4]">
            Plan Navigator
          </span>
          <span className="text-[11px] text-[#8d98a4] tabular-nums">1:120</span>
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          aria-label="Collapse floor plan minimap"
          className="p-0.5 text-[#98a3ae] hover:text-white transition-colors cursor-pointer"
        >
          <Minimize2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="p-2">
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          className="w-full h-auto block bg-[#14181c]"
          style={{ borderRadius: 2 }}
          role="img"
          aria-label="Interactive architectural floor plan minimap showing live camera cone"
        >
          <defs>
            <pattern id="fpGrid" width="17.5" height="17.5" patternUnits="userSpaceOnUse">
              <path
                d="M 17.5 0 L 0 0 0 17.5"
                fill="none"
                stroke="rgba(255,255,255,0.035)"
                strokeWidth="0.6"
              />
            </pattern>
          </defs>
          <rect x="0" y="0" width={VB_W} height={VB_H} fill="url(#fpGrid)" />

          {/* Rear wood deck */}
          <rect
            x={wx(-4.15)}
            y={wz(HOUSE.backZ - 0.85)}
            width={2.4 * SCALE}
            height={0.85 * SCALE}
            fill="rgba(120,148,142,0.18)"
            stroke="rgba(130,175,168,0.42)"
            strokeWidth="0.8"
          />

          {/* Interactive Clickable Room Zones */}
          <rect
            x={wx(-5.0)}
            y={wz(-4.0)}
            width={3.8 * SCALE}
            height={3.45 * SCALE}
            fill={isRoomActive('living') ? 'rgba(79,163,154,0.28)' : 'rgba(255,255,255,0.035)'}
            className="cursor-pointer transition-colors hover:fill-[#4fa39a]/22"
            onClick={() => onSelectRoom('living')}
          />
          <rect
            x={wx(-5.0)}
            y={wz(-0.55)}
            width={3.8 * SCALE}
            height={4.6 * SCALE}
            fill={isRoomActive('kitchen') ? 'rgba(79,163,154,0.28)' : 'rgba(255,255,255,0.025)'}
            className="cursor-pointer transition-colors hover:fill-[#4fa39a]/22"
            onClick={() => onSelectRoom('kitchen')}
          />
          <rect
            x={wx(-1.2)}
            y={wz(-4.0)}
            width={2.88 * SCALE}
            height={3.05 * SCALE}
            fill={isRoomActive('bathroom') ? 'rgba(79,163,154,0.28)' : 'rgba(105,168,196,0.1)'}
            className="cursor-pointer transition-colors hover:fill-[#4fa39a]/22"
            onClick={() => onSelectRoom('bathroom')}
          />
          <rect
            x={wx(-1.2)}
            y={wz(-0.95)}
            width={2.88 * SCALE}
            height={2.9 * SCALE}
            fill="rgba(255,255,255,0.02)"
            className="cursor-pointer hover:fill-[#4fa39a]/18"
            onClick={() => onSelectRoom('plan')}
          />
          <rect
            x={wx(1.68)}
            y={wz(-4.0)}
            width={3.32 * SCALE}
            height={5.95 * SCALE}
            fill={isRoomActive('bedroom') ? 'rgba(79,163,154,0.28)' : 'rgba(255,255,255,0.035)'}
            className="cursor-pointer transition-colors hover:fill-[#4fa39a]/22"
            onClick={() => onSelectRoom('bedroom')}
          />
          <rect
            x={wx(-1.2)}
            y={wz(HOUSE.porchWallZ)}
            width={6.4 * SCALE}
            height={2.1 * SCALE}
            fill={isRoomActive('porch') ? 'rgba(79,163,154,0.28)' : 'rgba(120,148,142,0.12)'}
            className="cursor-pointer transition-colors hover:fill-[#4fa39a]/22"
            onClick={() => onSelectRoom('porch')}
          />

          {/* Furniture Silhouettes */}
          <rect x={wx(-2.16)} y={wz(-3.2)} width={0.8 * SCALE} height={2.0 * SCALE} fill="rgba(238,241,244,0.16)" />
          <rect x={wx(-3.3)} y={wz(-2.72)} width={0.65 * SCALE} height={1.1 * SCALE} fill="rgba(238,241,244,0.1)" />
          <rect x={wx(-4.1)} y={wz(0.11)} width={1.56 * SCALE} height={0.9 * SCALE} fill="rgba(238,241,244,0.16)" />
          <path
            d={`M ${wx(-4.98)} ${wz(1.66)} L ${wx(-4.36)} ${wz(1.66)} L ${wx(-4.36)} ${wz(3.4)} L ${wx(-2.22)} ${wz(3.4)} L ${wx(-2.22)} ${wz(4.02)} L ${wx(-4.98)} ${wz(4.02)} Z`}
            fill="rgba(238,241,244,0.16)"
          />
          <rect
            x={wx(0.6)}
            y={wz(-2.04)}
            width={0.98 * SCALE}
            height={0.98 * SCALE}
            fill="rgba(105,178,204,0.24)"
            stroke="rgba(140,204,226,0.45)"
            strokeWidth="0.6"
          />
          <rect x={wx(2.74)} y={wz(-3.88)} width={1.68 * SCALE} height={2.05 * SCALE} fill="rgba(238,241,244,0.18)" />
          <rect x={wx(1.75)} y={wz(-3.92)} width={0.56 * SCALE} height={2.12 * SCALE} fill="rgba(238,241,244,0.12)" />

          {/* Porch Steps */}
          <rect
            x={wx(HOUSE.porchStepX0)}
            y={wz(HOUSE.frontZ)}
            width={(HOUSE.porchStepX1 - HOUSE.porchStepX0) * SCALE}
            height={0.7 * SCALE}
            fill="rgba(120,148,142,0.16)"
            stroke="rgba(238,241,244,0.22)"
            strokeWidth="0.6"
          />

          {/* Architectural Walls */}
          <path
            d={`
              M ${wx(-5.2)} ${wz(-4.2)}
              L ${wx(5.2)} ${wz(-4.2)}
              L ${wx(5.2)} ${wz(HOUSE.porchWallZ)}
              L ${wx(-1.2)} ${wz(HOUSE.porchWallZ)}
              L ${wx(-1.2)} ${wz(HOUSE.frontZ)}
              L ${wx(-5.2)} ${wz(HOUSE.frontZ)}
              Z
            `}
            fill="none"
            stroke="#d4dce4"
            strokeWidth="1.9"
          />
          <polyline
            points={`${wx(1.9)},${wz(HOUSE.frontZ - 0.1)} ${wx(5.1)},${wz(HOUSE.frontZ - 0.1)} ${wx(5.1)},${wz(HOUSE.porchWallZ)}`}
            fill="none"
            stroke="rgba(212,220,228,0.45)"
            strokeWidth="1.2"
            strokeDasharray="2 1.5"
          />
          <line x1={wx(-1.2)} y1={wz(-4.1)} x2={wx(-1.2)} y2={wz(-0.25)} stroke="#bcc6d0" strokeWidth="1.2" />
          <line x1={wx(-1.2)} y1={wz(-0.95)} x2={wx(1.68)} y2={wz(-0.95)} stroke="#bcc6d0" strokeWidth="1.2" />
          <line x1={wx(1.68)} y1={wz(-4.1)} x2={wx(1.68)} y2={wz(HOUSE.porchWallZ)} stroke="#bcc6d0" strokeWidth="1.2" />

          {/* Animated Front Entry Door leaf indicator */}
          <line
            x1={wx(-0.92)}
            y1={wz(HOUSE.porchWallZ - 0.1)}
            x2={doorsOpen ? wx(-0.92) : wx(-0.02)}
            y2={doorsOpen ? wz(HOUSE.porchWallZ - 0.98) : wz(HOUSE.porchWallZ - 0.1)}
            stroke="#4fa39a"
            strokeWidth="2.2"
          />

          {/* Crisp legible room labels (>= 11px rendered) */}
          <g fill="#d7e0e8" fontSize="11.2" fontWeight="600" textAnchor="middle" className="pointer-events-none">
            <text x={wx(-3.2)} y={wz(-2.1)}>Liv</text>
            <text x={wx(-3.2)} y={wz(1.55)}>Din</text>
            <text x={wx(-3.2)} y={wz(3.15)}>Kit</text>
            <text x={wx(0.2)} y={wz(-2.4)}>Bath</text>
            <text x={wx(3.5)} y={wz(-0.95)}>Bed</text>
            <text x={wx(2.0)} y={wz(3.4)}>Porch</text>
          </g>

          {/* Compass North Badge */}
          <g transform={`translate(${VB_W - 14}, 14)`}>
            <circle r="10" fill="#0f1215" stroke="#2c343d" strokeWidth="0.8" />
            <text y="3.8" fontSize="11" fill="#5cb8ae" fontWeight="700" textAnchor="middle">N</text>
          </g>

          {/* Live Camera FOV Frustum Cone & Marker */}
          <polygon
            points={`${clampedX},${clampedZ} ${leftX},${leftZ} ${rightX},${rightZ}`}
            fill="rgba(79,163,154,0.24)"
            stroke="rgba(92,184,174,0.8)"
            strokeWidth="0.9"
          />
          <circle cx={clampedX} cy={clampedZ} r="3.6" fill="#4fa39a" stroke="#0f1215" strokeWidth="1.2" />
          <line
            x1={clampedX}
            y1={clampedZ}
            x2={clampedX + dirX * 9}
            y2={clampedZ + dirZ * 9}
            stroke="#eef1f4"
            strokeWidth="1.1"
          />
        </svg>

        <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#98a3ae]">
          <span>Click room to jump</span>
          <span className="tabular-nums text-[#d1d9e0]">
            {pose.x.toFixed(1)}, {pose.z.toFixed(1)} m
          </span>
        </div>
      </div>
    </div>
  );
}
