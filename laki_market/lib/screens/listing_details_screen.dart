import 'package:flutter/material.dart';

import '../l10n/app_localizations.dart';
import '../models/marketplace_models.dart';
import '../services/share_service.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/brand_widgets.dart';
import '../widgets/main_widgets.dart';
import '../widgets/video_player_box.dart';
import 'chat_details_screen.dart';
import 'image_gallery_screen.dart';
import 'profile_sub_screens.dart';
import 'sign_in_screen.dart';

/// Product / Listing Details screen matching the Lakki Market layout.
class ListingDetailsScreen extends StatefulWidget {
  const ListingDetailsScreen({super.key, required this.listing});

  final ListingItem listing;

  @override
  State<ListingDetailsScreen> createState() => _ListingDetailsScreenState();
}

class _ListingDetailsScreenState extends State<ListingDetailsScreen> {
  int _selectedImageIndex = 0;

  void _openGallery() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ImageGalleryScreen(
          images: widget.listing.images,
          initialIndex: _selectedImageIndex,
          caption: '${widget.listing.title} — Front & Side View',
        ),
      ),
    );
  }

  void _openChat() {
    final state = AppScope.of(context);
    if (!state.isLoggedIn) {
      Navigator.of(context).push(
        MaterialPageRoute<void>(builder: (_) => const SignInScreen()),
      );
      return;
    }
    final thread = state.openOrCreateChat(widget.listing);
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ChatDetailsScreen(threadId: thread.id),
      ),
    );
  }

  void _toast(String text, {bool isError = false}) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(text),
        backgroundColor: isError ? AppColors.accentRed : AppColors.primaryGreen,
      ),
    );
  }

  Future<void> _handleCall() async {
    final state = AppScope.of(context);
    final l10n = AppLocalizations.of(context);
    if (!state.isLoggedIn) {
      _toast(l10n.t('login_required'), isError: true);
      Navigator.of(context).push(
        MaterialPageRoute<void>(builder: (_) => const SignInScreen()),
      );
      return;
    }
    final res = await state.contactService.callPhone(widget.listing.sellerPhone);
    if (!mounted) return;
    if (!res.success) {
      _toast(l10n.t(res.errorKey ?? 'call_unavailable'), isError: true);
    }
  }

  Future<void> _handleWhatsApp() async {
    final state = AppScope.of(context);
    final l10n = AppLocalizations.of(context);
    if (!state.isLoggedIn) {
      _toast(l10n.t('login_required'), isError: true);
      Navigator.of(context).push(
        MaterialPageRoute<void>(builder: (_) => const SignInScreen()),
      );
      return;
    }
    final res = await state.contactService.openWhatsApp(
      widget.listing.effectiveWhatsappPhone,
      message:
          'Assalam-o-Alaikum, I am interested in ${widget.listing.title} on Lakki Market.',
    );
    if (!mounted) return;
    if (!res.success) {
      _toast(l10n.t(res.errorKey ?? 'whatsapp_unavailable'), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final l10n = AppLocalizations.of(context);
    final item = widget.listing;
    final isSaved = state.isSaved(item.id);
    final images = item.images;
    final onSurface = Theme.of(context).colorScheme.onSurface;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;

    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              child: Row(
                children: [
                  _CircleAction(
                    icon: Icons.arrow_back,
                    iconColor: onSurface,
                    onTap: () => Navigator.of(context).pop(),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      l10n.t('listing_details'),
                      style: TextStyle(
                        fontSize: 19,
                        fontWeight: FontWeight.w700,
                        color: onSurface,
                      ),
                    ),
                  ),
                  _CircleAction(
                    icon: Icons.share_outlined,
                    iconColor: onSurface,
                    onTap: () async {
                      final res = await state.shareService.shareListing(item);
                      if (!mounted) return;
                      if (res.outcome == ShareOutcome.unavailable ||
                          res.outcome == ShareOutcome.error) {
                        _toast(l10n.t('share_unavailable'), isError: true);
                      }
                    },
                  ),
                  const SizedBox(width: 8),
                  _CircleAction(
                    icon: isSaved
                        ? Icons.bookmark_rounded
                        : Icons.bookmark_border_rounded,
                    iconColor: isSaved ? AppColors.primaryGreen : onSurface,
                    onTap: () => state.toggleSaved(item.id),
                  ),
                ],
              ),
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.only(bottom: 24),
                children: [
                  if (images.isEmpty &&
                      item.videoUrl != null &&
                      item.videoUrl!.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: LakkiVideoPlayerBox(
                        path: item.videoUrl!,
                        aspectRatio: 4 / 3,
                      ),
                    )
                  else if (images.isEmpty)
                    Container(
                      margin: const EdgeInsets.symmetric(horizontal: 16),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 20,
                        vertical: 32,
                      ),
                      decoration: BoxDecoration(
                        color: Color(
                          item.announcementColor ??
                              AppColors.announcementPalette.first.toARGB32(),
                        ),
                        borderRadius: BorderRadius.circular(18),
                      ),
                      child: Text(
                        item.description,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w700,
                          height: 1.45,
                          color: AppColors.white,
                        ),
                      ),
                    )
                  else
                    GestureDetector(
                      onTap: _openGallery,
                      child: Stack(
                        children: [
                          AspectRatio(
                            aspectRatio: 4 / 3,
                            child: LakkiListingImage(
                              path: images[_selectedImageIndex],
                              fit: BoxFit.cover,
                            ),
                          ),
                        if (item.isFeatured)
                          Positioned(
                            top: 12,
                            left: 12,
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 5,
                              ),
                              decoration: BoxDecoration(
                                color: AppColors.white,
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: const Text(
                                'Featured',
                                style: TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.accentRed,
                                ),
                              ),
                            ),
                          ),
                        Positioned(
                          bottom: 12,
                          right: 12,
                          child: GestureDetector(
                            onTap: _openGallery,
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 5,
                              ),
                              decoration: BoxDecoration(
                                color: AppColors.black.withValues(alpha: 0.78),
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: Text(
                                '${_selectedImageIndex + 1} / ${images.length}',
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  color: AppColors.white,
                                ),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (images.length > 1)
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                      child: SingleChildScrollView(
                        scrollDirection: Axis.horizontal,
                        child: Row(
                          children: List.generate(images.length, (i) {
                            final active = i == _selectedImageIndex;
                            return SizedBox(
                              width: 76,
                              child: GestureDetector(
                                onTap: () =>
                                    setState(() => _selectedImageIndex = i),
                                child: Container(
                                  margin: EdgeInsets.only(
                                    right: i < images.length - 1 ? 8 : 0,
                                  ),
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(10),
                                    border: Border.all(
                                      color: active
                                          ? AppColors.primaryGreen
                                          : AppColors.charcoal.withValues(
                                              alpha: 0.14,
                                            ),
                                      width: active ? 2 : 1,
                                    ),
                                  ),
                                  child: ClipRRect(
                                    borderRadius: BorderRadius.circular(8),
                                    child: AspectRatio(
                                      aspectRatio: 4 / 3,
                                      child: LakkiListingImage(
                                        path: images[i],
                                        fit: BoxFit.cover,
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            );
                          }),
                        ),
                      ),
                    ),
                  if (images.isNotEmpty &&
                      item.videoUrl != null &&
                      item.videoUrl!.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                      child: LakkiVideoPlayerBox(
                        path: item.videoUrl!,
                        aspectRatio: 16 / 9,
                      ),
                    ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Flexible(
                              child: FittedBox(
                                fit: BoxFit.scaleDown,
                                alignment: Alignment.centerLeft,
                                child: Text(
                                  item.formattedPrice,
                                  style: const TextStyle(
                                    fontSize: 24,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.primaryGreen,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        Directionality(
                          textDirection: item.listingLanguage == 'ur'
                              ? TextDirection.rtl
                              : TextDirection.ltr,
                          child: Text(
                            item.displayTitle(state.isUrdu),
                            style: TextStyle(
                              fontSize: 19,
                              fontWeight: FontWeight.w700,
                              color: onSurface,
                            ),
                          ),
                        ),
                        const SizedBox(height: 10),
                        Wrap(
                          spacing: 14,
                          runSpacing: 6,
                          children: [
                            _MetaTag(
                              icon: Icons.category_outlined,
                              label: (item.subcategory != null &&
                                      item.subcategory!.isNotEmpty)
                                  ? '${item.category} • ${item.subcategory}'
                                  : item.category,
                            ),
                            InkWell(
                              onTap: () => state.contactService.openMapLocation(
                                latitude: item.latitude,
                                longitude: item.longitude,
                                addressQuery:
                                    '${item.area}, ${item.district}, ${item.province}, Pakistan',
                              ),
                              child: _MetaTag(
                                icon: Icons.location_on_outlined,
                                label: item.locationText,
                              ),
                            ),
                            _MetaTag(
                              icon: Icons.schedule_outlined,
                              label: item.postedLabel,
                            ),
                            _MetaTag(
                              icon: Icons.visibility_outlined,
                              label: '${state.viewsFor(item.id) > 0 ? state.viewsFor(item.id) : 1} views',
                            ),
                          ],
                        ),
                        const SizedBox(height: 16),
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: Theme.of(context).cardColor,
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(
                              color: Theme.of(context).dividerColor,
                            ),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                l10n.t('description'),
                                style: TextStyle(
                                  fontSize: 15,
                                  fontWeight: FontWeight.w700,
                                  color: onSurface,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Text(
                                item.description,
                                style: TextStyle(
                                  fontSize: 13.5,
                                  height: 1.5,
                                  color: onSurfaceVariant,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 14),
                        Container(
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            color: AppColors.white,
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(
                              color: AppColors.charcoal.withValues(alpha: 0.12),
                            ),
                          ),
                          child: Row(
                            children: [
                              CircleAvatar(
                                radius: 22,
                                backgroundColor: AppColors.primaryGreen
                                    .withValues(alpha: 0.14),
                                child: Text(
                                  item.sellerName[0],
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.primaryGreen,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      item.sellerName,
                                      style: const TextStyle(
                                        fontSize: 14.5,
                                        fontWeight: FontWeight.w700,
                                        color: AppColors.black,
                                      ),
                                    ),
                                    Text(
                                      item.sellerSince,
                                      style: const TextStyle(
                                        fontSize: 12,
                                        color: AppColors.charcoal,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              OutlinedButton(
                                onPressed: () {
                                  Navigator.of(context).push(
                                    MaterialPageRoute<void>(
                                      builder: (_) => const MyPostsScreen(),
                                    ),
                                  );
                                },
                                style: OutlinedButton.styleFrom(
                                  minimumSize: const Size(0, 38),
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 14,
                                  ),
                                ),
                                child: const Text(
                                  'View Posts',
                                  style: TextStyle(fontSize: 12.5),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 14),
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            color: Theme.of(context).brightness == Brightness.dark
                                ? Theme.of(context).cardColor
                                : AppColors.softGreyGreen.withValues(alpha: 0.65),
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(
                              color: AppColors.primaryGreen.withValues(alpha: 0.25),
                            ),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  const Icon(
                                    Icons.verified_user_outlined,
                                    size: 18,
                                    color: AppColors.primaryGreen,
                                  ),
                                  const SizedBox(width: 8),
                                  Text(
                                    'Your safety matters to us!',
                                    style: TextStyle(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w700,
                                      color: onSurface,
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 8),
                              const _SafetyTipRow(
                                text: 'Only meet in public / crowded places.',
                              ),
                              const _SafetyTipRow(
                                text:
                                    'Never go alone to meet a buyer or seller; always take someone with you.',
                              ),
                              const _SafetyTipRow(
                                text:
                                    'Check and inspect the product properly before purchasing it.',
                              ),
                              const _SafetyTipRow(
                                text:
                                    'Never pay or transfer anything in advance before inspecting the product.',
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            Container(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 14),
              decoration: BoxDecoration(
                color: Theme.of(context).cardColor,
                border: Border(
                  top: BorderSide(color: Theme.of(context).dividerColor),
                ),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: ElevatedButton.icon(
                      onPressed: _handleCall,
                      icon: const Icon(Icons.call, size: 16),
                      label: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Text(l10n.t('call')),
                      ),
                      style: ElevatedButton.styleFrom(
                        minimumSize: const Size.fromHeight(46),
                        padding: const EdgeInsets.symmetric(horizontal: 6),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: _handleWhatsApp,
                      icon: BrandLogos.whatsapp(size: 17),
                      label: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Text(
                          l10n.t('whatsapp'),
                          style: const TextStyle(
                            color: BrandLogos.whatsappGreen,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      style: OutlinedButton.styleFrom(
                        backgroundColor:
                            BrandLogos.whatsappGreen.withValues(alpha: 0.14),
                        side: BorderSide(
                          color:
                              BrandLogos.whatsappGreen.withValues(alpha: 0.35),
                        ),
                        minimumSize: const Size.fromHeight(46),
                        padding: const EdgeInsets.symmetric(horizontal: 6),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: _openChat,
                      icon: Icon(
                        Icons.forum_outlined,
                        size: 16,
                        color: onSurface,
                      ),
                      label: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Text(l10n.t('chat')),
                      ),
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size.fromHeight(46),
                        padding: const EdgeInsets.symmetric(horizontal: 6),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CircleAction extends StatelessWidget {
  const _CircleAction({
    required this.icon,
    required this.onTap,
    this.iconColor = AppColors.black,
  });

  final IconData icon;
  final VoidCallback onTap;
  final Color iconColor;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        width: 38,
        height: 38,
        decoration: BoxDecoration(
          color: AppColors.charcoal.withValues(alpha: 0.05),
          shape: BoxShape.circle,
        ),
        child: Icon(icon, size: 19, color: iconColor),
      ),
    );
  }
}

class _MetaTag extends StatelessWidget {
  const _MetaTag({required this.icon, required this.label});

  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 15, color: onSurfaceVariant),
        const SizedBox(width: 5),
        Flexible(
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(fontSize: 12.5, color: onSurfaceVariant),
          ),
        ),
      ],
    );
  }
}

class _SafetyTipRow extends StatelessWidget {
  const _SafetyTipRow({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    return Padding(
      padding: const EdgeInsets.only(bottom: 5),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Padding(
            padding: EdgeInsets.only(top: 5),
            child: Icon(
              Icons.circle,
              size: 5,
              color: AppColors.primaryGreen,
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              text,
              style: TextStyle(
                fontSize: 12,
                height: 1.35,
                color: onSurfaceVariant,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
