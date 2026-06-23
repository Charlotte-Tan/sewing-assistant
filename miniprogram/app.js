const { fetchCloudState, flushCloudStateSync, initCloud, queueCloudStateSync } = require("./services/cloud");
const { getState, replaceState } = require("./services/storage");

App({
  globalData: {
    brandName: "缝纫管理",
    pendingQuickAction: "",
    pendingPageState: {},
    syncMode: "local",
    cloudReady: false,
    loggedIn: false,
    nickName: "游客",
    userOpenId: "",
    syncStatus: "idle",
    lastCloudSyncAt: "",
    lastCloudError: ""
  },

  onLaunch() {
    const localState = getState();
    this.globalData.nickName = (localState.session && localState.session.nickName) || "游客";
    const cloud = initCloud();
    this.globalData.syncMode = cloud.mode;
    this.globalData.cloudReady = cloud.ready;
    if (cloud.ready) {
      this.bootstrapCloudState();
    }
  },

  notifyCloudStateReady() {
    const pages = getCurrentPages();
    pages.forEach((page) => {
      if (page && typeof page.onCloudStateReady === "function") {
        page.onCloudStateReady();
      }
    });
  },

  async bootstrapCloudState() {
    const localState = getState();
    this.globalData.syncStatus = "syncing";
    try {
      const remote = await fetchCloudState();
      const nickName = remote.nickName || (localState.session && localState.session.nickName) || "微信用户";
      const loggedIn = Boolean(remote.openid);
      this.globalData.userOpenId = remote.openid || "";
      this.globalData.nickName = nickName;
      this.globalData.loggedIn = loggedIn;
      this.globalData.syncMode = "cloud";
      this.globalData.cloudReady = true;

      const localWithCloudSession = {
        ...localState,
        session: {
          ...(localState.session || {}),
          syncMode: "cloud",
          loggedIn,
          nickName
        }
      };

      const shouldUseRemoteState = Boolean(
        remote.state &&
        remote.state.lastUpdatedAt &&
        (!localState.lastUpdatedAt || remote.state.lastUpdatedAt > localState.lastUpdatedAt)
      );

      const nextState = shouldUseRemoteState
        ? {
            ...remote.state,
            session: {
              ...((remote.state && remote.state.session) || {}),
              syncMode: "cloud",
              loggedIn,
              nickName
            }
          }
        : localWithCloudSession;

      replaceState(nextState, {
        skipCloudSync: true
      });

      if (!shouldUseRemoteState) {
        queueCloudStateSync(nextState);
        await flushCloudStateSync();
      }

      this.globalData.syncStatus = "synced";
      this.globalData.lastCloudSyncAt = nextState.lastUpdatedAt || "";
      this.globalData.lastCloudError = "";
      this.notifyCloudStateReady();
    } catch (error) {
      replaceState({
        ...localState,
        session: {
          ...(localState.session || {}),
          syncMode: "local",
          loggedIn: false,
          nickName: (localState.session && localState.session.nickName) || "游客"
        }
      }, {
        skipCloudSync: true
      });
      this.globalData.syncMode = "local";
      this.globalData.cloudReady = false;
      this.globalData.loggedIn = false;
      this.globalData.syncStatus = "error";
      this.globalData.lastCloudError = error.message || "cloud bootstrap failed";
      this.notifyCloudStateReady();
    }
  },

  setPendingQuickAction(action) {
    this.globalData.pendingQuickAction = action;
  },

  consumePendingQuickAction() {
    const action = this.globalData.pendingQuickAction;
    this.globalData.pendingQuickAction = "";
    return action;
  },

  setPendingPageState(page, state) {
    this.globalData.pendingPageState[page] = state;
  },

  consumePendingPageState(page) {
    const state = this.globalData.pendingPageState[page];
    delete this.globalData.pendingPageState[page];
    return state;
  }
});
