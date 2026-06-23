const {
  STATUS_FLOW,
  createId,
  formatDate,
  formatDateTime,
  getProgressIndex,
  isInventoryLocked,
  roundToTwo,
  toNumber
} = require("./helpers");

const STORAGE_KEY = "sewingAssistantState";
const UI_PREFS_KEY = "sewingAssistantUIPrefs";

const DEFAULT_CATEGORIES = {
  material: [
    "棉",
    "麻",
    "真丝",
    "针织",
    "牛仔",
    "涤纶",
    "雪纺",
    "羊毛"
  ],
  color: [
    "白",
    "黑",
    "灰",
    "红",
    "粉",
    "蓝",
    "绿",
    "黄",
    "紫",
    "棕",
    "米"
  ],
  patternType: [
    "上衣",
    "裤子",
    "裙子",
    "连衣裙",
    "外套",
    "童装",
    "配饰"
  ]
};

const DEFAULT_QUICK_OPTIONS = {
  fabricShop: [],
  fabricPattern: ["纯色", "条纹", "格纹", "碎花", "波点", "细条纹"],
  fabricThickness: ["轻薄", "中薄", "中等", "中厚", "厚实"],
  fabricElastic: ["无弹", "微弹", "中弹", "高弹"],
  fabricSeason: ["春夏", "春秋", "秋冬", "四季"],
  accessoryCategory: ["拉链", "纽扣", "花边", "松紧带"],
  toolCategory: ["裁剪工具", "整烫工具", "测量工具", "手缝工具", "压线工具"],
  patternSource: ["自绘版", "书籍附带", "杂志改版", "小红叶", "裁缝学苑", "素衣彼时", "沪小鹿"],
  patternSize: ["S", "M", "L", "M-L", "均码"]
};

const LEGACY_QUICK_OPTIONS = {
  fabricShop: ["暖风布行", "慢织物社", "巷口布仓", "线上旗舰店", "小红叶", "裁缝学苑", "素衣彼时", "沪小鹿", "卫兰"],
  patternSourceDeprecated: ["网购电子版", "网购纸质版"]
};

function mapDefaultCategory(type) {
  return DEFAULT_CATEGORIES[type].map((name, index) => ({
    id: `${type}-${index + 1}`,
    name,
    sort: index + 1,
    isDefault: true
  }));
}

function mapDefaultQuickOptions(type) {
  return [...(DEFAULT_QUICK_OPTIONS[type] || [])];
}

