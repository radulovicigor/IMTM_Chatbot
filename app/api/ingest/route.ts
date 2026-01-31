/**
 * API Route: POST /api/ingest
 * Prima PDF upload, parsira, chunkuje, embeduje i upisuje u vector store
 */

import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import * as fs from 'fs';
import * as path from 'path';
import { parsePdf, cleanText } from '@/lib/pdf';
import { chunkDocument } from '@/lib/chunk';
import { generateEmbeddings } from '@/lib/openai';
import { addChunks } from '@/lib/vectorstore';
import { DATA_PATHS } from '@/lib/config';

// Maksimalna veličina fajla: 50MB
const MAX_FILE_SIZE = 50 * 1024 * 1024;

export async function POST(request: NextRequest) {
  try {
    // Parsiranje multipart form data
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json(
        { error: 'Fajl nije priložen' },
        { status: 400 }
      );
    }

    // Validacija tipa fajla
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      return NextResponse.json(
        { error: 'Samo PDF fajlovi su dozvoljeni' },
        { status: 400 }
      );
    }

    // Validacija veličine
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: `Fajl je prevelik. Maksimalna veličina je ${MAX_FILE_SIZE / 1024 / 1024}MB` },
        { status: 400 }
      );
    }

    // Generiši document ID
    const documentId = uuidv4();
    const filename = file.name;

    console.log(`[Ingest] Početak procesiranja: ${filename}`);

    // Konvertuj File u Buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Sačuvaj PDF na disk
    const pdfsDir = path.resolve(DATA_PATHS.pdfs);
    if (!fs.existsSync(pdfsDir)) {
      fs.mkdirSync(pdfsDir, { recursive: true });
    }

    const pdfPath = path.join(pdfsDir, `${documentId}_${filename}`);
    fs.writeFileSync(pdfPath, buffer);
    console.log(`[Ingest] PDF sačuvan: ${pdfPath}`);

    // Parsiraj PDF
    console.log(`[Ingest] Parsiranje PDF-a...`);
    const pdfResult = await parsePdf(buffer);
    console.log(`[Ingest] Pronađeno ${pdfResult.totalPages} stranica`);

    // Očisti tekst svake stranice
    const cleanedPages = pdfResult.pages.map((page) => ({
      pageNumber: page.pageNumber,
      text: cleanText(page.text),
    }));

    // Chunk-uj dokument
    console.log(`[Ingest] Chunk-ovanje teksta...`);
    const chunks = chunkDocument(cleanedPages, documentId, filename);
    console.log(`[Ingest] Kreirano ${chunks.length} chunk-ova`);

    if (chunks.length === 0) {
      // Obriši sačuvani PDF ako nema teksta
      fs.unlinkSync(pdfPath);
      return NextResponse.json(
        { error: 'PDF ne sadrži tekst koji se može ekstraktovati' },
        { status: 400 }
      );
    }

    // Generiši embeddings (u batch-evima od 100)
    console.log(`[Ingest] Generisanje embeddings-a...`);
    const batchSize = 100;
    const allEmbeddings: number[][] = [];

    for (let i = 0; i < chunks.length; i += batchSize) {
      const batchTexts = chunks.slice(i, i + batchSize).map((c) => c.text);
      const batchEmbeddings = await generateEmbeddings(batchTexts);
      allEmbeddings.push(...batchEmbeddings);
      console.log(`[Ingest] Embeddings batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(chunks.length / batchSize)}`);
    }

    // Pripremi chunk-ove sa embeddings za upis
    const chunksWithEmbeddings = chunks.map((chunk, idx) => ({
      id: chunk.id,
      text: chunk.text,
      vector: allEmbeddings[idx],
      metadata: chunk.metadata,
    }));

    // Upiši u vector store
    console.log(`[Ingest] Upis u vector store...`);
    await addChunks(chunksWithEmbeddings);
    console.log(`[Ingest] Uspješno završeno`);

    return NextResponse.json({
      success: true,
      document_id: documentId,
      filename: filename,
      chunks_count: chunks.length,
      pages_count: pdfResult.totalPages,
      message: 'Dokument uspješno indeksiran',
    });
  } catch (error) {
    console.error('[Ingest] Greška:', error);
    
    const errorMessage = error instanceof Error ? error.message : 'Nepoznata greška';
    
    return NextResponse.json(
      { error: `Greška pri procesiranju dokumenta: ${errorMessage}` },
      { status: 500 }
    );
  }
}

// Konfiguracija za Next.js - dozvoli veće body
export const config = {
  api: {
    bodyParser: false,
  },
};

