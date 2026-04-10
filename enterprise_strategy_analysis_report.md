# Diten Enterprise Platform: Strateji Planlama Modülü Analiz Raporu

Bu rapor, Diten Enterprise Platformu içerisindeki **Planning Cycles (Planlama Döngüleri)** ve **Strategy Periods (Strateji Dönemleri)** sayfalarının teknik ve fonksiyonel analizini içermektedir.

---

## 1. Sayfaların Temel Amacı ve İş İhtiyacı

Kurumsal strateji yönetimi, zamansal ve organizasyonel bir çerçeve gerektirir. Bu iki modül, bu çerçevenin "nerede" ve "ne zaman" sorularına yanıt verir.

### **Planning Cycles (Planlama Döngüleri)**
- **İş İhtiyacı:** Kurumun genel stratejik takvimini ve yönetişim yapısını tanımlamak.
- **Sistemdeki Amacı:** Üst seviye bir kapsayıcıdır. Stratejinin genel "ufuk" (Horizon) çizgisi olan başlangıç ve bitiş tarihlerini belirler. Diğer tüm alt planlamalar (Periods) bu döngünün sınırları içerisinde kalmak zorundadır.

### **Strategy Periods (Strateji Dönemleri)**
- **İş İhtiyacı:** Stratejiyi operasyonel birimlere (Şirket, İş Birimi, Bölge) indirgemek ve uygulama detaylarını belirlemek.
- **Sistemdeki Amacı:** Planning Cycle'ın bir alt kırılımıdır. Belirli bir kurum veya departman için "şu senaryo ile şu tarihler arasında şu kadar sıklıkla denetlenecek" bilgisini tutar. Stratejik Hedefler (Goals), doğrudan bu period'lara bağlanır.

---

## 2. Teknik Mimari ve Dosya Bağlantıları

Sistem, modern bir **Clean Architecture** prensibiyle inşa edilmiştir.

### **Frontend Katmanı (WebUI)**
| Bileşen Türü | Dosya Yolu / İsim | Açıklama |
| :--- | :--- | :--- |
| **MVC Controller** | `EnterpriseStrategyBusinessPerformanceController.cs` | Sayfaların render edilmesi ve temel View verilerinin hazırlanması. |
| **Razor Views** | `PlanningCycles.cshtml`, `StrategyPeriods.cshtml` | Kullanıcı arayüzü (UI) tanımları ve modal form yapısı. |
| **JS Sayfa Mantığı** | `planning-cycles.js`, `strategy-periods.js` | Form validasyonları, "Readiness" kontrolleri ve dinamik UI güncellemeleri. |
| **JS API İstemcisi** | `strategy-apis.js` | Backend API'leri ile asenkron (Fetch) haberleşme. |

### **Backend Katmanı (WebAPI & Application)**
| Bileşen Türü | Dosya / Sınıf İsmi | Açıklama |
| :--- | :--- | :--- |
| **API Controller** | `EsbpPlanningController.cs` | `/api/esbp/planning-cycles` ve `strategy-periods` uç noktaları. |
| **Aggregates** | `PlanningCycleAggregate`, `StrategyPeriodAggregate` | Veritabanı entitileri (MongoDB tabanlı). |
| **DTOs** | `PlanningCycleDto`, `StrategyPeriodDto` | Veri transfer nesneleri. |
| **Handlers** | `EnterpriseStrategyCommandHandlers.cs`, `EnterpriseStrategyQueryHandlers.cs` | İş mantığının (MediatR) koşturulduğu servis sınıfları. |
| **Validators** | `EnterpriseStrategyValidators.cs` | Tarih çakışması ve zorunlu alan kontrollerinin backend tarafındaki enforce noktası. |

---

## 3. Fonksiyonel Analiz ve İş Kuralları

