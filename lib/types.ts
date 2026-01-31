/**
 * Tipovi za RAG chatbot sistem
 */

// Metapodaci za dokument
export interface DocumentMetadata {
  document_id: string;
  filename: string;
  page_number: number | null;
  chunk_index: number;
  created_at: string;
  total_pages?: number;
}

// Chunk teksta sa embeddingom
export interface TextChunk {
  id: string;
  text: string;
  vector: number[];
  metadata: DocumentMetadata;
}

// Rezultat pretrage
export interface SearchResult {
  id: string;
  text: string;
  metadata: DocumentMetadata;
  score: number;
}

// Poruka u chatu
export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

// Izvor citata
export interface Source {
  filename: string;
  page_number: number | null;
  chunk_index: number;
  snippet: string;
  score: number;
}

// Odgovor chat API-ja
export interface ChatResponse {
  answer: string;
  sources: Source[];
}

// Dokument info za listu
export interface DocumentInfo {
  document_id: string;
  filename: string;
  total_chunks: number;
  total_pages: number | null;
  created_at: string;
}

// Rezultat ingest-a
export interface IngestResult {
  success: boolean;
  document_id: string;
  filename: string;
  chunks_count: number;
  pages_count: number | null;
  message: string;
}

// Konfiguracija
export interface Config {
  gptModel: string;
  embedModel: string;
  chunkSize: number;
  chunkOverlap: number;
  topK: number;
  minRelevanceScore: number;
}

// API Error response
export interface ApiError {
  error: string;
  details?: string;
}

// Podaci za LanceDB tabelu
export interface VectorRecord {
  id: string;
  text: string;
  vector: number[];
  document_id: string;
  filename: string;
  page_number: number | null;
  chunk_index: number;
  created_at: string;
}

