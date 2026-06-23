const { resolvePreviewUrls } = require("./cloud");

function cropImage(filePath, cropScale) {
  if (!filePath) {
    return Promise.resolve("");
  }
  if (typeof wx.cropImage !== "function") {
    return Promise.resolve(filePath);
  }

  return new Promise((resolve) => {
    const options = {
      src: filePath,
      success: (result) => {
        resolve(result && result.tempFilePath ? result.tempFilePath : filePath);
      },
      fail: () => {
        resolve(filePath);
      }
    };
    if (cropScale) {
      options.cropScale = cropScale;
    }
    wx.cropImage(options);
  });
}

async function cropImageList(filePaths, cropScale) {
  const source = Array.isArray(filePaths) ? filePaths.filter(Boolean) : [];
  const result = [];
  for (const filePath of source) {
    const cropped = await cropImage(filePath, cropScale);
    result.push(cropped);
  }
  return result;
}

async function previewImageList(filePaths, currentPath) {
  const source = Array.isArray(filePaths) ? filePaths.filter(Boolean) : [];
  if (!source.length) {
    return;
  }
  const urls = await resolvePreviewUrls(source);
  const currentIndex = currentPath ? source.indexOf(currentPath) : 0;
  wx.previewImage({
    current: urls[currentIndex >= 0 ? currentIndex : 0] || urls[0],
    urls
  });
}

module.exports = {
  cropImage,
  cropImageList,
  previewImageList
};
