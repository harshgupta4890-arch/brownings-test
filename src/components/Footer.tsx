import { useState } from 'react';
import { MapPin, Clock, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { ViewRoute } from '../types';
import { InlineShimmerBar } from './Skeletons';
import { NewsletterSignup } from './NewsletterSignup';

interface FooterProps {
  onNavigate: (route: ViewRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const [surveyOpen, setSurveyOpen] = useState(false);
  const [name, setName] = useState('');
  const [locality, setLocality] = useState('Ariadaha, Kolkata');
  const [preferredCategory, setPreferredCategory] = useState('Cakes');
  const [feedbackText, setFeedbackText] = useState('');
  const [rating, setRating] = useState(5);
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSurveySubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    setSubmittedMsg('');
    try {
      await apiFetch('/api/admin/rd/surveys', {
        method: 'POST',
        body: JSON.stringify({
          respondentName: name,
          locality,
          preferredCategory,
          ratingOutOf5: rating,
          feedbackText,
        }),
      });
      setSubmittedMsg('Thank you for helping shape Brownings’ next bake.');
      setName('');
      setFeedbackText('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save feedback.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <footer className="border-t border-sand bg-beige/60 text-cocoa mt-20">
      <div className="border-b border-sand">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-lg">
            <div className="text-xs font-medium text-caramel">Ariadaha Oven Dispatch</div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-espresso">
              Fresh Batch Notes & Seasonal Releases
            </h2>
            <p className="text-xs text-cocoa leading-relaxed">
              Early access to Nolen Gur cakes, festive gift boxes, and members-only tasting mornings in North Kolkata.
            </p>
          </div>
          <NewsletterSignup />
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
        <div className="md:col-span-5 space-y-3">
          <div className="font-display text-3xl font-semibold text-espresso">Brownings</div>
          <p className="text-sm text-cocoa max-w-sm leading-relaxed">
            A Little Sweetness, A Lot of Love. Handcrafted Belgian chocolate cakes, laminated croissants, and small-batch confections baked daily in North Kolkata.
          </p>
          <div className="pt-2 space-y-1.5 text-xs text-muted-cocoa">
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-caramel shrink-0" />
              <span>Kumud Ghoshal Road, Ariadaha, Kolkata, West Bengal</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-caramel shrink-0" />
              <span>Daily Oven Hours: 09:00 AM – 09:30 PM IST</span>
            </div>
          </div>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h3 className="font-sans text-xs font-semibold tracking-wide text-espresso">Patisserie</h3>
          <ul className="space-y-2 text-sm">
            <li>
              <button type="button" onClick={() => onNavigate('home')} className="hover:text-espresso cursor-pointer">
                Bakery Storefront
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('custom-cake')} className="hover:text-espresso cursor-pointer">
                Custom Celebration Cakes
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('games')} className="hover:text-espresso cursor-pointer">
                Bakery Mini-Games
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('rewards')} className="hover:text-espresso cursor-pointer">
                Brownings Rewards
              </button>
            </li>
          </ul>
        </div>

        <div className="md:col-span-4 space-y-3">
          <h3 className="font-sans text-xs font-semibold tracking-wide text-espresso">
            Customer Taste & R&D Panel
          </h3>
          <p className="text-xs text-muted-cocoa leading-relaxed">
            Share flavour requests or price preferences directly with our Ariadaha Product Lab.
          </p>
          {!surveyOpen ? (
            <button
              type="button"
              onClick={() => setSurveyOpen(true)}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-sand bg-cream text-espresso hover:border-caramel transition-colors cursor-pointer"
            >
              Take the 30-Second Taste Survey
            </button>
          ) : (
            <form onSubmit={handleSurveySubmit} className="space-y-2.5 bg-cream p-4 rounded-xl border border-sand">
              <input
                type="text"
                required
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-sand bg-cream text-espresso"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={preferredCategory}
                  onChange={(e) => setPreferredCategory(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-sand bg-cream text-espresso"
                >
                  <option value="Cakes">Cakes</option>
                  <option value="Brownies">Brownies</option>
                  <option value="Croissants">Croissants</option>
                  <option value="Dessert Jars">Dessert Jars</option>
                </select>
                <select
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-sand bg-cream text-espresso"
                >
                  <option value={5}>5 / 5 Rating</option>
                  <option value={4}>4 / 5 Rating</option>
                  <option value={3}>3 / 5 Rating</option>
                </select>
              </div>
              <textarea
                required
                rows={2}
                placeholder="Flavour ideas or feedback..."
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-sand bg-cream text-espresso"
              />
              {errorMsg && <p className="text-xs text-red-700">{errorMsg}</p>}
              {submittedMsg && (
                <p className="text-xs text-emerald-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{submittedMsg}</span>
                </p>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-caramel text-cream hover:bg-caramel-dark disabled:opacity-60 cursor-pointer space-y-1"
                >
                  <span>{submitting ? 'Submitting' : 'Submit Feedback'}</span>
                  {submitting && <InlineShimmerBar />}
                </button>
                <button
                  type="button"
                  onClick={() => setSurveyOpen(false)}
                  className="px-2.5 py-1.5 text-xs text-muted-cocoa hover:text-espresso cursor-pointer"
                >
                  Close
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <div className="border-t border-sand/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-cocoa">
          <span>© 2026 Brownings Patisserie, Ariadaha, Kolkata. All rights reserved.</span>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="hover:text-espresso transition-colors cursor-pointer"
          >
            Admin & Product Lab
          </button>
        </div>
      </div>
    </footer>
  );
}
