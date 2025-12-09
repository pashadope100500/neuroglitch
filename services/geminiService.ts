
import { VideoEffect, GenerationParams, AspectRatio } from "../types";

// --- SHARED RENDERING LOGIC ---

export class BlobTracker {
  nextId: number = 1;
  activeBlobs: { id: number; x: number; y: number; w: number; h: number; life: number; vx: number; vy: number }[] = [];

  update(newBlobs: { x: number; y: number; w: number; h: number }[]) {
    this.activeBlobs.forEach(b => b.life--);

    newBlobs.forEach(nb => {
      let matched = false;
      let minDist = 80;
      let matchIdx = -1;

      for (let i = 0; i < this.activeBlobs.length; i++) {
        const ab = this.activeBlobs[i];
        const dist = Math.sqrt(Math.pow(nb.x - ab.x, 2) + Math.pow(nb.y - ab.y, 2));
        if (dist < minDist) {
          minDist = dist;
          matchIdx = i;
          matched = true;
        }
      }

      if (matched && matchIdx !== -1) {
        const ab = this.activeBlobs[matchIdx];
        ab.vx = (nb.x - ab.x) * 0.5 + ab.vx * 0.5; // Smooth velocity
        ab.vy = (nb.y - ab.y) * 0.5 + ab.vy * 0.5;
        ab.x = nb.x;
        ab.y = nb.y;
        ab.w = nb.w;
        ab.h = nb.h;
        ab.life = 10;
      } else {
        this.activeBlobs.push({ ...nb, id: this.nextId++, life: 10, vx: 0, vy: 0 });
      }
    });

    this.activeBlobs = this.activeBlobs.filter(b => b.life > 0);
    return this.activeBlobs;
  }
}

export interface RenderState {
  tracker: BlobTracker;
  offscreenCanvas: HTMLCanvasElement | null;
  frameCount: number;
  particles?: Float32Array; // x, y, oldX, oldY per particle for fiber effect
}

