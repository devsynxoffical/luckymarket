import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../models/marketplace_models.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../theme/app_theme.dart';

/// Notifications screen matching the Lakki Market layout and logo palette.
class NotificationsScreen extends StatelessWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final items = state.notifications;

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: AppTheme.systemUiOverlayStyleFor(context),
      child: Scaffold(
        body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 10),
              child: Row(
                children: [
                  InkWell(
                    onTap: () => Navigator.of(context).pop(),
                    borderRadius: BorderRadius.circular(999),
                    child: Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(
                        color: Theme.of(context)
                            .colorScheme
                            .onSurface
                            .withValues(alpha: 0.06),
                        shape: BoxShape.circle,
                      ),
                      child: Icon(
                        Icons.arrow_back,
                        size: 19,
                        color: Theme.of(context).colorScheme.onSurface,
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Notifications',
                      style: TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w700,
                        color: Theme.of(context).colorScheme.onSurface,
                      ),
                    ),
                  ),
                  TextButton(
                    onPressed: state.markAllNotificationsRead,
                    child: const Text('Mark all read'),
                  ),
                ],
              ),
            ),
            Expanded(
              child: ListView.separated(
                padding: const EdgeInsets.fromLTRB(16, 6, 16, 24),
                itemCount: items.length,
                separatorBuilder: (_, _) => const SizedBox(height: 10),
                itemBuilder: (context, index) {
                  final n = items[index];
                  final (icon, iconBg, iconFg) = switch (n.kind) {
                    NotificationKind.message => (
                        Icons.mark_chat_unread_outlined,
                        AppColors.primaryGreen,
                        AppColors.white,
                      ),
                    NotificationKind.approved => (
                        Icons.check_circle_outline,
                        AppColors.primaryGreen.withValues(alpha: 0.14),
                        AppColors.primaryGreen,
                      ),
                    NotificationKind.payment => (
                        Icons.verified_outlined,
                        AppColors.primaryGreen.withValues(alpha: 0.14),
                        AppColors.primaryGreen,
                      ),
                    NotificationKind.rejected => (
                        Icons.error_outline,
                        AppColors.accentRed.withValues(alpha: 0.14),
                        AppColors.accentRed,
                      ),
                    NotificationKind.account => (
                        Icons.manage_accounts_outlined,
                        Theme.of(context)
                            .colorScheme
                            .onSurface
                            .withValues(alpha: 0.10),
                        Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                  };

                  return Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: n.isUnread
                          ? AppColors.primaryGreen.withValues(alpha: 0.10)
                          : Theme.of(context).cardColor,
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(
                        color: n.isUnread
                            ? AppColors.primaryGreen.withValues(alpha: 0.3)
                            : Theme.of(context).dividerColor,
                      ),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Container(
                          width: 40,
                          height: 40,
                          decoration: BoxDecoration(
                            color: iconBg,
                            shape: BoxShape.circle,
                          ),
                          child: Icon(icon, size: 20, color: iconFg),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                n.title,
                                style: TextStyle(
                                  fontSize: 14.5,
                                  fontWeight: FontWeight.w700,
                                  color: Theme.of(context).colorScheme.onSurface,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                n.body,
                                style: TextStyle(
                                  fontSize: 13,
                                  height: 1.4,
                                  color: Theme.of(context)
                                      .colorScheme
                                      .onSurfaceVariant,
                                ),
                              ),
                              const SizedBox(height: 6),
                              Text(
                                n.time,
                                style: TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w600,
                                  color: Theme.of(context).colorScheme.onSurface,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
      ),
    );
  }
}
