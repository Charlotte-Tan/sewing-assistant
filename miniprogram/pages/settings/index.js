const {
  clearCurrentData,
  exportState,
  getQuickOptions,
  getState,
  moveQuickOption: reorderQuickOption,
  moveCategory,
  removeCategory,
  removeQuickOption: deleteQuickOption,
  resetData,
  saveCategory,
  saveQuickOption: persistQuickOption
} = require("../../services/storage");
const { CLOUD_ENV_ID } = require("../../services/cloud");

const CATEGORY_TABS = [
  { type: "material", label: "布料材质" },
  { type: "color", label: "布料颜色" },
  { type: "patternType", label: "纸样类型" }
];

const QUICK_TABS = [
  { key: "fabricShop", label: "购买店铺" },
  { key: "fabricPattern", label: "花纹" },
  { key: "fabricThickness", label: "厚薄" },
  { key: "fabricElastic", label: "弹力" },
  { key: "fabricSeason", label: "季节" },
  { key: "patternSource", label: "纸样来源" },
  { key: "patternSize", label: "纸样尺码" }
];

function buildSyncStatusText(status) {
  if (status === "syncing") {
    return "同步中";
  }
  if (status === "synced") {
    return "已同步";
  }
  if (status === "error") {
    return "同步异常";
  }
  return "待同步";
}

