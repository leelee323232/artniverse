"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { Navigation } from "@/components/navigation";
import { UniverseBackground } from "@/components/universe-background";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { withdrawalStatusText, type Withdrawal } from "@/lib/creator/withdrawals";

export function WithdrawalShell({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return <div className="relative min-h-screen">
    <UniverseBackground /><Navigation />
    <main className="container relative z-10 mx-auto max-w-6xl space-y-6 px-4 pb-20 pt-24">
      <header>
        <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2"><Link href="/creator-portal/wallet/"><ArrowLeft className="h-4 w-4" />返回錢包</Link></Button>
        <h1 className="text-3xl font-bold">{title}</h1>
        <p className="mt-2 text-muted-foreground">{description}</p>
      </header>
      <WithdrawalPreviewNotice />
      {children}
    </main>
  </div>;
}
export function WithdrawalPreviewNotice() {
  return <div role="note" className="flex gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
    <AlertCircle className="h-5 w-5 shrink-0" aria-hidden />
    <p>目前為提領流程預覽，銀行帳戶、餘額、紀錄與送件皆為示範，不會綁定真實帳戶或申請提領。資料僅在目前分頁暫存，重新整理會重設。請使用測試帳號、圖片與文件，勿輸入真實銀行帳號或上傳真實身分證。</p>
  </div>;
}
export function WithdrawalStatusBadge({ row }: { row: Withdrawal }) {
  return <Badge variant="outline" className={row.rejectedAt ? "border-red-500/40 text-red-400" : row.status === "paid" ? "border-green-500/40 text-green-400" : row.status === "awaiting_documents" ? "border-blue-500/40 text-blue-400" : "border-amber-500/40 text-amber-400"}>
    {withdrawalStatusText(row)}
  </Badge>;
}
export function WithdrawalError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <div role="alert" className="space-y-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4">
    <p className="text-sm text-destructive">{message}</p>
    {onRetry && <Button type="button" variant="outline" size="sm" onClick={onRetry}>重新載入</Button>}
  </div>;
}
export function WithdrawalImagePreview({ file }: { file: File }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  if (!url) return null;
  // 使用 blob URL，離開此欄位立即釋放，不保存證件影像。
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="已選擇的測試證件照片預覽" className="mt-3 h-44 w-full rounded-lg border border-border/50 bg-black/20 object-contain" />;
}
