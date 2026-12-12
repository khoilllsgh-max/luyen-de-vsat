import React, { useState } from 'react';
import { ImageOff, X, ZoomIn } from 'lucide-react';

interface QuestionImageProps {
  src?: string;
  caption?: string;
  alt?: string;
  compact?: boolean;
}

export const QuestionImage: React.FC<QuestionImageProps> = ({
  src,
  caption,
  alt = 'Hình minh họa câu hỏi toán học',
  compact = false,
}) => {
  const [zoomed, setZoomed] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!src) return null;

  if (failed) {
    return (
      <div className="my-3 p-4 rounded-lg border border-slate-200 bg-slate-50 flex items-center gap-3 text-xs text-slate-500">
        <ImageOff className="w-4 h-4 shrink-0 text-slate-400" />
        <span>Không thể hiển thị hình ảnh minh họa. Bạn có thể tải lại ảnh trong mục Soạn đề.</span>
      </div>
    );
  }

  return (
    <>
      <figure className="my-3 flex flex-col items-center">
        <div className="relative group inline-block rounded-lg border border-slate-200 bg-white p-2 max-w-full">
          <img
            src={src}
            alt={caption || alt}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            onClick={() => setZoomed(true)}
            className={`block mx-auto rounded object-contain cursor-zoom-in ${
              compact ? 'max-h-56' : 'max-h-80 sm:max-h-96'
            } max-w-full`}
          />
          <button
            type="button"
            onClick={() => setZoomed(true)}
            className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900/75 text-white text-xs font-medium opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
            title="Phóng to hình ảnh"
          >
            <ZoomIn className="w-3.5 h-3.5" />
            Phóng to
          </button>
        </div>
        {caption && (
          <figcaption className="mt-2 text-xs text-slate-500 text-center italic">
            {caption}
          </figcaption>
        )}
      </figure>

      {zoomed && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomed(false)}
        >
          <div
            className="relative max-w-5xl max-h-[90vh] bg-white rounded-xl p-3 sm:p-4 shadow-2xl flex flex-col items-center gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomed(false)}
              className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-slate-900 text-white hover:bg-slate-800 flex items-center justify-center shadow-md cursor-pointer"
              aria-label="Đóng ảnh phóng to"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={src}
              alt={caption || alt}
              referrerPolicy="no-referrer"
              className="max-h-[78vh] max-w-full object-contain rounded"
            />
            {caption && <p className="text-sm text-slate-600 text-center">{caption}</p>}
          </div>
        </div>
      )}
    </>
  );
};
