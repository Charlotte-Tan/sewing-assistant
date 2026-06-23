const {
  getCategoryNames,
  getQuickOptions,
  getState,
  getUiPrefs,
  removePattern,
  saveCategory,
  saveQuickOption,
  saveUiPrefs,
  upsertPattern
} = require("../../services/storage");
const { formatCurrency, formatDecimalText } = require("../../services/helpers");
const { uploadImageList } = require("../../services/cloud");
const { cropImageList, previewImageList } = require("../../services/media");

const DEFAULT_PATTERN_SECTIONS = {
  basic: true,
  source: true,
  storage: false,
  note: false
};

const DIFFICULTY_OPTIONS = ["简单", "中等", "进阶"];

function formatFitFabricText(list) {
  return Array.isArray(list) && list.length ? list.join("、") : "";
}

function buildUniqueTextOptions(values) {
  return [...new Set((values || []).map((item) => `${item || ""}`.trim()).filter(Boolean))];
}

function decorateSelectorOptions(options, selectedValues) {
  const selected = Array.isArray(selectedValues) ? selectedValues : [];
  return (options || []).map((value) => ({
    value,
    label: value,
    selected: selected.includes(value)
  }));
}

function buildSelectorConfig(field, form) {
  if (field === "type") {
    return {
      title: "纸样类型",
      mode: "category",
      sourceKey: "patternType",
      options: decorateSelectorOptions(getCategoryNames("patternType"), form.type ? [form.type] : []),
      selectedValues: form.type ? [form.type] : [],
      multiple: false,
      allowCustom: true
    };
  }
  if (field === "size") {
    return {
      title: "尺码",
      mode: "quick",
      sourceKey: "patternSize",
      options: decorateSelectorOptions(getQuickOptions("patternSize"), form.size ? [form.size] : []),
      selectedValues: form.size ? [form.size] : [],
      multiple: false,
      allowCustom: true
    };
  }
  if (field === "source") {
    return {
      title: "来源",
      mode: "quick",
      sourceKey: "patternSource",
      options: decorateSelectorOptions(getQuickOptions("patternSource"), form.source ? [form.source] : []),
      selectedValues: form.source ? [form.source] : [],
      multiple: false,
      allowCustom: true
    };
  }
  if (field === "difficulty") {
    return {
      title: "难度",
      mode: "static",
      sourceKey: "difficulty",
      options: decorateSelectorOptions(DIFFICULTY_OPTIONS, form.difficulty ? [form.difficulty] : []),
      selectedValues: form.difficulty ? [form.difficulty] : [],
      multiple: false,
      allowCustom: false
    };
  }
  if (field === "fitFabricList") {
    return {
      title: "适用布料",
      mode: "category",
      sourceKey: "material",
      options: decorateSelectorOptions(getCategoryNames("material"), form.fitFabricList || []),
      selectedValues: form.fitFabricList || [],
      multiple: true,
      allowCustom: true
    };
  }
  return null;
}

function createEmptyForm() {
  return {
    name: "",
    image: "",
    images: [],
    type: "",
    size: "",
    cost: "",
    difficulty: "",
    source: "",
    fitFabricList: [],
    fitFabricText: "",
    remark: ""
  };
}

function buildStats(patterns) {
  const totalUseCount = patterns.reduce((sum, item) => sum + item.useCount, 0);
  const totalCost = patterns.reduce((sum, item) => sum + (item.cost || 0), 0);
  const avgCost = patterns.length ? totalCost / patterns.length : 0;
  return [
    {
      label: "纸样总数",
      value: `${patterns.length}`,
      unit: "",
      meta: "当前纸样库"
    },
    {
      label: "使用次数",
      value: `${totalUseCount}`,
      unit: "次",
      meta: "累计复用"
    },
    {
      label: "总成本",
      value: `${totalCost.toFixed(2)}`,
      unit: "元",
      meta: `平均 ${avgCost.toFixed(2)} 元`
    }
  ];
}

function decoratePatterns(state, filter) {
  let list = state.patterns.filter((item) => {
    const typeMatched = !filter.type || item.type === filter.type;
    const sourceMatched = !filter.source || item.source === filter.source;
    return typeMatched && sourceMatched;
  });

  if (filter.sort === "useCount") {
    list = [...list].sort((left, right) => right.useCount - left.useCount);
  } else if (filter.sort === "type") {
    list = [...list].sort((left, right) => `${left.type}`.localeCompare(`${right.type}`, "zh-Hans-CN"));
  } else {
    list = [...list].sort((left, right) => `${right.updateTime}`.localeCompare(`${left.updateTime}`));
  }

  return list.map((item) => ({
    ...item,
    coverLabel: item.name.slice(0, 1),
    costText: formatCurrency(item.cost || 0),
    fitFabricText: (item.fitFabricList || []).length ? item.fitFabricList.join("、") : "未设置"
  }));
}

