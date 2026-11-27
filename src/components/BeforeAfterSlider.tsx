import { useRef, useState } from 'react';
import { MoveHorizontal, Wrench } from 'lucide-react';
import { clampSliderPercent } from '../utils/workshopLogic';

interface BeforeAfterSliderProps {
  id: string;
  title: string;
  beforeImage: string;
  afterImage: string;
  beforeAlt: string;
  afterAlt: string;
  initialPosition?: number;
}

export function BeforeAfterSlider({
  id,
  title,
  beforeImage,
  afterImage,
  beforeAlt,
  afterAlt,
  initialPosition = 50,
}: BeforeAfterSliderProps) {
  const [position, setPosition] = useState(() => clampSliderPercent(initialPosition));
  const [beforeFailed, setBeforeFailed] = useState(false);
  const [afterFailed, setAfterFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);

  const updateFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const percent = ((clientX - rect.left) / rect.width) * 100;
    setPosition(clampSliderPercent(percent));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    isDraggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return (
    <div className="space-y-3">
      <div
        ref={containerRef}
        data-testid={`before-after-stage-${id}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative w-full aspect-[4/3] overflow-hidden rounded-lg bg-slate-900 select-none touch-none cursor-ew-resize"
      >
        {/* Base Layer: Sesudah (After) */}
        {!afterFailed ? (
          <img
            src={afterImage}
            alt={afterAlt}
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setAfterFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-800 text-slate-300 p-6 text-center">
            <Wrench className="w-8 h-8 mb-2 text-amber-500" />
            <span className="text-sm font-medium">Foto Sesudah — {title}</span>
          </div>
        )}

        {/* Top Clipped Layer: Sebelum (Before) */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        >
          {!beforeFailed ? (
            <img
              src={beforeImage}
              alt={beforeAlt}
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() => setBeforeFailed(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900 text-slate-400 p-6 text-center">
              <Wrench className="w-8 h-8 mb-2 text-slate-500" />
              <span className="text-sm font-medium">Foto Sebelum — {title}</span>
            </div>
          )}
        </div>

        {/* Contrast scrim along top corners for legible labels */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/70 via-black/30 to-transparent" />

        <span className="pointer-events-none absolute top-3 left-3 text-xs font-semibold tracking-wide text-white bg-black/65 px-2.5 py-1 rounded">
          Sebelum
        </span>
        <span className="pointer-events-none absolute top-3 right-3 text-xs font-semibold tracking-wide text-white bg-[#B45309]/90 px-2.5 py-1 rounded">
          Sesudah
        </span>

        {/* Divider line & drag handle */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.6)]"
          style={{ left: `${position}%` }}
        >
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white text-slate-900 shadow-md flex items-center justify-center border border-slate-200">
            <MoveHorizontal className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Accessible range control below photo */}
      <div className="flex items-center justify-between gap-4">
        <label
          htmlFor={`slider-${id}`}
          className="text-xs font-medium text-slate-600 whitespace-nowrap shrink-0"
        >
          Geser perbandingan
        </label>
        <input
          id={`slider-${id}`}
          type="range"
          min={0}
          max={100}
          value={position}
          aria-label={`Geser perbandingan sebelum dan sesudah untuk ${title}`}
          onChange={(e) => setPosition(clampSliderPercent(Number(e.target.value)))}
          className="w-full accent-[#D97706] cursor-pointer h-2"
        />
        <span className="text-xs font-mono tabular-nums text-slate-500 w-10 text-right shrink-0">
          {position}%
        </span>
      </div>
    </div>
  );
}
