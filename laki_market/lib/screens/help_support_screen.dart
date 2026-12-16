import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../l10n/app_localizations.dart';
import '../services/contact_service.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/brand_widgets.dart';
import 'tutorials_screen.dart';

/// Help & Support screen showing Call and WhatsApp support channels.
class HelpSupportScreen extends StatelessWidget {
  const HelpSupportScreen({super.key});

  Future<void> _handleResult(
    BuildContext context,
    Future<ContactActionResult> Function() action,
  ) async {
    final l10n = AppLocalizations.of(context);
    final res = await action();
    if (!context.mounted) return;
    if (!res.success) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(l10n.t(res.errorKey ?? 'not_configured')),
          backgroundColor: AppColors.accentRed,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final l10n = AppLocalizations.of(context);
    final config = state.ownerConfig;
    final contact = state.contactService;

    return Scaffold(
      appBar: AppBar(title: Text(l10n.t('help_support'))),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Theme.of(context).cardColor,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: Theme.of(context).dividerColor),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  l10n.t('support_title'),
                  style: const TextStyle(
                    fontSize: 17,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  l10n.t('support_subtitle'),
                  style: TextStyle(
                    fontSize: 13.5,
                    height: 1.45,
                    color: Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          _SupportActionTile(
            leading: BrandLogos.whatsapp(size: 22),
            label: l10n.t('contact_whatsapp'),
            subtitle: config.whatsappNumber ?? l10n.t('not_configured'),
            isPrimary: true,
            onTap: () => _handleResult(
              context,
              () => contact.openWhatsApp(config.whatsappNumber),
            ),
          ),
          const SizedBox(height: 10),
          _SupportActionTile(
            icon: Icons.call_outlined,
            label: l10n.t('contact_call'),
            subtitle: config.callNumber ?? l10n.t('not_configured'),
            onTap: () => _handleResult(
              context,
              () => contact.callPhone(config.callNumber),
            ),
          ),
          const SizedBox(height: 10),
          _SupportActionTile(
            icon: Icons.email_outlined,
            label: 'Email Support',
            subtitle: config.supportEmail ?? l10n.t('not_configured'),
            onTap: () async {
              final email = config.supportEmail?.trim();
              if (email == null || email.isEmpty) return;
              final uri = Uri(scheme: 'mailto', path: email);
              await launchUrl(uri, mode: LaunchMode.externalApplication);
            },
          ),
          const SizedBox(height: 10),
          _SupportActionTile(
            icon: Icons.ondemand_video_outlined,
            label: 'App Tutorials & Guides',
            subtitle: 'How to post, pay, verify & open a shop',
            onTap: () {
              Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const TutorialsScreen(),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}

class _SupportActionTile extends StatelessWidget {
  const _SupportActionTile({
    this.icon,
    this.leading,
    required this.label,
    required this.subtitle,
    required this.onTap,
    this.isPrimary = false,
  });

  final IconData? icon;
  final Widget? leading;
  final String label;
  final String subtitle;
  final VoidCallback onTap;
  final bool isPrimary;

  @override
  Widget build(BuildContext context) {
    final borderColor = isPrimary
        ? BrandLogos.whatsappGreen.withValues(alpha: 0.45)
        : Theme.of(context).dividerColor;
    final bgColor = isPrimary
        ? BrandLogos.whatsappGreen.withValues(alpha: 0.12)
        : Theme.of(context).cardColor;
    return Material(
      color: bgColor,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: borderColor),
          ),
          child: Row(
            children: [
              leading ??
                  Icon(
                    icon ?? Icons.help_outline,
                    color: AppColors.primaryGreen,
                  ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      label,
                      style: const TextStyle(
                        fontSize: 14.5,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 12,
                        color: Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              const Icon(Icons.open_in_new, size: 18),
            ],
          ),
        ),
      ),
    );
  }
}
