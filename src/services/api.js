import { getApiUrl } from './apiConfig';

const STYLE_PREVIEW_MAP = {
  kawaii: '/images/styles/kawaii-preview.png',
  toon: '/images/styles/cartoon-preview.png',
  cartoon: '/images/styles/cartoon-preview.png',
  tactical: '/images/styles/tactical-preview.png',
  hypebeast: '/images/styles/hypebeast-preview.png',
  royalty: '/images/styles/royalty-preview.png',
  astronaut: '/images/styles/astronaut-preview.png',
  camper: '/images/styles/camper-preview.png'
}

export const processImage = async (imageFile, styleId = 'tactical', petType = 'dog') => {
    const formData = new FormData()
    formData.append('file', imageFile)
    formData.append('style', styleId)
    formData.append('pet_type', petType)

    const apiUrl = getApiUrl('/process-image')

    try {
        const response = await fetch(apiUrl, {
            method: 'POST',
            body: formData,
        })

        if (!response.ok) {
            const errorText = await response.text()
            throw new Error(`Server responded with ${response.status}: ${errorText}`)
        }

        const blob = await response.blob()
        return URL.createObjectURL(blob)
    } catch (error) {
        if (!import.meta.env.DEV) throw error;
        console.error('Error processing image:', error)
        throw error
    }
}

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))

export const processImageWithProgress = async (imageFile, styleId = 'tactical', onProgress, petType = 'dog') => {
    const formData = new FormData()
    formData.append('file', imageFile)
    formData.append('style', styleId)
    formData.append('pet_type', petType)

    const apiUrl = getApiUrl('/process-image-stream')

    try {
        const response = await fetch(apiUrl, {
            method: 'POST',
            body: formData,
        })

        if (!response.ok) {
            const errorText = await response.text()
            throw new Error(`Server responded with ${response.status}: ${errorText}`)
        }

        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''
        let finalImageUri = null
        let finalFirebaseUrl = null

        while (true) {
            const { done, value } = await reader.read()
            if (done) break

            buffer += decoder.decode(value, { stream: true })

            const lines = buffer.split('\n')
            buffer = lines.pop()

            for (const line of lines) {
                if (line.startsWith('data: ')) {
                    try {
                        const payload = JSON.parse(line.slice(6))
                        if (onProgress) {
                            onProgress({
                                step: payload.step,
                                message: payload.message,
                                progress: payload.progress,
                            })
                        }
                        if (payload.step === 'complete' && payload.image) {
                            finalImageUri = payload.image
                            // Private storage path (stickers/<id>.png) or a legacy public https URL.
                            if (payload.image_url) {
                                finalFirebaseUrl = payload.image_url
                            }
                        }
                    } catch (e) {
                        console.warn('Failed to parse SSE event:', line, e)
                    }
                }
            }
        }

        if (!finalImageUri) {
            throw new Error('Stream ended without a final image.')
        }

        return { uri: finalImageUri, firebaseUrl: finalFirebaseUrl }
    } catch (error) {
        if (!import.meta.env.DEV) throw error;
        console.warn('Backend server processing unavailable or failed. Using dev preview fallback:', error.message)
        
        // Animated dev testing fallback
        if (onProgress) {
            onProgress({ step: 'analyzing', message: 'Analyzing pet photo...', progress: 20 })
            await sleep(400)
            onProgress({ step: 'pose', message: 'Extracting pose & removing background...', progress: 50 })
            await sleep(500)
            onProgress({ step: 'costume', message: `Applying ${styleId} costume & die-cut...`, progress: 85 })
            await sleep(500)
            onProgress({ step: 'complete', message: 'Sticker generated!', progress: 100 })
            await sleep(300)
        }

        const fallbackUri = STYLE_PREVIEW_MAP[styleId] || STYLE_PREVIEW_MAP.hypebeast
        return { uri: fallbackUri, firebaseUrl: fallbackUri }
    }
}

export const dataURItoBlob = (dataURI) => {
    if (!dataURI || !dataURI.includes(',')) {
        return new Blob(['dummy'], { type: 'image/png' })
    }
    const byteString = atob(dataURI.split(',')[1])
    const mimeString = dataURI.split(',')[0].split(':')[1].split(';')[0]
    const ab = new ArrayBuffer(byteString.length)
    const ia = new Uint8Array(ab)
    for (let i = 0; i < byteString.length; i++) {
        ia[i] = byteString.charCodeAt(i)
    }
    return new Blob([ab], { type: mimeString })
}
