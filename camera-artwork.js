/** Camera art selected for the three CCTV feeds. */
const CAMERA_ARTWORK = {
  "01": {
    cameraId: "01",
    label: "SERVICE CORRIDOR",
    currentAsset: "/media/dead-node-cam01-selected-original.jpg",
    incomingAsset: "/media/dead-node-cam01-selected-original.jpg",
    incomingArtworkReceived: true,
    width: 1376,
    height: 768,
    srcSet: "/media/dead-node-cam01-selected-original.jpg 1376w",
  },
  "02": {
    cameraId: "02",
    label: "B1 STAIRWELL",
    currentAsset: "/media/dead-node-cam02-selected-original.jpg",
    incomingAsset: "/media/dead-node-cam02-selected-original.jpg",
    incomingArtworkReceived: true,
    width: 1599,
    height: 1200,
    srcSet: "/media/dead-node-cam02-selected-original.jpg 1599w",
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
    sizes: `(max-width: 640px) calc(100vw - 56px), (max-width: 1200px) calc(100vw - 96px), ${artwork.width}px`,
  };
}

export function getCameraArtworkSlots() {
  return Object.values(CAMERA_ARTWORK).map((artwork) => ({ ...artwork }));
}
