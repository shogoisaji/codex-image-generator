import { BrowserWindow } from 'electron';
import path from 'node:path';

export function createMainWindow(isDev: boolean): BrowserWindow {
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, '../../preload/index.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  const rendererUrl = isDev
    ? 'http://localhost:5173'
    : `file://${path.join(__dirname, '../../../renderer/index.html')}`;

  void mainWindow.loadURL(rendererUrl);
  if (isDev) mainWindow.webContents.openDevTools();

  return mainWindow;
}
