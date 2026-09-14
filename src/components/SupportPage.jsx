import React, { useState } from 'react';
import { Mail, MessageCircle, ChevronDown, ChevronUp, Share2, HelpCircle, Clock, Shield } from 'lucide-react';

const FAQS = [
    {
        q: 'How do I place an order?',
        a: 'Simply upload your pet photo, choose a style, customize your sticker, and proceed to checkout. The whole process takes less than 2 minutes!'
    },
    {
        q: 'What if I\'m not happy with the result?',
        a: 'You can try different styles and customize endlessly before ordering. If you\'re not satisfied with the printed stickers, contact us within 14 days for a full refund.'
    },
    {
        q: 'How long does shipping take?',
        a: 'U.S. standard letter shipping is estimated at 5–7 business days after production. Shipping is $2.99 for one sheet and free on 3- or 5-sheet bundles, with Letter-Track email updates.'
    },
    {
        q: 'Are the stickers waterproof?',
        a: 'Yes! All our stickers are made from premium vinyl material that is both waterproof and scratch-resistant. They\'re perfect for water bottles, laptops, and outdoor use.'
    },
    {
        q: 'Can I upload multiple pets?',
        a: 'Currently, each sticker order is for one pet per upload. However, you can place multiple orders and even mix styles!'
    },
    {
        q: 'What photo quality do I need?',
        a: 'For the best results, use a clear, well-lit photo where your pet\'s face is visible. We support JPG, PNG, and WEBP formats up to 10MB.'
    },
    {
        q: 'Do you ship internationally?',
        a: 'We currently offer shipping within the United States only.'
    }
];

const CONTACT_OPTIONS = [
    {
        icon: <Mail className="w-7 h-7" />,
        title: 'Email Us',
        desc: 'We reply within 24 hours',
        action: 'official@updates.pawpeel.com',
        href: 'mailto:official@updates.pawpeel.com',
        bgClass: 'bg-primary',
    },
    {
        icon: <MessageCircle className="w-7 h-7" />,
        title: 'Live Chat',
        desc: 'Available 9am–6pm PST',
        action: 'Start Chat',
        href: '#',
        bgClass: 'bg-kawaii',
    },
    {
        icon: <Share2 className="w-7 h-7" />,
        title: 'Social Media',
        desc: 'DM us anytime',
        action: '@pawpeel',
        href: '#',
        bgClass: 'bg-secondary',
    }
];

