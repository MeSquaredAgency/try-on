"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { peekBackup, restoreFromBackup, scheduleBackup } from "@/lib/backup";
import { ApiError, editImage, tryOn } from "@/lib/client-api";
import { imageSize } from "@/lib/image-prep";
import {
  deleteLook as removeLook,
  getImage,
  getPref,
  listLooks,
  listPhotos,
  newId,
  putImage,
  removePhoto as deletePhoto,
  requestPersistence,
  saveLook,
  setPref,
  type Look,
  type Photo,
  type Version,
} from "@/lib/store";
import { tweakVersionLabel } from "@/lib/tweaks";

export interface Tweak {
  instruction: string;
  /** The tweak button she tapped, used as the version's name. Free-text tweaks have none. */
  label?: string;
  withOutfit: boolean;
  preset?: "keep-face";
  /** Put her real face back afterwards (outfit-only tweaks). */
  restoreFace?: boolean;
}

export type Busy = { title: string; backdropId: string | null; controller: AbortController };

/** All of the app's state and actions; the screens only render it. */
export function useStudio() {
  const [loaded, setLoaded] = useState(false);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [looks, setLooks] = useState<Look[]>([]);
  const [personId, setPersonId] = useState<string | null>(null);
  const [outfitId, setOutfitId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [hq, setHqState] = useState(false);
  const [openLookId, setOpenLookId] = useState<string | null>(null);
  const [busy, setBusy] = useState<Busy | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const busyRef = useRef(false);
  // On an empty phone with a backup: how much there is to bring back.
  const [restorable, setRestorable] = useState<{ looks: number; photos: number } | null>(null);
  const [restoring, setRestoring] = useState(false);
  // Where the home screen was scrolled to when a look opened, so Back returns there.
  const homeScroll = useRef<number | null>(null);

  useEffect(() => {
    requestPersistence();
    Promise.all([listPhotos(), listLooks()]).then(([p, l]) => {
      setPhotos(p);
      setLooks(l);
      const people = p.filter((x) => x.kind === "person");
      const savedPerson = getPref("person", "");
      setPersonId(people.find((x) => x.id === savedPerson)?.id ?? people[0]?.id ?? null);
      // The outfit she last picked stays selected, so reopening the app is one tap from "Try it on".
      const savedOutfit = getPref("outfit", "");
      setOutfitId(p.find((x) => x.kind === "outfit" && x.id === savedOutfit)?.id ?? null);
      setHqState(getPref("hq", "0") === "1");
      setLoaded(true);
      if (p.length === 0 && l.length === 0) {
        peekBackup()
          .then(setRestorable)
          .catch(() => undefined);
      }
    });
  }, []);

  // Any change to her photos or looks is backed up shortly after (see lib/backup.ts).
  useEffect(() => {
    if (loaded) scheduleBackup();
  }, [loaded, photos, looks]);

  const restore = useCallback(async () => {
    setRestoring(true);
    try {
      await restoreFromBackup();
      window.location.reload();
    } catch (err) {
      setRestoring(false);
      setToast((err as Error).message || "Couldn't bring your looks back. Try again in a moment.");
    }
  }, []);

  // iOS back-swipe / browser back closes an open look.
  useEffect(() => {
    const onPop = () => setOpenLookId(null);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Back from a look (button, swipe or delete) lands where she left the home screen,
  // e.g. halfway down the lookbook, instead of at the top.
  useLayoutEffect(() => {
    if (openLookId || homeScroll.current === null) return;
    window.scrollTo(0, homeScroll.current);
    homeScroll.current = null;
  }, [openLookId]);

  const showError = useCallback((message: string) => setToast(message), []);
  const clearToast = useCallback(() => setToast(null), []);

  const openLook = useCallback((id: string) => {
    homeScroll.current = window.scrollY;
    history.pushState({ look: id }, "");
    setOpenLookId(id);
    window.scrollTo(0, 0);
  }, []);

  const closeLook = useCallback(() => {
    if (history.state?.look) history.back();
    else setOpenLookId(null);
  }, []);

  const setHq = useCallback((value: boolean) => {
    setHqState(value);
    setPref("hq", value ? "1" : "0");
  }, []);

  const selectPerson = useCallback((id: string) => {
    setPersonId(id);
    setPref("person", id);
  }, []);

  const selectOutfit = useCallback((id: string) => {
    setOutfitId(id);
    setPref("outfit", id);
  }, []);

  async function run<T>(title: string, backdropId: string | null, fn: (signal: AbortSignal) => Promise<T>) {
    if (busyRef.current) return;
    busyRef.current = true;
    const controller = new AbortController();
    setBusy({ title, backdropId, controller });
    try {
      return await fn(controller.signal);
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        showError(err instanceof ApiError || err instanceof Error ? err.message : "Something went wrong.");
      }
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }

  async function makeVersion(blob: Blob, kind: Version["kind"], label: string, model?: string): Promise<Version> {
    const { width, height } = await imageSize(blob);
    const imageId = await putImage(blob);
    return { id: newId(), imageId, kind, label, createdAt: Date.now(), width, height, model };
  }

  async function persistLook(look: Look) {
    await saveLook(look);
    setLooks((list) => [look, ...list.filter((l) => l.id !== look.id)]);
  }

  async function addVersion(look: Look, version: Version) {
    const versions = [...look.versions, version];
    await persistLook({ ...look, versions, current: versions.length - 1, updatedAt: Date.now() });
  }

  async function generate() {
    if (!personId || !outfitId) return;
    await run("Dressing you", personId, async (signal) => {
      const [person, outfit] = await Promise.all([getImage(personId), getImage(outfitId)]);
      if (!person || !outfit) throw new Error("Couldn't load your photos. Try adding them again.");
      const result = await tryOn({ person, outfit, notes: notes.trim(), hq }, signal);
      const version = await makeVersion(result.blob, "tryon", hq ? "First look · studio" : "First look", result.model);
      const now = Date.now();
      const look: Look = {
        id: newId(),
        personId,
        outfitId,
        notes: notes.trim() || undefined,
        createdAt: now,
        updatedAt: now,
        versions: [version],
        current: 0,
      };
      await persistLook(look);
      openLook(look.id);
    });
  }

  async function reroll(look: Look) {
    await run("Trying again", look.versions[look.current]?.imageId ?? look.personId, async (signal) => {
      const [person, outfit] = await Promise.all([getImage(look.personId), getImage(look.outfitId)]);
      if (!person || !outfit) throw new Error("The original photos for this look were removed.");
      const result = await tryOn({ person, outfit, notes: look.notes, hq }, signal);
      await addVersion(look, await makeVersion(result.blob, "reroll", hq ? "Fresh take · studio" : "Fresh take", result.model));
    });
  }

  async function tweak(look: Look, t: Tweak) {
    const current = look.versions[look.current];
    if (!current) return;
    await run("Making your tweak", current.imageId, async (signal) => {
      const [image, person, outfit] = await Promise.all([
        getImage(current.imageId),
        getImage(look.personId),
        t.withOutfit ? getImage(look.outfitId) : Promise.resolve(undefined),
      ]);
      if (!image) throw new Error("Couldn't load this version.");
      const result = await editImage(
        { image, instruction: t.instruction, person, outfit, hq, preset: t.preset, restoreFace: t.restoreFace },
        signal,
      );
      await addVersion(look, await makeVersion(result.blob, "edit", tweakVersionLabel(t.instruction, t.label), result.model));
    });
  }

  async function selectVersion(look: Look, index: number) {
    await persistLook({ ...look, current: index });
  }

  async function deleteLook(look: Look) {
    await removeLook(look.id);
    setLooks((list) => list.filter((l) => l.id !== look.id));
    closeLook();
  }

  function onPhotoAdded(photo: Photo) {
    setPhotos((list) => [photo, ...list.filter((p) => p.id !== photo.id)]);
    if (photo.kind === "person") selectPerson(photo.id);
    else selectOutfit(photo.id);
  }

  async function removePhoto(id: string) {
    await deletePhoto(id);
    setPhotos((list) => list.filter((p) => p.id !== id));
    if (personId === id) setPersonId(null);
    if (outfitId === id) setOutfitId(null);
  }

  return {
    loaded,
    photos,
    people: photos.filter((p) => p.kind === "person"),
    outfits: photos.filter((p) => p.kind === "outfit"),
    looks,
    personId,
    outfitId,
    selectPerson,
    selectOutfit,
    notes,
    setNotes,
    hq,
    setHq,
    openLook,
    closeLook,
    openLookData: looks.find((l) => l.id === openLookId) ?? null,
    busy,
    cancelBusy: () => busy?.controller.abort(),
    toast,
    showError,
    clearToast,
    generate,
    reroll,
    tweak,
    selectVersion,
    deleteLook,
    onPhotoAdded,
    removePhoto,
    // Only offered while the phone is still empty.
    restorable: photos.length === 0 && looks.length === 0 ? restorable : null,
    restoring,
    restore,
    dismissRestore: () => setRestorable(null),
  };
}

export type Studio = ReturnType<typeof useStudio>;
