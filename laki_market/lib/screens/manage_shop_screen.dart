import 'package:flutter/material.dart';

import '../l10n/app_localizations.dart';
import '../models/shop_models.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/main_widgets.dart';
import 'add_edit_shop_product_screen.dart';
import 'chat_details_screen.dart';
import 'create_edit_shop_screen.dart';
import 'listing_details_screen.dart';
import 'shop_profile_screen.dart';

/// Simple seller management screen for My Shop.
class ManageShopScreen extends StatelessWidget {
  const ManageShopScreen({super.key});

  String _statusText(ShopApprovalStatus status) {
    return switch (status) {
      ShopApprovalStatus.approved => 'Approved',
      ShopApprovalStatus.rejected => 'Rejected',
      ShopApprovalStatus.pending => 'Pending Approval',
    };
  }

  Color _statusColor(ShopApprovalStatus status) {
    return switch (status) {
      ShopApprovalStatus.approved => AppColors.primaryGreen,
      ShopApprovalStatus.rejected => AppColors.accentRed,
      ShopApprovalStatus.pending => AppColors.mutedAmber,
    };
  }

  void _openLinkProductSheet(BuildContext context, ShopModel shop) {
    final state = AppScope.of(context);
    final available = state.myPosts
        .where((l) => !shop.linkedListingIds.contains(l.id))
        .toList();

    showModalBottomSheet<void>(
      context: context,
      builder: (sheetCtx) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 16),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Link Existing Product',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 10),
                if (available.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 20),
                    child: Center(
                      child: Text(
                        'All your active listings are already linked or you have no listings yet.',
                        textAlign: TextAlign.center,
                      ),
                    ),
                  )
                else
                  Flexible(
                    child: ListView.separated(
                      shrinkWrap: true,
                      itemCount: available.length,
                      separatorBuilder: (_, _) => const Divider(height: 1),
                      itemBuilder: (_, index) {
                        final item = available[index];
                        return ListTile(
                          contentPadding: EdgeInsets.zero,
                          leading: ClipRRect(
                            borderRadius: BorderRadius.circular(8),
                            child: SizedBox(
                              width: 46,
                              height: 46,
                              child: item.primaryImage.isNotEmpty
                                  ? LakkiListingImage(
                                      path: item.primaryImage,
                                      fit: BoxFit.cover,
                                    )
                                  : const Icon(Icons.image_outlined),
                            ),
                          ),
                          title: Text(
                            item.title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          subtitle: Text(item.formattedPrice),
                          trailing: TextButton(
                            onPressed: () {
                              state.linkListingToShop(
                                shopId: shop.id,
                                listingId: item.id,
                              );
                              Navigator.of(sheetCtx).pop();
                            },
                            child: const Text('Link'),
                          ),
                        );
                      },
                    ),
                  ),
              ],
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final l10n = AppLocalizations.of(context);
    final shop = state.myShop;

