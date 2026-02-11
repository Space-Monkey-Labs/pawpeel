import React from 'react'
import { Heart, Sun, Moon } from 'lucide-react'

const Header = ({ darkMode, toggleDarkMode }) => {
  return (
    <header className="fixed top-0 w-full z-50 bg-white dark:bg-black border-b-4 border-black transition-colors duration-300">
      <div className="max-w-6xl mx-auto px-6 h-18 flex items-center justify-between py-2">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-secondary rounded-xl border-4 border-black flex items-center justify-center -rotate-6">
            <span className="material-symbols-rounded text-2xl text-black font-display font-bold">🐾</span>
          </div>
          <span className="font-display text-2xl font-black tracking-tight text-primary">PawPeel</span>
        </div>
        
        <div className="flex items-center gap-6">
          <nav className="hidden md:flex items-center space-x-6">
            <a href="#" className="font-display font-bold text-lg text-slate-900 dark:text-slate-100 hover:text-primary transition-colors">How it works</a>
            <a href="#" className="font-display font-bold text-lg text-slate-900 dark:text-slate-100 hover:text-primary transition-colors">Gallery</a>
            <a href="#" className="font-display font-bold text-lg text-slate-900 dark:text-slate-100 hover:text-primary transition-colors">Support</a>
          </nav>
          
          <button 
            className="w-10 h-10 flex items-center justify-center rounded-full border-4 border-black bg-white dark:bg-slate-800 transition-colors"
            onClick={toggleDarkMode}
          >
            {darkMode ? (
              <Sun className="w-5 h-5 text-white" />
            ) : (
              <Moon className="w-5 h-5 text-black" />
            )}
          </button>
        </div>
      </div>
    </header>
  )
}

export default Header
