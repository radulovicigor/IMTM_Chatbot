/**
 * API Route: POST /api/chat
 * Prima poruku korisnika, pronalazi relevantne chunk-ove i vraća streaming odgovor
 */

import { NextRequest } from 'next/server';
import { generateEmbedding, streamChatCompletion } from '@/lib/openai';
import { searchSimilar, hasData } from '@/lib/vectorstore';
import { getSystemPrompt, getNoContextPrompt, formatContextFromResults } from '@/lib/prompts';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';
import { getConfig } from '@/lib/config';
import type { Source } from '@/lib/types';

export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const clientId = getClientIdentifier(request.headers);
    const rateLimit = checkRateLimit(clientId);

    if (!rateLimit.allowed) {
      return new Response(
        JSON.stringify({
          error: `Previše zahtjeva. Pokušajte ponovo za ${rateLimit.resetInSeconds} sekundi.`,
        }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': String(rateLimit.resetInSeconds),
          },
        }
      );
    }

    // Parsiranje body-ja
    const body = await request.json();
    const { message, history = [] } = body;

    // Validacija
    if (!message || typeof message !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Poruka je obavezna' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (message.trim().length === 0) {
      return new Response(
        JSON.stringify({ error: 'Poruka ne može biti prazna' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (message.length > 2000) {
      return new Response(
        JSON.stringify({ error: 'Poruka je predugačka (max 2000 karaktera)' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const config = getConfig();

    // Provjeri da li ima podataka u bazi
    const dataExists = await hasData();
    
    let sources: Source[] = [];
    let systemPrompt: string;

    if (!dataExists) {
      // Nema dokumenata u bazi
      systemPrompt = getNoContextPrompt();
    } else {
      // Generiši embedding za upit
      console.log('[Chat] Generisanje embedding-a za upit...');
      const queryEmbedding = await generateEmbedding(message);

      // Pretraži vector store
      console.log('[Chat] Pretraga vector store-a...');
      const searchResults = await searchSimilar(
        queryEmbedding,
        config.topK,
        config.minRelevanceScore
      );

      console.log(`[Chat] Pronađeno ${searchResults.length} relevantnih rezultata`);

      if (searchResults.length === 0) {
        // Nema relevantnih rezultata
        systemPrompt = getNoContextPrompt();
      } else {
        // Formatiraj kontekst
        const context = formatContextFromResults(searchResults);
        systemPrompt = getSystemPrompt(context);

        // Pripremi sources za frontend
        sources = searchResults.map((r) => ({
          filename: r.metadata.filename,
          page_number: r.metadata.page_number,
          chunk_index: r.metadata.chunk_index,
          snippet: r.text.slice(0, 200) + (r.text.length > 200 ? '...' : ''),
          score: r.score,
        }));
      }
    }

    // Pripremi history za chat - zadnjih 20 poruka za bolji kontekst
    const chatHistory = history.slice(-20).map((msg: { role: string; content: string }) => ({
      role: msg.role as 'user' | 'assistant',
      content: msg.content,
    }));

    // Dodaj trenutnu poruku
    chatHistory.push({ role: 'user' as const, content: message });

    // Kreiraj streaming response
    const encoder = new TextEncoder();
    const stream = new TransformStream();
    const writer = stream.writable.getWriter();

    // Pokreni streaming u background-u
    (async () => {
      try {
        // Prvo pošalji sources
        await writer.write(
          encoder.encode(`data: ${JSON.stringify({ type: 'sources', sources })}\n\n`)
        );

        // Stream-uj odgovor
        for await (const chunk of streamChatCompletion(systemPrompt, chatHistory)) {
          await writer.write(
            encoder.encode(`data: ${JSON.stringify({ type: 'content', content: chunk })}\n\n`)
          );
        }

        // Završi stream
        await writer.write(encoder.encode('data: [DONE]\n\n'));
      } catch (error) {
        console.error('[Chat] Streaming greška:', error);
        const errorMessage = error instanceof Error ? error.message : 'Nepoznata greška';
        await writer.write(
          encoder.encode(`data: ${JSON.stringify({ type: 'error', error: errorMessage })}\n\n`)
        );
      } finally {
        await writer.close();
      }
    })();

    return new Response(stream.readable, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'X-RateLimit-Remaining': String(rateLimit.remaining),
      },
    });
  } catch (error) {
    console.error('[Chat] Greška:', error);
    
    const errorMessage = error instanceof Error ? error.message : 'Nepoznata greška';
    
    return new Response(
      JSON.stringify({ error: `Greška: ${errorMessage}` }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

