import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../services/notification_service.dart';
import '../theme/apple_theme.dart';

class ScheduleScreen extends StatefulWidget {
  final ApiService api;
  final List<Map<String, dynamic>> appointments;
  final Future<void> Function() onRefresh;
  final ValueChanged<String> onNotify;

  const ScheduleScreen({
    super.key,
    required this.api,
    required this.appointments,
    required this.onRefresh,
    required this.onNotify,
  });

  @override
  State<ScheduleScreen> createState() => _ScheduleScreenState();
}

class _ScheduleScreenState extends State<ScheduleScreen> {
  String _filter = 'all';

  Color _statusColor(String s) {
    switch (s) {
      case 'confirmed':
        return AppleColors.systemGreen;
      case 'completed':
        return AppleColors.systemBlue;
      case 'cancelled':
        return AppleColors.systemRed;
      default:
        return AppleColors.systemOrange;
    }
  }

  void _openCreateSheet() {
    final nameCtrl = TextEditingController();
    final phoneCtrl = TextEditingController(text: '+91');
    final locCtrl = TextEditingController();
    final serviceCtrl = TextEditingController();
    String selectedDate = 'Today';
    String selectedTime = '10:00 AM';
    List<String> availableSlots = ['10:00 AM', '12:00 PM', '02:30 PM', '04:30 PM', '06:00 PM'];

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppleColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => Padding(
          padding: EdgeInsets.fromLTRB(20, 14, 20, MediaQuery.of(ctx).viewInsets.bottom + 24),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Center(
                  child: Container(
                    width: 36,
                    height: 4,
                    decoration: BoxDecoration(
                      color: AppleColors.separator,
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                const Text(
                  'Schedule Visit',
                  style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 14),
                CupertinoTextField(controller: nameCtrl, placeholder: 'Customer Name'),
                const SizedBox(height: 10),
                CupertinoTextField(
                  controller: phoneCtrl,
                  keyboardType: TextInputType.phone,
                  placeholder: 'Phone (+91...)',
                ),
                const SizedBox(height: 10),
                CupertinoTextField(controller: locCtrl, placeholder: 'Area (Downtown, Main Street...)'),
                const SizedBox(height: 10),
                CupertinoTextField(controller: serviceCtrl, placeholder: 'Service Needed'),
                const SizedBox(height: 14),
                CupertinoSlidingSegmentedControl<String>(
                  groupValue: selectedDate,
                  children: const {
                    'Today': Padding(padding: EdgeInsets.symmetric(horizontal: 12), child: Text('Today')),
                    'Tomorrow': Padding(padding: EdgeInsets.symmetric(horizontal: 12), child: Text('Tomorrow')),
                  },
                  onValueChanged: (val) async {
                    if (val == null) return;
                    setSheetState(() => selectedDate = val);
                    try {
                      final res = await widget.api.getAppointmentSlots(val);
                      final avail = List<String>.from(res['available'] ?? []);
                      setSheetState(() {
                        availableSlots = avail;
                        if (avail.isNotEmpty) selectedTime = avail.first;
                      });
                    } catch (_) {}
                  },
                ),
                const SizedBox(height: 12),
                const Text(
                  'OPEN TIME SLOTS',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: AppleColors.labelSecondary,
                  ),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: availableSlots.map((slot) {
                    final active = selectedTime == slot;
                    return ChoiceChip(
                      label: Text(slot),
                      selected: active,
                      onSelected: (_) => setSheetState(() => selectedTime = slot),
                    );
                  }).toList(),
                ),
                const SizedBox(height: 18),
                SizedBox(
                  width: double.infinity,
                  child: CupertinoButton.filled(
                    onPressed: () async {
                      if (nameCtrl.text.trim().isEmpty || phoneCtrl.text.trim().isEmpty) {
                        widget.onNotify('Please enter customer name and phone');
                        return;
                      }
                      try {
                        await widget.api.createAppointment({
                          'customer_name': nameCtrl.text.trim(),
                          'phone': phoneCtrl.text.trim(),
                          'visit_type': 'site_visit',
                          'location': locCtrl.text.trim(),
                          'service_needed': serviceCtrl.text.trim(),
                          'scheduled_date': selectedDate,
                          'scheduled_time': selectedTime,
                          'notes': '',
                        });
                        if (ctx.mounted) Navigator.pop(ctx);
                        await widget.onRefresh();
                        await NotificationService.showScheduleAlert(
                          id: DateTime.now().millisecondsSinceEpoch & 0x7fffffff,
                          title: 'Visit Scheduled: ${nameCtrl.text.trim()}',
                          body: '$selectedDate at $selectedTime · ${locCtrl.text.trim()}',
                        );
                        widget.onNotify('Appointment scheduled');
                      } catch (e) {
                        widget.onNotify(e.toString().replaceFirst('Exception: ', ''));
                      }
                    },
                    child: const Text('Save & Notify'),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  void _openActionsSheet(Map<String, dynamic> appt) {
    final id = appt['id'] as int;
    showCupertinoModalPopup(
      context: context,
      builder: (ctx) => CupertinoActionSheet(
        title: Text((appt['customer_name'] ?? appt['phone'] ?? 'Visit').toString()),
        message: Text('${appt['scheduled_date'] ?? 'TBD'} · ${appt['scheduled_time'] ?? ''}'),
        actions: [
          CupertinoActionSheetAction(
            onPressed: () async {
              Navigator.pop(ctx);
              await widget.api.updateAppointmentStatus(id, 'confirmed');
              await widget.onRefresh();
              widget.onNotify('Visit confirmed');
            },
            child: const Text('Mark Confirmed'),
          ),
          CupertinoActionSheetAction(
            onPressed: () async {
              Navigator.pop(ctx);
              await widget.api.updateAppointmentStatus(id, 'completed');
              await widget.onRefresh();
              widget.onNotify('Visit marked completed');
            },
            child: const Text('Mark Completed'),
          ),
          CupertinoActionSheetAction(
            onPressed: () async {
              Navigator.pop(ctx);
              await NotificationService.showScheduleAlert(
                id: id,
                title: 'Reminder: ${appt['customer_name'] ?? 'Client'}',
                body: '${appt['scheduled_date'] ?? ''} ${appt['scheduled_time'] ?? ''} · ${appt['location'] ?? ''}'.trim(),
              );
              widget.onNotify('Notification reminder sent');
            },
            child: const Text('Send Notification Reminder'),
          ),
          CupertinoActionSheetAction(
            isDestructiveAction: true,
            onPressed: () async {
              Navigator.pop(ctx);
              await widget.api.deleteAppointment(id);
              await widget.onRefresh();
              widget.onNotify('Appointment deleted');
            },
            child: const Text('Delete Appointment'),
          ),
        ],
        cancelButton: CupertinoActionSheetAction(
          onPressed: () => Navigator.pop(ctx),
          child: const Text('Cancel'),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final filtered = widget.appointments
        .where((a) => _filter == 'all' || a['status'] == _filter)
        .toList();

    return CustomScrollView(
      physics: const BouncingScrollPhysics(parent: AlwaysScrollableScrollPhysics()),
      slivers: [
        CupertinoSliverRefreshControl(onRefresh: widget.onRefresh),
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 110),
          sliver: SliverList(
            delegate: SliverChildListDelegate([
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'Schedule',
                    style: TextStyle(
                      fontSize: 32,
                      fontWeight: FontWeight.w700,
                      letterSpacing: -0.6,
                      color: AppleColors.labelPrimary,
                    ),
                  ),
                  CupertinoButton(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                    color: AppleColors.systemBlue,
                    borderRadius: BorderRadius.circular(999),
                    onPressed: _openCreateSheet,
                    child: const Text('+ New Visit', style: TextStyle(fontSize: 13, color: Colors.white)),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              CupertinoSlidingSegmentedControl<String>(
                groupValue: _filter,
                children: const {
                  'all': Padding(padding: EdgeInsets.symmetric(horizontal: 6), child: Text('All', style: TextStyle(fontSize: 12))),
                  'pending': Padding(padding: EdgeInsets.symmetric(horizontal: 6), child: Text('Pending', style: TextStyle(fontSize: 12))),
                  'confirmed': Padding(padding: EdgeInsets.symmetric(horizontal: 6), child: Text('Confirmed', style: TextStyle(fontSize: 12))),
                  'completed': Padding(padding: EdgeInsets.symmetric(horizontal: 6), child: Text('Done', style: TextStyle(fontSize: 12))),
                },
                onValueChanged: (v) {
                  if (v != null) setState(() => _filter = v);
                },
              ),
              const SizedBox(height: 16),
              if (filtered.isEmpty)
                const AppleGroupedCard(
                  child: Padding(
                    padding: EdgeInsets.symmetric(vertical: 28),
                    child: Center(
                      child: Text(
                        'No scheduled appointments.',
                        style: TextStyle(fontSize: 15, color: AppleColors.labelSecondary),
                      ),
                    ),
                  ),
                )
              else
                AppleGroupedCard(
                  padding: EdgeInsets.zero,
                  child: Column(
                    children: [
                      for (int i = 0; i < filtered.length; i++) ...[
                        if (i > 0)
                          const Divider(height: 1, indent: 16, color: AppleColors.subtle),
                        ListTile(
                          onTap: () => _openActionsSheet(filtered[i]),
                          title: Text(
                            (filtered[i]['customer_name'] ?? filtered[i]['phone'] ?? 'Client').toString(),
                            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                          ),
                          subtitle: Text(
                            '${filtered[i]['scheduled_date'] ?? 'TBD'} ${filtered[i]['scheduled_time'] ?? ''} · ${filtered[i]['location'] ?? ''}\n${filtered[i]['service_needed'] ?? ''}'
                                .trim(),
                            style: const TextStyle(fontSize: 13, color: AppleColors.labelSecondary),
                          ),
                          isThreeLine: (filtered[i]['service_needed'] ?? '').toString().isNotEmpty,
                          trailing: ApplePillBadge(
                            text: (filtered[i]['status'] ?? 'pending').toString().toUpperCase(),
                            color: _statusColor((filtered[i]['status'] ?? 'pending').toString()),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
            ]),
          ),
        ),
      ],
    );
  }
}
