// Session memory for direct Suno audio. A 403 during prefetch fires before
// the play handler exists, and that error does not fire again. Remember it
// so a later tap opens the embed and so this page stops prefetching files
// that will not play.

let broken = false;
const watched = new WeakSet();
const silenced = new WeakSet();

export function directAudioBroken() {
  return broken;
}

export function markDirectAudioBroken() {
  broken = true;
}

export function shouldPrefetchDirectAudio() {
  return !broken;
}

export function resetDirectAudioSession() {
  broken = false;
}

function noteFailure(media) {
  if (silenced.has(media)) return;
  const src =
    typeof media.currentSrc === "string" && media.currentSrc.length > 0
      ? media.currentSrc
      : media.src;
  if (typeof src !== "string" || !src.startsWith("https://")) return;
  broken = true;
}

export function watchDirectAudio(media) {
  if (watched.has(media)) return;
  watched.add(media);
  function onError() {
    noteFailure(media);
  }
  media.addEventListener("error", onError);
  if (media.error !== null && media.error !== undefined) onError();
}

// Dropping a prefetched element fires its own error. That is not a 403.
export function silenceDirectAudio(media) {
  silenced.add(media);
}
