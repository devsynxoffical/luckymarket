import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../data/marketplace_categories.dart';
import '../data/pakistan_locations.dart';
import '../l10n/app_localizations.dart';
import '../models/banner_models.dart';
import '../models/marketplace_models.dart';
import '../services/location_service.dart';
import '../services/share_service.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/auth_widgets.dart';
import '../widgets/main_widgets.dart';
import 'all_listings_screen.dart';
import 'create_post_screen.dart';
import 'listing_details_screen.dart';
import 'profile_sub_screens.dart';
import 'shop_profile_screen.dart';

/// Minimal OLX-style Home screen with integrated search, location,
/// horizontal category chips, and an advanced filter bottom sheet.
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> with WidgetsBindingObserver {
  final _searchController = TextEditingController();
  String _selectedCategory = 'All';
  String _searchQuery = '';
  String _filterProvince = 'All Pakistan';
  String _filterDistrict = 'All Districts';
  String _filterArea = 'All Areas';
  int? _minPrice;
  int? _maxPrice;
  String _sortBy = 'newest';
  bool _showSold = false;
  bool _awaitingLocationSettings = false;
  final PageController _bannerController = PageController();
  int _bannerIndex = 0;
  Timer? _bannerTimer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _bannerTimer = Timer.periodic(const Duration(seconds: 4), (_) {
      if (!mounted) return;
      final banners = AppScope.of(context).activeBanners;
      if (banners.length <= 1 || !_bannerController.hasClients) return;
      final next = (_bannerIndex + 1) % banners.length;
      _bannerController.animateToPage(
        next,
        duration: const Duration(milliseconds: 350),
        curve: Curves.easeOutCubic,
      );
    });
  }

  @override
  void dispose() {
    _bannerTimer?.cancel();
    _bannerController.dispose();
    WidgetsBinding.instance.removeObserver(this);
    _searchController.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && _awaitingLocationSettings) {
      _awaitingLocationSettings = false;
      _recheckLocationAfterSettings();
    }
  }

  Future<void> _recheckLocationAfterSettings() async {
    if (!mounted) return;
    final appState = AppScope.of(context);
    final l10n = AppLocalizations.of(context);
    final result = await appState.detectLocationViaGps();
    if (!mounted) return;
    if (result.isSuccess && result.area != null) {
      _showActionToast(
        '${l10n.t('location_detected')}: ${result.area!.name}, ${result.area!.district}',
      );
    }
  }

  Future<bool> _showEnableLocationDialog() async {
    final res = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog.adaptive(
        title: const Text('Enable Location'),
        content: const Text('Turn on location to find nearby products.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Enable'),
          ),
        ],
      ),
    );
    return res ?? false;
  }

  bool get _hasActiveAdvancedFilters =>
      _filterProvince != 'All Pakistan' ||
      _filterDistrict != 'All Districts' ||
      _filterArea != 'All Areas' ||
      _minPrice != null ||
      _maxPrice != null ||
      _sortBy != 'newest' ||
      _showSold;

  bool _guestDialogOpen = false;

  void _maybeShowGuestScrollPopup(AppState state) {
    if (state.isLoggedIn || state.guestScrollPromptShown || _guestDialogOpen) {
      return;
    }
    state.markGuestScrollPromptShown();
    _guestDialogOpen = true;
    showGuestAuthSheet(context).whenComplete(() {
      if (mounted) _guestDialogOpen = false;
    });
  }

  void _resetAllFilters() {
    setState(() {
      _selectedCategory = 'All';
      _searchQuery = '';
      _searchController.clear();
      _filterProvince = 'All Pakistan';
      _filterDistrict = 'All Districts';
      _filterArea = 'All Areas';
      _minPrice = null;
      _maxPrice = null;
      _sortBy = 'newest';
      _showSold = false;
    });
  }

  void _handleBannerTap(PromotionalBanner banner) {
    final state = AppScope.of(context);
    final target = banner.actionTarget?.trim() ?? '';
    switch (banner.actionType) {
      case BannerActionType.category:
        if (target.isNotEmpty) {
          setState(() => _selectedCategory = target);
        }
      case BannerActionType.listing:
        final listing = state.activeListings
            .where((e) => e.id == target)
            .firstOrNull;
        if (listing != null) _openDetails(listing);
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
      case BannerActionType.none:
        break;
    }
  }

  Future<void> _handleAdMenuAction(String action, ListingItem item) async {
    final state = AppScope.of(context);
    final l10n = AppLocalizations.of(context);

    switch (action) {
      case 'edit':
        await Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => Scaffold(
              appBar: AppBar(title: Text(l10n.t('edit_post'))),
              body: CreatePostScreen(
                editingListing: item,
                onPublished: () => Navigator.of(context).pop(),
              ),
            ),
          ),
        );
      case 'sold':
        final res = state.markAsSold(item.id);
        if (res.success && mounted) {
          _showActionToast('Marked as sold.');
        }
      case 'deactivate':
        final res = state.deactivatePost(item.id);
        if (res.success && mounted) {
          _showActionToast('Ad deactivated.');
        }
      case 'delete':
        final confirmed = await showDialog<bool>(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Text('Delete Ad'),
            content: const Text('Are you sure you want to delete this ad?'),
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
                child: const Text('Delete'),
              ),
            ],
          ),
        );
        if (confirmed == true && mounted) {
          final res = state.deletePost(item.id);
          if (res.success) _showActionToast('Ad deleted.');
        }
      case 'share':
        final res = await state.shareService.shareListing(item);
        if (!mounted) return;
        if (res.outcome == ShareOutcome.unavailable ||
            res.outcome == ShareOutcome.error) {
          _showActionToast(l10n.t('share_unavailable'), isError: true);
        }
      case 'copy':
        await Clipboard.setData(
          ClipboardData(text: 'https://lakkimarket.pk/listing/${item.id}'),
        );
        if (mounted) _showActionToast('Link copied.');
      case 'report':
        if (!state.isLoggedIn) {
          await showGuestAuthSheet(context);
          return;
        }
        final ctrl = TextEditingController();
        final submit = await showDialog<bool>(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Text('Report Ad'),
            content: TextField(
              controller: ctrl,
              maxLines: 3,
              decoration: const InputDecoration(
                hintText: 'Why are you reporting this ad?',
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(ctx).pop(false),
                child: const Text('Cancel'),
              ),
              ElevatedButton(
                onPressed: () => Navigator.of(ctx).pop(true),
                child: const Text('Submit'),
              ),
            ],
          ),
        );
        if (submit == true && mounted) {
          await state.submitReport(
            reportedUserId: item.effectiveOwnerId,
            reportedUserName: item.sellerName,
            reason: ReportReason.other,
            details: ctrl.text.trim(),
            threadId: 'listing_${item.id}',
          );
          if (mounted) _showActionToast('Report submitted.');
        }
        ctrl.dispose();
    }
  }

  Widget _buildPromoBannerSlider(List<PromotionalBanner> banners) {
    return Column(
      children: [
        SizedBox(
          height: 128,
          child: PageView.builder(
            controller: _bannerController,
            itemCount: banners.length,
            onPageChanged: (idx) => setState(() => _bannerIndex = idx),
            itemBuilder: (context, index) {
              final banner = banners[index];
              final hex = banner.backgroundColorHex.replaceFirst('#', '');
              final bgColor = Color(
                int.tryParse('FF$hex', radix: 16) ?? 0xFF176B45,
              );
              return Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: InkWell(
                  onTap: () => _handleBannerTap(banner),
                  borderRadius: BorderRadius.circular(14),
                  child: Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: bgColor,
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              if ((banner.badgeText ?? '').isNotEmpty)
                                Container(
                                  margin: const EdgeInsets.only(bottom: 6),
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 8,
                                    vertical: 3,
                                  ),
                                  decoration: BoxDecoration(
                                    color: AppColors.white.withValues(alpha: 0.2),
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                  child: Text(
                                    banner.badgeText!,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 10.5,
                                      fontWeight: FontWeight.w700,
                                      color: AppColors.white,
                                    ),
                                  ),
                                ),
                              Text(
                                banner.title,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 15,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.white,
                                  height: 1.2,
                                ),
                              ),
                              if ((banner.subtitle ?? '').isNotEmpty) ...[
                                const SizedBox(height: 4),
                                Text(
                                  banner.subtitle!,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    fontSize: 11.5,
                                    color:
                                        AppColors.white.withValues(alpha: 0.9),
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                        if (banner.imageUrl.isNotEmpty) ...[
                          const SizedBox(width: 10),
                          ClipRRect(
                            borderRadius: BorderRadius.circular(10),
                            child: SizedBox(
                              width: 96,
                              height: 96,
                              child: LakkiListingImage(
                                path: banner.imageUrl,
                                fit: BoxFit.cover,
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
        ),
        if (banners.length > 1) ...[
          const SizedBox(height: 6),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: List.generate(banners.length, (i) {
              final active = i == _bannerIndex;
              return AnimatedContainer(
                duration: const Duration(milliseconds: 200),
                margin: const EdgeInsets.symmetric(horizontal: 3),
                width: active ? 16 : 6,
                height: 6,
                decoration: BoxDecoration(
                  color: active
                      ? AppColors.primaryGreen
                      : AppColors.charcoal.withValues(alpha: 0.25),
                  borderRadius: BorderRadius.circular(999),
                ),
              );
            }),
          ),
        ],
      ],
    );
  }

  void _openDetails(ListingItem item) {
    AppScope.of(context).recordView(item.id);
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ListingDetailsScreen(listing: item),
      ),
    );
  }

  void _showActionToast(String message, {bool isError = false}) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: isError ? AppColors.accentRed : AppColors.primaryGreen,
      ),
    );
  }

  void _pickLocation() {
    final state = AppScope.of(context);
    final l10n = AppLocalizations.of(context);
    var selectedProvince = state.currentLocation.isAllPakistan
        ? PakistanLocations.selectableProvinces.first
        : state.currentLocation.province;
    if (!PakistanLocations.selectableProvinces.contains(selectedProvince)) {
      selectedProvince = PakistanLocations.selectableProvinces.first;
    }
    var selectedDistrict = state.currentLocation.isAllPakistan
        ? PakistanLocations.districtsFor(selectedProvince).first
        : state.currentLocation.district;
    if (!PakistanLocations.districtsFor(selectedProvince)
        .contains(selectedDistrict)) {
      selectedDistrict = PakistanLocations.districtsFor(selectedProvince).first;
    }
    var selectedArea = state.currentLocation.isAllPakistan
        ? PakistanLocations.areasFor(selectedProvince, selectedDistrict).first
        : state.currentLocation.area;
    if (!PakistanLocations.areasFor(selectedProvince, selectedDistrict)
        .contains(selectedArea)) {
      selectedArea =
          PakistanLocations.areasFor(selectedProvince, selectedDistrict).first;
    }

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Theme.of(context).cardColor,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (sheetCtx) => StatefulBuilder(
        builder: (sheetCtx, setSheetState) {
          final districts = PakistanLocations.districtsFor(selectedProvince);
          final areas = PakistanLocations.areasFor(
            selectedProvince,
            selectedDistrict,
          );
          return SafeArea(
            child: SingleChildScrollView(
              padding: EdgeInsets.fromLTRB(
                16,
                16,
                16,
                20 + MediaQuery.of(sheetCtx).viewInsets.bottom,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      const Icon(
                        Icons.location_on,
                        color: AppColors.primaryGreen,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          l10n.t('select_location'),
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      TextButton.icon(
                        onPressed: () async {
                          final result = await state.detectLocationViaGps();
                          if (!mounted) return;
                          if (result.isSuccess && result.area != null) {
                            if (sheetCtx.mounted) {
                              Navigator.of(sheetCtx).pop();
                            }
                            _showActionToast(
                              '${l10n.t('location_detected')}: ${result.area!.name}, ${result.area!.district}',
                            );
                          } else if (result.status ==
                              LocationFetchStatus.gpsDisabled) {
                            if (sheetCtx.mounted) {
                              Navigator.of(sheetCtx).pop();
                            }
                            final shouldOpen =
                                await _showEnableLocationDialog();
                            if (shouldOpen && mounted) {
                              _awaitingLocationSettings = true;
                              await state.openLocationSettings();
                            }
                          } else {
                            if (sheetCtx.mounted) {
                              Navigator.of(sheetCtx).pop();
                            }
                            _showActionToast(
                              result.errorMessage ??
                                  l10n.t('location_unavailable'),
                              isError: true,
                            );
                          }
                        },
                        icon: const Icon(Icons.my_location_rounded, size: 16),
                        label: Text(l10n.t('use_gps')),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    initialValue: selectedProvince,
                    decoration: InputDecoration(labelText: l10n.t('province')),
                    items: PakistanLocations.selectableProvinces
                        .map((p) => DropdownMenuItem(value: p, child: Text(p)))
                        .toList(),
                    onChanged: (v) {
                      if (v == null) return;
                      setSheetState(() {
                        selectedProvince = v;
                        selectedDistrict =
                            PakistanLocations.districtsFor(v).first;
                        selectedArea =
                            PakistanLocations.areasFor(v, selectedDistrict)
                                .first;
                      });
                    },
                  ),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    initialValue: selectedDistrict,
                    decoration: InputDecoration(labelText: l10n.t('district')),
                    items: districts
                        .map((d) => DropdownMenuItem(value: d, child: Text(d)))
                        .toList(),
                    onChanged: (v) {
                      if (v == null) return;
                      setSheetState(() {
                        selectedDistrict = v;
                        selectedArea = PakistanLocations.areasFor(
                          selectedProvince,
                          v,
                        ).first;
                      });
                    },
                  ),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    initialValue: selectedArea,
                    decoration: InputDecoration(labelText: l10n.t('area')),
                    items: areas
                        .map((a) => DropdownMenuItem(value: a, child: Text(a)))
                        .toList(),
                    onChanged: (v) {
                      if (v != null) setSheetState(() => selectedArea = v);
                    },
                  ),
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton(
                          onPressed: () {
                            state.resetLocationToAllPakistan();
                            Navigator.of(sheetCtx).pop();
                            _showActionToast(l10n.t('all_pakistan'));
                          },
                          child: Text(l10n.t('reset_location')),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: ElevatedButton(
                          onPressed: () {
                            state.setLocation(
                              SelectedLocation(
                                province: selectedProvince,
                                district: selectedDistrict,
                                area: selectedArea,
                              ),
                            );
                            Navigator.of(sheetCtx).pop();
                          },
                          child: Text(l10n.t('apply_location')),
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
    );
  }

  void _openFiltersBottomSheet() {
    var tempCategory = _selectedCategory;
    var tempProvince = _filterProvince;
    var tempDistrict = _filterDistrict;
    var tempArea = _filterArea;
    var tempSort = _sortBy;
    var tempShowSold = _showSold;
    final minCtrl = TextEditingController(
      text: _minPrice != null ? _minPrice.toString() : '',
    );
    final maxCtrl = TextEditingController(
      text: _maxPrice != null ? _maxPrice.toString() : '',
    );

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Theme.of(context).cardColor,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (sheetCtx) => StatefulBuilder(
        builder: (sheetCtx, setSheetState) {
          final provinces = {
            'All Pakistan',
            ...PakistanLocations.provinces,
          }.toList();
          final districts = tempProvince == 'All Pakistan'
              ? <String>['All Districts']
              : {
                  'All Districts',
                  ...PakistanLocations.districtsFor(tempProvince),
                }.toList();
          if (!districts.contains(tempDistrict)) tempDistrict = 'All Districts';

          final areas =
              (tempProvince == 'All Pakistan' || tempDistrict == 'All Districts')
                  ? <String>['All Areas']
                  : {
                      'All Areas',
                      ...PakistanLocations.areasFor(tempProvince, tempDistrict),
                    }.toList();
          if (!areas.contains(tempArea)) tempArea = 'All Areas';

          return SafeArea(
            child: SingleChildScrollView(
              padding: EdgeInsets.fromLTRB(
                16,
                16,
                16,
                20 + MediaQuery.of(sheetCtx).viewInsets.bottom,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      const Icon(Icons.tune, color: AppColors.primaryGreen),
                      const SizedBox(width: 8),
                      const Expanded(
                        child: Text(
                          'Filters & Sorting',
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      TextButton(
                        onPressed: () {
                          minCtrl.clear();
                          maxCtrl.clear();
                          setSheetState(() {
                            tempCategory = 'All';
                            tempProvince = 'All Pakistan';
                            tempDistrict = 'All Districts';
                            tempArea = 'All Areas';
                            tempSort = 'newest';
                            tempShowSold = false;
                          });
                        },
                        child: const Text('Reset'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    initialValue: tempCategory,
                    decoration: const InputDecoration(labelText: 'Category'),
                    items: [
                      'All',
                      ...MarketplaceCategories.visualCategories
                          .map((c) => c.name),
                    ]
                        .map(
                          (c) => DropdownMenuItem(
                            value: c,
                            child: Text(c),
                          ),
                        )
                        .toList(),
                    onChanged: (v) {
                      if (v != null) setSheetState(() => tempCategory = v);
                    },
                  ),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    initialValue: tempProvince,
                    decoration: const InputDecoration(labelText: 'Province'),
                    items: provinces
                        .map((p) => DropdownMenuItem(value: p, child: Text(p)))
                        .toList(),
                    onChanged: (v) {
                      if (v == null) return;
                      setSheetState(() {
                        tempProvince = v;
                        tempDistrict = 'All Districts';
                        tempArea = 'All Areas';
                      });
                    },
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          key: ValueKey('f_dist_$tempProvince'),
                          initialValue: tempDistrict,
                          isExpanded: true,
                          decoration:
                              const InputDecoration(labelText: 'District'),
                          items: districts
                              .map(
                                (d) => DropdownMenuItem(
                                  value: d,
                                  child: Text(d, overflow: TextOverflow.ellipsis),
                                ),
                              )
                              .toList(),
                          onChanged: (v) {
                            if (v == null) return;
                            setSheetState(() {
                              tempDistrict = v;
                              tempArea = 'All Areas';
                            });
                          },
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          key: ValueKey('f_area_$tempDistrict'),
                          initialValue: tempArea,
                          isExpanded: true,
                          decoration: const InputDecoration(labelText: 'Area'),
                          items: areas
                              .map(
                                (a) => DropdownMenuItem(
                                  value: a,
                                  child: Text(a, overflow: TextOverflow.ellipsis),
                                ),
                              )
                              .toList(),
                          onChanged: (v) {
                            if (v != null) setSheetState(() => tempArea = v);
                          },
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: minCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(
                            labelText: 'Min Price (PKR)',
                            hintText: '0',
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: maxCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(
                            labelText: 'Max Price (PKR)',
                            hintText: '500000',
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    initialValue: tempSort,
                    decoration: const InputDecoration(labelText: 'Sort by'),
                    items: const [
                      DropdownMenuItem(
                        value: 'newest',
                        child: Text('Latest listings'),
                      ),
                      DropdownMenuItem(
                        value: 'price_asc',
                        child: Text('Price: Low to High'),
                      ),
                      DropdownMenuItem(
                        value: 'price_desc',
                        child: Text('Price: High to Low'),
                      ),
                    ],
                    onChanged: (v) {
                      if (v != null) setSheetState(() => tempSort = v);
                    },
                  ),
                  const SizedBox(height: 6),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    value: tempShowSold,
                    onChanged: (v) => setSheetState(() => tempShowSold = v),
                    title: const Text(
                      'Show Sold listings',
                      style: TextStyle(fontSize: 13.5),
                    ),
                    activeThumbColor: AppColors.primaryGreen,
                  ),
                  const SizedBox(height: 12),
                  ElevatedButton(
                    onPressed: () {
                      setState(() {
                        _selectedCategory = tempCategory;
                        _filterProvince = tempProvince;
                        _filterDistrict = tempDistrict;
                        _filterArea = tempArea;
                        _minPrice = int.tryParse(minCtrl.text.trim());
                        _maxPrice = int.tryParse(maxCtrl.text.trim());
                        _sortBy = tempSort;
                        _showSold = tempShowSold;
                      });
                      Navigator.of(sheetCtx).pop();
                    },
                    child: const Text('Apply Filters'),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    ).whenComplete(() {
      minCtrl.dispose();
      maxCtrl.dispose();
    });
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final l10n = AppLocalizations.of(context);
    final listings = state.searchListings(
      query: _searchQuery,
      category: _selectedCategory,
      showSold: _showSold,
      province: _filterProvince,
      district: _filterDistrict,
      area: _filterArea,
      minPrice: _minPrice,
      maxPrice: _maxPrice,
      sortBy: _sortBy,
    );

    final productItems =
        listings.where((e) => e.category != 'Announcement').toList();
    final announcementItems =
        listings.where((e) => e.category == 'Announcement').toList();

    final onSurface = Theme.of(context).colorScheme.onSurface;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;

    return SafeArea(
      child: Column(
        children: [
          LakkiTabHeader(
            title: l10n.t('app_name'),
            titleColor: AppColors.primaryGreen,
            logoSize: 36,
            bottomChild: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _searchController,
                        onChanged: (value) =>
                            setState(() => _searchQuery = value),
                        onSubmitted: (value) => state.addSearchHistory(value),
                        decoration: InputDecoration(
                          hintText: l10n.t('search_hint'),
                          prefixIcon: Icon(
                            Icons.search,
                            size: 20,
                            color: onSurfaceVariant,
                          ),
                          suffixIcon: _searchQuery.isNotEmpty
                              ? IconButton(
                                  icon: const Icon(Icons.close, size: 18),
                                  onPressed: () {
                                    _searchController.clear();
                                    setState(() => _searchQuery = '');
                                  },
                                )
                              : null,
                          isDense: true,
                          filled: true,
                          fillColor: Theme.of(context).cardColor,
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 10,
                          ),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: BorderSide(
                              color: Theme.of(context).dividerColor,
                            ),
                          ),
                          enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: BorderSide(
                              color: Theme.of(context).dividerColor,
                            ),
                          ),
                          focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: const BorderSide(
                              color: AppColors.primaryGreen,
                              width: 1.4,
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    InkWell(
                      onTap: _openFiltersBottomSheet,
                      borderRadius: BorderRadius.circular(10),
                      child: Container(
                        width: 42,
                        height: 42,
                        decoration: BoxDecoration(
                          color: AppColors.primaryGreen,
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: const Icon(
                          Icons.tune,
                          size: 20,
                          color: AppColors.white,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                InkWell(
                  onTap: _pickLocation,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 2),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          Icons.location_on_outlined,
                          size: 16,
                          color: AppColors.primaryGreen,
                        ),
                        const SizedBox(width: 4),
                        Flexible(
                          child: Text(
                            state.currentLocation.isAllPakistan
                                ? l10n.t('all_pakistan')
                                : state.currentLocation.displayLabel,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w600,
                              color: onSurface,
                            ),
                          ),
                        ),
                        const SizedBox(width: 2),
                        Icon(
                          Icons.keyboard_arrow_down,
                          size: 17,
                          color: onSurfaceVariant,
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: NotificationListener<ScrollNotification>(
              onNotification: (notification) {
                if (!state.isLoggedIn &&
                    !state.guestScrollPromptShown &&
                    notification is ScrollUpdateNotification &&
                    notification.metrics.pixels > 120) {
                  _maybeShowGuestScrollPopup(state);
                }
                return false;
              },
              child: CustomScrollView(
              slivers: [
                if (state.activeBanners.isNotEmpty)
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.only(top: 10, bottom: 4),
                      child: _buildPromoBannerSlider(state.activeBanners),
                    ),
                  ),
                SliverToBoxAdapter(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
                    child: SizedBox(
                      height: 92,
                      child: ListView.separated(
                        scrollDirection: Axis.horizontal,
                        itemCount:
                            MarketplaceCategories.visualCategories.length + 1,
                        separatorBuilder: (_, _) => const SizedBox(width: 12),
                        itemBuilder: (context, index) {
                          if (index == 0) {
                            final selected = _selectedCategory == 'All';
                            return InkWell(
                              onTap: () =>
                                  setState(() => _selectedCategory = 'All'),
                              borderRadius: BorderRadius.circular(10),
                              child: SizedBox(
                                width: 64,
                                child: Column(
                                  children: [
                                    Container(
                                      width: 54,
                                      height: 54,
                                      decoration: BoxDecoration(
                                        color: selected
                                            ? AppColors.primaryGreen
                                            : AppColors.softGreyGreen,
                                        borderRadius: BorderRadius.circular(12),
                                        border: Border.all(
                                          color: selected
                                              ? AppColors.primaryGreen
                                              : Theme.of(context).dividerColor,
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
                                    const SizedBox(height: 5),
                                    Text(
                                      'All',
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      textAlign: TextAlign.center,
                                      style: TextStyle(
                                        fontSize: 11.5,
                                        fontWeight: selected
                                            ? FontWeight.w700
                                            : FontWeight.w600,
                                        color: selected
                                            ? AppColors.primaryGreen
                                            : onSurface,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            );
                          }

                          final cat =
                              MarketplaceCategories.visualCategories[index - 1];
                          final selected = _selectedCategory == cat.name;
                          return InkWell(
                            onTap: () =>
                                setState(() => _selectedCategory = cat.name),
                            borderRadius: BorderRadius.circular(10),
                            child: SizedBox(
                              width: 68,
                              child: Column(
                                children: [
                                  Container(
                                    width: 54,
                                    height: 54,
                                    decoration: BoxDecoration(
                                      color: Colors.white,
                                      borderRadius: BorderRadius.circular(12),
                                      border: Border.all(
                                        color: selected
                                            ? AppColors.primaryGreen
                                            : Theme.of(context).dividerColor,
                                        width: selected ? 1.6 : 1,
                                      ),
                                    ),
                                    clipBehavior: Clip.antiAlias,
                                    padding: const EdgeInsets.all(4),
                                    child: LakkiListingImage(
                                      path: cat.imagePath,
                                      fit: BoxFit.contain,
                                    ),
                                  ),
                                  const SizedBox(height: 5),
                                  Text(
                                    cat.name,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    textAlign: TextAlign.center,
                                    style: TextStyle(
                                      fontSize: 11,
                                      height: 1.15,
                                      fontWeight: selected
                                          ? FontWeight.w700
                                          : FontWeight.w500,
                                      color: selected
                                          ? AppColors.primaryGreen
                                          : onSurface,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
                    ),
                  ),
                ),
                if (state.recentlyViewedListings.isNotEmpty) ...[
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(16, 6, 16, 6),
                      child: Row(
                        children: [
                          const Icon(
                            Icons.history,
                            size: 16,
                            color: AppColors.primaryGreen,
                          ),
                          const SizedBox(width: 6),
                          Expanded(
                            child: Text(
                              l10n.t('recently_viewed'),
                              style: TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w700,
                                color: onSurface,
                              ),
                            ),
                          ),
                          InkWell(
                            onTap: () {
                              Navigator.of(context).push(
                                MaterialPageRoute<void>(
                                  builder: (_) => const RecentlyViewedScreen(),
                                ),
                              );
                            },
                            child: Text(
                              '${l10n.t('see_all')} >',
                              style: const TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w600,
                                color: AppColors.primaryGreen,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  SliverToBoxAdapter(
                    child: SizedBox(
                      height: 174,
                      child: ListView.separated(
                        scrollDirection: Axis.horizontal,
                        padding: const EdgeInsets.fromLTRB(16, 2, 16, 10),
                        itemCount: state.recentlyViewedListings.take(10).length,
                        separatorBuilder: (_, _) => const SizedBox(width: 10),
                        itemBuilder: (context, index) {
                          final recent = state.recentlyViewedListings[index];
                          return SizedBox(
                            width: 142,
                            child: _MinimalProductCard(
                              item: recent,
                              isSaved: state.isSaved(recent.id),
                              isOwner: state.isLoggedIn &&
                                  recent.effectiveOwnerId == state.userId,
                              isUrdu: state.isUrdu,
                              onTap: () => _openDetails(recent),
                              onToggleSave: () => state.toggleSaved(recent.id),
                              onLocationTap: () =>
                                  state.contactService.openMapLocation(
                                latitude: recent.latitude,
                                longitude: recent.longitude,
                                addressQuery:
                                    '${recent.area}, ${recent.district}, Pakistan',
                              ),
                              onMenuSelected: (action) =>
                                  _handleAdMenuAction(action, recent),
                            ),
                          );
                        },
                      ),
                    ),
                  ),
                ],
                SliverToBoxAdapter(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 6),
                    child: Row(
                      children: [
                        if (!state.currentLocation.isAllPakistan) ...[
                          const Icon(
                            Icons.location_on_outlined,
                            size: 16,
                            color: AppColors.primaryGreen,
                          ),
                          const SizedBox(width: 4),
                        ],
                        Expanded(
                          child: Text(
                            state.currentLocation.isAllPakistan
                                ? 'All Ads'
                                : 'Nearby Ads',
                            style: TextStyle(
                              fontSize: 14.5,
                              fontWeight: FontWeight.w700,
                              color: onSurface,
                            ),
                          ),
                        ),
                        if (!state.currentLocation.isAllPakistan)
                          InkWell(
                            onTap: () {
                              Navigator.of(context).push(
                                MaterialPageRoute<void>(
                                  builder: (_) => AllListingsScreen(
                                    title: 'Nearby Ads',
                                    query: _searchQuery,
                                    category: _selectedCategory,
                                    province: _filterProvince,
                                    district: _filterDistrict,
                                    area: _filterArea,
                                    minPrice: _minPrice,
                                    maxPrice: _maxPrice,
                                    sortBy: _sortBy,
                                    showSold: _showSold,
                                  ),
                                ),
                              );
                            },
                            child: Text(
                              '${l10n.t('see_all')} >',
                              style: const TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w600,
                                color: AppColors.primaryGreen,
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
                if (listings.isEmpty)
                  SliverFillRemaining(
                    hasScrollBody: false,
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: LakkiStateView(
                        icon: Icons.search_off_rounded,
                        title: l10n.t('no_listings_found'),
                        message:
                            'Try another category, location, or reset your filters.',
                        actionLabel: 'Reset Filter',
                        onAction: _resetAllFilters,
                      ),
                    ),
                  )
                else ...[
                  if (productItems.isNotEmpty)
                    SliverPadding(
                      padding: const EdgeInsets.fromLTRB(16, 6, 16, 12),
                      sliver: SliverGrid(
                        gridDelegate:
                            const SliverGridDelegateWithFixedCrossAxisCount(
                          crossAxisCount: 2,
                          mainAxisSpacing: 10,
                          crossAxisSpacing: 10,
                          childAspectRatio: 0.78,
                        ),
                        delegate: SliverChildBuilderDelegate(
                          (context, index) {
                            final item = productItems[index];
                            return _MinimalProductCard(
                              item: item,
                              isSaved: state.isSaved(item.id),
                              isOwner: state.isLoggedIn &&
                                  item.effectiveOwnerId == state.userId,
                              isUrdu: state.isUrdu,
                              onTap: () => _openDetails(item),
                              onToggleSave: () => state.toggleSaved(item.id),
                              onLocationTap: () =>
                                  state.contactService.openMapLocation(
                                latitude: item.latitude,
                                longitude: item.longitude,
                                addressQuery:
                                    '${item.area}, ${item.district}, Pakistan',
                              ),
                              onMenuSelected: (action) =>
                                  _handleAdMenuAction(action, item),
                            );
                          },
                          childCount: productItems.length,
                        ),
                      ),
                    ),
                  if (announcementItems.isNotEmpty)
                    SliverPadding(
                      padding: const EdgeInsets.fromLTRB(16, 4, 16, 20),
                      sliver: SliverList.separated(
                        itemCount: announcementItems.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 10),
                        itemBuilder: (context, index) {
                          final item = announcementItems[index];
                          return InkWell(
                            onTap: () => _openDetails(item),
                            borderRadius: BorderRadius.circular(12),
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 16,
                                vertical: 18,
                              ),
                              decoration: BoxDecoration(
                                color: Color(
                                  item.announcementColor ??
                                      AppColors.announcementPalette.first
                                          .toARGB32(),
                                ),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Column(
                                children: [
                                  Text(
                                    item.description,
                                    textAlign: TextAlign.center,
                                    maxLines: 3,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 15,
                                      fontWeight: FontWeight.w700,
                                      color: AppColors.white,
                                      height: 1.35,
                                    ),
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    '${item.sellerName} · ${item.locationText}',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontSize: 11.5,
                                      color:
                                          AppColors.white.withValues(alpha: 0.85),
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
              ],
            ),
            ),
          ),
        ],
      ),
    );
  }
}

class _MinimalProductCard extends StatelessWidget {
  const _MinimalProductCard({
    required this.item,
    required this.isSaved,
    required this.isOwner,
    required this.isUrdu,
    required this.onTap,
    required this.onToggleSave,
    required this.onLocationTap,
    required this.onMenuSelected,
  });

  final ListingItem item;
  final bool isSaved;
  final bool isOwner;
  final bool isUrdu;
  final VoidCallback onTap;
  final VoidCallback onToggleSave;
  final VoidCallback onLocationTap;
  final ValueChanged<String> onMenuSelected;

  @override
  Widget build(BuildContext context) {
    final onSurface = Theme.of(context).colorScheme.onSurface;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    final hasImage = item.images.isNotEmpty;
    final hasVideo = item.videoUrl != null && item.videoUrl!.isNotEmpty;
    final displayTitle = item.displayTitle(isUrdu);

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(10),
      child: Container(
        decoration: BoxDecoration(
          color: Theme.of(context).cardColor,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: Theme.of(context).dividerColor),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Stack(
                fit: StackFit.expand,
                children: [
                  ClipRRect(
                    borderRadius: const BorderRadius.vertical(
                      top: Radius.circular(9),
                    ),
                    child: (!hasImage && hasVideo)
                        ? Container(
                            color: AppColors.charcoal,
                            alignment: Alignment.center,
                            child: const Icon(
                              Icons.play_circle_fill,
                              size: 36,
                              color: AppColors.white,
                            ),
                          )
                        : LakkiListingImage(
                            path: item.primaryImage,
                            fit: BoxFit.cover,
                          ),
                  ),
                  Positioned(
                    top: 6,
                    left: 6,
                    child: GestureDetector(
                      onTap: onToggleSave,
                      child: Container(
                        padding: const EdgeInsets.all(5),
                        decoration: BoxDecoration(
                          color: AppColors.white.withValues(alpha: 0.9),
                          shape: BoxShape.circle,
                        ),
                        child: Icon(
                          isSaved ? Icons.favorite : Icons.favorite_border,
                          size: 16,
                          color: isSaved
                              ? AppColors.accentRed
                              : AppColors.charcoal,
                        ),
                      ),
                    ),
                  ),
                  Positioned(
                    top: 6,
                    right: 6,
                    child: Container(
                      width: 28,
                      height: 28,
                      decoration: BoxDecoration(
                        color: AppColors.white.withValues(alpha: 0.9),
                        shape: BoxShape.circle,
                      ),
                      child: PopupMenuButton<String>(
                        padding: EdgeInsets.zero,
                        iconSize: 17,
                        icon: const Icon(
                          Icons.more_vert,
                          color: AppColors.charcoal,
                        ),
                        onSelected: onMenuSelected,
                        itemBuilder: (_) => isOwner
                            ? const [
                                PopupMenuItem(
                                  value: 'edit',
                                  child: Text('Edit Ad'),
                                ),
                                PopupMenuItem(
                                  value: 'sold',
                                  child: Text('Mark as Sold'),
                                ),
                                PopupMenuItem(
                                  value: 'deactivate',
                                  child: Text('Deactivate Ad'),
                                ),
                                PopupMenuItem(
                                  value: 'delete',
                                  child: Text('Delete Ad'),
                                ),
                                PopupMenuItem(
                                  value: 'share',
                                  child: Text('Share Ad'),
                                ),
                              ]
                            : const [
                                PopupMenuItem(
                                  value: 'report',
                                  child: Text('Report Ad'),
                                ),
                                PopupMenuItem(
                                  value: 'share',
                                  child: Text('Share Ad'),
                                ),
                                PopupMenuItem(
                                  value: 'copy',
                                  child: Text('Copy Link'),
                                ),
                              ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(9, 8, 9, 8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    item.formattedPrice,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 14.5,
                      fontWeight: FontWeight.w800,
                      color: AppColors.primaryGreen,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    displayTitle,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                      color: onSurface,
                    ),
                  ),
                  const SizedBox(height: 2),
                  InkWell(
                    onTap: onLocationTap,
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
