import type { PickupStore } from "../pickup-store";

export type DeliveryMethod = "home_delivery" | "pickup";

// The four existing fields remain available to older order/payment endpoints.
export type ShippingContact = {
  name: string; email: string; phone: string; address: string;
  first_name?: string; last_name?: string; country?: string;
  postal_code?: string; state?: string; city?: string;
  address_line1?: string; address_line2?: string;
  delivery_method?: DeliveryMethod; pickup_store?: PickupStore | null;
};

export type ShippingForm = {
  firstName: string; lastName: string; country: string;
  email: string; postalCode: string; state: string; city: string;
  addressLine1: string; addressLine2: string; phone: string;
  deliveryMethod: DeliveryMethod; pickupStore: PickupStore | null;
};

export function orderContactPayload(contact: ShippingContact, structured: boolean): ShippingContact {
  if (structured) return contact;
  // Older endpoints may whitelist these four keys. New address details remain
  // in the summary, without sending unannounced fields to an older endpoint.
  return { name: contact.name, email: contact.email, phone: contact.phone, address: contact.address };
}

export function shippingFormFromContact(contact: ShippingContact): ShippingForm {
  return {
    // Do not guess the family name from an existing, unsplit member name.
    firstName: contact.first_name ?? contact.name, lastName: contact.last_name ?? "",
    country: contact.country ?? "TW", email: contact.email,
    postalCode: contact.postal_code ?? "", state: contact.state ?? "", city: contact.city ?? "",
    addressLine1: contact.address_line1 ?? (contact.country ? "" : contact.address),
    addressLine2: contact.address_line2 ?? "",
    phone: contact.phone.replace(/[\s()-]/g, ""),
    deliveryMethod: contact.delivery_method ?? "home_delivery", pickupStore: contact.pickup_store ?? null,
  };
}

function recipientName(firstName: string, lastName: string) {
  if (!firstName || !lastName) throw new Error("請填寫名字與姓氏，並確認會員姓名已正確分欄。");
  const name = /[\u3400-\u9fff]/u.test(firstName + lastName) ? lastName + firstName : `${firstName} ${lastName}`;
  if (name.length > 40) throw new Error("收件人完整姓名不可超過40個字元。");
  return name;
}

function contactPhone(form: ShippingForm) {
  const phone = form.phone.replace(/[\s()-]/g, "");
  if (!phone) throw new Error("請填寫聯絡電話。");
  if (!/^[+]?[0-9]{8,15}$/.test(phone)) throw new Error("請填寫有效聯絡電話（8～15位數字，可含國碼 +）。");
  return phone;
}

function addressFields(form: ShippingForm) {
  return {
    country: form.country,
    postal_code: form.postalCode.trim(),
    state: form.state.trim(),
    city: form.city.trim(),
    address_line1: form.addressLine1.trim(),
    address_line2: form.addressLine2.trim(),
  };
}

export function memberShippingPayload(form: ShippingForm) {
  const firstName = form.firstName.trim();
  const lastName = form.lastName.trim();
  const store = form.pickupStore;
  const name = recipientName(firstName, lastName);
  if (!form.country.trim()) throw new Error("請選擇國家／地區。");
  if (!form.addressLine1.trim()) throw new Error("請填寫街道地址。");

  return {
    name,
    first_name: firstName,
    last_name: lastName,
    ...addressFields(form),
    phone: contactPhone(form),
    pickup_store: store ? {
      ship_type: store.ship_type,
      store_id: store.store_id,
      store_name: store.store_name,
    } : null,
  };
}

export function buildShippingContact(form: ShippingForm, supportedCountries: readonly string[], pickupAvailable: boolean): ShippingContact {
  const firstName = form.firstName.trim(), lastName = form.lastName.trim();
  if (!supportedCountries.includes(form.country)) throw new Error("目前尚未開放配送至所選國家／地區。");
  const name = recipientName(firstName, lastName);
  const phone = contactPhone(form);
  const email = form.email.trim();
  if (email.length > 40 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("請填寫有效電子郵件，長度不可超過40個字元。");
  if (form.deliveryMethod !== "home_delivery" && form.deliveryMethod !== "pickup") throw new Error("請選擇有效的配送方式。");
  if (form.deliveryMethod === "home_delivery" && !form.addressLine1.trim()) throw new Error("宅配請填寫街道地址。");
  const store = form.deliveryMethod === "pickup" ? form.pickupStore : null;
  if (form.deliveryMethod === "pickup") {
    if (form.country !== "TW" || !pickupAvailable) throw new Error("目前尚未開放此配送方式。");
    if (!store || !["TW_UNIMART", "TW_FAMI", "TW_HILIFE", "TW_OK"].includes(store.ship_type) || !store.store_id.trim() || !store.store_name.trim()) throw new Error("請透過選店服務選擇超商門市。");
  }
  const addressParts = [form.postalCode, form.state, form.city, form.addressLine1, form.addressLine2].map(v => v.trim()).filter(Boolean);
  // Keep new address details in the legacy summary, even if an older API ignores additional keys.
  const address = [form.country === "TW" ? "台灣" : form.country,
    ...(store ? [`${store.ship_type} ${store.store_name}（店號：${store.store_id}）`, store.store_address ?? ""] : addressParts),
  ].filter(Boolean).join(" ");
  if (address.length > 200) throw new Error("完整收件資訊不可超過200個字元，請縮短地址或樓層資訊。");
  return {
    name, email, phone, address,
    first_name: firstName, last_name: lastName, ...addressFields(form),
    delivery_method: form.deliveryMethod, pickup_store: store,
  };
}
