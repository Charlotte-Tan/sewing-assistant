const {
  STATUS_FLOW,
  getReferenceMaps,
  getState,
  updatePlanProgress
} = require("../../services/storage");
const {
  formatCurrency,
  formatLength,
  getProgressIndex,
  isOverdue,
  roundToTwo
} = require("../../services/helpers");
const { resolvePreviewUrls } = require("../../services/cloud");

function buildProgressTrack(progress) {
  const currentIndex = getProgressIndex(progress);
  return STATUS_FLOW.map((item, index) => ({
    name: item,
    active: index <= currentIndex,
    current: index === currentIndex
  }));
}

function buildDeadlineHint(endDate, progress) {
  if (!endDate) {
    return "未设置截止日期";
  }
  if (progress === "已完成") {
    return `已在 ${endDate} 完成归档`;
  }
  const deadline = new Date(`${endDate}T23:59:59`);
  if (Number.isNaN(deadline.getTime())) {
    return "截止日期格式异常";
  }
  const diffDays = Math.ceil((deadline.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
  if (diffDays < 0) {
    return `已逾期 ${Math.abs(diffDays)} 天`;
  }
  if (diffDays === 0) {
    return "今天截止";
  }
  return `距离截止还有 ${diffDays} 天`;
}

function buildCostCards(plan, fabric, pattern, accessories) {
  const fabricUnitPrice = fabric
    ? roundToTwo(fabric.unitPrice || (fabric.totalLength ? fabric.cost / fabric.totalLength : 0))
    : 0;
  const fabricCost = fabric ? roundToTwo(fabricUnitPrice * plan.useLength) : 0;
  const patternCost = pattern ? roundToTwo(pattern.cost || 0) : 0;
  const accessoryCost = roundToTwo(accessories.reduce((sum, item) => sum + (item.unitPrice || 0), 0));
  const totalCost = roundToTwo(fabricCost + patternCost + accessoryCost);

  return {
    totalCost,
    cards: [
      {
        label: "布料估算",
        value: fabricCost.toFixed(2),
        unit: "元",
        meta: fabric ? `${formatLength(plan.useLength)} × ${formatCurrency(fabricUnitPrice)}/m` : "未关联布料"
      },
      {
        label: "纸样参考",
        value: patternCost.toFixed(2),
        unit: "元",
        meta: pattern ? "按当前纸样成本计入" : "未关联纸样"
      },
      {
        label: "辅料参考",
        value: accessoryCost.toFixed(2),
        unit: "元",
        meta: accessories.length ? `已选 ${accessories.length} 项，按单件估算` : "未关联辅料"
      },
      {
        label: "预计总成本",
        value: totalCost.toFixed(2),
        unit: "元",
        meta: "布料 + 纸样 + 辅料"
      }
    ]
  };
}

function decorateFabricCard(fabric, plan) {
  if (!fabric) {
    return null;
  }
  const unitPrice = roundToTwo(fabric.unitPrice || (fabric.totalLength ? fabric.cost / fabric.totalLength : 0));
  return {
    _id: fabric._id,
    name: fabric.name,
    image: fabric.image,
    coverLabel: fabric.name.slice(0, 1),
    meta: `${fabric.material || "未设置材质"} ｜ ${fabric.color || "未设置颜色"}`,
    remainText: formatLength(fabric.remainLength),
    widthText: fabric.width ? `${roundToTwo(fabric.width).toFixed(2)} m` : "未填写",
    positionText: fabric.position || "未填写",
    shopText: fabric.shop || "未填写",
    unitPriceText: formatCurrency(unitPrice),
    useCostText: formatCurrency(roundToTwo(unitPrice * plan.useLength)),
    lockText: getProgressIndex(plan.progress) >= 1 ? "当前阶段已锁定库存" : "进入已裁剪后才会扣减库存"
  };
}

function decoratePatternCard(pattern) {
  if (!pattern) {
    return null;
  }
  return {
    _id: pattern._id,
    name: pattern.name,
    image: pattern.image,
    coverLabel: pattern.name.slice(0, 1),
    meta: `${pattern.type || "未分类"} ｜ ${pattern.size || "未填写尺码"}`,
    sourceText: pattern.source || "未填写",
    difficultyText: pattern.difficulty || "未设置",
    fitFabricText: pattern.fitFabric || "未设置",
    costText: formatCurrency(pattern.cost || 0),
    useCountText: `${pattern.useCount || 0} 次`
  };
}

function decorateAccessoryList(accessories) {
  return accessories.map((item) => ({
    _id: item._id,
    title: item.name,
    meta: `${item.category || "未分类"} ｜ 库存 ${item.stockQty || 0}${item.unit || ""}`,
    extra: `单价 ${formatCurrency(item.unitPrice || 0)} ｜ 存放 ${item.position || "未填写"}`
  }));
}

function decorateToolList(tools) {
  return tools.map((item) => ({
    _id: item._id,
    title: item.name,
    meta: `${item.category || "未分类"} ｜ ${item.status || "状态未知"}`,
    extra: `数量 ${item.quantity || 0} ｜ 存放 ${item.position || "未填写"}`
  }));
}

function buildQuickStats(plan, accessories, tools, totalCost) {
  return [
    {
      label: "计划用料",
      value: roundToTwo(plan.useLength).toFixed(2),
      unit: "m",
      meta: "当前预估主布用量"
    },
    {
      label: "预计总成本",
      value: totalCost.toFixed(2),
      unit: "元",
      meta: "布料 + 纸样 + 辅料"
    },
    {
      label: "关联辅料",
      value: `${accessories.length}`,
      unit: "项",
      meta: accessories.length ? accessories.map((item) => item.name).slice(0, 2).join("、") : "未关联辅料"
    },
    {
      label: "关联工具",
      value: `${tools.length}`,
      unit: "项",
      meta: tools.length ? tools.map((item) => item.name).slice(0, 2).join("、") : "未关联工具"
    }
  ];
}

function buildDetail(planId) {
  const state = getState();
  const { fabricMap, patternMap, accessoryMap, toolMap } = getReferenceMaps(state);
  const plan = state.plans.find((item) => item._id === planId);
  if (!plan) {
    return null;
  }

  const fabric = fabricMap[plan.fabricId];
  const pattern = patternMap[plan.patternId];
  const accessories = (plan.accessoryIds || []).map((id) => accessoryMap[id]).filter(Boolean);
  const tools = (plan.toolIds || []).map((id) => toolMap[id]).filter(Boolean);
  const progressIndex = getProgressIndex(plan.progress);
  const costSummary = buildCostCards(plan, fabric, pattern, accessories);

  return {
    id: plan._id,
    title: plan.title,
    progress: plan.progress,
    progressIndex,
    progressTrack: buildProgressTrack(plan.progress),
    overdue: isOverdue(plan.endDate, plan.progress),
    canStepBack: progressIndex > 0,
    canStepNext: progressIndex < STATUS_FLOW.length - 1,
    progressHint: progressIndex >= 1
      ? "当前进度已锁定布料库存；回退到“待开始”会自动恢复库存。"
      : "推进到“已裁剪”时会自动扣减布料库存。",
    fabricName: fabric ? fabric.name : "未关联布料",
    patternName: pattern ? pattern.name : "未关联纸样",
    startDate: plan.startDate || "未设置",
    endDate: plan.endDate || "未设置",
    deadlineHint: buildDeadlineHint(plan.endDate, plan.progress),
    useLengthText: formatLength(plan.useLength),
    updateTime: plan.updateTime || plan.createTime || "",
    remark: plan.remark || "",
    insight: plan.insight || "",
    finishImage: plan.finishImage || "",
    quickStats: buildQuickStats(plan, accessories, tools, costSummary.totalCost),
    fabricCard: decorateFabricCard(fabric, plan),
    patternCard: decoratePatternCard(pattern),
    accessoryList: decorateAccessoryList(accessories),
    toolList: decorateToolList(tools),
    costCards: costSummary.cards,
    fabricPreviewImages: fabric ? [fabric.image].filter(Boolean).concat((fabric.images || []).filter(Boolean)) : [],
    patternPreviewImages: pattern ? [pattern.image].filter(Boolean).concat((pattern.images || []).filter(Boolean)) : [],
    finishPreviewImages: [plan.finishImage].filter(Boolean)
  };
}

Page({
  data: {
    detail: null
  },

  onLoad(options) {
    this.planId = options.id || "";
    this.refreshPage();
  },

  onShow() {
    if (this.planId) {
      this.refreshPage();
    }
  },

  refreshPage() {
    this.setData({
      detail: buildDetail(this.planId)
    });
  },

  goPlanTab() {
    wx.switchTab({
      url: "/pages/plan/index"
    });
  },

  openPlanEditor() {
    if (!this.planId) {
      return;
    }
    getApp().setPendingPageState("plan", {
      editPlanId: this.planId
    });
    wx.switchTab({
      url: "/pages/plan/index"
    });
  },

  openResources() {
    wx.navigateTo({
      url: "/pages/resources/index"
    });
  },

  openFabricTab() {
    const detail = this.data.detail;
    if (!(detail && detail.fabricCard && detail.fabricCard._id)) {
      wx.switchTab({
        url: "/pages/fabric/index"
      });
      return;
    }
    wx.navigateTo({
      url: `/pages/fabric-detail/index?id=${detail.fabricCard._id}`
    });
  },

  openPatternTab() {
    const detail = this.data.detail;
    if (!(detail && detail.patternCard && detail.patternCard._id)) {
      wx.switchTab({
        url: "/pages/pattern/index"
      });
      return;
    }
    wx.navigateTo({
      url: `/pages/pattern-detail/index?id=${detail.patternCard._id}`
    });
  },

  stepProgress(event) {
    const { direction } = event.currentTarget.dataset;
    const detail = this.data.detail;
    if (!detail) {
      return;
    }
    const nextIndex = direction === "back" ? detail.progressIndex - 1 : detail.progressIndex + 1;
    if (nextIndex < 0 || nextIndex >= STATUS_FLOW.length) {
      return;
    }
    try {
      updatePlanProgress(detail.id, STATUS_FLOW[nextIndex]);
      this.refreshPage();
      wx.showToast({
        title: "进度已更新",
        icon: "success"
      });
    } catch (error) {
      wx.showToast({
        title: error.message || "更新失败",
        icon: "none"
      });
    }
  },

  async previewFabricImage() {
    const detail = this.data.detail;
    if (!detail || !detail.fabricPreviewImages.length) {
      return;
    }
    const urls = await resolvePreviewUrls(detail.fabricPreviewImages);
    wx.previewImage({
      current: urls[0],
      urls
    });
  },

  async previewPatternImage() {
    const detail = this.data.detail;
    if (!detail || !detail.patternPreviewImages.length) {
      return;
    }
    const urls = await resolvePreviewUrls(detail.patternPreviewImages);
    wx.previewImage({
      current: urls[0],
      urls
    });
  },

  async previewFinishImage() {
    const detail = this.data.detail;
    if (!detail || !detail.finishPreviewImages.length) {
      return;
    }
    const urls = await resolvePreviewUrls(detail.finishPreviewImages);
    wx.previewImage({
      current: urls[0],
      urls
    });
  }
});
