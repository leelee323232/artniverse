"use client";

import Script from "next/script";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getPickupStoreConfig,
  pickupShipTypeLabels,
  type PickupShipType,
  type PickupStore,
  type PickupStoreConfig,
} from "@/lib/pickup-store";

type StoreResult = {
  store_id?: string;
  store_name?: string;
  store_address?: string;
  shipType?: string;
};

type TapPayStoreSDK = {
  setupSDK(appId: number, appKey: string, environment: "sandbox"): void;
  cashOnDelivery: {
    setShipType(
      shipType: PickupShipType,
      callback: (status: number) => void,
    ): void;
    getStoreId(
      callback: (status: number, message: string, result?: StoreResult) => void,
    ): void;
  };
};

type PickupStoreFieldProps = {
  value: PickupStore | null;
  onChange?: (store: PickupStore | null) => void;
  disabled?: boolean;
  label?: string;
  required?: boolean;
};

export function PickupStoreField({
  value,
  onChange,
  disabled,
  label = "超商門市",
  required = false,
}: PickupStoreFieldProps) {
  const labelId = useId();

  return (
    <div role="group" aria-labelledby={labelId} className="space-y-2">
      <p id={labelId} className="text-sm font-medium">
        {label}
        {required ? (
          <span className="ml-1 text-destructive">*</span>
        ) : (
          "（選填）"
        )}
      </p>
      <p
        role="status"
        className={
          value ? "text-sm text-foreground" : "text-sm text-muted-foreground"
        }
      >
        {value
          ? `${pickupShipTypeLabels[value.ship_type]}・${value.store_name}（${value.store_id}）${value.store_address ? `・${value.store_address}` : ""}`
          : "尚未選擇門市"}
      </p>
      {onChange && !disabled && (
        <PickupStoreEditor value={value} onChange={onChange} />
      )}
    </div>
  );
}

function PickupStoreEditor({
  value,
  onChange,
  disabled,
}: PickupStoreFieldProps & {
  onChange: (store: PickupStore | null) => void;
}) {
  const [config, setConfig] = useState<PickupStoreConfig | null>(null);
  const [selectedShipType, setSelectedShipType] = useState<string>(
    value?.ship_type ?? "",
  );
  const [sdkReady, setSdkReady] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [error, setError] = useState("");
  const selectionTimer = useRef<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getPickupStoreConfig(controller.signal)
      .then((settings) => {
        if (controller.signal.aborted) return;
        if (
          settings?.enabled &&
          settings.environment === "sandbox" &&
          settings.app_id &&
          settings.app_key &&
          settings.ship_types.length
        ) {
          setConfig(settings);
        } else {
          setError("超商選店目前未開放。");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("目前無法載入超商選店服務。");
      });
    return () => controller.abort();
  }, []);

  useEffect(
    () => () => {
      if (selectionTimer.current !== null)
        window.clearTimeout(selectionTimer.current);
      selectionTimer.current = null;
    },
    [],
  );

  useEffect(() => {
    if (!disabled || selectionTimer.current === null) return;
    window.clearTimeout(selectionTimer.current);
    selectionTimer.current = null;
    setSelecting(false);
  }, [disabled]);

  const shipType =
    config?.ship_types.find((type) => type === selectedShipType) ??
    config?.ship_types[0];

  function initializeSdk() {
    if (!config?.app_id || !config.app_key) return;

    const tp = (window as Window & { TPDirect?: TapPayStoreSDK }).TPDirect;
    try {
      if (!tp?.cashOnDelivery) throw new Error();
      tp.setupSDK(config.app_id, config.app_key, "sandbox");
      setSdkReady(true);
      setError("");
    } catch {
      setError("無法初始化 TapPay 選店元件，請重新整理頁面。");
    }
  }

  function openStoreMap() {
    if (disabled || !sdkReady || !shipType || selectionTimer.current !== null)
      return;

    const tp = (window as Window & { TPDirect?: TapPayStoreSDK }).TPDirect;
    if (!tp?.cashOnDelivery) return;

    setError("");
    setSelecting(true);
    const timer = window.setTimeout(() => {
      finish("選店逾時，請確認瀏覽器允許開啟選店視窗後再試。");
    }, 180000);
    selectionTimer.current = timer;

    function finish(message = "", store?: PickupStore) {
      if (selectionTimer.current !== timer) return;
      window.clearTimeout(timer);
      selectionTimer.current = null;
      setSelecting(false);
      setError(message);
      if (store) onChange(store);
    }

    try {
      tp.cashOnDelivery.setShipType(shipType, (status) => {
        if (status !== 0) finish("無法設定超商通路，請重新選擇。");
      });
      if (selectionTimer.current !== timer) return;

      // Open the provider popup within the click so browsers allow it.
      tp.cashOnDelivery.getStoreId((status, _message, result) => {
        if (status === 427) {
          finish();
          return;
        }
        const storeId =
          typeof result?.store_id === "string" ? result.store_id.trim() : "";
        const storeName =
          typeof result?.store_name === "string"
            ? result.store_name.trim()
            : "";
        if (
          status !== 0 ||
          !storeId ||
          !storeName ||
          (result?.shipType && result.shipType !== shipType)
        ) {
          finish("無法取得超商門市資料，請重新選擇。");
          return;
        }
        finish("", {
          ship_type: shipType,
          store_id: storeId,
          store_name: storeName,
          ...(typeof result?.store_address === "string" &&
          result.store_address.trim()
            ? { store_address: result.store_address.trim() }
            : {}),
        });
      });
    } catch {
      finish("無法開啟 TapPay 選店視窗，請稍後再試。");
    }
  }

  return (
    <>
      {config && (
        <Script
          id="tappay-sdk"
          src="https://js.tappaysdk.com/sdk/tpdirect/v5.19.2"
          strategy="afterInteractive"
          onReady={initializeSdk}
          onError={() => setError("無法載入 TapPay 選店元件，請重新整理頁面。")}
        />
      )}
      <div className="flex flex-wrap items-center gap-2">
        {config && (
          <>
            <Select
              value={shipType}
              onValueChange={setSelectedShipType}
              disabled={disabled || selecting}
            >
              <SelectTrigger
                aria-label="超商通路"
                className="w-auto min-w-28 bg-white/5"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {config.ship_types.map((type) => (
                  <SelectItem key={type} value={type}>
                    {pickupShipTypeLabels[type]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              onClick={openStoreMap}
              disabled={disabled || selecting || !sdkReady}
            >
              {selecting ? "選店中…" : value ? "更換門市" : "選擇門市"}
            </Button>
          </>
        )}
        {value && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => onChange(null)}
            disabled={disabled || selecting}
          >
            清除門市
          </Button>
        )}
      </div>
      {!sdkReady && !error && (
        <p role="status" className="text-sm text-muted-foreground">
          載入選店服務中…
        </p>
      )}
      {error && (
        <p role="status" className="text-sm text-muted-foreground">
          {error}
        </p>
      )}
    </>
  );
}
