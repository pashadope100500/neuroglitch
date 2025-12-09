
export enum AppState {
  IDLE = 'IDLE',
  UPLOADING = 'UPLOADING',
  CONFIGURING = 'CONFIGURING',
  GENERATING = 'GENERATING',
  COMPLETE = 'COMPLETE',
  ERROR = 'ERROR',
}

export interface GenerationParams {
  chaos: number; // 0-100
  feedback: number; // 0-100
  scale: number; // 0-100
  color: string; // Hex code
  toggle: boolean; // Generic on/off switch
}

export interface VideoEffect {
  id: string;
  name: string;
  description: string;
  promptTemplate: string;
  thumbnailParams: {
    color: string;
    shape: string;
  };
  simulationClassName: string; // CSS class for live preview simulation
  defaultParams?: Partial<GenerationParams>;
}

export interface GeneratedVideoResult {
  uri: string;
  mimeType: string;
}

export type AspectRatio = '16:9' | '9:16';
