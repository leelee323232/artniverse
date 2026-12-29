import axios from "axios";
import { api } from "@/lib/api";

export type SuperSubscription = {
  enabled: boolean;
  price: number;
  benefits: string[];
};

const endpoint = "/api/v1/me/super-subscription";

function readSettings(response: { data: SuperSubscription }): SuperSubscription {
  const settings = response?.data;
  if (
    typeof settings?.enabled !== "boolean" ||
    !Number.isInteger(settings.price) ||
    !Array.isArray(settings.benefits) ||
    !settings.benefits.every((benefit) => typeof benefit === "string")
  ) {
    throw new Error("Invalid super subscription response");
  }
  return settings;
}

export async function fetchSuperSubscription(signal: AbortSignal) {
  const { data } = await api.get<{ data: SuperSubscription }>(endpoint, { signal, timeout: 15000 });
  return readSettings(data);
}

export async function saveSuperSubscription(settings: SuperSubscription, signal: AbortSignal) {
  await api.get("/sanctum/csrf-cookie", { signal, timeout: 15000 });
  const payload = settings.enabled ? settings : { enabled: false };
  const { data } = await api.patch<{ data: SuperSubscription }>(endpoint, payload, { signal, timeout: 30000 });
  return readSettings(data);
}

export function superSubscriptionError(error: unknown, saving: boolean): string {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 401 || status === 419) return "登入已過期，請重新登入。";
    if (status === 403) return "僅限已啟用的創作者管理自己的超級訂閱。";
    if (status === 429) return "操作過於頻繁，請稍後再試。";
    if (status === 422) {
      const errors = error.response?.data?.errors;
      const message = Object.values(errors ?? {}).flat().find((value) => typeof value === "string");
      if (typeof message === "string") return message;
      return "請確認訂閱金額與福利內容。";
    }
  }
  return saving
    ? "無法確認儲存結果，請稍後再試。"
    : "目前無法取得超級訂閱設定。";
}
