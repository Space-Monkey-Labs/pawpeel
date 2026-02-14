// Interacts with the Python FastAPI backend

export const processImage = async (imageFile, styleId = 'original', petType = 'dog', breed = '') => {
    const formData = new FormData()
    formData.append('file', imageFile)
    formData.append('style', styleId)
    formData.append('pet_type', petType)
    formData.append('breed', breed)

    // Use the same hostname as the frontend to allow mobile/network testing
    const apiHost = window.location.hostname
    const apiUrl = `http://${apiHost}:8000/process-image`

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

/**
 * Process an image via the SSE streaming endpoint.
 * @param {Blob} imageFile - The image to process.
 * @param {string} styleId - Style identifier (e.g. 'kawaii', 'original').
 * @param {function} onProgress - Called with { step, message, progress } for each event.
 * @returns {Promise<string>} The final processed image as a data URI.
 */
export const processImageWithProgress = async (imageFile, styleId = 'original', onProgress, petType = 'dog', breed = '') => {
    const formData = new FormData()
    formData.append('file', imageFile)
    formData.append('style', styleId)
    formData.append('pet_type', petType)
    formData.append('breed', breed)

    const apiHost = window.location.hostname
    const apiUrl = `http://${apiHost}:8000/process-image-stream`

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

    while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })

        // Process complete SSE lines
        const lines = buffer.split('\n')
        buffer = lines.pop() // keep incomplete line in buffer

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

    return finalImageUri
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

