import React from 'react';
import { Truck, RotateCcw } from 'lucide-react';

const RefundShippingPage = () => {
    return (
        <div className="max-w-4xl mx-auto px-4 py-8 pt-28 relative z-10">
            {/* Header */}
            <div className="text-center mb-12">
                <div className="inline-block px-5 py-2 rounded-full bg-accent border-4 border-black font-display font-black text-black text-sm uppercase tracking-widest mb-6 -rotate-1 shadow-hard">
                    SHOP POLICIES
                </div>
                <h1 className="font-display text-5xl font-black tracking-tight text-slate-900 dark:text-white mb-4">
                    Refund & <span className="bg-secondary text-slate-900 px-3 py-1 border-4 border-black inline-block -rotate-1 shadow-hard">Shipping</span>
                </h1>
                <p className="text-lg text-slate-600 dark:text-slate-300 font-bold max-w-xl mx-auto">
                    Understand how we ship your custom pet stickers and our refund processes.
                </p>
            </div>

            <div className="grid md:grid-cols-2 gap-8 mb-12">
                {/* Shipping Policy */}
                <div className="bg-white dark:bg-slate-800 border-4 border-black rounded-custom p-6 shadow-hard relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-2 bg-primary"></div>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-12 h-12 bg-primary border-4 border-black rounded-xl flex items-center justify-center -rotate-3 text-white">
                            <Truck className="w-6 h-6" />
                        </div>
                        <h2 className="font-display font-black text-2xl text-slate-900 dark:text-white uppercase tracking-tight">Shipping Policy</h2>
                    </div>

                    <div className="space-y-4 text-slate-700 dark:text-slate-300 font-bold text-sm leading-relaxed">
                        <h3 className="font-display font-black text-base text-slate-900 dark:text-white uppercase">1. Processing & Print Times</h3>
                        <p>
                            All stickers are custom-made to order. Once your order is processed, production (printing, die-cutting, and inspection) takes 1–3 business days.
                        </p>

                        <h3 className="font-display font-black text-base text-slate-900 dark:text-white uppercase">2. Domestic Shipping Options (US)</h3>
                        <p>
                            We ship within the United States by standard letter mail. Shipping is $2.99 for one sheet and free for 3- or 5-sheet bundles.
                        </p>
                        <p>Estimated transit is 5–7 business days after production. Delivery dates are estimates. Express and overnight delivery are not offered.</p>

                        <h3 className="font-display font-black text-base text-slate-900 dark:text-white uppercase">3. Tracking Your Order</h3>
                        <p>
                            As soon as your order has been packed and handed to the carrier, we will mark it as shipped and you will receive a shipping confirmation email. Letter-Track sends email updates when postal tracking events are available. Letter tracking is not an individual package delivery scan.
                        </p>

                        <h3 className="font-display font-black text-base text-slate-900 dark:text-white uppercase">4. Shipping Address Changes</h3>
                        <p>
                            Because we print and ship quickly, please double-check your shipping address during checkout. Contact us immediately at official@updates.pawpeel.com if you make an error; we cannot guarantee changes once processing begins.
                        </p>
                    </div>
                </div>

                {/* Refund & Return Policy */}
                <div className="bg-white dark:bg-slate-800 border-4 border-black rounded-custom p-6 shadow-hard relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-2 bg-kawaii"></div>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-12 h-12 bg-kawaii border-4 border-black rounded-xl flex items-center justify-center rotate-3 text-white">
                            <RotateCcw className="w-6 h-6" />
                        </div>
                        <h2 className="font-display font-black text-2xl text-slate-900 dark:text-white uppercase tracking-tight">Refund & Returns</h2>
                    </div>

                    <div className="space-y-4 text-slate-700 dark:text-slate-300 font-bold text-sm leading-relaxed">
                        <h3 className="font-display font-black text-base text-slate-900 dark:text-white uppercase">1. Custom Products Policy</h3>
                        <p>
                            Since each sticker features your unique pet and custom styles, we cannot accept returns or offer refunds for change-of-mind purchases. Please review your customized sticker design preview carefully before confirming checkout.
                        </p>

                        <h3 className="font-display font-black text-base text-slate-900 dark:text-white uppercase">2. Damaged or Defective Items</h3>
                        <p>
                            If your stickers arrive damaged, cut incorrectly, or contain printing defects, we want to make it right! Send a photo of the stickers and your order number to official@updates.pawpeel.com within 14 days of delivery. We will issue a free replacement print or a full refund.
                        </p>

                        <h3 className="font-display font-black text-base text-slate-900 dark:text-white uppercase">3. Order Cancellations</h3>
                        <p>
                            You may cancel your order for a full refund within 1 hour of placing it. After 1 hour, your custom sticker enters our automated production and printing queue, and cancellations are no longer possible.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default RefundShippingPage;
