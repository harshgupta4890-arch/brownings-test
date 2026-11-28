import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertCircle, ArrowRight, Mail } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { InlineShimmerBar } from './Skeletons';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

interface SubscribeResponse {
  alreadySubscribed: boolean;
  email: string;
  message: string;
}

export function NewsletterSignup() {
  const [email, setEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubscribeResponse | null>(null);
  const shouldReduceMotion = useReducedMotion();

  function validateEmail(value: string): string | null {
    const trimmed = value.trim();
    if (!trimmed) {
      return 'Please enter your email address.';
    }
    if (trimmed.length > 254 || !EMAIL_PATTERN.test(trimmed)) {
      return 'Enter a valid email address (for example, ananya@example.com).';
    }
    return null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validationError = validateEmail(email);
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    try {
      const data = await apiFetch<SubscribeResponse>('/api/newsletter/subscribe', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setResult(data);
      setEmail('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to subscribe right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setResult(null);
    setErrorMsg('');
    setEmail('');
  }

  return (
    <div className="w-full lg:max-w-md">
      <AnimatePresence mode="wait">
        {result ? (
          <motion.div
            key="newsletter-thank-you"
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            role="status"
            aria-live="polite"
            className="rounded-xl border border-sand bg-cream p-5 space-y-3"
          >
            <div className="flex items-start gap-3.5">
              {/* Artisanal caramel seal checkmark animation */}
              <div className="relative w-10 h-10 shrink-0 flex items-center justify-center">
                {!shouldReduceMotion && (
                  <motion.span
                    aria-hidden="true"
                    initial={{ scale: 0.75, opacity: 0.6 }}
                    animate={{ scale: 1.35, opacity: 0 }}
                    transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0 rounded-full border border-caramel"
                  />
                )}
                <motion.div
                  initial={shouldReduceMotion ? { opacity: 0 } : { scale: 0.7, opacity: 0 }}
                  animate={shouldReduceMotion ? { opacity: 1 } : { scale: 1, opacity: 1 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  className="w-10 h-10 rounded-full bg-caramel text-cream flex items-center justify-center"
                >
                  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
                    <motion.path
                      d="M6.5 12.5L10.2 16.2L17.8 8.2"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={shouldReduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.38, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                    />
                  </svg>
                </motion.div>
              </div>

              <div className="space-y-1 min-w-0">
                <div className="font-display text-xl font-semibold text-espresso leading-tight">
                  {result.alreadySubscribed ? 'Already on the Oven List' : 'Thank You for Joining'}
                </div>
                <p className="text-xs text-cocoa leading-relaxed">{result.message}</p>
                <p className="text-[11px] font-mono text-muted-cocoa truncate">{result.email}</p>
              </div>
            </div>

            <div className="pt-1 flex justify-end">
              <button
                type="button"
                onClick={handleReset}
                className="text-xs font-medium text-caramel hover:text-caramel-dark transition-colors cursor-pointer"
              >
                Add another email
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.form
            key="newsletter-form"
            onSubmit={handleSubmit}
            noValidate
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="space-y-2.5"
          >
            <label htmlFor="footer-newsletter-email" className="sr-only">
              Email address for Brownings newsletter
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Mail
                  className="w-4 h-4 text-muted-cocoa absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="footer-newsletter-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="Enter your email address"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  aria-invalid={Boolean(errorMsg)}
                  aria-describedby={errorMsg ? 'newsletter-email-error' : undefined}
                  className={`w-full h-11 pl-10 pr-3.5 text-sm rounded-xl border bg-cream text-espresso placeholder:text-muted-cocoa focus:outline-none transition-colors ${
                    errorMsg ? 'border-red-600 focus:border-red-700' : 'border-sand focus:border-caramel'
                  }`}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="h-11 px-5 rounded-xl bg-espresso text-cream text-xs font-medium hover:bg-caramel disabled:opacity-60 transition-colors duration-150 inline-flex flex-col items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-caramel"
              >
                <span className="inline-flex items-center gap-1.5">
                  <span>{submitting ? 'Subscribing...' : 'Join Dispatch'}</span>
                  {!submitting && <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />}
                </span>
                {submitting && <InlineShimmerBar className="max-w-[84px]" />}
              </button>
            </div>

            {errorMsg && (
              <motion.p
                id="newsletter-email-error"
                role="alert"
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16 }}
                className="flex items-center gap-1.5 text-xs text-red-700"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </motion.p>
            )}
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
