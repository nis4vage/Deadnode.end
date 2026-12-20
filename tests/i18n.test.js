import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  getSavedLanguage,
  LANGUAGE_STORAGE_KEY,
  saveLanguage,
  t,
  translateStoryText,
  UI_TEXT,
} from "../i18n.js";
import {
  createStoryState,
  normalizeServerCommand,
  processServerCommand,
  saveStoryState,
  SECRET_FILES,
  STORY_CLUES,
  STORY_STORAGE_KEY,
} from "../server-story.js";

const memoryStorage = () => {
  const values = new Map();
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
};

test("English is the default and language preference is saved separately", () => {
  const storage = memoryStorage();
  assert.equal(getSavedLanguage(storage), "en");
  assert.equal(t("home.connect"), "CONNECT TO SERVER");
  assert.equal(translateStoryText("CAMERA STAGE 1 // SUBTLE ANOMALY"), "CAMERA STAGE 1 // SUBTLE ANOMALY");
  assert.equal(saveLanguage("en", storage), true);
  assert.equal(getSavedLanguage(storage), "en");

  const state = processServerCommand(createStoryState(), "START INVESTIGATION").state;
  assert.equal(saveStoryState(state, storage), true);
  const storyBeforeLanguageChange = storage.getItem(STORY_STORAGE_KEY);
  assert.equal(saveLanguage("tr", storage), true);
  assert.equal(storage.getItem(STORY_STORAGE_KEY), storyBeforeLanguageChange);
  assert.equal(storage.getItem(LANGUAGE_STORAGE_KEY), "tr");
});

test("all static localization keys in the page have Turkish and English values", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const keys = [...html.matchAll(/data-i18n(?:-aria|-title|-alt|-placeholder|-data-text)="([^"]+)"/g)]
    .map((match) => match[1]);
  assert.ok(keys.length > 0);
  for (const key of new Set(keys)) {
    assert.ok(UI_TEXT[key], `missing UI translation key: ${key}`);
    assert.equal(typeof t(key, "tr"), "string");
    assert.equal(typeof t(key, "en"), "string");
    assert.notEqual(t(key, "tr"), key);
    assert.notEqual(t(key, "en"), key);
  }
  for (const legacyKey of [
    "intro.kicker",
    "intro.copy",
    "intro.sound",
    "intro.silent",
    "intro.feedUnstable",
    "intro.signalOverlap",
    "intro.signalBreach",
  ]) {
    assert.equal(UI_TEXT[legacyKey], undefined, `legacy intro key should be removed: ${legacyKey}`);
  }
});

test("all archive files, clue labels, and camera text have Turkish translations", () => {
  for (const file of SECRET_FILES) {
    assert.notEqual(translateStoryText(file.title, "tr"), file.title, `${file.id} title`);
    for (const line of file.lines) {
      assert.notEqual(translateStoryText(line, "tr"), line, `${file.id}: ${line}`);
    }
  }
  for (const clue of STORY_CLUES) {
    assert.notEqual(translateStoryText(clue.label, "tr"), clue.label, clue.id);
  }
  for (const line of [
    "CAM_01 // SERVICE CORRIDOR // 03:17:08",
    "STATIC ████ SERVICE CORRIDOR ████ FRAME 0001",
    "FRAME 0013: signal lost. A voice whispers, 'you came back.'",
    "CAM_02 // SERVER RACKS // 03:17:41",
    "FRAME 0010: the shape is closer. No intervening frames exist.",
    "CAM_03 // UNASSIGNED SOURCE // ARCHIVE BUFFER",
    "The feed records the viewer-shaped reflection, then cuts to black.",
    "CAMERA STAGE 1 // SUBTLE ANOMALY",
    "CAMERA STAGE 2 // FIGURE DETECTED",
    "CAMERA STAGE 3 // CLOSE PROXIMITY",
    "CAMERA STAGE 4 // RETURNING SIGNAL",
    "CAMERA STAGE 5 // POSITION CHANGED",
    "CAMERA STAGE 6 // NEW FRAMES",
    "POST-EVENT FEED // THIS CAMERA'S SCARE HAS ALREADY PLAYED.",
    "SIGNAL COLLAPSE // ONLY THE LAST FRAME REMAINS.",
    "MOTION DELTA: 0.004 // A shadow crosses against the emergency light.",
    "CRT SYNC LOST // One powered-down screen is receiving a signal.",
    "FRAME DEPTH ERROR // The overlapping faces are moving out of sync.",
    "Fictional CCTV reference still of a distant human-shaped silhouette at the far end of a concrete service corridor",
    "Fictional CCTV reference still of a distant shadow between rows of old server racks",
    "Fictional CCTV reference still of a humanoid figure approaching inside a dark server vestibule",
    "The emergency light blinks once. A shadow crosses against its direction.",
    "REVISIT 04: the figure now stands on the camera's side of the corridor.",
    "REVISIT 06: the timestamp advances, but the figure walks backward.",
    "REVISIT 04: the face appears on a monitor that is not connected.",
    "REVISIT 05: a figure moves behind the racks while its reflection stays still.",
    "REVISIT 04: the overlapping faces move in different directions.",
    "REVISIT 06: the reflection turns toward the camera before you do.",
    "CAMERA PLAYBACK COMPLETE // PRESS REPLAY TO WATCH AGAIN.",
    "CAMERA PLAYBACK COULD NOT START // TAP PLAY TO TRY AGAIN.",
  ]) {
    assert.notEqual(translateStoryText(line, "tr"), line, line);
  }
});

