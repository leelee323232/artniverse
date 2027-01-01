"use client";

import { useState, type FormEvent } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { IMAGE_ACCEPT, RECEIPT_ACCEPT, withdrawalFileError, type Withdrawal, type WithdrawalFileKind, type WithdrawalOwner, type WithdrawalUploads, submitWithdrawalDocuments, withdrawalError } from "@/lib/creator/withdrawals";

import { WithdrawalError, WithdrawalImagePreview } from "./shared";

const fields: { kind: WithdrawalFileKind; label: string; hint: string }[] = [
  { kind: "identity_front", label: "身分證正面照片", hint: "JPG、PNG 或 WebP，最多 10 MB" },
  { kind: "identity_back", label: "身分證反面照片", hint: "JPG、PNG 或 WebP，最多 10 MB" },
  { kind: "receipt", label: "填寫完成的酬勞憑單", hint: "PDF、Word、RTF、JPG 或 PNG，最多 20 MB" },
];

export function WithdrawalDocumentUpload({ owner, row, onSubmitted }: { owner: WithdrawalOwner; row: Withdrawal; onSubmitted: () => void }) {
  const [files, setFiles] = useState<Partial<WithdrawalUploads>>({});
  const [fileErrors, setFileErrors] = useState<Partial<Record<WithdrawalFileKind, string>>>({});
  const [error, setError] = useState("");
  const ready = fields.every(({ kind }) => !!files[kind] && !withdrawalFileError(files[kind]!, kind));

  function select(kind: WithdrawalFileKind, file: File | null) {
    const issue = withdrawalFileError(file, kind);
    setFileErrors(current => ({ ...current, [kind]: issue ?? "" }));
    setFiles(current => ({ ...current, [kind]: issue ? undefined : file! }));
    setError("");
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready) return;
    try {
      submitWithdrawalDocuments(owner, row, files as WithdrawalUploads);
      setFiles({});
      onSubmitted();
    } catch (reason) { setError(withdrawalError(reason)); }
  }
  return <Card className="border-border/50 bg-card/30 p-6">
    <h2 className="text-xl font-bold">第二階段：上傳資料</h2>
    <p className="mb-5 mt-2 text-sm text-muted-foreground">請先下載並填寫憑單，再一次提交以下三個檔案。提交後等待後台審核，並不會立即放款。</p>
    <form onSubmit={submit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        {fields.map(({ kind, label, hint }) => <div key={kind} className={kind === "receipt" ? "space-y-2 sm:col-span-2" : "space-y-2"}>
          <Label htmlFor={`withdrawal-${kind}`}>{label} <span className="text-destructive">*</span></Label>
          <Input id={`withdrawal-${kind}`} type="file" accept={kind === "receipt" ? RECEIPT_ACCEPT : IMAGE_ACCEPT} required
            aria-invalid={!!fileErrors[kind]} aria-describedby={`withdrawal-${kind}-hint`}
            onChange={event => {
              const file = event.target.files?.[0] ?? null;
              select(kind, file);
              if (withdrawalFileError(file, kind)) event.target.value = "";
            }} />
          <p id={`withdrawal-${kind}-hint`} className="text-xs text-muted-foreground">{hint}</p>
          {fileErrors[kind] && <p role="alert" className="text-sm text-destructive">{fileErrors[kind]}</p>}
          {files[kind] && <p className="break-all text-sm text-muted-foreground">已選擇：{files[kind]!.name}</p>}
          {kind !== "receipt" && files[kind] && <WithdrawalImagePreview key={`${files[kind]!.name}-${files[kind]!.lastModified}`} file={files[kind]!} />}
        </div>)}
      </div>
      {error && <WithdrawalError message={error} />}
      <div className="flex justify-end border-t border-border/50 pt-5">
        <Button type="submit" disabled={!ready}>
          <Upload className="h-4 w-4" />
          提交資料，等待審核
        </Button>
      </div>
    </form>
  </Card>;
}
