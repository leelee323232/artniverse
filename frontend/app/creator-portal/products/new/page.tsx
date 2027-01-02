"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Navigation } from "@/components/navigation";
import { UniverseBackground } from "@/components/universe-background";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { ArrowLeft, Check } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useNewProductForm } from "./_components/useNewProductForm";
import { Step1SelectProduct } from "./_components/Step1SelectProduct";
import { Step2Editor } from "./_components/Step2Editor";
import { Step3Pricing } from "./_components/Step3Pricing";

export default function NewProductPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    if (!user) router.replace("/login/");
    else if (!user.is_creator) router.replace("/creator-apply/");
  }, [isLoading, user, router]);

  if (isLoading || !user?.is_creator) return null;

  return <ProductApplicationForm key={user.id} />;
}

function ProductApplicationForm() {
  const form = useNewProductForm();
  const { currentStep, submission, router, setCurrentStep, canProceedToStep2, canProceedToStep3 } = form;
  const returnToPortal = () => router.push("/creator-portal/");

  return (
    <div className="relative min-h-screen">
      <UniverseBackground />
      <Navigation />

      <div className="container mx-auto px-4 pt-24 pb-40">
        {/* Header */}
        <div className="mb-8">
          <Link
            href="/creator-portal/"
            className="mb-4 inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            返回創作者控制台
          </Link>
          <h1 className="mb-2 text-3xl font-bold text-foreground">新增商品</h1>
          <p className="text-muted-foreground">
            選擇產品、上傳刀模檔案、設定價格，申請產品開發
          </p>
        </div>

        {/* Progress Steps */}
        <div className="mb-8">
          <div className="flex items-center justify-center gap-4">
            {[
              { step: 1, label: "選擇產品" },
              { step: 2, label: "上傳刀模" },
              { step: 3, label: "設定價格" },
            ].map(({ step, label }) => (
              <div key={step} className="flex items-center">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors ${
                    currentStep >= step
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-transparent text-muted-foreground"
                  }`}
                >
                  {currentStep > step ? <Check className="h-5 w-5" /> : step}
                </div>
                <span
                  className={`ml-2 text-sm ${currentStep >= step ? "text-foreground" : "text-muted-foreground"}`}
                >
                  {label}
                </span>
                {step < 3 && (
                  <div
                    className={`mx-4 h-0.5 w-16 ${currentStep > step ? "bg-primary" : "bg-border"}`}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Step 1: Product Selection */}
        {currentStep === 1 && <Step1SelectProduct form={form} />}

        {/* Step 2: Upload Design - Canva-like Editor */}
        {currentStep === 2 && <Step2Editor form={form} />}

        {/* Step 3: Pricing */}
        {currentStep === 3 && <Step3Pricing form={form} />}
      </div>

      {currentStep < 3 && (
        <nav aria-label="商品開發步驟操作" className="fixed inset-x-0 bottom-0 z-40 border-t border-border/50 bg-background/95 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-lg backdrop-blur-sm">
          <div className="container mx-auto flex items-center justify-between gap-3">
            {currentStep === 2 ? <Button variant="outline" onClick={() => setCurrentStep(1)}><ArrowLeft className="mr-2 h-4 w-4" />上一步</Button> : <p className="text-sm text-muted-foreground">步驟 1／3：選擇產品</p>}
            <Button onClick={() => setCurrentStep(currentStep + 1)} disabled={currentStep === 1 ? !canProceedToStep2 : !canProceedToStep3} className="bg-gradient-to-r from-primary to-secondary">
              {currentStep === 1 ? "下一步：上傳設計" : "下一步：設定價格"}
            </Button>
          </div>
        </nav>
      )}

      {/* Success Dialog */}
      <Dialog open={submission !== null} onOpenChange={open => { if (!open) returnToPortal(); }}>
        <DialogContent className="max-w-md border-green-500/30 bg-background/95 backdrop-blur-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-green-500">
              <Check className="h-6 w-6" />
              申請已提交
            </DialogTitle>
            <DialogDescription>
              申請編號 #{submission?.id}
              {submission?.status === "pending" && "，目前等待審核。"}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              onClick={returnToPortal}
              className="w-full bg-gradient-to-r from-primary to-secondary"
            >
              返回創作者控制台
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
