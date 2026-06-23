const garmentPresets = [
  {
    id: "skirt",
    name: "基础半身裙",
    lengthRatio: 1.15,
    extra: 20,
    singlePanelMinWidth: 110,
    note: "适合直筒或轻微 A 字版型的快速估算。"
  },
  {
    id: "shirt",
    name: "基础衬衫",
    lengthRatio: 1.35,
    extra: 35,
    singlePanelMinWidth: 140,
    note: "含领口和袖片的常规余量。"
  },
  {
    id: "dress",
    name: "基础连衣裙",
    lengthRatio: 1.8,
    extra: 40,
    singlePanelMinWidth: 140,
    note: "适合无复杂拼接的日常款估算。"
  }
];

const seamAllowances = [
  { name: "普通拼缝", value: "1 cm", tip: "适用于大部分直线拼接。" },
  { name: "包边或拷边后缝合", value: "0.7 cm", tip: "减少边缘厚度，适合薄面料。" },
  { name: "下摆折边", value: "3 cm", tip: "裙摆和裤脚通常保留更宽余量。" },
  { name: "拉链位", value: "1.5 cm", tip: "预留安装空间更稳妥。" }
];

const needleGuide = [
  { fabric: "棉麻", needle: "11/75", thread: "40 支涤纶线", tip: "新手最稳定的常规组合。" },
  { fabric: "府绸或衬衫布", needle: "9/65", thread: "50 支涤纶线", tip: "更细的针迹能减少布面拉扯。" },
  { fabric: "牛仔或厚帆布", needle: "14/90", thread: "牛仔线", tip: "需要降低车速，减少跳针。" },
  { fabric: "针织布", needle: "圆头针 11/75", thread: "弹力线或常规线", tip: "圆头针更不易伤布。" }
];

module.exports = {
  garmentPresets,
  seamAllowances,
  needleGuide
};

