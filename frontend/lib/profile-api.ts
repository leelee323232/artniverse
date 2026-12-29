import axios from "axios";
import { api } from "@/lib/api";
import type { ApiUser, MemberShippingFields } from "@/lib/auth-context";
import type { PickupStore } from "@/lib/pickup-store";

export type ProfileInput = MemberShippingFields & {
  name: string;
  phone: string;
  birthday: string | null;
  pickup_store?: PickupStore | null;
  bio: string | null;
};

export async function saveProfile(input: ProfileInput): Promise<ApiUser> {
  await api.get("/sanctum/csrf-cookie", { timeout: 15000 });
  return (await api.patch<{ data: ApiUser }>("/api/v1/me", input, { timeout: 30000 })).data.data;
}

export async function uploadAvatar(file: File): Promise<ApiUser> {
  await api.get("/sanctum/csrf-cookie", { timeout: 15000 });
  const form = new FormData();
  form.append("avatar", file);
  // Let the browser supply the multipart boundary.
  return (await api.post<{ data: ApiUser }>("/api/v1/me/avatar", form, { timeout: 90000 })).data.data;
}

export async function changeProfilePassword(
  input: { currentPassword: string; newPassword: string; confirmPassword: string },
  signal: AbortSignal,
): Promise<void> {
  await api.get("/sanctum/csrf-cookie", { signal, timeout: 15000 });
  const response = await api.put("/user/password", {
    current_password: input.currentPassword,
    password: input.newPassword,
    password_confirmation: input.confirmPassword,
  }, { signal, timeout: 30000 });

  if (response.status !== 204 && !String(response.headers["content-type"] ?? "").startsWith("application/json")) {
    throw new Error("Unexpected response from password endpoint");
  }
}

type PasswordChangeError = {
  message: string;
  field?: "currentPassword" | "newPassword" | "confirmPassword";
};

export function passwordChangeError(error: unknown): PasswordChangeError {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 401 || status === 419) return { message: "登入已失效，請重新登入後再試。" };
    if (status === 403) return { message: "此帳號目前無法變更密碼。" };
    if (status === 429) return { message: "操作過於頻繁，請稍後再試。" };
    if (status === 404 || status === 405) return { message: "密碼變更服務目前無法使用。" };
    if (status === 422) {
      const errors = error.response?.data?.errors;
      if (errors?.current_password) return { field: "currentPassword", message: "舊密碼不正確，請重新輸入。" };
      if (errors?.password || errors?.password_confirmation) {
        return { field: "newPassword", message: "請確認新密碼至少 8 個字元，且兩次輸入一致。" };
      }
      return { message: "密碼驗證失敗，請檢查輸入。" };
    }
  }
  return { message: "無法確認密碼是否已變更。請先用新密碼確認能否登入，再決定是否重試。" };
}

export function profileError(error: unknown): string {
  if (error instanceof Error && !axios.isAxiosError(error)) return error.message;
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 401 || status === 419) return "登入狀態已失效，請重新登入。";
    if (status === 413) return "圖片太大，請選擇較小的圖片（最多 5 MB）。";
    if (status === 429) return "操作過於頻繁，請稍後再試。";
    if (status === 404 || status === 405) return "個人資料服務尚未部署完成，請稍後再試。";
    const data = error.response?.data;
    if (status === 422 && data?.errors) return Object.values(data.errors).flat().join(" ");
    if (status === 503 && typeof data?.message === "string") return data.message;
  }
  return "無法確認儲存結果，請重新整理確認後再試。";
}
