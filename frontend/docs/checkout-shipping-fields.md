# 結帳運送資訊

依提供的表單截圖，新增名字、姓氏、國家／地區、電子郵件、郵遞區號、縣市、鄉鎮市區、街道地址、公寓／樓層／房號、電話、超商門市，保留付款方式與訂單摘要。名字與姓氏在桌面並列、手機單欄。沿用網站配色。

名字、姓氏、國家、Email、電話必填；宅配須填街道地址，超商取貨須由選店元件取得門市。會員只有完整姓名時，不推測姓氏：將原姓名放入名字欄，請使用者確認拆分。舊送單紀錄保持原始請求，重試時不重組資料、不換 idempotency key。

## 訂單 API 相容性

`contact.name/email/phone/address` 保留。新增的結構化欄位為 `first_name`、`last_name`、`country`（ISO alpha-2）、`postal_code`、`state`、`city`、`address_line1`、`address_line2`、`delivery_method`（`home_delivery` / `pickup`）、`pickup_store`（`ship_type/store_id/store_name` 及選填 `store_address`）。

完整地址會組入既有 `contact.address`。後端未宣告 `shipping_contact_version: 2` 時，前端只傳四個原欄位，避免舊 API 的欄位白名單拒絕新請求；名字與姓氏組入 `name`，郵遞區號至樓層等資訊組入 `address`。結構化欄位的獨立保存、訂單回傳、物流建立及運費規則，須由後端補上驗證與處理，之後才宣告版本2。此分支沒有後端程式。姓名合計40字、Email40字、完整地址200字限制沿用現有訂單契約。

付款設定 `GET /api/v1/payments/tappay/config` 可由後端增回：

```json
{
  "shipping_contact_version": 2,
  "shipping_methods": ["home_delivery", "pickup"],
  "shipping_countries": ["TW"]
}
```

只有在後端已能驗證門市、保存配送方式及套用正確運費／物流規則後，才回傳版本2與 `pickup`。未提供能力欄位時，前端保持台灣宅配，超商取貨顯示尚未開放；不因 SDK 能選到門市就自動開放超商訂單。國家選單含249個ISO代碼，名稱取自 `Intl.DisplayNames` 的CLDR資料，不依賴外部國家API；選到非開放國家時不可建立新訂單。

## 7-ELEVEN 選店查核

- 現有 `PickupStoreField` 使用 TapPay Web SDK `cashOnDelivery.setShipType/getStoreId`，`TW_UNIMART` 是7-ELEVEN；本次將此元件接入結帳並保留店號、名稱與可用的門市地址。沿用既有測試環境設定端點 `/api/v1/pickup-stores/tappay/config`，需有效的 App ID / App Key 及開通通路。選店不代表付款或物流訂單已建立。
- 綠界也提供門市電子地圖：後端準備商家與物流參數，將使用者導向地圖，選店結果 POST 到後端 `ServerReplyURL`；不能把靜態 Next 匯出頁當成 POST 接收端。需先申請相符的B2C/C2C物流服務；測試環境回傳固定門市。此工作未額外申請綠界或更動金流供應商。

官方依據：

- [TapPay Cash On Delivery 官方範例](https://github.com/TapPay/tappay-web-example/blob/master/Cash_On_Delivery/README.md)
- [綠界門市電子地圖與串接限制](https://developers.ecpay.com.tw/8795/)
- [Unicode CLDR 國家／地區名稱](https://cldr.unicode.org/translation/displaynames/countryregion-territory-names)

驗證：`node --test tests/shipping-contact.test.cjs tests/cart.test.cjs`。未執行實際金流、物流建單或真實個資送單。
