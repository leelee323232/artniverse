"use client";

import Link from "next/link";
import { ComingSoon } from "@/components/common/ComingSoon";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Search,
  Shield,
  ShoppingCart,
  User,
  Settings,
  Package,
  Heart,
  Gavel,
  LogOut,
  Palette,
} from "lucide-react";
import { useCart } from "@/lib/commerce/cart-context";
import { useAuth } from "@/lib/auth-context";
import { MobileMenu } from "@/components/mobile-menu";

export function Navigation() {
  const router = useRouter();
  const { items, ready } = useCart();
  const cartCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const { user, logout, isLoading } = useAuth();

  const handleLogout = async () => {
    try {
      await logout();
      router.push("/");
    } catch (error) {
      console.error("登出失敗，請稍後再試", error);
    }
  };

  const handleCreatorPortal = () => {
    if (!user) {
      router.push("/login");
      return;
    }

    if (user.is_creator) {
      router.push("/creator-portal");
    } else {
      router.push("/creator-apply");
    }
  };

  return (
    // Radix Select 鎖定捲動時會隱藏滾軸；固定導覽列需保留相同的右側空間。
    <nav
      style={{ right: "var(--removed-body-scroll-bar-size, 0px)" }}
      className="fixed top-0 left-0 right-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-lg py-2"
    >
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <MobileMenu />
          <Link href="/" className="flex items-center gap-2">
            <img
              src="/images/logos/logo_lg.png"
              alt="logo"
              height="auto"
              width={150}
            />
          </Link>
        </div>

        <div className="hidden items-center gap-6 lg:flex">
          <Link
            href="/"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            首頁
          </Link>
          <Link
            href="/explore"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            探索宇宙
          </Link>
          <Link
            href="/shop"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            商店
          </Link>
          <Link
            href="/commission"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            企業委託
          </Link>
          <Link
            href="/about"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            關於我們
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <Button
            asChild
            variant="ghost"
            size="icon"
            className="relative flex shrink-0 items-center justify-center p-0 leading-none text-muted-foreground hover:bg-transparent hover:text-white dark:hover:bg-transparent"
          >
            <Link
              href="/cart"
              aria-label={`購物車${cartCount > 0 || ready ? `，${cartCount} 件商品` : ""}`}
            >
              <ShoppingCart className="absolute left-1/2 top-[calc(50%+4px)] size-5 -translate-x-1/2 -translate-y-1/2" />
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground tabular-nums ${cartCount > 0 ? "" : "invisible"}`}
              >
                {cartCount > 99 ? "99+" : cartCount || "0"}
              </span>
            </Link>
          </Button>
          {!isLoading && user?.is_admin === true && (
            <Link href="/admin">
              <Button
                variant="outline"
                size="sm"
                className="gap-2 bg-transparent"
              >
                <Shield className="h-4 w-4" />
                管理後台
              </Button>
            </Link>
          )}

          {user ? (
            <>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="relative h-9 w-9 rounded-full"
                  >
                    {user.avatar ? (
                      <img
                        src={user.avatar}
                        alt={user.name}
                        className="h-9 w-9 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-primary to-secondary">
                        <span className="text-sm font-bold text-primary-foreground">
                          {user.name.charAt(0)}
                        </span>
                      </div>
                    )}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <div className="px-3 py-2">
                    <p className="font-medium text-foreground">{user.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {user.email}
                    </p>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link
                      href="/account/profile"
                      className="flex items-center gap-2 cursor-pointer"
                    >
                      <User className="h-4 w-4" />
                      個人資料
                    </Link>
                  </DropdownMenuItem>
                  {/* 暫時阻擋：完成後恢復連結 /account/settings。 */}
                  <ComingSoon className="block">
                    <DropdownMenuItem
                      className="flex items-center gap-2 cursor-pointer"
                      onSelect={(event) => event.preventDefault()}
                    >
                      <Settings className="h-4 w-4" />
                      設定
                    </DropdownMenuItem>
                  </ComingSoon>
                  <DropdownMenuItem asChild>
                    <Link
                      href="/account/orders"
                      className="flex items-center gap-2 cursor-pointer"
                    >
                      <Package className="h-4 w-4" />
                      我的訂單
                    </Link>
                  </DropdownMenuItem>
                  {/* 暫時阻擋：完成後恢復連結 /account/auctions。 */}
                  <ComingSoon className="block">
                    <DropdownMenuItem
                      className="flex items-center gap-2 cursor-pointer"
                      onSelect={(event) => event.preventDefault()}
                    >
                      <Gavel className="h-4 w-4" />
                      我的競標
                    </DropdownMenuItem>
                  </ComingSoon>
                  <DropdownMenuItem asChild>
                    <Link
                      href="/account/favorites"
                      className="flex items-center gap-2 cursor-pointer"
                    >
                      <Heart className="h-4 w-4" />
                      我的收藏
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={handleLogout}
                    className="flex items-center gap-2 cursor-pointer text-destructive focus:text-destructive"
                  >
                    <LogOut className="h-4 w-4" />
                    登出
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <Button
                size="sm"
                className="hidden gap-2 bg-gradient-to-r from-primary to-secondary lg:inline-flex"
                onClick={handleCreatorPortal}
              >
                <Palette className="h-4 w-4" />
                {user.is_creator ? "創作者入口" : "成為創作者"}
              </Button>
            </>
          ) : (
            <Link href="/login">
              <Button
                variant="outline"
                size="sm"
                className="gap-2 bg-transparent"
              >
                <User className="h-4 w-4" />
                會員登入
              </Button>
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}
