import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';

type Orientation = 'portrait' | 'landscape';
type ColorMode = 'color' | 'black-and-white';
type PaperSize = 'A4' | 'Letter' | 'Legal';

const acceptedExtensions = ['.pdf', '.doc', '.docx'];

function formatFileSize(bytes: number): string {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function App() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [copies, setCopies] = useState('1');
  const [orientation, setOrientation] = useState<Orientation>('portrait');
  const [colorMode, setColorMode] = useState<ColorMode>('color');
  const [paperSize, setPaperSize] = useState<PaperSize>('A4');
  const [pagesPerSheet, setPagesPerSheet] = useState('1');
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [publicUploads, setPublicUploads] = useState<boolean | null>(null);
  const [driveConfigured, setDriveConfigured] = useState<boolean | null>(null);
  const [visibilityError, setVisibilityError] = useState(false);

  useEffect(() => {
    let isMounted = true;
    fetch('/api/config')
      .then(async (response) => {
        const result: { publicUploads?: unknown; driveConfigured?: unknown; message?: string } = await response.json();
        if (
          !response.ok
          || typeof result.publicUploads !== 'boolean'
          || typeof result.driveConfigured !== 'boolean'
        ) {
          throw new Error(result.message || 'Could not confirm the document access setting.');
        }
        if (isMounted) {
          setPublicUploads(result.publicUploads);
          setDriveConfigured(result.driveConfigured);
        }
      })
      .catch(() => {
        if (isMounted) setVisibilityError(true);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  function chooseFile(selectedFile?: File) {
    setSuccess('');
    setError('');
    if (!selectedFile) return;

    const extension = selectedFile.name.slice(selectedFile.name.lastIndexOf('.')).toLowerCase();
    if (!acceptedExtensions.includes(extension)) {
      setFile(null);
      setError('Choose a PDF, DOC, or DOCX document.');
      return;
    }
    if (selectedFile.size > 25 * 1024 * 1024) {
      setFile(null);
      setError('This file is larger than the 25 MB limit.');
      return;
    }
    setFile(selectedFile);
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    chooseFile(event.target.files?.[0]);
    event.target.value = '';
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!file) {
      setError('Choose a document to continue.');
      return;
    }

    const copyCount = Number(copies);
    if (!Number.isInteger(copyCount) || copyCount < 1 || copyCount > 100) {
      setError('Enter a number of copies between 1 and 100.');
      return;
    }

    const formData = new FormData();
    formData.append('document', file);
    formData.append('copies', String(copyCount));
    formData.append('orientation', orientation);
    formData.append('colorMode', colorMode);
    formData.append('paperSize', paperSize);
    formData.append('pagesPerSheet', pagesPerSheet);
    formData.append('comment', comment.trim());

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const result: { message?: string } = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.message || 'Your upload could not be completed. Please try again.');
      }
      setSuccess(result.message || 'Your document was uploaded successfully.');
      setFile(null);
      setComment('');
      if (fileInput.current) fileInput.current.value = '';
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : 'Your upload could not be completed. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="page-shell">
      <header className="site-header">
        <a className="brand" href="/" aria-label="Papertrail home">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <path d="M9 5.5h9l5 5v16H9v-21Z" />
              <path d="M18 5.5v5h5M12.5 16h7M12.5 20h7" />
            </svg>
          </span>
          <span>papertrail<span className="brand-period">.</span></span>
        </a>
        <span className="header-note"><span className="status-dot" /> Simple, secure print requests</span>
      </header>

      <section className="intro">
        <div className="eyebrow"><span /> PRINT REQUEST</div>
        <h1>Ready when<br />you <em>are.</em></h1>
        <p className="intro-copy">Share your document and tell us how you’d like it printed. We’ll take it from here.</p>
        <div className={`trust-note${publicUploads ? ' public-notice' : ''}`} role="status">
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
            {publicUploads ? (
              <>
                <circle cx="10" cy="10" r="7" />
                <path d="M10 6.5v4M10 13.5v.1" />
              </>
            ) : (
              <>
                <path d="M10 2.5 16 5v4.6c0 3.8-2.6 6.3-6 7.9-3.4-1.6-6-4.1-6-7.9V5l6-2.5Z" />
                <path d="m7.5 9.8 1.7 1.7 3.4-3.6" />
              </>
            )}
          </svg>
          {publicUploads === true
            ? 'Your document and print note will be public to anyone with its link.'
            : publicUploads === false
              ? 'Your document will use the provider’s private Drive access.'
              : visibilityError
                ? 'Could not confirm document access. Refresh before submitting.'
                : 'Checking document access setting…'}
        </div>
        {driveConfigured === false && (
          <p className="setup-warning" role="alert">
            Google Drive is not connected yet. The provider must finish OAuth setup before uploads can be submitted.
          </p>
        )}
      </section>

      <section className="form-card" aria-labelledby="form-title">
        <div className="card-heading">
          <div>
            <p className="section-kicker">LET’S GET IT ON PAPER</p>
            <h2 id="form-title">Your print details</h2>
          </div>
          <span className="step-badge"><span>01</span> / 01</span>
        </div>

        <form onSubmit={onSubmit}>
          <fieldset className="form-section upload-section">
            <legend><span className="section-number">01</span> Add your document</legend>
            <label
              className={`drop-zone${file ? ' has-file' : ''}`}
              htmlFor="document"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                chooseFile(event.dataTransfer.files[0]);
              }}
            >
              <input
                ref={fileInput}
                id="document"
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={onFileChange}
              />
              <span className="upload-icon" aria-hidden="true">
                {file ? (
                  <svg viewBox="0 0 24 24" fill="none">
                    <path d="M6.5 3.5h7l4 4v13h-11v-17Z" />
                    <path d="M13.5 3.5v4h4M9 12h6M9 15.5h6" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none">
                    <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" />
                    <path d="M5 14.5v4h14v-4" />
                  </svg>
                )}
              </span>
              <span className="drop-copy">
                <strong>{file ? file.name : 'Drop your file here'}</strong>
                <span>{file ? `${formatFileSize(file.size)} · Ready to upload` : 'or click to browse your files'}</span>
              </span>
              <span className="browse-button">{file ? 'Change file' : 'Browse files'}</span>
            </label>
            <p className="field-hint">PDF, DOC, or DOCX <span>·</span> Up to 25 MB</p>
          </fieldset>

          <fieldset className="form-section settings-section">
            <legend><span className="section-number">02</span> Choose your settings</legend>
            <div className="settings-grid">
              <label className="field">
                <span className="field-label">Number of copies</span>
                <span className="input-with-suffix">
                  <input
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    value={copies}
                    onChange={(event) => setCopies(event.target.value)}
                    required
                  />
                  <span>copies</span>
                </span>
              </label>
              <label className="field">
                <span className="field-label">Page orientation</span>
                <select value={orientation} onChange={(event) => setOrientation(event.target.value as Orientation)}>
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </label>
              <label className="field">
                <span className="field-label">Print color</span>
                <select value={colorMode} onChange={(event) => setColorMode(event.target.value as ColorMode)}>
                  <option value="color">Color</option>
                  <option value="black-and-white">Black &amp; white</option>
                </select>
              </label>
              <label className="field">
                <span className="field-label">Paper size</span>
                <select value={paperSize} onChange={(event) => setPaperSize(event.target.value as PaperSize)}>
                  <option value="A4">A4</option>
                  <option value="Letter">US Letter</option>
                  <option value="Legal">US Legal</option>
                </select>
              </label>
              <label className="field">
                <span className="field-label">Pages per sheet</span>
                <select value={pagesPerSheet} onChange={(event) => setPagesPerSheet(event.target.value)}>
                  <option value="1">1 page</option>
                  <option value="2">2 pages</option>
                  <option value="4">4 pages</option>
                  <option value="6">6 pages</option>
                  <option value="9">9 pages</option>
                  <option value="16">16 pages</option>
                </select>
              </label>
            </div>
          </fieldset>

          <fieldset className="form-section comment-section">
            <legend><span className="section-number">03</span> Leave a note <span className="optional-label">OPTIONAL</span></legend>
            <label className="field comment-field">
              <span className="visually-hidden">Comment or special instructions</span>
              <textarea
                maxLength={1000}
                rows={3}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                placeholder="Anything we should know about your print job?"
              />
            </label>
            <div className="character-count">{comment.length} / 1000</div>
          </fieldset>

          {error && <p className="form-message error-message" role="alert">{error}</p>}
          {success && <p className="form-message success-message" role="status">{success}</p>}

          <div className="submit-row">
            <span className="submit-note">Visibility shown above.<br />No customer account needed.</span>
            <button className="submit-button" type="submit" disabled={isSubmitting || publicUploads === null || driveConfigured !== true}>
              {isSubmitting ? (
                <>Uploading<span className="button-spinner" aria-hidden="true" /></>
              ) : (
                <>Send print request <span aria-hidden="true">↗</span></>
              )}
            </button>
          </div>
        </form>
      </section>

      <footer className="site-footer">
        <span>Papertrail <span className="footer-separator">/</span> Print, made simple.</span>
        <span>Questions? Get in touch with your print provider.</span>
      </footer>
    </main>
  );
}

export default App;
