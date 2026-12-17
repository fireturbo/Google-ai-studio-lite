/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.use(express.json({ limit: '50mb' }));

// Initialize GoogleGenAI client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || process.env.API_KEY || '',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Available models matching AI Studio standard & paid tiers
const AVAILABLE_MODELS = [
  { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen (Fast Text & General)', type: 'Standard', context: '1M' },
  { id: 'gemini-4-neon', name: 'Gemini 4 Neon (Advanced Reasoning & Coding)', type: 'Paid', context: '2M' },
  { id: 'gemini-4-carbon', name: 'Gemini 4 Carbon (Deep Reasoning & Root-Cause)', type: 'Paid', context: '2M' },
  { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash Lite (Lightweight & Eco)', type: 'Standard', context: '1M' },
  { id: 'gemini-4-argon', name: 'Gemini 4 Argon (Balanced Pro)', type: 'Paid', context: '2M' },
];

// API Endpoints
app.get('/api/models', (req, res) => {
  res.json({ models: AVAILABLE_MODELS });
});

app.post('/api/generate', async (req, res) => {
  try {
    const { model, input, system_instruction, generation_config, history } = req.body;
    
    if (!model || !input) {
      return res.status(400).json({ error: 'Model and input are required.' });
    }

    const selectedModel = AVAILABLE_MODELS.find(m => m.id === model)?.id || 'gemini-4-hydrogen';

    // Build input array including chat history if present
    let finalInput: any = input;
    if (history && Array.isArray(history) && history.length > 0) {
      finalInput = [];
      for (const turn of history) {
        finalInput.push({
          type: 'user_input',
          content: [{ type: 'text', text: turn.prompt }]
        });
        if (turn.output) {
          finalInput.push({
            type: 'model_output',
            summary: [{ type: 'text', text: turn.output }]
          });
        }
      }
      finalInput.push({
        type: 'user_input',
        content: [{ type: 'text', text: input }]
      });
    }

    const payload: any = {
      model: selectedModel,
      input: finalInput,
      store: false,
    };

    if (system_instruction) {
      payload.system_instruction = system_instruction;
    }

    if (generation_config) {
      payload.generation_config = generation_config;
    }

    const interaction = await ai.interactions.create(payload);

    res.json({
      output_text: interaction.output_text || '',
      steps: interaction.steps || [],
      id: interaction.id,
    });
  } catch (error: any) {
    console.error('Gemini API Error:', error);
    res.status(500).json({ error: error.message || 'Internal server error during Gemini API call.' });
  }
});

// Token estimation heuristic or count endpoint
app.post('/api/count-tokens', async (req, res) => {
  try {
    const { text } = req.body;
    if (!text) {
      return res.json({ tokens: 0, characters: 0 });
    }
    // Rough estimate: ~4 chars per token in English, or ~2 in Arabic
    const charCount = text.length;
    const estimatedTokens = Math.ceil(charCount / 3.5);
    res.json({ tokens: estimatedTokens, characters: charCount });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
