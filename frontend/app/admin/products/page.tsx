"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Flame, Plus, Upload, X } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import Link from "next/link";
import { useGeneralProducts, type ManagedProduct } from "@/lib/admin/useGeneralProducts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import {
  AdminTable,
  type AdminTableColumn,
} from "@/components/admin/AdminTable";
import { AdminModal } from "@/components/admin/AdminModal";
import { AdminField } from "@/components/admin/AdminField";
import { Badge } from "@/components/ui/badge";
import { AdminRowActions } from "@/components/admin/AdminRowActions";
import { StatusToggle } from "@/components/admin/StatusToggle";
import { useAdminCrud } from "@/lib/admin/useAdminCrud";
import { mockProducts } from "@/mocks/admin/products";
import { mockProductCategories } from "@/mocks/admin/productCategories";
import { ProductOptionsEditor } from "@/components/admin/ProductOptionsEditor";
import { emptyOptions, normalizeOptions, validateOptions } from "@/lib/products/options";
import type { Product, ProductFile, ProductType, ProductOptions } from "@/types/admin";
import {
  AUCTION_STATUS_LABEL,
  PRESALE_STATUS_LABEL,
  formatProductDateTime,
  getAuctionPrices,
  getAuctionStatus,
  getPresaleProgress,
  getPresaleStatus,
} from "@/lib/products/status";

const PRODUCT_TABS: { id: ProductType; label: string }[] = [
  { id: "general", label: "一般商品" },
  { id: "auction", label: "競標商品" },
  { id: "presale", label: "預售商品" },
];

const PRESALE_PIN_ORDER: Record<string, number> = {
  success: 0,
  failed: 1,
  live: 2,
  upcoming: 3,
};

const AUCTION_BADGE_CLASS = {
  live: "bg-amber-500/15 text-amber-500 hover:bg-amber-500/15",
  upcoming: "bg-sky-500/15 text-sky-500 hover:bg-sky-500/15",
  ended: "bg-muted text-muted-foreground hover:bg-muted",
} as const;

const PRESALE_BADGE_CLASS = {
  live: "bg-violet-500/15 text-violet-400 hover:bg-violet-500/15",
  upcoming: "bg-sky-500/15 text-sky-500 hover:bg-sky-500/15",
  success: "bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/15",
  failed: "bg-muted text-muted-foreground hover:bg-muted",
} as const;

interface FormState extends ProductOptions {
  name: string;
  categoryId: string;
  creatorId: string;
  price: string;
  cost: string;
  stock: string;
  images: { url: string; path?: string; file?: File }[];
  templateFile: ProductFile | null;
  sortOrder: string;
  isActive: boolean;
  isPopular: boolean;
  description: string;
}

const emptyForm: FormState = {
  ...emptyOptions(),
  name: "",
  categoryId: "",
  creatorId: "",
  price: "",
  cost: "",
  stock: "",
  images: [],
  description: "",
  templateFile: null,
  sortOrder: "1",
  isActive: true,
  isPopular: false,
};

export default function ProductsPage() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <p role="status">確認登入中…</p>;
  if (!user) return <p>請先<Link href="/login/" className="underline">登入管理員帳號</Link>。</p>;
  return <ProductsContent key={user.id} />;
}

