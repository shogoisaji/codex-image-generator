import { app, type BrowserWindow } from 'electron';
import path from 'node:path';
import { CodexAppServerClient } from './backend/codex/codex-app-server-client';
import { registerCodexIpc } from './ipc/register-codex-ipc';
import { registerFileDialogIpc } from './ipc/register-file-dialog-ipc';
import { createDebugLogger } from './platform/debug-log';
import { fixPackagedAppPath } from './platform/path-environment';
import { loadLoginShellEnvironment } from './platform/shell-environment';
import { createMainWindow } from './window/create-main-window';

const isDev = !app.isPackaged;
const clientVersion = '1.0.0';
const logFile = isDev ? null : path.join(app.getPath('home'), '.codex-image-gen-debug.log');
const debugLog = createDebugLogger(logFile);
const shellEnvironment = loadLoginShellEnvironment(debugLog);

let mainWindow: BrowserWindow | null = null;

const codexClient = new CodexAppServerClient({
  appHomePath: app.getPath('home'),
  clientVersion,
  isDev,
  log: debugLog,
  onReady: (threadId) => {
    mainWindow?.webContents.send('codex-ready', { threadId });
  },
  onError: (message) => {
    mainWindow?.webContents.send('codex-error', { message });
  },
  onInitializationStatus: (payload) => {
    mainWindow?.webContents.send('codex-initialization', payload);
  },
  shellResolvedCodexPath: shellEnvironment.codexExecutablePath,
});

registerCodexIpc(codexClient);
registerFileDialogIpc(() => mainWindow);

app.on('ready', () => {
  fixPackagedAppPath(isDev, shellEnvironment, debugLog);
  mainWindow = createMainWindow(isDev);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
  codexClient.start();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (!mainWindow) {
    mainWindow = createMainWindow(isDev);
    mainWindow.on('closed', () => {
      mainWindow = null;
    });
  }
});

app.on('before-quit', () => {
  codexClient.stop();
});
