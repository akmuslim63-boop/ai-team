import { RotateCcw } from 'lucide-react';
import {
  TASK_DEFINITIONS,
  type AgentId,
  type AgentProfile,
  type TaskId,
} from '../types';

interface AgentTeamViewProps {
  agents: AgentProfile[];
  roleMap: Record<TaskId, AgentId>;
  onChangeRole: (taskId: TaskId, agentId: AgentId) => void;
  onUpdateAgentInstruction: (agentId: AgentId, customInstruction: string) => void;
  onResetDefaults: () => void;
}

export function AgentTeamView({
  agents,
  roleMap,
  onChangeRole,
  onUpdateAgentInstruction,
  onResetDefaults,
}: AgentTeamViewProps) {
  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-5">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            এআই এজেন্ট টিম ও কাজের বণ্টন
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            প্রতিটি কাজ কোন এজেন্ট করবে তা নিচের তালিকা থেকে বদলে নিতে পারবেন। সবগুলো এজেন্ট
            এই স্টুডিওর বিল্ট-ইন সার্ভার এআই ইঞ্জিনে সরাসরি কাজ করে—তাই আলাদা কোনো পাসওয়ার্ড
            বা অ্যাকাউন্ট সেট করতে হবে না।
          </p>
        </div>
        <button
          type="button"
          onClick={onResetDefaults}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
          ডিফল্ট সেটআপ
        </button>
      </div>

      {/* Role Assignment Matrix */}
      <section className="space-y-3">
        <h3 className="text-base font-semibold text-slate-900">
          ০১. কোন কাজ কে করবে
        </h3>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3">কাজের ধাপ</th>
                  <th className="px-5 py-3">কী তৈরি হবে</th>
                  <th className="px-5 py-3 w-56">দায়িত্বপ্রাপ্ত এজেন্ট</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {TASK_DEFINITIONS.map((task) => {
                  const selectedId = roleMap[task.id];
                  const selectedAgent = agents.find((a) => a.id === selectedId);
                  return (
                    <tr key={task.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5 font-medium text-slate-900 whitespace-nowrap">
                        {task.label}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 min-w-[260px]">
                        {task.description}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: selectedAgent?.accentHex || '#2563EB' }}
                            aria-hidden="true"
                          />
                          <select
                            aria-label={`${task.label} এজেন্ট`}
                            value={selectedId}
                            onChange={(e) => onChangeRole(task.id, e.target.value as AgentId)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                          >
                            {agents.map((agent) => (
                              <option key={agent.id} value={agent.id}>
                                {agent.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Agent Instruction Profiles */}
      <section className="space-y-3">
        <h3 className="text-base font-semibold text-slate-900">
          ০২. প্রতিটি এজেন্টের নিজস্ব নির্দেশনা
        </h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {agents.map((agent) => {
            const assignedTasks = TASK_DEFINITIONS.filter(
              (t) => roleMap[t.id] === agent.id
            );
            return (
              <div
                key={agent.id}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: agent.accentHex }}
                        aria-hidden="true"
                      />
                      <h4 className="text-base font-semibold text-slate-900">
                        {agent.name}
                      </h4>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {agent.vendor}
                      {assignedTasks.length > 0 && (
                        <>
                          {' '}
                          · {assignedTasks.map((t) => t.shortLabel).join(', ')}
                        </>
                      )}
                    </p>
                  </div>
                </div>
                <p className="text-sm text-slate-600">{agent.roleSummary}</p>
                <div className="mt-auto pt-1">
                  <label
                    htmlFor={`instr-${agent.id}`}
                    className="block text-xs font-medium text-slate-500 mb-1"
                  >
                    বিশেষ নির্দেশনা (ঐচ্ছিক)
                  </label>
                  <textarea
                    id={`instr-${agent.id}`}
                    rows={2}
                    value={agent.customInstruction}
                    onChange={(e) => onUpdateAgentInstruction(agent.id, e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-none"
                    placeholder="এই এজেন্ট কীভাবে কাজ করবে তা লিখুন..."
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
