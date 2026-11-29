import Link from "next/link";
import { ArrowLeft, Calendar, DollarSign, TrendingUp, Wallet } from "lucide-react";
import { Navigation } from "@/components/navigation";
import { UniverseBackground } from "@/components/universe-background";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const balanceCards = [
  { label: "可提領餘額", icon: DollarSign, color: "bg-green-500/20 text-green-500" },
  { label: "待入帳金額", icon: Calendar, color: "bg-yellow-500/20 text-yellow-500" },
  { label: "本月收益", icon: TrendingUp, color: "bg-primary/20 text-primary" },
  { label: "累計收益", icon: Wallet, color: "bg-secondary/20 text-secondary" },
];

export default function WalletPage() {
  return (
    <div className="relative min-h-screen">
      <UniverseBackground />
      <Navigation />

      <div className="container mx-auto px-4 pt-24 pb-20">
        <div className="mb-8">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="mb-3 -ml-2 text-muted-foreground hover:text-foreground"
          >
            <Link href="/creator-portal/">
              <ArrowLeft className="h-4 w-4" />
              返回創作者控制台
            </Link>
          </Button>
          <h1 className="mb-2 text-3xl font-bold text-foreground">錢包</h1>
          <p className="text-muted-foreground">收益結算尚未開放。</p>
        </div>

        <div className="mb-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {balanceCards.map(({ label, icon: Icon, color }) => (
            <Card key={label} className="border-border/50 bg-card/30 p-6 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{label}</p>
                  <p className="text-2xl font-bold text-foreground" aria-label="尚無資料">—</p>
                </div>
                <div className={`rounded-full p-3 ${color}`}>
                  <Icon className="h-6 w-6" aria-hidden />
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
          <section aria-labelledby="wallet-transactions">
            <h2 id="wallet-transactions" className="mb-6 font-bold text-foreground">
              全部交易
            </h2>
            <Card className="border-border/50 bg-card/30 p-4 backdrop-blur-sm">
              <p className="text-sm text-muted-foreground">目前沒有可顯示的分潤紀錄。</p>
            </Card>
          </section>

          <Card className="border-border/50 bg-card/30 p-6 backdrop-blur-sm">
            <h2 className="mb-4 font-bold text-foreground">本月收益來源</h2>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">商品銷售</span>
              <span className="font-bold text-foreground" aria-label="尚無資料">—</span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
