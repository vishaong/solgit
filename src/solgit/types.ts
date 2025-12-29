export const initialFiles = ["index.html", "main.js", "style.css"] as const;
export type FileName = (typeof initialFiles)[number];

export type FileState = {
    name: FileName;
    status: "clean" | "modified" | "staged";
};

export type Commit = {
    id: string;
    message: string;
    from: string[]; // parent ids (0..2)
};

export type RepoState = {
    name: string;
    commits: Commit[];
    head: string; // commit id
};

export type WorldState = {
    workingDir: FileState[];
    staging: FileState[];
    local: RepoState; // local/main
    remote: RepoState; // remote origin/main
    remoteTracking: RepoState; // local's view of origin/main (updated by fetch)
    log: string[];
};

export type ActionKey =
    | "modify"
    | "add"
    | "commit"
    | "fetch"
    | "pull"
    | "push"
    | "forcePush"
    | "simulateRemote";

export type PullStrategy = "merge" | "rebase";

export type HistoryViewMode = "simple" | "show-dangling";

export type EducationalPreset = "beginner" | "collaborative" | "prevent-accident";
