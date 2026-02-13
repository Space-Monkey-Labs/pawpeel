import React, { useRef, useState } from 'react'
import { Upload, Camera, Image as ImageIcon, X, Sparkles } from 'lucide-react'

const PhotoUpload = ({ onNext, uploadedImage, setUploadedImage }) => {
  const fileInputRef = useRef(null)
  const [dragOver, setDragOver] = useState(false)

  const [error, setError] = useState(null)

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
