'use client';

import { useEffect } from 'react';

function isChunkLoadError(error: Error): boolean {
  return (
    error.name === 'ChunkLoadError' ||
    /Loading chunk .+ failed/i.test(error.message || '') ||
    /ChunkLoadError/i.test(error.message || '')
  );
}

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const chunkError = isChunkLoadError(error);

  useEffect(() => {
    console.error('Global error:', error);
  }, [error]);

  const handleRetry = () => {
    if (chunkError && typeof window !== 'undefined') {
      window.location.reload();
      return;
    }
    reset();
  };

  return (
    <html>
      <body>
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          fontFamily: 'system-ui, sans-serif',
          padding: '20px'
        }}>
          <h2 style={{ color: '#dc2626', marginBottom: '16px' }}>
            {chunkError ? 'Updating application' : 'Something went wrong!'}
          </h2>
          <p style={{ color: '#666', marginBottom: '24px', textAlign: 'center', maxWidth: '420px' }}>
            {chunkError
              ? 'A page asset took too long to load. Please reload the page to continue.'
              : error.message || 'An unexpected error occurred'}
          </p>
          <button
            onClick={handleRetry}
            style={{
              padding: '10px 20px',
              backgroundColor: '#0D4D2F',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer'
            }}
          >
            {chunkError ? 'Reload page' : 'Try again'}
          </button>
        </div>
      </body>
    </html>
  );
}