function buildFilterSummary(filter, typeOptions, sourceOptions, sortOptions) {
  const parts = [];
  if (filter.typeIndex > 0) {
    parts.push(`类型：${typeOptions[filter.typeIndex]}`);
  }
  if (filter.sourceIndex > 0) {
    parts.push(`来源：${sourceOptions[filter.sourceIndex]}`);
  }
  const sortItem = sortOptions.find((item) => item.value === filter.sort);
  parts.push(`排序：${sortItem ? sortItem.label : "最近更新"}`);
  return parts.join(" ｜ ");
}

Page({
  data: {
    stats: [],
    patterns: [],
    typeFilterOptions: ["全部"],
    sourceFilterOptions: ["全部"],
    typeOptions: ["未设置"],
    filter: {
      typeIndex: 0,
      sourceIndex: 0,
      sort: "recent"
    },
    sortOptions: [
      { value: "recent", label: "最近更新" },
      { value: "useCount", label: "使用最多" },
      { value: "type", label: "按类型" }
    ],
    showForm: false,
    filterOpen: false,
    filterSummary: "排序：最近更新",
    editingId: "",
    form: createEmptyForm(),
    sections: { ...DEFAULT_PATTERN_SECTIONS },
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
    typeSuggestions: [],
    sourceSuggestions: [],
    sizeSuggestions: [],
    fitFabricOptions: [],
    difficultyOptions: DIFFICULTY_OPTIONS
  },

  onShow() {
    this.refreshPage();
    this.setData({
      sections: getUiPrefs("patternSections", DEFAULT_PATTERN_SECTIONS)
    });
    const action = getApp().consumePendingQuickAction();
    if (action === "add-pattern") {
      this.openCreateForm();
    }
  },

  onPullDownRefresh() {
    this.refreshPage();
    wx.stopPullDownRefresh();
  },

  refreshPage() {
    const state = getState();
    const typeNames = getCategoryNames("patternType");
    const sourceNames = buildUniqueTextOptions(getQuickOptions("patternSource").concat(state.patterns.map((item) => item.source)));
    const typeIndex = Math.min(this.data.filter.typeIndex, typeNames.length);
    const sourceIndex = Math.min(this.data.filter.sourceIndex, sourceNames.length);
    const normalizedFilter = {
      ...this.data.filter,
      typeIndex,
      sourceIndex
    };
    const filter = {
      ...normalizedFilter,
      type: typeIndex > 0 ? typeNames[typeIndex - 1] : "",
      source: sourceIndex > 0 ? sourceNames[sourceIndex - 1] || "" : ""
    };
    this.setData({
      filter: normalizedFilter,
      stats: buildStats(state.patterns),
      patterns: decoratePatterns(state, filter),
      typeFilterOptions: ["全部"].concat(typeNames),
      sourceFilterOptions: ["全部"].concat(sourceNames),
      filterSummary: buildFilterSummary(normalizedFilter, ["全部"].concat(typeNames), ["全部"].concat(sourceNames), this.data.sortOptions),
      typeOptions: ["未设置"].concat(typeNames),
      typeSuggestions: typeNames,
      sourceSuggestions: getQuickOptions("patternSource"),
      sizeSuggestions: getQuickOptions("patternSize"),
      fitFabricOptions: getCategoryNames("material")
    });
  },

  openCreateForm() {
    this.setData({
      showForm: true,
      editingId: "",
      form: createEmptyForm(),
      sections: getUiPrefs("patternSections", DEFAULT_PATTERN_SECTIONS),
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
      sections: getUiPrefs("patternSections", DEFAULT_PATTERN_SECTIONS),
      activeSuggestionField: "",
      selector: {
        ...this.data.selector,
        visible: false,
        newName: ""
      }
    });
  },

  editPattern(event) {
    const { id } = event.currentTarget.dataset;
    const state = getState();
    const target = state.patterns.find((item) => item._id === id);
    if (!target) {
      return;
    }
    this.setData({
      showForm: true,
      editingId: id,
      form: {
        ...createEmptyForm(),
        ...target,
        fitFabricList: [...(target.fitFabricList || [])],
        fitFabricText: formatFitFabricText(target.fitFabricList || []),
        cost: target.cost || target.cost === 0 ? formatDecimalText(target.cost) : ""
      },
      sections: getUiPrefs("patternSections", DEFAULT_PATTERN_SECTIONS),
      activeSuggestionField: "",
      selector: {
        ...this.data.selector,
        visible: false,
        newName: ""
      }
    });
  },

  openPatternDetail(event) {
    const { id } = event.currentTarget.dataset;
    if (!id) {
      return;
    }
    wx.navigateTo({
      url: `/pages/pattern-detail/index?id=${id}`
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
        typeIndex: 0,
        sourceIndex: 0,
        sort: "recent"
      },
      filterSummary: "排序：最近更新"
    });
    this.refreshPage();
  },

  onTypeFilterChange(event) {
    this.setData({
      "filter.typeIndex": Number(event.detail.value)
    });
    this.refreshPage();
  },

  onSourceFilterChange(event) {
    this.setData({
      "filter.sourceIndex": Number(event.detail.value)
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
    this.setData({
      [`form.${key}`]: event.detail.value
    });
  },

  onDecimalBlur(event) {
    const key = event.currentTarget.dataset.key;
    const value = this.data.form[key];
    if (value === "" || value === null || typeof value === "undefined") {
      return;
    }
    this.setData({
      [`form.${key}`]: formatDecimalText(value)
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

  onSuggestionFieldFocus(event) {
    this.setData({
      activeSuggestionField: event.currentTarget.dataset.key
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
    if (this.data.selector.multiple) {
      const currentValues = this.data.selector.selectedValues || [];
      const nextValues = currentValues.includes(value)
        ? currentValues.filter((item) => item !== value)
        : currentValues.concat(value);
      this.setData({
        [`form.${this.data.selector.field}`]: nextValues,
        "form.fitFabricText": formatFitFabricText(nextValues),
        "selector.selectedValues": nextValues,
        "selector.options": decorateSelectorOptions((this.data.selector.options || []).map((item) => item.value), nextValues)
      });
      return;
    }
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
      if (this.data.selector.multiple) {
        const currentValues = this.data.form[this.data.selector.field] || [];
        const nextValues = currentValues.includes(nextName) ? currentValues : currentValues.concat(nextName);
        this.setData({
          [`form.${this.data.selector.field}`]: nextValues,
          "form.fitFabricText": formatFitFabricText(nextValues),
          selector: {
            ...this.data.selector,
            options: decorateSelectorOptions(getCategoryNames(this.data.selector.sourceKey), nextValues),
            selectedValues: nextValues,
            newName: ""
          }
        });
      } else {
        this.setData({
          [`form.${this.data.selector.field}`]: nextName,
          selector: {
            ...this.data.selector,
            visible: false,
            newName: ""
          }
        });
      }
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
    saveUiPrefs("patternSections", {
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

  chooseImages() {
    const currentImages = this.data.form.images || [];
    wx.chooseMedia({
      count: Math.max(1, 3 - currentImages.length),
      mediaType: ["image"],
      sourceType: ["album", "camera"],
      success: async (result) => {
        const selectedPaths = result.tempFiles.map((item) => item.tempFilePath);
        const croppedImages = await cropImageList(selectedPaths);
        const uploadedImages = await uploadImageList(croppedImages, "pattern");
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

  savePattern() {
    const form = this.data.form;
    const isEditing = Boolean(this.data.editingId);
    if (!form.name.trim() || !form.image) {
      wx.showToast({
        title: "请先填写名称和封面图",
        icon: "none"
      });
      return;
    }

    try {
      upsertPattern({
        ...form,
        fitFabricList: form.fitFabricList || [],
        fitFabric: formatFitFabricText(form.fitFabricList || []),
        cost: Number(form.cost || 0),
        images: (form.images || []).slice(0, 3)
      }, this.data.editingId || undefined);
      this.cancelForm();
      this.refreshPage();
      wx.showToast({
        title: isEditing ? "纸样已更新" : "纸样已新增",
        icon: "success"
      });
    } catch (error) {
      wx.showToast({
        title: error.message || "保存失败",
        icon: "none"
      });
    }
  },

  deletePattern(event) {
    const { id } = event.currentTarget.dataset;
    wx.showModal({
      title: "删除确认",
      content: "删除后不可恢复，确认继续吗？",
      success: ({ confirm }) => {
        if (!confirm) {
          return;
        }
        try {
          removePattern(id);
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

  confirmSelector() {
    if (this.data.selector.multiple) {
      this.setData({
        [`form.${this.data.selector.field}`]: this.data.selector.selectedValues || [],
        "form.fitFabricText": formatFitFabricText(this.data.selector.selectedValues || [])
      });
    }
    this.closeFieldSelector();
  }
});
