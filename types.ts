export interface UploadedImage {
  file: File;
  previewUrl: string;
}

export enum GenerationStatus {
  IDLE = 'IDLE',
  LOADING = 'LOADING',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR',
}

export interface GenerationResult {
  imageUrl?: string;
  error?: string;
}

export interface HistoryItem {
  id: string;
  imageUrl: string;
  type: 'FUSION' | 'REFINEMENT';
  prompt?: string;
  timestamp: number;
}