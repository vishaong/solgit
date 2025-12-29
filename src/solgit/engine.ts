import {
    WorldState, FileName, Commit, RepoState, PullStrategy, ActionKey, initialFiles
} from "./types";

export const createInitialWorld = (): WorldState => {
    const baseCommit: Commit = { id: "C0", message: "Initial commit", from: [] };

    const local: RepoState = { name: "main", commits: [baseCommit], head: baseCommit.id };
    const remote: RepoState = { name: "origin/main", commits: [baseCommit], head: baseCommit.id };

    return {
        workingDir: initialFiles.map((f) => ({ name: f, status: "clean" })),
        staging: [],
        local,
        remote,
        remoteTracking: { ...remote, commits: [...remote.commits] },
        log: ["Git world initialized at C0"],
    };
};

export function cloneWorld(state: WorldState): WorldState {
    return JSON.parse(JSON.stringify(state));
}

export function addLog(state: WorldState, msg: string): WorldState {
    return { ...state, log: [msg, ...state.log].slice(0, 60) };
}

export function parseCommitNumber(id: string): number | null {
    if (!/^C\d+$/.test(id)) return null;
    return parseInt(id.slice(1), 10);
}

export function nextCommitIdFromWorld(state: WorldState): string {
    const all = [
        ...state.local.commits.map((c) => c.id),
        ...state.remote.commits.map((c) => c.id),
        ...state.remoteTracking.commits.map((c) => c.id),
    ];
    const nums = all.map(parseCommitNumber).filter((n): n is number => typeof n === "number" && !Number.isNaN(n));
    const max = nums.length ? Math.max(...nums) : 0;
    return `C${max + 1}`;
}

export function findCommit(repo: RepoState, id: string): Commit | undefined {
    return repo.commits.find((c) => c.id === id);
}

export function ancestorSet(repo: RepoState, start: string): Set<string> {
    const seen = new Set<string>();
    const stack = [start];
    while (stack.length) {
        const id = stack.pop()!;
        if (seen.has(id)) continue;
        seen.add(id);
        const c = findCommit(repo, id);
        if (!c) continue;
        c.from.forEach((p) => stack.push(p));
    }
    return seen;
}

export function isAncestor(repo: RepoState, ancestor: string, descendant: string): boolean {
    if (ancestor === descendant) return true;
    return ancestorSet(repo, descendant).has(ancestor);
}

export function mergeBase(repoA: RepoState, headA: string, repoB: RepoState, headB: string): string | null {
    const ancB = ancestorSet(repoB, headB);
    let cur: string | null = headA;
    const seen = new Set<string>();
    while (cur && !seen.has(cur)) {
        seen.add(cur);
        if (ancB.has(cur)) return cur;
        const c = findCommit(repoA, cur);
        cur = c?.from?.[0] ?? null;
    }
    return null;
}

export function unionCommits(into: RepoState, from: RepoState): RepoState {
    const existing = new Set(into.commits.map((c) => c.id));
    const merged = [...into.commits];
    for (const c of from.commits) {
        if (!existing.has(c.id)) merged.push(c);
    }
    return { ...into, commits: merged };
}

// ------------------- Commands -------------------

export function cmdModifyFile(prev: WorldState, file: FileName): WorldState {
    let state = cloneWorld(prev);
    state.workingDir = state.workingDir.map((f) => (f.name === file ? { ...f, status: "modified" } : f));
    return addLog(state, `✏️  ${file} 수정됨 (working directory)`);
}

export function cmdAdd(prev: WorldState): WorldState {
    let state = cloneWorld(prev);
    const toStage = state.workingDir.filter((f) => f.status === "modified");
    if (!toStage.length) return addLog(state, "⚠️  변경된 파일이 없습니다 (git add 무시)");

    state.staging = toStage.map((f) => ({ name: f.name, status: "staged" as const }));
    return addLog(state, `➕ ${toStage.length}개 파일 staging area로 이동 (git add)`);
}

export function cmdCommit(prev: WorldState, message: string): WorldState {
    let state = cloneWorld(prev);
    if (!state.staging.length) return addLog(state, "⚠️  staging된 파일이 없습니다 (git commit 무시)");

    const id = nextCommitIdFromWorld(state);
    const newCommit: Commit = { id, message: message || "commit", from: [state.local.head] };

    state.local.commits.push(newCommit);
    state.local.head = id;

    const stagedNames = new Set(state.staging.map((f) => f.name));
    state.workingDir = state.workingDir.map((f) => (stagedNames.has(f.name) ? { ...f, status: "clean" } : f));
    state.staging = [];

    return addLog(state, `✅ 커밋 생성: ${id} - "${newCommit.message}" (local)`);
}

