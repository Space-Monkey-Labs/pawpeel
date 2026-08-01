import React, { useState, useEffect, useRef } from 'react'
import { ArrowLeft, ArrowRight, Sparkles, Smile, Loader2, Shield, Flame, Crown, Rocket, Compass, Check } from 'lucide-react'
import { processImageWithProgress, dataURItoBlob } from '../services/api'

const StyleSelector = ({ onNext, onBack, uploadedImage, setUploadedImage, firebaseUrl, setFirebaseUrl, selectedStyle, setSelectedStyle, petInfo }) => {
  const [isProcessing, setIsProcessing] = useState(false)
  const [progressInfo, setProgressInfo] = useState({ message: '', progress: 0 })

  const loadingCardRef = useRef(null)

  useEffect(() => {
    if (isProcessing && loadingCardRef.current) {
      loadingCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [isProcessing])

  const styles = [
    {
      id: 'kawaii',
      name: 'Kawaii',
      description: 'Soft pastels, big eyes, maximum cute',
      icon: Sparkles,
      color: 'bg-pink-100',
      textColor: 'text-pink-600',
      iconBg: 'bg-pink-200',
      rot: '-rotate-1',
      previewImage: '/images/styles/kawaii-preview.png',
    },
    {
      id: 'toon',
      name: 'Cartoon',
      description: 'Bold colors, big fun expressions',
      icon: Smile,
      color: 'bg-amber-100',
      textColor: 'text-amber-600',
      iconBg: 'bg-amber-200',
      rot: 'rotate-1',
      previewImage: '/images/styles/cartoon-preview.png',
    },
    {
      id: 'tactical',
      name: 'Tactical',
      description: 'Combat vest, helmet, full kit',
      icon: Shield,
      color: 'bg-emerald-100',
      textColor: 'text-emerald-600',
      iconBg: 'bg-emerald-200',
      rot: '-rotate-1',
      previewImage: '/images/styles/tactical-preview.png',
    },
    {
      id: 'hypebeast',
      name: 'Hypebeast',
      description: 'Puffer jacket, gold chain, retro shades',
      icon: Flame,
      color: 'bg-indigo-100',
      textColor: 'text-indigo-600',
      iconBg: 'bg-indigo-200',
      rot: 'rotate-1',
      previewImage: '/images/styles/hypebeast-preview.png',
    },
    {
      id: 'royalty',
      name: 'Royalty',
      description: 'Crown, velvet cape, full regalia',
      icon: Crown,
      color: 'bg-rose-100',
      textColor: 'text-rose-600',
      iconBg: 'bg-rose-200',
      rot: '-rotate-1',
      previewImage: '/images/styles/royalty-preview.png',
    },
    {
      id: 'astronaut',
      name: 'Astronaut',
      description: 'Spacesuit and reflective bubble helmet',
      icon: Rocket,
      color: 'bg-sky-100',
      textColor: 'text-sky-600',
      iconBg: 'bg-sky-200',
      rot: 'rotate-1',
      previewImage: '/images/styles/astronaut-preview.png',
    },
    {
      id: 'camper',
      name: 'Cozy Camper',
      description: 'Knit sweater, backpack, bandana',
      icon: Compass,
      color: 'bg-orange-100',
      textColor: 'text-orange-600',
      iconBg: 'bg-orange-200',
      rot: '-rotate-1',
      previewImage: '/images/styles/camper-preview.png',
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

      const result = await processImageWithProgress(
        imageBlob,
        selectedStyle?.id,
        (event) => {
          setProgressInfo({ message: event.message, progress: event.progress })
        },
        petInfo?.petType || 'dog'
      )

      setUploadedImage(result.uri)
      if (result.firebaseUrl) {
        setFirebaseUrl(result.firebaseUrl)
      }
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
          <div 
            ref={loadingCardRef}
            className="bg-white/90 dark:bg-slate-800/90 border-4 border-black rounded-sticker shadow-hard p-8 flex flex-col items-center gap-5 w-72 -rotate-1"
          >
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
          Every style is a full costume, not a filter. Examples shown on other pets.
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

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {styles.map((style) => {
          const IconComponent = style.icon
          const isSelected = selectedStyle?.id === style.id

          return (
            <button
              key={style.id}
              type="button"
              onClick={() => !isProcessing && handleStyleSelect(style)}
              aria-pressed={isSelected}
              className={`
                relative rounded-sticker border-4 cursor-pointer transition-all duration-200 group overflow-hidden flex flex-col text-left
                ${isSelected
                  ? `border-black ${style.color} shadow-hard -translate-y-1 z-10`
                  : 'border-black bg-white dark:bg-slate-800 hover:shadow-hard hover:-translate-y-1'
                }
                ${isProcessing ? 'opacity-50 cursor-not-allowed pointer-events-none' : ''}
              `}
            >
              {/* Always-visible preview */}
              <div className={`aspect-square w-full border-b-4 border-black overflow-hidden relative ${style.iconBg}`}>
                {style.previewImage ? (
                  <img
                    src={style.previewImage}
                    alt={`${style.name} style example`}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <span className="text-slate-400 font-bold text-xs uppercase">Preview soon</span>
                  </div>
                )}

                <div className={`absolute top-2 left-2 w-8 h-8 ${isSelected ? 'bg-white' : style.iconBg} border-2 border-black rounded-lg flex items-center justify-center shadow-md`}>
                  <IconComponent className="w-4 h-4 text-black" />
                </div>

                {isSelected && !isProcessing && (
                  <div className="absolute top-2 right-2 w-8 h-8 bg-primary text-white border-2 border-black rounded-full flex items-center justify-center shadow-md">
                    <Check className="w-5 h-5 stroke-[4]" />
                  </div>
                )}
              </div>

              <div className="p-3 flex-grow">
                <h3 className="font-display font-black text-slate-900 dark:text-white uppercase tracking-tight leading-none text-base md:text-lg">
                  {style.name}
                </h3>
                <p className="text-slate-600 dark:text-slate-300 font-bold leading-tight text-xs mt-1">
                  {style.description}
                </p>
              </div>
            </button>
          )
        })}
      </div>

      <div className="pt-6 space-y-3">
        <p className="text-center text-xs font-bold uppercase tracking-wide text-slate-400">
          {selectedStyle
            ? 'Takes about 30 seconds. No charge until you order.'
            : 'Tap a style to continue'}
        </p>

        <div className="flex items-center justify-between gap-4">
          <button
            onClick={onBack}
            disabled={isProcessing}
            className="btn-secondary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
            Back
          </button>

          <button
            onClick={handleNext}
            disabled={!selectedStyle || isProcessing}
            className={`
              flex items-center justify-center gap-2 flex-grow px-6 py-4 rounded-full font-black text-lg transition-all border-4 border-black
              ${selectedStyle && !isProcessing
                ? 'bg-primary text-white shadow-hard hover:translate-y-[2px] hover:shadow-none'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed border-slate-300'
              }
            `}
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Creating…
              </>
            ) : (
              <>
                Create My Sticker
                <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

export default StyleSelector

