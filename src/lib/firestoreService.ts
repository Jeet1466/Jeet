import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  writeBatch
} from 'firebase/firestore';
import { db } from './firebase';
import { Project, Subscriber, ContactMessage } from '../types';
import { INITIAL_PROJECTS, INITIAL_SUBSCRIBERS, INITIAL_CONTACTS } from '../data/seedData';

const COLLECTIONS = {
  PROJECTS: 'projects',
  SUBSCRIBERS: 'newsletter_subscribers',
  CONTACTS: 'contact_inquiries'
} as const;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: null,
      email: null,
      emailVerified: null,
      isAnonymous: null,
      tenantId: null,
      providerInfo: []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Ensure document IDs are clean and conform to Firestore isValidId rule (1..128 chars, [a-zA-Z0-9_-.])
export function sanitizeId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_\-.]/g, '_').slice(0, 128);
  return cleaned.length > 0 ? cleaned : `doc-${Date.now()}`;
}

/**
 * Remove any undefined properties recursively to ensure Firestore document compliance
 */
function cleanForFirestore<T extends object>(obj: T): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    if (value !== undefined) {
      if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        result[key] = cleanForFirestore(value as Record<string, unknown>);
      } else {
        result[key] = value;
      }
    }
  }
  return result;
}

/**
 * Real-time listener for Centralized Projects
 */
