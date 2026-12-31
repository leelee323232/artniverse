"use client";

import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { ArrowLeft, Calendar, DollarSign, TrendingUp, Wallet } from "lucide-react";
import { Navigation } from "@/components/navigation";
import { UniverseBackground } from "@/components/universe-background";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { WithdrawalRecords } from "@/components/withdrawals/records";
import { WithdrawalPreviewNotice } from "@/components/withdrawals/shared";
import { getWithdrawalSummary, useWithdrawalResource, withdrawalMoney } from "@/lib/creator/withdrawals";

const balanceCards = [
  { field: "balance", label: "錢包餘額", icon: DollarSign, color: "bg-green-500/20 text-green-500" },
  { field: "heldAmount", label: "凍結金額", icon: Calendar, color: "bg-yellow-500/20 text-yellow-500" },
  { field: "monthlyEarnings", label: "本月收益", icon: TrendingUp, color: "bg-primary/20 text-primary" },
  { field: "totalEarnings", label: "累計收益", icon: Wallet, color: "bg-secondary/20 text-secondary" },
] as const;

const sources = { product: "商品銷售", super_subscription: "超級訂閱" };
const statuses = { credited: "已入帳", held: "部分退款，分潤凍結中", refunded: "已退款" };
type Environment = "production" | "sandbox";
type Transaction = {
  id: string;
  source: keyof typeof sources;
  orderId: string | null;
  title: string;
  creatorPercent: number;
  unitPrice: number;
  unitCost: number | null;
  quantity: number;
  amount: number;
  status: keyof typeof statuses;
  creditedAt: string | null;
  updatedAt: string;
};
type WalletResponse = {
  data: {
    balance: number;
    heldAmount: number;
    monthlyEarnings: number;
    totalEarnings: number;
    monthlySources: Record<keyof typeof sources, number>;
    transactions: Transaction[];
  };
  meta: { environment: Environment; month: string; current_page: number; last_page: number; total: number };
};

const money = (value: number) => `NT$ ${value.toLocaleString("zh-TW")}`;
const dateTime = new Intl.DateTimeFormat("zh-TW", {
  timeZone: "Asia/Taipei", dateStyle: "short", timeStyle: "short",
});

function WalletTransaction({ item }: { item: Transaction }) {
  const credited = item.status === "credited";
  const date = credited && item.creditedAt ? item.creditedAt : item.updatedAt;
  return (
    <li className="flex flex-wrap justify-between gap-3 py-4 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 space-y-1">
        <p className="break-words font-medium">{item.title}</p>
        <p className="text-sm text-muted-foreground">
          {item.source === "product"
            ? `（單價 ${money(item.unitPrice)} − 成本 ${money(item.unitCost ?? 0)}）× ${item.quantity} 件 × ${item.creatorPercent}%`
            : `月費 ${money(item.unitPrice)} · 創作者分潤 ${item.creatorPercent}%`}
        </p>
        {item.orderId && <p className="break-all text-xs text-muted-foreground">訂單編號 {item.orderId}</p>}
        <time className="block text-xs text-muted-foreground" dateTime={date}>
          {dateTime.format(new Date(date))}
        </time>
      </div>
      <div className="text-right">
        <p className={credited ? "font-semibold text-green-500" : "text-muted-foreground"}>
          {credited ? "+" : "原分潤 "}{money(item.amount)}
        </p>
        <p className="text-xs text-muted-foreground">{statuses[item.status]}</p>
      </div>
    </li>
  );
}

export default function WalletPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (isLoading) return;
    if (!user) router.replace("/login/");
    else if (!user.is_creator) router.replace("/creator-apply/");
  }, [isLoading, user, router]);

  if (isLoading || !user?.is_creator) return null;
  return <CreatorWallet key={user.id} />;
}

