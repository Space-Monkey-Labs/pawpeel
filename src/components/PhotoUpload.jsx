import React, { useRef, useState } from 'react'
import { Upload, Camera, Image as ImageIcon, X } from 'lucide-react'

const PhotoUpload = ({ onNext, uploadedImage, setUploadedImage }) => {
  const fileInputRef = useRef(null)
  const [dragOver, setDragOver] = useState(false)

  const handleFileSelect = (file) => {
    if (file && file.type.startsWith('image/')) {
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
    <div className="text-center">
      <h2 className="text-3xl font-bold text-gray-900 mb-2">
        Upload Your Pet's Photo
      </h2>
      <p className="text-gray-600 mb-8">
        Choose your pet's cutest moment to turn into a custom sticker
      </p>

      {!uploadedImage ? (
        <div
          className={`
            relative border-2 border-dashed rounded-2xl p-12 transition-all duration-200
            ${dragOver 
              ? 'border-paw-orange bg-orange-50' 
              : 'border-gray-300 hover:border-paw-orange hover:bg-orange-50/50'
            }
          `}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
        >
          <div className="space-y-6">
            <div className="w-16 h-16 bg-gradient-to-r from-paw-orange to-paw-pink rounded-full flex items-center justify-center mx-auto">
              <Upload className="w-8 h-8 text-white" />
            </div>
            
            <div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">
                Drop your photo here
              </h3>
              <p className="text-gray-500 mb-4">
                or click to browse from your device
              </p>
              
              <div className="flex items-center justify-center space-x-4">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-primary"
                >
                  <ImageIcon className="w-4 h-4 mr-2" />
                  Choose File
                </button>
                
                <button className="btn-secondary">
                  <Camera className="w-4 h-4 mr-2" />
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
        <div className="space-y-6">
          <div className="relative inline-block">
            <img
              src={uploadedImage}
              alt="Uploaded pet"
              className="max-w-md max-h-96 rounded-2xl shadow-lg mx-auto"
            />
            <button
              onClick={removeImage}
              className="absolute -top-2 -right-2 w-8 h-8 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          
          <div className="flex items-center justify-center space-x-4">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="btn-secondary"
            >
              Choose Different Photo
            </button>
            
            <button
              onClick={onNext}
              className="btn-primary"
            >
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

      <div className="mt-8 text-sm text-gray-500">
        <p>Supported formats: JPG, PNG, WEBP • Max size: 10MB</p>
        <p className="mt-1">For best results, use high-resolution photos with good lighting</p>
      </div>
    </div>
  )
}

export default PhotoUpload
