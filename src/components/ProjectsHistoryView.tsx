import { FolderOpen, Plus, Trash2 } from 'lucide-react';
import type { VideoProject } from '../types';

interface ProjectsHistoryViewProps {
  projects: VideoProject[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onCreateNew: () => void;
}

function formatDateBn(iso: string): string {
  try {
    return new Intl.DateTimeFormat('bn-BD', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function ProjectsHistoryView({
  projects,
  activeProjectId,
  onSelectProject,
  onDeleteProject,
  onCreateNew,
}: ProjectsHistoryViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            সংরক্ষিত প্রজেক্টসমূহ
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            আগে তৈরি করা ভিডিওর স্ক্রিপ্ট, থাম্বনেইল এবং SEO প্যাকেজ এই ব্রাউজারে সেভ থাকে।
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          নতুন প্রজেক্ট
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <FolderOpen className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-3 text-sm text-slate-600">কোনো সংরক্ষিত প্রজেক্ট নেই।</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3">প্রজেক্টের বিষয়</th>
                  <th className="px-5 py-3 whitespace-nowrap">সিন</th>
                  <th className="px-5 py-3 whitespace-nowrap">আপলোড সময়</th>
                  <th className="px-5 py-3 whitespace-nowrap">আপডেট</th>
                  <th className="px-5 py-3 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {projects.map((p) => {
                  const isActive = p.id === activeProjectId;
                  return (
                    <tr
                      key={p.id}
                      className={isActive ? 'bg-blue-50/50' : 'hover:bg-slate-50/70'}
                    >
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => onSelectProject(p.id)}
                          className="text-left font-medium text-slate-900 hover:text-blue-700 cursor-pointer"
                        >
                          {p.topic || 'শিরোনামহীন প্রজেক্ট'}
                        </button>
                        {p.ideasScript?.scriptTitle && (
                          <p className="text-xs text-slate-500 mt-0.5">
                            {p.ideasScript.scriptTitle}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {p.ideasScript?.scenes?.length ?? 0}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        {p.seo?.bestUploadTime?.exactHourLabel || '—'}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateBn(p.updatedAt)}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectProject(p.id)}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            খুলুন
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProject(p.id)}
                            aria-label="মুছে ফেলুন"
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