test("Turkish commands normalize to the same language-independent story actions", () => {
  const aliases = new Map([
    ["ARAŞTIRMAYI BAŞLAT", "START INVESTIGATION"],
    ["yardım", "HELP"],
    ["dosyalar", "FILES"],
    ["durum", "STATUS"],
    ["kamera 01", "CAMERA 01"],
    ["iz sür", "TRACE"],
    ["oku BOOT.LOG", "READ BOOT.LOG"],
    ["seç Nisa'ya güven", "CHOOSE TRUST NISA"],
    ["seç Nisa'yı bildir", "CHOOSE REPORT NISA"],
    ["sinyali takip et", "CHOOSE FOLLOW SIGNAL"],
    ["bağlantıyı kes", "CHOOSE SEVER LINK"],
    ["bağlantıyı iptal et", "ABORT CONNECTION"],
    ["abort connection", "ABORT CONNECTION"],
    ["görüntüyü koru", "CHOOSE PRESERVE FOOTAGE"],
    ["görüntüyü sil", "CHOOSE PURGE FOOTAGE"],
    ["nisa'yı kurtar", "CHOOSE RESCUE NISA"],
    ["düğümü kapat", "CHOOSE SHUT DOWN NODE"],
    ["kanıtı yayınla", "CHOOSE PUBLISH EVIDENCE"],
    ["çıkış", "EXIT"],
  ]);
  for (const [localized, canonical] of aliases) {
    assert.equal(normalizeServerCommand(localized), canonical, localized);
  }
  assert.deepEqual(
    processServerCommand(createStoryState(), "ARAŞTIRMAYI BAŞLAT").state,
    processServerCommand(createStoryState(), "START INVESTIGATION").state,
  );
});

test("dynamic story notices and all five chapter headings are translated", () => {
  const chapters = [
    ["CHAPTER 1 // CONNECTION", "BÖLÜM 1 // BAĞLANTI"],
    ["CHAPTER 2 // NISA", "BÖLÜM 2 // NİSA"],
    ["CHAPTER 3 // CAMERA ARCHIVE", "BÖLÜM 3 // KAMERA ARŞİVİ"],
    ["CHAPTER 4 // TRACE", "BÖLÜM 4 // İZ SÜRME"],
    ["CHAPTER 5 // LAST PACKET", "BÖLÜM 5 // SON PAKET"],
  ];
  for (const [source, expected] of chapters) {
    assert.equal(translateStoryText(source, "tr"), expected);
    assert.equal(translateStoryText(source, "en"), source);
  }

  let state = createStoryState();
  const commands = [
    "", "FILES", "STATUS", "READ unknown", "CAMERA", "CAMERA 09", "TRACE",
    "CHOOSE TRUST NISA", "HELP", "START INVESTIGATION", "START INVESTIGATION",
    "FILES", "READ NISA.MEMO", "READ missing", "READ BOOT.LOG", "READ NISA.MEMO",
    "CHOOSE TRUST NISA", "CHOOSE TRUST NISA", "CHOOSE REPORT NISA", "CAMERA",
    "CAMERA 01", "CAMERA 01", "CAMERA 01", "CAMERA 01", "CAMERA 01", "CAMERA 01",
    "CAMERA 02", "CAMERA 02", "CAMERA 02", "CAMERA 02", "CAMERA 02", "CAMERA 02",
    "READ CAM_INDEX", "READ INCIDENT_57",
    "TRACE", "TRACE", "CHOOSE FOLLOW SIGNAL", "CHOOSE FOLLOW SIGNAL",
    "CHOOSE SEVER LINK", "READ INCIDENT_57", "FILES", "READ MIRROR_MAP",
    "CAMERA 03", "CAMERA 03", "CAMERA 03", "CAMERA 03", "CAMERA 03", "CAMERA 03",
    "CHOOSE PRESERVE FOOTAGE",
    "CHOOSE PRESERVE FOOTAGE", "CHOOSE PURGE FOOTAGE", "READ LAST_PACKET",
    "CHOOSE RESCUE NISA", "CHOOSE PUBLISH EVIDENCE", "CHOOSE SHUT DOWN NODE",
    "HELP", "STATUS", "BAĞLANTIYI İPTAL ET", "EXIT",
  ];
  for (const command of commands) {
    const result = processServerCommand(state, command);
    state = result.state;
    for (const { text } of result.lines) {
      assert.notEqual(translateStoryText(text, "tr"), text, `${command}: ${text}`);
      assert.equal(translateStoryText(text, "en"), text);
    }
    for (const action of result.actions) {
      assert.notEqual(translateStoryText(action.label, "tr"), action.label, `${command} action label: ${action.label}`);
      if (action.reason) {
        assert.notEqual(translateStoryText(action.reason, "tr"), action.reason, `${command} action reason: ${action.reason}`);
      }
    }
  }
});

