import { useState } from 'react';

interface PaintedBackdropProps {
  src: string;
  alt: string;
  fallbackClassName?: string;
  imageClassName?: string;
  scrimClassName?: string;
}

export function PaintedBackdrop({
  src,
  alt,
  fallbackClassName = 'bg-gradient-to-br from-[#2B1C12] via-[#1C1410] to-[#120D0A]',
  imageClassName = 'object-cover object-center',
  scrimClassName = 'bg-gradient-to-t from-[#140F0C] via-[#140F0C]/55 to-[#140F0C]/25',
}: PaintedBackdropProps) {
  const [failed, setFailed] = useState(false);

  return (
    <div className={`absolute inset-0 overflow-hidden ${fallbackClassName}`} aria-hidden="true">
      {!failed && (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`h-full w-full select-none ${imageClassName}`}
        />
      )}
      <div className={`absolute inset-0 ${scrimClassName}`} />
    </div>
  );
}
