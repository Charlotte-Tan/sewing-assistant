const {
  getCategoryNames,
  getQuickOptions,
  getState,
  getUiPrefs,
  removeFabric,
  saveCategory,
  saveQuickOption,
  saveUiPrefs,
  upsertFabric
} = require("../../services/storage");
const { formatCurrency, formatDecimalText, formatLength, roundToTwo, toNumber } = require("../../services/helpers");
const { uploadImageList } = require("../../services/cloud");
const { cropImageList, previewImageList } = require("../../services/media");

const DEFAULT_FABRIC_SECTIONS = {
  basic: true,
  classify: true,
  storage: false,
  note: false
};

function createEmptyForm() {
  return {
    name: "",
    image: "",
    images: [],
    material: "",
    color: "",
    width: "1.50",
    totalLength: "3.00",
    unitPrice: "",
    cost: "",
    shop: "",
    pattern: "",
    thickness: "",
    elastic: "",
    season: "",
    buyDate: "",
    position: "",
    remark: ""
  };
}

function buildStats(fabrics) {
  const totalFabricCount = fabrics.length;
  const remainFabricCount = fabrics.filter((item) => item.remainLength > 0).length;
  return [
    {
      label: "总长度",
      value: roundToTwo(fabrics.reduce((sum, item) => sum + item.totalLength, 0)).toFixed(2),
      unit: "m",
      meta: `总 ${totalFabricCount} 块`
    },
    {
      label: "总成本",
      value: roundToTwo(fabrics.reduce((sum, item) => sum + item.cost, 0)).toFixed(2),
      unit: "元",
      meta: "采购总投入"
    },
    {
      label: "已使用长度",
      value: roundToTwo(fabrics.reduce((sum, item) => sum + item.usedLength, 0)).toFixed(2),
      unit: "m",
      meta: "已裁剪/使用"
    },
    {
      label: "剩余长度",
      value: roundToTwo(fabrics.reduce((sum, item) => sum + item.remainLength, 0)).toFixed(2),
      unit: "m",
      meta: `剩余 ${remainFabricCount} 块`
    }
  ];
}

function syncFabricPricing(form, changedKey) {
  const totalLength = roundToTwo(toNumber(form.totalLength));
  const unitPrice = roundToTwo(toNumber(form.unitPrice));
  const totalPrice = roundToTwo(toNumber(form.cost));

  if ((changedKey === "unitPrice" || changedKey === "totalLength") && totalLength && unitPrice) {
    return {
      ...form,
      cost: formatDecimalText(totalLength * unitPrice)
    };
  }

  if (changedKey === "cost" && totalLength) {
    return {
      ...form,
      unitPrice: totalPrice ? formatDecimalText(totalPrice / totalLength) : form.unitPrice
    };
  }

  return form;
}

function buildUniqueTextOptions(values) {
  return [...new Set((values || []).map((item) => `${item || ""}`.trim()).filter(Boolean))];
}

function decorateFabrics(state, filter) {
  let list = state.fabrics.filter((item) => {
    const materialMatched = !filter.material || item.material === filter.material;
    const shopMatched = !filter.shop || item.shop === filter.shop;
    return materialMatched && shopMatched;
  });

  if (filter.sort === "remain") {
    list = [...list].sort((left, right) => right.remainLength - left.remainLength);
  } else if (filter.sort === "cost") {
    list = [...list].sort((left, right) => right.cost - left.cost);
  } else {
    list = [...list].sort((left, right) => `${right.updateTime}`.localeCompare(`${left.updateTime}`));
  }

  return list.map((item) => ({
    ...item,
    totalText: formatLength(item.totalLength),
    usedText: formatLength(item.usedLength),
    remainText: formatLength(item.remainLength),
    costText: formatCurrency(item.cost),
    unitPriceText: formatCurrency(item.unitPrice || 0),
    coverLabel: item.name.slice(0, 1),
    lowStock: item.remainLength > 0 && item.remainLength < 0.2
  }));
}

function buildFilterSummary(filter, materialOptions, shopOptions, sortOptions) {
  const parts = [];
  if (filter.materialIndex > 0) {
    parts.push(`材质：${materialOptions[filter.materialIndex]}`);
  }
  if (filter.shopIndex > 0) {
    parts.push(`店铺：${shopOptions[filter.shopIndex]}`);
  }
  const sortItem = sortOptions.find((item) => item.value === filter.sort);
  parts.push(`排序：${sortItem ? sortItem.label : "最近更新"}`);
  return parts.join(" ｜ ");
}

