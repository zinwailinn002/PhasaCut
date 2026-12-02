import 'dotenv/config';
import express from 'express';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI, Type} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_OPENROUTER_MODEL = 'google/gemini-3-flash-preview';
const OPENROUTER_FALLBACK_MODELS = [
  'google/gemini-3-flash-preview',
  'google/gemini-4-hydrogen',
  'google/gemini-2.5-flash-lite',
];
const GEMINI_MODEL = 'gemini-2.5-flash';

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/wav',
  'audio/x-wav',
  'audio/webm',
  'audio/mp3',
  'audio/mpeg',
  'audio/mp4',
  'audio/ogg',
]);

function getOpenRouterKey(): string {
  return (process.env.OPENROUTER_API_KEY || '').trim();
}

function getGeminiKey(): string {
  return (process.env.GEMINI_API_KEY || '').trim();
}

function getOpenRouterModel(): string {
  const raw = (process.env.OPENROUTER_MODEL || '').trim();
  if (
    !raw ||
    raw.startsWith('sk-or-') ||
    raw.startsWith('AIza') ||
    !/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._:-]+$/.test(raw)
  ) {
    return DEFAULT_OPENROUTER_MODEL;
  }
  return raw;
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = getGeminiKey();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add GEMINI_API_KEY or OPENROUTER_API_KEY in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT')
  );
}

function isQuotaOrBusyError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    isTransientError(err) ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('quota')
  );
}

async function callWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (!isTransientError(err) || attempt === maxAttempts) {
        throw err;
      }
      const delayMs = 450 * attempt + Math.floor(Math.random() * 150);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

function extractFirstBalancedJson(text: string, openChar: '{' | '[', closeChar: '}' | ']'): string | null {
  const start = text.indexOf(openChar);
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === openChar) {
      depth++;
    } else if (ch === closeChar) {
      depth--;
      if (depth === 0) {
        return text.slice(start, i + 1);
      }
    }
  }
  return null;
}

function parseJsonSafely(raw: string): unknown {
  const trimmed = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  try {
    return JSON.parse(trimmed);
  } catch {
    const firstObj = extractFirstBalancedJson(trimmed, '{', '}');
    if (firstObj) {
      return JSON.parse(firstObj);
    }
    const firstArr = extractFirstBalancedJson(trimmed, '[', ']');
    if (firstArr) {
      return JSON.parse(firstArr);
    }
    throw new Error('AI returned malformed JSON. Please retry.');
  }
}

function mimeToAudioFormat(mimeType: string): string {
  if (mimeType.includes('mp3') || mimeType.includes('mpeg')) return 'mp3';
  if (mimeType.includes('ogg')) return 'ogg';
  if (mimeType.includes('mp4')) return 'm4a';
  if (mimeType.includes('webm')) return 'webm';
  return 'wav';
}

async function callOpenRouterJson(params: {
  systemInstruction: string;
  userPrompt: string;
  audioBase64?: string;
  mimeType?: string;
}): Promise<unknown> {
  const apiKey = getOpenRouterKey();
  if (!apiKey) {
    throw new Error(
      'OPENROUTER_API_KEY is not configured. Please add it in Settings > Secrets.'
    );
  }

  const configuredModel = getOpenRouterModel();
  const candidates = Array.from(
    new Set([configuredModel, ...OPENROUTER_FALLBACK_MODELS])
  );
  const userContent =
    params.audioBase64 && params.mimeType
      ? [
          {type: 'text', text: params.userPrompt},
          {
            type: 'input_audio',
            input_audio: {
              data: params.audioBase64,
              format: mimeToAudioFormat(params.mimeType),
            },
          },
        ]
      : params.userPrompt;

  let lastError: unknown;
  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    const response = await fetch(OPENROUTER_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
        'X-Title': 'PhasaCut',
      },
      body: JSON.stringify({
        model,
        messages: [
          {role: 'system', content: params.systemInstruction},
          {role: 'user', content: userContent},
        ],
        response_format: {type: 'json_object'},
      }),
    });

    const bodyText = await response.text();
    let parsedBody: {
      error?: {message?: string; code?: number};
      choices?: Array<{message?: {content?: string}}>;
    } = {};

    try {
      parsedBody = JSON.parse(bodyText);
    } catch {
      lastError = new Error(`OpenRouter returned an unexpected response (${response.status}).`);
      continue;
    }

    if (!response.ok) {
      const errMsg = parsedBody?.error?.message || `OpenRouter error (${response.status})`;
      lastError = new Error(`${response.status}: ${errMsg}`);
      const shouldFallback =
        response.status === 404 ||
        response.status === 429 ||
        response.status === 503 ||
        (response.status === 400 && errMsg.toLowerCase().includes('not a valid model'));
      if (shouldFallback && i < candidates.length - 1) {
        continue;
      }
      throw lastError;
    }

    const content = parsedBody?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      lastError = new Error('OpenRouter returned an empty response.');
      continue;
    }

    try {
      return parseJsonSafely(content);
    } catch (parseErr) {
      lastError = parseErr;
      if (i < candidates.length - 1) {
        continue;
      }
      throw parseErr;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('OpenRouter request failed.');
}

