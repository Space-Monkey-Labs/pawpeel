import React, { useState } from 'react';
import { X, Send, CheckCircle2, Loader2 } from 'lucide-react';
import { submitContactMessage } from '../services/api';

interface ContactModalProps {
  onClose: () => void;
  initialContext?: string;
}

export const ContactModal: React.FC<ContactModalProps> = ({ onClose, initialContext }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setStatus('sending');
    setErrorMsg('');
    try {
      await submitContactMessage({
        name: name.trim(),
        email: email.trim(),
        message: message.trim(),
        context: initialContext,
      });
      setStatus('sent');
    } catch (err) {
      setStatus('error');
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to send right now. Please email us directly.'
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border-t-2 sm:border-2 border-[#1F1815] rounded-t-3xl sm:rounded-2xl w-full max-w-md max-h-[92vh] overflow-y-auto p-5 sm:p-6 pb-safe shadow-xl animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div
          className="w-10 h-1.5 bg-stone-300 rounded-full mx-auto mb-3 sm:hidden"
          aria-hidden="true"
        />

        <div className="flex items-center justify-between gap-4 pb-3.5 sm:pb-4 border-b border-stone-100">
          <h2 id="contact-modal-title" className="font-display text-xl font-bold text-stone-900">
            Message PawPeel Support
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contact dialog"
            className="p-2 text-stone-500 hover:text-stone-900 rounded-xl transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {status === 'sent' ? (
          <div className="py-8 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
            <h3 className="font-display text-lg font-bold text-stone-900">Message sent</h3>
            <p className="text-sm text-stone-600">
              Thanks, {name.split(' ')[0]}. We typically respond within 24 hours.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 px-5 py-3 text-sm font-semibold text-white bg-[#18181B] rounded-xl hover:bg-stone-800 transition-colors min-h-[46px] w-full sm:w-auto"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 sm:mt-5 space-y-4">
            <div>
              <label htmlFor="contact-name" className="block text-xs font-semibold text-stone-700 mb-1.5">
                Your name
              </label>
              <input
                id="contact-name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Morgan"
                className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-stone-300 rounded-xl focus:outline-none focus:border-stone-900 min-h-[46px]"
              />
            </div>

            <div>
              <label htmlFor="contact-email" className="block text-xs font-semibold text-stone-700 mb-1.5">
                Email address
              </label>
              <input
                id="contact-email"
                type="email"
                inputMode="email"
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-stone-300 rounded-xl focus:outline-none focus:border-stone-900 min-h-[46px]"
              />
            </div>

            <div>
              <label htmlFor="contact-message" className="block text-xs font-semibold text-stone-700 mb-1.5">
                How can we help?
              </label>
              <textarea
                id="contact-message"
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Include your order number (ORD-...) if asking about an order."
                className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-stone-300 rounded-xl focus:outline-none focus:border-stone-900 resize-none"
              />
            </div>

            {errorMsg && (
              <p role="alert" className="text-xs font-medium text-red-600">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={status === 'sending'}
              className="btn-paw-primary w-full py-3.5 px-4 font-display text-base font-bold disabled:opacity-60 rounded-xl inline-flex items-center justify-center gap-2 min-h-[50px]"
            >
              {status === 'sending' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Send message
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
