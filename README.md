# Diten Enterprise Platform - Mimari Dökümantasyon

.NET 8 tabanlı, Clean Architecture prensiplerine uygun, katmanlı ve tamamen ayrışık (decoupled) bir kurumsal uygulama iskeleti.

## 📄 Dokümantasyon

- **[AI Backend Engineering Standard](docs/AI_BACKEND_ENGINEERING_STANDARD.md)** — .NET backend katmanları, CQRS/MediatR, `Response<T>`, repository ve controller kuralları (Cursor: `.cursor/rules/backend-standard.mdc` ile `src/Backend/**/*.cs` altındaki tüm backend projeleri ve testler için ortak standart; yalnızca WebAPI ile sınırlı değildir).

## 🏗️ Genel Mimari ve Yapılandırma

Solution yapısı, frontend ve backend'i aynı çatı altında ancak mimari olarak tamamen bağımsız tutacak şekilde kurgulanmıştır. Ortak bir solution içerisinde yer almalarına rağmen projeler arası referanslar mimari sınırlar gözetilerek sınırlandırılmıştır.

### 💻 Frontend (Sunum Katmanı)
- **`src/Frontend/Diten.WebUI`**: ASP.NET Core MVC projesi. 
- **Özellik**: Backend projelerine (Domain, Application vb.) hiçbir fiziki referansı yoktur. 
- **İletişim**: Backend ile SADECE RESTful API üzerinden, Fetch API kullanılarak haberleşir.

### ⚙️ Backend (Servis Katmanı)
Backend servisleri Clean Architecture prensiplerine göre katmanlara ayrılmıştır:

- **`Diten.Domain`**: Entity'ler, BaseEntity, Value Object'ler ve core modelleri içerir. En iç katmandır, kimseye bağımlılığı yoktur.
- **`Diten.Application`**: CQRS (MediatR), DTO'lar, Handler'lar ve FluentValidation kurallarını barındırır. İş mantığının (Business Logic) ana merkezidir.
- **`Diten.Infrastructure`**: Dış servis entegrasyonları (Email, FileStorage, Logger vb.) için soyutlamaların implementasyonlarını barındırır.
- **`Diten.Persistence`**: Veritabanı erişim altyapısıdır. MongoDB context ve Generic Repository implementasyonlarını içerir.
- **`Diten.WebAPI`**: Sadece MediatR çağıran "ince" (thin) Controller'ları, Swagger yapılandırmasını ve API versiyonlama (v1) altyapısını barındırır.

---

## 🛠️ Teknik Detaylar ve Uygulanan Prensipler

1.  **Tam Bağımsızlık (Decoupling)**: WebUI projesi, WebAPI'ye ait hiçbir DLL'e bağımlı değildir. Tüm veri alışverişi `wwwroot/js/services/apiClient.js` üzerinden modüler şekilde yönetilir. Bu sayede ileride frontend ve backend projeleri farklı repository'lere veya sunuculara kolayca taşınabilir.
2.  **CQRS & MediatR**: Tüm iş işlemleri `Application` katmanındaki Handler'larda toplanmıştır. `WebAPI` katmanı sadece bir proxy/geçit görevi görür, mantık barındırmaz.
3.  **Generic Repository & MongoDB**: `Persistence` katmanında `IRepository<T>` interface'i MongoDB Driver kullanılarak asenkron yapıda implemente edilmiştir.
4.  **API Versiyonlama**: `/api/v1/` yapısı hazır hale getirilmiştir. İlerideki "breaking change" senaryolarında v2, v3 versiyonları paralel olarak sunulabilir.
5.  **Frontend Modüler JS**: JavaScript kodları Razor View (`.cshtml`) dosyaları içine gömülmez. `wwwroot/assets/js` altında:
    - `/services`: API istemci mantığı (ApiClient).
    - `/pages`: Sayfaya özel mantık (DOM manipülasyonu, event listener'lar).
    - `/helpers`: Ortak kullanılan yardımcı fonksiyonlar.

---

## 🧪 Test ve Doğrulama (İlk Aşama)

Mimari iskeletin ve REST bağlantısının doğrulanması için şu bileşenler eklenmiştir:

- **Backend**: `SystemController.Ping` endpoint'i (`PingQuery` & `PingHandler` aracılığıyla çalışır).
- **Frontend**: Ana sayfada (`Index.cshtml`) backend bağlantısını test eden interaktif bir buton ve `systemStatus.js` modülü.

---

## 🚀 Çalıştırma Talimatları

Proje iskeletini test etmek için:

1.  **Veritabanı**: Yerelinizde MongoDB'nin (`mongodb://localhost:27017`) çalıştığından veya `appsettings.json` içindeki bağlantı dizesinin güncel olduğundan emin olun.
2.  **Backend'i Başlatın**: `Diten.WebAPI` projesini çalıştırın (HTTPS: `https://localhost:6004`).
3.  **Frontend'i Başlatın**: `Diten.WebUI` projesini çalıştırın (HTTPS: `https://localhost:5004`).
4.  **Doğrulama**: Ana sayfadaki **"Test System Ping"** butonuna basarak yeşil ışığı ve "Pong!" yanıtını görün.

---

> **Not:** Bu proje, orta ölçekli kurumsal uygulamalar için temiz bir temel sunar. İleride Mikroservis veya farklı deployment senaryolarına tam uyumludur.
