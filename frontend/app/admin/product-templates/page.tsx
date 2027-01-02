"use client";

import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { Download, FileText, Pencil, Plus, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminTable, type AdminTableColumn } from "@/components/admin/AdminTable";
import { AdminModal } from "@/components/admin/AdminModal";
import { AdminField } from "@/components/admin/AdminField";
import { StatusToggle } from "@/components/admin/StatusToggle";
import { useAuth } from "@/lib/auth-context";
import {
  downloadTemplateFile, fetchAdminTemplates, saveProductTemplate, templateError, toggleProductTemplate,
  type ProductTemplateFields, type ProductTemplatePage, type StoredProductTemplate,
} from "@/lib/product-templates-api";
import type { PrintZone } from "@/app/creator-portal/products/new/_components/data/platform-products";
import { fetchReviewCategories } from "@/lib/admin/product-applications-api";

interface FormState {
  name: string;
  nameZh: string;
  category: string;
  baseCost: string;
  minOrder: string;
  designSource: "image" | "templateFile";
  specs: string;
  printZonesInput: string;
  sortOrder: string;
  file: File | null;
  clearTemplateFile: boolean;
}

const emptyForm: FormState = {
  name: "", nameZh: "", category: "", baseCost: "0", minOrder: "1",
  designSource: "image", specs: "", printZonesInput: "", sortOrder: "1",
  file: null, clearTemplateFile: false,
};

function printZonesToText(zones: PrintZone[]) {
  return zones.map(zone => [
    zone.name, zone.width, zone.height, zone.position.x, zone.position.y, zone.position.w, zone.position.h, zone.id,
  ].join("|")).join("\n");
}

function parsePrintZones(value: string): PrintZone[] | null {
  const zones: PrintZone[] = [];
  const ids = new Set<string>();
  for (const line of value.split("\n")) {
    if (!line.trim()) continue;
    const parts = line.split("|").map(part => part.trim());
    if (parts.length < 7 || parts.length > 8 || !parts[0] || parts[0].length > 100
      || parts.slice(1, 7).some(value => !value || !Number.isFinite(Number(value)))) return null;
    const [width, height, x, y, w, h] = parts.slice(1, 7).map(Number);
    if (width <= 0 || width > 10000 || height <= 0 || height > 10000
      || x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > 100.00001 || y + h > 100.00001) return null;
    const id = parts[7] || crypto.randomUUID();
    if (ids.has(id) || id.length > 100) return null;
    ids.add(id);
    zones.push({ id, name: parts[0], width, height, position: { x, y, w, h } });
  }
  return zones.length > 0 && zones.length <= 30 ? zones : null;
}

export default function ProductTemplatesPage() {
  const { user } = useAuth();
  return user?.is_admin ? <TemplateManager key={user.id} /> : null;
}

