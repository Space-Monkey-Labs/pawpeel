import React from 'react';
import { Sparkles, PlusCircle, Star } from 'lucide-react';

const GALLERY_ITEMS = [
    {
        id: 'kawaii',
        name: 'Kawaii',
        description: 'Adorable, round, and bursting with cuteness. Big eyes, rosy cheeks, and pastel perfection.',
        img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBvLuEp-0kYjnZc0t55y2K0doMpmLLtiIexvNIe3-N-j8ufeB4TY4_9GogDP6BNcIdWVvU2_KBu2dPF1W43fIzBVesc9ex3ox6c8RX-vuuyBMA_9TNBe32t6glYvIZXpVLJUh_tAGTp_m6zLBTcTcFML_MIjHmiG_hS5_B7su4awzSnqLMnal77LyjowUzUZjA04ZLvH4e-8U9oTzZNK8LpHi_OPg6atcXawubyTziL5jemYQxVti1a8dZfx_XfydcsamDDOMm27tU',
        icon: <Sparkles className="w-5 h-5" />,
        bgClass: 'bg-pink-100',
        iconBgClass: 'bg-kawaii',
        textClass: 'text-kawaii',
        tagline: 'Most Popular ✨'
    },
    {
        id: 'cartoon',
        name: 'Cartoon',
        description: 'Bold outlines, vibrant colors, and tons of personality. Like your pet jumped out of a comic book.',
        img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCYodKbopKzlYYz2Lczhol8MKkx32Yz1UgfaZ4Ic0IdE9Hz1mVJksM78cV-UyeVzVVGu51SljLsw2TbCNwQHYUIGEWYn783jeJ6pf07z7CHjJYwP-jNE4LlWvo3jpZjZzWZWFMKZa7kUJYXaKRDm-OzNQwsBr9fqFUGvTsjcTuoXOoziVmK5P7wVoTsyQwz4eKf5h5Sbx6SXS54XxU8KEnCGaPPknRfotc1UfvVfc-iVBST3mpII1j9oLrwWpXXmRFZ20cT79--XXY',
        icon: <span className="text-base">⚡</span>,
        bgClass: 'bg-amber-100',
        iconBgClass: 'bg-secondary text-black',
        textClass: 'text-orange-600',
        tagline: 'Bold & Fun'
    },
    {
        id: 'minimal',
        name: 'Minimal',
        description: 'Clean, modern, and effortlessly cool. Soft tones and simple shapes for a refined look.',
        img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAFzlYNp0JXx4j3B4A1vEcCtIXMT6YpaBqTNd2cBXIkF-A9BYN9I2FPEdFWrwqZIF84VcRqKPxV3BIWVk7g2UWNe7IVsP7VTmEiPjnRprSzpylKKWkreIueRxstj9Rik6e2ddpqQQKN6o4Clvy6PVkwOucQH3Jp0XfpXMQLg8LceAw0VfmfOrMHINtjsU7gUA0I8BB7JwQyWEHrL72634mHBZTofozSSpeQRPCLhRoybEef7H3b_CDdAyNj33JGj84F5DllZmI1bgM',
        icon: <span className="text-base">✿</span>,
        bgClass: 'bg-blue-100',
        iconBgClass: 'bg-brandBlue text-white',
        textClass: 'text-brandBlue',
        tagline: 'Clean & Modern'
    },
    {
        id: 'lineart',
        name: 'Line Art',
        description: 'Elegant hand-drawn feel with fine lines and delicate details. Timeless and artistic.',
        img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDLEGJbm3zZZvEMOws7ZXcIkDroft8IbsLAaIjKCWRTpP3PfcuZFxNI3Zp-9crLjMRxZyvzSOPLSeQaMcPB2PX50oxHdZY0UhrhC7NPShQspusGVWTVEB6A7uIiD5KIQDPbN-wrsmTwaF0aAIKViz9yj9mKusdB9EI4Zdl7OKmcMTkQOmfxpx69NdtsHBn46HEdAZuEw40OYCAkbt5Mw0VG0FmlLhJMxSpDEyU6vEoOpCkIgFR-TeXb3fUp029VCvRn4TVTUzmKsqc',
        icon: <span className="text-base">✎</span>,
        bgClass: 'bg-slate-200',
        iconBgClass: 'bg-black text-white',
        textClass: 'text-slate-800 dark:text-slate-300',
        tagline: 'Artistic & Elegant'
    }
];

