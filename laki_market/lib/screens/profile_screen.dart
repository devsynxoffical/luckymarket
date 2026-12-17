import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../l10n/app_localizations.dart';
import '../models/shop_models.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/main_widgets.dart';
import 'create_edit_shop_screen.dart';
import 'manage_shop_screen.dart';
import 'profile_sub_screens.dart';
import 'referral_screen.dart';
import 'settings_screen.dart';
import 'shop_verification_screen.dart';
import 'sign_in_screen.dart';

/// Profile screen with zero duplicate settings and full dark/light theme support.
class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  void _push(BuildContext context, Widget screen) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => screen),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final l10n = AppLocalizations.of(context);
    final onSurface = Theme.of(context).colorScheme.onSurface;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;

    return SafeArea(
      child: Column(
        children: [
          LakkiTabHeader(title: l10n.t('nav_profile')),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
              children: [
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: Theme.of(context).cardColor,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: Theme.of(context).dividerColor),
                  ),
                  child: Row(
                    children: [
                      CircleAvatar(
                        radius: 28,
                        backgroundColor:
                            AppColors.primaryGreen.withValues(alpha: 0.14),
                        backgroundImage: (!kIsWeb &&
                                state.userPhotoPath != null &&
                                state.userPhotoPath!.isNotEmpty)
                            ? FileImage(File(state.userPhotoPath!))
                            : null,
                        child: (state.userPhotoPath == null ||
                                state.userPhotoPath!.isEmpty)
                            ? Text(
                                state.userName.isNotEmpty
                                    ? state.userName[0]
                                    : 'U',
                                style: const TextStyle(
                                  fontSize: 22,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.primaryGreen,
                                ),
                              )
                            : null,
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Flexible(
                                  child: Text(
                                    state.isLoggedIn
                                        ? state.userName
                                        : l10n.t('guest_user'),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontSize: 17,
                                      fontWeight: FontWeight.w700,
                                      color: onSurface,
                                    ),
                                  ),
                                ),
                                if (state.isLoggedIn &&
                                    state.isUserIdentityVerified) ...[
                                  const SizedBox(width: 5),
                                  const Icon(
                                    Icons.verified,
                                    size: 18,
                                    color: Color(0xFF1D9BF0),
                                  ),
                                ],
                              ],
                            ),
                            const SizedBox(height: 2),
                            Text(
                              state.isLoggedIn
                                  ? state.userPhone
                                  : l10n.t('sign_in_prompt'),
                              style: TextStyle(
                                fontSize: 12.5,
                                color: onSurfaceVariant,
                              ),
                            ),
                            if (state.isLoggedIn) ...[
                              const SizedBox(height: 2),
                              Text(
                                'User ID: ${state.numericUserId}',
                                style: TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w600,
                                  color: onSurfaceVariant,
                                ),
                              ),
                            ],
                            if (state.isLoggedIn &&
                                state.showEmail &&
                                state.showPersonalInfo)
                              Text(
                                state.userEmail,
                                style: TextStyle(
                                  fontSize: 12,
                                  color: onSurfaceVariant,
                                ),
                                overflow: TextOverflow.ellipsis,
                              )
                            else if (state.isLoggedIn)
                              Text(
                                'Email hidden by privacy settings',
                                style: TextStyle(
                                  fontSize: 11.5,
                                  color: onSurfaceVariant,
                                ),
                                overflow: TextOverflow.ellipsis,
                              ),
                          ],
                        ),
                      ),
                      InkWell(
                        onTap: () => _push(
                          context,
                          state.isLoggedIn
                              ? const EditProfileScreen()
                              : const SignInScreen(),
                        ),
                        borderRadius: BorderRadius.circular(10),
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 8,
                          ),
                          decoration: BoxDecoration(
                            color:
                                AppColors.primaryGreen.withValues(alpha: 0.14),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Text(
                            state.isLoggedIn
                                ? l10n.t('edit')
                                : l10n.t('sign_in'),
                            style: const TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              color: AppColors.primaryGreen,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 14),
                _MenuCard(
                  items: [
                    _MenuRowData(
                      icon: Icons.storefront_outlined,
                      iconColor: AppColors.primaryGreen,
                      label: state.myShop == null
                          ? l10n.t('create_your_shop')
                          : l10n.t('my_shop'),
                      onTap: () {
                        if (!state.isLoggedIn) {
                          _push(context, const SignInScreen());
                          return;
                        }
                        _push(
                          context,
                          state.myShop == null
                              ? const CreateEditShopScreen()
                              : const ManageShopScreen(),
                        );
                      },
                    ),
                    _MenuRowData(
                      icon: state.isUserIdentityVerified
                          ? Icons.verified
                          : Icons.verified_user_outlined,
                      iconColor: state.isUserIdentityVerified
                          ? const Color(0xFF1D9BF0)
                          : AppColors.primaryGreen,
                      label: switch (state.userVerificationStatus) {
                        ShopVerificationStatus.notSubmitted => 'Get Verified',
                        ShopVerificationStatus.pending =>
                          'Get Verified (Pending)',
                        ShopVerificationStatus.verified => 'Identity Verified',
                        ShopVerificationStatus.rejected =>
                          'Get Verified (Rejected)',
                      },
                      onTap: () {
                        if (!state.isLoggedIn) {
                          _push(context, const SignInScreen());
                          return;
                        }
                        _push(context, const UserVerificationScreen());
                      },
                    ),
                    _MenuRowData(
                      icon: Icons.card_giftcard_outlined,
                      iconColor: AppColors.primaryGreen,
                      label: 'Refer & Earn Free Ads',
                      onTap: () => _push(context, const ReferralScreen()),
                    ),
                    _MenuRowData(
                      icon: Icons.inventory_2_outlined,
                      iconColor: AppColors.primaryGreen,
                      label: l10n.t('my_posts'),
                      onTap: () => _push(context, const MyPostsScreen()),
                    ),
                    _MenuRowData(
                      icon: Icons.bookmark_border,
                      iconColor: AppColors.primaryGreen,
                      label: l10n.t('saved_posts'),
                      onTap: () => _push(context, const SavedPostsScreen()),
                    ),
                    _MenuRowData(
                      icon: Icons.history,
                      iconColor: AppColors.primaryGreen,
                      label: l10n.t('recently_viewed'),
                      onTap: () => _push(context, const RecentlyViewedScreen()),
                    ),
                    _MenuRowData(
                      icon: Icons.sell_outlined,
                      iconColor: AppColors.accentRed,
                      label: l10n.t('sold_items'),
                      onTap: () => _push(context, const SoldItemsScreen()),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                _MenuCard(
                  items: [
                    _MenuRowData(
                      icon: Icons.settings_outlined,
                      iconColor: AppColors.primaryGreen,
                      label: l10n.t('settings'),
                      onTap: () => _push(context, const SettingsScreen()),
                    ),
                    _MenuRowData(
                      icon: Icons.star_rate_rounded,
                      iconColor: AppColors.mutedAmber,
                      label: 'Rate Lakki Market',
                      onTap: () async {
                        final res = await state.contactService.openExternalLink(
                          'https://play.google.com/store/apps/details?id=com.lakkimarket.app',
                        );
                        if (!context.mounted) return;
                        if (!res.success) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(
                              content: Text('Unable to open Play Store right now.'),
                            ),
                          );
                        }
                      },
                    ),
                  ],
                ),
                if (!state.isLoggedIn) ...[
                  const SizedBox(height: 16),
                  ElevatedButton.icon(
                    onPressed: () {
                      Navigator.of(context).pushAndRemoveUntil(
                        MaterialPageRoute<void>(
                          builder: (_) => const SignInScreen(),
                        ),
                        (route) => false,
                      );
                    },
                    icon: const Icon(Icons.login, size: 18),
                    label: Text(l10n.t('sign_in')),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _MenuRowData {
  const _MenuRowData({
    required this.icon,
    required this.iconColor,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final Color iconColor;
  final String label;
  final VoidCallback onTap;
}

class _MenuCard extends StatelessWidget {
  const _MenuCard({required this.items});

  final List<_MenuRowData> items;

  @override
  Widget build(BuildContext context) {
    final onSurface = Theme.of(context).colorScheme.onSurface;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    final dividerColor = Theme.of(context).dividerColor;
    return Container(
      decoration: BoxDecoration(
        color: Theme.of(context).cardColor,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: dividerColor),
      ),
      child: Column(
        children: List.generate(items.length, (i) {
          final item = items[i];
          return Column(
            children: [
              InkWell(
                onTap: item.onTap,
                borderRadius: BorderRadius.circular(12),
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 13,
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 34,
                        height: 34,
                        decoration: BoxDecoration(
                          color: item.iconColor.withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Icon(
                          item.icon,
                          size: 18,
                          color: item.iconColor,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Text(
                          item.label,
                          style: TextStyle(
                            fontSize: 14.5,
                            fontWeight: FontWeight.w600,
                            color: onSurface,
                          ),
                        ),
                      ),
                      Icon(
                        Icons.chevron_right,
                        size: 18,
                        color: onSurfaceVariant,
                      ),
                    ],
                  ),
                ),
              ),
              if (i < items.length - 1)
                Divider(height: 1, indent: 60, color: dividerColor),
            ],
          );
        }),
      ),
    );
  }
}
