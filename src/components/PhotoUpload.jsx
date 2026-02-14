import React, { useRef, useState } from 'react'
import { Upload, Camera, Image as ImageIcon, X, Sparkles, Dog, Cat, ChevronDown, ChevronUp } from 'lucide-react'

const POPULAR_DOG_BREEDS = [
  'Golden Retriever', 'Labrador', 'French Bulldog', 'German Shepherd',
  'Poodle', 'Bulldog', 'Beagle', 'Rottweiler', 'Dachshund', 'Corgi',
  'Husky', 'Shih Tzu', 'Pomeranian', 'Chihuahua', 'Maltese',
  'Yorkshire Terrier', 'Cavalier King Charles', 'Border Collie',
  'Australian Shepherd', 'Goldendoodle', 'Cockapoo', 'Cavapoo',
  'Bernese Mountain Dog', 'Great Dane', 'Boxer', 'Doberman',
  'Pitbull', 'Akita', 'Samoyed', 'Dalmatian',
]

const POPULAR_CAT_BREEDS = [
  'Tabby', 'Persian', 'Maine Coon', 'Siamese', 'Ragdoll',
  'British Shorthair', 'Bengal', 'Abyssinian', 'Sphynx', 'Scottish Fold',
  'Russian Blue', 'Birman', 'Oriental', 'Devon Rex', 'Bombay',
  'Norwegian Forest', 'Tonkinese', 'Turkish Angora', 'Himalayan',
  'American Shorthair', 'Exotic Shorthair', 'Burmese', 'Manx',
]

