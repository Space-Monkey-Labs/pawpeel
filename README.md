# PawPeel 🐾

**Turn your pet's cutest moments into real stickers.**

PawPeel is a modern web application that lets users upload pet photos, customize them with various artistic styles, and order high-quality vinyl stickers. Built with React and styled with Tailwind CSS for a beautiful, responsive experience.

## ✨ Features

- **📸 Photo Upload**: Drag & drop or click to upload pet photos
- **🎨 Style Selection**: Choose from 4 artistic styles:
  - **Kawaii**: Cute Japanese style with soft colors
  - **Cartoon**: Bold cartoon style with vibrant colors  
  - **Minimal**: Clean, simple design with essential details
  - **Line Art**: Elegant line drawing style
- **🛠️ Customization Tools**:
  - Adjustable outline width (0-4px)
  - Multiple size options (2" to 5")
  - Background color selection
  - Real-time preview
- **🛒 Checkout Flow**:
  - Quantity selection with bulk discounts
  - Finish options (matte, glossy, holographic)
  - Multiple shipping speeds
  - Secure payment integration ready

## 🚀 Getting Started

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn

### Installation

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Start the development server**:
   ```bash
   npm run dev
   ```

3. **Open your browser** to `http://localhost:5173`

### Build for Production

```bash
npm run build
```

The built files will be in the `dist/` directory.

## 🎯 Usage

1. **Upload a Photo**: Drag and drop or click to select your pet's photo
2. **Choose Style**: Pick from kawaii, cartoon, minimal, or line art styles
3. **Customize**: Adjust outline, size, and background to your liking
4. **Checkout**: Select quantity, finish, and shipping options

## 🛠️ Tech Stack

- **Frontend**: React 18 with hooks
- **Styling**: Tailwind CSS with custom design system
- **Icons**: Lucide React
- **Build Tool**: Vite
- **Package Manager**: npm

## 🎨 Design System

### Colors
- **Orange**: `#FF8C42` (paw-orange)
- **Pink**: `#FF6B9D` (paw-pink) 
- **Purple**: `#A855F7` (paw-purple)
- **Blue**: `#3B82F6` (paw-blue)
- **Green**: `#10B981` (paw-green)

### Components
- Gradient buttons with hover effects
- Rounded cards with subtle shadows
- Progress indicator with paw icons
- Responsive grid layouts

## 📱 Responsive Design

The app is fully responsive and works great on:
- Desktop (1024px+)
- Tablet (768px - 1023px)
- Mobile (320px - 767px)

## 🔮 Future Enhancements

- **AI-powered background removal**
- **Multiple pets in one sticker**
- **Bulk ordering dashboard**
- **User accounts and order history**
- **Real-time style preview generation**
- **Integration with printing APIs**
- **Social sharing features**

## 🤝 Contributing

This is a demo project, but feel free to fork and enhance it! Some areas for improvement:

- Add real image processing/filters
- Integrate with payment processors (Stripe, PayPal)
- Connect to printing/fulfillment services
- Add user authentication
- Implement real-time style transformations


## Environment variables

Set these in Settings > Secrets (AI Studio) or your host's environment. Names only — never commit values. See `.env.example`.

| Variable | Required | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Yes | Server-side Gemini sticker generation |
| `STRIPE_PUBLISHABLE_KEY` | Yes (live payments) | Stripe checkout (browser-safe) |
| `STRIPE_SECRET_KEY` | Yes (live payments) | Stripe PaymentIntents (server only) |
| `STRIPE_WEBHOOK_SECRET` | Recommended | Verify Stripe webhook signatures |
| `FIREBASE_CREDENTIALS` | Yes | Firebase Admin service-account JSON (server only) |
| `FIREBASE_STORAGE_BUCKET` | Yes | Artwork storage bucket |
| `ADMIN_SECRET` | Yes | Fulfillment Portal admin passcode |
| `RESEND_API_KEY` | For email | Order/shipped/preview-recovery email via Resend |
| `TELEGRAM_BOT_TOKEN` | Optional | Owner order/lead alerts |
| `TELEGRAM_CHAT_ID` | Optional | Owner alert destination |
| `META_PIXEL_ID` | For CAPI | Must match the browser Meta pixel ID |
| `META_CAPI_ACCESS_TOKEN` | For CAPI | Meta Conversions API (server only) |
| `META_TEST_EVENT_CODE` | Testing only | Routes CAPI events to Test Events — remove in production |
| `TIKTOK_PIXEL_ID` | For Events API | Must match the browser TikTok pixel ID |
| `TIKTOK_EVENTS_ACCESS_TOKEN` | For Events API | TikTok Events API (server only) |

Run tests with `npm test`.

## 📄 License

This project is open source and available under the MIT License.

---

**Made with ❤️ for pet lovers everywhere!**
