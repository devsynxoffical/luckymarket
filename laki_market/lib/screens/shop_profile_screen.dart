import 'package:flutter/material.dart';

import '../l10n/app_localizations.dart';
import '../models/marketplace_models.dart';
import '../models/shop_models.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/main_widgets.dart';
import 'chat_details_screen.dart';
import 'listing_details_screen.dart';
import 'sign_in_screen.dart';

/// Clean, product-focused Shop Profile screen.
class ShopProfileScreen extends StatelessWidget {
  const ShopProfileScreen({super.key, required this.shopId});

  final String shopId;

  Future<void> _showWriteReviewSheet(
    BuildContext context,
    ShopModel shop,
    List<ListingItem> products,
  ) async {
    final state = AppScope.of(context);
    if (!state.isLoggedIn) {
      await Navigator.of(context).push(
        MaterialPageRoute<void>(builder: (_) => const SignInScreen()),
      );
      return;
    }
    if (shop.ownerId == state.userId) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('You cannot review your own shop.')),
      );
      return;
    }

    int selectedRating = 5;
    String? selectedProduct =
        products.isNotEmpty ? products.first.title : null;
    final commentCtrl = TextEditingController();

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (sheetCtx) {
        return StatefulBuilder(
          builder: (ctx, setSheetState) {
            return Padding(
              padding: EdgeInsets.fromLTRB(
                16,
                16,
                16,
                MediaQuery.of(ctx).viewInsets.bottom + 20,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    'Rate ${shop.name}',
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: List.generate(5, (index) {
                      final star = index + 1;
                      return IconButton(
                        onPressed: () =>
                            setSheetState(() => selectedRating = star),
                        icon: Icon(
                          star <= selectedRating
                              ? Icons.star_rounded
                              : Icons.star_border_rounded,
                          color: AppColors.mutedAmber,
                          size: 32,
                        ),
                      );
                    }),
                  ),
                  if (products.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    DropdownButtonFormField<String?>(
                      initialValue: selectedProduct,
                      decoration: const InputDecoration(
                        labelText: 'Product (optional)',
                      ),
                      items: [
                        const DropdownMenuItem<String?>(
                          value: null,
                          child: Text('General Shop Experience'),
                        ),
                        ...products.map(
                          (p) => DropdownMenuItem<String?>(
                            value: p.title,
                            child: Text(
                              p.title,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ),
                      ],
                      onChanged: (v) =>
                          setSheetState(() => selectedProduct = v),
                    ),
                  ],
                  const SizedBox(height: 10),
                  TextField(
                    controller: commentCtrl,
                    maxLines: 3,
                    decoration: const InputDecoration(
                      labelText: 'Your Review *',
                      hintText: 'Share your experience with this shop or product...',
                    ),
                  ),
                  const SizedBox(height: 14),
                  ElevatedButton(
                    onPressed: () {
                      final res = state.addShopReview(
                        shopId: shop.id,
                        rating: selectedRating,
                        comment: commentCtrl.text,
                        productTitle: selectedProduct,
                      );
                      if (!res.success) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(
                            content: Text(
                              'Please enter at least 3 characters for your review.',
                            ),
                          ),
                        );
                        return;
                      }
                      Navigator.of(sheetCtx).pop();
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Review submitted!')),
                      );
                    },
                    child: const Text('Submit Review'),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
    commentCtrl.dispose();
  }

  Future<void> _showReportShopSheet(BuildContext context, ShopModel shop) async {
    final state = AppScope.of(context);
    if (!state.isLoggedIn) {
      await Navigator.of(context).push(
        MaterialPageRoute<void>(builder: (_) => const SignInScreen()),
      );
      return;
    }
    var reason = 'FRAUD';
    final detailsCtrl = TextEditingController();
    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text('Report ${shop.name}'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: reason,
                isExpanded: true,
                decoration: const InputDecoration(labelText: 'Reason'),
                items: const [
                  DropdownMenuItem(value: 'FRAUD', child: Text('Fraud / Scam')),
                  DropdownMenuItem(
                      value: 'FAKE_LISTING', child: Text('Fake Products')),
                  DropdownMenuItem(value: 'SPAM', child: Text('Spam')),
                  DropdownMenuItem(
                      value: 'INAPPROPRIATE_CONTENT',
                      child: Text('Inappropriate Content')),
                  DropdownMenuItem(value: 'OTHER', child: Text('Other')),
                ],
                onChanged: (v) {
                  if (v != null) setDialogState(() => reason = v);
                },
              ),
              const SizedBox(height: 10),
              TextField(
                controller: detailsCtrl,
                maxLines: 2,
                decoration: const InputDecoration(
                  labelText: 'Details (optional)',
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: () async {
                await state.reportShop(
                  shopId: shop.id,
                  reason: reason,
                  details: detailsCtrl.text,
                );
                if (!ctx.mounted) return;
                Navigator.of(ctx).pop();
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text('Shop report submitted for admin review.'),
                      backgroundColor: AppColors.primaryGreen,
                    ),
                  );
                }
              },
              child: const Text('Submit Report'),
            ),
          ],
        ),
      ),
    );
    Future<void>.delayed(
      const Duration(milliseconds: 300),
      detailsCtrl.dispose,
    );
  }

  Future<void> _showReplyDialog(
    BuildContext context,
    ShopModel shop,
    ShopReview rev,
  ) async {
    final replyCtrl = TextEditingController(text: rev.ownerReply ?? '');
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Reply to Review'),
        content: TextField(
          controller: replyCtrl,
          maxLines: 3,
          decoration: const InputDecoration(
            hintText: 'Write your reply to this customer...',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () async {
              final res = await AppScope.of(context).replyToShopReview(
                shopId: shop.id,
                reviewId: rev.id,
                reply: replyCtrl.text,
              );
              if (!ctx.mounted) return;
              if (res.success) {
                Navigator.of(ctx).pop();
              } else if (context.mounted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text(res.errorKey ?? 'Could not save reply.'),
                    backgroundColor: AppColors.accentRed,
                  ),
                );
              }
            },
            child: const Text('Send Reply'),
          ),
        ],
      ),
    );
    Future<void>.delayed(
      const Duration(milliseconds: 300),
      replyCtrl.dispose,
    );
  }

  Future<void> _handleChat(BuildContext context, ShopModel shop) async {
    final state = AppScope.of(context);
    if (!state.isLoggedIn) {
      await Navigator.of(context).push(
        MaterialPageRoute<void>(builder: (_) => const SignInScreen()),
      );
      return;
    }
    if (shop.ownerId == state.userId) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('This is your own shop.')),
      );
      return;
    }
    final threadId = state.openOrCreateShopChat(shop);
    if (threadId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Unable to start chat with this seller.')),
      );
      return;
    }
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ChatDetailsScreen(threadId: threadId),
      ),
    );
  }

  Future<void> _handleCall(BuildContext context, ShopModel shop) async {
    final state = AppScope.of(context);
    if (!state.isLoggedIn) {
      await Navigator.of(context).push(
        MaterialPageRoute<void>(builder: (_) => const SignInScreen()),
      );
      return;
    }
    final res = await state.contactService.callPhone(shop.contactNumber);
    if (!res.success && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(res.errorKey ?? 'Unable to place call.'),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final l10n = AppLocalizations.of(context);
    final shop = state.shopById(shopId);

    if (shop == null) {
      return Scaffold(
        appBar: AppBar(title: Text(l10n.t('nav_shop'))),
        body: Center(child: Text(l10n.t('no_shops_found'))),
      );
    }

    final products = state.shopProducts(shop.id);
    final onSurface = Theme.of(context).colorScheme.onSurface;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    final dividerColor = Theme.of(context).dividerColor;

    return Scaffold(
      appBar: AppBar(
        title: Text(
          shop.name,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        actions: [
          if (shop.ownerId != state.userId)
            IconButton(
              tooltip: 'Report Shop',
              icon: const Icon(Icons.flag_outlined),
              onPressed: () => _showReportShopSheet(context, shop),
            ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.only(bottom: 24),
        children: [
          SizedBox(
            height: 150,
            width: double.infinity,
            child: shop.coverImage.isNotEmpty
                ? LakkiListingImage(
                    path: shop.coverImage,
                    fit: BoxFit.cover,
                  )
                : Container(
                    color: AppColors.primaryGreen.withValues(alpha: 0.12),
                    child: const Center(
                      child: Icon(
                        Icons.storefront_outlined,
                        size: 42,
                        color: AppColors.primaryGreen,
                      ),
                    ),
                  ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      width: 56,
                      height: 56,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: dividerColor),
                        color: Theme.of(context).cardColor,
                      ),
                      clipBehavior: Clip.antiAlias,
                      child: shop.logoImage.isNotEmpty
                          ? LakkiListingImage(
                              path: shop.logoImage,
                              fit: BoxFit.cover,
                            )
                          : const Icon(
                              Icons.storefront_outlined,
                              color: AppColors.primaryGreen,
                            ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Flexible(
                                child: Text(
                                  shop.name,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    fontSize: 17,
                                    fontWeight: FontWeight.w700,
                                    color: onSurface,
                                  ),
                                ),
                              ),
                              if (shop.showVerifiedBadge) ...[
                                const SizedBox(width: 6),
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
                            '${shop.category} • ${shop.city}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 12.5,
                              color: onSurfaceVariant,
                            ),
                          ),
                          const SizedBox(height: 3),
                          Row(
                            children: [
                              const Icon(
                                Icons.star_rounded,
                                size: 15,
                                color: AppColors.mutedAmber,
                              ),
                              const SizedBox(width: 3),
                              Expanded(
                                child: Text(
                                  '${state.shopReviewCount(shop.id) > 0 ? '${state.shopAverageRating(shop.id).toStringAsFixed(1)} (${state.shopReviewCount(shop.id)})' : 'No reviews'} • ${state.shopFollowersCount(shop.id)} followers',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w600,
                                    color: onSurfaceVariant,
                                  ),
                                ),
                              ),
                              if (shop.ownerId != state.userId)
                                OutlinedButton(
                                  onPressed: () async {
                                    final res = await state
                                        .toggleFollowShop(shop.id);
                                    if (!context.mounted) return;
                                    if (!res.success &&
                                        res.errorKey == 'login_required') {
                                      Navigator.of(context).push(
                                        MaterialPageRoute<void>(
                                          builder: (_) => const SignInScreen(),
                                        ),
                                      );
                                    }
                                  },
                                  style: OutlinedButton.styleFrom(
                                    minimumSize: const Size(0, 30),
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 10,
                                    ),
                                    backgroundColor:
                                        state.isFollowingShop(shop.id)
                                            ? AppColors.primaryGreen
                                            : null,
                                  ),
                                  child: Text(
                                    state.isFollowingShop(shop.id)
                                        ? 'Following'
                                        : 'Follow',
                                    style: TextStyle(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w700,
                                      color: state.isFollowingShop(shop.id)
                                          ? Colors.white
                                          : AppColors.primaryGreen,
                                    ),
                                  ),
                                ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  shop.description,
                  style: TextStyle(
                    fontSize: 13.5,
                    height: 1.4,
                    color: onSurface,
                  ),
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    Expanded(
                      child: ElevatedButton.icon(
                        onPressed: () => _handleChat(context, shop),
                        icon: const Icon(Icons.chat_bubble_outline, size: 18),
                        label: Text(l10n.t('chat_seller')),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () => _handleCall(context, shop),
                        icon: const Icon(Icons.call_outlined, size: 18),
                        label: Text(l10n.t('call_seller')),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          Divider(height: 1, color: dividerColor),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 10),
            child: Text(
              l10n.t('shop_products'),
              style: TextStyle(
                fontSize: 15,
                fontWeight: FontWeight.w700,
                color: onSurface,
              ),
            ),
          ),
          if (products.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 16),
              child: Center(
                child: Text(
                  l10n.t('no_shop_products'),
                  style: TextStyle(color: onSurfaceVariant, fontSize: 13.5),
                ),
              ),
            )
          else
            GridView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              padding: const EdgeInsets.symmetric(horizontal: 16),
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 2,
                mainAxisSpacing: 12,
                crossAxisSpacing: 12,
                childAspectRatio: 0.74,
              ),
              itemCount: products.length,
              itemBuilder: (context, index) {
                final item = products[index];
                return _ShopProductCard(
                  item: item,
                  onTap: () {
                    Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => ListingDetailsScreen(listing: item),
                      ),
                    );
                  },
                );
              },
            ),
          const SizedBox(height: 18),
          Divider(height: 1, color: dividerColor),
          _ShopReviewsSection(
            shop: shop,
            reviews: state.shopReviews(shop.id),
            averageRating: state.shopAverageRating(shop.id),
            isShopOwner: state.isLoggedIn && shop.ownerId == state.userId,
            onWriteReview: () => _showWriteReviewSheet(context, shop, products),
            onReplyReview: (rev) => _showReplyDialog(context, shop, rev),
          ),
        ],
      ),
    );
  }
}

