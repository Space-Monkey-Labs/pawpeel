export const processImage = async (imageFile, styleId = 'tactical', petType = 'dog') => {
    const formData = new FormData()
    formData.append('file', imageFile)
    formData.append('style', styleId)
    formData.append('pet_type', petType)

    const apiUrl = import.meta.env.DEV ? 'http://localhost:8000/process-image' : 'https://pawpeel-production.up.railway.app/process-image'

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
        console.error('Error processing image:', error)
        throw error
    }
}

export const processImageWithProgress = async (imageFile, styleId = 'tactical', onProgress, petType = 'dog') => {
    const formData = new FormData()
    formData.append('file', imageFile)
    formData.append('style', styleId)
    formData.append('pet_type', petType)

    const apiUrl = import.meta.env.DEV ? 'http://localhost:8000/process-image-stream' : 'https://pawpeel-production.up.railway.app/process-image-stream'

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
}

export const dataURItoBlob = (dataURI) => {
    const byteString = atob(dataURI.split(',')[1])
    const mimeString = dataURI.split(',')[0].split(':')[1].split(';')[0]
    const ab = new ArrayBuffer(byteString.length)
    const ia = new Uint8Array(ab)
    for (let i = 0; i < byteString.length; i++) {
        ia[i] = byteString.charCodeAt(i)
    }
    return new Blob([ab], { type: mimeString })
}
