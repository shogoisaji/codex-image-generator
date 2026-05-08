import { BrowserWindow, dialog, ipcMain } from 'electron';
import fs from 'node:fs';
import type { SaveImageParams } from '../../shared/types';

export function registerFileDialogIpc(getMainWindow: () => BrowserWindow | null): void {
  ipcMain.handle('select-image', async (): Promise<string | null> => {
    const mainWindow = getMainWindow();
    if (!mainWindow) return null;

    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Select reference image',
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'] }],
    });

    return result.canceled || result.filePaths.length === 0 ? null : result.filePaths[0];
  });

  ipcMain.handle('save-image', async (_event, { base64Data, filename }: SaveImageParams): Promise<string | null> => {
    const mainWindow = getMainWindow();
    if (!mainWindow) return null;

    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Save image',
      defaultPath: filename || 'generated-image.png',
      filters: [
        { name: 'PNG', extensions: ['png'] },
        { name: 'JPEG', extensions: ['jpg'] },
      ],
    });

    if (result.canceled || !result.filePath) return null;

    fs.writeFileSync(result.filePath, Buffer.from(base64Data, 'base64'));
    return result.filePath;
  });
}
