import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2, Upload } from 'lucide-react';

interface QuestionImageInputProps {
  label?: string;
  image?: string;
  imageCaption?: string;
  onChangeImage: (image: string | undefined) => void;
  onChangeCaption: (caption: string) => void;
}

const MAX_WIDTH = 1280;
const MAX_HEIGHT = 1280;

function readAndCompressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.type === 'image/svg+xml') {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ''));
      reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh SVG.'));
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.onload = () => {
      const rawDataUrl = String(reader.result ?? '');
      // Keep small images (< 180KB) untouched for razor-sharp math diagrams
      if (file.size <= 180 * 1024) {
        resolve(rawDataUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(rawDataUrl);
      img.onload = () => {
        let { width, height } = img;
        const ratio = Math.min(1, MAX_WIDTH / width, MAX_HEIGHT / height);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        // White backdrop so transparent PNG math graphs stay legible in JPEG
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const compressed = canvas.toDataURL('image/jpeg', 0.86);
        resolve(compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const QuestionImageInput: React.FC<QuestionImageInputProps> = ({
  label,
  image,
  imageCaption,
  onChangeImage,
  onChangeCaption,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const processFile = async (file: File) => {
    setErrorMsg(null);
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Vui lòng chọn tệp hình ảnh (PNG, JPG, WebP, SVG).');
      return;
    }
    try {
      const dataUrl = await readAndCompressImage(file);
      onChangeImage(dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể xử lý hình ảnh.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          void processFile(file);
          return;
        }
      }
    }
  };

  return (
    <div className="space-y-2.5 pt-1">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-slate-700">
          {label || 'Hình ảnh minh họa câu hỏi (đồ thị, hình không gian, bảng số liệu...)'}
        </label>
        {image && (
          <button
            type="button"
            onClick={() => {
              onChangeImage(undefined);
              onChangeCaption('');
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Xóa ảnh
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
        onChange={handleFileChange}
        className="hidden"
      />

      {!image ? (
        <div
          tabIndex={0}
          onPaste={handlePaste}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`p-4 rounded-lg border border-dashed transition-colors flex flex-col sm:flex-row items-center justify-between gap-3 focus:outline-none focus:border-[#1D4ED8] ${
            isDragging
              ? 'border-[#1D4ED8] bg-blue-50/50'
              : 'border-slate-300 bg-slate-50/50 hover:border-slate-400'
          }`}
        >
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <ImagePlus className="w-5 h-5 text-slate-400 shrink-0" />
            <span>
              Kéo thả ảnh vào đây, bấm nút chọn tệp, hoặc bấm vào ô này rồi nhấn{' '}
              <strong className="font-mono-tabular text-slate-800">Ctrl+V</strong> để dán ảnh chụp
              màn hình.
            </span>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Chọn ảnh
          </button>
        </div>
      ) : (
        <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50 space-y-2.5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <img
              src={image}
              alt={imageCaption || 'Xem trước ảnh câu hỏi'}
              referrerPolicy="no-referrer"
              className="h-24 w-auto max-w-[200px] object-contain rounded border border-slate-200 bg-white p-1 shrink-0"
            />
            <div className="flex-1 w-full space-y-2">
              <input
                type="text"
                value={imageCaption ?? ''}
                onChange={(e) => onChangeCaption(e.target.value)}
                placeholder="Chú thích hình ảnh (tùy chọn, VD: Hình 1 — Đồ thị hàm số y = f(x))"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-md cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Đổi ảnh khác
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}
    </div>
  );
};