function CreatorWallet() {
  const preview = useWithdrawalResource(getWithdrawalSummary);
  const [environment, setEnvironment] = useState<Environment>("sandbox");
  const [page, setPage] = useState(1);
  const [wallet, setWallet] = useState<WalletResponse | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void api.get<WalletResponse>("/api/v1/me/creator-wallet", {
      params: { environment, page, per_page: 20 },
      signal: controller.signal,
      timeout: 15000,
    }).then(({ data }) => {
      if (controller.signal.aborted) return;
      if (data.meta.environment !== environment || !Array.isArray(data.data.transactions)) {
        throw new Error("Invalid wallet response");
      }
      setWallet(data);
    }).catch((reason: unknown) => {
      if (controller.signal.aborted) return;
      const status = axios.isAxiosError(reason) ? reason.response?.status : undefined;
      if (status === 401 || status === 419) setError("登入已過期，請重新登入。");
      else if (status === 403) setError("此帳號尚未綁定啟用中的創作者。");
      else setError("無法載入錢包，請稍後再試。");
    });
    return () => controller.abort();
  }, [environment, page, attempt]);

  function changePage(nextPage: number) {
    setWallet(null);
    setError("");
    setPage(nextPage);
  }

  const data = wallet?.data;
  const meta = wallet?.meta;
  return (
    <div className="relative min-h-screen">
      <UniverseBackground />
      <Navigation />

      <div className="container mx-auto px-4 pt-24 pb-20">
        <div className="mb-8">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="mb-3 -ml-2 text-muted-foreground hover:text-foreground"
          >
            <Link href="/creator-portal/">
              <ArrowLeft className="h-4 w-4" />
              返回創作者控制台
            </Link>
          </Button>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-3xl font-bold text-foreground">錢包</h1>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline"><Link href="/creator-portal/wallet/withdraw/records/">提領進度</Link></Button>
              <Button asChild><Link href="/creator-portal/wallet/withdraw/"><DollarSign className="h-4 w-4" />提領款項</Link></Button>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {meta && `${meta.month} · `}{environment === "sandbox" ? "測試款僅供驗證，與正式收益分開計算。" : "目前僅開放查詢收益。"}
            </p>
            <select
              aria-label="錢包環境"
              className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
              value={environment}
              onChange={(event) => {
                setEnvironment(event.target.value as Environment);
                changePage(1);
              }}
            >
              <option value="sandbox">測試款</option>
              <option value="production">正式款</option>
            </select>
          </div>
        </div>

        <div className="mb-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {balanceCards.map(({ field, label, icon: Icon, color }) => (
            <Card key={label} className="border-border/50 bg-card/30 p-6 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{label}</p>
                  <p className="text-2xl font-bold text-foreground">{data ? money(data[field]) : "—"}</p>
                </div>
                <div className={`rounded-full p-3 ${color}`}>
                  <Icon className="h-6 w-6" aria-hidden />
                </div>
              </div>
            </Card>
          ))}
        </div>

        <section aria-labelledby="withdrawal-preview-title" className="mb-8 space-y-4 rounded-xl border border-border/50 bg-card/20 p-4 md:p-6">
          <div>
            <h2 id="withdrawal-preview-title" className="text-xl font-bold">提領操作預覽</h2>
            <p className="mt-2 text-sm text-muted-foreground">以下提領申請與進度為示範，不會影響上方錢包餘額、交易紀錄或正式／測試款。</p>
          </div>
          <WithdrawalPreviewNotice />
          {preview.data && <div className="grid gap-3 sm:grid-cols-2">
            <Card className="border-border/50 bg-card/30 p-4"><p className="text-sm text-muted-foreground">示範可提領餘額</p><p className="mt-1 text-xl font-bold">{withdrawalMoney(preview.data.availableBalance)}</p></Card>
            <Card className="border-border/50 bg-card/30 p-4"><p className="text-sm text-muted-foreground">示範申請中金額</p><p className="mt-1 text-xl font-bold">{withdrawalMoney(preview.data.reservedAmount)}</p></Card>
          </div>}
          <WithdrawalRecords />
        </section>

        <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
          <section aria-labelledby="wallet-transactions">
            <h2 id="wallet-transactions" className="mb-6 font-bold text-foreground">
              全部交易
            </h2>
            <Card className="border-border/50 bg-card/30 p-4 backdrop-blur-sm">
              {error ? (
                <div role="alert" className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>{error}</span>
                  <Button size="sm" variant="outline" onClick={() => {
                    setError("");
                    setAttempt((value) => value + 1);
                  }}>重試</Button>
                </div>
              ) : !data ? (
                <p role="status" className="text-sm text-muted-foreground">正在載入錢包…</p>
              ) : data.transactions.length === 0 ? (
                <p className="text-sm text-muted-foreground">目前沒有可顯示的分潤紀錄。</p>
              ) : (
                <ul className="divide-y divide-border/50">
                  {data.transactions.map((item) => <WalletTransaction key={item.id} item={item} />)}
                </ul>
              )}
              {meta && (meta.last_page > 1 || page > 1) && (
                <div className="mt-4 flex items-center justify-between gap-2 text-sm">
                  <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => changePage(page - 1)}>上一頁</Button>
                  <span>第 {meta.current_page} 頁，共 {meta.total} 筆</span>
                  <Button size="sm" variant="outline" disabled={page >= meta.last_page} onClick={() => changePage(page + 1)}>下一頁</Button>
                </div>
              )}
            </Card>
          </section>

          <Card className="self-start border-border/50 bg-card/30 p-6 backdrop-blur-sm">
            <h2 className="mb-4 font-bold text-foreground">本月收益來源</h2>
            {(["product", "super_subscription"] as const).map((source) => (
              <div key={source} className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{sources[source]}</span>
                <span className="font-bold text-foreground">{data ? money(data.monthlySources[source]) : "—"}</span>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </div>
  );
}
