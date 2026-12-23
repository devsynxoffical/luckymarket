import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../config/backend_config.dart';
import '../l10n/app_localizations.dart';
import '../models/banner_models.dart';
import '../models/marketplace_models.dart';
import '../services/api_client.dart';
import '../services/share_service.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../theme/app_theme.dart';
import '../widgets/banner_slider.dart';
import '../widgets/brand_widgets.dart';
import '../widgets/main_widgets.dart';
import '../widgets/video_player_box.dart';
import 'chat_details_screen.dart';
import 'image_gallery_screen.dart';
import 'profile_sub_screens.dart';
import 'promote_post_screen.dart';
import 'seller_profile_screen.dart';
import 'shop_profile_screen.dart';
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
  bool _showTranslated = false;
  bool _translating = false;
  String? _translatedTitle;
  String? _translatedDesc;
  bool _loadingRelated = false;
  bool _fetchedRemote = false;
  List<ListingItem> _remoteRelated = const [];

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_fetchedRemote && BackendConfig.isApiEnabled) {
      _fetchedRemote = true;
      _loadRemoteRelatedAndBanners();
    }
  }

  Future<void> _loadRemoteRelatedAndBanners() async {
    final state = AppScope.of(context);
    const api = ApiClient();
    if (mounted) {
      setState(() => _loadingRelated = true);
    }
    try {
      final results = await Future.wait([
        api.get(
          '/api/v1/listings',
          query: {
            'category': widget.listing.category,
            'limit': '10',
          },
        ),
        api.get('/api/v1/banners'),
      ]);
      if (!mounted) return;
      final listingsResp = results[0];
      if (listingsResp.ok && listingsResp.data is Map<String, dynamic>) {
        final rawList = (listingsResp.data as Map<String, dynamic>)['listings']
                as List<dynamic>? ??
            const [];
        final parsed = rawList
            .whereType<Map<String, dynamic>>()
            .map(ListingItem.fromJson)
            .where((e) => e.id != widget.listing.id && !e.isShopOnly)
            .toList();
        setState(() => _remoteRelated = parsed);
      }
      final bannersResp = results[1];
      if (bannersResp.ok && bannersResp.data is Map<String, dynamic>) {
        final rawBanners =
            (bannersResp.data as Map<String, dynamic>)['banners']
                    as List<dynamic>? ??
                const [];
        final parsedBanners = rawBanners
            .whereType<Map<String, dynamic>>()
            .map(PromotionalBanner.fromJson)
            .where((b) => b.isCurrentlyActive)
            .toList();
        state.setBannersFromBackend(parsedBanners);
      }
    } catch (_) {
      // Keep local state gracefully when offline.
    } finally {
      if (mounted) {
        setState(() => _loadingRelated = false);
      }
    }
  }

  List<ListingItem> _computeRelatedListings(AppState state) {
    final item = widget.listing;
    final seen = <String>{item.id};
    final combined = <ListingItem>[];
    for (final candidate in [..._remoteRelated, ...state.activeListings]) {
      if (seen.contains(candidate.id)) continue;
      if (candidate.isShopOnly && !item.isShopOnly) continue;
      if (candidate.category != item.category) continue;
      seen.add(candidate.id);
      combined.add(candidate);
    }
    combined.sort((a, b) {
      final aSub = a.subcategory != null && a.subcategory == item.subcategory
          ? 0
          : 1;
      final bSub = b.subcategory != null && b.subcategory == item.subcategory
          ? 0
          : 1;
      return aSub.compareTo(bSub);
    });
    return combined.take(8).toList();
  }

  void _handleBannerTap(PromotionalBanner banner) {
    final state = AppScope.of(context);
    final target = banner.effectiveTarget?.trim() ?? '';
    switch (banner.actionType) {
      case BannerActionType.listing:
        final found = state.activeListings
            .where((e) => e.id == target)
            .firstOrNull;
        if (found != null) {
          Navigator.of(context).push(
            MaterialPageRoute<void>(
              builder: (_) => ListingDetailsScreen(listing: found),
            ),
          );
        }
      case BannerActionType.shop:
        if (target.isNotEmpty) {
          Navigator.of(context).push(
            MaterialPageRoute<void>(
              builder: (_) => ShopProfileScreen(shopId: target),
            ),
          );
        }
      case BannerActionType.url:
        if (target.isNotEmpty) {
          state.contactService.openExternalLink(target);
        }
      case BannerActionType.category:
      case BannerActionType.none:
        break;
    }
  }

  Future<String?> _translateText(String text, {required String to}) async {
    final trimmed = text.trim();
    if (trimmed.isEmpty) return '';
    final from = to == 'ur' ? 'en' : 'ur';
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 6);
    try {
      final uri = Uri.https('api.mymemory.translated.net', '/get', {
        'q': trimmed,
        'langpair': '$from|$to',
      });
      final req = await client.getUrl(uri);
      final resp = await req.close();
      if (resp.statusCode != 200) return null;
      final body = await resp.transform(utf8.decoder).join();
      final decoded = jsonDecode(body) as Map<String, dynamic>;
      final translated =
          (decoded['responseData'] as Map<String, dynamic>?)?['translatedText']
              as String?;
      if (translated == null || translated.trim().isEmpty) return null;
      return translated.trim();
    } catch (_) {
      return null;
    } finally {
      client.close(force: true);
    }
  }

  Future<void> _toggleTranslation(ListingItem item) async {
    if (_showTranslated) {
      setState(() => _showTranslated = false);
      return;
    }
    final targetLang = item.listingLanguage == 'ur' ? 'en' : 'ur';
    if (targetLang == 'ur' &&
        (item.titleUr?.trim().isNotEmpty == true ||
            item.descriptionUr?.trim().isNotEmpty == true)) {
      setState(() {
        _translatedTitle = item.titleUr?.trim().isNotEmpty == true
            ? item.titleUr
            : item.title;
        _translatedDesc = item.descriptionUr?.trim().isNotEmpty == true
            ? item.descriptionUr
            : item.description;
        _showTranslated = true;
      });
      return;
    }
    if (_translatedTitle != null || _translatedDesc != null) {
      setState(() => _showTranslated = true);
      return;
    }
    setState(() => _translating = true);
    final tTitle = await _translateText(item.title, to: targetLang);
    final tDesc = await _translateText(item.description, to: targetLang);
    if (!mounted) return;
    if (tTitle == null && tDesc == null) {
      setState(() => _translating = false);
      _toast(
        'Translation unavailable right now. Check your internet connection.',
        isError: true,
      );
      return;
    }
    setState(() {
      _translating = false;
      _translatedTitle = tTitle ?? item.title;
      _translatedDesc = tDesc ?? item.description;
      _showTranslated = true;
    });
  }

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
    if (widget.listing.chatOnly || widget.listing.hidePhone) {
      _toast('Contact via Chat only for this post.');
      return;
    }
    if (widget.listing.effectiveOwnerId == state.userId &&
        !state.showCallNumber) {
      _toast('Call number is hidden by privacy settings.');
      return;
    }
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
    if (widget.listing.chatOnly || widget.listing.hidePhone) {
      _toast('Contact via Chat only for this post.');
      return;
    }
    if (widget.listing.effectiveOwnerId == state.userId &&
        !state.showWhatsappNumber) {
      _toast('WhatsApp number is hidden by privacy settings.');
      return;
    }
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

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: AppTheme.systemUiOverlayStyleFor(context),
      child: Scaffold(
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
                            const SizedBox(width: 8),
                            InkWell(
                              onTap: _translating
                                  ? null
                                  : () => _toggleTranslation(item),
                              borderRadius: BorderRadius.circular(6),
                              child: Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 4,
                                  vertical: 2,
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    if (_translating)
                                      const SizedBox(
                                        width: 12,
                                        height: 12,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 1.8,
                                        ),
                                      )
                                    else
                                      const Icon(
                                        Icons.translate,
                                        size: 14,
                                        color: AppColors.primaryGreen,
                                      ),
                                    const SizedBox(width: 4),
                                    Text(
                                      _showTranslated
                                          ? 'Show Original Text'
                                          : 'Show Translation',
                                      style: const TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w700,
                                        color: AppColors.primaryGreen,
                                        decoration: TextDecoration.underline,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ],
                        ),
                        Divider(
                          height: 18,
                          thickness: 0.6,
                          color: Theme.of(context)
                              .dividerColor
                              .withValues(alpha: 0.45),
                        ),
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              child: Directionality(
                                textDirection: (_showTranslated
                                        ? item.listingLanguage != 'ur'
                                        : item.listingLanguage == 'ur')
                                    ? TextDirection.rtl
                                    : TextDirection.ltr,
                                child: Text(
                                  _showTranslated
                                      ? (_translatedTitle ??
                                          item.displayTitle(state.isUrdu))
                                      : item.title,
                                  style: TextStyle(
                                    fontSize: 19,
                                    fontWeight: FontWeight.w700,
                                    color: onSurface,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Wrap(
                          spacing: 10,
                          runSpacing: 6,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            _MetaTag(
                              icon: Icons.category_outlined,
                              label: (item.subcategory != null &&
                                      item.subcategory!.isNotEmpty)
                                  ? item.subcategory!
                                  : item.category,
                            ),
                            _MetaTag(
                              icon: Icons.schedule_outlined,
                              label: item.timeAgo,
                            ),
                            _MetaTag(
                              icon: Icons.visibility_outlined,
                              label:
                                  '${state.viewsFor(item.id) > 0 ? state.viewsFor(item.id) : 1} views',
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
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
                            color: AppColors.primaryGreen,
                            underline: true,
                          ),
                        ),
                        if (item.attributes.isNotEmpty) ...[
                          const SizedBox(height: 12),
                          Wrap(
                            spacing: 8,
                            runSpacing: 6,
                            children: item.attributes.entries
                                .where((e) => e.value.trim().isNotEmpty)
                                .map(
                                  (e) => Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 10,
                                      vertical: 5,
                                    ),
                                    decoration: BoxDecoration(
                                      color: Theme.of(context).cardColor,
                                      borderRadius: BorderRadius.circular(8),
                                      border: Border.all(
                                        color: AppColors.primaryGreen
                                            .withValues(alpha: 0.35),
                                      ),
                                    ),
                                    child: Text(
                                      '${e.key}: ${e.value}',
                                      style: TextStyle(
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w600,
                                        color: onSurface,
                                      ),
                                    ),
                                  ),
                                )
                                .toList(),
                          ),
                        ],
                        Divider(
                          height: 20,
                          thickness: 0.6,
                          color: Theme.of(context)
                              .dividerColor
                              .withValues(alpha: 0.45),
                        ),
                        Text(
                          l10n.t('description'),
                          style: TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w700,
                            color: onSurface,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Directionality(
                          textDirection: (_showTranslated
                                  ? item.listingLanguage != 'ur'
                                  : item.listingLanguage == 'ur')
                              ? TextDirection.rtl
                              : TextDirection.ltr,
                          child: Text(
                            _showTranslated
                                ? (_translatedDesc ??
                                    item.displayDescription(state.isUrdu))
                                : item.description,
                            style: TextStyle(
                              fontSize: 13.5,
                              height: 1.5,
                              color: onSurfaceVariant,
                            ),
                          ),
                        ),
                        const SizedBox(height: 14),
                        Container(
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            color: Theme.of(context).cardColor,
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(
                              color: Theme.of(context).dividerColor,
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
                                child: InkWell(
                                  onTap: () {
                                    Navigator.of(context).push(
                                      MaterialPageRoute<void>(
                                        builder: (_) =>
                                            (item.isShopOnly &&
                                                    item.shopId != null)
                                                ? ShopProfileScreen(
                                                    shopId: item.shopId!,
                                                  )
                                                : SellerProfileScreen(
                                                    sellerId:
                                                        item.effectiveOwnerId,
                                                    sellerName: item.sellerName,
                                                    sellerSince:
                                                        item.sellerSince,
                                                    shopId: item.shopId,
                                                  ),
                                      ),
                                    );
                                  },
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        item.sellerName,
                                        style: TextStyle(
                                          fontSize: 14.5,
                                          fontWeight: FontWeight.w700,
                                          color: onSurface,
                                        ),
                                      ),
                                      Text(
                                        item.sellerSince,
                                        style: TextStyle(
                                          fontSize: 12,
                                          color: onSurfaceVariant,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                              if (!item.isShopOnly)
                                OutlinedButton(
                                  onPressed: () {
                                    Navigator.of(context).push(
                                      MaterialPageRoute<void>(
                                        builder: (_) => SellerProfileScreen(
                                          sellerId: item.effectiveOwnerId,
                                          sellerName: item.sellerName,
                                          sellerSince: item.sellerSince,
                                          shopId: item.shopId,
                                        ),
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
                        if (item.isShopOnly && item.shopId != null)
                          Builder(
                            builder: (context) {
                              final shop = state.shopById(item.shopId!);
                              if (shop == null) return const SizedBox.shrink();
                              return Container(
                                margin: const EdgeInsets.only(top: 12),
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  color: Theme.of(context).cardColor,
                                  borderRadius: BorderRadius.circular(14),
                                  border: Border.all(
                                    color: AppColors.primaryGreen
                                        .withValues(alpha: 0.35),
                                  ),
                                ),
                                child: Row(
                                  children: [
                                    const Icon(
                                      Icons.storefront_outlined,
                                      color: AppColors.primaryGreen,
                                      size: 24,
                                    ),
                                    const SizedBox(width: 10),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Row(
                                            children: [
                                              Flexible(
                                                child: Text(
                                                  shop.name,
                                                  maxLines: 1,
                                                  overflow:
                                                      TextOverflow.ellipsis,
                                                  style: TextStyle(
                                                    fontSize: 13.5,
                                                    fontWeight: FontWeight.w700,
                                                    color: onSurface,
                                                  ),
                                                ),
                                              ),
                                              if (shop.showVerifiedBadge) ...[
                                                const SizedBox(width: 4),
                                                const Icon(
                                                  Icons.verified,
                                                  size: 14,
                                                  color: Color(0xFF1D9BF0),
                                                ),
                                              ],
                                            ],
                                          ),
                                          Text(
                                            'Shop ID: ${shop.shortId} • ${shop.locationDisplay}',
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: TextStyle(
                                              fontSize: 11.5,
                                              color: onSurfaceVariant,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    const SizedBox(width: 8),
                                    ElevatedButton(
                                      onPressed: () {
                                        Navigator.of(context).push(
                                          MaterialPageRoute<void>(
                                            builder: (_) => ShopProfileScreen(
                                              shopId: shop.id,
                                            ),
                                          ),
                                        );
                                      },
                                      style: ElevatedButton.styleFrom(
                                        minimumSize: const Size(0, 34),
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: 12,
                                        ),
                                      ),
                                      child: const Text(
                                        'View Shop',
                                        style: TextStyle(fontSize: 12),
                                      ),
                                    ),
                                  ],
                                ),
                              );
                            },
                          ),
                        if (state.isLoggedIn &&
                            item.effectiveOwnerId == state.userId &&
                            !item.isFeatured &&
                            item.status == PostStatus.active) ...[
                          const SizedBox(height: 12),
                          SizedBox(
                            width: double.infinity,
                            child: OutlinedButton.icon(
                              onPressed: () {
                                Navigator.of(context).push(
                                  MaterialPageRoute<void>(
                                    builder: (_) =>
                                        PromotePostScreen(listing: item),
                                  ),
                                );
                              },
                              icon: const Icon(
                                Icons.rocket_launch_outlined,
                                size: 17,
                                color: AppColors.primaryGreen,
                              ),
                              label: const Text(
                                'Promote Post (Featured Boost)',
                                style: TextStyle(
                                  color: AppColors.primaryGreen,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          ),
                        ],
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
                              const _SafetyTipRow(
                                text:
                                    'Lakki Market does not charge any commission on deals, and the platform is not responsible for any loss, fraud, dispute, or issue arising from transactions between buyers and sellers.',
                              ),
                            ],
                          ),
                        ),
                        Builder(
                          builder: (context) {
                            final related = _computeRelatedListings(state);
                            if (_loadingRelated && related.isEmpty) {
                              return const Padding(
                                padding: EdgeInsets.symmetric(vertical: 20),
                                child: Center(
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                  ),
                                ),
                              );
                            }
                            if (related.isEmpty) {
                              return const SizedBox.shrink();
                            }
                            return Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const SizedBox(height: 18),
                                Text(
                                  'Related Posts',
                                  style: TextStyle(
                                    fontSize: 15,
                                    fontWeight: FontWeight.w700,
                                    color: onSurface,
                                  ),
                                ),
                                const SizedBox(height: 10),
                                SizedBox(
                                  height: 196,
                                  child: ListView.separated(
                                    scrollDirection: Axis.horizontal,
                                    itemCount: related.length,
                                    separatorBuilder: (_, _) =>
                                        const SizedBox(width: 10),
                                    itemBuilder: (context, idx) {
                                      final rel = related[idx];
                                      return InkWell(
                                        onTap: () {
                                          Navigator.of(context).push(
                                            MaterialPageRoute<void>(
                                              builder: (_) =>
                                                  ListingDetailsScreen(
                                                listing: rel,
                                              ),
                                            ),
                                          );
                                        },
                                        borderRadius: BorderRadius.circular(10),
                                        child: Container(
                                          width: 146,
                                          decoration: BoxDecoration(
                                            color: Theme.of(context).cardColor,
                                            borderRadius:
                                                BorderRadius.circular(10),
                                          ),
                                          foregroundDecoration: BoxDecoration(
                                            borderRadius:
                                                BorderRadius.circular(10),
                                            border: Border.all(
                                              color: AppColors.primaryGreen,
                                              width: 1.1,
                                            ),
                                          ),
                                          clipBehavior: Clip.antiAlias,
                                          child: Column(
                                            crossAxisAlignment:
                                                CrossAxisAlignment.start,
                                            children: [
                                              Expanded(
                                                child: rel.primaryImage
                                                        .isNotEmpty
                                                    ? LakkiListingImage(
                                                        path: rel.primaryImage,
                                                        width: double.infinity,
                                                        fit: BoxFit.cover,
                                                      )
                                                    : Container(
                                                        width: double.infinity,
                                                        color: AppColors
                                                            .softGreyGreen
                                                            .withValues(
                                                              alpha: 0.4,
                                                            ),
                                                        child: Icon(
                                                          (rel.videoUrl !=
                                                                      null &&
                                                                  rel.videoUrl!
                                                                      .isNotEmpty)
                                                              ? Icons
                                                                  .play_circle_outline
                                                              : Icons
                                                                  .image_outlined,
                                                          size: 30,
                                                          color: AppColors
                                                              .primaryGreen,
                                                        ),
                                                      ),
                                              ),
                                              Padding(
                                                padding:
                                                    const EdgeInsets.fromLTRB(
                                                  8,
                                                  6,
                                                  8,
                                                  7,
                                                ),
                                                child: Column(
                                                  crossAxisAlignment:
                                                      CrossAxisAlignment.start,
                                                  children: [
                                                    Text(
                                                      rel.displayTitle(
                                                        state.isUrdu,
                                                      ),
                                                      maxLines: 1,
                                                      overflow:
                                                          TextOverflow.ellipsis,
                                                      style: TextStyle(
                                                        fontSize: 11.5,
                                                        fontWeight:
                                                            FontWeight.w600,
                                                        color: onSurface,
                                                      ),
                                                    ),
                                                    const SizedBox(height: 2),
                                                    Text(
                                                      rel.formattedPrice,
                                                      maxLines: 1,
                                                      overflow:
                                                          TextOverflow.ellipsis,
                                                      style: const TextStyle(
                                                        fontSize: 12.5,
                                                        fontWeight:
                                                            FontWeight.w800,
                                                        color: AppColors
                                                            .primaryGreen,
                                                      ),
                                                    ),
                                                    if (rel.locationText
                                                        .isNotEmpty) ...[
                                                      const SizedBox(height: 2),
                                                      Row(
                                                        children: [
                                                          Icon(
                                                            Icons
                                                                .location_on_outlined,
                                                            size: 11,
                                                            color:
                                                                onSurfaceVariant,
                                                          ),
                                                          const SizedBox(
                                                            width: 2,
                                                          ),
                                                          Expanded(
                                                            child: Text(
                                                              rel.locationText,
                                                              maxLines: 1,
                                                              overflow:
                                                                  TextOverflow
                                                                      .ellipsis,
                                                              style: TextStyle(
                                                                fontSize: 10.5,
                                                                color:
                                                                    onSurfaceVariant,
                                                              ),
                                                            ),
                                                          ),
                                                        ],
                                                      ),
                                                    ],
                                                  ],
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                      );
                                    },
                                  ),
                                ),
                              ],
                            );
                          },
                        ),
                        if (state.activeBanners.isNotEmpty) ...[
                          const SizedBox(height: 18),
                          Text(
                            'ADVERTISEMENT',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 0.8,
                              color: onSurfaceVariant,
                            ),
                          ),
                          const SizedBox(height: 8),
                          BannerSlider(
                            banners: state.activeBanners,
                            height: 108,
                            onBannerTap: _handleBannerTap,
                          ),
                        ],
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
                  if (!item.chatOnly &&
                      !item.hidePhone &&
                      (item.effectiveOwnerId != state.userId ||
                          state.showCallNumber)) ...[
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
                  ],
                  if (!item.chatOnly &&
                      !item.hidePhone &&
                      (item.effectiveOwnerId != state.userId ||
                          state.showWhatsappNumber)) ...[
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
                  ],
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
                        child: Text(
                          item.chatOnly ? 'Chat Only' : l10n.t('chat'),
                        ),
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
  const _MetaTag({
    required this.icon,
    required this.label,
    this.color,
    this.underline = false,
  });

  final IconData icon;
  final String label;
  final Color? color;
  final bool underline;

  @override
  Widget build(BuildContext context) {
    final effectiveColor =
        color ?? Theme.of(context).colorScheme.onSurfaceVariant;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 15, color: effectiveColor),
        const SizedBox(width: 5),
        Flexible(
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 12.5,
              fontWeight: color != null ? FontWeight.w600 : FontWeight.w400,
              color: effectiveColor,
              decoration:
                  underline ? TextDecoration.underline : TextDecoration.none,
              decorationColor: effectiveColor,
            ),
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
