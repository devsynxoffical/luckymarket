import 'package:flutter/material.dart';

import '../l10n/app_localizations.dart';
import '../models/marketplace_models.dart';
import '../models/shop_models.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/main_widgets.dart';
import 'add_edit_shop_product_screen.dart';
import 'listing_details_screen.dart';
import 'shop_profile_screen.dart';

/// Minimal, clean Shop discovery screen.
class ShopsScreen extends StatefulWidget {
  const ShopsScreen({super.key});

  @override
  State<ShopsScreen> createState() => _ShopsScreenState();
}

class _ShopsScreenState extends State<ShopsScreen> {
  final TextEditingController _searchCtrl = TextEditingController();
  String _searchQuery = '';
  String _selectedCategory = 'All';
  bool _showShopsView = false;

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final l10n = AppLocalizations.of(context);
    final shops = state.searchShops(
      query: _searchQuery,
      category: _selectedCategory,
      city: state.currentLocation.isAllPakistan
          ? ''
          : state.currentLocation.district,
    );
    final matchingProducts = state.searchShopProducts(
      query: _searchQuery,
      category: _selectedCategory,
    );
    final isSearching = _searchQuery.trim().isNotEmpty;

    final onSurface = Theme.of(context).colorScheme.onSurface;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    final dividerColor = Theme.of(context).dividerColor;