function defaultState() {
  return recomputeState({
    session: {
      syncMode: "local",
      loggedIn: false,
      nickName: "游客"
    },
    categories: {
      material: mapDefaultCategory("material"),
      color: mapDefaultCategory("color"),
      patternType: mapDefaultCategory("patternType")
    },
    quickOptions: {
      fabricShop: mapDefaultQuickOptions("fabricShop"),
      fabricPattern: mapDefaultQuickOptions("fabricPattern"),
      fabricThickness: mapDefaultQuickOptions("fabricThickness"),
      fabricElastic: mapDefaultQuickOptions("fabricElastic"),
      fabricSeason: mapDefaultQuickOptions("fabricSeason"),
      accessoryCategory: mapDefaultQuickOptions("accessoryCategory"),
      toolCategory: mapDefaultQuickOptions("toolCategory"),
      patternSource: mapDefaultQuickOptions("patternSource"),
      patternSize: mapDefaultQuickOptions("patternSize")
    },
    fabrics: [
      {
        _id: "fabric-rose-cotton",
        name: "樱雾粉棉布",
        image: "",
        images: [],
        material: "棉",
        color: "粉",
        width: 1.48,
        totalLength: 3.5,
        usedLength: 0,
        remainLength: 3.5,
        unitPrice: 24.57,
        cost: 86,
        shop: "暖风布行",
        pattern: "细条纹",
        thickness: "中薄",
        elastic: "无弹",
        season: "春夏",
        buyDate: "2026-04-08",
        position: "A-01",
        remark: "适合做衬衫、睡裙和轻薄家居服。",
        planCount: 0,
        createTime: "2026-04-08 13:20",
        updateTime: "2026-04-15 10:00"
      },
      {
        _id: "fabric-grey-knit",
        name: "浅灰针织罗纹",
        image: "",
        images: [],
        material: "针织",
        color: "灰",
        width: 1.55,
        totalLength: 2.2,
        usedLength: 0,
        remainLength: 2.2,
        unitPrice: 26.55,
        cost: 58.4,
        shop: "慢织物社",
        pattern: "纯色",
        thickness: "中等",
        elastic: "微弹",
        season: "四季",
        buyDate: "2026-04-10",
        position: "B-03",
        remark: "适合打底上衣和居家长裤。",
        planCount: 0,
        createTime: "2026-04-10 19:10",
        updateTime: "2026-04-14 21:00"
      },
      {
        _id: "fabric-ivory-denim",
        name: "米白薄牛仔",
        image: "",
        images: [],
        material: "牛仔",
        color: "米",
        width: 1.50,
        totalLength: 1.8,
        usedLength: 0,
        remainLength: 1.8,
        unitPrice: 40,
        cost: 72,
        shop: "巷口布仓",
        pattern: "纯色",
        thickness: "中厚",
        elastic: "无弹",
        season: "春秋",
        buyDate: "2026-04-12",
        position: "C-02",
        remark: "适合半裙和轻薄外套。",
        planCount: 0,
        createTime: "2026-04-12 10:16",
        updateTime: "2026-04-14 20:20"
      }
    ],
    patterns: [
      {
        _id: "pattern-shirt",
        name: "法式基础衬衫",
        image: "",
        images: [],
        type: "上衣",
        size: "M",
        cost: 18,
        difficulty: "中等",
        source: "自绘版",
        fitFabricList: [],
        fitFabric: "",
        remark: "适合做落肩基础衬衫。",
        useCount: 0,
        createTime: "2026-04-07 16:20",
        updateTime: "2026-04-15 10:00"
      },
      {
        _id: "pattern-skirt",
        name: "A 字半裙",
        image: "",
        images: [],
        type: "裙子",
        size: "M-L",
        cost: 12,
        difficulty: "简单",
        source: "杂志改版",
        fitFabricList: [],
        fitFabric: "",
        remark: "版型稳定，适合日常通勤款。",
        useCount: 0,
        createTime: "2026-04-11 11:20",
        updateTime: "2026-04-14 20:10"
      }
    ],
    accessories: [
      {
        _id: "acc-zipper",
        name: "隐形拉链",
        category: "拉链",
        stockQty: 4,
        unit: "条",
        unitPrice: 3.5,
        totalPrice: 14,
        position: "辅料盒 A",
        remark: "浅粉和米白各两条。",
        planCount: 0,
        createTime: "2026-04-10 12:00",
        updateTime: "2026-04-15 10:00"
      },
      {
        _id: "acc-button",
        name: "贝壳纽扣",
        category: "纽扣",
        stockQty: 12,
        unit: "颗",
        unitPrice: 0.8,
        totalPrice: 9.6,
        position: "辅料盒 B",
        remark: "适合衬衫和轻薄开衫。",
        planCount: 0,
        createTime: "2026-04-11 19:00",
        updateTime: "2026-04-15 10:00"
      }
    ],
    tools: [
      {
        _id: "tool-scissor",
        name: "布剪",
        category: "裁剪工具",
        quantity: 1,
        position: "工具抽屉",
        status: "可用",
        remark: "裁剪布料专用，不剪纸。",
        planCount: 0,
        createTime: "2026-04-10 09:00",
        updateTime: "2026-04-15 10:00"
      },
      {
        _id: "tool-iron",
        name: "蒸汽熨斗",
        category: "整烫工具",
        quantity: 1,
        position: "熨烫台",
        status: "可用",
        remark: "整烫阶段必备。",
        planCount: 0,
        createTime: "2026-04-10 09:20",
        updateTime: "2026-04-15 10:00"
      }
    ],
    plans: [
      {
        _id: "plan-shirt",
        title: "春日衬衫",
        fabricId: "fabric-rose-cotton",
        patternId: "pattern-shirt",
        accessoryIds: ["acc-button"],
        toolIds: ["tool-scissor", "tool-iron"],
        useLength: 1.8,
        startDate: "2026-04-13",
        endDate: "2026-04-18",
        progress: "已裁剪",
        remark: "领口想做更窄的门襟，袖口保留 1 cm 缝份。",
        finishImage: "",
        createTime: "2026-04-13 21:00",
        updateTime: "2026-04-15 09:10"
      },
      {
        _id: "plan-skirt",
        title: "通勤半裙",
        fabricId: "fabric-ivory-denim",
        patternId: "pattern-skirt",
        accessoryIds: ["acc-zipper"],
        toolIds: ["tool-scissor"],
        useLength: 1.2,
        startDate: "2026-04-16",
        endDate: "2026-04-22",
        progress: "待开始",
        remark: "腰头内里用棉布包边。",
        finishImage: "",
        createTime: "2026-04-14 18:30",
        updateTime: "2026-04-14 18:30"
      }
    ],
    lastUpdatedAt: "2026-04-15 10:00"
  });
}

