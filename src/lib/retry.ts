// ============================================================
// Retry Utility — Automatic retries with exponential backoff
// ============================================================

export interface RetryOptions {
    maxRetries?: number;
    baseDelayMs?: number;
    maxDelayMs?: number;
    onRetry?: (error: Error, attempt: number) => void;
}

/**
 * Wraps an async function with automatic retry logic using exponential backoff.
 * Handles transient API errors (rate limits, timeouts, 5xx errors).
 */
export async function withRetry<T>(
    fn: () => Promise<T>,
    options: RetryOptions = {}
): Promise<T> {
    const {
        maxRetries = 3,
        baseDelayMs = 1000,
        maxDelayMs = 10000,
        onRetry,
    } = options;

    let lastError: Error | undefined;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            return await fn();
        } catch (error) {
            lastError = error instanceof Error ? error : new Error(String(error));

            // Don't retry on client errors (except rate limits)
            if (isNonRetryableError(lastError)) {
                throw lastError;
            }

            if (attempt < maxRetries) {
                const delay = Math.min(
                    baseDelayMs * Math.pow(2, attempt) + Math.random() * 500,
                    maxDelayMs
                );

                onRetry?.(lastError, attempt + 1);
                console.warn(
                    `[Retry] Attempt ${attempt + 1}/${maxRetries} after ${Math.round(delay)}ms: ${lastError.message}`
                );

                await sleep(delay);
            }
        }
    }

    throw lastError;
}

function isNonRetryableError(error: Error): boolean {
    const message = error.message.toLowerCase();
    // Don't retry validation errors or auth errors
    if (message.includes("400") && !message.includes("rate")) return true;
    if (message.includes("401") || message.includes("403")) return true;
    if (message.includes("404")) return true;
    return false;
}

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
