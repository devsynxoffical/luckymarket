import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../l10n/app_localizations.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../theme/app_theme.dart';
import '../widgets/auth_widgets.dart';
import 'chats_screen.dart';
import 'create_post_screen.dart';
import 'home_screen.dart';
import 'profile_screen.dart';
import 'shops_screen.dart';
import 'sign_in_screen.dart';

/// 5-tab main navigation shell (Home, Explore, Create Post, Chat, Profile).
class MainShellScreen extends StatefulWidget {
  const MainShellScreen({super.key, this.initialIndex = 0});

  final int initialIndex;

  @override
  State<MainShellScreen> createState() => _MainShellScreenState();
}

class _MainShellScreenState extends State<MainShellScreen> {
  late int _currentIndex = widget.initialIndex;
  DateTime? _lastBackPressedAt;
  Timer? _exitResetTimer;
  Brightness? _lastBrightness;

  bool get _canExitOnBack {
    if (_currentIndex != 0 || _lastBackPressedAt == null) return false;
    return DateTime.now().difference(_lastBackPressedAt!) <
        const Duration(seconds: 2);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    AppTheme.applyNativeSystemBars(
      AppTheme.systemUiOverlayStyleFor(context),
    );
  }

  @override
  void dispose() {
    _exitResetTimer?.cancel();
    super.dispose();
  }

  void _handleBackAttempt() {
    if (_currentIndex != 0) {
      _exitResetTimer?.cancel();
      setState(() {
        _lastBackPressedAt = null;
        _currentIndex = 0;
      });
      return;
    }

    _exitResetTimer?.cancel();
    setState(() {
      _lastBackPressedAt = DateTime.now();
    });
    _exitResetTimer = Timer(const Duration(seconds: 2), () {
      if (!mounted) return;
      setState(() => _lastBackPressedAt = null);
    });

    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        const SnackBar(
          content: Text('Press back again to exit'),
          duration: Duration(seconds: 2),
        ),
      );
  }

  void _onTabSelected(int index) {
    final state = AppScope.of(context);
    final requiresAuth = index == 2 || index == 3;
    if (requiresAuth && !state.isLoggedIn) {
      showGuestAuthSheet(context);
      return;
    }
    setState(() => _currentIndex = index);
  }

  @override
  Widget build(BuildContext context) {
    final screens = [
      const HomeScreen(),
      const ShopsScreen(),
      CreatePostScreen(
        onPublished: () => _onTabSelected(0),
      ),
      const ChatsScreen(),
      const ProfileScreen(),
    ];

    final overlayStyle = AppTheme.systemUiOverlayStyleFor(context);
    final brightness = Theme.of(context).brightness;
    if (_lastBrightness != brightness) {
      _lastBrightness = brightness;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) {
          AppTheme.applyNativeSystemBars(
            AppTheme.systemUiOverlayStyleFor(context),
          );
        }
      });
    }

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: overlayStyle,
      child: PopScope(
      canPop: _canExitOnBack,
      onPopInvokedWithResult: (didPop, _) {
        if (didPop) {
          if (Navigator.of(context).canPop() == false) {
            SystemNavigator.pop();
          }
          return;
        }
        _handleBackAttempt();
      },
      child: Scaffold(
        extendBody: true,
        body: IndexedStack(
          index: _currentIndex,
          children: screens,
        ),
        bottomNavigationBar: FloatingNavBar(
          currentIndex: _currentIndex,
          onTap: _onTabSelected,
          items: [
            FloatingNavItem(
              icon: Icons.home_outlined,
              activeIcon: Icons.home,
              label: AppLocalizations.of(context).t('nav_home'),
            ),
            FloatingNavItem(
              icon: Icons.storefront_outlined,
              activeIcon: Icons.storefront,
              label: AppLocalizations.of(context).t('nav_shop'),
            ),
            FloatingNavItem(
              icon: Icons.add_circle_outline,
              activeIcon: Icons.add_circle,
              label: AppLocalizations.of(context).t('nav_create_post'),
              isAccent: true,
            ),
            FloatingNavItem(
              icon: Icons.chat_bubble_outline,
              activeIcon: Icons.chat_bubble,
              label: AppLocalizations.of(context).t('nav_chat'),
            ),
            FloatingNavItem(
              icon: Icons.person_outline,
              activeIcon: Icons.person,
              label: AppLocalizations.of(context).t('nav_profile'),
            ),
          ],
        ),
      ),
      ),
    );
  }
}

class FloatingNavItem {
  const FloatingNavItem({
    required this.icon,
    required this.activeIcon,
    required this.label,
    this.isAccent = false,
  });

  final IconData icon;
  final IconData activeIcon;
  final String label;
  final bool isAccent;
}

class FloatingNavBar extends StatelessWidget {
  const FloatingNavBar({
    super.key,
    required this.currentIndex,
    required this.onTap,
    required this.items,
  });

  final int currentIndex;
  final ValueChanged<int> onTap;
  final List<FloatingNavItem> items;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final barColor = isDark ? Theme.of(context).cardColor : AppColors.white;
    final borderColor = Theme.of(context).dividerColor;
    final unselectedColor = isDark
        ? Theme.of(context).colorScheme.onSurfaceVariant
        : AppColors.charcoal.withValues(alpha: 0.65);
    final bottomInset = MediaQuery.viewPaddingOf(context).bottom;

    return Directionality(
      textDirection: TextDirection.ltr,
      child: Container(
        height: 66 + bottomInset,
        padding: EdgeInsets.only(bottom: bottomInset),
        decoration: BoxDecoration(
          color: barColor,
          border: Border(top: BorderSide(color: borderColor)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: isDark ? 0.25 : 0.06),
              blurRadius: 10,
              offset: const Offset(0, -2),
            ),
          ],
        ),
        child: Row(
          children: List.generate(items.length, (index) {
            final item = items[index];
            final selected = index == currentIndex;

            if (item.isAccent) {
              return Expanded(
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () {
                    HapticFeedback.selectionClick();
                    onTap(index);
                  },
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Transform.translate(
                        offset: const Offset(0, -6),
                        child: Container(
                          width: 44,
                          height: 44,
                          decoration: BoxDecoration(
                            color: AppColors.primaryGreen,
                            shape: BoxShape.circle,
                            boxShadow: [
                              BoxShadow(
                                color: AppColors.primaryGreen
                                    .withValues(alpha: 0.28),
                                blurRadius: 8,
                                offset: const Offset(0, 2),
                              ),
                            ],
                          ),
                          child: const Icon(
                            Icons.add,
                            size: 26,
                            color: AppColors.white,
                          ),
                        ),
                      ),
                      Transform.translate(
                        offset: const Offset(0, -4),
                        child: Text(
                          item.label,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 10.5,
                            fontWeight:
                                selected ? FontWeight.w700 : FontWeight.w600,
                            color: selected
                                ? AppColors.primaryGreen
                                : unselectedColor,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              );
            }

            return Expanded(
              child: GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: () {
                  HapticFeedback.selectionClick();
                  onTap(index);
                },
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(
                      selected ? item.activeIcon : item.icon,
                      size: 23,
                      color:
                          selected ? AppColors.primaryGreen : unselectedColor,
                    ),
                    const SizedBox(height: 3),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Text(
                        item.label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 10.5,
                          fontWeight:
                              selected ? FontWeight.w700 : FontWeight.w500,
                          color: selected
                              ? AppColors.primaryGreen
                              : unselectedColor,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            );
          }),
        ),
      ),
    );
  }
}
