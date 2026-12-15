# API Sözleşmesi

Üç ekibin ortak kaynağı budur. Aynı alan adları şu dosyalarda tekrarlanır:

- `backend/schemas.py`
- `ai-service/schemas.py`
- `mobile/lib/types.ts`

Tarihler ISO-8601. Sayılar JSON number. Kimlik `integer`.

## Kimlik

`Authorization: Bearer <token>` gönderilirse oturum doğrulanır. Token, `User.remember_token_hash` içinde SHA-256 olarak durur; süresi `remember_token_expires_at` alanındadır. `remember_me = true` ise süre 30 gündür, değilse 12 saattir. Kullanıcı başına tek aktif token vardır.

Token yoksa iskelet, demo kullanıcıya (`id = 1`) düşer. Böylece uçlar Expo girişi olmadan da denenebilir. Süresi dolmuş veya tanınmayan token `401` döner.

## Enumlar

| Alan | Değerler |
| --- | --- |
| `storage_type` | `fridge`, `freezer`, `pantry` |
| `freshness_status` | `fresh`, `expiring_soon`, `urgent` |
| `diet` | `high_protein`, `low_fat`, `low_carb`, `vegan`, `none` |
| `unit` | `adet`, `g`, `kg`, `ml`, `L`, `yemek_kasigi`, `cay_kasigi` |
| `form` | `fresh`, `uht`, `frozen`, `shelf_stable` |
| `source` | `voice`, `receipt`, `text` |

Tazelik, `estimated_fresh_until` tarihinden her okumada yeniden hesaplanır:

- `urgent`: bugün veya geçmiş
- `expiring_soon`: 1 veya 2 gün kalmış
- `fresh`: 2 günden fazla

## Auth

### `POST /auth/login`

```json
{ "email": "demo@akilli.mutfak", "password": "demo123", "remember_me": true }
```

Yanıt `200`:

```json
{
  "token": "urlsafe",
  "expires_at": "2026-12-31T12:00:00",
  "remember_me": true,
  "user": { "id": 1, "name": "Demo Kullanıcı", "email": "demo@akilli.mutfak", "default_diet": "none", "remember_me": true }
}
```

### `POST /auth/remember`

Giriş yapmış kullanıcının tokenını yeniler. Gövde: `{ "remember_me": true }`. Yanıt login ile aynıdır.

### `POST /auth/logout`

Tokenı siler. Yanıt: `{ "ok": true }`.

### `GET /auth/me`

`User` nesnesi.

### `PATCH /auth/me`

```json
{ "name": "Ayşe", "default_diet": "high_protein" }
```

## Dolap

### `GET /pantry`

`urgent`, sonra `expiring_soon`, sonra `fresh`. Yanıt: `{ "items": [PantryItem] }`.

`PantryItem`:

```json
{
  "id": 1,
  "user_id": 1,
  "name": "Tavuk göğsü",
  "quantity": 400,
  "unit": "g",
  "storage_type": "fridge",
  "is_frozen": false,
  "added_at": "2026-11-28T10:00:00",
  "estimated_fresh_until": "2026-12-01",
  "freshness_status": "urgent"
}
```

### `POST /pantry/onboarding-basket`

Gövde yok. Tuz, yağ, salça, yumurta ve diğer temel ürünleri ekler. Aynı normalize ad zaten duruyorsa atlanır.

```json
{ "created": [PantryItem], "skipped": ["Tuz"] }
```

### `POST /pantry/parse`

Henüz kaydetmez. Onay listesi döner.

```json
{ "text": "2 kilo domates ve deterjan", "source": "text" }
```

### `POST /pantry/voice`

`multipart/form-data`, alan adı `file`. Ses, AI servisinde metne çevrilir, sonra aynı ayrıştırma hattına girer.

### `POST /pantry/receipt`

`multipart/form-data`, alan adı `file`. Fotoğraf OCR metnine, metin ayrıştırma hattına girer.

Üç ayrıştırma ucu da aynı gövdeyi döner:

```json
{
  "source": "receipt",
  "transcript": "DOMATES 1 KG",
  "items": [
    {
      "name": "Domates",
      "quantity": 1,
      "unit": "kg",
      "storage_type": "fridge",
      "form": "fresh",
      "estimated_shelf_life_days": 7,
      "is_food": true
    }
  ],
  "rejected_items": [{ "raw_name": "Bulaşık deterjanı", "reason": "Gıda dışı ürün" }]
}
```

