import React, { useState, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, CreditCard, Truck, Shield, Plus, Minus, Loader2, PartyPopper } from 'lucide-react'
import { processOrder } from '../services/mockApi'
import Confetti from 'react-confetti'
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import { getApiUrl } from '../services/apiConfig';
import { getTrackingData, getPromoDiscountRate } from '../utils/tracking';


let cachedStripePromise = null;

// Custom hook to track window size for full-screen confetti
function useWindowSize() {
  const [windowSize, setWindowSize] = useState({
    width: typeof window !== 'undefined' ? window.innerWidth : 1200,
    height: typeof window !== 'undefined' ? window.innerHeight : 800
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    const handleResize = () => {
      setWindowSize({
        width: window.innerWidth,
        height: window.innerHeight
      });
    };

    window.addEventListener('resize', handleResize);
    handleResize(); // Call initially

    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return windowSize;
}


const CheckoutFlowInner = ({
  onBack,
  uploadedImage,
  selectedStyle,
  customization,
  firebaseUrl,
  quantities,
  setQuantities,
  totalQuantity,
  subtotalBeforeDiscount,
  shipping,
  setShipping,
  total,
  subtotal,
  discountAmount,
  discountPercent,
  shippingPrice,
  sizes,
  shippingOptions,
  appliedPromo,
  setAppliedPromo,
  promoCodeInput,
  setPromoCodeInput,
  promoError,
  setPromoError,
  isPromoApplied
}) => {
  const [isProcessing, setIsProcessing] = useState(false)
  const [orderComplete, setOrderComplete] = useState(null)
  const { width, height } = useWindowSize()
  const [shippingDetails, setShippingDetails] = useState({
    fullName: '',
    address: '',
    address2: '',
    city: '',
    state: '',
    zip: '',
    email: ''
  })
  
  const getAdvancedMatchingData = (details) => {
    if (!details) return {};
    const nameParts = (details.fullName || '').trim().split(/\s+/);
    const fn = nameParts[0]?.toLowerCase() || '';
    const ln = nameParts.slice(1).join(' ')?.toLowerCase() || '';
    const em = (details.email || '').trim().toLowerCase();
    const ct = (details.city || '').trim().toLowerCase().replace(/\s+/g, '');
    const st = (details.state || '').trim().toLowerCase();
    const zp = (details.zip || '').trim().toLowerCase();

    const userData = {};
    if (em) userData.em = em;
    if (fn) userData.fn = fn;
    if (ln) userData.ln = ln;
    if (ct) userData.ct = ct;
    if (st) userData.st = st;
    if (zp) userData.zp = zp;
    return userData;
  };

  useEffect(() => {
    const userData = getAdvancedMatchingData(shippingDetails);
    if (window.ttq && total) {
      if (shippingDetails.email) {
        window.ttq.identify({
          email: shippingDetails.email.trim().toLowerCase()
        });
      }
      window.ttq.track('InitiateCheckout', {
        value: Number(total.toFixed(2)),
        currency: 'USD',
        content_id: 'custom_stickers',
        content_type: 'product_group'
      });
    }
    if (window.fbq && total) {
      if (Object.keys(userData).length > 0) {
        window.fbq('init', '1314776403753236', userData);
      }
      window.fbq('track', 'InitiateCheckout', {
        value: Number(total.toFixed(2)),
        currency: 'USD',
        content_ids: ['custom_stickers'],
        content_type: 'product_group'
      });
    }
  }, [total]);

  const stripe = useStripe();
  const elements = useElements();

  const handleInputChange = (e) => {
    const { name, value } = e.target
    setShippingDetails(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const isFormValid = 
    shippingDetails.fullName.trim() !== '' &&
    shippingDetails.email.trim() !== '' &&
    shippingDetails.address.trim() !== '' &&
    shippingDetails.city.trim() !== '' &&
    shippingDetails.state.trim() !== '' &&
    shippingDetails.zip.trim() !== ''

  const handleQuantityChange = (sizeId, change) => {
    setQuantities(prev => {
      const newQty = Math.max(0, prev[sizeId] + change);
      const otherSizesQty = Object.entries(prev)
        .filter(([id]) => id !== sizeId)
        .reduce((sum, [_, qty]) => sum + qty, 0);

      // Ensure at least one item remains across all sizes
      if (newQty === 0 && otherSizesQty === 0) {
        return prev;
      }

      return {
        ...prev,
        [sizeId]: newQty
      };
    });
  }

  const handleCheckout = async () => {
    if (!stripe || !elements) {
      return;
    }

    setIsProcessing(true)

    // Confirm validation in Elements (submits form)
    const { error: submitError } = await elements.submit();
    if (submitError) {
      console.error("Stripe submit error:", submitError);
      setIsProcessing(false);
      return;
    }

    // Convert quantities to items array
    const items = Object.entries(quantities)
      .filter(([_, qty]) => qty > 0)
      .map(([sz, qty]) => ({ size: sz, quantity: qty }));

    // Call backend to create the PaymentIntent (this generates ORD-xxxxx and clientSecret)
    let clientSecret = '';
    let orderId = '';
    const trackingData = getTrackingData();
    try {
      const response = await fetch(getApiUrl('/create-payment-intent'), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          total: total,
          shipping: shippingDetails,
          items: items,
          imageUrl: firebaseUrl,
          promoCode: appliedPromo,
          referralSource: trackingData.referralSource || null,
          utmData: trackingData.utmData || null
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      
      const data = await response.json();
      if (data.error) {
        throw new Error(data.error);
      }
      clientSecret = data.clientSecret;
      orderId = data.orderId;
    } catch (err) {
      console.error("Failed to create payment intent:", err);
      setIsProcessing(false);
      alert("Error setting up payment: " + err.message);
      return;
    }

    // Confirm Payment with Stripe
    if (!clientSecret || clientSecret === 'pi_123_secret_456') {
      console.log('Skipping Stripe confirmPayment due to dummy test secret');
    } else {
      const { error } = await stripe.confirmPayment({
        elements,
        clientSecret: clientSecret,
        confirmParams: {
          return_url: window.location.href,
        },
        redirect: 'if_required'
      });

      if (error) {
        console.error("Payment failed:", error);
        setIsProcessing(false);
        return;
      }
    }

    // Save order in backend (client-side fallback/confirmation)
    const result = await processOrder({
      orderId: orderId,
      items: items,
      shipping: shippingDetails,
      total: total,
      imageUrl: firebaseUrl,
      promoCode: appliedPromo,
      referralSource: trackingData.referralSource || null,
      utmData: trackingData.utmData || null
    })

    const userData = getAdvancedMatchingData(shippingDetails);

    if (window.ttq) {
      if (shippingDetails.email) {
        window.ttq.identify({
          email: shippingDetails.email.trim().toLowerCase(),
          external_id: orderId
        });
      }
      window.ttq.track('CompletePayment', {
        value: Number(total.toFixed(2)),
        currency: 'USD',
        content_type: 'product',
        content_id: orderId,
        quantity: items.reduce((sum, item) => sum + item.quantity, 0)
      });
    }

    if (window.fbq) {
      if (Object.keys(userData).length > 0) {
        window.fbq('init', '1314776403753236', userData);
      }
      window.fbq('track', 'Purchase', {
        value: Number(total.toFixed(2)),
        currency: 'USD',
        content_type: 'product',
        content_ids: [orderId],
        num_items: items.reduce((sum, item) => sum + item.quantity, 0)
      });
    }

    setIsProcessing(false)
    setOrderComplete(result)
  }

  if (orderComplete) {
    return (
      <div className="text-center py-12 space-y-6 animate-slide-up">
        {createPortal(
          <Confetti
            width={width}
            height={height}
            recycle={false}
            numberOfPieces={500}
            gravity={0.15}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              width: '100vw',
              height: '100vh',
              zIndex: 9999,
              pointerEvents: 'none'
            }}
          />,
          document.body
        )}
        <div className="w-24 h-24 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
          <PartyPopper className="w-12 h-12 text-green-600 dark:text-green-400" />
        </div>
        <h2 className="text-4xl font-display font-black text-slate-900 dark:text-white uppercase">
          Order Confirmed!
        </h2>
        <p className="text-xl text-slate-600 dark:text-slate-300 font-medium max-w-md mx-auto">
          Thank you for your order, {shippingDetails.fullName.split(' ')[0]}! We've sent a confirmation email to {shippingDetails.email}.
          <br /><span className="text-sm opacity-80">(Please also check your spam folder just in case!)</span>
        </p>
        <div className="bg-slate-100 dark:bg-slate-800 p-6 rounded-xl border-dashed border-4 border-slate-300 dark:border-slate-600 inline-block mt-4">
          <p className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-1">Order Number</p>
          <p className="text-3xl font-display font-black text-slate-900 dark:text-white">{orderComplete.orderId}</p>
        </div>
        <div className="pt-8">
          <button
            onClick={() => window.location.reload()}
            className="btn-primary text-lg px-8 py-3"
          >
            Make Another Sticker
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="text-center">
        <h2 className="text-4xl font-display font-black text-slate-900 dark:text-white mb-2 uppercase tracking-tight">
          Checkout
        </h2>
        <p className="text-slate-600 dark:text-slate-300 text-lg font-medium">
          Almost done! Review your order and choose shipping
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        {/* Order Summary */}
        <div className="space-y-6">
          <div>
            <h3 className="text-xl font-display font-black text-slate-900 dark:text-white uppercase mb-4">Order Summary</h3>

            <div className="bg-white dark:bg-slate-700 rounded-sticker border-4 border-black shadow-hard p-4 sm:p-6 space-y-4">
              <div className="flex items-center space-x-4">
                {uploadedImage && (
                  <div className="w-20 h-20 rounded-xl border-4 border-black overflow-hidden bg-slate-100 flex-shrink-0">
                    <img
                      src={uploadedImage}
                      alt="Your sticker"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="flex-1">
                  <h4 className="font-display font-bold text-xl text-slate-900 dark:text-white mb-2">{selectedStyle?.name} Sticker</h4>
                  <div className="space-y-1.5">
                    {sizes.map(size => {
                      const qty = quantities[size.id];
                      if (qty === 0) return null;
                      return (
                        <div key={size.id} className="flex justify-between items-center text-sm font-bold text-slate-700 dark:text-slate-300">
                          <span className="bg-slate-100 dark:bg-slate-600 px-2 py-0.5 rounded-md text-xs border border-slate-300 dark:border-slate-500">
                            {qty}x {size.name} ({size.size})
                          </span>
                          <span>${(size.price * qty).toFixed(2)}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>

              <div className="border-t-2 border-dashed border-slate-300 dark:border-slate-600 pt-4">
                <div className="flex justify-between text-sm font-bold text-slate-600 dark:text-slate-300 mb-1">
                  <span>Base price subtotal</span>
                  <span>${subtotalBeforeDiscount.toFixed(2)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-sm font-bold text-green-600 dark:text-green-400 mb-1">
                    <span>Bundle Discount ({(discountPercent * 100).toFixed(0)}%)</span>
                    <span>-${discountAmount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between font-display font-black text-xl pt-2 border-t-2 border-slate-200 dark:border-slate-600 mt-2 text-slate-900 dark:text-white">
                  <span>Subtotal</span>
                  <span>${subtotal.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Quantity */}
          <div>
            <h3 className="text-xl font-display font-black text-slate-900 dark:text-white uppercase mb-4">Choose Quantities</h3>
            
            <div className="flex flex-col gap-5">
              <div className="space-y-3">
                {sizes.map((size) => {
                  const qty = quantities[size.id];
                  const isPrimary = customization.size === size.id;
                  
                  return (
                    <div 
                      key={size.id}
                      className={`p-4 rounded-xl border-4 flex items-center justify-between transition-all ${
                        qty > 0 
                          ? 'border-black bg-white dark:bg-slate-700 shadow-hard' 
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-display font-black text-lg text-slate-900 dark:text-white">{size.name}</span>
                          {isPrimary && (
                            <span className="bg-primary text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-full border border-black">
                              Selected Size
                            </span>
                          )}
                        </div>
                        <div className="text-sm font-bold text-slate-500">{size.size} • ${size.price.toFixed(2)} each</div>
                      </div>
                      
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => handleQuantityChange(size.id, -1)}
                          className="w-10 h-10 rounded-full border-2 border-black bg-white dark:bg-slate-700 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-600 shadow-sm active:translate-y-[1px] transition-all"
                        >
                          <Minus className="w-4 h-4 font-bold" />
                        </button>
                        <span className="text-xl font-display font-black w-8 text-center text-slate-900 dark:text-white">{qty}</span>
                        <button
                          onClick={() => handleQuantityChange(size.id, 1)}
                          className="w-10 h-10 rounded-full border-2 border-black bg-white dark:bg-slate-700 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-600 shadow-sm active:translate-y-[1px] transition-all"
                        >
                          <Plus className="w-4 h-4 font-bold" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bundle Savings Status */}
              <div className="bg-amber-50 dark:bg-slate-800/40 border-4 border-black p-4 rounded-xl shadow-hard flex flex-col gap-2">
                <div className="flex items-center flex-wrap gap-2">
                  <span className="font-display font-black text-slate-900 dark:text-white text-sm uppercase">Bundle Savings Status:</span>
                  {totalQuantity === 1 && (
                    <div className="bg-secondary px-3 py-1 rounded-full border-2 border-black text-xs font-black uppercase rotate-1">
                      Buy 2+ Save More
                    </div>
                  )}
                  {totalQuantity === 2 && (
                    <div className="bg-green-300 px-3 py-1 rounded-full border-2 border-black text-xs font-black uppercase rotate-1">
                      5% OFF APPLIED!
                    </div>
                  )}
                  {totalQuantity >= 3 && totalQuantity < 5 && (
                    <div className="bg-green-400 px-3 py-1 rounded-full border-2 border-black text-xs font-black uppercase rotate-1">
                      15% OFF APPLIED!
                    </div>
                  )}
                  {totalQuantity >= 5 && totalQuantity < 10 && (
                    <div className="bg-green-500 text-white px-3 py-1 rounded-full border-2 border-black text-xs font-black uppercase rotate-1">
                      25% OFF APPLIED!
                    </div>
                  )}
                  {totalQuantity >= 10 && (
                    <div className="bg-primary text-white px-3 py-1 rounded-full border-2 border-black text-xs font-black uppercase rotate-1 animate-bounce">
                      35% OFF MAX SAVINGS!
                    </div>
                  )}
                </div>
                <p className="text-xs font-bold text-slate-600 dark:text-slate-400">
                  {totalQuantity === 1 && "Add 1 more sticker (any size) to unlock a 5% discount!"}
                  {totalQuantity === 2 && "Add 1 more sticker (any size) to step up to a 15% discount!"}
                  {totalQuantity >= 3 && totalQuantity < 5 && `Add ${5 - totalQuantity} more sticker(s) to unlock a 25% discount!`}
                  {totalQuantity >= 5 && totalQuantity < 10 && `Add ${10 - totalQuantity} more sticker(s) to unlock the ultimate 35% discount!`}
                  {totalQuantity >= 10 && "Wow! You've unlocked the highest possible bundle discount of 35%!"}
                </p>
              </div>

              {/* Bundle Shortcuts */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button 
                  onClick={() => {
                    const primary = customization.size || 'medium';
                    setQuantities({
                      small: primary === 'small' ? 2 : 0,
                      medium: primary === 'medium' ? 2 : 0,
                      large: primary === 'large' ? 2 : 0
                    });
                  }}
                  className={`flex sm:flex-col items-center justify-between sm:justify-center p-3 rounded-xl border-4 transition-all cursor-pointer ${totalQuantity === 2 ? 'border-black bg-white dark:bg-slate-700 shadow-hard -translate-y-1' : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-black hover:-translate-y-1'}`}
                >
                  <span className="font-display font-black text-lg text-slate-900 dark:text-white">2 Pack</span>
                  <span className="text-xs font-bold text-green-600 dark:text-green-400 sm:mt-1">Save 10%</span>
                </button>
                <button 
                  onClick={() => {
                    const primary = customization.size || 'medium';
                    setQuantities({
                      small: primary === 'small' ? 3 : 0,
                      medium: primary === 'medium' ? 3 : 0,
                      large: primary === 'large' ? 3 : 0
                    });
                  }}
                  className={`flex sm:flex-col items-center justify-between sm:justify-center p-3 rounded-xl border-4 transition-all cursor-pointer relative overflow-hidden ${totalQuantity === 3 ? 'border-black bg-white dark:bg-slate-700 shadow-hard -translate-y-1' : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-black hover:-translate-y-1'}`}
                >
                  <div className="hidden sm:block absolute top-0 right-0 bg-secondary text-black text-[9px] font-black uppercase px-2 py-0.5 rounded-bl-lg border-b-2 border-l-2 border-black">
                    Popular
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-display font-black text-lg text-slate-900 dark:text-white">3 Pack</span>
                    <span className="bg-secondary text-black text-[9px] font-black uppercase px-2 py-0.5 rounded-md border-2 border-black sm:hidden">
                      Popular
                    </span>
                  </div>
                  <span className="text-xs font-bold text-green-600 dark:text-green-400 sm:mt-1">Save 15%</span>
                </button>
                <button 
                  onClick={() => {
                    const primary = customization.size || 'medium';
                    setQuantities({
                      small: primary === 'small' ? 5 : 0,
                      medium: primary === 'medium' ? 5 : 0,
                      large: primary === 'large' ? 5 : 0
                    });
                  }}
                  className={`flex sm:flex-col items-center justify-between sm:justify-center p-3 rounded-xl border-4 transition-all cursor-pointer relative overflow-hidden ${totalQuantity === 5 ? 'border-black bg-primary/10 shadow-hard -translate-y-1' : 'border-slate-200 dark:border-slate-700 bg-primary/5 hover:bg-primary/10 hover:border-black hover:-translate-y-1'}`}
                >
                  <div className="hidden sm:block absolute top-0 right-0 bg-primary text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-bl-lg border-b-2 border-l-2 border-black">
                    Best Deal
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-display font-black text-lg text-slate-900 dark:text-white">5 Pack</span>
                    <span className="bg-primary text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-md border-2 border-black sm:hidden">
                      Best Deal
                    </span>
                  </div>
                  <span className="text-xs font-bold text-green-600 dark:text-green-400 sm:mt-1">Save 25%</span>
                </button>
              </div>
            </div>
          </div>


        </div>

        {/* Shipping & Payment */}
        <div className="space-y-8">
          {/* Shipping Details Form */}
          <div>
            <div className="flex items-center space-x-2 mb-4">
              <h3 className="text-xl font-display font-black text-slate-900 dark:text-white uppercase">Shipping Details</h3>
            </div>
            <div className="space-y-4">
              <input
                type="text"
                name="fullName"
                placeholder="Full Name"
                value={shippingDetails.fullName}
                onChange={handleInputChange}
                className="w-full p-4 rounded-xl border-4 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold focus:border-black focus:outline-none transition-colors"
              />
              <input
                type="email"
                name="email"
                placeholder="Email Address"
                value={shippingDetails.email}
                onChange={handleInputChange}
                className="w-full p-4 rounded-xl border-4 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold focus:border-black focus:outline-none transition-colors"
              />
              <input
                type="text"
                name="address"
                placeholder="Street Address"
                value={shippingDetails.address}
                onChange={handleInputChange}
                className="w-full p-4 rounded-xl border-4 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold focus:border-black focus:outline-none transition-colors"
              />
              <input
                type="text"
                name="address2"
                placeholder="Apartment, Suite, Unit, etc. (Optional)"
                value={shippingDetails.address2}
                onChange={handleInputChange}
                className="w-full p-4 rounded-xl border-4 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold focus:border-black focus:outline-none transition-colors"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  type="text"
                  name="city"
                  placeholder="City"
                  value={shippingDetails.city}
                  onChange={handleInputChange}
                  className="col-span-1 p-4 rounded-xl border-4 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold focus:border-black focus:outline-none transition-colors"
                />
                <input
                  type="text"
                  name="state"
                  placeholder="State / Prov"
                  value={shippingDetails.state}
                  onChange={handleInputChange}
                  className="col-span-1 p-4 rounded-xl border-4 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold focus:border-black focus:outline-none transition-colors"
                />
                <input
                  type="text"
                  name="zip"
                  placeholder="ZIP / Postal"
                  value={shippingDetails.zip}
                  onChange={handleInputChange}
                  className="col-span-1 p-4 rounded-xl border-4 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold focus:border-black focus:outline-none transition-colors"
                />
              </div>
            </div>
          </div>

          {/* Shipping Method */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-2">
              <div className="flex items-center space-x-2">
                <Truck className="w-6 h-6 text-slate-900 dark:text-white" />
                <h3 className="text-xl font-display font-black text-slate-900 dark:text-white uppercase">Shipping</h3>
              </div>
              {subtotal < 15 ? (
                <div className="text-sm font-bold text-amber-600 dark:text-amber-500 bg-amber-50 dark:bg-amber-900/30 px-3 py-1.5 rounded-lg border-2 border-amber-200 dark:border-amber-800">
                  Add ${(15 - subtotal).toFixed(2)} more for <span className="uppercase text-amber-700 dark:text-amber-400 font-black">Free Standard Shipping!</span>
                </div>
              ) : (
                <div className="text-sm font-bold text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/30 px-3 py-1.5 rounded-lg border-2 border-green-200 dark:border-green-800">
                  You qualify for <span className="uppercase text-green-700 dark:text-green-300 font-black">Free Standard Shipping! 🎉</span>
                </div>
              )}
            </div>
            <div className="space-y-3">
              {shippingOptions.map((shippingOption) => (
                <button
                  key={shippingOption.id}
                  onClick={() => setShipping(shippingOption.id)}
                  className={`
                    w-full p-4 rounded-xl border-4 text-left transition-all relative
                    ${shipping === shippingOption.id
                      ? 'border-black bg-white dark:bg-slate-700 shadow-hard z-10'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-black'
                    }
                  `}
                >
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                      <div className={`w-6 h-6 rounded-full border-2 border-black flex items-center justify-center ${shipping === shippingOption.id ? 'bg-primary' : 'bg-transparent'}`}>
                        {shipping === shippingOption.id && <div className="w-2 h-2 bg-white rounded-full"></div>}
                      </div>
                      <div>
                        <div className="font-display font-bold text-slate-900 dark:text-white">{shippingOption.name}</div>
                        <div className="text-sm font-medium text-slate-500">{shippingOption.time}</div>
                      </div>
                    </div>
                    <div className="text-sm font-black text-slate-900 dark:text-white">
                      {shippingOption.price === 0 ? <span className="text-green-600 dark:text-green-400">FREE</span> : `$${shippingOption.price.toFixed(2)}`}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Promo Code Input */}
          <div className="bg-white dark:bg-slate-800 rounded-custom p-4 sm:p-6 border-4 border-black shadow-hard">
            <h3 className="text-lg font-display font-black text-slate-900 dark:text-white mb-3 uppercase">Promo Code</h3>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                placeholder="Enter promo code"
                value={promoCodeInput}
                onChange={(e) => setPromoCodeInput(e.target.value)}
                disabled={isPromoApplied}
                className="flex-1 p-3 rounded-xl border-4 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold focus:border-black focus:outline-none transition-colors"
              />
              {!isPromoApplied ? (
                <button
                  type="button"
                  onClick={() => {
                    const code = promoCodeInput.trim().toUpperCase();
                    const rate = getPromoDiscountRate(code);
                    if (code === 'PAWTEST' || rate > 0) {
                      setAppliedPromo(code);
                      setPromoError('');
                    } else if (code) {
                      setPromoError('Invalid promo code');
                    } else {
                      setPromoError('Please enter a code');
                    }
                  }}
                  className="bg-black text-white px-5 py-3 rounded-xl font-display font-black border-4 border-black shadow-[4px_4px_0_0_#000] active:translate-y-1 active:shadow-none hover:bg-slate-800 transition-all uppercase text-sm"
                >
                  Apply
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAppliedPromo('');
                    setPromoCodeInput('');
                    setPromoError('');
                  }}
                  className="bg-red-500 text-white px-5 py-3 rounded-xl font-display font-black border-4 border-black shadow-[4px_4px_0_0_#000] active:translate-y-1 active:shadow-none hover:bg-red-600 transition-all uppercase text-sm"
                >
                  Remove
                </button>
              )}
            </div>
            {promoError && (
              <p className="text-red-500 font-bold text-sm mt-2">{promoError}</p>
            )}
            {isPromoApplied && (
              <p className="text-green-600 font-bold text-sm mt-2">
                {appliedPromo.toUpperCase() === 'PAWTEST'
                  ? 'Promo code applied: $0.50 test pricing active!'
                  : `Promo code ${appliedPromo.toUpperCase()} applied (${Math.round(getPromoDiscountRate(appliedPromo) * 100)}% discount)!`}
              </p>
            )}
          </div>

          {/* Order Total */}
          <div className="bg-secondary rounded-custom p-4 sm:p-8 border-4 border-black shadow-hard relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-full bg-dots opacity-10 pointer-events-none"></div>
            <h3 className="text-xl font-display font-black text-slate-900 mb-4 uppercase relative z-10">Total</h3>
            <div className="space-y-2 relative z-10">
              <div className="flex justify-between font-bold text-slate-700">
                <span>Subtotal</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-bold text-slate-700">
                <span>Shipping</span>
                <span>{shippingPrice === 0 ? <span className="text-green-600 font-black">FREE</span> : `$${shippingPrice.toFixed(2)}`}</span>
              </div>
              {isPromoApplied && (
                <div className="flex justify-between font-bold text-green-700">
                  <span>
                    Promo Code ({appliedPromo.toUpperCase()}
                    {appliedPromo.toUpperCase() === 'PAWTEST' ? '' : ` - ${Math.round(getPromoDiscountRate(appliedPromo) * 100)}% OFF`})
                  </span>
                  <span>
                    -${(appliedPromo.toUpperCase() === 'PAWTEST' 
                      ? ((subtotal + shippingPrice) - 0.50) 
                      : (subtotal * getPromoDiscountRate(appliedPromo))).toFixed(2)}
                  </span>
                </div>
              )}
              <div className="border-t-2 border-black pt-4 flex justify-between text-2xl sm:text-3xl font-display font-black text-slate-900 mt-4">
                <span>Total</span>
                <span>${total.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Trust Badges */}
          <div className="text-center">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-400 bg-slate-100 dark:bg-slate-800 px-4 py-2 rounded-full">
              <Shield className="w-4 h-4 text-slate-400" />
              <span>Secure Checkout • SSL Encrypted</span>
            </div>
          </div>
          
          {/* Stripe Payment Element */}
          <div className="bg-white dark:bg-slate-700 p-4 sm:p-6 rounded-xl border-4 border-slate-200 dark:border-slate-600">
            <h3 className="text-xl font-display font-black text-slate-900 dark:text-white uppercase mb-4">Payment Info</h3>
            <PaymentElement />
          </div>

        </div>
      </div>

      <div className="flex items-center justify-between pt-6 border-t-4 border-slate-100 dark:border-slate-800">
        <button
          onClick={onBack}
          className="btn-secondary flex items-center gap-2"
        >
          <ArrowLeft className="w-5 h-5" />
          Back
        </button>

        <button
          onClick={handleCheckout}
          disabled={!isFormValid || isProcessing}
          className={`
            btn-primary flex items-center text-lg sm:text-xl px-6 sm:px-10 py-4 sm:py-5 shadow-[8px_8px_0_0_#000]
            ${isFormValid && !isProcessing
              ? 'hover:shadow-[10px_10px_0_0_#000] active:shadow-none active:translate-y-2'
              : 'opacity-50 cursor-not-allowed shadow-none'
            }
          `}
        >
          {isProcessing ? (
            <>
              <Loader2 className="w-6 h-6 mr-3 animate-spin" />
              Processing...
            </>
          ) : (
            <>
              <CreditCard className="w-6 h-6 mr-3" />
              Pay ${total.toFixed(2)}
            </>
          )}
        </button>
      </div>
    </div>
  )
}

const CheckoutFlow = (props) => {
  const [quantities, setQuantities] = useState({
    small: props.customization.size === 'small' ? 1 : 0,
    medium: props.customization.size === 'medium' ? 1 : 0,
    large: props.customization.size === 'large' ? 1 : 0
  })
  const [shipping, setShipping] = useState('standard')
  const [stripePromise, setStripePromise] = useState(() => cachedStripePromise)
  const [keyError, setKeyError] = useState(null)

  useEffect(() => {
    const primarySize = props.customization.size || 'medium';
    setQuantities(prev => {
      if (prev[primarySize] > 0) return prev;
      return {
        ...prev,
        [primarySize]: 1
      };
    });
  }, [props.customization.size]);

  useEffect(() => {
    if (stripePromise) return;

    // 1. Fetch dynamically from backend config first to get live key in production
    const apiUrl = getApiUrl('/stripe-key');
    fetch(apiUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (data.publishableKey && data.publishableKey !== 'pk_test_dummy') {
          const promise = loadStripe(data.publishableKey);
          cachedStripePromise = promise;
          setStripePromise(promise);
        } else {
          throw new Error('No valid Stripe key from backend');
        }
      })
      .catch((backendErr) => {
        console.log("Backend Stripe key fetch failed, checking local env fallback:", backendErr.message);
        
        // 2. Fall back to build-time VITE_STRIPE_PUBLIC_KEY
        const envKey = import.meta.env.VITE_STRIPE_PUBLIC_KEY;
        if (envKey && envKey !== 'pk_test_dummy') {
          const promise = loadStripe(envKey);
          cachedStripePromise = promise;
          setStripePromise(promise);
        } else {
          console.error("Failed to load Stripe configuration from backend and no build fallback key is configured:", backendErr);
          setKeyError('Stripe publishable key is not configured.');
        }
      });
  }, [stripePromise]);

  const sizes = [
    { id: 'small', name: 'Small', size: '3" × 3"', price: 7.99 },
    { id: 'medium', name: 'Medium', size: '4" × 4"', price: 8.99 },
    { id: 'large', name: 'Large', size: '5.5" × 5.5"', price: 11.99 }
  ]

  const getDiscountPercent = (qty) => {
    if (qty >= 10) return 0.35;
    if (qty >= 5) return 0.25;
    if (qty >= 3) return 0.15;
    if (qty >= 2) return 0.10;
    return 0;
  }

  const totalQuantity = quantities.small + quantities.medium + quantities.large
  
  const discountPercent = getDiscountPercent(totalQuantity)
  const subtotalBeforeDiscount = 
    (quantities.small * 7.99) +
    (quantities.medium * 8.99) +
    (quantities.large * 11.99)
  const discountAmount = subtotalBeforeDiscount * discountPercent
  const subtotal = subtotalBeforeDiscount - discountAmount

  const shippingOptions = [
    { id: 'standard', name: 'Standard', time: '5-7 business days', price: subtotal >= 15 ? 0 : 4.29 },
    { id: 'express', name: 'Express', time: '2-3 business days', price: 7.99 },
    { id: 'overnight', name: 'Overnight', time: 'Next business day', price: 15.99 }
  ]
  const shippingPrice = shippingOptions.find(s => s.id === shipping)?.price ?? (subtotal >= 15 ? 0 : 4.29)
  
  const [promoCodeInput, setPromoCodeInput] = useState(() => {
    const tracking = getTrackingData();
    return tracking.appliedPromo || '';
  })
  const [appliedPromo, setAppliedPromo] = useState(() => {
    const tracking = getTrackingData();
    return tracking.appliedPromo || '';
  })
  const [promoError, setPromoError] = useState('')
  
  const isTestPromo = appliedPromo.toUpperCase() === 'PAWTEST'
  const promoDiscountRate = getPromoDiscountRate(appliedPromo)
  const isPromoApplied = isTestPromo || (appliedPromo !== '' && promoDiscountRate > 0)

  const promoDiscountAmount = isTestPromo
    ? Math.max(0, (subtotal + shippingPrice) - 0.50)
    : (subtotal * promoDiscountRate);

  const total = Math.max(0, isTestPromo ? 0.50 : (subtotal - promoDiscountAmount + shippingPrice))

  const options = useMemo(() => ({
    mode: 'payment',
    amount: Math.round(total * 100),
    currency: 'usd',
    appearance: { theme: 'stripe' }
  }), [total])

  if (keyError) {
    return (
      <div className="flex flex-col flex-1 items-center justify-center py-20 text-center animate-slide-up">
        <h2 className="text-2xl font-display font-black text-red-500 uppercase mb-4">Checkout Config Error</h2>
        <p className="text-slate-600 dark:text-slate-300 font-bold mb-6 max-w-md">{keyError}</p>
        <p className="text-slate-500 text-sm">Please configure STRIPE_PUBLISHABLE_KEY on the backend, or VITE_STRIPE_PUBLIC_KEY in your build environment.</p>
      </div>
    )
  }

  if (!stripePromise) {
    return (
      <div className="flex flex-col flex-1 items-center justify-center py-20 animate-pulse">
        <Loader2 className="w-12 h-12 text-primary animate-spin mb-4" />
        <h2 className="text-2xl font-display font-black text-slate-900 dark:text-white uppercase">Setting up secure checkout...</h2>
      </div>
    )
  }

  return (
    <Elements stripe={stripePromise} options={options}>
      <CheckoutFlowInner 
        {...props} 
        quantities={quantities}
        setQuantities={setQuantities}
        totalQuantity={totalQuantity}
        subtotalBeforeDiscount={subtotalBeforeDiscount}
        shipping={shipping}
        setShipping={setShipping}
        total={total}
        subtotal={subtotal}
        discountAmount={discountAmount}
        discountPercent={discountPercent}
        shippingPrice={shippingPrice}
        sizes={sizes}
        shippingOptions={shippingOptions}
        appliedPromo={appliedPromo}
        setAppliedPromo={setAppliedPromo}
        promoCodeInput={promoCodeInput}
        setPromoCodeInput={setPromoCodeInput}
        promoError={promoError}
        setPromoError={setPromoError}
        isPromoApplied={isPromoApplied}
      />
    </Elements>
  )
}

export default CheckoutFlow
