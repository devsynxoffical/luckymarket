import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../config/backend_config.dart';
import '../data/pakistan_locations.dart';
import '../models/marketplace_models.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../theme/app_theme.dart';
import '../widgets/auth_widgets.dart';
import '../widgets/main_widgets.dart';
import 'create_post_screen.dart';
import 'listing_details_screen.dart';

/// My Posts screen with all 6 status states & filter chips.
class MyPostsScreen extends StatefulWidget {
  const MyPostsScreen({super.key});

  @override
  State<MyPostsScreen> createState() => _MyPostsScreenState();
}

class _MyPostsScreenState extends State<MyPostsScreen> {
  String _selectedFilter = 'All';

  static const _filters = [
    'All',
    'Active',
    'Pending Payment',
    'Pending Approval',
    'Draft',
    'Rejected',
    'Sold',
  ];

  bool _matchesFilter(PostStatus status) => switch (_selectedFilter) {
        'Active' => status == PostStatus.active,
        'Pending Payment' => status == PostStatus.pendingPayment,
        'Pending Approval' => status == PostStatus.pendingApproval,
        'Draft' => status == PostStatus.draft,
        'Rejected' => status == PostStatus.rejected,
        'Sold' => status == PostStatus.sold,
        _ => true,
      };

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final allPosts = state.myPosts;
    final posts = allPosts.where((p) => _matchesFilter(p.status)).toList();

    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            Container(
              decoration: BoxDecoration(
                color: Theme.of(context).cardColor,
                border: Border(
                  bottom: BorderSide(color: Theme.of(context).dividerColor),
                ),
              ),
              child: Column(
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                    child: Row(
                      children: [
                        InkWell(
                          onTap: () => Navigator.of(context).pop(),
                          borderRadius: BorderRadius.circular(999),
                          child: Container(
                            width: 40,
                            height: 40,
                            decoration: BoxDecoration(
                              color: Theme.of(context)
                                  .colorScheme
                                  .onSurface
                                  .withValues(alpha: 0.06),
                              shape: BoxShape.circle,
                            ),
                            child: Icon(
                              Icons.arrow_back,
                              size: 20,
                              color: Theme.of(context).colorScheme.onSurface,
                            ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Text(
                            'My Posts',
                            style: TextStyle(
                              fontSize: 20,
                              fontWeight: FontWeight.w700,
                              color: Theme.of(context).colorScheme.onSurface,
                            ),
                          ),
                        ),
                        Text(
                          '${allPosts.length} posts',
                          style: const TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w600,
                            color: AppColors.primaryGreen,
                          ),
                        ),
                      ],
                    ),
                  ),
                  SizedBox(
                    height: 44,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                      itemCount: _filters.length,
                      separatorBuilder: (_, _) => const SizedBox(width: 6),
                      itemBuilder: (context, i) {
                        final label = _filters[i];
                        final selected = label == _selectedFilter;
                        final onSurface =
                            Theme.of(context).colorScheme.onSurface;
                        return ChoiceChip(
                          selected: selected,
                          showCheckmark: false,
                          onSelected: (_) =>
                              setState(() => _selectedFilter = label),
                          label: Text(label),
                          selectedColor: AppColors.primaryGreen,
                          backgroundColor: Theme.of(context).cardColor,
                          labelStyle: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: selected ? AppColors.white : onSurface,
                          ),
                          shape: StadiumBorder(
                            side: BorderSide(
                              color: selected
                                  ? AppColors.primaryGreen
                                  : Theme.of(context).dividerColor,
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: posts.isEmpty
                  ? LakkiStateView(
                      icon: Icons.inventory_2_outlined,
                      title: 'No posts in $_selectedFilter',
                      message: 'Listings matching this status will appear here.',
                      actionLabel: 'Show All',
                      onAction: () => setState(() => _selectedFilter = 'All'),
                    )
                  : ListView.separated(
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
                      itemCount: posts.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 12),
                      itemBuilder: (context, index) {
                        final item = posts[index];
                        return _MyPostCard(item: item);
                      },
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

class _MyPostCard extends StatelessWidget {
  const _MyPostCard({required this.item});

  final ListingItem item;

  void _openEditScreen(BuildContext context) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => CreatePostScreen(editingListing: item),
      ),
    );
  }

  void _confirmDelete(BuildContext context, AppState state) {
    showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        backgroundColor: Theme.of(dialogContext).cardColor,
        title: Text(
          'Delete Post?',
          style: TextStyle(
            fontWeight: FontWeight.w700,
            color: Theme.of(dialogContext).colorScheme.onSurface,
          ),
        ),
        content: Text(
          'Are you sure you want to delete "${item.title}"?',
          style: TextStyle(
            color: Theme.of(dialogContext).colorScheme.onSurfaceVariant,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () {
              state.deletePost(item.id);
              Navigator.of(dialogContext).pop();
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.accentRed,
              foregroundColor: AppColors.white,
              minimumSize: const Size(96, 40),
            ),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);

    final (badgeText, badgeBg, badgeFg) = switch (item.status) {
      PostStatus.active => (
          'Active',
          AppColors.primaryGreen,
          AppColors.white,
        ),
      PostStatus.pendingApproval => (
          'Pending Approval',
          AppColors.primaryGreen.withValues(alpha: 0.16),
          AppColors.primaryGreen,
        ),
      PostStatus.pendingPayment => (
          'Pending Payment',
          AppColors.accentRed.withValues(alpha: 0.14),
          AppColors.accentRed,
        ),
      PostStatus.draft => (
          'Draft',
          Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10),
          Theme.of(context).colorScheme.onSurfaceVariant,
        ),
      PostStatus.deactivated => (
          'Deactivated',
          Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.10),
          Theme.of(context).colorScheme.onSurfaceVariant,
        ),
      PostStatus.rejected => (
          'Rejected',
          AppColors.accentRed.withValues(alpha: 0.14),
          AppColors.accentRed,
        ),
      PostStatus.sold => (
          'Sold',
          AppColors.accentRed,
          AppColors.white,
        ),
    };

    return InkWell(
      onTap: () {
        Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => ListingDetailsScreen(listing: item),
          ),
        );
      },
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: Theme.of(context).cardColor,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: item.status == PostStatus.rejected
                ? AppColors.accentRed.withValues(alpha: 0.4)
                : Theme.of(context).dividerColor,
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(10),
                  child: (item.primaryImage.isEmpty &&
                          item.videoUrl != null &&
                          item.videoUrl!.isNotEmpty)
                      ? Container(
                          width: 78,
                          height: 78,
                          color: AppColors.charcoal,
                          alignment: Alignment.center,
                          child: const Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(
                                Icons.play_circle_fill,
                                size: 28,
                                color: AppColors.white,
                              ),
                              SizedBox(height: 2),
                              Text(
                                'Video',
                                style: TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w600,
                                  color: AppColors.white,
                                ),
                              ),
                            ],
                          ),
                        )
                      : LakkiListingImage(
                          path: item.primaryImage,
                          width: 78,
                          height: 78,
                          fit: BoxFit.cover,
                        ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: badgeBg,
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              badgeText,
                              style: TextStyle(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                                color: badgeFg,
                              ),
                            ),
                          ),
                          if (item.status == PostStatus.pendingPayment)
                            Text(
                              'Rs. 50 fee',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: Theme.of(context)
                                    .colorScheme
                                    .onSurfaceVariant,
                              ),
                            )
                          else
                            IconButton(
                              onPressed: () => _confirmDelete(context, state),
                              icon: const Icon(
                                Icons.delete_outline,
                                size: 19,
                                color: AppColors.accentRed,
                              ),
                              padding: EdgeInsets.zero,
                              constraints: const BoxConstraints(),
                              tooltip: 'Delete Post',
                            ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        item.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                          color: Theme.of(context).colorScheme.onSurface,
                        ),
                      ),
                      const SizedBox(height: 3),
                      if (item.status == PostStatus.draft)
                        Text(
                          'Tap to finish & publish',
                          style: TextStyle(
                            fontSize: 12,
                            color:
                                Theme.of(context).colorScheme.onSurfaceVariant,
                          ),
                        )
                      else if (item.status == PostStatus.rejected)
                        const Text(
                          'Upload clear screen photo to resubmit',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: AppColors.accentRed,
                          ),
                        )
                      else
                        Text(
                          item.formattedPrice,
                          style: const TextStyle(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w700,
                            color: AppColors.primaryGreen,
                          ),
                        ),
                    ],
                  ),
                ),
              ],
            ),
            if (item.status == PostStatus.pendingPayment) ...[
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: AppColors.charcoal.withValues(alpha: 0.05),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(
                    color: AppColors.charcoal.withValues(alpha: 0.12),
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      'Send your Rs. 50 payment proof and a screenshot of this '
                      'post to Admin on WhatsApp for approval.',
                      style: TextStyle(
                        fontSize: 12.5,
                        height: 1.4,
                        color: Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                    ),
                    const SizedBox(height: 10),
                    ElevatedButton.icon(
                      onPressed: () {
                        state.markPaymentSubmitted(item.id);
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text(
                              BackendConfig.isApiEnabled
                                  ? 'Rs. 50 proof submitted for verification.'
                                  : 'Saved locally only (Phase 1 offline mode). Cloud payment verification is disabled.',
                            ),
                            backgroundColor: AppColors.primaryGreen,
                          ),
                        );
                      },
                      icon: const Icon(Icons.chat_outlined, size: 17),
                      label: const Text('Send Proof on WhatsApp'),
                      style: ElevatedButton.styleFrom(
                        minimumSize: const Size.fromHeight(44),
                      ),
                    ),
                  ],
                ),
              ),
            ],
            if (item.status == PostStatus.active) ...[
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => _openEditScreen(context),
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size.fromHeight(40),
                      ),
                      child: const Text('Edit Post'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: ElevatedButton(
                      onPressed: () async {
                        final confirmed = await showDialog<bool>(
                          context: context,
                          builder: (ctx) => AlertDialog(
                            title: const Text('Mark as Sold?'),
                            content: Text(
                              'Mark "${item.title}" as sold? It will be moved from Home and Active search to Sold Items.',
                            ),
                            actions: [
                              TextButton(
                                onPressed: () => Navigator.of(ctx).pop(false),
                                child: const Text('Cancel'),
                              ),
                              ElevatedButton(
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: AppColors.accentRed,
                                ),
                                onPressed: () => Navigator.of(ctx).pop(true),
                                child: const Text('Mark as Sold'),
                              ),
                            ],
                          ),
                        );
                        if (confirmed == true) {
                          state.markAsSold(item.id);
                        }
                      },
                      style: ElevatedButton.styleFrom(
                        backgroundColor:
                            AppColors.accentRed.withValues(alpha: 0.14),
                        foregroundColor: AppColors.accentRed,
                        minimumSize: const Size.fromHeight(40),
                      ),
                      child: const Text('Mark as Sold'),
                    ),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Saved Posts screen with bookmark remove & Call/WhatsApp actions.
