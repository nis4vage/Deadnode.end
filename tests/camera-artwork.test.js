import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { getCameraArtwork, getCameraArtworkSlots } from "../camera-artwork.js";

test("three separate replacement slots are reserved without claiming art was supplied", async () => {
  const slots = getCameraArtworkSlots();
  assert.deepEqual(slots.map(({ cameraId }) => cameraId), ["01", "02", "03"]);
  assert.ok(slots.every((slot) => slot.incomingArtworkReceived === false));
  for (const slot of slots) {
    await assert.rejects(access(new URL(`../public${slot.incomingAsset}`, import.meta.url)));
    await access(new URL(`../public${slot.currentAsset}`, import.meta.url));
  }
});

test("each camera resolves to its own existing fallback image and aspect ratio", () => {
  const cam01 = getCameraArtwork("01");
  const cam02 = getCameraArtwork("02");
  const cam03 = getCameraArtwork("03");
  assert.equal(cam01.src, "/media/dead-node-cam01-service-corridor-960.webp");
  assert.equal(cam02.src, "/media/dead-node-cam02-server-room-960.webp");
  assert.equal(cam03.src, "/media/dead-node-cam03-warehouse-1200.webp");
  assert.equal(cam01.width / cam01.height, 4 / 3);
  assert.equal(cam02.width / cam02.height, 4 / 3);
  assert.equal(cam03.width / cam03.height, 4 / 3);
  assert.equal(getCameraArtwork("04"), null);
});

test("incoming art instructions keep the CAM03 entity camera-specific", async () => {
  const readme = await readFile(new URL("../public/media/camera-artwork/README.md", import.meta.url), "utf8");
  assert.match(readme, /No replacement artwork has been supplied yet/);
  assert.match(readme, /cam03-unknown-entity\.webp.*preserve the approved entity design/);
});
