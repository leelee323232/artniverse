"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useAuth } from "@/lib/auth-context";

export type WithdrawalStatus = "pending_review" | "awaiting_documents" | "paid";
export type WithdrawalFileKind = "identity_front" | "identity_back" | "receipt";
export type WithdrawalFile = { name: string; size: number; type: string };

export type WithdrawalBankAccountSnapshot = {
  id: string;
  bankName: string;
  bankCode: string;
  branchName: string;
  accountName: string;
  accountLastFour: string;
};
export type WithdrawalBankAccount = WithdrawalBankAccountSnapshot & { isDefault: boolean };
export type WithdrawalBankAccountInput = {
  bankName: string;
  bankCode: string;
  branchName: string;
  accountName: string;
  accountNumber: string;
};

export function withdrawalBankAccountError(input: WithdrawalBankAccountInput): string | null {
  if (!input.bankName.trim() || !input.accountName.trim()) return "請填寫銀行名稱與戶名。";
  if (!/^\d{3}$/.test(input.bankCode.trim())) return "銀行代碼請輸入 3 位數字。";
  if (!/^\d{4,20}$/.test(input.accountNumber.trim())) return "銀行帳號請輸入 4 至 20 位數字。";
  if ([input.bankName, input.accountName, input.branchName].some(value => value.trim().length > 100)) return "銀行名稱、分行與戶名各不得超過 100 個字。";
  return null;
}

export type Withdrawal = {
  id: string;
  brandName: string;
  name: string;
  amount: number;
  bankAccount: WithdrawalBankAccountSnapshot | null;
  status: WithdrawalStatus;
  createdAt: string;
  approvedAt: string | null;
  documentsSubmittedAt: string | null;
  paidAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  template: WithdrawalFile | null;
  documents: Record<WithdrawalFileKind, WithdrawalFile> | null;
  version: number;
};
export type WithdrawalSummary = {
  availableBalance: number;
  reservedAmount: number;
  monthlyEarnings: number;
  totalEarnings: number;
  minimumWithdrawal: number;
};
export type WithdrawalPage = {
  data: Withdrawal[];
  meta: { currentPage: number; lastPage: number; total: number };
};
export type WithdrawalUploads = Record<WithdrawalFileKind, File>;
export type WithdrawalOwner = { id: string; brandName: string; name: string };

export const WITHDRAWAL_TABS: { value: WithdrawalStatus; label: string }[] = [
  { value: "pending_review", label: "待審核" },
  { value: "awaiting_documents", label: "待上傳檔案" },
  { value: "paid", label: "已放款" },
];
export const IMAGE_ACCEPT = ".jpg,.jpeg,.png,.webp";
export const RECEIPT_ACCEPT = ".pdf,.doc,.docx,.rtf,.jpg,.jpeg,.png";
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_RECEIPT_BYTES = 20 * 1024 * 1024;
const imageTypes: Record<string, string[]> = {
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
  png: ["image/png"],
  webp: ["image/webp"],
};
const receiptTypes: Record<string, string[]> = {
  pdf: ["application/pdf"],
  doc: ["application/msword"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  rtf: ["application/rtf", "text/rtf", "application/x-rtf"],
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
  png: ["image/png"],
};

export function withdrawalAmountError(
  input: string,
  summary: WithdrawalSummary,
): string | null {
  const text = input.trim();
  if (
    !/^\d+$/.test(text) ||
    !Number.isSafeInteger(Number(text)) ||
    Number(text) <= 0
  )
    return "請輸入大於 0 的整數金額。";
  if (Number(text) < summary.minimumWithdrawal)
    return `最低提領金額為 NT$ ${summary.minimumWithdrawal.toLocaleString("zh-TW")}。`;
  if (Number(text) > summary.availableBalance)
    return "申請金額超過可提領餘額。";
  return null;
}

export function withdrawalFileError(
  file: WithdrawalFile | null,
  kind: WithdrawalFileKind,
): string | null {
  if (!file) return "請選擇檔案。";
  if (file.size <= 0) return "不能上傳空白檔案。";
  const types = kind === "receipt" ? receiptTypes : imageTypes;
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!types[extension] || (file.type && !types[extension].includes(file.type)))
    return kind === "receipt"
      ? "請選擇 PDF、Word、RTF、JPG 或 PNG 憑單。"
      : "請選擇 JPG、PNG 或 WebP 照片。";
  if (file.size > (kind === "receipt" ? MAX_RECEIPT_BYTES : MAX_IMAGE_BYTES))
    return kind === "receipt"
      ? "憑單檔案不可超過 20 MB。"
      : "每張照片不可超過 10 MB。";
  return null;
}

