import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import readline from 'node:readline';
import type { CodexInitializationPayload, GenerateImageParams, GeneratedImage } from '../../../shared/types';
import type { CodexInputItem, CodexStreamMessage } from './codex-message-types';
import { normalizeCodexError } from './codex-errors';
import { getCodexExecutablePath } from './codex-path';
import { buildGenerationPrompt } from './prompt-builder';

type ActiveGeneration = {
  resolve: (image: GeneratedImage) => void;
  reject: (reason: Error) => void;
  imageData: GeneratedImage | null;
};

export type CodexAppServerClientOptions = {
  appHomePath: string;
  clientVersion: string;
  isDev: boolean;
  log: (...args: unknown[]) => void;
  onReady: (threadId: string) => void;
  onError: (message: string) => void;
  onInitializationStatus: (payload: CodexInitializationPayload) => void;
  shellResolvedCodexPath: string | null;
};

export class CodexAppServerClient {
  private process: ChildProcessWithoutNullStreams | null = null;
  private outputReader: readline.Interface | null = null;
  private currentRequestId = 0;
  private mainThreadId: string | null = null;
  private lastErrorMessage: string | null = null;
  private stderrBuffer = '';
  private activeGeneration: ActiveGeneration | null = null;

  constructor(private readonly options: CodexAppServerClientOptions) {}

  getStatus(): { ready: boolean; errorMessage: string | null } {
    return { ready: !!this.mainThreadId, errorMessage: this.lastErrorMessage };
  }

  start(): void {
    this.emitInitializationStatus('starting', 'Codex App Serverを起動しています');
    this.options.log('Starting Codex App Server...');
    this.options.log('PATH:', process.env.PATH);
    this.options.log('Shell resolved codex:', this.options.shellResolvedCodexPath ?? '(not found)');

    this.lastErrorMessage = null;
    this.stderrBuffer = '';

    const codexPath = getCodexExecutablePath(this.options.isDev, this.options.shellResolvedCodexPath);
    this.options.log('Using codex at:', codexPath);
    this.emitInitializationStatus('spawned', `Codex App Serverを起動しました: ${codexPath}`);

    this.process = spawn(codexPath, ['app-server'], {
      stdio: ['pipe', 'pipe', 'pipe'],
      cwd: this.options.appHomePath,
      env: { ...process.env },
    });

    this.outputReader = readline.createInterface({ input: this.process.stdout });
    this.outputReader.on('line', (line) => {
      this.options.log('Codex line:', line.substring(0, 200));
      try {
        this.handleMessage(JSON.parse(line) as CodexStreamMessage);
      } catch (error) {
        console.error('Codex parse error:', error instanceof Error ? error.message : error);
      }
    });

    this.process.stderr.on('data', (data: Buffer) => {
      const stderr = data.toString().trim();
      this.stderrBuffer = [this.stderrBuffer, stderr].filter(Boolean).join('\n').slice(-4000);
      this.options.log('Codex stderr:', stderr);
    });

    this.process.on('exit', (code, signal) => {
      this.options.log('Codex exited:', code, signal ?? '');
      this.process = null;
      this.outputReader?.close();
      this.outputReader = null;

      if (!this.mainThreadId) {
        const stderrDetails = this.stderrBuffer ? `\n\nstderr:\n${this.stderrBuffer}` : '';
        this.emitError(`Codex App Server failed to start (exit code ${code}${signal ? `, signal ${signal}` : ''}). Make sure 'codex' is installed.${stderrDetails}`);
      }
    });

    this.process.on('error', (error) => {
      this.options.log('Codex spawn error:', error.message);
      this.emitError(`Cannot find 'codex' command. Please install OpenAI Codex CLI.\nError: ${error.message}`);
    });

    this.initializeSession();
  }

  stop(): void {
    this.process?.kill();
    this.process = null;
    this.outputReader?.close();
    this.outputReader = null;
  }

  cancelGeneration(): void {
    this.rejectActiveGeneration(new Error('CANCELLED'));
  }

