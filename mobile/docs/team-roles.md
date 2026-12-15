# Ekip görev dağılımı

Üç kişi aynı anda çalışır. Kesişen tek metin `docs/api-contracts.md` dosyasıdır. Alan adı veya enum değişecekse önce sözleşme güncellenir, sonra üç kod kopyası aynı turda uyarlanır.

## Mobile

Sahip olduğu ağaç: `/mobile`.

- Expo Router alt sekmeleri: Dolabım, Tarifler, Alışveriş, Profil.
- `PantryScreen`: tazelik rozeti, kaydırarak veya dokunarak buzluğa atma, mikrofon ve kamera kısayolları.
- `ConfirmItemsSheet`: AI listesini kaydetmeden önce düzenleme.
- `RecipesScreen`: yatay diyet filtreleri, acil malzeme vurgusu, eksik hesaplama, diyet uyarlaması.
- `ShoppingListScreen`: tek elle işaretlenebilir satırlar.
- Profil: görünen ad, varsayılan diyet, beni hatırla, çıkış.
- Ses kaydı `expo-audio` ile, fiş fotoğrafı `expo-image-picker` ile. Expo SDK 58 `expo-av` paketini yayınlamadığı için kayıt bu paketin yerine geçti.
- Token'ı beni hatırla seçiliyse `expo-secure-store` içinde tutar. Seçili değilse yalnızca bellekte kalır.

Mobile, AI servisine doğrudan istek atmaz. Ses ve fotoğraf `backend` uçlarına gider.

## Backend

Sahip olduğu ağaç: `/backend`.

- SQLAlchemy modelleri, seed, tazelik hesabı, buzlukta +60 gün (ikinci dokunuşta uzatma yok).
- Raf ömrü: donuk üründe AI tahmini, değilse sözlük, değilse AI, değilse 7 gün.
- Alışveriş farkı: `g`/`kg` ve `ml`/`L` dönüşümü.
- Beni hatırla tokenı: ham token saklanmaz, SHA-256 ve son kullanma tarihi `User` satırındadır.
- AI servisi kapalıysa ayrıştırma yedek örneğe düşer; tarif listesi yerelde skorlanır ve boş kalmaz.

## AI

Sahip olduğu ağaç: `/ai-service`.

- Fiş ve ses metnini gıda JSON'una çeviren sistem promptu.
- Gıda dışı kalemleri `rejected_items` içine ayırma.
- Forma göre `estimated_shelf_life_days` (taze, UHT, donuk, kiler).
- Acil malzemeyi öne alan tarif üretimi ve diyet revizyonu.
- Anahtar yoksa mock. Anahtar varsa Whisper, görüntüden metin ve sohbet tamamlama.

OCR motorunun kendisi bu iskelette kasıtlı olarak incedir: anahtar varsa görüntü modele gider, yoksa örnek fiş metni döner. Sözleşme her iki durumda da aynıdır.
