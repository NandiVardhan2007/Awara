import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../theme/apple_theme.dart';

class LeadsScreen extends StatefulWidget {
  final ApiService api;
  final List<Map<String, dynamic>> leads;
  final Future<void> Function() onRefresh;
  final ValueChanged<String> onNotify;

  const LeadsScreen({
    super.key,
    required this.api,
    required this.leads,
    required this.onRefresh,
    required this.onNotify,
  });

  @override
  State<LeadsScreen> createState() => _LeadsScreenState();
}

class _LeadsScreenState extends State<LeadsScreen> {
  static const _stages = ['all', 'new', 'qualified', 'visit_booked', 'quoted', 'won'];
  String _stage = 'all';
  String _query = '';

  Color _stageColor(String s) {
    switch (s) {
      case 'qualified':
        return AppleColors.systemBlue;
      case 'visit_booked':
        return AppleColors.systemOrange;
      case 'quoted':
        return AppleColors.systemPurple;
      case 'won':
        return AppleColors.systemGreen;
      default:
        return AppleColors.labelSecondary;
    }
  }

  void _openLeadSheet(Map<String, dynamic> lead) {
    final areaCtrl = TextEditingController(text: '120');
    final rateCtrl = TextEditingController(text: '125');
    final serviceCtrl = TextEditingController(
      text: (lead['service_needed'] ?? 'Roller Window Blinds').toString(),
    );

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppleColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => Padding(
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
              Text(
                (lead['name'] ?? lead['phone'] ?? 'Lead').toString(),
                style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 4),
              Text(
                '${lead['phone'] ?? ''} · ${lead['location'] ?? 'Local Area'} · ${lead['property_type'] ?? ''}',
                style: const TextStyle(fontSize: 13, color: AppleColors.labelSecondary),
              ),
              const SizedBox(height: 16),
              const Text(
                'PIPELINE STAGE',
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
                children: _stages.where((s) => s != 'all').map((s) {
                  final active = lead['status'] == s;
                  return ChoiceChip(
                    label: Text(s.replaceAll('_', ' ')),
                    selected: active,
                    onSelected: (_) async {
                      try {
                        await widget.api.updateLeadStatus(lead['chat_id'].toString(), s);
                        if (ctx.mounted) Navigator.pop(ctx);
                        await widget.onRefresh();
                        widget.onNotify('Stage updated to $s');
                      } catch (e) {
                        widget.onNotify(e.toString().replaceFirst('Exception: ', ''));
                      }
                    },
                  );
                }).toList(),
              ),
              const SizedBox(height: 18),
              SizedBox(
                width: double.infinity,
                child: CupertinoButton.filled(
                  onPressed: () async {
                    try {
                      await widget.api.sendLeadFollowup(lead['chat_id'].toString());
                      if (ctx.mounted) Navigator.pop(ctx);
                      await widget.onRefresh();
                      widget.onNotify('AI follow-up sent via WhatsApp');
                    } catch (e) {
                      widget.onNotify(e.toString());
                    }
                  },
                  child: const Text('Send 1-Click AI Follow-Up'),
                ),
              ),
              const SizedBox(height: 18),
              const Text(
                'SEND QUOTE PDF ON WHATSAPP',
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                  color: AppleColors.labelSecondary,
                ),
              ),
              const SizedBox(height: 8),
              CupertinoTextField(controller: serviceCtrl, placeholder: 'Service'),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: CupertinoTextField(
                      controller: areaCtrl,
                      keyboardType: TextInputType.number,
                      placeholder: 'Area sq.ft',
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: CupertinoTextField(
                      controller: rateCtrl,
                      keyboardType: TextInputType.number,
                      placeholder: 'Rate Rs/sq.ft',
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                child: CupertinoButton(
                  color: AppleColors.atelierBrass,
                  onPressed: () async {
                    try {
                      final res = await widget.api.sendQuotePdf(
                        chatId: lead['chat_id'].toString(),
                        customerName: (lead['name'] ?? lead['phone'] ?? '').toString(),
                        phone: (lead['phone'] ?? '').toString(),
                        service: serviceCtrl.text.trim(),
                        areaSqft: double.tryParse(areaCtrl.text) ?? 120,
                        ratePerSqft: double.tryParse(rateCtrl.text) ?? 125,
                      );
                      if (ctx.mounted) Navigator.pop(ctx);
                      await widget.onRefresh();
                      widget.onNotify('Quote PDF (Rs ${res['total']}) sent');
                    } catch (e) {
                      widget.onNotify(e.toString());
                    }
                  },
                  child: const Text('Send Branded Quote PDF', style: TextStyle(color: Colors.white)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final filtered = widget.leads.where((l) {
      if (_stage != 'all' && l['status'] != _stage) return false;
      if (_query.trim().isEmpty) return true;
      final q = _query.toLowerCase();
      return (l['name'] ?? '').toString().toLowerCase().contains(q) ||
          (l['phone'] ?? '').toString().toLowerCase().contains(q) ||
          (l['location'] ?? '').toString().toLowerCase().contains(q) ||
          (l['service_needed'] ?? '').toString().toLowerCase().contains(q);
    }).toList();

    return CustomScrollView(
      physics: const BouncingScrollPhysics(parent: AlwaysScrollableScrollPhysics()),
      slivers: [
        CupertinoSliverRefreshControl(onRefresh: widget.onRefresh),
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 110),
          sliver: SliverList(
            delegate: SliverChildListDelegate([
              const Text(
                'Leads CRM',
                style: TextStyle(
                  fontSize: 32,
                  fontWeight: FontWeight.w700,
                  letterSpacing: -0.6,
                  color: AppleColors.labelPrimary,
                ),
              ),
              const SizedBox(height: 12),
              CupertinoSearchTextField(
                placeholder: 'Search name, area, or service',
                backgroundColor: AppleColors.subtle,
                onChanged: (v) => setState(() => _query = v),
              ),
              const SizedBox(height: 12),
              SizedBox(
                height: 36,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: _stages.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 8),
                  itemBuilder: (_, idx) {
                    final st = _stages[idx];
                    final active = _stage == st;
                    return GestureDetector(
                      onTap: () => setState(() => _stage = st),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                        decoration: BoxDecoration(
                          color: active ? AppleColors.labelPrimary : AppleColors.surface,
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          st.replaceAll('_', ' ').toUpperCase(),
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w600,
                            color: active ? Colors.white : AppleColors.labelSecondary,
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
              const SizedBox(height: 16),
              if (filtered.isEmpty)
                const AppleGroupedCard(
                  child: Padding(
                    padding: EdgeInsets.symmetric(vertical: 28),
                    child: Center(
                      child: Text(
                        'No leads match this filter.',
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
                          onTap: () => _openLeadSheet(filtered[i]),
                          title: Text(
                            (filtered[i]['name'] ?? filtered[i]['phone'] ?? 'Lead').toString(),
                            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                          ),
                          subtitle: Text(
                            '${filtered[i]['service_needed'] ?? 'Inquiry'} · ${filtered[i]['location'] ?? 'Local Area'}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontSize: 13, color: AppleColors.labelSecondary),
                          ),
                          trailing: ApplePillBadge(
                            text: (filtered[i]['status'] ?? 'new').toString().toUpperCase(),
                            color: _stageColor((filtered[i]['status'] ?? 'new').toString()),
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
