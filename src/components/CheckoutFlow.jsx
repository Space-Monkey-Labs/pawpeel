import React, { useState } from 'react'
import { ArrowLeft, ShoppingCart, CreditCard, Truck, Shield, Plus, Minus } from 'lucide-react'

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
    { id: 'standard', name: 'Standard Shipping', time: '5-7 business days', price: 3.99 },
    { id: 'express', name: 'Express Shipping', time: '2-3 business days', price: 7.99 },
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
        <h2 className="text-3xl font-bold text-gray-900 mb-2">
          Review & Checkout
        </h2>
        <p className="text-gray-600">
          Almost done! Review your order and choose shipping options
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        {/* Order Summary */}
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Order Summary</h3>
            
            <div className="bg-gray-50 rounded-xl p-6 space-y-4">
              <div className="flex items-center space-x-4">
                {uploadedImage && (
                  <img
                    src={uploadedImage}
                    alt="Your sticker"
                    className="w-16 h-16 object-cover rounded-lg border-2 border-white shadow-sm"
                  />
                )}
                <div className="flex-1">
                  <h4 className="font-semibold text-gray-900">{selectedStyle?.name} Pet Sticker</h4>
                  <p className="text-sm text-gray-600">
                    {sizes.find(s => s.id === customization.size)?.size} • {finishes.find(f => f.id === finish)?.name} finish
                  </p>
                </div>
              </div>
              
              <div className="border-t pt-4">
                <div className="flex justify-between text-sm">
                  <span>Base price</span>
                  <span>${basePrice.toFixed(2)}</span>
                </div>
                {finishPrice > 0 && (
                  <div className="flex justify-between text-sm">
                    <span>Finish upgrade</span>
                    <span>+${finishPrice.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm">
                  <span>Quantity</span>
                  <span>×{quantity}</span>
                </div>
                <div className="flex justify-between font-semibold pt-2 border-t">
                  <span>Subtotal</span>
                  <span>${subtotal.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Quantity */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Quantity</h3>
            <div className="flex items-center space-x-4">
              <button
                onClick={() => handleQuantityChange(-1)}
                className="w-10 h-10 rounded-full border border-gray-300 flex items-center justify-center hover:bg-gray-50"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-xl font-semibold w-8 text-center">{quantity}</span>
              <button
                onClick={() => handleQuantityChange(1)}
                className="w-10 h-10 rounded-full border border-gray-300 flex items-center justify-center hover:bg-gray-50"
              >
                <Plus className="w-4 h-4" />
              </button>
              <span className="text-sm text-gray-600 ml-4">
                {quantity > 5 && `Save 10% on orders of 6+ stickers!`}
              </span>
            </div>
          </div>

          {/* Finish Options */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Finish</h3>
            <div className="space-y-3">
              {finishes.map((finishOption) => (
                <button
                  key={finishOption.id}
                  onClick={() => setFinish(finishOption.id)}
                  className={`
                    w-full p-4 rounded-lg border-2 text-left transition-all
                    ${finish === finishOption.id 
                      ? 'border-paw-orange bg-orange-50' 
                      : 'border-gray-200 hover:border-gray-300'
                    }
                  `}
                >
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="font-semibold text-gray-900">{finishOption.name}</div>
                      <div className="text-sm text-gray-600">{finishOption.description}</div>
                    </div>
                    <div className="text-sm font-medium text-gray-900">
                      {finishOption.price > 0 ? `+$${finishOption.price.toFixed(2)}` : 'Included'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Shipping & Payment */}
        <div className="space-y-6">
          {/* Shipping */}
          <div>
            <div className="flex items-center space-x-2 mb-4">
              <Truck className="w-5 h-5 text-gray-600" />
              <h3 className="text-lg font-semibold text-gray-900">Shipping</h3>
            </div>
            <div className="space-y-3">
              {shippingOptions.map((shippingOption) => (
                <button
                  key={shippingOption.id}
                  onClick={() => setShipping(shippingOption.id)}
                  className={`
                    w-full p-4 rounded-lg border-2 text-left transition-all
                    ${shipping === shippingOption.id 
                      ? 'border-paw-orange bg-orange-50' 
                      : 'border-gray-200 hover:border-gray-300'
                    }
                  `}
                >
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="font-semibold text-gray-900">{shippingOption.name}</div>
                      <div className="text-sm text-gray-600">{shippingOption.time}</div>
                    </div>
                    <div className="text-sm font-medium text-gray-900">${shippingOption.price.toFixed(2)}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Order Total */}
          <div className="bg-gray-50 rounded-xl p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Order Total</h3>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Shipping</span>
                <span>${shippingPrice.toFixed(2)}</span>
              </div>
              <div className="border-t pt-2 flex justify-between text-lg font-semibold">
                <span>Total</span>
                <span>${total.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Trust Badges */}
          <div className="bg-green-50 rounded-xl p-4">
            <div className="flex items-center space-x-3">
              <Shield className="w-6 h-6 text-green-600" />
              <div>
                <div className="font-semibold text-green-900">Secure Checkout</div>
                <div className="text-sm text-green-700">SSL encrypted • Money-back guarantee</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between pt-6 border-t">
        <button
          onClick={onBack}
          className="btn-secondary flex items-center"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Customize
        </button>

        <button
          onClick={handleCheckout}
          className="btn-primary flex items-center text-lg px-8 py-4"
        >
          <CreditCard className="w-5 h-5 mr-2" />
          Complete Order • ${total.toFixed(2)}
        </button>
      </div>
    </div>
  )
}

export default CheckoutFlow