function getReadableError(err: unknown): {status: number; message: string} {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('GEMINI_API_KEY') || msg.includes('OPENROUTER_API_KEY')) {
    return {status: 500, message: msg};
  }
  if (
    msg.includes('401') ||
    msg.includes('403') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('API_KEY_INVALID')
  ) {
    return {
      status: 403,
      message: 'Invalid or unauthorized API key. Please check Settings > Secrets.',
    };
  }
  if (msg.includes('402') || msg.includes('Insufficient credits')) {
    return {
      status: 402,
      message: 'OpenRouter account has insufficient credits. Please check your OpenRouter balance.',
    };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'API rate limit reached. Add OPENROUTER_API_KEY in Settings > Secrets or wait a moment and retry.',
    };
  }
  if (isTransientError(err)) {
    return {
      status: 503,
      message:
        'AI server is temporarily busy due to high demand. Please try again in a few seconds.',
    };
  }
  return {status: 500, message: msg || 'AI request failed.'};
}

function extractSegmentsArray(parsed: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(parsed)) {
    return parsed as Array<Record<string, unknown>>;
  }
  if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.segments)) {
      return obj.segments as Array<Record<string, unknown>>;
    }
    if (Array.isArray(obj.items)) {
      return obj.items as Array<Record<string, unknown>>;
    }
  }
  return [];
}

