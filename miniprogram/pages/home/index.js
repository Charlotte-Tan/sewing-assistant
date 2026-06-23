const { getState, getReferenceMaps } = require("../../services/storage");
const { formatCurrency, formatLength, isOverdue, roundToTwo } = require("../../services/helpers");

function sortByTime(list) {
  return [...list].sort((left, right) => `${right.updateTime || right.createTime || ""}`.localeCompare(`${left.updateTime || left.createTime || ""}`));
}

function buildStats(state) {
  const totalLength = state.fabrics.reduce((sum, item) => sum + item.totalLength, 0);
  const remainLength = state.fabrics.reduce((sum, item) => sum + item.remainLength, 0);
  const totalCost = state.fabrics.reduce((sum, item) => sum + item.cost, 0);
  const patternTotalCost = state.patterns.reduce((sum, item) => sum + (item.cost || 0), 0);
  const totalPlanCount = state.plans.length;
  const activePlanCount = state.plans.filter((item) => item.progress !== "已完成").length;
  const donePlanCount = state.plans.filter((item) => item.progress === "已完成").length;
  const patternUseCount = state.patterns.reduce((sum, item) => sum + item.useCount, 0);

  return [
    {
      label: "布料总长度",
      value: roundToTwo(totalLength).toFixed(2),
      unit: "m",
      meta: "库存总量",
      target: "fabric"
    },
    {
      label: "布料剩余长度",
      value: roundToTwo(remainLength).toFixed(2),
      unit: "m",
      meta: "自动扣减",
      target: "fabric"
    },
    {
      label: "布料总成本",
      value: roundToTwo(totalCost).toFixed(2),
      unit: "元",
      meta: "采购投入",
      target: "fabric"
    },
    {
      label: "纸样总成本",
      value: roundToTwo(patternTotalCost).toFixed(2),
      unit: "元",
      meta: `共 ${state.patterns.length} 份 | 使用 ${patternUseCount} 次`,
      target: "pattern"
    },
    {
      label: "计划总数",
      value: `${totalPlanCount}`,
      unit: "",
      meta: `进行中 ${activePlanCount} 个`,
      target: "plan"
    },
    {
      label: "成品归档",
      value: `${donePlanCount}`,
      unit: "",
      meta: "已完成作品",
      target: "archive"
    }
  ];
}

function buildDistributionCard(title, items, key, weightKey) {
  const grouped = {};
  items.forEach((item) => {
    const name = item[key] || "未分类";
    grouped[name] = roundToTwo((grouped[name] || 0) + (item[weightKey] || 1));
  });

  const rows = Object.keys(grouped)
    .map((name) => ({ name, value: grouped[name] }))
    .sort((left, right) => right.value - left.value)
    .slice(0, 5);

  const maxValue = rows.length ? rows[0].value : 0;
  return {
    title,
    target: key === "type" ? "pattern" : "fabric",
    rows: rows.map((row) => ({
      ...row,
      valueText: weightKey === "totalLength" ? `${row.value.toFixed(2)} m` : `${row.value} 个`,
      width: maxValue ? Math.max(18, Math.round(row.value / maxValue * 100)) : 0
    }))
  };
}

function buildActivePlans(state) {
  const { fabricMap, patternMap } = getReferenceMaps(state);
  return state.plans
    .filter((item) => item.progress !== "已完成")
    .sort((left, right) => `${left.endDate || ""}`.localeCompare(`${right.endDate || ""}`))
    .slice(0, 5)
    .map((item) => ({
      ...item,
      fabricName: fabricMap[item.fabricId] ? fabricMap[item.fabricId].name : "未关联布料",
      patternName: patternMap[item.patternId] ? patternMap[item.patternId].name : "未关联纸样",
      useLengthText: formatLength(item.useLength),
      overdue: isOverdue(item.endDate, item.progress)
    }));
}

function decorateRecentFabrics(fabrics) {
  return sortByTime(fabrics).slice(0, 3).map((item) => ({
    ...item,
    remainText: formatLength(item.remainLength),
    coverLabel: item.name.slice(0, 1)
  }));
}

function decorateRecentPatterns(patterns) {
  return sortByTime(patterns).slice(0, 3).map((item) => ({
    ...item,
    costText: formatCurrency(item.cost || 0),
    coverLabel: item.name.slice(0, 1)
  }));
}

