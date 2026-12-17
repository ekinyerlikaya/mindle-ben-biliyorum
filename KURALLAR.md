### Nihai Oyun Kuralları Özeti

#### 1. Genel Yapı, Dil ve İçerik
- **Dil:** Tüm arayüz metinleri, kategoriler ve sorular tamamen Türkçe olur.
- **Soru Kaynağı:** Başlangıçta doğrulanmış hazır Türkçe soru bankası kullanılır. 5 kategorinin her birinde en az 30 soru bulunur. (Yapay zekâ ile soru üretimi ve serbest kategori yazma sonraki sürüme bırakılmıştır.)
- **Kategoriler:**
  1. Tarih & Coğrafya
  2. Bilim & Teknoloji
  3. Sinema, Müzik & Popüler Kültür
  4. Spor
  5. Genel Kültür & Günlük Hayat
- **Kategori Seçimi ve Karma Mod:** Oda kurucusu bu 5 kategoriden istediklerini (en az 1 kategori) seçer ya da kategori seçmeden tüm kategorilerden soruların geldiği **Karma Mod** başlatır.

#### 2. Platform, Katılım ve Senkronizasyon
- Her oyuncu kendi telefonundan oynar.
- Oda kurucusu oyun odası açar; diğer oyuncular oda koduyla katılır (en fazla 4 oyuncu).
- Canlı akış Firebase Realtime Database üzerinden sağlanır. Aynı anda basımlarda ilk basanı Firebase sunucu zaman damgası belirler.
- **Bağlantı Kopması:** Oyun sırasında bağlantısı kopan oyuncu o soruda yok sayılır; süre dolduğunda tur devam eder. Oda kurucusunun bağlantısı koparsa kuruculuk odadaki aktif başka bir oyuncuya devredilir.

#### 3. Çok Oyunculu Mod (2–4 Kişi)
- **Soru Sayısı:** Oda kurucusu oyun başında **10, 15 veya 20 soru** seçer.
- **Soru Akışı ve Süreler:**
  - Soru ve 4 şık tüm oyuncuların ekranına aynı anda gelir.
  - Oyuncuların **"Cevapla"** butonuna basmak için **10 saniyesi** vardır.
  - İlk basan oyuncu cevap hakkını alır (diğer oyuncular kilitlenir) ve şık seçmek için **5 saniyesi** olur.
- **Puanlama ve Hız Bonusu:**
  - Doğru cevap: **100 taban puan** + sorunun açılmasından butona basılana kadar geçen süreye göre **en fazla 50 hız bonusu**.
  - Yanlış cevap veya 5 saniye içinde şık seçmeme: **-50 puan** (toplam puan sıfırın altına düşebilir) ve o soruda tekrar basamama.
- **Yanlış Cevap Sonrası Devretme:**
  - Yanlış seçilen şık elenmez, 4 şık açık kalır.
  - Soru kalan oyunculara tekrar açılır ve butona basmak için **yeni bir 10 saniye** başlar.
  - Sonraki basan oyuncunun hız bonusu, sorunun tekrar açıldığı andan itibaren hesaplanır.
- **Tur Kapanışı:** Bir oyuncu doğru bildiğinde, aktif tüm oyuncular yanlış bildiğinde veya 10 saniye boyunca kimse basmadığında soru doğru cevabı gösterilerek kapanır ve sonraki soruya geçilir.

#### 4. Oyun Bitişi ve Altın Soru (Çok Oyunculu)
- Seçilen soru sayısı tamamlandığında en yüksek puanlı oyuncu kazanır.
- **Beraberlik (Altın Soru):** Birincilikte puan eşitliği varsa yalnızca berabere kalan oyuncular **Altın Soru (ani ölüm)** oynar; diğer oyuncular izleyici olur.
- Altın soruda ilk basıp yanlış bilen (veya 5 saniyede cevap vermeyen) oyuncu o altın sorudan elenir; soru diğer berabere kalan oyunculara açılır. Kimse doğru bilemezse yeni bir altın soru gelir; ilk doğru bilen oyunu kazanır.

#### 5. Tek Kişilik Mod (1 Kişi)
- Sabit soru sayısı yoktur; oyuncu **3 can** ile en yüksek skora (rekora) ulaşmaya çalışır.
- "Cevapla" butonu kullanılmaz; oyuncu soruyu görünce doğrudan 4 şıktan birini seçer.
- Her soru için **15 saniye** süre verilir.
- Yanlış cevapta veya 15 saniye dolduğunda 1 can eksilir.
- 3 can bittiğinde oyun sona erer ve skor kaydedilir. Soru bankasındaki tüm sorular 3 can bitmeden tükenirse oyun tamamlanmış sayılır ve skor kaydedilir.
