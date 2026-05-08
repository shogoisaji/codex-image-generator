import { ipcMain } from 'electron';
import type { GenerateImageParams } from '../../shared/types';
import type { CodexAppServerClient } from '../backend/codex/codex-app-server-client';

export function registerCodexIpc(codexClient: CodexAppServerClient): void {
  ipcMain.handle('codex-status', async () => codexClient.getStatus());

  ipcMain.handle('cancel-generation', async () => {
    codexClient.cancelGeneration();
  });

  ipcMain.handle('generate-image', async (_event, params: GenerateImageParams) => codexClient.generateImage(params));
}
