"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import axios from "axios";
import {
  Eye,
  Check,
  X,
  RefreshCw,
  Package,
  Download,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { useAuth } from "@/lib/auth-context";
import { mockProductApplications } from "@/mocks/admin/productApplications";
import {
  fetchProductApplicationFile,
  fetchProductApplications,
  fetchReviewCategories,
  productReviewError,
  reviewProductApplication,
  type AdminProductApplication,
  type AdminProductApplicationPage,
  type ReviewAction,
} from "@/lib/admin/product-applications-api";
import type {
  ProductApplication,
  ProductApplicationStatus,
} from "@/types/admin";

type ApplicationView = Omit<ProductApplication, "templateFile" | "sellingPrice" |
  "baseCost" | "printingCost" | "productionCost" | "stockingCost"> & {
  templateFile?: { name: string; size: number; url?: string };
  sellingPrice: number | null;
  baseCost?: number;
  printingCost?: number;
  productionCost?: number;
  stockingCost?: number;
  live?: AdminProductApplication;
};

function toView(application: AdminProductApplication): ApplicationView {
  return {
    id: application.id,
    live: application,
    status: application.status,
    date: application.createdAt
      ? new Date(application.createdAt).toLocaleString("zh-TW", { timeZone: "Asia/Taipei" })
      : "—",
    creatorName: application.creatorName,
    brandName: "",
    productType: application.selectedProductName ?? "一般商品",
    productTypeEn: "",
    category: application.category,
    isCustomProduct: !!application.customProductRequest,
    customRequest: application.customProductRequest ?? undefined,
    rejectReason: application.reviewNote ?? undefined,
    designs: [],
    uploadedImageSize: "",
    templateFile: application.templateFile ?? undefined,
    sellingPrice: application.sellingPrice,
  };
}

export default function ProductApplicationsPage() {
  const { user } = useAuth();
  return user?.is_admin ? <ProductApplicationsContent key={user.id} /> : null;
}

function ProductApplicationsContent() {
  const [result, setResult] = useState<AdminProductApplicationPage | null>(null);
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [listError, setListError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedApp, setSelectedApp] = useState<ApplicationView | null>(null);
  const [confirmType, setConfirmType] = useState<
    "approve" | "reject" | "re-evaluate" | null
  >(null);
  const [rejectInputReason, setRejectInputReason] = useState("");
  const [categories, setCategories] = useState<Awaited<ReturnType<typeof fetchReviewCategories>> | null>(null);
  const [categoryId, setCategoryId] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState<"review" | "download" | null>(null);
  const activeAction = useRef<AbortController | null>(null);
  const needsCategories = confirmType === "approve" && !!selectedApp?.live;

  useEffect(() => () => activeAction.current?.abort(), []);
  useEffect(() => {
    const controller = new AbortController();
    void fetchProductApplications(page, controller.signal).then(data => {
      if (controller.signal.aborted) return;
      if (page > data.meta.last_page) {
        setPage(Math.max(data.meta.last_page, 1));
        return;
      }
      setResult(data);
    }).catch(error => {
      if (!controller.signal.aborted) setListError(productReviewError(error, "無法讀取商品申請。"));
    });
    return () => controller.abort();
  }, [page, reload]);

  useEffect(() => {
    if (!needsCategories) return;
    const controller = new AbortController();
    void fetchReviewCategories(controller.signal).then(items => {
      if (!controller.signal.aborted) setCategories(items);
    }).catch(error => {
      if (!controller.signal.aborted) setCategoryError(productReviewError(error, "無法載入商品分類，請關閉後重試。"));
    });
    return () => controller.abort();
  }, [needsCategories]);

  const applications: ApplicationView[] = [
    ...(result?.data.map(toView) ?? []),
    ...(page === 1 ? mockProductApplications : []),
  ];

  const loadPage = (next: number) => {
    setResult(null);
    setListError("");
    setPage(next);
    setReload(value => value + 1);
  };

  const openApplication = (app: ApplicationView) => {
    setActionError("");
    setSelectedApp(app);
  };

  const openConfirmation = (action: NonNullable<typeof confirmType>) => {
    setActionError("");
    setCategoryId("");
    setCategories(null);
    setCategoryError("");
    setRejectInputReason("");
    setConfirmType(action);
  };

  const renderStatusBadge = (status: ProductApplicationStatus) => {
    switch (status) {
      case "pending":
        return (
          <span className="px-2.5 py-1 text-xs font-medium rounded-full bg-yellow-500/10 text-yellow-500 border border-yellow-500/20">
            待審核
          </span>
        );
      case "approved":
        return (
          <span className="px-2.5 py-1 text-xs font-medium rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
            已核准
          </span>
        );
      case "rejected":
        return (
          <span className="px-2.5 py-1 text-xs font-medium rounded-full bg-destructive/10 text-destructive border border-destructive/20">
            已拒絕
          </span>
        );
    }
  };

  const handleStatusChange = async (status: ProductApplicationStatus) => {
    const application = selectedApp?.live;
    const reason = rejectInputReason.trim();
    if (!application || activeAction.current || (status === "approved" && !categoryId)
      || (status === "rejected" && !reason)) return;

    const controller = new AbortController();
    activeAction.current = controller;
    setBusy("review");
    setActionError("");
    setNotice("");
    const action: ReviewAction = status === "approved" ? { status, categoryId }
      : status === "rejected" ? { status, reason } : { status };
    try {
      const updated = await reviewProductApplication(application, action, controller.signal);
      if (controller.signal.aborted) return;
      setResult(current => current && {
        ...current,
        data: current.data.map(item => item.id === updated.id ? updated : item),
      });
      setSelectedApp(toView(updated));
      setConfirmType(null);
      if (updated.productId) setNotice(`已核准申請，並建立下架商品 #${updated.productId}。`);
    } catch (error) {
      if (controller.signal.aborted) return;
      const message = productReviewError(error, "無法確認審核結果，請重試或重新載入列表。");
      if (axios.isAxiosError(error) && error.response?.status === 409) {
        setNotice(message);
        setSelectedApp(null);
        setConfirmType(null);
        loadPage(page);
      } else {
        setActionError(message);
      }
    } finally {
      activeAction.current = null;
      if (!controller.signal.aborted) setBusy(null);
    }
  };

  const downloadTemplate = async () => {
    const application = selectedApp?.live;
    if (!application?.templateFile || activeAction.current) return;
    const controller = new AbortController();
    activeAction.current = controller;
    setBusy("download");
    setActionError("");
    try {
      const file = await fetchProductApplicationFile(application.id, controller.signal);
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = application.templateFile.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (error) {
      if (!controller.signal.aborted) setActionError(productReviewError(error, "刀模檔下載失敗，請稍後重試。"));
    } finally {
      activeAction.current = null;
      if (!controller.signal.aborted) setBusy(null);
    }
  };

  const formatMoney = (value?: number | null) => value == null ? "—" : `NT$ ${value.toLocaleString("zh-TW")}`;
  const formatFileSize = (size: number) =>
    `${(size / 1024 / 1024).toFixed(size >= 1024 * 1024 ? 1 : 2)} MB`;

  return (
    <div>
      <AdminPageHeader
        title="商品開發申請審核"
        description="查看創作者送出的申請與刀模。核准後會建立一筆下架商品。"
      />
      {!result && !listError && <p role="status" className="mb-4 text-sm text-muted-foreground">載入申請中…</p>}
      {notice && <p role="status" className="mb-4 text-sm text-foreground">{notice}</p>}
      {listError && (
        <div role="alert" className="mb-4 flex flex-wrap items-center gap-3 text-sm text-destructive">
          <p>{listError}</p>
          <Button variant="outline" size="sm" onClick={() => loadPage(page)}>重新載入</Button>
        </div>
      )}

      {/* 列表表格 */}
      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-muted/40 border-b border-border text-muted-foreground text-sm font-semibold">
              <th className="p-4">創作者 / 品牌</th>
              <th className="p-4">商品名稱／類型</th>
              <th className="p-4">分類</th>
              <th className="p-4">設定售價</th>
              <th className="p-4">申請日期</th>
              <th className="p-4">狀態</th>
              <th className="p-4 text-center">操作</th>
            </tr>
          </thead>
          <tbody>
            {applications.map((app) => (
              <tr
                key={`${app.live ? "live" : "demo"}:${app.id}`}
                onClick={() => openApplication(app)}
                className="border-b border-border/60 hover:bg-muted/40 cursor-pointer transition-colors text-muted-foreground hover:text-foreground text-sm"
              >
                <td className="p-4">
                  <div className="font-medium text-foreground">
                    {app.creatorName || "—"}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {app.brandName}
                  </div>
                </td>
                <td className="p-4">
                  <div className="text-foreground">{app.live?.productName ?? app.productType}</div>
                  {!app.live && <span className="mr-2 text-xs text-muted-foreground">示範資料</span>}
                  {app.live && <span className="mr-2 text-xs text-muted-foreground">{app.productType}</span>}
                  {app.isCustomProduct && (
                    <span className="text-xs text-primary">客製化需求</span>
                  )}
                </td>
                <td className="p-4">{app.category || "—"}</td>
                <td className="p-4">{formatMoney(app.sellingPrice)}</td>
                <td className="p-4">{app.date}</td>
                <td className="p-4">{renderStatusBadge(app.status)}</td>
                <td
                  className="p-4 text-center"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="查看申請"
                    onClick={() => openApplication(app)}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                </td>
              </tr>
            ))}
            {result?.data.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="py-10 text-center text-muted-foreground"
                >
                  目前沒有正式申請資料
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {result && result.meta.last_page > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <Button variant="outline" disabled={page <= 1} onClick={() => loadPage(page - 1)}>上一頁</Button>
          <span>第 {result.meta.current_page} / {result.meta.last_page} 頁</span>
          <Button variant="outline" disabled={page >= result.meta.last_page} onClick={() => loadPage(page + 1)}>下一頁</Button>
        </div>
      )}

      {/* 第一層：商品申請詳細資料 Modal */}
      {selectedApp && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-40 p-4 animate-in fade-in duration-150">
          <div className="bg-background border border-border/80 rounded-xl shadow-xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="p-5 border-b border-border/50 flex justify-between items-center bg-muted/20">
              <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                <Package className="h-5 w-5 text-primary" />
                商品開發申請詳情
              </h3>
              <button
                aria-label="關閉申請詳情"
                disabled={busy !== null}
                onClick={() => setSelectedApp(null)}
                className="text-muted-foreground hover:text-foreground text-xl transition-colors"
              >
                &times;
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-6 overflow-y-auto text-muted-foreground">
              {/* 設計圖預覽 */}
              {selectedApp.designs.length > 0 && <div>
                <h4 className="mb-3 text-sm font-semibold text-foreground">
                  設計圖（{selectedApp.designs.length} 個印刷區域）
                </h4>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  {selectedApp.designs.map((design, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-border/50 bg-muted/20 p-3"
                    >
                      <div className="aspect-square overflow-hidden rounded-md bg-white/5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={design.imageUrl}
                          alt={design.zoneName}
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <p className="mt-2 text-center text-xs text-foreground">
                        {design.zoneName}
                      </p>
                    </div>
                  ))}
                </div>
              </div>}

              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-foreground">
                  審核檔案
                </h4>
                {selectedApp.designs.map((design, index) => (
                  <div
                    key={`${design.zoneName}-${index}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border/50 bg-muted/20 p-3"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <FileText className="h-4 w-4 shrink-0 text-primary" />
                      <span className="truncate text-sm text-foreground">
                        {design.zoneName}效果圖
                      </span>
                    </div>
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="shrink-0 bg-transparent"
                    >
                      <a
                        href={design.imageUrl}
                        download={`${design.zoneName}效果圖.png`}
                      >
                        <Download className="mr-1 h-4 w-4" />
                        下載
                      </a>
                    </Button>
                  </div>
                ))}
                {selectedApp.templateFile ? (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <FileText className="h-4 w-4 shrink-0 text-primary" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {selectedApp.templateFile.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          刀模檔案 ·{" "}
                          {formatFileSize(selectedApp.templateFile.size)}
                        </p>
                      </div>
                    </div>
                    {selectedApp.live ? (
                      <Button size="sm" className="shrink-0" onClick={downloadTemplate} disabled={busy !== null}>
                        <Download className="mr-1 h-4 w-4" />
                        {busy === "download" ? "下載中…" : "下載"}
                      </Button>
                    ) : <Button asChild size="sm" className="shrink-0">
                      <a
                        href={selectedApp.templateFile.url}
                        download={selectedApp.templateFile.name}
                      >
                        <Download className="mr-1 h-4 w-4" />
                        下載
                      </a>
                    </Button>}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    此商品未提供刀模檔案。
                  </p>
                )}
              </div>

              {/* 產品資訊 */}
              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-foreground">
                  產品資訊
                </h4>
                {selectedApp.live && (
                  <div className="grid grid-cols-3 border-b border-border/30 pb-2">
                    <span className="font-medium">商品名稱</span>
                    <span className="col-span-2 break-words text-foreground">{selectedApp.live.productName}</span>
                  </div>
                )}
                <div className="grid grid-cols-3 border-b border-border/30 pb-2">
                  <span className="font-medium">創作者</span>
                  <span className="col-span-2 text-foreground">
                    {selectedApp.creatorName || "—"}{selectedApp.brandName && `（${selectedApp.brandName}）`}
                  </span>
                </div>
                <div className="grid grid-cols-3 border-b border-border/30 pb-2">
                  <span className="font-medium">產品類型</span>
                  <span className="col-span-2 text-foreground">
                    {selectedApp.productType}
                    {selectedApp.productTypeEn
                      ? `（${selectedApp.productTypeEn}）`
                      : ""}
                  </span>
                </div>
                <div className="grid grid-cols-3 border-b border-border/30 pb-2">
                  <span className="font-medium">產品分類</span>
                  <span className="col-span-2 text-foreground">
                    {selectedApp.category || "—"}
                  </span>
                </div>
                {selectedApp.isCustomProduct && selectedApp.customRequest && (
                  <div className="grid grid-cols-3 border-b border-border/30 pb-2">
                    <span className="font-medium">客製化需求</span>
                    <span className="col-span-2 text-foreground whitespace-pre-wrap">
                      {selectedApp.customRequest}
                    </span>
                  </div>
                )}
                {selectedApp.live?.description && <div className="grid grid-cols-3 border-b border-border/30 pb-2">
                  <span className="font-medium">商品說明</span>
                  <span className="col-span-2 whitespace-pre-wrap break-words text-foreground">{selectedApp.live.description}</span>
                </div>}
                {selectedApp.live?.note && <div className="grid grid-cols-3 border-b border-border/30 pb-2">
                  <span className="font-medium">商品備註</span>
                  <span className="col-span-2 whitespace-pre-wrap break-words text-foreground">{selectedApp.live.note}</span>
                </div>}
                {selectedApp.uploadedImageSize && <div className="grid grid-cols-3 border-b border-border/30 pb-2">
                  <span className="font-medium">印刷尺寸</span>
                  <span className="col-span-2 text-foreground">
                    {selectedApp.uploadedImageSize}
                  </span>
                </div>}
                {selectedApp.preOrderQuantity ? (
                  <div className="grid grid-cols-3 border-b border-border/30 pb-2">
                    <span className="font-medium">預先備貨數量</span>
                    <span className="col-span-2 text-foreground">
                      {selectedApp.preOrderQuantity} 件
                    </span>
                  </div>
                ) : null}
              </div>

              {/* 成本與售價 */}
              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-foreground">
                  {selectedApp.live ? "售價" : "成本與售價"}
                </h4>
                <div className="rounded-lg border border-border/50 bg-muted/20 p-4 space-y-2 text-sm">
                  {!selectedApp.live && <>
                  <div className="flex justify-between">
                    <span>產品基本成本</span>
                    <span className="text-foreground">
                      {formatMoney(selectedApp.baseCost)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>印刷費用</span>
                    <span className="text-foreground">
                      {formatMoney(selectedApp.printingCost)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-border/30 pt-2">
                    <span>生產成本</span>
                    <span className="text-foreground">
                      {formatMoney(selectedApp.productionCost)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>備貨成本</span>
                    <span className="text-blue-500 font-medium">
                      {formatMoney(selectedApp.stockingCost)}
                    </span>
                  </div>
                  </>}
                  <div className="flex justify-between border-t border-border/30 pt-2">
                    <span className="font-semibold text-foreground">
                      創作者設定售價
                    </span>
                    <span className="text-lg font-bold text-emerald-500">
                      {formatMoney(selectedApp.sellingPrice)}
                    </span>
                  </div>
                </div>
              </div>

              {/* 申請狀態 */}
              <div className="space-y-3">
                <div className="grid grid-cols-3 border-b border-border/30 pb-2">
                  <span className="font-medium">申請日期</span>
                  <span className="col-span-2 text-foreground">
                    {selectedApp.date}
                  </span>
                </div>
                <div className="grid grid-cols-3 border-b border-border/30 pb-2">
                  <span className="font-medium">當前狀態</span>
                  <span className="col-span-2">
                    {renderStatusBadge(selectedApp.status)}
                  </span>
                </div>
                {selectedApp.live?.productId && (
                  <Link href="/admin/products/" className="text-sm font-medium text-primary underline">
                    前往商品管理（商品 #{selectedApp.live.productId}）
                  </Link>
                )}
                {!selectedApp.live && <p className="text-sm text-muted-foreground">示範資料僅供查看。</p>}
                {selectedApp.status === "rejected" &&
                  selectedApp.rejectReason && (
                    <div className="bg-destructive/10 p-3 rounded-lg border border-destructive/20">
                      <span className="text-xs font-semibold text-destructive block mb-1">
                        拒絕理由：
                      </span>
                      <p className="text-sm text-foreground/90">
                        {selectedApp.rejectReason}
                      </p>
                    </div>
                  )}
              </div>
              {actionError && !confirmType && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-border/50 bg-muted/10 flex justify-end gap-3">
              <Button
                variant="outline"
                disabled={busy !== null}
                onClick={() => setSelectedApp(null)}
                className="bg-transparent text-muted-foreground hover:text-foreground"
              >
                關閉
              </Button>

              {selectedApp.live && selectedApp.status === "pending" && (
                <>
                  <Button
                    variant="destructive"
                    disabled={busy !== null}
                    onClick={() => openConfirmation("reject")}
                    className="gap-2"
                  >
                    <X className="h-4 w-4" /> 拒絕
                  </Button>
                  <Button
                    disabled={busy !== null}
                    onClick={() => openConfirmation("approve")}
                    className="gap-2 bg-gradient-to-r from-primary to-secondary text-primary-foreground"
                  >
                    <Check className="h-4 w-4" /> 通過
                  </Button>
                </>
              )}

              {/* 已拒絕的申請可重新審核 */}
              {selectedApp.live && selectedApp.status === "rejected" && (
                <Button
                  disabled={busy !== null}
                  onClick={() => openConfirmation("re-evaluate")}
                  className="gap-2 bg-gradient-to-r from-primary to-secondary text-primary-foreground"
                >
                  <RefreshCw className="h-4 w-4" /> 重新審核
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 第二層：二次確認彈窗 */}
      {confirmType && selectedApp && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-background border border-border rounded-xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            {/* 通過確認 */}
            {confirmType === "approve" && (
              <>
                <h4 className="text-lg font-bold text-foreground">
                  確認通過申請
                </h4>
                <p className="text-sm text-muted-foreground">
                  選擇正式分類後，系統會在商品管理建立一筆下架商品。
                </p>
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-muted-foreground">
                  <p className="mb-1 font-semibold text-amber-500">通過後還需要補上這些資料才能上架：</p>
                  <ul className="list-inside list-disc space-y-0.5">
                    <li>系統會先建立一筆「已停用」的商品，庫存為 0</li>
                    <li>創作者上傳的設計檔不會自動帶入商品圖片</li>
                    <li>請到「商品管理」→「編輯」上傳商品圖片並設定庫存，再切換為啟用</li>
                  </ul>
                </div>
                <div className="space-y-2">
                  <label htmlFor="approval-category" className="text-sm font-medium">商品分類</label>
                  <select
                    id="approval-category"
                    value={categoryId}
                    onChange={event => setCategoryId(event.target.value)}
                    disabled={busy !== null || !categories?.length}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
                  >
                    <option value="">請選擇分類</option>
                    {categories?.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
                  </select>
                  {!categories && !categoryError && <p role="status" className="text-xs text-muted-foreground">載入分類中…</p>}
                  {categories?.length === 0 && <p className="text-xs text-muted-foreground">目前沒有已啟用的商品分類。</p>}
                  {categoryError && <p role="alert" className="text-sm text-destructive">{categoryError}</p>}
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <Button
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() => setConfirmType(null)}
                    className="bg-transparent text-muted-foreground hover:text-foreground"
                  >
                    取消
                  </Button>
                  <Button
                    disabled={busy !== null || !categoryId}
                    onClick={() => void handleStatusChange("approved")}
                    className="bg-gradient-to-r from-primary to-secondary text-primary-foreground"
                  >
                    {busy === "review" ? "處理中…" : "確認通過"}
                  </Button>
                </div>
              </>
            )}

            {/* 拒絕確認 */}
            {confirmType === "reject" && (
              <>
                <h4 className="text-lg font-bold text-foreground">
                  確認拒絕申請
                </h4>
                <p className="text-sm text-muted-foreground">
                  確定要拒絕此商品開發申請嗎？
                </p>
                <div className="space-y-1.5">
                  <label htmlFor="reject-reason" className="text-xs font-semibold text-muted-foreground">
                    請填寫拒絕原因：
                  </label>
                  <textarea
                    id="reject-reason"
                    value={rejectInputReason}
                    maxLength={1000}
                    disabled={busy !== null}
                    onChange={(e) => setRejectInputReason(e.target.value)}
                    placeholder="請輸入拒絕原因..."
                    className="w-full bg-transparent border border-border rounded-lg p-2.5 text-sm text-foreground focus:ring-1 focus:ring-primary outline-none h-24 resize-none placeholder-muted-foreground"
                  />
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <Button
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() => setConfirmType(null)}
                    className="bg-transparent text-muted-foreground hover:text-foreground"
                  >
                    取消
                  </Button>
                  <Button
                    disabled={busy !== null || !rejectInputReason.trim()}
                    variant="destructive"
                    onClick={() => void handleStatusChange("rejected")}
                    className="disabled:opacity-30"
                  >
                    {busy === "review" ? "處理中…" : "確認拒絕"}
                  </Button>
                </div>
              </>
            )}

            {/* 重新審核確認 */}
            {confirmType === "re-evaluate" && (
              <>
                <h4 className="text-lg font-bold text-foreground">
                  重新審核提示
                </h4>
                <p className="text-sm text-muted-foreground">
                  確定要將此申請重新設為待審核嗎？
                </p>
                <div className="flex justify-end gap-3 pt-2">
                  <Button
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() => setConfirmType(null)}
                    className="bg-transparent text-muted-foreground hover:text-foreground"
                  >
                    取消
                  </Button>
                  <Button
                    disabled={busy !== null}
                    onClick={() => void handleStatusChange("pending")}
                    className="bg-gradient-to-r from-primary to-secondary text-primary-foreground"
                  >
                    {busy === "review" ? "處理中…" : "確認"}
                  </Button>
                </div>
              </>
            )}
            {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
