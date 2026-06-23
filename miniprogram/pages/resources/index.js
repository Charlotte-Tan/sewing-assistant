const {
  getQuickOptions,
  getState,
  removeAccessory,
  removeTool,
  saveQuickOption,
  upsertAccessory,
  upsertTool
} = require("../../services/storage");
const { formatCurrency, roundToTwo, toNumber } = require("../../services/helpers");

const RESOURCE_TABS = [
  { key: "accessory", label: "辅料" },
  { key: "tool", label: "工具" }
];

function createAccessoryForm() {
  return {
    name: "",
    category: "",
    stockQty: "",
    unit: "个",
    unitPrice: "",
    totalPrice: "",
    position: "",
    remark: ""
  };
}

function createToolForm() {
  return {
    name: "",
    category: "",
    quantity: "1",
    status: "可用",
    position: "",
    remark: ""
  };
}

function syncAccessoryPricing(form, changedKey) {
  const stockQty = roundToTwo(toNumber(form.stockQty));
  const unitPrice = roundToTwo(toNumber(form.unitPrice));
  const totalPrice = roundToTwo(toNumber(form.totalPrice));

  if (changedKey === "unitPrice" || changedKey === "stockQty") {
    return {
      ...form,
      totalPrice: stockQty && unitPrice ? `${roundToTwo(stockQty * unitPrice)}` : form.totalPrice
    };
  }

  if (changedKey === "totalPrice" && stockQty) {
    return {
      ...form,
      unitPrice: totalPrice ? `${roundToTwo(totalPrice / stockQty)}` : form.unitPrice
    };
  }

  return form;
}

function buildAccessoryStats(items) {
  const totalValue = items.reduce((sum, item) => sum + item.totalPrice, 0);
  const lowStockCount = items.filter((item) => item.stockQty > 0 && item.stockQty < 2).length;
  return [
    { label: "辅料条目", value: `${items.length}`, unit: "" },
    { label: "库存总值", value: roundToTwo(totalValue).toFixed(2), unit: "元" },
    { label: "低库存", value: `${lowStockCount}`, unit: "项" }
  ];
}

function buildToolStats(items) {
  const availableCount = items.filter((item) => item.status === "可用").length;
  return [
    { label: "工具条目", value: `${items.length}`, unit: "" },
    { label: "可用工具", value: `${availableCount}`, unit: "" },
    { label: "关联计划", value: `${items.reduce((sum, item) => sum + item.planCount, 0)}`, unit: "次" }
  ];
}

function buildSelectorConfig(field, activeTab, accessoryForm) {
  if (activeTab === "accessory" && field === "category") {
    return {
      title: "辅料分类",
      sourceKey: "accessoryCategory",
      options: getQuickOptions("accessoryCategory"),
      selectedValues: accessoryForm.category ? [accessoryForm.category] : [],
      allowCustom: true
    };
  }
  return null;
}

