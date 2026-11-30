import Constants from 'expo-constants';

/**
 * Adresse de l'API Laravel.
 * Ordre de priorité : variable EXPO_PUBLIC_API_URL, puis `extra.apiUrl` dans app.json.
 * Sur un téléphone, 127.0.0.1 désigne le téléphone lui-même : utilisez l'IP de
 * l'ordinateur sur le réseau local (ex. http://192.168.1.20:8000/api) ou l'URL de production.
 */
export const API_URL: string =
  process.env.EXPO_PUBLIC_API_URL ??
  (Constants.expoConfig?.extra?.apiUrl as string | undefined) ??
  'http://127.0.0.1:8000/api';
