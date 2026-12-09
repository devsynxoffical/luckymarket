import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../l10n/app_localizations.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import 'chats_screen.dart';
import 'create_post_screen.dart';
import 'explore_screen.dart';
import 'home_screen.dart';
import 'profile_screen.dart';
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
      Navigator.of(context).push(
        MaterialPageRoute<void>(builder: (_) => const SignInScreen()),
      );
      return;
    }
    setState(() => _currentIndex = index);
  }

  @override
  Widget build(BuildContext context) {
    final screens = [
      HomeScreen(
        onOpenExplore: () => _onTabSelected(1),
      ),
      const ExploreScreen(),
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
        bottomNavigationBar: Container(
        decoration: BoxDecoration(
          color: Theme.of(context).cardColor,
          border: Border(
            top: BorderSide(color: Theme.of(context).dividerColor),
          ),
        ),
        child: BottomNavigationBar(
          currentIndex: _currentIndex,
          onTap: _onTabSelected,
          type: BottomNavigationBarType.fixed,
          backgroundColor: Theme.of(context).cardColor,
          selectedItemColor: AppColors.primaryGreen,
          unselectedItemColor: Theme.of(context).colorScheme.onSurfaceVariant,
          selectedLabelStyle: const TextStyle(
            fontSize: 11.5,
            fontWeight: FontWeight.w700,
          ),
          unselectedLabelStyle: const TextStyle(
            fontSize: 11.5,
            fontWeight: FontWeight.w500,
          ),
          elevation: 0,
          items: [
            BottomNavigationBarItem(
              icon: const Icon(Icons.home_outlined),
              activeIcon: const Icon(Icons.home),
              label: AppLocalizations.of(context).t('nav_home'),
            ),
            BottomNavigationBarItem(
              icon: const Icon(Icons.explore_outlined),
              activeIcon: const Icon(Icons.explore),
              label: AppLocalizations.of(context).t('nav_explore'),
            ),
            BottomNavigationBarItem(
              icon: const Icon(Icons.add_circle_outline),
              activeIcon: const Icon(Icons.add_circle),
              label: AppLocalizations.of(context).t('nav_create_post'),
            ),
            BottomNavigationBarItem(
              icon: const Icon(Icons.chat_bubble_outline),
              activeIcon: const Icon(Icons.chat_bubble),
              label: AppLocalizations.of(context).t('nav_chat'),
            ),
            BottomNavigationBarItem(
              icon: const Icon(Icons.person_outline),
              activeIcon: const Icon(Icons.person),
              label: AppLocalizations.of(context).t('nav_profile'),
            ),
          ],
        ),
      ),
      ),
    );
  }
}
