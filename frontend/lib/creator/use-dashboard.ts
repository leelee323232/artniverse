"use client";

import axios from "axios";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type MonthlyTotals = {
  monthlySales: number;
  monthlyOrders: number;
};

type CreatorDashboard = MonthlyTotals & {
  productCount: number;
  followerCount: number;
  sandbox: MonthlyTotals;
};

export function useCreatorDashboard(userId: string | null) {
  const [state, setState] = useState<{
    owner: string;
    stats: CreatorDashboard | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();

    void api.get<{ data: CreatorDashboard }>("/api/v1/me/creator-dashboard", {
      signal: controller.signal,
      timeout: 15000,
    }).then(({ data }) => {
      if (controller.signal.aborted) return;
      setState({ owner: userId, stats: data.data, error: null });
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      const message = status === 401 || status === 419
        ? "登入已過期，請重新登入。"
        : status === 403
          ? "此帳號尚未綁定創作者資料或沒有查詢權限。"
          : "統計資料載入失敗，請稍後重新整理。";
      setState({ owner: userId, stats: null, error: message });
    });

    return () => controller.abort();
  }, [userId]);

  const current = userId && state?.owner === userId ? state : null;
  return {
    stats: current?.stats ?? null,
    error: current?.error ?? null,
    loading: !!userId && !current,
  };
}
