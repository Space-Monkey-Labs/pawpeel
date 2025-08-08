import React from 'react'
import { Heart } from 'lucide-react'

const Header = () => {
  return (
    <header className="bg-white shadow-sm border-b border-gray-100">
      <div className="max-w-6xl mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gradient-to-r from-paw-orange to-paw-pink rounded-full flex items-center justify-center">
              <Heart className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">PawPeel</h1>
              <p className="text-sm text-gray-600">Turn pet photos into stickers</p>
            </div>
          </div>
          
          <nav className="hidden md:flex items-center space-x-6">
            <a href="#" className="text-gray-600 hover:text-gray-900 font-medium">How it works</a>
            <a href="#" className="text-gray-600 hover:text-gray-900 font-medium">Gallery</a>
            <a href="#" className="text-gray-600 hover:text-gray-900 font-medium">Support</a>
            <button className="btn-secondary">Sign in</button>
          </nav>
        </div>
      </div>
    </header>
  )
}

export default Header
