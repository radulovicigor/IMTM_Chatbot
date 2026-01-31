/**
 * Jednostavan in-memory rate limiter
 */

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

// In-memory storage za rate limiting
const rateLimitStore = new Map<string, RateLimitEntry>();

// Konfiguracija
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minut
const MAX_REQUESTS_PER_WINDOW = 20; // Max 20 zahtjeva po minutu

/**
 * Čisti istekle entries
 */
function cleanupExpired(): void {
  const now = Date.now();
  for (const [key, entry] of rateLimitStore.entries()) {
    if (now > entry.resetTime) {
      rateLimitStore.delete(key);
    }
  }
}

/**
 * Provjerava rate limit za dati identifier (IP ili session)
 * Vraća true ako je dozvoljen, false ako je prekoračen limit
 */
export function checkRateLimit(identifier: string): {
  allowed: boolean;
  remaining: number;
  resetInSeconds: number;
} {
  // Čisti istekle entries povremeno
  if (Math.random() < 0.1) {
    cleanupExpired();
  }

  const now = Date.now();
  const entry = rateLimitStore.get(identifier);

  if (!entry || now > entry.resetTime) {
    // Novi window
    rateLimitStore.set(identifier, {
      count: 1,
      resetTime: now + RATE_LIMIT_WINDOW_MS,
    });
    
    return {
      allowed: true,
      remaining: MAX_REQUESTS_PER_WINDOW - 1,
      resetInSeconds: Math.ceil(RATE_LIMIT_WINDOW_MS / 1000),
    };
  }

  // Postojeći window
  if (entry.count >= MAX_REQUESTS_PER_WINDOW) {
    return {
      allowed: false,
      remaining: 0,
      resetInSeconds: Math.ceil((entry.resetTime - now) / 1000),
    };
  }

  // Inkrementiraj count
  entry.count++;
  
  return {
    allowed: true,
    remaining: MAX_REQUESTS_PER_WINDOW - entry.count,
    resetInSeconds: Math.ceil((entry.resetTime - now) / 1000),
  };
}

/**
 * Dohvata IP adresu iz request headers
 */
export function getClientIdentifier(headers: Headers): string {
  // Probaj različite headere za IP
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }

  const realIp = headers.get('x-real-ip');
  if (realIp) {
    return realIp;
  }

  // Fallback
  return 'anonymous';
}

