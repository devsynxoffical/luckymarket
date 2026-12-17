import 'dart:async';

import 'package:flutter/material.dart';

import '../models/banner_models.dart';
import '../theme/app_colors.dart';
import 'main_widgets.dart';

/// Reusable, lifecycle-aware promotional banner slider.
/// Receives banner data independently from UI so Admin Panel data can plug in directly.
class BannerSlider extends StatefulWidget {
  const BannerSlider({
    super.key,
    required this.banners,
    required this.onBannerTap,
    this.autoSlideInterval = const Duration(seconds: 4),
    this.height = 136,
  });

  final List<PromotionalBanner> banners;
  final ValueChanged<PromotionalBanner> onBannerTap;
  final Duration autoSlideInterval;
  final double height;

  @override
  State<BannerSlider> createState() => _BannerSliderState();
}

class _BannerSliderState extends State<BannerSlider>
    with WidgetsBindingObserver {
  final PageController _controller = PageController();
  Timer? _timer;
  int _currentIndex = 0;
  bool _isUserInteracting = false;
  bool _isAppActive = true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _startAutoSlide();
  }

  @override
  void didUpdateWidget(covariant BannerSlider oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.banners.length != widget.banners.length) {
      if (_currentIndex >= widget.banners.length) {
        _currentIndex = 0;
      }
      _restartAutoSlide();
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final active = state == AppLifecycleState.resumed;
    if (_isAppActive == active) return;
    _isAppActive = active;
    if (active) {
      _startAutoSlide();
    } else {
      _stopAutoSlide();
    }
  }

  void _startAutoSlide() {
    _timer?.cancel();
    if (widget.banners.length <= 1 || !_isAppActive) return;
    _timer = Timer.periodic(widget.autoSlideInterval, (_) {
      if (!mounted ||
          !_isAppActive ||
          _isUserInteracting ||
          !_controller.hasClients ||
          widget.banners.length <= 1) {
        return;
      }
      final next = (_currentIndex + 1) % widget.banners.length;
      _controller.animateToPage(
        next,
        duration: const Duration(milliseconds: 420),
        curve: Curves.easeOutCubic,
      );
    });
  }

  void _stopAutoSlide() {
    _timer?.cancel();
    _timer = null;
  }

  void _restartAutoSlide() {
    _stopAutoSlide();
    _startAutoSlide();
  }

  @override
  void dispose() {
    _stopAutoSlide();
    _controller.dispose();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (widget.banners.isEmpty) return const SizedBox.shrink();

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        SizedBox(
          height: widget.height,
          child: NotificationListener<ScrollNotification>(
            onNotification: (notification) {
              if (notification is ScrollStartNotification &&
                  notification.dragDetails != null) {
                _isUserInteracting = true;
              } else if (notification is ScrollEndNotification) {
                _isUserInteracting = false;
              }
              return false;
            },
            child: PageView.builder(
              controller: _controller,
              itemCount: widget.banners.length,
              onPageChanged: (idx) {
                if (!mounted) return;
                setState(() => _currentIndex = idx);
              },
              itemBuilder: (context, index) {
                return _PromoBannerCard(
                  banner: widget.banners[index],
                  onTap: () => widget.onBannerTap(widget.banners[index]),
                );
              },
            ),
          ),
        ),
        if (widget.banners.length > 1) ...[
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: List.generate(widget.banners.length, (i) {
              final active = i == _currentIndex;
              return AnimatedContainer(
                duration: const Duration(milliseconds: 220),
                margin: const EdgeInsets.symmetric(horizontal: 3),
                width: active ? 18 : 6,
                height: 6,
                decoration: BoxDecoration(
                  color: active
                      ? AppColors.primaryGreen
                      : AppColors.primaryGreen.withValues(alpha: 0.25),
                  borderRadius: BorderRadius.circular(999),
                ),
              );
            }),
          ),
        ],
      ],
    );
  }
}

class _PromoBannerCard extends StatelessWidget {
  const _PromoBannerCard({
    required this.banner,
    required this.onTap,
  });

  final PromotionalBanner banner;
  final VoidCallback onTap;

  Color _parseColor(String hex) {
    final cleaned = hex.replaceFirst('#', '');
    return Color(int.tryParse('FF$cleaned', radix: 16) ?? 0xFF176B45);
  }

  List<Color> _parseGradient(String hex) {
    final parts = hex
        .split('|')
        .map((e) => e.trim())
        .where((e) => e.isNotEmpty)
        .toList();
    if (parts.length >= 2) {
      final first = _parseColor(parts[0]);
      final second = _parseColor(parts[1]);
      final mid = Color.lerp(first, second, 0.5)!;
      return [first, mid, second];
    }
    final base = _parseColor(hex);
    return [base, Color.lerp(base, const Color(0xFF0C3B26), 0.4)!];
  }

  @override
  Widget build(BuildContext context) {
    final gradientColors = _parseGradient(banner.backgroundColorHex);
    final baseColor = gradientColors.first;
    final isRedDominant =
        banner.backgroundColorHex.toUpperCase().startsWith('#AD') ||
            banner.backgroundColorHex.toUpperCase().startsWith('#9A');
    final badgeBg = isRedDominant
        ? AppColors.primaryGreen.withValues(alpha: 0.92)
        : AppColors.accentRed.withValues(alpha: 0.92);

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Material(
        color: Colors.transparent,
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(14),
          child: Ink(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                stops: gradientColors.length == 3
                    ? const [0.0, 0.52, 1.0]
                    : null,
                colors: gradientColors,
              ),
              borderRadius: BorderRadius.circular(14),
              boxShadow: [
                BoxShadow(
                  color: baseColor.withValues(alpha: 0.16),
                  blurRadius: 10,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(14),
              child: Row(
                children: [
                  Expanded(
                    flex: 12,
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(14, 10, 10, 10),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          if ((banner.badgeText ?? '').isNotEmpty)
                            Container(
                              margin: const EdgeInsets.only(bottom: 5),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 8,
                                vertical: 3,
                              ),
                              decoration: BoxDecoration(
                                color: badgeBg,
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: Text(
                                banner.badgeText!,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w700,
                                  letterSpacing: 0.2,
                                  color: AppColors.white,
                                ),
                              ),
                            ),
                          Text(
                            Localizations.localeOf(context).languageCode == 'ur' &&
                                    (banner.titleUr ?? '').isNotEmpty
                                ? banner.titleUr!
                                : banner.title,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 15.5,
                              fontWeight: FontWeight.w700,
                              color: AppColors.white,
                              height: 1.18,
                            ),
                          ),
                          if ((banner.subtitle ?? '').isNotEmpty ||
                              (banner.subtitleUr ?? '').isNotEmpty) ...[
                            const SizedBox(height: 4),
                            Flexible(
                              child: Text(
                                Localizations.localeOf(context).languageCode ==
                                            'ur' &&
                                        (banner.subtitleUr ?? '').isNotEmpty
                                    ? banner.subtitleUr!
                                    : (banner.subtitle ?? ''),
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w500,
                                  color: AppColors.white.withValues(alpha: 0.9),
                                  height: 1.2,
                                ),
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                  if (banner.imageUrl.isNotEmpty)
                    Expanded(
                      flex: 9,
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(0, 10, 10, 10),
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(10),
                          child: SizedBox.expand(
                            child: LakkiListingImage(
                              path: banner.imageUrl,
                              fit: BoxFit.cover,
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
