/**
 * LanceDB vector store za pohranu i pretragu embeddings-a
 */

import * as lancedb from '@lancedb/lancedb';
import { DATA_PATHS, VECTOR_TABLE_NAME } from './config';
import type { VectorRecord, SearchResult, DocumentInfo } from './types';
import * as fs from 'fs';
import * as path from 'path';

// Singleton database connection
let db: lancedb.Connection | null = null;

/**
 * Inicijalizuje LanceDB konekciju
 */
export async function initVectorStore(): Promise<lancedb.Connection> {
  if (db) {
    return db;
  }

  // Osiguraj da direktorij postoji
  const dbPath = path.resolve(DATA_PATHS.vectorDb);
  if (!fs.existsSync(dbPath)) {
    fs.mkdirSync(dbPath, { recursive: true });
  }

  db = await lancedb.connect(dbPath);
  return db;
}

/**
 * Dohvata ili kreira tabelu za dokumente
 */
async function getOrCreateTable(
  database: lancedb.Connection
): Promise<lancedb.Table> {
  const tableNames = await database.tableNames();

  if (tableNames.includes(VECTOR_TABLE_NAME)) {
    return database.openTable(VECTOR_TABLE_NAME);
  }

  // Kreiraj praznu tabelu sa početnim redom koji ćemo odmah obrisati
  // LanceDB zahtijeva bar jedan red pri kreiranju
  const initialData: VectorRecord[] = [
    {
      id: '__init__',
      text: 'init',
      vector: new Array(3072).fill(0), // text-embedding-3-large dimenzija
      document_id: '__init__',
      filename: '__init__',
      page_number: -1, // -1 znači nepoznato
      chunk_index: 0,
      created_at: new Date().toISOString(),
    },
  ];

  const table = await database.createTable(VECTOR_TABLE_NAME, initialData);
  
  // Obriši inicijalni red
  await table.delete('id = "__init__"');

  return table;
}

/**
 * Dodaje chunk-ove u vector store
 */
export async function addChunks(
  chunks: {
    id: string;
    text: string;
    vector: number[];
    metadata: {
      document_id: string;
      filename: string;
      page_number: number | null;
      chunk_index: number;
      created_at: string;
    };
  }[]
): Promise<void> {
  const database = await initVectorStore();
  const table = await getOrCreateTable(database);

  const records: VectorRecord[] = chunks.map((chunk) => ({
    id: chunk.id,
    text: chunk.text,
    vector: chunk.vector,
    document_id: chunk.metadata.document_id,
    filename: chunk.metadata.filename,
    page_number: chunk.metadata.page_number ?? -1, // -1 ako nije poznato
    chunk_index: chunk.metadata.chunk_index,
    created_at: chunk.metadata.created_at,
  }));

  await table.add(records);
}

/**
 * Pretražuje vector store po sličnosti
 */
export async function searchSimilar(
  queryVector: number[],
  topK: number = 5,
  minScore: number = 0.3
): Promise<SearchResult[]> {
  const database = await initVectorStore();
  
  try {
    const table = await database.openTable(VECTOR_TABLE_NAME);
    
    const results = await table
      .vectorSearch(queryVector)
      .limit(topK)
      .toArray();

    // LanceDB vraća _distance, pretvaramo u similarity score
    // Cosine distance: score = 1 - distance (za normalizovane vektore)
    return results
      .map((r) => ({
        id: r.id as string,
        text: r.text as string,
        metadata: {
          document_id: r.document_id as string,
          filename: r.filename as string,
          page_number: r.page_number as number | null,
          chunk_index: r.chunk_index as number,
          created_at: r.created_at as string,
        },
        // LanceDB koristi L2 distance po defaultu, pretvaramo u similarity
        score: 1 / (1 + (r._distance as number)),
      }))
      .filter((r) => r.score >= minScore);
  } catch (error) {
    // Ako tabela ne postoji, vrati prazan niz
    console.error('Greška pri pretrazi:', error);
    return [];
  }
}

/**
 * Dohvata listu svih dokumenata
 */
export async function getDocumentsList(): Promise<DocumentInfo[]> {
  const database = await initVectorStore();
  
  try {
    const table = await database.openTable(VECTOR_TABLE_NAME);
    const allRecords = await table.query().toArray();

    // Grupiši po document_id
    const documentsMap = new Map<string, {
      document_id: string;
      filename: string;
      chunks: number;
      maxPage: number | null;
      created_at: string;
    }>();

    for (const record of allRecords) {
      const docId = record.document_id as string;
      
      if (!documentsMap.has(docId)) {
        documentsMap.set(docId, {
          document_id: docId,
          filename: record.filename as string,
          chunks: 0,
          maxPage: null,
          created_at: record.created_at as string,
        });
      }

      const doc = documentsMap.get(docId)!;
      doc.chunks++;
      
      const pageNum = record.page_number as number | null;
      if (pageNum !== null) {
        doc.maxPage = Math.max(doc.maxPage || 0, pageNum);
      }
    }

    return Array.from(documentsMap.values()).map((doc) => ({
      document_id: doc.document_id,
      filename: doc.filename,
      total_chunks: doc.chunks,
      total_pages: doc.maxPage,
      created_at: doc.created_at,
    }));
  } catch (error) {
    console.error('Greška pri dohvatanju dokumenata:', error);
    return [];
  }
}

/**
 * Briše dokument iz vector store-a
 */
export async function deleteDocument(documentId: string): Promise<boolean> {
  const database = await initVectorStore();
  
  try {
    const table = await database.openTable(VECTOR_TABLE_NAME);
    await table.delete(`document_id = "${documentId}"`);
    return true;
  } catch (error) {
    console.error('Greška pri brisanju dokumenta:', error);
    return false;
  }
}

/**
 * Provjerava da li vector store ima podatke
 */
export async function hasData(): Promise<boolean> {
  const database = await initVectorStore();
  
  try {
    const tableNames = await database.tableNames();
    if (!tableNames.includes(VECTOR_TABLE_NAME)) {
      return false;
    }
    
    const table = await database.openTable(VECTOR_TABLE_NAME);
    const count = await table.countRows();
    return count > 0;
  } catch {
    return false;
  }
}

