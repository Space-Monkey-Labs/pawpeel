import React, { useState, Suspense, lazy } from 'react'
import Header from './components/Header'
import PhotoUpload from './components/PhotoUpload'
import StyleSelector from './components/StyleSelector'
import CustomizationPanel from './components/CustomizationPanel'
import CheckoutFlow from './components/CheckoutFlow'
import { Heart, Star, Sparkles, Loader2 } from 'lucide-react'

// Lazy load LandingPage
const LandingPage = lazy(() => import('./components/LandingPage'))

function App() {
  const [showLanding, setShowLanding] = useState(true)
  const [currentStep, setCurrentStep] = useState(1)
  const [uploadedImage, setUploadedImage] = useState(null)
  const [selectedStyle, setSelectedStyle] = useState(null)
  const [customization, setCustomization] = useState({
    outlineWidth: 2,
    size: 'medium',
    backgroundColor: 'transparent'
  })

  const steps = [
    { id: 1, title: 'Upload Photo', component: PhotoUpload },
    { id: 2, title: 'Choose Style', component: StyleSelector },
    { id: 3, title: 'Customize', component: CustomizationPanel },
    { id: 4, title: 'Checkout', component: CheckoutFlow }
  ]

  const handleNext = () => {
    if (currentStep < steps.length) {
      setCurrentStep(currentStep + 1)
    }
  }

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1)
    }
  }

  const getCurrentComponent = () => {
    const step = steps.find(s => s.id === currentStep)
    const Component = step.component
    
    const commonProps = {
      onNext: handleNext,
      onBack: handleBack,
      uploadedImage,
      setUploadedImage,
      selectedStyle,
      setSelectedStyle,
      customization,
      setCustomization
    }

    return <Component {...commonProps} />
  }

  if (showLanding) {
    return (
      <Suspense fallback={
        <div className="min-h-screen flex items-center justify-center bg-background-light">
          <Loader2 className="w-12 h-12 animate-spin text-primary" />
        </div>
      }>
        <LandingPage onStart={() => setShowLanding(false)} />
      </Suspense>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-pink-50 to-purple-50">
      <Header />
      
      {/* Progress Bar */}
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="flex items-center justify-between mb-8">
          {steps.map((step, index) => (
            <div key={step.id} className="flex items-center">
              <div className={`
                w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold
                ${currentStep >= step.id 
                  ? 'bg-gradient-to-r from-paw-orange to-paw-pink text-white' 
                  : 'bg-gray-200 text-gray-500'
                }
              `}>
                {currentStep > step.id ? (
                  <Heart className="w-5 h-5" />
                ) : (
                  step.id
                )}
              </div>
              <span className={`ml-2 text-sm font-medium ${
                currentStep >= step.id ? 'text-gray-900' : 'text-gray-500'
              }`}>
                {step.title}
              </span>
              {index < steps.length - 1 && (
                <div className={`mx-4 h-0.5 w-16 ${
                  currentStep > step.id ? 'bg-paw-orange' : 'bg-gray-200'
                }`} />
              )}
            </div>
          ))}
        </div>

        {/* Main Content */}
        <div className="card p-8">
          {getCurrentComponent()}
        </div>

        {/* Features Section */}
        {currentStep === 1 && (
          <div className="mt-12 grid md:grid-cols-3 gap-6">
            <div className="text-center p-6">
              <div className="w-12 h-12 bg-gradient-to-r from-paw-orange to-paw-pink rounded-full flex items-center justify-center mx-auto mb-4">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">Multiple Styles</h3>
              <p className="text-gray-600 text-sm">Choose from kawaii, toon, minimal, or line art styles</p>
            </div>
            <div className="text-center p-6">
              <div className="w-12 h-12 bg-gradient-to-r from-paw-pink to-paw-purple rounded-full flex items-center justify-center mx-auto mb-4">
                <Heart className="w-6 h-6 text-white" />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">Durable Vinyl</h3>
              <p className="text-gray-600 text-sm">Weather-resistant vinyl that lasts for years</p>
            </div>
            <div className="text-center p-6">
              <div className="w-12 h-12 bg-gradient-to-r from-paw-purple to-paw-blue rounded-full flex items-center justify-center mx-auto mb-4">
                <Star className="w-6 h-6 text-white" />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">Fast Shipping</h3>
              <p className="text-gray-600 text-sm">Quick turnaround and fast delivery to your door</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default App
