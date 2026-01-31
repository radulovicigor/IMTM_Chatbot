/**
 * Konfiguracija aplikacije
 * Optimizovano za MAKSIMALNU PRECIZNOST
 */

import type { Config } from './types';

export function getConfig(): Config {
  return {
    // Model - koristi najnoviji za najbolju preciznost
    gptModel: process.env.GPT_MODEL || 'gpt-5.2',
    embedModel: process.env.EMBED_MODEL || 'text-embedding-3-large',
    
    // Manji chunk-ovi = precizniji kontekst
    chunkSize: parseInt(process.env.CHUNK_SIZE || '800', 10),
    chunkOverlap: parseInt(process.env.CHUNK_OVERLAP || '150', 10),
    
    // Više rezultata za bolji kontekst
    topK: parseInt(process.env.TOP_K || '6', 10),
    
    // VIŠI prag relevantnosti - samo jako relevantni rezultati
    minRelevanceScore: parseFloat(process.env.MIN_RELEVANCE_SCORE || '0.35'),
  };
}

// Putanje za podatke
export const DATA_PATHS = {
  pdfs: './data/pdfs',
  vectorDb: './data/lancedb',
} as const;

// Naziv tabele u LanceDB
export const VECTOR_TABLE_NAME = 'documents';
