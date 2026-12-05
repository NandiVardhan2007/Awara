import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import '../services/storage_service.dart';
import '../theme/apple_theme.dart';

class OverviewScreen extends StatelessWidget {
  final Map<String, dynamic>? overview;
  final List<Map<String, dynamic>> businesses;
  final List<Map<String, dynamic>> appointments;
  final String backendUrl;
  final String? error;
  final bool loading;
  final VoidCallback onRefresh;
  final ValueChanged<int> onSwitchTab;
  final ValueChanged<String> onSwitchBusiness;

  const OverviewScreen({
    super.key,
    required this.overview,
    required this.businesses,
    required this.appointments,
    required this.backendUrl,
    required this.error,
    required this.loading,
    required this.onRefresh,
    required this.onSwitchTab,
    required this.onSwitchBusiness,
  });

  @override
  Widget build(BuildContext context) {
    final activeBiz = (overview?['active_business'] as Map?) ?? {};
    final wahaStatus = (overview?['waha_status'] ?? 'OFFLINE').toString();
    final wahaOnline = wahaStatus == 'WORKING';
    final wlEnabled = overview?['whitelist_enabled'] ?? true;
    final wlCount = overview?['whitelist_count'] ?? 0;
    final memStats = (overview?['memory_stats'] as Map?) ?? {};
    final isPlaceholder = StorageService.isPlaceholder(backendUrl);

    final upcoming = appointments
        .where((a) => a['status'] == 'pending' || a['status'] == 'confirmed')
        .take(3)
        .toList();

    return CustomScrollView(
      physics: const BouncingScrollPhysics(parent: AlwaysScrollableScrollPhysics()),
      slivers: [
        CupertinoSliverRefreshControl(onRefresh: () async => onRefresh()),
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 110),
          sliver: SliverList(
            delegate: SliverChildListDelegate([
              // Large Title Header
              Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'AWARA',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 1.1,
                            color: AppleColors.atelierBrass,
                          ),
                        ),
                        const SizedBox(height: 2),
                        const Text(
                          'Atelier',
                          style: TextStyle(
                            fontSize: 32,
                            fontWeight: FontWeight.w700,
                            letterSpacing: -0.6,
                            color: AppleColors.labelPrimary,
                          ),
                        ),
                      ],
                    ),
                  ),
                  ApplePillBadge(
                    text: wahaOnline ? 'WhatsApp Live' : wahaStatus,
                    color: wahaOnline ? AppleColors.systemGreen : AppleColors.systemOrange,
                  ),
                ],
              ),
              const SizedBox(height: 16),

              if (isPlaceholder || error != null) ...[
                AppleGroupedCard(
                  onTap: () => onSwitchTab(4),
                  child: Row(
                    children: [
                      Container(
                        width: 40,
                        height: 40,
                        decoration: BoxDecoration(
                          color: AppleColors.systemOrange.withValues(alpha: 0.14),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: const Icon(CupertinoIcons.link, color: AppleColors.systemOrange, size: 20),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              isPlaceholder ? 'Connect Your Backend' : 'Connection Issue',
                              style: const TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w600,
                                color: AppleColors.labelPrimary,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              isPlaceholder
                                  ? 'Tap here to set your Backend URL in Settings.'
                                  : error!,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 13, color: AppleColors.labelSecondary),
                            ),
                          ],
                        ),
                      ),
                      const Icon(CupertinoIcons.chevron_right, size: 18, color: AppleColors.labelTertiary),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
              ],

              // Active Showroom Card
              AppleGroupedCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'ACTIVE SHOWROOM',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w600,
                            letterSpacing: 0.6,
                            color: AppleColors.labelSecondary,
                          ),
                        ),
                        if (activeBiz['persona_name'] != null)
                          ApplePillBadge(
                            text: 'Persona: ${activeBiz['persona_name']}',
                            color: AppleColors.atelierBrass,
                            backgroundColor: AppleColors.atelierBrassSoft,
                          ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      (activeBiz['name'] ?? 'Demo Design Studio').toString(),
                      style: const TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w700,
                        color: AppleColors.labelPrimary,
                      ),
                    ),
                    if (businesses.length > 1) ...[
                      const SizedBox(height: 12),
                      CupertinoSlidingSegmentedControl<String>(
                        groupValue: businesses.any((b) => b['id'] == activeBiz['id'])
                            ? activeBiz['id'].toString()
                            : businesses.first['id'].toString(),
                        children: {
                          for (final b in businesses)
                            b['id'].toString(): Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
                              child: Text(
                                (b['name'] ?? b['id']).toString().split('&').first.trim(),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                              ),
                            ),
                        },
                        onValueChanged: (val) {
                          if (val != null) onSwitchBusiness(val);
                        },
                      ),
                    ],
                  ],
                ),
              ),

              const AppleSectionHeader(title: 'Live Telemetry'),

              // 2x2 KPI Grid
              Row(
                children: [
                  Expanded(
                    child: _KpiTile(
                      label: 'Chats',
                      value: '${overview?['total_chats'] ?? 0}',
                      icon: CupertinoIcons.chat_bubble_2_fill,
                      color: AppleColors.systemBlue,
                      onTap: () => onSwitchTab(1),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _KpiTile(
                      label: 'Leads',
                      value: '${overview?['total_leads'] ?? 0}',
                      icon: CupertinoIcons.person_2_fill,
                      color: AppleColors.atelierBrass,
                      onTap: () => onSwitchTab(2),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: _KpiTile(
                      label: 'Visits',
                      value: '${overview?['upcoming_appointments'] ?? 0}',
                      icon: CupertinoIcons.calendar,
                      color: AppleColors.systemGreen,
                      onTap: () => onSwitchTab(3),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _KpiTile(
                      label: 'Tokens Saved',
                      value: '${memStats['cag_tokens_saved'] ?? 0}',
                      icon: CupertinoIcons.bolt_fill,
                      color: AppleColors.systemPurple,
                      onTap: () {},
                    ),
                  ),
                ],
              ),

              const SizedBox(height: 12),

              // Whitelist Gate Quick Card
              AppleGroupedCard(
                onTap: () => onSwitchTab(4),
                child: Row(
                  children: [
                    Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(
                        color: (wlEnabled ? AppleColors.systemGreen : AppleColors.systemOrange)
                            .withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(11),
                      ),
                      child: Icon(
                        CupertinoIcons.shield_lefthalf_fill,
                        color: wlEnabled ? AppleColors.systemGreen : AppleColors.systemOrange,
                        size: 20,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'Whitelist Gate',
                            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                          ),
                          Text(
                            wlEnabled == true
                                ? 'Active · $wlCount numbers allowed'
                                : 'Open Mode · Replying to all numbers',
                            style: const TextStyle(fontSize: 13, color: AppleColors.labelSecondary),
                          ),
                        ],
                      ),
                    ),
                    const Icon(CupertinoIcons.chevron_right, size: 18, color: AppleColors.labelTertiary),
                  ],
                ),
              ),

              AppleSectionHeader(
                title: 'Upcoming Schedule',
                trailing: CupertinoButton(
                  padding: EdgeInsets.zero,
                  minSize: 20,
                  onPressed: () => onSwitchTab(3),
                  child: const Text('See All', style: TextStyle(fontSize: 13)),
                ),
              ),

              if (upcoming.isEmpty)
                const AppleGroupedCard(
                  child: Center(
                    child: Padding(
                      padding: EdgeInsets.symmetric(vertical: 16),
                      child: Text(
                        'No pending or confirmed visits yet.',
                        style: TextStyle(fontSize: 14, color: AppleColors.labelSecondary),
                      ),
                    ),
                  ),
                )
              else
                AppleGroupedCard(
                  padding: EdgeInsets.zero,
                  child: Column(
                    children: [
                      for (int i = 0; i < upcoming.length; i++) ...[
                        if (i > 0)
                          const Divider(height: 1, indent: 16, color: AppleColors.subtle),
                        ListTile(
                          onTap: () => onSwitchTab(3),
                          title: Text(
                            (upcoming[i]['customer_name'] ?? upcoming[i]['phone'] ?? 'Client').toString(),
                            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                          ),
                          subtitle: Text(
                            '${upcoming[i]['scheduled_date'] ?? 'TBD'} · ${upcoming[i]['scheduled_time'] ?? 'Time TBD'} · ${upcoming[i]['location'] ?? ''}',
                            style: const TextStyle(fontSize: 13, color: AppleColors.labelSecondary),
                          ),
                          trailing: ApplePillBadge(
                            text: (upcoming[i]['status'] ?? 'pending').toString().toUpperCase(),
                            color: upcoming[i]['status'] == 'confirmed'
                                ? AppleColors.systemGreen
                                : AppleColors.systemOrange,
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

class _KpiTile extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;
  final Color color;
  final VoidCallback onTap;

  const _KpiTile({
    required this.label,
    required this.value,
    required this.icon,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return AppleGroupedCard(
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                label,
                style: const TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w500,
                  color: AppleColors.labelSecondary,
                ),
              ),
              Icon(icon, size: 18, color: color),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            value,
            style: const TextStyle(
              fontSize: 28,
              fontWeight: FontWeight.w700,
              letterSpacing: -0.5,
              color: AppleColors.labelPrimary,
            ),
          ),
        ],
      ),
    );
  }
}
