import { useCallback, useEffect, useState } from 'react';
import {
  Film,
  FolderOpen,
  Layers,
  Menu,
  Plus,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { AgentTeamView } from './components/AgentTeamView';
import { AnimatorView } from './components/AnimatorView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProductionStudioView } from './components/ProductionStudioView';
import { ProjectsHistoryView } from './components/ProjectsHistoryView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { UploadPackageView } from './components/UploadPackageView';
import {
  runIdeasScript,
  runOrchestrate,
  runQaReview,
  runSceneVisuals,
  runSeoPack,
  runVoiceover,
} from './lib/api';
import {
  DEFAULT_AGENTS,
  DEFAULT_ROLE_MAP,
  TASK_DEFINITIONS,
  type AgentId,
  type AgentProfile,
  type AnimationScene,
  type NavSection,
  type StepStatus,
  type TaskId,
  type ThumbnailSpec,
  type VideoProject,
} from './types';

const STORAGE_KEY_PROJECTS = 'studiosync_projects_v1';
const STORAGE_KEY_AGENTS = 'studiosync_agents_v1';

const INITIAL_STATUS: Record<TaskId, StepStatus> = {
  orchestrate: 'idle',
  ideas_script: 'idle',
  visuals: 'idle',
  animation: 'idle',
  voice_srt: 'idle',
  seo: 'idle',
  qa: 'idle',
};

function createEmptyProject(roleMap?: Record<TaskId, AgentId>): VideoProject {
  const now = new Date().toISOString();
  return {
    id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: now,
    updatedAt: now,
    topic: '',
    language: 'bn-BD',
    durationTargetSec: 45,
    styleNote: '',
    voice: 'Kore',
    roleMap: { ...(roleMap || DEFAULT_ROLE_MAP) },
  };
}

function loadSavedAgents(): AgentProfile[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AGENTS);
    if (!raw) return DEFAULT_AGENTS;
    const parsed = JSON.parse(raw) as AgentProfile[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_AGENTS;
    return DEFAULT_AGENTS.map((def) => {
      const saved = parsed.find((p) => p.id === def.id);
      return saved ? { ...def, customInstruction: saved.customInstruction } : def;
    });
  } catch {
    return DEFAULT_AGENTS;
  }
}

