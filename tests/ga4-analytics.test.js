import test from "node:test";
import assert from "node:assert/strict";
import {
  GA4_EVENT_NAMES,
  GA4_CONSENT_STORAGE_KEY,
  GA4_MEASUREMENT_ID,
  createGa4Analytics,
  createGa4ConsentController,
  sanitizeGa4EventParameters,
} from "../ga4-analytics.js";

function createBrowserStub() {
  const listeners = new Map();
  const scripts = [];
  const serverInterface = { hidden: true };
  const documentRef = {
    head: {
      appendChild(script) {
        scripts.push(script);
      },
    },
    createElement(tagName) {
      return {
        tagName,
        dataset: {},
        listeners: {},
        addEventListener(name, callback) {
          this.listeners[name] = callback;
        },
      };
    },
    getElementById(id) {
      return scripts.find((script) => script.id === id) ?? null;
    },
    querySelector(selector) {
      if (selector === "#server-interface") return serverInterface;
      return null;
    },
  };
  const windowRef = {
    dataLayer: [],
    location: { origin: "https://game.example", pathname: "/", hash: "" },
    addEventListener(name, callback) {
      const callbacks = listeners.get(name) ?? [];
      callbacks.push(callback);
      listeners.set(name, callbacks);
    },
    dispatch(name) {
      for (const callback of listeners.get(name) ?? []) callback();
    },
  };
  return { windowRef, documentRef, scripts, serverInterface };
}

function eventCalls(windowRef, eventName) {
  return windowRef.dataLayer.filter((call) => call[0] === "event" && call[1] === eventName);
}

test("GA4 initializes one tag and sends deduplicated SPA page views", () => {
  const browser = createBrowserStub();
  const client = createGa4Analytics(browser);

  assert.equal(client.initialize(), true);
  assert.equal(client.initialize(), true);
  assert.equal(browser.scripts.length, 1);
  assert.match(browser.scripts[0].src, new RegExp(`gtag/js\\?id=${GA4_MEASUREMENT_ID}`));

  const configs = browser.windowRef.dataLayer.filter((call) => call[0] === "config");
  assert.equal(configs.length, 1);
  assert.equal(configs[0][1], GA4_MEASUREMENT_ID);
  assert.equal(configs[0][2].send_page_view, false);
  assert.equal(configs[0][2].allow_google_signals, false);
  assert.equal(configs[0][2].allow_ad_personalization_signals, false);

  assert.equal(eventCalls(browser.windowRef, "page_view").length, 1);
  assert.equal(client.trackPageView(), false);

  browser.windowRef.location.hash = "#unknown-server";
  browser.windowRef.dispatch("hashchange");
  assert.equal(eventCalls(browser.windowRef, "page_view").length, 2);
  const serverPageView = eventCalls(browser.windowRef, "page_view")[1][2];
  assert.equal(serverPageView.page_path, "/#unknown-server");
  assert.equal(serverPageView.page_location, "https://game.example/#unknown-server");
  assert.equal(client.trackPageView(), false);
});

