import { AppIcon } from './AppIcon';
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';

interface AvatarCropModalProps {
  imageSrc: string | null;
  saving?: boolean;
  onCancel: () => void;
  onSave: (croppedDataUrl: string) => void;
}

const VIEWPORT_SIZE = 240;
const OUTPUT_SIZE = 256;
const MIN_ZOOM = 0.6;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.15;

export function AvatarCropModal({
  imageSrc,
  saving = false,
  onCancel,
  onSave,
}: AvatarCropModalProps) {
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [loadError, setLoadError] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setLoadError(false);
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
    } else {
      setNaturalSize(null);
    }
  }, [imageSrc]);

  if (!imageSrc) return null;

  // Base scale so the smaller dimension covers the 240x240 viewport at zoom = 1
  const resolvedSize = naturalSize ?? {
    width: imgRef.current?.naturalWidth || VIEWPORT_SIZE,
    height: imgRef.current?.naturalHeight || VIEWPORT_SIZE,
  };
  const baseScale = Math.max(VIEWPORT_SIZE / resolvedSize.width, VIEWPORT_SIZE / resolvedSize.height);
  const effectiveScale = baseScale * zoom;

  const clampOffset = (nextX: number, nextY: number, targetZoom: number) => {
    const scale = baseScale * targetZoom;
    const renderedW = resolvedSize.width * scale;
    const renderedH = resolvedSize.height * scale;
    const maxOffsetX = Math.max(VIEWPORT_SIZE * 0.45, Math.abs(renderedW - VIEWPORT_SIZE) / 2);
    const maxOffsetY = Math.max(VIEWPORT_SIZE * 0.45, Math.abs(renderedH - VIEWPORT_SIZE) / 2);
    return {
      x: Math.min(maxOffsetX, Math.max(-maxOffsetX, nextX)),
      y: Math.min(maxOffsetY, Math.max(-maxOffsetY, nextY)),
    };
  };

  const applyZoom = (nextZoomRaw: number) => {
    const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(nextZoomRaw.toFixed(2))));
    setZoom(nextZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, nextZoom));
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (saving || loadError) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    setOffset(clampOffset(drag.originX + dx, drag.originY + dy, zoom));
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  const handleWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (saving || loadError) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    applyZoom(zoom + delta);
  };

  const handleConfirmSave = () => {
    const img = imgRef.current;
    if (!img || saving) return;

    const imgW = naturalSize?.width || img.naturalWidth || VIEWPORT_SIZE;
    const imgH = naturalSize?.height || img.naturalHeight || VIEWPORT_SIZE;
    const scale = Math.max(VIEWPORT_SIZE / imgW, VIEWPORT_SIZE / imgH) * zoom;

    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const ratio = OUTPUT_SIZE / VIEWPORT_SIZE;
    const drawW = imgW * scale * ratio;
    const drawH = imgH * scale * ratio;
    const drawX = OUTPUT_SIZE / 2 + offset.x * ratio - drawW / 2;
    const drawY = OUTPUT_SIZE / 2 + offset.y * ratio - drawH / 2;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    onSave(canvas.toDataURL('image/jpeg', 0.88));
  };

  const renderedWidth = naturalSize ? naturalSize.width * effectiveScale : VIEWPORT_SIZE;
  const renderedHeight = naturalSize ? naturalSize.height * effectiveScale : VIEWPORT_SIZE;

  return (
    <div
      aria-labelledby="avatar-crop-title"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4"
      role="dialog"
    >
      <div className="w-full max-w-[380px] rounded-[10px] bg-surface-container-lowest border border-surface-container shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-surface-container-lowest border-b border-surface-container">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-[10px] bg-primary-fixed text-primary flex items-center justify-center shrink-0">
              <AppIcon name="photo_camera" className="text-[18px]" />
            </span>
            <div>
              <h3 className="text-[14px] font-bold text-on-surface leading-tight" id="avatar-crop-title">
                Ajustar Foto de Perfil
              </h3>
              <p className="text-[11px] text-on-surface-variant">
                Arraste para centrar e use + ou - para ampliar
              </p>
            </div>
          </div>
          <button
            aria-label="Fechar"
            className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors cursor-pointer"
            disabled={saving}
            onClick={onCancel}
            type="button"
          >
            <AppIcon name="close" className="text-[18px]" />
          </button>
        </div>

        {/* Light Crop Area */}
        <div className="p-5 flex flex-col items-center gap-4 bg-surface-container-low">
          {loadError ? (
            <div className="w-[240px] h-[240px] rounded-full bg-surface-container-lowest border border-surface-container flex flex-col items-center justify-center text-center p-4 text-tertiary">
              <AppIcon name="error" className="text-[32px] mb-2" />
              <p className="text-[12px] font-semibold">Não foi possível carregar a imagem.</p>
            </div>
          ) : (
            <div
              className="relative overflow-hidden rounded-full bg-surface-container-lowest ring-4 ring-primary/20 border-2 border-primary/50 shadow-md cursor-grab active:cursor-grabbing select-none touch-none"
              onPointerCancel={handlePointerUp}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onWheel={handleWheel}
              style={{ width: VIEWPORT_SIZE, height: VIEWPORT_SIZE }}
            >
              <img
                ref={imgRef}
                alt="Pré-visualização do recorte"
                className="pointer-events-none select-none max-w-none absolute top-1/2 left-1/2"
                draggable={false}
                onError={() => setLoadError(true)}
                onLoad={(e) => {
                  const target = e.currentTarget;
                  setNaturalSize({
                    width: target.naturalWidth || VIEWPORT_SIZE,
                    height: target.naturalHeight || VIEWPORT_SIZE,
                  });
                }}
                src={imageSrc}
                style={{
                  width: renderedWidth,
                  height: renderedHeight,
                  transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                }}
              />
            </div>
          )}

          {/* Zoom Controls (- Slider +) */}
          <div className="w-full flex items-center gap-2.5 px-1">
            <button
              aria-label="Diminuir zoom"
              className="w-9 h-9 rounded-[10px] bg-surface-container-lowest border border-outline-variant/60 hover:bg-surface-container disabled:opacity-40 text-on-surface flex items-center justify-center shadow-xs transition-colors cursor-pointer shrink-0"
              disabled={loadError || zoom <= MIN_ZOOM || saving}
              onClick={() => applyZoom(zoom - ZOOM_STEP)}
              type="button"
            >
              <AppIcon name="remove" className="text-[20px]" />
            </button>

            <input
              aria-label="Nível de zoom"
              className="flex-1 accent-primary cursor-pointer h-1.5 rounded-lg bg-surface-container-high"
              disabled={loadError || saving}
              max={MAX_ZOOM}
              min={MIN_ZOOM}
              onChange={(e) => applyZoom(Number(e.target.value))}
              step={0.05}
              type="range"
              value={zoom}
            />

            <button
              aria-label="Aumentar zoom"
              className="w-9 h-9 rounded-[10px] bg-surface-container-lowest border border-outline-variant/60 hover:bg-surface-container disabled:opacity-40 text-on-surface flex items-center justify-center shadow-xs transition-colors cursor-pointer shrink-0"
              disabled={loadError || zoom >= MAX_ZOOM || saving}
              onClick={() => applyZoom(zoom + ZOOM_STEP)}
              type="button"
            >
              <AppIcon name="add" className="text-[20px]" />
            </button>
          </div>

          <div className="w-full flex items-center justify-between text-[11px] text-on-surface-variant px-1">
            <span className="font-semibold">Zoom: {Math.round(zoom * 100)}%</span>
            <button
              className="text-primary hover:underline font-semibold cursor-pointer disabled:opacity-40"
              disabled={loadError || (zoom === 1 && offset.x === 0 && offset.y === 0) || saving}
              onClick={() => {
                setZoom(1);
                setOffset({ x: 0, y: 0 });
              }}
              type="button"
            >
              Centrar foto
            </button>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2 px-4 py-3 bg-surface-container-lowest border-t border-surface-container">
          <button
            className="h-9 px-4 rounded-[10px] border border-outline-variant/60 text-on-surface text-[12.5px] font-semibold hover:bg-surface-container transition-colors cursor-pointer disabled:opacity-50"
            disabled={saving}
            onClick={onCancel}
            type="button"
          >
            Cancelar
          </button>
          <button
            className="h-9 px-4 rounded-[10px] bg-primary hover:bg-primary-container text-on-primary text-[12.5px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            disabled={loadError || saving}
            onClick={handleConfirmSave}
            type="button"
          >
            <AppIcon name="check" className="text-[16px]" />
            <span>{saving ? 'A guardar...' : 'Guardar Foto'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
