import { stableHash } from "./hash";

export type MergeResult = {
  content: string;
  conflicted: boolean;
};

export function mergeDocument(base: string, local: string, remote: string): MergeResult {
  if (local === remote) {
    return { content: local, conflicted: false };
  }

  if (base === remote) {
    return { content: local, conflicted: false };
  }

  if (base === local) {
    return { content: remote, conflicted: false };
  }

  const ordered = [local, remote].sort((left, right) => {
    const leftHash = stableHash(left);
    const rightHash = stableHash(right);
    return leftHash === rightHash ? left.localeCompare(right) : leftHash.localeCompare(rightHash);
  });

  return {
    content: [
      "<<<<<<< deterministic-change-a",
      ordered[0],
      "=======",
      ordered[1],
      ">>>>>>> deterministic-change-b"
    ].join("\n"),
    conflicted: true
  };
}

export function applyOperation(remote: string, operation: { baseContent: string; content: string }) {
  return mergeDocument(operation.baseContent, operation.content, remote);
}
