import React from 'react'
import { ArrowLeft, ArrowRight, Palette, Maximize2, Eye } from 'lucide-react'

const CustomizationPanel = ({ 
  onNext, 
  onBack, 
  uploadedImage, 
  selectedStyle, 
  customization, 
  setCustomization 
}) => {
  const sizes = [
    { id: 'small', name: 'Small', size: '2" × 2"', price: '$3.99' },
    { id: 'medium', name: 'Medium', size: '3" × 3"', price: '$5.99' },
    { id: 'large', name: 'Large', size: '4" × 4"', price: '$7.99' },
    { id: 'xl', name: 'Extra Large', size: '5" × 5"', price: '$9.99' }
  ]

  const outlineWidths = [
    { value: 0, label: 'None' },
    { value: 1, label: 'Thin' },
    { value: 2, label: 'Medium' },
    { value: 3, label: 'Thick' },
    { value: 4, label: 'Extra Thick' }
  ]

  const backgroundColors = [
    { id: 'transparent', name: 'Transparent', color: null, pattern: 'checker' },
    { id: 'white', name: 'White', color: '#FFFFFF' },
    { id: 'black', name: 'Black', color: '#000000' },
    { id: 'pink', name: 'Pink', color: '#FFB3D9' },
    { id: 'blue', name: 'Blue', color: '#B3D9FF' },
    { id: 'yellow', name: 'Yellow', color: '#FFEB3B' }
  ]

  const handleSizeChange = (size) => {
    setCustomization(prev => ({ ...prev, size: size.id }))
  }

  const handleOutlineChange = (width) => {
    setCustomization(prev => ({ ...prev, outlineWidth: width }))
  }

  const handleBackgroundChange = (bg) => {
    setCustomization(prev => ({ ...prev, backgroundColor: bg.id }))
  }

  return (
    <div className="space-y-8">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">
          Customize Your Sticker
        </h2>
        <p className="text-gray-600">
          Perfect the outline, size, and background for your {selectedStyle?.name.toLowerCase()} sticker
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        {/* Preview Section */}
        <div className="space-y-4">
          <div className="flex items-center space-x-2 mb-4">
            <Eye className="w-5 h-5 text-gray-600" />
            <h3 className="text-lg font-semibold text-gray-900">Preview</h3>
          </div>
          
          <div className="relative">
            <div className="aspect-square bg-gray-100 rounded-2xl overflow-hidden flex items-center justify-center">
              {uploadedImage ? (
                <div className="relative">
                  <img
                    src={uploadedImage}
                    alt="Sticker preview"
                    className="max-w-full max-h-full object-contain"
                    style={{
                      filter: selectedStyle?.id === 'line-art' ? 'grayscale(100%)' : 'none',
                      border: customization.outlineWidth > 0 ? `${customization.outlineWidth}px solid #000` : 'none',
                      backgroundColor: customization.backgroundColor === 'transparent' ? 'transparent' : 
                        backgroundColors.find(bg => bg.id === customization.backgroundColor)?.color || 'transparent'
                    }}
                  />
                </div>
              ) : (
                <span className="text-gray-400">Preview will appear here</span>
              )}
            </div>
            
            <div className="mt-4 text-center">
              <p className="text-sm text-gray-600">
                {sizes.find(s => s.id === customization.size)?.size} • {selectedStyle?.name} style
              </p>
            </div>
          </div>
        </div>

        {/* Customization Options */}
        <div className="space-y-6">
          {/* Size Selection */}
          <div>
            <div className="flex items-center space-x-2 mb-4">
              <Maximize2 className="w-5 h-5 text-gray-600" />
              <h3 className="text-lg font-semibold text-gray-900">Size</h3>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {sizes.map((size) => (
                <button
                  key={size.id}
                  onClick={() => handleSizeChange(size)}
                  className={`
                    p-4 rounded-lg border-2 text-left transition-all
                    ${customization.size === size.id 
                      ? 'border-paw-orange bg-orange-50' 
                      : 'border-gray-200 hover:border-gray-300'
                    }
                  `}
                >
                  <div className="font-semibold text-gray-900">{size.name}</div>
                  <div className="text-sm text-gray-600">{size.size}</div>
                  <div className="text-sm font-medium text-paw-orange">{size.price}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Outline Width */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Outline Width</h3>
            <div className="space-y-2">
              {outlineWidths.map((outline) => (
                <button
                  key={outline.value}
                  onClick={() => handleOutlineChange(outline.value)}
                  className={`
                    w-full p-3 rounded-lg border text-left transition-all
                    ${customization.outlineWidth === outline.value 
                      ? 'border-paw-orange bg-orange-50' 
                      : 'border-gray-200 hover:border-gray-300'
                    }
                  `}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{outline.label}</span>
                    <div 
                      className="w-8 h-1 bg-gray-800 rounded"
                      style={{ height: `${Math.max(1, outline.value)}px` }}
                    />
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Background Color */}
          <div>
            <div className="flex items-center space-x-2 mb-4">
              <Palette className="w-5 h-5 text-gray-600" />
              <h3 className="text-lg font-semibold text-gray-900">Background</h3>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {backgroundColors.map((bg) => (
                <button
                  key={bg.id}
                  onClick={() => handleBackgroundChange(bg)}
                  className={`
                    p-3 rounded-lg border-2 transition-all
                    ${customization.backgroundColor === bg.id 
                      ? 'border-paw-orange' 
                      : 'border-gray-200 hover:border-gray-300'
                    }
                  `}
                >
                  <div className="flex flex-col items-center space-y-2">
                    <div 
                      className="w-8 h-8 rounded-full border border-gray-300"
                      style={{
                        backgroundColor: bg.color || '#ffffff',
                        backgroundImage: bg.pattern === 'checker' ? 
                          'linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%)' : 'none',
                        backgroundSize: bg.pattern === 'checker' ? '8px 8px' : 'auto',
                        backgroundPosition: bg.pattern === 'checker' ? '0 0, 0 4px, 4px -4px, -4px 0px' : 'auto'
                      }}
                    />
                    <span className="text-xs font-medium text-gray-700">{bg.name}</span>
                  </div>
                </button>
              ))}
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
          Back to Styles
        </button>

        <div className="text-center">
          <div className="text-2xl font-bold text-gray-900">
            {sizes.find(s => s.id === customization.size)?.price}
          </div>
          <div className="text-sm text-gray-600">per sticker</div>
        </div>

        <button
          onClick={onNext}
          className="btn-primary flex items-center"
        >
          Continue to Checkout
          <ArrowRight className="w-4 h-4 ml-2" />
        </button>
      </div>
    </div>
  )
}

export default CustomizationPanel
