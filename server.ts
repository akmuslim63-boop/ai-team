import express, { Request, Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: '10mb' }));

// Shared Gemini client for text/JSON orchestration (gemini-helium)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for TTS audio (gemini-3.8-flash-lite-tts)
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const TEXT_MODEL = 'gemini-helium';
const TTS_MODEL = 'gemini-3.8-flash-lite-tts';

function formatLanguageName(lang: string): string {
  if (lang === 'en-US') return 'English';
  if (lang === 'hi-IN') return 'Hindi';
  return 'Bengali (বাংলা)';
}

function handleApiError(res: Response, error: unknown, context: string) {
  console.error(`[${context}] Error:`, error);
  const rawMessage =
    error instanceof Error ? error.message : 'Unexpected server error occurred.';
  let status = 500;
  let userMessage = rawMessage;

  if (/403|PERMISSION_DENIED/i.test(rawMessage)) {
    status = 403;
    userMessage =
      'API key অনুমতি পাওয়া যায়নি। অনুগ্রহ করে Settings > Secrets থেকে আপনার GEMINI_API_KEY যাচাই করুন।';
  } else if (/400|API_KEY_INVALID/i.test(rawMessage)) {
    status = 400;
    userMessage =
      'API key বা অনুরোধের ফরম্যাট সঠিক নয়। অনুগ্রহ করে Settings > Secrets যাচাই করুন।';
  } else if (/429|RESOURCE_EXHAUSTED/i.test(rawMessage)) {
    status = 429;
    userMessage =
      'এই মুহূর্তে API কোটা সীমা পূর্ণ হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন অথবা Settings > Secrets এ বিলিং-সক্রিয় কী নির্বাচন করুন।';
  } else if (!process.env.GEMINI_API_KEY) {
    status = 500;
    userMessage =
      'GEMINI_API_KEY সেট করা নেই। অনুগ্রহ করে Settings > Secrets প্যানেল চেক করুন।';
  }

  return res.status(status).json({ error: userMessage, detail: rawMessage });
}