function buildSelectorConfig(field, form) {
  if (field === "material") {
    return {
      title: "布料材质",
      mode: "category",
      sourceKey: "material",
      options: getCategoryNames("material"),
      selectedValues: form.material ? [form.material] : [],
      multiple: false,
      allowCustom: true
    };
  }
  if (field === "color") {
    return {
      title: "布料颜色",
      mode: "category",
      sourceKey: "color",
      options: getCategoryNames("color"),
      selectedValues: form.color ? [form.color] : [],
      multiple: false,
      allowCustom: true
    };
  }
  if (field === "shop") {
    return {
      title: "购买店铺",
      mode: "quick",
      sourceKey: "fabricShop",
      options: getQuickOptions("fabricShop"),
      selectedValues: form.shop ? [form.shop] : [],
      multiple: false,
      allowCustom: true
    };
  }
  if (field === "pattern") {
    return {
      title: "花纹",
      mode: "quick",
      sourceKey: "fabricPattern",
      options: getQuickOptions("fabricPattern"),
      selectedValues: form.pattern ? [form.pattern] : [],
      multiple: false,
      allowCustom: true
    };
  }
  if (field === "thickness") {
    return {
      title: "厚薄",
      mode: "quick",
      sourceKey: "fabricThickness",
      options: getQuickOptions("fabricThickness"),
      selectedValues: form.thickness ? [form.thickness] : [],
      multiple: false,
      allowCustom: true
    };
  }
  if (field === "elastic") {
    return {
      title: "弹力",
      mode: "quick",
      sourceKey: "fabricElastic",
      options: getQuickOptions("fabricElastic"),
      selectedValues: form.elastic ? [form.elastic] : [],
      multiple: false,
      allowCustom: true
    };
  }
  if (field === "season") {
    return {
      title: "季节",
      mode: "quick",
      sourceKey: "fabricSeason",
      options: getQuickOptions("fabricSeason"),
      selectedValues: form.season ? [form.season] : [],
      multiple: false,
      allowCustom: true
    };
  }
  return null;
}

