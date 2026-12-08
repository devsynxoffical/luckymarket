import 'dart:async';

import 'package:flutter/material.dart';

import '../l10n/app_localizations.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/auth_widgets.dart';
import 'main_shell_screen.dart';
import 'onboarding_screen.dart';
import 'sign_in_screen.dart';

/// Initial splash screen matching the Lakki Market brand palette.
class SplashScreen extends StatefulWidget {
  const SplashScreen({
    super.key,
    this.autoNavigate = true,
  });

  /// Set to false in widget tests to avoid pending timer assertions.
  final bool autoNavigate;

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen>
    with SingleTickerProviderStateMixin {
  Timer? _timer;
  late final AnimationController _fadeCtrl = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 450),
  )..forward();

  @override
  void initState() {
    super.initState();
    if (widget.autoNavigate) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _bootstrap());
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _fadeCtrl.dispose();
    super.dispose();
  }

  Future<void> _bootstrap() async {
    if (!mounted) return;
    final state = AppScope.of(context);
    final started = DateTime.now();
    await state.initialize();
    final elapsed = DateTime.now().difference(started).inMilliseconds;
    final remaining = (900 - elapsed).clamp(0, 900);
    _timer = Timer(Duration(milliseconds: remaining), _navigateNext);
  }

  void _navigateNext() {
    if (!mounted) return;
    final state = AppScope.of(context);
    final Widget destination;
    if (state.isLoggedIn) {
      destination = const MainShellScreen();
    } else if (state.hasSeenOnboarding) {
      destination = const SignInScreen();
    } else {
      destination = const OnboardingScreen();
    }
    Navigator.of(context).pushReplacement(
      PageRouteBuilder<void>(
        transitionDuration: const Duration(milliseconds: 280),
        pageBuilder: (_, __, ___) => destination,
        transitionsBuilder: (_, anim, __, child) =>
            FadeTransition(opacity: anim, child: child),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor = isDark ? AppColors.black : AppColors.primaryGreen;

    return Scaffold(
      backgroundColor: bgColor,
      body: SafeArea(
        child: FadeTransition(
          opacity: _fadeCtrl,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 28),
            child: Column(
              children: [
                const Spacer(),
                Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const LakkiLogoBadge(
                        size: 136,
                        padding: 14,
                        borderRadius: 28,
                        showBorder: false,
                      ),
                      const SizedBox(height: 22),
                      Text(
                        l10n.t('app_name'),
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontSize: 30,
                          fontWeight: FontWeight.w700,
                          color: AppColors.white,
                          letterSpacing: -0.25,
                        ),
                      ),
                    ],
                  ),
                ),
                const Spacer(),
                Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    SizedBox(
                      width: 28,
                      height: 28,
                      child: CircularProgressIndicator(
                        strokeWidth: 2.5,
                        valueColor: AlwaysStoppedAnimation<Color>(
                          isDark ? AppColors.primaryGreen : AppColors.white,
                        ),
                        backgroundColor:
                            AppColors.white.withValues(alpha: 0.24),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Text(
                      l10n.t('loading_marketplace'),
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w500,
                        color: AppColors.white.withValues(alpha: 0.92),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
