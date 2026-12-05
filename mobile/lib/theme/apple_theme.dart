import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';

class AppleColors {
  static const canvas = Color(0xFFF2F2F7);
  static const surface = Color(0xFFFFFFFF);
  static const subtle = Color(0xFFE5E5EA);
  static const separator = Color(0xFFD1D1D6);

  static const labelPrimary = Color(0xFF1C1C1E);
  static const labelSecondary = Color(0xFF636366);
  static const labelTertiary = Color(0xFF8E8E93);

  static const systemBlue = Color(0xFF007AFF);
  static const systemGreen = Color(0xFF34C759);
  static const systemOrange = Color(0xFFFF9500);
  static const systemRed = Color(0xFFFF3B30);
  static const systemPurple = Color(0xFFAF52DE);
  static const atelierBrass = Color(0xFF9A5B13);
  static const atelierBrassSoft = Color(0xFFFDF6EA);
}

class ApplePressScale extends StatefulWidget {
  final Widget child;
  final VoidCallback? onTap;

  const ApplePressScale({super.key, required this.child, this.onTap});

  @override
  State<ApplePressScale> createState() => _ApplePressScaleState();
}

class _ApplePressScaleState extends State<ApplePressScale> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTapDown: (_) {
        if (widget.onTap != null) setState(() => _pressed = true);
      },
      onTapUp: (_) {
        if (_pressed) setState(() => _pressed = false);
      },
      onTapCancel: () {
        if (_pressed) setState(() => _pressed = false);
      },
      onTap: widget.onTap,
      child: AnimatedScale(
        scale: _pressed ? 0.97 : 1.0,
        duration: const Duration(milliseconds: 95),
        curve: Curves.easeOutCubic,
        child: widget.child,
      ),
    );
  }
}

class AppleGroupedCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final VoidCallback? onTap;

  const AppleGroupedCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final card = Container(
      decoration: BoxDecoration(
        color: AppleColors.surface,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.03),
            blurRadius: 12,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      padding: padding,
      child: child,
    );

    if (onTap == null) return card;
    return ApplePressScale(onTap: onTap, child: card);
  }
}

class ApplePillBadge extends StatelessWidget {
  final String text;
  final Color color;
  final Color? backgroundColor;

  const ApplePillBadge({
    super.key,
    required this.text,
    required this.color,
    this.backgroundColor,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: backgroundColor ?? color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        text,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w600,
          color: color,
          letterSpacing: 0.2,
        ),
      ),
    );
  }
}

class AppleSectionHeader extends StatelessWidget {
  final String title;
  final Widget? trailing;

  const AppleSectionHeader({super.key, required this.title, this.trailing});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(4, 16, 4, 8),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            title.toUpperCase(),
            style: const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: AppleColors.labelSecondary,
              letterSpacing: 0.6,
            ),
          ),
          if (trailing != null) trailing!,
        ],
      ),
    );
  }
}
