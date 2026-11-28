import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, Link2, Share2 } from 'lucide-react';

interface ProductShareProps {
  productName: string;
  productSubtitle: string;
  productSlug: string;
}

export function ProductShare({ productName, productSubtitle, productSlug }: ProductShareProps) {
  const [copied, setCopied] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const shouldReduceMotion = useReducedMotion();

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => {
      setCopied(false);
      setStatusNote('');
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [copied]);

  function getShareUrl(): string {
    const url = new URL(window.location.origin + window.location.pathname);
    url.searchParams.set('product', productSlug);
    return url.toString();
  }

  async function handleCopyLink(feedbackPrefix = 'Link copied') {
    const shareUrl = getShareUrl();
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        throw new Error('Clipboard API unavailable');
      }
      setCopied(true);
      setStatusNote(feedbackPrefix);
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = shareUrl;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        setCopied(true);
        setStatusNote(feedbackPrefix);
      } catch {
        setStatusNote('Copy unavailable');
      }
    }
  }

  async function handleWebShare() {
    const shareUrl = getShareUrl();
    if (!canNativeShare) {
      await handleCopyLink('Link copied');
      return;
    }

    try {
      await navigator.share({
        title: `${productName} · Brownings Patisserie`,
        text: `${productName} — ${productSubtitle}`,
        url: shareUrl,
      });
    } catch (err) {
      // If user dismissed share sheet, do nothing; if blocked/unsupported, copy link as fallback
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      await handleCopyLink('Link copied');
    }
  }

  return (
    <div className="inline-flex items-center gap-1.5">
      {canNativeShare && (
        <button
          type="button"
          onClick={handleWebShare}
          aria-label={`Share ${productName}`}
          className="h-9 px-3 inline-flex items-center gap-1.5 rounded-lg border border-sand bg-cream text-xs font-medium text-espresso hover:border-caramel hover:bg-beige/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-caramel"
        >
          <Share2 className="w-3.5 h-3.5 text-caramel" aria-hidden="true" />
          <span>Share</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => handleCopyLink('Link copied')}
        aria-label={`Copy link to ${productName}`}
        className={`h-9 px-2.5 inline-flex items-center gap-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-caramel ${
          copied
            ? 'border-caramel bg-beige text-espresso'
            : 'border-sand bg-cream text-cocoa hover:border-caramel hover:text-espresso'
        }`}
      >
        <AnimatePresence mode="wait" initial={false}>
          {copied ? (
            <motion.span
              key="copied-state"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="inline-flex items-center gap-1 text-caramel-dark"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{statusNote || 'Copied'}</span>
            </motion.span>
          ) : (
            <motion.span
              key="copy-state"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="inline-flex items-center gap-1"
            >
              <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copy Link</span>
            </motion.span>
          )}
        </AnimatePresence>
      </button>
    </div>
  );
}
