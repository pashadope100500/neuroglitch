import React, { useRef, useEffect } from 'react';
import { VideoEffect, GenerationParams } from '../types';
import { renderEffectFrame, BlobTracker, RenderState } from '../services/geminiService';

interface PreviewSimulationProps {
  videoUrl: string;
  effect: VideoEffect;
  params: GenerationParams;
}

const PreviewSimulation: React.FC<PreviewSimulationProps> = ({ videoUrl, effect, params }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(document.createElement('video'));
  const stateRef = useRef<RenderState>({
      tracker: new BlobTracker(),
      offscreenCanvas: null,
      frameCount: 0
  });
  
  // Refs for current props to be accessible inside the loop without re-binding
  const paramsRef = useRef(params);
  const effectRef = useRef(effect);

  useEffect(() => {
    paramsRef.current = params;
    effectRef.current = effect;
  }, [params, effect]);

  // Initialize offscreen canvas once
  useEffect(() => {
      stateRef.current.offscreenCanvas = document.createElement('canvas');
  }, []);

  // Setup Video Source
  useEffect(() => {
    const video = videoRef.current;
    video.src = videoUrl;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    
    // Reset state on new video
    stateRef.current.frameCount = 0;
    stateRef.current.tracker = new BlobTracker();
    
    const playPromise = video.play();
    if (playPromise !== undefined) {
      playPromise.catch(e => console.log("Auto-play prevented", e));
    }

    return () => {
      video.pause();
      video.src = '';
    };
  }, [videoUrl]);

  // Render Loop
  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    let animationFrameId: number;

    const render = () => {
        // Always request next frame for smooth animation loop
        animationFrameId = requestAnimationFrame(render);

        if (video.readyState >= 2) { // HAVE_CURRENT_DATA
             const ctx = canvas.getContext('2d', { willReadFrequently: true });
             
             // Match Canvas resolution to Video resolution exactly
             // This ensures the preview looks identical to the export
             if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
                 canvas.width = video.videoWidth;
                 canvas.height = video.videoHeight;
                 if (stateRef.current.offscreenCanvas) {
                     stateRef.current.offscreenCanvas.width = video.videoWidth;
                     stateRef.current.offscreenCanvas.height = video.videoHeight;
                 }
             }

             if (ctx) {
                 renderEffectFrame(
                     ctx, 
                     video, 
                     canvas.width, 
                     canvas.height, 
                     effectRef.current, 
                     paramsRef.current, 
                     stateRef.current
                 );
             }
        }
    };

    // Start loop
    render();

    return () => {
        cancelAnimationFrame(animationFrameId);
    };
  }, [videoUrl]); // Re-init loop if video source changes. Props are handled via refs.

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-black/50 overflow-hidden group">
      <canvas 
        ref={canvasRef} 
        className="w-full h-full object-contain relative z-10 shadow-[0_0_30px_rgba(0,0,0,0.8)]"
      />
      {/* Scanline Overlay */}
      <div className="absolute inset-0 z-20 pointer-events-none scanlines opacity-30"></div>
      {/* Vignette */}
      <div className="absolute inset-0 z-20 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_50%,rgba(0,0,0,0.5)_100%)]"></div>
    </div>
  );
};

export default PreviewSimulation;