import React from 'react';
import { Camera, Palette, Package, Sparkles, ArrowRight, CheckCircle2, PlusCircle, HelpCircle } from 'lucide-react';

const STEPS = [
    {
        number: 1,
        title: 'Upload a photo',
        subtitle: 'Any clear photo works',
        desc: 'Take a clear, well-lit photo of your pet. Front-facing shots work best! We support JPG, PNG, and WEBP up to 10MB.',
        icon: <Camera className="w-8 h-8" />,
        bgClass: 'bg-accent',
        rotateClass: 'rotate-3',
        tips: ['Use natural lighting', 'Get close to your pet', 'Avoid blurry shots']
    },
    {
        number: 2,
        title: 'Pick your style',
        subtitle: 'See it before you pay',
        desc: 'Choose from Kawaii, Cartoon, Tactical, Hypebeast, Royalty, Astronaut, and Cozy Camper. You see the finished sticker before you order.',
        icon: <Palette className="w-8 h-8" />,
        bgClass: 'bg-primary',
        rotateClass: '-rotate-3',
        tips: ['Kawaii for cute vibes', 'Hypebeast for bold colors', 'Tactical for a clean look']
    },
    {
        number: 3,
        title: 'We mail them',
        subtitle: 'Real vinyl, at your door',
        desc: 'Customize size, rotation, and outline. Then order premium vinyl stickers shipped straight to your door. Waterproof and scratch-resistant!',
        icon: <Package className="w-8 h-8" />,
        bgClass: 'bg-kawaii',
        rotateClass: 'rotate-6',
        tips: ['Premium vinyl material', 'Waterproof & durable', 'Standard shipping 5-7 business days']
    }
];

const FAQS = [
    {
        q: 'What photo formats do you accept?',
        a: 'We accept JPG, PNG, and WEBP formats up to 10MB. For the best quality stickers, use high-resolution photos.'
    },
    {
        q: 'How long does processing take?',
        a: 'Our AI processes your photo in under 30 seconds! You\'ll see real-time progress updates as your sticker is being created.'
    },
    {
        q: 'Can I try different styles on the same photo?',
        a: 'Absolutely! You can switch between every style — Kawaii, Cartoon, Tactical, Hypebeast, Royalty, Astronaut, and Cozy Camper — before placing your order.'
    },
    {
        q: 'What size are the stickers?',
        a: 'Choose 2-inch stickers (20 per sheet), 3-inch stickers (9 per sheet), or 4-inch stickers (4 per sheet). Order 1, 3, or 5 sheets with one size and one style. Every sheet repeats the same artwork; size is measured along the longest edge.'
    }
];

const HowItWorksPage = ({ onStart }) => {
    return (
        <div className="max-w-4xl mx-auto px-4 py-8 pt-28 relative z-10">
            {/* Page Header */}
            <div className="text-center mb-16">
                <div className="inline-block px-5 py-2 rounded-full bg-secondary border-4 border-black font-display font-black text-black text-sm uppercase tracking-widest mb-6 -rotate-2 shadow-hard">
                    THE MAGIC BEHIND THE STICKERS
                </div>
                <h1 className="font-display text-5xl md:text-6xl font-black tracking-tight text-slate-900 dark:text-white mb-4">
                    How It <span className="bg-primary text-white px-3 py-1 border-4 border-black inline-block rotate-2 shadow-hard">Works</span>
                </h1>
                <p className="text-lg text-slate-600 dark:text-slate-300 font-bold max-w-xl mx-auto">
                    Three steps from one photo to real vinyl stickers in your mailbox.
                </p>
            </div>

            {/* Steps */}
            <div className="space-y-8 mb-16">
                {STEPS.map((step, i) => (
                    <div key={step.number} className="bg-white dark:bg-slate-800 rounded-custom border-4 border-black shadow-hard p-6 md:p-8 relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-primary via-secondary to-kawaii"></div>

                        <div className="flex flex-col md:flex-row gap-6 items-start">
                            {/* Step Number Badge */}
                            <div className={`flex-shrink-0 w-16 h-16 ${step.bgClass} border-4 border-black rounded-2xl flex items-center justify-center font-display text-3xl font-black shadow-hard ${step.rotateClass} text-white`}>
                                {step.number}
                            </div>

                            <div className="flex-1">
                                <div className="flex items-center gap-3 mb-2">
                                    <h2 className="font-display font-black text-3xl text-slate-900 dark:text-white">{step.title}</h2>
                                    <span className="text-slate-400 dark:text-slate-500 font-bold text-sm uppercase tracking-wider">{step.subtitle}</span>
                                </div>
                                <p className="text-slate-600 dark:text-slate-300 font-bold text-lg mb-4 leading-relaxed">{step.desc}</p>

                                {/* Tips */}
                                <div className="flex flex-wrap gap-3">
                                    {step.tips.map((tip, j) => (
                                        <span key={j} className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-700 px-4 py-2 rounded-full border-2 border-black text-sm font-bold text-slate-700 dark:text-slate-200">
                                            <CheckCircle2 className="w-4 h-4 text-green-500" />
                                            {tip}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Connector Arrow */}
                        {i < STEPS.length - 1 && (
                            <div className="hidden md:flex absolute -bottom-6 left-1/2 -translate-x-1/2 z-10 w-10 h-10 bg-black rounded-full items-center justify-center">
                                <ArrowRight className="w-5 h-5 text-white rotate-90" />
                            </div>
                        )}
                    </div>
                ))}
            </div>

            {/* FAQ Section */}
            <div className="bg-white dark:bg-slate-800 rounded-custom border-4 border-black shadow-hard p-6 md:p-10 mb-16 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-kawaii via-primary to-secondary"></div>
                <div className="flex items-center gap-3 mb-8">
                    <div className="w-12 h-12 bg-secondary border-4 border-black rounded-xl flex items-center justify-center -rotate-6 shadow-hard">
                        <HelpCircle className="w-6 h-6 text-black" />
                    </div>
                    <h2 className="font-display font-black text-3xl text-slate-900 dark:text-white">FAQ</h2>
                </div>

                <div className="space-y-6">
                    {FAQS.map((faq, i) => (
                        <div key={i} className="border-b-2 border-slate-200 dark:border-slate-700 pb-6 last:border-0 last:pb-0">
                            <h3 className="font-display font-black text-lg text-slate-900 dark:text-white mb-2">{faq.q}</h3>
                            <p className="text-slate-600 dark:text-slate-300 font-bold leading-relaxed">{faq.a}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* CTA */}
            <div className="text-center mb-12">
                <button
                    onClick={onStart}
                    className="bg-primary text-white font-display text-xl py-5 px-12 rounded-sticker border-4 border-black shadow-[6px_6px_0_0_#000] active:translate-y-2 active:shadow-none transition-all flex items-center gap-3 mx-auto relative overflow-hidden"
                >
                    <div className="absolute inset-0 bg-dots opacity-10"></div>
                    <PlusCircle className="w-7 h-7 relative z-10" />
                    <span className="font-black relative z-10">START CREATING</span>
                </button>
            </div>
        </div>
    );
};

export default HowItWorksPage;