const FaqItem = ({ faq, isOpen, onToggle }) => (
    <div className="border-4 border-black rounded-xl overflow-hidden shadow-hard bg-white dark:bg-slate-800">
        <button
            onClick={onToggle}
            className="w-full flex items-center justify-between p-5 text-left bg-transparent cursor-pointer border-none"
        >
            <h3 className="font-display font-black text-lg text-slate-900 dark:text-white pr-4">{faq.q}</h3>
            <div className={`flex-shrink-0 w-8 h-8 rounded-full border-2 border-black flex items-center justify-center transition-colors ${isOpen ? 'bg-primary text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>
                {isOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </div>
        </button>
        {isOpen && (
            <div className="px-5 pb-5 border-t-2 border-slate-200 dark:border-slate-700 pt-4">
                <p className="text-slate-600 dark:text-slate-300 font-bold leading-relaxed">{faq.a}</p>
            </div>
        )}
    </div>
);

const SupportPage = () => {
    const [openFaq, setOpenFaq] = useState(0);

    return (
        <div className="max-w-4xl mx-auto px-4 py-8 pt-28 relative z-10">
            {/* Page Header */}
            <div className="text-center mb-16">
                <div className="inline-block px-5 py-2 rounded-full bg-accent border-4 border-black font-display font-black text-black text-sm uppercase tracking-widest mb-6 -rotate-1 shadow-hard">
                    WE'RE HERE TO HELP
                </div>
                <h1 className="font-display text-5xl md:text-6xl font-black tracking-tight text-slate-900 dark:text-white mb-4">
                    <span className="bg-kawaii text-white px-3 py-1 border-4 border-black inline-block rotate-1 shadow-hard">Support</span> Center
                </h1>
                <p className="text-lg text-slate-600 dark:text-slate-300 font-bold max-w-xl mx-auto">
                    Got questions? We've got answers. Can't find what you need? Reach out to our friendly team.
                </p>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-3 gap-4 mb-12">
                {[
                    { icon: <Clock className="w-6 h-6" />, label: '24h Response', bgClass: 'bg-primary' },
                    { icon: <Shield className="w-6 h-6" />, label: '14-Day Refund', bgClass: 'bg-kawaii' },
                    { icon: <HelpCircle className="w-6 h-6" />, label: '7-Day Support', bgClass: 'bg-secondary' }
                ].map((stat, i) => (
                    <div key={i} className="bg-white dark:bg-slate-800 border-4 border-black rounded-xl p-4 text-center shadow-hard">
                        <div className={`w-12 h-12 ${stat.bgClass} border-4 border-black rounded-xl flex items-center justify-center mx-auto mb-2 text-white`}>
                            {stat.icon}
                        </div>
                        <span className="font-display font-black text-sm text-slate-900 dark:text-white uppercase tracking-wide">{stat.label}</span>
                    </div>
                ))}
            </div>

            {/* Contact Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-16">
                {CONTACT_OPTIONS.map((option, i) => (
                    <a
                        key={i}
                        href={option.href}
                        className="bg-white dark:bg-slate-800 border-4 border-black rounded-custom p-6 shadow-hard hover:translate-y-[-2px] hover:shadow-[8px_8px_0_0_#000] transition-all block no-underline"
                    >
                        <div className={`w-14 h-14 ${option.bgClass} border-4 border-black rounded-xl flex items-center justify-center mb-4 text-white -rotate-3`}>
                            {option.icon}
                        </div>
                        <h3 className="font-display font-black text-xl text-slate-900 dark:text-white mb-1">{option.title}</h3>
                        <p className="text-slate-500 dark:text-slate-400 font-bold text-sm mb-3">{option.desc}</p>
                        <span className="font-display font-black text-primary text-sm">{option.action} →</span>
                    </a>
                ))}
            </div>

            {/* FAQ Section */}
            <div className="mb-16">
                <div className="flex items-center gap-3 mb-8">
                    <div className="w-12 h-12 bg-secondary border-4 border-black rounded-xl flex items-center justify-center -rotate-6 shadow-hard">
                        <HelpCircle className="w-6 h-6 text-black" />
                    </div>
                    <h2 className="font-display font-black text-3xl text-slate-900 dark:text-white">Frequently Asked Questions</h2>
                </div>

                <div className="space-y-4">
                    {FAQS.map((faq, i) => (
                        <FaqItem
                            key={i}
                            faq={faq}
                            isOpen={openFaq === i}
                            onToggle={() => setOpenFaq(openFaq === i ? -1 : i)}
                        />
                    ))}
                </div>
            </div>

            {/* Bottom CTA */}
            <div className="bg-white dark:bg-slate-800 border-4 border-black rounded-custom p-8 text-center shadow-hard mb-12 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-primary via-secondary to-kawaii"></div>
                <h2 className="font-display font-black text-2xl text-slate-900 dark:text-white mb-2">Still need help?</h2>
                <p className="text-slate-600 dark:text-slate-300 font-bold mb-6">Our team is happy to assist you with anything.</p>
                <a
                    href="mailto:official@updates.pawpeel.com"
                    className="inline-flex items-center gap-2 bg-primary text-white font-display font-black text-lg py-4 px-8 rounded-sticker border-4 border-black shadow-[6px_6px_0_0_#000] active:translate-y-2 active:shadow-none transition-all no-underline"
                >
                    <Mail className="w-6 h-6" />
                    EMAIL US
                </a>
            </div>
        </div>
    );
};

export default SupportPage;