function safeJsonParse<T>(raw: string | undefined, fallbackMsg: string): T {
  if (!raw || !raw.trim()) {
    throw new Error(fallbackMsg);
  }
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

function formatSrtTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${pad2(h)}:${pad2(m)}:${pad2(s)},${String(Math.min(999, ms)).padStart(3, '0')}`;
}

function buildSrtFromScenes(
  scenes: Array<{ sceneNumber: number; narration: string; durationSec: number }>,
  totalAudioDurationSec?: number
) {
  const rawTotal = scenes.reduce((acc, s) => acc + Math.max(2, Number(s.durationSec) || 6), 0);
  const targetTotal =
    totalAudioDurationSec && totalAudioDurationSec > 2 ? totalAudioDurationSec : rawTotal;
  const scale = targetTotal / rawTotal;

  const cues: Array<{ index: number; startSec: number; endSec: number; text: string }> = [];
  let cursor = 0;
  let cueIndex = 1;

  for (const scene of scenes) {
    const sceneDuration = Math.max(2, (Number(scene.durationSec) || 6) * scale);
    const text = (scene.narration || '').trim();
    if (!text) {
      cursor += sceneDuration;
      continue;
    }

    // Split long narration into crisp subtitle chunks (max ~10 words or sentence breaks)
    const sentences = text
      .split(/(?<=[।.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const chunks: string[] = [];
    for (const sentence of sentences) {
      const words = sentence.split(/\s+/).filter(Boolean);
      if (words.length <= 12) {
        chunks.push(sentence);
      } else {
        for (let i = 0; i < words.length; i += 10) {
          chunks.push(words.slice(i, i + 10).join(' '));
        }
      }
    }

    const finalChunks = chunks.length > 0 ? chunks : [text];
    const totalChars = finalChunks.reduce((sum, c) => sum + Math.max(1, c.length), 0);

    for (const chunk of finalChunks) {
      const chunkDur = (Math.max(1, chunk.length) / totalChars) * sceneDuration;
      const startSec = cursor;
      const endSec = Math.min(targetTotal, cursor + chunkDur);
      cues.push({
        index: cueIndex++,
        startSec: Number(startSec.toFixed(2)),
        endSec: Number(Math.max(startSec + 0.5, endSec).toFixed(2)),
        text: chunk,
      });
      cursor += chunkDur;
    }
  }

  const srtText = cues
    .map(
      (c) =>
        `${c.index}\n${formatSrtTime(c.startSec)} --> ${formatSrtTime(c.endSec)}\n${c.text}`
    )
    .join('\n\n');

  return { cues, srtText, estimatedDurationSec: Number(targetTotal.toFixed(2)) };
}

function getWavDurationSeconds(buffer: Buffer): number | null {
  try {
    if (buffer.length < 44) return null;
    const riff = buffer.toString('ascii', 0, 4);
    const wave = buffer.toString('ascii', 8, 12);
    if (riff !== 'RIFF' || wave !== 'WAVE') return null;

    // Parse subchunks to locate fmt and data reliably
    let offset = 12;
    let byteRate = 0;
    let dataSize = 0;
    while (offset + 8 <= buffer.length) {
      const chunkId = buffer.toString('ascii', offset, offset + 4);
      const chunkSize = buffer.readUInt32LE(offset + 4);
      if (chunkId === 'fmt ' && offset + 20 <= buffer.length) {
        byteRate = buffer.readUInt32LE(offset + 16);
      } else if (chunkId === 'data') {
        dataSize = chunkSize;
        break;
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }
    if (byteRate > 0 && dataSize > 0) {
      return dataSize / byteRate;
    }
    return null;
  } catch {
    return null;
  }
}

// 1. Orchestrate (Muse AI default)
app.post('/api/pipeline/orchestrate', async (req: Request, res: Response) => {
  try {
    const { topic, language = 'bn-BD', durationTargetSec = 45, styleNote = '', roleAssignments = [], agentName = 'Muse AI', customInstruction = '' } = req.body ?? {};
    if (!topic || typeof topic !== 'string' || !topic.trim()) {
      return res.status(400).json({ error: 'অনুগ্রহ করে ভিডিওর বিষয় বা আইডিয়া লিখুন।' });
    }

    const langName = formatLanguageName(language);
    const assignmentsSummary = Array.isArray(roleAssignments)
      ? roleAssignments
          .map((a: { taskId: string; taskLabel: string; agentName: string }) => `- ${a.taskLabel} (${a.taskId}): ${a.agentName}`)
          .join('\n')
      : '';

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: `You are ${agentName}, the lead production orchestrator in StudioSync AI. Write ALL user-facing prose strictly in ${langName}. Be sharp, practical, and realistic about YouTube viewer retention. ${customInstruction}`,
      input: `Create a concrete production orchestration plan for a 2D animated YouTube video.\nTopic: ${topic.trim()}\nTarget duration: ${durationTargetSec} seconds\nStyle note: ${styleNote || 'Modern crisp 2D educational/story animation'}\n\nAssigned team:\n${assignmentsSummary}\n\nReturn JSON giving each taskId a clear, specific directive and deliverable.`,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            executiveSummary: { type: 'string' },
            contentAngle: { type: 'string' },
            targetAudience: { type: 'string' },
            hookStrategy: { type: 'string' },
            taskDirectives: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  taskId: {
                    type: 'string',
                    enum: ['orchestrate', 'ideas_script', 'visuals', 'animation', 'voice_srt', 'seo', 'qa'],
                  },
                  agentId: {
                    type: 'string',
                    enum: ['muse', 'chatgpt', 'gemini', 'studio', 'flow', 'deepseek', 'claude'],
                  },
                  directive: { type: 'string' },
                  deliverable: { type: 'string' },
                },
                required: ['taskId', 'agentId', 'directive', 'deliverable'],
              },
            },
          },
          required: ['executiveSummary', 'contentAngle', 'targetAudience', 'hookStrategy', 'taskDirectives'],
        },
      },
      store: false,
    });

    const data = safeJsonParse(interaction.output_text, 'পরিকল্পনা তৈরি করা যায়নি।');
    return res.json(data);
  } catch (error) {
    return handleApiError(res, error, 'orchestrate');
  }
});

// 2. Ideas & 2D Script (ChatGPT default)
app.post('/api/pipeline/ideas-script', async (req: Request, res: Response) => {
  try {
    const { topic, language = 'bn-BD', durationTargetSec = 45, styleNote = '', directive = '', agentName = 'ChatGPT', customInstruction = '' } = req.body ?? {};
    if (!topic || typeof topic !== 'string' || !topic.trim()) {
      return res.status(400).json({ error: 'ভিডিওর বিষয় পাওয়া যায়নি।' });
    }

    const langName = formatLanguageName(language);
    const sceneCount = Math.max(4, Math.min(6, Math.round(Number(durationTargetSec || 45) / 9)));
    const avgDur = Math.max(5, Math.round(Number(durationTargetSec || 45) / sceneCount));

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: `You are ${agentName}, a viral video strategist and script quality enhancer inside StudioSync AI. Write ALL titles, hooks, narrations, on-screen text, and explanations strictly in ${langName}. Keep narration crisp, natural to speak aloud (for TTS), and tight so the total runtime feels punchy and high-retention. ${customInstruction}`,
      input: `Video Topic: ${topic.trim()}\nDirector brief: ${directive}\nStyle note: ${styleNote}\nCreate:\n1) 3 compelling video ideas.\n2) Select the strongest idea (selectedIdeaIndex: 0, 1, or 2).\n3) List 3 concrete quality improvements made to elevate retention.\n4) Write exactly ${sceneCount} crisp 2D animation scenes (each around ${avgDur} seconds) with natural spoken narration (1-2 clear sentences per scene, suitable for voiceover), short punchy onScreenText (max 5 words), sceneType, characterMood, hex colors (bgPrimary dark/rich or crisp light, bgSecondary, accentColor), cameraMotion, and visualNote.\n5) Also provide fullNarration combining all scene narrations smoothly.`,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            ideas: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  hook: { type: 'string' },
                  whyItWorks: { type: 'string' },
                },
                required: ['title', 'hook', 'whyItWorks'],
              },
            },
            selectedIdeaIndex: { type: 'integer' },
            scriptTitle: { type: 'string' },
            qualityImprovements: {
              type: 'array',
              items: { type: 'string' },
            },
            scenes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  sceneNumber: { type: 'integer' },
                  visualTitle: { type: 'string' },
                  narration: { type: 'string' },
                  onScreenText: { type: 'string' },
                  sceneType: {
                    type: 'string',
                    enum: [
                      'intro_burst',
                      'workspace_desk',
                      'city_night',
                      'chart_growth',
                      'space_cosmos',
                      'nature_sunrise',
                      'split_compare',
                      'finale_cta',
                    ],
                  },
                  characterMood: {
                    type: 'string',
                    enum: ['excited', 'thinking', 'explaining', 'warning', 'celebrating'],
                  },
                  bgPrimary: { type: 'string' },
                  bgSecondary: { type: 'string' },
                  accentColor: { type: 'string' },
                  durationSec: { type: 'number' },
                  cameraMotion: {
                    type: 'string',
                    enum: ['zoom_in', 'pan_right', 'pan_left', 'zoom_out', 'static'],
                  },
                  visualNote: { type: 'string' },
                },
                required: [
                  'id',
                  'sceneNumber',
                  'visualTitle',
                  'narration',
                  'onScreenText',
                  'sceneType',
                  'characterMood',
                  'bgPrimary',
                  'bgSecondary',
                  'accentColor',
                  'durationSec',
                  'cameraMotion',
                  'visualNote',
                ],
              },
            },
            fullNarration: { type: 'string' },
          },
          required: ['ideas', 'selectedIdeaIndex', 'scriptTitle', 'qualityImprovements', 'scenes', 'fullNarration'],
        },
      },
      store: false,
    });

    const data = safeJsonParse(interaction.output_text, 'আইডিয়া ও স্ক্রিপ্ট তৈরি করা যায়নি।');
    return res.json(data);
  } catch (error) {
    return handleApiError(res, error, 'ideas-script');
  }
});

// 3. Visual Direction & Thumbnail Spec (Flow AI default)
app.post('/api/pipeline/scene-visuals', async (req: Request, res: Response) => {
  try {
    const { topic, scriptTitle = '', scenes = [], language = 'bn-BD', directive = '', agentName = 'Flow AI', customInstruction = '' } = req.body ?? {};
    if (!topic) {
      return res.status(400).json({ error: 'বিষয় পাওয়া যায়নি।' });
    }

    const langName = formatLanguageName(language);
    const sceneList = Array.isArray(scenes)
      ? scenes.map((s: { sceneNumber: number; visualTitle: string; narration: string }) => `Scene ${s.sceneNumber}: ${s.visualTitle} — ${s.narration}`).join('\n')
      : '';

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: `You are ${agentName}, the visual art director and thumbnail designer in StudioSync AI. Write thumbnail headline/subline/kicker and art direction in ${langName}, keeping headline super bold and short (2-5 words max). Keep imagePrompt in English for clarity. Use rich, high-contrast, non-neon cinematic color palettes (valid #RRGGBB hex codes). ${customInstruction}`,
      input: `Design a cohesive 2D animation visual direction and high-CTR YouTube thumbnail spec.\nTopic: ${topic}\nScript title: ${scriptTitle}\nDirective: ${directive}\nScenes:\n${sceneList}\n\nFor each scene number, specify refined hex colors (bgPrimary, bgSecondary, accentColor), lightingMood, and artDirection.`,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            styleTheme: { type: 'string' },
            thumbnail: {
              type: 'object',
              properties: {
                headline: { type: 'string' },
                subline: { type: 'string' },
                kicker: { type: 'string' },
                bgPrimary: { type: 'string' },
                bgSecondary: { type: 'string' },
                accentColor: { type: 'string' },
                textColor: { type: 'string' },
                motif: {
                  type: 'string',
                  enum: ['rocket', 'bolt', 'chart', 'bulb', 'shield', 'star', 'compass'],
                },
                imagePrompt: { type: 'string' },
              },
              required: [
                'headline',
                'subline',
                'kicker',
                'bgPrimary',
                'bgSecondary',
                'accentColor',
                'textColor',
                'motif',
                'imagePrompt',
              ],
            },
            sceneEnhancements: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  sceneNumber: { type: 'integer' },
                  bgPrimary: { type: 'string' },
                  bgSecondary: { type: 'string' },
                  accentColor: { type: 'string' },
                  lightingMood: { type: 'string' },
                  artDirection: { type: 'string' },
                },
                required: [
                  'sceneNumber',
                  'bgPrimary',
                  'bgSecondary',
                  'accentColor',
                  'lightingMood',
                  'artDirection',
                ],
              },
            },
          },
          required: ['styleTheme', 'thumbnail', 'sceneEnhancements'],
        },
      },
      store: false,
    });

    const data = safeJsonParse(interaction.output_text, 'ভিজ্যুয়াল ও থাম্বনেইল ডিজাইন করা যায়নি।');
    return res.json(data);
  } catch (error) {
    return handleApiError(res, error, 'scene-visuals');
  }
});

