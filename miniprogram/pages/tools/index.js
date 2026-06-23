const { garmentPresets, seamAllowances, needleGuide } = require("../../data/toolkit");
const { roundToOne, toNumber } = require("../../services/helpers");

function calculateEstimate(preset, garmentLength, fabricWidth) {
  const length = toNumber(garmentLength);
  const width = toNumber(fabricWidth);
  if (!preset || !length || !width) {
    return null;
  }

  const panelCount = width >= preset.singlePanelMinWidth ? 1 : 2;
  const recommendedLength = roundToOne(length * preset.lengthRatio * panelCount + preset.extra);

  return {
    recommendedLength,
    yardage: roundToOne(recommendedLength / 91.44),
    panelCount,
    note: panelCount === 1 ? "当前门幅可以按单排估算。" : "当前门幅偏窄，按双片排料估算更稳妥。"
  };
}

Page({
  data: {
    presets: garmentPresets,
    seamAllowances,
    needleGuide,
    selectedIndex: 0,
    form: {
      garmentLength: "70",
      fabricWidth: "140"
    },
    result: null
  },

  onLoad() {
    this.refreshResult();
  },

  onPresetChange(event) {
    const selectedIndex = Number(event.detail.value);
    const preset = this.data.presets[selectedIndex];
    const result = calculateEstimate(
      preset,
      this.data.form.garmentLength,
      this.data.form.fabricWidth
    );
    this.setData({
      selectedIndex,
      result
    });
  },

  onInput(event) {
    const key = event.currentTarget.dataset.key;
    const form = {
      ...this.data.form,
      [key]: event.detail.value
    };
    const preset = this.data.presets[this.data.selectedIndex];
    const result = calculateEstimate(
      preset,
      form.garmentLength,
      form.fabricWidth
    );
    this.setData({
      form,
      result
    });
  },

  refreshResult() {
    const preset = this.data.presets[this.data.selectedIndex];
    const result = calculateEstimate(
      preset,
      this.data.form.garmentLength,
      this.data.form.fabricWidth
    );
    this.setData({ result });
  }
});
