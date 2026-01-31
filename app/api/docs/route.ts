/**
 * API Route: /api/docs
 * GET - vraća listu dokumenata
 * DELETE - briše dokument po ID-u
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDocumentsList, deleteDocument } from '@/lib/vectorstore';
import * as fs from 'fs';
import * as path from 'path';
import { DATA_PATHS } from '@/lib/config';

export async function GET() {
  try {
    const documents = await getDocumentsList();
    
    return NextResponse.json({
      success: true,
      documents,
      count: documents.length,
    });
  } catch (error) {
    console.error('[Docs] Greška pri dohvatanju dokumenata:', error);
    
    return NextResponse.json(
      { error: 'Greška pri dohvatanju liste dokumenata' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const documentId = searchParams.get('id');

    if (!documentId) {
      return NextResponse.json(
        { error: 'Document ID nije naveden' },
        { status: 400 }
      );
    }

    // Obriši iz vector store-a
    const deleted = await deleteDocument(documentId);

    if (!deleted) {
      return NextResponse.json(
        { error: 'Greška pri brisanju dokumenta iz baze' },
        { status: 500 }
      );
    }

    // Pokušaj obrisati PDF fajl sa diska
    try {
      const pdfsDir = path.resolve(DATA_PATHS.pdfs);
      const files = fs.readdirSync(pdfsDir);
      
      for (const file of files) {
        if (file.startsWith(documentId)) {
          const filePath = path.join(pdfsDir, file);
          fs.unlinkSync(filePath);
          console.log(`[Docs] Obrisan PDF: ${filePath}`);
          break;
        }
      }
    } catch (fsError) {
      console.warn('[Docs] Upozorenje - PDF fajl nije pronađen ili nije obrisan:', fsError);
      // Ne vraćaj grešku - vector store je uspješno ažuriran
    }

    return NextResponse.json({
      success: true,
      message: 'Dokument uspješno obrisan',
    });
  } catch (error) {
    console.error('[Docs] Greška pri brisanju dokumenta:', error);
    
    return NextResponse.json(
      { error: 'Greška pri brisanju dokumenta' },
      { status: 500 }
    );
  }
}

