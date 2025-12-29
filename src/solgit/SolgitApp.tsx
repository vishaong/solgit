import React, { useMemo, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../components/ui/tabs";
import { Badge } from "../components/ui/badge";
import {
  WorldState, FileName, Commit, RepoState, PullStrategy, ActionKey, HistoryViewMode, EducationalPreset, initialFiles
} from "./types";
import {
  createInitialWorld, cmdModifyFile, cmdAdd, cmdCommit, cmdPush, cmdFetch, cmdPull, cmdSimulateRemoteCommit, ancestorSet, findCommit
} from "./engine";

// ------------------- UI Helpers -------------------

const SectionTitle: React.FC<{ label: string; subtitle?: string }> = ({ label, subtitle }) => (
  <div className="flex flex-col gap-1 mb-2">
    <div className="flex items-center gap-2">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{label}</h2>
    </div>
    {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
  </div>
);

const FilePill: React.FC<{ file: { name: string; status: "clean" | "modified" | "staged" } }> = ({ file }) => {
  const colorMap = {
    clean: "border-muted text-muted-foreground",
    modified: "border-amber-500 text-amber-600",
    staged: "border-emerald-500 text-emerald-600",
  };
  return (
    <div className={`flex items-center justify-between rounded-full border px-3 py-1 text-xs ${colorMap[file.status]}`}>
      <span className="font-medium">{file.name}</span>
      <span className="ml-2 text-[10px] uppercase tracking-wide opacity-70">{file.status}</span>
    </div>
  );
};

const CommitNode: React.FC<{ commit: Commit; isHead?: boolean; isDangling?: boolean }> = ({
  commit,
  isHead,
  isDangling,
}) => (
  <div className={`flex items-center gap-2 text-xs ${isDangling ? "opacity-60" : ""}`}>
    <div
      className={`h-5 w-5 rounded-full border flex items-center justify-center text-[10px] font-semibold transition-all ${isHead
        ? "bg-sky-500 text-white border-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.6)]"
        : isDangling
          ? "bg-background border-dashed border-slate-600"
          : "bg-slate-800 border-slate-600"
        }`}
    >
      {commit.id}
    </div>
    <div className="flex flex-col">
      <span className={`font-medium ${isDangling ? "text-muted-foreground italic" : ""}`}>{commit.message}</span>
      <span className="text-[10px] text-muted-foreground">
        parents: {commit.from.length ? commit.from.join(", ") : "(root)"}
      </span>
    </div>
    {isDangling && (
      <Badge variant="outline" className="text-[10px] ml-auto border-dashed border-amber-500/50 text-amber-500/70">
        dangling
      </Badge>
    )}
  </div>
);

const RepoView: React.FC<{ repo: RepoState; viewMode?: HistoryViewMode }> = ({ repo, viewMode = "simple" }) => {
  const reachable = useMemo(() => ancestorSet(repo, repo.head), [repo]);
  const inReach = repo.commits.filter((c) => reachable.has(c.id));
  const dangling = repo.commits.filter((c) => !reachable.has(c.id));
  const showDangling = viewMode === "show-dangling" && dangling.length > 0;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <span className="text-xs font-mono rounded-full border px-2 py-0.5 border-slate-700 bg-slate-900">{repo.name}</span>
        <Badge variant="outline" className="text-[10px] border-sky-500/30 text-sky-400">
          HEAD: {repo.head}
        </Badge>
        {dangling.length > 0 && (
          <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-400 border-dashed">
            old: {dangling.length}
          </Badge>
        )}
      </div>

      <div className="flex flex-col gap-1 border-l border-slate-800 pl-3">
        {inReach.slice().reverse().map((c) => (
          <CommitNode key={`${repo.name}-${c.id}`} commit={c} isHead={c.id === repo.head} />
        ))}

        {showDangling && (
          <div className="mt-2 pt-2 border-t border-dashed border-slate-700/70">
            <div className="text-[10px] text-amber-500/70 mb-2">Rebase 전 히스토리 (끊어진 커밋)</div>
            <div className="flex flex-col gap-1">
              {dangling.map((c) => (
                <CommitNode
                  key={`${repo.name}-${c.id}-dangling`}
                  commit={c}
                  isHead={false}
                  isDangling
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const LogView: React.FC<{ lines: string[] }> = ({ lines }) => (
  <div className="font-mono text-xs space-y-1 max-h-56 overflow-auto scrollbar-hide">
    {lines.map((line, i) => (
      <div key={i} className={`flex gap-2 ${i === 0 ? "text-sky-400 font-bold" : "text-slate-300 opacity-80"}`}>
        <span className="text-slate-500">$</span>
        <span>{line}</span>
      </div>
    ))}
  </div>
);

const CommandButton: React.FC<React.ComponentProps<typeof Button>> = (props) => (
  <Button size="sm" variant="outline" className="text-xs h-8 px-3 rounded-full transition-all hover:scale-105 active:scale-95" {...props} />
);

const FlowDiagram: React.FC<{ lastAction: ActionKey | null; label: string }> = ({ lastAction, label }) => {
  const isRebase = label.includes("rebase");

  const arrowClass = (key: ActionKey) => {
    let base = `h-px w-10 border-t border-dashed border-slate-700 transition-all duration-500 `;
    if (lastAction === key) {
      if (isRebase && key === "pull") return base + "border-amber-400 animate-pulse border-solid border-2";
      return base + "border-sky-400 animate-pulse border-solid border-2";
    }
    return base;
  };

  const nodeClass = (key: string) => {
    let base = `flex flex-col items-center justify-center rounded-xl border px-3 py-2 min-w-[80px] bg-slate-900/80 text-[11px] transition-all duration-500 `;
    if (lastAction === (key as ActionKey)) {
      return base + "border-sky-400 shadow-[0_0_15px_rgba(56,189,248,0.4)] scale-110 z-10 bg-slate-800";
    }
    return base + "border-slate-800";
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 overflow-x-auto pb-2 scrollbar-hide px-2">
        <div className={nodeClass("modify")}>
          <span className="font-semibold">Working</span>
          <span className="text-[10px] text-muted-foreground">edit</span>
        </div>
        <div className={arrowClass("add")} />
        <div className={nodeClass("add")}>
          <span className="font-semibold">Staging</span>
          <span className="text-[10px] text-muted-foreground">add</span>
        </div>
        <div className={arrowClass("commit")} />
        <div className={nodeClass("commit")}>
          <span className="font-semibold">Local</span>
          <span className="text-[10px] text-muted-foreground">commit</span>
        </div>
        <div className={arrowClass("push")} />
        <div className={nodeClass("push")}>
          <span className="font-semibold">Remote</span>
          <span className="text-[10px] text-muted-foreground">push</span>
        </div>
        <div className={arrowClass("simulateRemote")} />
        <div className={nodeClass("simulateRemote")}>
          <span className="font-semibold">Remote</span>
          <span className="text-[10px] text-muted-foreground">(sim)</span>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground bg-slate-900/50 p-2 rounded-lg border border-slate-800">
        <div className="flex items-center gap-2">
          <div className={`h-2 w-2 rounded-full ${isRebase ? "bg-amber-400" : "bg-sky-400"} animate-pulse`} />
          <span className={isRebase ? "text-amber-400 font-medium" : "text-sky-400 font-medium"}>
            {isRebase ? "Rebase: 히스토리 재배치 진행 중..." : "명령 흐름 시각화"}
          </span>
        </div>
        <span className="truncate max-w-[65%] text-right italic">{label}</span>
      </div>
    </div>
  );
};

const SolgitApp: React.FC = () => {
  const [world, setWorld] = useState<WorldState>(() => createInitialWorld());
  const [selectedFile, setSelectedFile] = useState<FileName>("main.js");
  const [commitMessage, setCommitMessage] = useState("feat: update main.js");

  const [lastAction, setLastAction] = useState<ActionKey | null>(null);
  const [actionLabel, setActionLabel] = useState<string>("준비 완료: 명령을 실행해 보세요");

  const [pullStrategy, setPullStrategy] = useState<PullStrategy>("rebase");
  const [historyViewMode, setHistoryViewMode] = useState<HistoryViewMode>("simple");
  const [preset, setPreset] = useState<EducationalPreset>("collaborative");

  const run = (fn: (s: WorldState) => WorldState) => setWorld((prev) => fn(prev));

  const resetAll = () => {
    setWorld(createInitialWorld());
    setCommitMessage("feat: update main.js");
    setSelectedFile("main.js");
    setLastAction(null);
    setActionLabel("준비 완료: 명령을 실행해 보세요");
    setPullStrategy("rebase");
    setHistoryViewMode("simple");
  };

  // --- Scenarios ---
  const triggerForcePushScenario = () => {
    // 1. Local and Remote start at C0
    // 2. Someone else pushes C1 to remote
    // 3. User commits C2 locally
    // 4. User rebases local C2 onto remote C1 -> Local gets C2' (new ID)
    // 5. User tries to push C2' -> Rejected (non-ff) -> Needs --force
    let s = createInitialWorld();
    s = cmdSimulateRemoteCommit(s, "Teammate: Work A"); // Remote C1
    s = cmdModifyFile(s, "main.js");
    s = cmdAdd(s);
    s = cmdCommit(s, "My Work: B"); // Local C2
    s = cmdFetch(s);
    s = cmdPull(s, "rebase"); // Local becomes C2' on top of C1
    setWorld(s);
    setLastAction("pull");
    setActionLabel("시나리오 로드: Rebase 후 Push가 거절되는 상황 (Force Push 필요)");
    setHistoryViewMode("show-dangling");
  };

  const applyPreset = (p: EducationalPreset) => {
    setPreset(p);
    resetAll();
    if (p === "beginner") {
      setPullStrategy("merge");
      setActionLabel("병아리 모드: 가장 안전한 Merge 기반 워크플로우");
    } else if (p === "collaborative") {
      setPullStrategy("rebase");
      setActionLabel("협업 모드: Rebase를 이용한 깔끔한 히스토리 관리");
    } else {
      setPullStrategy("rebase");
      setActionLabel("사고 방지 모드: Force Push의 위험성을 배웁니다");
      triggerForcePushScenario();
    }
  };

  const dirtyCount = useMemo(() => world.workingDir.filter((f) => f.status !== "clean").length, [world.workingDir]);
  const stagedCount = useMemo(() => world.staging.length, [world.staging]);

  return (
    <div className="w-full h-full bg-slate-950 text-slate-50 p-4 md:p-6 overflow-auto">
      <div className="max-w-6xl mx-auto flex flex-col gap-6">
        {/* Header & Presets */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2 text-transparent bg-clip-text bg-gradient-to-r from-sky-400 to-indigo-400">
              Solgit
              {/* <span className="text-[10px] px-2 py-0.5 rounded-full border border-sky-500/30 bg-sky-500/10 text-sky-400 uppercase tracking-widest font-mono"> Git/Github Simulator</span> */}
            </h1>
            <p className="mt-1 text-sm text-slate-400 max-w-xl">
              Git의 내부 원리를 시각적으로 학습하는 인터랙티브 시뮬레이터입니다.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 bg-slate-900/50 p-1 rounded-xl border border-slate-800">
            {(["beginner", "collaborative", "prevent-accident"] as EducationalPreset[]).map((p) => (
              <button
                key={p}
                onClick={() => applyPreset(p)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${preset === p ? "bg-sky-500 text-white shadow-lg shadow-sky-500/20" : "text-slate-400 hover:text-slate-200"
                  }`}
              >
                {p === "beginner" ? "🐥 병아리" : p === "collaborative" ? "🤝 협업" : "⚠️ 사고방지"}
              </button>
            ))}
            <div className="w-px h-6 bg-slate-800 mx-1 self-center" />
            <Button size="sm" variant="ghost" className="h-8 text-xs text-slate-400 hover:text-rose-400" onClick={resetAll}>
              초기화
            </Button>
          </div>
        </div>

        {/* Top Section: Control & Flow */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <Card className="lg:col-span-3 bg-slate-900/40 border-slate-800 backdrop-blur-sm shadow-xl">
            <CardHeader className="pb-2 border-b border-slate-800/50 mb-4">
              <CardTitle className="text-xs font-mono text-slate-400 flex items-center justify-between">
                <span>COMMAND CENTER</span>
                <Badge variant="outline" className="text-[10px] border-amber-500/20 text-amber-500 bg-amber-500/5">
                  Mode: {preset.toUpperCase()}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                {/* Workflow Row */}
                <div className="flex flex-wrap gap-2 items-center bg-slate-800/30 p-3 rounded-xl border border-slate-800/50">
                  <select
                    className="text-xs rounded-lg bg-slate-900 border border-slate-700 px-2 py-1.5 focus:ring-1 focus:ring-sky-500 outline-none"
                    value={selectedFile}
                    onChange={(e) => setSelectedFile(e.target.value as FileName)}
                  >
                    {initialFiles.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>

                  <CommandButton onClick={() => { setLastAction("modify"); setActionLabel(`✏️ ${selectedFile} 수정`); run((s) => cmdModifyFile(s, selectedFile)); }}>
                    수정
                  </CommandButton>
                  <CommandButton onClick={() => { setLastAction("add"); setActionLabel("git add ."); run(cmdAdd); }}>
                    git add
                  </CommandButton>
                  <div className="flex-1 min-w-[150px] flex items-center gap-2">
                    <input
                      className="flex-1 rounded-lg bg-slate-900 border border-slate-700 px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-sky-500"
                      value={commitMessage}
                      onChange={(e) => setCommitMessage(e.target.value)}
                      placeholder="커밋 메시지"
                    />
                    <CommandButton onClick={() => { setLastAction("commit"); setActionLabel("git commit"); run((s) => cmdCommit(s, commitMessage)); }}>
                      commit
                    </CommandButton>
                  </div>
                </div>

                {/* Sync Row */}
                <div className="flex flex-wrap gap-2 items-center bg-slate-800/30 p-3 rounded-xl border border-slate-800/50">
                  <div className="flex items-center gap-2 mr-2">
                    <span className="text-[10px] text-slate-500 font-mono">PULL:</span>
                    <select
                      className="text-xs rounded-lg bg-slate-900 border border-slate-700 px-2 py-1 focus:ring-1 focus:ring-sky-500 outline-none"
                      value={pullStrategy}
                      onChange={(e) => setPullStrategy(e.target.value as PullStrategy)}
                    >
                      <option value="merge">merge</option>
                      <option value="rebase">rebase</option>
                    </select>
                  </div>

                  <CommandButton onClick={() => { setLastAction("fetch"); setActionLabel("git fetch"); run(cmdFetch); }}>
                    fetch
                  </CommandButton>
                  <CommandButton onClick={() => { setLastAction("pull"); setActionLabel(`git pull (${pullStrategy})`); run((s) => cmdPull(s, pullStrategy)); }}>
                    pull
                  </CommandButton>
                  <CommandButton onClick={() => { setLastAction("push"); setActionLabel("git push"); run((s) => cmdPush(s, false)); }}>
                    push
                  </CommandButton>

                  {preset === "prevent-accident" && (
                    <Button
                      size="sm"
                      variant="destructive"
                      className="h-8 px-3 rounded-full text-xs font-bold animate-pulse hover:animate-none"
                      onClick={() => { setLastAction("push"); setActionLabel("git push --force"); run((s) => cmdPush(s, true)); }}
                    >
                      push --force
                    </Button>
                  )}
                </div>

                {/* Scenarios Row */}
                {preset !== "beginner" && (
                  <div className="flex flex-wrap gap-2 items-center bg-indigo-500/5 p-3 rounded-xl border border-indigo-500/20">
                    <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-tighter">Scenario:</span>
                    <CommandButton onClick={() => { setLastAction("simulateRemote"); setActionLabel("원격에 다른 팀원이 커밋"); run((s) => cmdSimulateRemoteCommit(s, "Teammate push")); }}>
                      팀원 푸시 (원격 변경)
                    </CommandButton>
                    <CommandButton variant="ghost" className="text-indigo-400 border-indigo-500/20" onClick={triggerForcePushScenario}>
                      Force Push 상황 재현
                    </CommandButton>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2 bg-slate-900/40 border-slate-800 backdrop-blur-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-mono text-slate-400 flex items-center justify-between">
                <span>VISUAL FLOW</span>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-500">Dangling History:</span>
                  <button
                    onClick={() => setHistoryViewMode(prev => prev === "simple" ? "show-dangling" : "simple")}
                    className={`h-4 w-8 rounded-full transition-colors relative ${historyViewMode === "show-dangling" ? "bg-amber-500" : "bg-slate-700"}`}
                  >
                    <div className={`absolute top-0.5 left-0.5 h-3 w-3 rounded-full bg-white transition-transform ${historyViewMode === "show-dangling" ? "translate-x-4" : "translate-x-0"}`} />
                  </button>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <FlowDiagram lastAction={lastAction} label={actionLabel} />

              <div className="mt-6 pt-4 border-t border-slate-800">
                <SectionTitle label="Git Timeline / Log" />
                <LogView lines={world.log} />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* World View: 3 Columns */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Column 1: Local WD/Stage/Repo */}
          <Card className="bg-slate-900/60 border-slate-800 shadow-xl border-t-2 border-t-emerald-500/30">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold flex items-center justify-between">
                내 컴퓨터 (Local)
                <div className="flex gap-1">
                  <Badge variant="secondary" className="text-[9px] bg-amber-500/10 text-amber-500 border-amber-500/20">WD: {dirtyCount}</Badge>
                  <Badge variant="secondary" className="text-[9px] bg-emerald-500/10 text-emerald-500 border-emerald-500/20">STG: {stagedCount}</Badge>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 pt-2">
              <div className="space-y-3">
                <SectionTitle label="Working Directory" />
                <div className="flex flex-wrap gap-2">
                  {world.workingDir.map((f) => <FilePill key={f.name} file={f} />)}
                </div>
              </div>
              <div className="space-y-3">
                <SectionTitle label="Staging Area" />
                <div className="min-h-[40px] flex flex-wrap gap-2 p-2 rounded-lg bg-slate-950/50 border border-slate-800/50">
                  {world.staging.length ? (
                    world.staging.map((f) => <FilePill key={f.name} file={f} />)
                  ) : (
                    <span className="text-[10px] text-slate-600 italic">No files staged</span>
                  )}
                </div>
              </div>
              <div className="space-y-3">
                <SectionTitle label="Local Repository" />
                <RepoView repo={world.local} viewMode={historyViewMode} />
              </div>
            </CardContent>
          </Card>

          {/* Column 2: Origin/Main Tracking */}
          <Card className="bg-slate-900/60 border-slate-800 shadow-xl border-t-2 border-t-sky-500/30">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold">내 컴퓨터의 원격 추적 (Tracking)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 pt-2">
              <div className="space-y-3">
                <SectionTitle label="Origin/Main (Remote-tracking)" subtitle="내 컴퓨터에 저장된 원격의 복사본" />
                <RepoView repo={world.remoteTracking} viewMode={historyViewMode} />
              </div>
              <div className="p-3 rounded-xl bg-sky-500/5 border border-sky-500/10 space-y-2">
                <p className="text-[10px] text-sky-400 font-medium tracking-tight">💡 TIP</p>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  <span className="text-sky-400 font-mono">fetch</span>는 이 영역만 업데이트하고 내 작업물에는 영향을 주지 않습니다.
                  그 후에 <span className="text-sky-400 font-mono">merge/rebase</span>를 해야 내 로컬 브랜치에 반영됩니다.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Column 3: Remote Repository */}
          <Card className="bg-slate-900/60 border-slate-800 shadow-xl border-t-2 border-t-indigo-500/30">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold flex items-center justify-between">
                원격 저장소 (Remote)
                <Badge className="bg-indigo-500/10 text-indigo-400 border-indigo-500/20 text-[9px]">GitHub</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 pt-2">
              <div className="space-y-3">
                <SectionTitle label="Main (origin/main)" subtitle="GitHub 서버에 있는 실제 브랜치" />
                <RepoView repo={world.remote} viewMode={historyViewMode} />
              </div>
              <div className="p-3 rounded-xl bg-indigo-500/5 border border-indigo-500/10 space-y-2">
                <p className="text-[10px] text-indigo-400 font-medium tracking-tight">⚠️ DANGER ZONE</p>
                <ul className="text-[10px] text-slate-400 list-disc list-inside space-y-1">
                  <li>협업 중에는 <span className="text-rose-400 font-bold">force push</span>를 주의하세요.</li>
                  <li>다른 사람의 히스토리가 꼬일 수 있습니다.</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default SolgitApp;