export function listenToProjects(
  onUpdate: (projects: Project[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = COLLECTIONS.PROJECTS;
  try {
    const colRef = collection(db, path);
    const q = query(colRef);

    let isInitialCheckDone = false;

    return onSnapshot(
      q,
      async snapshot => {
        if (snapshot.empty && !isInitialCheckDone) {
          isInitialCheckDone = true;
          try {
            const batch = writeBatch(db);
            INITIAL_PROJECTS.forEach(proj => {
              const docRef = doc(db, path, sanitizeId(proj.id));
              batch.set(docRef, cleanForFirestore(proj));
            });
            await batch.commit();
            onUpdate(INITIAL_PROJECTS);
          } catch (seedErr) {
            console.warn('Projects seeding notice:', seedErr);
            onUpdate(INITIAL_PROJECTS);
          }
          return;
        }

        isInitialCheckDone = true;
        const items: Project[] = [];
        snapshot.forEach(docSnap => {
          const data = docSnap.data() as Project;
          items.push({ ...data, id: data.id || docSnap.id });
        });
        onUpdate(items);
      },
      err => {
        if (onError) onError(err);
        handleFirestoreError(err, OperationType.GET, path);
      }
    );
  } catch (e) {
    console.warn('Firestore projects unavailable:', e);
    return () => {};
  }
}

/**
 * Real-time listener for Centralized Newsletter Subscribers
 */
export function listenToSubscribers(
  onUpdate: (subscribers: Subscriber[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = COLLECTIONS.SUBSCRIBERS;
  try {
    const colRef = collection(db, path);
    const q = query(colRef);

    let isInitialCheckDone = false;

    return onSnapshot(
      q,
      async snapshot => {
        if (snapshot.empty && !isInitialCheckDone) {
          isInitialCheckDone = true;
          try {
            const batch = writeBatch(db);
            INITIAL_SUBSCRIBERS.forEach(sub => {
              const docRef = doc(db, path, sanitizeId(sub.id));
              batch.set(docRef, cleanForFirestore(sub));
            });
            await batch.commit();
            onUpdate(INITIAL_SUBSCRIBERS);
          } catch (seedErr) {
            console.warn('Subscribers seeding notice:', seedErr);
            onUpdate(INITIAL_SUBSCRIBERS);
          }
          return;
        }

        if (!snapshot.empty) {
          isInitialCheckDone = true;
          const items: Subscriber[] = [];
          snapshot.forEach(docSnap => {
            const data = docSnap.data() as Subscriber;
            items.push({ ...data, id: data.id || docSnap.id });
          });
          onUpdate(items);
        }
      },
      err => {
        if (onError) onError(err);
        handleFirestoreError(err, OperationType.GET, path);
      }
    );
  } catch (e) {
    console.warn('Firestore subscribers unavailable:', e);
    return () => {};
  }
}

/**
 * Real-time listener for Centralized Contact Inquiries
 */
export function listenToContacts(
  onUpdate: (contacts: ContactMessage[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = COLLECTIONS.CONTACTS;
  try {
    const colRef = collection(db, path);
    const q = query(colRef);

    let isInitialCheckDone = false;

    return onSnapshot(
      q,
      async snapshot => {
        if (snapshot.empty && !isInitialCheckDone) {
          isInitialCheckDone = true;
          try {
            const batch = writeBatch(db);
            INITIAL_CONTACTS.forEach(contact => {
              const docRef = doc(db, path, sanitizeId(contact.id));
              batch.set(docRef, cleanForFirestore(contact));
            });
            await batch.commit();
            onUpdate(INITIAL_CONTACTS);
          } catch (seedErr) {
            console.warn('Contacts seeding notice:', seedErr);
            onUpdate(INITIAL_CONTACTS);
          }
          return;
        }

        if (!snapshot.empty) {
          isInitialCheckDone = true;
          const items: ContactMessage[] = [];
          snapshot.forEach(docSnap => {
            const data = docSnap.data() as ContactMessage;
            items.push({ ...data, id: data.id || docSnap.id });
          });
          onUpdate(items);
        }
      },
      err => {
        if (onError) onError(err);
        handleFirestoreError(err, OperationType.GET, path);
      }
    );
  } catch (e) {
    console.warn('Firestore contacts unavailable:', e);
    return () => {};
  }
}

// ==========================================
// CENTRALIZED DB MUTATIONS
// ==========================================

export async function syncProjectToCloud(project: Project): Promise<void> {
  const docId = sanitizeId(project.id);
  const path = `${COLLECTIONS.PROJECTS}/${docId}`;
  try {
    const docRef = doc(db, COLLECTIONS.PROJECTS, docId);
    await setDoc(docRef, cleanForFirestore({ ...project, id: docId }), { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncProjectsBatchToCloud(projects: Project[]): Promise<void> {
  if (projects.length === 0) return;
  const CHUNK_SIZE = 450;
  try {
    for (let i = 0; i < projects.length; i += CHUNK_SIZE) {
      const chunk = projects.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      chunk.forEach(project => {
        const docId = sanitizeId(project.id);
        const docRef = doc(db, COLLECTIONS.PROJECTS, docId);
        batch.set(docRef, cleanForFirestore({ ...project, id: docId }), { merge: true });
      });
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, COLLECTIONS.PROJECTS);
  }
}

export async function deleteProjectFromCloud(id: string): Promise<void> {
  const docId = sanitizeId(id);
  const path = `${COLLECTIONS.PROJECTS}/${docId}`;
  try {
    const docRef = doc(db, COLLECTIONS.PROJECTS, docId);
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncSubscriberToCloud(subscriber: Subscriber): Promise<void> {
  const docId = sanitizeId(subscriber.id);
  const path = `${COLLECTIONS.SUBSCRIBERS}/${docId}`;
  try {
    const docRef = doc(db, COLLECTIONS.SUBSCRIBERS, docId);
    await setDoc(docRef, cleanForFirestore(subscriber), { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteSubscriberFromCloud(id: string): Promise<void> {
  const docId = sanitizeId(id);
  const path = `${COLLECTIONS.SUBSCRIBERS}/${docId}`;
  try {
    const docRef = doc(db, COLLECTIONS.SUBSCRIBERS, docId);
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncContactToCloud(contact: ContactMessage): Promise<void> {
  const docId = sanitizeId(contact.id);
  const path = `${COLLECTIONS.CONTACTS}/${docId}`;
  try {
    const docRef = doc(db, COLLECTIONS.CONTACTS, docId);
    await setDoc(docRef, cleanForFirestore(contact), { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteContactFromCloud(id: string): Promise<void> {
  const docId = sanitizeId(id);
  const path = `${COLLECTIONS.CONTACTS}/${docId}`;
  try {
    const docRef = doc(db, COLLECTIONS.CONTACTS, docId);
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
