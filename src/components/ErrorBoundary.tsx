import React from 'react';
import { Download, RotateCcw, ShieldAlert } from 'lucide-react';
import { STORAGE_KEY, downloadTextFile, getDateKey } from '../utils/storage';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : 'Unexpected workspace error.',
    };
  }

  private handleEmergencyBackup = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || '{}';
      downloadTextFile(
        `zihnora-emergency-backup-${getDateKey()}.json`,
        raw,
        'application/json;charset=utf-8'
      );
    } catch {
      // ignore storage read error
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen flex items-center justify-center p-6"
          style={{ background: '#080d18', color: '#f4f7fc' }}
        >
          <div
            className="max-w-md w-full rounded-2xl border p-6 space-y-4"
            style={{
              background: '#101827',
              borderColor: 'rgba(169, 190, 220, 0.2)',
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: 'rgba(255, 146, 155, 0.14)', color: '#ff929b' }}
              >
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display text-lg font-extrabold">ZIHNORA Recovery Shield</h1>
                <p className="text-xs" style={{ color: '#93a3bc' }}>
                  Your saved local data is safe. Reload or export a backup below.
                </p>
              </div>
            </div>

            <div
              className="p-3 rounded-xl border text-xs font-mono-num break-words"
              style={{
                background: '#0b1422',
                borderColor: 'rgba(169, 190, 220, 0.14)',
                color: '#ff929b',
              }}
            >
              {this.state.errorMessage}
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                style={{ background: '#83a9ff', color: '#07101e' }}
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reload App</span>
              </button>
              <button
                type="button"
                onClick={this.handleEmergencyBackup}
                className="flex-1 py-2.5 px-4 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                style={{
                  background: '#1b2940',
                  borderColor: 'rgba(169, 190, 220, 0.2)',
                  color: '#f4f7fc',
                }}
              >
                <Download className="w-4 h-4" />
                <span>Emergency JSON</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