// 4. SEO, Tags, Description & Best Upload Time Today (Gemini default)
app.post('/api/pipeline/seo-pack', async (req: Request, res: Response) => {
  try {
    const {
      topic,
      scriptTitle = '',
      scenes = [],
      language = 'bn-BD',
      directive = '',
      agentName = 'Gemini',
      customInstruction = '',
      userLocalDate = new Date().toISOString(),
    } = req.body ?? {};
    if (!topic) {
      return res.status(400).json({ error: 'বিষয় পাওয়া যায়নি।' });
    }

    const langName = formatLanguageName(language);
    const sceneSummaries = Array.isArray(scenes)
      ? scenes.map((s: { sceneNumber: number; visualTitle: string; durationSec: number }) => `Scene ${s.sceneNumber}: ${s.visualTitle} (${s.durationSec}s)`).join('\n')
      : '';

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: `You are ${agentName}, the YouTube SEO and upload scheduling specialist in StudioSync AI. Write ALL user-facing titles, description, pinned comment, upload time advice, and checklist strictly in ${langName}. Tags/hashtags can mix ${langName} and high-search English keywords for reach. For bestUploadTime, assume the primary audience for Bengali is Bangladesh (BST, UTC+6), Hindi is India (IST, UTC+5:30), English is US/Global (EST/UTC). Current reference date: ${userLocalDate}. ${customInstruction}`,
      input: `Create a complete YouTube upload-ready SEO pack.\nTopic: ${topic}\nWorking title: ${scriptTitle}\nDirective: ${directive}\nScenes:\n${sceneSummaries}\n\nProvide 3 clickable titles, recommendedTitleIndex (0-2), full formatted description with timestamps/chapters, 14 relevant tags, 8 hashtags, pinnedComment, category, bestUploadTime for TODAY (including recommendedWindow, timezone, exactHourLabel, reason, backupWindow), and 4-step firstHourChecklist.`,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            titles: { type: 'array', items: { type: 'string' } },
            recommendedTitleIndex: { type: 'integer' },
            description: { type: 'string' },
            tags: { type: 'array', items: { type: 'string' } },
            hashtags: { type: 'array', items: { type: 'string' } },
            pinnedComment: { type: 'string' },
            category: { type: 'string' },
            bestUploadTime: {
              type: 'object',
              properties: {
                recommendedWindow: { type: 'string' },
                timezone: { type: 'string' },
                exactHourLabel: { type: 'string' },
                reason: { type: 'string' },
                backupWindow: { type: 'string' },
              },
              required: ['recommendedWindow', 'timezone', 'exactHourLabel', 'reason', 'backupWindow'],
            },
            firstHourChecklist: { type: 'array', items: { type: 'string' } },
          },
          required: [
            'titles',
            'recommendedTitleIndex',
            'description',
            'tags',
            'hashtags',
            'pinnedComment',
            'category',
            'bestUploadTime',
            'firstHourChecklist',
          ],
        },
      },
      store: false,
    });

    const data = safeJsonParse(interaction.output_text, 'SEO ও আপলোড প্যাকেজ তৈরি করা যায়নি।');
    return res.json(data);
  } catch (error) {
    return handleApiError(res, error, 'seo-pack');
  }
});

