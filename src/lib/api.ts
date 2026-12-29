import type {
  AgentId,
  AnimationScene,
  IdeasAndScriptResult,
  OrchestrationPlan,
  QaReviewResult,
  SeoPackResult,
  VisualsResult,
  VoiceName,
  VoiceoverResult,
} from '../types';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `অনুরোধ ব্যর্থ হয়েছে (${res.status})`);
  }
  return data as T;
}

export function runOrchestrate(payload: {
  topic: string;
  language: string;
  durationTargetSec: number;
  styleNote: string;
  roleAssignments: Array<{ taskId: string; taskLabel: string; agentId: AgentId; agentName: string }>;
  agentName: string;
  customInstruction: string;
}) {
  return postJson<OrchestrationPlan>('/api/pipeline/orchestrate', payload);
}

export function runIdeasScript(payload: {
  topic: string;
  language: string;
  durationTargetSec: number;
  styleNote: string;
  directive: string;
  agentName: string;
  customInstruction: string;
}) {
  return postJson<IdeasAndScriptResult>('/api/pipeline/ideas-script', payload);
}

export function runSceneVisuals(payload: {
  topic: string;
  scriptTitle: string;
  scenes: AnimationScene[];
  language: string;
  directive: string;
  agentName: string;
  customInstruction: string;
}) {
  return postJson<VisualsResult>('/api/pipeline/scene-visuals', payload);
}

export function runSeoPack(payload: {
  topic: string;
  scriptTitle: string;
  scenes: AnimationScene[];
  language: string;
  directive: string;
  agentName: string;
  customInstruction: string;
  userLocalDate: string;
}) {
  return postJson<SeoPackResult>('/api/pipeline/seo-pack', payload);
}

export function runQaReview(payload: {
  topic: string;
  ideasScript?: IdeasAndScriptResult;
  seo?: SeoPackResult;
  visuals?: VisualsResult;
  language: string;
  directive: string;
  agentName: string;
  customInstruction: string;
}) {
  return postJson<QaReviewResult>('/api/pipeline/qa-review', payload);
}

export function runVoiceover(payload: {
  scenes: AnimationScene[];
  fullNarration: string;
  voice: VoiceName;
  language: string;
  styleInstruction?: string;
}) {
  return postJson<VoiceoverResult>('/api/pipeline/voiceover', payload);
}

export function triggerDownloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function base64ToBlob(base64: string, mimeType: string): Blob {
  const byteChars = atob(base64);
  const byteNumbers = new Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) {
    byteNumbers[i] = byteChars.charCodeAt(i);
  }
  return new Blob([new Uint8Array(byteNumbers)], { type: mimeType });
}

export function safeFileSlug(title: string): string {
  const cleaned = title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || 'studiosync-video';
}
