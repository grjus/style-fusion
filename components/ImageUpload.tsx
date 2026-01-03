import React, { ChangeEvent, useRef } from 'react';
import { Upload, X, Image as ImageIcon } from 'lucide-react';
import { UploadedImage } from '../types';

interface ImageUploadProps {
  label: string;
  subLabel: string;
  image: UploadedImage | null;
  onImageChange: (image: UploadedImage | null) => void;
  id: string;
}

export const ImageUpload: React.FC<ImageUploadProps> = ({
  label,
  subLabel,
  image,
  onImageChange,
  id,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      onImageChange({ file, previewUrl: url });
    }
  };

  const clearImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    onImageChange(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleBoxClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="flex flex-col gap-2 w-full">
      <label className="text-sm font-medium text-gray-700">{label}</label>
      <div
        onClick={handleBoxClick}
        className={`relative flex flex-col items-center justify-center w-full h-64 rounded-xl border-2 border-dashed transition-all duration-200 cursor-pointer overflow-hidden group
        ${image 
          ? 'border-indigo-300 bg-indigo-50' 
          : 'border-gray-300 bg-white hover:border-indigo-400 hover:bg-gray-50'
        }`}
      >
        <input
          id={id}
          type="file"
          accept="image/*"
          className="hidden"
          ref={fileInputRef}
          onChange={handleFileChange}
        />

        {image ? (
          <>
            <img
              src={image.previewUrl}
              alt="Preview"
              className="w-full h-full object-contain"
            />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <p className="text-white font-medium">Click to change</p>
            </div>
            <button
              onClick={clearImage}
              className="absolute top-2 right-2 p-1.5 bg-white/90 rounded-full shadow-sm hover:bg-white text-red-500 transition-colors z-10"
              title="Remove image"
            >
              <X size={18} />
            </button>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center text-gray-400 px-4 text-center">
            <div className="p-3 bg-gray-100 rounded-full mb-3 group-hover:scale-110 transition-transform duration-200">
              <Upload size={24} className="text-indigo-500" />
            </div>
            <p className="text-sm font-semibold text-gray-600">Click to upload</p>
            <p className="text-xs text-gray-400 mt-1">{subLabel}</p>
          </div>
        )}
      </div>
    </div>
  );
};