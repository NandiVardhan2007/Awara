import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../services/notification_service.dart';
import '../services/storage_service.dart';
import '../theme/apple_theme.dart';
import 'qr_scanner_screen.dart';

class SettingsScreen extends StatefulWidget {
  final ApiService api;
  final String backendUrl;
  final bool whitelistEnabled;
  final List<Map<String, dynamic>> whitelistNumbers;
  final ValueChanged<String> onBackendUrlSaved;
  final Future<void> Function() onRefresh;
  final ValueChanged<String> onNotify;

  const SettingsScreen({
    super.key,
    required this.api,
    required this.backendUrl,
    required this.whitelistEnabled,
    required this.whitelistNumbers,
    required this.onBackendUrlSaved,
    required this.onRefresh,
    required this.onNotify,
  });

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  late TextEditingController _urlCtrl;
  final _phoneCtrl = TextEditingController();
  final _labelCtrl = TextEditingController();
  bool _testing = false;
  bool _notificationsOn = true;

  @override
  void initState() {
    super.initState();
    _urlCtrl = TextEditingController(text: widget.backendUrl);
    StorageService.getNotificationsEnabled().then((v) {
      if (mounted) setState(() => _notificationsOn = v);
    });
  }

  @override
  void didUpdateWidget(covariant SettingsScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.backendUrl != widget.backendUrl && _urlCtrl.text != widget.backendUrl) {
      _urlCtrl.text = widget.backendUrl;
    }
  }

  @override
  void dispose() {
    _urlCtrl.dispose();
    _phoneCtrl.dispose();
    _labelCtrl.dispose();
    super.dispose();
  }

  Future<void> _saveAndTestUrl() async {
    final url = _urlCtrl.text.trim();
    if (url.isEmpty) return;
    setState(() => _testing = true);
    try {
      await StorageService.setBackendUrl(url);
      widget.onBackendUrlSaved(url);
      final ok = await widget.api.testConnection(url);
      if (ok) {
        await widget.onRefresh();
        widget.onNotify('Connected to backend');
      } else {
        widget.onNotify('Saved URL, but /health returned an error');
      }
    } catch (e) {
      widget.onNotify('Saved URL (unreachable right now: $e)');
    } finally {
      if (mounted) setState(() => _testing = false);
    }
  }

  Future<void> _addWhitelist() async {
    final phone = _phoneCtrl.text.trim();
    if (phone.isEmpty) return;
    try {
      await widget.api.addWhitelistNumber(phone, _labelCtrl.text.trim());
      _phoneCtrl.clear();
      _labelCtrl.clear();
      await widget.onRefresh();
      widget.onNotify('Added number to Whitelist Gate');
    } catch (e) {
      widget.onNotify(e.toString());
    }
  }

  @override
  Widget build(BuildContext context) {
    return CustomScrollView(
      physics: const BouncingScrollPhysics(parent: AlwaysScrollableScrollPhysics()),
      slivers: [
        CupertinoSliverRefreshControl(onRefresh: widget.onRefresh),
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 110),
          sliver: SliverList(
            delegate: SliverChildListDelegate([
              const Text(
                'Settings',
                style: TextStyle(
                  fontSize: 32,
                  fontWeight: FontWeight.w700,
                  letterSpacing: -0.6,
                  color: AppleColors.labelPrimary,
                ),
              ),

              const AppleSectionHeader(title: 'Backend Connection'),
              AppleGroupedCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Backend API URL',
                      style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(height: 4),
                    const Text(
                      'Paste your Cloudflare tunnel, ngrok, or local LAN URL.',
                      style: TextStyle(fontSize: 12, color: AppleColors.labelSecondary),
                    ),
                    const SizedBox(height: 10),
                    CupertinoTextField(
                      controller: _urlCtrl,
                      placeholder: StorageService.defaultBackendPlaceholder,
                      keyboardType: TextInputType.url,
                      autocorrect: false,
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                      decoration: BoxDecoration(
                        color: AppleColors.canvas,
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 8,
                      children: [
                        ActionChip(
                          label: const Text('Emulator (10.0.2.2)'),
                          onPressed: () => _urlCtrl.text = 'http://10.0.2.2:8000',
                        ),
                        ActionChip(
                          label: const Text('Localhost (USB adb)'),
                          onPressed: () => _urlCtrl.text = 'http://127.0.0.1:8000',
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Expanded(
                          child: CupertinoButton(
                            color: AppleColors.labelPrimary,
                            padding: const EdgeInsets.symmetric(vertical: 12),
                            onPressed: () async {
                              final scanned = await Navigator.of(context).push<String>(
                                CupertinoPageRoute(builder: (_) => const QrScannerScreen()),
                              );
                              if (scanned != null && scanned.isNotEmpty) {
                                _urlCtrl.text = scanned;
                                await _saveAndTestUrl();
                              }
                            },
                            child: const Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Icon(CupertinoIcons.qrcode_viewfinder, color: Colors.white, size: 18),
                                SizedBox(width: 6),
                                Text('Scan QR', style: TextStyle(color: Colors.white, fontSize: 14)),
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: CupertinoButton.filled(
                            padding: const EdgeInsets.symmetric(vertical: 12),
                            onPressed: _testing ? null : _saveAndTestUrl,
                            child: Text(
                              _testing ? 'Testing...' : 'Save & Test',
                              style: const TextStyle(fontSize: 14),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),

              const AppleSectionHeader(title: 'Schedule Notifications'),
              AppleGroupedCard(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                child: Column(
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Visit & Schedule Alerts',
                                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                              ),
                              Text(
                                'Notify when new visits are booked or confirmed',
                                style: TextStyle(fontSize: 12, color: AppleColors.labelSecondary),
                              ),
                            ],
                          ),
                        ),
                        CupertinoSwitch(
                          value: _notificationsOn,
                          activeTrackColor: AppleColors.systemGreen,
                          onChanged: (v) async {
                            setState(() => _notificationsOn = v);
                            await StorageService.setNotificationsEnabled(v);
                          },
                        ),
                      ],
                    ),
                    const Divider(height: 16, color: AppleColors.subtle),
                    Align(
                      alignment: Alignment.centerLeft,
                      child: CupertinoButton(
                        padding: EdgeInsets.zero,
                        onPressed: () async {
                          await NotificationService.showScheduleAlert(
                            id: 999,
                            title: 'Awara',
                            body: 'Schedule notifications are active on this device.',
                          );
                          widget.onNotify('Test notification sent');
                        },
                        child: const Text('Send Test Notification', style: TextStyle(fontSize: 14)),
                      ),
                    ),
                  ],
                ),
              ),

              const AppleSectionHeader(title: 'Whitelist Gate'),
              AppleGroupedCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Strict Whitelist Mode',
                                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                              ),
                              Text(
                                'Only allowed numbers receive AI replies',
                                style: TextStyle(fontSize: 12, color: AppleColors.labelSecondary),
                              ),
                            ],
                          ),
                        ),
                        CupertinoSwitch(
                          value: widget.whitelistEnabled,
                          activeTrackColor: AppleColors.systemGreen,
                          onChanged: (v) async {
                            try {
                              await widget.api.toggleWhitelist(v);
                              await widget.onRefresh();
                            } catch (e) {
                              widget.onNotify(e.toString());
                            }
                          },
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    Row(
                      children: [
                        Expanded(
                          flex: 3,
                          child: CupertinoTextField(
                            controller: _phoneCtrl,
                            placeholder: '+91 98765 43210',
                            keyboardType: TextInputType.phone,
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          flex: 2,
                          child: CupertinoTextField(
                            controller: _labelCtrl,
                            placeholder: 'Label',
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    SizedBox(
                      width: double.infinity,
                      child: CupertinoButton(
                        color: AppleColors.atelierBrass,
                        onPressed: _addWhitelist,
                        child: const Text('Add Allowed Number', style: TextStyle(color: Colors.white)),
                      ),
                    ),
                    if (widget.whitelistNumbers.isNotEmpty) ...[
                      const Divider(height: 24, color: AppleColors.subtle),
                      for (final w in widget.whitelistNumbers)
                        ListTile(
                          contentPadding: EdgeInsets.zero,
                          dense: true,
                          title: Text(
                            '+${w['phone']}',
                            style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                          ),
                          subtitle: Text(
                            (w['label'] ?? 'No label').toString(),
                            style: const TextStyle(fontSize: 12, color: AppleColors.labelSecondary),
                          ),
                          trailing: IconButton(
                            icon: const Icon(CupertinoIcons.trash, color: AppleColors.systemRed, size: 18),
                            onPressed: () async {
                              try {
                                await widget.api.removeWhitelistNumber(w['id'] as int);
                                await widget.onRefresh();
                              } catch (e) {
                                widget.onNotify(e.toString());
                              }
                            },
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
