import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { getCameraArtwork, getCameraArtworkSlots } from "../camera-artwork.js";

test("selected uploads are used for CAM01 and CAM02 while CAM03 remains reserved", async () => {
  const slots = getCameraArtworkSlots();
  assert.deepEqual(slots.map(({ cameraId }) => cameraId), ["01", "02", "03"]);
  assert.deepEqual(slots.map(({ incomingArtworkReceived }) => incomingArtworkReceived), [true, true, false]);
  for (const slot of slots) {
    await access(new URL(`../public${slot.currentAsset}`, import.meta.url));
    if (slot.incomingArtworkReceived) {
      assert.equal(slot.incomingAsset, slot.currentAsset);
    } else {
      await assert.rejects(access(new URL(`../public${slot.incomingAsset}`, import.meta.url)));
    }
  }
});

test("each camera resolves to its selected image and preserves its source aspect ratio", () => {
  const cam01 = getCameraArtwork("01");
  const cam02 = getCameraArtwork("02");
  const cam03 = getCameraArtwork("03");
  assert.equal(cam01.src, "/media/dead-node-cam01-selected-original.jpg");
  assert.equal(cam02.src, "/media/dead-node-cam02-selected-original.jpg");
  assert.equal(cam03.src, "/media/dead-node-cam03-warehouse-1200.webp");
  assert.equal(cam01.width, 1376);
  assert.equal(cam01.height, 768);
  assert.equal(cam02.width, 1599);
  assert.equal(cam02.height, 1200);
  assert.equal(cam01.width / cam01.height, 1376 / 768);
  assert.equal(cam02.width / cam02.height, 1599 / 1200);
  assert.equal(cam03.width / cam03.height, 4 / 3);
  assert.match(cam01.srcSet, /1376w$/);
  assert.match(cam02.srcSet, /1599w$/);
  assert.equal(getCameraArtwork("04"), null);
});

test("CAM01 and CAM02 embedded camera-number labels have display masks", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const css = await readFile(new URL("../style.css", import.meta.url), "utf8");
  assert.match(html, /cctv-osd-mask--01/);
  assert.match(html, /cctv-osd-mask--02/);
  assert.match(css, /\.cctv-stage\[data-camera="01"\] \.cctv-osd-mask--01/);
  assert.match(css, /\.cctv-stage\[data-camera="02"\] \.cctv-osd-mask--02/);
});

test("incoming art instructions keep the CAM03 entity camera-specific", async () => {
  const readme = await readFile(new URL("../public/media/camera-artwork/README.md", import.meta.url), "utf8");
  assert.match(readme, /CAMERA 01 and CAMERA 02 selected uploads/);
  assert.match(readme, /CAMERA 03 replacement artwork has not been supplied yet/);
  assert.match(readme, /cam03-unknown-entity\.webp.*preserve the approved entity design/);
});
