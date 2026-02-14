import React from 'react'
import { ArrowLeft, ArrowRight, Palette, Maximize2, Eye, Check, Download } from 'lucide-react'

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
    { value: 4, label: 'Super' }
  ]

  const backgroundColors = [
    { id: 'transparent', name: 'None', color: null, pattern: 'checker' },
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

  const handleRotationChange = (e) => {
    setCustomization(prev => ({ ...prev, rotation: parseInt(e.target.value) }))
  }

  const handleScaleChange = (e) => {
    setCustomization(prev => ({ ...prev, scale: parseFloat(e.target.value) }))
  }

  const handleDownload = () => {
    if (!uploadedImage) return
    const link = document.createElement('a')
    link.href = uploadedImage
    link.download = `pawpeel-sticker-${selectedStyle?.id || 'custom'}.png`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="space-y-8">
      <div className="text-center">
        <h2 className="text-4xl font-display font-black text-slate-900 dark:text-white mb-2 uppercase tracking-tight">
          Customize It
        </h2>
        <p className="text-slate-600 dark:text-slate-300 text-lg font-medium">
          Make it perfect for your {selectedStyle?.name.toLowerCase()} sticker
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        {/* Preview Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 bg-secondary border-2 border-black rounded-full flex items-center justify-center">
              <Eye className="w-4 h-4 text-black" />
            </div>
            <h3 className="text-xl font-display font-black text-slate-900 dark:text-white uppercase">Preview</h3>
          </div>

          <div className="relative">
            {/* Sticker preview on "paper" surface */}
            <div
              className="aspect-square rounded-custom border-4 border-black shadow-hard overflow-hidden flex items-center justify-center p-8 relative"
              style={{
                background: 'linear-gradient(135deg, #FFFFFF 0%, #F8F6F0 50%, #FFFFFF 100%)',
                boxShadow: '6px 6px 0px 0px #000, inset 0 0 60px rgba(0,0,0,0.03)',
              }}
            >
              {/* Subtle paper grain texture */}
              <div
                className="absolute inset-0 opacity-[0.04] pointer-events-none"
                style={{
                  backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`,
                }}
              />

              {uploadedImage ? (
                <div className="relative z-10 transition-all duration-300">
                  <img
                    src={uploadedImage}
                    alt="Sticker preview"
                    className="max-w-full max-h-full object-contain transition-all duration-300"
                    style={{
                      /* Die-cut sticker shadow for depth */
                      filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.15)) drop-shadow(0 1px 3px rgba(0,0,0,0.1))',
                      border: customization.outlineWidth > 0 ? `${customization.outlineWidth * 2}px solid white` : 'none',
                      outline: customization.outlineWidth > 0 ? '4px solid black' : 'none',
                      borderRadius: customization.backgroundColor !== 'transparent' ? '1rem' : '0',
                      backgroundColor: customization.backgroundColor === 'transparent' ? 'transparent' :
                        backgroundColors.find(bg => bg.id === customization.backgroundColor)?.color || 'transparent',
                      transform: `
                        scale(${
                        (customization.size === 'small' ? 0.8 :
                          customization.size === 'medium' ? 0.9 :
                            customization.size === 'large' ? 1.0 : 1.1) * (customization.scale || 1)
                        })
                        rotate(${customization.rotation || 0}deg)
                      `
                    }}
                  />
                </div>
              ) : (
                <span className="text-gray-400 font-display font-bold text-xl uppercase">Preview</span>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between">
              <span className="inline-block bg-slate-900 text-white px-4 py-1 rounded-full text-sm font-bold border-2 border-black shadow-md">
                {sizes.find(s => s.id === customization.size)?.size} • {selectedStyle?.name} style
              </span>

              {uploadedImage && (
                <button
                  onClick={handleDownload}
                  className="flex items-center gap-2 bg-accent text-black px-4 py-1.5 rounded-full text-sm font-black border-2 border-black shadow-md hover:translate-y-[1px] hover:shadow-sm transition-all uppercase"
                >
                  <Download className="w-4 h-4" />
                  Download
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Customization Options */}
        <div className="space-y-8">
          {/* Size Selection */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-primary border-2 border-black rounded-full flex items-center justify-center">
                <Maximize2 className="w-4 h-4 text-white" />
              </div>
              <h3 className="text-xl font-display font-black text-slate-900 dark:text-white uppercase">Size</h3>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {sizes.map((size) => (
                <button
                  key={size.id}
                  onClick={() => handleSizeChange(size)}
                  className={`
                    p-4 rounded-xl border-4 text-left transition-all relative overflow-hidden group
                    ${customization.size === size.id
                      ? 'border-black bg-white dark:bg-slate-700 shadow-hard'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-500 hover:border-black'
                    }
                  `}
                >
                  {customization.size === size.id && (
                    <div className="absolute top-0 right-0 p-1 bg-primary text-white border-bl-2 border-black rounde-bl-xl">
                      <Check className="w-3 h-3" />
                    </div>
                  )}
                  <div className="font-display font-black text-slate-900 dark:text-white text-lg">{size.name}</div>
                  <div className="text-sm font-bold text-slate-500">{size.size}</div>
                  <div className="absolute bottom-2 right-2 text-sm font-black bg-secondary px-2 py-0.5 rounded-md border-2 border-black text-black rotate-[-2deg] group-hover:rotate-0 transition-transform">
                    {size.price}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Outline Width */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <h3 className="text-xl font-display font-black text-slate-900 dark:text-white uppercase">Outline Thickness</h3>
            </div>
            <div className="flex gap-2">
              {outlineWidths.map((outline) => (
                <button
                  key={outline.value}
                  onClick={() => handleOutlineChange(outline.value)}
                  className={`
                    flex-1 h-14 rounded-lg border-4 transition-all flex items-center justify-center relative
                    ${customization.outlineWidth === outline.value
                      ? 'border-black bg-primary/20 shadow-hard -translate-y-1'
                      : 'border-slate-200 dark:border-slate-700 hover:border-black'
                    }
                  `}
                  title={outline.label}
                >
                  <div
                    className={`rounded-full bg-black ${customization.outlineWidth === outline.value ? 'bg-primary' : ''}`}
                    style={{
                      width: `${Math.max(4, outline.value * 4 + 4)}px`,
                      height: `${Math.max(4, outline.value * 4 + 4)}px`
                    }}
                  />
                </button>
              ))}
            </div>
            <div className="text-center mt-2 font-bold text-sm text-slate-500 uppercase">
              {outlineWidths.find(o => o.value === customization.outlineWidth)?.label}
            </div>
          </div>

          {/* Background Color */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-kawaii border-2 border-black rounded-full flex items-center justify-center">
                <Palette className="w-4 h-4 text-white" />
              </div>
              <h3 className="text-xl font-display font-black text-slate-900 dark:text-white uppercase">Background</h3>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {backgroundColors.map((bg) => (
                <button
                  key={bg.id}
                  onClick={() => handleBackgroundChange(bg)}
                  className={`
                    aspect-square rounded-xl border-4 transition-all flex items-center justify-center relative
                    ${customization.backgroundColor === bg.id
                      ? 'border-black shadow-hard scale-110 z-10'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-400'
                    }
                  `}
                  title={bg.name}
                >
                  <div
                    className="w-full h-full rounded-lg"
                    style={{
                      backgroundColor: bg.color || '#fff',
                      backgroundImage: bg.pattern === 'checker' ?
                        'linear-gradient(45deg, #eee 25%, transparent 25%), linear-gradient(-45deg, #eee 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #eee 75%), linear-gradient(-45deg, transparent 75%, #eee 75%)' : 'none',
                      backgroundSize: bg.pattern === 'checker' ? '8px 8px' : 'auto',
                      backgroundPosition: bg.pattern === 'checker' ? '0 0, 0 4px, 4px -4px, -4px 0px' : 'auto'
                    }}
                  />
                  {customization.backgroundColor === bg.id && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Check className={`w-6 h-6 ${bg.id === 'black' ? 'text-white' : 'text-black'} stroke-[3]`} />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Position & Transform */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <h3 className="text-xl font-display font-black text-slate-900 dark:text-white uppercase">Adjust Image</h3>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800 p-6 rounded-xl border-4 border-slate-200 dark:border-slate-700 space-y-6">
              {/* Scale Slider */}
              <div>
                <div className="flex justify-between mb-2 font-bold text-slate-700 dark:text-slate-300">
                  <span>Zoom</span>
                  <span>{Math.round((customization.scale || 1) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="2"
                  step="0.05"
                  value={customization.scale || 1}
                  onChange={handleScaleChange}
                  className="w-full h-3 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-primary"
                />
              </div>

              {/* Rotation Slider */}
              <div>
                <div className="flex justify-between mb-2 font-bold text-slate-700 dark:text-slate-300">
                  <span>Rotate</span>
                  <span>{customization.rotation || 0}°</span>
                </div>
                <input
                  type="range"
                  min="-180"
                  max="180"
                  step="1"
                  value={customization.rotation || 0}
                  onChange={handleRotationChange}
                  className="w-full h-3 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-primary"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between pt-8 border-t-4 border-slate-100 dark:border-slate-800">
        <button
          onClick={onBack}
          className="btn-secondary flex items-center gap-2"
        >
          <ArrowLeft className="w-5 h-5" />
          Back
        </button>

        <div className="text-center hidden sm:block">
          <div className="text-3xl font-display font-black text-slate-900 dark:text-white">
            {sizes.find(s => s.id === customization.size)?.price}
          </div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">per sticker</div>
        </div>

        <button
          onClick={onNext}
          className="btn-primary flex items-center gap-2 px-8 py-4 text-lg"
        >
          Add to Cart
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  )
}

export default CustomizationPanel