function ProductsContent() {
  const mockCrud = useAdminCrud<ManagedProduct>("p", mockProducts);
  const general = useGeneralProducts();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [productTab, setProductTab] = useState<ProductType>("general");
  const isGeneral = productTab === "general";
  const crud = isGeneral ? { ...mockCrud, ...general } : mockCrud;
  const categories = isGeneral ? general.settings.categories : mockProductCategories;
  const locked = isGeneral && (general.saving || general.frozen);

  const categoryNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    mockProductCategories.forEach((c) => (map[c.id] = c.name));
    general.settings.categories.forEach(c => { map[c.id] = c.name; });
    return map;
  }, [general.settings.categories]);

  useEffect(() => {
    if (!crud.isModalOpen) return;
    if (crud.editingItem) {
      const e = crud.editingItem;
      setForm({
        styles: structuredClone(e.styles ?? []),
        sizes: structuredClone(e.sizes ?? []),
        colors: structuredClone(e.colors ?? []),
        name: e.name,
        categoryId: e.categoryId,
        creatorId: e.creatorId ?? "",
        price: String(e.price),
        cost: e.cost == null ? "" : String(e.cost),
        stock: String(e.stock),
        images: (e.images?.length ? e.images : e.image ? [e.image] : []).map((url, index) => ({ url, path: e.imagePaths?.[index] })),
        templateFile: e.templateFile ?? null,
        sortOrder: String(e.sortOrder),
        isActive: e.isActive,
        isPopular: (e as ManagedProduct).isPopular ?? false,
        description: e.description ?? "",
      });
    } else {
      setForm({ ...emptyForm, ...emptyOptions(), sortOrder: String(crud.items.length + 1) });
    }
    setErrors({});
  }, [crud.isModalOpen, crud.editingItem, crud.items.length]);

  const validate = () => {
    const next: Record<string, string> = validateOptions(form);
    if (!form.name.trim()) next.name = "請輸入商品名稱";
    if (!form.categoryId) next.categoryId = "請選擇類別";
    if (!form.images.length) next.image = "請上傳商品圖片";
    else if (form.images.length > 10) next.image = "商品圖片最多 10 張";
    if (!form.price.trim()) next.price = "請輸入價格";
    else if (!Number.isFinite(Number(form.price))) next.price = "價格必須是數字";
    if (isGeneral && !form.cost.trim()) next.cost = "請輸入商品成本，可填 0";
    else if (form.cost.trim() && (!Number.isInteger(Number(form.cost)) || Number(form.cost) < 0 || Number(form.cost) > 199999)) {
      next.cost = "成本須為 0 至 199999 的整數";
    }
    if (!form.stock.trim()) next.stock = "請輸入庫存";
    else if (!Number.isFinite(Number(form.stock))) next.stock = "庫存必須是數字";
    if (form.sortOrder === "" || Number.isNaN(Number(form.sortOrder)))
      next.sortOrder = "排序必須是數字";
    if (isGeneral) {
      if (!form.creatorId) next.creatorId = "請選擇創作者";
      if (!Number.isInteger(Number(form.price)) || Number(form.price) < 1 || Number(form.price) > 199999) next.price = "價格須為 1 至 199999 的整數";
      for (const key of ["stock", "sortOrder"] as const) {
        if (!Number.isInteger(Number(form[key])) || Number(form[key]) < 0 || Number(form[key]) > 2147483647) next[key] = "請輸入有效的非負整數";
      }
      if (form.images.some(({ file }) => file && (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type) || !file.size || file.size > 5 * 1024 * 1024))) next.image = "圖片需為 JPG、PNG、WebP 或 GIF，每張最多 5 MB";
      if (form.name.trim().length > 255) next.name = "名稱最多 255 字";
      if (form.description.length > 10000) next.description = "描述最多 10000 字";
      for (const key of ["styles", "sizes", "colors"] as const) {
        if (form[key].length > 50) next.options = "每組規格最多 50 筆";
        for (const option of form[key]) if (option.label.trim().length > 100) next[option.id] = "規格名稱最多 100 字";
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = () => {
    if (!(isGeneral && general.frozen) && !validate()) return;
    if (isGeneral) {
      void general.save({ ...normalizeOptions(form), name: form.name.trim(), categoryId: form.categoryId,
        creatorId: form.creatorId, price: Number(form.price), cost: Number(form.cost), stock: Number(form.stock), sortOrder: Number(form.sortOrder),
        isActive: form.isActive, isPopular: form.isPopular, description: form.description.trim(),
      }, form.images);
      return;
    }
    const imageUrls = form.images.map(item => item.file ? URL.createObjectURL(item.file) : item.url);
    crud.submit({
      ...normalizeOptions(form),
      name: form.name.trim(),
      categoryId: form.categoryId,
      price: Number(form.price),
      cost: form.cost.trim() ? Number(form.cost) : null,
      stock: Number(form.stock),
      image: imageUrls[0],
      images: imageUrls,
      description: form.description.trim(),
      templateFile: form.templateFile ?? undefined,
      sortOrder: Number(form.sortOrder),
      isActive: form.isActive,
      isPopular: form.isPopular,
      productType: crud.editingItem?.productType ?? productTab,
    });
  };

  const handleDelete = (item: Product) => {
    if (isGeneral) { void general.mutate(item, true); return; }
    if (window.confirm(`確定要刪除「${item.name}」嗎？`)) {
      crud.remove(item.id);
    }
  };

  const imageColumn: AdminTableColumn<Product> = {
    key: "image",
    header: "圖片",
    className: "w-16",
    render: (i) => (
      <div className="relative h-12 w-12">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={i.image}
          alt={i.name}
          className="h-12 w-12 rounded-md object-cover"
        />
        {(i as ManagedProduct).isPopular && (
          <span className="absolute -bottom-0.5 -right-0.5 bg-background border border-border/50 rounded-full p-0.5 shadow-sm flex items-center justify-center">
            <Flame className="h-3.5 w-3.5 text-orange-500 fill-orange-500/20" />
          </span>
        )}
      </div>
    ),
  };
  const nameColumn: AdminTableColumn<Product> = {
    key: "name",
    header: "商品名稱",
    render: (i) => <span className="font-medium">{i.name}{(i as ManagedProduct).isDemo && <small className="ml-2 text-muted-foreground">示範</small>}</span>,
  };
  const categoryColumn: AdminTableColumn<Product> = {
    key: "category",
    header: "類別",
    className: "text-muted-foreground",
    render: (i) => (i as ManagedProduct).isDemo ? mockProductCategories.find(c => c.id === i.categoryId)?.name ?? "—" : (i as ManagedProduct).category ?? categoryNameMap[i.categoryId] ?? "—",
  };
  const actionsColumn: AdminTableColumn<Product> = {
    key: "actions",
    header: "操作",
    headClassName: "text-right",
    render: (i) => (i as ManagedProduct).isDemo ? <span className="text-xs text-muted-foreground">示範唯讀</span> : (
      <fieldset disabled={isGeneral && (general.saving || !general.ready)}><AdminRowActions
        onEdit={() => crud.openEdit(i)}
        onDelete={() => handleDelete(i)}
      /></fieldset>
    ),
  };

  const generalColumns: AdminTableColumn<Product>[] = [
    imageColumn,
    nameColumn,
    categoryColumn,
    { key: "price", header: "價格", render: (i) => `NT$ ${i.price}` },
    {
      key: "stock",
      header: "庫存",
      className: "text-muted-foreground",
      render: (i) => i.stock,
    },
    {
      key: "status",
      header: "狀態",
      render: (i) => (i as ManagedProduct).isDemo ? <span>{i.isActive ? "啟用（示範）" : "停用（示範）"}</span> : (
        <fieldset disabled={general.saving || !general.ready}><StatusToggle
          active={i.isActive}
          onToggle={() => void general.mutate(i, false)}
        /></fieldset>
      ),
    },
    actionsColumn,
  ];

  const auctionColumns: AdminTableColumn<Product>[] = [
    imageColumn,
    nameColumn,
    categoryColumn,
    {
      key: "auctionTime",
      header: "競標起迄",
      render: (i) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatProductDateTime(i.auctionStartTime)} ~{" "}
          {formatProductDateTime(i.auctionEndTime)}
        </span>
      ),
    },
    {
      key: "bid",
      header: "喊價狀況",
      render: (i) => {
        const prices = getAuctionPrices(i);
        return (
          <div className="text-sm">
            <div>目前 NT$ {prices.currentBid.toLocaleString()}</div>
            <div className="text-muted-foreground">
              每次 +NT$ {prices.auctionMinIncrement.toLocaleString()}
            </div>
          </div>
        );
      },
    },
    {
      key: "auctionStatus",
      header: "狀態",
      render: (i) => {
        const status = getAuctionStatus(i.auctionStartTime, i.auctionEndTime);
        return (
          <Badge className={AUCTION_BADGE_CLASS[status]}>
            {AUCTION_STATUS_LABEL[status]}
          </Badge>
        );
      },
    },
    actionsColumn,
  ];

  const presaleColumns: AdminTableColumn<Product>[] = [
    imageColumn,
    nameColumn,
    categoryColumn,
    {
      key: "backers",
      header: "預購人數",
      render: (i) => (
        <span className="text-sm">
          {(i.currentBackers ?? 0).toLocaleString()} /{" "}
          {(i.targetBackers ?? 0).toLocaleString()} 人
        </span>
      ),
    },
    {
      key: "progress",
      header: "達標百分比",
      render: (i) => (
        <span className="text-sm font-medium">
          {getPresaleProgress(i.currentBackers, i.targetBackers)}%
        </span>
      ),
    },
    {
      key: "presaleStatus",
      header: "狀態",
      render: (i) => {
        const status = getPresaleStatus(
          i.presaleStartTime,
          i.presaleEndTime,
          i.currentBackers,
          i.targetBackers,
        );
        return (
          <Badge className={PRESALE_BADGE_CLASS[status]}>
            {PRESALE_STATUS_LABEL[status]}
          </Badge>
        );
      },
    },
    actionsColumn,
  ];

  const columns =
    productTab === "auction"
      ? auctionColumns
      : productTab === "presale"
        ? presaleColumns
        : generalColumns;

  const tabItems = useMemo(() => {
    const items = crud.items.filter((item) => item.productType === productTab);
    if (productTab !== "presale") return items;
    return [...items].sort((a, b) => {
      const aStatus = getPresaleStatus(
        a.presaleStartTime,
        a.presaleEndTime,
        a.currentBackers,
        a.targetBackers,
      );
      const bStatus = getPresaleStatus(
        b.presaleStartTime,
        b.presaleEndTime,
        b.currentBackers,
        b.targetBackers,
      );
      return PRESALE_PIN_ORDER[aStatus] - PRESALE_PIN_ORDER[bStatus];
    });
  }, [crud.items, productTab]);

  return (
    <div>
      <AdminPageHeader
        title="商品管理"
        description="管理平台上架商品。"
        action={
          <Button onClick={crud.openCreate} disabled={isGeneral && (!general.ready || general.saving)} className="gap-2">
            <Plus className="h-4 w-4" />
            新增商品
          </Button>
        }
      />

      <div className="mb-4 flex gap-5 border-b border-border">
        {PRODUCT_TABS.map((tab) => {
          const active = productTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              disabled={general.saving || general.isModalOpen}
              onClick={() => { general.cancelDetail(); setProductTab(tab.id); }}
              className={`-mb-px border-b-2 pb-2 text-sm font-medium transition-colors ${
                active
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {isGeneral && <div className="mb-4 space-y-2">
        <p className="text-sm text-muted-foreground">商品共 {general.total} 筆</p>
        <Button variant="outline" disabled={general.loading || general.saving} onClick={general.reload}>重新載入</Button>
        {general.error && <p role="alert" className="text-destructive whitespace-pre-wrap">{general.error}</p>}
      </div>}
      <AdminTable
        columns={columns}
        items={tabItems}
        loading={crud.loading}
        error={isGeneral ? "" : crud.error}
        emptyText="目前沒有此類型商品"
      />

      {isGeneral && <div className="my-4 flex items-center justify-end gap-3">
        <Button variant="outline" disabled={general.loading || general.saving || general.page <= 1} onClick={() => general.setPage(p => p - 1)}>上一頁</Button>
        <span>第 {general.page} / {general.lastPage} 頁</span>
        <Button variant="outline" disabled={general.loading || general.saving || !general.ready || general.page >= general.lastPage} onClick={() => general.setPage(p => p + 1)}>下一頁</Button>
      </div>}
      <AdminModal
        open={crud.isModalOpen}
        title={crud.editingItem ? "編輯商品" : "新增商品"}
        className="sm:max-w-[min(800px,calc(100%-2rem))]"
        onClose={crud.closeModal}
        onSubmit={handleSubmit}
        submitting={isGeneral && (general.saving || general.needsRefresh)}
        submitLabel={isGeneral && general.frozen ? "重試原送件" : "儲存"}
      >
        {isGeneral && general.error && <p role="alert" className="text-destructive whitespace-pre-wrap">{general.error}</p>}
        {isGeneral && general.needsRefresh && <Button type="button" variant="outline" onClick={() => general.editingItem ? void general.openEdit(general.editingItem) : general.closeModal()}>重新載入，捨棄本次修改</Button>}
        {isGeneral && general.frozen && !general.needsRefresh && !general.saving && <p className="text-sm">已保留本次送件內容，請重試原送件，避免重複新增商品。</p>}
        <fieldset disabled={locked} className="min-w-0 space-y-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <span className="text-sm font-medium">是否啟用</span>
            <Switch
              disabled={locked}
              checked={form.isActive}
              onCheckedChange={(v) => setForm({ ...form, isActive: v })}
            />
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <span className="text-sm font-medium">設為熱門商品</span>
            <Switch
              disabled={locked}
              checked={form.isPopular}
              onCheckedChange={(v) => setForm({ ...form, isPopular: v })}
            />
          </div>
        </div>
        <AdminField
          label="商品名稱"
          htmlFor="name"
          required
          error={errors.name}
        >
          <Input
            id="name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="例如：星空露營燈"
          />
        </AdminField>

        <AdminField label="類別" required error={errors.categoryId}>
          <Select
            disabled={locked}
            value={form.categoryId}
            onValueChange={(v) => setForm({ ...form, categoryId: v })}
          >
            <SelectTrigger>
              <SelectValue placeholder="請選擇類別" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id} disabled={isGeneral && !c.isActive && c.id !== crud.editingItem?.categoryId}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </AdminField>

        {isGeneral && <AdminField label="所屬創作者" required error={errors.creatorId}>
          <Select value={form.creatorId} disabled={locked || !!crud.editingItem} onValueChange={creatorId => setForm({ ...form, creatorId })}>
            <SelectTrigger><SelectValue placeholder="請選擇創作者" /></SelectTrigger>
            <SelectContent>{general.settings.creators.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">建立後不可更換創作者。若選單為空，請先建立正式創作者及商品分類。</p>
        </AdminField>}
        {errors.options && <p role="alert" className="text-destructive">{errors.options}</p>}
        <div className="grid grid-cols-3 gap-3">
          <AdminField label="價格" htmlFor="price" required error={errors.price}>
            <Input
              id="price"
              required
              type="number"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
            />
          </AdminField>
          <AdminField label="成本" htmlFor="cost" required={isGeneral} error={errors.cost}>
            <Input
              id="cost"
              required={isGeneral}
              type="number"
              min={0}
              max={199999}
              step={1}
              value={form.cost}
              onChange={(e) => setForm({ ...form, cost: e.target.value })}
              placeholder={isGeneral ? "請輸入成本，可填 0" : "選填"}
            />
          </AdminField>
          <AdminField label="庫存" htmlFor="stock" required error={errors.stock}>
            <Input
              id="stock"
              required
              type="number"
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value })}
            />
          </AdminField>
        </div>

        <ProductOptionsEditor
          value={{ styles: form.styles, sizes: form.sizes, colors: form.colors }}
          errors={errors}
          onChange={(options) => {
            setForm(current => ({ ...current, ...options }));
            setErrors(current => {
              const next = { ...current };
              for (const group of [form.styles, form.sizes, form.colors]) {
                for (const option of group) { delete next[option.id]; delete next[`${option.id}-hex`]; }
              }
              return next;
            });
          }}
        />

        <AdminField label="商品圖片" required error={errors.image}>
          <ImageUpload
            value={form.images}
            onChange={(images) => { setForm({ ...form, images }); setErrors(previous => ({ ...previous, image: "" })); }}
          />
        </AdminField>

        <AdminField
          label="排序"
          htmlFor="sortOrder"
          required
          error={errors.sortOrder}
        >
          <Input
            id="sortOrder"
            type="number"
            value={form.sortOrder}
            onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
          />
        </AdminField>

        <AdminField
          label="商品描述"
          htmlFor="description"
          error={errors.description}
        >
          <textarea
            id="description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="請輸入商品描述"
            className="h-24 w-full rounded-md border border-border p-2"
          />
        </AdminField>
        </fieldset>
      </AdminModal>
    </div>
  );
}

function ImageUpload({ value, onChange }: {
  value: FormState["images"];
  onChange: (images: FormState["images"]) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {value.map((item, index) => (
          <div key={index} className="relative w-20 space-y-1">
            <ImagePreview item={item} />
            <button type="button" aria-label={`移除第 ${index + 1} 張圖片`}
              onClick={() => onChange(value.filter((_, i) => i !== index))}
              className="absolute -right-1 -top-1 rounded-full bg-destructive p-1 text-destructive-foreground"><X className="size-3" /></button>
            {index === 0 ? <span className="block text-center text-xs text-primary">封面</span> : (
              <button type="button" className="w-full text-xs text-muted-foreground hover:text-primary"
                onClick={() => onChange([item, ...value.filter((_, i) => i !== index)])}>設為封面</button>
            )}
          </div>
        ))}
      </div>
      <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => ref.current?.click()} disabled={value.length >= 10}>
        <Upload className="size-3.5" />新增圖片（{value.length}/10）
      </Button>
      <p className="text-xs text-muted-foreground">最多 10 張，每張上限 5 MB，支援 JPG、PNG、WebP、GIF。第一張為封面。</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <input ref={ref} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" className="hidden"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (!files.length) return;
          if (value.length + files.length > 10) { setError("商品圖片最多 10 張"); return; }
          if (files.some(file => !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type) || !file.size || file.size > 5 * 1024 * 1024)) {
            setError("圖片需為 JPG、PNG、WebP 或 GIF，每張最多 5 MB"); return;
          }
          setError("");
          onChange([...value, ...files.map(file => ({ url: "", file }))]);
        }} />
    </div>
  );
}

function ImagePreview({ item }: { item: FormState["images"][number] }) {
  const [preview, setPreview] = useState(item.url);
  useEffect(() => {
    const url = item.file ? URL.createObjectURL(item.file) : item.url;
    setPreview(url);
    return () => { if (item.file) URL.revokeObjectURL(url); };
  }, [item.file, item.url]);
  return <img src={preview || undefined} alt="商品圖片預覽" className="size-20 rounded-md border border-border object-cover" />;
}
