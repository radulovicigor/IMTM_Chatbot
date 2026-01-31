/**
 * Chunking logika - JEDNOSTAVNA I EFIKASNA verzija
 */

import { getConfig } from './config';
import type { DocumentMetadata } from './types';
import { v4 as uuidv4 } from 'uuid';

export interface ChunkResult {
  id: string;
  text: string;
  metadata: DocumentMetadata;
}

/**
 * Dijeli tekst na chunk-ove sa overlap-om
 * Jednostavna implementacija koja radi na granicama rečenica
 */
export function chunkText(
  text: string,
  documentId: string,
  filename: string,
  pageNumber: number | null = null
): ChunkResult[] {
  const config = getConfig();
  const { chunkSize, chunkOverlap } = config;

  // Očisti tekst
  const cleanedText = text.replace(/\s+/g, ' ').trim();

  if (cleanedText.length === 0) {
    return [];
  }

  // Ako je tekst manji od chunk size, vrati kao jedan chunk
  if (cleanedText.length <= chunkSize) {
    return [
      {
        id: uuidv4(),
        text: cleanedText,
        metadata: {
          document_id: documentId,
          filename,
          page_number: pageNumber,
          chunk_index: 0,
          created_at: new Date().toISOString(),
        },
      },
    ];
  }

  const chunks: ChunkResult[] = [];
  let startIndex = 0;
  let chunkIndex = 0;

  while (startIndex < cleanedText.length) {
    let endIndex = Math.min(startIndex + chunkSize, cleanedText.length);

    // Ako nismo na kraju, pokušaj naći tačku ili razmak
    if (endIndex < cleanedText.length) {
      // Traži tačku unazad od endIndex
      const searchStart = Math.max(startIndex + Math.floor(chunkSize * 0.5), startIndex);
      let bestBreak = -1;
      
      for (let i = endIndex; i >= searchStart; i--) {
        const char = cleanedText[i];
        if (char === '.' || char === '!' || char === '?') {
          bestBreak = i + 1;
          break;
        }
      }
      
      if (bestBreak > startIndex) {
        endIndex = bestBreak;
      } else {
        // Fallback na razmak
        const lastSpace = cleanedText.lastIndexOf(' ', endIndex);
        if (lastSpace > startIndex) {
          endIndex = lastSpace;
        }
      }
    }

    const chunkContent = cleanedText.slice(startIndex, endIndex).trim();

    if (chunkContent.length > 30) {
      chunks.push({
        id: uuidv4(),
        text: chunkContent,
        metadata: {
          document_id: documentId,
          filename,
          page_number: pageNumber,
          chunk_index: chunkIndex,
          created_at: new Date().toISOString(),
        },
      });
      chunkIndex++;
    }

    // Pomjeri start - osiguraj napredak
    const newStart = endIndex - chunkOverlap;
    if (newStart <= startIndex) {
      startIndex = endIndex;
    } else {
      startIndex = newStart;
    }
    
    // Sigurnosna provjera - izlaz ako zapnemo
    if (startIndex >= cleanedText.length - 10) {
      break;
    }
  }

  return chunks;
}

/**
 * Chunk-uje cijeli dokument
 */
export function chunkDocument(
  pages: { pageNumber: number; text: string }[],
  documentId: string,
  filename: string
): ChunkResult[] {
  const allChunks: ChunkResult[] = [];
  let globalChunkIndex = 0;

  for (const page of pages) {
    const pageChunks = chunkText(
      page.text,
      documentId,
      filename,
      page.pageNumber
    );

    for (const chunk of pageChunks) {
      chunk.metadata.chunk_index = globalChunkIndex;
      allChunks.push(chunk);
      globalChunkIndex++;
    }
  }

  return allChunks;
}