function normalizeCategoryList(source, type) {
  const fallback = mapDefaultCategory(type);
  if (!Array.isArray(source) || !source.length) {
    return fallback;
  }
  return source.map((item, index) => ({
    id: item.id || createId(type),
    name: `${item.name || ""}`.trim(),
    sort: Number.isFinite(item.sort) ? item.sort : index + 1,
    isDefault: Boolean(item.isDefault)
  })).filter((item) => item.name).sort((left, right) => (
    (left.sort || 0) - (right.sort || 0) || left.name.localeCompare(right.name, "zh-Hans-CN")
  )).map((item, index) => ({
    ...item,
    sort: index + 1
  }));
}

function normalizeQuickOptionList(source, type) {
  const fallback = mapDefaultQuickOptions(type);
  let values = Array.isArray(source) ? source : fallback;
  if (
    type === "fabricShop" &&
    Array.isArray(source) &&
    source.length === LEGACY_QUICK_OPTIONS.fabricShop.length &&
    LEGACY_QUICK_OPTIONS.fabricShop.every((item) => source.includes(item))
  ) {
    values = fallback;
  }
  const normalized = [];
  values.forEach((value) => {
    const text = `${value || ""}`.trim();
    if (!text || normalized.includes(text)) {
      return;
    }
    normalized.push(text);
  });
  if (type === "fabricShop" && Array.isArray(source)) {
    const hasOnlyLegacyDefaults = normalized.length && normalized.every((item) => LEGACY_QUICK_OPTIONS.fabricShop.includes(item));
    if (hasOnlyLegacyDefaults) {
      return [];
    }
  }
  if (type === "patternSource") {
    for (let index = normalized.length - 1; index >= 0; index -= 1) {
      if (LEGACY_QUICK_OPTIONS.patternSourceDeprecated.includes(normalized[index])) {
        normalized.splice(index, 1);
      }
    }
    fallback.forEach((value) => {
      if (!normalized.includes(value)) {
        normalized.push(value);
      }
    });
  }
  return normalized;
}

function normalizeFabric(item) {
  return {
    _id: item._id || createId("fabric"),
    name: `${item.name || ""}`.trim(),
    image: item.image || "",
    images: Array.isArray(item.images) ? item.images.slice(0, 3) : [],
    material: item.material || "",
    color: item.color || "",
    width: roundToTwo(item.width),
    totalLength: roundToTwo(item.totalLength),
    usedLength: roundToTwo(item.usedLength),
    remainLength: roundToTwo(item.remainLength),
    unitPrice: roundToTwo(item.unitPrice),
    cost: roundToTwo(item.cost),
    shop: `${item.shop || ""}`.trim(),
    pattern: `${item.pattern || ""}`.trim(),
    thickness: `${item.thickness || ""}`.trim(),
    elastic: `${item.elastic || ""}`.trim(),
    season: `${item.season || ""}`.trim(),
    buyDate: item.buyDate || "",
    position: `${item.position || ""}`.trim(),
    remark: `${item.remark || ""}`.trim(),
    planCount: Number.isFinite(item.planCount) ? item.planCount : 0,
    createTime: item.createTime || formatDateTime(new Date()),
    updateTime: item.updateTime || formatDateTime(new Date())
  };
}

function normalizePattern(item) {
  let fitFabricList = Array.isArray(item.fitFabricList)
    ? item.fitFabricList.filter(Boolean)
    : `${item.fitFabric || ""}`.split(/[、,，/ ]+/).map((value) => value.trim()).filter(Boolean);
  if (
    item._id === "pattern-shirt" &&
    fitFabricList.length === 3 &&
    ["棉", "麻", "真丝"].every((value) => fitFabricList.includes(value))
  ) {
    fitFabricList = [];
  }
  if (
    item._id === "pattern-skirt" &&
    fitFabricList.length === 3 &&
    ["牛仔", "棉", "麻"].every((value) => fitFabricList.includes(value))
  ) {
    fitFabricList = [];
  }
  return {
    _id: item._id || createId("pattern"),
    name: `${item.name || ""}`.trim(),
    image: item.image || "",
    images: Array.isArray(item.images) ? item.images.slice(0, 3) : [],
    type: item.type || "",
    size: `${item.size || ""}`.trim(),
    cost: roundToTwo(item.cost),
    difficulty: `${item.difficulty || ""}`.trim(),
    source: `${item.source || ""}`.trim(),
    fitFabricList,
    fitFabric: fitFabricList.join("、"),
    position: `${item.position || ""}`.trim(),
    remark: `${item.remark || ""}`.trim(),
    useCount: Number.isFinite(item.useCount) ? item.useCount : 0,
    createTime: item.createTime || formatDateTime(new Date()),
    updateTime: item.updateTime || formatDateTime(new Date())
  };
}