function sanitizeWordPairs(raw: unknown): Array<{roman: string; meaning: string}> {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 10)
    .map((item) => ({
      roman: String((item as Record<string, unknown>)?.roman || '').trim(),
      meaning: String((item as Record<string, unknown>)?.meaning || '').trim(),
    }))
    .filter((pair) => pair.roman && pair.meaning);
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '30mb'}));

  app.get('/api/provider-status', (_req, res) => {
    const hasOpenRouter = Boolean(getOpenRouterKey());
    const hasGemini = Boolean(getGeminiKey());
    res.json({
      hasOpenRouter,
      hasGemini,
      activeProvider: hasOpenRouter ? 'openrouter' : hasGemini ? 'gemini' : 'none',
      openRouterModel: hasOpenRouter ? getOpenRouterModel() : null,
    });
  });

  app.post('/api/transcribe', async (req, res) => {
    try {
      const {audioBase64, mimeType, duration, mode, speechRegions} = req.body ?? {};

      if (typeof audioBase64 !== 'string' || audioBase64.length < 32) {
        return res.status(400).json({error: 'Missing or invalid audio payload.'});
      }
      if (audioBase64.length > 24 * 1024 * 1024) {
        return res.status(413).json({error: 'Audio clip is too large (max ~15 MB).'});
      }
      if (typeof mimeType !== 'string' || !ALLOWED_AUDIO_MIMES.has(mimeType)) {
        return res.status(400).json({error: 'Unsupported audio MIME type.'});
      }

      const safeDuration =
        typeof duration === 'number' && Number.isFinite(duration) && duration > 0
          ? duration
          : 30;
      const singleClip = mode === 'clip';
      const safeRegions = Array.isArray(speechRegions)
        ? speechRegions
            .slice(0, 60)
            .filter(
              (r) =>
                r &&
                typeof r.startTime === 'number' &&
                typeof r.endTime === 'number' &&
                r.endTime > r.startTime
            )
            .map((r) => `${Number(r.startTime).toFixed(2)}s–${Number(r.endTime).toFixed(2)}s`)
        : [];
      const regionsHint =
        !singleClip && safeRegions.length > 0
          ? `\nDetected acoustic speech regions from the audio waveform (align your segments cleanly to these silence-bounded intervals whenever possible):\n${safeRegions.join(', ')}\n`
          : '';

      const systemInstruction =
        'You are a friendly Thai-to-Burmese language teacher helping Myanmar learners speak and understand Thai easily. For romanText, write ONLY clear Burmese-script phonetic pronunciation (no English letters, no Thai script) with clear syllable breaks. For meaningText, write simple, natural everyday Burmese. For wordPairs, align each spoken Thai chunk directly with its Burmese pronunciation and Burmese meaning in spoken order. Always return valid JSON.';

      const buildPrompt = (rawTranscript: string) =>
        singleClip
          ? `Listen carefully to this Thai speech clip (duration ${safeDuration.toFixed(1)}s).${
              rawTranscript ? `\nReference Thai transcript:\n${rawTranscript}\n` : ''
            }
Return a JSON object {"segments": [ ... ]} with 1 object covering the spoken phrase in this clip:
- startTime: number (0)
- endTime: number (${safeDuration.toFixed(1)})
- thaiText: accurate Thai script of what was spoken (for internal reference)
- romanText: ONLY easy-to-read Burmese-script phonetic pronunciation of the Thai speech (NO English/Latin letters, NO Thai script). Separate syllables clearly with hyphens or spaces so a Myanmar speaker can read and pronounce it effortlessly, e.g. "မ-မွန့် ကီ-လို-လ ထောက်-ရိုင်"
- meaningText: natural, easy-to-understand everyday Burmese (Myanmar) meaning of the spoken Thai phrase.
- wordPairs: array of 2 to 5 paired chunks in exact spoken chronological order so learners can match each sound directly to its meaning side-by-side: [{"roman": "မ-မွန့်", "meaning": "သရက်သီး"}, {"roman": "ကီ-လို-လ", "meaning": "တစ်ကီလို"}, {"roman": "ထောက်-ရိုင်", "meaning": "ဘယ်လောက်လဲ"}]. Every roman MUST use ONLY Burmese script (no English/Thai letters).`
          : `Listen carefully to this Thai teaching audio (total duration ${safeDuration.toFixed(1)}s).${
              rawTranscript ? `\nReference Thai transcript:\n${rawTranscript}\n` : ''
            }${regionsHint}
Split the spoken Thai into clear, teachable phrase segments (each roughly 1.2s to 6.5s long, aligned strictly to when each speaker starts and finishes).
CRITICAL TIMING RULE: End each segment strictly at the silence pause right after that phrase finishes — NEVER extend endTime into the next speaker's voice or breath onset. Leave a clean separation between speaker turns. Do not exceed ${safeDuration.toFixed(1)} seconds.
Return a JSON object {"segments": [ ... ]} where each item has:
- startTime: number (seconds from 0)
- endTime: number (seconds, strictly > startTime and <= ${safeDuration.toFixed(1)})
- thaiText: accurate Thai script spoken in that segment (for internal reference)
- romanText: ONLY easy-to-read Burmese-script phonetic pronunciation of the Thai speech (NO English/Latin letters, NO Thai script). Separate syllables clearly with hyphens or spaces so a Myanmar speaker can read and pronounce it effortlessly, e.g. "မ-မွန့် ကီ-လို-လ ထောက်-ရိုင်"
- meaningText: natural, easy-to-understand everyday Burmese (Myanmar) meaning of that phrase.
- wordPairs: array of 2 to 5 paired chunks in exact spoken chronological order so learners can match each sound directly to its meaning side-by-side: [{"roman": "မ-မွန့်", "meaning": "သရက်သီး"}, {"roman": "ကီ-လို-လ", "meaning": "တစ်ကီလို"}, {"roman": "ထောက်-ရိုင်", "meaning": "ဘယ်လောက်လဲ"}]. Every roman MUST use ONLY Burmese script (no English/Thai letters).
If no Thai speech is heard, return {"segments": []}.`;

      const runOpenRouter = async () => {
        const parsed = await callWithRetry(() =>
          callOpenRouterJson({
            systemInstruction,
            userPrompt: buildPrompt(''),
            audioBase64,
            mimeType,
          })
        );
        return {segments: extractSegmentsArray(parsed), rawTranscript: ''};
      };

      const runGemini = async () => {
        const ai = createGeminiClient();
        const audioPart = {inlineData: {mimeType, data: audioBase64}};

        const responseSchema = {
          type: Type.OBJECT,
          properties: {
            segments: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  startTime: {type: Type.NUMBER},
                  endTime: {type: Type.NUMBER},
                  thaiText: {type: Type.STRING},
                  romanText: {type: Type.STRING},
                  meaningText: {type: Type.STRING},
                  wordPairs: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        roman: {type: Type.STRING},
                        meaning: {type: Type.STRING},
                      },
                      required: ['roman', 'meaning'],
                    },
                  },
                },
                required: ['startTime', 'endTime', 'thaiText', 'romanText', 'meaningText', 'wordPairs'],
              },
            },
          },
          required: ['segments'],
        };

        let structuredResp;
        try {
          structuredResp = await callWithRetry(() =>
            ai.models.generateContent({
              model: GEMINI_MODEL,
              contents: {parts: [audioPart, {text: buildPrompt('')}]},
              config: {
                systemInstruction,
                responseMimeType: 'application/json',
                responseSchema,
              },
            })
          );
        } catch (primaryErr) {
          if (!isTransientError(primaryErr)) throw primaryErr;
          structuredResp = await callWithRetry(() =>
            ai.models.generateContent({
              model: 'gemini-3.1-flash-lite',
              contents: {parts: [audioPart, {text: buildPrompt('')}]},
              config: {
                systemInstruction,
                responseMimeType: 'application/json',
                responseSchema,
              },
            })
          );
        }

        const parsed = JSON.parse((structuredResp.text ?? '{"segments":[]}').trim());
        return {segments: extractSegmentsArray(parsed), rawTranscript: ''};
      };

      let result: {segments: Array<Record<string, unknown>>; rawTranscript: string};
      if (getOpenRouterKey()) {
        try {
          result = await runOpenRouter();
        } catch (orErr) {
          if (getGeminiKey() && isQuotaOrBusyError(orErr)) {
            result = await runGemini();
          } else {
            throw orErr;
          }
        }
      } else {
        try {
          result = await runGemini();
        } catch (gemErr) {
          if (getOpenRouterKey() && isQuotaOrBusyError(gemErr)) {
            result = await runOpenRouter();
          } else {
            throw gemErr;
          }
        }
      }

      const sanitized = result.segments
        .filter((item) => item && typeof item.thaiText === 'string' && item.thaiText.trim())
        .map((item) => {
          const start = Math.max(0, Math.min(safeDuration - 0.3, Number(item.startTime) || 0));
          const end = Math.max(
            start + 0.3,
            Math.min(safeDuration, Number(item.endTime) || safeDuration)
          );
          return {
            startTime: Number(start.toFixed(1)),
            endTime: Number(end.toFixed(1)),
            thaiText: String(item.thaiText || '').trim(),
            romanText: String(item.romanText || '').trim(),
            meaningText: String(item.meaningText || '').trim(),
            wordPairs: sanitizeWordPairs(item.wordPairs),
          };
        });

      return res.json({segments: sanitized, rawTranscript: result.rawTranscript});
    } catch (err) {
      const {status, message} = getReadableError(err);
      return res.status(status).json({error: message});
    }
  });

  app.post('/api/translate-thai', async (req, res) => {
    try {
      const {thaiText} = req.body ?? {};
      if (typeof thaiText !== 'string' || !thaiText.trim() || thaiText.length > 1000) {
        return res.status(400).json({error: 'Please enter a valid Thai phrase (1-1000 chars).'});
      }

      const systemInstruction =
        'You are a friendly Thai-to-Burmese language teacher helping Myanmar learners. Given a Thai phrase, return a JSON object with: (1) romanText: ONLY clear, easy-to-read Burmese-script phonetic pronunciation (no English letters, no Thai script, using hyphens for syllables like "စ-ဝပ်-ဒီ ခရပ်"), (2) meaningText: simple, natural everyday Burmese meaning, and (3) wordPairs: array of 2 to 5 spoken-order pairs [{"roman": "...", "meaning": "..."}] matching each Thai sound chunk directly to its Burmese meaning.';
      const contents = `Provide easy Burmese phonetic pronunciation, simple Burmese meaning, and word-by-word paired chunks as JSON {"romanText": "...", "meaningText": "...", "wordPairs": [{"roman": "...", "meaning": "..."}]} for this Thai phrase:\n"${thaiText.trim()}"`;

      const runOpenRouter = async () =>
        (await callWithRetry(() =>
          callOpenRouterJson({
            systemInstruction,
            userPrompt: contents,
          })
        )) as Record<string, unknown>;

      const runGemini = async () => {
        const ai = createGeminiClient();
        const responseSchema = {
          type: Type.OBJECT,
          properties: {
            romanText: {type: Type.STRING},
            meaningText: {type: Type.STRING},
            wordPairs: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  roman: {type: Type.STRING},
                  meaning: {type: Type.STRING},
                },
                required: ['roman', 'meaning'],
              },
            },
          },
          required: ['romanText', 'meaningText', 'wordPairs'],
        };

        let response;
        try {
          response = await callWithRetry(() =>
            ai.models.generateContent({
              model: GEMINI_MODEL,
              contents,
              config: {
                systemInstruction,
                responseMimeType: 'application/json',
                responseSchema,
              },
            })
          );
        } catch (primaryErr) {
          if (!isTransientError(primaryErr)) throw primaryErr;
          response = await callWithRetry(() =>
            ai.models.generateContent({
              model: 'gemini-3.1-flash-lite',
              contents,
              config: {
                systemInstruction,
                responseMimeType: 'application/json',
                responseSchema,
              },
            })
          );
        }

        return JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      };

      let parsed: Record<string, unknown>;
      if (getOpenRouterKey()) {
        try {
          parsed = await runOpenRouter();
        } catch (orErr) {
          if (getGeminiKey() && isQuotaOrBusyError(orErr)) {
            parsed = await runGemini();
          } else {
            throw orErr;
          }
        }
      } else {
        parsed = await runGemini();
      }

      return res.json({
        romanText: String(parsed.romanText || '').trim(),
        meaningText: String(parsed.meaningText || '').trim(),
        wordPairs: sanitizeWordPairs(parsed.wordPairs),
      });
    } catch (err) {
      const {status, message} = getReadableError(err);
      return res.status(status).json({error: message});
    }
  });

  app.post('/api/ai-edit', async (req, res) => {
    try {
      const {audioBase64, mimeType, duration, segments, instruction, presetMode, speechRegions} =
        req.body ?? {};

      const safeDuration =
        typeof duration === 'number' && Number.isFinite(duration) && duration > 0
          ? duration
          : 30;

      const safeRegions = Array.isArray(speechRegions)
        ? speechRegions
            .slice(0, 60)
            .filter(
              (r) =>
                r &&
                typeof r.startTime === 'number' &&
                typeof r.endTime === 'number' &&
                r.endTime > r.startTime
            )
            .map((r) => `${Number(r.startTime).toFixed(2)}s–${Number(r.endTime).toFixed(2)}s`)
        : [];
      const regionsHint =
        safeRegions.length > 0
          ? `\nDetected acoustic speech regions from the real audio waveform (align phrases to these exact silence-bounded intervals, splitting a region only if two speakers talk inside it):\n${safeRegions.join(', ')}\n`
          : '';

      if (audioBase64 !== undefined) {
        if (typeof audioBase64 !== 'string' || audioBase64.length < 32) {
          return res.status(400).json({error: 'Invalid audio payload.'});
        }
        if (audioBase64.length > 24 * 1024 * 1024) {
          return res.status(413).json({error: 'Audio clip is too large (max ~15 MB).'});
        }
        if (typeof mimeType !== 'string' || !ALLOWED_AUDIO_MIMES.has(mimeType)) {
          return res.status(400).json({error: 'Unsupported audio MIME type.'});
        }
      }

      const safeSegments = Array.isArray(segments)
        ? segments.slice(0, 60).map((s) => ({
            startTime: Number(s?.startTime) || 0,
            endTime: Number(s?.endTime) || safeDuration,
            speed: Number(s?.speed) || 1,
            repeatCount: Number(s?.repeatCount) || 1,
            subtitleMode: String(s?.subtitleMode || 'show'),
            thaiText: String(s?.thaiText || '').slice(0, 400),
            romanText: String(s?.romanText || '').slice(0, 400),
            meaningText: String(s?.meaningText || '').slice(0, 400),
            wordPairs: sanitizeWordPairs(s?.wordPairs),
          }))
        : [];

      const cleanInstruction =
        typeof instruction === 'string' ? instruction.trim().slice(0, 1000) : '';

      const isTemplateMode = presetMode === 'word-breakdown' && !cleanInstruction;

      // Deduplicate existing segments by time window so re-running template doesn't duplicate phrases
      const uniqueExistingPhrases = safeSegments.filter(
        (seg, index, arr) =>
          arr.findIndex(
            (other) =>
              Math.abs(other.startTime - seg.startTime) < 0.15 &&
              Math.abs(other.endTime - seg.endTime) < 0.15
          ) === index
      );

      const existingContext =
        uniqueExistingPhrases.length > 0
          ? `\nExisting phrase clips in the editor (if these are already clean spoken phrase cuts, keep their exact timestamps & refine/fill Burmese pronunciation/meaning and wordPairs; if there is only 1 unsplit clip covering the whole video, split it at natural spoken Thai phrase boundaries):\n${JSON.stringify(uniqueExistingPhrases, null, 2)}`
          : '\nNo segments are split yet—listen carefully to the audio and extract all spoken Thai phrases in order.';

      const promptText = isTemplateMode
        ? `Listen carefully to the Thai teaching/conversation audio (total duration ${safeDuration.toFixed(1)}s).
${existingContext}${regionsHint}

Your job is ONLY to extract each distinct spoken Thai phrase/clip in chronological order with EXACT audio timestamps. Do NOT repeat phrases and do NOT chop inside continuous phrases—our editor will automatically play each phrase in 3 speeds (1.0x -> 0.6x -> 0.3x).

Rules:
- Keep every phrase strictly within [0, ${safeDuration.toFixed(1)}] seconds, in chronological order.
- Each phrase should be a natural spoken sentence or phrase cut (roughly 1.0s to 6.5s long).
- CRITICAL TIMING RULE: Separate speaker turns cleanly! Set startTime right before the speaker starts, and stop endTime strictly in the silence pause right after that speaker finishes — NEVER let endTime bleed into the next speaker's reply onset.
- If the editor already contains multiple user-split phrase cuts covering the video, preserve those exact cuts!
- romanText MUST be ONLY easy-to-read Burmese-script phonetic pronunciation (NO English/Latin letters, NO Thai script). Separate syllables clearly with hyphens or spaces so a Myanmar learner can read and remember it effortlessly (e.g. "မ-မွန့် ကီ-လို-လ ထောက်-ရိုင်").
- meaningText MUST be natural, simple everyday Burmese meaning.
- wordPairs MUST be an array of 2 to 5 paired chunks in exact spoken chronological order so learners can visually match each spoken sound directly to its Burmese meaning side-by-side: [{"roman": "မ-မွန့်", "meaning": "သရက်သီး"}, {"roman": "ကီ-လို-လ", "meaning": "တစ်ကီလို"}, {"roman": "ထောက်-ရိုင်", "meaning": "ဘယ်လောက်လဲ"}]. Every roman inside wordPairs MUST use ONLY Burmese script.
- Return valid JSON: {"phrases": [{"startTime": number, "endTime": number, "thaiText": string, "romanText": string, "meaningText": string, "wordPairs": [{"roman": string, "meaning": string}]}]}.`
        : `Edit and structure the video timeline intelligently according to the user's instruction (duration ${safeDuration.toFixed(1)}s):
"${cleanInstruction || 'Adapt speed, repeats, and word breakdowns naturally based on phrase difficulty.'}"
${existingContext}

Return a JSON object {"segments": [ ... ]} where each item has:
- label: concise Burmese teaching note (e.g., "မူရင်း 1x · စကားစု", "အနှေး 0.6x · စကားစု", "အရမ်းနှေး 0.3x · စာပြ")
- startTime: number (0 <= startTime < endTime <= ${safeDuration.toFixed(1)}, minimum length 0.35s)
- endTime: number
- speed: number in [0.3, 0.5, 0.6, 0.7, 0.85, 1.0, 1.25]
- repeatCount: integer in [1, 2, 3]
- repeatSpeed: null or 0.6
- subtitleMode: one of ["show", "hide", "hide-then-show", "show-then-hide"]
- thaiText: internal Thai script reference
- romanText: ONLY easy-to-read Burmese-script phonetic pronunciation (NO English letters, NO Thai script)
- meaningText: simple, natural everyday Burmese meaning
- wordPairs: array of 2 to 5 spoken-order pairs [{"roman": "...", "meaning": "..."}] matching each Thai sound chunk directly to its Burmese meaning.`;

      const systemInstruction = isTemplateMode
        ? 'You are a precise Thai-to-Burmese speech aligner and teacher. Split spoken Thai cleanly at natural phrase pauses and provide Burmese phonetic pronunciation, Burmese meaning, and spoken-order wordPairs. Always return valid JSON {"phrases": [...]}.'
        : 'You are an experienced Thai-to-Burmese language teacher and video editor. Always return valid JSON {"segments": [...]}.';

      const runOpenRouter = async () =>
        (await callWithRetry(() =>
          callOpenRouterJson({
            systemInstruction,
            userPrompt: promptText,
            audioBase64,
            mimeType,
          })
        )) as Record<string, unknown>;

      const runGemini = async () => {
        const ai = createGeminiClient();
        const parts: Array<{inlineData: {mimeType: string; data: string}} | {text: string}> = [];
        if (audioBase64 && mimeType) {
          parts.push({inlineData: {mimeType, data: audioBase64}});
        }
        parts.push({text: promptText});

        const wordPairsSchema = {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              roman: {type: Type.STRING},
              meaning: {type: Type.STRING},
            },
            required: ['roman', 'meaning'],
          },
        };

        const responseSchema = isTemplateMode
          ? {
              type: Type.OBJECT,
              properties: {
                phrases: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      startTime: {type: Type.NUMBER},
                      endTime: {type: Type.NUMBER},
                      thaiText: {type: Type.STRING},
                      romanText: {type: Type.STRING},
                      meaningText: {type: Type.STRING},
                      wordPairs: wordPairsSchema,
                    },
                    required: ['startTime', 'endTime', 'thaiText', 'romanText', 'meaningText', 'wordPairs'],
                  },
                },
              },
              required: ['phrases'],
            }
          : {
              type: Type.OBJECT,
              properties: {
                segments: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      label: {type: Type.STRING},
                      startTime: {type: Type.NUMBER},
                      endTime: {type: Type.NUMBER},
                      speed: {type: Type.NUMBER},
                      repeatCount: {type: Type.INTEGER},
                      repeatSpeed: {type: Type.NUMBER, nullable: true},
                      subtitleMode: {type: Type.STRING},
                      thaiText: {type: Type.STRING},
                      romanText: {type: Type.STRING},
                      meaningText: {type: Type.STRING},
                      wordPairs: wordPairsSchema,
                    },
                    required: [
                      'label',
                      'startTime',
                      'endTime',
                      'speed',
                      'repeatCount',
                      'subtitleMode',
                      'thaiText',
                      'romanText',
                      'meaningText',
                      'wordPairs',
                    ],
                  },
                },
              },
              required: ['segments'],
            };

        let aiResp;
        try {
          aiResp = await callWithRetry(() =>
            ai.models.generateContent({
              model: GEMINI_MODEL,
              contents: {parts},
              config: {
                systemInstruction,
                responseMimeType: 'application/json',
                responseSchema,
              },
            })
          );
        } catch (primaryErr) {
          if (!isTransientError(primaryErr)) throw primaryErr;
          aiResp = await callWithRetry(() =>
            ai.models.generateContent({
              model: 'gemini-3.1-flash-lite',
              contents: {parts},
              config: {
                systemInstruction,
                responseMimeType: 'application/json',
                responseSchema,
              },
            })
          );
        }

        return JSON.parse((aiResp.text ?? '{}').trim()) as Record<string, unknown>;
      };

      let aiParsed: Record<string, unknown>;
      if (getOpenRouterKey()) {
        try {
          aiParsed = await runOpenRouter();
        } catch (orErr) {
          if (getGeminiKey() && isQuotaOrBusyError(orErr)) {
            aiParsed = await runGemini();
          } else {
            throw orErr;
          }
        }
      } else {
        aiParsed = await runGemini();
      }

      if (isTemplateMode) {
        const rawPhrases = Array.isArray(aiParsed?.phrases)
          ? (aiParsed.phrases as Array<Record<string, unknown>>)
          : Array.isArray(aiParsed?.sentences)
            ? (aiParsed.sentences as Array<Record<string, unknown>>)
            : extractSegmentsArray(aiParsed);

        const expanded: Array<{
          label: string;
          startTime: number;
          endTime: number;
          speed: number;
          repeatCount: number;
          repeatSpeed: number | null;
          subtitleMode: string;
          thaiText: string;
          romanText: string;
          meaningText: string;
          wordPairs: Array<{roman: string; meaning: string}>;
        }> = [];

        for (const phrase of rawPhrases) {
          if (!phrase || typeof phrase !== 'object') continue;
          const pStart = Math.max(0, Math.min(safeDuration - 0.4, Number(phrase.startTime) || 0));
          const pEnd = Math.max(
            pStart + 0.4,
            Math.min(safeDuration, Number(phrase.endTime) || safeDuration)
          );
          const pThai = String(phrase.thaiText || '').trim();
          const pRoman = String(phrase.romanText || '').trim();
          const pMeaning = String(phrase.meaningText || '').trim();
          const pWordPairs = sanitizeWordPairs(phrase.wordPairs);
          if (!pThai && !pRoman && !pMeaning) continue;

          // 1. Original speed (1.0x) — Listening Only (no subtitles)
          expanded.push({
            label: 'မူရင်း 1x · စာမပါ',
            startTime: Number(pStart.toFixed(2)),
            endTime: Number(pEnd.toFixed(2)),
            speed: 1.0,
            repeatCount: 1,
            repeatSpeed: null,
            subtitleMode: 'hide',
            thaiText: pThai,
            romanText: pRoman,
            meaningText: pMeaning,
            wordPairs: pWordPairs,
          });

          // 2. Medium slow (0.6x) — Listening Only (no subtitles)
          expanded.push({
            label: 'အနှေး 0.6x · စာမပါ',
            startTime: Number(pStart.toFixed(2)),
            endTime: Number(pEnd.toFixed(2)),
            speed: 0.6,
            repeatCount: 1,
            repeatSpeed: null,
            subtitleMode: 'hide',
            thaiText: pThai,
            romanText: pRoman,
            meaningText: pMeaning,
            wordPairs: pWordPairs,
          });

          // 3. Very slow (0.3x) — Reveal paired Burmese pronunciation + meaning with highlights
          expanded.push({
            label: 'အရမ်းနှေး 0.3x · စာပြ',
            startTime: Number(pStart.toFixed(2)),
            endTime: Number(pEnd.toFixed(2)),
            speed: 0.3,
            repeatCount: 1,
            repeatSpeed: null,
            subtitleMode: 'show',
            thaiText: pThai,
            romanText: pRoman,
            meaningText: pMeaning,
            wordPairs: pWordPairs,
          });
        }

        return res.json({segments: expanded});
      }

      const rawItems = extractSegmentsArray(aiParsed);

      const allowedSpeeds = [0.3, 0.5, 0.6, 0.7, 0.85, 1.0, 1.25];
      const snapSpeed = (val: number) =>
        allowedSpeeds.reduce((prev, curr) =>
          Math.abs(curr - val) < Math.abs(prev - val) ? curr : prev
        );

      const allowedModes = new Set(['show', 'hide', 'hide-then-show', 'show-then-hide']);

      const sanitized = rawItems
        .filter((item) => item && typeof item === 'object')
        .map((item, idx) => {
          const start = Math.max(0, Math.min(safeDuration - 0.35, Number(item.startTime) || 0));
          const end = Math.max(
            start + 0.35,
            Math.min(safeDuration, Number(item.endTime) || safeDuration)
          );
          const rawRepeat = Math.round(Number(item.repeatCount) || 1);
          const repeatCount = rawRepeat >= 3 ? 3 : rawRepeat === 2 ? 2 : 1;
          const speed = snapSpeed(Number(item.speed) || 1.0);
          const repeatSpeed =
            repeatCount > 1 && typeof item.repeatSpeed === 'number' && item.repeatSpeed < speed
              ? snapSpeed(item.repeatSpeed)
              : null;
          const subtitleMode = allowedModes.has(String(item.subtitleMode))
            ? String(item.subtitleMode)
            : 'show';

          return {
            label: String(item.label || `Clip ${String(idx + 1).padStart(2, '0')}`).trim(),
            startTime: Number(start.toFixed(2)),
            endTime: Number(end.toFixed(2)),
            speed,
            repeatCount,
            repeatSpeed,
            subtitleMode,
            thaiText: String(item.thaiText || '').trim(),
            romanText: String(item.romanText || '').trim(),
            meaningText: String(item.meaningText || '').trim(),
            wordPairs: sanitizeWordPairs(item.wordPairs),
          };
        });

      return res.json({segments: sanitized});
    } catch (err) {
      const {status, message} = getReadableError(err);
      return res.status(status).json({error: message});
    }
  });

  // Ensure unmatched /api/* routes and Express body-parser errors always return JSON (never HTML)
  app.use('/api', (_req, res) => {
    res.status(404).json({error: 'API endpoint not found.'});
  });

  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (req.path.startsWith('/api')) {
        const status =
          typeof (err as {status?: number})?.status === 'number'
            ? (err as {status: number}).status
            : 400;
        const message =
          err instanceof Error
            ? err.message
            : 'Invalid API request payload.';
        return res.status(status).json({error: message});
      }
      return next(err);
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PhasaCut server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
