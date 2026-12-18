import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { User } from "firebase/auth";
import { auth, db, handleFirestoreError, OperationType } from "./firebase";
import {
  CalendarEvent,
  CoverPrompt,
  LyricDraft,
  PresetItem,
  PromptRecipe,
  SoundProfile,
  StudioProject,
} from "../types/studio";

function clampStr(val: string | undefined, max: number): string {
  return (val ?? "").slice(0, max);
}

function safeDocId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 120) || `doc-${Date.now()}`;
}

export async function syncUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}/private/profile`;
  try {
    const ref = doc(db, "users", user.uid, "private", "profile");
    await setDoc(ref, {
      uid: user.uid,
      displayName: clampStr(user.displayName || "DJ Nastor", 120),
      email: clampStr(user.email || "", 200),
      photoURL: clampStr(user.photoURL || "", 500),
      studioRole: "Producer · Engineer",
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchSoundProfile(uid: string): Promise<SoundProfile | null> {
  const path = `users/${uid}/soundProfile/current`;
  try {
    const snap = await getDoc(doc(db, "users", uid, "soundProfile", "current"));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      producerName: d.producerName || "DJ Nastor",
      preferredGenres: Array.isArray(d.preferredGenres) ? d.preferredGenres : ["Afro House"],
      targetBpmMin: Number(d.targetBpmMin) || 116,
      targetBpmMax: Number(d.targetBpmMax) || 124,
      preferredKeys: d.preferredKeys || "A minor, D minor, F# minor",
      signatureInstruments: d.signatureInstruments || "",
      mixingNotes: d.mixingNotes || "",
      avoidanceNotes: d.avoidanceNotes || "",
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveSoundProfile(uid: string, profile: SoundProfile): Promise<void> {
  const path = `users/${uid}/soundProfile/current`;
  try {
    const min = Math.max(60, Math.min(200, Math.round(profile.targetBpmMin)));
    const max = Math.max(min, Math.min(220, Math.round(profile.targetBpmMax)));
    await setDoc(doc(db, "users", uid, "soundProfile", "current"), {
      ownerId: uid,
      producerName: clampStr(profile.producerName || "DJ Nastor", 100),
      preferredGenres: profile.preferredGenres.slice(0, 8).map((g) => clampStr(g, 40)),
      targetBpmMin: min,
      targetBpmMax: max,
      preferredKeys: clampStr(profile.preferredKeys, 200),
      signatureInstruments: clampStr(profile.signatureInstruments, 500),
      mixingNotes: clampStr(profile.mixingNotes, 1200),
      avoidanceNotes: clampStr(profile.avoidanceNotes, 600),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSoundProfile(uid: string): Promise<void> {
  const path = `users/${uid}/soundProfile/current`;
  try {
    await deleteDoc(doc(db, "users", uid, "soundProfile", "current"));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveProjectToCloud(project: StudioProject): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const id = safeDocId(project.id);
  const path = `users/${uid}/projects/${id}`;
  try {
    const ref = doc(db, "users", uid, "projects", id);
    const existing = await getDoc(ref);
    const payload = {
      title: clampStr(project.title, 140),
      catalog: clampStr(project.catalog, 100),
      genre: project.genre,
      bpm: Math.max(60, Math.min(220, Math.round(project.bpm))),
      musicalKey: clampStr(project.musicalKey, 40),
      length: clampStr(project.length, 16),
      durationSec: Math.max(0, Math.min(7200, Math.round(project.durationSec))),
      goal: clampStr(project.goal, 120),
      sourceName: clampStr(project.sourceName, 200),
      sourceType: project.sourceType,
      headroomDb: Math.max(-96, Math.min(12, Number(project.headroomDb.toFixed(1)))),
      dynamicsLu: Math.max(0, Math.min(40, Number(project.dynamicsLu.toFixed(1)))),
      phaseValue: Math.max(-1, Math.min(1, Number(project.phaseValue.toFixed(2)))),
      rightsConfirmed: Boolean(project.rightsConfirmed),
      notes: clampStr(project.notes || "", 1500),
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listProjectsFromCloud(uid: string): Promise<Partial<StudioProject>[]> {
  const path = `users/${uid}/projects`;
  try {
    const q = query(collection(db, "users", uid, "projects"), where("ownerId", "==", uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Partial<StudioProject>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteProjectFromCloud(projectId: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const id = safeDocId(projectId);
  const path = `users/${uid}/projects/${id}`;
  try {
    await deleteDoc(doc(db, "users", uid, "projects", id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCalendarEventToCloud(event: CalendarEvent): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const id = safeDocId(event.id);
  const path = `users/${uid}/calendarEvents/${id}`;
  try {
    const ref = doc(db, "users", uid, "calendarEvents", id);
    const snap = await getDoc(ref);
    const payload = {
      title: clampStr(event.title, 140),
      eventType: event.eventType,
      date: clampStr(event.date, 20),
      time: clampStr(event.time || "", 20),
      projectId: clampStr(event.projectId || "", 128),
      projectTitle: clampStr(event.projectTitle || "", 140),
      notes: clampStr(event.notes || "", 800),
      status: event.status,
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, ownerId: uid, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listCalendarEventsFromCloud(uid: string): Promise<CalendarEvent[]> {
  const path = `users/${uid}/calendarEvents`;
  try {
    const q = query(collection(db, "users", uid, "calendarEvents"), where("ownerId", "==", uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: data.title,
        eventType: data.eventType,
        date: data.date,
        time: data.time || "",
        projectId: data.projectId || "",
        projectTitle: data.projectTitle || "",
        notes: data.notes || "",
        status: data.status,
      } as CalendarEvent;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteCalendarEventFromCloud(eventId: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const id = safeDocId(eventId);
  const path = `users/${uid}/calendarEvents/${id}`;
  try {
    await deleteDoc(doc(db, "users", uid, "calendarEvents", id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function savePresetToCloud(preset: PresetItem): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const id = safeDocId(preset.id);
  const path = `users/${uid}/presets/${id}`;
  try {
    const ref = doc(db, "users", uid, "presets", id);
    const snap = await getDoc(ref);
    const payload = {
      name: clampStr(preset.name, 140),
      category: preset.category,
      targetPlugin: clampStr(preset.targetPlugin, 120),
      genre: clampStr(preset.genre || "", 60),
      musicalKey: clampStr(preset.musicalKey || "", 40),
      bpm: Math.max(40, Math.min(240, Math.round(preset.bpm || 120))),
      notes: clampStr(preset.notes || "", 1000),
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, ownerId: uid, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listPresetsFromCloud(uid: string): Promise<PresetItem[]> {
  const path = `users/${uid}/presets`;
  try {
    const q = query(collection(db, "users", uid, "presets"), where("ownerId", "==", uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: data.name,
        category: data.category,
        targetPlugin: data.targetPlugin,
        genre: data.genre || "Afro House",
        musicalKey: data.musicalKey || "A minor",
        bpm: Number(data.bpm) || 120,
        notes: data.notes || "",
      } as PresetItem;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCoverPromptToCloud(item: CoverPrompt): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const id = safeDocId(item.id);
  const path = `users/${uid}/coverPrompts/${id}`;
  try {
    await setDoc(doc(db, "users", uid, "coverPrompts", id), {
      ownerId: uid,
      title: clampStr(item.title, 140),
      format: clampStr(item.format, 60),
      genre: clampStr(item.genre || "", 60),
      mood: clampStr(item.mood || "", 120),
      palette: clampStr(item.palette || "", 120),
      aspectRatio: clampStr(item.aspectRatio || "1:1", 20),
      promptText: clampStr(item.promptText, 2000),
      projectTitle: clampStr(item.projectTitle || "", 140),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveLyricDraftToCloud(draft: LyricDraft): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const id = safeDocId(draft.id);
  const path = `users/${uid}/lyricsDrafts/${id}`;
  try {
    await setDoc(doc(db, "users", uid, "lyricsDrafts", id), {
      ownerId: uid,
      title: clampStr(draft.title, 140),
      language: clampStr(draft.language, 80),
      mood: clampStr(draft.mood, 120),
      hooks: draft.hooks.slice(0, 12).map((h) => clampStr(h, 300)),
      verse: draft.verse.slice(0, 24).map((v) => clampStr(v, 300)),
      chant: clampStr(draft.chant, 600),
      deliveryNotes: clampStr(draft.deliveryNotes, 600),
      vocalChain: clampStr(draft.vocalChain, 600),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function savePromptRecipeToCloud(recipe: PromptRecipe): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const id = safeDocId(recipe.id);
  const path = `users/${uid}/promptRecipes/${id}`;
  try {
    await setDoc(doc(db, "users", uid, "promptRecipes", id), {
      ownerId: uid,
      title: clampStr(recipe.title, 140),
      category: clampStr(recipe.category, 60),
      prompt: clampStr(recipe.prompt, 2000),
      breakdown: recipe.breakdown.slice(0, 12).map((b) => clampStr(b, 300)),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
