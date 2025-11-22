import React, { useRef, useState, useEffect, useMemo } from 'react';
import { Play, Pause, Download, Type, Palette, ChevronLeft, ZoomIn, ZoomOut, MonitorPlay } from 'lucide-react';
import { clsx } from 'clsx';
import { SubtitleSegment, VideoStyleConfig, FONT_OPTIONS } from '../types';
import { Button } from './ui/Button';
import { formatTime } from '../utils/mediaUtils';

interface EditorStepProps {
  file: File;
  initialSegments: SubtitleSegment[];
  onBack: () => void;
}

const DEFAULT_STYLE: VideoStyleConfig = {
  fontSize: 32, 
  fontFamily: 'sans',
  color: '#ffffff',
  backgroundColor: '#000000',
  backgroundOpacity: 0.6,
  yPosition: 80, 
  xPosition: 50,
  bold: true,
  shadow: true,
};

export const EditorStep: React.FC<EditorStepProps> = ({ file, initialSegments, onBack }) => {
  const [segments, setSegments] = useState<SubtitleSegment[]>(initialSegments);
  const [style, setStyle] = useState<VideoStyleConfig>(DEFAULT_STYLE);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [activeSegmentId, setActiveSegmentId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [activeTab, setActiveTab] = useState<'transcript' | 'style'>('transcript');

  const videoRef = useRef<HTMLVideoElement>(null);
  const fileUrl = useMemo(() => URL.createObjectURL(file), [file]);
  const activeSegmentRef = useRef<HTMLDivElement>(null);

  // Sync Loop
  useEffect(() => {
    let animationFrame: number;
    const updateLoop = () => {
      if (videoRef.current) {
        setCurrentTime(videoRef.current.currentTime);
        const active = segments.find(
          s => videoRef.current!.currentTime >= s.startTime && videoRef.current!.currentTime <= s.endTime
        );
        setActiveSegmentId(active ? active.id : null);
      }
      animationFrame = requestAnimationFrame(updateLoop);
    };
    animationFrame = requestAnimationFrame(updateLoop);
    return () => cancelAnimationFrame(animationFrame);
  }, [segments]);

  // Auto-scroll to active segment
  useEffect(() => {
    if (activeSegmentId && activeSegmentRef.current) {
      activeSegmentRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeSegmentId]);

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) videoRef.current.pause();
      else videoRef.current.play();
      setIsPlaying(!isPlaying);
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
      videoRef.current.currentTime = 0.1; // Poster frame
    }
  };

  const currentSubtitle = useMemo(() => {
    return segments.find(s => currentTime >= s.startTime && currentTime <= s.endTime);
  }, [currentTime, segments]);

  // Helper to wrap text for canvas
  const wrapText = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number) => {
    const words = text.split(' ');
    let lines = [];
    let currentLine = words[0];

    for (let i = 1; i < words.length; i++) {
      const word = words[i];
      const width = ctx.measureText(currentLine + " " + word).width;
      if (width < maxWidth) {
        currentLine += " " + word;
      } else {
        lines.push(currentLine);
        currentLine = word;
      }
    }
    lines.push(currentLine);
    return lines;
  };

  const handleExport = async () => {
    if (!videoRef.current) return;
    setIsExporting(true);

    try {
      const canvas = document.createElement('canvas');
      const video = videoRef.current;
      const ctx = canvas.getContext('2d')!;
      
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      // Detect Supported MIME Type
      const mimeTypes = [
        "video/mp4",
        "video/webm;codecs=h264",
        "video/webm;codecs=vp9",
        "video/webm"
      ];
      const selectedMimeType = mimeTypes.find(type => MediaRecorder.isTypeSupported(type)) || "video/webm";
      console.log(`Exporting using MIME type: ${selectedMimeType}`);

      const stream = canvas.captureStream(30); // Capture at 30 FPS
      
      // Attempt to capture audio from video element
      // Note: captureStream is vendor prefixed in some browsers
      const videoStream = (video as any).captureStream ? (video as any).captureStream() : (video as any).mozCaptureStream();
      if (videoStream) {
        const audioTracks = videoStream.getAudioTracks();
        if (audioTracks.length > 0) {
          stream.addTrack(audioTracks[0]);
        }
      }

      const mediaRecorder = new MediaRecorder(stream, { 
        mimeType: selectedMimeType,
        videoBitsPerSecond: 5000000 // 5 Mbps target
      });

      const chunks: BlobPart[] = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: selectedMimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        
        // Determine extension based on resolved mime type
        const ext = selectedMimeType.includes('mp4') ? 'mp4' : 'webm';
        a.download = `cinescript_export_${Date.now()}.${ext}`;
        
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        setIsExporting(false);
        video.pause();
        video.currentTime = currentTime; // Restore time
      };

      mediaRecorder.start();

      // Reset video to start and play for recording
      video.currentTime = 0;
      await video.play();

      const draw = () => {
        // Check for end of video to stop recording
        if (video.ended) {
          mediaRecorder.stop();
          return;
        }
        
        // If user cancelled export via UI (if we had a cancel button), stop.
        // Since we don't, rely on video end.

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        const curTime = video.currentTime;
        const sub = segments.find(s => curTime >= s.startTime && curTime <= s.endTime);
        
        if (sub) {
          const fontSize = (style.fontSize / 100) * canvas.height * 0.15; 
          
          let fontName = 'Inter, sans-serif';
          if (style.fontFamily === 'arabic') fontName = '"Noto Sans Arabic", sans-serif';
          else if (style.fontFamily === 'serif') fontName = 'serif';
          else if (style.fontFamily === 'mono') fontName = 'monospace';

          ctx.font = `${style.bold ? 'bold' : 'normal'} ${fontSize}px ${fontName}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top'; 
          
          const x = (style.xPosition / 100) * canvas.width;
          const yBase = (style.yPosition / 100) * canvas.height;
          
          // Constraint width to 50% for export to match preview
          const maxTextWidth = canvas.width * 0.5;
          const lines = wrapText(ctx, sub.text, maxTextWidth);
          const lineHeight = fontSize * 1.6; // Increased line height
          const totalHeight = lines.length * lineHeight;
          
          const startY = yBase - (totalHeight / 2);

          lines.forEach((line, index) => {
            const lineY = startY + (index * lineHeight);
            
            // Draw Background
            if (style.backgroundOpacity > 0) {
               const textMetrics = ctx.measureText(line);
               const bgPadding = fontSize * 0.2;
               const bgWidth = textMetrics.width + (bgPadding * 4);
               const bgHeight = lineHeight * 0.95; 
               
               ctx.save();
               ctx.globalAlpha = style.backgroundOpacity;
               ctx.fillStyle = style.backgroundColor;
               // Draw roughly centered background rect
               ctx.fillRect(x - (bgWidth / 2), lineY, bgWidth, bgHeight);
               ctx.restore();
            }

            // Draw Shadow
            if (style.shadow) {
              ctx.shadowColor = "rgba(0,0,0,0.8)";
              ctx.shadowBlur = 4;
              ctx.shadowOffsetX = 2;
              ctx.shadowOffsetY = 2;
            } else {
              ctx.shadowColor = "transparent";
            }
            
            // Draw Text
            ctx.fillStyle = style.color;
            ctx.fillText(line, x, lineY + (fontSize * 0.1)); 
          });
        }

        requestAnimationFrame(draw);
      };

      draw();

    } catch (e) {
      console.error(e);
      setIsExporting(false);
      alert("Export failed. Browser may not support the required video format.");
    }
  };

  const handleSegmentChange = (id: string, key: keyof SubtitleSegment, value: any) => {
    setSegments(prev => prev.map(s => s.id === id ? { ...s, [key]: value } : s));
  };

  return (
    <div className="flex flex-col h-screen bg-gray-950 overflow-hidden">
      {/* 1. Top Bar (Header) */}
      <header className="h-14 flex-shrink-0 border-b border-gray-800 bg-gray-900 flex items-center justify-between px-6 z-20">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-2 hover:bg-gray-800 rounded-lg text-gray-400 hover:text-white">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="font-bold text-lg bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
            Editor Studio
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="px-3 py-1 bg-black/50 border border-gray-800 rounded text-xs text-gray-400 font-mono">
            {formatTime(currentTime)} / {formatTime(duration)}
          </div>
          <Button 
            variant="primary" 
            onClick={handleExport} 
            disabled={isExporting}
            isLoading={isExporting}
            size="sm"
            className="gap-2"
          >
            <Download className="w-4 h-4" />
            {isExporting ? 'Rendering...' : 'Export Video'}
          </Button>
        </div>
      </header>

      {/* 2. Main Content Area (Vertical Split) */}
      <div className="flex-1 flex flex-col overflow-hidden">
        
        {/* TOP SECTION: Video Player (Large) */}
        <div className="flex-grow bg-black relative group flex items-center justify-center overflow-hidden select-none">
           <div 
             className="relative shadow-2xl shadow-black transition-transform duration-200"
             style={{ transform: `scale(${zoom})` }}
           >
             <video
               ref={videoRef}
               src={fileUrl}
               className="max-h-[55vh] w-auto object-contain"
               onLoadedMetadata={handleLoadedMetadata}
               onEnded={() => setIsPlaying(false)}
               crossOrigin="anonymous"
               playsInline
               onClick={togglePlay}
             />
             
             {/* Subtitle Overlay Preview */}
             {currentSubtitle && (
                <div
                  dir="auto"
                  className="absolute pointer-events-none text-center px-2 transition-all duration-75 flex flex-col items-center"
                  style={{
                    top: `${style.yPosition}%`,
                    left: `${style.xPosition}%`,
                    transform: 'translate(-50%, -50%)',
                    width: '50%', // Constrained to 50% to force "Two Lines" (Above & Below)
                    maxWidth: '500px'
                  }}
                >
                  <span 
                    className="inline-block px-2 rounded box-decoration-clone"
                    style={{
                      fontSize: `${style.fontSize}px`,
                      fontFamily: style.fontFamily === 'arabic' ? '"Noto Sans Arabic", sans-serif' : style.fontFamily === 'mono' ? 'monospace' : style.fontFamily === 'serif' ? 'serif' : '"Inter", sans-serif',
                      color: style.color,
                      backgroundColor: `rgba(${parseInt(style.backgroundColor.slice(1,3), 16)}, ${parseInt(style.backgroundColor.slice(3,5), 16)}, ${parseInt(style.backgroundColor.slice(5,7), 16)}, ${style.backgroundOpacity})`,
                      fontWeight: style.bold ? 'bold' : 'normal',
                      textShadow: style.shadow ? '2px 2px 2px rgba(0,0,0,0.8)' : 'none',
                      lineHeight: '1.6', // Loose line height for clean separation
                      whiteSpace: 'pre-wrap', 
                      wordWrap: 'break-word'
                    }}
                  >
                    {currentSubtitle.text}
                  </span>
                </div>
              )}
           </div>

           {/* Floating Controls */}
           <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-6 bg-gray-900/80 backdrop-blur-md px-6 py-3 rounded-full border border-gray-700/50 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10">
              <button 
                onClick={togglePlay}
                className="w-12 h-12 flex items-center justify-center rounded-full bg-brand-600 hover:bg-brand-500 text-white shadow-lg hover:scale-105 transition-all"
              >
                {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-1" />}
              </button>
              <div className="w-64 h-1 bg-gray-700 rounded-full cursor-pointer group/timeline relative">
                  <div 
                    className="absolute top-0 left-0 h-full bg-brand-500 rounded-full pointer-events-none"
                    style={{ width: `${(currentTime / duration) * 100}%` }}
                  />
                  <input 
                    type="range" 
                    min={0} 
                    max={duration || 100} 
                    value={currentTime}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setCurrentTime(val);
                      if(videoRef.current) videoRef.current.currentTime = val;
                    }}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
              </div>
              <div className="flex items-center gap-2 border-l border-gray-700 pl-4">
                <button onClick={() => setZoom(z => Math.max(0.5, z - 0.1))} className="p-1 text-gray-400 hover:text-white"><ZoomOut className="w-4 h-4"/></button>
                <span className="text-xs font-mono text-gray-400 w-8 text-center">{Math.round(zoom * 100)}%</span>
                <button onClick={() => setZoom(z => Math.min(2, z + 0.1))} className="p-1 text-gray-400 hover:text-white"><ZoomIn className="w-4 h-4"/></button>
              </div>
           </div>
        </div>

        {/* BOTTOM SECTION: Editor & Settings */}
        <div className="h-[40vh] bg-gray-900 border-t border-gray-800 flex flex-col">
          
          {/* Tab Bar */}
          <div className="flex border-b border-gray-800 bg-gray-900">
            <button 
              onClick={() => setActiveTab('transcript')}
              className={clsx(
                "px-6 py-3 text-sm font-medium flex items-center gap-2 border-b-2 transition-colors",
                activeTab === 'transcript' ? "border-brand-500 text-brand-400 bg-gray-800/50" : "border-transparent text-gray-400 hover:text-gray-200"
              )}
            >
              <Type className="w-4 h-4" /> Transcript & Timing
            </button>
            <button 
              onClick={() => setActiveTab('style')}
              className={clsx(
                "px-6 py-3 text-sm font-medium flex items-center gap-2 border-b-2 transition-colors",
                activeTab === 'style' ? "border-brand-500 text-brand-400 bg-gray-800/50" : "border-transparent text-gray-400 hover:text-gray-200"
              )}
            >
              <Palette className="w-4 h-4" /> Visual Style
            </button>
          </div>

          {/* Content Area */}
          <div className="flex-1 overflow-hidden relative">
            
            {/* TAB: Transcript */}
            {activeTab === 'transcript' && (
              <div className="absolute inset-0 overflow-y-auto p-4 custom-scrollbar">
                <div className="max-w-5xl mx-auto space-y-2">
                  {segments.map((seg) => (
                    <div 
                      key={seg.id}
                      ref={activeSegmentId === seg.id ? activeSegmentRef : null}
                      className={clsx(
                        "flex items-start gap-4 p-3 rounded-xl border transition-all duration-200 group",
                        activeSegmentId === seg.id 
                          ? "bg-brand-900/10 border-brand-500/30 ring-1 ring-brand-500/20" 
                          : "bg-gray-800/30 border-gray-800 hover:bg-gray-800/50 hover:border-gray-700"
                      )}
                    >
                      {/* Timing Controls */}
                      <div className="flex flex-col gap-2 pt-1">
                        <div className="flex items-center gap-1 bg-gray-900 rounded-lg p-1 border border-gray-700">
                          <input 
                            type="number" 
                            value={seg.startTime} 
                            step="0.1"
                            onChange={(e) => handleSegmentChange(seg.id, 'startTime', parseFloat(e.target.value))}
                            className="w-14 bg-transparent text-center text-xs font-mono text-gray-300 focus:outline-none"
                          />
                          <span className="text-gray-600 text-xs">-</span>
                          <input 
                            type="number" 
                            value={seg.endTime} 
                            step="0.1"
                            onChange={(e) => handleSegmentChange(seg.id, 'endTime', parseFloat(e.target.value))}
                            className="w-14 bg-transparent text-center text-xs font-mono text-gray-300 focus:outline-none"
                          />
                        </div>
                        <button 
                          onClick={() => {
                             if(videoRef.current) {
                               videoRef.current.currentTime = seg.startTime;
                               if(!isPlaying) videoRef.current.play();
                               setIsPlaying(true);
                             }
                          }}
                          className="p-1.5 rounded-lg bg-gray-800 hover:bg-brand-600 text-gray-400 hover:text-white transition-colors self-center"
                          title="Play Segment"
                        >
                          <Play className="w-3 h-3 fill-current" />
                        </button>
                      </div>

                      {/* Text Area */}
                      <textarea
                        className="flex-1 bg-transparent text-base text-gray-200 resize-none focus:outline-none p-1 leading-relaxed"
                        rows={2}
                        value={seg.text}
                        onChange={(e) => handleSegmentChange(seg.id, 'text', e.target.value)}
                        dir="auto"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB: Style */}
            {activeTab === 'style' && (
              <div className="absolute inset-0 overflow-y-auto p-6 custom-scrollbar flex justify-center">
                 <div className="max-w-4xl w-full grid grid-cols-3 gap-8">
                    
                    {/* Column 1: Font & Color */}
                    <div className="space-y-6">
                       <div>
                          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3 block">Typography</label>
                          <div className="space-y-3">
                            <select 
                                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-brand-500"
                                value={style.fontFamily}
                                onChange={(e) => setStyle(s => ({...s, fontFamily: e.target.value}))}
                            >
                              {FONT_OPTIONS.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                            </select>
                            <div className="flex gap-2">
                               <button 
                                 onClick={() => setStyle(s => ({...s, bold: !s.bold}))}
                                 className={clsx("flex-1 py-2 rounded-lg text-sm font-bold border transition-colors", style.bold ? "bg-brand-900 border-brand-500 text-brand-400" : "border-gray-700 text-gray-400 hover:bg-gray-800")}
                               >
                                 Bold
                               </button>
                               <button 
                                 onClick={() => setStyle(s => ({...s, shadow: !s.shadow}))}
                                 className={clsx("flex-1 py-2 rounded-lg text-sm border transition-colors", style.shadow ? "bg-brand-900 border-brand-500 text-brand-400" : "border-gray-700 text-gray-400 hover:bg-gray-800")}
                               >
                                 Shadow
                               </button>
                            </div>
                          </div>
                       </div>
                       
                       <div>
                          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3 block">Colors</label>
                          <div className="flex items-center gap-4">
                            <div className="flex-1 bg-gray-800 p-2 rounded-lg border border-gray-700 flex items-center justify-between">
                               <span className="text-xs text-gray-400">Text</span>
                               <input 
                                  type="color" 
                                  value={style.color}
                                  onChange={(e) => setStyle(s => ({...s, color: e.target.value}))}
                                  className="w-6 h-6 rounded bg-transparent border-none cursor-pointer"
                               />
                            </div>
                            <div className="flex-1 bg-gray-800 p-2 rounded-lg border border-gray-700 flex items-center justify-between">
                               <span className="text-xs text-gray-400">Bg</span>
                               <input 
                                  type="color" 
                                  value={style.backgroundColor}
                                  onChange={(e) => setStyle(s => ({...s, backgroundColor: e.target.value}))}
                                  className="w-6 h-6 rounded bg-transparent border-none cursor-pointer"
                               />
                            </div>
                          </div>
                       </div>
                    </div>

                    {/* Column 2: Sizing & Position */}
                    <div className="space-y-6">
                        <div>
                           <div className="flex justify-between mb-2">
                             <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Font Size</label>
                             <span className="text-xs text-brand-400 font-mono">{style.fontSize}px</span>
                           </div>
                           <input 
                             type="range" min="16" max="80" 
                             value={style.fontSize}
                             onChange={(e) => setStyle(s => ({...s, fontSize: parseInt(e.target.value)}))}
                             className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-brand-500"
                           />
                        </div>

                        <div>
                           <div className="flex justify-between mb-2">
                             <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Vertical Position</label>
                             <span className="text-xs text-brand-400 font-mono">{style.yPosition}%</span>
                           </div>
                           <input 
                             type="range" min="0" max="100" 
                             value={style.yPosition}
                             onChange={(e) => setStyle(s => ({...s, yPosition: parseInt(e.target.value)}))}
                             className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-brand-500"
                           />
                        </div>

                         <div>
                           <div className="flex justify-between mb-2">
                             <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Background Opacity</label>
                             <span className="text-xs text-brand-400 font-mono">{Math.round(style.backgroundOpacity * 100)}%</span>
                           </div>
                           <input 
                             type="range" min="0" max="1" step="0.1"
                             value={style.backgroundOpacity}
                             onChange={(e) => setStyle(s => ({...s, backgroundOpacity: parseFloat(e.target.value)}))}
                             className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-brand-500"
                           />
                        </div>
                    </div>

                    {/* Column 3: Preview/Tips */}
                    <div className="bg-gray-800/30 rounded-xl p-4 border border-gray-700/50">
                       <div className="flex items-center gap-2 text-brand-400 mb-3">
                         <MonitorPlay className="w-4 h-4" />
                         <span className="font-semibold text-sm">Live Preview</span>
                       </div>
                       <p className="text-xs text-gray-400 leading-relaxed">
                         The text area is constrained to 50% width to force long sentences into two lines (top and bottom) for better readability.
                         <br/><br/>
                         Adjust size and position to fit your specific video content.
                       </p>
                    </div>

                 </div>
              </div>
            )}

          </div>
        </div>

      </div>
    </div>
  );
};