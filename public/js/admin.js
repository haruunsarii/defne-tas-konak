/**
 * admin.js
 * Firebase Authentication destekli yönetim paneli: canlı rezervasyon listesi,
 * filtreleme, durum güncelleme ve iki adımlı kayıt silme.
 */

import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js';
import { auth, db } from './firebase.js';

const STATUS_LABELS = {
  beklemede: 'Beklemede',
  onaylandi: 'Onaylandı',
  iptal: 'İptal',
};

function formatDateTR(isoDate) {
  if (!isoDate || !isoDate.includes('-')) return isoDate || '—';
  const [y, m, d] = isoDate.split('-');
  return `${d}.${m}.${y}`;
}

function formatPriceTR(amount) {
  return `${new Intl.NumberFormat('tr-TR').format(amount || 0)} TL`;
}

function formatCreatedAt(timestamp) {
  if (!timestamp || typeof timestamp.toDate !== 'function') {
    return 'Şimdi';
  }
  return new Intl.DateTimeFormat('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(timestamp.toDate());
}

function mapAuthErrorTR(code) {
  switch (code) {
    case 'auth/invalid-email':
      return 'Geçerli bir e-posta adresi girin.';
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'E-posta adresi veya şifre hatalı.';
    case 'auth/user-disabled':
      return 'Bu yönetici hesabı devre dışı bırakılmış.';
    case 'auth/too-many-requests':
      return 'Çok fazla başarısız deneme yapıldı. Lütfen biraz sonra tekrar deneyin.';
    case 'auth/operation-not-allowed':
      return 'Firebase Console üzerinde E-posta/Şifre giriş yöntemi henüz etkinleştirilmemiş.';
    case 'auth/network-request-failed':
      return 'Ağ bağlantısı kurulamadı. İnternet bağlantınızı kontrol edin.';
    default:
      return 'Giriş yapılamadı. Bilgilerinizi kontrol edip tekrar deneyin.';
  }
}

function initAdmin() {
  // Header & Auth elements
  const userEmailBadge = document.querySelector('#admin-user-email');
  const logoutBtn = document.querySelector('#admin-logout-btn');
  const authLoadingView = document.querySelector('#admin-auth-loading');
  const loginView = document.querySelector('#admin-login-view');
  const loginForm = document.querySelector('#admin-login-form');
  const loginEmailInput = document.querySelector('#login-email');
  const loginPasswordInput = document.querySelector('#login-password');
  const loginSubmitBtn = document.querySelector('#login-submit');
  const loginErrorBox = document.querySelector('#login-error');

  // Unauthorized elements
  const unauthorizedView = document.querySelector('#admin-unauthorized-view');
  const unauthorizedEmailEl = document.querySelector('#unauthorized-email');
  const unauthorizedUidEl = document.querySelector('#unauthorized-uid');
  const retryAuthBtn = document.querySelector('#retry-auth-btn');
  const unauthorizedLogoutBtn = document.querySelector('#unauthorized-logout-btn');

  // Dashboard elements
  const dashboardView = document.querySelector('#admin-dashboard-view');
  const syncBadge = document.querySelector('#sync-status');
  const syncText = syncBadge ? syncBadge.querySelector('.sync-badge__text') : null;
  const kpiTotal = document.querySelector('#kpi-total');
  const kpiPending = document.querySelector('#kpi-pending');
  const kpiConfirmed = document.querySelector('#kpi-confirmed');
  const kpiRevenue = document.querySelector('#kpi-revenue');
  const filterButtons = document.querySelectorAll('[data-filter]');
  const searchInput = document.querySelector('#admin-search');
  const alertBox = document.querySelector('#admin-alert');
  const loadingBox = document.querySelector('#admin-loading');
  const emptyBox = document.querySelector('#admin-empty');
  const tableWrap = document.querySelector('#reservations-table-wrap');
  const tbody = document.querySelector('#reservations-tbody');

  if (!tbody || !loadingBox || !emptyBox || !tableWrap) return;

  let allReservations = [];
  let activeFilter = 'all';
  let searchTerm = '';
  let pendingDeleteId = null;
  let unsubscribeReservations = null;
  let activeUser = null;

  function showLoginError(message) {
    if (!loginErrorBox) return;
    if (!message) {
      loginErrorBox.hidden = true;
      loginErrorBox.textContent = '';
      return;
    }
    loginErrorBox.textContent = message;
    loginErrorBox.hidden = false;
  }

  function showAlert(message) {
    if (!alertBox) return;
    if (!message) {
      alertBox.hidden = true;
      alertBox.textContent = '';
      return;
    }
    alertBox.textContent = message;
    alertBox.hidden = false;
  }

  function setView(viewName) {
    if (authLoadingView) authLoadingView.hidden = viewName !== 'loading';
    if (loginView) loginView.hidden = viewName !== 'login';
    if (unauthorizedView) unauthorizedView.hidden = viewName !== 'unauthorized';
    if (dashboardView) dashboardView.hidden = viewName !== 'dashboard';
  }

  function stopListening() {
    if (typeof unsubscribeReservations === 'function') {
      unsubscribeReservations();
      unsubscribeReservations = null;
    }
  }

  function clearDashboardData() {
    allReservations = [];
    pendingDeleteId = null;
    tbody.innerHTML = '';
    tableWrap.hidden = true;
    emptyBox.hidden = true;
    loadingBox.hidden = false;
    showAlert('');
    if (kpiTotal) kpiTotal.textContent = '0';
    if (kpiPending) kpiPending.textContent = '0';
    if (kpiConfirmed) kpiConfirmed.textContent = '0';
    if (kpiRevenue) kpiRevenue.textContent = formatPriceTR(0);
    if (syncBadge && syncText) {
      syncBadge.classList.remove('is-live', 'is-error');
      syncText.textContent = 'Firestore bağlanıyor...';
    }
  }

  function updateKPIs() {
    const total = allReservations.length;
    const pending = allReservations.filter((r) => r.status === 'beklemede').length;
    const confirmedItems = allReservations.filter((r) => r.status === 'onaylandi');
    const revenue = confirmedItems.reduce((sum, r) => sum + (Number(r.estimatedTotal) || 0), 0);

    if (kpiTotal) kpiTotal.textContent = String(total);
    if (kpiPending) kpiPending.textContent = String(pending);
    if (kpiConfirmed) kpiConfirmed.textContent = String(confirmedItems.length);
    if (kpiRevenue) kpiRevenue.textContent = formatPriceTR(revenue);
  }

  function getFilteredList() {
    const q = searchTerm.trim().toLowerCase();
    return allReservations.filter((item) => {
      if (activeFilter !== 'all' && item.status !== activeFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [item.fullName, item.phone, item.email, item.roomName, item.note]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }

  function renderTable() {
    const list = getFilteredList();
    loadingBox.hidden = true;

    if (list.length === 0) {
      tableWrap.hidden = true;
      emptyBox.hidden = false;
      tbody.innerHTML = '';
      return;
    }

    emptyBox.hidden = true;
    tableWrap.hidden = false;
    tbody.innerHTML = '';

    list.forEach((item) => {
      const tr = document.createElement('tr');
      tr.dataset.id = item.id;

      // 1. Misafir
      const tdGuest = document.createElement('td');
      tdGuest.setAttribute('data-label', 'Misafir');

      const nameEl = document.createElement('span');
      nameEl.className = 'res-guest-name';
      nameEl.textContent = item.fullName || '—';

      const refEl = document.createElement('span');
      refEl.className = 'res-meta tabular';
      refEl.textContent = `#${item.id.slice(0, 8).toUpperCase()} · ${formatCreatedAt(item.createdAt)}`;

      tdGuest.append(nameEl, refEl);

      if (item.note) {
        const noteEl = document.createElement('p');
        noteEl.className = 'res-note';
        noteEl.textContent = item.note;
        tdGuest.append(noteEl);
      }

      // 2. İletişim
      const tdContact = document.createElement('td');
      tdContact.setAttribute('data-label', 'İletişim');

      const phoneEl = document.createElement('span');
      phoneEl.textContent = item.phone || '—';

      const emailEl = document.createElement('span');
      emailEl.className = 'res-meta';
      emailEl.textContent = item.email || '—';

      tdContact.append(phoneEl, emailEl);

      // 3. Oda ve Kişi
      const tdRoom = document.createElement('td');
      tdRoom.setAttribute('data-label', 'Oda ve Kişi');

      const roomEl = document.createElement('span');
      roomEl.textContent = item.roomName || item.roomType || '—';

      const guestsEl = document.createElement('span');
      guestsEl.className = 'res-meta tabular';
      guestsEl.textContent = `${item.guests || 1} kişi`;

      tdRoom.append(roomEl, guestsEl);

      // 4. Tarih Aralığı
      const tdDates = document.createElement('td');
      tdDates.setAttribute('data-label', 'Tarih Aralığı');

      const dateRangeEl = document.createElement('span');
      dateRangeEl.className = 'tabular';
      dateRangeEl.textContent = `${formatDateTR(item.checkin)} – ${formatDateTR(item.checkout)}`;

      const nightsEl = document.createElement('span');
      nightsEl.className = 'res-meta tabular';
      nightsEl.textContent = `${item.nights || 1} gece`;

      tdDates.append(dateRangeEl, nightsEl);

      // 5. Tutar
      const tdPrice = document.createElement('td');
      tdPrice.setAttribute('data-label', 'Tutar');

      const priceEl = document.createElement('span');
      priceEl.className = 'res-price tabular';
      priceEl.textContent = formatPriceTR(item.estimatedTotal);
      tdPrice.append(priceEl);

      // 6. Durum
      const tdStatus = document.createElement('td');
      tdStatus.setAttribute('data-label', 'Durum');

      const statusWrap = document.createElement('div');
      statusWrap.className = 'status-cell';

      const badge = document.createElement('span');
      const currentStatus = STATUS_LABELS[item.status] ? item.status : 'beklemede';
      badge.className = `status-badge status-badge--${currentStatus}`;
      badge.textContent = STATUS_LABELS[currentStatus];

      const select = document.createElement('select');
      select.className = 'status-select';
      select.setAttribute('aria-label', `${item.fullName || 'Misafir'} rezervasyon durumu`);

      Object.entries(STATUS_LABELS).forEach(([val, label]) => {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = label;
        opt.selected = val === currentStatus;
        select.append(opt);
      });

      select.addEventListener('change', async () => {
        const nextStatus = select.value;
        select.disabled = true;
        showAlert('');
        try {
          await updateDoc(doc(db, 'reservations', item.id), { status: nextStatus });
        } catch (err) {
          console.error('Durum güncelleme hatası:', err);
          select.value = currentStatus;
          showAlert('Durum güncellenemedi. Yetkinizi veya bağlantınızı kontrol edin.');
        } finally {
          select.disabled = false;
        }
      });

      statusWrap.append(badge, select);
      tdStatus.append(statusWrap);

      // 7. İşlem (2 adımlı silme)
      const tdAction = document.createElement('td');
      tdAction.setAttribute('data-label', 'İşlem');

      const actionWrap = document.createElement('div');
      actionWrap.className = 'row-actions';

      if (pendingDeleteId === item.id) {
        const confirmBtn = document.createElement('button');
        confirmBtn.type = 'button';
        confirmBtn.className = 'action-btn action-btn--confirm';
        confirmBtn.textContent = 'Onayla';
        confirmBtn.addEventListener('click', async () => {
          confirmBtn.disabled = true;
          showAlert('');
          try {
            await deleteDoc(doc(db, 'reservations', item.id));
            pendingDeleteId = null;
          } catch (err) {
            console.error('Silme hatası:', err);
            confirmBtn.disabled = false;
            showAlert('Kayıt silinemedi. Yetkinizi veya bağlantınızı kontrol edin.');
          }
        });

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'action-btn';
        cancelBtn.textContent = 'Vazgeç';
        cancelBtn.addEventListener('click', () => {
          pendingDeleteId = null;
          renderTable();
        });

        actionWrap.append(confirmBtn, cancelBtn);
      } else {
        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'action-btn action-btn--danger';
        deleteBtn.textContent = 'Sil';
        deleteBtn.setAttribute('aria-label', `${item.fullName || 'Kaydı'} sil`);
        deleteBtn.addEventListener('click', () => {
          pendingDeleteId = item.id;
          renderTable();
        });

        actionWrap.append(deleteBtn);
      }

      tdAction.append(actionWrap);
      tr.append(tdGuest, tdContact, tdRoom, tdDates, tdPrice, tdStatus, tdAction);
      tbody.append(tr);
    });
  }

  function startReservationsListener(user) {
    stopListening();
    clearDashboardData();
    setView('dashboard');

    const q = query(collection(db, 'reservations'), orderBy('createdAt', 'desc'));
    unsubscribeReservations = onSnapshot(
      q,
      (snapshot) => {
        allReservations = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        }));

        if (syncBadge && syncText) {
          syncBadge.classList.remove('is-error');
          syncBadge.classList.add('is-live');
          syncText.textContent = 'Canlı bağlantı etkin';
        }

        showAlert('');
        updateKPIs();
        renderTable();
      },
      (error) => {
        console.error('Firestore dinleme hatası:', error);
        loadingBox.hidden = true;

        if (error && error.code === 'permission-denied') {
          stopListening();
          clearDashboardData();
          if (unauthorizedEmailEl) unauthorizedEmailEl.textContent = user.email || 'Bu hesap';
          if (unauthorizedUidEl) unauthorizedUidEl.textContent = user.uid;
          setView('unauthorized');
          return;
        }

        if (syncBadge && syncText) {
          syncBadge.classList.remove('is-live');
          syncBadge.classList.add('is-error');
          syncText.textContent = 'Bağlantı hatası';
        }
        showAlert('Firestore verileri okunurken bir hata oluştu. Lütfen sayfayı yenileyin.');
      }
    );
  }

  async function handleSignOut() {
    stopListening();
    clearDashboardData();
    try {
      await signOut(auth);
    } catch (err) {
      console.error('Çıkış hatası:', err);
      showAlert('Oturum kapatılırken bir hata oluştu.');
    }
  }

  // Filtre butonları
  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.getAttribute('data-filter') || 'all';
      filterButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      renderTable();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      searchTerm = searchInput.value;
      renderTable();
    });
  }

  // Giriş formu
  if (loginForm && loginEmailInput && loginPasswordInput && loginSubmitBtn) {
    loginForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      showLoginError('');

      const email = loginEmailInput.value.trim();
      const password = loginPasswordInput.value;

      if (!email || !password) {
        showLoginError('Lütfen e-posta adresinizi ve şifrenizi girin.');
        return;
      }

      loginSubmitBtn.disabled = true;
      const defaultLabel = loginSubmitBtn.textContent;
      loginSubmitBtn.textContent = 'Giriş yapılıyor...';

      try {
        await signInWithEmailAndPassword(auth, email, password);
        loginPasswordInput.value = '';
      } catch (err) {
        console.error('Giriş hatası:', err);
        showLoginError(mapAuthErrorTR(err?.code));
      } finally {
        loginSubmitBtn.disabled = false;
        loginSubmitBtn.textContent = defaultLabel;
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', handleSignOut);
  }

  if (unauthorizedLogoutBtn) {
    unauthorizedLogoutBtn.addEventListener('click', handleSignOut);
  }

  if (retryAuthBtn) {
    retryAuthBtn.addEventListener('click', async () => {
      if (!activeUser) return;
      try {
        await activeUser.getIdToken(true);
      } catch (err) {
        console.error('Token yenileme hatası:', err);
      }
      startReservationsListener(activeUser);
    });
  }

  // Oturum durumu dinleyicisi
  onAuthStateChanged(auth, (user) => {
    activeUser = user;
    showLoginError('');

    if (user) {
      if (userEmailBadge) {
        userEmailBadge.textContent = user.email || '';
        userEmailBadge.hidden = !user.email;
      }
      if (logoutBtn) logoutBtn.hidden = false;
      startReservationsListener(user);
    } else {
      stopListening();
      clearDashboardData();
      if (userEmailBadge) {
        userEmailBadge.textContent = '';
        userEmailBadge.hidden = true;
      }
      if (logoutBtn) logoutBtn.hidden = true;
      setView('login');
      if (loginEmailInput) loginEmailInput.focus();
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAdmin);
} else {
  initAdmin();
}