class _ShopReviewsSection extends StatelessWidget {
  const _ShopReviewsSection({
    required this.shop,
    required this.reviews,
    required this.averageRating,
    required this.isShopOwner,
    required this.onWriteReview,
    required this.onReplyReview,
  });

  final ShopModel shop;
  final List<ShopReview> reviews;
  final double averageRating;
  final bool isShopOwner;
  final VoidCallback onWriteReview;
  final ValueChanged<ShopReview> onReplyReview;

  @override
  Widget build(BuildContext context) {
    final onSurface = Theme.of(context).colorScheme.onSurface;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    final dividerColor = Theme.of(context).dividerColor;

    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Shop Ratings & Reviews',
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                        color: onSurface,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      reviews.isEmpty
                          ? 'Be the first to rate this shop'
                          : '${averageRating.toStringAsFixed(1)} ★ average from ${reviews.length} review(s)',
                      style: TextStyle(fontSize: 12.5, color: onSurfaceVariant),
                    ),
                  ],
                ),
              ),
              OutlinedButton.icon(
                onPressed: onWriteReview,
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(0, 40),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 8,
                  ),
                ),
                icon: const Icon(Icons.rate_review_outlined, size: 17),
                label: const Text('Write Review'),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (reviews.isEmpty)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: Theme.of(context).cardColor,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: dividerColor),
              ),
              child: Text(
                'No reviews yet. Tap Write Review to rate ${shop.name}.',
                style: TextStyle(fontSize: 13, color: onSurfaceVariant),
              ),
            )
          else
            ...reviews.map(
              (rev) => Container(
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Theme.of(context).cardColor,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: dividerColor),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            rev.reviewerName,
                            style: TextStyle(
                              fontWeight: FontWeight.w700,
                              fontSize: 13.5,
                              color: onSurface,
                            ),
                          ),
                        ),
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: List.generate(
                            5,
                            (i) => Icon(
                              i < rev.rating
                                  ? Icons.star_rounded
                                  : Icons.star_border_rounded,
                              size: 15,
                              color: AppColors.mutedAmber,
                            ),
                          ),
                        ),
                      ],
                    ),
                    if (rev.productTitle != null &&
                        rev.productTitle!.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(
                        'Product: ${rev.productTitle}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w600,
                          color: AppColors.primaryGreen,
                        ),
                      ),
                    ],
                    const SizedBox(height: 4),
                    Text(
                      rev.comment,
                      style: TextStyle(
                        fontSize: 13,
                        height: 1.35,
                        color: onSurface,
                      ),
                    ),
                    if (rev.ownerReply != null &&
                        rev.ownerReply!.trim().isNotEmpty) ...[
                      const SizedBox(height: 8),
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color:
                              AppColors.primaryGreen.withValues(alpha: 0.08),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(
                          'Shop Owner Reply: ${rev.ownerReply!}',
                          style: TextStyle(
                            fontSize: 12,
                            color: onSurface,
                          ),
                        ),
                      ),
                    ],
                    if (isShopOwner) ...[
                      const SizedBox(height: 4),
                      Align(
                        alignment: Alignment.centerRight,
                        child: TextButton.icon(
                          onPressed: () => onReplyReview(rev),
                          style: TextButton.styleFrom(
                            padding: EdgeInsets.zero,
                            minimumSize: const Size(0, 28),
                          ),
                          icon: const Icon(Icons.reply, size: 15),
                          label: Text(
                            rev.ownerReply == null ? 'Reply' : 'Edit Reply',
                            style: const TextStyle(fontSize: 12),
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _ShopProductCard extends StatelessWidget {
  const _ShopProductCard({
    required this.item,
    required this.onTap,
  });

  final ListingItem item;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final onSurface = Theme.of(context).colorScheme.onSurface;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    final dividerColor = Theme.of(context).dividerColor;

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        decoration: BoxDecoration(
          color: Theme.of(context).cardColor,
          borderRadius: BorderRadius.circular(12),
        ),
        foregroundDecoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: AppColors.primaryGreen,
            width: 1.25,
          ),
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Container(
                width: double.infinity,
                color: Theme.of(context).brightness == Brightness.dark
                    ? AppColors.black
                    : AppColors.charcoal.withValues(alpha: 0.04),
                child: item.primaryImage.isNotEmpty
                    ? LakkiListingImage(
                        path: item.primaryImage,
                        fit: BoxFit.cover,
                      )
                    : const Center(
                        child: Icon(Icons.image_outlined, size: 32),
                      ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.only(top: 8, bottom: 9),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 10),
                    child: Text(
                      item.formattedPrice,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w700,
                        color: AppColors.primaryGreen,
                      ),
                    ),
                  ),
                  Divider(
                    height: 6,
                    thickness: 0.6,
                    color: Theme.of(context).dividerColor.withValues(alpha: 0.45),
                  ),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 10),
                    child: Text(
                      item.title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                        color: onSurface,
                      ),
                    ),
                  ),
                  Divider(
                    height: 6,
                    thickness: 0.6,
                    color: Theme.of(context).dividerColor.withValues(alpha: 0.45),
                  ),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 10),
                    child: Text(
                      item.locationText,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 11,
                        color: onSurfaceVariant,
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