const GalleryPage = ({ onStart }) => {
    return (
        <div className="max-w-4xl mx-auto px-4 py-8 pt-28 relative z-10">
            {/* Page Header */}
            <div className="text-center mb-16">
                <div className="inline-block px-5 py-2 rounded-full bg-kawaii border-4 border-black font-display font-black text-white text-sm uppercase tracking-widest mb-6 rotate-2 shadow-hard">
                    STICKER STYLES
                </div>
                <h1 className="font-display text-5xl md:text-6xl font-black tracking-tight text-slate-900 dark:text-white mb-4">
                    Style <span className="bg-secondary px-3 py-1 border-4 border-black inline-block -rotate-2 shadow-hard text-black">Gallery</span>
                </h1>
                <p className="text-lg text-slate-600 dark:text-slate-300 font-bold max-w-xl mx-auto">
                    Explore our AI-powered styles. Each one transforms your pet photo into a unique sticker.
                </p>
            </div>

            {/* Gallery Grid */}
            <div className="space-y-8 mb-16">
                {GALLERY_ITEMS.map((item, i) => (
                    <div key={item.id} className={`bg-white dark:bg-slate-800 rounded-custom border-4 border-black shadow-hard overflow-hidden ${i % 2 === 0 ? '' : ''}`}>
                        <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-primary via-secondary to-kawaii"></div>
                        <div className={`flex flex-col ${i % 2 === 0 ? 'md:flex-row' : 'md:flex-row-reverse'} `}>
                            {/* Image */}
                            <div className={`md:w-1/2 aspect-square ${item.bgClass} relative overflow-hidden`}>
                                <img
                                    src={item.img}
                                    alt={`${item.name} style example`}
                                    className="w-full h-full object-cover"
                                    loading="lazy"
                                />
                                <div className={`absolute top-4 ${i % 2 === 0 ? 'right-4' : 'left-4'} ${item.iconBgClass} p-3 rounded-full border-4 border-black shadow-hard`}>
                                    {item.icon}
                                </div>
                            </div>

                            {/* Info */}
                            <div className="md:w-1/2 p-6 md:p-8 flex flex-col justify-center">
                                <div className="mb-3">
                                    <span className={`inline-block px-3 py-1 rounded-full border-2 border-black text-xs font-black uppercase tracking-wider ${item.bgClass} text-black`}>
                                        {item.tagline}
                                    </span>
                                </div>
                                <h2 className={`font-display font-black text-4xl mb-3 ${item.textClass}`}>{item.name}</h2>
                                <p className="text-slate-600 dark:text-slate-300 font-bold text-lg leading-relaxed mb-6">{item.description}</p>
                                <button
                                    onClick={onStart}
                                    className={`self-start bg-black text-white font-display font-black text-sm py-3 px-6 rounded-full border-4 border-black shadow-[4px_4px_0_0_#000] hover:shadow-none hover:translate-y-1 transition-all flex items-center gap-2`}
                                >
                                    Try {item.name} <span className="text-lg">→</span>
                                </button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Stats Section */}
            <div className="bg-primary border-4 border-black rounded-custom p-8 mb-16 relative overflow-hidden shadow-hard">
                <div className="absolute inset-0 bg-dots opacity-10 text-white"></div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center relative z-10">
                    {[
                        { value: '4', label: 'Unique Styles' },
                        { value: 'AI', label: 'Powered' },
                        { value: '30s', label: 'Processing' },
                        { value: '∞', label: 'Possibilities' }
                    ].map((stat, i) => (
                        <div key={i}>
                            <div className="font-display font-black text-4xl text-white mb-1">{stat.value}</div>
                            <div className="text-white/80 font-bold text-sm uppercase tracking-wider">{stat.label}</div>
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
                    <span className="font-black relative z-10">TRY IT NOW</span>
                </button>
            </div>
        </div>
    );
};

export default GalleryPage;
