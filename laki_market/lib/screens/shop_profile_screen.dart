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
                                  color: AppColors.mutedAmber,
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
          border: Border.all(color: dividerColor),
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
              padding: const EdgeInsets.fromLTRB(10, 8, 10, 10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    item.formattedPrice,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w700,
                      color: AppColors.primaryGreen,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    item.title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: onSurface,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    item.locationText,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 11,
                      color: onSurfaceVariant,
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