function buildHomeFocus(state) {
  const overduePlans = state.plans
    .filter((item) => isOverdue(item.endDate, item.progress))
    .sort((left, right) => `${left.endDate || ""}`.localeCompare(`${right.endDate || ""}`));
  const lowStockFabrics = state.fabrics.filter((item) => item.remainLength > 0 && item.remainLength < 0.2);
  const waitingPlans = state.plans.filter((item) => item.progress === "待开始");
  const ironingPlans = state.plans.filter((item) => item.progress === "整烫中");

  const items = [];
  if (overduePlans.length) {
    items.push({
      title: `有 ${overduePlans.length} 个计划已逾期`,
      desc: `优先处理「${overduePlans[0].title}」并确认截止日期。`,
      target: "plan"
    });
  }
  if (lowStockFabrics.length) {
    items.push({
      title: `有 ${lowStockFabrics.length} 种布料接近低库存`,
      desc: `先核对「${lowStockFabrics[0].name}」是否还够下一步裁剪。`,
      target: "fabric"
    });
  }
  if (ironingPlans.length) {
    items.push({
      title: `有 ${ironingPlans.length} 个作品接近完成`,
      desc: `整烫完成后就能进入成品归档。`,
      target: "plan"
    });
  }
  if (!items.length && waitingPlans.length) {
    items.push({
      title: `有 ${waitingPlans.length} 个计划待开始`,
      desc: `先从「${waitingPlans[0].title}」开工，减少长期搁置。`,
      target: "plan"
    });
  }
  if (!items.length) {
    items.push({
      title: "当前库存与计划状态稳定",
      desc: "可以继续录入新物料，或者推进正在进行中的作品。",
      target: "none"
    });
  }
  return items.slice(0, 3);
}

function buildFinishedProducts(state) {
  const { fabricMap, patternMap } = getReferenceMaps(state);
  return state.plans
    .filter((item) => item.progress === "已完成")
    .sort((left, right) => `${right.updateTime || right.createTime || ""}`.localeCompare(`${left.updateTime || left.createTime || ""}`))
    .slice(0, 3)
    .map((item) => ({
      ...item,
      fabricName: fabricMap[item.fabricId] ? fabricMap[item.fabricId].name : "未关联布料",
      patternName: patternMap[item.patternId] ? patternMap[item.patternId].name : "未关联纸样",
      insightText: item.insight || item.remark || "待补充缝纫心得",
      coverLabel: item.title.slice(0, 1)
    }));
}

