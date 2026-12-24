import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  canonicalizeStoryText,
  getSavedLanguage,
  LANGUAGE_STORAGE_KEY,
  saveLanguage,
  t,
  translateArchiveDocumentContent,
  translateArchiveDocumentMetadata,
  translateAudioRecordingTitle,
  translateStoryText,
  translateTransmissionTitle,
  UI_TEXT,
} from "../i18n.js";
import {
  createStoryState,
  normalizeServerCommand,
  processServerCommand,
  recordArchiveDocumentOpened,
  recordArchiveDocumentRead,
  recordCamera03ScarePlayed,
  recordCameraEvidence,
  saveStoryState,
  SECRET_FILES,
  STORY_CLUES,
  STORY_STORAGE_KEY,
} from "../server-story.js";
import { ARCHIVE_DOCUMENTS, getArchiveDocumentForStoryFile } from "../document-archive.js";

const memoryStorage = () => {
  const values = new Map();
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
};

function makeEndingReadyStoryState({ ending } = {}) {
  const run = (state, command) => processServerCommand(state, command).state;
  const readDocs = (state, ...ids) => ids.reduce((current, id) => {
    const opened = recordArchiveDocumentOpened(current, id);
    return recordArchiveDocumentRead(opened, id);
  }, state);
  const openStoryFile = (state, fileId) => {
    const normalized = String(fileId).toUpperCase();
    const doc = ARCHIVE_DOCUMENTS.find((entry) =>
      entry.storyFile?.toUpperCase() === normalized
      || entry.fileName.replace(/\.[^.]+$/, "").toUpperCase() === normalized,
    ) ?? getArchiveDocumentForStoryFile(fileId);
    if (!doc) return state;
    const opened = recordArchiveDocumentOpened(state, doc.id);
    return processServerCommand(opened, `READ ${doc.fileName}`).state;
  };
  const route = ending === "SHUT DOWN NODE"
    ? { nisa: "REPORT NISA", signal: "SEVER LINK" }
    : { nisa: "TRUST NISA", signal: "FOLLOW SIGNAL" };
  let state = createStoryState();
  state = run(state, "START INVESTIGATION");
  state = readDocs(state, "personnel-disappearance");
  state = run(state, `CHOOSE ${route.nisa}`);
  state = run(state, "CAMERA 01");
  state = run(state, "CAMERA 02");
  state = run(state, "CAMERA 01");
  state = recordCameraEvidence(state, "CAM01_RELOCATED_SHADOW");
  state = run(state, "CAMERA 02");
  state = recordCameraEvidence(state, "CAM02_FALSE_REFLECTION");
  state = readDocs(state, "surveillance-log-004");
  state = run(state, "TRACE");
  state = openStoryFile(state, "MIRROR_MAP");
  state = run(state, "CAMERA 03");
  state = run(state, "CAMERA 03");
  state = recordCameraEvidence(state, "CAM03_POSITION_SHIFT");
  state = recordCamera03ScarePlayed(state, { timestamp: "03:22:52" });
  state = run(state, `CHOOSE ${route.signal}`);
  state = run(state, "CHOOSE PRESERVE FOOTAGE");
  return ending ? processServerCommand(state, `CHOOSE ${ending}`) : state;
}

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
  for (const audioKey of [
    "modal.audioPending",
    "modal.audioReady",
    "modal.audioFailed",
    "modal.audioRetry",
    "modal.audioMuted",
    "modal.audioEnable",
    "modal.audioVolumeTooLow",
  ]) {
    assert.ok(UI_TEXT[audioKey], `missing connection-audio translation: ${audioKey}`);
  }
});

