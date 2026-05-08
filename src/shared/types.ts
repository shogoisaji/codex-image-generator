export type AspectRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4' | 'free';

export type ImageCount = 1 | 2 | 3 | 4;

export type GeneratedImage = {
  imageUrl: string;
  revisedPrompt: string | null;
};

export type HistoryEntry = {
  id: number;
  prompt: string;
  aspectRatio: AspectRatio;
  images: GeneratedImage[];
  createdAt: string;
};

export type CodexStatus = {
  ready: boolean;
  errorMessage: string | null;
};

export type GenerateImageParams = {
  prompt: string;
  aspectRatio: AspectRatio;
  referenceImagePath: string | null;
  variation: number;
};

export type SaveImageParams = {
  base64Data: string;
  filename: string;
};

export type CodexReadyPayload = {
  threadId: string;
};

export type CodexErrorPayload = {
  message: string;
};

export type CodexInitializationPhase = 'starting' | 'spawned' | 'initializing' | 'thread-starting' | 'ready' | 'failed';

export type CodexInitializationPayload = {
  phase: CodexInitializationPhase;
  message: string;
};
