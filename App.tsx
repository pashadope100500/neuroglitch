
import React, { useState, useRef, useEffect } from 'react';
import { AppState, VideoEffect, GenerationParams, AspectRatio } from './types';
import { EFFECTS } from './constants';
import { generateRemixedVideo, downloadVideoBlob, getVideoDimensions, getSupportedMimeTypes } from './services/geminiService';
import Button from './components/Button';
import EffectCard from './components/EffectCard';
import Slider from './components/Slider';
import PreviewSimulation from './components/PreviewSimulation';
import ColorPicker from './components/ColorPicker';

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [videoAspectRatio, setVideoAspectRatio] = useState<AspectRatio>('16:9');
  
  const [selectedEffect, setSelectedEffect] = useState<VideoEffect>(EFFECTS[0]);
  const [params, setParams] = useState<GenerationParams>({ 
    chaos: EFFECTS[0].defaultParams?.chaos ?? 30, 
    feedback: EFFECTS[0].defaultParams?.feedback ?? 40, 
    scale: EFFECTS[0].defaultParams?.scale ?? 60,
    color: EFFECTS[0].defaultParams?.color ?? '#00f3ff',
    toggle: EFFECTS[0].defaultParams?.toggle ?? false
  });
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [isProgressStalled, setIsProgressStalled] = useState(false);

  // Export Settings
  const [availableMimeTypes, setAvailableMimeTypes] = useState<string[]>([]);
  const [exportBitrate, setExportBitrate] = useState<number>(25000000); // Default to Ultra
  const [exportMimeType, setExportMimeType] = useState<string>('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const types = getSupportedMimeTypes();
    setAvailableMimeTypes(types);
    if (types.length > 0) {
        // Prefer VP9 if available
        const preferred = types.find(t => t.includes('vp9')) || types[0];
        setExportMimeType(preferred);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
      }
    };
  }, [previewObjectUrl]);

  // Monitor progress for stalls during generation
  useEffect(() => {
    if (appState !== AppState.GENERATING) {
      setIsProgressStalled(false);
      return;
    }

    // Reset stall state whenever progress updates
    setIsProgressStalled(false);

    // If progress doesn't change for 2 seconds, mark as stalled to trigger animation
    const stallTimer = setTimeout(() => {
      setIsProgressStalled(true);
    }, 2000);

    return () => clearTimeout(stallTimer);
  }, [progress, appState]);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.type.indexOf('video') === -1) {
        setErrorMessage("Please upload a valid video file.");
        return;
      }
      
      try {
        const dims = await getVideoDimensions(file);
        setVideoAspectRatio(dims.aspectRatio);
        
        setSelectedFile(file);
        const objUrl = URL.createObjectURL(file);
        setPreviewObjectUrl(objUrl);
        setAppState(AppState.CONFIGURING);
        setErrorMessage(null);
      } catch (e) {
        setErrorMessage("Failed to read video dimensions.");
      }
    }
  };

  const handleEffectSelect = (effect: VideoEffect) => {
    setSelectedEffect(effect);
    if (effect.defaultParams) {
      setParams(prev => ({
        ...prev,
        chaos: effect.defaultParams?.chaos ?? prev.chaos,
        feedback: effect.defaultParams?.feedback ?? prev.feedback,
        scale: effect.defaultParams?.scale ?? prev.scale,
        color: effect.defaultParams?.color ?? prev.color,
        toggle: effect.defaultParams?.toggle ?? false
      }));
    }
  };

  const handleGenerate = async () => {
    if (!selectedFile) return;

    setAppState(AppState.GENERATING);
    setErrorMessage(null);
    setProgress(0);
    setElapsedTime(0);

    // Timer
    const timer = setInterval(() => {
        setElapsedTime(prev => prev + 1);
    }, 1000);

    // Timeout safety for UI
    const timeoutId = setTimeout(() => {
      if (appState === AppState.GENERATING) {
          setErrorMessage("Rendering is taking longer than expected. The video might be too long or complex.");
      }
    }, 60000);

    try {
      // Local Render Process
      const videoUrl = await generateRemixedVideo(
          "", 
          selectedEffect, 
          params, 
          videoAspectRatio, 
          selectedFile,
          (percent) => setProgress(percent),
          { mimeType: exportMimeType, bitrate: exportBitrate }
      );
      
      clearInterval(timer);
      clearTimeout(timeoutId);
      setGeneratedVideoUrl(videoUrl);
      setAppState(AppState.COMPLETE);
    } catch (error: any) {
      clearInterval(timer);
      clearTimeout(timeoutId);
      console.error(error);
      setErrorMessage("Rendering failed. Please try again or use a shorter video.");
      setAppState(AppState.ERROR);
    }
  };

  const handleDownload = async () => {
      if (generatedVideoUrl) {
          setIsDownloading(true);
          try {
             // Determine extension based on selected mimetype
             let ext = 'webm';
             if (exportMimeType.includes('mp4')) ext = 'mp4';
             
             await downloadVideoBlob(generatedVideoUrl, `neuroglitch_${selectedEffect.id}_${Date.now()}.${ext}`);
          } catch (e) {
             console.error("Download error in UI handler", e);
          } finally {
             setTimeout(() => setIsDownloading(false), 1000);
          }
      }
  };

  const resetApp = () => {
    setAppState(AppState.IDLE);
    setSelectedFile(null);
    setPreviewObjectUrl(null);
    setGeneratedVideoUrl(null);
    setErrorMessage(null);
  };

  // Dynamic label helpers
  const getFeedbackLabel = (effectId: string) => {
    switch (effectId) {
      case 'cv-track': return 'Connection Distance';
      case 'point-cloud': return 'Point Size';
      case 'scanline-terrain': return 'Line Thickness';
      default: return 'Feedback / Trails';
    }
  };

  const getScaleLabel = (effectId: string) => {
    switch (effectId) {
      case 'cv-track': return 'Sensitivity';
      case 'point-cloud': return 'Point Density';
      case 'scanline-terrain': return 'Line Density';
      default: return 'Scale / Density';
    }
  };

  const getChaosLabel = (effectId: string) => {
    switch (effectId) {
      case 'cv-track': return 'Shape Style';
      case 'scanline-terrain': return 'Wave Amplitude';
      default: return 'Chaos / Entropy';
    }
  };

  const getToggleLabel = (effectId: string) => {
    switch (effectId) {
      case 'cv-track': return 'Enable Lines';
      default: return null;
    }
  };

  return (
    <div className="min-h-screen bg-void-black text-gray-200 font-mono selection:bg-neon-blue selection:text-black flex flex-col">
      <div className="fixed inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_50%,_rgba(0,243,255,0.03),_transparent_70%)]"></div>
      
      <header className="fixed top-0 w-full z-50 border-b border-neon-blue/20 bg-glass-dark backdrop-blur-md neo-glow">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-4 h-4 bg-neon-blue rotate-45 animate-pulse"></div>
            <h1 className="text-xl font-bold tracking-tighter text-white">
              NEURO<span className="text-neon-blue">GLITCH</span>
            </h1>
          </div>
          <div className="text-xs text-gray-500 flex items-center gap-4">
            <span className="text-green-500 animate-pulse">
              ● LOCAL CORE ACTIVE
            </span>
          </div>
        </div>
      </header>

      <main className="pt-24 pb-12 px-6 max-w-7xl mx-auto w-full flex-1 flex flex-col">
        
        {errorMessage && (
          <div className="mb-8 p-4 border border-red-500/50 bg-red-900/10 text-red-400 text-sm">
            <p className="font-bold">ERROR</p>
            <p>{errorMessage}</p>
            {appState === AppState.ERROR && (
                <button onClick={() => setAppState(AppState.CONFIGURING)} className="mt-4 text-white underline hover:text-neon-blue">Retry</button>
            )}
            {appState === AppState.GENERATING && (
                <button onClick={() => setAppState(AppState.CONFIGURING)} className="mt-4 text-white underline hover:text-neon-blue">Cancel</button>
            )}
          </div>
        )}

        {appState === AppState.IDLE && (
          <div className="flex-1 flex flex-col items-center justify-center gap-8 animate-[fadeIn_0.5s_ease-out]">
            <div className="text-center space-y-4 max-w-2xl">
              <h2 className="text-4xl md:text-6xl font-bold text-transparent bg-clip-text bg-gradient-to-b from-white to-gray-600">
                GENERATIVE REMIX
              </h2>
              <p className="text-gray-400 text-sm md:text-base">
                Upload your footage. Apply real-time local generative effects.
                TouchDesigner inspired Blob Tracking, Feedback Loops, and Lidar scanning.
                Privacy first: No uploads, all processing happens on your device.
              </p>
            </div>

            <div 
              className="w-full max-w-xl h-64 border-2 border-dashed border-gray-800 rounded-lg flex flex-col items-center justify-center gap-4 hover:border-neon-blue hover:bg-neon-blue/5 transition-all duration-300 cursor-pointer group relative overflow-hidden"
              onClick={() => fileInputRef.current?.click()}
            >
               <div className="absolute inset-0 opacity-10 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]"></div>

              <div className="w-16 h-16 rounded-full border border-gray-700 flex items-center justify-center group-hover:scale-110 transition-transform bg-black z-10">
                <svg className="w-6 h-6 text-gray-400 group-hover:text-neon-blue" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              </div>
              <span className="text-gray-500 font-mono text-xs tracking-widest uppercase z-10 group-hover:text-white">
                Drop MP4 / MOV
              </span>
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="video/*" 
                onChange={handleFileChange}
              />
            </div>
          </div>
        )}

        {appState === AppState.CONFIGURING && selectedFile && (
          <div className="flex flex-col lg:flex-row gap-8 lg:gap-12 animate-[fadeIn_0.5s_ease-out] flex-1 relative">
            
            {/* LEFT COLUMN: CONTROLS */}
            <div className="flex-1 space-y-8 order-2 lg:order-1 pb-12">
              <div className="border-l-2 border-neon-blue pl-4">
                <h3 className="text-2xl font-bold text-white mb-1">VISUAL PARAMETERS</h3>
                <p className="text-xs text-gray-500 uppercase">{selectedFile.name} | {videoAspectRatio}</p>
              </div>

              <div className="bg-gray-900/30 p-6 border border-gray-800 rounded-lg space-y-6 backdrop-blur-sm sticky top-0 z-10">
                <h4 className="text-xs uppercase text-gray-500 border-b border-gray-800 pb-2 mb-4">
                    Settings: {selectedEffect.name}
                </h4>
                <Slider 
                  label={getChaosLabel(selectedEffect.id)}
                  value={params.chaos} 
                  onChange={(v) => setParams(prev => ({...prev, chaos: v}))} 
                />
                <Slider 
                  label={getFeedbackLabel(selectedEffect.id)}
                  value={params.feedback} 
                  onChange={(v) => setParams(prev => ({...prev, feedback: v}))} 
                />
                <Slider 
                  label={getScaleLabel(selectedEffect.id)}
                  value={params.scale} 
                  onChange={(v) => setParams(prev => ({...prev, scale: v}))} 
                />
                <ColorPicker 
                  selectedColor={params.color}
                  onChange={(c) => setParams(prev => ({...prev, color: c}))}
                />
                
                {/* DYNAMIC TOGGLE */}
                {getToggleLabel(selectedEffect.id) && (
                   <div 
                     className="flex items-center justify-between border border-gray-800 bg-black/40 p-3 rounded-sm cursor-pointer hover:border-gray-600 transition-colors"
                     onClick={() => setParams(prev => ({...prev, toggle: !prev.toggle}))}
                   >
                       <span className="text-xs uppercase font-mono tracking-widest text-gray-400">
                           {getToggleLabel(selectedEffect.id)}
                       </span>
                       <div className={`w-8 h-4 rounded-full relative transition-colors ${params.toggle ? 'bg-neon-blue shadow-[0_0_10px_rgba(0,243,255,0.4)]' : 'bg-gray-800'}`}>
                           <div className={`absolute top-0.5 left-0.5 w-3 h-3 bg-black rounded-full transition-transform ${params.toggle ? 'translate-x-4' : 'translate-x-0'}`}></div>
                       </div>
                   </div>
                )}
                
                {/* EXPORT SETTINGS */}
                <div className="border-t border-gray-800 pt-4 mt-4 space-y-4">
                    <h4 className="text-xs uppercase text-gray-500">Export Settings</h4>
                    
                    <div className="grid grid-cols-2 gap-4">
                        <div className="flex flex-col gap-2">
                            <label className="text-xs uppercase font-mono tracking-widest text-gray-400">Format</label>
                            <select 
                                value={exportMimeType}
                                onChange={(e) => setExportMimeType(e.target.value)}
                                className="w-full bg-black border border-gray-800 text-neon-blue font-mono text-xs p-2 focus:border-neon-blue outline-none cursor-pointer"
                            >
                                {availableMimeTypes.map(t => (
                                    <option key={t} value={t}>{t.split(';')[0]} ({t.includes('codecs') ? t.split('codecs=')[1] : 'default'})</option>
                                ))}
                            </select>
                        </div>

                        <div className="flex flex-col gap-2">
                            <label className="text-xs uppercase font-mono tracking-widest text-gray-400">Bitrate</label>
                            <select 
                                value={exportBitrate}
                                onChange={(e) => setExportBitrate(Number(e.target.value))}
                                className="w-full bg-black border border-gray-800 text-neon-blue font-mono text-xs p-2 focus:border-neon-blue outline-none cursor-pointer"
                            >
                                <option value={25000000}>Ultra (25 Mbps)</option>
                                <option value={15000000}>High (15 Mbps)</option>
                                <option value={8000000}>Medium (8 Mbps)</option>
                                <option value={2500000}>Low (2.5 Mbps)</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div className="flex gap-4 pt-4 border-t border-gray-800">
                    <Button variant="secondary" onClick={resetApp}>Back</Button>
                    <Button 
                    onClick={handleGenerate} 
                    className="flex-1"
                    >
                    RENDER FULL VIDEO
                    </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                 {EFFECTS.map(effect => (
                   <EffectCard 
                      key={effect.id}
                      effect={effect}
                      isSelected={selectedEffect.id === effect.id}
                      onClick={() => handleEffectSelect(effect)}
                   />
                 ))}
              </div>
            </div>

            {/* RIGHT COLUMN: PREVIEW (STICKY) */}
            <div className="lg:w-1/2 order-1 lg:order-2">
               <div className="lg:sticky lg:top-24 w-full flex flex-col gap-4">
                    <div className="w-full relative rounded-lg overflow-hidden group bg-black border border-gray-800 shadow-[0_0_30px_rgba(0,0,0,0.5)] flex items-center justify-center">
                        <div className={`relative w-full ${videoAspectRatio === '9:16' ? 'aspect-[9/16] max-w-sm' : 'aspect-video'} overflow-hidden bg-black`}>
                            {previewObjectUrl && (
                                <PreviewSimulation 
                                videoUrl={previewObjectUrl}
                                effect={selectedEffect}
                                params={params}
                                />
                            )}
                            
                            <div className="absolute inset-0 pointer-events-none bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10 mix-blend-overlay"></div>
                            
                            <div className="absolute top-4 left-4 text-[10px] text-neon-blue font-mono bg-black/50 p-1 backdrop-blur-sm border border-neon-blue/20">
                                <p>PREVIEW MODE: LIVE SIMULATION</p>
                                <p>FX: {selectedEffect.name.toUpperCase()}</p>
                            </div>
                        </div>
                    </div>
                    <div className="hidden lg:block text-xs text-gray-600 font-mono text-center">
                         Parameters update in real-time.
                    </div>
               </div>
            </div>
          </div>
        )}

        {appState === AppState.GENERATING && (
          <div className="flex-1 flex flex-col items-center justify-center gap-8 animate-[fadeIn_0.5s_ease-out]">
            <div className="relative w-32 h-32">
              <div className="absolute inset-0 border-4 border-gray-800 rounded-full"></div>
              <div className="absolute inset-0 border-t-4 border-neon-blue rounded-full animate-spin"></div>
              <div className="absolute inset-0 flex items-center justify-center font-mono text-neon-blue font-bold text-xl">
                  {Math.round(progress)}%
              </div>
            </div>
            
            <div className="text-center font-mono space-y-4 w-full max-w-md px-6">
              <div>
                  <h3 className="text-xl text-white animate-pulse">PROCESSING</h3>
                  <p className="text-sm text-neon-blue mt-1 uppercase tracking-widest">{selectedEffect.name}</p>
              </div>

              {/* Progress Bar */}
              <div className={`w-full h-2 bg-gray-800 rounded-full overflow-hidden border border-gray-700 transition-all duration-500 ${isProgressStalled ? 'border-neon-blue/50 shadow-[0_0_15px_rgba(0,243,255,0.2)]' : ''}`}>
                  <div 
                    className={`h-full bg-neon-blue shadow-[0_0_10px_#00f3ff] ${isProgressStalled ? 'animate-[pulse_1.5s_ease-in-out_infinite] brightness-125' : ''}`} 
                    style={{width: `${progress}%`, transition: 'width 0.2s linear'}}
                  ></div>
              </div>
              
              <p className="text-xs text-gray-500">
                Time Elapsed: {Math.floor(elapsedTime / 60)}:{String(elapsedTime % 60).padStart(2, '0')}
              </p>

              <div className="w-full bg-black border border-gray-800 p-4 font-mono text-xs text-green-500 h-32 overflow-hidden opacity-70 text-left">
                 <p>> initializing local renderer...</p>
                 <p>> target effect: {selectedEffect.id}</p>
                 <p>> config: {exportMimeType} @ {(exportBitrate/1000000).toFixed(1)} Mbps</p>
                 <p>> processing frame buffer...</p>
                 <p className="animate-pulse">> recording output stream... {Math.round(progress)}%</p>
                 {isProgressStalled && <p className="text-neon-blue animate-pulse">> complex frame data detected. processing...</p>}
                 <p className="text-gray-500 mt-2">> do not close this tab</p>
              </div>
            </div>
          </div>
        )}

        {appState === AppState.COMPLETE && generatedVideoUrl && (
          <div className="flex-1 flex flex-col items-center justify-center gap-8 animate-[fadeIn_1s_ease-out]">
             <h2 className="text-2xl font-bold text-white tracking-widest">RENDER COMPLETE</h2>
             
            <div className={`relative w-full ${videoAspectRatio === '9:16' ? 'max-w-sm aspect-[9/16]' : 'max-w-4xl aspect-video'} bg-black border border-gray-800 shadow-[0_0_50px_rgba(0,0,0,0.5)] rounded-lg overflow-hidden`}>
              <video 
                src={generatedVideoUrl} 
                controls 
                autoPlay 
                loop 
                className="w-full h-full object-contain"
              />
            </div>
            
            <div className="flex flex-col items-center gap-4 w-full max-w-xl">
               <div className="flex flex-col md:flex-row gap-6 w-full justify-center">
                 <Button onClick={handleDownload} isLoading={isDownloading} className="flex-1 h-14 text-lg">
                   DOWNLOAD
                 </Button>
                 <Button variant="secondary" onClick={() => setAppState(AppState.CONFIGURING)}>
                   EDIT SETTINGS
                 </Button>
                 <Button variant="secondary" onClick={resetApp}>
                   NEW PROJECT
                 </Button>
               </div>
               
               <a 
                 href={generatedVideoUrl} 
                 download={`neuroglitch_${selectedEffect.id}.mp4`}
                 className="text-xs text-gray-500 hover:text-white underline"
               >
                  Direct Link (if download fails)
               </a>
            </div>
          </div>
        )}
      </main>

      <footer className="w-full h-10 border-t border-neon-blue/20 bg-glass-dark backdrop-blur-md flex items-center justify-between px-6 z-50 neo-glow text-[10px] font-mono text-gray-400">
         <span>Build: v.1.0.4-beta</span>
         <span className="text-neon-blue animate-pulse">SYSTEM_ONLINE</span>
      </footer>
    </div>
  );
};

export default App;