function normalizeAccessory(item) {
  return {
    _id: item._id || createId("acc"),
    name: `${item.name || ""}`.trim(),
    category: `${item.category || ""}`.trim(),
    stockQty: roundToTwo(item.stockQty),
    unit: `${item.unit || ""}`.trim() || "个",
    unitPrice: roundToTwo(item.unitPrice),
    totalPrice: roundToTwo(item.totalPrice),
    position: `${item.position || ""}`.trim(),
    remark: `${item.remark || ""}`.trim(),
    planCount: Number.isFinite(item.planCount) ? item.planCount : 0,
    createTime: item.createTime || formatDateTime(new Date()),
    updateTime: item.updateTime || formatDateTime(new Date())
  };
}

function normalizeTool(item) {
  return {
    _id: item._id || createId("tool"),
    name: `${item.name || ""}`.trim(),
    category: `${item.category || ""}`.trim(),
    quantity: roundToTwo(item.quantity || 1),
    position: `${item.position || ""}`.trim(),
    status: `${item.status || "可用"}`.trim(),
    remark: `${item.remark || ""}`.trim(),
    planCount: Number.isFinite(item.planCount) ? item.planCount : 0,
    createTime: item.createTime || formatDateTime(new Date()),
    updateTime: item.updateTime || formatDateTime(new Date())
  };
}

function normalizePlan(item) {
  const normalizedProgress = STATUS_FLOW.includes(item.progress) ? item.progress : STATUS_FLOW[0];
  return {
    _id: item._id || createId("plan"),
    title: `${item.title || ""}`.trim(),
    fabricId: item.fabricId || "",
    patternId: item.patternId || "",
    accessoryIds: Array.isArray(item.accessoryIds) ? item.accessoryIds : [],
    toolIds: Array.isArray(item.toolIds) ? item.toolIds : [],
    useLength: roundToTwo(item.useLength),
    startDate: item.startDate ? formatDate(item.startDate) : "",
    endDate: item.endDate ? formatDate(item.endDate) : "",
    progress: normalizedProgress,
    remark: `${item.remark || ""}`.trim(),
    insight: `${item.insight || ""}`.trim(),
    finishImage: item.finishImage || "",
    createTime: item.createTime || formatDateTime(new Date()),
    updateTime: item.updateTime || formatDateTime(new Date())
  };
}

