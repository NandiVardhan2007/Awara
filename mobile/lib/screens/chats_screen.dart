import 'dart:async';
import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../theme/apple_theme.dart';

class ChatsScreen extends StatefulWidget {
  final ApiService api;
  final List<Map<String, dynamic>> chats;
  final Future<void> Function() onRefresh;

  const ChatsScreen({
    super.key,
    required this.api,
    required this.chats,
    required this.onRefresh,
  });

  @override
  State<ChatsScreen> createState() => _ChatsScreenState();
}

class _ChatsScreenState extends State<ChatsScreen> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final filtered = widget.chats.where((c) {
      if (_query.trim().isEmpty) return true;
      final q = _query.toLowerCase();
      return (c['contact_name'] ?? '').toString().toLowerCase().contains(q) ||
          (c['phone'] ?? '').toString().toLowerCase().contains(q) ||
          (c['last_message'] ?? '').toString().toLowerCase().contains(q);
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
                'Inbox',
                style: TextStyle(
                  fontSize: 32,
                  fontWeight: FontWeight.w700,
                  letterSpacing: -0.6,
                  color: AppleColors.labelPrimary,
                ),
              ),
              const SizedBox(height: 12),
              CupertinoSearchTextField(
                placeholder: 'Search name, phone, or message',
                backgroundColor: AppleColors.subtle,
                onChanged: (v) => setState(() => _query = v),
              ),
              const SizedBox(height: 16),
              if (filtered.isEmpty)
                const AppleGroupedCard(
                  child: Padding(
                    padding: EdgeInsets.symmetric(vertical: 28),
                    child: Center(
                      child: Text(
                        'No conversations yet.',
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
                          const Divider(height: 1, indent: 68, color: AppleColors.subtle),
                        _ChatRow(
                          chat: filtered[i],
                          onTap: () async {
                            await Navigator.of(context).push(
                              CupertinoPageRoute(
                                builder: (_) => ChatThreadScreen(
                                  api: widget.api,
                                  chat: Map<String, dynamic>.from(filtered[i]),
                                  onChanged: widget.onRefresh,
                                ),
                              ),
                            );
                          },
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

class _ChatRow extends StatelessWidget {
  final Map<String, dynamic> chat;
  final VoidCallback onTap;

  const _ChatRow({required this.chat, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final name = (chat['contact_name'] ?? '').toString().trim();
    final phone = (chat['phone'] ?? '').toString();
    final title = name.isNotEmpty ? name : phone;
    final lang = (chat['language'] ?? 'en').toString().toUpperCase();
    final aiOn = chat['ai_enabled'] == true || chat['ai_enabled'] == 1;

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        child: Row(
          children: [
            CircleAvatar(
              radius: 21,
              backgroundColor: AppleColors.atelierBrassSoft,
              child: Text(
                title.isNotEmpty ? title[0].toUpperCase() : '?',
                style: const TextStyle(
                  fontWeight: FontWeight.w700,
                  color: AppleColors.atelierBrass,
                ),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                            color: AppleColors.labelPrimary,
                          ),
                        ),
                      ),
                      ApplePillBadge(
                        text: lang,
                        color: AppleColors.systemBlue,
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          (chat['last_message'] ?? 'No messages').toString(),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 13,
                            color: AppleColors.labelSecondary,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        aiOn ? 'AI' : 'Human',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: aiOn ? AppleColors.systemGreen : AppleColors.systemOrange,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(width: 4),
            const Icon(CupertinoIcons.chevron_right, size: 16, color: AppleColors.labelTertiary),
          ],
        ),
      ),
    );
  }
}

class ChatThreadScreen extends StatefulWidget {
  final ApiService api;
  final Map<String, dynamic> chat;
  final Future<void> Function() onChanged;

  const ChatThreadScreen({
    super.key,
    required this.api,
    required this.chat,
    required this.onChanged,
  });

  @override
  State<ChatThreadScreen> createState() => _ChatThreadScreenState();
}

class _ChatThreadScreenState extends State<ChatThreadScreen> {
  final _ctrl = TextEditingController();
  Timer? _pollTimer;
  List<Map<String, dynamic>> _messages = [];
  bool _loading = true;
  bool _sending = false;
  late bool _aiEnabled;

  @override
  void initState() {
    super.initState();
    _aiEnabled = widget.chat['ai_enabled'] == true || widget.chat['ai_enabled'] == 1;
    _load();
    _pollTimer = Timer.periodic(const Duration(seconds: 5), (_) => _load(silent: true));
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    _ctrl.dispose();
    super.dispose();
  }

  void _showError(Object e) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
    );
  }

  Future<void> _load({bool silent = false}) async {
    if (!silent) setState(() => _loading = true);
    try {
      final msgs = await widget.api.getMessages(widget.chat['chat_id'].toString());
      if (mounted) setState(() => _messages = msgs);
    } catch (e) {
      if (!silent) _showError(e);
    } finally {
      if (mounted && !silent) setState(() => _loading = false);
    }
  }

  Future<void> _toggleAi(bool next) async {
    final prev = _aiEnabled;
    setState(() => _aiEnabled = next);
    try {
      await widget.api.setTakeover(widget.chat['chat_id'].toString(), next);
      await widget.onChanged();
    } catch (e) {
      if (mounted) setState(() => _aiEnabled = prev);
      _showError(e);
    }
  }

  Future<void> _send() async {
    final text = _ctrl.text.trim();
    if (text.isEmpty || _sending) return;
    setState(() => _sending = true);
    try {
      await widget.api.sendManualMessage(widget.chat['chat_id'].toString(), text);
      _ctrl.clear();
      await _load(silent: true);
      await widget.onChanged();
    } catch (e) {
      _showError(e);
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final title = (widget.chat['contact_name'] ?? '').toString().trim().isNotEmpty
        ? widget.chat['contact_name'].toString()
        : widget.chat['phone'].toString();

    return Scaffold(
      backgroundColor: AppleColors.canvas,
      appBar: CupertinoNavigationBar(
        backgroundColor: AppleColors.surface.withValues(alpha: 0.92),
        middle: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
            Text(
              _aiEnabled ? 'AI Auto-Reply On' : 'Human Takeover',
              style: TextStyle(
                fontSize: 11,
                color: _aiEnabled ? AppleColors.systemGreen : AppleColors.systemOrange,
              ),
            ),
          ],
        ),
        trailing: CupertinoSwitch(
          value: _aiEnabled,
          activeTrackColor: AppleColors.systemGreen,
          onChanged: _toggleAi,
        ),
      ),
      body: Column(
        children: [
          Expanded(
            child: _loading
                ? const Center(child: CupertinoActivityIndicator())
                : ListView.builder(
                    padding: const EdgeInsets.all(16),
                    itemCount: _messages.length,
                    itemBuilder: (_, idx) {
                      final m = _messages[idx];
                      final isOut = m['direction'] == 'outbound';
                      return Align(
                        alignment: isOut ? Alignment.centerRight : Alignment.centerLeft,
                        child: Container(
                          margin: const EdgeInsets.only(bottom: 10),
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                          constraints: BoxConstraints(
                            maxWidth: MediaQuery.of(context).size.width * 0.78,
                          ),
                          decoration: BoxDecoration(
                            color: isOut ? AppleColors.systemBlue : AppleColors.surface,
                            borderRadius: BorderRadius.circular(18),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                (m['text_content'] ?? '').toString(),
                                style: TextStyle(
                                  fontSize: 15,
                                  height: 1.35,
                                  color: isOut ? Colors.white : AppleColors.labelPrimary,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                '${(m['msg_type'] ?? 'text').toString().toUpperCase()} · ${(m['language'] ?? 'en').toString().toUpperCase()}',
                                style: TextStyle(
                                  fontSize: 10,
                                  color: isOut
                                      ? Colors.white.withValues(alpha: 0.78)
                                      : AppleColors.labelTertiary,
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
          ),
          SafeArea(
            top: false,
            child: Container(
              padding: const EdgeInsets.fromLTRB(12, 8, 12, 8),
              decoration: const BoxDecoration(
                color: AppleColors.surface,
                border: Border(top: BorderSide(color: AppleColors.subtle)),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: CupertinoTextField(
                      controller: _ctrl,
                      placeholder: 'Message on WhatsApp...',
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                      decoration: BoxDecoration(
                        color: AppleColors.canvas,
                        borderRadius: BorderRadius.circular(20),
                      ),
                      onSubmitted: (_) => _send(),
                    ),
                  ),
                  const SizedBox(width: 8),
                  CupertinoButton(
                    padding: EdgeInsets.zero,
                    onPressed: _sending ? null : _send,
                    child: CircleAvatar(
                      radius: 19,
                      backgroundColor: AppleColors.systemBlue,
                      child: _sending
                          ? const CupertinoActivityIndicator(color: Colors.white)
                          : const Icon(CupertinoIcons.arrow_up, color: Colors.white, size: 18),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