const PhotoUpload = ({ onNext, uploadedImage, setUploadedImage, petInfo, setPetInfo }) => {
  const fileInputRef = useRef(null)
  const [dragOver, setDragOver] = useState(false)
  const [error, setError] = useState(null)
  const [showPetInfo, setShowPetInfo] = useState(true)
  const [breedSuggestions, setBreedSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)

  const handleFileSelect = (file) => {
    setError(null)
    if (file) {
      if (!file.type.startsWith('image/')) {
        setError('Please upload an image file (JPG, PNG, WEBP)')
        return
      }

      if (file.size > 10 * 1024 * 1024) { // 10MB
        setError('File size must be less than 10MB')
        return
      }

      const reader = new FileReader()
      reader.onload = (e) => {
        setUploadedImage(e.target.result)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files[0]
    handleFileSelect(file)
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    setDragOver(true)
  }

  const handleDragLeave = () => {
    setDragOver(false)
  }

  const handleFileInput = (e) => {
    const file = e.target.files[0]
    handleFileSelect(file)
  }

  const removeImage = () => {
    setUploadedImage(null)
  }

  const handlePetTypeChange = (type) => {
    setPetInfo(prev => ({ ...prev, petType: type, breed: '' }))
    setBreedSuggestions([])
  }

  const handleBreedChange = (value) => {
    setPetInfo(prev => ({ ...prev, breed: value }))
    const breeds = petInfo.petType === 'cat' ? POPULAR_CAT_BREEDS : POPULAR_DOG_BREEDS
    if (value.length > 0) {
      const filtered = breeds.filter(b =>
        b.toLowerCase().includes(value.toLowerCase())
      )
      setBreedSuggestions(filtered.slice(0, 6))
      setShowSuggestions(true)
    } else {
      setBreedSuggestions([])
      setShowSuggestions(false)
    }
  }

  const selectBreed = (breed) => {
    setPetInfo(prev => ({ ...prev, breed }))
    setShowSuggestions(false)
    setBreedSuggestions([])
  }

  return (
    <div className="text-center relative">
      {/* Decorations */}
      <div className="absolute -top-6 -left-6 w-12 h-12 bg-accent border-4 border-black rounded-full flex items-center justify-center -rotate-12 shadow-hard hidden md:flex">
        <span className="text-2xl">📸</span>
      </div>

      <h2 className="text-4xl font-display font-black text-slate-900 dark:text-white mb-4 uppercase tracking-tight">
        Upload Your Photo
      </h2>
      <p className="text-slate-600 dark:text-slate-300 mb-8 font-medium text-lg">
        Choose your pet's cutest moment to turn into a custom sticker
      </p>

      {error && (
        <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border-l-4 border-red-500 text-red-700 dark:text-red-400 font-bold text-left mx-auto max-w-xl flex items-center gap-3 rounded-r-lg">
          <span className="text-xl">⚠️</span>
          {error}
        </div>
      )}

      {!uploadedImage ? (
        <div
          className={`
            relative border-4 border-dashed rounded-custom p-12 transition-all duration-300 bg-white dark:bg-slate-800
            ${dragOver
              ? 'border-primary bg-primary/10 scale-[1.02]'
              : 'border-slate-300 dark:border-slate-600 hover:border-primary hover:bg-slate-50 dark:hover:bg-slate-700/50'
            }
          `}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
        >
          <div className="space-y-6">
            <div className="w-20 h-20 bg-secondary border-4 border-black rounded-full flex items-center justify-center mx-auto shadow-hard rotate-3">
              <Upload className="w-8 h-8 text-black" />
            </div>

            <div>
              <h3 className="text-2xl font-display font-bold text-slate-900 dark:text-white mb-2">
                Drop your photo here
              </h3>
              <p className="text-slate-500 dark:text-slate-400 mb-6 font-medium">
                or click to browse from your device
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-primary flex items-center gap-2 px-6 py-3 text-lg"
                >
                  <ImageIcon className="w-5 h-5" />
                  Choose File
                </button>

                <button className="btn-secondary flex items-center gap-2 px-6 py-3 text-lg">
                  <Camera className="w-5 h-5" />
                  Take Photo
                </button>
              </div>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileInput}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        </div>
      ) : (
        <div className="space-y-8">
          <div className="relative inline-block group">
            <div className="absolute inset-0 bg-black translate-x-3 translate-y-3 rounded-2xl"></div>
            <img
              src={uploadedImage}
              alt="Uploaded pet"
              className="relative max-w-md max-h-96 rounded-2xl border-4 border-black object-cover bg-white"
            />
            <button
              onClick={removeImage}
              className="absolute -top-4 -right-4 w-12 h-12 bg-red-500 text-white border-4 border-black rounded-full flex items-center justify-center hover:bg-red-600 transition-transform hover:scale-110 shadow-hard z-10"
            >
              <X className="w-6 h-6 stroke-[3]" />
            </button>
          </div>

          {/* ── About Your Pet Section ── */}
          <div className="max-w-lg mx-auto text-left">
            <button
              onClick={() => setShowPetInfo(!showPetInfo)}
              className="w-full flex items-center justify-between bg-gradient-to-r from-amber-50 to-pink-50 dark:from-slate-700 dark:to-slate-700 border-4 border-black rounded-2xl px-5 py-3 shadow-hard hover:translate-y-[2px] hover:shadow-none transition-all"
            >
              <span className="flex items-center gap-2">
                <span className="text-xl">🐾</span>
                <span className="font-display font-black text-slate-900 dark:text-white uppercase text-lg">
                  About Your Pet
                </span>
                <span className="text-xs font-bold text-slate-400 ml-1 normal-case">(helps improve sticker quality)</span>
              </span>
              {showPetInfo ? (
                <ChevronUp className="w-5 h-5 text-slate-500" />
              ) : (
                <ChevronDown className="w-5 h-5 text-slate-500" />
              )}
            </button>

            {showPetInfo && (
              <div className="mt-4 bg-white dark:bg-slate-800 border-4 border-black rounded-2xl p-5 shadow-hard space-y-5 animate-slide-up">
                {/* Pet Type Toggle */}
                <div>
                  <label className="block text-sm font-black uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-3">
                    What kind of pet?
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => handlePetTypeChange('dog')}
                      className={`
                        flex items-center justify-center gap-3 p-4 rounded-xl border-4 transition-all font-display font-black text-lg uppercase
                        ${petInfo?.petType === 'dog'
                          ? 'border-black bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 shadow-hard -translate-y-1 rotate-[-1deg]'
                          : 'border-slate-200 dark:border-slate-600 text-slate-400 hover:border-slate-400'
                        }
                      `}
                    >
                      <span className="text-3xl">🐕</span>
                      Dog
                    </button>
                    <button
                      onClick={() => handlePetTypeChange('cat')}
                      className={`
                        flex items-center justify-center gap-3 p-4 rounded-xl border-4 transition-all font-display font-black text-lg uppercase
                        ${petInfo?.petType === 'cat'
                          ? 'border-black bg-pink-100 dark:bg-pink-900/40 text-pink-800 dark:text-pink-200 shadow-hard -translate-y-1 rotate-[1deg]'
                          : 'border-slate-200 dark:border-slate-600 text-slate-400 hover:border-slate-400'
                        }
                      `}
                    >
                      <span className="text-3xl">🐱</span>
                      Cat
                    </button>
                  </div>
                </div>

                {/* Breed Input */}
                <div className="relative">
                  <label className="block text-sm font-black uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                    Breed <span className="normal-case font-medium">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={petInfo?.breed || ''}
                    onChange={(e) => handleBreedChange(e.target.value)}
                    onFocus={() => {
                      if (petInfo?.breed?.length > 0 && breedSuggestions.length > 0) {
                        setShowSuggestions(true)
                      }
                    }}
                    onBlur={() => {
                      // Delay hiding so clicks on suggestions register
                      setTimeout(() => setShowSuggestions(false), 200)
                    }}
                    placeholder={petInfo?.petType === 'cat' ? 'e.g. Tabby, Persian, Maine Coon' : 'e.g. Golden Retriever, Poodle, Corgi'}
                    className="w-full px-4 py-3 border-4 border-slate-200 dark:border-slate-600 rounded-xl bg-slate-50 dark:bg-slate-700 text-slate-900 dark:text-white font-bold focus:border-primary focus:outline-none transition-colors"
                  />
                  {/* Autocomplete Suggestions */}
                  {showSuggestions && breedSuggestions.length > 0 && (
                    <div className="absolute z-20 left-0 right-0 mt-1 bg-white dark:bg-slate-700 border-4 border-black rounded-xl shadow-hard overflow-hidden">
                      {breedSuggestions.map((breed) => (
                        <button
                          key={breed}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => selectBreed(breed)}
                          className="w-full px-4 py-2 text-left font-bold text-slate-700 dark:text-slate-200 hover:bg-primary/10 dark:hover:bg-primary/20 transition-colors"
                        >
                          {breed}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="btn-secondary text-lg px-6"
            >
              Choose Different
            </button>

            <button
              onClick={onNext}
              className="btn-primary text-lg px-8 flex items-center gap-2"
            >
              <Sparkles className="w-5 h-5" />
              Continue to Styles
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileInput}
            className="hidden"
          />
        </div>
      )}

      <div className="mt-8 flex flex-wrap justify-center gap-4 text-xs font-bold uppercase tracking-wide text-slate-400">
        <span className="bg-slate-100 dark:bg-slate-700 px-3 py-1 rounded-full">JPG, PNG, WEBP</span>
        <span className="bg-slate-100 dark:bg-slate-700 px-3 py-1 rounded-full">Max 10MB</span>
      </div>
    </div>
  )
}

export default PhotoUpload
