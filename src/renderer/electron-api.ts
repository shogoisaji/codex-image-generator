import type {
  CodexErrorPayload,
  CodexInitializationPayload,
  CodexReadyPayload,
  CodexStatus,
  GenerateImageParams,
  GeneratedImage,
  SaveImageParams,
} from '../shared/types';

export type ElectronAPI = {
  getCodexStatus: () => Promise<CodexStatus>;
  generateImage: (params: GenerateImageParams) => Promise<GeneratedImage | null>;
  cancelGeneration: () => Promise<void>;
  selectImage: () => Promise<string | null>;
  saveImage: (params: SaveImageParams) => Promise<string | null>;
  onCodexReady: (callback: (payload: CodexReadyPayload) => void) => () => void;
  onCodexError: (callback: (payload: CodexErrorPayload) => void) => () => void;
  onCodexInitialization: (callback: (payload: CodexInitializationPayload) => void) => () => void;
};

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
