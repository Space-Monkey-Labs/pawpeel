import React, { useState } from 'react';
import { X, Send, Check, MessageCircle } from 'lucide-react';

const ContactModal = ({ onClose }) => {
    const [form, setForm] = useState({ name: '', email: '', message: '' });
    const [status, setStatus] = useState('idle'); // idle | sending | success | error

    const handleSubmit = async (e) => {
        e.preventDefault();
        setStatus('sending');
        try {
            const apiUrl = import.meta.env.DEV 
                ? 'http://localhost:8000/contact' 
                : 'https://pawpeel-production.up.railway.app/contact';
            const res = await fetch(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form),
            });
            const data = await res.json();
            if (data.ok) {
                setStatus('success');
                setTimeout(onClose, 2200);
            } else {
                setStatus('error');
            }
        } catch {
            setStatus('error');
        }
    };

    return (
        <div
            className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-4"
            onClick={(e) => e.target === e.currentTarget && onClose()}
        >
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

            {/* Modal */}
            <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border-4 border-black rounded-sticker shadow-[8px_8px_0_0_#000] animate-fade-in">

                {/* Header */}
                <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b-4 border-black">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-primary rounded-xl border-4 border-black flex items-center justify-center">
                            <MessageCircle className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <h2 className="font-display font-black text-xl text-slate-900 dark:text-white uppercase tracking-tight">
                                Say Hello 👋
                            </h2>
                            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">We reply fast!</p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="w-9 h-9 flex items-center justify-center rounded-xl border-4 border-black bg-white dark:bg-slate-800 hover:bg-red-100 transition-colors text-slate-900 dark:text-white"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6">
                    {status === 'success' ? (
                        <div className="flex flex-col items-center gap-4 py-6 text-center">
                            <div className="w-16 h-16 bg-green-400 border-4 border-black rounded-full flex items-center justify-center shadow-hard">
                                <Check className="w-8 h-8 text-black" />
                            </div>
                            <p className="font-display font-black text-2xl text-slate-900 dark:text-white uppercase">Message Sent!</p>
                            <p className="font-bold text-slate-500 dark:text-slate-400 text-sm">We'll get back to you soon 🐾</p>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block font-black text-xs uppercase tracking-widest text-slate-700 dark:text-slate-300 mb-1">Name</label>
                                <input
                                    required
                                    type="text"
                                    placeholder="Your name"
                                    value={form.name}
                                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                                    className="w-full border-4 border-black rounded-xl px-4 py-3 font-bold text-slate-900 bg-white dark:bg-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:border-primary transition-colors"
                                />
                            </div>
                            <div>
                                <label className="block font-black text-xs uppercase tracking-widest text-slate-700 dark:text-slate-300 mb-1">Email</label>
                                <input
                                    required
                                    type="email"
                                    placeholder="your@email.com"
                                    value={form.email}
                                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                                    className="w-full border-4 border-black rounded-xl px-4 py-3 font-bold text-slate-900 bg-white dark:bg-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:border-primary transition-colors"
                                />
                            </div>
                            <div>
                                <label className="block font-black text-xs uppercase tracking-widest text-slate-700 dark:text-slate-300 mb-1">Message</label>
                                <textarea
                                    required
                                    rows={4}
                                    placeholder="Tell us anything..."
                                    value={form.message}
                                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                                    className="w-full border-4 border-black rounded-xl px-4 py-3 font-bold text-slate-900 bg-white dark:bg-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:border-primary transition-colors resize-none"
                                />
                            </div>

                            {status === 'error' && (
                                <p className="text-red-500 font-black text-sm text-center">Something went wrong. Please try again!</p>
                            )}

                            <button
                                type="submit"
                                disabled={status === 'sending'}
                                className="w-full bg-primary text-white font-display font-black text-lg py-4 rounded-sticker border-4 border-black shadow-[6px_6px_0_0_#000] active:translate-y-1 active:shadow-none transition-all flex items-center justify-center gap-3 disabled:opacity-60"
                            >
                                {status === 'sending' ? (
                                    <>
                                        <span className="animate-spin inline-block w-5 h-5 border-4 border-white border-t-transparent rounded-full" />
                                        Sending...
                                    </>
                                ) : (
                                    <>
                                        <Send className="w-5 h-5" />
                                        Send Message
                                    </>
                                )}
                            </button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ContactModal;