// 5. QA Review (DeepSeek default)
app.post('/api/pipeline/qa-review', async (req: Request, res: Response) => {
  try {
    const {
      topic,
      ideasScript,
      seo,
      visuals,
      language = 'bn-BD',
      directive = '',
      agentName = 'DeepSeek',
      customInstruction = '',
    } = req.body ?? {};

    const langName = formatLanguageName(language);
    const reviewPayload = JSON.stringify({
      topic,
      scriptTitle: ideasScript?.scriptTitle,
      scenes: ideasScript?.scenes?.map((s: { sceneNumber: number; visualTitle: string; narration: string; durationSec: number }) => ({
        sceneNumber: s.sceneNumber,
        visualTitle: s.visualTitle,
        narration: s.narration,
        durationSec: s.durationSec,
      })),
      seoTitle: seo?.titles?.[seo?.recommendedTitleIndex ?? 0],
      tagsCount: seo?.tags?.length ?? 0,
      uploadTime: seo?.bestUploadTime?.exactHourLabel,
      thumbnailHeadline: visuals?.thumbnail?.headline,
    });

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: `You are ${agentName}, a strict, helpful video QA reviewer inside StudioSync AI. Write ALL review text strictly in ${langName}. Check hook strength, pacing, clarity, voiceover readability, thumbnail-title synergy, and YouTube policy safety. Be concrete and honest—no fake numeric scores! ${customInstruction}`,
      input: `Audit this video production package for problems or improvements.\nDirective: ${directive}\nPackage:\n${reviewPayload}`,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            readinessStatus: { type: 'string', enum: ['ready', 'needs_polish'] },
            summary: { type: 'string' },
            strengths: { type: 'array', items: { type: 'string' } },
            issues: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  severity: { type: 'string', enum: ['high', 'medium', 'low'] },
                  area: { type: 'string' },
                  issue: { type: 'string' },
                  fix: { type: 'string' },
                },
                required: ['severity', 'area', 'issue', 'fix'],
              },
            },
            finalVerdict: { type: 'string' },
          },
          required: ['readinessStatus', 'summary', 'strengths', 'issues', 'finalVerdict'],
        },
      },
      store: false,
    });

    const data = safeJsonParse(interaction.output_text, 'কোয়ালিটি রিভিউ করা যায়নি।');
    return res.json(data);
  } catch (error) {
    return handleApiError(res, error, 'qa-review');
  }
});