Page({
  data: {
    stats: [],
    distributions: {},
    distributionTabs: [
      { key: "material", label: "布料材质" },
      { key: "patternType", label: "纸样类型" },
      { key: "color", label: "布料颜色" }
    ],
    distributionKey: "material",
    currentDistribution: null,
    activePlans: [],
    activePlanIndex: 0,
    currentActivePlan: null,
    finishedProducts: [],
    finishedProductIndex: 0,
    currentFinishedProduct: null,
    recentFabrics: [],
    recentPatterns: [],
    focusItems: [],
    syncModeText: "管理布料、纸样与缝纫计划。"
  },

  onCloudStateReady() {
    this.onShow();
  },

  onShow() {
    const state = getState();
    const app = getApp();
    const activePlans = buildActivePlans(state);
    const finishedProducts = buildFinishedProducts(state);
    const recentFabrics = decorateRecentFabrics(state.fabrics);
    const recentPatterns = decorateRecentPatterns(state.patterns);
    const distributions = {
      material: buildDistributionCard("布料材质占比", state.fabrics, "material", "totalLength"),
      patternType: buildDistributionCard("纸样类型占比", state.patterns, "type", "useCount"),
      color: buildDistributionCard("布料颜色占比", state.fabrics, "color", "totalLength")
    };
    const distributionKey = distributions[this.data.distributionKey] ? this.data.distributionKey : "material";
    const activePlanIndex = Math.min(this.data.activePlanIndex, Math.max(activePlans.length - 1, 0));
    const finishedProductIndex = Math.min(this.data.finishedProductIndex, Math.max(finishedProducts.length - 1, 0));
    this.setData({
      focusItems: buildHomeFocus(state),
      stats: buildStats(state),
      distributions,
      distributionKey,
      currentDistribution: distributions[distributionKey] || null,
      activePlans,
      activePlanIndex,
      currentActivePlan: activePlans[activePlanIndex] || null,
      finishedProducts,
      finishedProductIndex,
      currentFinishedProduct: finishedProducts[finishedProductIndex] || null,
      recentFabrics,
      recentPatterns,
      syncModeText: "管理布料、纸样与缝纫计划。"
    });
  },

  goSettings() {
    wx.navigateTo({
      url: "/pages/settings/index"
    });
  },

  goPlanTab() {
    wx.switchTab({
      url: "/pages/plan/index"
    });
  },

  openPlanDetail(event) {
    const { id } = event.currentTarget.dataset;
    if (!id) {
      this.goPlanTab();
      return;
    }
    wx.navigateTo({
      url: `/pages/plan-detail/index?id=${id}`
    });
  },

  quickCreateFabric() {
    getApp().setPendingQuickAction("add-fabric");
    wx.switchTab({
      url: "/pages/fabric/index"
    });
  },

  quickCreatePattern() {
    getApp().setPendingQuickAction("add-pattern");
    wx.switchTab({
      url: "/pages/pattern/index"
    });
  },

  quickCreatePlan() {
    getApp().setPendingQuickAction("add-plan");
    wx.switchTab({
      url: "/pages/plan/index"
    });
  },

  openStatTarget(event) {
    const target = event.currentTarget.dataset.target;
    if (target === "fabric") {
      wx.switchTab({ url: "/pages/fabric/index" });
      return;
    }
    if (target === "pattern") {
      wx.switchTab({ url: "/pages/pattern/index" });
      return;
    }
    if (target === "plan") {
      this.goPlanTab();
      return;
    }
    if (target === "archive") {
      getApp().setPendingPageState("plan", {
        filter: {
          progressIndex: 5
        }
      });
      wx.switchTab({ url: "/pages/plan/index" });
    }
  },

  openResources() {
    wx.navigateTo({
      url: "/pages/resources/index"
    });
  },

  handleFocusTap(event) {
    const target = event.currentTarget.dataset.target;
    if (target === "plan") {
      this.goPlanTab();
      return;
    }
    if (target === "fabric") {
      wx.switchTab({
        url: "/pages/fabric/index"
      });
    }
  },

  openDistributionTarget(event) {
    const target = event.currentTarget.dataset.target;
    if (target === "pattern") {
      wx.switchTab({ url: "/pages/pattern/index" });
      return;
    }
    wx.switchTab({ url: "/pages/fabric/index" });
  },

  openRecentFabric() {
    if (!(this.data.recentFabrics && this.data.recentFabrics.length)) {
      wx.switchTab({
        url: "/pages/fabric/index"
      });
      return;
    }
    wx.switchTab({
      url: "/pages/fabric/index"
    });
  },

  openRecentPattern() {
    if (!(this.data.recentPatterns && this.data.recentPatterns.length)) {
      wx.switchTab({
        url: "/pages/pattern/index"
      });
      return;
    }
    wx.switchTab({
      url: "/pages/pattern/index"
    });
  },

  prevActivePlan() {
    if (this.data.activePlanIndex <= 0) {
      return;
    }
    const activePlanIndex = this.data.activePlanIndex - 1;
    this.setData({
      activePlanIndex,
      currentActivePlan: this.data.activePlans[activePlanIndex] || null
    });
  },

  nextActivePlan() {
    if (this.data.activePlanIndex >= this.data.activePlans.length - 1) {
      return;
    }
    const activePlanIndex = this.data.activePlanIndex + 1;
    this.setData({
      activePlanIndex,
      currentActivePlan: this.data.activePlans[activePlanIndex] || null
    });
  },

  prevFinishedProduct() {
    if (this.data.finishedProductIndex <= 0) {
      return;
    }
    const finishedProductIndex = this.data.finishedProductIndex - 1;
    this.setData({
      finishedProductIndex,
      currentFinishedProduct: this.data.finishedProducts[finishedProductIndex] || null
    });
  },

  nextFinishedProduct() {
    if (this.data.finishedProductIndex >= this.data.finishedProducts.length - 1) {
      return;
    }
    const finishedProductIndex = this.data.finishedProductIndex + 1;
    this.setData({
      finishedProductIndex,
      currentFinishedProduct: this.data.finishedProducts[finishedProductIndex] || null
    });
  },

  chooseDistribution(event) {
    const key = event.currentTarget.dataset.key;
    if (!key || !this.data.distributions[key]) {
      return;
    }
    this.setData({
      distributionKey: key,
      currentDistribution: this.data.distributions[key] || null
    });
  }
});
