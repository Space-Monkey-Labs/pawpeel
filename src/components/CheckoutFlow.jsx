import React, { useState } from 'react'
import { ArrowLeft, ShoppingCart, CreditCard, Truck, Shield, Plus, Minus, Check } from 'lucide-react'

const CheckoutFlow = ({ 
  onBack, 
  uploadedImage, 
  selectedStyle, 
  customization 
}) => {
  const [quantity, setQuantity] = useState(1)
  const [finish, setFinish] = useState('matte')
  const [shipping, setShipping] = useState('standard')

  const sizes = [
    { id: 'small', name: 'Small', size: '2" × 2"', price: 3.99 },
    { id: 'medium', name: 'Medium', size: '3" × 3"', price: 5.99 },
    { id: 'large', name: 'Large', size: '4" × 4"', price: 7.99 },
    { id: 'xl', name: 'Extra Large', size: '5" × 5"', price: 9.99 }
  ]

  const finishes = [
    { id: 'matte', name: 'Matte', description: 'No-glare finish, premium feel', price: 0 },
    { id: 'glossy', name: 'Glossy', description: 'Shiny finish, vibrant colors', price: 0.50 },
    { id: 'holographic', name: 'Holographic', description: 'Rainbow shimmer effect', price: 1.50 }
  ]

  const shippingOptions = [
    { id: 'standard', name: 'Standard', time: '5-7 business days', price: 3.99 },
    { id: 'express', name: 'Express', time: '2-3 business days', price: 7.99 },
    { id: 'overnight', name: 'Overnight', time: 'Next business day', price: 15.99 }
  ]

  const basePrice = sizes.find(s => s.id === customization.size)?.price || 5.99
  const finishPrice = finishes.find(f => f.id === finish)?.price || 0
  const shippingPrice = shippingOptions.find(s => s.id === shipping)?.price || 3.99
  const subtotal = (basePrice + finishPrice) * quantity
  const total = subtotal + shippingPrice

  const handleQuantityChange = (change) => {
    const newQuantity = Math.max(1, quantity + change)
    setQuantity(newQuantity)
  }

  const handleCheckout = () => {
    alert('Checkout functionality would be implemented with a payment processor like Stripe!')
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
            
            <div className="bg-white dark:bg-slate-700 rounded-sticker border-4 border-black shadow-hard p-6 space-y-4">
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
                      <span className="bg-slate-100 dark:bg-slate-600 px-2 py-0.5 rounded-md text-xs font-bold uppercase tracking-wide border border-slate-300 dark:border-slate-500">
                           {finishes.find(f => f.id === finish)?.name}
                      </span>
                  </div>
                </div>
              </div>
              
              <div className="border-t-2 border-dashed border-slate-300 dark:border-slate-600 pt-4">
                <div className="flex justify-between text-sm font-bold text-slate-600 dark:text-slate-300 mb-1">
                  <span>Base price</span>
                  <span>${basePrice.toFixed(2)}</span>
                </div>
                {finishPrice > 0 && (
                  <div className="flex justify-between text-sm font-bold text-slate-600 dark:text-slate-300 mb-1">
                    <span>Finish upgrade</span>
                    <span>+${finishPrice.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold text-slate-600 dark:text-slate-300 mb-1">
                  <span>Quantity</span>
                  <span>×{quantity}</span>
                </div>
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
            <div className="flex items-center space-x-4">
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
              <div className="bg-secondary px-3 py-1 rounded-full border-2 border-black text-xs font-black uppercase shadow-sm rotate-2">
                 {quantity >= 6 ? '10% OFF APPLIED!' : 'Buy 6+ Save 10%'}
              </div>
            </div>
          </div>

          {/* Finish Options */}
          <div>
            <h3 className="text-xl font-display font-black text-slate-900 dark:text-white uppercase mb-4">Finish</h3>
            <div className="space-y-3">
              {finishes.map((finishOption) => (
                <button
                  key={finishOption.id}
                  onClick={() => setFinish(finishOption.id)}
                  className={`
                    w-full p-4 rounded-xl border-4 text-left transition-all relative
                    ${finish === finishOption.id 
                      ? 'border-black bg-white dark:bg-slate-700 shadow-hard z-10' 
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-black'
                    }
                  `}
                >
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                         <div className={`w-6 h-6 rounded-full border-2 border-black flex items-center justify-center ${finish === finishOption.id ? 'bg-primary' : 'bg-transparent'}`}>
                             {finish === finishOption.id && <div className="w-2 h-2 bg-white rounded-full"></div>}
                         </div>
                      <div>
                        <div className="font-display font-bold text-slate-900 dark:text-white">{finishOption.name}</div>
                        <div className="text-sm font-medium text-slate-500">{finishOption.description}</div>
                      </div>
                    </div>
                    <div className="text-sm font-black bg-slate-100 dark:bg-slate-600 px-2 py-1 rounded-md">
                      {finishOption.price > 0 ? `+$${finishOption.price.toFixed(2)}` : 'Included'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Shipping & Payment */}
        <div className="space-y-8">
          {/* Shipping */}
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

          {/* Order Total */}
          <div className="bg-secondary rounded-custom p-8 border-4 border-black shadow-hard relative overflow-hidden">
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
              <div className="border-t-2 border-black pt-4 flex justify-between text-3xl font-display font-black text-slate-900 mt-4">
                <span>Total</span>
                <span>${total.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Trust Badges */}
          <div className="text-center">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-400 bg-slate-100 dark:bg-slate-800 px-4 py-2 rounded-full">
                  <Shield className="w-4 h-4" />
                  <span>Secure Checkout • SSL Encrypted</span>
              </div>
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
          className="btn-primary flex items-center text-xl px-10 py-5 shadow-[8px_8px_0_0_#000] hover:shadow-[10px_10px_0_0_#000] active:shadow-none active:translate-y-2"
        >
          <CreditCard className="w-6 h-6 mr-3" />
          Pay ${total.toFixed(2)}
        </button>
      </div>
    </div>
  )
}

export default CheckoutFlow
