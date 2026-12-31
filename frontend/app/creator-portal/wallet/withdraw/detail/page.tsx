"use client";

import { Suspense, useCallback, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, Download, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { WithdrawalDocumentUpload } from "@/components/withdrawals/document-upload";
import { WithdrawalError, WithdrawalShell, WithdrawalStatusBadge } from "@/components/withdrawals/shared";
import { useWithdrawalResource, downloadWithdrawalTemplate, getWithdrawal, withdrawalError, canUploadWithdrawal, withdrawalDate, withdrawalMoney, type WithdrawalOwner } from "@/lib/creator/withdrawals";


function DetailContent() {
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  return <WithdrawalDetail key={id} id={id} />;
}
function WithdrawalDetail({ id }: { id: string }) {
  const load = useCallback((owner: WithdrawalOwner) => {
    if (!id || id.length > 200) throw new Error("申請編號無效，請從提領紀錄重新選擇。");
    return getWithdrawal(owner, id);
  }, [id]);
  const resource = useWithdrawalResource(load);
  const [downloadError, setDownloadError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const row = resource.data;

  function downloadTemplate() {
    if (!row?.template || !resource.owner) return;
    setDownloadError("");
    try {
      const blob = downloadWithdrawalTemplate(resource.owner, row);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = row.template.name.replace(/[\\/\x00-\x1f]/g, "_");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (reason) {
      setDownloadError(withdrawalError(reason));
    }
  }
  return <WithdrawalShell title="提領申請明細" description="查看兩階段審核進度，下載憑單並提交第二階段資料。">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Button asChild variant="outline"><Link href="/creator-portal/wallet/withdraw/records/">返回進度紀錄</Link></Button>
      <Button type="button" variant="outline" onClick={resource.reload} disabled={resource.loading}><RefreshCw className="h-4 w-4" />更新進度</Button>
    </div>
    {submitted && <p role="status" className="rounded-xl border border-green-500/30 bg-green-500/10 p-4 text-green-400">三份檔案已提交，請等待後台審核放款。</p>}
    {resource.loading && <p role="status">載入申請明細中…</p>}
    {resource.error && <WithdrawalError message={resource.error} onRetry={resource.reload} />}
    {row && <>
      <Card className="space-y-5 border-border/50 bg-card/30 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">申請資料</h2><WithdrawalStatusBadge row={row} /></div>
        <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[["品牌名稱", row.brandName], ["姓名", row.name], ["申請金額", withdrawalMoney(row.amount)], ["申請日期", withdrawalDate(row.createdAt)], ["申請編號", row.id], ["放款日期", withdrawalDate(row.paidAt)], ["收款銀行", row.bankAccount ? `${row.bankAccount.bankName}（${row.bankAccount.bankCode}）` : "尚無收款帳戶資訊"], ["銀行帳號", row.bankAccount ? `末四碼 ${row.bankAccount.accountLastFour}` : "—"], ["收款戶名", row.bankAccount?.accountName ?? "—"]].map(([label, value]) => <div key={label}><dt className="mb-1 text-sm text-muted-foreground">{label}</dt><dd className="break-all font-medium">{value}</dd></div>)}
        </dl>
        {row.rejectionReason && <div role="note" className="rounded-lg bg-red-500/10 p-4 text-sm text-red-400"><p className="font-semibold">{row.rejectedAt ? "拒絕原因" : "補件說明"}</p><p className="mt-1 whitespace-pre-wrap">{row.rejectionReason}</p></div>}
      </Card>
      <Card className="border-border/50 bg-card/30 p-6">
        <h2 className="mb-5 text-xl font-bold">提領進度</h2>
        <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "第一階段申請", at: row.createdAt },
            { label: "審核通過／待上傳", at: row.approvedAt },
            { label: "檔案已提交／待放款", at: row.documentsSubmittedAt },
            { label: "已放款", at: row.paidAt },
          ].map((step, index) => <li key={step.label}>
            <div className={`mb-2 flex h-8 w-8 items-center justify-center rounded-full ${step.at ? "bg-green-500/20 text-green-400" : "bg-muted text-muted-foreground"}`}>
              {step.at ? <Check className="h-4 w-4" aria-hidden /> : index + 1}
            </div><p className="text-sm font-medium">{step.label}</p><p className="mt-1 text-xs text-muted-foreground">{step.at ? withdrawalDate(step.at) : "尚未完成"}</p>
          </li>)}
        </ol>
        {row.status === "pending_review" && !row.rejectedAt && <p className="mt-5 text-sm text-muted-foreground">申請已送出，請等待第一階段審核。目前不需要上傳文件。</p>}
        {row.rejectedAt && <p className="mt-5 text-sm text-red-400">此申請已結束，無法繼續上傳。請確認拒絕原因後重新申請。</p>}
      </Card>
      {row.template && !row.rejectedAt && <Card className="space-y-3 border-border/50 bg-card/30 p-6">
        <h2 className="text-xl font-bold">酬勞憑單</h2><p className="break-all text-sm text-muted-foreground">{row.template.name}</p>
        <Button type="button" variant="outline" onClick={downloadTemplate}><Download className="h-4 w-4" />下載酬勞憑單</Button>
        {downloadError && <WithdrawalError message={downloadError} />}
      </Card>}
      {canUploadWithdrawal(row) && resource.owner && <WithdrawalDocumentUpload key={`${row.id}-${row.version}`} owner={resource.owner} row={row} onSubmitted={() => { setSubmitted(true); }} />}
      {row.status === "awaiting_documents" && !row.template && <p role="status" className="rounded-xl bg-amber-500/10 p-4 text-amber-400">後台尚未提供酬勞憑單，請稍後更新進度再上傳。</p>}
      {row.documentsSubmittedAt && <Card className="space-y-4 border-border/50 bg-card/30 p-6">
        <h2 className="text-xl font-bold">已提交資料</h2><p className="text-sm text-muted-foreground">提交時間：{withdrawalDate(row.documentsSubmittedAt)}</p>
        <dl className="grid gap-4 sm:grid-cols-3">{([
          ["identity_front", "身分證正面"], ["identity_back", "身分證反面"], ["receipt", "填妥酬勞憑單"],
        ] as const).map(([kind, label]) => <div key={kind}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-1 break-all text-sm">{row.documents?.[kind]?.name ?? "已提交"}</dd></div>)}</dl>
        {row.status !== "paid" && <p className="text-sm text-blue-400">檔案已提交，待後台確認後放款，無須重複上傳。</p>}
      </Card>}
    </>}
  </WithdrawalShell>;
}
export default function WithdrawalDetailPage() {
  return <Suspense fallback={<p className="p-8" role="status">載入提領申請中…</p>}><DetailContent /></Suspense>;
}
