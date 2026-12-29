"use client";

import { useState } from "react";
import { Check, Crown, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { SuperSubscriptionPlan } from "@/lib/creator/super-subscription";

type Props = {
  creatorName: string;
  plan: SuperSubscriptionPlan;
};

export function CreatorSuperSubscriptionDialog({ creatorName, plan }: Props) {
  const [previewSubscribed, setPreviewSubscribed] = useState(false);

  return (
    <Dialog onOpenChange={() => setPreviewSubscribed(false)}>
      <DialogTrigger asChild>
        <Button
          size="lg"
          className="bg-gradient-to-r from-yellow-500 to-orange-500 text-white hover:from-yellow-600 hover:to-orange-600"
        >
          <Crown className="mr-2 h-4 w-4" aria-hidden />
          超級訂閱
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto border-yellow-500/30 bg-background/95 backdrop-blur-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Crown className="h-6 w-6 shrink-0 text-yellow-500" aria-hidden />
            超級訂閱 - {creatorName}
          </DialogTitle>
          <DialogDescription>
            方案預覽：目前使用示範資料，不會實際扣款或開通訂閱。
          </DialogDescription>
        </DialogHeader>

        {previewSubscribed ? (
          <div className="space-y-6 py-4 motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95" role="status">
            <div className="text-center">
              <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-green-500/20">
                <Check className="h-10 w-10 text-green-500" aria-hidden />
              </div>
              <h3 className="mb-2 text-xl font-bold">訂閱成功！（模擬）</h3>
              <p className="text-sm text-muted-foreground">
                感謝你支持 {creatorName}！以下為訂閱後可享有的福利預覽。
              </p>
            </div>
            <div className="rounded-xl bg-muted/30 p-5">
              <p className="mb-3 text-sm text-muted-foreground">訂閱福利</p>
              <ul className="space-y-3">
                {plan.benefits.map((benefit, index) => (
                  <li key={`${index}-${benefit}`} className="flex items-start gap-2 text-sm">
                    <Check className="h-5 w-5 shrink-0 text-green-500" aria-hidden />
                    {benefit}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : plan.enabled ? (
          <div className="space-y-6 py-4">
            <div className="rounded-xl bg-gradient-to-r from-yellow-500/20 to-orange-500/20 p-6 text-center">
              <p className="mb-2 text-sm text-muted-foreground">每月訂閱價格</p>
              <p className="text-4xl font-bold text-yellow-500">
                NT$ {plan.price.toLocaleString("zh-TW")}
                <span className="ml-1 text-base font-normal text-muted-foreground">/月</span>
              </p>
            </div>
            <div>
              <h3 className="mb-4 font-semibold">訂閱福利</h3>
              <ul className="space-y-3">
                {plan.benefits.map((benefit, index) => (
                  <li key={`${index}-${benefit}`} className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-yellow-500/20">
                      <Sparkles className="h-4 w-4 text-yellow-500" aria-hidden />
                    </span>
                    {benefit}
                  </li>
                ))}
              </ul>
            </div>
            <Button
              size="lg"
              className="w-full bg-gradient-to-r from-yellow-500 to-orange-500 text-white hover:from-yellow-600 hover:to-orange-600"
              onClick={() => setPreviewSubscribed(true)}
            >
              <Crown className="mr-2 h-4 w-4" aria-hidden />
              立即訂閱（模擬）
            </Button>
          </div>
        ) : (
          <p className="py-6 text-center text-muted-foreground">此創作者尚未開啟超級訂閱。</p>
        )}
      </DialogContent>
    </Dialog>
  );
}