function recomputeState(source) {
  const base = source || {};
  const plans = Array.isArray(base.plans) ? base.plans.map(normalizePlan) : [];
  const fabrics = Array.isArray(base.fabrics) ? base.fabrics.map(normalizeFabric) : [];
  const patterns = Array.isArray(base.patterns) ? base.patterns.map(normalizePattern) : [];
  const accessories = Array.isArray(base.accessories) ? base.accessories.map(normalizeAccessory) : [];
  const tools = Array.isArray(base.tools) ? base.tools.map(normalizeTool) : [];
  const categories = {
    material: normalizeCategoryList(base.categories && base.categories.material, "material"),
    color: normalizeCategoryList(base.categories && base.categories.color, "color"),
    patternType: normalizeCategoryList(base.categories && base.categories.patternType, "patternType")
  };
  const quickOptions = {
    fabricShop: normalizeQuickOptionList(base.quickOptions && base.quickOptions.fabricShop, "fabricShop"),
    fabricPattern: normalizeQuickOptionList(base.quickOptions && base.quickOptions.fabricPattern, "fabricPattern"),
    fabricThickness: normalizeQuickOptionList(base.quickOptions && base.quickOptions.fabricThickness, "fabricThickness"),
    fabricElastic: normalizeQuickOptionList(base.quickOptions && base.quickOptions.fabricElastic, "fabricElastic"),
    fabricSeason: normalizeQuickOptionList(base.quickOptions && base.quickOptions.fabricSeason, "fabricSeason"),
    accessoryCategory: normalizeQuickOptionList(base.quickOptions && base.quickOptions.accessoryCategory, "accessoryCategory"),
    toolCategory: normalizeQuickOptionList(base.quickOptions && base.quickOptions.toolCategory, "toolCategory"),
    patternSource: normalizeQuickOptionList(base.quickOptions && base.quickOptions.patternSource, "patternSource"),
    patternSize: normalizeQuickOptionList(base.quickOptions && base.quickOptions.patternSize, "patternSize")
  };

  const usedLengthMap = {};
  const planCountMap = {};
  const patternUseCountMap = {};
  const accessoryPlanCountMap = {};
  const toolPlanCountMap = {};

  plans.forEach((plan) => {
    if (plan.fabricId) {
      planCountMap[plan.fabricId] = (planCountMap[plan.fabricId] || 0) + 1;
      if (isInventoryLocked(plan.progress)) {
        usedLengthMap[plan.fabricId] = roundToTwo((usedLengthMap[plan.fabricId] || 0) + toNumber(plan.useLength));
      }
    }
    if (plan.patternId) {
      patternUseCountMap[plan.patternId] = (patternUseCountMap[plan.patternId] || 0) + 1;
    }
    (plan.accessoryIds || []).forEach((id) => {
      accessoryPlanCountMap[id] = (accessoryPlanCountMap[id] || 0) + 1;
    });
    (plan.toolIds || []).forEach((id) => {
      toolPlanCountMap[id] = (toolPlanCountMap[id] || 0) + 1;
    });
  });

  const nextFabrics = fabrics.map((fabric) => {
    const usedLength = roundToTwo(usedLengthMap[fabric._id] || 0);
    const remainLength = roundToTwo(fabric.totalLength - usedLength);
    return {
      ...fabric,
      usedLength,
      remainLength,
      planCount: planCountMap[fabric._id] || 0
    };
  });

  const nextPatterns = patterns.map((pattern) => ({
    ...pattern,
    useCount: patternUseCountMap[pattern._id] || 0
  }));

  const nextAccessories = accessories.map((item) => ({
    ...item,
    planCount: accessoryPlanCountMap[item._id] || 0
  }));

  const nextTools = tools.map((item) => ({
    ...item,
    planCount: toolPlanCountMap[item._id] || 0
  }));

  return {
    session: {
      syncMode: base.session && base.session.syncMode ? base.session.syncMode : "local",
      loggedIn: Boolean(base.session && base.session.loggedIn),
      nickName: base.session && base.session.nickName ? base.session.nickName : "游客"
    },
    categories,
    quickOptions,
    fabrics: nextFabrics,
    patterns: nextPatterns,
    accessories: nextAccessories,
    tools: nextTools,
    plans,
    lastUpdatedAt: base.lastUpdatedAt || formatDateTime(new Date())
  };
}

function getState() {
  try {
    const raw = wx.getStorageSync(STORAGE_KEY);
    if (!raw) {
      const seeded = defaultState();
      wx.setStorageSync(STORAGE_KEY, seeded);
      return seeded;
    }
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    const merged = recomputeState(parsed);
    wx.setStorageSync(STORAGE_KEY, merged);
    return merged;
  } catch (error) {
    const seeded = defaultState();
    wx.setStorageSync(STORAGE_KEY, seeded);
    return seeded;
  }
}

function saveState(nextState, options) {
  const merged = recomputeState({
    ...nextState,
    lastUpdatedAt: nextState.lastUpdatedAt || formatDateTime(new Date())
  });
  wx.setStorageSync(STORAGE_KEY, merged);
  if (!(options && options.skipCloudSync)) {
    try {
      const { queueCloudStateSync } = require("./cloud");
      queueCloudStateSync(merged);
    } catch (error) {
      // Ignore cloud queue errors and preserve local writes.
    }
  }
  return merged;
}

function updateState(partial) {
  const current = getState();
  return saveState({
    ...current,
    ...partial,
    lastUpdatedAt: formatDateTime(new Date())
  });
}

function replaceState(nextState, options) {
  return saveState(nextState, options);
}

function sortCategoriesByOrder(categories) {
  return categories
    .filter((item) => item.name)
    .sort((left, right) => (left.sort || 0) - (right.sort || 0))
    .map((item, index) => ({
      ...item,
      sort: index + 1
    }));
}

function assertInventoryValid(state) {
  const invalid = state.fabrics.find((fabric) => fabric.remainLength < -0.0001);
  if (invalid) {
    throw new Error(`布料「${invalid.name}」剩余不足，无法保存当前计划。`);
  }
}

function previewState(nextState) {
  const next = recomputeState({
    ...nextState,
    lastUpdatedAt: nextState.lastUpdatedAt || formatDateTime(new Date())
  });
  assertInventoryValid(next);
  return next;
}

function mergeQuickOptionValues(list, values) {
  const next = [...(Array.isArray(list) ? list : [])];
  values.forEach((value) => {
    const text = `${value || ""}`.trim();
    if (!text || next.includes(text)) {
      return;
    }
    next.push(text);
  });
  return next;
}

