const CLOUD_ENV_ID = "cloud1-d2g2lwya57b0b47f8";
const CLOUD_SYNC_FUNCTION = "syncSewingState";
const CLOUD_SYNC_DEBOUNCE_MS = 900;

let pendingState = null;
let syncTimer = 0;
let syncInFlight = false;

function getAppSafe() {
  try {
    return getApp();
  } catch (error) {
    return null;
  }
}

function isCloudFile(path) {
  return `${path || ""}`.startsWith("cloud://");
}

function initCloud() {
  if (!wx.cloud) {
    return {
      mode: "local",
      ready: false,
      envId: ""
    };
  }

  try {
    const initOptions = {
      traceUser: true
    };
    if (CLOUD_ENV_ID) {
      initOptions.env = CLOUD_ENV_ID;
    }
    wx.cloud.init(initOptions);
    return {
      mode: "cloud",
      ready: true,
      envId: CLOUD_ENV_ID || "default"
    };
  } catch (error) {
    return {
      mode: "local",
      ready: false,
      envId: ""
    };
  }
}

async function callSyncFunction(action, data) {
  if (!wx.cloud) {
    throw new Error("wx.cloud unavailable");
  }
  const result = await wx.cloud.callFunction({
    name: CLOUD_SYNC_FUNCTION,
    data: {
      action,
      ...(data || {})
    }
  });
  const payload = result && result.result ? result.result : {};
  if (payload.success !== true) {
    throw new Error(payload.error || "unexpected cloud response");
  }
  return payload;
}

function sanitizeStateForCloud(state) {
  return {
    ...(state || {}),
    session: {
      ...((state && state.session) || {}),
      syncMode: "cloud",
      loggedIn: true
    }
  };
}

function canSyncToCloud() {
  const app = getAppSafe();
  return Boolean(
    wx.cloud &&
    app &&
    app.globalData &&
    app.globalData.cloudReady &&
    app.globalData.loggedIn
  );
}

async function fetchCloudState() {
  return callSyncFunction("load");
}

async function pushCloudState(state) {
  const payload = await callSyncFunction("save", {
    state: sanitizeStateForCloud(state)
  });
  return payload;
}

function queueCloudStateSync(state) {
  pendingState = sanitizeStateForCloud(state);
  if (!canSyncToCloud()) {
    return false;
  }
  if (syncTimer) {
    clearTimeout(syncTimer);
  }
  syncTimer = setTimeout(() => {
    flushCloudStateSync();
  }, CLOUD_SYNC_DEBOUNCE_MS);
  return true;
}

async function flushCloudStateSync() {
  if (syncInFlight || !pendingState || !canSyncToCloud()) {
    return;
  }

  const app = getAppSafe();
  const currentState = pendingState;
  pendingState = null;
  syncInFlight = true;

  if (app && app.globalData) {
    app.globalData.syncStatus = "syncing";
  }

  try {
    await pushCloudState(currentState);
    if (app && app.globalData) {
      app.globalData.syncStatus = "synced";
      app.globalData.lastCloudSyncAt = currentState.lastUpdatedAt || "";
    }
  } catch (error) {
    pendingState = currentState;
    if (app && app.globalData) {
      app.globalData.syncStatus = "error";
      app.globalData.lastCloudError = error.message || "cloud sync failed";
    }
  } finally {
    syncInFlight = false;
    if (pendingState && canSyncToCloud()) {
      if (syncTimer) {
        clearTimeout(syncTimer);
      }
      syncTimer = setTimeout(() => {
        flushCloudStateSync();
      }, CLOUD_SYNC_DEBOUNCE_MS * 2);
    }
  }
}

async function uploadImageAsset(filePath, folder) {
  if (!filePath) {
    return "";
  }
  if (!wx.cloud || isCloudFile(filePath)) {
    return filePath;
  }
  const app = getAppSafe();
  if (!(app && app.globalData && app.globalData.cloudReady)) {
    return filePath;
  }

  const extMatch = `${filePath}`.match(/\.[^.]+$/);
  const ext = extMatch ? extMatch[0] : ".jpg";
  const cloudPath = `sewing-assets/${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
  try {
    const result = await wx.cloud.uploadFile({
      cloudPath,
      filePath
    });
    return result && result.fileID ? result.fileID : filePath;
  } catch (error) {
    return filePath;
  }
}

async function uploadImageList(filePaths, folder) {
  const targets = Array.isArray(filePaths) ? filePaths.filter(Boolean) : [];
  if (!targets.length) {
    return [];
  }
  const uploads = await Promise.all(targets.map((path) => uploadImageAsset(path, folder)));
  return uploads.filter(Boolean);
}

async function resolvePreviewUrls(urls) {
  const source = Array.isArray(urls) ? urls.filter(Boolean) : [];
  if (!source.length) {
    return [];
  }
  const cloudUrls = source.filter((item) => isCloudFile(item));
  if (!cloudUrls.length || !wx.cloud) {
    return source;
  }

  try {
    const result = await wx.cloud.getTempFileURL({
      fileList: cloudUrls
    });
    const urlMap = (result.fileList || []).reduce((map, item) => {
      if (item.fileID && item.tempFileURL) {
        map[item.fileID] = item.tempFileURL;
      }
      return map;
    }, {});
    return source.map((item) => urlMap[item] || item);
  } catch (error) {
    return source;
  }
}

module.exports = {
  CLOUD_ENV_ID,
  fetchCloudState,
  flushCloudStateSync,
  initCloud,
  isCloudFile,
  pushCloudState,
  queueCloudStateSync,
  resolvePreviewUrls,
  uploadImageAsset,
  uploadImageList
};
