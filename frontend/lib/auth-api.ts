import { api } from "@/lib/api";
import type { LoginInput } from "@/types/auth";
import type { ApiUser } from "@/lib/auth-context";

export async function getCsrfCookie(): Promise<void> {
  await api.get("/sanctum/csrf-cookie");
}

export async function loginRequest(
  input: LoginInput,
): Promise<ApiUser> {
  await getCsrfCookie();

  await api.post("/login", input);

  return getCurrentUser();
}

export async function getCurrentUser(): Promise<ApiUser> {
  const response = await api.get<{ data: ApiUser }>("/api/v1/me");

  return response.data.data;
}

export async function logoutRequest(): Promise<void> {
  await getCsrfCookie();
  await api.post("/logout");
}
