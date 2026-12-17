import 'package:flutter/material.dart';

import '../l10n/app_localizations.dart';
import '../services/share_service.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/brand_widgets.dart';
import 'help_support_screen.dart';
import 'main_shell_screen.dart';
import 'privacy_policy_screen.dart';
import 'profile_sub_screens.dart';
import 'sign_in_screen.dart';

/// Dedicated Settings screen (single source of truth, zero duplicate items).
class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  String _themeLabel(ThemeMode mode, AppLocalizations l10n) => switch (mode) {
        ThemeMode.light => l10n.t('light_mode'),
        ThemeMode.dark => l10n.t('dark_mode'),
        ThemeMode.system => l10n.t('system_default'),
      };

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final l10n = AppLocalizations.of(context);

    return Scaffold(
      appBar: AppBar(title: Text(l10n.t('settings'))),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _SettingsTile(
            icon: Icons.translate_rounded,
            title: l10n.t('language'),
            subtitle: state.isUrdu ? 'اردو (RTL)' : 'English (LTR)',
            onTap: () {
              Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const LanguageSelectionScreen(),
                ),
              );
            },
          ),
          const SizedBox(height: 10),
          _SettingsTile(
            icon: Icons.palette_outlined,
            title: l10n.t('appearance_theme'),
            subtitle: _themeLabel(state.themeMode, l10n),
            onTap: () {
              Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const ThemeSelectionScreen(),
                ),
              );
            },
          ),
          const SizedBox(height: 10),
          Material(
            color: Theme.of(context).cardColor,
            borderRadius: BorderRadius.circular(14),
            child: Container(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: Theme.of(context).dividerColor),
              ),
              child: SwitchListTile(
                secondary: const Icon(
                  Icons.notifications_outlined,
                  color: AppColors.primaryGreen,
                ),
                title: Text(
                  l10n.t('notifications_toggle'),
                  style: const TextStyle(
                    fontSize: 14.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                subtitle: Text(
                  l10n.t('notifications_toggle_sub'),
                  style: TextStyle(
                    fontSize: 12,
                    color: Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                ),
                activeThumbColor: AppColors.primaryGreen,
                value: state.notificationsEnabled,
                onChanged: state.setNotificationsEnabled,
              ),
            ),
          ),
          const SizedBox(height: 10),
          _SettingsTile(
            icon: Icons.block_outlined,
            title: l10n.t('blocked_users'),
            subtitle: '${state.blockedUsers.length}',
            onTap: () => _showBlockedUsersSheet(context, state, l10n),
          ),
          const SizedBox(height: 10),
          _SettingsTile(
            icon: Icons.privacy_tip_outlined,
            title: l10n.t('privacy_policy'),
            onTap: () {
              Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const PrivacyPolicyScreen(),
                ),
              );
            },
          ),
          const SizedBox(height: 10),
          _SettingsTile(
            icon: Icons.support_agent_outlined,
            title: l10n.t('help_support'),
            onTap: () {
              Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const HelpSupportScreen(),
                ),
              );
            },
          ),
          const SizedBox(height: 10),
          _SettingsTile(
            icon: Icons.share_outlined,
            title: l10n.t('share_app'),
            subtitle: l10n.t('share_app_sub'),
            onTap: () async {
              final res = await state.shareService.shareApp();
              if (!context.mounted) return;
              if (res.outcome == ShareOutcome.unavailable ||
                  res.outcome == ShareOutcome.error) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text(l10n.t('share_unavailable')),
                    backgroundColor: AppColors.accentRed,
                  ),
                );
              }
            },
          ),
          const SizedBox(height: 10),
          _SocialMediaCard(
            onOpenLink: (url) async {
              final res = await state.contactService.openExternalLink(url);
              if (!context.mounted) return;
              if (!res.success) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text(l10n.t(res.errorKey ?? 'link_unavailable')),
                    backgroundColor: AppColors.accentRed,
                  ),
                );
              }
            },
            config: state.ownerConfig,
          ),
          const SizedBox(height: 10),
          _SettingsTile(
            icon: Icons.info_outline,
            title: l10n.t('about_app'),
            subtitle: l10n.t('version_label'),
            onTap: () {
              showAboutDialog(
                context: context,
                applicationName: l10n.t('app_name'),
                applicationVersion: '1.0.0',
                children: [Text(l10n.t('about_desc'))],
              );
            },
          ),
          const SizedBox(height: 10),
          Material(
            color: Theme.of(context).cardColor,
            borderRadius: BorderRadius.circular(14),
            child: Container(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: Theme.of(context).dividerColor),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Padding(
                    padding: EdgeInsets.fromLTRB(16, 12, 16, 4),
                    child: Text(
                      'Privacy Controls',
                      style: TextStyle(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w800,
                        color: AppColors.primaryGreen,
                      ),
                    ),
                  ),
                  SwitchListTile(
                    dense: true,
                    secondary: const Icon(
                      Icons.call_outlined,
                      color: AppColors.primaryGreen,
                    ),
                    title: const Text(
                      'Show Call Number',
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    subtitle: const Text(
                      'Allow buyers to see your call number',
                      style: TextStyle(fontSize: 11.5),
                    ),
                    activeThumbColor: AppColors.primaryGreen,
                    value: state.showCallNumber,
                    onChanged: state.setShowCallNumber,
                  ),
                  const Divider(height: 1),
                  SwitchListTile(
                    dense: true,
                    secondary: const Icon(
                      Icons.chat_outlined,
                      color: AppColors.primaryGreen,
                    ),
                    title: const Text(
                      'Show WhatsApp Number',
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    subtitle: const Text(
                      'Allow buyers to contact via WhatsApp',
                      style: TextStyle(fontSize: 11.5),
                    ),
                    activeThumbColor: AppColors.primaryGreen,
                    value: state.showWhatsappNumber,
                    onChanged: state.setShowWhatsappNumber,
                  ),
                  const Divider(height: 1),
                  SwitchListTile(
                    dense: true,
                    secondary: const Icon(
                      Icons.email_outlined,
                      color: AppColors.primaryGreen,
                    ),
                    title: const Text(
                      'Show Email Address',
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    subtitle: const Text(
                      'Display email on your public profile',
                      style: TextStyle(fontSize: 11.5),
                    ),
                    activeThumbColor: AppColors.primaryGreen,
                    value: state.showEmail,
                    onChanged: state.setShowEmail,
                  ),
                  const Divider(height: 1),
                  SwitchListTile(
                    dense: true,
                    secondary: const Icon(
                      Icons.person_outline,
                      color: AppColors.primaryGreen,
                    ),
                    title: const Text(
                      'Show Personal Info',
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    subtitle: const Text(
                      'Location always remains visible on listings & shops',
                      style: TextStyle(fontSize: 11.5),
                    ),
                    activeThumbColor: AppColors.primaryGreen,
                    value: state.showPersonalInfo,
                    onChanged: state.setShowPersonalInfo,
                  ),
                ],
              ),
            ),
          ),
          if (state.isLoggedIn) ...[
            const SizedBox(height: 20),
            OutlinedButton.icon(
              onPressed: () async {
                await state.logout();
                if (!context.mounted) return;
                Navigator.of(context).pushAndRemoveUntil(
                  MaterialPageRoute<void>(builder: (_) => const SignInScreen()),
                  (_) => false,
                );
              },
              icon: const Icon(Icons.logout, color: AppColors.accentRed),
              label: Text(
                l10n.t('logout'),
                style: const TextStyle(color: AppColors.accentRed),
              ),
              style: OutlinedButton.styleFrom(
                side: const BorderSide(color: AppColors.accentRed),
                minimumSize: const Size.fromHeight(48),
              ),
            ),
            const SizedBox(height: 10),
            TextButton.icon(
              onPressed: () => _confirmDeleteAccount(context, state),
              icon: const Icon(
                Icons.delete_forever_outlined,
                color: AppColors.accentRed,
              ),
              label: const Text(
                'Delete Account',
                style: TextStyle(
                  color: AppColors.accentRed,
                  fontWeight: FontWeight.w600,
                ),
              ),
              style: TextButton.styleFrom(
                minimumSize: const Size.fromHeight(44),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Future<void> _confirmDeleteAccount(
    BuildContext context,
    AppState state,
  ) async {
    final pwdCtrl = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogCtx) => AlertDialog(
        title: const Text('Delete Account'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Are you sure you want to permanently delete your account? All your active ads and profile data will be removed. This cannot be undone.',
              style: TextStyle(fontSize: 13.5),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: pwdCtrl,
              obscureText: true,
              decoration: const InputDecoration(
                labelText: 'Current Password (if email login)',
                isDense: true,
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogCtx).pop(false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.accentRed,
              foregroundColor: AppColors.white,
            ),
            onPressed: () => Navigator.of(dialogCtx).pop(true),
            child: const Text('Delete Account'),
          ),
        ],
      ),
    );
    final pwd = pwdCtrl.text.trim();
    pwdCtrl.dispose();
    if (confirmed != true || !context.mounted) return;
    final res = await state.deleteAccount(
      currentPassword: pwd.isEmpty ? null : pwd,
    );
    if (!context.mounted) return;
    if (!res.success) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(res.errorKey ?? 'Could not delete account.'),
          backgroundColor: AppColors.accentRed,
        ),
      );
      return;
    }
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Account deleted.'),
        backgroundColor: AppColors.primaryGreen,
      ),
    );
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute<void>(builder: (_) => const MainShellScreen()),
      (_) => false,
    );
  }

  void _showBlockedUsersSheet(
    BuildContext context,
    AppState state,
    AppLocalizations l10n,
  ) {
    showModalBottomSheet<void>(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (sheetCtx) => AnimatedBuilder(
        animation: state,
        builder: (_, _) {
          final entries = state.blockedUsers.entries.toList();
          return SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    l10n.t('blocked_users'),
                    style: const TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 12),
                  if (entries.isEmpty)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 20),
                      child: Text(
                        l10n.t('no_blocked_users'),
                        textAlign: TextAlign.center,
                      ),
                    )
                  else
                    ...entries.map(
                      (e) => ListTile(
                        leading: const Icon(
                          Icons.person_off_outlined,
                          color: AppColors.accentRed,
                        ),
                        title: Text(e.value),
                        trailing: TextButton(
                          onPressed: () => state.unblockUser(e.key),
                          child: Text(l10n.t('unblock_user')),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

class _SettingsTile extends StatelessWidget {
  const _SettingsTile({
    required this.icon,
    required this.title,
    this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String? subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Theme.of(context).cardColor,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: Theme.of(context).dividerColor),
          ),
          child: Row(
            children: [
              Icon(icon, color: AppColors.primaryGreen),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        fontSize: 14.5,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    if (subtitle != null && subtitle!.isNotEmpty)
                      Text(
                        subtitle!,
                        style: TextStyle(
                          fontSize: 12,
                          color:
                              Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                      ),
                  ],
                ),
              ),
              const Icon(Icons.chevron_right, size: 20),
            ],
          ),
        ),
      ),
    );
  }
}

