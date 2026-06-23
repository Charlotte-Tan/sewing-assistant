const { getState, updateState } = require("../../services/storage");
const { toNumber, roundToOne } = require("../../services/helpers");

const FIELD_META = [
  { key: "profileName", label: "档案名称", placeholder: "例如：我自己 / 妈妈 / 常用版型", hint: "当前版本先维护一个活动档案。" },
  { key: "height", label: "身高（cm）", placeholder: "165", hint: "用于整体比例判断。" },
  { key: "bust", label: "胸围（cm）", placeholder: "88", hint: "上衣和连衣裙常用核心数据。" },
  { key: "waist", label: "腰围（cm）", placeholder: "70", hint: "裙装和裤装的重要基准。" },
  { key: "hip", label: "臀围（cm）", placeholder: "95", hint: "裤装和裙装版型常用。" },
  { key: "shoulder", label: "肩宽（cm）", placeholder: "37", hint: "决定肩线位置和上衣贴合感。" },
  { key: "armLength", label: "袖长（cm）", placeholder: "56", hint: "长袖、外套更依赖这个数据。" },
  { key: "inseam", label: "裤长（cm）", placeholder: "98", hint: "裤装估算和版长更常用。" },
  { key: "neck", label: "颈围（cm）", placeholder: "34", hint: "衬衫、立领和领口修改时更有价值。" }
];

function buildFields(saved) {
  return FIELD_META.map((item) => ({
    ...item,
    inputType: item.key === "profileName" ? "text" : "digit",
    value: saved[item.key] || ""
  }));
}

function toProfile(fields) {
  return fields.reduce((result, item) => {
    result[item.key] = `${item.value || ""}`.trim();
    return result;
  }, {});
}

function buildInsights(profile) {
  const bust = toNumber(profile.bust);
  const waist = toNumber(profile.waist);
  const hip = toNumber(profile.hip);

  const insights = [];
  if (bust && waist) {
    insights.push(`胸腰差约 ${roundToOne(bust - waist)} cm，可作为上衣省道和松量参考。`);
  }
  if (waist && hip) {
    insights.push(`腰臀差约 ${roundToOne(hip - waist)} cm，裙装和裤装更值得重点关注。`);
  }
  if (toNumber(profile.shoulder) && bust) {
    insights.push("肩宽和胸围已有基础数据，适合先推进衬衫或基础上衣版型。");
  }
  if (!insights.length) {
    insights.push("先补充胸围、腰围和臀围，基础版型判断会更稳。");
  }
  return insights;
}

Page({
  data: {
    fields: [],
    insights: [],
    lastUpdatedAt: ""
  },

  onShow() {
    const state = getState();
    const fields = buildFields(state.measurements || {});
    this.setData({
      fields,
      insights: buildInsights(toProfile(fields)),
      lastUpdatedAt: state.lastUpdatedAt
    });
  },

  onFieldInput(event) {
    const index = event.currentTarget.dataset.index;
    const value = event.detail.value;
    const nextFields = this.data.fields.map((item, itemIndex) => (
      itemIndex === index ? { ...item, value } : item
    ));
    const profile = toProfile(nextFields);
    this.setData({
      fields: nextFields,
      insights: buildInsights(profile)
    });
  },

  saveProfile() {
    const profile = toProfile(this.data.fields);
    const next = updateState({ measurements: profile });
    this.setData({
      lastUpdatedAt: next.lastUpdatedAt,
      insights: buildInsights(profile)
    });
    wx.showToast({
      title: "尺寸已保存",
      icon: "success"
    });
  }
});