### **A. Planning Cycles Kuralları**
- **Lifecycle:** `Draft` durumundaki bir cycle düzenlenebilir. `Active` edildikten sonra dondurulur.
- **Tarih Validasyonu:** `Effective To` >= `Effective From` olmalıdır.
- **Owner Yapısı:** Her döngünün mutlaka bir sahibi (Şirket + Pozisyon + Kişi) olmalıdır. Eğer seçilen pozisyonda aktif biri varsa, sistem "Current Owner"ı otomatik eşleştirir.

### **B. Strategy Periods Kuralları**
- **Ebeveyn İlişkisi:** Her period mutlaka aktif bir `Planning Cycle`'a (Parent) bağlıdır.
- **Tarih Kısıtı (Horizon Check):** Period'un başlangıç/bitiş tarihleri, bağlı olduğu Cycle'ın tarihlerinin **dışına çıkamaz**.
- **Kapsam (Scope) Kontrolü:** `Company`, `BU` ve `Region` kombinasyonu benzersizdir. `Is Default for Scope` seçeneği, o kapsama giren raporların varsayılan periodu olarak işaretlenmesini sağlar.
- **Otomatik Kod Üretimi:** Sistem; Tip, İsim ve Zaman damgasını birleştirerek otomatik kod (örneğin: `PC-ANN-STRAT-2024`) üretir.

---

## 4. Alan Tanımları (Field Meanings)

### **Planning Cycle Alanları**
- **Planning Cycle Type:** Yıllık (Annual), Yuvarlanan (Rolling) veya Dönüşüm (Transformation) gibi planlama modelleri.
- **Horizon (Effective Dates):** Stratejinin kapsadığı en geniş tarih aralığı.

### **Strategy Period Alanları**
- **Review Cadence:** Hedeflerin ne sıklıkla güncelleneceği (Aylık, Çeyreklik, 6 Aylık).
- **Scenario Type:** Planlamanın hangi risk/fırsat senaryosu altında yapıldığı (Base, Optimistic vb.).
- **Is Default for Scope:** Bir birimin ana strateji dönemi olup olmadığı (Raporlama önceliği için).

---

## 5. Etki ve Etkileşim Analizi

Bu sayfalar, sistemin "kalbi" niteliğindedir. Aşağıdaki modülleri doğrudan etkiler:

1.  **Strategic Goals (Hedefler):** Bir hedef oluşturulurken seçilen `Strategy Period`, hedefin hangi şirketlere yayılacağını ve hangi tarihler arasında gerçekleşeceğini dikte eder.
2.  **Performance Dashboards:** KPI verileri, bu dönemlerde tanımlanan `Review Cadence` uyarınca raporlanır.
3.  **Governance (Yönetişim):** Strateji kimin sorumluluğunda ise (Owner), onay mekanizmaları o kişiye/pozisyona yönlendirilir.

---

## 6. Teknik Riskler ve İyileştirme Önerileri

> [!WARNING]
> **Mixed Content Riski:** `strategy-apis.js` dosyasında pozisyon verileri için `http://...:5003` gibi güvensiz ve port bazlı adreslere istek atıldığı görülmüştür. Bu durum tarayıcı güvenliği (Mixed Content) sorunlarına yol açtığından, HTTPS üzerinden merkezi bir gateway'e taşınmalıdır.

> [!IMPORTANT]
> **Mantıksal Tutarlılık:** readiness (hazır olma) kontrolleri frontend (JS) tarafında çok detaylıdır ancak backend handlers tarafında bu kuralların bazıları (örneğin kod üretimi desenleri) eksik kalabilir. Backend validatörlerinin JS taraflı kurallarla %100 senkronize edilmesi veri güvenliği için kritiktir.

---

**Analiz Sonucu:** Bu modüller, Diten platformunun kurumsal hiyerarşisini ve zamansal geçerliliğini sağlayan temel yapı taşlarıdır. Sistemin geri kalanındaki her türlü stratejik veri (Hedef, KPI, Bütçe) bu iki sayfanın ürettiği ID'ler üzerinden ilişkilendirilir.
