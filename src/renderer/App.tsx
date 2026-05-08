import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import './electron-api';
import './styles/App.css';
import { loadHistory, prependHistoryEntry, saveHistory } from './storage/history';
import type { AspectRatio, CodexInitializationPayload, GeneratedImage, HistoryEntry, ImageCount } from '../shared/types';

const ASPECT_RATIOS: Array<{ value: AspectRatio; label: string }> = [
  { value: '1:1', label: '1:1' },
  { value: '16:9', label: '16:9' },
  { value: '9:16', label: '9:16' },
  { value: '4:3', label: '4:3' },
  { value: '3:4', label: '3:4' },
  { value: 'free', label: 'Free' },
];

const IMAGE_COUNTS: ImageCount[] = [1, 2, 3, 4];
const DATA_URL_PREFIX = 'data:image/png;base64,';

type ImageViewerProps = {
  image: GeneratedImage;
  onClose: () => void;
  onSave: () => void;
};

type InitializationDialog = {
  title: string;
  message: string;
  tone: 'success' | 'error';
};

function ImageViewer({ image, onClose, onSave }: ImageViewerProps) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const viewerContentRef = useRef<HTMLDivElement | null>(null);
  const lastPositionRef = useRef<{ x: number; y: number } | null>(null);

  const handleWheel = useCallback((event: WheelEvent) => {
    event.preventDefault();
    setScale((currentScale) => Math.min(Math.max(currentScale * (event.deltaY > 0 ? 0.9 : 1.1), 0.25), 8));
  }, []);

  useEffect(() => {
    const viewerContent = viewerContentRef.current;
    viewerContent?.addEventListener('wheel', handleWheel, { passive: false });
    return () => viewerContent?.removeEventListener('wheel', handleWheel);
  }, [handleWheel]);

  const resetView = () => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (scale <= 1) return;
    setDragging(true);
    lastPositionRef.current = { x: event.clientX, y: event.clientY };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging || !lastPositionRef.current) return;

    const previousPosition = lastPositionRef.current;
    setOffset((currentOffset) => ({
      x: currentOffset.x + event.clientX - previousPosition.x,
      y: currentOffset.y + event.clientY - previousPosition.y,
    }));
    lastPositionRef.current = { x: event.clientX, y: event.clientY };
  };

  const stopDragging = () => {
    setDragging(false);
    lastPositionRef.current = null;
  };

  return (
    <div className="viewer-overlay" onClick={onClose}>
      <div className="viewer-toolbar" onClick={(event) => event.stopPropagation()}>
        <button type="button" onClick={() => setScale((currentScale) => Math.max(currentScale / 1.3, 0.25))}>-</button>
        <span className="viewer-zoom-label">{Math.round(scale * 100)}%</span>
        <button type="button" onClick={() => setScale((currentScale) => Math.min(currentScale * 1.3, 8))}>+</button>
        <button type="button" onClick={resetView}>Reset</button>
        <button type="button" onClick={onSave} className="viewer-save">Save</button>
        <button type="button" onClick={onClose} className="viewer-close">x</button>
      </div>
      <div
        ref={viewerContentRef}
        className="viewer-content"
        onClick={(event) => event.stopPropagation()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={stopDragging}
        onPointerLeave={stopDragging}
        style={{ cursor: scale > 1 ? (dragging ? 'grabbing' : 'grab') : 'default' }}
      >
        <img
          src={image.imageUrl}
          alt="Preview"
          draggable={false}
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
            transition: dragging ? 'none' : 'transform 0.2s ease',
          }}
        />
      </div>
      {image.revisedPrompt && (
        <div className="viewer-prompt" onClick={(event) => event.stopPropagation()}>
          {image.revisedPrompt}
        </div>
      )}
    </div>
  );
}

function getFileName(filePath: string): string {
  return filePath.split(/[\\/]/).pop() ?? filePath;
}

function buildHistoryEntry(prompt: string, aspectRatio: AspectRatio, images: GeneratedImage[]): HistoryEntry {
  return {
    id: Date.now(),
    prompt,
    aspectRatio,
    images,
    createdAt: new Date().toISOString(),
  };
}

