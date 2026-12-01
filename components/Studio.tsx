"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, editImage, tryOn } from "@/lib/client-api";
import { imageSize } from "@/lib/image-prep";
import {
  deleteLook,
  getImage,
  getPref,
  listLooks,
  listPhotos,
  newId,
  putImage,
  removePhoto,
  requestPersistence,
  saveLook,
  setPref,
  type Look,
  type Photo,
  type Version,
} from "@/lib/store";
import { BusyOverlay } from "./BusyOverlay";
import { GearIcon, SparkleIcon } from "./icons";
import { InboxTray } from "./InboxTray";
import { LookView } from "./LookView";
import { PhotoRow } from "./PhotoRow";
import { StoredImage } from "./StoredImage";
import { Toast } from "./Toast";
import type { Tweak } from "./TweakBar";

type Busy = { title: string; backdropId: string | null; controller: AbortController };

export function Studio() {
  const [loaded, setLoaded] = useState(false);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [looks, setLooks] = useState<Look[]>([]);
  const [personId, setPersonId] = useState<string | null>(null);
  const [outfitId, setOutfitId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [hq, setHq] = useState(false);
  const [openLookId, setOpenLookId] = useState<string | null>(null);
  const [busy, setBusy] = useState<Busy | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    requestPersistence();
    Promise.all([listPhotos(), listLooks()]).then(([p, l]) => {
      setPhotos(p);
      setLooks(l);
      const savedPerson = getPref("person", "");
      const people = p.filter((x) => x.kind === "person");
      setPersonId(people.find((x) => x.id === savedPerson)?.id ?? people[0]?.id ?? null);
      setHq(getPref("hq", "0") === "1");
      setLoaded(true);
    });
  }, []);

  // Let the iOS back-swipe / browser back close an open look.
  useEffect(() => {
    const onPop = () => setOpenLookId(null);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const openLook = useCallback((id: string) => {
    history.pushState({ look: id }, "");
    setOpenLookId(id);
    window.scrollTo(0, 0);
  }, []);

  const closeLook = useCallback(() => {
    if (history.state?.look) history.back();
    else setOpenLookId(null);
  }, []);

  const showError = useCallback((message: string) => setToast(message), []);
  const clearToast = useCallback(() => setToast(null), []);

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

  async function generate() {
    if (!personId || !outfitId) return;
    await run("Trying it on", personId, async (signal) => {
      const [person, outfit] = await Promise.all([getImage(personId), getImage(outfitId)]);
      if (!person || !outfit) throw new Error("Couldn't load your photos. Try re-adding them.");
      const result = await tryOn({ person, outfit, notes: notes.trim(), hq }, signal);
      const version = await makeVersion(result.blob, "tryon", hq ? "Try-on (HQ)" : "Try-on", result.model);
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

  async function addVersion(look: Look, version: Version) {
    const versions = [...look.versions, version];
    await persistLook({ ...look, versions, current: versions.length - 1, updatedAt: Date.now() });
  }

  async function reroll(look: Look) {
    await run("Trying again", look.versions[look.current]?.imageId ?? look.personId, async (signal) => {
      const [person, outfit] = await Promise.all([getImage(look.personId), getImage(look.outfitId)]);
      if (!person || !outfit) throw new Error("The original photos for this look were removed.");
      const result = await tryOn({ person, outfit, notes: look.notes, hq }, signal);
      await addVersion(look, await makeVersion(result.blob, "reroll", hq ? "Fresh try (HQ)" : "Fresh try", result.model));
    });
  }

  async function tweak(look: Look, t: Tweak) {
    const current = look.versions[look.current];
    if (!current) return;
    await run("Tweaking", current.imageId, async (signal) => {
      const [image, person, outfit] = await Promise.all([
        getImage(current.imageId),
        getImage(look.personId),
        t.withOutfit ? getImage(look.outfitId) : Promise.resolve(undefined),
      ]);
      if (!image) throw new Error("Couldn't load this version.");
      const result = await editImage({ image, instruction: t.instruction, person, outfit, hq }, signal);
      const label = t.instruction.length > 48 ? `${t.instruction.slice(0, 46)}…` : t.instruction;
      await addVersion(look, await makeVersion(result.blob, "edit", label, result.model));
    });
  }

  function onPhotoAdded(photo: Photo) {
    setPhotos((list) => [photo, ...list]);
    if (photo.kind === "person") {
      setPersonId(photo.id);
      setPref("person", photo.id);
    } else {
      setOutfitId(photo.id);
    }
  }

  async function onRemovePhoto(id: string) {
    await removePhoto(id);
    setPhotos((list) => list.filter((p) => p.id !== id));
    if (personId === id) setPersonId(null);
    if (outfitId === id) setOutfitId(null);
  }

  const openLookData = looks.find((l) => l.id === openLookId) ?? null;
  const people = photos.filter((p) => p.kind === "person");
  const outfits = photos.filter((p) => p.kind === "outfit");

  return (
    <>
      <Toast message={toast} onClose={clearToast} />
      {busy && <BusyOverlay title={busy.title} backdropId={busy.backdropId} onCancel={() => busy.controller.abort()} />}

      {openLookData ? (
        <LookView
          look={openLookData}
          busy={Boolean(busy)}
          onBack={closeLook}
          onSelectVersion={(i) => persistLook({ ...openLookData, current: i })}
          onTweak={(t) => tweak(openLookData, t)}
          onReroll={() => reroll(openLookData)}
          onDelete={async () => {
            await deleteLook(openLookData.id);
            setLooks((list) => list.filter((l) => l.id !== openLookData.id));
            closeLook();
          }}
          onError={showError}
        />
      ) : (
        <main className="pt-safe mx-auto max-w-xl px-4 pb-36">
          <header className="mb-5 mt-2 flex items-start justify-between">
            <div>
              <h1 className="font-serif text-[34px] leading-tight">Try On</h1>
              <p className="text-sm text-muted">Any outfit, on your own photo.</p>
            </div>
            <Link href="/setup" className="-mr-2 p-2 text-muted" aria-label="Settings and Share Sheet setup">
              <GearIcon width={22} height={22} />
            </Link>
          </header>

          <div className="space-y-4">
            <PhotoRow
              step={1}
              title="You"
              hint="A clear, full-length photo works best"
              kind="person"
              photos={people}
              selectedId={personId}
              onSelect={(id) => {
                setPersonId(id);
                setPref("person", id);
              }}
              onAdded={onPhotoAdded}
              onRemove={onRemovePhoto}
              onError={showError}
            />

            <PhotoRow
              step={2}
              title="The outfit"
              hint="Screenshot, photo or pasted image"
              kind="outfit"
              photos={outfits}
              selectedId={outfitId}
              onSelect={setOutfitId}
              onAdded={onPhotoAdded}
              onRemove={onRemovePhoto}
              onError={showError}
              allowPaste
            >
              <InboxTray onImported={onPhotoAdded} onError={showError} />
            </PhotoRow>

            <section className="rounded-3xl bg-surface p-4 shadow-[0_1px_0_var(--line)]">
              <label htmlFor="notes" className="mb-2 block font-serif text-lg">
                Anything to keep in mind? <span className="font-sans text-sm text-muted">(optional)</span>
              </label>
              <textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                maxLength={500}
                placeholder="e.g. only the dress, keep my sneakers · tuck the top in"
                className="w-full resize-none rounded-2xl border border-line bg-bg px-3.5 py-3 outline-none placeholder:text-muted focus:border-accent"
              />
              <label className="mt-3 flex items-center justify-between gap-3">
                <span>
                  <span className="block font-medium">High quality</span>
                  <span className="block text-xs text-muted">Slower and about 4× the cost. Try it if details look off.</span>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={hq}
                  onChange={(e) => {
                    setHq(e.target.checked);
                    setPref("hq", e.target.checked ? "1" : "0");
                  }}
                  className="h-6 w-6 shrink-0 accent-[var(--accent)]"
                />
              </label>
            </section>

            {looks.length > 0 && (
              <section className="pt-2">
                <h2 className="mb-3 font-serif text-xl">Recent looks</h2>
                <div className="grid grid-cols-3 gap-2.5">
                  {looks.map((look) => (
                    <button
                      key={look.id}
                      type="button"
                      onClick={() => openLook(look.id)}
                      className="aspect-[3/4] overflow-hidden rounded-2xl bg-surface-2"
                      aria-label="Open look"
                    >
                      <StoredImage
                        id={look.versions[look.current]?.imageId}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </section>
            )}

            {loaded && people.length === 0 && (
              <p className="px-2 text-center text-sm text-muted">
                Tip: add this app to your Home Screen (Share → Add to Home Screen) so your photos stay saved.
              </p>
            )}
          </div>

          <div className="pb-safe fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-bg via-bg/95 to-transparent px-4 pt-6">
            <button
              type="button"
              onClick={generate}
              disabled={!personId || !outfitId || Boolean(busy)}
              className="mx-auto flex w-full max-w-xl items-center justify-center gap-2 rounded-full bg-accent py-4 text-lg font-semibold text-accent-ink shadow-lg transition active:scale-[0.99] disabled:opacity-40 disabled:shadow-none"
            >
              <SparkleIcon /> {!personId ? "Pick a photo of you" : !outfitId ? "Pick an outfit" : "Try it on"}
            </button>
          </div>
        </main>
      )}
    </>
  );
}
