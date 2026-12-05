import 'package:shared_preferences/shared_preferences.dart';

class StorageService {
  static const String defaultBackendPlaceholder = 'https://your-backend-url.trycloudflare.com';
  static const _keyBackendUrl = 'backend_url';
  static const _keyAdminToken = 'admin_token';
  static const _keyNotificationsEnabled = 'notifications_enabled';
  static const _keySeenAppts = 'seen_appointment_ids';

  static Future<String> getBackendUrl() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_keyBackendUrl) ?? defaultBackendPlaceholder;
  }

  static Future<void> setBackendUrl(String url) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_keyBackendUrl, url.trim().replaceAll(RegExp(r'/+$'), ''));
  }

  static Future<String> getAdminToken() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_keyAdminToken) ?? '';
  }

  static Future<void> setAdminToken(String token) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_keyAdminToken, token.trim());
  }

  static bool isPlaceholder(String url) {
    final clean = url.trim();
    return clean.isEmpty || clean == defaultBackendPlaceholder || clean.contains('your-backend-url');
  }

  static Future<bool> getNotificationsEnabled() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getBool(_keyNotificationsEnabled) ?? true;
  }

  static Future<void> setNotificationsEnabled(bool enabled) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_keyNotificationsEnabled, enabled);
  }

  static Future<Set<String>> getSeenAppointmentIds() async {
    final prefs = await SharedPreferences.getInstance();
    return (prefs.getStringList(_keySeenAppts) ?? []).toSet();
  }

  static Future<void> addSeenAppointmentIds(Iterable<String> ids) async {
    final prefs = await SharedPreferences.getInstance();
    final existing = (prefs.getStringList(_keySeenAppts) ?? []).toSet();
    existing.addAll(ids);
    await prefs.setStringList(_keySeenAppts, existing.toList());
  }
}
