import 'dart:convert';
import 'package:http/http.dart' as http;
import 'storage_service.dart';

class ApiService {
  Future<String> _base() async => StorageService.getBackendUrl();

  Future<Map<String, String>> _headers({bool jsonBody = false}) async {
    final headers = <String, String>{
      'ngrok-skip-browser-warning': 'true',
    };
    if (jsonBody) {
      headers['Content-Type'] = 'application/json';
    }
    final token = await StorageService.getAdminToken();
    if (token.isNotEmpty) {
      headers['Authorization'] = 'Bearer $token';
    }
    return headers;
  }

  Future<dynamic> _get(String path) async {
    final base = await _base();
    if (StorageService.isPlaceholder(base)) {
      throw Exception('Set your Backend URL in Settings first.');
    }
    final res = await http
        .get(Uri.parse('$base$path'), headers: await _headers())
        .timeout(const Duration(seconds: 12));
    if (res.statusCode >= 400) {
      throw Exception(_extractError(res));
    }
    return jsonDecode(res.body);
  }

  Future<dynamic> _send(String method, String path, [Map<String, dynamic>? body]) async {
    final base = await _base();
    if (StorageService.isPlaceholder(base)) {
      throw Exception('Set your Backend URL in Settings first.');
    }
    final uri = Uri.parse('$base$path');
    final headers = await _headers(jsonBody: true);
    final encoded = body != null ? jsonEncode(body) : null;

    late http.Response res;
    if (method == 'POST') {
      res = await http.post(uri, headers: headers, body: encoded).timeout(const Duration(seconds: 15));
    } else if (method == 'PATCH') {
      res = await http.patch(uri, headers: headers, body: encoded).timeout(const Duration(seconds: 15));
    } else if (method == 'DELETE') {
      res = await http.delete(uri, headers: headers).timeout(const Duration(seconds: 15));
    } else {
      throw ArgumentError('Unsupported method $method');
    }
    if (res.statusCode >= 400) {
      throw Exception(_extractError(res));
    }
    return jsonDecode(res.body);
  }

  String _extractError(http.Response res) {
    try {
      final decoded = jsonDecode(res.body);
      if (decoded is Map && decoded['detail'] != null) {
        return decoded['detail'].toString();
      }
    } catch (_) {}
    return 'HTTP ${res.statusCode}';
  }

  Future<bool> testConnection(String url) async {
    final clean = url.trim().replaceAll(RegExp(r'/+$'), '');
    final res = await http
        .get(Uri.parse('$clean/health'), headers: await _headers())
        .timeout(const Duration(seconds: 8));
    if (res.statusCode != 200) return false;
    final data = jsonDecode(res.body);
    return data is Map && data['status'] == 'ok';
  }

  Future<Map<String, dynamic>> getOverview() async =>
      Map<String, dynamic>.from(await _get('/api/admin/overview') as Map);

  Future<Map<String, dynamic>> getBusinesses() async =>
      Map<String, dynamic>.from(await _get('/api/admin/businesses') as Map);

  Future<void> setActiveBusiness(String bizId) async =>
      await _send('POST', '/api/admin/businesses/active', {'business_id': bizId});

  Future<List<Map<String, dynamic>>> getChats() async =>
      List<Map<String, dynamic>>.from((await _get('/api/admin/chats') as List).map((e) => Map<String, dynamic>.from(e)));

  Future<List<Map<String, dynamic>>> getMessages(String chatId) async => List<Map<String, dynamic>>.from(
      (await _get('/api/admin/chats/${Uri.encodeComponent(chatId)}/messages') as List)
          .map((e) => Map<String, dynamic>.from(e)));

  Future<void> setTakeover(String chatId, bool aiEnabled) async =>
      await _send('POST', '/api/admin/chats/${Uri.encodeComponent(chatId)}/takeover', {'ai_enabled': aiEnabled});

  Future<void> sendManualMessage(String chatId, String text) async =>
      await _send('POST', '/api/admin/chats/${Uri.encodeComponent(chatId)}/send', {'text': text});

  Future<List<Map<String, dynamic>>> getLeads() async =>
      List<Map<String, dynamic>>.from((await _get('/api/admin/leads') as List).map((e) => Map<String, dynamic>.from(e)));

  Future<void> updateLeadStatus(String chatId, String status) async =>
      await _send('PATCH', '/api/admin/leads/${Uri.encodeComponent(chatId)}', {'status': status});

  Future<void> sendLeadFollowup(String chatId) async =>
      await _send('POST', '/api/admin/leads/${Uri.encodeComponent(chatId)}/followup');

  Future<Map<String, dynamic>> sendQuotePdf({
    required String chatId,
    required String customerName,
    required String phone,
    required String service,
    required double areaSqft,
    required double ratePerSqft,
  }) async {
    final res = await _send('POST', '/api/admin/quotes/send', {
      'chat_id': chatId,
      'customer_name': customerName,
      'phone': phone,
      'service': service,
      'area_sqft': areaSqft,
      'rate_per_sqft': ratePerSqft,
    });
    return Map<String, dynamic>.from(res as Map);
  }

  Future<List<Map<String, dynamic>>> getAppointments() async => List<Map<String, dynamic>>.from(
      (await _get('/api/admin/appointments') as List).map((e) => Map<String, dynamic>.from(e)));

  Future<Map<String, dynamic>> getAppointmentSlots(String date) async =>
      Map<String, dynamic>.from(await _get('/api/admin/appointments/slots?date=${Uri.encodeComponent(date)}') as Map);

  Future<void> createAppointment(Map<String, dynamic> body) async =>
      await _send('POST', '/api/admin/appointments', body);

  Future<void> updateAppointmentStatus(int id, String status) async =>
      await _send('PATCH', '/api/admin/appointments/$id', {'status': status});

  Future<void> deleteAppointment(int id) async => await _send('DELETE', '/api/admin/appointments/$id');

  Future<Map<String, dynamic>> getWhitelist() async =>
      Map<String, dynamic>.from(await _get('/api/admin/whitelist') as Map);

  Future<void> toggleWhitelist(bool enabled) async =>
      await _send('POST', '/api/admin/whitelist/toggle', {'enabled': enabled});

  Future<void> addWhitelistNumber(String phone, String label) async =>
      await _send('POST', '/api/admin/whitelist', {'phone': phone, 'label': label});

  Future<void> removeWhitelistNumber(int id) async => await _send('DELETE', '/api/admin/whitelist/$id');
}
