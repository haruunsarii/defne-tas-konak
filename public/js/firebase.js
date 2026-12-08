/**
 * firebase.js
 * Defne Taş Konak — Firebase Modular Web SDK (v11) başlatma modülü.
 */

import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';

export const projectId = 'defne-tas-konak-db001';

const firebaseConfig = {
  apiKey: 'AIzaSyCcOFexmu3kjnswexN476yKn5eHsVZ5gMk',
  authDomain: 'defne-tas-konak-db001.firebaseapp.com',
  projectId: 'defne-tas-konak-db001',
  storageBucket: 'defne-tas-konak-db001.firebasestorage.app',
  messagingSenderId: '824631073575',
  appId: '1:824631073575:web:ff942ac391b2fd191b2702',
  measurementId: 'G-FVVX1GYBYG',
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
