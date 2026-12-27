import { useRef, useState } from 'react';
import { AlertCircle, ImagePlus, Upload } from 'lucide-react';

interface SkinUploadZoneProps {
  onSkinLoaded: (imageData: ImageData, fileName: string) => void;
}

export function SkinUploadZone({ onSkinLoaded }: SkinUploadZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const processFile = (file: File) => {
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError('Please upload a Minecraft skin PNG file (64×64 or 64×32 pixels).');
      return;
    }

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const validSize =
        (img.width === 64 && img.height === 64) || (img.width === 64 && img.height === 32);
      if (!validSize) {
        setError(
          `Expected a 64×64 or 64×32 Minecraft skin PNG, but got ${img.width}×${img.height}.`,
        );
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        setError('Could not read skin pixels from canvas.');
        return;
      }
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, img.width, img.height);
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, img.width, img.height);
      onSkinLoaded(imageData, file.name);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setError('Could not decode this image. Please upload a valid PNG skin file.');
    };
    img.src = url;
  };

  return (
    <div className="mx-auto max-w-2xl py-10">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) processFile(file);
        }}
        className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-8 py-14 text-center transition-all"
        style={{
          backgroundColor: isDragging ? 'var(--accent-soft)' : 'var(--bg-surface)',
          borderColor: isDragging ? 'var(--accent)' : 'var(--border-strong)',
        }}
      >
        <div
          className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'color-mix(in srgb, var(--accent) 45%, transparent)',
            color: 'var(--accent)',
          }}
        >
          <ImagePlus className="h-8 w-8" />
        </div>

        <h2 className="text-lg font-bold">Upload Minecraft Skin</h2>
        <p className="mt-1 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
          64×64 or 64×32 PNG
        </p>

        <div
          className="mt-6 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold text-white shadow-sm"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Upload className="h-4 w-4" />
          <span>Choose Skin PNG</span>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) processFile(file);
            e.target.value = '';
          }}
        />
      </div>

      {error && (
        <div
          className="mt-4 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium"
          style={{
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            borderColor: 'rgba(239, 68, 68, 0.35)',
            color: '#ef4444',
          }}
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