class _SocialMediaCard extends StatelessWidget {
  const _SocialMediaCard({
    required this.config,
    required this.onOpenLink,
  });

  final dynamic config;
  final Future<void> Function(String? url) onOpenLink;

  @override
  Widget build(BuildContext context) {
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    final items = [
      (
        'Facebook Page',
        config.facebookUrl as String?,
        BrandLogos.facebook(size: 20),
      ),
      (
        'WhatsApp Channel',
        config.whatsappChannelUrl as String?,
        BrandLogos.whatsapp(size: 20),
      ),
      (
        'YouTube Channel',
        config.youtubeUrl as String?,
        const Icon(Icons.play_circle_fill, color: AppColors.accentRed, size: 22),
      ),
      (
        'TikTok Account',
        config.tiktokUrl as String?,
        Icon(
          Icons.music_note_rounded,
          color: Theme.of(context).colorScheme.onSurface,
          size: 21,
        ),
      ),
    ];

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Theme.of(context).cardColor,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: Theme.of(context).dividerColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Social Media',
            style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 4),
          Text(
            'Follow Lakki Market official channels',
            style: TextStyle(fontSize: 12, color: onSurfaceVariant),
          ),
          const SizedBox(height: 10),
          ...items.map(
            (e) => InkWell(
              onTap: () => onOpenLink(e.$2),
              borderRadius: BorderRadius.circular(10),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
                child: Row(
                  children: [
                    e.$3,
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        e.$1,
                        style: const TextStyle(
                          fontSize: 13.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    Icon(Icons.open_in_new, size: 16, color: onSurfaceVariant),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
