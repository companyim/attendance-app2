import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

interface ZoomableImageProps {
  src: string;
  alt?: string;
  imgClassName?: string;
  wrapperClassName?: string;
}

export default function ZoomableImage({
  src,
  alt = '',
  imgClassName = '',
  wrapperClassName = '',
}: ZoomableImageProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        className={`block p-0 border-0 bg-transparent cursor-zoom-in ${wrapperClassName}`}
        aria-label={`${alt || '상품'} 사진 크게 보기`}
      >
        <img src={src} alt={alt} className={imgClassName} />
      </button>
      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-black/80"
            onClick={() => setOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label={`${alt || '상품'} 사진`}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="fixed top-4 right-4 z-[101] w-10 h-10 rounded-full bg-black/50 text-white text-2xl leading-none hover:bg-black/70"
              aria-label="닫기"
            >
              ×
            </button>
            <div className="h-full overflow-y-auto overscroll-contain py-16 px-4">
              <img
                src={src}
                alt={alt}
                className="block w-full max-w-3xl mx-auto h-auto object-contain rounded-lg shadow-lg"
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