Page({
  data: {
    tabs: RESOURCE_TABS,
    activeTab: RESOURCE_TABS[0].key,
    stats: [],
    accessories: [],
    tools: [],
    showForm: false,
    editingId: "",
    accessoryForm: createAccessoryForm(),
    toolForm: createToolForm(),
    selector: {
      visible: false,
      title: "",
      field: "",
      sourceKey: "",
      options: [],
      selectedValues: [],
      allowCustom: false,
      newName: ""
    }
  },

  onShow() {
    this.refreshPage();
  },

  refreshPage() {
    const state = getState();
    this.setData({
      accessories: state.accessories.map((item) => ({
        ...item,
        totalPriceText: formatCurrency(item.totalPrice || 0)
      })),
      tools: state.tools,
      stats: this.data.activeTab === "accessory"
        ? buildAccessoryStats(state.accessories)
        : buildToolStats(state.tools)
    });
  },

  switchTab(event) {
    this.setData({
      activeTab: event.currentTarget.dataset.key,
      showForm: false,
      editingId: "",
      accessoryForm: createAccessoryForm(),
      toolForm: createToolForm(),
      selector: {
        ...this.data.selector,
        visible: false,
        newName: ""
      }
    }, () => {
      this.refreshPage();
    });
  },

  openCreateForm() {
    this.setData({
      showForm: true,
      editingId: "",
      accessoryForm: createAccessoryForm(),
      toolForm: createToolForm(),
      selector: {
        ...this.data.selector,
        visible: false,
        newName: ""
      }
    });
  },

  cancelForm() {
    this.setData({
      showForm: false,
      editingId: "",
      accessoryForm: createAccessoryForm(),
      toolForm: createToolForm(),
      selector: {
        ...this.data.selector,
        visible: false,
        newName: ""
      }
    });
  },

  editAccessory(event) {
    const target = this.data.accessories.find((item) => item._id === event.currentTarget.dataset.id);
    if (!target) {
      return;
    }
    this.setData({
      activeTab: "accessory",
      showForm: true,
      editingId: target._id,
      accessoryForm: {
        ...createAccessoryForm(),
        ...target,
        stockQty: `${target.stockQty}`,
        unitPrice: `${target.unitPrice}`,
        totalPrice: `${target.totalPrice}`
      },
      selector: {
        ...this.data.selector,
        visible: false,
        newName: ""
      }
    });
    this.refreshPage();
  },

  editTool(event) {
    const target = this.data.tools.find((item) => item._id === event.currentTarget.dataset.id);
    if (!target) {
      return;
    }
    this.setData({
      activeTab: "tool",
      showForm: true,
      editingId: target._id,
      toolForm: {
        ...createToolForm(),
        ...target,
        quantity: `${target.quantity}`
      },
      selector: {
        ...this.data.selector,
        visible: false,
        newName: ""
      }
    });
    this.refreshPage();
  },

  onAccessoryInput(event) {
    const key = event.currentTarget.dataset.key;
    const nextForm = syncAccessoryPricing({
      ...this.data.accessoryForm,
      [key]: event.detail.value
    }, key);
    this.setData({
      accessoryForm: nextForm
    });
  },

  onToolInput(event) {
    const key = event.currentTarget.dataset.key;
    this.setData({
      [`toolForm.${key}`]: event.detail.value
    });
  },

  openFieldSelector(event) {
    const field = event.currentTarget.dataset.field;
    const config = this.data.activeTab === "tool"
      ? {
          title: "工具分类",
          sourceKey: "toolCategory",
          options: getQuickOptions("toolCategory"),
          selectedValues: this.data.toolForm.category ? [this.data.toolForm.category] : [],
          allowCustom: true
        }
      : buildSelectorConfig(field, this.data.activeTab, this.data.accessoryForm);
    if (!config) {
      return;
    }
    this.setData({
      selector: {
        visible: true,
        field,
        newName: "",
        ...config
      }
    });
  },

  closeFieldSelector() {
    if (!this.data.selector.visible) {
      return;
    }
    this.setData({
      selector: {
        ...this.data.selector,
        visible: false,
        newName: ""
      }
    });
  },

  onSelectorInput(event) {
    this.setData({
      "selector.newName": event.detail.value
    });
  },

  chooseSelectorOption(event) {
    const value = event.currentTarget.dataset.value;
    if (this.data.activeTab === "tool") {
      this.setData({
        "toolForm.category": value
      });
    } else {
      this.setData({
        "accessoryForm.category": value
      });
    }
    this.closeFieldSelector();
  },

  addSelectorOption() {
    const nextName = `${this.data.selector.newName || ""}`.trim();
    if (!nextName) {
      wx.showToast({ title: "请输入新选项名称", icon: "none" });
      return;
    }
    try {
      saveQuickOption(this.data.selector.sourceKey, { name: nextName }, "");
      if (this.data.activeTab === "tool") {
        this.setData({
          "toolForm.category": nextName
        });
      } else {
        this.setData({
          "accessoryForm.category": nextName
        });
      }
      this.closeFieldSelector();
      this.refreshPage();
      wx.showToast({ title: "已新增并选中", icon: "success" });
    } catch (error) {
      wx.showToast({ title: error.message || "新增失败", icon: "none" });
    }
  },

  noop() {},

  saveAccessory() {
    const form = this.data.accessoryForm;
    if (!form.name.trim()) {
      wx.showToast({ title: "请填写辅料名称", icon: "none" });
      return;
    }
    try {
      upsertAccessory({
        ...form,
        stockQty: roundToTwo(toNumber(form.stockQty)),
        unitPrice: roundToTwo(toNumber(form.unitPrice)),
        totalPrice: roundToTwo(toNumber(form.totalPrice))
      }, this.data.editingId || undefined);
      this.cancelForm();
      this.refreshPage();
      wx.showToast({ title: "辅料已保存", icon: "success" });
    } catch (error) {
      wx.showToast({ title: error.message || "保存失败", icon: "none" });
    }
  },

  saveTool() {
    const form = this.data.toolForm;
    if (!form.name.trim()) {
      wx.showToast({ title: "请填写工具名称", icon: "none" });
      return;
    }
    try {
      upsertTool({
        ...form,
        quantity: roundToTwo(toNumber(form.quantity || 1))
      }, this.data.editingId || undefined);
      this.cancelForm();
      this.refreshPage();
      wx.showToast({ title: "工具已保存", icon: "success" });
    } catch (error) {
      wx.showToast({ title: error.message || "保存失败", icon: "none" });
    }
  },

  removeAccessory(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({
      title: "删除确认",
      content: "删除后不可恢复，确认继续吗？",
      success: ({ confirm }) => {
        if (!confirm) {
          return;
        }
        try {
          removeAccessory(id);
          this.refreshPage();
          wx.showToast({ title: "已删除", icon: "success" });
        } catch (error) {
          wx.showToast({ title: error.message || "删除失败", icon: "none" });
        }
      }
    });
  },

  removeTool(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({
      title: "删除确认",
      content: "删除后不可恢复，确认继续吗？",
      success: ({ confirm }) => {
        if (!confirm) {
          return;
        }
        try {
          removeTool(id);
          this.refreshPage();
          wx.showToast({ title: "已删除", icon: "success" });
        } catch (error) {
          wx.showToast({ title: error.message || "删除失败", icon: "none" });
        }
      }
    });
  }
});