    return SafeArea(
      bottom: false,
      child: Column(
        children: [
          LakkiTabHeader(title: l10n.t('nav_shop')),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 8),
            child: TextField(
              controller: _searchCtrl,
              onChanged: (v) => setState(() => _searchQuery = v),
              textInputAction: TextInputAction.search,
              decoration: InputDecoration(
                hintText: l10n.t('search_shops_hint'),
                prefixIcon: const Icon(Icons.search, size: 20),
                suffixIcon: _searchQuery.isNotEmpty
                    ? IconButton(
                        icon: const Icon(Icons.close, size: 18),
                        onPressed: () {
                          _searchCtrl.clear();
                          setState(() => _searchQuery = '');
                        },
                      )
                    : null,
                isDense: true,
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 11,
                ),
              ),
            ),
          ),
          SizedBox(
            height: 92,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: ShopCategories.all.length,
              separatorBuilder: (_, _) => const SizedBox(width: 0),
              itemBuilder: (context, index) {
                final cat = ShopCategories.all[index];
                final selected = _selectedCategory == cat;
                if (cat == 'All') {
                  return InkWell(
                    onTap: () => setState(() => _selectedCategory = 'All'),
                    borderRadius: BorderRadius.circular(10),
                    child: SizedBox(
                      width: 54,
                      child: Column(
                        children: [
                          Container(
                            width: 48,
                            height: 48,
                            decoration: BoxDecoration(
                              color: selected
                                  ? AppColors.primaryGreen
                                  : AppColors.softGreyGreen,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: selected
                                    ? AppColors.primaryGreen
                                    : dividerColor,
                              ),
                            ),
                            child: Icon(
                              Icons.grid_view_rounded,
                              size: 24,
                              color: selected
                                  ? AppColors.white
                                  : AppColors.primaryGreen,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'All',
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontSize: 11.5,
                              height: 1.12,
                              fontWeight:
                                  selected ? FontWeight.w700 : FontWeight.w600,
                              color:
                                  selected ? AppColors.primaryGreen : onSurface,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                }

                return InkWell(
                  onTap: () => setState(() => _selectedCategory = cat),
                  borderRadius: BorderRadius.circular(10),
                  child: SizedBox(
                    width: 68,
                    child: Column(
                      children: [
                        Container(
                          width: 48,
                          height: 48,
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                              color: selected
                                  ? AppColors.primaryGreen
                                  : dividerColor,
                              width: selected ? 1.6 : 1,
                            ),
                          ),
                          clipBehavior: Clip.antiAlias,
                          padding: const EdgeInsets.all(4),
                          child: LakkiListingImage(
                            path: ShopCategories.imageFor(cat),
                            fit: BoxFit.contain,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          cat,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontSize: 10.5,
                            height: 1.12,
                            fontWeight:
                                selected ? FontWeight.w700 : FontWeight.w500,
                            color:
                                selected ? AppColors.primaryGreen : onSurface,
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),
          const SizedBox(height: 6),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Row(
              children: [
                ChoiceChip(
                  label: const Text('Nearby Products'),
                  selected: !_showShopsView,
                  selectedColor: AppColors.primaryGreen.withValues(alpha: 0.16),
                  onSelected: (_) => setState(() => _showShopsView = false),
                ),
                const SizedBox(width: 8),
                ChoiceChip(
                  label: const Text('Shops'),
                  selected: _showShopsView,
                  selectedColor: AppColors.primaryGreen.withValues(alpha: 0.16),
                  onSelected: (_) => setState(() => _showShopsView = true),
                ),
                if (state.isLoggedIn && state.myShop != null) ...[
                  const Spacer(),
                  ElevatedButton.icon(
                    onPressed: () {
                      Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => AddEditShopProductScreen(
                            shop: state.myShop!,
                          ),
                        ),
                      );
                    },
                    icon: const Icon(Icons.add_box_outlined, size: 16),
                    label: const Text(
                      'Add Items',
                      style: TextStyle(fontSize: 12.5),
                    ),
                    style: ElevatedButton.styleFrom(
                      minimumSize: const Size(0, 34),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 6,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 6),
          Expanded(
            child: !isSearching && !_showShopsView
                ? matchingProducts.isEmpty
                    ? Center(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.shopping_bag_outlined,
                              size: 42,
                              color: onSurfaceVariant,
                            ),
                            const SizedBox(height: 8),
                            Text(
                              'No shop products found in this category.',
                              style: TextStyle(
                                fontSize: 14,
                                color: onSurfaceVariant,
                              ),
                            ),
                          ],
                        ),
                      )
                    : GridView.builder(
                        padding: const EdgeInsets.fromLTRB(16, 4, 16, 96),
                        gridDelegate:
                            const SliverGridDelegateWithFixedCrossAxisCount(
                          crossAxisCount: 2,
                          mainAxisSpacing: 12,
                          crossAxisSpacing: 12,
                          childAspectRatio: 0.74,
                        ),
                        itemCount: matchingProducts.length,
                        itemBuilder: (context, index) {
                          final entry = matchingProducts[index];
                          return _ShopSearchProductCard(
                            shop: entry.shop,
                            product: entry.product,
                            onTap: () {
                              Navigator.of(context).push(
                                MaterialPageRoute<void>(
                                  builder: (_) => ListingDetailsScreen(
                                    listing: entry.product,
                                  ),
                                ),
                              );
                            },
                          );
                        },
                      )
                : (shops.isEmpty && matchingProducts.isEmpty)
                    ? Center(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.storefront_outlined,
                              size: 42,
                              color: onSurfaceVariant,
                            ),
                            const SizedBox(height: 8),
                            Text(
                              l10n.t('no_shops_found'),
                              style: TextStyle(
                                fontSize: 14,
                                color: onSurfaceVariant,
                              ),
                            ),
                          ],
                        ),
                      )
                    : !isSearching
                        ? GridView.builder(
                            padding: const EdgeInsets.fromLTRB(16, 4, 16, 96),
                            gridDelegate:
                                const SliverGridDelegateWithFixedCrossAxisCount(
                              crossAxisCount: 2,
                              mainAxisSpacing: 10,
                              crossAxisSpacing: 10,
                              childAspectRatio: 0.94,
                            ),
                            itemCount: shops.length,
                            itemBuilder: (context, index) {
                              final shop = shops[index];
                              return _ShopCard(
                                shop: shop,
                                onTap: () {
                                  Navigator.of(context).push(
                                    MaterialPageRoute<void>(
                                      builder: (_) =>
                                          ShopProfileScreen(shopId: shop.id),
                                    ),
                                  );
                                },
                              );
                            },
                          )
                    : ListView(
                        padding: const EdgeInsets.fromLTRB(16, 4, 16, 96),
                        children: [
                          if (shops.isNotEmpty) ...[
                            Text(
                              l10n.t('nav_shop'),
                              style: TextStyle(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w700,
                                color: onSurface,
                              ),
                            ),
                            const SizedBox(height: 8),
                            GridView.builder(
                              shrinkWrap: true,
                              physics: const NeverScrollableScrollPhysics(),
                              gridDelegate:
                                  const SliverGridDelegateWithFixedCrossAxisCount(
                                crossAxisCount: 2,
                                mainAxisSpacing: 10,
                                crossAxisSpacing: 10,
                                childAspectRatio: 0.94,
                              ),
                              itemCount: shops.length,
                              itemBuilder: (context, index) {
                                final shop = shops[index];
                                return _ShopCard(
                                  shop: shop,
                                  onTap: () {
                                    Navigator.of(context).push(
                                      MaterialPageRoute<void>(
                                        builder: (_) =>
                                            ShopProfileScreen(shopId: shop.id),
                                      ),
                                    );
                                  },
                                );
                              },
                            ),
                          ],
                          if (matchingProducts.isNotEmpty) ...[
                            if (shops.isNotEmpty) const SizedBox(height: 16),
                            Text(
                              l10n.t('shop_products'),
                              style: TextStyle(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w700,
                                color: onSurface,
                              ),
                            ),
                            const SizedBox(height: 8),
                            GridView.builder(
                              shrinkWrap: true,
                              physics: const NeverScrollableScrollPhysics(),
                              gridDelegate:
                                  const SliverGridDelegateWithFixedCrossAxisCount(
                                crossAxisCount: 2,
                                mainAxisSpacing: 12,
                                crossAxisSpacing: 12,
                                childAspectRatio: 0.74,
                              ),
                              itemCount: matchingProducts.length,
                              itemBuilder: (context, index) {
                                final entry = matchingProducts[index];
                                return _ShopSearchProductCard(
                                  shop: entry.shop,
                                  product: entry.product,
                                  onTap: () {
                                    Navigator.of(context).push(
                                      MaterialPageRoute<void>(
                                        builder: (_) => ListingDetailsScreen(
                                          listing: entry.product,
                                        ),
                                      ),
                                    );
                                  },
                                );
                              },
                            ),
                          ],
                        ],
                      ),
          ),
        ],
      ),
    );
  }
}

class _ShopCard extends StatelessWidget {
  const _ShopCard({
    required this.shop,
    required this.onTap,
  });

  final ShopModel shop;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final onSurface = Theme.of(context).colorScheme.onSurface;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    final dividerColor = Theme.of(context).dividerColor;

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        decoration: BoxDecoration(
          color: Theme.of(context).cardColor,
          borderRadius: BorderRadius.circular(14),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.04),
              blurRadius: 8,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        foregroundDecoration: BoxDecoration(
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: AppColors.primaryGreen,
            width: 0.7,
          ),
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Container(
                    color: Theme.of(context).brightness == Brightness.dark
                        ? AppColors.black
                        : AppColors.softGreyGreen.withValues(alpha: 0.45),
                    child: shop.logoImage.isNotEmpty
                        ? LakkiListingImage(
                            path: shop.logoImage,
                            fit: BoxFit.cover,
                          )
                        : Center(
                            child: Icon(
                              Icons.storefront_outlined,
                              size: 36,
                              color: onSurfaceVariant,
                            ),
                          ),
                  ),
                  if (shop.showVerifiedBadge)
                    Positioned(
                      top: 8,
                      right: 8,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 6,
                          vertical: 3,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.white.withValues(alpha: 0.92),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.verified,
                              size: 13,
                              color: Color(0xFF1D9BF0),
                            ),
                            SizedBox(width: 3),
                            Text(
                              'Verified',
                              style: TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.w700,
                                color: Color(0xFF1D9BF0),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.only(top: 8, bottom: 8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 10),
                    child: Row(
                      children: [
                        Flexible(
                          child: Text(
                            shop.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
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
                  ),
                  Divider(
                    height: 6,
                    thickness: 0.6,
                    color: Theme.of(context).dividerColor.withValues(alpha: 0.45),
                  ),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 10),
                    child: Text(
                      shop.category,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w600,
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
                    child: Row(
                      children: [
                        Icon(
                          Icons.location_on_outlined,
                          size: 12,
                          color: onSurfaceVariant,
                        ),
                        const SizedBox(width: 3),
                        Expanded(
                          child: Text(
                            shop.city,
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
          ],
        ),
      ),
    );
  }
}


class _ShopSearchProductCard extends StatelessWidget {
  const _ShopSearchProductCard({
    required this.shop,
    required this.product,
    required this.onTap,
  });

  final ShopModel shop;
  final ListingItem product;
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
            width: 0.7,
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
                child: product.primaryImage.isNotEmpty
                    ? SizedBox.expand(
                        child: LakkiListingImage(
                          path: product.primaryImage,
                          width: double.infinity,
                          height: double.infinity,
                          fit: BoxFit.cover,
                        ),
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
                      product.formattedPrice,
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
                      product.title,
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
                      shop.name,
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
