"use client"

import { useEffect, useLayoutEffect, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth-context"

export default function WalletLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, isLoading } = useAuth()
  const isWalletPage = pathname === "/creator-portal/wallet/" || pathname === "/creator-portal/wallet"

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

  return children
}