export function canUploadWithdrawal(row: Withdrawal): boolean {
  return (
    row.status === "awaiting_documents" &&
    !!row.template &&
    !row.documentsSubmittedAt &&
    !row.rejectedAt
  );
}
export function withdrawalStatusText(row: Withdrawal): string {
  if (row.rejectedAt) return "申請已拒絕";
  if (row.status === "awaiting_documents" && row.documentsSubmittedAt)
    return "檔案已提交，待審核放款";
  return (
    WITHDRAWAL_TABS.find((tab) => tab.value === row.status)?.label ??
    "狀態待確認"
  );
}
export function withdrawalMoney(value: number) {
  return `NT$ ${value.toLocaleString("zh-TW")}`;
}
export function withdrawalDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("zh-TW", { hour12: false });
}
export function withdrawalDetailHref(id: string) {
  return `/creator-portal/wallet/withdraw/detail/?id=${encodeURIComponent(id)}`;
}

// 錢包頁面提供的預覽資料；集中在 layout.tsx 的 mock 物件調整。
export type WithdrawalMockData = {
  summary: WithdrawalSummary;
  bankAccounts: Omit<WithdrawalBankAccount, "accountName">[];
  template: WithdrawalFile;
  templateContent: string;
  documents: Record<WithdrawalFileKind, WithdrawalFile>;
  records: {
    id: string;
    amount: number;
    status: WithdrawalStatus;
    hoursAgo: number;
    approvedHoursAgo?: number;
    documentsHoursAgo?: number;
    paidHoursAgo?: number;
  }[];
};

// 純畫面預覽：只更新分頁記憶體，不呼叫提領或銀行帳戶 API。
let revision = 0;
const listeners = new Set<() => void>();
function notify() { revision++; listeners.forEach(listener => listener()); }
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }

type Store = {
  summary: WithdrawalSummary;
  records: Withdrawal[];
  bankAccounts: WithdrawalBankAccount[];
  accountSequence: number;
};
// 僅在目前瀏覽器分頁的記憶體中保存。沒有真實申請、付款或永久儲存證件。
const stores = new Map<string, Store>();
let mockData: WithdrawalMockData | null = null;

export function configureWithdrawalMock(data: WithdrawalMockData) {
  mockData = structuredClone(data);
  stores.clear();
  notify();
}

function storeFor(owner: WithdrawalOwner): Store {
  let store = stores.get(owner.id);
  if (!store) {
    if (!mockData) throw new Error("錢包預覽資料尚未初始化，請重新整理頁面。");
    const seed = structuredClone(mockData);
    const now = Date.now();
    const ago = (hours: number | undefined) => hours === undefined ? null : new Date(now - hours * 3600000).toISOString();
    const bankAccounts = seed.bankAccounts.map(account => ({ ...account, accountName: owner.name }));
    const firstAccount = bankAccounts[0];
    const bankAccount = firstAccount ? {
      id: firstAccount.id, bankName: firstAccount.bankName, bankCode: firstAccount.bankCode,
      branchName: firstAccount.branchName, accountName: firstAccount.accountName, accountLastFour: firstAccount.accountLastFour,
    } : null;
    store = {
      summary: seed.summary, bankAccounts, accountSequence: bankAccounts.length,
      records: seed.records.map(row => ({
        id: row.id, amount: row.amount, status: row.status, bankAccount,
        brandName: owner.brandName, name: owner.name, version: 1,
        createdAt: ago(row.hoursAgo)!, approvedAt: ago(row.approvedHoursAgo),
        documentsSubmittedAt: ago(row.documentsHoursAgo), paidAt: ago(row.paidHoursAgo),
        rejectedAt: null, rejectionReason: null,
        template: row.approvedHoursAgo === undefined ? null : seed.template,
        documents: row.documentsHoursAgo === undefined ? null : seed.documents,
      })),
    };
    stores.set(owner.id, store);
  }
  return store;
}
const copy = <T,>(value: T): T => structuredClone(value);

export function getWithdrawalSummary(owner: WithdrawalOwner) {
  return copy(storeFor(owner).summary);
}
export function getWithdrawals(owner: WithdrawalOwner, status: WithdrawalStatus, page: number): WithdrawalPage {
  const records = storeFor(owner).records.filter(row => row.status === status)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const lastPage = Math.max(1, Math.ceil(records.length / 10));
  const currentPage = Math.max(1, Math.min(page, lastPage));
  return copy({ data: records.slice((currentPage - 1) * 10, currentPage * 10), meta: { currentPage, lastPage, total: records.length } });
}
export function getWithdrawal(owner: WithdrawalOwner, id: string) {
  const row = storeFor(owner).records.find(row => row.id === id);
  if (!row) throw new Error("找不到此提領申請。");
  return copy(row);
}
export function createWithdrawal(owner: WithdrawalOwner, amount: number, bankAccountId: string) {
  const store = storeFor(owner);
  const issue = withdrawalAmountError(String(amount), store.summary);
  if (issue) throw new Error(issue);
  const account = store.bankAccounts.find(account => account.id === bankAccountId);
  if (!account) throw new Error("請選擇已綁定的銀行帳戶，沒有帳戶請先新增。");
  const { isDefault: _isDefault, ...bankAccount } = account;
  const row: Withdrawal = {
    id: `demo-${crypto.randomUUID()}`, brandName: owner.brandName, name: owner.name, amount, bankAccount: copy(bankAccount), status: "pending_review",
    createdAt: new Date().toISOString(), approvedAt: null, documentsSubmittedAt: null, paidAt: null,
    rejectedAt: null, rejectionReason: null, template: null, documents: null, version: 1,
  };
  store.records.unshift(row);
  store.summary.availableBalance -= amount;
  store.summary.reservedAmount += amount;
  notify();
  return copy(row);
}

