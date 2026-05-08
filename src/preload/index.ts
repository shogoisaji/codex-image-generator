import { contextBridge, ipcRenderer } from 'electron';
import type {
  CodexErrorPayload,
  CodexInitializationPayload,
  CodexReadyPayload,
  GenerateImageParams,
  SaveImageParams,
} from '../shared/types';

function subscribe<T>(channel: string, callback: (payload: T) => void): () => void {
  const listener = (_event: Electron.IpcRendererEvent, payload: T) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('electronAPI', {
  getCodexStatus: () => ipcRenderer.invoke('codex-status'),
  generateImage: (params: GenerateImageParams) => ipcRenderer.invoke('generate-image', params),
  cancelGeneration: () => ipcRenderer.invoke('cancel-generation'),
  selectImage: () => ipcRenderer.invoke('select-image'),
  saveImage: (params: SaveImageParams) => ipcRenderer.invoke('save-image', params),
  onCodexReady: (callback: (payload: CodexReadyPayload) => void) => subscribe('codex-ready', callback),
  onCodexError: (callback: (payload: CodexErrorPayload) => void) => subscribe('codex-error', callback),
  onCodexInitialization: (callback: (payload: CodexInitializationPayload) => void) => subscribe('codex-initialization', callback),
});
