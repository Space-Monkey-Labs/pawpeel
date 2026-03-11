import React, { useState } from 'react'
import { ArrowLeft, ArrowRight, Sparkles, Smile, Minus, PenTool, Loader2, Shield } from 'lucide-react'
import { processImageWithProgress, dataURItoBlob } from '../services/api'

const StyleSelector = ({ onNext, onBack, uploadedImage, setUploadedImage, selectedStyle, setSelectedStyle, petInfo }) => {
  const [isProcessing, setIsProcessing] = useState(false)
  const [progressInfo, setProgressInfo] = useState({ message: '', progress: 0 })

  const styles = [
    {
      id: 'kawaii',
      name: 'Kawaii',
      description: 'Cute Japanese style with soft colors and adorable features',
      icon: Sparkles,
      color: 'bg-pink-100',
      textColor: 'text-pink-600',
      iconBg: 'bg-pink-200',
      rot: '-rotate-1',
      previewImage: '/images/styles/kawaii-preview.png',
      preview: 'Soft, pastel colors with big expressive eyes'
    },
    {
      id: 'toon',
      name: 'Cartoon',
      description: 'Bold cartoon style with vibrant colors and fun expressions',
      icon: Smile,
      color: 'bg-amber-100',
      textColor: 'text-amber-600',
      iconBg: 'bg-amber-200',
      rot: 'rotate-1',
      previewImage: '/images/styles/cartoon-preview.png',
      preview: 'Bright colors with exaggerated cartoon features'
    },
    {
      id: 'minimal',
      name: 'Minimal',
      description: 'Clean, simple design with essential details only',
      icon: Minus,
      color: 'bg-blue-100',
      textColor: 'text-blue-600',
      iconBg: 'bg-blue-200',
      rot: '-rotate-1',
      previewImage: '/images/styles/minimal-preview.png',
      preview: 'Simple lines and shapes, monochromatic palette'
    },
    {
      id: 'line-art',
      name: 'Line Art',
      description: 'Elegant line drawing style with fine details',
      icon: PenTool,
      color: 'bg-slate-100',
      textColor: 'text-slate-600',
      iconBg: 'bg-slate-200',
      rot: 'rotate-1',
      previewImage: '/images/styles/lineart-preview.png',
      preview: 'Clean line work with artistic pen strokes'
    },
    {
      id: 'tactical',
      name: 'Tactical',
      description: 'Military gear style with tactical vest and helmet',
      icon: Shield,
      color: 'bg-emerald-100',
      textColor: 'text-emerald-600',
      iconBg: 'bg-emerald-200',
      rot: '-rotate-1',
      previewImage: '/images/styles/tactical-preview.png',
      preview: 'Tactical vest, helmet, and equipment'
    }
  ]

  const handleStyleSelect = (style) => {
    setSelectedStyle(style)
  }

  const handleNext = async () => {
    setIsProcessing(true)
    setProgressInfo({ message: 'Starting…', progress: 0 })
    try {
      const imageBlob = dataURItoBlob(uploadedImage)

      const finalImageUri = await processImageWithProgress(
        imageBlob,
        selectedStyle?.id,
        (event) => {
          setProgressInfo({ message: event.message, progress: event.progress })
        },
        petInfo?.petType || 'dog',
        petInfo?.breed || ''
      )

      setUploadedImage(finalImageUri)
      onNext()
    } catch (error) {
      console.error("Processing failed", error)
      alert(`Failed to process image: ${error.message}. Is the backend running?`)
    } finally {
      setIsProcessing(false)
      setProgressInfo({ message: '', progress: 0 })
    }
  }

  return (
    <div className="space-y-8 relative">
      {/* ── Progress Overlay ── */}
      {isProcessing && (
        <div className="absolute inset-0 z-50 flex items-center justify-center rounded-sticker"
          style={{ backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' }}
        >
          <div className="bg-white/90 dark:bg-slate-800/90 border-4 border-black rounded-sticker shadow-hard p-8 flex flex-col items-center gap-5 w-72 -rotate-1">
            {/* Bouncing sticker icon */}
            <div className="w-16 h-16 bg-primary rounded-full border-4 border-black flex items-center justify-center animate-bounce shadow-md">
              <Sparkles className="w-8 h-8 text-white" />
            </div>

            {/* Step message */}
            <p className="text-lg font-display font-black text-slate-900 dark:text-white uppercase tracking-tight text-center">
              {progressInfo.message}
            </p>

            {/* Progress bar */}
            <div className="w-full h-5 bg-white border-4 border-black rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-primary via-secondary to-kawaii rounded-full transition-all duration-700 ease-out"
                style={{ width: `${progressInfo.progress}%` }}
              />
            </div>

            {/* Percentage */}
            <span className="text-sm font-bold text-slate-500 dark:text-slate-400 tabular-nums">
              {progressInfo.progress}%
            </span>
          </div>
        </div>
      )}

      <div className="text-center">
        <h2 className="text-4xl font-display font-black text-slate-900 dark:text-white mb-2 uppercase tracking-tight">
          Choose Your Style
        </h2>
        <p className="text-slate-600 dark:text-slate-300 text-lg font-medium">
          Pick the perfect artistic style for your pet sticker
        </p>
      </div>

      {uploadedImage && (
        <div className="flex justify-center mb-8">
          <div className="relative">
            <div className="absolute inset-0 bg-black rounded-full translate-x-2 translate-y-2"></div>
            <img
              src={uploadedImage}
              alt="Your pet"
              className="relative w-32 h-32 object-cover rounded-full border-4 border-black z-10"
            />
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {styles.map((style) => {
          const IconComponent = style.icon
          const isSelected = selectedStyle?.id === style.id

          return (
            <div
              key={style.id}
              onClick={() => !isProcessing && handleStyleSelect(style)}
              className={`
                relative p-6 rounded-sticker border-4 cursor-pointer transition-all duration-200 group overflow-hidden
                ${isSelected
                  ? `border-black ${style.color} shadow-hard scale-[1.02] z-10`
                  : 'border-black bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 hover:shadow-hard hover:-translate-y-1'
                }
                ${isProcessing ? 'opacity-50 cursor-not-allowed pointer-events-none' : ''}
              `}
            >
              {isSelected && !isProcessing && (
                <div className="absolute top-4 right-4 animate-bounce">
                  <div className="w-8 h-8 bg-black text-white rounded-full flex items-center justify-center border-2 border-white shadow-md">
                    <div className="w-3 h-3 bg-white rounded-full"></div>
                  </div>
                </div>
              )}

              <div className="space-y-4 relative z-10">
                <div className="flex items-center space-x-4">
                  <div className={`w-14 h-14 ${isSelected ? 'bg-white' : style.iconBg} border-4 border-black rounded-xl flex items-center justify-center -rotate-3 transition-colors`}>
                    <IconComponent className={`w-7 h-7 text-black`} />
                  </div>
                  <div>
                    <h3 className="text-2xl font-display font-black text-slate-900 dark:text-white uppercase tracking-tight">{style.name}</h3>
                  </div>
                </div>

                <p className="text-slate-700 dark:text-slate-300 font-bold leading-tight">{style.description}</p>

                {/* Preview placeholder or Image */}
                {style.previewImage ? (
                  <div className="h-40 rounded-xl border-4 border-black overflow-hidden relative">
                    <img 
                      src={style.previewImage} 
                      alt={`${style.name} preview`} 
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                    />
                  </div>
                ) : (
                  <div className="h-32 rounded-xl border-4 border-black border-dashed flex items-center justify-center bg-white/50 dark:bg-black/20">
                    <span className="text-slate-400 font-bold text-sm uppercase">Style preview</span>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="flex items-center justify-between pt-6">
        <button
          onClick={onBack}
          disabled={isProcessing}
          className="btn-secondary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <ArrowLeft className="w-5 h-5" />
          Back
        </button>

        <button
          onClick={handleNext}
          disabled={!selectedStyle || isProcessing}
          className={`
            flex items-center gap-2 px-8 py-4 rounded-full font-black text-lg transition-all border-4 border-black
            ${selectedStyle && !isProcessing
              ? 'bg-primary text-white shadow-hard hover:translate-y-[2px] hover:shadow-none'
              : 'bg-slate-200 text-slate-400 cursor-not-allowed border-slate-300'
            }
          `}
        >
          {isProcessing ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Processing…
            </>
          ) : (
            <>
              Customize
              <ArrowRight className="w-5 h-5" />
            </>
          )}
        </button>
      </div>
    </div>
  )
}

export default StyleSelector