function loadSavedProjects(): VideoProject[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PROJECTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as VideoProject[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function deriveStatuses(project: VideoProject): Record<TaskId, StepStatus> {
  return {
    orchestrate: project.orchestration ? 'done' : 'idle',
    ideas_script: project.ideasScript?.scenes?.length ? 'done' : 'idle',
    visuals: project.visuals ? 'done' : 'idle',
    animation: project.ideasScript?.scenes?.length ? 'done' : 'idle',
    voice_srt: project.voiceover?.audioBase64 ? 'done' : 'idle',
    seo: project.seo ? 'done' : 'idle',
    qa: project.qa ? 'done' : 'idle',
  };
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof Layers }> = [
  { id: 'studio', label: 'প্রোডাকশন স্টুডিও', icon: Layers },
  { id: 'animator', label: '২ডি অ্যানিমেশন', icon: Film },
  { id: 'upload', label: 'আপলোড প্যাকেজ', icon: Upload },
  { id: 'team', label: 'এজেন্ট টিম', icon: Users },
  { id: 'projects', label: 'প্রজেক্টসমূহ', icon: FolderOpen },
];

export default function App() {
  const [agents, setAgents] = useState<AgentProfile[]>(loadSavedAgents);
  const [projects, setProjects] = useState<VideoProject[]>(() => {
    const saved = loadSavedProjects();
    return saved.length > 0 ? saved : [createEmptyProject()];
  });
  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    const saved = loadSavedProjects();
    return saved.length > 0 ? saved[0].id : '';
  });
  const [activeNav, setActiveNav] = useState<NavSection>('studio');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [stepStatuses, setStepStatuses] = useState<Record<TaskId, StepStatus>>(INITIAL_STATUS);
  const [stepErrors, setStepErrors] = useState<Partial<Record<TaskId, string>>>({});
  const [isRunningAll, setIsRunningAll] = useState(false);

  const activeProject =
    projects.find((p) => p.id === activeProjectId) || projects[0];

  // Keep activeProjectId synced
  useEffect(() => {
    if (!activeProjectId && projects[0]) {
      setActiveProjectId(projects[0].id);
      setStepStatuses(deriveStatuses(projects[0]));
    }
  }, [activeProjectId, projects]);

  // Persist agents safely
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_AGENTS, JSON.stringify(agents));
    } catch {
      // Storage quota ignored gracefully
    }
  }, [agents]);

  // Persist projects safely (strip large WAV base64 if quota hits)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(projects));
    } catch {
      try {
        const compact = projects.map((p) =>
          p.voiceover
            ? { ...p, voiceover: { ...p.voiceover, audioBase64: '' } }
            : p
        );
        localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(compact));
      } catch {
        // Ignore if storage disabled
      }
    }
  }, [projects]);

  const patchProject = useCallback(
    (projectId: string, updater: (prev: VideoProject) => VideoProject) => {
      setProjects((prevList) =>
        prevList.map((item) =>
          item.id === projectId
            ? { ...updater(item), updatedAt: new Date().toISOString() }
            : item
        )
      );
    },
    []
  );

  const getAgentProfile = useCallback(
    (id: AgentId) => agents.find((a) => a.id === id) || agents[0],
    [agents]
  );

  const setStatus = (taskId: TaskId, status: StepStatus, err?: string) => {
    setStepStatuses((prev) => ({ ...prev, [taskId]: status }));
    setStepErrors((prev) => {
      const next = { ...prev };
      if (err) next[taskId] = err;
      else delete next[taskId];
      return next;
    });
  };

  const executeStep = async (
    taskId: TaskId,
    snapshot: VideoProject
  ): Promise<VideoProject> => {
    const agent = getAgentProfile(snapshot.roleMap[taskId]);
    const directive =
      snapshot.orchestration?.taskDirectives.find((d) => d.taskId === taskId)
        ?.directive || '';

    setStatus(taskId, 'running');
    try {
      if (taskId === 'orchestrate') {
        const roleAssignments = TASK_DEFINITIONS.map((t) => ({
          taskId: t.id,
          taskLabel: t.label,
          agentId: snapshot.roleMap[t.id],
          agentName: getAgentProfile(snapshot.roleMap[t.id]).name,
        }));
        const orchestration = await runOrchestrate({
          topic: snapshot.topic,
          language: snapshot.language,
          durationTargetSec: snapshot.durationTargetSec,
          styleNote: snapshot.styleNote,
          roleAssignments,
          agentName: agent.name,
          customInstruction: agent.customInstruction,
        });
        const updated = { ...snapshot, orchestration };
        patchProject(snapshot.id, (p) => ({ ...p, orchestration }));
        setStatus('orchestrate', 'done');
        return updated;
      }

      if (taskId === 'ideas_script') {
        const ideasScript = await runIdeasScript({
          topic: snapshot.topic,
          language: snapshot.language,
          durationTargetSec: snapshot.durationTargetSec,
          styleNote: snapshot.styleNote,
          directive,
          agentName: agent.name,
          customInstruction: agent.customInstruction,
        });
        const updated = { ...snapshot, ideasScript };
        patchProject(snapshot.id, (p) => ({ ...p, ideasScript }));
        setStatus('ideas_script', 'done');
        setStatus('animation', 'done');
        return updated;
      }

      if (taskId === 'visuals') {
        const scenes = snapshot.ideasScript?.scenes || [];
        const visuals = await runSceneVisuals({
          topic: snapshot.topic,
          scriptTitle: snapshot.ideasScript?.scriptTitle || snapshot.topic,
          scenes,
          language: snapshot.language,
          directive,
          agentName: agent.name,
          customInstruction: agent.customInstruction,
        });

        // Merge refined palettes onto scenes so Claude's 2D renderer uses Flow AI's art direction!
        let nextIdeasScript = snapshot.ideasScript;
        if (nextIdeasScript && visuals.sceneEnhancements?.length) {
          nextIdeasScript = {
            ...nextIdeasScript,
            scenes: nextIdeasScript.scenes.map((scene) => {
              const enh = visuals.sceneEnhancements.find(
                (e) => e.sceneNumber === scene.sceneNumber
              );
              return enh
                ? {
                    ...scene,
                    bgPrimary: enh.bgPrimary || scene.bgPrimary,
                    bgSecondary: enh.bgSecondary || scene.bgSecondary,
                    accentColor: enh.accentColor || scene.accentColor,
                  }
                : scene;
            }),
          };
        }

        const updated = { ...snapshot, visuals, ideasScript: nextIdeasScript };
        patchProject(snapshot.id, (p) => ({
          ...p,
          visuals,
          ideasScript: nextIdeasScript || p.ideasScript,
        }));
        setStatus('visuals', 'done');
        return updated;
      }

      if (taskId === 'seo') {
        const seo = await runSeoPack({
          topic: snapshot.topic,
          scriptTitle: snapshot.ideasScript?.scriptTitle || snapshot.topic,
          scenes: snapshot.ideasScript?.scenes || [],
          language: snapshot.language,
          directive,
          agentName: agent.name,
          customInstruction: agent.customInstruction,
          userLocalDate: new Date().toISOString(),
        });
        const updated = { ...snapshot, seo };
        patchProject(snapshot.id, (p) => ({ ...p, seo }));
        setStatus('seo', 'done');
        return updated;
      }

      if (taskId === 'qa') {
        const qa = await runQaReview({
          topic: snapshot.topic,
          ideasScript: snapshot.ideasScript,
          seo: snapshot.seo,
          visuals: snapshot.visuals,
          language: snapshot.language,
          directive,
          agentName: agent.name,
          customInstruction: agent.customInstruction,
        });
        const updated = { ...snapshot, qa };
        patchProject(snapshot.id, (p) => ({ ...p, qa }));
        setStatus('qa', 'done');
        return updated;
      }

      if (taskId === 'voice_srt') {
        const scenes = snapshot.ideasScript?.scenes || [];
        const fullNarration =
          snapshot.ideasScript?.fullNarration ||
          scenes.map((s) => s.narration).join(' ');
        const voiceover = await runVoiceover({
          scenes,
          fullNarration,
          voice: snapshot.voice,
          language: snapshot.language,
        });
        const updated = { ...snapshot, voiceover };
        patchProject(snapshot.id, (p) => ({ ...p, voiceover }));
        setStatus('voice_srt', 'done');
        return updated;
      }

      return snapshot;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'অজানা ত্রুটি ঘটেছে।';
      setStatus(taskId, 'error', msg);
      throw err;
    }
  };

  const handleRunAll = async () => {
    if (!activeProject.topic.trim() || isRunningAll) return;
    setIsRunningAll(true);
    let current: VideoProject = { ...activeProject };
    try {
      current = await executeStep('orchestrate', current);
      current = await executeStep('ideas_script', current);
      // Run visuals, SEO, and voiceover in parallel for speed!
      const [visRes, seoRes, voiceRes] = await Promise.allSettled([
        executeStep('visuals', current),
        executeStep('seo', current),
        executeStep('voice_srt', current),
      ]);
      if (visRes.status === 'fulfilled') {
        current = {
          ...current,
          visuals: visRes.value.visuals,
          ideasScript: visRes.value.ideasScript,
        };
      }
      if (seoRes.status === 'fulfilled') {
        current = { ...current, seo: seoRes.value.seo };
      }
      if (voiceRes.status === 'fulfilled') {
        current = { ...current, voiceover: voiceRes.value.voiceover };
      }
      // Run DeepSeek QA review over the assembled package
      await executeStep('qa', current).catch(() => {});
    } catch {
      // Errors already recorded per-step cleanly in UI
    } finally {
      setIsRunningAll(false);
    }
  };

  const handleRunSingleStep = async (taskId: TaskId) => {
    if (!activeProject.topic.trim()) return;
    try {
      await executeStep(taskId, activeProject);
    } catch {
      // Error surfaced on row
    }
  };

  const handleCreateNewProject = () => {
    const fresh = createEmptyProject(activeProject?.roleMap);
    setProjects((prev) => [fresh, ...prev]);
    setActiveProjectId(fresh.id);
    setStepStatuses(INITIAL_STATUS);
    setStepErrors({});
    setActiveNav('studio');
    setMobileMenuOpen(false);
  };

  const handleSelectProject = (id: string) => {
    const target = projects.find((p) => p.id === id);
    if (!target) return;
    setActiveProjectId(target.id);
    setStepStatuses(deriveStatuses(target));
    setStepErrors({});
    setActiveNav('studio');
  };

  const handleDeleteProject = (id: string) => {
    setProjects((prev) => {
      const remaining = prev.filter((p) => p.id !== id);
      if (remaining.length === 0) {
        const fresh = createEmptyProject();
        setActiveProjectId(fresh.id);
        setStepStatuses(INITIAL_STATUS);
        return [fresh];
      }
      if (activeProjectId === id) {
        setActiveProjectId(remaining[0].id);
        setStepStatuses(deriveStatuses(remaining[0]));
      }
      return remaining;
    });
  };

  const handleUpdateScene = (sceneNumber: number, patch: Partial<AnimationScene>) => {
    patchProject(activeProject.id, (prev) => {
      if (!prev.ideasScript) return prev;
      const scenes = prev.ideasScript.scenes.map((s) =>
        s.sceneNumber === sceneNumber ? { ...s, ...patch } : s
      );
      return {
        ...prev,
        ideasScript: {
          ...prev.ideasScript,
          scenes,
          fullNarration: scenes.map((s) => s.narration).join(' '),
        },
      };
    });
  };

  const handleUpdateThumbnail = (patch: Partial<ThumbnailSpec>) => {
    patchProject(activeProject.id, (prev) => {
      if (!prev.visuals) return prev;
      return {
        ...prev,
        visuals: {
          ...prev.visuals,
          thumbnail: { ...prev.visuals.thumbnail, ...patch },
        },
      };
    });
  };

  const activeNavLabel =
    NAV_ITEMS.find((n) => n.id === activeNav)?.label || 'প্রোডাকশন স্টুডিও';

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        <div className="flex h-16 items-center px-6 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveNav('studio')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            StudioSync
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveNav(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3">
          <PWAInstallButton />
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-500">সক্রিয় এজেন্ট ({agents.length})</p>
            <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs text-slate-600">
              {agents.map((a, idx) => (
                <span key={a.id}>
                  {a.name}
                  {idx < agents.length - 1 ? ' ·' : ''}
                </span>
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200">
              <span className="font-display text-lg font-bold text-slate-900">
                StudioSync
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="মেনু বন্ধ করুন"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-4">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-200 p-4">
              <PWAInstallButton />
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar (strictly clean single row) */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 backdrop-blur px-4 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
              aria-label="মেনু খুলুন"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-500 whitespace-nowrap">
                স্টুডিও
              </span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-semibold text-slate-900 truncate whitespace-nowrap">
                {activeNavLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCreateNewProject}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            নতুন প্রজেক্ট
          </button>
        </header>

        <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {activeNav === 'studio' && activeProject && (
            <ProductionStudioView
              project={activeProject}
              agents={agents}
              stepStatuses={stepStatuses}
              stepErrors={stepErrors}
              isRunningAll={isRunningAll}
              onUpdateProjectMeta={(patch) =>
                patchProject(activeProject.id, (p) => ({ ...p, ...patch }))
              }
              onRunAll={handleRunAll}
              onRunStep={handleRunSingleStep}
              onOpenAnimator={() => setActiveNav('animator')}
              onOpenUploadPack={() => setActiveNav('upload')}
            />
          )}

          {activeNav === 'team' && activeProject && (
            <AgentTeamView
              agents={agents}
              roleMap={activeProject.roleMap}
              onChangeRole={(taskId, agentId) =>
                patchProject(activeProject.id, (p) => ({
                  ...p,
                  roleMap: { ...p.roleMap, [taskId]: agentId },
                }))
              }
              onUpdateAgentInstruction={(agentId, customInstruction) =>
                setAgents((prev) =>
                  prev.map((a) =>
                    a.id === agentId ? { ...a, customInstruction } : a
                  )
                )
              }
              onResetDefaults={() => {
                setAgents(DEFAULT_AGENTS);
                patchProject(activeProject.id, (p) => ({
                  ...p,
                  roleMap: { ...DEFAULT_ROLE_MAP },
                }));
              }}
            />
          )}

          {activeNav === 'animator' && activeProject && (
            <AnimatorView
              project={activeProject}
              isGeneratingVoice={stepStatuses.voice_srt === 'running'}
              onUpdateScene={handleUpdateScene}
              onRegenerateVoice={() => handleRunSingleStep('voice_srt')}
              onGoToStudio={() => setActiveNav('studio')}
            />
          )}

          {activeNav === 'upload' && activeProject && (
            <UploadPackageView
              project={activeProject}
              onUpdateThumbnail={handleUpdateThumbnail}
              onGoToStudio={() => setActiveNav('studio')}
            />
          )}

          {activeNav === 'projects' && (
            <ProjectsHistoryView
              projects={projects}
              activeProjectId={activeProject.id}
              onSelectProject={handleSelectProject}
              onDeleteProject={handleDeleteProject}
              onCreateNew={handleCreateNewProject}
            />
          )}
        </main>
      </div>
      <OfflineIndicator />
    </div>
  );
}
