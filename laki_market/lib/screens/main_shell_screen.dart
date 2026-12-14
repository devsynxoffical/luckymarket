import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../l10n/app_localizations.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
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

  bool get _canExitOnBack {
    if (_currentIndex != 0 || _lastBackPressedAt == null) return false;
    return DateTime.now().difference(_lastBackPressedAt!) <
        const Duration(seconds: 2);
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
        onPublished: () => _onTabSelected(4),
      ),
      const ChatsScreen(),
      const ProfileScreen(),
    ];

    return PopScope(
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
    final barColor = AppColors.primaryGreen;
    final borderColor = isDark
        ? AppColors.darkBorder
        : AppColors.primaryGreen.withValues(alpha: 0.9);
    final unselectedColor = AppColors.white.withValues(alpha: 0.72);
    final floatingIconColor = isDark ? AppColors.white : AppColors.primaryGreen;
    const totalHeight = 88.0;
    const barTop = 24.0;
    const iconBoxSize = 42.0;

    return Directionality(
      textDirection: TextDirection.ltr,
      child: SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 2, 12, 10),
        child: SizedBox(
          height: totalHeight,
          child: LayoutBuilder(
            builder: (context, constraints) {
              final width = constraints.maxWidth;
              final itemWidth = width / items.length;

              return TweenAnimationBuilder<double>(
                tween: Tween<double>(end: currentIndex.toDouble()),
                duration: const Duration(milliseconds: 280),
                curve: Curves.easeOutCubic,
                builder: (context, animatedIndex, _) {
                  final centerX = (animatedIndex + 0.5) * itemWidth;
                  final activeItem = items[currentIndex];

                  return Stack(
                    clipBehavior: Clip.none,
                    children: [
                      Positioned.fill(
                        child: CustomPaint(
                          painter: _CurvedNotchBarPainter(
                            centerX: centerX,
                            itemWidth: itemWidth,
                            barTop: barTop,
                            barColor: barColor,
                            borderColor: borderColor,
                            shadowColor: Colors.black.withValues(
                              alpha: isDark ? 0.38 : 0.12,
                            ),
                          ),
                        ),
                      ),
                      Positioned(
                        left: (centerX - iconBoxSize / 2)
                            .clamp(4.0, width - iconBoxSize - 4.0),
                        top: 2,
                        child: SizedBox(
                          width: iconBoxSize,
                          height: iconBoxSize,
                          child: Center(
                            child: AnimatedSwitcher(
                              duration: const Duration(milliseconds: 220),
                              transitionBuilder: (child, anim) =>
                                  ScaleTransition(scale: anim, child: child),
                              child: Icon(
                                activeItem.activeIcon,
                                key: ValueKey<int>(currentIndex),
                                size: 32,
                                color: floatingIconColor,
                              ),
                            ),
                          ),
                        ),
                      ),
                      Positioned(
                        left: 0,
                        right: 0,
                        top: barTop,
                        bottom: 0,
                        child: Row(
                          children: List.generate(items.length, (index) {
                            final item = items[index];
                            final selected = index == currentIndex;

                            return Expanded(
                              child: GestureDetector(
                                behavior: HitTestBehavior.opaque,
                                onTap: () {
                                  HapticFeedback.selectionClick();
                                  onTap(index);
                                },
                                child: Padding(
                                  padding: const EdgeInsets.only(
                                    top: 10,
                                    bottom: 8,
                                    left: 4,
                                    right: 4,
                                  ),
                                  child: Column(
                                    mainAxisAlignment: MainAxisAlignment.end,
                                    children: [
                                      AnimatedOpacity(
                                        opacity: selected ? 0.0 : 1.0,
                                        duration:
                                            const Duration(milliseconds: 160),
                                        child: Icon(
                                          item.icon,
                                          size: 22,
                                          color: item.isAccent
                                              ? AppColors.white
                                                  .withValues(alpha: 0.92)
                                              : unselectedColor,
                                        ),
                                      ),
                                      const SizedBox(height: 3),
                                      FittedBox(
                                        fit: BoxFit.scaleDown,
                                        child: AnimatedDefaultTextStyle(
                                          duration: const Duration(
                                            milliseconds: 200,
                                          ),
                                          style: TextStyle(
                                            fontSize: 10.5,
                                            fontWeight: selected
                                                ? FontWeight.w700
                                                : FontWeight.w500,
                                            color: selected
                                                ? AppColors.white
                                                : unselectedColor,
                                          ),
                                          child: Text(
                                            item.label,
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            );
                          }),
                        ),
                      ),
                    ],
                  );
                },
              );
            },
          ),
        ),
      ),
    ),
    );
  }
}

class _CurvedNotchBarPainter extends CustomPainter {
  _CurvedNotchBarPainter({
    required this.centerX,
    required this.itemWidth,
    required this.barTop,
    required this.barColor,
    required this.borderColor,
    required this.shadowColor,
  });

  final double centerX;
  final double itemWidth;
  final double barTop;
  final Color barColor;
  final Color borderColor;
  final Color shadowColor;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    const bottomRadius = 24.0;
    final notchHalfWidth = (itemWidth * 0.44).clamp(24.0, 32.0);
    const notchDepth = 30.0;

    final notchCenter = centerX.clamp(notchHalfWidth + 4, w - notchHalfWidth - 4);
    final leftShoulder = (notchCenter - notchHalfWidth).clamp(4.0, w - 8.0);
    final rightShoulder = (notchCenter + notchHalfWidth).clamp(8.0, w - 4.0);
    final leftCorner = leftShoulder < 16.0 ? leftShoulder : 16.0;
    final rightCorner = (w - rightShoulder) < 16.0 ? (w - rightShoulder) : 16.0;

    final path = Path()
      ..moveTo(0, barTop + leftCorner)
      ..quadraticBezierTo(0, barTop, leftCorner, barTop);

    if (leftShoulder > leftCorner) {
      path.lineTo(leftShoulder, barTop);
    }

    path
      ..cubicTo(
        leftShoulder + (notchCenter - leftShoulder) * 0.45,
        barTop,
        notchCenter - (notchCenter - leftShoulder) * 0.45,
        barTop + notchDepth,
        notchCenter,
        barTop + notchDepth,
      )
      ..cubicTo(
        notchCenter + (rightShoulder - notchCenter) * 0.45,
        barTop + notchDepth,
        rightShoulder - (rightShoulder - notchCenter) * 0.45,
        barTop,
        rightShoulder,
        barTop,
      );

    if (rightShoulder < w - rightCorner) {
      path.lineTo(w - rightCorner, barTop);
    }

    path
      ..quadraticBezierTo(w, barTop, w, barTop + rightCorner)
      ..lineTo(w, h - bottomRadius)
      ..quadraticBezierTo(w, h, w - bottomRadius, h)
      ..lineTo(bottomRadius, h)
      ..quadraticBezierTo(0, h, 0, h - bottomRadius)
      ..close();

    canvas.drawShadow(path, shadowColor, 10, false);

    final fillPaint = Paint()
      ..color = barColor
      ..style = PaintingStyle.fill;
    canvas.drawPath(path, fillPaint);

    final strokePaint = Paint()
      ..color = borderColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.0;
    canvas.drawPath(path, strokePaint);
  }

  @override
  bool shouldRepaint(covariant _CurvedNotchBarPainter oldDelegate) {
    return oldDelegate.centerX != centerX ||
        oldDelegate.itemWidth != itemWidth ||
        oldDelegate.barColor != barColor ||
        oldDelegate.borderColor != borderColor;
  }
}
