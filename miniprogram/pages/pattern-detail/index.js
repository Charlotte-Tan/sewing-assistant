const { getReferenceMaps, getState, upsertPlan } = require("../../services/storage");
const { formatCurrency, isOverdue } = require("../../services/helpers");
const { previewImageList } = require("../../services/media");

function buildDetail(patternId) {
  const state = getState();
  const { fabricMap, patternMap } = getReferenceMaps(state);
  const pattern = state.patterns.find((item) => item._id === patternId);
  if (!pattern) {
    return null;
  }

  const relatedPlans = state.plans
    .filter((item) => item.patternId === patternId)
    .sort((left, right) => `${right.updateTime || right.createTime || ""}`.localeCompare(`${left.updateTime || left.createTime || ""}`))
    .map((item) => ({
      ...item,
      fabricName: fabricMap[item.fabricId] ? fabricMap[item.fabricId].name : "未关联布料",
      overdue: isOverdue(item.endDate, item.progress)
    }));

  const candidatePlans = state.plans
    .filter((item) => item.patternId !== patternId)
    .map((item) => ({
      ...item,
      fabricName: fabricMap[item.fabricId] ? fabricMap[item.fabricId].name : "未关联布料",
      patternName: patternMap[item.patternId] ? patternMap[item.patternId].name : "未关联纸样"
    }));

  return {
    ...pattern,
    coverLabel: pattern.name.slice(0, 1),
    costText: formatCurrency(pattern.cost || 0),
    fitFabricText: (pattern.fitFabricList || []).length ? pattern.fitFabricList.join("、") : "未设置",
    previewImages: [pattern.image].filter(Boolean).concat((pattern.images || []).filter(Boolean)),
    relatedPlans,
    candidatePlans
  };
}

Page({
  data: {
    detail: null,
    planSelectorVisible: false
  },

  onLoad(options) {
    this.patternId = options.id || "";
    this.refreshPage();
  },

  onShow() {
    if (this.patternId) {
      this.refreshPage();
    }
  },

  refreshPage() {
    this.setData({
      detail: buildDetail(this.patternId)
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

  openPlanSelector() {
    this.setData({
      planSelectorVisible: true
    });
  },

  closePlanSelector() {
    this.setData({
      planSelectorVisible: false
    });
  },

  noop() {},

  chooseExistingPlan(event) {
    const planId = event.currentTarget.dataset.id;
    const detail = this.data.detail;
    if (!(planId && detail)) {
      return;
    }
    const state = getState();
    const target = state.plans.find((item) => item._id === planId);
    if (!target) {
      return;
    }
    try {
      upsertPlan({
        ...target,
        patternId: detail._id
      }, planId);
      this.setData({
        planSelectorVisible: false
      });
      this.refreshPage();
      wx.showToast({
        title: "已关联到计划",
        icon: "success"
      });
    } catch (error) {
      wx.showToast({
        title: error.message || "关联失败",
        icon: "none"
      });
    }
  },

  createPlanWithPattern() {
    if (!this.patternId) {
      return;
    }
    getApp().setPendingPageState("plan", {
      createPlanPreset: {
        patternId: this.patternId
      }
    });
    wx.switchTab({
      url: "/pages/plan/index"
    });
  },

  goPatternTab() {
    wx.switchTab({
      url: "/pages/pattern/index"
    });
  }
});
