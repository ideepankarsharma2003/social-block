// Keep video bytes in the extension's own IndexedDB. Only the poster and
// opaque ID need to travel with a card through storage.local and messages.
const STORE = "clips";

async function withClips(mode, operation) {
  let db;
  try {
    db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("social-block-clips", 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = operation(transaction.objectStore(STORE));
      // A write can still fail at commit, even after the request succeeds.
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } catch (error) {
    if (error?.name === "QuotaExceededError") {
      throw new Error("Local storage is full. Free up space or choose a smaller clip.");
    }
    throw new Error("Couldn’t access local clip storage. Check your browser’s storage settings.");
  } finally {
    db?.close();
  }
}

async function makePoster(clip) {
  const video = document.createElement("video");
  const url = URL.createObjectURL(clip);
  let timer;
  try {
    await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error("Clip preview timed out. Try a different file.")), 15000);
      video.muted = true;
      video.preload = "auto";
      video.onloadeddata = resolve;
      video.onerror = () => reject(new Error("Can’t play this file. Try a browser-compatible MP4 or WebM video."));
      video.src = url;
    });

    const { videoWidth: width, videoHeight: height } = video;
    if (!width || !height) throw new Error("Choose a clip with a video track.");
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Couldn’t create a preview for this clip.");
    for (const maxSize of [640, 320, 160]) {
      const scale = Math.min(1, maxSize / Math.max(width, height));
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const poster = canvas.toDataURL("image/webp", 0.82);
      if (poster.startsWith("data:image/webp;base64,") && poster.length <= 400_000) return poster;
    }
    throw new Error("Couldn’t create a small preview for this clip.");
  } finally {
    clearTimeout(timer);
    video.onloadeddata = video.onerror = null;
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

export async function saveLocalClip(file) {
  if (!(file instanceof Blob) || !file.size) throw new Error("Choose a non-empty video file.");
  const extension = file.name?.split(".").pop()?.toLowerCase();
  const types = { mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm" };
  const type = Object.hasOwn(types, extension) ? types[extension] : file.type;
  if (!Object.values(types).includes(type)) throw new Error("Choose an MP4, M4V, MOV or WebM video.");

  // Store a plain Blob without the local filename or modification date.
  const clip = file.slice(0, file.size, type);
  const poster = await makePoster(clip);
  const clipId = crypto.randomUUID();
  await withClips("readwrite", (store) => store.add(clip, clipId));
  return { clipId, poster };
}

export async function getLocalClip(clipId) {
  if (typeof clipId !== "string" || !clipId) return null;
  const clip = await withClips("readonly", (store) => store.get(clipId));
  return clip instanceof Blob ? clip : null;
}

export async function deleteLocalClip(clipId) {
  if (typeof clipId !== "string" || !clipId) return;
  await withClips("readwrite", (store) => store.delete(clipId));
}