function upsertFabric(payload, fabricId) {
  const current = getState();
  const record = {
    ...payload,
    _id: fabricId || createId("fabric"),
    updateTime: formatDateTime(new Date())
  };

  const exists = current.fabrics.some((item) => item._id === record._id);
  const fabrics = exists
    ? current.fabrics.map((item) => (item._id === record._id ? { ...item, ...record } : item))
    : [{
        ...record,
        createTime: formatDateTime(new Date())
      }, ...current.fabrics];
  const quickOptions = {
    ...current.quickOptions,
    fabricShop: mergeQuickOptionValues(current.quickOptions.fabricShop, [record.shop]),
    fabricPattern: mergeQuickOptionValues(current.quickOptions.fabricPattern, [record.pattern]),
    fabricThickness: mergeQuickOptionValues(current.quickOptions.fabricThickness, [record.thickness]),
    fabricElastic: mergeQuickOptionValues(current.quickOptions.fabricElastic, [record.elastic]),
    fabricSeason: mergeQuickOptionValues(current.quickOptions.fabricSeason, [record.season])
  };

  return saveState({
    ...current,
    quickOptions,
    fabrics,
    lastUpdatedAt: formatDateTime(new Date())
  });
}

function removeFabric(fabricId) {
  const current = getState();
  if (current.plans.some((plan) => plan.fabricId === fabricId)) {
    throw new Error("已有计划关联该布料，暂不可删除。");
  }
  return saveState({
    ...current,
    fabrics: current.fabrics.filter((item) => item._id !== fabricId),
    lastUpdatedAt: formatDateTime(new Date())
  });
}

function upsertPattern(payload, patternId) {
  const current = getState();
  const record = {
    ...payload,
    _id: patternId || createId("pattern"),
    updateTime: formatDateTime(new Date())
  };
  const exists = current.patterns.some((item) => item._id === record._id);
  const patterns = exists
    ? current.patterns.map((item) => (item._id === record._id ? { ...item, ...record } : item))
    : [{
        ...record,
        createTime: formatDateTime(new Date())
      }, ...current.patterns];
  const categories = [...(current.categories.patternType || [])];
  if (record.type && !categories.some((item) => item.name === record.type)) {
    categories.push({
      id: createId("patternType"),
      name: record.type,
      sort: categories.length + 1,
      isDefault: false
    });
  }
  const quickOptions = {
    ...current.quickOptions,
    patternSource: mergeQuickOptionValues(current.quickOptions.patternSource, [record.source]),
    patternSize: mergeQuickOptionValues(current.quickOptions.patternSize, [record.size])
  };
  return saveState({
    ...current,
    patterns,
    categories: {
      ...current.categories,
      patternType: sortCategoriesByOrder(categories)
    },
    quickOptions,
    lastUpdatedAt: formatDateTime(new Date())
  });
}

function removePattern(patternId) {
  const current = getState();
  if (current.plans.some((plan) => plan.patternId === patternId)) {
    throw new Error("已有计划关联该纸样，暂不可删除。");
  }
  return saveState({
    ...current,
    patterns: current.patterns.filter((item) => item._id !== patternId),
    lastUpdatedAt: formatDateTime(new Date())
  });
}

function upsertAccessory(payload, accessoryId) {
  const current = getState();
  const record = {
    ...payload,
    _id: accessoryId || createId("acc"),
    updateTime: formatDateTime(new Date())
  };
  const exists = current.accessories.some((item) => item._id === record._id);
  const accessories = exists
    ? current.accessories.map((item) => (item._id === record._id ? { ...item, ...record } : item))
    : [{
        ...record,
        createTime: formatDateTime(new Date())
      }, ...current.accessories];
  return saveState({
    ...current,
    accessories,
    quickOptions: {
      ...current.quickOptions,
      accessoryCategory: mergeQuickOptionValues(current.quickOptions.accessoryCategory, [record.category])
    },
    lastUpdatedAt: formatDateTime(new Date())
  });
}

function removeAccessory(accessoryId) {
  const current = getState();
  if (current.plans.some((plan) => (plan.accessoryIds || []).includes(accessoryId))) {
    throw new Error("已有计划关联该辅料，暂不可删除。");
  }
  return saveState({
    ...current,
    accessories: current.accessories.filter((item) => item._id !== accessoryId),
    lastUpdatedAt: formatDateTime(new Date())
  });
}

