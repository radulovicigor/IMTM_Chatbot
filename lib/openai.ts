/**
 * OpenAI klijent i pomoćne funkcije
 * Optimizovano za PRECIZNOST
 */

import OpenAI from 'openai';
import { getConfig } from './config';

// Singleton OpenAI klijent
let openaiClient: OpenAI | null = null;

export function getOpenAIClient(): OpenAI {
  if (!openaiClient) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY nije postavljen u environment varijablama');
    }
    openaiClient = new OpenAI({ apiKey });
  }
  return openaiClient;
}

/**
 * Generiše embedding za dati tekst
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const client = getOpenAIClient();
  const config = getConfig();

  // Očisti tekst od višestrukih razmaka i newline-ova
  const cleanText = text.replace(/\s+/g, ' ').trim();

  const response = await client.embeddings.create({
    model: config.embedModel,
    input: cleanText,
  });

  return response.data[0].embedding;
}

/**
 * Generiše embeddings za više tekstova odjednom (batch)
 */
export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  const client = getOpenAIClient();
  const config = getConfig();

  // Očisti tekstove
  const cleanTexts = texts.map((t) => t.replace(/\s+/g, ' ').trim());

  const response = await client.embeddings.create({
    model: config.embedModel,
    input: cleanTexts,
  });

  return response.data.map((d) => d.embedding);
}

/**
 * Generiše streaming chat completion
 * Koristi NISKU temperaturu za maksimalnu preciznost
 */
export async function* streamChatCompletion(
  systemPrompt: string,
  messages: { role: 'user' | 'assistant'; content: string }[]
): AsyncGenerator<string, void, unknown> {
  const client = getOpenAIClient();
  const config = getConfig();

  const stream = await client.chat.completions.create({
    model: config.gptModel,
    messages: [{ role: 'system', content: systemPrompt }, ...messages],
    stream: true,
    temperature: 0.1, // VRLO NISKA temperatura za preciznost
    top_p: 0.9,       // Fokusiraniji odabir tokena
  });

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content;
    if (content) {
      yield content;
    }
  }
}

/**
 * Generiše chat completion (bez streaminga)
 */
export async function getChatCompletion(
  systemPrompt: string,
  messages: { role: 'user' | 'assistant'; content: string }[]
): Promise<string> {
  const client = getOpenAIClient();
  const config = getConfig();

  const response = await client.chat.completions.create({
    model: config.gptModel,
    messages: [{ role: 'system', content: systemPrompt }, ...messages],
    temperature: 0.1, // VRLO NISKA temperatura
    top_p: 0.9,
  });

  return response.choices[0]?.message?.content || '';
}
