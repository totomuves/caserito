// Medición (web): reenvía al script /medicion.js, que solo mide si la persona aceptó.
import { Platform } from 'react-native';
export function medir(nombre, datos) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.dropperMedir) return;
  try { window.dropperMedir(nombre, datos || {}); } catch (e) { /* nada */ }
}
