import type { DocumentRecord, SyncOperation, VersionRecord } from "./types";

const dbName = "local-first-editor";
const version = 1;

type Stores = "documents" | "operations" | "versions";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, version);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("documents")) db.createObjectStore("documents", { keyPath: "id" });
      if (!db.objectStoreNames.contains("operations")) db.createObjectStore("operations", { keyPath: "id" });
      if (!db.objectStoreNames.contains("versions")) db.createObjectStore("versions", { keyPath: "id" });
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction<T>(storeName: Stores, mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const request = run(tx.objectStore(storeName));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).finally(() => db.close());
}

export async function saveLocalDocument(document: DocumentRecord) {
  await transaction("documents", "readwrite", (store) => store.put(document));
}

export async function getLocalDocument(id: string) {
  return transaction<DocumentRecord | undefined>("documents", "readonly", (store) => store.get(id));
}

export async function enqueueOperation(operation: SyncOperation) {
  await transaction("operations", "readwrite", (store) => store.put(operation));
}

export async function listQueuedOperations() {
  const operations = await transaction<SyncOperation[]>("operations", "readonly", (store) => store.getAll());
  return operations.sort((left, right) => left.clientSeq - right.clientSeq);
}

export async function deleteQueuedOperations(ids: string[]) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("operations", "readwrite");
    const store = tx.objectStore("operations");
    ids.forEach((id) => store.delete(id));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  }).finally(() => db.close());
}

export async function saveVersions(versions: VersionRecord[]) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("versions", "readwrite");
    const store = tx.objectStore("versions");
    versions.forEach((item) => store.put(item));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  }).finally(() => db.close());
}

export async function listLocalVersions(documentId: string) {
  const versions = await transaction<VersionRecord[]>("versions", "readonly", (store) => store.getAll());
  return versions
    .filter((item) => item.documentId === documentId)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}
