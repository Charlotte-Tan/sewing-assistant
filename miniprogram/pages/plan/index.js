const {
  STATUS_FLOW,
  getReferenceMaps,
  getState,
  removePlan,
  updatePlanProgress,
  upsertPlan
} = require("../../services/storage");
const { formatDecimalText, formatLength, getProgressIndex, isOverdue, roundToTwo, toNumber } = require("../../services/helpers");
const { uploadImageAsset } = require("../../services/cloud");
const { cropImage, previewImageList } = require("../../services/media");

function createEmptyForm() {
  return {
    title: "",
    fabricId: "",
    patternId: "",
    accessoryIds: [],
    toolIds: [],
    useLength: "",
    startDate: "",
    endDate: "",
    progress: STATUS_FLOW[0],
    remark: "",
    insight: "",
    finishImage: ""
  };
}

function buildStats(plans) {
  const pendingCount = plans.filter((item) => item.progress === "待开始").length;
  const activeCount = plans.filter((item) => ["已裁剪", "缝纫中", "整烫中"].includes(item.progress)).length;
  const doneCount = plans.filter((item) => item.progress === "已完成").length;
  return [
    { label: "总计划", value: `${plans.length}`, unit: "" },
    { label: "待开始", value: `${pendingCount}`, unit: "" },
    { label: "进行中", value: `${activeCount}`, unit: "" },
    { label: "已完成", value: `${doneCount}`, unit: "" }
  ];
}

function decoratePlans(state, filter) {
  const { fabricMap, patternMap } = getReferenceMaps(state);
  let list = state.plans.filter((item) => {
    const progressMatched = !filter.progress || item.progress === filter.progress;
    const patternMatched = !filter.patternId || item.patternId === filter.patternId;
    return progressMatched && patternMatched;
  });

  if (filter.sort === "deadline") {
    list = [...list].sort((left, right) => `${left.endDate || ""}`.localeCompare(`${right.endDate || ""}`));
  } else if (filter.sort === "progress") {
    list = [...list].sort((left, right) => getProgressIndex(left.progress) - getProgressIndex(right.progress));
  } else {
    list = [...list].sort((left, right) => `${right.updateTime}`.localeCompare(`${left.updateTime}`));
  }

  return list.map((item) => ({
    ...item,
    fabricName: fabricMap[item.fabricId] ? fabricMap[item.fabricId].name : "未关联布料",
    patternName: patternMap[item.patternId] ? patternMap[item.patternId].name : "未关联纸样",
    patternImage: patternMap[item.patternId] ? patternMap[item.patternId].image : "",
    patternCoverLabel: patternMap[item.patternId] ? patternMap[item.patternId].name.slice(0, 1) : "样",
    accessoryCount: (item.accessoryIds || []).length,
    toolCount: (item.toolIds || []).length,
    useLengthText: formatLength(item.useLength),
    overdue: isOverdue(item.endDate, item.progress),
    progressIndex: getProgressIndex(item.progress)
  }));
}

function decorateStatusFlow(currentStatus) {
  const currentIndex = getProgressIndex(currentStatus);
  return STATUS_FLOW.map((item, index) => ({
    name: item,
    active: index <= currentIndex,
    current: index === currentIndex
  }));
}

function buildFilterSummary(filter, patternOptions, progressOptions, sortOptions) {
  const parts = [];
  if (filter.patternIndex > 0) {
    parts.push(`纸样：${patternOptions[filter.patternIndex].label}`);
  }
  if (filter.progressIndex > 0) {
    parts.push(`进度：${progressOptions[filter.progressIndex]}`);
  }
  const sortItem = sortOptions.find((item) => item.value === filter.sort);
  parts.push(`排序：${sortItem ? sortItem.label : "按截止日期"}`);
  return parts.join(" ｜ ");
}

