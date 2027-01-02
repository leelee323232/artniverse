"use client";

import { AlertCircle, ArrowLeft, Calculator, DollarSign, Download, FileText, Loader2, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { NewProductForm } from "./useNewProductForm";

export function Step3Pricing({ form }: { form: NewProductForm }) {
  const {
    productName, setProductName,
    productDescription, setProductDescription,
    sellingPrice, setSellingPrice,
    productNote, setProductNote,
    selectedProduct, customProductRequest, creatorTemplateFile,
    costs, canSubmit, submitBlockers, submitError,
    submissionLocked, retryingSubmission, isSubmitting,
    handleSubmit, setCurrentStep,
  } = form;

  const hasPrintEstimate = !!costs && costs.totalPrintWidth > 0 && costs.totalPrintHeight > 0;

  return (
    <Card className="border-border/50 bg-card/30 p-6 backdrop-blur-sm">
      <h2 className="mb-6 text-xl font-bold text-foreground">步驟 3：設定價格</h2>

      <form onSubmit={event => { event.preventDefault(); void handleSubmit(); }}>
        <div className="mb-6 space-y-4 rounded-lg border border-border/50 bg-white/5 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <p className="font-bold text-foreground">商品類型</p>
              <p className="flex h-10 items-center rounded-md border border-border/50 bg-white/5 px-3 text-sm">一般商品</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="submission-name" className="font-bold text-foreground">產品名稱</Label>
              <Input
                id="submission-name"
                value={productName}
                onChange={event => setProductName(event.target.value)}
                placeholder="輸入產品名稱"
                maxLength={120}
                disabled={submissionLocked}
                className="h-10 bg-white/5"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="submission-description">商品說明</Label>
            <Textarea
              id="submission-description"
              value={productDescription}
              onChange={event => setProductDescription(event.target.value)}
              placeholder="輸入商品說明，例如作品理念、材質、尺寸等"
              maxLength={10000}
              disabled={submissionLocked}
              className="min-h-24 bg-white/5"
            />
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            {costs && (
              <div className="rounded-lg border border-border/50 bg-white/5 p-4">
                <h3 className="mb-3 flex items-center gap-2 font-bold text-foreground">
                  <Calculator className="h-5 w-5 text-primary" />成本試算
                </h3>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between"><dt>產品基本成本</dt><dd>NT$ {costs.baseCost}</dd></div>
                  <div className="flex justify-between"><dt>印刷費用估算</dt><dd>{hasPrintEstimate ? `NT$ ${costs.printingCost}` : "待平台確認"}</dd></div>
                  <div className="flex justify-between border-t border-border/30 pt-2"><dt>{hasPrintEstimate ? "生產成本估算" : "目前基本成本"}</dt><dd>NT$ {costs.productionCost}</dd></div>
                </dl>
                <p className="mt-2 text-xs text-muted-foreground">{hasPrintEstimate ? "依目前模板資料試算，僅供設定價格參考。" : "尚無印刷面積估算，印刷費用並非 0 元；目前顯示基本成本，實際印刷費待平台確認。"}</p>
              </div>
            )}

            <div className="space-y-3 rounded-lg border border-border/50 bg-white/5 p-4">
              <Label htmlFor="submission-price" className="flex items-center gap-2 font-bold text-foreground">
                <DollarSign className="h-5 w-5 text-green-500" />設定您的售價（NT$）
              </Label>
              <Input
                id="submission-price"
                type="number"
                min={1}
                max={199999}
                step={1}
                value={sellingPrice}
                onChange={event => setSellingPrice(event.target.value)}
                placeholder="輸入整數售價"
                disabled={submissionLocked}
                className="bg-white/5 text-lg"
              />
              {costs && sellingPrice && Number(sellingPrice) < costs.productionCost && (
                <p role="alert" className="text-sm font-medium text-red-500">售價低於生產成本（NT$ {costs.productionCost}），無法送出申請</p>
              )}
              {costs && sellingPrice && Number.isInteger(Number(sellingPrice)) && Number(sellingPrice) > 0 && (
                <div className="space-y-2 rounded-lg bg-amber-500/10 p-3">
                  <h4 className="flex items-center gap-2 text-sm font-bold">
                    <Sparkles className="h-4 w-4 text-amber-500" />無備貨商品分潤試算
                  </h4>
                  <p className="text-xs text-muted-foreground">創作者毛利分潤 20%，平台 80%；創作者試算為（售價 − 生產成本）× 20%</p>
                  <p className="font-bold text-amber-500">每件暫估 NT$ {costs.passiveIncome}</p>
                  {!hasPrintEstimate && <p className="text-xs text-muted-foreground">目前未計入待確認的印刷費，實際分潤依最終生產成本重新計算。</p>}
                </div>
              )}
            </div>

            <div className="space-y-2 rounded-lg border border-border/50 bg-white/5 p-4">
              <Label htmlFor="submission-note" className="flex items-center gap-2 font-bold text-foreground">
                <FileText className="h-5 w-5 text-primary" />商品備註
              </Label>
              <Textarea
                id="submission-note"
                value={productNote}
                onChange={event => setProductNote(event.target.value)}
                placeholder="給管理員的補充說明"
                maxLength={5000}
                disabled={submissionLocked}
                className="min-h-24 bg-white/5"
              />
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-lg border border-border/50 bg-white/5 p-4">
              <h3 className="mb-4 font-bold text-foreground">申請摘要</h3>
              {creatorTemplateFile && (
                <a href={creatorTemplateFile.url} download={creatorTemplateFile.name} className="inline-flex max-w-full items-center gap-2 text-sm text-primary underline">
                  <Download className="h-4 w-4 shrink-0" />
                  <span className="break-all">{creatorTemplateFile.name}</span>
                </a>
              )}
              <dl className="mt-4 space-y-2 border-t border-border/30 pt-4 text-sm">
                <div className="flex justify-between gap-3"><dt className="shrink-0 text-muted-foreground">商品名稱</dt><dd className="break-all text-right">{productName || "—"}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">銷售類型</dt><dd>一般商品</dd></div>
                <div className="flex justify-between gap-3"><dt className="shrink-0 text-muted-foreground">產品類型</dt><dd className="break-all text-right">{selectedProduct?.nameZh || customProductRequest}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">售價</dt><dd className="font-bold">{sellingPrice ? `NT$ ${sellingPrice}` : "—"}</dd></div>
              </dl>
            </div>
            <p className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm text-muted-foreground">
              送出後，商品開發申請會進入待審狀態。
            </p>
          </div>
        </div>

        {submitBlockers.length > 0 && (
          <div className="mt-6 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4">
            <p className="mb-2 flex items-center gap-2 text-sm font-bold text-amber-500">
              <AlertCircle className="h-4 w-4" />送出前還需完成以下項目
            </p>
            <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
              {submitBlockers.map(blocker => <li key={blocker}>{blocker}</li>)}
            </ul>
          </div>
        )}
        {submitError && <p role="alert" className="mt-6 text-sm text-destructive">{submitError}</p>}

        <div className="mt-6 flex justify-between gap-3">
          <Button type="button" variant="outline" onClick={() => setCurrentStep(2)} disabled={submissionLocked} className="bg-transparent">
            <ArrowLeft className="mr-2 h-4 w-4" />上一步
          </Button>
          <Button type="submit" disabled={!canSubmit || isSubmitting} className="bg-gradient-to-r from-primary to-secondary">
            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
            {isSubmitting ? "提交中…" : retryingSubmission ? "重試送出" : "申請產品開發"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