test("only requested events and safe allowlisted parameters are sent", () => {
  const browser = createBrowserStub();
  const client = createGa4Analytics(browser);
  client.initialize();

  const validParameters = {
    game_started: {},
    camera_opened: { camera_id: "01", visit_count: 1, visit_level: "SUSPICIOUS" },
    camera_visit_completed: { camera_id: "01", visit_count: 1, visit_level: "SUSPICIOUS" },
    anomaly_discovered: { camera_id: "01", anomaly_id: "01-v1-flicker", visit_level: "SUSPICIOUS" },
    file_opened: { file_format: "PDF" },
    evidence_collected: { camera_id: "01", evidence_id: "CAM01_RELOCATED_SHADOW" },
    jumpscare_triggered: { scare_type: "opening" },
    mission_completed: { mission_id: "first-feeds" },
    ending_reached: { ending_id: "rescue_nisa" },
  };
  for (const eventName of GA4_EVENT_NAMES) {
    assert.equal(client.trackEvent(eventName, validParameters[eventName]), true);
  }
  assert.equal(client.trackEvent("terminal_command", { command: "private text" }), false);
  assert.equal(client.trackEvent("camera_opened", { camera_id: "99", email: "player@example.com" }), false);
  assert.equal(
    client.trackEvent("file_opened", { file_format: "PDF", file_name: "Nisahmet🤍", content: "private" }),
    true,
  );

  const fileEvent = eventCalls(browser.windowRef, "file_opened").at(-1);
  assert.deepEqual(fileEvent[2], { file_format: "PDF" });
  assert.equal(eventCalls(browser.windowRef, "camera_opened").length, 1);
  assert.equal(
    sanitizeGa4EventParameters("jumpscare_triggered", { scare_type: "camera03", camera_id: "02" }),
    null,
  );
  assert.deepEqual(
    sanitizeGa4EventParameters("jumpscare_triggered", { scare_type: "opening", email: "player@example.com" }),
    { scare_type: "opening" },
  );
});

test("a failed Analytics script does not throw or queue later events", () => {
  const browser = createBrowserStub();
  const client = createGa4Analytics(browser);
  client.initialize();
  browser.scripts[0].listeners.error();

  assert.doesNotThrow(() => client.trackEvent("game_started"));
  assert.equal(eventCalls(browser.windowRef, "game_started").length, 0);
  assert.equal(client.trackPageView(), false);
});

test("consent-required analytics stays inactive until permission and does not duplicate its tag", () => {
  const browser = createBrowserStub();
  const client = createGa4Analytics({ ...browser, consentRequired: true });

  assert.equal(client.initialize(), false);
  assert.equal(client.trackEvent("game_started"), false);
  assert.equal(browser.scripts.length, 0);
  assert.equal(browser.windowRef.dataLayer.length, 0);

  assert.equal(client.setConsent(true), true);
  assert.equal(browser.scripts.length, 1);
  assert.equal(eventCalls(browser.windowRef, "page_view").length, 1);
  assert.equal(client.trackEvent("game_started"), true);

  assert.equal(client.setConsent(false), true);
  browser.windowRef.location.hash = "#unknown-server";
  browser.windowRef.dispatch("hashchange");
  assert.equal(eventCalls(browser.windowRef, "page_view").length, 1);
  assert.equal(client.trackEvent("game_started"), false);

  assert.equal(client.setConsent(true), true);
  assert.equal(browser.scripts.length, 1);
  assert.equal(eventCalls(browser.windowRef, "page_view").length, 2);
});

test("analytics preference is validated and persisted without storing player details", () => {
  const values = new Map();
  const changes = [];
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const controller = createGa4ConsentController({
    storage,
    client: { setConsent: (granted) => changes.push(granted) },
  });

  assert.equal(controller.getConsent(), null);
  assert.equal(controller.setConsent("yes"), false);
  assert.equal(controller.setConsent("granted"), true);
  assert.equal(controller.setConsent("denied"), true);
  assert.deepEqual(changes, [true, false]);
  assert.equal(values.get(GA4_CONSENT_STORAGE_KEY), "denied");
  assert.deepEqual([...values.keys()], [GA4_CONSENT_STORAGE_KEY]);
});

test("denying analytics expires available GA cookies but leaves unrelated cookies alone", () => {
  const writes = [];
  const documentRef = {
    get cookie() {
      return "_ga=abc; _ga_G-ZXZMJKXF1P=def; _gid=ghi; session=keep";
    },
    set cookie(value) {
      writes.push(value);
    },
  };
  const controller = createGa4ConsentController({ documentRef, hostname: "game.example" });

  assert.equal(controller.setConsent("denied"), true);
  for (const name of ["_ga", "_ga_G-ZXZMJKXF1P", "_gid"]) {
    assert.ok(writes.some((value) => value.startsWith(`${name}=; Max-Age=0; Path=/`)), `${name} is expired`);
  }
  assert.equal(writes.some((value) => value.startsWith("session=")), false);
});
