# Android kurulumu

Bu rehber, Mindle uygulamasını kendi telefonunda çalıştırman ve Google Play’e yükleyebileceğin imzalı paketi (AAB) üretmen içindir. Mağaza hesabı açmak ve dosyayı yüklemek bu rehberde yok.

Komutları **PowerShell** veya **Komut İstemi**nde, proje klasörünün içinde yaz. Proje klasörü `package.json` dosyasının durduğu yerdir.

## 1. Node.js 24

Android komutları Node.js 24 ister.

1. [https://nodejs.org](https://nodejs.org) adresinden **24 LTS** sürümünü kur.
2. Yeni bir pencere açıp şunu yaz:

```bat
node -v
```

`v24` ile başlayan bir sayı görmelisin. Daha eski bir sayı görürsen kurulumu tekrar et ve pencereyi kapatıp aç.

## 2. Android Studio

1. [https://developer.android.com/studio](https://developer.android.com/studio) adresinden güncel Android Studio’yu kur.
2. İlk açılışta standart kurulumu bitir. İstediği Android SDK paketlerini indirsin. Bu proje SDK 37 kullanır; Studio kendisi indirir.
3. Ayrı bir JDK indirme. Güncel Android Studio, gereken **JDK 21**’i kendi içinde getirir (adı JBR). Eski bir Studio sürümü Java 21 bulamazsa Studio’yu güncelle.

## 3. Firebase anahtarları

Uygulama, sitedekiyle aynı Firebase projesini kullanır. Anahtarlar derleme sırasında dosyanın içine gömülür.

1. Proje klasöründe `.env.example` dosyasını kopyala ve adını `.env.local` yap.
2. Firebase Console → Project settings → senin web uygulamanın değerlerini bu dosyaya yapıştır.
3. `.env.local` dosyasını kimseyle paylaşma ve git’e ekleme. Zaten yok sayılır.

## 4. Firebase Console’da elle bakılacaklar

Bunları kod değiştiremez. Site telefondan açılmıyorsa önce buraya bak.

Uygulama oyunu `https://localhost` adresinden açar. Bu, Capacitor’un standart adresidir.

1. **Authentication → Sign-in method → Anonymous** açık olsun. Sitede anonim giriş çalışıyorsa bu zaten açıktır.
2. **Authentication → Settings → Authorized domains** listesinde `localhost` olsun. Yeni Firebase projelerinde hazır gelir. Yoksa **Add domain** ile `localhost` ekle. Vercel adresini silme.
3. Google Cloud Console → **APIs & Services → Credentials** → web API anahtarın. Kısıt **HTTP referrers** ise şu satırları ekle, eskisini silme:
   - `https://localhost/*`
   - `http://localhost/*`
   - `https://mindle-ben-biliyorum.vercel.app/*`
4. `google-services.json` dosyası **gerekmez**. Uygulama telefonun içinde Firebase’in web kitini kullanır.
5. Realtime Database kurallarına dokunma.
6. Giriş hâlâ `auth/unauthorized-domain` diyorsa 2. maddeyi, `auth/requests-from-referer-are-blocked` veya API key hatası diyorsa 3. maddeyi tekrar kontrol et.
7. Firebase’de **App Check** zorunluysa WebView engellenir. Şu an sitede App Check yoksa burayı açma.

## 5. Projeyi telefona hazırlama

Proje klasöründe:

```bat
npm install
npm run android
```

Bu komut sırayla siteyi derler, Android klasörüne kopyalar ve Android Studio’yu açar. İlk sefer birkaç dakika sürebilir.

Studio açılmazsa: Android Studio → **File → Open** → projenin içindeki `android` klasörünü seç. `android`nin içindeki başka bir klasörü değil, `android` klasörünün kendisini aç.

İlk açılışta alttaki Gradle şeridi bitene kadar bekle. SDK lisansı sorarsa kabul et.

`.env.local` dosyasını değiştirdiğinde telefona yeni hali gitmesi için tekrar `npm run android` çalıştır. Yalnızca kopyalamak istersen, Studio zaten açıksa:

```bat
npm run android:sync
```

Sonra Studio’da çıkan **Sync** uyarısını onayla.

## 6. Telefonu USB ile bağlama

1. Telefonda **Ayarlar → Telefon hakkında → Yapı numarası** satırına 7 kez dokun. “Geliştirici oldunuz” yazar. Bazı telefonlarda bu satır **Ayarlar → Sistem → Telefon hakkında** altındadır.
2. **Ayarlar → Sistem → Geliştirici seçenekleri → USB hata ayıklama** aç.
3. Telefonu kabloyla bilgisayara tak. Telefonda “Bu bilgisayara izin ver” çıkarsa **İzin ver** ve “her zaman” kutusunu işaretle.
4. Bilgisayar telefonu görmezse Android Studio → **SDK Manager → SDK Tools → Google USB Driver** kutusunu işaretle ve kur. Sonra kabloyu çıkarıp tak.
5. Studio’nun üst çubuğunda telefonunun adı görünür. Yeşil **Run** (oynat) düğmesine bas.
6. Uygulama telefona kurulur ve açılır.

Kablosuz deneme bu rehberde yok. İlk sefer USB daha az karışır.

## 7. İmzalı yayın paketi (AAB)

Play’e konacak dosya bir **AAB**dir. İmzası sende kalır. Anahtar dosyasını kaybedersen aynı uygulamayı bir daha güncelleyemezsin. Yedeğini bilgisayarının dışında da sakla.

### Anahtarı oluştur

PowerShell’i **proje klasöründe** aç. Android Studio’nun `keytool` programı iki yerden birindedir. Birincisi çalışmazsa ikincisini dene.

```bat
cd android\app
"%LOCALAPPDATA%\Programs\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -keystore mindle-release.keystore -alias mindle -keyalg RSA -keysize 2048 -validity 10000
```

Kurulum `C:\Program Files` altındaysa:

```bat
cd android\app
"C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -keystore mindle-release.keystore -alias mindle -keyalg RSA -keysize 2048 -validity 10000
```

Soruları cevapla:

- Adın ve soyadın: kendi adın
- Diğer satırlar: Enter ile geçebilirsin
- İki şifre sorar (depo şifresi ve anahtar şifresi). İkisini de bir yere yaz. Aynı şifreyi kullanman yeterli.

Bu komut `android\app\mindle-release.keystore` dosyasını üretir. Bu dosya git’e girmez.

### Şifre dosyası

1. `android\keystore.properties.example` dosyasını kopyala.
2. Adını `android\keystore.properties` yap.
3. İçini şöyle doldur. Şifreler tırnaksız yazılır.

```properties
storeFile=mindle-release.keystore
storePassword=BURAYA_DEPO_SIFRESI
keyAlias=mindle
keyPassword=BURAYA_ANAHTAR_SIFRESI
```

`keystore.properties` de git’e girmez.

### Paketi üret

`gradlew.bat` Java ister. Android Studio’nun içindeki JDK yeter; ayrı kurulum gerekmez. Komut “JAVA_HOME is not set” derse, o pencere için şunu yazıp tekrar dene (yol sende farklıysa Studio’nun `jbr` klasörünü kullan):

```bat
set JAVA_HOME=%LOCALAPPDATA%\Programs\Android\Android Studio\jbr
```

Proje klasöründe önce güncel siteyi Android’e kopyala, sonra paketi al:

```bat
npm run android:sync
cd android
gradlew.bat bundleRelease
```

Bittiğinde dosya şurada olur:

`android\app\build\outputs\bundle\release\app-release.aab`

`keystore.properties` yoksa bu komut imzasız paket üretir ve Play kabul etmez. Dosya duruyorsa paket imzalıdır.

## Telefonda kısa kontrol listesi

- [ ] İkon amber zemin, siyah M ve şimşek rozeti. Açılışta “Bilen Kazanır” yazısı görünüyor.
- [ ] Telefonu yan çevirince ekran dönmüyor.
- [ ] Üst saat şeridi ve alttaki çubuk oyunun renginde, yazıların üstüne binmiyor.
- [ ] İlk dokunuştan sonra ses geliyor. Sessize alma düğmesi sesi kesiyor.
- [ ] Doğru cevapta ve yanlış cevapta telefon kısa titreşiyor.
- [ ] Oda kuruluyor. Kodu paylaşınca Android paylaşım sayfası açılıyor. Link `mindle-ben-biliyorum.vercel.app` adresine gidiyor.
- [ ] İkinci kişi tarayıcıdan veya ikinci telefondan o koda katılabiliyor.
- [ ] Lobide **Yakın Tahmin** seçilip oyun başlıyor.
- [ ] Oyundayken geri tuşu “Oyundan çıkmak istiyor musun?” penceresini açıyor. **Çık** ayrılıyor, tekrar geri **Vazgeç** gibi kapatıyor.
- [ ] Tek kişilik oyunda geri tuşu “Bitirmek için tekrar dokun” diyor. Üç saniye içinde ikinci geri oyunu bitiriyor.
- [ ] Ana sayfada geri tuşu “Çıkmak için tekrar bas” diyor. Üç saniye içinde ikinci geri uygulamayı kapatıyor.
- [ ] Profil, sıralama ve lobi ekranlarında geri tuşu ekrandaki geri düğmesiyle aynı işi yapıyor.
- [ ] Uçak modunda “İnternet yok” ekranı çıkıyor. İnternet gelince oyun kaldığı yerden sürüyor.
- [ ] Tarayıcıdaki site (`mindle-ben-biliyorum.vercel.app`) eskisi gibi açılıyor.

## Sık takılmalar

- **“Firebase ayarı eksik”:** `.env.local` boş veya eski. Doldur, sonra `npm run android:sync` çalıştır ve uygulamayı yeniden yükle.
- **Oda kurulmuyor, anonim giriş olmuyor:** 4. bölümdeki `localhost` ve API anahtarı satırları.
- **Studio telefonu görmüyor:** USB hata ayıklama ve kablo. Bazı kablolar yalnız şarj eder.
- **`npm run android` Node hatası:** `node -v` 24’ten küçük. 1. bölüm.
- **Gradle kırmızı hata:** Studio’yu güncelle, **File → Sync Project with Gradle Files** de, bitmesini bekle.
