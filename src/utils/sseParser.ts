export interface StickerStreamEvent {
  step: string;
  message: string;
  progress: number;
  image?: string;
  image_url?: string;
}

export interface SseParseResult {
  events: StickerStreamEvent[];
  remainder: string;
}

/**
 * Incrementally parses Server-Sent Events (`data: {...}\n`) chunks from a text stream.
 * Preserves any trailing incomplete line in `remainder` for the next chunk.
 */
export function parseSseChunk(
  existingBuffer: string,
  incomingText: string,
  flush = false
): SseParseResult {
  const combined = existingBuffer + incomingText;
  const rawLines = combined.split(/\r?\n/);
  const remainder = flush ? '' : (rawLines.pop() ?? '');
  const events: StickerStreamEvent[] = [];

  for (const rawLine of rawLines) {
    const line = rawLine.trim();
    if (!line.startsWith('data:')) continue;
    const jsonPayload = line.slice(5).trim();
    if (!jsonPayload) continue;

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(jsonPayload) as Record<string, unknown>;
    } catch {
      continue;
    }

    events.push({
      step: typeof parsed.step === 'string' ? parsed.step : 'processing',
      message: typeof parsed.message === 'string' ? parsed.message : 'Crafting your sticker...',
      progress: typeof parsed.progress === 'number' ? parsed.progress : 50,
      image: typeof parsed.image === 'string' ? parsed.image : undefined,
      image_url: typeof parsed.image_url === 'string' ? parsed.image_url : undefined,
    });
  }

  return { events, remainder };
}

export function formatGenerationHttpError(status: number, rawDetail?: string): string {
  const detail = (rawDetail || '').trim();
  if (status === 429) {
    return detail || 'Too many generation requests right now. Please wait a minute and try again.';
  }
  if (status === 502 || status === 503 || status === 504) {
    return `The PawPeel Railway image server is currently unavailable (HTTP ${status}). Please check the Railway backend and tap Try again.`;
  }
  if (detail) {
    return detail;
  }
  return `Sticker generation request failed (HTTP ${status}). Please try again.`;
}

export interface ProgressDisplayState {
  step: string;
  message: string;
  progress: number;
}

/**
 * Merges an incoming server SSE progress event with the current displayed progress
 * so the progress bar never jumps backward mid-generation.
 */
export function mergeGenerationProgress(
  current: ProgressDisplayState,
  incoming: ProgressDisplayState
): ProgressDisplayState {
  const clampedIncoming = Math.max(0, Math.min(100, incoming.progress));
  if (incoming.step === 'starting') {
    return {
      step: incoming.step,
      message: incoming.message,
      progress: clampedIncoming,
    };
  }
  return {
    step: incoming.step,
    message: incoming.message || current.message,
    progress: Math.max(current.progress, clampedIncoming),
  };
}

/**
 * Gently advances the displayed progress up to 82% while awaiting slow server
 * responses or cold starts so users never see a frozen bar at 12%.
 */
export function tickSmoothProgress(current: ProgressDisplayState): ProgressDisplayState {
  if (current.progress >= 82 || current.step === 'complete') {
    return current;
  }
  const increment = current.progress < 45 ? 6 : current.progress < 70 ? 4 : 2;
  const nextProgress = Math.min(82, current.progress + increment);
  let nextMessage = current.message;
  if (current.step === 'starting' || current.step === 'uploading') {
    if (nextProgress >= 64) {
      nextMessage = 'Adding die-cut vinyl border & shading...';
    } else if (nextProgress >= 40) {
      nextMessage = 'Illustrating custom sticker artwork...';
    } else if (nextProgress >= 22) {
      nextMessage = 'Sending photo to sticker studio...';
    }
  }
  return {
    step: current.step,
    message: nextMessage,
    progress: nextProgress,
  };
}

