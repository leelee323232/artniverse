"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Landmark, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { WithdrawalError, WithdrawalShell } from "@/components/withdrawals/shared";
import { useWithdrawalResource, addWithdrawalBankAccount, defaultWithdrawalBankAccount, getWithdrawalBankAccounts, removeWithdrawalBankAccount, withdrawalError, withdrawalBankAccountError, type WithdrawalBankAccountInput } from "@/lib/creator/withdrawals";


function BankAccountManagement() {
  const router = useRouter();
  const params = useSearchParams();
  const resource = useWithdrawalResource(getWithdrawalBankAccounts);
  const [showAddForm, setShowAddForm] = useState(params.get("add") === "1");
  const [form, setForm] = useState<WithdrawalBankAccountInput>({ bankName: "", bankCode: "", branchName: "", accountNumber: "", accountName: resource.owner?.name ?? "" });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function addAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resource.owner) return;
    const issue = withdrawalBankAccountError(form);
    if (issue) { setError(issue); return; }
    setError(""); setSuccess("");
    try {
      const account = addWithdrawalBankAccount(resource.owner, form);
      setForm({ bankName: "", bankCode: "", branchName: "", accountNumber: "", accountName: resource.owner.name });
      if (params.get("returnTo") === "withdraw") {
        router.push(`/creator-portal/wallet/withdraw/?bankAccountId=${encodeURIComponent(account.id)}`);
      } else {
        setShowAddForm(false);
        setSuccess("銀行帳戶已新增，可返回提領申請頁選擇。");
      }
    } catch (reason) {
      setError(withdrawalError(reason));
    }
  }
  function changeAccount(id: string, action: "default" | "remove") {
    if (!resource.owner) return;
    setError(""); setSuccess("");
    try {
      if (action === "default") defaultWithdrawalBankAccount(resource.owner, id);
      else removeWithdrawalBankAccount(resource.owner, id);
      setSuccess(action === "default" ? "已更新預設帳戶，既有提領申請不會變更。" : "帳戶已移除，既有提領申請仍保留原收款銀行與末碼。");
    } catch (reason) {
      setError(withdrawalError(reason));
    }
  }
  return <WithdrawalShell title="銀行帳戶管理" description="設定提領款項的收款銀行帳戶。申請提領時必須選擇一個已綁定帳戶。">
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex justify-end"><Button asChild variant="outline"><Link href="/creator-portal/wallet/withdraw/">返回提領申請</Link></Button></div>
      {resource.error && <WithdrawalError message={resource.error} onRetry={resource.reload} />}
      {error && <WithdrawalError message={error} />}
      {success && <p role="status" className="rounded-lg bg-green-500/10 p-4 text-sm text-green-400">{success}</p>}
      {resource.loading && <p role="status">載入銀行帳戶中…</p>}
      {!resource.loading && resource.data?.length === 0 && <Card className="border-border/50 bg-card/30 p-6"><p className="text-muted-foreground">尚未綁定銀行帳戶，請先新增。</p></Card>}
      {resource.data?.map(account => <Card key={account.id} className="border-border/50 bg-card/30 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Landmark className="h-7 w-7 shrink-0 text-primary" aria-hidden />
            <div><div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{account.bankName}（{account.bankCode}）</p>{account.isDefault && <Badge variant="secondary">預設</Badge>}</div>
              <p className="mt-1 text-sm text-muted-foreground">帳號末四碼 {account.accountLastFour} · 戶名：{account.accountName}</p>
              {account.branchName && <p className="text-sm text-muted-foreground">{account.branchName}</p>}
            </div>
          </div>
          <div className="flex gap-2">
            {!account.isDefault && <Button type="button" variant="outline" size="sm" disabled={resource.loading} onClick={() => changeAccount(account.id, "default")}><Check className="h-4 w-4" />設為預設</Button>}
            <Button type="button" variant="outline" size="sm" disabled={resource.loading} aria-label={`刪除${account.bankName}末四碼${account.accountLastFour}帳戶`} onClick={() => changeAccount(account.id, "remove")}><Trash2 className="h-4 w-4" />刪除</Button>
          </div>
        </div>
      </Card>)}
      {!showAddForm ? <Button type="button" variant="outline" className="w-full" onClick={() => { setShowAddForm(true); setError(""); setSuccess(""); }}><Plus className="h-4 w-4" />新增銀行帳戶</Button> :
        <form onSubmit={addAccount}>
          <Card className="space-y-5 border-border/50 bg-card/30 p-6">
            <h2 className="text-xl font-bold">新增銀行帳戶</h2>
            <p className="text-sm text-muted-foreground">目前只做流程測試，請填寫示範資料。假資料僅保留帳號末四碼。</p>
            {([
              { key: "bankName", label: "銀行名稱", placeholder: "例如：台新銀行", required: true },
              { key: "bankCode", label: "銀行代碼", placeholder: "例如：812", required: true },
              { key: "branchName", label: "分行名稱", placeholder: "例如：測試分行", required: false },
              { key: "accountNumber", label: "銀行帳號", placeholder: "輸入測試用銀行帳號", required: true },
              { key: "accountName", label: "戶名", placeholder: "輸入戶名", required: true },
            ] as const).map(field => <div key={field.key} className="space-y-2">
              <Label htmlFor={`bank-${field.key}`}>{field.label}{field.required && <span className="ml-1 text-destructive">*</span>}</Label>
              <Input id={`bank-${field.key}`} value={form[field.key]} required={field.required} placeholder={field.placeholder}
                inputMode={field.key === "bankCode" || field.key === "accountNumber" ? "numeric" : "text"}
                pattern={field.key === "bankCode" ? "[0-9]{3}" : field.key === "accountNumber" ? "[0-9]{4,20}" : undefined}
                maxLength={field.key === "bankCode" ? 3 : field.key === "accountNumber" ? 20 : 100}
                onChange={event => setForm(current => ({ ...current, [field.key]: event.target.value }))} />
            </div>)}
            <div className="flex gap-3 border-t border-border/50 pt-5">
              <Button type="button" variant="outline" className="flex-1" onClick={() => { setShowAddForm(false); setForm(current => ({ ...current, accountNumber: "" })); }}>取消</Button>
              <Button type="submit" className="flex-1">新增帳戶</Button>
            </div>
          </Card>
        </form>}
    </div>
  </WithdrawalShell>;
}
export default function PaymentMethodsPage() {
  return <Suspense fallback={<p role="status" className="p-8">載入銀行帳戶中…</p>}><BankAccountManagement /></Suspense>;
}
