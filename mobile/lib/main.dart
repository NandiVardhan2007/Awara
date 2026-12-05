import 'dart:async';
import 'dart:ui';
import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'screens/chats_screen.dart';
import 'screens/leads_screen.dart';
import 'screens/overview_screen.dart';
import 'screens/schedule_screen.dart';
import 'screens/settings_screen.dart';
import 'services/api_service.dart';
import 'services/notification_service.dart';
import 'services/storage_service.dart';
import 'theme/apple_theme.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await NotificationService.init();
  runApp(const OwnerApp());
}

class OwnerApp extends StatelessWidget {
  const OwnerApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Awara',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        scaffoldBackgroundColor: AppleColors.canvas,
        colorScheme: ColorScheme.fromSeed(seedColor: AppleColors.systemBlue),
      ),
      home: const OwnerShell(),
    );
  }
}

class OwnerShell extends StatefulWidget {
  const OwnerShell({super.key});

  @override
  State<OwnerShell> createState() => _OwnerShellState();
}

class _OwnerShellState extends State<OwnerShell> {
  final _api = ApiService();
  int _tab = 0;
  String _backendUrl = StorageService.defaultBackendPlaceholder;
  String? _error;
  bool _loading = true;

  Map<String, dynamic>? _overview;
  List<Map<String, dynamic>> _businesses = [];
  List<Map<String, dynamic>> _chats = [];
  List<Map<String, dynamic>> _leads = [];
  List<Map<String, dynamic>> _appointments = [];
  bool _whitelistEnabled = true;
  List<Map<String, dynamic>> _whitelistNumbers = [];
  Timer? _pollTimer;

  @override
  void initState() {
    super.initState();
    _bootstrap();
    _pollTimer = Timer.periodic(const Duration(seconds: 20), (_) => _refresh(silent: true));
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    super.dispose();
  }

  Future<void> _bootstrap() async {
    final url = await StorageService.getBackendUrl();
    if (mounted) setState(() => _backendUrl = url);
    await _refresh();
  }

  Future<void> _refresh({bool silent = false}) async {
    if (!silent && mounted) setState(() => _loading = true);
    try {
      final results = await Future.wait([
        _api.getOverview(),
        _api.getBusinesses(),
        _api.getChats(),
        _api.getLeads(),
        _api.getAppointments(),
        _api.getWhitelist(),
      ]);

      final ov = results[0] as Map<String, dynamic>;
      final biz = results[1] as Map<String, dynamic>;
      final chats = results[2] as List<Map<String, dynamic>>;
      final leads = results[3] as List<Map<String, dynamic>>;
      final appts = results[4] as List<Map<String, dynamic>>;
      final wl = results[5] as Map<String, dynamic>;

      await NotificationService.checkAndNotifyNewSchedules(appts);

      if (mounted) {
        setState(() {
          _overview = ov;
          _businesses = List<Map<String, dynamic>>.from(
            (biz['profiles'] as List? ?? []).map((e) => Map<String, dynamic>.from(e)),
          );
          _chats = chats;
          _leads = leads;
          _appointments = appts;
          _whitelistEnabled = wl['enabled'] == true;
          _whitelistNumbers = List<Map<String, dynamic>>.from(
            (wl['numbers'] as List? ?? []).map((e) => Map<String, dynamic>.from(e)),
          );
          _error = null;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted && !silent) setState(() => _loading = false);
    }
  }

  void _notify(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final screens = [
      OverviewScreen(
        overview: _overview,
        businesses: _businesses,
        appointments: _appointments,
        backendUrl: _backendUrl,
        error: _error,
        loading: _loading,
        onRefresh: _refresh,
        onSwitchTab: (idx) => setState(() => _tab = idx),
        onSwitchBusiness: (id) async {
          try {
            await _api.setActiveBusiness(id);
            await _refresh();
            _notify('Switched active showroom');
          } catch (e) {
            _notify(e.toString().replaceFirst('Exception: ', ''));
          }
        },
      ),
      ChatsScreen(api: _api, chats: _chats, onRefresh: _refresh),
      LeadsScreen(api: _api, leads: _leads, onRefresh: _refresh, onNotify: _notify),
      ScheduleScreen(
        api: _api,
        appointments: _appointments,
        onRefresh: _refresh,
        onNotify: _notify,
      ),
      SettingsScreen(
        api: _api,
        backendUrl: _backendUrl,
        whitelistEnabled: _whitelistEnabled,
        whitelistNumbers: _whitelistNumbers,
        onBackendUrlSaved: (url) => setState(() => _backendUrl = url),
        onRefresh: _refresh,
        onNotify: _notify,
      ),
    ];

    return Scaffold(
      backgroundColor: AppleColors.canvas,
      extendBody: true,
      body: SafeArea(
        bottom: false,
        child: IndexedStack(index: _tab, children: screens),
      ),
      bottomNavigationBar: ClipRect(
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 20, sigmaY: 20),
          child: Container(
            decoration: BoxDecoration(
              color: AppleColors.surface.withValues(alpha: 0.86),
              border: const Border(top: BorderSide(color: AppleColors.subtle, width: 0.5)),
            ),
            child: SafeArea(
              top: false,
              child: SizedBox(
                height: 62,
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceAround,
                  children: [
                    _TabBtn(
                      icon: CupertinoIcons.square_grid_2x2_fill,
                      label: 'Atelier',
                      active: _tab == 0,
                      onTap: () => setState(() => _tab = 0),
                    ),
                    _TabBtn(
                      icon: CupertinoIcons.chat_bubble_2_fill,
                      label: 'Chats',
                      active: _tab == 1,
                      onTap: () => setState(() => _tab = 1),
                    ),
                    _TabBtn(
                      icon: CupertinoIcons.person_2_fill,
                      label: 'Leads',
                      active: _tab == 2,
                      onTap: () => setState(() => _tab = 2),
                    ),
                    _TabBtn(
                      icon: CupertinoIcons.calendar,
                      label: 'Schedule',
                      active: _tab == 3,
                      onTap: () => setState(() => _tab = 3),
                    ),
                    _TabBtn(
                      icon: CupertinoIcons.gear_solid,
                      label: 'Settings',
                      active: _tab == 4,
                      onTap: () => setState(() => _tab = 4),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _TabBtn extends StatelessWidget {
  final IconData icon;
  final String label;
  final bool active;
  final VoidCallback onTap;

  const _TabBtn({
    required this.icon,
    required this.label,
    required this.active,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final color = active ? AppleColors.systemBlue : AppleColors.labelTertiary;
    return ApplePressScale(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 22, color: color),
            const SizedBox(height: 3),
            Text(
              label,
              style: TextStyle(
                fontSize: 10,
                fontWeight: active ? FontWeight.w600 : FontWeight.w500,
                color: color,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
