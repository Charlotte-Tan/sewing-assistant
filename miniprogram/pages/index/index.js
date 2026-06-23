const { getState } = require("../../services/storage");

function buildOverview(state) {
  const measurementKeys = Object.keys(state.measurements || {}).filter((key) => key !== "profileName");
  const completedMeasurements = measurementKeys.filter((key) => state.measurements[key]).length;
  const projects = state.projects || [];
  const activeProjects = projects.filter((item) => item.status !== "完成").length;
  const doneProjects = projects.filter((item) => item.status === "完成").length;

  return {
    completedMeasurements,
    measurementTarget: measurementKeys.length,
    activeProjects,
    doneProjects
  };
}

function buildSuggestions(state, overview) {
  const suggestions = [];
  if (overview.completedMeasurements < overview.measurementTarget) {
    suggestions.push("先补齐基础尺寸，后续打版和布料估算会更稳定。");
  }
  if (!state.projects.length) {
    suggestions.push("新增第一个缝纫项目，把灵感、面料和制作阶段记录下来。");
  }
  if (state.projects.some((item) => item.status === "裁剪")) {
    suggestions.push("已有项目停留在裁剪阶段，建议核对缝份与门幅后继续推进。");
  }
  if (!suggestions.length) {
    suggestions.push("当前资料比较完整，可以进入更细化的打版和工艺整理。");
  }
  return suggestions;
}

Page({
  data: {
    overview: {
      completedMeasurements: 0,
      measurementTarget: 8,
      activeProjects: 0,
      doneProjects: 0
    },
    suggestions: [],
    lastUpdatedAt: ""
  },

  onShow() {
    const state = getState();
    const overview = buildOverview(state);
    this.setData({
      overview,
      suggestions: buildSuggestions(state, overview),
      lastUpdatedAt: state.lastUpdatedAt
    });
  },

  goMeasurements() {
    wx.switchTab({ url: "/pages/measurements/index" });
  },

  goProjects() {
    wx.switchTab({ url: "/pages/projects/index" });
  },

  goTools() {
    wx.switchTab({ url: "/pages/tools/index" });
  }
});

