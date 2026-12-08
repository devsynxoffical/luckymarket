import 'package:flutter/material.dart';

import '../data/dummy_catalog.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../theme/app_theme.dart';
import 'main_shell_screen.dart';
import 'sign_in_screen.dart';

class _OnboardingSlide {
  const _OnboardingSlide({
    required this.title,
    required this.description,
    this.imageAsset,
    this.icon,
  });

  final String title;
  final String description;
  final String? imageAsset;
  final IconData? icon;
}

/// Onboarding carousel introducing Lakki Market features.
class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key});

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final PageController _pageController = PageController();
  int _currentPage = 0;

  static const List<_OnboardingSlide> _slides = [
    _OnboardingSlide(
      title: 'Buy and sell in your area',
      description:
          'Browse motorcycles, cars, phones, tractors, and property near you. '
          'Call or message sellers directly with one tap.',
      imageAsset: AppTheme.onboardingBikeAsset,
    ),
    _OnboardingSlide(
      title: 'Direct call & message',
      description:
          'Connect directly with local buyers and sellers in Lakki Marwat and '
          'across Pakistan with zero middlemen.',
      imageAsset: DummyCatalog.carImage,
      icon: Icons.support_agent_rounded,
    ),
    _OnboardingSlide(
      title: 'Post your ad in seconds',
      description:
          'Snap photos, set your price, and reach thousands of nearby buyers '
          'in just a few taps.',
      imageAsset: DummyCatalog.mobileImage,
      icon: Icons.add_a_photo_outlined,
    ),
  ];

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  void _goToSignIn() {
    AppScope.of(context).completeOnboarding();
    Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(builder: (_) => const SignInScreen()),
    );
  }

  void _browseAsGuest() {
    AppScope.of(context).continueAsGuest();
    Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(builder: (_) => const MainShellScreen()),
    );
  }

  void _onNext() {
    if (_currentPage < _slides.length - 1) {
      _pageController.nextPage(
        duration: const Duration(milliseconds: 250),
        curve: Curves.easeOut,
      );
    } else {
      _goToSignIn();
    }
  }

  @override
  Widget build(BuildContext context) {
    final isLastPage = _currentPage == _slides.length - 1;

    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    children: List.generate(_slides.length, (index) {
                      final isActive = index == _currentPage;
                      return AnimatedContainer(
                        duration: const Duration(milliseconds: 200),
                        margin: const EdgeInsets.only(right: 6),
                        width: isActive ? 24 : 8,
                        height: 8,
                        decoration: BoxDecoration(
                          color: isActive
                              ? AppColors.primaryGreen
                              : AppColors.charcoal.withValues(alpha: 0.22),
                          borderRadius: BorderRadius.circular(999),
                        ),
                      );
                    }),
                  ),
                  TextButton(
                    onPressed: _goToSignIn,
                    child: const Text('Skip'),
                  ),
                ],
              ),
              Expanded(
                child: PageView.builder(
                  controller: _pageController,
                  itemCount: _slides.length,
                  onPageChanged: (index) {
                    setState(() => _currentPage = index);
                  },
                  itemBuilder: (context, index) {
                    final slide = _slides[index];
                    return LayoutBuilder(
                      builder: (context, constraints) {
                        return SingleChildScrollView(
                          child: ConstrainedBox(
                            constraints: BoxConstraints(
                              minHeight: constraints.maxHeight,
                            ),
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                if (slide.imageAsset != null)
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(20),
                                    child: ConstrainedBox(
                                      constraints: const BoxConstraints(
                                        maxHeight: 280,
                                      ),
                                      child: AspectRatio(
                                        aspectRatio: 4 / 3,
                                        child: Image.asset(
                                          slide.imageAsset!,
                                          fit: BoxFit.cover,
                                          errorBuilder: (_, _, _) =>
                                              _FallbackVisual(
                                            icon: Icons.two_wheeler_rounded,
                                          ),
                                        ),
                                      ),
                                    ),
                                  )
                                else
                                  _FallbackVisual(
                                    icon:
                                        slide.icon ?? Icons.storefront_rounded,
                                  ),
                                const SizedBox(height: 24),
                                Text(
                                  slide.title,
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    fontSize: 24,
                                    fontWeight: FontWeight.w700,
                                    color:
                                        Theme.of(context).colorScheme.onSurface,
                                    letterSpacing: -0.25,
                                  ),
                                ),
                                const SizedBox(height: 12),
                                Text(
                                  slide.description,
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    fontSize: 14,
                                    height: 1.5,
                                    color: Theme.of(context)
                                        .colorScheme
                                        .onSurfaceVariant,
                                  ),
                                ),
                                const SizedBox(height: 16),
                              ],
                            ),
                          ),
                        );
                      },
                    );
                  },
                ),
              ),
              Column(
                children: [
                  ElevatedButton(
                    onPressed: _onNext,
                    child: Text(isLastPage ? 'Get Started' : 'Next'),
                  ),
                  const SizedBox(height: 10),
                  OutlinedButton(
                    onPressed: _browseAsGuest,
                    child: const Text('Browse as Guest'),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _FallbackVisual extends StatelessWidget {
  const _FallbackVisual({required this.icon});

  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      height: 230,
      decoration: BoxDecoration(
        color: AppColors.charcoal.withValues(alpha: 0.05),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppColors.charcoal.withValues(alpha: 0.12)),
      ),
      child: Center(
        child: Container(
          width: 96,
          height: 96,
          decoration: BoxDecoration(
            color: AppColors.primaryGreen.withValues(alpha: 0.12),
            shape: BoxShape.circle,
          ),
          child: Icon(
            icon,
            size: 48,
            color: AppColors.primaryGreen,
          ),
        ),
      ),
    );
  }
}