function App() {
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('1:1');
  const [imageCount, setImageCount] = useState<ImageCount>(1);
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImages, setGeneratedImages] = useState<Array<GeneratedImage | null>>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [initializationMessage, setInitializationMessage] = useState('Codex App Serverを初期化しています');
  const [initializationDialog, setInitializationDialog] = useState<InitializationDialog | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory);
  const [viewerImage, setViewerImage] = useState<GeneratedImage | null>(null);
  const cancelledRef = useRef(false);

  useEffect(() => {
    void window.electronAPI.getCodexStatus().then((status) => {
      setIsReady(status.ready);
      setErrorMessage(status.errorMessage);
    });

    return window.electronAPI.onCodexReady(() => setIsReady(true));
  }, []);

  useEffect(() => {
    return window.electronAPI.onCodexError(({ message }) => {
      setErrorMessage(message);
      setInitializationDialog({
        title: '初期化に失敗しました',
        message,
        tone: 'error',
      });
    });
  }, []);

  useEffect(() => {
    const handleInitialization = (payload: CodexInitializationPayload) => {
      setInitializationMessage(payload.message);
      if (payload.phase === 'ready') {
        setInitializationDialog({
          title: '初期化が完了しました',
          message: payload.message,
          tone: 'success',
        });
      }
      if (payload.phase === 'failed') {
        setInitializationDialog({
          title: '初期化に失敗しました',
          message: payload.message,
          tone: 'error',
        });
      }
    };

    return window.electronAPI.onCodexInitialization(handleInitialization);
  }, []);

  const handleSelectImage = async () => {
    const selectedPath = await window.electronAPI.selectImage();
    if (selectedPath) setReferenceImage(selectedPath);
  };

  const handleSaveImage = useCallback(async (imageUrl: string, index: number) => {
    const base64Data = imageUrl.startsWith(DATA_URL_PREFIX) ? imageUrl.slice(DATA_URL_PREFIX.length) : imageUrl;
    await window.electronAPI.saveImage({ base64Data, filename: `generated-${index + 1}.png` });
  }, []);

  const handleCancel = async () => {
    cancelledRef.current = true;
    await window.electronAPI.cancelGeneration();
    setIsGenerating(false);
    setProgress(null);
  };

  const handleGenerateImage = async () => {
    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt) {
      setErrorMessage('Please enter a prompt');
      return;
    }
    if (!isReady) {
      setErrorMessage('Codex is not ready yet');
      return;
    }

    setIsGenerating(true);
    setErrorMessage(null);
    setProgress(null);
    cancelledRef.current = false;

    const slots = Array.from<GeneratedImage | null>({ length: imageCount }).fill(null);
    const images: GeneratedImage[] = [];
    setGeneratedImages(slots);

    try {
      for (let index = 0; index < imageCount; index += 1) {
        if (cancelledRef.current) break;

        setProgress(`${index + 1}/${imageCount}`);
        const result = await window.electronAPI.generateImage({
          prompt: trimmedPrompt,
          aspectRatio,
          referenceImagePath: referenceImage,
          variation: index + 1,
        });

        if (cancelledRef.current) break;
        if (result) images.push(result);
        setGeneratedImages([...images, ...slots.slice(images.length)]);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Generation failed';
      if (message !== 'CANCELLED') setErrorMessage(message);
    } finally {
      setIsGenerating(false);
      setProgress(null);
    }

    if (images.length === 0 || cancelledRef.current) {
      setGeneratedImages(images);
      return;
    }

    const historyEntry = buildHistoryEntry(trimmedPrompt, aspectRatio, images);
    setHistory((currentHistory) => {
      const updatedHistory = prependHistoryEntry(currentHistory, historyEntry);
      saveHistory(updatedHistory);
      return updatedHistory;
    });
    setGeneratedImages(images);
  };

  const handleDeleteHistory = (id: number) => {
    setHistory((currentHistory) => {
      const updatedHistory = currentHistory.filter((entry) => entry.id !== id);
      saveHistory(updatedHistory);
      return updatedHistory;
    });
  };

  const handleClearHistory = () => {
    setHistory([]);
    saveHistory([]);
  };

  const handleRestorePrompt = (entry: HistoryEntry) => {
    setPrompt(entry.prompt);
    setAspectRatio(entry.aspectRatio);
    setShowHistory(false);
  };

  const nonEmptyGeneratedImages = generatedImages.filter((image): image is GeneratedImage => image !== null);
  const isGenerateDisabled = isGenerating || !isReady || !prompt.trim();

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>Codex Image Generator</h1>
        <button type="button" className="history-toggle" onClick={() => setShowHistory((visible) => !visible)}>
          {showHistory ? 'Back to Generate' : `History (${history.length})`}
        </button>
      </header>

      {showHistory ? (
        <div className="history-panel">
          {history.length === 0 ? (
            <div className="placeholder"><p>No generation history yet</p></div>
          ) : (
            <>
              <div className="history-header">
                <span>{history.length} generations</span>
                <button type="button" className="clear-all-btn" onClick={handleClearHistory}>Clear All</button>
              </div>
              <div className="history-list">
                {history.map((entry) => (
                  <div key={entry.id} className="history-entry">
                    <div className="history-meta">
                      <span className="history-prompt">{entry.prompt}</span>
                      <span className="history-info">
                        {entry.aspectRatio} &middot; {entry.images.length}img &middot; {new Date(entry.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="history-thumbs">
                      {entry.images.map((image, index) => (
                        <img
                          key={`${entry.id}-${index}`}
                          src={image.imageUrl}
                          alt=""
                          className="history-thumb"
                          onClick={() => setViewerImage(image)}
                        />
                      ))}
                    </div>
                    <div className="history-actions">
                      <button type="button" onClick={() => handleRestorePrompt(entry)}>Reuse</button>
                      <button
                        type="button"
                        onClick={() => {
                          setGeneratedImages(entry.images);
                          setShowHistory(false);
                        }}
                      >
                        View
                      </button>
                      <button type="button" className="danger" onClick={() => handleDeleteHistory(entry.id)}>Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        <main className="app-main">
          <div className="input-section">
            <div className="prompt-wrapper">
              <textarea
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                placeholder="Describe the image you want to generate..."
                disabled={isGenerating}
                rows={5}
                autoFocus
              />
              <span className="char-count">{prompt.length}</span>
            </div>

            <div className="options-row">
              <div className="option-group">
                <label>Aspect Ratio</label>
                <div className="ratio-buttons">
                  {ASPECT_RATIOS.map((ratio) => (
                    <button
                      key={ratio.value}
                      type="button"
                      className={`ratio-btn ${aspectRatio === ratio.value ? 'active' : ''}`}
                      onClick={() => setAspectRatio(ratio.value)}
                      disabled={isGenerating}
                    >
                      {ratio.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="option-group">
                <label>Count</label>
                <div className="count-buttons">
                  {IMAGE_COUNTS.map((count) => (
                    <button
                      key={count}
                      type="button"
                      className={`count-btn ${imageCount === count ? 'active' : ''}`}
                      onClick={() => setImageCount(count)}
                      disabled={isGenerating}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>
              <div className="option-group">
                <label>Reference</label>
                <div className="ref-image-row">
                  <button type="button" className="ref-btn" onClick={handleSelectImage} disabled={isGenerating}>
                    {referenceImage ? 'Change' : 'Attach'}
                  </button>
                  {referenceImage && (
                    <button type="button" className="ref-btn clear" onClick={() => setReferenceImage(null)} disabled={isGenerating}>
                      &times;
                    </button>
                  )}
                </div>
                {referenceImage && <p className="ref-path" title={referenceImage}>{getFileName(referenceImage)}</p>}
              </div>
            </div>

            <div className="generate-row">
              <button
                type="button"
                onClick={handleGenerateImage}
                disabled={isGenerateDisabled}
                className={`generate-button ${isGenerating ? 'loading' : ''}`}
              >
                {isGenerating ? (
                  <><span className="spinner" />Generating {progress ?? '...'}</>
                ) : (
                  `Generate${imageCount > 1 ? ` ${imageCount} Images` : ''}`
                )}
              </button>
              {isGenerating && (
                <button type="button" onClick={handleCancel} className="cancel-button">Cancel</button>
              )}
            </div>

            {!isReady && <div className="status-message info">{initializationMessage}</div>}
            {errorMessage && <div className="status-message error">{errorMessage}</div>}
          </div>

          <div className="image-section">
            {generatedImages.length > 0 ? (
              <div className={`gallery ${nonEmptyGeneratedImages.length === 1 ? 'gallery-single' : ''}`}>
                {generatedImages.map((image, index) => (
                  <div key={index} className="gallery-item" onClick={() => image && setViewerImage(image)}>
                    {image ? (
                      <>
                        <div className="gallery-thumb-wrap">
                          <img src={image.imageUrl} alt={`Generated ${index + 1}`} />
                          <div className="gallery-thumb-overlay"><span>Tap to preview</span></div>
                        </div>
                        <div className="gallery-item-footer">
                          {image.revisedPrompt && (
                            <p className="revised-prompt" title={image.revisedPrompt}>
                              {image.revisedPrompt.length > 60 ? `${image.revisedPrompt.slice(0, 60)}...` : image.revisedPrompt}
                            </p>
                          )}
                          <button
                            type="button"
                            className="save-btn"
                            onClick={(event) => {
                              event.stopPropagation();
                              void handleSaveImage(image.imageUrl, index);
                            }}
                          >
                            Save
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="gallery-placeholder-slot">
                        <span className="spinner" />
                        <span>Generating {index + 1}...</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="placeholder">
                <svg className="placeholder-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
                <p>Your generated images will appear here</p>
              </div>
            )}
          </div>
        </main>
      )}

      {viewerImage && (
        <ImageViewer
          image={viewerImage}
          onClose={() => setViewerImage(null)}
          onSave={() => void handleSaveImage(viewerImage.imageUrl, 0)}
        />
      )}

      {initializationDialog && (
        <div className="init-dialog-overlay" role="dialog" aria-modal="true" aria-labelledby="init-dialog-title">
          <div className={`init-dialog init-dialog-${initializationDialog.tone}`}>
            <h2 id="init-dialog-title">{initializationDialog.title}</h2>
            <p>{initializationDialog.message}</p>
            <button type="button" onClick={() => setInitializationDialog(null)}>OK</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