export const renderEffectFrame = (
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement | HTMLCanvasElement | ImageBitmap,
  w: number,
  h: number,
  effect: VideoEffect,
  params: GenerationParams,
  state: RenderState
) => {
  state.frameCount++;

  // --- RESOLUTION INDEPENDENT SCALING FACTOR ---
  // Calculates a multiplier based on 1080p reference. 
  // 1920x1080 -> s ~= 1.0
  // 3840x2160 -> s ~= 2.0
  // Small preview (400px) -> s ~= 0.4
  const s = Math.max(w, h) / 1000; 

  // Global Sharpness setting for Glitch Art
  ctx.imageSmoothingEnabled = false;

  // 1. BLOB TRACK SIMULATION
  if (effect.id === 'cv-track') {
    ctx.drawImage(video, 0, 0, w, h);
    
    // Perform detection on a smaller buffer for performance, but scale results back up
    const scaleFactor = 8;
    const sw = Math.floor(w / scaleFactor);
    const sh = Math.floor(h / scaleFactor);
    
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = sw;
    tempCanvas.height = sh;
    const tCtx = tempCanvas.getContext('2d');
    
    if (tCtx) {
      tCtx.drawImage(video, 0, 0, sw, sh);
      const imageData = tCtx.getImageData(0, 0, sw, sh);
      const data = imageData.data;
      
      // params.scale controls SENSITIVITY
      // Low Scale = High Threshold (200), High Min Area (20) -> Detects only big bright blobs
      // High Scale = Low Threshold (50), Low Min Area (5) -> Detects everything
      
      const threshold = 200 - (params.scale * 1.5);
      const minPixelCount = Math.max(2, 20 - (params.scale * 0.18)); 

      const detectedBlobs: { x: number; y: number; w: number; h: number }[] = [];
      const visited = new Uint8Array(sw * sh);

      // Simple flood fill for blob detection
      for (let y = 1; y < sh - 1; y += 1) { 
        for (let x = 1; x < sw - 1; x += 1) {
          const idx = (y * sw + x) * 4;
          const brightness = (data[idx] + data[idx+1] + data[idx+2]) / 3;

          if (brightness > threshold && visited[y * sw + x] === 0) {
            let minX = x, minY = y, maxX = x, maxY = y;
            let stack = [[x, y]];
            let pixelCount = 0;
            const maxPixels = 600;

            while (stack.length > 0 && pixelCount < maxPixels) {
              const [cx, cy] = stack.pop()!;
              if (cx < 0 || cy < 0 || cx >= sw || cy >= sh || visited[cy*sw+cx] === 1) continue;
              
              const cIdx = (cy * sw + cx) * 4;
              const cBright = (data[cIdx] + data[cIdx+1] + data[cIdx+2]) / 3;
              
              if (cBright > threshold) {
                visited[cy*sw+cx] = 1;
                pixelCount++;
                if (cx < minX) minX = cx;
                if (cx > maxX) maxX = cx;
                if (cy < minY) minY = cy;
                if (cy > maxY) maxY = cy;

                stack.push([cx+1, cy]);
                stack.push([cx-1, cy]);
                stack.push([cx, cy+1]);
                stack.push([cx, cy-1]);
              }
            }

            if (pixelCount > minPixelCount) {
              detectedBlobs.push({
                x: minX * scaleFactor,
                y: minY * scaleFactor,
                w: (maxX - minX) * scaleFactor,
                h: (maxY - minY) * scaleFactor
              });
            }
          }
        }
      }

      const blobs = state.tracker.update(detectedBlobs);

      // Darken Background for contrast
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0,0,w,h);
      ctx.globalAlpha = 0.7;
      ctx.imageSmoothingEnabled = true; // Use smoothing for video background
      ctx.drawImage(video, 0, 0, w, h);
      ctx.imageSmoothingEnabled = false; // Back to sharp for graphics
      ctx.globalAlpha = 1.0;
      
      // Scale lines and text based on resolution factor 's'
      ctx.lineWidth = 2 * s;
      ctx.font = `${12 * s}px monospace`;

      ctx.strokeStyle = params.color;
      ctx.fillStyle = params.color;

      // 1. Draw Network Lines (Controlled by Toggle + Feedback)
      if (params.toggle) {
          const maxDist = (params.feedback * 6) * s; // Max distance scales with feedback
          ctx.beginPath();
          for (let i = 0; i < blobs.length; i++) {
              for (let j = i + 1; j < blobs.length; j++) {
                  const b1 = blobs[i];
                  const b2 = blobs[j];
                  const cx1 = b1.x + b1.w/2;
                  const cy1 = b1.y + b1.h/2;
                  const cx2 = b2.x + b2.w/2;
                  const cy2 = b2.y + b2.h/2;
                  
                  const dist = Math.sqrt(Math.pow(cx1-cx2, 2) + Math.pow(cy1-cy2, 2));
                  if (dist < maxDist) {
                      ctx.moveTo(cx1, cy1);
                      ctx.lineTo(cx2, cy2);
                  }
              }
          }
          ctx.globalAlpha = 0.6;
          ctx.stroke();
          ctx.globalAlpha = 1.0;
      }

      // 2. Draw Shapes (Controlled by Chaos)
      // Chaos < 50 = Rect, Chaos >= 50 = Crosshair
      const isCrosshair = params.chaos >= 50;

      blobs.forEach(b => {
        const cx = b.x + b.w/2;
        const cy = b.y + b.h/2;

        if (!isCrosshair) {
            // RECT MODE
            ctx.strokeRect(b.x, b.y, b.w, b.h);
            const speed = Math.sqrt(b.vx*b.vx + b.vy*b.vy).toFixed(1);
            const text = `ID:${b.id} v:${speed}`;
            ctx.fillText(text, b.x, b.y - (4 * s));

        } else {
            // CROSSHAIR MODE
            ctx.beginPath();
            const size = 15 * s;
            ctx.moveTo(cx - size, cy); ctx.lineTo(cx + size, cy);
            ctx.moveTo(cx, cy - size); ctx.lineTo(cx, cy + size);
            ctx.stroke();

            // Velocity Vector
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + b.vx * 5, cy + b.vy * 5);
            ctx.lineWidth = 1 * s;
            ctx.stroke();
            ctx.lineWidth = 2 * s;

            ctx.fillText(`TRK:${b.id}`, cx + (5*s), cy - (5*s));
        }
      });
    }
  }

  // 2. ORGANIC FIBER (MYCELIUM DUST)
  else if (effect.id === 'organic-fiber') {
    // 1. Initialize Particles if needed
    const particleCount = Math.floor(1000 + (params.scale * 30));
    if (!state.particles || state.particles.length !== particleCount * 4) {
        state.particles = new Float32Array(particleCount * 4); // x, y, oldX, oldY
        for(let i=0; i<particleCount; i++) {
            state.particles[i*4] = Math.random() * w;
            state.particles[i*4+1] = Math.random() * h;
            state.particles[i*4+2] = state.particles[i*4];
            state.particles[i*4+3] = state.particles[i*4+1];
        }
    }

    // 2. Fade Background (Trails)
    const fadeAmt = 1.0 - (params.feedback * 0.009); // Higher feedback = lower fade = longer trails
    ctx.fillStyle = `rgba(0,0,0,${Math.max(0.02, fadeAmt)})`;
    ctx.fillRect(0,0,w,h);

    // 3. Update & Draw Particles based on Video Brightness
    // Read low-res video for flow field
    const fieldScale = 0.1;
    const fw = Math.floor(w * fieldScale);
    const fh = Math.floor(h * fieldScale);
    
    // Create temp canvas for efficient pixel reading
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = fw;
    tempCanvas.height = fh;
    const tCtx = tempCanvas.getContext('2d');
    
    if (tCtx) {
        tCtx.drawImage(video, 0, 0, fw, fh);
        const data = tCtx.getImageData(0, 0, fw, fh).data;
        
        ctx.strokeStyle = params.color;
        ctx.lineWidth = 1 * s;
        ctx.beginPath();

        const speedBase = (params.chaos * 0.1) + 1;

        for(let i=0; i<particleCount; i++) {
            const idx = i*4;
            let x = state.particles[idx];
            let y = state.particles[idx+1];

            // Map position to flow field
            const fx = Math.floor(x * fieldScale);
            const fy = Math.floor(y * fieldScale);
            
            let angle = 0;
            
            if (fx >= 0 && fx < fw && fy >= 0 && fy < fh) {
                const pIdx = (fy * fw + fx) * 4;
                const bright = (data[pIdx] + data[pIdx+1] + data[pIdx+2]) / 765; // 0-1
                // Angle driven by brightness + Perlin-ish offset based on position
                angle = bright * Math.PI * 4 + (x * 0.01);
            }

            // Move
            x += Math.cos(angle) * speedBase;
            y += Math.sin(angle) * speedBase;

            // Wrap
            if (x < 0) { x = w; state.particles[idx+2] = w; }
            if (x > w) { x = 0; state.particles[idx+2] = 0; }
            if (y < 0) { y = h; state.particles[idx+3] = h; }
            if (y > h) { y = 0; state.particles[idx+3] = 0; }

            // Update State
            state.particles[idx] = x;
            state.particles[idx+1] = y;

            // Draw line from old pos to new pos
            // Skip drawing if wrapped
            if (Math.abs(x - state.particles[idx+2]) < 50 && Math.abs(y - state.particles[idx+3]) < 50) {
                ctx.moveTo(state.particles[idx+2], state.particles[idx+3]);
                ctx.lineTo(x, y);
            }

            state.particles[idx+2] = x;
            state.particles[idx+3] = y;
        }
        
        ctx.stroke();
    }
  }

  // 3. DUST TRAIL
  else if (effect.id === 'dust-trail') {
    // Fade trails based on feedback
    const fade = 1.0 - (params.feedback / 105); 
    ctx.fillStyle = `rgba(0,0,0,${Math.max(0.05, fade)})`;
    ctx.fillRect(0, 0, w, h);
    
    // Manage Motion Buffer
    const offCtx = state.offscreenCanvas?.getContext('2d');
    if (state.offscreenCanvas && (state.offscreenCanvas.width !== w || state.offscreenCanvas.height !== h)) {
         state.offscreenCanvas.width = w;
         state.offscreenCanvas.height = h;
         if(offCtx) offCtx.drawImage(video, 0, 0, w, h);
    }

    if (offCtx && state.offscreenCanvas) {
         // Optimization: Process at low res for motion detection
         const scale = 0.25;
         const sw = Math.floor(w * scale);
         const sh = Math.floor(h * scale);
         
         const tempC = document.createElement('canvas');
         tempC.width = sw; tempC.height = sh;
         const tCtx = tempC.getContext('2d');
         
         if(tCtx) {
             // 1. Draw Current
             tCtx.drawImage(video, 0, 0, sw, sh);
             const curr = tCtx.getImageData(0,0,sw,sh).data;
             
             // 2. Draw Prev from buffer
             tCtx.drawImage(state.offscreenCanvas, 0, 0, sw, sh);
             const prev = tCtx.getImageData(0,0,sw,sh).data;
             
             // 3. Update Buffer with current frame for next tick
             offCtx.drawImage(video, 0, 0, w, h);
             
             ctx.fillStyle = params.color;
             const limit = params.scale; // Density chance
             const range = params.chaos * s; // Jitter spread
             
             // Loop with stride for performance
             const stride = 2;
             for(let y=0; y<sh; y+=stride) {
                 for(let x=0; x<sw; x+=stride) {
                     const i = (y * sw + x) * 4;
                     const diff = Math.abs(curr[i] - prev[i]) + Math.abs(curr[i+1] - prev[i+1]) + Math.abs(curr[i+2] - prev[i+2]);
                     
                     if (diff > 30) { // Motion Threshold
                         if(Math.random() * 100 < limit) {
                             const screenX = (x / scale) + (Math.random()-0.5) * range;
                             const screenY = (y / scale) + (Math.random()-0.5) * range;
                             const size = (Math.random() * 1.5 + 0.5) * s;
                             
                             ctx.globalAlpha = Math.min(1, diff/200);
                             ctx.beginPath();
                             ctx.arc(screenX, screenY, size, 0, Math.PI*2);
                             ctx.fill();
                         }
                     }
                 }
             }
             ctx.globalAlpha = 1.0;
         }
    }
  }

  // 4. ANALOG SIGNAL (VHS)
  else if (effect.id === 'analog-signal') {
    ctx.fillStyle = '#000';
    ctx.fillRect(0,0,w,h);
    
    // Params Mapping
    const trackingError = params.scale; // Horizontal displacement frequency
    const colorBleed = params.feedback; // Chromatic offset
    const noiseAmt = params.chaos; // Static noise

    // 1. Draw base with color separation (Chromatic Aberration)
    const offset = (colorBleed * 0.3) * s;
    
    ctx.globalCompositeOperation = 'screen';
    
    // RED
    ctx.save();
    ctx.translate(-offset, 0);
    ctx.globalAlpha = 0.8;
    ctx.drawImage(video, 0, 0, w, h);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = '#FF0000';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    
    // CYAN (Green+Blue)
    ctx.globalCompositeOperation = 'screen';
    ctx.save();
    ctx.translate(offset, 0);
    ctx.globalAlpha = 0.8;
    ctx.drawImage(video, 0, 0, w, h);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = '#00FFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1.0;

    // 2. Tracking Errors (Scanline Jitter)
    // We slice the image and shift horizontal strips
    if (trackingError > 5) {
        const numSlices = Math.floor(20 + (trackingError / 2));
        const sliceHeight = h / numSlices;
        
        for (let i = 0; i < numSlices; i++) {
            if (Math.random() * 100 < (trackingError / 2)) {
                const shift = (Math.random() - 0.5) * (50 * s);
                const sy = i * sliceHeight;
                // Grab section from context
                const slice = ctx.getImageData(0, sy, w, sliceHeight);
                ctx.putImageData(slice, shift, sy);
            }
        }
    }

    // 3. Scanlines
    ctx.fillStyle = 'rgba(0,0,0,0.1)';
    const scanSize = 4 * s;
    for(let y=0; y<h; y+=scanSize) {
        ctx.fillRect(0, y, w, scanSize/2);
    }

    // 4. White Noise
    if (noiseAmt > 0) {
        const noiseCanvas = document.createElement('canvas');
        // Low res noise stretched looks better for VHS
        noiseCanvas.width = w / 4; 
        noiseCanvas.height = h / 4;
        const nCtx = noiseCanvas.getContext('2d');
        if (nCtx) {
            const idata = nCtx.createImageData(noiseCanvas.width, noiseCanvas.height);
            const buffer32 = new Uint32Array(idata.data.buffer);
            const len = buffer32.length;
            const alpha = Math.min(255, (noiseAmt * 2.5));
            
            for (let i = 0; i < len; i++) {
                if (Math.random() < 0.5) {
                    // Random gray noise
                    const gray = Math.random() * 255;
                    buffer32[i] = (alpha << 24) | (gray << 16) | (gray << 8) | gray;
                }
            }
            nCtx.putImageData(idata, 0, 0);
            
            ctx.globalCompositeOperation = 'overlay';
            ctx.imageSmoothingEnabled = false; // Blocky noise
            ctx.drawImage(noiseCanvas, 0, 0, w, h);
            ctx.globalCompositeOperation = 'source-over';
        }
    }
    
    // Optional Tint
    if (params.color !== '#ffffff' && params.color !== '#000000') {
        ctx.globalCompositeOperation = 'overlay';
        ctx.fillStyle = params.color;
        ctx.globalAlpha = 0.2;
        ctx.fillRect(0,0,w,h);
        ctx.globalAlpha = 1.0;
    }
  }

  // 5. DATAMOSH DECAY
  else if (effect.id === 'datamosh-decay') {
    const offCtx = state.offscreenCanvas?.getContext('2d');
    
    // Ensure buffer matches high-res video
    if (state.offscreenCanvas && (state.offscreenCanvas.width !== w || state.offscreenCanvas.height !== h)) {
         state.offscreenCanvas.width = w;
         state.offscreenCanvas.height = h;
         if(offCtx) offCtx.drawImage(video, 0, 0, w, h); // Init buffer
    }

    if (offCtx && state.offscreenCanvas) {
        if (state.frameCount < 2) {
            ctx.drawImage(video, 0, 0, w, h);
            offCtx.drawImage(video, 0, 0, w, h);
        } else {
            // Processing resolution for motion detection
            const diffScale = 0.5; 
            const dw = Math.floor(w * diffScale);
            const dh = Math.floor(h * diffScale);
            
            const tempDiff = document.createElement('canvas');
            tempDiff.width = dw; 
            tempDiff.height = dh;
            const diffCtx = tempDiff.getContext('2d', { willReadFrequently: true });
            
            if (diffCtx) {
                // Difference keying
                diffCtx.drawImage(video, 0, 0, dw, dh);
                diffCtx.globalCompositeOperation = 'difference';
                diffCtx.drawImage(state.offscreenCanvas, 0, 0, dw, dh);
                
                const frameData = diffCtx.getImageData(0,0,dw,dh).data;
                const threshold = (params.feedback * 1.5) + 20; 
                const chaos = params.chaos;

                const maskCanvas = document.createElement('canvas');
                maskCanvas.width = dw;
                maskCanvas.height = dh;
                const maskCtx = maskCanvas.getContext('2d');
                if(maskCtx) {
                    const maskImg = maskCtx.createImageData(dw, dh);
                    const maskData = maskImg.data;
                    
                    // Parse Color for Glitch artifacts
                    const hex = params.color.replace('#', '');
                    const rVal = parseInt(hex.substring(0,2), 16);
                    const gVal = parseInt(hex.substring(2,4), 16);
                    const bVal = parseInt(hex.substring(4,6), 16);

                    for(let i=0; i<frameData.length; i+=4) {
                        const avgDiff = (frameData[i] + frameData[i+1] + frameData[i+2]) / 3;
                        const isMoving = avgDiff > threshold;
                        
                        // Motion Mask Logic
                        const val = isMoving ? 255 : 0;
                        
                        if (chaos > 0 && Math.random() * 100 < (chaos/10)) {
                             // Glitch artifacts using selected color
                             maskData[i] = rVal;
                             maskData[i+1] = gVal;
                             maskData[i+2] = bVal; 
                             maskData[i+3] = 255;
                        } else {
                            maskData[i] = maskData[i+1] = maskData[i+2] = val;
                            maskData[i+3] = val; 
                        }
                    }
                    maskCtx.putImageData(maskImg, 0, 0);
                    
                    // 1. Draw Buffer to Main
                    ctx.drawImage(state.offscreenCanvas, 0, 0, w, h);
                    
                    // 2. Create "New Pixel" layer masked by motion
                    const maskedVideo = document.createElement('canvas');
                    maskedVideo.width = w; maskedVideo.height = h;
                    const mvCtx = maskedVideo.getContext('2d');
                    if (mvCtx) {
                        mvCtx.drawImage(video, 0, 0, w, h);
                        mvCtx.globalCompositeOperation = 'destination-in';
                        mvCtx.imageSmoothingEnabled = false; // Keep blocky look intentionally for mosh
                        mvCtx.drawImage(maskCanvas, 0, 0, w, h); // Scale mask up
                        
                        // 3. Draw New Pixels over Buffer
                        ctx.drawImage(maskedVideo, 0, 0);
                    }
                    
                    // 4. Update Buffer with result
                    offCtx.globalCompositeOperation = 'source-over';
                    offCtx.drawImage(ctx.canvas, 0, 0);
                }
            }
        }
    }
  }

  // 6. FEEDBACK LOOP
  else if (effect.id === 'feedback-loop') {
    const offCtx = state.offscreenCanvas?.getContext('2d');
    
    if (state.offscreenCanvas && (state.offscreenCanvas.width !== w || state.offscreenCanvas.height !== h)) {
         state.offscreenCanvas.width = w;
         state.offscreenCanvas.height = h;
    }

    if (offCtx && state.offscreenCanvas) {
      if (state.frameCount > 1) { 
          ctx.drawImage(video, 0, 0, w, h); 
          
          const feedbackStrength = params.feedback / 100; 
          const zoom = 1.0 + (feedbackStrength * 0.05); 
          const rotate = (params.chaos - 50) * 0.001; 

          ctx.globalAlpha = 0.6 + (feedbackStrength * 0.35); 
          ctx.globalCompositeOperation = 'lighten'; // Blend mode

          ctx.save();
          ctx.translate(w/2, h/2);
          ctx.scale(zoom, zoom);
          ctx.rotate(rotate);
          
          // Smoother feedback loop scaling
          ctx.imageSmoothingEnabled = true; 
          ctx.drawImage(state.offscreenCanvas, -w/2, -h/2);
          ctx.imageSmoothingEnabled = false;

          ctx.restore();
          
          ctx.globalCompositeOperation = 'overlay';
          ctx.fillStyle = params.color;
          ctx.globalAlpha = 0.1;
          ctx.fillRect(0,0,w,h);
      } else {
          ctx.drawImage(video, 0, 0, w, h);
      }
      
      ctx.globalAlpha = 1.0;
      ctx.globalCompositeOperation = 'source-over';

      offCtx.clearRect(0,0,w,h);
      offCtx.drawImage(ctx.canvas, 0, 0); 
    } else {
      ctx.drawImage(video, 0, 0, w, h);
    }
  }

  // 7. POINT CLOUD
  else if (effect.id === 'point-cloud') {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0,0,w,h);

    // High fidelity Point Cloud
    const resDivider = Math.max(4, 20 - (params.scale / 5)); 
    const resolution = Math.max(2, Math.floor(resDivider * s * 0.8));
    
    const pointSizeBase = Math.max(0.8, (params.feedback / 10));
    const finalPointSize = pointSizeBase * s;

    const cols = Math.ceil(w / resolution);
    const rows = Math.ceil(h / resolution);
    
    // Use a temp canvas to read pixel data efficiently
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = cols;
    tempCanvas.height = rows;
    const tCtx = tempCanvas.getContext('2d');
    if (tCtx) {
      // Downscale video to grid size
      tCtx.drawImage(video, 0, 0, cols, rows);
      const data = tCtx.getImageData(0, 0, cols, rows).data;
      
      ctx.fillStyle = params.color;
      const time = state.frameCount * 0.02;
      const rotY = Math.sin(time) * 0.5 * (params.chaos/50);
      
      for(let r=0; r<rows; r++) {
        for(let c=0; c<cols; c++) {
          const i = (r * cols + c) * 4;
          const brightness = (data[i] + data[i+1] + data[i+2]) / (255 * 3);
          
          if (brightness > 0.05) {
            // Original positions
            const x = (c * resolution) - w/2;
            const y = (r * resolution) - h/2;
            // Z-depth driven by brightness + resolution scale
            const z = brightness * (150 * s); 

            // Simple 3D rotation
            const px = x * Math.cos(rotY) - z * Math.sin(rotY);
            const pz = x * Math.sin(rotY) + z * Math.cos(rotY);
            
            const fov = 400 * s;
            const scale = fov / (fov + pz);
            
            const screenX = px * scale + w/2;
            const screenY = y * scale + h/2;
            
            const size = (scale * finalPointSize);
            
            // Draw point
            ctx.beginPath();
            ctx.arc(screenX, screenY, size, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
  }

  // 8. SCANLINE TERRAIN
  else if (effect.id === 'scanline-terrain') {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0,0,w,h);
    
    // Density scales with resolution to avoid gaps
    const density = Math.floor((30 + params.scale) * s); 
    const lineHeight = h / density;
    
    const thickness = Math.max(1, (params.feedback / 25) * s);
    const amp = (params.chaos * 2.5) * s;

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = w / 4; // Downscale width for analysis is okay
    tempCanvas.height = density;
    const tCtx = tempCanvas.getContext('2d');
    
    if (tCtx) {
        tCtx.drawImage(video, 0, 0, tempCanvas.width, density);
        const data = tCtx.getImageData(0, 0, tempCanvas.width, density).data;
        
        ctx.strokeStyle = params.color;
        ctx.lineWidth = thickness;
        ctx.imageSmoothingEnabled = true; // Smooth lines
        
        for(let r=0; r<density; r++) {
            ctx.beginPath();
            const yBase = r * lineHeight;
            
            for(let c=0; c<tempCanvas.width; c++) {
                const bright = data[(r * tempCanvas.width + c) * 4] / 255; 
                
                // Map x to full width
                const x = (c / tempCanvas.width) * w;
                // Displace y
                const y = yBase - (bright * amp);
                
                if (c===0) ctx.moveTo(x,y);
                else ctx.lineTo(x,y);
            }
            ctx.stroke();
        }
        ctx.imageSmoothingEnabled = false; // Revert
    }
  }

  // 9. ASCII
  else if (effect.id === 'ascii-dat') {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0,0,w,h);
    
    // Font size scales with resolution
    const charSizeBase = Math.max(8, 30 - (params.scale / 4));
    const charSize = Math.floor(charSizeBase * s); 

    const cols = Math.ceil(w / charSize);
    const rows = Math.ceil(h / charSize);
    const chars = " .:-=+*#%@";

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = cols;
    tempCanvas.height = rows;
    const tCtx = tempCanvas.getContext('2d');
    if (tCtx) {
      tCtx.drawImage(video, 0, 0, cols, rows);
      const data = tCtx.getImageData(0, 0, cols, rows).data;

      ctx.font = `${charSize}px monospace`;
      ctx.fillStyle = params.color;
      ctx.textBaseline = 'top';

      for(let r=0; r<rows; r++) {
        for(let c=0; c<cols; c++) {
          const i = (r * cols + c) * 4;
          const avg = (data[i] + data[i+1] + data[i+2]) / 3;
          const charIndex = Math.floor((avg / 255) * (chars.length - 1));
          
          if (Math.random() * 100 < params.chaos) {
             // Glitch char
             ctx.fillStyle = '#fff';
             ctx.fillText(String.fromCharCode(33 + Math.random()*50), c*charSize, r*charSize);
             ctx.fillStyle = params.color;
          } else {
             ctx.fillText(chars[charIndex], c*charSize, r*charSize);
          }
        }
      }
    }
  }

  // 10. NEON EDGE
  else if (effect.id === 'neon-edge') {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0,0,w,h);
    
    // Keep analysis buffer relative to resolution but optimized
    const scale = 0.5;
    const sw = Math.floor(w * scale);
    const sh = Math.floor(h * scale);
    
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = sw;
    tempCanvas.height = sh;
    const tCtx = tempCanvas.getContext('2d');
    if (tCtx) {
      tCtx.drawImage(video, 0, 0, sw, sh);
      const data = tCtx.getImageData(0, 0, sw, sh).data;
      const imgData = ctx.createImageData(w, h); // Draw to full res
      const pixels = imgData.data;

      const hex = params.color.replace('#', '');
      const rCol = parseInt(hex.substring(0,2), 16);
      const gCol = parseInt(hex.substring(2,4), 16);
      const bCol = parseInt(hex.substring(4,6), 16);
      
      const threshold = 50 - (params.scale / 3);

      for (let y = 0; y < sh - 1; y++) {
        for (let x = 0; x < sw - 1; x++) {
          const i = (y * sw + x) * 4;
          const right = (y * sw + (x+1)) * 4;
          const down = ((y+1) * sw + x) * 4;
          
          const val = (data[i] + data[i+1] + data[i+2]) / 3;
          const valR = (data[right] + data[right+1] + data[right+2]) / 3;
          const valD = (data[down] + data[down+1] + data[down+2]) / 3;

          const diff = Math.abs(val - valR) + Math.abs(val - valD);
          
          if (diff > threshold) {
            // Map back to high res pixel coordinates
            const startX = Math.floor(x/scale);
            const startY = Math.floor(y/scale);
            const blockSize = Math.floor(1/scale);
            
            for(let by=0; by<blockSize; by++) {
                for(let bx=0; bx<blockSize; bx++) {
                     const targetIdx = ((startY+by) * w + (startX+bx)) * 4;
                     if(targetIdx < pixels.length) {
                        pixels[targetIdx] = rCol;
                        pixels[targetIdx+1] = gCol;
                        pixels[targetIdx+2] = bCol;
                        pixels[targetIdx+3] = 255;
                     }
                }
            }
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }
  }

  // 11. REACTION DIFFUSION
  else if (effect.id === 'reaction-diffusion') {
    // Perform simulation at 1/2 resolution for fluid performance, upscale for display
    const simW = Math.floor(w/2);
    const simH = Math.floor(h/2);

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = simW;
    tempCanvas.height = simH;
    const tCtx = tempCanvas.getContext('2d');
    
    if (tCtx) {
      // Scale blur based on s
      const blurAmt = ((params.scale / 20) + 1) * s;
      
      tCtx.filter = `blur(${blurAmt}px) contrast(300%) grayscale(100%)`;
      tCtx.drawImage(video, 0, 0, simW, simH);
      
      // Upscale draw to main
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(tempCanvas, 0, 0, w, h);
      
      ctx.globalCompositeOperation = 'difference';
      const feedbackOffset = (params.feedback / 8) * s;
      ctx.drawImage(video, feedbackOffset, feedbackOffset, w, h);
      
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = params.color;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(0,0,w,h);

      ctx.globalAlpha = 1.0;
      ctx.globalCompositeOperation = 'source-over';
      ctx.filter = 'none';
      ctx.imageSmoothingEnabled = false;
    }
  }
};

// --- LOCAL VIDEO PROCESSING ---

export const getSupportedMimeTypes = (): string[] => {
    const candidates = [
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm;codecs=h264',
        'video/webm',
        'video/mp4;codecs=avc1',
        'video/mp4;codecs=h264',
        'video/mp4'
    ];
    return candidates.filter(type => MediaRecorder.isTypeSupported(type));
};

export const generateRemixedVideo = async (
  startFrameBase64: string,
  effect: VideoEffect,
  params: GenerationParams,
  aspectRatio: AspectRatio,
  sourceFile?: File,
  onProgress?: (percent: number) => void,
  exportSettings?: { mimeType: string; bitrate: number }
): Promise<string> => {
  if (!sourceFile) throw new Error("Source file is required for local rendering");

  return new Promise((resolve, reject) => {
    console.log("Starting local video render...");
    const video = document.createElement('video');
    video.src = URL.createObjectURL(sourceFile);
    video.crossOrigin = 'anonymous';
    video.muted = false; 
    video.volume = 1.0;
    video.playsInline = true;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    if (!ctx) return reject("Could not create canvas context");

    const state: RenderState = {
      tracker: new BlobTracker(),
      offscreenCanvas: document.createElement('canvas'),
      frameCount: 0
    };

    let audioCtx: AudioContext | null = null;
    let audioSource: MediaElementAudioSourceNode | null = null;
    let audioDest: MediaStreamAudioDestinationNode | null = null;
    let recorder: MediaRecorder | null = null;
    let isRecording = false;
    let safetyTimeout: any;

    const finishRecording = () => {
      if (recorder && recorder.state !== 'inactive') {
        recorder.stop();
      }
      clearTimeout(safetyTimeout);
      if (audioCtx && audioCtx.state !== 'closed') {
        audioCtx.close().catch(e => console.warn("Error closing audio context", e));
      }
      video.pause();
      video.src = '';
    };

    video.onloadedmetadata = () => {
      // Use native resolution
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      if (state.offscreenCanvas) {
          state.offscreenCanvas.width = video.videoWidth;
          state.offscreenCanvas.height = video.videoHeight;
      }
      const safeDuration = (video.duration * 1000) + 10000;
      safetyTimeout = setTimeout(() => {
        console.warn("Render watchdog triggered: Force stopping recording.");
        finishRecording();
      }, safeDuration);
    };

    video.oncanplay = () => {
      if (isRecording) return; 
      isRecording = true;

      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        audioCtx = new AudioContextClass();
        audioSource = audioCtx.createMediaElementSource(video);
        audioDest = audioCtx.createMediaStreamDestination();
        audioSource.connect(audioDest);
      } catch (e) {
        console.warn("Audio context setup failed, video will be silent", e);
      }

      const canvasStream = canvas.captureStream(30);
      if (audioDest) {
        const audioTrack = audioDest.stream.getAudioTracks()[0];
        if (audioTrack) canvasStream.addTrack(audioTrack);
      }

      // Configure MediaRecorder based on settings
      let options: MediaRecorderOptions = { mimeType: 'video/webm', videoBitsPerSecond: 25000000 };
      
      if (exportSettings) {
          options = {
              mimeType: exportSettings.mimeType,
              videoBitsPerSecond: exportSettings.bitrate
          };
      } else {
          // Fallback discovery if no settings provided
          const types = getSupportedMimeTypes();
          if (types.length > 0) {
              options = { mimeType: types[0], videoBitsPerSecond: 25000000 };
          }
      }
      
      console.log(`Using Export Settings: Mime=${options.mimeType}, Bitrate=${options.videoBitsPerSecond}`);

      try {
         recorder = new MediaRecorder(canvasStream, options);
      } catch (e) {
         console.warn("Requested mimeType failed, falling back to default.", e);
         recorder = new MediaRecorder(canvasStream);
      }

      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder?.mimeType || options.mimeType });
        const url = URL.createObjectURL(blob);
        resolve(url);
      };

      recorder.start();
      video.play().catch(e => reject("Could not play video source: " + e.message));

      const processFrame = () => {
        if (video.paused || video.ended) return; 

        if (onProgress && video.duration) {
            const p = (video.currentTime / video.duration) * 100;
            onProgress(p > 100 ? 100 : p);
        }

        renderEffectFrame(ctx, video, canvas.width, canvas.height, effect, params, state);
        
        if ('requestVideoFrameCallback' in video) {
            (video as any).requestVideoFrameCallback(processFrame);
        } else {
            requestAnimationFrame(processFrame);
        }
      };

      processFrame();
    };

    video.onended = () => {
      finishRecording();
    };

    video.onerror = (e) => {
       finishRecording();
       reject("Error playing source video");
    };
  });
};

export const extractFirstFrame = (videoFile: File): Promise<string> => {
  return new Promise((resolve) => resolve(""));
};

export const downloadVideoBlob = async (videoUrl: string, filename: string): Promise<void> => {
    const a = document.createElement('a');
    a.href = videoUrl;
    a.download = filename; 
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
        if (document.body.contains(a)) {
            document.body.removeChild(a);
        }
    }, 100);
};

export const getVideoDimensions = (file: File): Promise<{width: number, height: number, aspectRatio: AspectRatio}> => {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      window.URL.revokeObjectURL(video.src);
      const ratio: AspectRatio = video.videoWidth >= video.videoHeight ? '16:9' : '9:16';
      resolve({
        width: video.videoWidth,
        height: video.videoHeight,
        aspectRatio: ratio
      });
    };
    video.onerror = () => reject(new Error("Invalid video file"));
    video.src = window.URL.createObjectURL(file);
  });
};
