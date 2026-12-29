import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileAudio,
  FileText,
  Film,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Subtitles,
} from 'lucide-react';
import {
  base64ToBlob,
  safeFileSlug,
  triggerDownloadBlob,
} from '../lib/api';
import {
  computeSceneTimings,
  renderAnimationFrame,
} from '../lib/videoRenderer';
import type {
  AnimationScene,
  CharacterMood,
  SceneType,
  VideoProject,
} from '../types';

interface AnimatorViewProps {
  project: VideoProject;
  isGeneratingVoice: boolean;
  onUpdateScene: (sceneNumber: number, patch: Partial<AnimationScene>) => void;
  onRegenerateVoice: () => void;
  onGoToStudio: () => void;
}

const SCENE_TYPES: Array<{ value: SceneType; label: string }> = [
  { value: 'intro_burst', label: 'ওপেনিং বার্স্ট' },
  { value: 'workspace_desk', label: 'স্টুডিও ডেস্ক' },
  { value: 'city_night', label: 'রাতের শহর' },
  { value: 'chart_growth', label: 'গ্রোথ চার্ট' },
  { value: 'space_cosmos', label: 'মহাকাশ ও রকেট' },
  { value: 'nature_sunrise', label: 'সূর্যোদয়' },
  { value: 'split_compare', label: 'তুলনা (Split)' },
  { value: 'finale_cta', label: 'শেষ কল-টু-অ্যাকশন' },
];

