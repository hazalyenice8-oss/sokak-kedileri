const KAYIT_ANAHTARI = "sokak_kedileri_durum";
const BASLANGIC_PARA = 50;
const BASLANGIC_MAMA = 0;
const BASLANGIC_ACLIK = 40;
const MAMA_FIYATI = 10;
const BESLEME_AZALTMA = 20;
const ZAMANLA_ARTIS = 1;
const ACLIK_ZAMANLAYICI_MS = 3000;
const GECERLI_EKRANLAR = ["ev", "market", "sokak"];

let oyunDurumu = varsayilanDurumOlustur();
let aclikZamanlayiciId = null;

// Oyunun başlangıç durumunu varsayılan değerlerle oluşturur.
function varsayilanDurumOlustur() {
  return {
    para: BASLANGIC_PARA,
    mama: BASLANGIC_MAMA,
    aclik: BASLANGIC_ACLIK,
    aktifEkran: "ev"
  };
}

// Verilen sayıyı belirtilen alt ve üst sınırlar arasında tutar.
function sayiyiSinirla(deger, min, max) {
  if (deger < min) {
    return min;
  }
  if (deger > max) {
    return max;
  }
  return deger;
}

// Kayıtlı oyun durumunu localStorage üzerinden güvenli şekilde yükler.
function durumuYukle() {
  try {
    const kayitliMetin = localStorage.getItem(KAYIT_ANAHTARI);
    if (!kayitliMetin) {
      return varsayilanDurumOlustur();
    }

    const veri = JSON.parse(kayitliMetin);
    const varsayilan = varsayilanDurumOlustur();

    const para = Number.isFinite(veri.para) ? Math.max(0, veri.para) : varsayilan.para;
    const mama = Number.isFinite(veri.mama) ? Math.max(0, veri.mama) : varsayilan.mama;
    const aclik = Number.isFinite(veri.aclik)
      ? sayiyiSinirla(veri.aclik, 0, 100)
      : varsayilan.aclik;
    const aktifEkran = GECERLI_EKRANLAR.includes(veri.aktifEkran)
      ? veri.aktifEkran
      : varsayilan.aktifEkran;

    return {
      para: para,
      mama: mama,
      aclik: aclik,
      aktifEkran: aktifEkran
    };
  } catch (hata) {
    return varsayilanDurumOlustur();
  }
}

// Güncel oyun durumunu localStorage içine kaydeder.
function durumuKaydet() {
  try {
    localStorage.setItem(KAYIT_ANAHTARI, JSON.stringify(oyunDurumu));
  } catch (hata) {
    // Depolama alanı kullanılamıyorsa sessizce devam et.
  }
}

// Alt panelde kullanıcıya kısa bir bilgilendirme mesajı gösterir.
function mesajGoster(metin) {
  const mesajAlani = document.getElementById("bilgi-mesaji");
  if (mesajAlani) {
    mesajAlani.textContent = metin;
  }
}

// Seçilen ekranı görünür yapar ve menüdeki aktif butonu günceller.
function ekranDegistir(ekranAdi) {
  if (!GECERLI_EKRANLAR.includes(ekranAdi)) {
    return;
  }

  oyunDurumu.aktifEkran = ekranAdi;

  const ekranlar = document.querySelectorAll(".ekran");
  for (let i = 0; i < ekranlar.length; i += 1) {
    const ekran = ekranlar[i];
    const eslesiyor = ekran.id === "ekran-" + ekranAdi;
    ekran.classList.toggle("aktif", eslesiyor);
  }

  const butonlar = document.querySelectorAll(".menu-buton");
  for (let i = 0; i < butonlar.length; i += 1) {
    const buton = butonlar[i];
    const eslesiyor = buton.dataset.ekran === ekranAdi;
    buton.classList.toggle("aktif", eslesiyor);
  }

  durumuKaydet();
}

// Üst paneldeki para ve mama stoğu sayılarını günceller.
function ustBilgileriGuncelle() {
  const paraAlani = document.getElementById("para-degeri");
  const mamaAlani = document.getElementById("mama-degeri");
  const fiyatAlani = document.getElementById("mama-fiyat-etiketi");

  if (paraAlani) {
    paraAlani.textContent = String(oyunDurumu.para);
  }
  if (mamaAlani) {
    mamaAlani.textContent = String(oyunDurumu.mama);
  }
  if (fiyatAlani) {
    fiyatAlani.textContent = String(MAMA_FIYATI);
  }
}

