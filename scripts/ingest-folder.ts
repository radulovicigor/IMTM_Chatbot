#!/usr/bin/env npx tsx
/**
 * CLI skripta za indeksiranje svih PDF-ova iz foldera
 * Korištenje: npm run ingest:folder -- ./data/pdfs
 * 
 * OPTIMIZOVANO za memoriju
 */

import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';

// Učitaj .env fajl
import { config } from 'dotenv';
config();

// Lazy imports za bolju memoriju
async function ingestFolder(folderPath: string): Promise<void> {
  console.log('='.repeat(60));
  console.log('📁 Indeksiranje PDF-ova iz foldera:', folderPath);
  console.log('='.repeat(60));

  // Provjeri da li folder postoji
  const resolvedPath = path.resolve(folderPath);
  if (!fs.existsSync(resolvedPath)) {
    console.error(`❌ Folder ne postoji: ${resolvedPath}`);
    process.exit(1);
  }

  // Pronađi sve PDF fajlove
  const files = fs.readdirSync(resolvedPath).filter((f) =>
    f.toLowerCase().endsWith('.pdf')
  );

  if (files.length === 0) {
    console.log('⚠️ Nema PDF fajlova u folderu');
    process.exit(0);
  }

  console.log(`📄 Pronađeno ${files.length} PDF fajlova\n`);

  // Lazy import modula
  console.log('📦 Učitavanje modula...');
  const { parsePdf, cleanText } = await import('../lib/pdf');
  const { chunkText } = await import('../lib/chunk');
  const { generateEmbeddings } = await import('../lib/openai');
  const { addChunks } = await import('../lib/vectorstore');
  console.log('✅ Moduli učitani\n');

  let successCount = 0;
  let errorCount = 0;

  for (let i = 0; i < files.length; i++) {
    const filename = files[i];
    const filePath = path.join(resolvedPath, filename);

    console.log(`[${i + 1}/${files.length}] Procesiranje: ${filename}`);

    try {
      // Učitaj fajl
      const buffer = fs.readFileSync(filePath);
      const documentId = uuidv4();

      // Parsiraj PDF
      console.log('  📖 Parsiranje PDF-a...');
      const pdfResult = await parsePdf(buffer);
      console.log(`  📄 Pronađeno ${pdfResult.totalPages} stranica`);

      // Očisti tekst i spoji sve stranice
      console.log('  🧹 Čišćenje teksta...');
      const fullText = cleanText(pdfResult.text);
      console.log(`  📝 Ukupno karaktera: ${fullText.length}`);

      // Chunk-uj cijeli tekst odjednom (jednostavnije)
      console.log('  ✂️ Chunk-ovanje teksta...');
      const chunks = chunkText(fullText, documentId, filename, null);
      console.log(`  📦 Kreirano ${chunks.length} chunk-ova`);

      if (chunks.length === 0) {
        console.log('  ⚠️ Preskočeno - nema teksta za ekstraktovanje\n');
        continue;
      }

      // Generiši embeddings u manjim batch-evima
      console.log('  🧠 Generisanje embeddings-a...');
      const batchSize = 20; // Manji batch za stabilnost
      const allEmbeddings: number[][] = [];

      for (let j = 0; j < chunks.length; j += batchSize) {
        const batchEnd = Math.min(j + batchSize, chunks.length);
        const batchTexts = chunks.slice(j, batchEnd).map((c) => c.text);
        
        console.log(`     Batch ${Math.floor(j / batchSize) + 1}/${Math.ceil(chunks.length / batchSize)}...`);
        const batchEmbeddings = await generateEmbeddings(batchTexts);
        allEmbeddings.push(...batchEmbeddings);
        
        // Mali delay između batch-eva
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      // Pripremi za upis
      const chunksWithEmbeddings = chunks.map((chunk, idx) => ({
        id: chunk.id,
        text: chunk.text,
        vector: allEmbeddings[idx],
        metadata: chunk.metadata,
      }));

      // Upiši u vector store u batch-evima
      console.log('  💾 Upis u vector store...');
      const writeBatchSize = 50;
      for (let j = 0; j < chunksWithEmbeddings.length; j += writeBatchSize) {
        const batch = chunksWithEmbeddings.slice(j, j + writeBatchSize);
        await addChunks(batch);
      }

      console.log(`  ✅ Uspješno indeksirano\n`);
      successCount++;
      
      // Garbage collection hint
      if (global.gc) {
        global.gc();
      }
      
    } catch (error) {
      console.error(`  ❌ Greška: ${error instanceof Error ? error.message : 'Nepoznata greška'}\n`);
      errorCount++;
    }
  }

  console.log('='.repeat(60));
  console.log(`✅ Uspješno: ${successCount}`);
  console.log(`❌ Greške: ${errorCount}`);
  console.log('='.repeat(60));
}

// Main
const args = process.argv.slice(2);
const folderPath = args[0] || './data/pdfs';

ingestFolder(folderPath).catch((error) => {
  console.error('Fatalna greška:', error);
  process.exit(1);
});
