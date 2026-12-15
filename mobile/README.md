# Akıllı Mutfak

Dolap envanteri, tazelik takibi ve gıda israfını azaltan tarif önerileri için üç parçalı bir monorepo iskeletidir. İstemci bir **mobil uygulamadır** (React Native + Expo). Masaüstü sitesi yoktur.

```
Dolabım/
  mobile/        Expo Router, NativeWind, kamera ve mikrofon
  backend/       FastAPI, SQLAlchemy, SQLite veya PostgreSQL
  ai-service/    Ayrıştırma, OCR/STT taslağı, tarif motoru
  docs/          API sözleşmesi ve ekip sınırları
```

Varsayılan hesap: `demo@akilli.mutfak` / `demo123`.

## Ortam

```powershell
copy .env.example .env
copy .env.example mobile\.env
```

Fiziksel telefonda `mobile/.env` içindeki `EXPO_PUBLIC_API_URL` değerini bilgisayarın yerel IP'si yapın (`http://192.168.x.x:8000`). Android emülatör için `http://10.0.2.2:8000`, iOS simülatör için `http://localhost:8000` kullanın. Backend'in `0.0.0.0` üzerinde dinlemesi telefonun erişmesi için gerekir.

`OPENAI_API_KEY` boşken AI servisi örnek fiş, örnek ses metni ve şablon tarif döner. Uygulama anahtarsız açılır.

## Backend (port 8000)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Açılışta tablolar ve seed oluşur: raf ömrü sözlüğü, demo kullanıcı, üç tazelik durumunda örnek dolap ve tarif kataloğu. API gezgini: `http://localhost:8000/docs`.

## AI servisi (port 8001)

Ayrı bir terminalde:

```powershell
cd ai-service
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8001
```

## Mobil (Expo)

Ses kaydı Expo SDK 58’in `expo-audio` paketiyle yapılır. `expo-av` bu SDK’da yoktur; mikrofon izni, kayıt ve yükleme aynı akıştadır. Fiş için kamera ve galeri `expo-image-picker` kullanır.

Ayrı bir terminalde, backend ayaktayken:

```powershell
cd mobile
npm install
npx expo start
```

- Expo Go: terminaldeki karekodu telefonla okutun. Telefon ve bilgisayar aynı Wi-Fi'de olmalıdır.
- Android emülatör: terminalde `a`.
- iOS simülatör (macOS): terminalde `i`.

Sekmeler: **Dolabım**, **Tarifler**, **Alışveriş**, **Profil**.

## Örnek akış

1. Profil veya giriş ekranından demo hesapla girin. Beni hatırla açıksa token 30 gün, kapalıysa 12 saat geçerlidir ve telefonda saklanmaz.
2. Dolabım'da örnek ürünler renk rozetiyle durur. Yeşil taze, sarı son iki gün, kırmızı bugün tüketilmeli.
3. Kartı sola kaydırın veya **Buzluğa At** deyin. Tahmini tarih 60 gün uzar. İkinci dokunuş uzatmaz.
4. **Temel sepet** tuz, yağ, salça, yumurta ve diğer kiler ürünlerini tek dokunuşta ekler. Dolapta olanlar atlanır.
5. Mikrofon ses kaydeder, kamera veya galeri fiş fotoğrafı seçer. AI metni ayıklar, gıda dışını eler, onay sayfası açılır. Kaydetmeden dolaba yazılmaz.
6. Tarifler, acil malzemeyi kullanan kartı üste alır. Filtre seçince liste daralır. **Eksikleri listele** yalnız eksik miktarı alışveriş listesine yazar. `g`/`kg` ve `ml`/`L` birbirine çevrilir.
7. Alışveriş satırına dokunmak ürünü işaretler.

Ayrıntılı uçlar `docs/api-contracts.md`, dosya sahipliği `docs/team-roles.md` içindedir.

## Bilinçli olarak kapsam dışı

Üretim kimlik doğrulaması (JWT sağlayıcısı, çoklu cihaz oturum tablosu), mağaza yayını, kalıcı tarif editörü ve OCR motorunun kendi modeli. Ses ve görüntü uçları gerçektir; anahtar yokken sabit örnek metne düşer.
