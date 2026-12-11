"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Eye, EyeOff, Grip, Maximize2, RotateCcw, X } from "lucide-react";

type CameraShape = "square" | "landscape" | "portrait" | "circle";
type CameraLayout = { x: number; y: number; width: number; shape: CameraShape };

const SHAPES: { value: CameraShape; label: string }[] = [
  { value: "landscape", label: "Landscape" },
  { value: "portrait", label: "Portrait" },
  { value: "square", label: "Square" },
  { value: "circle", label: "Circle" },
];

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export function FloatingCamera({
  id,
  name,
  children,
  index = 0,
}: {
  id: string;
  name: string;
  children: ReactNode;
  index?: number;
}) {
  const key = `streamkwik.camera-layout.v2.${id}`;
  const defaultLayout: CameraLayout = {
    x: clamp(76 - index * 4, 2, 78),
    y: clamp(8 + index * 19, 2, 78),
    width: 22,
    shape: "landscape",
  };
  const [layout, setLayout] = useState<CameraLayout>(defaultLayout);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const dragRef = useRef<{ pointerX: number; pointerY: number; x: number; y: number } | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if (!saved) return;
      const parsed = JSON.parse(saved) as Partial<CameraLayout>;
      if (
        typeof parsed.x === "number" &&
        typeof parsed.y === "number" &&
        typeof parsed.width === "number" &&
        SHAPES.some((shape) => shape.value === parsed.shape)
      ) {
        setLayout({
          x: clamp(parsed.x, 0, 85),
          y: clamp(parsed.y, 0, 85),
          width: clamp(parsed.width, 12, 34),
          shape: parsed.shape as CameraShape,
        });
      }
    } catch {
      // Keep defaults when storage is unavailable or invalid.
    }
  }, [key]);

  function persistLayout(next: CameraLayout) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Camera layout remains usable without persistent storage.
    }
  }

  function onDragStart(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      x: layout.x,
      y: layout.y,
    };
  }

  function onDragMove(event: PointerEvent<HTMLButtonElement>) {
    if (!dragRef.current || !hostRef.current?.parentElement) return;
    const bounds = hostRef.current.parentElement.getBoundingClientRect();
    const deltaX = ((event.clientX - dragRef.current.pointerX) / bounds.width) * 100;
    const deltaY = ((event.clientY - dragRef.current.pointerY) / bounds.height) * 100;
    setLayout((current) => ({
      ...current,
      x: clamp(dragRef.current!.x + deltaX, 0, 100 - current.width),
      y: clamp(dragRef.current!.y + deltaY, 0, 82),
    }));
  }

  if (hidden) {
    return (
      <button
        type="button"
        className="sk-camera-hidden"
        style={{ left: `${layout.x}%`, top: `${layout.y}%`, zIndex: 30 + index }}
        onClick={() => setHidden(false)}
        aria-label={`Show ${name} floating camera`}
      >
        <Eye size={13} /> Show {name}
      </button>
    );
  }

  return (
    <div
      ref={hostRef}
      className={`sk-camera-float sk-camera-frame--${layout.shape}`}
      style={{ left: `${layout.x}%`, top: `${layout.y}%`, width: `${layout.width}%`, zIndex: 30 + index }}
      aria-label={`${name} floating camera`}
    >
      <div className="sk-camera-media">
        <div className="sk-camera-video">{children}</div>
        <div className="sk-camera-name">
          <span className="sk-camera-live-dot" />
          <span>{name}</span>
        </div>
      </div>
      <div className="sk-camera-actions">
        <button
          type="button"
          className="sk-camera-drag"
          aria-label={`Move ${name} camera`}
          title="Drag to move"
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={() => { dragRef.current = null; persistLayout(layout); }}
          onPointerCancel={() => { dragRef.current = null; persistLayout(layout); }}
        >
          <Grip size={15} />
        </button>
        <button
          type="button"
          className="sk-camera-menu-trigger"
          aria-label="Customize camera"
          title="Camera layout"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={14} /> : <Maximize2 size={14} />}
        </button>
        <button
          type="button"
          className="sk-camera-hide"
          aria-label={`Hide ${name} camera`}
          title="Hide camera"
          onClick={() => setHidden(true)}
        >
          <EyeOff size={14} />
        </button>
      </div>
      {menuOpen && (
        <div className="sk-camera-menu" onPointerDown={(event) => event.stopPropagation()}>
          <div className="sk-camera-menu-title">Camera layout</div>
          <div className="sk-camera-shapes">
            {SHAPES.map((shape) => (
              <button
                type="button"
                key={shape.value}
                className={layout.shape === shape.value ? "is-selected" : ""}
                onClick={() => {
                  const next = { ...layout, shape: shape.value };
                  setLayout(next);
                  persistLayout(next);
                }}
                aria-pressed={layout.shape === shape.value}
              >
                <span className={`sk-shape-preview sk-shape-preview--${shape.value}`} />
                {shape.label}
              </button>
            ))}
          </div>
          <label className="sk-camera-size">
            <span>Size <strong>{Math.round(layout.width)}%</strong></span>
            <input
              type="range"
              min="12"
              max="34"
              step="1"
              value={layout.width}
              onChange={(event) => setLayout((current) => ({ ...current, width: Number(event.target.value) }))}
              onPointerUp={() => persistLayout(layout)}
              onKeyUp={() => persistLayout(layout)}
            />
            <span className="sk-camera-size-hints"><small>Compact</small><small>Large</small></span>
          </label>
          <button
            type="button"
            className="sk-camera-reset"
            onClick={() => { setLayout(defaultLayout); persistLayout(defaultLayout); setMenuOpen(false); }}
          >
            <RotateCcw size={13} /> Reset layout
          </button>
        </div>
      )}
    </div>
  );
}
