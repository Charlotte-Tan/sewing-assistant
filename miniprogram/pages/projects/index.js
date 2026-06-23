const { getState, updateState } = require("../../services/storage");
const { formatDateTime } = require("../../services/helpers");

const STATUS_FLOW = ["构思", "打版", "裁剪", "缝制", "完成"];

function buildBadgeClass(status) {
  if (status === "完成" || status === "缝制") {
    return "badge badge-finish";
  }
  if (status === "裁剪") {
    return "badge badge-cut";
  }
  return "badge badge-draft";
}

function decorateProjects(projects) {
  return projects.map((item) => ({
    ...item,
    badgeClass: buildBadgeClass(item.status)
  }));
}

Page({
  data: {
    form: {
      name: "",
      category: "",
      fabric: "",
      status: STATUS_FLOW[0],
      note: ""
    },
    statusFlow: STATUS_FLOW,
    projects: []
  },

  onShow() {
    const state = getState();
    this.setData({
      projects: decorateProjects(state.projects || [])
    });
  },

  onInput(event) {
    const key = event.currentTarget.dataset.key;
    this.setData({
      [`form.${key}`]: event.detail.value
    });
  },

  chooseStatus(event) {
    const status = event.currentTarget.dataset.status;
    this.setData({
      "form.status": status
    });
  },

  addProject() {
    const form = this.data.form;
    if (!form.name.trim()) {
      wx.showToast({
        title: "请先填写项目名称",
        icon: "none"
      });
      return;
    }
    const current = getState();
    const updatedAt = formatDateTime(new Date());
    const nextProjects = [
      {
        id: `project-${Date.now()}`,
        name: form.name.trim(),
        category: form.category.trim() || "未分类",
        fabric: form.fabric.trim() || "待确认",
        status: form.status,
        note: form.note.trim(),
        updatedAt
      },
      ...(current.projects || [])
    ];
    updateState({ projects: nextProjects });
    this.setData({
      projects: decorateProjects(nextProjects),
      form: {
        name: "",
        category: "",
        fabric: "",
        status: STATUS_FLOW[0],
        note: ""
      }
    });
    wx.showToast({
      title: "项目已创建",
      icon: "success"
    });
  },

  advanceProject(event) {
    const id = event.currentTarget.dataset.id;
    const current = getState();
    const updatedAt = formatDateTime(new Date());
    const nextProjects = (current.projects || []).map((item) => {
      if (item.id !== id) {
        return item;
      }
      const index = STATUS_FLOW.indexOf(item.status);
      const nextStatus = STATUS_FLOW[Math.min(index + 1, STATUS_FLOW.length - 1)];
      return {
        ...item,
        status: nextStatus,
        updatedAt
      };
    });
    updateState({ projects: nextProjects });
    this.setData({
      projects: decorateProjects(nextProjects)
    });
  },

  removeProject(event) {
    const id = event.currentTarget.dataset.id;
    const current = getState();
    const nextProjects = (current.projects || []).filter((item) => item.id !== id);
    updateState({ projects: nextProjects });
    this.setData({
      projects: decorateProjects(nextProjects)
    });
    wx.showToast({
      title: "项目已删除",
      icon: "success"
    });
  }
});