export function cmdPush(prev: WorldState, force: boolean = false): WorldState {
    let state = cloneWorld(prev);

    if (state.local.head === state.remote.head) {
        return addLog(state, "⚠️  새 커밋이 없습니다 (git push 무시)");
    }

    const localHead = state.local.head;
    const remoteHead = state.remote.head;

    if (!force && !isAncestor(state.local, remoteHead, localHead)) {
        return addLog(
            state,
            "❗ non-fast-forward: 원격과 로컬 히스토리가 갈라져 있습니다 (push 거부). 먼저 pull 하거나 force push 하세요.",
        );
    }

    // Update remote commits + head
    state.remote = { ...state.remote, commits: [...state.local.commits], head: state.local.head };
    const msg = force ? `🔥 git push --force: origin/main이 ${state.remote.head}로 강제 업데이트!` : `🚀 git push: origin/main이 ${state.remote.head}로 fast-forward`;
    return addLog(state, msg);
}

export function cmdSimulateRemoteCommit(prev: WorldState, message?: string): WorldState {
    let state = cloneWorld(prev);
    const id = nextCommitIdFromWorld(state);
    const newCommit: Commit = { id, message: message || "remote: new commit", from: [state.remote.head] };
    state.remote.commits.push(newCommit);
    state.remote.head = id;
    return addLog(state, `🌩️  (시뮬) 원격에 새 커밋 추가: ${id} - "${newCommit.message}" (remote)`);
}

export function cmdFetch(prev: WorldState): WorldState {
    let state = cloneWorld(prev);
    state.remoteTracking = { ...state.remoteTracking, commits: [...state.remote.commits], head: state.remote.head };
    return addLog(state, `📥 git fetch: origin/main 추적 브랜치가 ${state.remoteTracking.head}로 업데이트`);
}

export function cmdPull(prev: WorldState, strategy: PullStrategy): WorldState {
    let state = cloneWorld(prev);
    state = cmdFetch(state);
    const remoteView = state.remoteTracking;

    const localHead = state.local.head;
    const remoteHead = remoteView.head;

    if (localHead === remoteHead) {
        return addLog(state, "ℹ️ git pull: 이미 최신 상태입니다");
    }

    state.local = unionCommits(state.local, remoteView);

    if (isAncestor(state.local, localHead, remoteHead)) {
        state.local.head = remoteHead;
        return addLog(state, `📥 git pull (${strategy}): fast-forward (local → ${state.local.head})`);
    }

    if (isAncestor(state.local, remoteHead, localHead)) {
        return addLog(
            state,
            `⚠️ git pull: 로컬이 원격보다 앞서 있습니다 (local=${localHead}, remote=${remoteHead}). push 하세요.`,
        );
    }

    if (strategy === "merge") {
        const id = nextCommitIdFromWorld(state);
        const mergeCommit: Commit = {
            id,
            message: `merge: ${remoteHead} into ${localHead}`,
            from: [localHead, remoteHead],
        };
        state.local.commits.push(mergeCommit);
        state.local.head = id;
        return addLog(state, `🔀 git pull (merge): 머지 커밋 생성 ${id} (parents: ${localHead}, ${remoteHead})`);
    }

    // strategy === rebase
    const base = mergeBase(state.local, localHead, remoteView, remoteHead);
    if (!base) {
        return addLog(state, "❗ git pull (rebase): 공통 조상을 찾지 못했습니다");
    }

    const chain: Commit[] = [];
    let cur: string | null = localHead;
    const guard = new Set<string>();
    while (cur && cur !== base && !guard.has(cur)) {
        guard.add(cur);
        const c = findCommit(state.local, cur);
        if (!c) break;
        chain.push(c);
        cur = c.from?.[0] ?? null;
    }

    if (cur !== base) {
        return addLog(state, "❗ git pull (rebase): 선형 히스토리가 아니라서 재배치에 실패했습니다");
    }

    const toReplay = chain.reverse();
    let parent = remoteHead;
    const rebasedIds: string[] = [];
    for (const old of toReplay) {
        const id = nextCommitIdFromWorld(state);
        const rebased: Commit = {
            id,
            message: `rebase: ${old.message}`,
            from: [parent],
        };
        state.local.commits.push(rebased);
        parent = id;
        rebasedIds.push(id);
    }
    state.local.head = parent;
    return addLog(
        state,
        `🧬 git pull (rebase): ${toReplay.length}개 커밋을 ${remoteHead} 위로 재배치 → 새 HEAD ${state.local.head} (${rebasedIds.join(", ")})`,
    );
}
