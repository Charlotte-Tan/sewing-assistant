const cloud = require("wx-server-sdk");

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const COLLECTION_NAME = "sewing_assistant_state";

function nowText() {
  const date = new Date();
  const pad = (value) => (value < 10 ? `0${value}` : `${value}`);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

async function loadState(openid) {
  try {
    const result = await db.collection(COLLECTION_NAME).doc(openid).get();
    return result && result.data ? result.data : null;
  } catch (error) {
    return null;
  }
}

async function saveState(openid, state) {
  const current = await loadState(openid);
  const payload = {
    _id: openid,
    openid,
    state,
    updatedAt: (state && state.lastUpdatedAt) || nowText(),
    createdAt: current && current.createdAt ? current.createdAt : nowText()
  };
  await db.collection(COLLECTION_NAME).doc(openid).set({
    data: payload
  });
  return payload;
}

exports.main = async (event) => {
  const { action, state } = event || {};
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  if (!openid) {
    return {
      success: false,
      error: "openid not found"
    };
  }

  if (action === "save") {
    if (!state || typeof state !== "object") {
      return {
        success: false,
        error: "state is required"
      };
    }
    const saved = await saveState(openid, state);
    return {
      success: true,
      openid,
      nickName: "微信用户",
      updatedAt: saved.updatedAt
    };
  }

  const record = await loadState(openid);
  return {
    success: true,
    openid,
    nickName: "微信用户",
    state: record ? record.state : null,
    updatedAt: record ? record.updatedAt : ""
  };
};
