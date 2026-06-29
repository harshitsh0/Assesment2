"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import {
  Bot,
  Check,
  Clock,
  DownloadCloud,
  History,
  Lock,
  RefreshCw,
  Save,
  Shield,
  UserCog,
  Wifi,
  WifiOff
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { canEdit } from "@/lib/authz";
import { stableHash } from "@/lib/hash";
import {
  deleteQueuedOperations,
  enqueueOperation,
  getLocalDocument,
  listLocalVersions,
  listQueuedOperations,
  saveLocalDocument,
  saveVersions
} from "@/lib/local-store";
import { createRestoreOperation } from "@/lib/restore";
import type { DocumentRecord, Role, SyncOperation, UserSession, VersionRecord } from "@/lib/types";
import { extractActions, improveClarity, summarize } from "@/lib/ai";

type LoadResponse = {
  document: DocumentRecord;
  versions: VersionRecord[];
  session: UserSession;
};

const roleOptions: Role[] = ["owner", "editor", "viewer"];

function subscribeOnlineStatus(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

function getOnlineSnapshot() {
  return navigator.onLine;
}

function getServerOnlineSnapshot() {
  return true;
}

export function CollaborativeEditor({ documentId }: { documentId: string }) {
  const [document, setDocument] = useState<DocumentRecord | null>(null);
  const [baseContent, setBaseContent] = useState("");
  const [session, setSession] = useState<UserSession | null>(null);
  const [versions, setVersions] = useState<VersionRecord[]>([]);
  const [pending, setPending] = useState(0);
  const online = useSyncExternalStore(subscribeOnlineStatus, getOnlineSnapshot, getServerOnlineSnapshot);
  const [status, setStatus] = useState("Opening local workspace");
  const [snapshotLabel, setSnapshotLabel] = useState("Checkpoint");
  const [aiText, setAiText] = useState("AI output will appear here.");
  const [isPending, startTransition] = useTransition();
  const seqRef = useRef(1);

  const editable = session ? canEdit(session.role) : false;

  const refreshPending = useCallback(async () => {
    setPending((await listQueuedOperations()).length);
  }, []);

  const loadRemote = useCallback(async () => {
    const response = await fetch(`/api/documents/${documentId}`, { cache: "no-store" });
    if (!response.ok) throw new Error("Unable to load remote document");
    const data = (await response.json()) as LoadResponse;
    setSession(data.session);
    setDocument(data.document);
    setBaseContent(data.document.content);
    setVersions(data.versions);
    await saveLocalDocument(data.document);
    await saveVersions(data.versions);
    setStatus("Remote state synced");
  }, [documentId]);

  const flushQueue = useCallback(async () => {
    if (!navigator.onLine) {
      setStatus("Offline edits queued locally");
      return;
    }

    const operations = await listQueuedOperations();
    setPending(operations.length);
    if (!operations.length) return;

    setStatus("Syncing queued edits");
    const response = await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentId, operations })
    });

    if (response.status === 403) {
      setStatus("Viewer mode cannot push edits");
      return;
    }

    if (!response.ok) {
      setStatus("Sync paused after validation error");
      return;
    }

    const data = await response.json();
    await deleteQueuedOperations(data.accepted);
    await saveLocalDocument(data.document);
    await saveVersions(data.versions);
    setDocument(data.document);
    setBaseContent(data.document.content);
    setVersions(data.versions);
    await refreshPending();
    setStatus(data.rejected.length ? "Synced with some rejected operations" : "All local edits synced");
  }, [documentId, refreshPending]);

  useEffect(() => {
    const onOnline = () => void flushQueue();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [flushQueue]);

  useEffect(() => {
    let active = true;

    async function open() {
      const local = await getLocalDocument(documentId);
      const localVersions = await listLocalVersions(documentId);
      if (active && local) {
        setDocument(local);
        setBaseContent(local.content);
        setVersions(localVersions);
        setStatus("Opened from IndexedDB");
      }

      try {
        await loadRemote();
        await flushQueue();
      } catch {
        setStatus(local ? "Working from local copy" : "Offline and waiting for first sync");
      }
      await refreshPending();
    }

    void open();
    return () => {
      active = false;
    };
  }, [documentId, flushQueue, loadRemote, refreshPending]);

  const updateContent = async (content: string) => {
    if (!document || !session || !editable) return;

    const nextDocument = {
      ...document,
      content,
      hash: stableHash(content),
      updatedAt: new Date().toISOString()
    };

    const operation: SyncOperation = {
      id: crypto.randomUUID(),
      documentId: document.id,
      tenantId: document.tenantId,
      actorId: session.userId,
      actorName: session.name,
      actorRole: session.role,
      baseRevision: document.revision,
      baseContent,
      content,
      clientSeq: seqRef.current++,
      lamport: document.revision + seqRef.current,
      createdAt: new Date().toISOString()
    };

    setDocument(nextDocument);
    await saveLocalDocument(nextDocument);
    await enqueueOperation(operation);
    await refreshPending();
    setStatus(navigator.onLine ? "Saved locally; background sync scheduled" : "Saved locally while offline");
    window.setTimeout(() => void flushQueue(), 500);
  };

  const switchRole = async (role: Role) => {
    const response = await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role })
    });
    setSession(await response.json());
    setStatus(`Signed in as ${role}`);
    await flushQueue();
  };

  const createSnapshot = async () => {
    if (!document || !editable) return;

    const response = await fetch("/api/versions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        documentId: document.id,
        label: snapshotLabel,
        content: document.content,
        revision: document.revision
      })
    });

    if (!response.ok) {
      setStatus("Snapshot rejected");
      return;
    }

    const data = await response.json();
    setVersions(data.versions);
    await saveVersions(data.versions);
    setStatus("Snapshot captured");
  };

  const restoreVersion = async (version: VersionRecord) => {
    if (!document || !session || !editable) return;
    const operation = createRestoreOperation({
      documentId: document.id,
      tenantId: document.tenantId,
      session,
      currentContent: document.content,
      currentRevision: document.revision,
      version,
      clientSeq: seqRef.current++
    });
    const nextDocument = {
      ...document,
      content: version.content,
      hash: stableHash(version.content),
      updatedAt: new Date().toISOString()
    };
    await enqueueOperation(operation);
    await saveLocalDocument(nextDocument);
    setDocument(nextDocument);
    await refreshPending();
    window.setTimeout(() => void flushQueue(), 500);
    setStatus(`Restore queued from ${version.label}`);
  };

  const stats = useMemo(() => {
    const content = document?.content ?? "";
    return {
      words: content.trim() ? content.trim().split(/\s+/).length : 0,
      chars: content.length
    };
  }, [document]);

  const runAi = (mode: "summary" | "actions" | "clarity") => {
    const content = document?.content ?? "";
    if (mode === "summary") setAiText(summarize(content));
    if (mode === "actions") setAiText(extractActions(content).join("\n"));
    if (mode === "clarity") setAiText(improveClarity(content));
  };

  return (
    <main className="min-h-screen bg-paper">
      <header className="border-b border-black/10 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold text-mint">Local-first collaborative editor</p>
            <h1 className="text-2xl font-bold text-ink md:text-3xl">{document?.title ?? "Opening document"}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill icon={online ? Wifi : WifiOff} label={online ? "Online" : "Offline"} tone={online ? "good" : "warn"} />
            <StatusPill icon={Clock} label={`${pending} queued`} tone={pending ? "warn" : "plain"} />
            <StatusPill icon={Shield} label={session?.role ?? "owner"} tone="plain" />
          </div>
        </div>
      </header>

      <section className="mx-auto grid max-w-7xl gap-4 px-4 py-5 lg:grid-cols-[1fr_360px]">
        <div className="min-h-[70vh] rounded-lg border border-black/10 bg-white p-3 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-black/10 pb-3">
            <div className="flex flex-wrap gap-2">
              {roleOptions.map((role) => (
                <button
                  key={role}
                  onClick={() => void switchRole(role)}
                  className={`inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-semibold capitalize ${
                    session?.role === role ? "border-mint bg-mint text-white" : "border-black/10 bg-white text-ink"
                  }`}
                >
                  <UserCog size={16} />
                  {role}
                </button>
              ))}
            </div>
            <button
              onClick={() => void flushQueue()}
              className="inline-flex h-9 items-center gap-2 rounded-md border border-black/10 bg-ink px-3 text-sm font-semibold text-white"
            >
              <RefreshCw size={16} />
              Sync
            </button>
          </div>

          {!editable ? (
            <div className="mb-3 flex items-center gap-2 rounded-md border border-coral/30 bg-coral/10 px-3 py-2 text-sm font-semibold text-coral">
              <Lock size={16} />
              Viewer mode is read-only and cannot push real-time updates.
            </div>
          ) : null}

          <textarea
            value={document?.content ?? ""}
            disabled={!editable || !document}
            onChange={(event) => void updateContent(event.target.value)}
            aria-label="Collaborative document content"
            className="min-h-[58vh] w-full resize-y rounded-md border border-black/10 bg-[#fbfcfa] p-4 font-mono text-sm leading-6 text-ink disabled:bg-black/[0.03]"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-ink/70">
            <span>{status}</span>
            <span>{stats.words} words · {stats.chars} characters · revision {document?.revision ?? 0}</span>
          </div>
        </div>

        <aside className="space-y-4">
          <section className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2 font-bold">
              <Save size={18} />
              Version History
            </div>
            <div className="flex gap-2">
              <input
                value={snapshotLabel}
                onChange={(event) => setSnapshotLabel(event.target.value)}
                className="h-9 min-w-0 flex-1 rounded-md border border-black/10 px-3 text-sm"
                aria-label="Snapshot label"
              />
              <button
                onClick={() => startTransition(createSnapshot)}
                disabled={!editable || isPending}
                className="inline-flex h-9 items-center gap-2 rounded-md bg-mint px-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                <Check size={16} />
                Save
              </button>
            </div>
            <div className="mt-3 max-h-64 space-y-2 overflow-auto">
              {versions.map((version) => (
                <button
                  key={version.id}
                  onClick={() => void restoreVersion(version)}
                  className="block w-full rounded-md border border-black/10 p-3 text-left hover:border-mint disabled:opacity-60"
                  disabled={!editable}
                >
                  <span className="flex items-center gap-2 text-sm font-bold">
                    <History size={15} />
                    {version.label}
                  </span>
                  <span className="mt-1 block text-xs text-ink/60">
                    rev {version.revision} · {new Date(version.createdAt).toLocaleString()} · {version.authorName}
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2 font-bold">
              <Bot size={18} />
              AI Assist
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button onClick={() => runAi("summary")} className="rounded-md border border-black/10 px-2 py-2 text-sm font-semibold">Summary</button>
              <button onClick={() => runAi("actions")} className="rounded-md border border-black/10 px-2 py-2 text-sm font-semibold">Actions</button>
              <button onClick={() => runAi("clarity")} className="rounded-md border border-black/10 px-2 py-2 text-sm font-semibold">Clarity</button>
            </div>
            <pre className="mt-3 max-h-56 whitespace-pre-wrap rounded-md bg-ink p-3 text-sm leading-6 text-white">{aiText}</pre>
          </section>

          <section className="rounded-lg border border-black/10 bg-white p-4 text-sm leading-6 shadow-sm">
            <div className="mb-2 flex items-center gap-2 font-bold">
              <DownloadCloud size={18} />
              Production Notes
            </div>
            <p>
              MongoDB stores documents, operation logs, versions, tenant IDs, and actor metadata. API routes cap payloads,
              validate shape with Zod, and enforce role checks before merge.
            </p>
          </section>
        </aside>
      </section>

      <footer className="border-t border-black/10 bg-white px-4 py-4 text-center text-sm text-ink/70">
        Built by Harshit Sahu ·{" "}
        <a className="font-semibold text-mint hover:underline" href="https://github.com/harshitsh0" target="_blank" rel="noreferrer">
          GitHub
        </a>{" "}
        ·{" "}
        <a
          className="font-semibold text-mint hover:underline"
          href="https://www.linkedin.com/in/harshit-sahu-40b40b249?utm_source=share_via&utm_content=profile&utm_medium=member_android"
          target="_blank"
          rel="noreferrer"
        >
          LinkedIn
        </a>
      </footer>
    </main>
  );
}

function StatusPill({ icon: Icon, label, tone }: { icon: LucideIcon; label: string; tone: "good" | "warn" | "plain" }) {
  const toneClass =
    tone === "good"
      ? "border-mint/40 bg-mint/10 text-mint"
      : tone === "warn"
        ? "border-coral/40 bg-coral/10 text-coral"
        : "border-black/10 bg-white text-ink";

  return (
    <span className={`inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-semibold ${toneClass}`}>
      <Icon size={16} />
      {label}
    </span>
  );
}
