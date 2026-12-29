import {
  AlertCircle,
  CheckCircle2,
  Film,
  Loader2,
  Play,
  RefreshCw,
  Upload,
} from 'lucide-react';
import {
  TASK_DEFINITIONS,
  VOICE_OPTIONS,
  type AgentId,
  type AgentProfile,
  type StepStatus,
  type TaskId,
  type VideoProject,
  type VoiceName,
} from '../types';

interface ProductionStudioViewProps {
  project: VideoProject;
  agents: AgentProfile[];
  stepStatuses: Record<TaskId, StepStatus>;
  stepErrors: Partial<Record<TaskId, string>>;
  isRunningAll: boolean;
  onUpdateProjectMeta: (
    patch: Partial<Pick<VideoProject, 'topic' | 'language' | 'durationTargetSec' | 'styleNote' | 'voice'>>
  ) => void;
  onRunAll: () => void;
  onRunStep: (taskId: TaskId) => void;
  onOpenAnimator: () => void;
  onOpenUploadPack: () => void;
}

const SAMPLE_PROMPTS = [
  'কীভাবে ২০২৭ সালে স্মার্টফোন দিয়েই ইউটিউব চ্যানেল বড় করবেন',
  'একজন সাধারণ মানুষ যেভাবে সকালের অভ্যাস বদলে সফল হলেন',
  'মহাকাশে কীভাবে নভোচারীরা ঘুমান ও খাবার খান — মজার তথ্য',
];

function statusLabel(status: StepStatus): { text: string; className: string } {
  switch (status) {
    case 'running':
      return { text: 'কাজ চলছে', className: 'text-blue-700' };
    case 'done':
      return { text: 'সম্পন্ন', className: 'text-emerald-700' };
    case 'error':
      return { text: 'ত্রুটি', className: 'text-red-700' };
    default:
      return { text: 'অপেক্ষমাণ', className: 'text-slate-500' };
  }
}