test("all three ending titles and their narrative lines are localized", () => {
  for (const [ending, expectedTitle] of [
    ["RESCUE NISA", "SON 01 // ÖTEKİ TARAF"],
    ["SHUT DOWN NODE", "SON 02 // MÜHÜRLÜ ODA"],
    ["PUBLISH EVIDENCE", "SON 03 // AÇIK SİNYAL"],
  ]) {
    const nisa = ending === "SHUT DOWN NODE" ? "REPORT NISA" : "TRUST NISA";
    const signal = ending === "SHUT DOWN NODE" ? "SEVER LINK" : "FOLLOW SIGNAL";
    let state = createStoryState();
    for (const command of [
      "START INVESTIGATION", "READ BOOT.LOG", "READ NISA.MEMO",
      `CHOOSE ${nisa}`, "CAMERA 01", "CAMERA 02", "READ CAM_INDEX",
      "READ INCIDENT_57", "TRACE", `CHOOSE ${signal}`, "READ MIRROR_MAP",
      "CAMERA 03", "CHOOSE PRESERVE FOOTAGE", "READ LAST_PACKET",
    ]) {
      state = processServerCommand(state, command).state;
    }
    const result = processServerCommand(state, `CHOOSE ${ending}`);
    assert.equal(translateStoryText(result.lines[0].text, "tr"), expectedTitle);
    for (const { text } of result.lines.slice(1)) {
      assert.notEqual(translateStoryText(text, "tr"), text, `${ending}: ${text}`);
    }
  }
});

test("ending cards, guidance, and static camera scare notices have complete translations", () => {
  for (const key of [
    "server.tutorial",
    "server.ending.title.rescue",
    "server.ending.copy.rescue",
    "server.ending.afterword.rescue",
    "server.ending.title.shutdown",
    "server.ending.copy.shutdown",
    "server.ending.afterword.shutdown",
    "server.ending.title.publish",
    "server.ending.copy.publish",
    "server.ending.afterword.publish",
  ]) {
    assert.notEqual(t(key, "tr"), key, `missing Turkish UI translation: ${key}`);
    assert.notEqual(t(key, "en"), key, `missing English UI translation: ${key}`);
  }

  for (const source of [
    "CAMERA VIEW OPENED: CAM_01 // SERVICE CORRIDOR // 03:17:08",
    "STATIC REFERENCE FRAME // NO CCTV VIDEO ASSET OR DEVICE CAMERA IS LOADED.",
    "STATIC CLOSE FRAME // THIS IS A STILL IMAGE, NOT VIDEO.",
    "Fictional static close frame of a face emerging from CCTV interference",
    "Fictional static close frame of an unnatural face appearing in the corridor signal",
    "Fictional static CCTV close frame of a tall, distorted humanoid in darkness",
    "Fictional static archive frame of overlapping human-like faces",
    "Choose RESCUE NISA",
    "Open CAMERA 03",
    "RECOVERED",
    "CAM_03 FOOTAGE",
    "! LOCAL SAVE COULD NOT BE READ // START NEW GAME TO CREATE A CLEAN SAVE.",
    "REVISIT 04 // The figure now stands on the camera's side of the corridor.",
    "REVISIT 05 // A second shadow moves while the corridor remains empty.",
    "REVISIT 06 // The timestamp advances, but the figure walks backward.",
    "REVISIT 04 // A face appears on a monitor that is not connected.",
    "REVISIT 05 // A figure moves behind the racks while its reflection stays still.",
    "REVISIT 06 // The CRTs show this room from an angle with no camera.",
    "REVISIT 04 // The overlapping faces move in different directions.",
    "REVISIT 05 // The figure appears closer in every frame that is missing.",
    "REVISIT 06 // The reflection turns toward the camera before you do.",
  ]) {
    assert.notEqual(translateStoryText(source, "tr"), source, source);
    assert.equal(translateStoryText(source, "en"), source);
  }
});