// Sokak ekranındaki açlık değerini ve ilerleme çubuğunu günceller.
function aclikGosteriminiGuncelle() {
  const aclikAlani = document.getElementById("aclik-degeri");
  const aclikCubugu = document.getElementById("aclik-cubugu-ic");

  if (aclikAlani) {
    aclikAlani.textContent = oyunDurumu.aclik + " / 100";
  }
  if (aclikCubugu) {
    aclikCubugu.style.width = oyunDurumu.aclik + "%";
  }
}

// Tüm arayüz bileşenlerini güncel oyun durumuna göre yeniler.
function arayuzuGuncelle() {
  ustBilgileriGuncelle();
  aclikGosteriminiGuncelle();
  ekranDegistir(oyunDurumu.aktifEkran);
}

// Yeterli para varsa parayı azaltır ve mama stoğunu bir artırır.
function mamaAl() {
  if (oyunDurumu.para < MAMA_FIYATI) {
    mesajGoster("Yeterli paran yok!");
    return;
  }

  oyunDurumu.para -= MAMA_FIYATI;
  oyunDurumu.mama += 1;
  durumuKaydet();
  arayuzuGuncelle();
  mesajGoster("1 adet mama alındı.");
}

// Mama stoğu varsa stoğu azaltır ve kedinin açlığını düşürür.
function kediyiBesle() {
  if (oyunDurumu.mama <= 0) {
    mesajGoster("Mama stoğun yok! Marketten mama al.");
    return;
  }

  if (oyunDurumu.aclik <= 0) {
    mesajGoster("Kedi zaten tamamen tok.");
    return;
  }

  oyunDurumu.mama -= 1;
  oyunDurumu.aclik = sayiyiSinirla(oyunDurumu.aclik - BESLEME_AZALTMA, 0, 100);
  durumuKaydet();
  arayuzuGuncelle();
  mesajGoster("Kedi beslendi.");
}

// Kedinin açlık değerini zamanla yavaşça artırır.
function acligiArtir() {
  if (oyunDurumu.aclik >= 100) {
    return;
  }

  oyunDurumu.aclik = sayiyiSinirla(oyunDurumu.aclik + ZAMANLA_ARTIS, 0, 100);
  durumuKaydet();
  aclikGosteriminiGuncelle();
}

// Oyun durumunu başlangıç değerlerine döndürür ve kaydı günceller.
function oyunuSifirla() {
  oyunDurumu = varsayilanDurumOlustur();
  durumuKaydet();
  arayuzuGuncelle();
  mesajGoster("Oyun başlangıç durumuna sıfırlandı.");
}

// Menü butonuna tıklandığında ilgili ekrana geçiş yapar.
function menuTiklamasiniYonet(olay) {
  const secilenEkran = olay.currentTarget.dataset.ekran;
  ekranDegistir(secilenEkran);
}

// Sayfadaki menü ve oyun butonlarına tıklama olaylarını bağlar.
function olayDinleyicileriniBagla() {
  const menuButonlari = document.querySelectorAll(".menu-buton");
  for (let i = 0; i < menuButonlari.length; i += 1) {
    menuButonlari[i].addEventListener("click", menuTiklamasiniYonet);
  }

  const mamaAlButonu = document.getElementById("mama-al-buton");
  if (mamaAlButonu) {
    mamaAlButonu.addEventListener("click", mamaAl);
  }

  const besleButonu = document.getElementById("besle-buton");
  if (besleButonu) {
    besleButonu.addEventListener("click", kediyiBesle);
  }

  const sifirlaButonu = document.getElementById("sifirla-buton");
  if (sifirlaButonu) {
    sifirlaButonu.addEventListener("click", oyunuSifirla);
  }
}

// Açlık artışını sağlayan periyodik zamanlayıcıyı başlatır.
function zamanlayiciyiBaslat() {
  if (aclikZamanlayiciId !== null) {
    clearInterval(aclikZamanlayiciId);
  }
  aclikZamanlayiciId = setInterval(acligiArtir, ACLIK_ZAMANLAYICI_MS);
}

// Oyunu yükler, olayları bağlar, arayüzü çizer ve zamanlayıcıyı başlatır.
function oyunuBaslat() {
  oyunDurumu = durumuYukle();
  olayDinleyicileriniBagla();
  arayuzuGuncelle();
  zamanlayiciyiBaslat();
}

document.addEventListener("DOMContentLoaded", oyunuBaslat);
