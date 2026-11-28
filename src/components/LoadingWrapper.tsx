import { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { RefreshCw } from 'lucide-react';
import { InlineShimmerBar } from './Skeletons';

interface LoadingWrapperProps {
  isLoading: boolean;
  isSyncing?: boolean;
  skeleton: ReactNode;
  error?: string | null;
  onRetry?: () => void;
  className?: string;
  children: ReactNode;
}

export function LoadingWrapper({
  isLoading,
  isSyncing = false,
  skeleton,
  error = null,
  onRetry,
  className = '',
  children,
}: LoadingWrapperProps) {
  return (
    <div className={`relative ${className}`}>
      <AnimatePresence>
        {!isLoading && isSyncing && (
          <motion.div
            key="background-sync-bar"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            aria-live="polite"
            aria-label="Syncing latest data"
            className="pointer-events-none sticky top-16 z-30 w-full"
          >
            <InlineShimmerBar className="rounded-none h-[2px]" />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {isLoading ? (
          <motion.div
            key="loading-wrapper-skeleton"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {skeleton}
          </motion.div>
        ) : error ? (
          <motion.div
            key="loading-wrapper-error"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="max-w-6xl mx-auto px-4 sm:px-6 py-8"
          >
            <div className="rounded-xl border border-red-200 bg-red-50/70 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-red-900">
              <span>{error}</span>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-espresso text-cream text-xs font-medium hover:bg-cocoa cursor-pointer self-start sm:self-auto"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="loading-wrapper-content"
            initial={{ opacity: 0 }}
            animate={{ opacity: isSyncing ? 0.88 : 1 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
