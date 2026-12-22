/**
 * Camera art slots for the three CCTV feeds.
 *
 * The current in-game art remains in use until the user supplies replacement
 * images. The incoming paths are reserved destinations, not existing assets.
 */
const CAMERA_ARTWORK = {
  "01": {
    cameraId: "01",
    label: "SERVICE CORRIDOR",
    currentAsset: "/media/dead-node-cam01-service-corridor-960.webp",
    incomingAsset: "/media/camera-artwork/cam01-service-corridor.webp",
    incomingArtworkReceived: false,
    width: 960,
    height: 720,
    srcSet: "/media/dead-node-cam01-service-corridor-960.webp 960w",
  },
  "02": {
    cameraId: "02",
    label: "SERVER ROOM",
    currentAsset: "/media/dead-node-cam02-server-room-960.webp",
    incomingAsset: "/media/camera-artwork/cam02-server-room.webp",
    incomingArtworkReceived: false,
    width: 960,
    height: 720,
    srcSet: "/media/dead-node-cam02-server-room-960.webp 960w",
  },
  "03": {
    cameraId: "03",
    label: "UNKNOWN ENTITY",
    currentAsset: "/media/dead-node-cam03-warehouse-1200.webp",
    incomingAsset: "/media/camera-artwork/cam03-unknown-entity.webp",
    incomingArtworkReceived: false,
    width: 1200,
    height: 900,
    srcSet: [
      "/media/dead-node-cam03-warehouse-640.webp 640w",
      "/media/dead-node-cam03-warehouse-1200.webp 1200w",
    ].join(", "),
  },
};

export function getCameraArtwork(cameraId) {
  const artwork = CAMERA_ARTWORK[String(cameraId)];
  if (!artwork) return null;
  return {
    ...artwork,
    src: artwork.currentAsset,
    sizes: "(max-width: 640px) calc(100vw - 56px), (max-width: 1200px) calc(100vw - 96px), 960px",
  };
}

export function getCameraArtworkSlots() {
  return Object.values(CAMERA_ARTWORK).map((artwork) => ({ ...artwork }));
}