function TemplateManager() {
  const [result, setResult] = useState<ProductTemplatePage | null>(null);
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [listError, setListError] = useState("");
  const [actionError, setActionError] = useState("");
  const [editor, setEditor] = useState<{ item: StoredProductTemplate | null } | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [categoriesError, setCategoriesError] = useState("");
  const [categoriesReload, setCategoriesReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [pendingBody, setPendingBody] = useState<FormData | null>(null);
  const action = useRef<AbortController | null>(null);
  const templateFileInputRef = useRef<HTMLInputElement>(null);
  const locked = busy || pendingBody !== null;

  useEffect(() => () => action.current?.abort(), []);
  useEffect(() => {
    if (!editor) return;
    const controller = new AbortController();
    setCategories([]);
    setCategoriesLoading(true);
    setCategoriesError("");
    void fetchReviewCategories(controller.signal).then(items => {
      if (!controller.signal.aborted) setCategories([...new Map(items.map(item => [item.name, item])).values()]);
    }).catch(error => {
      if (!controller.signal.aborted) setCategoriesError(templateError(error, "商品類別載入失敗，請重新載入。"));
    }).finally(() => {
      if (!controller.signal.aborted) setCategoriesLoading(false);
    });
    return () => controller.abort();
  }, [editor, categoriesReload]);
  useEffect(() => {
    const controller = new AbortController();
    void fetchAdminTemplates(page, controller.signal).then(data => {
      if (controller.signal.aborted) return;
      if (page > data.meta.last_page) {
        setPage(Math.max(1, data.meta.last_page));
        return;
      }
      setResult(data);
    }).catch(error => {
      if (!controller.signal.aborted) setListError(templateError(error, "商品模板載入失敗。"));
    });
    return () => controller.abort();
  }, [page, reload]);

  function loadPage(next = page) {
    setResult(null);
    setListError("");
    setPage(next);
    setReload(value => value + 1);
  }

  function openEditor(item: StoredProductTemplate | null) {
    if (action.current) return;
    setActionError("");
    setErrors({});
    setEditor({ item });
    setForm(item ? {
      name: item.name, nameZh: item.nameZh, category: item.category,
      baseCost: String(item.baseCost), minOrder: String(item.minOrder),
      designSource: item.designSource, specs: item.specs.join("\n"),
      printZonesInput: printZonesToText(item.printZones), sortOrder: String(item.sortOrder),
      file: null, clearTemplateFile: false,
    } : { ...emptyForm, sortOrder: String((result?.meta.total ?? 0) + 1) });
  }

  function closeEditor() {
    if (action.current) return;
    if (pendingBody) {
      setActionError("上次儲存結果尚未確認，請先重試原送件。");
      return;
    }
    setEditor(null);
    setActionError("");
  }

  async function handleSubmit() {
    if (!editor || action.current) return;
    const item = editor.item;
    let body = pendingBody;
    if (!body) {
      const next: Record<string, string> = {};
      const baseCost = Number(form.baseCost);
      const minOrder = Number(form.minOrder);
      const sortOrder = Number(form.sortOrder);
      const printZones = parsePrintZones(form.printZonesInput);
      const specs = form.specs.split("\n").map(value => value.trim()).filter(Boolean);

      if (!form.nameZh.trim()) next.nameZh = "請輸入中文名稱。";
      if (!form.name.trim()) next.name = "請輸入英文名稱。";
      if (categoriesLoading || categoriesError || !categories.some(category => category.name === form.category)) next.category = "請從已啟用的商品類別選擇。";
      if (!/^\d+(?:\.\d{1,2})?$/.test(form.baseCost) || baseCost > 99999999.99) next.baseCost = "請輸入非負金額，最多兩位小數。";
      if (!Number.isInteger(minOrder) || minOrder < 1 || minOrder > 1000000) next.minOrder = "請輸入 1 至 1,000,000 的整數。";
      if (!form.sortOrder.trim() || !Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 2147483647) next.sortOrder = "請輸入有效的非負整數。";
      if (!printZones) next.printZones = "請填寫 1 至 30 個有效印刷區域，位置不可超出效果圖。";
      if (specs.length > 50 || specs.some(value => value.length > 500)) next.specs = "最多 50 項規格，每項最多 500 字。";
      setErrors(next);
      if (Object.keys(next).length || !printZones) return;

      const fields: ProductTemplateFields = {
        name: form.name.trim(), nameZh: form.nameZh.trim(), category: form.category.trim(),
        baseCost, minOrder, hasMinQuantity: minOrder > 1, sortOrder,
        isActive: item?.isActive ?? true, designSource: form.designSource,
        printZones, specs, optionGroups: item?.optionGroups ?? [], stockDiscountTiers: item?.stockDiscountTiers ?? [],
      };
      const metadata = {
        ...fields, clearTemplateFile: form.clearTemplateFile,
        ...(item ? { expectedVersion: item.version } : { requestKey: crypto.randomUUID() }),
      };
      body = new FormData();
      body.set("metadata", JSON.stringify(metadata));
      if (item) body.set("_method", "PATCH");
      if (form.file) body.set("templateFile", form.file);
    }

    const controller = new AbortController();
    action.current = controller;
    setBusy(true);
    setActionError("");
    try {
      await saveProductTemplate(item?.id ?? null, body, controller.signal);
      if (controller.signal.aborted) return;
      setPendingBody(null);
      setEditor(null);
      loadPage(item ? page : 1);
    } catch (error) {
      if (controller.signal.aborted) return;
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      if (status === 409) {
        setPendingBody(null);
        setEditor(null);
        setActionError(templateError(error, "模板已更新，請重新開啟。"));
        loadPage();
      } else {
        const uncertain = pendingBody !== null || !status || status >= 500 || status === 408;
        setPendingBody(uncertain ? body : null);
        setActionError(templateError(error, "模板儲存失敗。") + (uncertain ? " 請按「重試儲存」確認原送件。" : ""));
      }
    } finally {
      action.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  async function toggleActive(item: StoredProductTemplate) {
    if (action.current || editor) return;
    const controller = new AbortController();
    action.current = controller;
    setBusy(true);
    setActionError("");
    try {
      await toggleProductTemplate(item, controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) setActionError(templateError(error, "無法確認啟用狀態，已重新載入。"));
    } finally {
      action.current = null;
      if (!controller.signal.aborted) {
        setBusy(false);
        loadPage();
      }
    }
  }

  async function downloadSavedFile(item: StoredProductTemplate) {
    if (action.current) return;
    const controller = new AbortController();
    action.current = controller;
    setBusy(true);
    setActionError("");
    try {
      await downloadTemplateFile(item, true, controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) setActionError(templateError(error, "刀模下載失敗。"));
    } finally {
      action.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  function handleTemplateFileUpload(file?: File) {
    if (!file || locked) return;
    if (!/\.(png|ai|psd|stl)$/i.test(file.name) || !file.size || file.size > 20 * 1024 * 1024) {
      setErrors(current => ({ ...current, templateFile: "請選擇非空的 PNG、AI、PSD 或 STL，單檔最多 20 MB。" }));
      return;
    }
    setErrors(current => ({ ...current, templateFile: "" }));
    setForm(current => ({ ...current, file, clearTemplateFile: false }));
  }

  const savedFile = editor?.item?.templateFile;
  const fileName = form.file?.name ?? (form.clearTemplateFile ? "" : savedFile?.name);

  const columns: AdminTableColumn<StoredProductTemplate>[] = [
    {
      key: "nameZh",
      header: "模板名稱",
      render: (item) => <span className="font-medium">{item.nameZh}</span>,
    },
    { key: "category", header: "類別", render: (item) => item.category },
    {
      key: "designSource",
      header: "設計圖來源",
      render: (item) =>
        item.designSource === "templateFile" ? "模板檔案" : "設計圖片",
    },
    {
      key: "printZones",
      header: "印刷區域",
      render: (item) => item.printZones.map((zone) => zone.name).join("、"),
    },
    {
      key: "specs",
      header: "規格",
      render: (item) => (item.specs.length ? `${item.specs.length} 項` : "—"),
    },
    {
      key: "status",
      header: "狀態",
      render: (item) => (
        <fieldset disabled={busy}>
          <StatusToggle active={item.isActive} onToggle={() => void toggleActive(item)} />
        </fieldset>
      ),
    },
    {
      key: "actions",
      header: "操作",
      render: (item) => (
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => openEditor(item)}>
          <Pencil className="mr-1 h-4 w-4" />
          編輯
        </Button>
      ),
    },
  ];

  return (
    <div>
      <AdminPageHeader
        title="商品模板管理"
        description="維護創作者新增商品第一步會讀取的商品模板、印刷區域與規格。"
        action={
          <Button disabled={busy || !result} onClick={() => openEditor(null)}>
            <Plus className="mr-2 h-4 w-4" />
            新增模板
          </Button>
        }
      />

      <AdminTable
        columns={columns}
        items={result?.data ?? []}
        loading={!result && !listError}
        error={listError}
      />

      {listError && <Button variant="outline" className="mt-4" onClick={() => loadPage()}>重新載入</Button>}
      {actionError && !editor && <p role="alert" className="mt-4 text-sm text-destructive">{actionError}</p>}
      {result && result.meta.last_page > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <Button variant="outline" disabled={busy || page <= 1} onClick={() => loadPage(page - 1)}>上一頁</Button>
          <span>第 {page} / {result.meta.last_page} 頁</span>
          <Button variant="outline" disabled={busy || page >= result.meta.last_page} onClick={() => loadPage(page + 1)}>下一頁</Button>
        </div>
      )}

      <AdminModal
        open={editor !== null}
        title={editor?.item ? "編輯商品模板" : "新增商品模板"}
        onClose={closeEditor}
        onSubmit={() => void handleSubmit()}
        submitting={busy}
        submitLabel={pendingBody ? "重試儲存" : "儲存"}
      >
        <fieldset disabled={locked} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <AdminField
            label="中文名稱"
            htmlFor="nameZh"
            required
            error={errors.nameZh}
          >
            <Input
              id="nameZh"
              maxLength={255}
              value={form.nameZh}
              onChange={(event) =>
                setForm({ ...form, nameZh: event.target.value })
              }
            />
          </AdminField>
          <AdminField
            label="英文名稱"
            htmlFor="name"
            required
            error={errors.name}
          >
            <Input
              id="name"
              maxLength={255}
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
            />
          </AdminField>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <AdminField
            label="商品類別"
            htmlFor="category"
            required
            error={errors.category}
          >
            <Select
              value={form.category}
              disabled={locked || categoriesLoading || !!categoriesError}
              onValueChange={value => {
                setForm(current => ({ ...current, category: value }));
                setErrors(current => ({ ...current, category: "" }));
              }}
            >
              <SelectTrigger id="category" aria-invalid={!!errors.category}>
                <SelectValue placeholder={categoriesLoading ? "載入商品類別中…" : "選擇商品類別"} />
              </SelectTrigger>
              <SelectContent>
                {form.category && !categories.some(category => category.name === form.category) && <SelectItem value={form.category} disabled>{form.category}（原類別，請重新選擇）</SelectItem>}
                {categories.map(category => <SelectItem key={category.id} value={category.name}>{category.name}</SelectItem>)}
              </SelectContent>
            </Select>
            {categoriesError && <div role="alert" className="mt-2 space-y-2 text-sm text-destructive"><p>{categoriesError}</p><Button type="button" variant="outline" size="sm" disabled={locked} onClick={() => setCategoriesReload(value => value + 1)}>重新載入類別</Button></div>}
            {!categoriesLoading && !categoriesError && categories.length === 0 && <p className="mt-2 text-sm text-muted-foreground">目前沒有已啟用的商品類別，請先至商品類別管理新增。</p>}
          </AdminField>
          <AdminField
            label="基本成本"
            htmlFor="baseCost"
            error={errors.baseCost}
          >
            <Input
              id="baseCost"
              type="number"
              min="0"
              step="0.01"
              value={form.baseCost}
              onChange={(event) =>
                setForm({ ...form, baseCost: event.target.value })
              }
            />
          </AdminField>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <AdminField label="最小訂購量" htmlFor="minOrder" error={errors.minOrder}>
            <Input
              id="minOrder"
              type="number"
              min="1"
              value={form.minOrder}
              onChange={(event) =>
                setForm({ ...form, minOrder: event.target.value })
              }
            />
          </AdminField>
          <AdminField label="設計圖來源">
            <Select
              disabled={locked}
              value={form.designSource}
              onValueChange={(value) =>
                setForm({
                  ...form,
                  designSource: value as FormState["designSource"],
                })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="image">設計圖片</SelectItem>
                <SelectItem value="templateFile">模板檔案</SelectItem>
              </SelectContent>
            </Select>
          </AdminField>
        </div>
        <AdminField label="排序" htmlFor="sortOrder" error={errors.sortOrder}>
          <Input id="sortOrder" type="number" min="0" step="1" value={form.sortOrder}
            onChange={event => setForm({ ...form, sortOrder: event.target.value })} />
        </AdminField>
        <AdminField label="商品規格" htmlFor="specs" error={errors.specs}>
          <Textarea
            id="specs"
            value={form.specs}
            onChange={(event) =>
              setForm({ ...form, specs: event.target.value })
            }
            placeholder="一行一項，例如：尺寸: XS-3XL"
          />
        </AdminField>
        <AdminField
          label="印刷區域"
          htmlFor="printZones"
          required
          error={errors.printZones}
        >
          <Textarea
            id="printZones"
            value={form.printZonesInput}
            onChange={(event) =>
              setForm({ ...form, printZonesInput: event.target.value })
            }
            placeholder={"正面|30|40|25|20|50|50\n背面|30|40|25|20|50|50"}
          />
          <p className="text-xs leading-5 text-muted-foreground">
            每行一個印刷區域，格式為「名稱｜寬(cm)｜高(cm)｜x(%)｜y(%)｜w(%)｜h(%)」。x、y
            為效果圖中印刷區域左上角的位置；w、h
            為印刷區域在效果圖中的寬高比例。最後一欄是既有區域的 ID，編輯時請保留。
          </p>
        </AdminField>
        {(form.designSource === "templateFile" || savedFile || form.file) && (
          <AdminField
            label="上傳刀模基底檔案"
            htmlFor="templateFile"
            error={errors.templateFile}
          >
            <div className="rounded-lg border border-dashed border-border p-3">
              {fileName ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <FileText className="h-4 w-4 shrink-0 text-primary" />
                    <span className="truncate text-sm">
                      {fileName}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                  {!form.file && editor?.item && (
                    <Button type="button" variant="ghost" size="icon" aria-label="下載刀模基底檔案"
                      onClick={() => { if (editor.item) void downloadSavedFile(editor.item); }}>
                      <Download className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="移除刀模基底檔案"
                    onClick={() => setForm({ ...form, file: null, clearTemplateFile: !!savedFile })}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                  </div>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full bg-transparent"
                  onClick={() => templateFileInputRef.current?.click()}
                >
                  <Upload className="mr-2 h-4 w-4" />
                  上傳刀模基底檔案
                </Button>
              )}
              <Input
                id="templateFile"
                ref={templateFileInputRef}
                type="file"
                accept=".png,.ai,.psd,.stl"
                onChange={(event) => {
                  handleTemplateFileUpload(event.target.files?.[0]);
                  event.target.value = "";
                }}
                className="sr-only"
              />
              <p className="mt-2 text-xs text-muted-foreground">
                選填。支援 PNG、AI、PSD、STL，單檔最多 20 MB。
              </p>
            </div>
          </AdminField>
        )}
        </fieldset>
        {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
      </AdminModal>
    </div>
  );
}
