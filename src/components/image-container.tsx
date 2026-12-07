import Image from "next/image";
import type { StaticImageData } from "next/image";

interface ImageContainerProps {
  src?: string | StaticImageData;
  alt?: string;
  className?: string;
  sizes?: string;
}

// CRT screen: picture under scanlines, or TV static when there is no picture.
export default function ImageContainer({
  src,
  alt = "image",
  className = "",
  sizes = "(min-width: 1024px) 33vw, 100vw",
}: ImageContainerProps) {
  return (
    <div className={`relative overflow-hidden bg-ink-900 ${className}`}>
      {src ? (
        <Image src={src} alt={alt} fill sizes={sizes} className="object-cover rgb-hover" />
      ) : (
        <div className="static-noise absolute inset-0 flex items-center justify-center">
          <span className="bg-ink-950/80 px-3 py-1 font-pixel text-[10px] tracking-[0.2em] text-ink-100">
            NO SIGNAL
          </span>
        </div>
      )}
      {/* violet phosphor tint keeps bright screenshots from glaring */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-accent-700/25 mix-blend-multiply" />
      <div aria-hidden className="scanlines pointer-events-none absolute inset-0" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 shadow-[inset_0_0_40px_rgba(7,6,26,0.85)]"
      />
    </div>
  );
}
