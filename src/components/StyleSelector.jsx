import React from 'react'
import { ArrowLeft, ArrowRight, Sparkles, Smile, Minus, PenTool } from 'lucide-react'

const StyleSelector = ({ onNext, onBack, uploadedImage, selectedStyle, setSelectedStyle }) => {
  const styles = [
    {
      id: 'kawaii',
      name: 'Kawaii',
      description: 'Cute Japanese style with soft colors and adorable features',
      icon: Sparkles,
      color: 'from-pink-400 to-pink-600',
      preview: 'Soft, pastel colors with big expressive eyes'
    },
    {
      id: 'toon',
      name: 'Cartoon',
      description: 'Bold cartoon style with vibrant colors and fun expressions',
      icon: Smile,
      color: 'from-orange-400 to-red-500',
      preview: 'Bright colors with exaggerated cartoon features'
    },
    {
      id: 'minimal',
      name: 'Minimal',
      description: 'Clean, simple design with essential details only',
      icon: Minus,
      color: 'from-gray-400 to-gray-600',
      preview: 'Simple lines and shapes, monochromatic palette'
    },
    {
      id: 'line-art',
      name: 'Line Art',
      description: 'Elegant line drawing style with fine details',
      icon: PenTool,
      color: 'from-purple-400 to-indigo-500',
      preview: 'Clean line work with artistic pen strokes'
    }
  ]

  const handleStyleSelect = (style) => {
    setSelectedStyle(style)
  }

  return (
    <div className="space-y-8">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">
          Choose Your Style
        </h2>
        <p className="text-gray-600">
          Pick the perfect artistic style for your pet sticker
        </p>
      </div>

      {uploadedImage && (
        <div className="flex justify-center mb-8">
          <img
            src={uploadedImage}
            alt="Your pet"
            className="w-32 h-32 object-cover rounded-full border-4 border-white shadow-lg"
          />
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {styles.map((style) => {
          const IconComponent = style.icon
          const isSelected = selectedStyle?.id === style.id
          
          return (
            <div
              key={style.id}
              onClick={() => handleStyleSelect(style)}
              className={`
                relative p-6 rounded-2xl border-2 cursor-pointer transition-all duration-200
                ${isSelected 
                  ? 'border-paw-orange bg-orange-50 shadow-lg' 
                  : 'border-gray-200 hover:border-gray-300 hover:shadow-md'
                }
              `}
            >
              <div className="space-y-4">
                <div className="flex items-center space-x-4">
                  <div className={`w-12 h-12 bg-gradient-to-r ${style.color} rounded-full flex items-center justify-center`}>
                    <IconComponent className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900">{style.name}</h3>
                    <p className="text-sm text-gray-500">{style.preview}</p>
                  </div>
                </div>
                
                <p className="text-gray-600">{style.description}</p>
                
                {/* Preview placeholder */}
                <div className="h-32 bg-gray-100 rounded-lg flex items-center justify-center">
                  <span className="text-gray-400 text-sm">Style preview</span>
                </div>
              </div>
              
              {isSelected && (
                <div className="absolute top-4 right-4">
                  <div className="w-6 h-6 bg-paw-orange rounded-full flex items-center justify-center">
                    <div className="w-2 h-2 bg-white rounded-full"></div>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="flex items-center justify-between pt-6">
        <button
          onClick={onBack}
          className="btn-secondary flex items-center"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </button>

        <button
          onClick={onNext}
          disabled={!selectedStyle}
          className={`
            flex items-center px-6 py-3 rounded-full font-semibold transition-all
            ${selectedStyle
              ? 'btn-primary'
              : 'bg-gray-200 text-gray-400 cursor-not-allowed'
            }
          `}
        >
          Continue to Customize
          <ArrowRight className="w-4 h-4 ml-2" />
        </button>
      </div>
    </div>
  )
}

export default StyleSelector