function buildSelectionSummary(state, form, editingId) {
  const { fabricMap, patternMap, accessoryMap, toolMap } = getReferenceMaps(state);
  const selectedFabric = fabricMap[form.fabricId];
  const selectedPattern = patternMap[form.patternId];
  const editingPlan = editingId ? state.plans.find((item) => item._id === editingId) : null;
  const lockedBefore = editingPlan && selectedFabric && editingPlan.fabricId === selectedFabric._id && getProgressIndex(editingPlan.progress) >= 1;
  const availableLength = selectedFabric
    ? roundToTwo(selectedFabric.remainLength + (lockedBefore ? editingPlan.useLength : 0))
    : 0;
  const useLength = roundToTwo(toNumber(form.useLength));
  const nextRemainLength = selectedFabric
    ? roundToTwo(availableLength - (getProgressIndex(form.progress) >= 1 ? useLength : 0))
    : 0;

  return {
    fabricSummary: selectedFabric
      ? {
          _id: selectedFabric._id,
          name: selectedFabric.name,
          image: selectedFabric.image || "",
          coverLabel: selectedFabric.name.slice(0, 1),
          meta: `${selectedFabric.material || "未设置材质"} ｜ ${selectedFabric.shop || "未填写店铺"}`,
          remainText: formatLength(selectedFabric.remainLength),
          nextRemainText: formatLength(nextRemainLength),
          warning: getProgressIndex(form.progress) >= 1 && nextRemainLength < 0
        }
      : null,
    patternSummary: selectedPattern
      ? {
          _id: selectedPattern._id,
          name: selectedPattern.name,
          image: selectedPattern.image || "",
          coverLabel: selectedPattern.name.slice(0, 1),
          meta: `${selectedPattern.type || "未分类"} ｜ ${selectedPattern.size || "未填写尺码"} ｜ ${selectedPattern.source || "未填写来源"}`
        }
      : null,
    progressTrack: decorateStatusFlow(form.progress),
    accessorySummary: (form.accessoryIds || []).map((id) => accessoryMap[id]).filter(Boolean),
    toolSummary: (form.toolIds || []).map((id) => toolMap[id]).filter(Boolean)
  };
}

function decorateResourceOptions(options, selectedIds) {
  return options.map((item) => ({
    ...item,
    selected: (selectedIds || []).includes(item.value)
  }));
}

