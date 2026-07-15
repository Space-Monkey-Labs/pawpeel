import React, { useState, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, CreditCard, Truck, Shield, Plus, Minus, Loader2, PartyPopper } from 'lucide-react'
import { processOrder } from '../services/mockApi'
import Confetti from 'react-confetti'
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import { getApiUrl } from '../services/apiConfig';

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
  quantity,
  setQuantity,
  shipping,
  setShipping,
  total,
  subtotal,
  discountAmount,
  discountPercent,
  basePrice,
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

  const handleQuantityChange = (change) => {
    const newQuantity = Math.max(1, quantity + change)
    setQuantity(newQuantity)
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

    // Call backend to create the PaymentIntent (this generates ORD-xxxxx and clientSecret)
    let clientSecret = '';
    let orderId = '';
    try {
      const response = await fetch(getApiUrl('/create-payment-intent'), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          total: total,
          shipping: shippingDetails,
          items: [{ size: customization.size, quantity }],
          imageUrl: firebaseUrl,
          promoCode: appliedPromo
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
      items: [{ size: customization.size, quantity }],
      shipping: shippingDetails,
      total: total,
      imageUrl: firebaseUrl,
      promoCode: appliedPromo
    })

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
                  <h4 className="font-display font-bold text-xl text-slate-900 dark:text-white">{selectedStyle?.name} Sticker</h4>
                  <div className="flex flex-wrap gap-2 mt-2">
                    <span className="bg-slate-100 dark:bg-slate-600 px-2 py-0.5 rounded-md text-xs font-bold uppercase tracking-wide border border-slate-300 dark:border-slate-500">
                      {sizes.find(s => s.id === customization.size)?.size}
                    </span>
                  </div>
                </div>
              </div>

              <div className="border-t-2 border-dashed border-slate-300 dark:border-slate-600 pt-4">
                <div className="flex justify-between text-sm font-bold text-slate-600 dark:text-slate-300 mb-1">
                  <span>Base price</span>
                  <span>${basePrice.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-slate-600 dark:text-slate-300 mb-1">
                  <span>Quantity</span>
                  <span>×{quantity}</span>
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
            <h3 className="text-xl font-display font-black text-slate-900 dark:text-white uppercase mb-4">Quantity</h3>
            
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                <button
                  onClick={() => handleQuantityChange(-1)}
                  className="w-12 h-12 rounded-full border-4 border-black bg-white dark:bg-slate-700 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-600 shadow-hard active:shadow-none active:translate-y-1 transition-all"
                >
                  <Minus className="w-5 h-5 font-bold" />
                </button>
                <span className="text-2xl font-display font-black w-12 text-center text-slate-900 dark:text-white">{quantity}</span>
                <button
                  onClick={() => handleQuantityChange(1)}
                  className="w-12 h-12 rounded-full border-4 border-black bg-white dark:bg-slate-700 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-600 shadow-hard active:shadow-none active:translate-y-1 transition-all"
                >
                  <Plus className="w-5 h-5 font-bold" />
                </button>
                
                {quantity === 1 && (
                  <div className="bg-secondary px-3 py-1 rounded-full border-2 border-black text-xs font-black uppercase shadow-sm rotate-2">
                    Buy 2+ Save More
                  </div>
                )}
                {quantity >= 2 && quantity < 3 && (
                  <div className="bg-green-300 px-3 py-1 rounded-full border-2 border-black text-xs font-black uppercase shadow-sm rotate-2">
                    5% OFF APPLIED!
                  </div>
                )}
                {quantity >= 3 && quantity < 5 && (
                  <div className="bg-green-400 px-3 py-1 rounded-full border-2 border-black text-xs font-black uppercase shadow-sm rotate-2">
                    15% OFF APPLIED!
                  </div>
                )}
                {quantity >= 5 && (
                  <div className="bg-green-500 text-white px-3 py-1 rounded-full border-2 border-black text-xs font-black uppercase shadow-sm rotate-2">
                    25% OFF MAX SAVINGS!
                  </div>
                )}
              </div>

              {/* Bundle Shortcuts */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button 
                  onClick={() => setQuantity(2)}
                  className={`flex sm:flex-col items-center justify-between sm:justify-center p-3 rounded-xl border-4 transition-all cursor-pointer ${quantity === 2 ? 'border-black bg-white dark:bg-slate-700 shadow-hard -translate-y-1' : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-black hover:-translate-y-1'}`}
                >
                  <span className="font-display font-black text-lg text-slate-900 dark:text-white">2 Pack</span>
                  <span className="text-sm font-bold text-green-600 dark:text-green-400 sm:mt-1">Save 5%</span>
                </button>
                <button 
                  onClick={() => setQuantity(3)}
                  className={`flex sm:flex-col items-center justify-between sm:justify-center p-3 rounded-xl border-4 transition-all cursor-pointer relative overflow-hidden ${quantity >= 3 && quantity < 5 ? 'border-black bg-white dark:bg-slate-700 shadow-hard -translate-y-1' : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-black hover:-translate-y-1'}`}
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
                  <span className="text-sm font-bold text-green-600 dark:text-green-400 sm:mt-1">Save 15%</span>
                </button>
                <button 
                  onClick={() => setQuantity(Math.max(5, quantity >= 5 ? quantity : 5))}
                  className={`flex sm:flex-col items-center justify-between sm:justify-center p-3 rounded-xl border-4 transition-all cursor-pointer relative overflow-hidden ${quantity >= 5 ? 'border-black bg-primary/10 shadow-hard -translate-y-1' : 'border-slate-200 dark:border-slate-700 bg-primary/5 hover:bg-primary/10 hover:border-black hover:-translate-y-1'}`}
                >
                  <div className="hidden sm:block absolute top-0 right-0 bg-primary text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-bl-lg border-b-2 border-l-2 border-black">
                    Best Deal
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-display font-black text-lg text-slate-900 dark:text-white">5+ Pack</span>
                    <span className="bg-primary text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-md border-2 border-black sm:hidden">
                      Best Deal
                    </span>
                  </div>
                  <span className="text-sm font-bold text-green-600 dark:text-green-400 sm:mt-1">Save 25%</span>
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
            <div className="flex items-center space-x-2 mb-4">
              <Truck className="w-6 h-6 text-slate-900 dark:text-white" />
              <h3 className="text-xl font-display font-black text-slate-900 dark:text-white uppercase">Shipping</h3>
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
                    <div className="text-sm font-black text-slate-900 dark:text-white">${shippingOption.price.toFixed(2)}</div>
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
                    if (code === 'PAWTEST') {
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
              <p className="text-green-600 font-bold text-sm mt-2">Promo code applied: $0.50 test pricing active!</p>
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
                <span>${shippingPrice.toFixed(2)}</span>
              </div>
              {isPromoApplied && (
                <div className="flex justify-between font-bold text-green-700">
                  <span>Promo Code (PAWTEST)</span>
                  <span>-${((subtotal + shippingPrice) - 0.50).toFixed(2)}</span>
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
  const [quantity, setQuantity] = useState(1)
  const [shipping, setShipping] = useState('standard')
  const [stripePromise, setStripePromise] = useState(() => cachedStripePromise)
  const [keyError, setKeyError] = useState(null)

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

  const shippingOptions = [
    { id: 'standard', name: 'Standard', time: '5-7 business days', price: 4.29 },
    { id: 'express', name: 'Express', time: '2-3 business days', price: 7.99 },
    { id: 'overnight', name: 'Overnight', time: 'Next business day', price: 15.99 }
  ]

  const getDiscountPercent = (qty) => {
    if (qty >= 5) return 0.25;
    if (qty >= 3) return 0.15;
    if (qty >= 2) return 0.05;
    return 0;
  }

  const basePrice = sizes.find(s => s.id === props.customization.size)?.price || 8.99
  const shippingPrice = shippingOptions.find(s => s.id === shipping)?.price || 4.29
  
  const discountPercent = getDiscountPercent(quantity)
  const subtotalBeforeDiscount = basePrice * quantity
  const discountAmount = subtotalBeforeDiscount * discountPercent
  const subtotal = subtotalBeforeDiscount - discountAmount
  
  const [promoCodeInput, setPromoCodeInput] = useState('')
  const [appliedPromo, setAppliedPromo] = useState('')
  const [promoError, setPromoError] = useState('')
  
  const isPromoApplied = appliedPromo.toUpperCase() === 'PAWTEST'
  const total = isPromoApplied ? 0.50 : (subtotal + shippingPrice)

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
        quantity={quantity}
        setQuantity={setQuantity}
        shipping={shipping}
        setShipping={setShipping}
        total={total}
        subtotal={subtotal}
        discountAmount={discountAmount}
        discountPercent={discountPercent}
        basePrice={basePrice}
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
