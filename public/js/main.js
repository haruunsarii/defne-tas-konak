/**
 * main.js
 * Defne Taş Konak — Ana ES Modül giriş noktası.
 */

import { initNavigation } from './navigation.js';
import { initReveal } from './reveal.js';
import { initAccordion } from './accordion.js';
import { initReservation } from './reservation.js';

function bootstrap() {
  initNavigation();
  initReveal();
  initAccordion();
  initReservation();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