function upsertTool(payload, toolId) {
  const current = getState();
  const record = {
    ...payload,
    _id: toolId || createId("tool"),
    updateTime: formatDateTime(new Date())
  };
  const exists = current.tools.some((item) => item._id === record._id);
  const tools = exists
    ? current.tools.map((item) => (item._id === record._id ? { ...item, ...record } : item))
    : [{
        ...record,
        createTime: formatDateTime(new Date())
      }, ...current.tools];
  return saveState({
    ...current,
    tools,
    quickOptions: {
      ...current.quickOptions,
      toolCategory: mergeQuickOptionValues(current.quickOptions.toolCategory, [record.category])
    },
    lastUpdatedAt: formatDateTime(new Date())
  });
}

function removeTool(toolId) {
  const current = getState();
  if (current.plans.some((plan) => (plan.toolIds || []).includes(toolId))) {
    throw new Error("已有计划关联该工具，暂不可删除。");
  }
  return saveState({
    ...current,
    tools: current.tools.filter((item) => item._id !== toolId),
    lastUpdatedAt: formatDateTime(new Date())
  });
}

function upsertPlan(payload, planId) {
  const current = getState();
  const record = {
    ...payload,
    _id: planId || createId("plan"),
    updateTime: formatDateTime(new Date())
  };
  const exists = current.plans.some((item) => item._id === record._id);
  const plans = exists
    ? current.plans.map((item) => (item._id === record._id ? { ...item, ...record } : item))
    : [{
        ...record,
        createTime: formatDateTime(new Date())
      }, ...current.plans];

  const next = previewState({
    ...current,
    plans,
    lastUpdatedAt: formatDateTime(new Date())
  });
  wx.setStorageSync(STORAGE_KEY, next);
  return next;
}

function updatePlanProgress(planId, nextProgress) {
  const current = getState();
  const plans = current.plans.map((item) => (
    item._id === planId
      ? {
          ...item,
          progress: nextProgress,
          updateTime: formatDateTime(new Date())
        }
      : item
  ));
  const next = previewState({
    ...current,
    plans,
    lastUpdatedAt: formatDateTime(new Date())
  });
  wx.setStorageSync(STORAGE_KEY, next);
  return next;
}

function removePlan(planId) {
  const current = getState();
  return saveState({
    ...current,
    plans: current.plans.filter((item) => item._id !== planId),
    lastUpdatedAt: formatDateTime(new Date())
  });
}

function saveCategory(type, payload, categoryId) {
  const current = getState();
  const currentList = current.categories[type] || [];
  const name = `${payload.name || ""}`.trim();
  if (!name) {
    throw new Error("分类名称不能为空。");
  }
  const duplicated = currentList.some((item) => item.name === name && item.id !== categoryId);
  if (duplicated) {
    throw new Error("分类名称不能重复。");
  }

  const exists = currentList.some((item) => item.id === categoryId);
  const categories = exists
    ? currentList.map((item) => (item.id === categoryId ? { ...item, name } : item))
    : currentList.concat({
        id: createId(type),
        name,
        sort: currentList.length + 1,
        isDefault: false
      });

  return saveState({
    ...current,
    categories: {
      ...current.categories,
      [type]: sortCategoriesByOrder(categories)
    },
    lastUpdatedAt: formatDateTime(new Date())
  });
}

function removeCategory(type, categoryId) {
  const current = getState();
  const category = (current.categories[type] || []).find((item) => item.id === categoryId);
  if (!category) {
    throw new Error("分类不存在。");
  }

  const isUsed = type === "material"
    ? current.fabrics.some((item) => item.material === category.name)
    : type === "color"
      ? current.fabrics.some((item) => item.color === category.name)
      : current.patterns.some((item) => item.type === category.name);

  if (isUsed) {
    throw new Error("该分类已被使用，无法删除。");
  }

  return saveState({
    ...current,
    categories: {
      ...current.categories,
      [type]: sortCategoriesByOrder((current.categories[type] || []).filter((item) => item.id !== categoryId))
    },
    lastUpdatedAt: formatDateTime(new Date())
  });
}

function moveCategory(type, categoryId, direction) {
  const current = getState();
  const currentList = sortCategoriesByOrder([...(current.categories[type] || [])]);
  const index = currentList.findIndex((item) => item.id === categoryId);
  if (index < 0) {
    return current;
  }

  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= currentList.length) {
    return current;
  }

  const swapped = [...currentList];
  const temp = swapped[index];
  swapped[index] = swapped[targetIndex];
  swapped[targetIndex] = temp;

  return saveState({
    ...current,
    categories: {
      ...current.categories,
      [type]: sortCategoriesByOrder(swapped)
    },
    lastUpdatedAt: formatDateTime(new Date())
  });
}

