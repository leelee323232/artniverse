"use client"

import { useEffect, useLayoutEffect, Fragment, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth-context"

import { configureWithdrawalMock } from "@/lib/creator/withdrawals"
import type { WithdrawalMockData } from "@/lib/creator/withdrawals"

// 提領頁面的假資料統一在這裡修改，各子頁共用同一份預覽資料。
const mock: WithdrawalMockData = {
  summary: {
    availableBalance: 45680,
    reservedAmount: 3500,
    monthlyEarnings: 18000,
    totalEarnings: 96000,
    minimumWithdrawal: 1000,
  },
  bankAccounts: [
    { id: "demo-bank-1", bankName: "台新銀行", bankCode: "812", branchName: "示範分行", accountLastFour: "1234", isDefault: true },
    { id: "demo-bank-2", bankName: "國泰世華銀行", bankCode: "013", branchName: "示範分行", accountLastFour: "5678", isDefault: false },
  ],
  template: { name: "酬勞憑單_流程示範.rtf", size: 0, type: "application/rtf" },
  templateContent: "示範酬勞憑單（僅供流程測試，非正式文件）\n品牌名稱：\n姓名：\n申請金額：\n填寫日期：\n簽名：\n請勿填寫真實身分或銀行資料。",
  documents: {
    identity_front: { name: "示範正面.jpg", size: 1024, type: "image/jpeg" },
    identity_back: { name: "示範反面.jpg", size: 1024, type: "image/jpeg" },
    receipt: { name: "示範已填憑單.pdf", size: 2048, type: "application/pdf" },
  },
  records: [
    { id: "demo-pending", amount: 1500, status: "pending_review", hoursAgo: 12 },
    { id: "demo-documents", amount: 2000, status: "awaiting_documents", hoursAgo: 72, approvedHoursAgo: 24 },
    { id: "demo-paid", amount: 3000, status: "paid", hoursAgo: 240, approvedHoursAgo: 216, documentsHoursAgo: 192, paidHoursAgo: 144 },
  ],
}

configureWithdrawalMock(mock)

export default function WalletLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, isLoading } = useAuth()
  const walletPath = pathname.replace(/\/$/, "")
  const isWalletPage = [
    "/creator-portal/wallet",
    "/creator-portal/wallet/withdraw",
    "/creator-portal/wallet/payment-methods",
    "/creator-portal/wallet/withdraw/records",
    "/creator-portal/wallet/withdraw/detail",
  ].includes(walletPath)

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" })
  }, [pathname])

  useEffect(() => {
    if (isLoading) return
    if (!user) router.replace("/login/")
    else if (!user.is_creator) router.replace("/creator-apply/")
    else if (!isWalletPage) router.replace("/creator-portal/wallet/")
  }, [isLoading, user, router, isWalletPage])

  if (isLoading || !user?.is_creator || !isWalletPage) return null

  return <Fragment key={user.id}>{children}</Fragment>
}
