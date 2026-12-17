import 'package:flutter/material.dart';

import '../data/pakistan_locations.dart';
import '../l10n/app_localizations.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/main_widgets.dart';
import 'listing_details_screen.dart';

/// Explore & Search Filters screen matching the Lakki Market layout.
class ExploreScreen extends StatefulWidget {
  const ExploreScreen({super.key});

  @override
  State<ExploreScreen> createState() => _ExploreScreenState();
}

class _ExploreScreenState extends State<ExploreScreen> {
  final _searchController = TextEditingController();
  final _minPriceController = TextEditingController();
  final _maxPriceController = TextEditingController();

  bool _showFilters = false;
  bool _showActiveOnly = true;
  String _category = 'All Categories';
  String _postingDate = 'Any time';
  String _province = 'All Pakistan';
  String _district = 'All Districts';
  String _area = 'All Areas';

  static const _categories = [
    'All Categories',
    'Motorcycles',
    'Vehicles',
    'Mobiles',
    'Electronics',
    'Shoes',
    'Clothing',
    'Grocery',
    'Furniture',
    'Agriculture',
    'Property',
    'Jobs',
    'Services',
    'Animals',
    'Books & Sports',
    'Announcement',
    'Other',
  ];
  static const _dates = ['Any time', 'Last 24 hours', 'Last 7 days', 'Last 30 days'];

  @override
  void dispose() {
    _searchController.dispose();
    _minPriceController.dispose();
    _maxPriceController.dispose();
    super.dispose();
  }

