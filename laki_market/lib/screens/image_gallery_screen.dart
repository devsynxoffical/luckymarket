import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../theme/app_colors.dart';
import '../theme/app_theme.dart';
import '../widgets/main_widgets.dart';

/// Full-screen swipeable image gallery opened from Listing Details.
class ImageGalleryScreen extends StatefulWidget {
  const ImageGalleryScreen({
    super.key,
    required this.images,
    this.initialIndex = 0,
    this.caption = 'Honda CG 125 2023 Red — Front & Side View',
  });

  final List<String> images;
  final int initialIndex;
  final String caption;

  @override
  State<ImageGalleryScreen> createState() => _ImageGalleryScreenState();
}

class _ImageGalleryScreenState extends State<ImageGalleryScreen> {
  late final PageController _controller = PageController(
    initialPage: widget.initialIndex,
  );
  late int _index = widget.initialIndex;
  SystemUiOverlayStyle? _restoreStyle;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _restoreStyle = AppTheme.systemUiOverlayStyleFor(context);
    AppTheme.applyNativeSystemBars(
      const SystemUiOverlayStyle(
        statusBarColor: AppColors.black,
        statusBarIconBrightness: Brightness.light,
        statusBarBrightness: Brightness.dark,
        systemNavigationBarColor: AppColors.black,
        systemNavigationBarDividerColor: AppColors.black,
        systemNavigationBarIconBrightness: Brightness.light,
      ),
    );
  }

  @override
  void dispose() {
    if (_restoreStyle != null) {
      AppTheme.applyNativeSystemBars(_restoreStyle!);
    }
    _controller.dispose();
    super.dispose();
  }

  void _jumpTo(int i) {
    setState(() => _index = i);
    _controller.animateToPage(
      i,
      duration: const Duration(milliseconds: 220),
      curve: Curves.easeOut,
    );
  }

  @override
  Widget build(BuildContext context) {
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: const SystemUiOverlayStyle(
        statusBarColor: AppColors.black,
        statusBarIconBrightness: Brightness.light,
        statusBarBrightness: Brightness.dark,
        systemNavigationBarColor: AppColors.black,
        systemNavigationBarDividerColor: AppColors.black,
        systemNavigationBarIconBrightness: Brightness.light,
      ),
      child: Scaffold(
        backgroundColor: AppColors.black,
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  IconButton(
                    onPressed: () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close, color: AppColors.white),
                    style: IconButton.styleFrom(
                      backgroundColor: AppColors.charcoal,
                    ),
                  ),
                  Text(
                    '${_index + 1} / ${widget.images.length}',
                    style: const TextStyle(
                      fontSize: 16,
                      color: AppColors.white,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  IconButton(
                    onPressed: () {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text('Photo link copied.'),
                          backgroundColor: AppColors.primaryGreen,
                        ),
                      );
                    },
                    icon: const Icon(Icons.share_outlined, color: AppColors.white),
                    style: IconButton.styleFrom(
                      backgroundColor: AppColors.charcoal,
                    ),
                  ),
                ],
              ),
              Expanded(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Expanded(
                      child: PageView.builder(
                        controller: _controller,
                        itemCount: widget.images.length,
                        onPageChanged: (i) => setState(() => _index = i),
                        itemBuilder: (_, i) => InteractiveViewer(
                          child: Center(
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(14),
                              child: LakkiListingImage(
                                path: widget.images[i],
                                fit: BoxFit.contain,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Text(
                      widget.caption,
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 13.5,
                        color: AppColors.white.withValues(alpha: 0.85),
                      ),
                    ),
                  ],
                ),
              ),
              if (widget.images.length > 1) ...[
                const SizedBox(height: 14),
                Row(
                  children: List.generate(widget.images.length, (i) {
                    final active = i == _index;
                    return Expanded(
                      child: GestureDetector(
                        onTap: () => _jumpTo(i),
                        child: Container(
                          margin: EdgeInsets.only(
                            right: i < widget.images.length - 1 ? 8 : 0,
                          ),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(
                              color: active
                                  ? AppColors.primaryGreen
                                  : AppColors.charcoal,
                              width: active ? 2 : 1,
                            ),
                          ),
                          child: Opacity(
                            opacity: active ? 1.0 : 0.6,
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(8),
                              child: LakkiListingImage(
                                path: widget.images[i],
                                height: 60,
                                fit: BoxFit.cover,
                              ),
                            ),
                          ),
                        ),
                      ),
                    );
                  }),
                ),
              ],
            ],
          ),
        ),
      ),
      ),
    );
  }
}