export function ProductionStudioView({
  project,
  agents,
  stepStatuses,
  stepErrors,
  isRunningAll,
  onUpdateProjectMeta,
  onRunAll,
  onRunStep,
  onOpenAnimator,
  onOpenUploadPack,
}: ProductionStudioViewProps) {
  const getAgent = (id: AgentId) => agents.find((a) => a.id === id) || agents[0];

  const completedCount = TASK_DEFINITIONS.filter(
    (t) => stepStatuses[t.id] === 'done'
  ).length;

  const hasScenes = Boolean(project.ideasScript?.scenes?.length);
  const hasUploadPack = Boolean(project.seo || project.visuals?.thumbnail);

  return (
    <div className="space-y-8">
      {/* Studio Brief Input */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
              নতুন ২ডি অ্যানিমেশন ভিডিও তৈরি করুন
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              শুধু বিষয় লিখুন—আপনার টিমের ৭টি এআই এজেন্ট মিলে আইডিয়া, স্ক্রিপ্ট, ভিজ্যুয়াল,
              ভয়েজওভার, SRT, রিভিউ ও আপলোডের সেরা সময় রেডি করে দেবে।
            </p>
          </div>
          <p className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
            সম্পন্ন {completedCount} / {TASK_DEFINITIONS.length} ধাপ
          </p>
        </div>

        <div className="space-y-3">
          <label
            htmlFor="video-topic"
            className="block text-sm font-medium text-slate-800"
          >
            ভিডিওর বিষয় বা মূল আইডিয়া
          </label>
          <textarea
            id="video-topic"
            rows={3}
            value={project.topic}
            onChange={(e) => onUpdateProjectMeta({ topic: e.target.value })}
            placeholder="যেমন: কীভাবে প্রতিদিন মাত্র ২ ঘণ্টা পড়ে পরীক্ষায় দারুণ ফলাফল করা যায়..."
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500">
            <span>উদাহরণ:</span>
            {SAMPLE_PROMPTS.map((sample, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onUpdateProjectMeta({ topic: sample })}
                className="text-left text-blue-700 hover:underline cursor-pointer"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              ভিডিওর ভাষা
            </label>
            <select
              value={project.language}
              onChange={(e) =>
                onUpdateProjectMeta({
                  language: e.target.value as VideoProject['language'],
                })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="bn-BD">বাংলা (Bengali)</option>
              <option value="en-US">ইংরেজি (English)</option>
              <option value="hi-IN">হিন্দি (Hindi)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              আনুমানিক দৈর্ঘ্য
            </label>
            <select
              value={project.durationTargetSec}
              onChange={(e) =>
                onUpdateProjectMeta({ durationTargetSec: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value={30}>৩০ সেকেন্ড (Shorts)</option>
              <option value={45}>৪৫ সেকেন্ড (স্ট্যান্ডার্ড)</option>
              <option value={60}>৬০ সেকেন্ড (পূর্ণ গল্প)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              ভয়েজওভার কণ্ঠ (Muse AI)
            </label>
            <select
              value={project.voice}
              onChange={(e) =>
                onUpdateProjectMeta({ voice: e.target.value as VoiceName })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v.value} value={v.value}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              স্টাইল নোট (ঐচ্ছিক)
            </label>
            <input
              type="text"
              value={project.styleNote}
              onChange={(e) => onUpdateProjectMeta({ styleNote: e.target.value })}
              placeholder="মজার, রহস্যময়, বা সহজ টিপস..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <p className="text-xs text-slate-500">
            প্রতিটি ধাপ আলাদা করে চালাতে পারবেন অথবা এক ক্লিকে পুরো টিমকে শুরু করতে পারবেন।
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {hasScenes && (
              <button
                type="button"
                onClick={onOpenAnimator}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Film className="h-4 w-4" />
                ২ডি ভিডিও দেখুন
              </button>
            )}
            {hasUploadPack && (
              <button
                type="button"
                onClick={onOpenUploadPack}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                আপলোড প্যাকেজ
              </button>
            )}
            <button
              type="button"
              onClick={onRunAll}
              disabled={isRunningAll || !project.topic.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isRunningAll ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  এজেন্ট টিম কাজ করছে...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  সব এজেন্ট একসাথে চালান
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Multi-Agent Pipeline Table */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          ০১. প্রোডাকশন পাইপলাইন
        </h2>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3 w-12">ধাপ</th>
                  <th className="px-5 py-3">দায়িত্ব</th>
                  <th className="px-5 py-3">এজেন্ট</th>
                  <th className="px-5 py-3">অবস্থা</th>
                  <th className="px-5 py-3 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {TASK_DEFINITIONS.map((task, idx) => {
                  const assignedAgent = getAgent(project.roleMap[task.id]);
                  const status = stepStatuses[task.id] || 'idle';
                  const sInfo = statusLabel(status);
                  const err = stepErrors[task.id];

                  return (
                    <tr key={task.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-500 tabular-nums">
                        0{idx + 1}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">{task.label}</p>
                        {err ? (
                          <p className="mt-1 flex items-start gap-1.5 text-xs text-red-600">
                            <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                            <span>{err}</span>
                          </p>
                        ) : (
                          <p className="text-xs text-slate-500">{task.description}</p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2 font-medium text-slate-800">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: assignedAgent.accentHex }}
                            aria-hidden="true"
                          />
                          {assignedAgent.name}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium ${sInfo.className}`}
                        >
                          {status === 'running' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          {status === 'done' && <CheckCircle2 className="h-3.5 w-3.5" />}
                          {status === 'error' && <AlertCircle className="h-3.5 w-3.5" />}
                          {sInfo.text}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {task.id === 'animation' ? (
                          <button
                            type="button"
                            onClick={onOpenAnimator}
                            disabled={!hasScenes}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                          >
                            <Film className="h-3.5 w-3.5" />
                            স্টুডিও খুলুন
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onRunStep(task.id)}
                            disabled={isRunningAll || status === 'running' || !project.topic.trim()}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                          >
                            <RefreshCw className="h-3 w-3" />
                            {status === 'done' ? 'আবার চালান' : 'চালান'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Orchestration Plan Output */}
      {project.orchestration && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <p className="text-xs text-slate-500">
              {getAgent(project.roleMap.orchestrate).name} · সমন্বয় পরিকল্পনা
            </p>
            <h3 className="mt-0.5 text-lg font-semibold text-slate-900">
              {project.orchestration.contentAngle}
            </h3>
          </div>
          <p className="text-sm leading-relaxed text-slate-700">
            {project.orchestration.executiveSummary}
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-slate-200 pt-4 text-sm">
            <div>
              <p className="text-xs font-medium text-slate-500">টার্গেট দর্শক</p>
              <p className="mt-1 text-slate-800">{project.orchestration.targetAudience}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">হুক কৌশল</p>
              <p className="mt-1 text-slate-800">{project.orchestration.hookStrategy}</p>
            </div>
          </div>
        </section>
      )}

      {/* Ideas & Script Output */}
      {project.ideasScript && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-3">
            <div>
              <p className="text-xs text-slate-500">
                {getAgent(project.roleMap.ideas_script).name} · নির্বাচিত স্ক্রিপ্ট ও ২ডি সিন
              </p>
              <h3 className="mt-0.5 text-lg font-semibold text-slate-900">
                {project.ideasScript.scriptTitle}
              </h3>
            </div>
            <button
              type="button"
              onClick={onOpenAnimator}
              className="text-sm font-medium text-blue-600 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              ২ডি প্লেয়ারে চালান →
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {project.ideasScript.ideas.map((idea, idx) => (
              <div
                key={idx}
                className={`rounded-lg border p-4 space-y-1.5 ${
                  idx === project.ideasScript!.selectedIdeaIndex
                    ? 'border-blue-600 bg-blue-50/50'
                    : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <p className="text-xs font-medium text-slate-500">
                  আইডিয়া 0{idx + 1}
                  {idx === project.ideasScript!.selectedIdeaIndex ? ' · নির্বাচিত' : ''}
                </p>
                <h4 className="text-sm font-semibold text-slate-900">{idea.title}</h4>
                <p className="text-xs text-slate-600">{idea.hook}</p>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto border-t border-slate-200 pt-4">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2 pr-4 w-16">সিন</th>
                  <th className="py-2 pr-4">স্ক্রিনের লেখা</th>
                  <th className="py-2 pr-4">ভয়েজওভার ন্যারেশন</th>
                  <th className="py-2 text-right w-16">সময়</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {project.ideasScript.scenes.map((scene) => (
                  <tr key={scene.sceneNumber}>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-500 tabular-nums align-top">
                      0{scene.sceneNumber}
                    </td>
                    <td className="py-3 pr-4 font-medium text-slate-900 align-top">
                      {scene.onScreenText}
                    </td>
                    <td className="py-3 pr-4 text-slate-700 align-top leading-relaxed">
                      {scene.narration}
                    </td>
                    <td className="py-3 text-right font-mono text-xs text-slate-500 tabular-nums align-top">
                      {scene.durationSec}s
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Voiceover Player Summary */}
      {project.voiceover?.audioBase64 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs text-slate-500">
                {getAgent(project.roleMap.voice_srt).name} · ভয়েজওভার ও SRT প্রস্তুত
              </p>
              <h3 className="text-base font-semibold text-slate-900">
                অডিও প্রিভিউ ({project.voiceover.voice})
              </h3>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {project.voiceover.cues.length}টি সাবটাইটেল লাইন · ~
              {Math.round(project.voiceover.estimatedDurationSec)}s
            </span>
          </div>
          <audio
            controls
            src={`data:${project.voiceover.mimeType || 'audio/wav'};base64,${project.voiceover.audioBase64}`}
            className="w-full"
          />
        </section>
      )}

      {/* DeepSeek QA Review Output */}
      {project.qa && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <p className="text-xs text-slate-500">
                {getAgent(project.roleMap.qa).name} · কোয়ালিটি রিভিউ (QA)
              </p>
              <h3 className="text-base font-semibold text-slate-900">
                {project.qa.readinessStatus === 'ready'
                  ? 'আপলোডের জন্য প্রস্তুত'
                  : 'আরও একটু উন্নতির সুযোগ আছে'}
              </h3>
            </div>
            <span
              className={`text-xs font-semibold ${
                project.qa.readinessStatus === 'ready'
                  ? 'text-emerald-700'
                  : 'text-amber-700'
              }`}
            >
              {project.qa.readinessStatus === 'ready' ? 'যাচাই উত্তীর্ণ' : 'পরামর্শ আছে'}
            </span>
          </div>
          <p className="text-sm leading-relaxed text-slate-700">{project.qa.summary}</p>
          {project.qa.issues.length > 0 && (
            <div className="divide-y divide-slate-200 border-t border-slate-200">
              {project.qa.issues.map((item, idx) => (
                <div key={idx} className="py-3 grid grid-cols-1 gap-1 sm:grid-cols-12 sm:gap-4 text-sm">
                  <div className="sm:col-span-3 text-xs font-medium text-slate-500">
                    <span
                      className={
                        item.severity === 'high'
                          ? 'text-red-700'
                          : item.severity === 'medium'
                          ? 'text-amber-700'
                          : 'text-slate-600'
                      }
                    >
                      {item.severity === 'high'
                        ? 'গুরুত্বপূর্ণ'
                        : item.severity === 'medium'
                        ? 'মাঝারি'
                        : 'ছোট'}
                    </span>{' '}
                    · {item.area}
                  </div>
                  <div className="sm:col-span-9 space-y-0.5">
                    <p className="font-medium text-slate-900">{item.issue}</p>
                    <p className="text-slate-600">সমাধান: {item.fix}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="text-xs text-slate-500 border-t border-slate-200 pt-3">
            চূড়ান্ত মন্তব্য: {project.qa.finalVerdict}
          </p>
        </section>
      )}
    </div>
  );
}