    if (shop == null) {
      return Scaffold(
        appBar: AppBar(title: Text(l10n.t('my_shop'))),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(
                  Icons.storefront_outlined,
                  size: 46,
                  color: AppColors.primaryGreen,
                ),
                const SizedBox(height: 10),
                const Text(
                  'You have not created a shop yet.',
                  style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 14),
                ElevatedButton(
                  onPressed: () {
                    Navigator.of(context).pushReplacement(
                      MaterialPageRoute<void>(
                        builder: (_) => const CreateEditShopScreen(),
                      ),
                    );
                  },
                  child: Text(l10n.t('create_your_shop')),
                ),
              ],
            ),
          ),
        ),
      );
    }

    final products = state.shopProducts(shop.id);
    final enquiries = state.shopEnquiries(shop);
    final onSurface = Theme.of(context).colorScheme.onSurface;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    final dividerColor = Theme.of(context).dividerColor;
    final statusColor = _statusColor(shop.approvalStatus);

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.t('my_shop')),
        actions: [
          TextButton(
            onPressed: () {
              Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => ShopProfileScreen(shopId: shop.id),
                ),
              );
            },
            child: const Text('Preview'),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
        children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: Theme.of(context).cardColor,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: dividerColor),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        shop.name,
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                          color: onSurface,
                        ),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: statusColor.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        _statusText(shop.approvalStatus),
                        style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          color: statusColor,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  '${shop.category} • ${shop.city}',
                  style: TextStyle(fontSize: 12.5, color: onSurfaceVariant),
                ),
                if (shop.showVerifiedBadge) ...[
                  const SizedBox(height: 6),
                  const Row(
                    children: [
                      Icon(
                        Icons.verified,
                        size: 15,
                        color: AppColors.mutedAmber,
                      ),
                      SizedBox(width: 4),
                      Text(
                        'Verified Shop',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: AppColors.mutedAmber,
                        ),
                      ),
                    ],
                  ),
                ],
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    onPressed: () {
                      Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) =>
                              CreateEditShopScreen(existingShop: shop),
                        ),
                      );
                    },
                    icon: const Icon(Icons.edit_outlined, size: 17),
                    label: Text(l10n.t('edit_shop')),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          Row(
            children: [
              Expanded(
                child: Text(
                  'Manage Products (${products.length})',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                    color: onSurface,
                  ),
                ),
              ),
              TextButton(
                onPressed: () => _openLinkProductSheet(context, shop),
                child: const Text('Link Existing'),
              ),
              TextButton(
                onPressed: () {
                  Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => AddEditShopProductScreen(shop: shop),
                    ),
                  );
                },
                child: const Text('Add Product'),
              ),
            ],
          ),
          const SizedBox(height: 6),
          if (products.isEmpty)
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: Theme.of(context).cardColor,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: dividerColor),
              ),
              child: Text(
                'No products linked yet. Link your existing listings or create a new post.',
                style: TextStyle(fontSize: 13, color: onSurfaceVariant),
              ),
            )
          else
            Container(
              decoration: BoxDecoration(
                color: Theme.of(context).cardColor,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: dividerColor),
              ),
              child: Column(
                children: List.generate(products.length, (i) {
                  final item = products[i];
                  return Column(
                    children: [
                      ListTile(
                        onTap: () {
                          Navigator.of(context).push(
                            MaterialPageRoute<void>(
                              builder: (_) =>
                                  ListingDetailsScreen(listing: item),
                            ),
                          );
                        },
                        leading: ClipRRect(
                          borderRadius: BorderRadius.circular(8),
                          child: SizedBox(
                            width: 46,
                            height: 46,
                            child: item.primaryImage.isNotEmpty
                                ? LakkiListingImage(
                                    path: item.primaryImage,
                                    fit: BoxFit.cover,
                                  )
                                : const Icon(Icons.image_outlined),
                          ),
                        ),
                        title: Text(
                          item.title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        subtitle: Text(
                          item.isShopOnly
                              ? '${item.formattedPrice} • ${item.condition}'
                              : item.formattedPrice,
                        ),
                        trailing: item.isShopOnly
                            ? Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  IconButton(
                                    tooltip: 'Edit product',
                                    icon: const Icon(
                                      Icons.edit_outlined,
                                      size: 19,
                                    ),
                                    onPressed: () {
                                      Navigator.of(context).push(
                                        MaterialPageRoute<void>(
                                          builder: (_) =>
                                              AddEditShopProductScreen(
                                            shop: shop,
                                            existingProduct: item,
                                          ),
                                        ),
                                      );
                                    },
                                  ),
                                  IconButton(
                                    tooltip: 'Delete product',
                                    icon: const Icon(
                                      Icons.delete_outline,
                                      size: 19,
                                      color: AppColors.accentRed,
                                    ),
                                    onPressed: () {
                                      state.deleteShopProduct(
                                        shopId: shop.id,
                                        productId: item.id,
                                      );
                                    },
                                  ),
                                ],
                              )
                            : IconButton(
                                tooltip: 'Remove from shop',
                                icon: const Icon(Icons.link_off, size: 19),
                                onPressed: () {
                                  state.unlinkListingFromShop(
                                    shopId: shop.id,
                                    listingId: item.id,
                                  );
                                },
                              ),
                      ),
                      if (i < products.length - 1)
                        Divider(height: 1, color: dividerColor),
                    ],
                  );
                }),
              ),
            ),
          const SizedBox(height: 18),
          Text(
            'Customer Enquiries (${enquiries.length})',
            style: TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w700,
              color: onSurface,
            ),
          ),
          const SizedBox(height: 8),
          if (enquiries.isEmpty)
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: Theme.of(context).cardColor,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: dividerColor),
              ),
              child: Text(
                'No customer enquiries yet.',
                style: TextStyle(fontSize: 13, color: onSurfaceVariant),
              ),
            )
          else
            Container(
              decoration: BoxDecoration(
                color: Theme.of(context).cardColor,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: dividerColor),
              ),
              child: Column(
                children: List.generate(enquiries.length, (i) {
                  final thread = enquiries[i];
                  return Column(
                    children: [
                      ListTile(
                        leading: const CircleAvatar(
                          backgroundColor: AppColors.primaryGreen,
                          child: Icon(
                            Icons.person_outline,
                            color: AppColors.white,
                            size: 18,
                          ),
                        ),
                        title: Text(
                          thread.peerName,
                          style: const TextStyle(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        subtitle: Text(
                          thread.lastMessage,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        trailing: const Icon(Icons.chevron_right, size: 18),
                        onTap: () {
                          Navigator.of(context).push(
                            MaterialPageRoute<void>(
                              builder: (_) =>
                                  ChatDetailsScreen(threadId: thread.id),
                            ),
                          );
                        },
                      ),
                      if (i < enquiries.length - 1)
                        Divider(height: 1, color: dividerColor),
                    ],
                  );
                }),
              ),
            ),
        ],
      ),
    );
  }
}