Page({
  data: {
    stats: [],
    fabrics: [],
    materialFilterOptions: ["全部"],
    shopFilterOptions: ["全部"],
    sortOptions: [
      { value: "recent", label: "最近更新" },
      { value: "remain", label: "剩余最多" },
      { value: "cost", label: "成本最高" }
    ],
    filter: {
      materialIndex: 0,
      shopIndex: 0,
      sort: "recent"
    },
    showForm: false,
    filterOpen: false,
    filterSummary: "排序：最近更新",
    editingId: "",
    form: createEmptyForm(),
    sections: { ...DEFAULT_FABRIC_SECTIONS },
    materialPickerIndex: 0,
    colorPickerIndex: 0,
    activeSuggestionField: "",
    selector: {
      visible: false,
      title: "",
      field: "",
      mode: "",
      sourceKey: "",
      options: [],
      selectedValues: [],
      multiple: false,
      allowCustom: false,
      newName: ""
    },
    materialOptions: ["未设置"],
    colorOptions: ["未设置"],
    shopSuggestions: [],
    patternSuggestions: [],
    thicknessSuggestions: [],
    elasticSuggestions: [],
    seasonSuggestions: []
  },

  onShow() {
    this.refreshPage();
    this.setData({
      sections: getUiPrefs("fabricSections", DEFAULT_FABRIC_SECTIONS)
    });
    const action = getApp().consumePendingQuickAction();
    if (action === "add-fabric") {
      this.openCreateForm();
    }
  },

  onPullDownRefresh() {
    this.refreshPage();
    wx.stopPullDownRefresh();
  },

  refreshPage() {
    const state = getState();
    const materialNames = getCategoryNames("material");
    const colorNames = getCategoryNames("color");
    const shopNames = buildUniqueTextOptions(getQuickOptions("fabricShop").concat(state.fabrics.map((item) => item.shop)));
    const materialIndex = Math.min(this.data.filter.materialIndex, materialNames.length);
    const shopIndex = Math.min(this.data.filter.shopIndex, shopNames.length);
    const normalizedFilter = {
      ...this.data.filter,
      materialIndex,
      shopIndex
    };
    const filter = {
      ...normalizedFilter,
      material: materialIndex > 0 ? materialNames[materialIndex - 1] : "",
      shop: shopIndex > 0 ? shopNames[shopIndex - 1] || "" : ""
    };

    this.setData({
      filter: normalizedFilter,
      stats: buildStats(state.fabrics),
      fabrics: decorateFabrics(state, filter),
      materialFilterOptions: ["全部"].concat(materialNames),
      shopFilterOptions: ["全部"].concat(shopNames),
      filterSummary: buildFilterSummary(normalizedFilter, ["全部"].concat(materialNames), ["全部"].concat(shopNames), this.data.sortOptions),
      materialOptions: ["未设置"].concat(materialNames),
      colorOptions: ["未设置"].concat(colorNames),
      shopSuggestions: getQuickOptions("fabricShop"),
      patternSuggestions: getQuickOptions("fabricPattern"),
      thicknessSuggestions: getQuickOptions("fabricThickness"),
      elasticSuggestions: getQuickOptions("fabricElastic"),
      seasonSuggestions: getQuickOptions("fabricSeason")
    });
  },

  openCreateForm() {
    this.setData({
      showForm: true,
      editingId: "",
      form: createEmptyForm(),
      sections: getUiPrefs("fabricSections", DEFAULT_FABRIC_SECTIONS),
      materialPickerIndex: 0,
      colorPickerIndex: 0,
      activeSuggestionField: "",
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
      form: createEmptyForm(),
      sections: getUiPrefs("fabricSections", DEFAULT_FABRIC_SECTIONS),
      materialPickerIndex: 0,
      colorPickerIndex: 0,
      activeSuggestionField: "",
      selector: {
        ...this.data.selector,
        visible: false,
        newName: ""
      }
    });
  },

  editFabric(event) {
    const { id } = event.currentTarget.dataset;
    const state = getState();
    const target = state.fabrics.find((item) => item._id === id);
    if (!target) {
      return;
    }
    const materialPickerIndex = this.data.materialOptions.findIndex((item) => item === target.material);
    const colorPickerIndex = this.data.colorOptions.findIndex((item) => item === target.color);
    this.setData({
      showForm: true,
      editingId: id,
      form: {
        ...createEmptyForm(),
        ...target,
        width: target.width || target.width === 0 ? formatDecimalText(target.width) : "",
        totalLength: formatDecimalText(target.totalLength),
        unitPrice: target.unitPrice || target.unitPrice === 0 ? formatDecimalText(target.unitPrice) : "",
        cost: formatDecimalText(target.cost)
      },
      sections: getUiPrefs("fabricSections", DEFAULT_FABRIC_SECTIONS),
      materialPickerIndex: materialPickerIndex >= 0 ? materialPickerIndex : 0,
      colorPickerIndex: colorPickerIndex >= 0 ? colorPickerIndex : 0,
      activeSuggestionField: "",
      selector: {
        ...this.data.selector,
        visible: false,
        newName: ""
      }
    });
  },

  openFabricDetail(event) {
    const { id } = event.currentTarget.dataset;
    if (!id) {
      return;
    }
    wx.navigateTo({
      url: `/pages/fabric-detail/index?id=${id}`
    });
  },

  toggleFilterOpen() {
    this.setData({
      filterOpen: !this.data.filterOpen
    });
  },

  resetFilters() {
    this.setData({
      filter: {
        materialIndex: 0,
        shopIndex: 0,
        sort: "recent"
      },
      filterSummary: "排序：最近更新"
    });
    this.refreshPage();
  },

  onMaterialFilterChange(event) {
    this.setData({
      "filter.materialIndex": Number(event.detail.value)
    });
    this.refreshPage();
  },

  onShopFilterChange(event) {
    this.setData({
      "filter.shopIndex": Number(event.detail.value)
    });
    this.refreshPage();
  },

  chooseSort(event) {
    this.setData({
      "filter.sort": event.currentTarget.dataset.value
    });
    this.refreshPage();
  },

  onInput(event) {
    const key = event.currentTarget.dataset.key;
    const form = syncFabricPricing({
      ...this.data.form,
      [key]: event.detail.value
    }, key);
    this.setData({
      form
    });
  },

  onDecimalBlur(event) {
    const key = event.currentTarget.dataset.key;
    const value = this.data.form[key];
    if (value === "" || value === null || typeof value === "undefined") {
      return;
    }
    const form = syncFabricPricing({
      ...this.data.form,
      [key]: formatDecimalText(value)
    }, key);
    this.setData({
      form
    });
  },

  onSuggestionFieldFocus(event) {
    this.setData({
      activeSuggestionField: event.currentTarget.dataset.key
    });
  },

  openFieldSelector(event) {
    const field = event.currentTarget.dataset.field;
    const config = buildSelectorConfig(field, this.data.form);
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

  closeFloatingPanels() {
    if (!this.data.activeSuggestionField && !this.data.selector.visible) {
      return;
    }
    this.setData({
      activeSuggestionField: "",
      selector: {
        ...this.data.selector,
        visible: false,
        newName: ""
      }
    });
  },

  noop() {},

  toggleSuggestionField(event) {
    const key = event.currentTarget.dataset.key;
    this.setData({
      activeSuggestionField: this.data.activeSuggestionField === key ? "" : key
    });
  },

  onSelectorInput(event) {
    this.setData({
      "selector.newName": event.detail.value
    });
  },

  chooseSelectorOption(event) {
    const value = event.currentTarget.dataset.value;
    this.setData({
      [`form.${this.data.selector.field}`]: value
    });
    this.closeFieldSelector();
  },

  addSelectorOption() {
    const nextName = `${this.data.selector.newName || ""}`.trim();
    if (!nextName) {
      wx.showToast({
        title: "请输入新选项名称",
        icon: "none"
      });
      return;
    }
    try {
      if (this.data.selector.mode === "category") {
        saveCategory(this.data.selector.sourceKey, { name: nextName });
      } else if (this.data.selector.mode === "quick") {
        saveQuickOption(this.data.selector.sourceKey, { name: nextName }, "");
      }
      this.refreshPage();
      this.setData({
        [`form.${this.data.selector.field}`]: nextName,
        selector: {
          ...this.data.selector,
          visible: false,
          newName: ""
        }
      });
      wx.showToast({
        title: "已新增并选中",
        icon: "success"
      });
    } catch (error) {
      wx.showToast({
        title: error.message || "新增失败",
        icon: "none"
      });
    }
  },

  toggleSection(event) {
    const key = event.currentTarget.dataset.key;
    const nextValue = !this.data.sections[key];
    this.setData({
      [`sections.${key}`]: nextValue
    });
    saveUiPrefs("fabricSections", {
      [key]: nextValue
    });
  },

  chooseSuggestedValue(event) {
    const { key, value } = event.currentTarget.dataset;
    this.setData({
      [`form.${key}`]: value,
      activeSuggestionField: ""
    });
  },

  onDateChange(event) {
    this.setData({
      "form.buyDate": event.detail.value
    });
  },

  onMaterialFieldChange(event) {
    const index = Number(event.detail.value);
    this.setData({
      materialPickerIndex: index,
      "form.material": index === 0 ? "" : this.data.materialOptions[index]
    });
  },

  onColorFieldChange(event) {
    const index = Number(event.detail.value);
    this.setData({
      colorPickerIndex: index,
      "form.color": index === 0 ? "" : this.data.colorOptions[index]
    });
  },

  chooseImages() {
    const currentImages = this.data.form.images || [];
    wx.chooseMedia({
      count: Math.max(1, 3 - currentImages.length),
      mediaType: ["image"],
      sourceType: ["album", "camera"],
      success: async (result) => {
        const selectedPaths = result.tempFiles.map((item) => item.tempFilePath);
        const croppedImages = await cropImageList(selectedPaths);
        const uploadedImages = await uploadImageList(croppedImages, "fabric");
        const nextImages = currentImages.concat(uploadedImages).slice(0, 3);
        const nextForm = {
          ...this.data.form,
          images: nextImages,
          image: nextImages[0] || ""
        };
        this.setData({
          form: nextForm
        });
      }
    });
  },

  previewFormImage(event) {
    const index = Number(event.currentTarget.dataset.index);
    const images = this.data.form.images || [];
    const currentImage = images[index] || images[0];
    previewImageList(images, currentImage);
  },

  removeImage(event) {
    const index = Number(event.currentTarget.dataset.index);
    const nextImages = (this.data.form.images || []).filter((item, itemIndex) => itemIndex !== index);
    this.setData({
      "form.images": nextImages,
      "form.image": nextImages[0] || ""
    });
  },

  saveFabric() {
    const form = this.data.form;
    const isEditing = Boolean(this.data.editingId);
    if (!form.name.trim() || !form.image || !form.totalLength || !form.cost || !form.shop.trim()) {
      wx.showToast({
        title: "请先填写必填项",
        icon: "none"
      });
      return;
    }

    try {
      upsertFabric({
        ...form,
        width: roundToTwo(toNumber(form.width)),
        totalLength: roundToTwo(toNumber(form.totalLength)),
        unitPrice: roundToTwo(toNumber(form.unitPrice)),
        cost: roundToTwo(toNumber(form.cost)),
        images: (form.images || []).slice(0, 3)
      }, this.data.editingId || undefined);
      this.cancelForm();
      this.refreshPage();
      wx.showToast({
        title: isEditing ? "布料已更新" : "布料已新增",
        icon: "success"
      });
    } catch (error) {
      wx.showToast({
        title: error.message || "保存失败",
        icon: "none"
      });
    }
  },

  deleteFabric(event) {
    const { id } = event.currentTarget.dataset;
    wx.showModal({
      title: "删除确认",
      content: "删除后不可恢复，确认继续吗？",
      success: ({ confirm }) => {
        if (!confirm) {
          return;
        }
        try {
          removeFabric(id);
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
  }
});