  generateImage(params: GenerateImageParams): Promise<GeneratedImage> {
    if (!this.process) throw new Error('Codex not running');
    if (!this.mainThreadId) throw new Error('Codex thread not ready');
    if (this.activeGeneration) throw new Error('Another generation is already running');

    const threadId = this.mainThreadId;
    const input: CodexInputItem[] = [{ type: 'text', text: buildGenerationPrompt(params) }];

    if (params.referenceImagePath) {
      input.push({ type: 'localImage', path: params.referenceImagePath });
    }

    return new Promise((resolve, reject) => {
      this.activeGeneration = { resolve, reject, imageData: null };
      this.send({
        method: 'turn/start',
        id: this.currentRequestId++,
        params: { threadId, input },
      });
    });
  }

  private initializeSession(): void {
    this.emitInitializationStatus('initializing', 'Codex App Serverへinitializeを送信しています');
    this.send({
      method: 'initialize',
      id: this.currentRequestId++,
      params: {
        clientInfo: {
          name: 'electron_image_gen_app',
          title: 'Electron Image Gen App',
          version: this.options.clientVersion,
        },
      },
    });
    this.options.log('Codex initialize request sent');
    this.send({ method: 'initialized', params: {} });
    this.options.log('Codex initialized notification sent');
    this.emitInitializationStatus('thread-starting', 'Codex threadを開始しています');
    this.send({
      method: 'thread/start',
      id: this.currentRequestId++,
      params: {
        model: 'gpt-5.5',
        approvalPolicy: 'never',
        sandboxPolicy: {
          type: 'workspaceWrite',
          writableRoots: [this.options.appHomePath],
          networkAccess: true,
        },
      },
    });
    this.options.log('Codex thread/start request sent');
  }

  private send(message: unknown): void {
    this.process?.stdin.write(`${JSON.stringify(message)}\n`);
  }

  private handleMessage(message: CodexStreamMessage): void {
    if (message.id !== undefined && message.result?.thread?.id && !this.mainThreadId) {
      this.emitReady(message.result.thread.id);
      return;
    }

    if (message.error) {
      this.emitError(normalizeCodexError(message.error.message));
      return;
    }

    if (message.method === 'item/completed' && message.params?.item && this.activeGeneration) {
      const item = message.params.item;
      if (item.type === 'imageGeneration' && item.result) {
        this.activeGeneration.imageData = {
          imageUrl: `data:image/png;base64,${item.result}`,
          revisedPrompt: item.revisedPrompt ?? null,
        };
      }
    }

    if (message.method === 'turn/completed' && this.activeGeneration) {
      const turn = message.params?.turn;
      if (this.activeGeneration.imageData) {
        this.activeGeneration.resolve(this.activeGeneration.imageData);
      } else if (turn?.status === 'failed') {
        this.activeGeneration.reject(new Error(turn.error?.message ?? 'Generation failed'));
      } else {
        this.activeGeneration.reject(new Error('Generation completed without an image result'));
      }
      this.activeGeneration = null;
      return;
    }

    if (message.method === 'error' && message.params?.error) {
      const errorMessage = normalizeCodexError(message.params.error.message);
      this.rejectActiveGeneration(new Error(errorMessage));
      this.emitError(errorMessage);
    }
  }

  private emitReady(threadId: string): void {
    this.mainThreadId = threadId;
    this.emitInitializationStatus('ready', 'Codex App Serverの初期化が完了しました');
    this.options.onReady(threadId);
  }

  private rejectActiveGeneration(error: Error): void {
    this.activeGeneration?.reject(error);
    this.activeGeneration = null;
  }

  private emitError(message: string): void {
    this.lastErrorMessage = message;
    this.emitInitializationStatus('failed', message);
    this.options.onError(message);
  }

  private emitInitializationStatus(phase: CodexInitializationPayload['phase'], message: string): void {
    this.options.log(`Codex initialization status: ${phase} - ${message}`);
    this.options.onInitializationStatus({ phase, message });
  }
}
