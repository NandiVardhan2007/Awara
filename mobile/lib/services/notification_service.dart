import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'storage_service.dart';

class NotificationService {
  static final FlutterLocalNotificationsPlugin _plugin = FlutterLocalNotificationsPlugin();
  static bool _initialized = false;

  static Future<void> init() async {
    if (_initialized) return;
    const androidInit = AndroidInitializationSettings('@mipmap/ic_launcher');
    const settings = InitializationSettings(android: androidInit);
    await _plugin.initialize(settings: settings);

    final androidImpl =
        _plugin.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>();
    await androidImpl?.requestNotificationsPermission();
    _initialized = true;
  }

  static Future<void> showScheduleAlert({
    required int id,
    required String title,
    required String body,
  }) async {
    await init();
    const androidDetails = AndroidNotificationDetails(
      'awara_schedules',
      'Scheduled Visits & Events',
      channelDescription: 'Alerts for new or upcoming showroom & site visit appointments',
      importance: Importance.high,
      priority: Priority.high,
    );
    await _plugin.show(
      id: id,
      title: title,
      body: body,
      notificationDetails: const NotificationDetails(android: androidDetails),
    );
  }

  static Future<void> checkAndNotifyNewSchedules(List<Map<String, dynamic>> appointments) async {
    final enabled = await StorageService.getNotificationsEnabled();
    if (!enabled) return;

    final seen = await StorageService.getSeenAppointmentIds();
    final newlySeen = <String>[];

    for (final appt in appointments) {
      final status = (appt['status'] ?? '').toString();
      if (status != 'pending' && status != 'confirmed') continue;
      final idStr = '${appt['id']}_$status';
      if (!seen.contains(idStr)) {
        newlySeen.add(idStr);
        final customer = (appt['customer_name'] ?? appt['phone'] ?? 'Customer').toString();
        final date = (appt['scheduled_date'] ?? 'Upcoming').toString();
        final time = (appt['scheduled_time'] ?? '').toString();
        final area = (appt['location'] ?? '').toString();
        await showScheduleAlert(
          id: (appt['id'] is int ? appt['id'] as int : idStr.hashCode) & 0x7fffffff,
          title: status == 'confirmed' ? 'Confirmed Visit: $customer' : 'New Site Visit Request',
          body: '$date ${time.isNotEmpty ? "at $time" : ""}${area.isNotEmpty ? " · $area" : ""}'.trim(),
        );
      }
    }

    if (newlySeen.isNotEmpty) {
      await StorageService.addSeenAppointmentIds(newlySeen);
    }
  }
}