const MOODS: Array<{ value: CharacterMood; label: string }> = [
  { value: 'excited', label: 'উচ্ছ্বসিত' },
  { value: 'explaining', label: 'ব্যাখ্যা করছে' },
  { value: 'thinking', label: 'চিন্তা করছে' },
  { value: 'warning', label: 'সতর্ক করছে' },
  { value: 'celebrating', label: 'উদযাপন করছে' },
];

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function AnimatorView({
  project,
  isGeneratingVoice,
  onUpdateScene,
  onRegenerateVoice,
  onGoToStudio,
}: AnimatorViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const playStartWallRef = useRef<number>(0);
  const playOffsetRef = useRef<number>(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const mediaSourceRef = useRef<MediaElementAudioSourceNode | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [selectedSceneNumber, setSelectedSceneNumber] = useState<number>(1);
  const [isRenderingVideo, setIsRenderingVideo] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [lastRenderedUrl, setLastRenderedUrl] = useState<string | null>(null);
  const [lastRenderedExt, setLastRenderedExt] = useState<'webm' | 'mp4'>('webm');

  const scenes = project.ideasScript?.scenes ?? [];
  const cues = project.voiceover?.cues ?? [];
  const audioSrc = useMemo(() => {
    if (!project.voiceover?.audioBase64) return null;
    return `data:${project.voiceover.mimeType || 'audio/wav'};base64,${project.voiceover.audioBase64}`;
  }, [project.voiceover?.audioBase64, project.voiceover?.mimeType]);

  const { timings, totalDurationSec } = useMemo(
    () =>
      computeSceneTimings(
        scenes,
        project.voiceover?.estimatedDurationSec || undefined
      ),
    [scenes, project.voiceover?.estimatedDurationSec]
  );

  // Sync audio element src when voiceover changes
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audioSrc) {
      audio.src = audioSrc;
      audio.load();
    } else {
      audio.removeAttribute('src');
    }
    setCurrentTime(0);
    setIsPlaying(false);
  }, [audioSrc]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (lastRenderedUrl) URL.revokeObjectURL(lastRenderedUrl);
    };
  }, [lastRenderedUrl]);

  // Draw current frame whenever static properties change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderAnimationFrame({
      ctx,
      width: 1280,
      height: 720,
      timings,
      totalDurationSec,
      currentTimeSec: currentTime,
      cues,
      showSubtitles,
      isSpeaking: isPlaying,
    });
  }, [timings, totalDurationSec, currentTime, cues, showSubtitles, isPlaying]);

  const stopPlayback = () => {
    setIsPlaying(false);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
    }
  };

  const handleTogglePlay = async () => {
    if (!scenes.length) return;
    if (isPlaying) {
      stopPlayback();
      return;
    }

    const startFrom = currentTime >= totalDurationSec - 0.1 ? 0 : currentTime;
    playOffsetRef.current = startFrom;
    playStartWallRef.current = performance.now();
    setIsPlaying(true);

    const audio = audioRef.current;
    if (audio && audioSrc) {
      try {
        audio.currentTime = Math.min(
          startFrom,
          Math.max(0, (audio.duration || totalDurationSec) - 0.05)
        );
        await audio.play();
      } catch {
        // Browser may block autoplay if user gesture wasn't routed properly; canvas still plays
      }
    }

    const tick = () => {
      const a = audioRef.current;
      let t =
        a && audioSrc && !a.paused && Number.isFinite(a.currentTime)
          ? a.currentTime
          : playOffsetRef.current + (performance.now() - playStartWallRef.current) / 1000;

      if (t >= totalDurationSec) {
        t = totalDurationSec;
        setCurrentTime(t);
        stopPlayback();
        return;
      }

      setCurrentTime(t);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  const handleRestart = () => {
    stopPlayback();
    setCurrentTime(0);
    if (audioRef.current && audioSrc) {
      audioRef.current.currentTime = 0;
    }
  };

  const handleSeek = (val: number) => {
    stopPlayback();
    setCurrentTime(val);
    if (audioRef.current && audioSrc) {
      audioRef.current.currentTime = Math.min(
        val,
        Math.max(0, (audioRef.current.duration || totalDurationSec) - 0.05)
      );
    }
  };

  const handleDownloadWav = () => {
    if (!project.voiceover?.audioBase64) return;
    const blob = base64ToBlob(
      project.voiceover.audioBase64,
      project.voiceover.mimeType || 'audio/wav'
    );
    triggerDownloadBlob(blob, `${safeFileSlug(project.topic)}-voiceover.wav`);
  };

  const handleDownloadSrt = () => {
    if (!project.voiceover?.srtText) return;
    const blob = new Blob([project.voiceover.srtText], {
      type: 'application/x-subrip;charset=utf-8',
    });
    triggerDownloadBlob(blob, `${safeFileSlug(project.topic)}-subtitles.srt`);
  };

  const handleRenderAndDownloadVideo = async () => {
    if (!scenes.length || !canvasRef.current) return;
    stopPlayback();
    setRenderError(null);
    setIsRenderingVideo(true);
    setRenderProgress(0);

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setIsRenderingVideo(false);
      setRenderError('ভিডিও ক্যানভাস চালু করা যায়নি।');
      return;
    }

    try {
      const stream = canvas.captureStream(30);
      let combinedStream = stream;

      // Mix Muse AI audio track into MediaRecorder stream if available
      const audio = audioRef.current;
      if (audio && audioSrc) {
        try {
          if (!audioCtxRef.current) {
            audioCtxRef.current = new AudioContext();
          }
          const actx = audioCtxRef.current;
          if (actx.state === 'suspended') {
            await actx.resume();
          }
          if (!mediaSourceRef.current) {
            mediaSourceRef.current = actx.createMediaElementSource(audio);
          }
          const dest = actx.createMediaStreamDestination();
          mediaSourceRef.current.connect(dest);
          mediaSourceRef.current.connect(actx.destination);

          combinedStream = new MediaStream([
            ...stream.getVideoTracks(),
            ...dest.stream.getAudioTracks(),
          ]);
        } catch (audioErr) {
          console.warn('Could not attach audio track directly to recorder:', audioErr);
        }
      }

      const preferredTypes = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
        'video/mp4',
      ];
      const supportedType =
        preferredTypes.find((type) =>
          typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)
        ) || '';

      if (typeof MediaRecorder === 'undefined') {
        throw new Error('এই ব্রাউজারটি ভিডিও রেকর্ডিং সমর্থন করে না। Chrome বা Edge ব্যবহার করুন।');
      }

      const recorder = new MediaRecorder(
        combinedStream,
        supportedType ? { mimeType: supportedType, videoBitsPerSecond: 3_500_000 } : undefined
      );

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunks.push(event.data);
      };

      const finishPromise = new Promise<Blob>((resolve, reject) => {
        recorder.onstop = () => {
          const finalType = supportedType || 'video/webm';
          resolve(new Blob(chunks, { type: finalType }));
        };
        recorder.onerror = () => reject(new Error('ভিডিও রেন্ডার করার সময় সমস্যা হয়েছে।'));
      });

      const ext: 'webm' | 'mp4' = supportedType.includes('mp4') ? 'mp4' : 'webm';
      setLastRenderedExt(ext);

      recorder.start(250);
      const startTime = performance.now();
      if (audio && audioSrc) {
        audio.currentTime = 0;
        await audio.play().catch(() => {});
      }

      await new Promise<void>((resolve) => {
        const renderStep = () => {
          const elapsed =
            audio && audioSrc && !audio.paused && Number.isFinite(audio.currentTime)
              ? audio.currentTime
              : (performance.now() - startTime) / 1000;

          const clamped = Math.min(totalDurationSec, elapsed);
          renderAnimationFrame({
            ctx,
            width: 1280,
            height: 720,
            timings,
            totalDurationSec,
            currentTimeSec: clamped,
            cues,
            showSubtitles,
            isSpeaking: Boolean(audioSrc),
          });

          setCurrentTime(clamped);
          setRenderProgress(Math.min(100, Math.round((clamped / totalDurationSec) * 100)));

          if (clamped >= totalDurationSec) {
            resolve();
            return;
          }
          requestAnimationFrame(renderStep);
        };
        requestAnimationFrame(renderStep);
      });

      if (audio) audio.pause();
      recorder.stop();
      const blob = await finishPromise;

      if (lastRenderedUrl) URL.revokeObjectURL(lastRenderedUrl);
      const url = URL.createObjectURL(blob);
      setLastRenderedUrl(url);
      setRenderProgress(100);
      triggerDownloadBlob(blob, `${safeFileSlug(project.topic)}-2d-animation.${ext}`);
    } catch (err) {
      setRenderError(
        err instanceof Error ? err.message : 'ভিডিও রেন্ডার ব্যর্থ হয়েছে।'
      );
    } finally {
      setIsRenderingVideo(false);
    }
  };

  if (!scenes.length) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
        <Film className="mx-auto h-10 w-10 text-slate-400" />
        <h2 className="mt-4 text-lg font-semibold text-slate-900">
          এখনো কোনো ২ডি অ্যানিমেশন সিন তৈরি হয়নি
        </h2>
        <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
          প্রথমে প্রোডাকশন স্টুডিওতে গিয়ে আপনার ভিডিওর বিষয় লিখুন এবং এজেন্টদের দিয়ে স্ক্রিপ্ট ও
          ভয়েজওভার তৈরি করুন।
        </p>
        <button
          type="button"
          onClick={onGoToStudio}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors cursor-pointer"
        >
          প্রোডাকশন স্টুডিওতে যান
        </button>
      </div>
    );
  }

  const activeScene =
    scenes.find((s) => s.sceneNumber === selectedSceneNumber) || scenes[0];

  return (
    <div className="space-y-6">
      <audio ref={audioRef} className="hidden" preload="auto" />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            ২ডি অ্যানিমেশন ও রেন্ডার স্টুডিও
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {scenes.length}টি সিন · {formatSec(totalDurationSec)} মোট সময় ·{' '}
            {project.voiceover ? `ভয়েজ প্রস্তুত (${project.voiceover.voice})` : 'ভয়েজ তৈরি হয়নি'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRegenerateVoice}
            disabled={isGeneratingVoice || isRenderingVideo}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isGeneratingVoice ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileAudio className="h-4 w-4" />
            )}
            {project.voiceover ? 'ভয়েজ আবার বানান' : 'ভয়েজ ও SRT বানান'}
          </button>

          <button
            type="button"
            onClick={handleRenderAndDownloadVideo}
            disabled={isRenderingVideo}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isRenderingVideo ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                রেন্ডার হচ্ছে ({renderProgress}%)
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                ভিডিও রেন্ডার ও ডাউনলোড
              </>
            )}
          </button>
        </div>
      </div>

      {renderError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {renderError}
        </div>
      )}

      {/* HD 16:9 Canvas Player */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
        <div className="relative aspect-video w-full bg-slate-950">
          <canvas
            ref={canvasRef}
            width={1280}
            height={720}
            className="h-full w-full object-contain"
          />
        </div>

        {/* Transport controls */}
        <div className="flex flex-col gap-3 border-t border-slate-800 bg-slate-900 px-4 py-3 text-slate-200 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleTogglePlay}
              disabled={isRenderingVideo}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {isPlaying ? 'থামান' : 'চালান'}
            </button>
            <button
              type="button"
              onClick={handleRestart}
              disabled={isRenderingVideo}
              className="inline-flex items-center justify-center rounded-lg border border-slate-700 p-2 text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="শুরু থেকে চালান"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <span className="ml-1 font-mono text-xs tabular-nums text-slate-300">
              {formatSec(currentTime)} / {formatSec(totalDurationSec)}
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={Math.max(1, totalDurationSec)}
            step={0.1}
            value={currentTime}
            disabled={isRenderingVideo}
            onChange={(e) => handleSeek(Number(e.target.value))}
            aria-label="ভিডিও টাইমলাইন"
            className="h-1.5 w-full flex-1 cursor-pointer appearance-none rounded-lg bg-slate-700 accent-blue-500"
          />

          <button
            type="button"
            onClick={() => setShowSubtitles((s) => !s)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showSubtitles
                ? 'border-blue-500 bg-blue-600/20 text-blue-200'
                : 'border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Subtitles className="h-3.5 w-3.5" />
            SRT সাবটাইটেল
          </button>
        </div>
      </div>

      {/* Export Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4">
        <div className="text-sm text-slate-600">
          রেন্ডারিং রিয়েল-টাইমে চলে (প্রায় {Math.ceil(totalDurationSec)} সেকেন্ড) এবং ভয়েজওভার ও
          সাবটাইটেল সহ পূর্ণ HD ভিডিও ফাইল ডাউনলোড হয়।
          {lastRenderedUrl && (
            <a
              href={lastRenderedUrl}
              download={`${safeFileSlug(project.topic)}-2d-animation.${lastRenderedExt}`}
              className="ml-2 font-medium text-blue-600 hover:underline"
            >
              আবার ডাউনলোড করুন (.{lastRenderedExt})
            </a>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadWav}
            disabled={!project.voiceover?.audioBase64}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <FileAudio className="h-3.5 w-3.5" />
            ভয়েজ (.wav)
          </button>
          <button
            type="button"
            onClick={handleDownloadSrt}
            disabled={!project.voiceover?.srtText}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5" />
            সাবটাইটেল (.srt)
          </button>
        </div>
      </div>

      {/* Scene Timeline Strip & Live Editor */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-4 space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">সিন তালিকা</h3>
          <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {scenes.map((scene) => {
              const timing = timings.find((t) => t.scene.sceneNumber === scene.sceneNumber);
              const isSelected = scene.sceneNumber === activeScene.sceneNumber;
              return (
                <button
                  key={scene.sceneNumber}
                  type="button"
                  onClick={() => {
                    setSelectedSceneNumber(scene.sceneNumber);
                    if (timing) handleSeek(timing.startSec + 0.35);
                  }}
                  className={`flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
                    isSelected ? 'bg-blue-50' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: scene.accentColor || '#2563EB' }}
                        aria-hidden="true"
                      />
                      <span className="font-mono tabular-nums">
                        সিন {String(scene.sceneNumber).padStart(2, '0')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {Math.round(timing?.durationSec ?? scene.durationSec)}s
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm font-medium text-slate-900">
                      {scene.onScreenText || scene.visualTitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-base font-semibold text-slate-900">
              সিন {String(activeScene.sceneNumber).padStart(2, '0')} সম্পাদনা
            </h3>
            <span className="text-xs text-slate-500">
              পরিবর্তন করলে সাথে সাথে প্রিভিউ আপডেট হবে
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                স্ক্রিনের বড় লেখা
              </label>
              <input
                type="text"
                value={activeScene.onScreenText}
                onChange={(e) =>
                  onUpdateScene(activeScene.sceneNumber, { onScreenText: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                উপ-শিরোনাম
              </label>
              <input
                type="text"
                value={activeScene.visualTitle}
                onChange={(e) =>
                  onUpdateScene(activeScene.sceneNumber, { visualTitle: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              ভয়েজওভার স্ক্রিপ্ট (Narration)
            </label>
            <textarea
              rows={2}
              value={activeScene.narration}
              onChange={(e) =>
                onUpdateScene(activeScene.sceneNumber, { narration: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                ব্যাকগ্রাউন্ড সিন
              </label>
              <select
                value={activeScene.sceneType}
                onChange={(e) =>
                  onUpdateScene(activeScene.sceneNumber, {
                    sceneType: e.target.value as SceneType,
                  })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {SCENE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                ক্যারেক্টারের ভাবভঙ্গি
              </label>
              <select
                value={activeScene.characterMood}
                onChange={(e) =>
                  onUpdateScene(activeScene.sceneNumber, {
                    characterMood: e.target.value as CharacterMood,
                  })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {MOODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                রঙ (Background / Accent)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={activeScene.bgPrimary}
                  onChange={(e) =>
                    onUpdateScene(activeScene.sceneNumber, { bgPrimary: e.target.value })
                  }
                  className="h-9 w-12 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                />
                <input
                  type="color"
                  value={activeScene.bgSecondary}
                  onChange={(e) =>
                    onUpdateScene(activeScene.sceneNumber, { bgSecondary: e.target.value })
                  }
                  className="h-9 w-12 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                />
                <input
                  type="color"
                  value={activeScene.accentColor}
                  onChange={(e) =>
                    onUpdateScene(activeScene.sceneNumber, { accentColor: e.target.value })
                  }
                  className="h-9 w-12 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SRT Preview */}
      {project.voiceover?.srtText && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              তৈরি হওয়া SRT সাবটাইটেল ফাইল
            </h3>
            <button
              type="button"
              onClick={handleDownloadSrt}
              className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
            >
              SRT ডাউনলোড করুন
            </button>
          </div>
          <pre className="max-h-56 overflow-auto rounded-lg bg-slate-50 border border-slate-200 p-4 font-mono text-xs leading-relaxed text-slate-700 whitespace-pre-wrap">
            {project.voiceover.srtText}
          </pre>
        </div>
      )}
    </div>
  );
}
