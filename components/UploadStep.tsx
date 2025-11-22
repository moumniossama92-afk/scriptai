import React, { useCallback, useState } from 'react';
import { Upload, FileVideo, AlertCircle } from 'lucide-react';
import { clsx } from 'clsx';

interface UploadStepProps {
  onFileSelected: (file: File) => void;
}

export const UploadStep: React.FC<UploadStepProps> = ({ onFileSelected }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragging(true);
    } else if (e.type === 'dragleave') {
      setIsDragging(false);
    }
  }, []);

  const validateAndSetFile = (file: File) => {
    setError(null);
    
    // Check size (500MB)
    if (file.size > 500 * 1024 * 1024) {
      setError('File size exceeds 500MB limit.');
      return;
    }

    // Check type
    const validTypes = ['video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/webm'];
    if (!validTypes.includes(file.type) && !file.name.match(/\.(mp4|mov|avi|webm|mkv)$/i)) {
      setError('Unsupported file format. Please upload MP4, MOV, or AVI.');
      return;
    }

    onFileSelected(file);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  }, [onFileSelected]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center w-full max-w-2xl mx-auto p-6 animate-fade-in">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold mb-3 bg-gradient-to-r from-brand-400 to-indigo-400 bg-clip-text text-transparent">
          CineScript AI Studio
        </h1>
        <p className="text-gray-400 text-lg">
          Professional video captioning & translation powered by Gemini 2.5
        </p>
      </div>

      <div
        className={clsx(
          "w-full h-80 rounded-3xl border-4 border-dashed transition-all duration-300 flex flex-col items-center justify-center cursor-pointer group",
          isDragging 
            ? "border-brand-500 bg-brand-500/10 scale-[1.02]" 
            : "border-gray-700 bg-gray-900/50 hover:border-brand-400/50 hover:bg-gray-800/50"
        )}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={() => document.getElementById('file-upload')?.click()}
      >
        <input
          type="file"
          id="file-upload"
          className="hidden"
          accept="video/mp4,video/quicktime,video/x-msvideo,video/webm"
          onChange={handleChange}
        />
        
        <div className="bg-gray-800 p-6 rounded-full mb-6 group-hover:scale-110 transition-transform duration-300 shadow-2xl shadow-black/50">
          <Upload className="w-10 h-10 text-brand-400" />
        </div>
        
        <h3 className="text-xl font-semibold text-gray-200 mb-2">
          Drop your video here
        </h3>
        <p className="text-gray-500 mb-6">
          or click to browse files
        </p>
        
        <div className="flex gap-4 text-xs text-gray-600 font-mono uppercase tracking-wider">
          <span className="bg-gray-800 px-3 py-1 rounded">MP4</span>
          <span className="bg-gray-800 px-3 py-1 rounded">MOV</span>
          <span className="bg-gray-800 px-3 py-1 rounded">AVI</span>
          <span className="bg-gray-800 px-3 py-1 rounded">Max 500MB</span>
        </div>
      </div>

      {error && (
        <div className="mt-6 flex items-center gap-3 text-red-400 bg-red-400/10 px-4 py-3 rounded-lg border border-red-400/20 w-full animate-pulse">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <p>{error}</p>
        </div>
      )}
    </div>
  );
};