Raf ömrü: donuk formda AI tahmini (yoksa sözlük + 60 gün); diğer formlarda sözlük, yoksa AI tahmini, o da yoksa 7 gün.

### `POST /pantry/bulk-confirm`

```json
{ "items": [ParsedFoodItem] }
```

Yanıt: `{ "created": [PantryItem] }`.

### `PATCH /pantry/{item_id}/freeze`

`storage_type = freezer`, `is_frozen = true`, `estimated_fresh_until` üzerine 60 gün. Ürün zaten donuksa tarih ikinci kez uzamaz.

```json
{ "item": PantryItem, "already_frozen": false }
```

## Tarifler

### `GET /recipes/suggestions?diet=high_protein&generate=false`

`diet=none` filtre uygulamaz. Sıra: acil malzeme içerenler, sonra yaklaşanlar, sonra skor. Skor = acil örtüşme × 100 + yaklaşan örtüşme × 40 + dolapta bulunan malzeme × 5.

`generate=true` ise AI servisinden en fazla iki yeni tarif istenir ve katalogda yoksa kaydedilir. AI kapalıysa yerel liste yine döner.

```json
{
  "diet": "high_protein",
  "urgent_items": ["Tavuk göğsü"],
  "expiring_soon_items": ["Süt"],
  "recipes": [
    {
      "id": 2,
      "title": "Tavuk sote",
      "description": "Kısa açıklama",
      "instructions": "Adımlar",
      "diet_tags": ["high_protein", "low_carb"],
      "ingredients": [{ "name": "Tavuk göğsü", "quantity": 500, "unit": "g" }],
      "score": 105,
      "uses_urgent": true,
      "matched_urgent_ingredients": ["Tavuk göğsü"],
      "matched_expiring_ingredients": [],
      "source": "catalog"
    }
  ]
}
```

`source`: `catalog` veya `generated`.

### `POST /recipes/{recipe_id}/revise`

```json
{ "diet": "vegan" }
```

`diet=none` ise `400`. Orijinal tarifin üzerine yazılmaz.

```json
{
  "recipe_id": 2,
  "diet": "vegan",
  "title": "Tavuk sote",
  "description": "...",
  "instructions": "...",
  "ingredients": [{ "name": "Tavuk göğsü", "quantity": 500, "unit": "g" }],
  "notes": "Uyarlama notu",
  "source": "llm"
}
```

`source`: `llm` veya `fallback`.

## Alışveriş

### `GET /shopping-list`

`{ "items": [ShoppingListItem] }`

```json
{
  "id": 1,
  "user_id": 1,
  "recipe_id": 2,
  "name": "Tavuk göğsü",
  "quantity": 100,
  "unit": "g",
  "checked": false
}
```

### `POST /shopping-list/calculate`

```json
{ "recipe_id": 2 }
```

Aynı aile dönüşür: `g`/`kg`, `ml`/`L`. Dönüşmeyen birimde tarif miktarının tamamı eksik sayılır. İşaretsiz aynı adlı satır varsa miktarı güncellenir; yoksa yeni satır eklenir.

```json
{
  "recipe_id": 2,
  "added": [ShoppingListItem],
  "already_in_pantry": [{ "name": "Soğan", "needed": 1, "have": 5, "unit": "adet" }]
}
```

### `PATCH /shopping-list/{item_id}`

```json
{ "checked": true }
```

## AI servisi (backend çağırır, telefon çağırmaz)

Taban adres `AI_SERVICE_URL` (varsayılan `http://localhost:8001`).

- `POST /ai/parse-items` — `{ "text", "source" }` → parse yanıtı
- `POST /ai/transcribe` — ses dosyası → `{ "text", "source": "whisper" | "mock" }`
- `POST /ai/ocr` — görüntü → `{ "text", "source": "vision" | "mock" }`
- `POST /ai/recipes/suggest` — dolap özeti + diyet → `{ "recipes": [taslak] }`
- `POST /ai/recipes/revise` — tarif + diyet → revizyon gövdesi
- `GET /health` — `{ "ok": true }`

`OPENAI_API_KEY` boşsa transcribe, OCR, parse ve tarif uçları sabit örnek JSON döner.