Page({
  data: {
    tabs: CATEGORY_TABS,
    activeType: CATEGORY_TABS[0].type,
    categories: [],
    editingId: "",
    formName: "",
    quickTabs: QUICK_TABS,
    activeQuickKey: QUICK_TABS[0].key,
    quickOptions: [],
    quickEditingName: "",
    quickFormName: "",
    syncModeText: "",
    diagnostics: []
  },

  onCloudStateReady() {
    this.refreshPage();
  },

  onShow() {
    this.refreshPage();
  },

  refreshPage() {
    const state = getState();
    const app = getApp();
    const globalData = app.globalData || {};
    this.setData({
      categories: state.categories[this.data.activeType] || [],
      quickOptions: getQuickOptions(this.data.activeQuickKey),
      syncModeText: app.globalData.cloudReady
        ? `云同步已配置 · ${app.globalData.nickName || "微信用户"}`
        : "本地模式，待接云环境与云函数",
      diagnostics: [
        {
          label: "同步模式",
          value: globalData.cloudReady ? "云同步" : "本地模式"
        },
        {
          label: "同步状态",
          value: buildSyncStatusText(globalData.syncStatus)
        },
        {
          label: "当前用户",
          value: globalData.nickName || "游客"
        },
        {
          label: "OpenID",
          value: globalData.userOpenId || "尚未获取"
        },
        {
          label: "云环境",
          value: CLOUD_ENV_ID || "未写入代码"
        },
        {
          label: "最近同步",
          value: globalData.lastCloudSyncAt || "暂无"
        },
        {
          label: "最近错误",
          value: globalData.lastCloudError || "无"
        }
      ]
    });
  },

  switchType(event) {
    this.setData({
      activeType: event.currentTarget.dataset.type,
      editingId: "",
      formName: ""
    });
    this.refreshPage();
  },

  onInput(event) {
    this.setData({
      formName: event.detail.value
    });
  },

  onQuickInput(event) {
    this.setData({
      quickFormName: event.detail.value
    });
  },

  editCategory(event) {
    this.setData({
      editingId: event.currentTarget.dataset.id,
      formName: event.currentTarget.dataset.name
    });
  },

  cancelEdit() {
    this.setData({
      editingId: "",
      formName: ""
    });
  },

  switchQuickKey(event) {
    this.setData({
      activeQuickKey: event.currentTarget.dataset.key,
      quickEditingName: "",
      quickFormName: ""
    });
    this.refreshPage();
  },

  editQuickOption(event) {
    this.setData({
      quickEditingName: event.currentTarget.dataset.name,
      quickFormName: event.currentTarget.dataset.name
    });
  },

  cancelQuickEdit() {
    this.setData({
      quickEditingName: "",
      quickFormName: ""
    });
  },

  saveCategory() {
    const isEditing = Boolean(this.data.editingId);
    try {
      saveCategory(this.data.activeType, { name: this.data.formName }, this.data.editingId || undefined);
      this.setData({
        editingId: "",
        formName: ""
      });
      this.refreshPage();
      wx.showToast({
        title: isEditing ? "分类已更新" : "分类已新增",
        icon: "success"
      });
    } catch (error) {
      wx.showToast({
        title: error.message || "保存失败",
        icon: "none"
      });
    }
  },

  saveQuickOption() {
    const isEditing = Boolean(this.data.quickEditingName);
    try {
      persistQuickOption(this.data.activeQuickKey, { name: this.data.quickFormName }, this.data.quickEditingName || "");
      this.setData({
        quickEditingName: "",
        quickFormName: ""
      });
      this.refreshPage();
      wx.showToast({
        title: isEditing ? "常用项已更新" : "常用项已新增",
        icon: "success"
      });
    } catch (error) {
      wx.showToast({
        title: error.message || "保存失败",
        icon: "none"
      });
    }
  },

  removeCategory(event) {
    const { id } = event.currentTarget.dataset;
    wx.showModal({
      title: "删除确认",
      content: "已使用的分类不可删除，确认继续吗？",
      success: ({ confirm }) => {
        if (!confirm) {
          return;
        }
        try {
          removeCategory(this.data.activeType, id);
          this.refreshPage();
          wx.showToast({
            title: "已删除",
            icon: "success"
          });
        } catch (error) {
          wx.showToast({
            title: error.message || "删除失败",
            icon: "none"
          });
        }
      }
    });
  },

  moveCategory(event) {
    const { id, direction } = event.currentTarget.dataset;
    moveCategory(this.data.activeType, id, direction);
    this.refreshPage();
  },

  removeQuickOption(event) {
    const { name } = event.currentTarget.dataset;
    wx.showModal({
      title: "删除确认",
      content: "删除后将不再作为常用选项展示，确认继续吗？",
      success: ({ confirm }) => {
        if (!confirm) {
          return;
        }
        deleteQuickOption(this.data.activeQuickKey, name);
        this.refreshPage();
        wx.showToast({
          title: "已删除",
          icon: "success"
        });
      }
    });
  },

  moveQuickOption(event) {
    const { name, direction } = event.currentTarget.dataset;
    reorderQuickOption(this.data.activeQuickKey, name, direction);
    this.refreshPage();
  },

  exportData() {
    wx.setClipboardData({
      data: exportState(),
      success: () => {
        wx.showToast({
          title: "数据已复制",
          icon: "success"
        });
      }
    });
  },

  resetData() {
    wx.showModal({
      title: "清空数据",
      content: "这会恢复为演示数据，当前本地内容将被重置，确认继续吗？",
      success: ({ confirm }) => {
        if (!confirm) {
          return;
        }
        resetData();
        this.setData({
          editingId: "",
          formName: "",
          quickEditingName: "",
          quickFormName: ""
        });
        this.refreshPage();
        wx.showToast({
          title: "已重置",
          icon: "success"
        });
      }
    });
  },

  clearCurrentData() {
    wx.showModal({
      title: "清空当前数据",
      content: "会清空当前账号下的布料、纸样、计划、辅料和工具，并同步到云端。分类和常用项会保留，确认继续吗？",
      success: ({ confirm }) => {
        if (!confirm) {
          return;
        }
        clearCurrentData();
        this.setData({
          editingId: "",
          formName: "",
          quickEditingName: "",
          quickFormName: ""
        });
        this.refreshPage();
        wx.showToast({
          title: "当前数据已清空",
          icon: "success"
        });
      }
    });
  }
});