test("the three visible story documents and recording titles are localized without renaming files", () => {
  const documents = [
    ["personnel-disappearance", "PERSONNEL_DISAPPEARANCE.pdf", "Operator 57 Disappearance Review", "kayboluş incelemesi"],
    ["surveillance-log-004", "SURVEILLANCE_LOG_004.log", "Cross-Camera Timeline", "gözetim günlüğü"],
    ["mirror-map", "MIRROR_MAP.txt", "Mirror Route Table", "rota tablosu"],
  ];
  for (const [id, fileName, title, translatedText] of documents) {
    const source = "original file content remains unchanged";
    assert.equal(translateArchiveDocumentContent(id, source, "en"), source);
    assert.match(translateArchiveDocumentContent(id, source, "tr").toLocaleLowerCase("tr"), new RegExp(translatedText, "i"));
    const documentRecord = { id, fileName, title };
    assert.equal(translateArchiveDocumentMetadata(documentRecord, "title", "en"), title);
    assert.notEqual(translateArchiveDocumentMetadata(documentRecord, "title", "tr"), title);
    assert.equal(documentRecord.fileName, fileName);
  }

  const audioTitles = [
    ["ORIGINAL-AUD-001", "MIDNIGHT HOUR BROADCAST", "GECE YARISI YAYINI"],
    ["ORIGINAL-AUD-002", "BINARY / AUMENTE...", "İKİLİ / AUMENTE..."],
    ["ORIGINAL-AUD-003", "A RECORDING PULLED FROM THE DARK WEB", "KARANLIK AĞDAN ÇIKARILAN BİR KAYIT"],
    ["ORIGINAL-AUD-004", "ANOTHER VICTIM", "BİR KURBAN DAHA"],
    ["ORIGINAL-AUD-005", "SCARY VOICES ON THE PHONE", "TELEFONDAKİ KORKUNÇ SESLER"],
  ];
  for (const [id, source, expected] of audioTitles) {
    assert.equal(translateAudioRecordingTitle(id, source, "en"), source);
    assert.equal(translateAudioRecordingTitle(id, source, "tr"), expected);
  }
  assert.equal(translateTransmissionTitle("NISA // SERVICE CHANNEL", "tr"), "NISA // SERVİS KANALI");
  assert.equal(translateTransmissionTitle("NISA // SERVICE CHANNEL", "en"), "NISA // SERVICE CHANNEL");
});

test("personal-file terminal messages and off-camera alerts have Turkish renderings", () => {
  for (const source of [
    "UNKNOWN_NODE_57 // PRIVATE ARCHIVE",
    "CONNECTING TO PERSONAL MEMORY...",
    "[OK] PRIVATE FILE FOUND",
    "[OK] IMAGE DATA RESTORED",
    "[OK] MEMORY PRESERVED",
    "BACKGROUND MOTION // SERVICE DOOR POSITION CHANGED WHILE THE FEED WAS UNOBSERVED.",
    "BACKGROUND ALERT // B1 LANDING LIGHTS DROPPED OUT WHILE THE FEED WAS UNOBSERVED.",
    "BACKGROUND ALERT // UNKNOWN SOURCE SIGNAL LOST WHILE THE FEED WAS UNOBSERVED.",
    "! ENDING COULD NOT BE LOCKED ACROSS TABS // RETRY THE DECISION.",
  ]) {
    assert.notEqual(translateStoryText(source, "tr"), source, source);
    assert.equal(translateStoryText(source, "en"), source);
  }
});

test("saved camera and signal anomaly labels stay canonical across language changes", () => {
  const cases = [
    [
      "THE CORRIDOR HUM HIDES A SECOND FOOTSTEP.",
      "KORİDOR UĞULTUSU İKİNCİ BİR AYAK SESİNİ GİZLİYOR.",
    ],
    [
      "THE HANDRAIL REFLECTION RETURNS A SIGNAL THE CAMERA DID NOT RECORD.",
      "KORKULUK YANSIMASI, KAMERANIN KAYDETMEDİĞİ BİR SİNYALİ GERİ VERİYOR.",
    ],
    [
      "A VOICE ANSWERS FROM THE UNASSIGNED BUFFER.",
      "ATANMAMIŞ ÖNBELLEKTEN BİR SES YANIT VERİYOR.",
    ],
    [
      "BRIEF ELECTRICAL SIGNAL INTERFERENCE",
      "KISA SÜRELİ ELEKTRİKSEL SİNYAL PARAZİTİ",
    ],
  ];
  for (const [english, turkish] of cases) {
    assert.equal(translateStoryText(english, "tr"), turkish);
    assert.equal(canonicalizeStoryText(turkish), english);
    assert.equal(translateStoryText(canonicalizeStoryText(turkish), "en"), english);
    assert.equal(translateStoryText(canonicalizeStoryText(english), "tr"), turkish);
  }
});

