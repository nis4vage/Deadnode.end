export const GA4_MEASUREMENT_ID = "G-ZXZMJKXF1P";
export const GA4_CONSENT_STORAGE_KEY = "dead-node-ga4-consent-v1";

export const GA4_EVENT_NAMES = Object.freeze([
  "game_started",
  "camera_opened",
  "camera_visit_completed",
  "anomaly_discovered",
  "file_opened",
  "evidence_collected",
  "jumpscare_triggered",
  "mission_completed",
  "ending_reached",
]);

const GA4_GLOBAL_KEY = "__DEAD_NODE_GA4_CLIENT__";
const GA4_SCRIPT_ID = "dead-node-ga4-script";
const GA4_CONSENT_CHOICES = new Set(["granted", "denied"]);
const CAMERA_IDS = new Set(["01", "02", "03"]);
const FILE_FORMATS = new Set(["PDF", "TXT", "LOG", "HTML", "IMAGE"]);
const EVIDENCE_IDS = new Set([
  "CAM01_RELOCATED_SHADOW",
  "CAM02_FALSE_REFLECTION",
  "CAM03_POSITION_SHIFT",
  "CAM03_ENTITY_CONTACT",
]);
const MISSION_IDS = new Set([
  "personnel",
  "first-feeds",
  "compare-reports",
  "critical-revisits",
  "camera-records",
  "incident-route",
  "entity-contact",
  "entity-records",
]);
const ENDING_IDS = new Set(["rescue_nisa", "shut_down_node", "publish_evidence"]);
const SCHEMA = Object.freeze({
  game_started: [],
  camera_opened: ["camera_id", "visit_count", "visit_level"],
  camera_visit_completed: ["camera_id", "visit_count", "visit_level"],
  anomaly_discovered: ["camera_id", "anomaly_id", "visit_level"],
  file_opened: ["file_format"],
  evidence_collected: ["camera_id", "evidence_id"],
  jumpscare_triggered: ["scare_type", "camera_id", "ending_id"],
  mission_completed: ["mission_id"],
  ending_reached: ["ending_id"],
});
const REQUIRED_PARAMETERS = Object.freeze({
  game_started: [],
  camera_opened: ["camera_id", "visit_count", "visit_level"],
  camera_visit_completed: ["camera_id", "visit_count", "visit_level"],
  anomaly_discovered: ["camera_id", "anomaly_id", "visit_level"],
  file_opened: ["file_format"],
  evidence_collected: ["camera_id", "evidence_id"],
  jumpscare_triggered: ["scare_type"],
  mission_completed: ["mission_id"],
  ending_reached: ["ending_id"],
});

function isValidParameter(key, value) {
  if (key === "camera_id") return typeof value === "string" && CAMERA_IDS.has(value);
  if (key === "visit_count") return Number.isInteger(value) && value >= 1 && value <= 2;
  if (key === "visit_level") return value === "SUSPICIOUS" || value === "CRITICAL";
  if (key === "anomaly_id") return typeof value === "string" && /^(0[123])-v[12]-[a-z0-9-]{1,40}$/.test(value);
  if (key === "file_format") return typeof value === "string" && FILE_FORMATS.has(value);
  if (key === "evidence_id") return typeof value === "string" && EVIDENCE_IDS.has(value);
  if (key === "scare_type") return value === "opening" || value === "camera03" || value === "ending";
  if (key === "ending_id") return typeof value === "string" && ENDING_IDS.has(value);
  if (key === "mission_id") return typeof value === "string" && MISSION_IDS.has(value);
  return false;
}

export function sanitizeGa4EventParameters(eventName, parameters = {}) {
  const allowedKeys = SCHEMA[eventName];
  if (!allowedKeys || !parameters || typeof parameters !== "object") return null;
  const safe = {};
  for (const key of allowedKeys) {
    if (Object.hasOwn(parameters, key) && isValidParameter(key, parameters[key])) {
      safe[key] = parameters[key];
    }
  }
  if (REQUIRED_PARAMETERS[eventName].some((key) => !Object.hasOwn(safe, key))) return null;
  if (safe.scare_type === "camera03" && safe.camera_id !== "03") return null;
  if (safe.scare_type === "ending" && !safe.ending_id) return null;
  return safe;
}

