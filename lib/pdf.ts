/**
 * PDF parsiranje i ekstrakcija teksta
 * 
 * NAPOMENA: pdf-parse biblioteka ima ograničenja:
 * - Vraća kompletan tekst bez preciznog mapiranja na stranice
 * - Page number je APROKSIMACIJA bazirana na poziciji u tekstu
 * - Za preciznije mapiranje bi trebao pdfjs-dist, ali je kompleksniji
 */

import pdfParse from 'pdf-parse';

export interface PdfPage {
  pageNumber: number;
  text: string;
}

export interface PdfParseResult {
  text: string;
  pages: PdfPage[];
  totalPages: number;
  metadata: {
    title?: string;
    author?: string;
    creationDate?: string;
  };
}

/**
 * Parsira PDF buffer i vraća tekst sa aproksimativnim page brojevima
 */
export async function parsePdf(buffer: Buffer): Promise<PdfParseResult> {
  const result = await pdfParse(buffer, {
    // Omogući ekstrakciju po stranicama ako je moguće
    pagerender: undefined,
  });

  const totalPages = result.numpages;
  const fullText = result.text;

  // Pokušaj podijeliti tekst na stranice
  // pdf-parse koristi "\n\n" kao separator između stranica u nekim slučajevima
  // ali to nije garantovano - ovo je aproksimacija
  const pages = splitTextIntoPages(fullText, totalPages);

  return {
    text: fullText,
    pages,
    totalPages,
    metadata: {
      title: result.info?.Title,
      author: result.info?.Author,
      creationDate: result.info?.CreationDate,
    },
  };
}

/**
 * Dijeli tekst na aproksimativne stranice
 * Ovo je heuristika jer pdf-parse ne vraća precizne granice stranica
 */
function splitTextIntoPages(text: string, totalPages: number): PdfPage[] {
  if (totalPages <= 0) {
    return [{ pageNumber: 1, text }];
  }

  // Podijeli na paragrafe
  const paragraphs = text.split(/\n\s*\n/);
  
  if (paragraphs.length <= totalPages) {
    // Ako ima manje paragrafa nego stranica, svaki paragraf je stranica
    return paragraphs.map((p, i) => ({
      pageNumber: i + 1,
      text: p.trim(),
    })).filter(p => p.text.length > 0);
  }

  // Rasporedi paragrafe ravnomjerno po stranicama
  const pages: PdfPage[] = [];
  const paragraphsPerPage = Math.ceil(paragraphs.length / totalPages);

  for (let i = 0; i < totalPages; i++) {
    const start = i * paragraphsPerPage;
    const end = Math.min(start + paragraphsPerPage, paragraphs.length);
    const pageText = paragraphs.slice(start, end).join('\n\n').trim();
    
    if (pageText.length > 0) {
      pages.push({
        pageNumber: i + 1,
        text: pageText,
      });
    }
  }

  return pages;
}

/**
 * Pronalazi aproksimativni broj stranice za dati chunk teksta
 */
export function findPageNumber(
  chunkText: string,
  pages: PdfPage[]
): number | null {
  if (pages.length === 0) return null;

  // Uzmi prvih 100 karaktera chunk-a za pretragu
  const searchText = chunkText.slice(0, 100).toLowerCase();

  for (const page of pages) {
    if (page.text.toLowerCase().includes(searchText)) {
      return page.pageNumber;
    }
  }

  // Ako nije pronađeno, vrati null
  return null;
}

/**
 * Čisti tekst od nepotrebnih karaktera
 * Podržava crnogorski/srpski tekst (ćirilica i latinica)
 */
export function cleanText(text: string): string {
  return text
    // Zamijeni multiple whitespace sa jednim razmakom
    .replace(/\s+/g, ' ')
    // Ukloni kontrolne karaktere osim newline
    .replace(/[\x00-\x09\x0B-\x1F\x7F]/g, '')
    // Normalizuj Unicode (NFC forma za crnogorski)
    .normalize('NFC')
    .trim();
}