class SavedPostsScreen extends StatelessWidget {
  const SavedPostsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final items = state.savedListings;

    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 10),
              child: Row(
                children: [
                  InkWell(
                    onTap: () => Navigator.of(context).pop(),
                    borderRadius: BorderRadius.circular(999),
                    child: Container(
                      width: 40,
                      height: 40,
                      decoration: BoxDecoration(
                        color: AppColors.charcoal.withValues(alpha: 0.05),
                        shape: BoxShape.circle,
                      ),
                      child: Icon(
                        Icons.arrow_back,
                        size: 20,
                        color: Theme.of(context).colorScheme.onSurface,
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Saved Posts',
                      style: TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w700,
                        color: Theme.of(context).colorScheme.onSurface,
                      ),
                    ),
                  ),
                  Text(
                    '${items.length} saved',
                    style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: items.isEmpty
                  ? const LakkiStateView(
                      icon: Icons.bookmark_border,
                      title: 'No saved posts',
                      message:
                          'Tap Save on any listing to keep it here for quick access.',
                    )
                  : ListView.separated(
                      padding: const EdgeInsets.fromLTRB(16, 6, 16, 24),
                      itemCount: items.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 12),
                      itemBuilder: (context, index) {
                        final item = items[index];
                        return InkWell(
                          onTap: () {
                            Navigator.of(context).push(
                              MaterialPageRoute<void>(
                                builder: (_) =>
                                    ListingDetailsScreen(listing: item),
                              ),
                            );
                          },
                          borderRadius: BorderRadius.circular(14),
                          child: Container(
                            padding: const EdgeInsets.all(14),
                            decoration: BoxDecoration(
                              color: Theme.of(context).cardColor,
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(
                                color: Theme.of(context).dividerColor,
                              ),
                            ),
                            child: Column(
                              children: [
                                Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    ClipRRect(
                                      borderRadius: BorderRadius.circular(10),
                                      child: LakkiListingImage(
                                        path: item.primaryImage,
                                        width: 88,
                                        height: 88,
                                        fit: BoxFit.cover,
                                      ),
                                    ),
                                    const SizedBox(width: 12),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Row(
                                            mainAxisAlignment:
                                                MainAxisAlignment.spaceBetween,
                                            children: [
                                              Text(
                                                item.formattedPrice,
                                                style: const TextStyle(
                                                  fontSize: 16,
                                                  fontWeight: FontWeight.w700,
                                                  color: AppColors.primaryGreen,
                                                ),
                                              ),
                                              IconButton(
                                                onPressed: () =>
                                                    state.toggleSaved(item.id),
                                                icon: const Icon(
                                                  Icons.bookmark,
                                                  color: AppColors.primaryGreen,
                                                  size: 20,
                                                ),
                                                padding: EdgeInsets.zero,
                                                constraints:
                                                    const BoxConstraints(),
                                              ),
                                            ],
                                          ),
                                          const SizedBox(height: 4),
                                          Text(
                                            item.title,
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: TextStyle(
                                              fontSize: 14.5,
                                              fontWeight: FontWeight.w700,
                                              color: Theme.of(context)
                                                  .colorScheme
                                                  .onSurface,
                                            ),
                                          ),
                                          const SizedBox(height: 3),
                                          Text(
                                            item.locationText,
                                            style: TextStyle(
                                              fontSize: 12,
                                              color: Theme.of(context)
                                                  .colorScheme
                                                  .onSurfaceVariant,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 12),
                                Row(
                                  children: [
                                    Expanded(
                                      child: ElevatedButton.icon(
                                        onPressed: () {
                                          ScaffoldMessenger.of(context)
                                              .showSnackBar(
                                            SnackBar(
                                              content: Text(
                                                'Calling ${item.sellerPhone}...',
                                              ),
                                              backgroundColor:
                                                  AppColors.primaryGreen,
                                            ),
                                          );
                                        },
                                        icon: const Icon(Icons.call, size: 17),
                                        label: const Text('Call'),
                                        style: ElevatedButton.styleFrom(
                                          minimumSize:
                                              const Size.fromHeight(44),
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 8),
                                    Expanded(
                                      child: OutlinedButton.icon(
                                        onPressed: () {
                                          ScaffoldMessenger.of(context)
                                              .showSnackBar(
                                            SnackBar(
                                              content: Text(
                                                'Opening WhatsApp ${item.sellerPhone}...',
                                              ),
                                              backgroundColor:
                                                  AppColors.primaryGreen,
                                            ),
                                          );
                                        },
                                        icon: const Icon(
                                          Icons.chat_outlined,
                                          size: 17,
                                          color: AppColors.primaryGreen,
                                        ),
                                        label: const Text(
                                          'WhatsApp',
                                          style: TextStyle(
                                            color: AppColors.primaryGreen,
                                          ),
                                        ),
                                        style: OutlinedButton.styleFrom(
                                          backgroundColor: AppColors
                                              .primaryGreen
                                              .withValues(alpha: 0.12),
                                          side: BorderSide.none,
                                          minimumSize:
                                              const Size.fromHeight(44),
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Sold Items archive screen with hero cards & SOLD badge.
class SoldItemsScreen extends StatelessWidget {
  const SoldItemsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final items = state.soldListings;

    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            const LakkiBackHeader(title: 'Sold Items'),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 6, 16, 24),
                children: [
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: Theme.of(context).cardColor,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(
                        color: Theme.of(context).dividerColor,
                      ),
                    ),
                    child: Text(
                      'Sold items are hidden from the Home feed and Active '
                      'search, and remain archived here for reference.',
                      style: TextStyle(
                        fontSize: 13,
                        height: 1.4,
                        color: Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                    ),
                  ),
                  const SizedBox(height: 14),
                  if (items.isEmpty)
                    const LakkiStateView(
                      icon: Icons.sell_outlined,
                      title: 'No sold items yet',
                      message: 'Items you mark as Sold will appear here.',
                    )
                  else
                    ...items.map(
                      (item) => Padding(
                        padding: const EdgeInsets.only(bottom: 14),
                        child: Container(
                          decoration: BoxDecoration(
                            color: Theme.of(context).cardColor,
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(
                              color: Theme.of(context).dividerColor,
                            ),
                          ),
                          clipBehavior: Clip.antiAlias,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Stack(
                                children: [
                                  Opacity(
                                    opacity: 0.82,
                                    child: LakkiListingImage(
                                      path: item.primaryImage,
                                      width: double.infinity,
                                      height: 170,
                                      fit: BoxFit.cover,
                                    ),
                                  ),
                                  Positioned(
                                    top: 12,
                                    left: 12,
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 12,
                                        vertical: 5,
                                      ),
                                      decoration: BoxDecoration(
                                        color: AppColors.accentRed,
                                        borderRadius:
                                            BorderRadius.circular(999),
                                      ),
                                      child: const Text(
                                        'SOLD',
                                        style: TextStyle(
                                          fontSize: 12,
                                          fontWeight: FontWeight.w800,
                                          color: AppColors.white,
                                        ),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              Padding(
                                padding: const EdgeInsets.all(14),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      mainAxisAlignment:
                                          MainAxisAlignment.spaceBetween,
                                      children: [
                                        Text(
                                          item.formattedPrice,
                                          style: TextStyle(
                                            fontSize: 19,
                                            fontWeight: FontWeight.w700,
                                            color: Theme.of(context)
                                                .colorScheme
                                                .onSurface,
                                          ),
                                        ),
                                        Text(
                                          item.category,
                                          style: TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.w600,
                                            color: Theme.of(context)
                                                .colorScheme
                                                .onSurfaceVariant,
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      item.title,
                                      style: TextStyle(
                                        fontSize: 15.5,
                                        fontWeight: FontWeight.w700,
                                        color: Theme.of(context)
                                            .colorScheme
                                            .onSurface,
                                      ),
                                    ),
                                    const SizedBox(height: 3),
                                    Text(
                                      '${item.locationText} · ${item.postedLabel}',
                                      style: TextStyle(
                                        fontSize: 12,
                                        color: Theme.of(context)
                                            .colorScheme
                                            .onSurfaceVariant,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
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

/// Recently Viewed screen.
class RecentlyViewedScreen extends StatelessWidget {
  const RecentlyViewedScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final items = state.recentlyViewedListings;

    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            const LakkiBackHeader(title: 'Recently Viewed'),
            Expanded(
              child: items.isEmpty
                  ? const LakkiStateView(
                      icon: Icons.history,
                      title: 'No recently viewed items',
                      message: 'Listings you open will appear here.',
                    )
                  : ListView.separated(
                      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                      itemCount: items.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 10),
                      itemBuilder: (context, index) {
                        final item = items[index];
                        return CompactListingCard(
                          item: item,
                          onTap: () {
                            Navigator.of(context).push(
                              MaterialPageRoute<void>(
                                builder: (_) =>
                                    ListingDetailsScreen(listing: item),
                              ),
                            );
                          },
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Edit Profile screen with avatar, Change Photo, District & Area.
class EditProfileScreen extends StatefulWidget {
  const EditProfileScreen({super.key});

  @override
  State<EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends State<EditProfileScreen> {
  late TextEditingController _nameController;
  late TextEditingController _phoneController;
  late TextEditingController _emailController;
  late TextEditingController _areaController;
  late String _district;
  bool _initialized = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_initialized) {
      final state = AppScope.of(context);
      _nameController = TextEditingController(text: state.userName);
      _phoneController = TextEditingController(text: state.userPhone);
      _emailController = TextEditingController(text: state.userEmail);
      _areaController = TextEditingController(text: state.userArea);
      _district = state.selectedDistrict;
      _initialized = true;
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _phoneController.dispose();
    _emailController.dispose();
    _areaController.dispose();
    super.dispose();
  }

  Future<void> _pickProfilePhoto(AppState state) async {
    final source = await showModalBottomSheet<ImageSource>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(
                Icons.photo_camera_outlined,
                color: AppColors.primaryGreen,
              ),
              title: const Text('Camera'),
              onTap: () => Navigator.of(ctx).pop(ImageSource.camera),
            ),
            ListTile(
              leading: const Icon(
                Icons.photo_library_outlined,
                color: AppColors.primaryGreen,
              ),
              title: const Text('Gallery'),
              onTap: () => Navigator.of(ctx).pop(ImageSource.gallery),
            ),
          ],
        ),
      ),
    );
    if (source == null || !mounted) return;
    try {
      final picked = await ImagePicker().pickImage(
        source: source,
        imageQuality: 85,
      );
      if (picked != null && mounted) {
        state.setUserPhotoPath(picked.path);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Profile photo updated!'),
            backgroundColor: AppColors.primaryGreen,
          ),
        );
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Unable to access photo picker.'),
            backgroundColor: AppColors.accentRed,
          ),
        );
      }
    }
  }

  Future<void> _showUpdateEmailDialog(AppState state) async {
    final currentPwdCtrl = TextEditingController();
    final newEmailCtrl = TextEditingController();
    var obscurePwd = true;
    var submitting = false;
    String? errorText;

    await showDialog<void>(
      context: context,
      barrierDismissible: !submitting,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Update Email'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Current: ${state.userEmail}',
                  style: TextStyle(
                    fontSize: 12,
                    color: Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  'Verify your account first. A verification link will be sent to your new email before it changes.',
                  style: TextStyle(
                    fontSize: 12,
                    color: Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: currentPwdCtrl,
                  obscureText: obscurePwd,
                  decoration: InputDecoration(
                    labelText: 'Current Password',
                    hintText: 'Enter current password to verify',
                    isDense: true,
                    suffixIcon: IconButton(
                      icon: Icon(
                        obscurePwd
                            ? Icons.visibility_off_outlined
                            : Icons.visibility_outlined,
                        size: 18,
                      ),
                      onPressed: () =>
                          setDialogState(() => obscurePwd = !obscurePwd),
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: newEmailCtrl,
                  keyboardType: TextInputType.emailAddress,
                  decoration: const InputDecoration(
                    labelText: 'New Email',
                    hintText: 'newemail@example.com',
                    isDense: true,
                  ),
                ),
                if (errorText != null) ...[
                  const SizedBox(height: 10),
                  Text(
                    errorText!,
                    style: const TextStyle(
                      fontSize: 12,
                      color: AppColors.accentRed,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: submitting ? null : () => Navigator.of(ctx).pop(),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: submitting
                  ? null
                  : () async {
                      final newEmail = newEmailCtrl.text.trim();
                      final currentPwd = currentPwdCtrl.text;
                      if (newEmail.isEmpty ||
                          !newEmail.contains('@') ||
                          !newEmail.contains('.')) {
                        setDialogState(
                          () => errorText = 'Please enter a valid new email.',
                        );
                        return;
                      }
                      setDialogState(() {
                        submitting = true;
                        errorText = null;
                      });
                      final res = await state.requestEmailUpdate(
                        newEmail: newEmail,
                        currentPassword: currentPwd,
                      );
                      if (!ctx.mounted) return;
                      if (res.success) {
                        setDialogState(() => submitting = false);
                        Navigator.of(ctx).pop();
                        if (mounted) {
                          _emailController.text = state.userEmail;
                          ScaffoldMessenger.of(context)
                            ..clearSnackBars()
                            ..showSnackBar(
                              SnackBar(
                                content: Text(
                                  res.message ??
                                      'Verification link sent to $newEmail.',
                                ),
                                backgroundColor: AppColors.primaryGreen,
                              ),
                            );
                        }
                      } else {
                        setDialogState(() {
                          submitting = false;
                          errorText = res.errorMessage ??
                              'Account verification failed.';
                        });
                      }
                    },
              child: submitting
                  ? const SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.white,
                      ),
                    )
                  : const Text('Verify & Send Link'),
            ),
          ],
        ),
      ),
    );
    Future<void>.delayed(const Duration(milliseconds: 350), () {
      currentPwdCtrl.dispose();
      newEmailCtrl.dispose();
    });
  }

  Future<void> _showChangePasswordDialog(AppState state) async {
    final currentPwdCtrl = TextEditingController();
    final newPwdCtrl = TextEditingController();
    final confirmPwdCtrl = TextEditingController();
    var obscureCurrent = true;
    var obscureNew = true;
    var obscureConfirm = true;
    var submitting = false;
    String? errorText;

    await showDialog<void>(
      context: context,
      barrierDismissible: !submitting,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Change Password'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Verify your current password before setting a new password.',
                  style: TextStyle(
                    fontSize: 12,
                    color: Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: currentPwdCtrl,
                  obscureText: obscureCurrent,
                  decoration: InputDecoration(
                    labelText: 'Current Password',
                    isDense: true,
                    suffixIcon: IconButton(
                      icon: Icon(
                        obscureCurrent
                            ? Icons.visibility_off_outlined
                            : Icons.visibility_outlined,
                        size: 18,
                      ),
                      onPressed: () =>
                          setDialogState(() => obscureCurrent = !obscureCurrent),
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: newPwdCtrl,
                  obscureText: obscureNew,
                  decoration: InputDecoration(
                    labelText: 'New Password',
                    hintText: 'Minimum 6 characters',
                    isDense: true,
                    suffixIcon: IconButton(
                      icon: Icon(
                        obscureNew
                            ? Icons.visibility_off_outlined
                            : Icons.visibility_outlined,
                        size: 18,
                      ),
                      onPressed: () =>
                          setDialogState(() => obscureNew = !obscureNew),
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: confirmPwdCtrl,
                  obscureText: obscureConfirm,
                  decoration: InputDecoration(
                    labelText: 'Confirm New Password',
                    isDense: true,
                    suffixIcon: IconButton(
                      icon: Icon(
                        obscureConfirm
                            ? Icons.visibility_off_outlined
                            : Icons.visibility_outlined,
                        size: 18,
                      ),
                      onPressed: () =>
                          setDialogState(() => obscureConfirm = !obscureConfirm),
                    ),
                  ),
                ),
                if (errorText != null) ...[
                  const SizedBox(height: 10),
                  Text(
                    errorText!,
                    style: const TextStyle(
                      fontSize: 12,
                      color: AppColors.accentRed,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: submitting ? null : () => Navigator.of(ctx).pop(),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: submitting
                  ? null
                  : () async {
                      final currentPwd = currentPwdCtrl.text;
                      final newPwd = newPwdCtrl.text;
                      final confirmPwd = confirmPwdCtrl.text;
                      if (currentPwd.isEmpty) {
                        setDialogState(
                          () => errorText = 'Enter your current password.',
                        );
                        return;
                      }
                      if (newPwd.length < 6) {
                        setDialogState(
                          () => errorText =
                              'New password must be at least 6 characters.',
                        );
                        return;
                      }
                      if (newPwd != confirmPwd) {
                        setDialogState(
                          () => errorText = 'New passwords do not match.',
                        );
                        return;
                      }
                      setDialogState(() {
                        submitting = true;
                        errorText = null;
                      });
                      final res = await state.changePassword(
                        currentPassword: currentPwd,
                        newPassword: newPwd,
                      );
                      if (!ctx.mounted) return;
                      if (res.success) {
                        setDialogState(() => submitting = false);
                        Navigator.of(ctx).pop();
                        if (mounted) {
                          ScaffoldMessenger.of(context)
                            ..clearSnackBars()
                            ..showSnackBar(
                              SnackBar(
                                content: Text(
                                  res.message ??
                                      'Password updated successfully.',
                                ),
                                backgroundColor: AppColors.primaryGreen,
                              ),
                            );
                        }
                      } else {
                        setDialogState(() {
                          submitting = false;
                          errorText = res.errorMessage ??
                              'Could not update password.';
                        });
                      }
                    },
              child: submitting
                  ? const SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.white,
                      ),
                    )
                  : const Text('Verify & Update'),
            ),
          ],
        ),
      ),
    );
    Future<void>.delayed(const Duration(milliseconds: 350), () {
      currentPwdCtrl.dispose();
      newPwdCtrl.dispose();
      confirmPwdCtrl.dispose();
    });
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            const LakkiBackHeader(title: 'Edit Profile'),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(20),
                child: Column(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(3),
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: AppColors.primaryGreen,
                          width: 2,
                        ),
                      ),
                      child: CircleAvatar(
                        radius: 42,
                        backgroundColor:
                            AppColors.primaryGreen.withValues(alpha: 0.14),
                        backgroundImage: (!kIsWeb &&
                                state.userPhotoPath != null &&
                                state.userPhotoPath!.isNotEmpty)
                            ? FileImage(File(state.userPhotoPath!))
                            : null,
                        child: (state.userPhotoPath == null ||
                                state.userPhotoPath!.isEmpty)
                            ? Text(
                                state.userName.isNotEmpty
                                    ? state.userName[0]
                                    : 'T',
                                style: const TextStyle(
                                  fontSize: 30,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.primaryGreen,
                                ),
                              )
                            : null,
                      ),
                    ),
                    const SizedBox(height: 10),
                    OutlinedButton.icon(
                      onPressed: () => _pickProfilePhoto(state),
                      icon: const Icon(
                        Icons.photo_camera_outlined,
                        size: 17,
                        color: AppColors.primaryGreen,
                      ),
                      label: const Text(
                        'Change Photo',
                        style: TextStyle(color: AppColors.primaryGreen),
                      ),
                      style: OutlinedButton.styleFrom(
                        backgroundColor:
                            AppColors.primaryGreen.withValues(alpha: 0.14),
                        side: BorderSide.none,
                        minimumSize: const Size(0, 40),
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        shape: const StadiumBorder(),
                      ),
                    ),
                    const SizedBox(height: 18),
                    LakkiFormCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          LakkiLabeledField(
                            label: 'Full name',
                            hintText: 'Tariq Mahmood',
                            controller: _nameController,
                          ),
                          const SizedBox(height: 14),
                          LakkiLabeledField(
                            label: 'Mobile number',
                            hintText: '0300-5551234',
                            controller: _phoneController,
                            keyboardType: TextInputType.phone,
                          ),
                          const SizedBox(height: 14),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  Text(
                                    'Email',
                                    style: TextStyle(
                                      fontSize: 13,
                                      fontWeight: FontWeight.w600,
                                      color: Theme.of(context)
                                          .colorScheme
                                          .onSurface,
                                    ),
                                  ),
                                  TextButton(
                                    onPressed: () =>
                                        _showUpdateEmailDialog(state),
                                    style: TextButton.styleFrom(
                                      padding: EdgeInsets.zero,
                                      minimumSize: const Size(0, 24),
                                      tapTargetSize:
                                          MaterialTapTargetSize.shrinkWrap,
                                    ),
                                    child: const Text(
                                      'Update Email',
                                      style: TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w600,
                                        color: AppColors.primaryGreen,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 6),
                              TextField(
                                controller: _emailController,
                                readOnly: true,
                                keyboardType: TextInputType.emailAddress,
                                decoration: const InputDecoration(
                                  hintText: 'you@gmail.com',
                                  suffixIcon: Icon(
                                    Icons.verified_user_outlined,
                                    size: 18,
                                    color: AppColors.primaryGreen,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 14),
                          Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'District',
                                      style: TextStyle(
                                        fontSize: 13,
                                        fontWeight: FontWeight.w600,
                                        color: Theme.of(context)
                                            .colorScheme
                                            .onSurface,
                                      ),
                                    ),
                                    const SizedBox(height: 6),
                                    DropdownButtonFormField<String>(
                                      initialValue: PakistanLocations.allDistricts
                                              .contains(_district)
                                          ? _district
                                          : 'Lakki Marwat',
                                      isExpanded: true,
                                      items: PakistanLocations.allDistricts
                                          .map(
                                            (d) => DropdownMenuItem<String>(
                                              value: d,
                                              child: Text(
                                                d,
                                                overflow: TextOverflow.ellipsis,
                                              ),
                                            ),
                                          )
                                          .toList(),
                                      onChanged: (v) {
                                        if (v != null) {
                                          setState(() => _district = v);
                                        }
                                      },
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: LakkiLabeledField(
                                  label: 'Area',
                                  hintText: 'Lakki City',
                                  controller: _areaController,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 20),
                          ElevatedButton(
                            onPressed: () {
                              state.updateProfile(
                                name: _nameController.text,
                                phone: _phoneController.text,
                                email: state.userEmail,
                                district: _district,
                                area: _areaController.text,
                              );
                              Navigator.of(context).pop();
                            },
                            child: const Text('Save Changes'),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),
                    LakkiFormCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(
                            'Account Security',
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w700,
                              color: Theme.of(context).colorScheme.onSurface,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Account verification is required before changing email or password.',
                            style: TextStyle(
                              fontSize: 12,
                              color: Theme.of(context)
                                  .colorScheme
                                  .onSurfaceVariant,
                            ),
                          ),
                          const SizedBox(height: 10),
                          Material(
                            color: Colors.transparent,
                            child: ListTile(
                              contentPadding: EdgeInsets.zero,
                              leading: Container(
                                padding: const EdgeInsets.all(8),
                                decoration: BoxDecoration(
                                  color: AppColors.primaryGreen
                                      .withValues(alpha: 0.12),
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: const Icon(
                                  Icons.mark_email_read_outlined,
                                  color: AppColors.primaryGreen,
                                  size: 20,
                                ),
                              ),
                              title: const Text(
                                'Update Email',
                                style: TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              subtitle: Text(
                                state.userEmail,
                                style: const TextStyle(fontSize: 12),
                              ),
                              trailing: const Icon(Icons.chevron_right),
                              onTap: () => _showUpdateEmailDialog(state),
                            ),
                          ),
                          const Divider(height: 1),
                          Material(
                            color: Colors.transparent,
                            child: ListTile(
                              contentPadding: EdgeInsets.zero,
                              leading: Container(
                                padding: const EdgeInsets.all(8),
                                decoration: BoxDecoration(
                                  color: AppColors.primaryGreen
                                      .withValues(alpha: 0.12),
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: const Icon(
                                  Icons.lock_reset_outlined,
                                  color: AppColors.primaryGreen,
                                  size: 20,
                                ),
                              ),
                              title: const Text(
                                'Change Password',
                                style: TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              subtitle: const Text(
                                'Verify current password to update',
                                style: TextStyle(fontSize: 12),
                              ),
                              trailing: const Icon(Icons.chevron_right),
                              onTap: () => _showChangePasswordDialog(state),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Language Selection screen with English LTR / Urdu RTL & Urdu nav preview.
class LanguageSelectionScreen extends StatefulWidget {
  const LanguageSelectionScreen({super.key});

  @override
  State<LanguageSelectionScreen> createState() =>
      _LanguageSelectionScreenState();
}

class _LanguageSelectionScreenState extends State<LanguageSelectionScreen> {
  late bool _isUrdu;
  bool _initialized = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_initialized) {
      _isUrdu = AppScope.of(context).isUrdu;
      _initialized = true;
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            LakkiBackHeader(
              title: _isUrdu ? 'زبان منتخب کریں' : 'Language',
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Text(
                    'لکی مارکیٹ ایپ کے لیے اپنی پسندیدہ زبان منتخب کریں۔ اردو '
                    'منتخب کرنے پر تمام بٹن، مینو اور فارم دائیں سے بائیں (RTL) '
                    'ہو جائیں گے۔',
                    style: TextStyle(
                      fontSize: 13.5,
                      height: 1.5,
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                  const SizedBox(height: 16),
                  _OptionCard(
                    title: 'اردو (پاکستان)',
                    subtitle: 'مکمل دائیں سے بائیں ترتیب',
                    selected: _isUrdu,
                    onTap: () => setState(() => _isUrdu = true),
                  ),
                  const SizedBox(height: 12),
                  _OptionCard(
                    title: 'English',
                    subtitle: 'Left-to-right (LTR) layout',
                    selected: !_isUrdu,
                    onTap: () => setState(() => _isUrdu = false),
                  ),
                  const SizedBox(height: 18),
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: Theme.of(context).cardColor,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(
                        color: Theme.of(context).dividerColor,
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'اردو نیویگیشن کا نمونہ',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: Theme.of(context)
                                .colorScheme
                                .onSurfaceVariant,
                          ),
                        ),
                        const SizedBox(height: 10),
                        const Divider(height: 1),
                        const SizedBox(height: 10),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceAround,
                          children: const [
                            _UrduNavPreview(
                              icon: Icons.home,
                              label: 'ہوم',
                              active: true,
                            ),
                            _UrduNavPreview(
                              icon: Icons.explore,
                              label: 'تلاش',
                            ),
                            _UrduNavPreview(
                              icon: Icons.add_circle_outline,
                              label: 'پوسٹ',
                            ),
                            _UrduNavPreview(
                              icon: Icons.chat_bubble_outline,
                              label: 'چیٹ',
                            ),
                            _UrduNavPreview(
                              icon: Icons.person_outline,
                              label: 'پروفائل',
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(16),
              child: ElevatedButton(
                onPressed: () {
                  state.setLanguage(isUrdu: _isUrdu);
                  Navigator.of(context).pop();
                },
                child: const Text('محفوظ کریں / Save'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _UrduNavPreview extends StatelessWidget {
  const _UrduNavPreview({
    required this.icon,
    required this.label,
    this.active = false,
  });

  final IconData icon;
  final String label;
  final bool active;

  @override
  Widget build(BuildContext context) {
    final color = active ? AppColors.primaryGreen : AppColors.charcoal;
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 20, color: color),
        const SizedBox(height: 4),
        Text(
          label,
          style: TextStyle(
            fontSize: 11.5,
            fontWeight: FontWeight.w600,
            color: color,
          ),
        ),
      ],
    );
  }
}

/// Theme Selection screen (Light Mode / Dark Mode / System Default).
class ThemeSelectionScreen extends StatefulWidget {
  const ThemeSelectionScreen({super.key});

  @override
  State<ThemeSelectionScreen> createState() => _ThemeSelectionScreenState();
}

class _ThemeSelectionScreenState extends State<ThemeSelectionScreen> {
  late ThemeMode _selectedMode;
  bool _initialized = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_initialized) {
      _selectedMode = AppScope.of(context).themeMode;
      _initialized = true;
    }
    AppTheme.applyNativeSystemBars(AppTheme.systemUiOverlayStyleFor(context));
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            const LakkiBackHeader(title: 'Theme'),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Text(
                    'Choose how Lakki Market looks on your phone. High-contrast '
                    'text is preserved in every mode.',
                    style: TextStyle(
                      fontSize: 13.5,
                      height: 1.45,
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                  const SizedBox(height: 16),
                  _OptionCard(
                    icon: Icons.light_mode_outlined,
                    title: 'Light Mode',
                    subtitle: 'Bright white cards for daylight',
                    selected: _selectedMode == ThemeMode.light,
                    onTap: () => setState(() => _selectedMode = ThemeMode.light),
                  ),
                  const SizedBox(height: 12),
                  _OptionCard(
                    icon: Icons.dark_mode_outlined,
                    title: 'Dark Mode',
                    subtitle: 'Easy on the eyes at night',
                    selected: _selectedMode == ThemeMode.dark,
                    onTap: () => setState(() => _selectedMode = ThemeMode.dark),
                  ),
                  const SizedBox(height: 12),
                  _OptionCard(
                    icon: Icons.settings_brightness_outlined,
                    title: 'System Default',
                    subtitle: 'Match your Android device setting',
                    selected: _selectedMode == ThemeMode.system,
                    onTap: () =>
                        setState(() => _selectedMode = ThemeMode.system),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(16),
              child: ElevatedButton(
                onPressed: () {
                  state.setThemeMode(_selectedMode);
                  Navigator.of(context).pop();
                },
                child: const Text('Apply Theme'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _OptionCard extends StatelessWidget {
  const _OptionCard({
    required this.title,
    required this.subtitle,
    required this.selected,
    required this.onTap,
    this.icon,
  });

  final IconData? icon;
  final String title;
  final String subtitle;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: selected
              ? AppColors.primaryGreen.withValues(alpha: 0.14)
              : Theme.of(context).cardColor,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: selected
                ? AppColors.primaryGreen
                : Theme.of(context).dividerColor,
            width: selected ? 2 : 1,
          ),
        ),
        child: Row(
          children: [
            if (icon != null) ...[
              Icon(icon, size: 24, color: AppColors.primaryGreen),
              const SizedBox(width: 14),
            ],
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: TextStyle(
                      fontSize: 15.5,
                      fontWeight: FontWeight.w700,
                      color: Theme.of(context).colorScheme.onSurface,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitle,
                    style: TextStyle(
                      fontSize: 12.5,
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ),
            Icon(
              selected ? Icons.radio_button_checked : Icons.radio_button_off,
              color: selected
                  ? AppColors.primaryGreen
                  : Theme.of(context).colorScheme.onSurfaceVariant,
            ),
          ],
        ),
      ),
    );
  }
}