test("Turkish archive prompts and camera scare errors use localized menu and event names", () => {
  assert.equal(
    translateStoryText("! FILE NOT FOUND // OPEN THE FILES TAB TO BROWSE THE ARCHIVE.", "tr"),
    "! DOSYA BULUNAMADI // ARŞİVE GÖZ ATMAK İÇİN DOSYALAR BÖLÜMÜNÜ AÇ.",
  );
  assert.equal(
    translateStoryText("OPEN NISAHMET🤍 FROM ITS PERSONAL FILE CARD IN FILES.", "tr"),
    "NISAHMET🤍 DOSYASINI DOSYALAR BÖLÜMÜNDEKİ ÖZEL DOSYA KARTINDAN AÇ.",
  );
  assert.equal(
    t("server.cameraScareMissing", "tr"),
    "! CAM_03 KORKU ANI GÖRSELİ YÜKLENEMEDİ // ÖZEL OLAY OYNATILMADI.",
  );
});

test("camera-open notices translate both visit levels and duplicate-clue status", () => {
  const notices = [
    "CAMERA VIEW OPENED: CAM_01 // SERVICE CORRIDOR // 03:17:08 // VISIT 01 // SUSPICIOUS",
    "CAMERA VIEW OPENED: CAM_02 // B1 STAIRWELL // 03:17:41 // VISIT 02 // CRITICAL // NO DUPLICATE CORE CLUE",
  ];
  const expected = [
    "KAMERA GÖRÜNTÜSÜ AÇILDI: CAM_01 // SERVİS KORİDORU // 03:17:08 // ZİYARET 01 // ŞÜPHELİ",
    "KAMERA GÖRÜNTÜSÜ AÇILDI: CAM_02 // B1 MERDİVEN BOŞLUĞU // 03:17:41 // ZİYARET 02 // KRİTİK // YİNELENEN TEMEL İPUCU YOK",
  ];
  notices.forEach((source, index) => {
    assert.equal(translateStoryText(source, "tr"), expected[index]);
    assert.equal(translateStoryText(source, "en"), source);
  });
});

test("terminal command echoes translate command words while preserving IDs and filenames", () => {
  assert.equal(
    translateStoryText("NODE_57@UNKNOWN_SERVER:~$ CHOOSE SHUT DOWN NODE", "tr"),
    "NODE_57@UNKNOWN_SERVER:~$ SEÇ DÜĞÜMÜ KAPAT",
  );
  assert.equal(
    translateStoryText("NODE_57@UNKNOWN_SERVER:~$ READ MIRROR_MAP.txt", "tr"),
    "NODE_57@UNKNOWN_SERVER:~$ OKU MIRROR_MAP.txt",
  );
  assert.equal(
    translateStoryText("NODE_57@UNKNOWN_SERVER:~$ CHOOSE SHUT DOWN NODE", "en"),
    "NODE_57@UNKNOWN_SERVER:~$ CHOOSE SHUT DOWN NODE",
  );
});

test("camera and archive guidance uses the localized menu names", () => {
  const cases = [
    [
      "! CAMERA_03 IS SEALED // REQUIREMENT: READ MIRROR_MAP.txt IN FILES FIRST.",
      "! CAMERA_03 MÜHÜRLÜ // GEREKLİ KOŞUL: ÖNCE DOSYALAR BÖLÜMÜNDEN MIRROR_MAP.txt DOSYASINI OKU.",
    ],
    [
      "Open INCIDENT_57 in FILES now that the CCTV clues are collected.",
      "Kamera ipuçları toplandı. Şimdi DOSYALAR bölümünden INCIDENT_57 dosyasını aç.",
    ],
    [
      "SIMULATED CCTV ARCHIVE // VIEWED 2/3 // NO DEVICE CAMERA ACCESS",
      "KURMACA KAMERA ARŞİVİ // İZLENDİ 2/3 // CİHAZ KAMERASINA ERİŞİLMEZ",
    ],
    [
      "CCTV RECORDINGS VIEWED: 2/3 (CAM_01, CAM_02) // TOTAL VISITS: 4",
      "İZLENEN KAMERA KAYITLARI: 2/3 (KAM_01, KAM_02) // TOPLAM ZİYARET: 4",
    ],
  ];
  for (const [source, expected] of cases) {
    assert.equal(translateStoryText(source, "tr"), expected);
    assert.equal(translateStoryText(source, "en"), source);
  }
});

