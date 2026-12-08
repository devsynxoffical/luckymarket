import 'package:flutter/material.dart';

import '../data/pakistan_locations.dart';
import '../l10n/app_localizations.dart';
import '../models/marketplace_models.dart';
import '../services/location_service.dart';
import '../services/share_service.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/main_widgets.dart';
import 'listing_details_screen.dart';
import 'profile_sub_screens.dart';

/// Home screen matching the Lakki Market feed layout and logo-only palette.
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key, this.onOpenExplore});

  final VoidCallback? onOpenExplore;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> with WidgetsBindingObserver {
  final _searchController = TextEditingController();
  String _selectedCategory = 'All';
  String _searchQuery = '';
  bool _awaitingLocationSettings = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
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

  static const List<CategoryItem> _categories = [
    CategoryItem(label: 'All', icon: Icons.grid_view_rounded),
    CategoryItem(label: 'Vehicles', icon: Icons.directions_car_outlined),
    CategoryItem(label: 'Motorcycles', icon: Icons.two_wheeler_outlined),
    CategoryItem(label: 'Mobiles', icon: Icons.smartphone_outlined),
    CategoryItem(label: 'Electronics', icon: Icons.laptop_mac_outlined),
    CategoryItem(label: 'Shoes', icon: Icons.hiking_outlined),
    CategoryItem(label: 'Clothing', icon: Icons.checkroom_outlined),
    CategoryItem(label: 'Grocery', icon: Icons.local_grocery_store_outlined),
    CategoryItem(label: 'Furniture', icon: Icons.chair_outlined),
    CategoryItem(label: 'Agriculture', icon: Icons.agriculture_outlined),
    CategoryItem(label: 'Property', icon: Icons.home_work_outlined),
    CategoryItem(label: 'Announcement', icon: Icons.campaign_outlined),
  ];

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
    var districts = PakistanLocations.districtsFor(selectedProvince);
    var selectedDistrict = districts.contains(state.currentLocation.district)
        ? state.currentLocation.district
        : districts.first;
    var areas = PakistanLocations.areasFor(selectedProvince, selectedDistrict);
    var selectedArea = areas.contains(state.currentLocation.area)
        ? state.currentLocation.area
        : areas.first;

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (sheetCtx) => StatefulBuilder(
        builder: (ctx, setSheetState) {
          districts = PakistanLocations.districtsFor(selectedProvince);
          if (!districts.contains(selectedDistrict)) {
            selectedDistrict = districts.first;
          }
          areas = PakistanLocations.areasFor(selectedProvince, selectedDistrict);
          if (!areas.contains(selectedArea)) {
            selectedArea = areas.first;
          }
          return SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 20),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    l10n.t('select_location'),
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 12),
                  ElevatedButton.icon(
                    onPressed: state.isDetectingLocation
                        ? null
                        : () async {
                            final result = await state.detectLocationViaGps();
                            if (!mounted || !ctx.mounted) return;
                            if (result.isSuccess && result.area != null) {
                              Navigator.of(sheetCtx).pop();
                              _showActionToast(
                                '${l10n.t('location_detected')}: ${result.area!.name}, ${result.area!.district}',
                              );
                            } else if (result.status ==
                                LocationFetchStatus.gpsDisabled) {
                              final enable = await _showEnableLocationDialog();
                              if (enable) {
                                _awaitingLocationSettings = true;
                                if (sheetCtx.mounted) {
                                  Navigator.of(sheetCtx).pop();
                                }
                                await state.openLocationSettings();
                              }
                            } else {
                              final key = switch (result.status) {
                                LocationFetchStatus.permissionDenied ||
                                LocationFetchStatus.permissionDeniedForever =>
                                  'location_permission_denied',
                                _ => 'location_unavailable',
                              };
                              _showActionToast(l10n.t(key), isError: true);
                            }
                          },
                    icon: const Icon(Icons.my_location_rounded, size: 18),
                    label: Text(l10n.t('use_gps_location')),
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
                        final d = PakistanLocations.districtsFor(v);
                        selectedDistrict = d.first;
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

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final l10n = AppLocalizations.of(context);
    final listings = state.searchListings(
      query: _searchQuery,
      category: _selectedCategory,
    );

    final recentlyViewed = state.recentlyViewedListings;

    return SafeArea(
      child: Column(
        children: [
          LakkiTabHeader(
            title: l10n.t('app_name'),
            titleColor: AppColors.primaryGreen,
            logoSize: 40,
            trailingWidget: InkWell(
              onTap: _pickLocation,
              borderRadius: BorderRadius.circular(999),
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 8,
                  vertical: 6,
                ),
                decoration: BoxDecoration(
                  color: Theme.of(context).cardColor,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(
                    color: AppColors.charcoal.withValues(alpha: 0.16),
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      Icons.location_on_outlined,
                      size: 13,
                      color: AppColors.primaryGreen,
                    ),
                    const SizedBox(width: 3),
                    ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 96),
                      child: Text(
                        state.currentLocation.isAllPakistan
                            ? l10n.t('all_pakistan')
                            : state.currentLocation.displayLabel,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w600,
                          color: Theme.of(context).colorScheme.onSurface,
                        ),
                      ),
                    ),
                    const SizedBox(width: 2),
                    const Icon(
                      Icons.keyboard_arrow_down,
                      size: 15,
                      color: AppColors.charcoal,
                    ),
                  ],
                ),
              ),
            ),
            bottomChild: TextField(
              controller: _searchController,
              onChanged: (value) => setState(() => _searchQuery = value),
              onSubmitted: (value) => state.addSearchHistory(value),
              decoration: InputDecoration(
                hintText: l10n.t('search_hint'),
                prefixIcon: const Icon(
                  Icons.search,
                  color: AppColors.charcoal,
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
                filled: true,
                fillColor: AppColors.charcoal.withValues(alpha: 0.05),
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 12,
                ),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(999),
                  borderSide: BorderSide(
                    color: AppColors.charcoal.withValues(alpha: 0.12),
                  ),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(999),
                  borderSide: BorderSide(
                    color: AppColors.charcoal.withValues(alpha: 0.12),
                  ),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(999),
                  borderSide: const BorderSide(
                    color: AppColors.primaryGreen,
                    width: 1.5,
                  ),
                ),
              ),
            ),
          ),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
              children: [
                _SectionHeader(
                  title: l10n.t('categories'),
                  actionLabel: l10n.t('see_all'),
                  onAction: widget.onOpenExplore,
                ),
                const SizedBox(height: 8),
                SizedBox(
                  height: 40,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: _categories.length,
                    separatorBuilder: (_, _) => const SizedBox(width: 8),
                    itemBuilder: (context, index) {
                      final cat = _categories[index];
                      final selected = cat.label == _selectedCategory;
                      final onSurface = Theme.of(context).colorScheme.onSurface;
                      final onSurfaceVariant =
                          Theme.of(context).colorScheme.onSurfaceVariant;
                      return ChoiceChip(
                        selected: selected,
                        onSelected: (_) {
                          setState(() => _selectedCategory = cat.label);
                        },
                        avatar: Icon(
                          cat.icon,
                          size: 16,
                          color: selected ? AppColors.white : onSurfaceVariant,
                        ),
                        label: Text(cat.label),
                        selectedColor: AppColors.primaryGreen,
                        backgroundColor: Theme.of(context).cardColor,
                        showCheckmark: false,
                        labelStyle: TextStyle(
                          fontSize: 13,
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
                const SizedBox(height: 14),
                _SectionHeader(
                  title: 'Market · ${state.selectedDistrict}',
                  actionLabel: 'Newest first',
                  actionColor: Theme.of(context).colorScheme.onSurfaceVariant,
                ),
                const SizedBox(height: 10),
                if (listings.isEmpty)
                  LakkiStateView(
                    icon: Icons.search_off_rounded,
                    title: l10n.t('no_listings_found'),
                    message:
                        'Try selecting another category or clearing your search.',
                    actionLabel: 'Reset Filter',
                    onAction: () {
                      setState(() {
                        _selectedCategory = 'All';
                        _searchQuery = '';
                        _searchController.clear();
                      });
                    },
                  )
                else
                  ...listings.map(
                    (item) => Padding(
                      padding: const EdgeInsets.only(bottom: 14),
                      child: ListingFeedCard(
                        item: item,
                        isSaved: state.isSaved(item.id),
                        onTap: () => _openDetails(item),
                        onSave: () => state.toggleSaved(item.id),
                        onShare: () async {
                          final res =
                              await state.shareService.shareListing(item);
                          if (!mounted) return;
                          if (res.outcome == ShareOutcome.unavailable ||
                              res.outcome == ShareOutcome.error) {
                            _showActionToast(
                              l10n.t('share_unavailable'),
                              isError: true,
                            );
                          }
                        },
                        onCall: () async {
                          if (!state.isLoggedIn) {
                            _showActionToast(
                              l10n.t('login_required'),
                              isError: true,
                            );
                            return;
                          }
                          final res = await state.contactService.callPhone(
                            item.sellerPhone,
                          );
                          if (!mounted) return;
                          if (!res.success) {
                            _showActionToast(
                              l10n.t(res.errorKey ?? 'call_unavailable'),
                              isError: true,
                            );
                          }
                        },
                        onWhatsApp: () async {
                          if (!state.isLoggedIn) {
                            _showActionToast(
                              l10n.t('login_required'),
                              isError: true,
                            );
                            return;
                          }
                          final res = await state.contactService.openWhatsApp(
                            item.sellerPhone,
                            message:
                                'Assalam-o-Alaikum, is ${item.title} still available?',
                          );
                          if (!mounted) return;
                          if (!res.success) {
                            _showActionToast(
                              l10n.t(res.errorKey ?? 'whatsapp_unavailable'),
                              isError: true,
                            );
                          }
                        },
                      ),
                    ),
                  ),
                if (recentlyViewed.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  _SectionHeader(
                    title: l10n.t('recently_viewed'),
                    actionLabel: 'View all',
                    onAction: () {
                      Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => const RecentlyViewedScreen(),
                        ),
                      );
                    },
                  ),
                  const SizedBox(height: 10),
                  SizedBox(
                    height: 196,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      itemCount: recentlyViewed.length,
                      separatorBuilder: (_, _) => const SizedBox(width: 12),
                      itemBuilder: (context, index) {
                        final item = recentlyViewed[index];
                        final onSurface =
                            Theme.of(context).colorScheme.onSurface;
                        final onSurfaceVariant =
                            Theme.of(context).colorScheme.onSurfaceVariant;
                        return InkWell(
                          onTap: () => _openDetails(item),
                          borderRadius: BorderRadius.circular(16),
                          child: Container(
                            width: 168,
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
                                ClipRRect(
                                  borderRadius: const BorderRadius.vertical(
                                    top: Radius.circular(15),
                                  ),
                                  child: LakkiListingImage(
                                    path: item.primaryImage,
                                    height: 98,
                                    width: double.infinity,
                                    fit: BoxFit.cover,
                                  ),
                                ),
                                Padding(
                                  padding: const EdgeInsets.all(10),
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        item.formattedPrice,
                                        style: const TextStyle(
                                          fontSize: 14,
                                          fontWeight: FontWeight.w800,
                                          color: AppColors.primaryGreen,
                                        ),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        item.title,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(
                                          fontSize: 12.5,
                                          fontWeight: FontWeight.w600,
                                          color: onSurface,
                                        ),
                                      ),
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
                      },
                    ),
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

class _SectionHeader extends StatelessWidget {
  const _SectionHeader({
    required this.title,
    required this.actionLabel,
    this.actionColor = AppColors.primaryGreen,
    this.onAction,
  });

  final String title;
  final String actionLabel;
  final Color actionColor;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Text(
            title,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 16.5,
              fontWeight: FontWeight.w700,
              color: Theme.of(context).colorScheme.onSurface,
            ),
          ),
        ),
        const SizedBox(width: 8),
        GestureDetector(
          onTap: onAction,
          child: Text(
            actionLabel,
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: actionColor,
            ),
          ),
        ),
      ],
    );
  }
}
