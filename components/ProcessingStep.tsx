import React, { useState } from 'react';
import { Languages, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Button } from './ui/Button';
import { SUPPORTED_LANGUAGES } from '../types';
import { generateSubtitles } from '../services/geminiService';
import { SubtitleSegment } from '../types';

interface ProcessingStepProps {
  file: File;
  onComplete: (segments: SubtitleSegment[]) => void;
  onCancel: () => void;
}

export const ProcessingStep: React.FC<ProcessingStepProps> = ({ file, onComplete, onCancel }) => {
  const [selectedLang, setSelectedLang] = useState('original');
  const [status, setStatus] = useState<'idle' | 'processing' | 'error'>('idle');
  const [progressMsg, setProgressMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleStart = async () => {
    try {
      setStatus('processing');
      // We now pass the file directly. The service handles chunking and extraction.
      const segments = await generateSubtitles(file, selectedLang, (msg) => setProgressMsg(msg));
      onComplete(segments);
    } catch (err: any) {
      setStatus('error');
      setErrorMsg(err.message || "An unexpected error occurred");
    }
  };

  if (status === 'processing') {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] w-full max-w-2xl mx-auto animate-fade-in">
        <div className="relative w-24 h-24 mb-8">
           <div className="absolute inset-0 border-4 border-gray-800 rounded-full"></div>
           <div className="absolute inset-0 border-4 border-brand-500 rounded-full border-t-transparent animate-spin"></div>
           <div className="absolute inset-0 flex items-center justify-center">
             <Languages className="w-8 h-8 text-brand-400 animate-pulse" />
           </div>
        </div>
        <h3 className="text-2xl font-bold text-white mb-2">Processing Video</h3>
        <p className="text-brand-300 animate-pulse text-center max-w-md">{progressMsg}</p>
        <p className="text-gray-500 text-sm mt-2">Larger videos are split into chunks for accuracy.</p>
        <div className="mt-8 w-full bg-gray-800 h-2 rounded-full overflow-hidden relative">
          <div className="h-full bg-brand-500 w-full animate-indeterminate-bar"></div>
        </div>
        <style>{`
          @keyframes indeterminate-bar {
            0% { transform: translateX(-100%); }
            50% { transform: translateX(0%); }
            100% { transform: translateX(100%); }
          }
          .animate-indeterminate-bar {
            animation: indeterminate-bar 2s infinite linear;
          }
        `}</style>
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto bg-gray-900 border border-gray-800 rounded-2xl p-8 shadow-2xl animate-fade-in">
      <div className="flex items-center gap-4 mb-8 pb-6 border-b border-gray-800">
        <div className="bg-brand-900/50 p-3 rounded-xl text-brand-400">
          <Languages className="w-8 h-8" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-white">Translation Settings</h2>
          <p className="text-gray-400">Choose the target language for your subtitles.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8 max-h-[40vh] overflow-y-auto custom-scrollbar pr-2">
        {SUPPORTED_LANGUAGES.map((lang) => (
          <button
            key={lang.code}
            onClick={() => setSelectedLang(lang.code)}
            className={`flex items-center justify-between p-4 rounded-xl border transition-all duration-200 ${
              selectedLang === lang.code
                ? 'bg-brand-600/20 border-brand-500 text-white shadow-[0_0_20px_rgba(59,130,246,0.15)]'
                : 'bg-gray-800/50 border-gray-700 text-gray-400 hover:bg-gray-800 hover:border-gray-600'
            }`}
          >
            <span className="font-medium">{lang.name}</span>
            {selectedLang === lang.code && <CheckCircle2 className="w-5 h-5 text-brand-400" />}
          </button>
        ))}
      </div>

      {status === 'error' && (
        <div className="mb-6 p-4 bg-red-900/20 border border-red-500/50 rounded-xl flex items-start gap-3 text-red-200">
          <AlertTriangle className="w-5 h-5 mt-0.5 flex-shrink-0 text-red-400" />
          <div>
            <h4 className="font-semibold text-red-400">Analysis Failed</h4>
            <p className="text-sm mt-1 opacity-90">{errorMsg}</p>
            <p className="text-xs mt-2 text-red-300/70">Check your API key or try a shorter video.</p>
          </div>
        </div>
      )}

      <div className="flex justify-end gap-4">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={handleStart} className="w-40">
          Start Analysis
        </Button>
      </div>
    </div>
  );
};