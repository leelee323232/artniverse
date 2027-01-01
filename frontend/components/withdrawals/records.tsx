"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getWithdrawals, useWithdrawalResource, WITHDRAWAL_TABS, withdrawalDate, withdrawalDetailHref, withdrawalMoney, type WithdrawalOwner, type WithdrawalStatus } from "@/lib/creator/withdrawals";

import { WithdrawalError, WithdrawalStatusBadge } from "./shared";

export function WithdrawalRecords() {
  const [status, setStatus] = useState<WithdrawalStatus>("pending_review");
  const [page, setPage] = useState(1);
  const load = useCallback((owner: WithdrawalOwner) => getWithdrawals(owner, status, page), [status, page]);
  const resource = useWithdrawalResource(load);
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Tabs value={status} onValueChange={value => { setStatus(value as WithdrawalStatus); setPage(1); }}>
        <TabsList className="h-auto flex-wrap">
          {WITHDRAWAL_TABS.map(tab => <TabsTrigger key={tab.value} value={tab.value}>{tab.label}</TabsTrigger>)}
        </TabsList>
      </Tabs>
      <Button type="button" variant="outline" size="sm" onClick={resource.reload} disabled={resource.loading}><RefreshCw className="h-4 w-4" />更新紀錄</Button>
    </div>
    {status === "awaiting_documents" && <p className="text-sm text-muted-foreground">此頁籤包含待補件與已提交檔案、等待後台審核放款的申請。</p>}
    <p className="text-xs text-muted-foreground md:hidden">可左右滑動表格，查看完整欄位與操作。</p>
    {resource.error && <WithdrawalError message={resource.error} onRetry={resource.reload} />}
    <Card className="overflow-hidden border-border/50 bg-card/30">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] whitespace-nowrap text-left text-sm">
          <caption className="sr-only">{WITHDRAWAL_TABS.find(tab => tab.value === status)?.label}提領紀錄</caption>
          <thead className="bg-white/5 text-muted-foreground"><tr>
            {["品牌名稱", "姓名", "申請金額", "申請日期", "操作"].map(label => <th key={label} scope="col" className="p-4 font-medium">{label}</th>)}
          </tr></thead>
          <tbody>
            {resource.loading ? <tr><td colSpan={5} className="p-8 text-center" role="status">載入提領紀錄中…</td></tr> : resource.data?.data.length ? resource.data.data.map(row => <tr key={row.id} className="border-t border-border/30">
              <td className="p-4">{row.brandName}</td><td className="p-4">{row.name}</td>
              <td className="p-4 font-semibold tabular-nums">{withdrawalMoney(row.amount)}</td>
              <td className="p-4">{withdrawalDate(row.createdAt)}</td>
              <td className="space-y-2 p-4"><WithdrawalStatusBadge row={row} /><br /><Button asChild variant="outline" size="sm"><Link href={withdrawalDetailHref(row.id)}>查看明細</Link></Button></td>
            </tr>) : <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">{resource.error ? "紀錄尚未載入成功。" : "目前沒有此狀態的提領申請。"}</td></tr>}
          </tbody>
        </table>
      </div>
    </Card>
    {resource.data && <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
      <span>共 {resource.data.meta.total} 筆，第 {resource.data.meta.currentPage} / {resource.data.meta.lastPage} 頁</span>
      <div className="flex gap-2"><Button type="button" variant="outline" size="sm" disabled={resource.loading || resource.data.meta.currentPage <= 1} onClick={() => setPage(resource.data!.meta.currentPage - 1)}>上一頁</Button>
      <Button type="button" variant="outline" size="sm" disabled={resource.loading || resource.data.meta.currentPage >= resource.data.meta.lastPage} onClick={() => setPage(resource.data!.meta.currentPage + 1)}>下一頁</Button></div>
    </div>}
  </div>;
}