test("investigation puzzles, spectrum analysis, and tuning feedback are localized in both languages", () => {
  const keys = [
    "workspace.signalFeedback.adjust",
    "workspace.signalFeedback.sweepFrequency",
    "workspace.signalFeedback.sweepGain",
    "workspace.signalFeedback.noiseFalling",
    "workspace.signalFeedback.noiseRising",
    "workspace.signalFeedback.raiseGain",
    "workspace.signalFeedback.stable",
    "puzzles.title",
    "puzzles.locked",
    "puzzles.available",
    "puzzles.solved",
    "puzzles.submit",
    "puzzles.recorded",
    "puzzles.incorrect",
    "puzzles.personnel.title",
    "puzzles.personnel.prompt",
    "puzzles.camera.title",
    "puzzles.camera.prompt",
    "puzzles.route.title",
    "puzzles.route.prompt",
    "puzzles.audio.title",
    "puzzles.audio.prompt",
    "puzzles.audio.progress",
    "puzzles.audio.complete",
    "puzzles.audio.open",
    "puzzles.carrier.title",
    "puzzles.carrier.prompt",
    "puzzles.carrier.progress",
    "puzzles.carrier.complete",
    "puzzles.carrier.open",
    "puzzles.endingEvidence",
    "puzzles.endingEvidenceNote",
    "recordings.spectrumTitle",
    "recordings.spectrumAnalyze",
    "recordings.spectrumStop",
    "recordings.spectrumPeak",
    "recordings.spectrumNoPeak",
    "recordings.spectrumSave",
    "recordings.spectrumNeedTime",
    "recordings.spectrumSaved",
    "recordings.spectrumUnavailable",
    "recordings.spectrumIdle",
    "recordings.spectrumSaveFailed",
  ];
  for (const key of keys) {
    assert.ok(UI_TEXT[key], `missing translation key: ${key}`);
    assert.notEqual(t(key, "tr"), key, `missing Turkish value: ${key}`);
    assert.notEqual(t(key, "en"), key, `missing English value: ${key}`);
  }
});

