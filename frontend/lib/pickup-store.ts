import { api } from "@/lib/api";

export const pickupShipTypeLabels = {
  TW_UNIMART: "7-ELEVEN",
  TW_FAMI: "全家",
  TW_HILIFE: "萊爾富",
  TW_OK: "OK 超商",
};

export type PickupShipType = keyof typeof pickupShipTypeLabels;

export type PickupStore = {
  ship_type: PickupShipType;
  store_id: string;
  store_name: string;
  store_address?: string;
};

export type PickupStoreConfig = {
  enabled: boolean;
  environment: "sandbox";
  app_id: number | null;
  app_key: string | null;
  ship_types: PickupShipType[];
};

export async function getPickupStoreConfig(
  signal: AbortSignal,
): Promise<PickupStoreConfig> {
  const response = await api.get<{ data: PickupStoreConfig }>(
    "/api/v1/pickup-stores/tappay/config",
    {
      signal,
      timeout: 15000,
    },
  );
  return response.data.data;
}
