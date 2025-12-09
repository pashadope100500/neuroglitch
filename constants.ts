
import { VideoEffect } from './types';

export const EFFECTS: VideoEffect[] = [
  {
    id: 'cv-track',
    name: 'Blob Track TOP',
    description: 'Computer Vision analysis. Chaos controls Shape (Box/Cross). Feedback controls Network Line connections.',
    promptTemplate: '',
    thumbnailParams: { color: 'bg-green-500', shape: 'border-2 border-green-500 bg-transparent rounded-sm' },
    simulationClassName: 'cv-sim',
    defaultParams: {
      scale: 60,   // Sensitivity
      chaos: 0,    // Box mode
      feedback: 80, // Strong connections
      color: '#00ff00',
      toggle: true // Enable lines by default
    }
  },
  {
    id: 'organic-fiber',
    name: 'Mycelium Dust',
    description: 'Generative organic fibers. Particles trace video brightness to create a dusty, root-like texture.',
    promptTemplate: '',
    thumbnailParams: { color: 'bg-white', shape: 'rounded-full blur-sm opacity-50 shadow-[0_0_15px_white]' },
    simulationClassName: 'fiber-sim',
    defaultParams: {
      scale: 50,    // Particle Count
      feedback: 90, // Trail Length (Fade amount)
      chaos: 20,    // Random jitter
      color: '#ffffff'
    }
  },
  {
    id: 'dust-trail',
    name: 'Dust Trail',
    description: 'Particle system driven by motion. Dust particles appear and drift where movement is detected.',
    promptTemplate: '',
    thumbnailParams: { color: 'bg-yellow-100', shape: 'rounded-full w-1 h-1 shadow-[0_0_10px_yellow]' },
    simulationClassName: 'dust-sim',
    defaultParams: {
      scale: 70,    // Density
      feedback: 85, // Trail Length
      chaos: 40,    // Drift/Jitter
      color: '#fffec8' // Pale yellow/dust color
    }
  },
  {
    id: 'analog-signal',
    name: 'Analog Signal (VHS)',
    description: 'Magnetic tape emulation. Adds tracking errors, color bleeding, scanline jitter, and static noise.',
    promptTemplate: '',
    thumbnailParams: { color: 'bg-pink-500', shape: 'w-full h-1 bg-gradient-to-r from-transparent via-pink-500 to-transparent skew-x-12' },
    simulationClassName: 'vhs-sim',
    defaultParams: {
      scale: 15,    // Subtle tracking jitter
      feedback: 50, // Visible color bleed
      chaos: 20,    // Light noise
      color: '#ffffff' // Neutral tint
    }
  },
  {
    id: 'datamosh-decay',
    name: 'Datamosh Decay',
    description: 'Simulates compression artifacts (I-Frame destruction). Pixels only update when motion exceeds the threshold.',
    promptTemplate: '',
    thumbnailParams: { color: 'bg-gray-400', shape: 'w-full h-full opacity-50 bg-[repeating-linear-gradient(45deg,transparent,transparent_5px,#000_5px,#000_10px)]' },
    simulationClassName: 'mosh-sim',
    defaultParams: {
      scale: 50,
      feedback: 30, // Good sensitivity
      chaos: 60,    // Heavy artifacts
      color: '#808080'
    }
  },
  {
    id: 'feedback-loop',
    name: 'Liquid Feedback',
    description: 'Recursive trails and fluid-like echoes that melt the image over time.',
    promptTemplate: '',
    thumbnailParams: { color: 'bg-indigo-500', shape: 'rounded-full blur-sm' },
    simulationClassName: 'feedback-sim',
    defaultParams: {
      scale: 50,
      feedback: 95, // Strong trails
      chaos: 52,    // Slight rotation drift
      color: '#00f3ff'
    }
  },
  {
    id: 'point-cloud',
    name: 'Lidar Point Cloud',
    description: 'Volumetric depth visualization. Use Point Size to adjust density.',
    promptTemplate: '',
    thumbnailParams: { color: 'bg-white', shape: 'rounded-full w-1 h-1 shadow-[0_0_10px_white]' },
    simulationClassName: 'point-sim',
    defaultParams: {
      scale: 80,    // High density
      feedback: 20, // Fine points
      chaos: 15,    // Slow rotation
      color: '#ffffff'
    }
  },
  {
    id: 'scanline-terrain',
    name: 'Scanline Terrain',
    description: 'Rutt-Etra style displacement. Converts video scanlines into 3D terrain waves based on brightness.',
    promptTemplate: '',
    thumbnailParams: { color: 'bg-cyan-400', shape: 'w-full h-1 bg-cyan-400 shadow-[0_0_10px_currentColor]' },
    simulationClassName: 'scan-sim',
    defaultParams: {
      scale: 60,    // Medium density
      feedback: 20, // Thin lines
      chaos: 50,    // Medium amplitude
      color: '#00ff00'
    }
  },
  {
    id: 'ascii-dat',
    name: 'ASCII / DAT',
    description: 'Converts image data into a grid of text characters and raw data values.',
    promptTemplate: '',
    thumbnailParams: { color: 'bg-green-500', shape: 'w-full h-full text-[8px] flex items-center justify-center content-center' },
    simulationClassName: 'ascii-sim',
    defaultParams: {
      scale: 90,    // Small text
      feedback: 0,
      chaos: 5,     // Rare glitch char
      color: '#00ff00'
    }
  },
  {
    id: 'neon-edge',
    name: 'Neon Edge',
    description: 'Glowing edge detection. Highlights outlines in the selected color.',
    promptTemplate: '',
    thumbnailParams: { color: 'border-white', shape: 'border-2 bg-transparent w-8 h-8 rotate-45' },
    simulationClassName: 'edge-sim',
    defaultParams: {
      scale: 80,    // High detail threshold
      feedback: 0,
      chaos: 0,
      color: '#ff00ff'
    }
  },
  {
    id: 'reaction-diffusion',
    name: 'Reaction Diffusion',
    description: 'Organic growth patterns. Simulates chemical interaction on the video texture.',
    promptTemplate: '',
    thumbnailParams: { color: 'bg-gray-200', shape: 'rounded-xl border-4 border-black' },
    simulationClassName: 'rd-sim',
    defaultParams: {
      scale: 45,    // Reaction sweet spot
      feedback: 10, // Slight feed offset
      chaos: 0,
      color: '#ffffff'
    }
  }
];

export const MAX_FILE_SIZE_MB = 100;
