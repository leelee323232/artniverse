"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PickupStoreField } from "@/components/pickup-store-field";
import { countryOption, fetchCountries, type Country } from "@/lib/countries";
import type { ShippingForm } from "@/lib/commerce/shipping-contact";

type Props = {
  profileMode?: boolean;
  value: ShippingForm;
  onChange: Dispatch<SetStateAction<ShippingForm>>;
  disabled: boolean;
  pickupAvailable: boolean;
  supportedCountries: readonly string[];
};

export function ShippingFields({
  value,
  profileMode = false,
  onChange,
  disabled,
  pickupAvailable,
  supportedCountries,
}: Props) {
  const [countries, setCountries] = useState<Country[]>([]);
  const [countryError, setCountryError] = useState(false);
  const [countryReload, setCountryReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    let active = true;
    setCountryError(false);
    void fetchCountries(controller.signal)
      .then((result) => {
        if (active) setCountries(result);
      })
      .catch(() => {
        if (active) setCountryError(true);
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [countryReload]);
  // Preserve the selected value and backend-supported destinations if the public service is unavailable.
  const options = countries.length
    ? countries
    : Array.from(
        new Set([value.country, ...supportedCountries]),
        countryOption,
      );
  const pickup = value.deliveryMethod === "pickup";
  const countrySupported =
    profileMode || supportedCountries.includes(value.country);
  function textField(
    key: keyof Pick<
      ShippingForm,
      | "firstName"
      | "lastName"
      | "email"
      | "postalCode"
      | "state"
      | "city"
      | "addressLine1"
      | "addressLine2"
      | "phone"
    >,
    label: string,
    placeholder: string,
    autoComplete: string,
    required = false,
    maxLength = 100,
    type = "text",
  ) {
    return (
      <div className="space-y-2">
        <Label htmlFor={`checkout-${key}`}>
          {profileMode ? label.replace(/（[^）]*[A-Za-z][^）]*）/g, "") : label}
          {required && (
            <span className="text-destructive" aria-hidden="true">
              {" "}
              *
            </span>
          )}
        </Label>
        <Input
          id={`checkout-${key}`}
          name={key}
          autoComplete={autoComplete}
          type={type}
          required={required}
          disabled={profileMode && key === "email"}
          maxLength={maxLength}
          placeholder={placeholder}
          value={value[key]}
          className="h-11"
          pattern={key === "phone" ? "[+]?[0-9]{8,15}" : undefined}
          inputMode={key === "phone" ? "tel" : undefined}
          onChange={(event) =>
            onChange((previous) => ({ ...previous, [key]: event.target.value }))
          }
        />
      </div>
    );
  }
  return (
    <fieldset disabled={disabled} className="space-y-4">
      <legend className="sr-only">運送資訊</legend>
      {countryError && (
        <p role="status" className="text-sm text-amber-500">
          國家清單暫時無法載入，已保留可配送地區。
          <button
            type="button"
            className="ml-2 underline"
            onClick={() => setCountryReload((n) => n + 1)}
          >
            重新載入國家
          </button>
        </p>
      )}
      {!countries.length && !countryError && (
        <p role="status" className="text-sm text-muted-foreground">
          載入國家清單中…
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        * 為必填。會員姓名若尚未拆分，請確認名字與姓氏。
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {textField(
          "firstName",
          "名字",
          "名字",
          "shipping given-name",
          true,
          40,
        )}
        {textField(
          "lastName",
          "姓氏",
          "姓氏",
          "shipping family-name",
          true,
          40,
        )}
      </div>
      <div className="space-y-2">
        <Label htmlFor="checkout-country">
          {profileMode ? "國家／地區" : "國家／地區（Country / Region）"}
          <span className="text-destructive" aria-hidden="true">
            {" "}
            *
          </span>
        </Label>
        <select
          id="checkout-country"
          name="country"
          autoComplete="shipping country"
          required
          value={value.country}
          className="h-11 w-full rounded-md border border-input bg-background px-3 text-base shadow-xs focus-visible:outline-2 focus-visible:outline-ring md:text-sm"
          aria-describedby={
            !countrySupported ? "checkout-country-notice" : undefined
          }
          onChange={(event) =>
            onChange((previous) => ({
              ...previous,
              country: event.target.value,
              ...(event.target.value !== "TW"
                ? { deliveryMethod: "home_delivery", pickupStore: null }
                : {}),
            }))
          }
        >
          {options.map((country) => (
            <option key={country.code} value={country.code}>
              {country.name}（{country.code}）
            </option>
          ))}
        </select>
        {!countrySupported && (
          <p
            id="checkout-country-notice"
            role="status"
            className="text-sm text-amber-500"
          >
            目前尚未開放配送至此國家／地區，請選擇可配送地區。
          </p>
        )}
      </div>
      {textField(
        "email",
        "電子郵件",
        "電子郵件",
        "shipping email",
        true,
        40,
        "email",
      )}
      {textField(
        "postalCode",
        "郵遞區號（Postcode / ZIP）",
        "郵遞區號",
        "shipping postal-code",
        false,
        20,
      )}
      {textField(
        "state",
        "縣／市（State / County）",
        "縣／市",
        "shipping address-level1",
        false,
        60,
      )}
      {textField(
        "city",
        "鄉鎮市區（Town / City）",
        "鄉鎮市區",
        "shipping address-level2",
        false,
        60,
      )}
      {textField(
        "addressLine1",
        "街道地址（Street address）",
        "路名、巷弄及門牌號碼",
        "shipping address-line1",
        !pickup,
        200,
      )}
      {textField(
        "addressLine2",
        "公寓、樓層、房號等",
        "公寓、樓層、房號等",
        "shipping address-line2",
        false,
        100,
      )}
      {textField(
        "phone",
        "聯絡電話",
        "手機號碼，可含國碼 +",
        "shipping tel",
        true,
        16,
        "tel",
      )}
      {!profileMode && (
        <div className="space-y-2">
          <Label htmlFor="checkout-delivery-method">配送方式</Label>
          <select
            id="checkout-delivery-method"
            name="deliveryMethod"
            value={value.deliveryMethod}
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
            onChange={(event) =>
              onChange((previous) => ({
                ...previous,
                deliveryMethod: event.target
                  .value as ShippingForm["deliveryMethod"],
              }))
            }
          >
            <option value="home_delivery">宅配</option>
            <option
              value="pickup"
              disabled={!pickupAvailable || value.country !== "TW"}
            >
              超商取貨{!pickupAvailable ? "（尚未開放）" : ""}
            </option>
          </select>
        </div>
      )}
      {!profileMode && (
        <PickupStoreField
          label="超商門市"
          required={!profileMode && pickup}
          value={value.pickupStore}
          disabled={
            disabled || !pickup || !pickupAvailable || value.country !== "TW"
          }
          onChange={(store) =>
            onChange((previous) => ({ ...previous, pickupStore: store }))
          }
        />
      )}
      {!profileMode && (
        <p className="text-sm text-muted-foreground">
          超商取貨須選擇門市；宅配不必填寫門市。
          {!pickupAvailable && "超商取貨目前尚未開放，請使用宅配。"}
        </p>
      )}
    </fieldset>
  );
}
