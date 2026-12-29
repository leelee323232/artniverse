"use client";

import { useEffect, useRef, useState } from "react";
import { Coins, Crown, Loader2, Plus, Save, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  fetchSuperSubscription,
  saveSuperSubscription,
  superSubscriptionError,
  type SuperSubscription,
} from "@/lib/creator/super-subscription-api";

const PRICE_OPTIONS = [49, 99, 199, 299];
const MAX_BENEFITS = 20;
const MAX_BENEFIT_LENGTH = 100;

export function SuperSubscriptionCard() {
  const [saved, setSaved] = useState<SuperSubscription | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [priceInput, setPriceInput] = useState("");
  const [benefits, setBenefits] = useState<string[]>([]);
  const [newBenefit, setNewBenefit] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState("");
  const [attempt, setAttempt] = useState(0);
  const pendingSave = useRef<AbortController | null>(null);

  function applySettings(settings: SuperSubscription) {
    setSaved(settings);
    setEnabled(settings.enabled);
    setPriceInput(String(settings.price));
    setBenefits(settings.benefits);
    setNewBenefit("");
  }

  useEffect(() => {
    const controller = new AbortController();
    void fetchSuperSubscription(controller.signal)
      .then((settings) => {
        if (!controller.signal.aborted) applySettings(settings);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(superSubscriptionError(reason, false));
      });
    return () => {
      controller.abort();
      pendingSave.current?.abort();
    };
  }, [attempt]);

  const price = Number(priceInput);
  const priceValid = Number.isInteger(price) && price >= 30 && price <= 9999;
  const fee = Math.round(price / 10);
  const pending = newBenefit.trim();
  const changed = saved && (enabled !== saved.enabled || (enabled && (
    price !== saved.price || pending.length > 0 || benefits.length !== saved.benefits.length ||
    benefits.some((item, index) => item !== saved.benefits[index])
  )));

  function clearFeedback() {
    setError("");
    setSuccess("");
  }

  function benefitError() {
    if (!pending) return "請填寫福利內容。";
    if (benefits.length >= MAX_BENEFITS) return "訂閱福利最多 20 項。";
    if (pending.length > MAX_BENEFIT_LENGTH) return "每項福利最多 100 個字元。";
    if (benefits.includes(pending)) return "這項福利已在清單中。";
    return "";
  }

  function addBenefit() {
    const message = benefitError();
    if (message) {
      setError(message);
      return;
    }
    clearFeedback();
    setBenefits([...benefits, pending]);
    setNewBenefit("");
  }

  async function save() {
    if (!saved || !changed || pendingSave.current) return;
    clearFeedback();
    if (enabled && !priceValid) {
      setError("月費請填寫 30 至 9,999 元的整數。");
      return;
    }
    if (enabled && pending) {
      const message = benefitError();
      if (message) {
        setError(message);
        return;
      }
    }

    const controller = new AbortController();
    pendingSave.current = controller;
    setSaving(true);
    try {
      const result = await saveSuperSubscription({
        enabled,
        price,
        benefits: pending ? [...benefits, pending] : benefits,
      }, controller.signal);
      if (controller.signal.aborted) return;
      applySettings(result);
      setSuccess(result.enabled ? "超級訂閱設定已儲存。" : "已停用超級訂閱，原月費與福利已保留。");
    } catch (reason) {
      if (!controller.signal.aborted) setError(superSubscriptionError(reason, true));
    } finally {
      pendingSave.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  return (
    <Card className="border-border/50 bg-card/30 p-6 backdrop-blur-sm" aria-busy={saving || (!saved && !error)}>
      <div className="flex items-center gap-3">
        <div className="rounded-full bg-gradient-to-r from-yellow-500 to-orange-500 p-3">
          <Crown className="h-6 w-6 text-white" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">超級訂閱</h2>
          <p className="text-sm text-muted-foreground">設定每月訂閱金額和粉絲專屬福利</p>
        </div>
      </div>

      {!saved ? (
        error ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="alert" className="text-sm text-destructive">{error}</p>
            <Button type="button" variant="outline" onClick={() => { setError(""); setAttempt((n) => n + 1); }}>
              重試
            </Button>
          </div>
        ) : (
          <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> 載入訂閱設定中…
          </p>
        )
      ) : (
        <fieldset disabled={saving} className="min-w-0 space-y-6">
          <div className="flex items-center justify-between gap-4 rounded-lg bg-white/5 p-4">
            <Label htmlFor="super-subscription-enabled" className="text-base">啟用超級訂閱</Label>
            <Switch
              id="super-subscription-enabled"
              checked={enabled}
              disabled={saving}
              onCheckedChange={(checked) => { clearFeedback(); setEnabled(checked); }}
            />
          </div>

          {enabled ? (
            <>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Label htmlFor="super-subscription-price">訂閱金額（NT$/月）</Label>
                  <span id="subscription-price-hint" className="text-xs text-muted-foreground">每月 30 至 9,999 元，限整數</span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Input
                    id="super-subscription-price"
                    type="number"
                    inputMode="numeric"
                    min={30}
                    max={9999}
                    step={1}
                    aria-describedby="subscription-price-hint"
                    aria-invalid={!priceValid}
                    value={priceInput}
                    onChange={(event) => { clearFeedback(); setPriceInput(event.target.value); }}
                    className="w-32 bg-white/5"
                  />
                  <div className="flex flex-wrap gap-2">
                    {PRICE_OPTIONS.map((option) => (
                      <Button
                        key={option}
                        type="button"
                        variant={price === option ? "default" : "outline"}
                        size="sm"
                        aria-pressed={price === option}
                        onClick={() => { clearFeedback(); setPriceInput(String(option)); }}
                        className={price === option ? "bg-primary" : "bg-transparent"}
                      >
                        ${option}
                      </Button>
                    ))}
                  </div>
                </div>
                {priceValid && (
                  <div className="rounded-lg bg-green-500/10 p-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">設定金額</span>
                      <span>NT$ {price}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">平台服務費（10%）</span>
                      <span className="text-red-400">− NT$ {fee}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between border-t border-border/30 pt-2">
                      <span className="font-medium">預估每筆收入</span>
                      <span className="text-lg font-bold text-green-500">NT$ {price - fee}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <Label htmlFor="super-subscription-benefit">訂閱福利（{benefits.length}/{MAX_BENEFITS}）</Label>
                <ul className="space-y-2">
                  {benefits.map((benefit, index) => (
                    <li key={index} className="flex items-center gap-2 rounded-lg bg-white/5 p-3">
                      <Sparkles className="h-4 w-4 shrink-0 text-yellow-500" />
                      <span className="min-w-0 flex-1 break-words">{benefit}</span>
                      <Button
                        type="button"
                        aria-label={`移除福利：${benefit}`}
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => {
                          clearFeedback();
                          setBenefits(benefits.filter((_, i) => i !== index));
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
                <div className="flex gap-2">
                  <Input
                    id="super-subscription-benefit"
                    value={newBenefit}
                    onChange={(event) => { clearFeedback(); setNewBenefit(event.target.value); }}
                    maxLength={MAX_BENEFIT_LENGTH}
                    disabled={benefits.length >= MAX_BENEFITS}
                    placeholder={benefits.length >= MAX_BENEFITS ? "已達 20 項上限" : "新增福利項目（最多 100 字）"}
                    className="bg-white/5"
                    onKeyDown={(event) => {
                      if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                      event.preventDefault();
                      addBenefit();
                    }}
                  />
                  <Button
                    type="button"
                    aria-label="新增福利"
                    onClick={addBenefit}
                    disabled={!pending || benefits.length >= MAX_BENEFITS}
                    variant="outline"
                    className="bg-transparent"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-lg border border-dashed border-border/50 p-6 text-center">
              <Coins className="mx-auto mb-3 h-12 w-12 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {saved.enabled ? "儲存後會停用超級訂閱，並保留上次儲存的月費與福利。" : "開啟上方開關，即可設定月費與訂閱福利。"}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3">
            {error && <p role="alert" className="mr-auto text-sm text-destructive">{error}</p>}
            {success && <p role="status" className="mr-auto text-sm text-primary">{success}</p>}
            <Button
              type="button"
              className="bg-gradient-to-r from-primary to-secondary"
              disabled={saving || !changed}
              onClick={save}
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving ? "儲存中…" : "儲存設定"}
            </Button>
          </div>
        </fieldset>
      )}
    </Card>
  );
}
