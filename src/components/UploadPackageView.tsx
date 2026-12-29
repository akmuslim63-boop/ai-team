import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
} from 'lucide-react';
import { safeFileSlug } from '../lib/api';
import { drawThumbnailCanvas } from '../lib/thumbnailRenderer';
import type { ThumbnailSpec, VideoProject } from '../types';

interface UploadPackageViewProps {
  project: VideoProject;
  onUpdateThumbnail: (patch: Partial<ThumbnailSpec>) => void;
  onGoToStudio: () => void;
}

const MOTIF_OPTIONS: Array<{ value: ThumbnailSpec['motif']; label: string }> = [
  { value: 'rocket', label: 'রকেট' },
  { value: 'bolt', label: 'বজ্র / স্পিড' },
  { value: 'chart', label: 'গ্রোথ চার্ট' },
  { value: 'bulb', label: 'আইডিয়া বাল্ব' },
  { value: 'shield', label: 'শিল্ড / নিরাপত্তা' },
  { value: 'star', label: 'স্টার' },
  { value: 'compass', label: 'কম্পাস' },
];

export function UploadPackageView({
  project,
  onUpdateThumbnail,
  onGoToStudio,
}: UploadPackageViewProps) {
  const thumbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [chosenTitleIdx, setChosenTitleIdx] = useState<number>(
    project.seo?.recommendedTitleIndex ?? 0
  );

  const seo = project.seo;
  const thumbnail = project.visuals?.thumbnail;

  useEffect(() => {
    if (seo) {
      setChosenTitleIdx(seo.recommendedTitleIndex ?? 0);
    }
  }, [seo?.recommendedTitleIndex, project.id]);

  useEffect(() => {
    if (thumbCanvasRef.current && thumbnail) {
      drawThumbnailCanvas(thumbCanvasRef.current, thumbnail);
    }
  }, [thumbnail]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Fallback ignored cleanly
    }
  };

  const handleDownloadThumbnail = () => {
    const canvas = thumbCanvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeFileSlug(project.topic)}-thumbnail.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }, 'image/png');
  };

  if (!seo && !thumbnail) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
        <ImageIcon className="mx-auto h-10 w-10 text-slate-400" />
        <h2 className="mt-4 text-lg font-semibold text-slate-900">
          আপলোড প্যাকেজ এখনো তৈরি হয়নি
        </h2>
        <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
          প্রোডাকশন স্টুডিও থেকে এজেন্টদের চালিয়ে নিন—তাহলে টাইটেল, ডেসক্রিপশন, ট্যাগ,
          থাম্বনেইল এবং আজকে আপলোডের সেরা সময় এখানে রেডি হয়ে যাবে।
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

  const activeTitle = seo?.titles?.[chosenTitleIdx] || seo?.titles?.[0] || project.topic;
  const fullPackageText = seo
    ? `TITLE:\n${activeTitle}\n\nDESCRIPTION:\n${seo.description}\n\n${seo.hashtags.join(' ')}\n\nTAGS:\n${seo.tags.join(', ')}\n\nPINNED COMMENT:\n${seo.pinnedComment}\n\nBEST UPLOAD TIME TODAY:\n${seo.bestUploadTime.exactHourLabel} (${seo.bestUploadTime.timezone}) — ${seo.bestUploadTime.recommendedWindow}`
    : '';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            ইউটিউব আপলোড প্যাকেজ
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            সব তথ্য প্রস্তুত—এক ক্লিকে কপি করে YouTube Studio-তে পেস্ট করে আপলোড করুন।
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {seo && (
            <button
              type="button"
              onClick={() => copyText('all', fullPackageText)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedKey === 'all' ? (
                <Check className="h-4 w-4 text-emerald-600" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              {copiedKey === 'all' ? 'সব কপি হয়েছে' : 'সব একসাথে কপি'}
            </button>
          )}
          <a
            href="https://studio.youtube.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            YouTube Studio খুলুন
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </div>

      {/* Best Upload Time Today */}
      {seo?.bestUploadTime && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
                <Clock className="h-4 w-4" />
                আজকে আপলোড করার সেরা সময়
              </div>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">
                {seo.bestUploadTime.exactHourLabel}
                <span className="ml-2 text-sm font-normal text-slate-500">
                  ({seo.bestUploadTime.timezone})
                </span>
              </p>
              <p className="text-sm text-slate-600 max-w-2xl">
                {seo.bestUploadTime.reason}
              </p>
            </div>
            <div className="shrink-0 text-sm text-slate-600 sm:text-right">
              <p className="text-xs text-slate-500">সেরা উইন্ডো</p>
              <p className="font-medium text-slate-900 tabular-nums">
                {seo.bestUploadTime.recommendedWindow}
              </p>
              <p className="mt-2 text-xs text-slate-500">বিকল্প সময়</p>
              <p className="font-medium text-slate-700 tabular-nums">
                {seo.bestUploadTime.backupWindow}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Thumbnail Generator */}
      {thumbnail && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                থাম্বনেইল ডিজাইন (1280×720 HD)
              </h3>
              <p className="text-xs text-slate-500">
                লেখা, আইকন বা রঙ পরিবর্তন করে সাথে সাথে PNG ডাউনলোড করুন
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadThumbnail}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              থাম্বনেইল ডাউনলোড (.png)
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
            <div className="lg:col-span-7 overflow-hidden rounded-lg border border-slate-200 bg-slate-950">
              <canvas
                ref={thumbCanvasRef}
                width={1280}
                height={720}
                className="h-auto w-full block"
              />
            </div>
            <div className="lg:col-span-5 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  উপরের ছোট লাইন
                </label>
                <input
                  type="text"
                  value={thumbnail.kicker}
                  onChange={(e) => onUpdateThumbnail({ kicker: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  বড় হেডলাইন
                </label>
                <input
                  type="text"
                  value={thumbnail.headline}
                  onChange={(e) => onUpdateThumbnail({ headline: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  সাব-লাইন
                </label>
                <input
                  type="text"
                  value={thumbnail.subline}
                  onChange={(e) => onUpdateThumbnail({ subline: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    আইকন মোটিফ
                  </label>
                  <select
                    value={thumbnail.motif}
                    onChange={(e) =>
                      onUpdateThumbnail({
                        motif: e.target.value as ThumbnailSpec['motif'],
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    {MOTIF_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    কালার থিম
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={thumbnail.bgPrimary}
                      onChange={(e) => onUpdateThumbnail({ bgPrimary: e.target.value })}
                      className="h-9 w-full cursor-pointer rounded border border-slate-300"
                    />
                    <input
                      type="color"
                      value={thumbnail.accentColor}
                      onChange={(e) => onUpdateThumbnail({ accentColor: e.target.value })}
                      className="h-9 w-full cursor-pointer rounded border border-slate-300"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SEO Fields */}
      {seo && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            {/* Title Choices */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900">
                  ভিডিওর টাইটেল নির্বাচন
                </h3>
                <button
                  type="button"
                  onClick={() => copyText('title', activeTitle)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                >
                  {copiedKey === 'title' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey === 'title' ? 'কপি হয়েছে' : 'টাইটেল কপি'}
                </button>
              </div>
              <div className="space-y-2">
                {seo.titles.map((t, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setChosenTitleIdx(idx)}
                    className={`w-full rounded-lg border px-4 py-3 text-left text-sm transition-colors cursor-pointer ${
                      chosenTitleIdx === idx
                        ? 'border-blue-600 bg-blue-50 font-medium text-slate-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="mr-2 font-mono text-xs text-slate-500 tabular-nums">
                      0{idx + 1}.
                    </span>
                    {t}
                    {idx === seo.recommendedTitleIndex && (
                      <span className="ml-2 text-xs font-medium text-blue-700">
                        · প্রস্তাবিত
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </section>

            {/* Description */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900">
                  পূর্ণ ডেসক্রিপশন ও চ্যাপ্টার
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      'desc',
                      `${seo.description}\n\n${seo.hashtags.join(' ')}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                >
                  {copiedKey === 'desc' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey === 'desc' ? 'কপি হয়েছে' : 'কপি করুন'}
                </button>
              </div>
              <pre className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 font-sans text-sm leading-relaxed text-slate-800">
                {seo.description}
                {'\n\n'}
                {seo.hashtags.join(' ')}
              </pre>
            </section>
          </div>

          <div className="lg:col-span-5 space-y-6">
            {/* Tags */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900">
                  ইউটিউব ট্যাগ ({seo.tags.length})
                </h3>
                <button
                  type="button"
                  onClick={() => copyText('tags', seo.tags.join(', '))}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                >
                  {copiedKey === 'tags' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey === 'tags' ? 'কপি হয়েছে' : 'সব ট্যাগ কপি'}
                </button>
              </div>
              <p className="text-sm leading-relaxed text-slate-700">
                {seo.tags.join(', ')}
              </p>
              <div className="border-t border-slate-200 pt-3">
                <p className="text-xs font-medium text-slate-500">ক্যাটাগরি</p>
                <p className="mt-0.5 text-sm font-medium text-slate-900">
                  {seo.category}
                </p>
              </div>
            </section>

            {/* Pinned Comment */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900">
                  পিন করা কমেন্ট
                </h3>
                <button
                  type="button"
                  onClick={() => copyText('comment', seo.pinnedComment)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                >
                  {copiedKey === 'comment' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey === 'comment' ? 'কপি হয়েছে' : 'কপি'}
                </button>
              </div>
              <p className="text-sm leading-relaxed text-slate-700">
                {seo.pinnedComment}
              </p>
            </section>

            {/* First Hour Checklist */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-base font-semibold text-slate-900">
                আপলোডের প্রথম ১ ঘণ্টার চেকলিস্ট
              </h3>
              <ul className="space-y-2 text-sm text-slate-700">
                {seo.firstHourChecklist.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="font-mono text-xs text-slate-400 mt-0.5 tabular-nums">
                      0{idx + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
