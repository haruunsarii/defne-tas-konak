/**
 * reservation.js
 * Oda seçimi entegrasyonu, istemci taraflı erişilebilir form doğrulama ve Cloud Firestore kaydı.
 */

import {
  collection,
  addDoc,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js';
import { db } from './firebase.js';

const ROOMS = {
  'tas-oda': {
    name: 'Taş Odalar',
    maxGuests: 2,
    nightlyRate: 7500,
  },
  'bahce-odasi': {
    name: 'Bahçe Odası',
    maxGuests: 3,
    nightlyRate: 9500,
  },
  'konak-suiti': {
    name: 'Konak Süiti',
    maxGuests: 4,
    nightlyRate: 14000,
  },
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function toISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00`);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

function formatDateTR(isoDate) {
  const [y, m, d] = isoDate.split('-');
  return `${d}.${m}.${y}`;
}

function formatPriceTR(amount) {
  return `${new Intl.NumberFormat('tr-TR').format(amount)} TL`;
}

export function initReservation() {
  const form = document.querySelector('#reservation-form');
  const nameInput = document.querySelector('#guest-name');
  const phoneInput = document.querySelector('#guest-phone');
  const emailInput = document.querySelector('#guest-email');
  const noteInput = document.querySelector('#guest-note');
  const checkinInput = document.querySelector('#checkin');
  const checkoutInput = document.querySelector('#checkout');
  const guestsSelect = document.querySelector('#guests');
  const roomSelect = document.querySelector('#room-type');
  const submitButton = form ? form.querySelector('button[type="submit"]') : null;
  const feedbackBox = document.querySelector('#reservation-feedback');
  const roomButtons = document.querySelectorAll('[data-select-room]');
  const reservationSection = document.querySelector('#rezervasyon');

  if (
    !form ||
    !nameInput ||
    !phoneInput ||
    !emailInput ||
    !checkinInput ||
    !checkoutInput ||
    !guestsSelect ||
    !roomSelect ||
    !feedbackBox
  ) {
    return;
  }

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const todayISO = toISODate(new Date());
  checkinInput.min = todayISO;
  checkoutInput.min = addDays(todayISO, 1);

  checkinInput.addEventListener('change', () => {
    if (checkinInput.value) {
      const nextMin = addDays(checkinInput.value, 1);
      checkoutInput.min = nextMin;
      if (checkoutInput.value && checkoutInput.value <= checkinInput.value) {
        checkoutInput.value = '';
      }
    }
  });

  function setFieldError(field, errorId, message) {
    const errorEl = document.getElementById(errorId);
    if (message) {
      field.classList.add('is-invalid');
      field.setAttribute('aria-invalid', 'true');
      if (errorEl) errorEl.textContent = message;
    } else {
      field.classList.remove('is-invalid');
      field.removeAttribute('aria-invalid');
      if (errorEl) errorEl.textContent = '';
    }
  }

  function clearAllErrors() {
    setFieldError(nameInput, 'guest-name-error', '');
    setFieldError(phoneInput, 'guest-phone-error', '');
    setFieldError(emailInput, 'guest-email-error', '');
    if (noteInput) setFieldError(noteInput, 'guest-note-error', '');
    setFieldError(checkinInput, 'checkin-error', '');
    setFieldError(checkoutInput, 'checkout-error', '');
    setFieldError(guestsSelect, 'guests-error', '');
    setFieldError(roomSelect, 'room-error', '');
  }

  // "Bu Odayı Seç" butonları
  roomButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const roomKey = btn.getAttribute('data-select-room');
      if (!roomKey || !ROOMS[roomKey]) return;

      roomSelect.value = roomKey;
      clearAllErrors();
      feedbackBox.hidden = true;
      feedbackBox.classList.remove('form-feedback--error');
      feedbackBox.innerHTML = '';

      roomSelect.classList.add('is-highlighted');
      window.setTimeout(() => {
        roomSelect.classList.remove('is-highlighted');
      }, 1500);

      if (reservationSection) {
        reservationSection.scrollIntoView({
          behavior: prefersReducedMotion.matches ? 'auto' : 'smooth',
          block: 'start',
        });
      }

      window.setTimeout(
        () => {
          nameInput.focus({ preventScroll: true });
        },
        prefersReducedMotion.matches ? 50 : 450
      );
    });
  });

  // Form doğrulama ve Cloud Firestore kaydı
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearAllErrors();
    feedbackBox.hidden = true;
    feedbackBox.classList.remove('form-feedback--error');
    feedbackBox.innerHTML = '';

    let firstInvalid = null;
    const fullName = nameInput.value.trim();
    const phone = phoneInput.value.trim();
    const email = emailInput.value.trim();
    const note = noteInput ? noteInput.value.trim() : '';
    const checkinVal = checkinInput.value.trim();
    const checkoutVal = checkoutInput.value.trim();
    const guestsVal = Number.parseInt(guestsSelect.value, 10);
    const roomVal = roomSelect.value;

    if (fullName.length < 2 || fullName.length > 100) {
      setFieldError(nameInput, 'guest-name-error', 'Lütfen adınızı ve soyadınızı yazın (en az 2 karakter).');
      firstInvalid = firstInvalid || nameInput;
    }

    if (phone.length < 7 || phone.length > 30) {
      setFieldError(phoneInput, 'guest-phone-error', 'Lütfen geçerli bir telefon numarası yazın.');
      firstInvalid = firstInvalid || phoneInput;
    }

    if (!EMAIL_PATTERN.test(email) || email.length > 120) {
      setFieldError(emailInput, 'guest-email-error', 'Lütfen geçerli bir e-posta adresi yazın.');
      firstInvalid = firstInvalid || emailInput;
    }

    if (noteInput && note.length > 400) {
      setFieldError(noteInput, 'guest-note-error', 'Not alanı en fazla 400 karakter olabilir.');
      firstInvalid = firstInvalid || noteInput;
    }

    if (!checkinVal) {
      setFieldError(checkinInput, 'checkin-error', 'Lütfen giriş tarihini seçin.');
      firstInvalid = firstInvalid || checkinInput;
    } else if (checkinVal < todayISO) {
      setFieldError(checkinInput, 'checkin-error', 'Giriş tarihi bugünden önce olamaz.');
      firstInvalid = firstInvalid || checkinInput;
    }

    if (!checkoutVal) {
      setFieldError(checkoutInput, 'checkout-error', 'Lütfen çıkış tarihini seçin.');
      firstInvalid = firstInvalid || checkoutInput;
    } else if (checkinVal && checkoutVal <= checkinVal) {
      setFieldError(
        checkoutInput,
        'checkout-error',
        'Çıkış tarihi giriş tarihinden sonraki bir gün olmalıdır.'
      );
      firstInvalid = firstInvalid || checkoutInput;
    }

    if (!roomVal || !ROOMS[roomVal]) {
      setFieldError(roomSelect, 'room-error', 'Lütfen bir oda kategorisi seçin.');
      firstInvalid = firstInvalid || roomSelect;
    }

    if (!guestsSelect.value || Number.isNaN(guestsVal) || guestsVal < 1) {
      setFieldError(guestsSelect, 'guests-error', 'Lütfen kişi sayısını seçin.');
      firstInvalid = firstInvalid || guestsSelect;
    } else if (roomVal && ROOMS[roomVal] && guestsVal > ROOMS[roomVal].maxGuests) {
      setFieldError(
        guestsSelect,
        'guests-error',
        `${ROOMS[roomVal].name} en fazla ${ROOMS[roomVal].maxGuests} kişi kapasitelidir.`
      );
      firstInvalid = firstInvalid || guestsSelect;
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const selectedRoom = ROOMS[roomVal];
    const start = new Date(`${checkinVal}T00:00:00`);
    const end = new Date(`${checkoutVal}T00:00:00`);
    const nights = Math.max(1, Math.round((end - start) / (1000 * 60 * 60 * 24)));

    if (nights > 60) {
      setFieldError(checkoutInput, 'checkout-error', 'Tek seferde en fazla 60 gecelik talep oluşturulabilir.');
      checkoutInput.focus();
      return;
    }

    const estimatedTotal = nights * selectedRoom.nightlyRate;
    const originalButtonLabel = submitButton ? submitButton.textContent : '';

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = 'Kaydediliyor...';
    }

    try {
      const docRef = await addDoc(collection(db, 'reservations'), {
        fullName,
        phone,
        email,
        checkin: checkinVal,
        checkout: checkoutVal,
        guests: guestsVal,
        roomType: roomVal,
        roomName: selectedRoom.name,
        nights,
        estimatedTotal,
        note,
        status: 'beklemede',
        createdAt: serverTimestamp(),
      });

      const refCode = docRef.id.slice(0, 8).toUpperCase();

      const title = document.createElement('p');
      title.className = 'form-feedback__title';
      title.textContent = `Rezervasyon Talebiniz Kaydedildi (Ref: #${refCode})`;

      const summary = document.createElement('p');
      summary.textContent =
        `${fullName} adına ${selectedRoom.name} için ${formatDateTR(checkinVal)} – ${formatDateTR(checkoutVal)} ` +
        `(${nights} gece, ${guestsVal} kişi) talebi alındı. Tahmini konaklama tutarı: ${formatPriceTR(estimatedTotal)}.`;

      const actions = document.createElement('div');
      actions.className = 'form-feedback__actions';

      const adminLink = document.createElement('a');
      adminLink.href = './admin.html';
      adminLink.className = 'link';
      adminLink.textContent = 'Yönetim Panelinde Görüntüle';

      actions.append(adminLink);

      const notice = document.createElement('p');
      notice.className = 'form-feedback__meta';
      notice.textContent = 'Talebiniz Firebase Cloud Firestore veritabanına kaydedildi. Ödeme işlemi yapılmaz.';

      feedbackBox.append(title, summary, actions, notice);
      feedbackBox.hidden = false;

      form.reset();
      checkoutInput.min = addDays(todayISO, 1);
    } catch (error) {
      console.error('Firestore rezervasyon kayıt hatası:', error);
      feedbackBox.classList.add('form-feedback--error');

      const title = document.createElement('p');
      title.className = 'form-feedback__title';
      title.textContent = 'Kayıt sırasında bir hata oluştu';

      const message = document.createElement('p');
      message.textContent =
        'Talebiniz şu anda veritabanına kaydedilemedi. Lütfen internet bağlantınızı kontrol edip yeniden deneyin.';

      feedbackBox.append(title, message);
      feedbackBox.hidden = false;
    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = originalButtonLabel;
      }
    }
  });
}
