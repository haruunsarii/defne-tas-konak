# Defne Taş Konak — Butik Otel Web Sitesi ve Yönetim Paneli

Alaçatı'da 150 yıllık tarihi bir taş konaktan dönüştürülmüş 12 odalı butik otel konsepti için geliştirilmiş, derleme (build) aracı gerektirmeyen saf **HTML5, CSS3 (katmanlı tasarım tokenları), ES Modülleri** ve **Firebase (Firestore, Authentication, Hosting)** projesi.

- **Canlı Demo:** https://defne-tas-konak-db001.web.app
- **Yönetim Paneli:** https://defne-tas-konak-db001.web.app/admin *(yetkili yönetici girişi gerektirir)*

## Özellikler

- **Vitrin ve Rezervasyon Talebi (`public/index.html`):** Oda seçimi entegrasyonlu, istemci taraflı erişilebilir form doğrulamalı ve tahmini toplam tutar hesaplamalı rezervasyon talebi formu; veriler doğrudan Cloud Firestore `reservations` koleksiyonuna kaydedilir.
- **Gerçek Zamanlı Yönetim Paneli (`public/admin.html`):** Firebase Authentication (E-posta/Şifre) ile korunan panel üzerinden canlı rezervasyon takibi, durum filtreleme, arama, durum güncelleme (`Beklemede`, `Onaylandı`, `İptal`) ve iki adımlı kayıt silme.
- **Üretim Hazırlığı:** Özel 404 sayfası, `robots.txt`, `sitemap.xml`, Open Graph / Twitter Card meta etiketleri, `site.webmanifest` ve Firebase Hosting önbellek/güvenlik başlıkları.
- **Sıkı Firestore Güvenlik Kuralları (`firestore.rules`):** Halka açık form yalnızca 13 alanlı sıkı şemaya uygun yeni talep (`create`) oluşturabilir; okuma, durum güncelleme ve silme işlemleri yalnızca yetkili yöneticilere açıktır.

## Klasör Yapısı

```text
otel/
├── .firebaserc              # Varsayılan Firebase proje eşlemesi
├── .gitattributes           # Satır sonu ve ikili dosya kuralları
├── .gitignore               # Git dışlama kuralları
├── firebase.json            # Firestore ve Firebase Hosting yapılandırması
├── firestore.indexes.json   # Cloud Firestore indeks tanımları
├── firestore.rules          # Cloud Firestore güvenlik kuralları
├── LICENSE                  # MIT Lisansı
├── README.md
└── public/
    ├── index.html           # Ana sayfa ve rezervasyon talebi formu
    ├── admin.html           # Yönetici girişli rezervasyon yönetim paneli
    ├── 404.html             # Özel 404 hata sayfası
    ├── robots.txt           # Arama motoru kuralları (/admin hariç)
    ├── sitemap.xml          # Site haritası
    ├── site.webmanifest     # Web uygulaması manifest dosyası
    ├── assets/
    │   ├── favicon.svg      # Marka ikonu
    │   └── images/          # Otel, oda ve Alaçatı fotoğrafları
    ├── css/
    │   ├── reset.css        # Tarayıcı sıfırlama
    │   ├── tokens.css       # Renk, tipografi, boşluk ve hareket tokenları
    │   ├── base.css         # Temel tipografi, grid, buton ve medya kuralları
    │   ├── layout.css       # Sayfa bölümleri ve yerleşim düzeni
    │   ├── components.css   # Mobil menü, akordeon, form ve animasyonlar
    │   └── admin.css        # Yönetim paneli ve giriş ekranı stilleri
    └── js/
        ├── firebase.js      # Firebase Web SDK v11 (App, Firestore, Auth)
        ├── main.js          # Ana sayfa giriş modülü
        ├── navigation.js    # Mobil menü ve navigasyon etkileşimleri
        ├── reveal.js        # Scroll reveal ve fotoğraf belirme efekti
        ├── accordion.js     # SSS akordeon bileşeni
        ├── reservation.js   # Form doğrulama ve Firestore kayıt işlemi
        └── admin.js         # Yönetici oturumu ve canlı Firestore yönetimi
```

## Yerel Geliştirme

Proje ES Modülleri (`<script type="module">`) kullandığı için dosyaların bir yerel HTTP sunucusu üzerinden açılması gerekir (`file://` protokolü yerine):

```bash
# Firebase Hosting emülatörü ile (önerilen)
npx -y firebase-tools@latest emulators:start --only hosting

# veya basit bir yerel sunucu ile
npx -y serve public
```

- Ana sayfa: `http://localhost:5000/`
- Yönetim paneli: `http://localhost:5000/admin` (veya `/admin.html`)

## Firebase Kurulumu ve Yönetim Paneli Yetkilendirmesi

Yönetim paneli (`admin.html`) güvenlik kurallarıyla korunmaktadır. Paneli kullanabilmek için Firebase Console'da şu adımları tamamlayın:

1. **Firebase Authentication'ı Etkinleştirin:**
   - Firebase Console → **Authentication** → **Sign-in method** → **Email/Password** sağlayıcısını etkinleştirin.
2. **Yönetici Kullanıcısı Oluşturun:**
   - **Authentication** → **Users** → **Add user** üzerinden yönetici e-posta ve şifresini oluşturun.
   - Oluşturulan kullanıcının **User UID** değerini kopyalayın.
3. **Yönetici Yetkisi Tanımlayın:**
   - **Firestore Database** → **Start collection** → Koleksiyon adı: `admins`
   - **Document ID** olarak yukarıdaki kullanıcının **UID** değerini girin (ör. `role: "admin"` alanı ekleyip kaydedin).
   - *(Alternatif olarak Firebase Admin SDK ile kullanıcıya `{ admin: true }` custom claim atanabilir.)*

## Yayınlama (Deploy)

```bash
# Güvenlik kurallarını, indeksleri ve statik siteyi birlikte yayınla
npx -y firebase-tools@latest deploy --only hosting,firestore
```

> **Not:** Özel bir alan adı bağladığınızda `public/robots.txt`, `public/sitemap.xml` ve `public/index.html` içindeki `defne-tas-konak-db001.web.app` adreslerini kendi alan adınızla güncellemeyi unutmayın.

## Lisans

Bu proje [MIT Lisansı](./LICENSE) ile lisanslanmıştır.
