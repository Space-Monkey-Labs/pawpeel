import React from 'react';
import { ShieldCheck, Scale, ArrowLeft } from 'lucide-react';

const PrivacyTermsPage = () => {
    return (
        <div className="max-w-4xl mx-auto px-4 py-8 pt-28 relative z-10">
            {/* Header */}
            <div className="text-center mb-12">
                <div className="inline-block px-5 py-2 rounded-full bg-accent border-4 border-black font-display font-black text-black text-sm uppercase tracking-widest mb-6 -rotate-1 shadow-hard">
                    LEGAL COMPLIANCE
                </div>
                <h1 className="font-display text-5xl font-black tracking-tight text-slate-900 dark:text-white mb-4">
                    Privacy & <span className="bg-primary text-white px-3 py-1 border-4 border-black inline-block rotate-1 shadow-hard">Terms</span>
                </h1>
                <p className="text-lg text-slate-600 dark:text-slate-300 font-bold max-w-xl mx-auto">
                    Please read our Privacy Policy and Terms of Service carefully before ordering.
                </p>
            </div>

            <div className="grid md:grid-cols-2 gap-8 mb-12">
                {/* Privacy Policy */}
                <div className="bg-white dark:bg-slate-800 border-4 border-black rounded-custom p-6 shadow-hard relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-2 bg-kawaii"></div>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-12 h-12 bg-kawaii border-4 border-black rounded-xl flex items-center justify-center -rotate-3 text-white">
                            <ShieldCheck className="w-6 h-6" />
                        </div>
                        <h2 className="font-display font-black text-2xl text-slate-900 dark:text-white uppercase tracking-tight">Privacy Policy</h2>
                    </div>

                    <div className="space-y-4 text-slate-700 dark:text-slate-300 font-bold text-sm leading-relaxed max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                        <h3 className="font-display font-black text-base text-slate-900 dark:text-white uppercase">1. Information We Collect</h3>
                        <p>
                            We collect personal information that you provide to us when placing an order, including your full name, shipping address, email address, and payment metadata. We also temporarily process the pet images you upload to generate custom stickers.
                        </p>

                        <h3 className="font-display font-black text-base text-slate-900 dark:text-white uppercase">2. How We Use Your Images</h3>
                        <p>
                            Uploaded pet photos are sent securely to our image processing backend and the Google Gemini API to generate stylized sticker outputs. We store the generated stickers in Firebase Storage to display your order history and fulfill your sticker prints. Your original uploaded photo is not used for any other purpose and is deleted after sticker generation.
                        </p>

                        <h3 className="font-display font-black text-base text-slate-900 dark:text-white uppercase">3. Data Sharing & Security</h3>
                        <p>
                            We do not sell, rent, or trade your personal data. We share necessary shipping information with our print fulfillment partners to produce and ship your stickers. Payments are processed securely via Stripe, and we do not store your raw credit card numbers.
                        </p>

                        <h3 className="font-display font-black text-base text-slate-900 dark:text-white uppercase">4. Cookies and Analytics</h3>
                        <p>
                            We use essential cookies to maintain checkout sessions. We may use analytics tools to understand site performance and user flows to improve the PawPeel experience.
                        </p>

                        <h3 className="font-display font-black text-base text-slate-900 dark:text-white uppercase">5. Your Rights</h3>
                        <p>
                            You have the right to request access to, correction of, or deletion of your personal information (such as your order history or address details) by contacting support at official@updates.pawpeel.com.
                        </p>
                    </div>
                </div>

                {/* Terms of Service */}
                <div className="bg-white dark:bg-slate-800 border-4 border-black rounded-custom p-6 shadow-hard relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-2 bg-secondary"></div>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-12 h-12 bg-secondary border-4 border-black rounded-xl flex items-center justify-center rotate-3 text-black">
                            <Scale className="w-6 h-6" />
                        </div>
                        <h2 className="font-display font-black text-2xl text-slate-900 dark:text-white uppercase tracking-tight">Terms of Service</h2>
                    </div>

                    <div className="space-y-4 text-slate-700 dark:text-slate-300 font-bold text-sm leading-relaxed max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                        <h3 className="font-display font-black text-base text-slate-900 dark:text-white uppercase">1. Agreement to Terms</h3>
                        <p>
                            By accessing and using PawPeel, you agree to comply with and be bound by these Terms of Service. If you do not agree, please do not use our services.
                        </p>

                        <h3 className="font-display font-black text-base text-slate-900 dark:text-white uppercase">2. Order and Image Submission</h3>
                        <p>
                            You represent and warrant that you own or have the necessary rights to use and submit any photos of pets you upload to PawPeel. You agree not to upload any offensive, copyrighted, or malicious materials.
                        </p>

                        <h3 className="font-display font-black text-base text-slate-900 dark:text-white uppercase">3. Custom Products & Printing</h3>
                        <p>
                            Due to the highly customized nature of our products, PawPeel stickers are printed specifically for you. Color matching may vary slightly due to screen resolutions and printing processes. We use premium weatherproof vinyl designed for water bottles, laptops, and more.
                        </p>

                        <h3 className="font-display font-black text-base text-slate-900 dark:text-white uppercase">4. Payments & Billing</h3>
                        <p>
                            All payments are handled securely through Stripe. You agree to provide accurate and complete shipping and billing information. If a payment is declined or disputed, we reserve the right to cancel the order.
                        </p>

                        <h3 className="font-display font-black text-base text-slate-900 dark:text-white uppercase">5. Limitation of Liability</h3>
                        <p>
                            PawPeel is provided "as is" without warranties of any kind. Under no circumstances shall PawPeel or its team be liable for direct, indirect, incidental, or consequential damages resulting from the use or inability to use our products.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PrivacyTermsPage;