test("canonical, sharing metadata, robots, and sitemap use the live home URL consistently", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const sitemap = await readFile(new URL("../public/sitemap.xml", import.meta.url), "utf8");
  const robots = await readFile(new URL("../public/robots.txt", import.meta.url), "utf8");
  assert.match(html, /rel="canonical" href="https:\/\/deadnode\.replit\.app\/"/);
  assert.match(html, /property="og:url" content="https:\/\/deadnode\.replit\.app\/"/);
  assert.match(html, /property="og:image" content="https:\/\/deadnode\.replit\.app\/media\/dead-node-social-card\.webp"/);
  assert.match(html, /name="twitter:image" content="https:\/\/deadnode\.replit\.app\/media\/dead-node-social-card\.webp"/);
  assert.match(sitemap, /<loc>https:\/\/deadnode\.replit\.app\/<\/loc>/);
  assert.match(robots, /Sitemap: https:\/\/deadnode\.replit\.app\/sitemap\.xml/);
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
    "VISIT 01: the corridor appears empty except for one unstable fluorescent tube.",
    "CAM_02 // B1 STAIRWELL // 03:17:41",
    "VISIT 02: the handrail reflection moves first, then a shadow crosses between the landings.",
    "CAM_03 // UNASSIGNED SOURCE // ARCHIVE BUFFER",
    "VISIT 01: the yard is empty; a distant elongated figure appears briefly beyond the chains.",
    "VISIT 01 // SUSPICIOUS",
    "VISIT 02 // CRITICAL",
    "VISIT 02 // A shadow crosses before the cart changes position; a threatening silhouette holds at the far door.",
    "VISIT 01 // B1 landing lights desynchronize during a short electrical interference burst.",
    "VISIT 02 // The handrail reflection shifts before the stairwell shadow changes position.",
    "VISIT 01 // A pale figure is barely visible at the yard's far edge. No sudden event occurs.",
    "VISIT 02 // The entity shifts nearer; an abrupt signal interruption precedes its return.",
    "Fictional CCTV reference still of a distant human-shaped silhouette at the far end of a concrete service corridor",
    "Fictional CCTV reference still of a distant shadow on the B1 stairwell landing",
    "Fictional CCTV reference still of a humanoid figure approaching inside the B1 stairwell",
    "VISIT 01 // A distant movement appears only at the edge of the emergency light.",
    "VISIT 02 // A shadow crosses before the cart changes position; a threatening silhouette holds at the far door.",
    "VISIT 01 // B1 landing lights desynchronize during a short electrical interference burst.",
    "VISIT 02 // The handrail reflection shifts before the stairwell shadow changes position.",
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

test("dynamic story notices and all four chapter headings are translated", () => {
  const chapters = [
    ["CHAPTER 1 // CONNECTION", "BÖLÜM 1 // BAĞLANTI"],
    ["CHAPTER 2 // CAMERA ARCHIVE", "BÖLÜM 2 // KAMERA ARŞİVİ"],
    ["CHAPTER 3 // TRACE", "BÖLÜM 3 // İZ SÜRME"],
    ["CHAPTER 4 // CAMERA 03", "BÖLÜM 4 // CAMERA 03"],
    ["CHAPTER 4 // ENDING", "BÖLÜM 4 // SON"],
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
    const result = makeEndingReadyStoryState({ ending });
    assert.equal(translateStoryText(result.lines[0].text, "tr"), expectedTitle);
    for (const { text } of result.lines.slice(1)) {
      assert.notEqual(translateStoryText(text, "tr"), text, `${ending}: ${text}`);
    }
  }
});

test("ending route blockers and availability remain understandable in Turkish", () => {
  const ready = makeEndingReadyStoryState();
  const status = processServerCommand(ready, "STATUS").lines.map(({ text }) => text).find((text) => text.startsWith("RESCUE NISA:"));
  assert.ok(status);
  const translatedStatus = translateStoryText(status, "tr");
  assert.match(translatedStatus, /NİSA'YI KURTAR: HAZIR/);
  assert.match(translatedStatus, /DÜĞÜMÜ KAPAT: KİLİTLİ/);
  assert.equal(
    translateStoryText("CHOOSE REPORT NISA · CHOOSE SEVER LINK", "tr"),
    "SEÇ NİSA'YI BİLDİR · SEÇ BAĞLANTIYI KES",
  );
  assert.equal(
    translateStoryText("Review the NISA, TRACE, and CAMERA 03 footage decisions to unlock a consistent ending.", "tr"),
    "Tutarlı bir sona ulaşmak için NISA, TRACE ve CAMERA 03 görüntü kararlarını gözden geçir.",
  );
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
    "VISIT 01 // A distant movement appears only at the edge of the emergency light.",
    "VISIT 02 // A shadow crosses before the cart changes position; a threatening silhouette holds at the far door.",
    "VISIT 01 // B1 landing lights desynchronize during a short electrical interference burst.",
    "VISIT 02 // The handrail reflection shifts before the stairwell shadow changes position.",
    "VISIT 01 // A pale figure is barely visible at the yard's far edge. No sudden event occurs.",
    "VISIT 02 // The entity shifts nearer; an abrupt signal interruption precedes its return.",
  ]) {
    assert.notEqual(translateStoryText(source, "tr"), source, source);
    assert.equal(translateStoryText(source, "en"), source);
  }
});
