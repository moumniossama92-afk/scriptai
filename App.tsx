import React, { useState } from 'react';
import { UploadStep } from './components/UploadStep';
import { ProcessingStep } from './components/ProcessingStep';
import { EditorStep } from './components/EditorStep';
import { AppStep, SubtitleSegment } from './types';

const App: React.FC = () => {
  const [currentStep, setCurrentStep] = useState<AppStep>(AppStep.UPLOAD);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [subtitles, setSubtitles] = useState<SubtitleSegment[]>([]);

  const handleFileSelected = (file: File) => {
    setVideoFile(file);
    setCurrentStep(AppStep.PROCESSING);
  };

  const handleProcessingComplete = (segments: SubtitleSegment[]) => {
    setSubtitles(segments);
    setCurrentStep(AppStep.EDITOR);
  };

  const handleBackToUpload = () => {
    setVideoFile(null);
    setSubtitles([]);
    setCurrentStep(AppStep.UPLOAD);
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans">
      {/* Global Loading Check for API Key */}
      {!process.env.API_KEY && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-8 text-center">
          <div className="max-w-md">
            <h2 className="text-2xl font-bold text-red-500 mb-4">Configuration Error</h2>
            <p className="text-gray-300">
              The API Key for Gemini is missing. Please configure <code className="bg-gray-800 px-2 py-1 rounded text-white">process.env.API_KEY</code> in your environment variables to use this application.
            </p>
          </div>
        </div>
      )}

      {currentStep === AppStep.UPLOAD && (
        <main className="flex min-h-screen items-center justify-center relative overflow-hidden">
          <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1535016120720-40c6874c3b1c?q=80&w=2664&auto=format&fit=crop')] bg-cover bg-center opacity-10 blur-lg pointer-events-none"></div>
          <div className="relative z-10 w-full">
            <UploadStep onFileSelected={handleFileSelected} />
          </div>
        </main>
      )}

      {currentStep === AppStep.PROCESSING && videoFile && (
        <main className="flex min-h-screen items-center justify-center relative bg-gray-950">
           <div className="absolute inset-0 bg-gradient-to-b from-gray-900 to-gray-950 pointer-events-none"></div>
           <div className="relative z-10 w-full px-4">
             <ProcessingStep 
                file={videoFile} 
                onComplete={handleProcessingComplete}
                onCancel={handleBackToUpload}
              />
           </div>
        </main>
      )}

      {currentStep === AppStep.EDITOR && videoFile && (
        <EditorStep 
          file={videoFile}
          initialSegments={subtitles}
          onBack={handleBackToUpload}
        />
      )}
    </div>
  );
};

export default App;