function resolveStorage(storage, windowRef = globalThis.window) {
  if (storage !== undefined) return storage;
  try {
    return windowRef?.localStorage ?? globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function readConsent(storage) {
  try {
    const consent = storage?.getItem(GA4_CONSENT_STORAGE_KEY);
    return GA4_CONSENT_CHOICES.has(consent) ? consent : null;
  } catch {
    return null;
  }
}

function clearAnalyticsCookies(documentRef, hostname) {
  let cookieNames = [];
  try {
    cookieNames = String(documentRef?.cookie ?? "")
      .split(";")
      .map((cookie) => cookie.trim().split("=")[0])
      .filter((name) => /^_ga(?:_|$)|^_gid$|^_gat(?:_|$)/.test(name));
  } catch {
    return;
  }

  const domains = [...new Set([undefined, hostname, hostname ? `.${hostname}` : undefined])];
  for (const name of new Set(cookieNames)) {
    for (const domain of domains) {
      try {
        const domainAttribute = domain ? `; Domain=${domain}` : "";
        documentRef.cookie = `${name}=; Max-Age=0; Path=/${domainAttribute}; SameSite=Lax`;
      } catch {
        // Cookie deletion is best-effort; analytics stays disabled regardless.
      }
    }
  }
}

export function createGa4ConsentController({
  client,
  storage,
  documentRef = globalThis.document,
  hostname = globalThis.window?.location?.hostname,
} = {}) {
  let consent = readConsent(storage);

  function setConsent(choice) {
    if (!GA4_CONSENT_CHOICES.has(choice)) return false;
    consent = choice;
    try {
      storage?.setItem(GA4_CONSENT_STORAGE_KEY, choice);
    } catch {
      // The current page still respects this in-memory choice.
    }
    client?.setConsent(choice === "granted");
    if (choice === "denied") clearAnalyticsCookies(documentRef, hostname);
    return true;
  }

  return {
    getConsent: () => consent,
    setConsent,
  };
}

export function createGa4Analytics({
  windowRef = globalThis.window,
  documentRef = globalThis.document,
  measurementId = GA4_MEASUREMENT_ID,
  consentRequired = false,
  consentGranted = !consentRequired,
} = {}) {
  if (!windowRef || !documentRef || !measurementId) {
    return {
      initialize: () => false,
      trackEvent: () => false,
      trackPageView: () => false,
      setConsent: () => false,
    };
  }

  const existing = windowRef[GA4_GLOBAL_KEY];
  if (existing?.measurementId === measurementId && existing.client) return existing.client;

  let initialized = false;
  let loadFailed = false;
  let lastPageKey = null;
  let consentIsGranted = consentRequired ? Boolean(consentGranted) : true;

  function send(...args) {
    if (!consentIsGranted) return false;
    if (loadFailed && args[0] !== "config") return false;
    try {
      windowRef.gtag(...args);
      return true;
    } catch {
      return false;
    }
  }

  function getPageContext() {
    const location = windowRef.location ?? {};
    const serverInterface = documentRef.querySelector?.("#server-interface");
    const inServer = location.hash === "#unknown-server" || serverInterface?.hidden === false;
    const route = inServer ? "server" : "archive";
    const suffix = inServer ? "#unknown-server" : "";
    const pagePath = `/${suffix}`;
    const origin = typeof location.origin === "string" ? location.origin : "";
    return {
      key: route,
      pagePath,
      pageLocation: `${origin}${pagePath}`,
      pageTitle: inServer ? "DEAD NODE | Unknown Server" : "DEAD NODE | Archive",
    };
  }

  function trackPageView() {
    if (!consentIsGranted || !initialized || loadFailed) return false;
    const page = getPageContext();
    if (page.key === lastPageKey) return false;
    lastPageKey = page.key;
    return send("event", "page_view", {
      page_title: page.pageTitle,
      page_location: page.pageLocation,
      page_path: page.pagePath,
    });
  }

  function trackEvent(eventName, parameters = {}) {
    const safeParameters = sanitizeGa4EventParameters(eventName, parameters);
    if (!consentIsGranted || !initialized || loadFailed || safeParameters === null) return false;
    return send("event", eventName, safeParameters);
  }

  function initialize() {
    if (!consentIsGranted) return false;
    if (initialized) return true;
    initialized = true;
    windowRef[GA4_GLOBAL_KEY] = { measurementId, client };

    if (!Array.isArray(windowRef.dataLayer)) windowRef.dataLayer = [];
    if (typeof windowRef.gtag !== "function") {
      windowRef.gtag = (...args) => windowRef.dataLayer.push(args);
    }
    send("js", new Date());
    send("config", measurementId, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });

    const existingScript = documentRef.getElementById?.(GA4_SCRIPT_ID)
      ?? documentRef.querySelector?.(`script[data-ga4-measurement-id="${measurementId}"]`)
      ?? documentRef.querySelector?.(`script[src*="gtag/js?id=${measurementId}"]`);
    if (!existingScript) {
      try {
        const script = documentRef.createElement("script");
        script.id = GA4_SCRIPT_ID;
        script.async = true;
        script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
        script.dataset.ga4MeasurementId = measurementId;
        script.addEventListener?.("load", () => {});
        script.addEventListener?.("error", () => {
          loadFailed = true;
        });
        documentRef.head.appendChild(script);
      } catch {
        loadFailed = true;
      }
    }

    windowRef.addEventListener?.("hashchange", trackPageView);
    windowRef.addEventListener?.("popstate", trackPageView);
    trackPageView();
    return true;
  }

  function setConsent(granted) {
    const wasGranted = consentIsGranted;
    consentIsGranted = Boolean(granted);
    if (!consentIsGranted) return true;
    if (!initialized) return initialize();
    if (!wasGranted) return trackPageView();
    return true;
  }

  const client = { initialize, trackEvent, trackPageView, setConsent };
  return client;
}

let defaultClient;
let defaultConsentController;

export function initializeGa4({ windowRef = globalThis.window, documentRef = globalThis.document, storage } = {}) {
  if (!defaultClient) {
    const consentStorage = resolveStorage(storage, windowRef);
    const initialConsent = readConsent(consentStorage);
    const analyticsClient = createGa4Analytics({
      windowRef,
      documentRef,
      consentRequired: true,
      consentGranted: initialConsent === "granted",
    });
    defaultConsentController = createGa4ConsentController({
      client: analyticsClient,
      storage: consentStorage,
      documentRef,
      hostname: windowRef?.location?.hostname,
    });
    defaultClient = {
      initialize: analyticsClient.initialize,
      trackEvent: analyticsClient.trackEvent,
      trackPageView: analyticsClient.trackPageView,
      setConsent: defaultConsentController.setConsent,
      getConsent: defaultConsentController.getConsent,
    };
    if (initialConsent === "granted") analyticsClient.initialize();
    else clearAnalyticsCookies(documentRef, windowRef?.location?.hostname);
  }
  return defaultClient;
}

export function getGa4Consent() {
  return initializeGa4().getConsent();
}

export function setGa4Consent(choice) {
  return initializeGa4().setConsent(choice);
}

export function trackGa4Event(eventName, parameters) {
  if (!defaultClient) initializeGa4();
  return defaultClient?.trackEvent(eventName, parameters) ?? false;
}

export function trackGa4PageView() {
  if (!defaultClient) initializeGa4();
  return defaultClient?.trackPageView() ?? false;
}