export function getWithdrawalBankAccounts(owner: WithdrawalOwner) {
  return copy(storeFor(owner).bankAccounts);
}
export function addWithdrawalBankAccount(owner: WithdrawalOwner, input: WithdrawalBankAccountInput) {
  const issue = withdrawalBankAccountError(input);
  if (issue) throw new Error(issue);
  const store = storeFor(owner);
  const account: WithdrawalBankAccount = {
    id: `demo-bank-${++store.accountSequence}`,
    bankName: input.bankName.trim(), bankCode: input.bankCode.trim(), branchName: input.branchName.trim(),
    accountName: input.accountName.trim(), accountLastFour: input.accountNumber.trim().slice(-4),
    isDefault: store.bankAccounts.length === 0,
  };
  // 假資料只保留末四碼，不保存使用者輸入的完整銀行帳號。
  store.bankAccounts.push(account);
  notify();
  return copy(account);
}
export function removeWithdrawalBankAccount(owner: WithdrawalOwner, id: string) {
  const store = storeFor(owner);
  if (!store.bankAccounts.some(account => account.id === id)) throw new Error("找不到此銀行帳戶。");
  store.bankAccounts = store.bankAccounts.filter(account => account.id !== id);
  if (store.bankAccounts.length && !store.bankAccounts.some(account => account.isDefault)) store.bankAccounts[0].isDefault = true;
  notify();
}
export function defaultWithdrawalBankAccount(owner: WithdrawalOwner, id: string) {
  const store = storeFor(owner);
  if (!store.bankAccounts.some(account => account.id === id)) throw new Error("找不到此銀行帳戶。");
  store.bankAccounts.forEach(account => { account.isDefault = account.id === id; });
  notify();
}
export function submitWithdrawalDocuments(owner: WithdrawalOwner, row: Withdrawal, files: WithdrawalUploads) {
  const store = storeFor(owner);
  const current = store.records.find(item => item.id === row.id);
  if (!current || !canUploadWithdrawal(current)) throw new Error("申請狀態已更新，請重新整理明細。");
  const kinds = ["identity_front", "identity_back", "receipt"] as const;
  for (const kind of kinds) {
    const issue = withdrawalFileError(files[kind], kind);
    if (issue) throw new Error(issue);
  }
  current.documents = Object.fromEntries(kinds.map(kind => [kind, {
    name: files[kind].name, size: files[kind].size, type: files[kind].type,
  }])) as Withdrawal["documents"];
  current.documentsSubmittedAt = new Date().toISOString();
  current.version++;
  notify();
  return copy(current);
}
export function downloadWithdrawalTemplate(owner: WithdrawalOwner, row: Withdrawal) {
  if (!getWithdrawal(owner, row.id).template) throw new Error("後台尚未提供酬勞憑單。");
  const text = mockData!.templateContent;
  const rtf = [...text].map(char => char === "\n" ? "\\par\n" : char.charCodeAt(0) > 127
    ? `\\u${char.charCodeAt(0) > 32767 ? char.charCodeAt(0) - 65536 : char.charCodeAt(0)}?` : char).join("");
  return new Blob([`{\\rtf1\\ansi\\deff0\\uc1 ${rtf}}`], { type: "application/rtf" });
}



export function useWithdrawalOwner(): WithdrawalOwner | null {
  const { user } = useAuth();
  const id = user?.is_creator ? user.id : null;
  const brandName = user?.creatorProfile?.brandName || user?.name || "";
  const name = user?.name || "";
  return useMemo(() => id ? { id, brandName, name } : null, [id, brandName, name]);
}


export function withdrawalError(error: unknown): string {
  return error instanceof Error ? error.message : "請檢查輸入內容。";
}

export function useWithdrawalResource<T>(load: (owner: WithdrawalOwner) => T) {
  const owner = useWithdrawalOwner();
  const version = useSyncExternalStore(subscribe, () => revision, () => 0);
  const result = useMemo(() => {
    if (!owner) return { data: null, error: "" };
    try { return { data: load(owner), error: "" }; }
    catch (error) { return { data: null, error: withdrawalError(error) }; }
  }, [owner, load, version]);
  return { owner, ...result, loading: !owner, reload: notify };
}