function resetData() {
  const seeded = defaultState();
  wx.setStorageSync(STORAGE_KEY, seeded);
  return seeded;
}

function clearCurrentData() {
  const current = getState();
  return saveState({
    ...current,
    fabrics: [],
    patterns: [],
    accessories: [],
    tools: [],
    plans: [],
    lastUpdatedAt: formatDateTime(new Date())
  });
}

function exportState() {
  return JSON.stringify(getState(), null, 2);
}

function getReferenceMaps(state) {
  const current = state || getState();
  return {
    fabricMap: current.fabrics.reduce((result, item) => {
      result[item._id] = item;
      return result;
    }, {}),
    patternMap: current.patterns.reduce((result, item) => {
      result[item._id] = item;
      return result;
    }, {}),
    accessoryMap: current.accessories.reduce((result, item) => {
      result[item._id] = item;
      return result;
    }, {}),
    toolMap: current.tools.reduce((result, item) => {
      result[item._id] = item;
      return result;
    }, {})
  };
}

function getCategoryNames(type) {
  const current = getState();
  return sortCategoriesByOrder([...(current.categories[type] || [])]).map((item) => item.name);
}

function getQuickOptions(key) {
  const current = getState();
  return [...(current.quickOptions[key] || [])];
}

function getUiPrefs(pageKey, defaults) {
  try {
    const raw = wx.getStorageSync(UI_PREFS_KEY);
    const parsed = raw ? (typeof raw === "string" ? JSON.parse(raw) : raw) : {};
    return {
      ...(defaults || {}),
      ...(parsed[pageKey] || {})
    };
  } catch (error) {
    return { ...(defaults || {}) };
  }
}

function saveUiPrefs(pageKey, value) {
  let parsed = {};
  try {
    const raw = wx.getStorageSync(UI_PREFS_KEY);
    parsed = raw ? (typeof raw === "string" ? JSON.parse(raw) : raw) : {};
  } catch (error) {
    parsed = {};
  }

  const next = {
    ...parsed,
    [pageKey]: {
      ...(parsed[pageKey] || {}),
      ...value
    }
  };
  wx.setStorageSync(UI_PREFS_KEY, next);
  return next[pageKey];
}

function saveQuickOption(key, payload, currentName) {
  const current = getState();
  const nextName = `${payload.name || ""}`.trim();
  if (!nextName) {
    throw new Error("常用项名称不能为空。");
  }

  const currentList = [...(current.quickOptions[key] || [])];
  const duplicated = currentList.some((item) => item === nextName && item !== currentName);
  if (duplicated) {
    throw new Error("常用项名称不能重复。");
  }

  const nextList = currentName
    ? currentList.map((item) => (item === currentName ? nextName : item))
    : currentList.concat(nextName);

  return saveState({
    ...current,
    quickOptions: {
      ...current.quickOptions,
      [key]: normalizeQuickOptionList(nextList, key)
    },
    lastUpdatedAt: formatDateTime(new Date())
  });
}

function removeQuickOption(key, name) {
  const current = getState();
  return saveState({
    ...current,
    quickOptions: {
      ...current.quickOptions,
      [key]: normalizeQuickOptionList((current.quickOptions[key] || []).filter((item) => item !== name), key)
    },
    lastUpdatedAt: formatDateTime(new Date())
  });
}

function moveQuickOption(key, name, direction) {
  const current = getState();
  const currentList = [...(current.quickOptions[key] || [])];
  const index = currentList.findIndex((item) => item === name);
  if (index < 0) {
    return current;
  }
  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= currentList.length) {
    return current;
  }
  const swapped = [...currentList];
  const temp = swapped[index];
  swapped[index] = swapped[targetIndex];
  swapped[targetIndex] = temp;
  return saveState({
    ...current,
    quickOptions: {
      ...current.quickOptions,
      [key]: normalizeQuickOptionList(swapped, key)
    },
    lastUpdatedAt: formatDateTime(new Date())
  });
}

module.exports = {
  STATUS_FLOW,
  defaultState,
  exportState,
  getCategoryNames,
  getQuickOptions,
  getReferenceMaps,
  getState,
  getUiPrefs,
  moveQuickOption,
  moveCategory,
  removeCategory,
  removeAccessory,
  removeFabric,
  removePattern,
  removePlan,
  removeTool,
  removeQuickOption,
  replaceState,
  clearCurrentData,
  resetData,
  saveCategory,
  saveQuickOption,
  saveUiPrefs,
  saveState,
  updatePlanProgress,
  updateState,
  upsertAccessory,
  upsertFabric,
  upsertPattern,
  upsertPlan,
  upsertTool
};
