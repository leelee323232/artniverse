"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WithdrawalError, WithdrawalShell } from "@/components/withdrawals/shared";
import { useWithdrawalResource, createWithdrawal, getWithdrawalBankAccounts, getWithdrawalSummary, withdrawalError, withdrawalAmountError, withdrawalDetailHref, withdrawalMoney } from "@/lib/creator/withdrawals";


function WithdrawalApplication() {
  const params = useSearchParams();
  const router = useRouter();
  const resource = useWithdrawalResource(getWithdrawalSummary);
  const accounts = useWithdrawalResource(getWithdrawalBankAccounts);
  const [bankAccountId, setBankAccountId] = useState(params.get("bankAccountId") ?? "");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const amountIssue = resource.data ? withdrawalAmountError(amount, resource.data) : null;
  const selectedAccount = accounts.data?.find(account => account.id === bankAccountId) ??
    (!bankAccountId ? accounts.data?.find(account => account.isDefault) ?? accounts.data?.[0] : undefined);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resource.owner || !resource.data) return;
    if (amountIssue) { setError(amountIssue); return; }
    if (!selectedAccount) { setError("請選擇已綁定的銀行帳戶，沒有帳戶請先新增。"); return; }
    try {
      const row = createWithdrawal(resource.owner, Number(amount), selectedAccount.id);
      router.push(withdrawalDetailHref(row.id));
    } catch (reason) { setError(withdrawalError(reason)); }
  }
  return <WithdrawalShell title="申請提領" description="第一階段填寫提領金額並選擇收款銀行帳戶；審核通過後再提交憑單與身分證照片。">
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex justify-end"><Button asChild variant="outline"><Link href="/creator-portal/wallet/withdraw/records/">查看提領紀錄</Link></Button></div>
      {resource.error && <WithdrawalError message={resource.error} onRetry={resource.reload} />}
      <Card className="border-border/50 bg-card/30 p-6 text-center">
        <p className="text-sm text-muted-foreground">可提領餘額</p>
        <p className="mt-2 text-3xl font-bold tabular-nums">{resource.loading ? "載入中…" : resource.data ? withdrawalMoney(resource.data.availableBalance) : "—"}</p>
        {resource.data && <p className="mt-2 text-sm text-muted-foreground">申請中金額：{withdrawalMoney(resource.data.reservedAmount)}</p>}
      </Card>
      <form onSubmit={submit}>
        <Card className="space-y-6 border-border/50 bg-card/30 p-6">
          <div className="space-y-3">
            <Label htmlFor="withdrawal-amount">提領金額（NT$）</Label>
            <Input id="withdrawal-amount" type="number" inputMode="numeric" step={1} min={resource.data?.minimumWithdrawal ?? 1}
              max={resource.data?.availableBalance} value={amount} required disabled={!resource.data}
              onChange={event => { setAmount(event.target.value); setError(""); }} aria-describedby="withdrawal-amount-hint" aria-invalid={!!amount && !!amountIssue} placeholder="輸入申請金額" />
            <p id="withdrawal-amount-hint" className="text-sm text-muted-foreground">{resource.data ? `最低提領金額：${withdrawalMoney(resource.data.minimumWithdrawal)}。送出後保留申請金額，審核不代表已放款。` : "請先載入可提領餘額。"}</p>
            {amount && amountIssue && <p className="text-sm text-destructive">{amountIssue}</p>}
            <Button type="button" variant="outline" size="sm" disabled={!resource.data || resource.data.availableBalance < resource.data.minimumWithdrawal}
              onClick={() => { setAmount(String(resource.data!.availableBalance)); setError(""); }}>全部提領</Button>
          </div>
          <div className="space-y-3">
            <Label htmlFor="withdrawal-bank-account">收款銀行帳戶 <span className="text-destructive">*</span></Label>
            {accounts.error && <WithdrawalError message={accounts.error} onRetry={accounts.reload} />}
            {accounts.loading ? <p role="status" className="text-sm text-muted-foreground">載入銀行帳戶中…</p> : accounts.data?.length ? <>
              <select id="withdrawal-bank-account" required value={selectedAccount?.id ?? ""}
                 aria-describedby="withdrawal-bank-hint"
                className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                onChange={event => { setBankAccountId(event.target.value); setError(""); }}>
                <option value="" disabled>請選擇銀行帳戶</option>
                {accounts.data.map(account => <option key={account.id} value={account.id}>{account.bankName}（{account.bankCode}）－末四碼 {account.accountLastFour}{account.isDefault ? "（預設）" : ""}</option>)}
              </select>
              <p id="withdrawal-bank-hint" className="text-sm text-muted-foreground">戶名：{selectedAccount?.accountName ?? "—"}。送出後會保留此筆申請的收款帳戶資訊。</p>
            </> : !accounts.error && <p role="status" className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-300">尚未綁定銀行帳戶，請先新增後再申請提領。</p>}
            {<Button asChild type="button" variant="outline" size="sm"><Link href="/creator-portal/wallet/payment-methods/?add=1&returnTo=withdraw">新增銀行帳戶</Link></Button>}
          </div>
          <ol className="list-inside list-decimal space-y-2 rounded-xl bg-white/5 p-4 text-sm text-muted-foreground">
            <li>選擇銀行帳戶並送出金額，等待第一階段審核。</li>
            <li>審核通過後，下載並填寫後台提供的酬勞憑單。</li>
            <li>上傳填妥憑單與身分證正反面，等待審核放款。</li>
          </ol>
          {error && <WithdrawalError message={error} />}
          <div className="flex gap-3 border-t border-border/50 pt-5">
            <Button type="button" variant="outline" className="flex-1" onClick={() => router.push("/creator-portal/wallet/")}>取消</Button>
            <Button type="submit" disabled={!resource.data || !!amountIssue || !selectedAccount || accounts.loading || !!accounts.error} className="flex-1 bg-gradient-to-r from-primary to-secondary">
              送出提領申請
            </Button>
          </div>
        </Card>
      </form>
    </div>
  </WithdrawalShell>;
}

export default function WithdrawPage() {
  return <Suspense fallback={<p role="status" className="p-8">載入提領申請中…</p>}><WithdrawalApplication /></Suspense>;
}
