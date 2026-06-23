const { getReferenceMaps, getState } = require("../../services/storage");
const { formatCurrency, formatLength, isOverdue, roundToTwo } = require("../../services/helpers");
const { previewImageList } = require("../../services/media");

function buildDetail(fabricId) {
  const state = getState();
  const { patternMap } = getReferenceMaps(state);
  const fabric = state.fabrics.find((item) => item._id === fabricId);
  if (!fabric) {
    return null;
  }
  const relatedPlans = state.plans
    .filter((item) => item.fabricId === fabricId)
    .sort((left, right) => `${right.updateTime || right.createTime || ""}`.localeCompare(`${left.updateTime || left.createTime || ""}`))
    .map((item) => ({
      ...item,
      patternName: patternMap[item.patternId] ? patternMap[item.patternId].name : "未关联纸样",
      useLengthText: formatLength(item.useLength),
      overdue: isOverdue(item.endDate, item.progress)
    }));

  return {
    ...fabric,
    coverLabel: fabric.name.slice(0, 1),
    totalText: formatLength(fabric.totalLength),
    usedText: formatLength(fabric.usedLength),
    remainText: formatLength(fabric.remainLength),
    costText: formatCurrency(fabric.cost),
    unitPriceText: formatCurrency(fabric.unitPrice || 0),
    previewImages: [fabric.image].filter(Boolean).concat((fabric.images || []).filter(Boolean)),
    relatedPlans
  };
}

Page({
  data: {
    detail: null
  },

  onLoad(options) {
    this.fabricId = options.id || "";
    this.refreshPage();
  },

  onShow() {
    if (this.fabricId) {
      this.refreshPage();
    }
  },

  refreshPage() {
    this.setData({
      detail: buildDetail(this.fabricId)
    });
  },

  previewImages(event) {
    const index = Number(event.currentTarget.dataset.index) || 0;
    const detail = this.data.detail;
    if (!detail || !detail.previewImages.length) {
      return;
    }
    previewImageList(detail.previewImages, detail.previewImages[index] || detail.previewImages[0]);
  },

  goFabricTab() {
    wx.switchTab({
      url: "/pages/fabric/index"
    });
  }
});
