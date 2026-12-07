import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import {
  directAudioBroken,
  resetDirectAudioSession,
  shouldPrefetchDirectAudio,
  silenceDirectAudio,
  watchDirectAudio,
} from "./direct-audio.mjs";

function fakeMedia() {
  const listeners = [];
  const media = {
    error: null,
    src: "",
    currentSrc: "",
    onerror: null,
    addEventListener(_type, listener) {
      listeners.push(listener);
    },
    dispatchError() {
      media.error = { code: 4 };
      media.currentSrc = media.src;
      for (let index = 0; index < listeners.length; index += 1) {
        const listener = listeners[index];
        listener();
      }
    },
  };
  return media;
}

test("remembers a prefetch 403 that lands before the play handler is bound", () => {
  resetDirectAudioSession();
  const media = fakeMedia();
  media.src = "https://cdn1.suno.ai/ab2356d9-2f04-4e9d-a1f0-b78c839cbe76.mp3";
  watchDirectAudio(media);
  assert.equal(media.onerror, null);
  assert.equal(shouldPrefetchDirectAudio(), true);

  media.dispatchError();

  assert.equal(directAudioBroken(), true);
  assert.equal(shouldPrefetchDirectAudio(), false);
  const later = fakeMedia();
  later.src = "https://cdn1.suno.ai/271c02c7-4af5-4801-8584-caebd56214ae.mp3";
  watchDirectAudio(later);
  assert.equal(shouldPrefetchDirectAudio(), false);
});

test("an element that already failed is sticky as soon as it is watched", () => {
  resetDirectAudioSession();
  const media = fakeMedia();
  media.src = "https://cdn1.suno.ai/ab2356d9-2f04-4e9d-a1f0-b78c839cbe76.mp4";
  media.currentSrc = media.src;
  media.error = { code: 4 };
  watchDirectAudio(media);
  assert.equal(directAudioBroken(), true);
  assert.equal(shouldPrefetchDirectAudio(), false);
});

test("tearing down a prefetch does not count as a direct-audio failure", () => {
  resetDirectAudioSession();
  const media = fakeMedia();
  media.src = "https://cdn1.suno.ai/ab2356d9-2f04-4e9d-a1f0-b78c839cbe76.mp3";
  watchDirectAudio(media);
  silenceDirectAudio(media);
  media.dispatchError();
  assert.equal(directAudioBroken(), false);
  assert.equal(shouldPrefetchDirectAudio(), true);
});

test("the player watches prefetch errors and skips later direct prefetches", async () => {
  const page = await readFile(new URL("../pages/a.tsx", import.meta.url), "utf8");
  const watchAt = page.indexOf("watchDirectAudio(media)");
  const assignAt = page.indexOf("if (media.src !== url) media.src = url");
  assert.ok(watchAt !== -1 && assignAt !== -1 && watchAt < assignAt);
  assert.equal(page.includes("shouldPrefetchDirectAudio()"), true);
  assert.equal(page.includes("directAudioBroken()"), true);
  assert.equal(page.includes("silenceDirectAudio(media)"), true);
  const giveUp = page.indexOf("markDirectAudioBroken()");
  const embed = page.indexOf("showEmbed(take)");
  assert.ok(giveUp !== -1 && embed !== -1 && giveUp < embed);
});
