# 缝纫助手技术架构

更新时间：2026-04-15

## 1. 当前技术选型

- 客户端：微信小程序原生框架
- 页面层：`WXML + WXSS + JavaScript`
- 状态层：本地 `storage` 服务统一管理
- 云接入：已接入 `wx.cloud` 初始化、微信登录态回填、云端状态读写与图片上传；未绑定云环境时自动回退本地模式
- 任务同步：Multica CLI + 本地 backlog 脚本

## 2. 当前目录职责

- `miniprogram/app.*`：应用入口、全局主题、路由与 Tab
- `miniprogram/pages/home`：首页仪表盘
- `miniprogram/pages/fabric`：布料管理
- `miniprogram/pages/pattern`：纸样管理
- `miniprogram/pages/plan`：计划管理
- `miniprogram/pages/settings`：分类与数据设置
- `miniprogram/services/helpers.js`：格式化与业务基础方法
- `miniprogram/services/storage.js`：本地数据模型、自动扣减逻辑、分类管理
- `miniprogram/services/cloud.js`：云开发初始化、云端状态同步、图片上传与预览辅助

## 3. 数据模型

### fabric

```json
{
  "_id": "fabric-xxx",
  "name": "樱雾粉棉布",
  "image": "",
  "images": [],
  "material": "棉",
  "color": "粉",
  "totalLength": 3.5,
  "usedLength": 1.8,
  "remainLength": 1.7,
  "cost": 86,
  "shop": "暖风布行",
  "pattern": "细条纹",
  "thickness": "中薄",
  "elastic": "无弹",
  "season": "春夏",
  "buyDate": "2026-04-08",
  "position": "A-01",
  "remark": "",
  "planCount": 1
}
```

### pattern

```json
{
  "_id": "pattern-xxx",
  "name": "法式基础衬衫",
  "image": "",
  "type": "上衣",
  "size": "M",
  "difficulty": "中等",
  "source": "自绘版",
  "fitFabric": "棉、麻、真丝",
  "position": "纸样夹 1",
  "remark": "",
  "useCount": 1
}
```

### plan

```json
{
  "_id": "plan-xxx",
  "title": "春日衬衫",
  "fabricId": "fabric-rose-cotton",
  "patternId": "pattern-shirt",
  "useLength": 1.8,
  "startDate": "2026-04-13",
  "endDate": "2026-04-18",
  "progress": "已裁剪",
  "remark": "",
  "finishImage": ""
}
```

### category

```json
{
  "type": "material",
  "name": "棉",
  "sort": 1,
  "isDefault": true
}
```

## 4. 自动扣减规则

当前由 `storage.js` 统一托管：

1. 计划保存或更新后，重新计算所有布料 `usedLength`
2. 只有处于锁定状态的计划会参与布料占用
3. 如果任何布料 `remainLength < 0`，则拦截计划保存
4. 纸样 `useCount` 由关联计划数自动回填

## 5. 云开发现状

当前代码已经接入以下能力：

1. 小程序启动时自动初始化 `wx.cloud`
2. 通过云函数读取/写入整包业务状态
3. 通过云函数回填当前微信用户 `openid`
4. 布料、纸样、成品图上传时优先上传到云存储

要在真机或开发者工具里正式启用，还需要满足：

1. 绑定可用云环境 `envId`，或在当前项目里设置默认云环境
2. 部署 `syncSewingState` 云函数
3. 开通云数据库集合 `sewing_assistant_state`

如果这些条件未满足，应用会自动回退到本地模式继续可用。