// 6. Real TTS Voiceover + SRT Subtitle File (Muse AI default)
app.post('/api/pipeline/voiceover', async (req: Request, res: Response) => {
  try {
    const {
      scenes = [],
      fullNarration = '',
      voice = 'Kore',
      language = 'bn-BD',
      styleInstruction = 'Clear, engaging, natural YouTube narrator with warm energy',
    } = req.body ?? {};

    const sceneArray = Array.isArray(scenes) ? scenes : [];
    const textToSpeak = (
      fullNarration && typeof fullNarration === 'string' && fullNarration.trim()
        ? fullNarration
        : sceneArray.map((s: { narration?: string }) => s.narration || '').join(' ')
    ).trim();

    if (!textToSpeak) {
      return res.status(400).json({ error: 'ভয়েজওভার তৈরির জন্য স্ক্রিপ্ট খালি আছে।' });
    }

    const allowedVoices = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);
    const selectedVoice = allowedVoices.has(voice) ? voice : 'Kore';

    const interaction = await audioAi.interactions.create({
      model: TTS_MODEL,
      input: [
        {
          type: 'text',
          text: textToSpeak,
          annotations: [
            {
              type: 'speech_metadata',
              style: styleInstruction,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language,
            voice: selectedVoice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      return res.status(502).json({
        error: 'TTS সার্ভিস থেকে অডিও ডেটা পাওয়া যায়নি। আবার চেষ্টা করুন।',
      });
    }

    const wavBuffer = Buffer.from(audio.data, 'base64');
    const actualDurationSec = getWavDurationSeconds(wavBuffer);
    const { cues, srtText, estimatedDurationSec } = buildSrtFromScenes(
      sceneArray.length > 0
        ? sceneArray
        : [{ sceneNumber: 1, narration: textToSpeak, durationSec: actualDurationSec || 12 }],
      actualDurationSec ?? undefined
    );

    return res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
      voice: selectedVoice,
      language,
      srtText,
      cues,
      estimatedDurationSec,
    });
  } catch (error) {
    return handleApiError(res, error, 'voiceover');
  }
});

// Fallback SRT-only endpoint if user edits narration manually
app.post('/api/pipeline/srt', (req: Request, res: Response) => {
  const { scenes = [], durationSec } = req.body ?? {};
  const result = buildSrtFromScenes(Array.isArray(scenes) ? scenes : [], durationSec);
  return res.json(result);
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudioSync AI running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
