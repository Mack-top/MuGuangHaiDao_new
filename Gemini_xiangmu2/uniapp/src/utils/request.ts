import { getEnvConfig } from "../config/env";

/**
 * 复用原包 Http.ts / LoginApi.ts / ProtocolDefMgr.ts 请求封装
 */
export function requestApi<T = any>(options: {
  url: string;
  method?: "GET" | "POST";
  data?: Record<string, any>;
}): Promise<T> {
  const baseUrl = getEnvConfig().apiBaseUrl;
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${baseUrl}${options.url}`,
      method: options.method || "GET",
      data: options.data,
      header: {
        "Content-Type": "application/json",
      },
      success: (res) => {
        resolve(res.data as T);
      },
      fail: (err) => {
        reject(err);
      },
    });
  });
}

export function sendIslandProto(
  uid: string,
  proto: string,
  payload: Record<string, any> = {}
) {
  return requestApi({
    url: "/api/island/action",
    method: "POST",
    data: { uid, proto, ...payload },
  });
}

export function sendGmCommand(
  uid: string,
  func: string,
  payload: Record<string, any> = {}
) {
  return requestApi({
    url: `/api/admin/v2/user_gm_item/${func}`,
    method: "POST",
    data: { uid, operatorRole: "super_admin", ...payload },
  });
}