Page({
  data: {
    stats: [],
    plans: [],
    patternFilterOptions: [{ label: "全部", value: "" }],
    progressFilterOptions: ["全部"].concat(STATUS_FLOW),
    fabricOptions: [{ label: "请选择布料", value: "" }],
    patternOptions: [{ label: "不关联纸样", value: "" }],
    accessoryOptions: [],
    toolOptions: [],
    sortOptions: [
      { value: "recent", label: "最近更新" },
      { value: "deadline", label: "按截止日期" },
      { value: "progress", label: "按进度" }
    ],
    statusFlow: STATUS_FLOW,
    filter: {
      patternIndex: 0,
      progressIndex: 0,
      sort: "deadline"
    },
    showForm: false,
    filterOpen: false,
    filterSummary: "排序：按截止日期",
    editingId: "",
    form: createEmptyForm(),
    fabricPickerIndex: 0,
    patternPickerIndex: 0,
    fabricSummary: null,
    patternSummary: null,
    progressTrack: decorateStatusFlow(STATUS_FLOW[0]),
    accessorySummary: [],
    toolSummary: []
  },

  onShow() {
    const app = getApp();
    const pendingState = app.consumePendingPageState("plan");
    this.refreshPage();
    if (pendingState) {
      this.applyPendingPageState(pendingState);
    }
    const action = app.consumePendingQuickAction();
    if (action === "add-plan") {
      this.openCreateForm(true);
    }
  },

  onPullDownRefresh() {
    this.refreshPage();
    wx.stopPullDownRefresh();
  },

  refreshPage() {
    const state = getState();
    const patternFilterOptions = [{ label: "全部", value: "" }].concat(state.patterns.map((item) => ({
      label: item.name,
      value: item._id
    })));
    const patternIndex = Math.min(this.data.filter.patternIndex, patternFilterOptions.length - 1);
    const normalizedFilter = {
      ...this.data.filter,
      patternIndex
    };
    const filter = {
      ...normalizedFilter,
      patternId: patternIndex > 0 && patternFilterOptions[patternIndex]
        ? patternFilterOptions[patternIndex].value
        : "",
      progress: normalizedFilter.progressIndex > 0 ? STATUS_FLOW[normalizedFilter.progressIndex - 1] : ""
    };
    const fabricOptions = [{ label: "请选择布料", value: "" }].concat(state.fabrics.map((item) => ({
      label: `${item.name}（剩余 ${item.remainLength.toFixed(2)}m）`,
      value: item._id
    })));
    const patternOptions = [{ label: "不关联纸样", value: "" }].concat(state.patterns.map((item) => ({
      label: `${item.name}（${item.type || "未分类"}）`,
      value: item._id
    })));
    const accessoryOptions = state.accessories.map((item) => ({
      value: item._id,
      label: `${item.name}（${item.stockQty}${item.unit}）`
    }));
    const toolOptions = state.tools.map((item) => ({
      value: item._id,
      label: `${item.name}（${item.status}）`
    }));

    this.setData({
      filter: normalizedFilter,
      stats: buildStats(state.plans),
      plans: decoratePlans(state, filter),
      patternFilterOptions,
      filterSummary: buildFilterSummary(normalizedFilter, patternFilterOptions, this.data.progressFilterOptions, this.data.sortOptions),
      fabricOptions,
      patternOptions,
      accessoryOptions: decorateResourceOptions(accessoryOptions, this.data.form.accessoryIds),
      toolOptions: decorateResourceOptions(toolOptions, this.data.form.toolIds)
    });

    if (this.data.showForm) {
      const summary = buildSelectionSummary(state, this.data.form, this.data.editingId);
      this.setData(summary);
    }
  },

  scrollToFormTop() {
    wx.nextTick(() => {
      wx.pageScrollTo({
        selector: "#plan-form-anchor",
        duration: 220,
        fail: () => {
          wx.pageScrollTo({
            scrollTop: 480,
            duration: 220
          });
        }
      });
    });
  },

  applyPendingPageState(pendingState) {
    const nextFilter = pendingState.filter
      ? {
          ...this.data.filter,
          ...pendingState.filter
        }
      : this.data.filter;
    this.setData({
      filter: nextFilter
    }, () => {
      this.refreshPage();
      if (pendingState.editPlanId) {
        this.openEditFormById(pendingState.editPlanId, true);
        return;
      }
      if (pendingState.createPlanPreset) {
        this.openCreateForm(true, pendingState.createPlanPreset);
      }
    });
  },

  openCreateForm(shouldScroll, preset) {
    const form = {
      ...createEmptyForm(),
      ...(preset || {})
    };
    const fabricPickerIndex = this.data.fabricOptions.findIndex((item) => item.value === form.fabricId);
    const patternPickerIndex = this.data.patternOptions.findIndex((item) => item.value === form.patternId);
    this.setData({
      showForm: true,
      editingId: "",
      form,
      fabricPickerIndex: fabricPickerIndex >= 0 ? fabricPickerIndex : 0,
      patternPickerIndex: patternPickerIndex >= 0 ? patternPickerIndex : 0,
      fabricSummary: null,
      patternSummary: null,
      progressTrack: decorateStatusFlow(form.progress),
      accessorySummary: [],
      toolSummary: [],
      accessoryOptions: decorateResourceOptions(this.data.accessoryOptions, form.accessoryIds),
      toolOptions: decorateResourceOptions(this.data.toolOptions, form.toolIds)
    });
    this.setData(buildSelectionSummary(getState(), form, ""));
    if (shouldScroll) {
      this.scrollToFormTop();
    }
  },

  cancelForm() {
    const form = createEmptyForm();
    this.setData({
      showForm: false,
      editingId: "",
      form,
      fabricPickerIndex: 0,
      patternPickerIndex: 0,
      fabricSummary: null,
      patternSummary: null,
      progressTrack: decorateStatusFlow(form.progress),
      accessorySummary: [],
      toolSummary: [],
      accessoryOptions: decorateResourceOptions(this.data.accessoryOptions, form.accessoryIds),
      toolOptions: decorateResourceOptions(this.data.toolOptions, form.toolIds)
    });
  },

  openEditFormById(id, shouldScroll) {
    const state = getState();
    const target = state.plans.find((item) => item._id === id);
    if (!target) {
      return;
    }
    const fabricPickerIndex = this.data.fabricOptions.findIndex((item) => item.value === target.fabricId);
    const patternPickerIndex = this.data.patternOptions.findIndex((item) => item.value === target.patternId);
    const nextForm = {
      ...createEmptyForm(),
      ...target,
      useLength: formatDecimalText(target.useLength)
    };
    this.setData({
      showForm: true,
      editingId: id,
      form: nextForm,
      fabricPickerIndex: fabricPickerIndex >= 0 ? fabricPickerIndex : 0,
      patternPickerIndex: patternPickerIndex >= 0 ? patternPickerIndex : 0,
      accessoryOptions: decorateResourceOptions(this.data.accessoryOptions, nextForm.accessoryIds),
      toolOptions: decorateResourceOptions(this.data.toolOptions, nextForm.toolIds)
    });
    this.setData(buildSelectionSummary(state, nextForm, id));
    if (shouldScroll) {
      this.scrollToFormTop();
    }
  },

  editPlan(event) {
    const { id } = event.currentTarget.dataset;
    this.openEditFormById(id, true);
  },

  openPlanDetail(event) {
    const { id } = event.currentTarget.dataset;
    if (!id) {
      return;
    }
    wx.navigateTo({
      url: `/pages/plan-detail/index?id=${id}`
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
        patternIndex: 0,
        progressIndex: 0,
        sort: "deadline"
      },
      filterSummary: "排序：按截止日期"
    });
    this.refreshPage();
  },

  onProgressFilterChange(event) {
    this.setData({
      "filter.progressIndex": Number(event.detail.value)
    });
    this.refreshPage();
  },

  onPatternFilterChange(event) {
    this.setData({
      "filter.patternIndex": Number(event.detail.value)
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
    const form = {
      ...this.data.form,
      [key]: event.detail.value
    };
    this.setData({
      form
    });
    this.setData(buildSelectionSummary(getState(), form, this.data.editingId));
  },

  onDecimalBlur(event) {
    const key = event.currentTarget.dataset.key;
    const value = this.data.form[key];
    if (value === "" || value === null || typeof value === "undefined") {
      return;
    }
    const form = {
      ...this.data.form,
      [key]: formatDecimalText(value)
    };
    this.setData({
      form
    });
    this.setData(buildSelectionSummary(getState(), form, this.data.editingId));
  },

  onFabricChange(event) {
    const index = Number(event.detail.value);
    const form = {
      ...this.data.form,
      fabricId: this.data.fabricOptions[index].value
    };
    this.setData({
      fabricPickerIndex: index,
      form
    });
    this.setData(buildSelectionSummary(getState(), form, this.data.editingId));
  },

  onPatternChange(event) {
    const index = Number(event.detail.value);
    const form = {
      ...this.data.form,
      patternId: this.data.patternOptions[index].value
    };
    this.setData({
      patternPickerIndex: index,
      form
    });
    this.setData(buildSelectionSummary(getState(), form, this.data.editingId));
  },

  onDateChange(event) {
    const key = event.currentTarget.dataset.key;
    const form = {
      ...this.data.form,
      [key]: event.detail.value
    };
    this.setData({
      form
    });
  },

  chooseProgress(event) {
    const form = {
      ...this.data.form,
      progress: event.currentTarget.dataset.value
    };
    this.setData({
      form
    });
    this.setData(buildSelectionSummary(getState(), form, this.data.editingId));
  },

  toggleAccessory(event) {
    const id = event.currentTarget.dataset.id;
    const currentIds = this.data.form.accessoryIds || [];
    const nextIds = currentIds.includes(id)
      ? currentIds.filter((item) => item !== id)
      : currentIds.concat(id);
    const form = {
      ...this.data.form,
      accessoryIds: nextIds
    };
    this.setData({
      form,
      accessoryOptions: decorateResourceOptions(this.data.accessoryOptions, nextIds)
    });
    this.setData(buildSelectionSummary(getState(), form, this.data.editingId));
  },

  toggleTool(event) {
    const id = event.currentTarget.dataset.id;
    const currentIds = this.data.form.toolIds || [];
    const nextIds = currentIds.includes(id)
      ? currentIds.filter((item) => item !== id)
      : currentIds.concat(id);
    const form = {
      ...this.data.form,
      toolIds: nextIds
    };
    this.setData({
      form,
      toolOptions: decorateResourceOptions(this.data.toolOptions, nextIds)
    });
    this.setData(buildSelectionSummary(getState(), form, this.data.editingId));
  },

  openResources() {
    wx.navigateTo({
      url: "/pages/resources/index"
    });
  },

  chooseFinishImage() {
    wx.chooseMedia({
      count: 1,
      mediaType: ["image"],
      sourceType: ["album", "camera"],
      success: async (result) => {
        const file = result.tempFiles[0];
        const croppedImage = file ? await cropImage(file.tempFilePath) : "";
        const uploadedImage = croppedImage ? await uploadImageAsset(croppedImage, "plan-finish") : "";
        const form = {
          ...this.data.form,
          finishImage: uploadedImage
        };
        this.setData({
          form
        });
      }
    });
  },

  previewFinishImage() {
    if (!this.data.form.finishImage) {
      return;
    }
    previewImageList([this.data.form.finishImage], this.data.form.finishImage);
  },

  savePlan() {
    const form = this.data.form;
    const isEditing = Boolean(this.data.editingId);
    if (!form.title.trim() || !form.fabricId || !form.useLength) {
      wx.showToast({
        title: "请先填写作品名称、布料和用料长度",
        icon: "none"
      });
      return;
    }

    try {
      upsertPlan({
        ...form,
        useLength: roundToTwo(toNumber(form.useLength))
      }, this.data.editingId || undefined);
      this.cancelForm();
      this.refreshPage();
      wx.showToast({
        title: isEditing ? "计划已更新" : "计划已新增",
        icon: "success"
      });
    } catch (error) {
      wx.showToast({
        title: error.message || "保存失败",
        icon: "none"
      });
    }
  },

  stepPlan(event) {
    const { id, direction } = event.currentTarget.dataset;
    const state = getState();
    const target = state.plans.find((item) => item._id === id);
    if (!target) {
      return;
    }
    const currentIndex = getProgressIndex(target.progress);
    const nextIndex = direction === "back" ? currentIndex - 1 : currentIndex + 1;
    if (nextIndex < 0 || nextIndex >= STATUS_FLOW.length) {
      return;
    }

    try {
      updatePlanProgress(id, STATUS_FLOW[nextIndex]);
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

  deletePlan(event) {
    const { id } = event.currentTarget.dataset;
    wx.showModal({
      title: "删除确认",
      content: "删除后不可恢复，确认继续吗？",
      success: ({ confirm }) => {
        if (!confirm) {
          return;
        }
        removePlan(id);
        this.refreshPage();
        wx.showToast({
          title: "已删除",
          icon: "success"
        });
      }
    });
  }
});