  void _clearFilters() {
    setState(() {
      _searchController.clear();
      _minPriceController.clear();
      _maxPriceController.clear();
      _category = 'All Categories';
      _postingDate = 'Any time';
      _province = 'All Pakistan';
      _district = 'All Districts';
      _area = 'All Areas';
      _showActiveOnly = true;
    });
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final l10n = AppLocalizations.of(context);
    final minPrice = int.tryParse(_minPriceController.text.trim());
    final maxPrice = int.tryParse(_maxPriceController.text.trim());

    final provinces = {'All Pakistan', ...PakistanLocations.provinces}.toList();
    final districts = _province == 'All Pakistan'
        ? <String>['All Districts']
        : {'All Districts', ...PakistanLocations.districtsFor(_province)}.toList();
    if (!districts.contains(_district)) _district = 'All Districts';

    final areas = (_province == 'All Pakistan' || _district == 'All Districts')
        ? <String>['All Areas']
        : {
            'All Areas',
            ...PakistanLocations.areasFor(_province, _district),
          }.toList();
    if (!areas.contains(_area)) _area = 'All Areas';

    final filtered = state.searchListings(
      query: _searchController.text,
      category: _category == 'All Categories' ? 'All' : _category,
      showSold: !_showActiveOnly,
      province: _province,
      district: _district,
      area: _area,
      minPrice: minPrice,
      maxPrice: maxPrice,
    );

    return SafeArea(
      child: Column(
        children: [
          LakkiTabHeader(
            title: l10n.t('nav_explore'),
            logoSize: 40,
            bottomChild: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _searchController,
                    onChanged: (_) => setState(() {}),
                    onSubmitted: (q) => state.addSearchHistory(q),
                    decoration: InputDecoration(
                      hintText: l10n.t('explore_search_hint'),
                      prefixIcon: Icon(
                        Icons.search,
                        color: Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                      suffixIcon: _searchController.text.isNotEmpty
                          ? IconButton(
                              icon: const Icon(Icons.close, size: 18),
                              onPressed: () {
                                _searchController.clear();
                                setState(() {});
                              },
                            )
                          : null,
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 12,
                      ),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(999),
                        borderSide: BorderSide(
                          color: AppColors.charcoal.withValues(alpha: 0.14),
                        ),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(999),
                        borderSide: BorderSide(
                          color: AppColors.charcoal.withValues(alpha: 0.14),
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                ElevatedButton.icon(
                  onPressed: () => setState(() => _showFilters = !_showFilters),
                  icon: const Icon(Icons.tune, size: 17),
                  label: Text(l10n.t('filters')),
                  style: ElevatedButton.styleFrom(
                    minimumSize: const Size(0, 46),
                    padding: const EdgeInsets.symmetric(horizontal: 14),
                    shape: const StadiumBorder(),
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
              children: [
                if (state.searchHistory.isNotEmpty) ...[
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        l10n.t('recent_searches'),
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      TextButton(
                        onPressed: state.clearSearchHistory,
                        style: TextButton.styleFrom(
                          padding: EdgeInsets.zero,
                          minimumSize: Size.zero,
                          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                        ),
                        child: Text(
                          l10n.t('clear_history'),
                          style: const TextStyle(fontSize: 12),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    children: state.searchHistory
                        .map(
                          (term) => InputChip(
                            label: Text(term),
                            onPressed: () {
                              _searchController.text = term;
                              setState(() {});
                            },
                            onDeleted: () => state.removeSearchHistoryItem(term),
                          ),
                        )
                        .toList(),
                  ),
                  const SizedBox(height: 10),
                ],
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    _ActiveFilterChip(
                      label: _province == 'All Pakistan'
                          ? l10n.t('all_pakistan')
                          : _province,
                      onRemove: () => setState(() {
                        _province = 'All Pakistan';
                        _district = 'All Districts';
                        _area = 'All Areas';
                      }),
                    ),
                    _ActiveFilterChip(
                      label: _showActiveOnly
                          ? l10n.t('active_listings')
                          : l10n.t('sold_listings'),
                      onRemove: () =>
                          setState(() => _showActiveOnly = !_showActiveOnly),
                    ),
                  ],
                ),
                if (_showFilters) ...[
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Theme.of(context).cardColor,
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(
                        color: AppColors.charcoal.withValues(alpha: 0.12),
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              l10n.t('filter_listings'),
                              style: const TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            Text(
                              '${filtered.length} ${l10n.t('results')}',
                              style: TextStyle(
                                fontSize: 12.5,
                                color: Theme.of(context)
                                    .colorScheme
                                    .onSurfaceVariant,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 14),
                        Row(
                          children: [
                            Expanded(
                              child: _DropdownField(
                                label: l10n.t('category'),
                                value: _category,
                                items: _categories,
                                onChanged: (v) =>
                                    setState(() => _category = v),
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: _DropdownField(
                                label: l10n.t('posting_date'),
                                value: _postingDate,
                                items: _dates,
                                onChanged: (v) =>
                                    setState(() => _postingDate = v),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        Row(
                          children: [
                            Expanded(
                              child: _PriceField(
                                label: l10n.t('min_price'),
                                controller: _minPriceController,
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: _PriceField(
                                label: l10n.t('max_price'),
                                controller: _maxPriceController,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        Row(
                          children: [
                            Expanded(
                              child: _DropdownField(
                                label: l10n.t('province'),
                                value: _province,
                                items: provinces,
                                onChanged: (v) => setState(() {
                                  _province = v;
                                  _district = 'All Districts';
                                  _area = 'All Areas';
                                }),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: _DropdownField(
                                label: l10n.t('district'),
                                value: _district,
                                items: districts,
                                onChanged: (v) => setState(() {
                                  _district = v;
                                  _area = 'All Areas';
                                }),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: _DropdownField(
                                label: l10n.t('area'),
                                value: _area,
                                items: areas,
                                onChanged: (v) => setState(() => _area = v),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 14),
                        Row(
                          children: [
                            Expanded(
                              child: _TogglePill(
                                label: l10n.t('active_listings'),
                                selected: _showActiveOnly,
                                onTap: () =>
                                    setState(() => _showActiveOnly = true),
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: _TogglePill(
                                label: l10n.t('sold_listings'),
                                selected: !_showActiveOnly,
                                onTap: () =>
                                    setState(() => _showActiveOnly = false),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        Row(
                          children: [
                            Expanded(
                              child: OutlinedButton(
                                onPressed: _clearFilters,
                                style: OutlinedButton.styleFrom(
                                  backgroundColor: AppColors.primaryGreen
                                      .withValues(alpha: 0.12),
                                  foregroundColor: AppColors.primaryGreen,
                                  side: BorderSide.none,
                                  minimumSize: const Size.fromHeight(44),
                                ),
                                child: const Text('Clear Filters'),
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: ElevatedButton(
                                onPressed: () =>
                                    setState(() => _showFilters = false),
                                style: ElevatedButton.styleFrom(
                                  minimumSize: const Size.fromHeight(44),
                                ),
                                child: const Text('Apply Filters'),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
                const SizedBox(height: 18),
                Text(
                  'Matching Listings',
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w700,
                    color: Theme.of(context).colorScheme.onSurface,
                  ),
                ),
                const SizedBox(height: 10),
                if (filtered.isEmpty)
                  LakkiStateView(
                    icon: Icons.manage_search_rounded,
                    title: 'No matching listings',
                    message:
                        'No items match these filters right now. Try clearing or widening your filter range.',
                    actionLabel: 'Clear Filters',
                    onAction: _clearFilters,
                  )
                else
                  ...filtered.map(
                    (item) => Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: CompactListingCard(
                        item: item,
                        onTap: () {
                          state.recordView(item.id);
                          Navigator.of(context).push(
                            MaterialPageRoute<void>(
                              builder: (_) =>
                                  ListingDetailsScreen(listing: item),
                            ),
                          );
                        },
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ActiveFilterChip extends StatelessWidget {
  const _ActiveFilterChip({required this.label, required this.onRemove});

  final String label;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: AppColors.primaryGreen.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            label,
            style: const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: AppColors.primaryGreen,
            ),
          ),
          const SizedBox(width: 6),
          GestureDetector(
            onTap: onRemove,
            child: const Icon(
              Icons.close,
              size: 14,
              color: AppColors.primaryGreen,
            ),
          ),
        ],
      ),
    );
  }
}

class _DropdownField extends StatelessWidget {
  const _DropdownField({
    required this.label,
    required this.value,
    required this.items,
    required this.onChanged,
  });

  final String label;
  final String value;
  final List<String> items;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    final onSurface = Theme.of(context).colorScheme.onSurface;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: TextStyle(
            fontSize: 11.5,
            fontWeight: FontWeight.w600,
            color: onSurfaceVariant,
          ),
        ),
        const SizedBox(height: 5),
        DropdownButtonFormField<String>(
          initialValue: items.contains(value) ? value : items.first,
          isExpanded: true,
          dropdownColor: Theme.of(context).cardColor,
          decoration: const InputDecoration(
            contentPadding: EdgeInsets.symmetric(horizontal: 10, vertical: 10),
          ),
          style: TextStyle(fontSize: 12.5, color: onSurface),
          items: items
              .map(
                (e) => DropdownMenuItem<String>(
                  value: e,
                  child: Text(
                    e == 'All Pakistan' ? 'All' : e,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              )
              .toList(),
          onChanged: (v) {
            if (v != null) onChanged(v);
          },
        ),
      ],
    );
  }
}

class _PriceField extends StatelessWidget {
  const _PriceField({required this.label, required this.controller});

  final String label;
  final TextEditingController controller;

  @override
  Widget build(BuildContext context) {
    final onSurface = Theme.of(context).colorScheme.onSurface;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: TextStyle(
            fontSize: 11.5,
            fontWeight: FontWeight.w600,
            color: onSurfaceVariant,
          ),
        ),
        const SizedBox(height: 5),
        TextField(
          controller: controller,
          keyboardType: TextInputType.number,
          style: TextStyle(fontSize: 13, color: onSurface),
          decoration: const InputDecoration(
            contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          ),
        ),
      ],
    );
  }
}

class _TogglePill extends StatelessWidget {
  const _TogglePill({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final onSurface = Theme.of(context).colorScheme.onSurface;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(10),
      child: Container(
        height: 40,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: selected
              ? AppColors.primaryGreen
              : onSurface.withValues(alpha: 0.08),
          borderRadius: BorderRadius.circular(10),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 12.5,
            fontWeight: FontWeight.w600,
            color: selected ? AppColors.white : onSurface,
          ),
        ),
      ),
    );
  }
}
