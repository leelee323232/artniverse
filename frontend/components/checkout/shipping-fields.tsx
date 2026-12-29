"use client";

import type { Dispatch, SetStateAction } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PickupStoreField } from "@/components/pickup-store-field";
import { countries } from "@/lib/countries";
import type { ShippingForm } from "@/lib/commerce/shipping-contact";

type Props = {
  mode?: "checkout" | "profile" | "register";
  value: ShippingForm;
  onChange: Dispatch<SetStateAction<ShippingForm>>;
  disabled: boolean;
  pickupAvailable?: boolean;
  supportedCountries?: readonly string[];
};

export function ShippingFields({
  value,
  mode = "checkout",
  onChange,
  disabled,
  pickupAvailable = false,
  supportedCountries = [],
}: Props) {
  const checkout = mode === "checkout";
  const pickup = checkout && value.deliveryMethod === "pickup";
  const countrySupported =
    !checkout || supportedCountries.includes(value.country);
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
          {!checkout ? label.replace(/（[^）]*[A-Za-z][^）]*）/g, "") : label}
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
          disabled={mode === "profile" && key === "email"}
          maxLength={maxLength}
          placeholder={placeholder}
          value={value[key]}
          className="h-11"
          pattern={key === "phone" ? "[+]?[0-9]{8,15}" : undefined}
          inputMode={key === "phone" ? "tel" : undefined}
          onChange={(event) => {
            const next = event.target.value;
            onChange((previous) => ({ ...previous, [key]: next }));
          }}
        />
      </div>
    );
  }
  return (
    <fieldset disabled={disabled} className="space-y-4">
      <legend className="sr-only">運送資訊</legend>
      <p className="text-sm text-muted-foreground">
        * 為必填。請確認名字與姓氏已分欄填寫。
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
      {textField(
        "email",
        "電子郵件",
        "電子郵件",
        mode === "register" ? "email" : "shipping email",
        true,
        checkout ? 40 : 255,
        "email",
      )}
      <div className="space-y-2">
        <Label htmlFor="checkout-country">
          {!checkout ? "國家／地區" : "國家／地區（Country / Region）"}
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
          onChange={(event) => {
            const country = event.target.value;
            onChange((previous) => ({
              ...previous,
              country,
              ...(checkout && country !== "TW"
                ? { deliveryMethod: "home_delivery", pickupStore: null }
                : {}),
            }));
          }}
        >
          {value.country && !countries.some(({ code }) => code === value.country) && (
            <option value={value.country}>{value.country}</option>
          )}
          {countries.map((country) => (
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
      {checkout && (
        <div className="space-y-2">
          <Label htmlFor="checkout-delivery-method">配送方式</Label>
          <select
            id="checkout-delivery-method"
            name="deliveryMethod"
            value={value.deliveryMethod}
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
            onChange={(event) => {
              const deliveryMethod = event.target.value as ShippingForm["deliveryMethod"];
              onChange((previous) => ({ ...previous, deliveryMethod }));
            }}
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
      <PickupStoreField
        label={checkout ? "超商門市" : "常用超商門市"}
        required={pickup}
        value={value.pickupStore}
        disabled={disabled || (checkout && (!pickup || !pickupAvailable || value.country !== "TW"))}
        onChange={(store) => onChange((previous) => ({ ...previous, pickupStore: store }))}
      />
      {checkout && (
        <p className="text-sm text-muted-foreground">
          超商取貨須選擇門市；宅配不必填寫門市。
          {!pickupAvailable && "超商取貨目前尚未開放，請使用宅配。"}
        </p>
      )}
    </fieldset>
  );
}
